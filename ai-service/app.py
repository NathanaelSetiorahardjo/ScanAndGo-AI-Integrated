import os
import io
import json
import base64
import re
import numpy as np
import cv2
import torch
import torch.nn.functional as F
from PIL import Image
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Dict, Any
from ultralytics import YOLO

app = FastAPI(title="Scan & Go AI Verification API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ==========================================
# 1. LOAD AI MODELS & DATABASE
# ==========================================
SIMILARITY_THRESHOLD = 0.78
RETRY_THRESHOLD = 0.70 
DETECTOR = YOLO("best.pt")
EMBEDDER = YOLO("yolo11n-cls.pt")

REF_EMBEDDINGS = np.load("embeddings.npy")  
REF_LABELS = list(np.load("labels.npy"))     

def get_embedding(img_bgr):
    img_rgb = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2RGB)
    results = EMBEDDER.embed(img_rgb, verbose=False)
    return results[0] if results else None

@app.get("/")
def health_check():
    return {"status": "online", "service": "Scan & Go AI Trust Engine"}

# Format JSON yang dikirim oleh backend Kenny
class VerifyPayload(BaseModel):
    transaction_id: str
    items: List[Dict[str, Any]]
    image: str
    reference_items: List[Dict[str, Any]]

def is_likely_product(image_bgr):
    h, w = image_bgr.shape[:2]
    aspect = w / h
    if aspect > 2.5 or aspect < 0.4:
        return False

    # Cek edge density (produk punya banyak garis/tepi)
    gray = cv2.cvtColor(image_bgr, cv2.COLOR_BGR2GRAY)
    edges = cv2.Canny(gray, 30, 100)
    edge_ratio = np.sum(edges > 0) / (h * w)
    if edge_ratio < 0.015:
        return False

    # Cek variasi warna (produk tidak monokrom)
    std_b, std_g, std_r = np.std(image_bgr, axis=(0,1))
    if std_b + std_g + std_r < 40:
        return False

    # Cek jika gambar terlalu terang/gelap (poster sering punya latar putih terang)
    mean_brightness = np.mean(cv2.cvtColor(image_bgr, cv2.COLOR_BGR2GRAY))
    if mean_brightness > 220 or mean_brightness < 30:
        return False

    return True

# ==========================================
# 2. VERIFICATION ENDPOINT
# ==========================================
@app.post("/api/v1/transactions/{transaction_id}/verify")
async def verify_transaction(transaction_id: str, payload: VerifyPayload):
    # 1. Decode gambar Base64 dari frontend
    try:
        image_data = re.sub('^data:image/.+;base64,', '', payload.image)
        contents = base64.b64decode(image_data)
        image = Image.open(io.BytesIO(contents)).convert("RGB")
        customer_img_bgr = cv2.cvtColor(np.array(image), cv2.COLOR_RGB2BGR)
    except Exception:
        raise HTTPException(status_code=400, detail="Gagal memproses gambar Base64")

    # 2. Ambil nama SKU (Indomie Goreng, Aqua, dll) dari database backend Kenny
    expected_items = [ref.get("name") for ref in payload.reference_items if "name" in ref]

    # Sebelum deteksi YOLO
    if not is_likely_product(customer_img_bgr):
        return {
            "transaction_id": transaction_id,
            "similarity_score": 0.0,
            "risk_level": "HIGH_RISK",
            "message": "ANOMALY: Gambar tidak terdeteksi sebagai produk yang valid!"
        }

    
    # 3. Deteksi & Crop pakai YOLO
   # ==========================================
# 3. DETEKSI & CROP (DENGAN FILTER LENGKAP)
# ==========================================

    # 3a. Deteksi YOLO
    det_results = DETECTOR.predict(customer_img_bgr, conf=0.25, verbose=False)
    raw_boxes = det_results[0].boxes
    if raw_boxes is None or len(raw_boxes) == 0:
        return {
            "transaction_id": transaction_id,
            "similarity_score": 0.0,
            "risk_level": "HIGH_RISK",
            "message": "ANOMALY: Tidak ada produk yang terdeteksi."
        }

    # 3b. Filter 1: Confidence ≥ 0.45
    MIN_CONF = 0.45
    filtered_boxes = []
    for box in raw_boxes:
        conf = float(box.conf[0].cpu().numpy())
        if conf >= MIN_CONF:
            filtered_boxes.append(box)

    if not filtered_boxes:
        return {
            "transaction_id": transaction_id,
            "similarity_score": 0.0,
            "risk_level": "HIGH_RISK",
            "message": "ANOMALY: Tidak ada produk terpercaya (confidence rendah)."
        }

    # 3c. Filter 2: Area bounding box wajar
    h, w = customer_img_bgr.shape[:2]
    MIN_AREA = 5000
    MAX_AREA = 0.8 * h * w
    final_boxes = []
    for box in filtered_boxes:
        x1, y1, x2, y2 = map(int, box.xyxy[0].cpu().numpy()[:4])
        area = (x2 - x1) * (y2 - y1)
        if MIN_AREA < area < MAX_AREA:
            final_boxes.append(box)

    if not final_boxes:
        return {
            "transaction_id": transaction_id,
            "similarity_score": 0.0,
            "risk_level": "HIGH_RISK",
            "message": "ANOMALY: Ukuran objek tidak sesuai (terlalu kecil/terlalu besar)."
        }

    # 3d. Ekstrak vektor dari final_boxes
    detected_vectors = []
    for box in final_boxes:
        x1, y1, x2, y2 = map(int, box.xyxy[0].cpu().numpy()[:4])
        crop = customer_img_bgr[y1:y2, x1:x2]
        if crop.size > 0:
            vec = get_embedding(crop)
            if vec is not None:
                detected_vectors.append(vec)

    num_detections = len(final_boxes)

    # ==========================================
    # 4. COCOKKAN DENGAN KERANJANG
    # ==========================================
    matched_crop_indices = set()
    item_results = []

    for item_name in expected_items:
        if item_name not in REF_LABELS:
            item_results.append({"item": item_name, "score": 0.0, "matched": False})
            continue

        ref_idx = REF_LABELS.index(item_name)
        ref_vec = torch.tensor(REF_EMBEDDINGS[ref_idx])

        best_score = -1.0
        best_crop_idx = -1

        for crop_idx, det_vec in enumerate(detected_vectors):
            if crop_idx in matched_crop_indices:
                continue
            if det_vec is not None:
                sim = F.cosine_similarity(det_vec, ref_vec, dim=0).item()
                if sim > best_score:
                    best_score = sim
                    best_crop_idx = crop_idx

        is_match = (best_score >= SIMILARITY_THRESHOLD) and (best_crop_idx != -1)
        if is_match:
            matched_crop_indices.add(best_crop_idx)

        item_results.append({
            "item": item_name,
            "score": round(max(0.0, best_score), 3),
            "matched": is_match
        })
    # ==========================================
    # 5. KEPUTUSAN FINAL 
    # ==========================================
    all_matched = all(res.get("matched", False) for res in item_results)
    unclaimed_extra_items = num_detections - len(matched_crop_indices)
    scores = [res["score"] for res in item_results]
    avg_score = round(sum(scores) / len(scores), 3) if scores else 0.0

    if all_matched and (unclaimed_extra_items == 0):
        risk_level = "LOW_RISK"
        message = "Verifikasi AI Berhasil: Objek fisik cocok dengan keranjang belanjas."
    elif all_matched and (unclaimed_extra_items > 0):
        risk_level = "MEDIUM_RISK"
        message = f"Ditemukan {unclaimed_extra_items} barang ekstra yang belum di-scan."
    else:
        risk_level = "HIGH_RISK"
        message = "Barang fisik tidak sesuai dengan keranjang belanja."

    if avg_score < SIMILARITY_THRESHOLD and len(expected_items) == 1:
        risk_level = "HIGH_RISK"
        message = "Kecocokan rendah, gambar tidak sesuai dengan produk yang diharapkan."

    if avg_score < 0.75 and num_detections == len(expected_items):
        risk_level = "HIGH_RISK"
        message = "Kecocokan rendah, gambar tidak sesuai produk."

    return {
        "transaction_id": transaction_id,
        "similarity_score": avg_score,
        "risk_level": risk_level,
        "message": message,
        "detected_count": num_detections,
        "expected_count": len(expected_items)
    }
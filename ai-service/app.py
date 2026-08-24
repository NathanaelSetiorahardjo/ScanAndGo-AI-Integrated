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
SIMILARITY_THRESHOLD = 0.75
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

    # 3. Deteksi & Crop pakai YOLO
    det_results = DETECTOR.predict(customer_img_bgr, conf=0.25, verbose=False)
    detected_boxes = det_results[0].boxes
    num_detections = len(detected_boxes) if detected_boxes is not None else 0

    if num_detections == 0:
        return {
            "transaction_id": transaction_id,
            "similarity_score": 0.0,
            "risk_level": "HIGH_RISK",
            "message": "ANOMALY: Tidak ada produk yang terdeteksi di kamera!"
        }

    detected_vectors = []
    for box in detected_boxes:
        x1, y1, x2, y2 = map(int, box.xyxy[0].cpu().numpy()[:4])
        crop_bgr = customer_img_bgr[y1:y2, x1:x2]
        if crop_bgr.size > 0:
            vec = get_embedding(crop_bgr)
            detected_vectors.append(vec)

    # 4. Cocokkan barang di kamera dengan keranjang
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

    # 5. Keputusan Final (Menggunakan bahasa yang dimengerti Node.js Kenny)
    all_matched = all(res.get("matched", False) for res in item_results)
    unclaimed_extra_items = num_detections - len(matched_crop_indices)

    scores = [res["score"] for res in item_results]
    avg_score = round(sum(scores) / len(scores), 3) if scores else 0.0

    if all_matched and (unclaimed_extra_items == 0):
        risk_level = "LOW_RISK"
        message = "Verifikasi AI Berhasil: Objek fisik cocok dengan keranjang belanja."
    elif all_matched and (unclaimed_extra_items > 0):
        risk_level = "MEDIUM_RISK"
        message = f"Ditemukan {unclaimed_extra_items} barang ekstra yang belum di-scan."
    else:
        risk_level = "HIGH_RISK"
        message = "Barang fisik tidak sesuai dengan keranjang belanja."

    return {
        "transaction_id": transaction_id,
        "similarity_score": avg_score,
        "risk_level": risk_level,
        "message": message,
        "detected_count": num_detections,
        "expected_count": len(expected_items)
    }
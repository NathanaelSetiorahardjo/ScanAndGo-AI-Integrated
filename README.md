# Scan & Go — AI-Powered Smart Self-Checkout

[![Docker](https://img.shields.io/badge/Docker-Enabled-2496ED?logo=docker)](https://www.docker.com/)
[![Python](https://img.shields.io/badge/Python-3.11-3776AB?logo=python)](https://python.org)
[![Node.js](https://img.shields.io/badge/Node.js-18+-339933?logo=node.js)](https://nodejs.org)
[![React](https://img.shields.io/badge/React-18+-61DAFB?logo=react)](https://reactjs.org)

**Scan & Go** adalah purwarupa sistem kasir mandiri berbasis AI untuk ritel skala kecil dan menengah. Pelanggan dapat memindai barcode produk menggunakan smartphone, membayar secara digital, dan memverifikasi transaksi dengan bantuan AI tanpa harus mengantre di kasir konvensional.

> 📌 **Tagline:** *Scan. Pay. Verify. Go.*

---

## Fitur Utama

- ✅ **Scan Barcode** — Gunakan kamera smartphone untuk memindai barcode produk.
- ✅ **Keranjang Belanja** — Tambah, ubah, atau hapus item dengan mudah.
- ✅ **AI Verification Engine** — Bandingkan foto produk fisik dengan referensi menggunakan YOLO + Cosine Similarity.
- ✅ **Risk‑Based Decision** — Hasil verifikasi dikategorikan sebagai `LOW_RISK`, `MEDIUM_RISK`, atau `HIGH_RISK`.
- ✅ **Simulasi Pembayaran** — Tampilan QRIS & Virtual Account untuk demo end‑to‑end.
- ✅ **Dockerized** — Jalankan seluruh sistem dengan satu perintah `docker-compose up`.

---

## ❓ Tentang Scan & Go

### Apa itu Scan & Go?
**Scan & Go** adalah sistem kasir mandiri berbasis smartphone untuk ritel skala kecil dan menengah. Pelanggan dapat memindai barcode produk menggunakan ponsel, membayar secara digital, dan menyelesaikan verifikasi transaksi berbantuan AI — tanpa harus mengantre di kasir konvensional.

### Mengapa Scan & Go dibuat?
- **Untuk pelanggan:** Mengantre untuk membeli satu atau dua barang memakan waktu lebih lama daripada proses berbelanja itu sendiri.
- **Untuk pemilik toko:** Kios self-checkout khusus mahal dan membutuhkan ruang tambahan.
- **Kesenjangan yang ada:** Toko kecil dan menengah membutuhkan solusi murah dan terpercaya yang bisa bekerja dengan infrastruktur yang sudah ada.

> **Scan & Go mengubah smartphone pelanggan menjadi perangkat kasir.**

### Bagaimana cara kerja AI?
AI **TIDAK** dilatih untuk mengenali semua produk di dunia. Sebaliknya, AI berfungsi sebagai **Lapisan Verifikasi Transaksi**:

1. **Barcode** memberi tahu sistem *apa* yang diklaim pelanggan telah dibeli.
2. **Pelanggan mengambil foto** barang fisik.
3. **Model YOLO** mendeteksi dan memotong (crop) produk dari foto.
4. **Model embedding** mengubah gambar hasil crop menjadi vektor angka.
5. **Cosine similarity** membandingkan vektor tersebut dengan gambar referensi di database.
6. **Skor risiko** dihasilkan — **RENDAH**, **SEDANG**, atau **TINGGI**.

### Apa bedanya dengan self-checkout biasa?
| Aspek | Self-Checkout Biasa | Scan & Go |
|-------|---------------------|-----------|
| Perangkat Keras | Kios khusus, pemindai | Smartphone pelanggan |
| Infrastruktur | Ruang tambahan, tag RFID | Barcode yang sudah ada |
| Biaya | Tinggi (hardware + perawatan) | Rendah (software saja) |
| Peran AI | (Sering tidak ada) | Verifikasi transaksi visual |
| Skalabilitas | Tambah produk → butuh hardware baru | Cukup tambah gambar referensi |

### Apa keterbatasannya?
- **Model embedding** (`yolo11n-cls.pt`) tidak dilatih khusus untuk kemiripan produk ritel — model ini dirancang untuk klasifikasi objek umum. Akibatnya, beberapa false positive dapat terjadi pada gambar dengan kontras visual tinggi (misalnya poster dengan teks tebal dan logo).
- **Gambar referensi** bersifat statis — menambah produk baru memerlukan upload gambar referensi dan regenerasi embedding (tidak perlu retraining, tapi memerlukan langkah manual).
- **Sensitif terhadap lingkungan** — pencahayaan, sudut kamera, dan objek yang saling menutupi dapat mempengaruhi deteksi dan skor similarity.
- **Siap demo, belum siap produksi** — sistem saat ini dioptimalkan untuk demonstrasi dan mungkin memerlukan penguatan lebih lanjut untuk deployment nyata.

> **Rencana pengembangan ke depan:** Ganti `yolo11n-cls.pt` dengan CLIP atau DINOv2 untuk diskriminasi visual yang lebih baik, implementasikan pembuatan embedding otomatis untuk produk baru; tambahkan filter anti-false-positive yang lebih robust.

## 🧠 Arsitektur Sistem

| Service | Teknologi | Port |
|---------|-----------|------|
| **Frontend** | React + Vite | `3000` |
| **Backend** | Node.js + Express + Prisma | `8080` |
| **AI Service** | Python + FastAPI + YOLO | `8000` |
| **Database** | MySQL 8.0 | `3306` |

```
┌─────────────────────────────────────────────────────────────┐
│                         Browser                            │
│                    http://localhost:3000                   │
└───────────────────────────┬─────────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────────┐
│                    Frontend (React + Vite)                 │
│  - Barcode Scanner (html5‑qrcode)                         │
│  - Cart Management                                        │
│  - Photo Upload & AI Verification UI                      │
└───────────────────────────┬─────────────────────────────────┘
                            │ HTTP (API)
                            ▼
┌─────────────────────────────────────────────────────────────┐
│                  Backend (Node.js + Express)               │
│  - /api/scan → Lookup product by barcode (Prisma/MySQL)   │
│  - /api/verify → Forward image + items to AI Service     │
└───────────────────────────┬─────────────────────────────────┘
                            │ HTTP (AI Request)
                            ▼
┌─────────────────────────────────────────────────────────────┐
│                 AI Service (Python + FastAPI)              │
│  - YOLO11n: Object detection & cropping                   │
│  - yolo11n‑cls.pt: Visual embedding                       │
│  - Cosine Similarity: Compare with reference images       │
│  - Risk scoring: LOW / MEDIUM / HIGH                     │
└─────────────────────────────────────────────────────────────┘
```

---

## 🛠️ Prasyarat

- **Docker Desktop** (minimal versi 20.10)
- **Git**
- **Ruang penyimpanan** minimal 10–15 GB (untuk image Docker dan dependensi AI)
- **Node.js 18+** (hanya jika menjalankan tanpa Docker)

---

## 🚀 Cara Menjalankan (Docker)

### 1. Clone Repositori
```bash
git clone https://github.com/username/ScanAndGo-AI-Integrated.git
cd ScanAndGo-AI-Integrated
```

### 2. Build & Jalankan Semua Service
```bash
docker-compose up --build
```

> ⏳ **Pertama kali build** bisa memakan waktu 10–20 menit karena mendownload PyTorch (~2 GB) dan dependensi lainnya.

### 3. Buka Aplikasi
Buka browser dan akses:
```
http://localhost:3000
```

### 4. (Opsional) Seeding Database — **DIANJURKAN**
Backend menggunakan **Prisma + MySQL** sebagai sumber data produk. Agar produk tersedia untuk scan, jalankan perintah berikut setelah semua container `Up`:

```bash
docker exec -it scanandgo-ai-integrated-backend-1 npx prisma db push
docker exec -it scanandgo-ai-integrated-backend-1 node prisma/seed.js
```

Setelah seeding, produk yang tersedia: `aqua`, `indomie`, `oreo` (dan lainnya sesuai isi `seed.js`).

---

## 🧪 Cara Demo / Testing

### Skenario 1: Verifikasi Berhasil (LOW_RISK)
1. Klik tombol demo **Aqua** atau **Indomie** di halaman utama.
2. Produk masuk ke keranjang.
3. Klik **"Ambil Foto Fisik Keranjang"** → unggah foto produk yang sesuai.
4. Klik **"Verifikasi AI & Lanjut Bayar"**.
5. Status akan muncul **LOW RISK (VERIFIED)** dengan skor ≥ 85%.

### Skenario 2: Anomali (HIGH_RISK)
1. Scan **Aqua** → masuk keranjang.
2. Unggah foto **benda lain** (misal tangan, buku, atau produk berbeda).
3. Klik verifikasi → status **HIGH RISK (FLAGGED)**.

### Skenario 3: Barang Ekstra (MEDIUM_RISK)
1. Scan **Aqua** → masuk keranjang.
2. Unggah foto **Aqua + barang lain** (misal botol lain).
3. Klik verifikasi → status **MEDIUM_RISK (RETAKE)** dengan pesan "barang ekstra terdeteksi".

---

## ⚙️ Konfigurasi Penting

### Threshold Similarity (di `ai-service/app.py`)
```python
SIMILARITY_THRESHOLD = 0.85   # LOW_RISK jika ≥ 0.85
RETRY_THRESHOLD = 0.70        # MEDIUM_RISK jika 0.70–0.84
```

### Filter Anti‑False‑Positive
- **`is_likely_product()`** — menolak gambar non‑produk (poster, latar polos) berdasarkan edge density, variasi warna, dan brightness.
- **Confidence ≥ 0.45** — YOLO hanya memproses deteksi dengan confidence tinggi.
- **Area bounding box** — menolak objek terlalu kecil (< 5000 px²) atau terlalu besar (> 80% frame).

### Data Produk (di `prisma/seed.js`)
Tambahkan produk baru di `seed.js` untuk memperkaya katalog. Setelah itu jalankan ulang seeding:
```bash
docker cp backend/prisma/seed.js scanandgo-ai-integrated-backend-1:/app/prisma/seed.js
docker exec -it scanandgo-ai-integrated-backend-1 npx prisma db push --force-reset
docker exec -it scanandgo-ai-integrated-backend-1 node prisma/seed.js
```

---

## 📁 Struktur Folder

```
ScanAndGo-AI-Integrated/
├── ai-service/               # AI Service (FastAPI + YOLO)
│   ├── app.py                # Main API
│   ├── best.pt               # YOLO detection model
│   ├── yolo11n-cls.pt        # Embedder model
│   ├── embeddings.npy        # Reference embeddings
│   ├── labels.npy            # Labels for embeddings
│   ├── requirements.txt
│   └── Dockerfile
├── backend/                  # Backend (Node.js + Express + Prisma)
│   ├── src/
│   │   ├── server.js         # Main server
│   │   ├── aiService.js      # AI client
│   │   └── prisma.js         # DB client
│   ├── prisma/
│   │   ├── schema.prisma
│   │   └── seed.js
│   ├── public/references/    # Reference images (optional)
│   ├── package.json
│   └── Dockerfile
├── frontend/                 # Frontend (React + Vite)
│   ├── src/
│   │   ├── main.js           # Core logic
│   │   └── index.html
│   ├── package.json
│   └── Dockerfile
├── docker-compose.yml
└── README.md
```

---

## 📝 Lisensi

Proyek ini dikembangkan untuk kompetisi **COMPFEST 18 AIC 2026** oleh tim WKYM-Means.

---

## 🙏 Ucapan Terima Kasih

- **Tim COMPFEST** atas penyelenggaraan kompetisi.
- **Dosen pembimbing** atas bimbingan dan arahan.
- **Semua pihak** yang telah mendukung pengembangan proyek ini.

---

**Dibuat dengan oleh WKYM-MEANS — COMPFEST 18 AIC 2026**
```

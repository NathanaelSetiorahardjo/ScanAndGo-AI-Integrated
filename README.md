# 🛒 Scan & Go — Self-Checkout & AI Verification

Platform self-checkout berbasis web yang menggabungkan pemindaian barcode dengan verifikasi visual AI untuk meminimalkan antrean kasir dan mencegah *retail shrinkage*.

---

## 🚀 Panduan Instalasi & Evaluasi

### 📋 Prasyarat

Pastikan perangkat Anda telah terpasang:
* [Node.js](https://nodejs.org/) (v18+) & `npm`
* [Git](https://git-scm.com/)
* [Docker Desktop](https://www.docker.com/products/docker-desktop/) *(Direkomendasikan)* atau [MySQL Server](https://www.mysql.com/)

---

### Opsi A: Menjalankan via Docker (Paling Praktis) - Still not working

Menjalankan seluruh layanan (Frontend, Backend, dan MySQL Database) secara bersamaan:

```bash
# 1. Clone repositori
git clone https://github.com/your-username/scan-and-go.git
cd scan-and-go

# 2. Jalankan semua container
docker compose up --build
Akses Layanan:

🌐 Frontend UI: http://localhost:5173

⚙️ Backend API: http://localhost:8000

🗄️ MySQL Database: localhost:3306

---
``` 

### Opsi B: Menjalankan Manual (Local Dev)



1. Persiapan Database
Nyalakan MySQL lokal Anda, atau nyalakan database via container Docker:

```
Bash
docker compose up -d mysqldb
```

2. Konfigurasi & Jalankan Backend
Masuk ke direktori backend:
```

Bash
cd backend
npm install
```
Buat file .env di folder backend/:
```

Code snippet
PORT=8000
DATABASE_URL="mysql://root:password123@localhost:3306/scandago_db"
AI_ENDPOINT_URL="https://your-hf-space.hf.space/predict"
```
Sinkronisasi tabel dan isi katalog produk awal:
```
Bash
npx prisma db push
npm run db:seed
```
Jalankan server backend:
```
Bash
npm run dev
```
3. Konfigurasi & Jalankan Frontend
Buka terminal baru lalu masuk ke direktori frontend:
```
Bash
cd ../frontend
npm install
npm run dev
```
Buka URL http://localhost:5173 di browser Anda.

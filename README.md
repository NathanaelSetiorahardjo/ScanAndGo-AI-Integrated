Panduan Penggunaan Proyek Scan & Go
Sistem Kasir Mandiri Ritel Pintar dengan Mesin Verifikasi AI

Deskripsi Proyek
Scan & Go adalah purwarupa sistem kasir mandiri berbasis arsitektur layanan mikro (microservices). Sistem ini menggunakan model kecerdasan buatan (YOLO11 dan Cosine Similarity dengan PyTorch) untuk memverifikasi kecocokan antara barang fisik yang difoto oleh pelanggan dengan data barang yang ada di dalam keranjang belanja.

Tujuan utama sistem ini adalah untuk mencegah kecurangan secara otomatis. Jika barang fisik tidak sesuai dengan keranjang, sistem kecerdasan buatan akan menolak transaksi dan memberikan status peringatan risiko tinggi (High Risk).

Arsitektur Sistem
Proyek ini berjalan sepenuhnya di dalam Docker dengan empat layanan utama:

Antarmuka Pengguna (Frontend): React/Vite (Port 3000)

Sistem Belakang (Backend): Node.js, Express, Prisma ORM (Port 8080)

Layanan AI: Python, FastAPI, Ultralytics YOLO11 (Port 8000)

Basis Data: MySQL 8.0 (Port 3306)

Persyaratan Sistem
Pastikan komputer Anda sudah terpasang program Docker Desktop dan memiliki sisa kapasitas penyimpanan minimal 10 hingga 15 GB untuk memproses data kecerdasan buatan.

Langkah-Langkah Instalasi

Unduh kode dari repositori dan masuk ke dalam direktori proyek:
git clone [https://github.com/NathanaelSetiorahardjo/ScanAndGo-AI-Integrated.git]
cd ScanAndGo

Bangun dan jalankan layanan Docker. Jalankan perintah berikut di terminal utama. Proses pertama kali akan memakan waktu untuk mengunduh pustaka kecerdasan buatan. Biarkan terminal ini tetap menyala:
docker compose up --build

Sinkronisasi dan pengisian basis data. Setelah log di terminal menunjukkan bahwa seluruh server telah berjalan, buka jendela terminal baru dan jalankan dua perintah berikut secara berurutan untuk memasukkan data katalog produk:
docker exec -it scanandgo-backend-1 npx prisma db push
docker exec -it scanandgo-backend-1 node prisma/seed.js

Panduan Pengujian Sistem

Buka peramban (browser) dan akses aplikasi pada alamat: http://localhost:3000

Pada bagian demo produk, tambahkan barang ke dalam keranjang (contoh: aqua).

Pastikan nama item di keranjang belanja tertulis sama persis dengan katalog (yaitu: aqua).

Tekan tombol "Ambil Foto Fisik Keranjang" untuk mengambil atau mengunggah foto barang acuan.

Tekan tombol "Verifikasi AI & Lanjut Bayar".

Skenario Hasil Verifikasi AI:

Diverifikasi (Risiko Rendah): Akan muncul jika foto botol Aqua secara fisik sesuai dengan keranjang belanja yang berisi produk aqua.

Ditolak (Risiko Tinggi): Akan muncul jika Anda memasukkan produk aqua ke keranjang, namun memfoto barang lain. Sistem akan mendeteksi ketidaksesuaian (Kecocokan 0%) dan transaksi akan dihentikan untuk pengecekan staf.

Teknologi yang Digunakan

Kecerdasan Buatan: Python 3.10, PyTorch, Ultralytics YOLO11, FastAPI

Sistem Belakang: Node.js, Express.js, Prisma ORM, MySQL

Antarmuka Pengguna: Vite, React/Next.js

Infrastruktur Operasional: Docker, Docker Compose

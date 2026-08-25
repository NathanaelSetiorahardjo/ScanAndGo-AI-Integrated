import { Html5Qrcode, Html5QrcodeSupportedFormats } from "html5-qrcode";
import axios from "axios";

// Alamat IP Host Backend
const API_BASE_URL = "http://192.168.100.26:3000";

let cart = [];
let capturedBase64 = null;
let isScanningActive = true;
let isProcessingScan = false;

// 1. Sistem Toast Feedback Notifikasi
window.showToast = function (message, type = "info") {
  const container = document.getElementById("toast-container");
  const toast = document.createElement("div");

  const colors = {
    success: "bg-emerald-600 text-white border-emerald-700",
    warning: "bg-amber-500 text-white border-amber-600",
    error: "bg-rose-600 text-white border-rose-700",
    info: "bg-slate-800 text-white border-slate-900",
  };

  const icons = {
    success: "fa-circle-check",
    warning: "fa-triangle-exclamation",
    error: "fa-circle-xmark",
    info: "fa-circle-info",
  };

  toast.className = `flex items-center gap-2.5 px-4 py-3 rounded-2xl shadow-xl text-xs font-semibold border ${colors[type]} transition-all duration-300 transform translate-y-[-10px] opacity-0 pointer-events-auto`;
  toast.innerHTML = `<i class="fa-solid ${icons[type]} text-sm"></i> <span>${message}</span>`;

  container.appendChild(toast);

  // Animasi Masuk
  setTimeout(() => {
    toast.classList.remove("translate-y-[-10px]", "opacity-0");
  }, 10);

  // Animasi Keluar setelah 2.5 detik
  setTimeout(() => {
    toast.classList.add("opacity-0", "translate-y-[-10px]");
    setTimeout(() => toast.remove(), 300);
  }, 2500);
};

// 2. Helper Perhitungan Total Kuantitas
function getTotalQuantity() {
  return cart.reduce((sum, item) => sum + item.quantity, 0);
}

// 3. Render State Tampilan Keranjang
function updateCartUI() {
  const cartList = document.getElementById("cart-list");
  const cartBadge = document.getElementById("cart-badge-count");
  const cartTotal = document.getElementById("cart-total-price");
  const modalTotal = document.getElementById("modal-total-price");

  const totalQty = getTotalQuantity();
  const totalAmount = cart.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0,
  );

  if (cartBadge) cartBadge.innerText = `${totalQty} / 10 Item`;
  if (cartTotal)
    cartTotal.innerText = `Rp ${totalAmount.toLocaleString("id-ID")}`;
  if (modalTotal)
    modalTotal.innerText = `Rp ${totalAmount.toLocaleString("id-ID")}`;

  if (cart.length === 0) {
    cartList.innerHTML = `
      <div class="text-center py-6 text-slate-600 text-xs">
        <i class="fa-solid fa-basket-shopping text-2xl mb-1.5 block"></i>
        Keranjang masih kosong. Pindai barcode produk untuk memulai.
      </div>
    `;
    return;
  }

  cartList.innerHTML = cart
    .map(
      (item) => `
    <div class="flex items-center justify-between bg-white p-3 rounded-xl border border-slate-200 shadow-sm">
      <div class="flex-1 pr-2">
        <h4 class="font-bold text-slate-800 text-xs">${item.name}</h4>
        <p class="text-[10px] text-slate-600 font-mono">Rp ${item.price.toLocaleString("id-ID")} / pcs</p>
      </div>

      <!-- Kontrol Quantity Manual (+ / -) -->
      <div class="flex items-center gap-2">
        <div class="flex items-center bg-slate-100 rounded-lg p-0.5 border border-slate-200">
          <button type="button" onclick="window.decreaseQty('${item.sku}')" class="w-6 h-6 rounded bg-white hover:bg-slate-200 text-slate-700 font-bold text-xs flex items-center justify-center shadow-xs transition">
            -
          </button>
          <span class="w-6 text-center font-bold text-xs text-slate-800 font-mono">${item.quantity}</span>
          <button type="button" onclick="window.increaseQty('${item.sku}')" class="w-6 h-6 rounded bg-white hover:bg-slate-200 text-slate-700 font-bold text-xs flex items-center justify-center shadow-xs transition">
            +
          </button>
        </div>
        <button type="button" onclick="window.removeItem('${item.sku}')" class="text-slate-600 hover:text-rose-600 p-1 transition">
          <i class="fa-solid fa-trash-can text-xs"></i>
        </button>
      </div>
    </div>
  `,
    )
    .join("");
}

// 4. Modifikasi Kuantitas Manual
window.increaseQty = function (sku) {
  if (getTotalQuantity() >= 10) {
    window.showToast("Batas maksimal 10 item tercapai!", "warning");
    return;
  }
  const item = cart.find((i) => i.sku === sku);
  if (item) {
    item.quantity += 1;
    updateCartUI();
    window.showToast(`Jumlah ${item.name} ditambah (${item.quantity})`, "info");
  }
};

window.decreaseQty = function (sku) {
  const item = cart.find((i) => i.sku === sku);
  if (item) {
    if (item.quantity > 1) {
      item.quantity -= 1;
      updateCartUI();
      window.showToast(
        `Jumlah ${item.name} dikurangi (${item.quantity})`,
        "info",
      );
    } else {
      window.removeItem(sku);
    }
  }
};

window.removeItem = function (sku) {
  const item = cart.find((i) => i.sku === sku);
  cart = cart.filter((i) => i.sku !== sku);
  updateCartUI();
  if (item) window.showToast(`${item.name} dihapus dari keranjang`, "warning");
};

// 5. Alur Pemrosesan Barcode (1 Kali Scan per SKU + Limitasi 10 Item)
async function handleScannedBarcode(decodedBarcode) {
  if (isProcessingScan) return;
  isProcessingScan = true;

  try {
    // Validasi 1: Limitasi Maksimal 10 Item
    if (getTotalQuantity() >= 10) {
      window.showToast(
        "Keranjang penuh! Maksimal belanja adalah 10 item.",
        "warning",
      );
      return;
    }

    const cleanCode = String(decodedBarcode).trim();

    // Validasi 2: Tiap Tipe Produk Hanya Boleh di-Scan 1 Kali
    const alreadyInCart = cart.find((i) => i.barcode === cleanCode);
    if (alreadyInCart) {
      window.showToast(
        `${alreadyInCart.name} sudah ada! Gunakan tombol (+) di keranjang untuk tambah kuantitas.`,
        "warning",
      );
      return;
    }

    // Ambil Data Produk dari Backend
    const res = await axios.post(`${API_BASE_URL}/api/scan`, {
      barcode: cleanCode,
    });
    const product = res.data;

    // Masukkan ke Keranjang dengan Quantity Awal = 1
    cart.push({ ...product, quantity: 1 });
    updateCartUI();
    window.showToast(`Berhasil menambah ${product.name}!`, "success");
  } catch (err) {
    window.showToast(`Produk [${decodedBarcode}] tidak ditemukan.`, "error");
  } finally {
    setTimeout(() => {
      isProcessingScan = false;
    }, 1500);
  }
}

window.triggerScan = (code) => handleScannedBarcode(code);

// 6. Inisialisasi Scanner Clean Viewport (Tanpa UI Bawaan yang Rumit)
const html5QrCode = new Html5Qrcode("reader", {
  formatsToSupport: [
    Html5QrcodeSupportedFormats.EAN_13,
    Html5QrcodeSupportedFormats.EAN_8,
    Html5QrcodeSupportedFormats.CODE_128,
    Html5QrcodeSupportedFormats.UPC_A,
  ],
  verbose: false,
  experimentalFeatures: { useBarCodeDetectorIfSupported: true },
});

const scanConfig = {
  fps: 15,
  qrbox: (viewfinderWidth, viewfinderHeight) => ({
    width: Math.floor(viewfinderWidth * 0.9),
    height: Math.floor(viewfinderHeight * 0.55),
  }),
};

html5QrCode
  .start(
    { facingMode: "environment" },
    scanConfig,
    (decodedText) => handleScannedBarcode(decodedText),
    (err) => {},
  )
  .catch((err) => {
    console.warn("Gagal membuka stream kamera otomatis:", err);
  });

// 7. Input Barcode Manual
document.getElementById("btn-manual-scan")?.addEventListener("click", () => {
  const input = document.getElementById("manual-barcode");
  if (input && input.value) {
    handleScannedBarcode(input.value);
    input.value = "";
  }
});

// 8. Handle Live Capture Foto Produk
document.getElementById("camera-input")?.addEventListener("change", (e) => {
  const file = e.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onloadend = () => {
    capturedBase64 = reader.result;

    // Tampilkan Preview Foto
    const previewBox = document.getElementById("photo-preview-box");
    const previewImg = document.getElementById("photo-preview-img");
    previewImg.src = capturedBase64;
    previewBox.classList.remove("hidden");

    window.showToast("Foto fisik keranjang berhasil diambil!", "success");
  };
  reader.readAsDataURL(file);
});

// 9. Submit Verifikasi AI
document.getElementById("btn-verify")?.addEventListener("click", async () => {
  if (cart.length === 0) {
    window.showToast("Keranjang belanja masih kosong!", "warning");
    return;
  }
  if (!capturedBase64) {
    window.showToast("Ambil foto fisik keranjang terlebih dahulu!", "warning");
    return;
  }

  const btn = document.getElementById("btn-verify");
  const resBox = document.getElementById("result-box");

  btn.disabled = true;
  btn.innerHTML = `<i class="fa-solid fa-spinner animate-spin"></i> Memproses Verifikasi AI...`;

  try {
    const payload = {
      transaction_id: `TX-${Date.now()}`,
      items: cart.map((i) => ({ sku: i.sku, quantity: i.quantity })),
      image: capturedBase64,
    };

    const res = await axios.post(`${API_BASE_URL}/api/verify`, payload);
    const data = res.data;

    resBox.classList.remove("hidden");

    if (data.risk_level === "LOW_RISK") {
      resBox.className =
        "p-4 rounded-2xl border border-emerald-200 bg-emerald-50 text-emerald-800 space-y-1";
      document.getElementById("res-status").innerText =
        "✅ LOW RISK (VERIFIED)";
      document.getElementById("res-score").innerText =
        `Kecocokan: ${(data.similarity_score * 100).toFixed(0)}%`;
      document.getElementById("res-message").innerText = data.message;

      window.showToast(
        "Verifikasi Berhasil! Membuka halaman pembayaran...",
        "success",
      );

      // Buka Modal Pembayaran setelah 800ms
      setTimeout(() => {
        document.getElementById("payment-modal").classList.remove("hidden");
      }, 800);
    } else if (data.risk_level === "MEDIUM_RISK") {
      resBox.className =
        "p-4 rounded-2xl border border-amber-200 bg-amber-50 text-amber-800 space-y-1";
      document.getElementById("res-status").innerText =
        "⚠️ MEDIUM RISK (RETAKE)";
      document.getElementById("res-score").innerText =
        `Kecocokan: ${(data.similarity_score * 100).toFixed(0)}%`;
      document.getElementById("res-message").innerText = data.message;
      window.showToast(
        "Verifikasi ragu-ragu. Harap foto ulang keranjang.",
        "warning",
      );
    } else {
      resBox.className =
        "p-4 rounded-2xl border border-rose-200 bg-rose-50 text-rose-800 space-y-1";
      document.getElementById("res-status").innerText =
        "❌ HIGH RISK (STAFF CHECK)";
      document.getElementById("res-score").innerText =
        `Kecocokan: ${(data.similarity_score * 100).toFixed(0)}%`;
      document.getElementById("res-message").innerText = data.message;
      window.showToast(
        "Barang tidak cocok! Silakan hubungi staf kasir.",
        "error",
      );
    }
  } catch (err) {
    window.showToast("Gagal menghubungi server backend.", "error");
  } finally {
    btn.disabled = false;
    btn.innerHTML = `<i class="fa-solid fa-shield-halved"></i> Verifikasi AI & Lanjut Bayar`;
  }
});

// 10. Navigasi Tab Modal Pembayaran (QRIS / M-Banking)
const tabQris = document.getElementById("tab-qris");
const tabMbanking = document.getElementById("tab-mbanking");
const viewQris = document.getElementById("view-qris");
const viewMbanking = document.getElementById("view-mbanking");

tabQris?.addEventListener("click", () => {
  tabQris.className =
    "bg-emerald-600 text-white py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition";
  tabMbanking.className =
    "bg-slate-100 text-slate-600 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition";
  viewQris.classList.remove("hidden");
  viewMbanking.classList.add("hidden");
});

tabMbanking?.addEventListener("click", () => {
  tabMbanking.className =
    "bg-emerald-600 text-white py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition";
  tabQris.className =
    "bg-slate-100 text-slate-600 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition";
  viewMbanking.classList.remove("hidden");
  viewQris.classList.add("hidden");
});

document.getElementById("btn-close-modal")?.addEventListener("click", () => {
  document.getElementById("payment-modal").classList.add("hidden");
});

// 11. Simulasi Pembayaran Selesai
document.getElementById("btn-simulate-pay")?.addEventListener("click", () => {
  const payBtn = document.getElementById("btn-simulate-pay");
  payBtn.disabled = true;
  payBtn.innerHTML = `<i class="fa-solid fa-spinner animate-spin"></i> Memproses Transaksi...`;

  setTimeout(() => {
    document.getElementById("payment-modal").classList.add("hidden");
    window.showToast(
      "Pembayaran Sukses! Terima kasih telah berbelanja.",
      "success",
    );

    // Reset Seluruh Alur Transaksi
    cart = [];
    capturedBase64 = null;
    document.getElementById("photo-preview-box").classList.add("hidden");
    document.getElementById("result-box").classList.add("hidden");
    updateCartUI();

    payBtn.disabled = false;
    payBtn.innerHTML = `<i class="fa-solid fa-check-circle text-emerald-400"></i> Konfirmasi Pembayaran Berhasil`;
  }, 1200);
});

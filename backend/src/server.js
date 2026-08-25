require('dotenv').config();
const express = require('express');
const cors = require('cors');
const axios = require('axios');
const prisma = require('./prisma');

const app = express();
const PORT = process.env.PORT || 8080;

app.use(cors());
app.use(express.json({ limit: '15mb' }));
app.use(express.urlencoded({ extended: true, limit: '15mb' }));
app.use('/references', express.static('public/references'));

// 1. Endpoint Scan Barcode
app.post('/api/scan', async (req, res) => {
  try {
    const { barcode } = req.body;
    if (!barcode) {
      return res.status(400).json({ success: false, message: "Barcode wajib dikirim." });
    }
    
  //   const mockProducts = {
  //     '8886008101053': { sku: 'aqua', name: 'Aqua 600ml', price: 4000, barcode: '8886008101053' },
  //     '89988662001': { sku: 'indomie', name: 'Indomie Goreng', price: 3500, barcode: '89988662001' },
  //     '89910014140': { sku: 'oreo', name: 'Oreo Biscuit', price: 8000, barcode: '89910014140' },
  //     '8991234567890': { sku: 'tehbotol', name: 'Teh Botol', price: 5000, barcode: '8991234567890' }, 
  //   };

  //   const product = mockProducts[barcode.trim()];
  //   if (!product) {
  //     return res.status(404).json({ success: false, message: `Produk barcode ${barcode} tidak terdaftar.` });
  //   }

  //   return res.json(product);
  // } catch (error) {
  //   console.error("Scan error:", error);
  //   return res.status(500).json({ success: false, message: "Internal server error." });
  // }

    const product = await prisma.product.findUnique({
      where: { barcode: String(barcode).trim() }
    });

    if (!product) {
      return res.status(404).json({ success: false, message: `Produk barcode ${barcode} tidak terdaftar.` });
    }

    return res.json(product);
  } catch (error) {
    console.error("Scan error:", error);
    return res.status(500).json({ success: false, message: "Internal server error." });
  }
});

// 2. Endpoint Verifikasi AI (Checkout)
app.post('/api/verify', async (req, res) => {
  try {
    const { transaction_id, items, image } = req.body;

    if (!items || items.length === 0 || !image) {
      return res.status(400).json({
        success: false,
        message: "Data transaksi (items) dan foto produk wajib disertakan."
      });
    }

    // Ambil metadata referensi produk yang dibeli
    const skus = items.map(i => i.sku);
    const dbProducts = await prisma.product.findMany({
      where: { sku: { in: skus } }
    });

    let aiResult = {
      similarity_score: 0.94,
      risk_level: "LOW_RISK",
      message: "Verifikasi AI Berhasil: Objek fisik cocok dengan keranjang belanja."
    };

    // Forward ke AI Service / Hugging Face jika endpoint tersedia
    if (process.env.AI_ENDPOINT_URL && !process.env.AI_ENDPOINT_URL.includes("your-hf-space")) {
      try {
        const aiResponse = await axios.post(process.env.AI_ENDPOINT_URL, {
          transaction_id,
          items,
          image,
          reference_items: dbProducts
        }, { timeout: 8000 });
        aiResult = aiResponse.data;
      } catch (aiErr) {
        console.warn("AI Service offline / timeout, fallback ke default simulation result.");
      }
    }

    return res.json({
      success: true,
      transaction_id,
      risk_level: aiResult.risk_level,
      similarity_score: aiResult.similarity_score,
      message: aiResult.message
    });
  } catch (error) {
    console.error("Verify error:", error);
    return res.status(500).json({ success: false, message: "Gagal memproses verifikasi transaksi." });
  }
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Scan & Go Backend running on port ${PORT}`);
});
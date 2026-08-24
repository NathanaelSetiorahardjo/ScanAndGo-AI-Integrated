const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

async function main() {
  await prisma.product.deleteMany();

  await prisma.product.createMany({
    data: [
      {
        sku: "AQUA600ML",
        barcode: "8886008101053", // Barcode fisik Aqua 600ml
        name: "Aqua 600ml",
        price: 4000.0,
        referenceImageUrl: "public/references/aqua.jpg",
      },
      {
        sku: "INDOMIE",
        barcode: "89988662001", // Barcode fisik Indomie
        name: "Indomie Goreng",
        price: 3500.0,
        referenceImageUrl: "public/references/indomie.jpg",
      },
      {
        sku: "OREO",
        barcode: "89910014140", // Barcode fisik Oreo
        name: "Oreo Vanilla",
        price: 8500.0,
        referenceImageUrl: "public/references/oreo.jpg",
      },
    ],
  });

  console.log("Database seeded successfully with retail SKU catalog!");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

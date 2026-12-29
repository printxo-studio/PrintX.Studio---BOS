const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function main() {
  console.log('Clearing all operational / dummy data from database...');
  console.log('(Preserving User accounts, ColleagueAccess, AccessAuditLog, and Setting records)');

  const models = [
    'auditLog', 'notification', 'sop', 'document', 'task',
    'inventoryItem', 'supplier', 'expense', 'payment', 'invoiceItem',
    'invoice', 'shipment', 'capa', 'defect', 'qualityInspection',
    'printJob', 'rndExperiment', 'rndProject', 'printProfile', 'calibration',
    'filamentSpool', 'material', 'printerMaintenance', 'printer', 'designFile',
    'productVersion', 'orderItem', 'order', 'quoteItem', 'quote',
    'complaint', 'lead', 'customer', 'product',
  ];

  await prisma.$transaction(async (tx) => {
    for (const model of models) {
      if (tx[model]) {
        const res = await tx[model].deleteMany();
        if (res.count > 0) {
          console.log(`  - Cleared ${res.count} rows from ${model}`);
        }
      }
    }
  });

  console.log('Done! Database is now clean and ready for real data.');
}

main()
  .catch((err) => {
    console.error('Failed to clear data:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

import { Router } from 'express';
import ExcelJS from 'exceljs';
import { db } from '../db.js';
import { requireAuth, requireRole } from './auth.js';

const router = Router();
router.use(requireAuth);

async function getMerchantIdForUser(userId) {
  const merchant = await db.orm.public.Merchant.first({ userId });
  return merchant ? merchant.id : null;
}

// Live KPI summary for the dashboard
router.get('/summary', async (req, res) => {
  const [balances, orders, incidents, counts, codRecords] = await Promise.all([
    db.orm.public.StockBalance.include('item').all(),
    db.orm.public.Order.all(),
    db.orm.public.Incident.all(),
    db.orm.public.StockCount.all(),
    db.orm.public.CodRecord.all(),
  ]);

  let scopedBalances = balances;
  let scopedOrders = orders;
  let scopedCod = codRecords;

  if (req.user.role === 'MERCHANT') {
    const merchantId = await getMerchantIdForUser(req.user.id);
    scopedBalances = merchantId ? balances.filter((b) => b.item?.merchantId === merchantId) : [];
    scopedOrders = merchantId ? orders.filter((o) => o.merchantId === merchantId) : [];
    scopedCod = [];
  } else if (req.user.role === 'COURIER') {
    scopedBalances = [];
    scopedOrders = orders.filter((o) => o.courierId === req.user.id);
    scopedCod = codRecords.filter((c) => c.courierId === req.user.id);
  }

  const totalUnitsOnHand = scopedBalances.reduce((s, b) => s + b.quantity, 0);
  const totalUnitsReserved = scopedBalances.reduce((s, b) => s + b.reservedQty, 0);
  const totalUnitsAvailable = totalUnitsOnHand - totalUnitsReserved;

  const ordersByStatus = {};
  for (const o of scopedOrders) {
    ordersByStatus[o.status] = (ordersByStatus[o.status] || 0) + 1;
  }

  // Average packing time (minutes): reservedAt -> packedAt
  const packDurations = scopedOrders
    .filter((o) => o.reservedAt && o.packedAt)
    .map((o) => (new Date(o.packedAt) - new Date(o.reservedAt)) / 60000);
  const avgPackMinutes = packDurations.length
    ? Number((packDurations.reduce((a, b) => a + b, 0) / packDurations.length).toFixed(1))
    : 0;

  // Average delivery time (hours): handedOverAt -> deliveredAt
  const deliveryDurations = scopedOrders
    .filter((o) => o.handedOverAt && o.deliveredAt)
    .map((o) => (new Date(o.deliveredAt) - new Date(o.handedOverAt)) / 3600000);
  const avgDeliveryHours = deliveryDurations.length
    ? Number((deliveryDurations.reduce((a, b) => a + b, 0) / deliveryDurations.length).toFixed(1))
    : 0;

  const openIncidents = ['ADMIN', 'WAREHOUSE_MANAGER', 'WAREHOUSE_STAFF', 'AUDITOR'].includes(req.user.role)
    ? incidents.filter((i) => i.status !== 'CLOSED').length
    : 0;

  const pendingCounts = ['ADMIN', 'WAREHOUSE_MANAGER', 'WAREHOUSE_STAFF', 'AUDITOR'].includes(req.user.role)
    ? counts.filter((c) => c.status === 'OPEN' || c.status === 'SUBMITTED').length
    : 0;

  const unsettledCodAmount = scopedCod
    .filter((c) => c.status === 'COLLECTED')
    .reduce((s, c) => s + Number(c.amount || 0), 0);

  res.json({
    totalUnitsOnHand,
    totalUnitsReserved,
    totalUnitsAvailable,
    totalOrders: scopedOrders.length,
    ordersByStatus,
    openIncidents,
    pendingCounts,
    unsettledCodAmount,
    avgPackMinutes,
    avgDeliveryHours,
  });
});

// Export live stock balances to Excel (.xlsx)
router.get('/export/stock', requireRole('ADMIN', 'WAREHOUSE_MANAGER', 'WAREHOUSE_STAFF', 'AUDITOR', 'MERCHANT'), async (req, res) => {
  let balances = await db.orm.public.StockBalance
    .include('item')
    .include('bin')
    .all();

  if (req.user.role === 'MERCHANT') {
    const merchantId = await getMerchantIdForUser(req.user.id);
    balances = merchantId ? balances.filter((b) => b.item?.merchantId === merchantId) : [];
  }

  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Stock Balances');
  sheet.columns = [
    { header: 'SKU', key: 'sku', width: 18 },
    { header: 'Item Name', key: 'name', width: 28 },
    { header: 'Bin Code', key: 'binCode', width: 20 },
    { header: 'Bin Type', key: 'binType', width: 18 },
    { header: 'Batch', key: 'batch', width: 15 },
    { header: 'On Hand', key: 'quantity', width: 12 },
    { header: 'Reserved', key: 'reservedQty', width: 12 },
    { header: 'Available', key: 'available', width: 12 },
  ];

  for (const b of balances) {
    sheet.addRow({
      sku: b.item?.sku || '',
      name: b.item?.name || '',
      binCode: b.bin?.code || '',
      binType: b.bin?.type || '',
      batch: b.batchNumber || '-',
      quantity: b.quantity,
      reservedQty: b.reservedQty,
      available: b.quantity - b.reservedQty,
    });
  }

  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', 'attachment; filename="tayf-stock.xlsx"');
  await workbook.xlsx.write(res);
  res.end();
});

// Export orders to Excel (.xlsx)
router.get('/export/orders', requireRole('ADMIN', 'WAREHOUSE_MANAGER', 'ACCOUNTANT', 'AUDITOR', 'MERCHANT'), async (req, res) => {
  let orders = await db.orm.public.Order
    .include('merchant')
    .include('courier', (u) => u.select('id', 'name'))
    .orderBy((o) => o.createdAt.desc())
    .all();

  if (req.user.role === 'MERCHANT') {
    const merchantId = await getMerchantIdForUser(req.user.id);
    orders = merchantId ? orders.filter((o) => o.merchantId === merchantId) : [];
  }

  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Orders');
  sheet.columns = [
    { header: 'Order #', key: 'orderNumber', width: 18 },
    { header: 'Parcel Code', key: 'parcelCode', width: 16 },
    { header: 'Status', key: 'status', width: 15 },
    { header: 'Merchant', key: 'merchant', width: 22 },
    { header: 'Customer', key: 'customerName', width: 20 },
    { header: 'Phone', key: 'customerPhone', width: 16 },
    { header: 'COD Amount', key: 'codAmount', width: 14 },
    { header: 'Courier', key: 'courier', width: 18 },
    { header: 'Created At', key: 'createdAt', width: 22 },
  ];

  for (const o of orders) {
    sheet.addRow({
      orderNumber: o.orderNumber,
      parcelCode: o.parcelCode || '-',
      status: o.status,
      merchant: o.merchant?.businessName || '',
      customerName: o.customerName,
      customerPhone: o.customerPhone,
      codAmount: o.codAmount,
      courier: o.courier?.name || '-',
      createdAt: new Date(o.createdAt).toISOString(),
    });
  }

  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', 'attachment; filename="tayf-orders.xlsx"');
  await workbook.xlsx.write(res);
  res.end();
});

export default router;
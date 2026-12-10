import 'dotenv/config';
import { DataSource } from 'typeorm';
import {
  WmsWarehouse,
  WmsUnitEntity,
  WmsCategoryEntity,
  WmsProductEntity,
  WmsRackEntity,
  WmsBinLocationEntity,
  WmsPartnerEntity,
  WmsStaffEntity,
  WmsVoucherEntity,
} from '../entities/wms.entities';

interface NewProductSpec {
  warehouseCode: string;
  code: string;
  name: string;
  categoryCode: string;
  unitCode: string;
  costPrice: number;
  sellingPrice: number;
  qty: number;
  minStockQty: number;
  barcode: string;
}

const NEW_PRODUCTS: NewProductSpec[] = [
  {
    warehouseCode: 'KHO-TT01',
    code: 'VT-LT007',
    name: 'Laptop UltraBook 14" Core i7 16GB/512GB',
    categoryCode: 'DM-DIENTU',
    unitCode: 'CHIEC',
    costPrice: 16500000,
    sellingPrice: 21900000,
    qty: 45,
    minStockQty: 20,
    barcode: '8936000000071',
  },
  {
    warehouseCode: 'KHO-TT01',
    code: 'VT-MTB008',
    name: 'Máy tính bảng ProTab 11" 128GB WiFi',
    categoryCode: 'DM-DIENTU',
    unitCode: 'CHIEC',
    costPrice: 7200000,
    sellingPrice: 9850000,
    qty: 52,
    minStockQty: 20,
    barcode: '8936000000088',
  },
  {
    warehouseCode: 'KHO-TT01',
    code: 'VT-RHB009',
    name: 'Robot hút bụi lau nhà thông minh LiDAR S8',
    categoryCode: 'DM-GIADUNG',
    unitCode: 'BO',
    costPrice: 5400000,
    sellingPrice: 7600000,
    qty: 44,
    minStockQty: 20,
    barcode: '8936000000095',
  },
  {
    warehouseCode: 'KHO-TT01',
    code: 'VT-MH010',
    name: 'Màn hình 27" 2K IPS 144Hz UltraSharp',
    categoryCode: 'DM-DIENTU',
    unitCode: 'CHIEC',
    costPrice: 4800000,
    sellingPrice: 6450000,
    qty: 48,
    minStockQty: 20,
    barcode: '8936000000101',
  },
  {
    warehouseCode: 'KHO-TT01',
    code: 'VT-NCD011',
    name: 'Nồi chiên không dầu 6.5L cảm ứng Digital',
    categoryCode: 'DM-GIADUNG',
    unitCode: 'CHIEC',
    costPrice: 1450000,
    sellingPrice: 2150000,
    qty: 56,
    minStockQty: 20,
    barcode: '8936000000118',
  },
  {
    warehouseCode: 'KHO-TT01',
    code: 'VT-SW012',
    name: 'Đồng hồ thông minh GPS Sport Watch Pro',
    categoryCode: 'DM-DIENTU',
    unitCode: 'CHIEC',
    costPrice: 2650000,
    sellingPrice: 3790000,
    qty: 58,
    minStockQty: 20,
    barcode: '8936000000125',
  },

  {
    warehouseCode: 'KHO-LK02',
    code: 'VT-BP013',
    name: 'Bàn phím cơ không dây RGB Hot-Swap 75%',
    categoryCode: 'DM-PHUKIEN',
    unitCode: 'CHIEC',
    costPrice: 980000,
    sellingPrice: 1490000,
    qty: 54,
    minStockQty: 20,
    barcode: '8936000000132',
  },
  {
    warehouseCode: 'KHO-LK02',
    code: 'VT-CH014',
    name: 'Chuột không dây Ergonomic Silent 4000DPI',
    categoryCode: 'DM-PHUKIEN',
    unitCode: 'CHIEC',
    costPrice: 420000,
    sellingPrice: 650000,
    qty: 60,
    minStockQty: 20,
    barcode: '8936000000149',
  },
  {
    warehouseCode: 'KHO-LK02',
    code: 'VT-SSD015',
    name: 'Ổ cứng SSD NVMe Gen4 1TB tốc độ cao',
    categoryCode: 'DM-PHUKIEN',
    unitCode: 'HOP',
    costPrice: 1350000,
    sellingPrice: 1890000,
    qty: 46,
    minStockQty: 20,
    barcode: '8936000000156',
  },
  {
    warehouseCode: 'KHO-LK02',
    code: 'VT-SDP016',
    name: 'Pin sạc dự phòng 20.000mAh PD 65W',
    categoryCode: 'DM-PHUKIEN',
    unitCode: 'CHIEC',
    costPrice: 560000,
    sellingPrice: 850000,
    qty: 55,
    minStockQty: 20,
    barcode: '8936000000163',
  },
  {
    warehouseCode: 'KHO-LK02',
    code: 'VT-HUB017',
    name: 'Bộ chia cổng USB-C 8-in-1 HDMI 4K',
    categoryCode: 'DM-PHUKIEN',
    unitCode: 'HOP',
    costPrice: 390000,
    sellingPrice: 590000,
    qty: 49,
    minStockQty: 20,
    barcode: '8936000000170',
  },
  {
    warehouseCode: 'KHO-LK02',
    code: 'VT-WF018',
    name: 'Bộ phát Wi-Fi 6 AX3000 Dual-Band Mesh',
    categoryCode: 'DM-DIENTU',
    unitCode: 'BO',
    costPrice: 1150000,
    sellingPrice: 1690000,
    qty: 42,
    minStockQty: 20,
    barcode: '8936000000187',
  },

  {
    warehouseCode: 'KHO-TP03',
    code: 'VT-LOA019',
    name: 'Loa Bluetooth di động chống nước IP67',
    categoryCode: 'DM-PHUKIEN',
    unitCode: 'CHIEC',
    costPrice: 820000,
    sellingPrice: 1250000,
    qty: 50,
    minStockQty: 20,
    barcode: '8936000000194',
  },
  {
    warehouseCode: 'KHO-TP03',
    code: 'VT-BDC020',
    name: 'Bàn chải điện sóng âm SonicCare Smart',
    categoryCode: 'DM-GIADUNG',
    unitCode: 'BO',
    costPrice: 540000,
    sellingPrice: 840000,
    qty: 58,
    minStockQty: 20,
    barcode: '8936000000200',
  },
  {
    warehouseCode: 'KHO-TP03',
    code: 'VT-MS021',
    name: 'Máy sấy tóc ion âm tốc độ cao 1600W',
    categoryCode: 'DM-GIADUNG',
    unitCode: 'CHIEC',
    costPrice: 690000,
    sellingPrice: 1050000,
    qty: 47,
    minStockQty: 20,
    barcode: '8936000000217',
  },
  {
    warehouseCode: 'KHO-TP03',
    code: 'VT-AS022',
    name: 'Ấm đun nước siêu tốc thủy tinh 1.8L giữ nhiệt',
    categoryCode: 'DM-GIADUNG',
    unitCode: 'CHIEC',
    costPrice: 380000,
    sellingPrice: 590000,
    qty: 53,
    minStockQty: 20,
    barcode: '8936000000224',
  },
  {
    warehouseCode: 'KHO-TP03',
    code: 'VT-QT023',
    name: 'Quạt đứng DC Inverter điều khiển từ xa',
    categoryCode: 'DM-GIADUNG',
    unitCode: 'CHIEC',
    costPrice: 1280000,
    sellingPrice: 1850000,
    qty: 43,
    minStockQty: 20,
    barcode: '8936000000231',
  },
  {
    warehouseCode: 'KHO-TP03',
    code: 'VT-DB024',
    name: 'Đèn bàn học chống cận LED cảm ứng thông minh',
    categoryCode: 'DM-GIADUNG',
    unitCode: 'CHIEC',
    costPrice: 310000,
    sellingPrice: 490000,
    qty: 59,
    minStockQty: 20,
    barcode: '8936000000248',
  },
];

async function run() {
  const ds = new DataSource({
    type: 'mysql',
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '3306', 10),
    username: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'logisim_arena',
    entities: [
      WmsWarehouse,
      WmsUnitEntity,
      WmsCategoryEntity,
      WmsProductEntity,
      WmsRackEntity,
      WmsBinLocationEntity,
      WmsPartnerEntity,
      WmsStaffEntity,
      WmsVoucherEntity,
    ],
    synchronize: false,
    charset: 'utf8mb4_unicode_ci',
  });

  await ds.initialize();
  console.log('Connected to MySQL:', process.env.DB_NAME || 'logisim_arena');

  const whRepo = ds.getRepository(WmsWarehouse);
  const unitRepo = ds.getRepository(WmsUnitEntity);
  const catRepo = ds.getRepository(WmsCategoryEntity);
  const prdRepo = ds.getRepository(WmsProductEntity);
  const rackRepo = ds.getRepository(WmsRackEntity);
  const binRepo = ds.getRepository(WmsBinLocationEntity);
  const partnerRepo = ds.getRepository(WmsPartnerEntity);
  const voucherRepo = ds.getRepository(WmsVoucherEntity);

  const warehouses = await whRepo.find();
  const units = await unitRepo.find();
  const categories = await catRepo.find();
  const partners = await partnerRepo.find();

  const whByCode = new Map(warehouses.map((w) => [w.code, w]));
  const unitByCode = new Map(units.map((u) => [u.code, u]));
  const catByCode = new Map(categories.map((c) => [c.code, c]));
  const supplierByCode = new Map(
    partners.filter((p) => p.type === 'SUPPLIER').map((p) => [p.code, p])
  );

  const fallbackUnit = units[0];
  const fallbackCat = categories[0];

  const insertedByWh = new Map<
    string,
    Array<{ product: WmsProductEntity; unitName: string; spec: NewProductSpec }>
  >();

  let createdProductsCount = 0;
  for (const spec of NEW_PRODUCTS) {
    const wh = whByCode.get(spec.warehouseCode);
    if (!wh) {
      console.warn(`Warehouse not found for code ${spec.warehouseCode}, skipping ${spec.code}`);
      continue;
    }

    let prd = await prdRepo.findOne({ where: { code: spec.code } });
    const unit = unitByCode.get(spec.unitCode) || fallbackUnit;
    const cat = catByCode.get(spec.categoryCode) || fallbackCat;

    if (!prd) {
      prd = await prdRepo.save(
        prdRepo.create({
          code: spec.code,
          name: spec.name,
          itemType: 'GOODS',
          categoryId: cat?.id || null,
          unitId: unit?.id || null,
          warehouseId: wh.id,
          costPrice: spec.costPrice,
          sellingPrice: spec.sellingPrice,
          minStockQty: spec.minStockQty,
          currentQty: spec.qty,
          barcode: spec.barcode,
        })
      );
      createdProductsCount++;
    } else {
      console.log(`Product ${spec.code} already exists, skipping product insert.`);
    }

    const bucket = insertedByWh.get(wh.code) || [];
    bucket.push({ product: prd, unitName: unit?.name || 'Chiếc', spec });
    insertedByWh.set(wh.code, bucket);
  }

  const voucherConfigByWh: Record<
    string,
    { voucherNo: string; date: string; supplierCode: string; note: string }
  > = {
    'KHO-TT01': {
      voucherNo: 'NK-2026-101',
      date: '2026-12-02',
      supplierCode: 'NCC-2026-01',
      note: 'Nhập bổ sung danh mục thiết bị điện tử & gia dụng thông minh về Kho Tổng Miền Bắc',
    },
    'KHO-LK02': {
      voucherNo: 'NK-2026-102',
      date: '2026-12-02',
      supplierCode: 'NCC-2026-01',
      note: 'Nhập bổ sung phụ kiện máy tính, lưu trữ SSD & thiết bị mạng về Kho Thiết Bị & Linh Kiện',
    },
    'KHO-TP03': {
      voucherNo: 'NK-2026-103',
      date: '2026-12-02',
      supplierCode: 'NCC-2026-03',
      note: 'Nhập bổ sung hàng gia dụng & tiêu dùng thông minh về Kho Hàng Tiêu Dùng & Phân Phối',
    },
  };

  let createdVouchersCount = 0;
  let createdBinsCount = 0;

  for (const [whCode, items] of insertedByWh.entries()) {
    const wh = whByCode.get(whCode)!;
    const vCfg = voucherConfigByWh[whCode];
    const supplier =
      supplierByCode.get(vCfg.supplierCode) ||
      partners.find((p) => p.type === 'SUPPLIER');

    const existingVoucher = await voucherRepo.findOne({
      where: { voucherNo: vCfg.voucherNo },
    });
    if (!existingVoucher && items.length > 0) {
      const lines = items.map(({ product, unitName, spec }) => ({
        productId: product.id,
        productCode: product.code,
        productName: product.name,
        unitName,
        quantity: spec.qty,
        cartonCount: Math.max(1, Math.ceil(spec.qty / 10)),
        unitPrice: spec.costPrice,
      }));
      const totalAmount = lines.reduce(
        (sum, l) => sum + Number(l.quantity) * Number(l.unitPrice),
        0
      );
      await voucherRepo.save(
        voucherRepo.create({
          kind: 'INBOUND',
          voucherNo: vCfg.voucherNo,
          date: vCfg.date,
          partnerCode: supplier?.code || 'NCC-2026-01',
          partnerName: supplier?.name || 'Công ty TNHH Phân Phối Công Nghệ Á Châu',
          deliveryPerson: supplier?.contactPerson || 'Trần Minh Đức',
          address: supplier?.address || wh.address,
          reasonType: 'SALE',
          warehouseId: wh.id,
          picName: wh.managerName || 'Thủ kho',
          createdBy: 'Admin Management',
          note: vCfg.note,
          status: 'COMPLETED',
          lines,
          totalAmount,
        })
      );
      createdVouchersCount++;
    }

    const whRacks = await rackRepo.find({
      where: { warehouseId: wh.id },
      order: { code: 'ASC' },
    });
    const existingBins = await binRepo.find({ where: { warehouseId: wh.id } });
    const occupiedBinCodes = new Set(existingBins.map((b) => b.binCode));
    const existingProductBinIds = new Set(existingBins.map((b) => b.productId));

    const freeSlots: Array<{ row: string; col: number; tier: number; binCode: string }> = [];
    for (const r of whRacks) {
      for (let col = 1; col <= r.columns; col++) {
        for (let tier = 1; tier <= r.tiers; tier++) {
          const binCode = `${r.code}-${String(col).padStart(2, '0')}-T${tier}`;
          if (!occupiedBinCodes.has(binCode)) {
            freeSlots.push({ row: r.code, col, tier, binCode });
          }
        }
      }
    }

    let slotIdx = 0;
    for (const { product, spec } of items) {
      if (existingProductBinIds.has(product.id)) continue;
      if (slotIdx >= freeSlots.length) {
        console.warn(`No free rack slot left in ${whCode} for ${product.code}`);
        continue;
      }
      const sl = freeSlots[slotIdx++];
      await binRepo.save(
        binRepo.create({
          warehouseId: wh.id,
          binCode: sl.binCode,
          row: sl.row,
          col: sl.col,
          tier: sl.tier,
          productId: product.id,
          qty: spec.qty,
          note: `Lô nhập ${vCfg.voucherNo}`,
        })
      );
      createdBinsCount++;
    }
  }

  const totalProductsNow = await prdRepo.count();
  console.log(
    JSON.stringify(
      {
        createdProductsCount,
        createdVouchersCount,
        createdBinsCount,
        totalProductsNow,
      },
      null,
      2
    )
  );

  await ds.destroy();
}

run().catch((err) => {
  console.error('Seed error:', err);
  process.exit(1);
});


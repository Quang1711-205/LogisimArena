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

const BALANCED_STOCK_BY_CODE: Record<string, { qty: number; minStockQty?: number }> = {
  'VT-DT001': { qty: 35, minStockQty: 15 },
  'VT-SAC002': { qty: 40, minStockQty: 20 },
  'VT-MLK003': { qty: 18, minStockQty: 20 }, // 1 low-stock alert SKU
  'VT-CARTON04': { qty: 10, minStockQty: 8 }, // Unit "Thùng" (1:1) -> 10 slots instead of 60!
  'VT-LT007': { qty: 35, minStockQty: 20 },
  'VT-MTB008': { qty: 42, minStockQty: 20 },
  'VT-RHB009': { qty: 34, minStockQty: 20 },
  'VT-MH010': { qty: 38, minStockQty: 20 },
  'VT-NCD011': { qty: 45, minStockQty: 20 },
  'VT-SW012': { qty: 46, minStockQty: 20 },

  'VT-TAI005': { qty: 50, minStockQty: 20 },
  'VT-BP013': { qty: 44, minStockQty: 20 },
  'VT-CH014': { qty: 50, minStockQty: 20 },
  'VT-SSD015': { qty: 38, minStockQty: 20 },
  'VT-SDP016': { qty: 45, minStockQty: 20 },
  'VT-HUB017': { qty: 42, minStockQty: 20 },
  'VT-WF018': { qty: 36, minStockQty: 20 },

  'VT-CAM006': { qty: 35, minStockQty: 15 },
  'VT-LOA019': { qty: 42, minStockQty: 20 },
  'VT-BDC020': { qty: 48, minStockQty: 20 },
  'VT-MS021': { qty: 37, minStockQty: 20 },
  'VT-AS022': { qty: 43, minStockQty: 20 },
  'VT-QT023': { qty: 35, minStockQty: 20 },
  'VT-DB024': { qty: 46, minStockQty: 20 },
};

function computeCartons(unitName: string, qty: number): number {
  const lower = (unitName || '').trim().toLowerCase();
  const isWhole =
    lower.includes('thùng') ||
    lower.includes('kiện') ||
    lower.includes('pallet') ||
    lower.includes('bao');
  return Math.max(1, Math.ceil(qty / (isWhole ? 1 : 10)));
}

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
  const whRepo = ds.getRepository(WmsWarehouse);
  const unitRepo = ds.getRepository(WmsUnitEntity);
  const prdRepo = ds.getRepository(WmsProductEntity);
  const rackRepo = ds.getRepository(WmsRackEntity);

  const warehouses = await whRepo.find({ order: { code: 'ASC' } });
  const units = await unitRepo.find();
  const unitById = new Map(units.map((u) => [u.id, u.name]));
  const products = await prdRepo.find({ order: { code: 'ASC' } });

  let updated = 0;
  for (const p of products) {
    const spec = BALANCED_STOCK_BY_CODE[p.code];
    if (!spec) continue;
    p.currentQty = spec.qty;
    if (spec.minStockQty !== undefined) {
      p.minStockQty = spec.minStockQty;
    }
    await prdRepo.save(p);
    updated++;
  }

  const audit: any[] = [];
  for (const wh of warehouses) {
    const whRacks = await rackRepo.find({ where: { warehouseId: wh.id } });
    const totalSlots = whRacks.reduce(
      (s, r) => s + Number(r.columns) * Number(r.tiers) * Number(r.slotsPerBay || 1),
      0
    );
    const whPrds = products.filter((p) => p.warehouseId === wh.id && p.itemType !== 'SERVICE');
    const existingCartons = whPrds.reduce((s, p) => {
      const uName = (p.unitId && unitById.get(p.unitId)) || 'Chiếc';
      return s + computeCartons(uName, Number(p.currentQty || 0));
    }, 0);
    audit.push({
      warehouse: `${wh.code} (${wh.name})`,
      skuCount: whPrds.length,
      totalSlots,
      existingCartons,
      freeSlotsForInboundSim: totalSlots - existingCartons,
      occupancyPct: `${Math.round((existingCartons / Math.max(1, totalSlots)) * 100)}%`,
    });
  }

  console.log(`Updated ${updated} products.`);
  console.table(audit);
  await ds.destroy();
}

run().catch((err) => {
  console.error('Rebalance error:', err);
  process.exit(1);
});


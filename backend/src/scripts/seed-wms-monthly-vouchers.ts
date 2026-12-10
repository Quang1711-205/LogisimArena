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

const SUPPLIER_BY_WH: Record<string, string> = {
  'KHO-TT01': 'NCC-2026-01',
  'KHO-LK02': 'NCC-2026-01',
  'KHO-TP03': 'NCC-2026-03',
};

const CUSTOMER_BY_WH_AND_MONTH: Record<string, string[]> = {
  'KHO-TT01': ['KH-2026-01', 'KH-2026-02', 'KH-2026-01', 'KH-2026-03', 'KH-2026-01', 'KH-2026-02'],
  'KHO-LK02': ['KH-2026-03', 'KH-2026-01', 'KH-2026-02', 'KH-2026-01', 'KH-2026-03', 'KH-2026-01'],
  'KHO-TP03': ['KH-2026-02', 'KH-2026-03', 'KH-2026-02', 'KH-2026-01', 'KH-2026-02', 'KH-2026-03'],
};

const MONTHLY_PLAN = [
  { ym: '2026-06', inDay: '03', outDay: '18', inFactor: 0.86, outFactor: 0.66, label: 'Tháng 06/2026' },
  { ym: '2026-07', inDay: '04', outDay: '20', inFactor: 0.72, outFactor: 0.58, label: 'Tháng 07/2026' },
  { ym: '2026-08', inDay: '03', outDay: '19', inFactor: 0.78, outFactor: 0.64, label: 'Tháng 08/2026' },
  { ym: '2026-09', inDay: '05', outDay: '22', inFactor: 0.84, outFactor: 0.71, label: 'Tháng 09/2026' },
  { ym: '2026-10', inDay: '04', outDay: '21', inFactor: 0.79, outFactor: 0.67, label: 'Tháng 10/2026' },
  { ym: '2026-11', inDay: '03', outDay: '24', inFactor: 0.88, outFactor: 0.75, label: 'Tháng 11/2026' },
];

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
  console.log('Connected to MySQL:', process.env.DB_NAME || 'logisim_arena');

  const whRepo = ds.getRepository(WmsWarehouse);
  const unitRepo = ds.getRepository(WmsUnitEntity);
  const prdRepo = ds.getRepository(WmsProductEntity);
  const rackRepo = ds.getRepository(WmsRackEntity);
  const binRepo = ds.getRepository(WmsBinLocationEntity);
  const partnerRepo = ds.getRepository(WmsPartnerEntity);
  const voucherRepo = ds.getRepository(WmsVoucherEntity);

  const warehouses = await whRepo.find({ order: { code: 'ASC' } });
  const units = await unitRepo.find();
  const products = await prdRepo.find({ order: { code: 'ASC' } });
  const partners = await partnerRepo.find();

  const unitById = new Map(units.map((u) => [u.id, u.name]));
  const whById = new Map(warehouses.map((w) => [w.id, w]));
  const whByCode = new Map(warehouses.map((w) => [w.code, w]));
  const partnerByCode = new Map(partners.map((p) => [p.code, p]));

  const physicalProducts = products.filter((p) => p.itemType !== 'SERVICE');
  if (physicalProducts.length === 0) {
    throw new Error('No physical products found in wms_products!');
  }

  const targetStockByPrdId = new Map<string, number>();
  for (const p of physicalProducts) {
    let target = Number(p.currentQty || 45);
    if (target <= 0) target = 45;
    targetStockByPrdId.set(p.id, target);
  }

  const productsByWhCode = new Map<string, WmsProductEntity[]>();
  for (const wh of warehouses) {
    productsByWhCode.set(wh.code, []);
  }
  for (const p of physicalProducts) {
    const wh = (p.warehouseId && whById.get(p.warehouseId)) || warehouses[0];
    if (!p.warehouseId && wh) {
      p.warehouseId = wh.id;
      await prdRepo.save(p);
    }
    const list = productsByWhCode.get(wh.code) || [];
    list.push(p);
    productsByWhCode.set(wh.code, list);
  }

  await voucherRepo.clear();

  const runningStockByPrdId = new Map<string, number>();
  physicalProducts.forEach((p) => runningStockByPrdId.set(p.id, 0));

  let inSeq = 1;
  let outSeq = 1;
  const createdVouchers: WmsVoucherEntity[] = [];

  for (let mIdx = 0; mIdx < MONTHLY_PLAN.length; mIdx++) {
    const mp = MONTHLY_PLAN[mIdx];
    const isLastFullMonth = mIdx === MONTHLY_PLAN.length - 1;

    for (let wIdx = 0; wIdx < warehouses.length; wIdx++) {
      const wh = warehouses[wIdx];
      const whProducts = productsByWhCode.get(wh.code) || [];
      if (whProducts.length === 0) continue;

      const supCode = SUPPLIER_BY_WH[wh.code] || 'NCC-2026-01';
      const supplier = partnerByCode.get(supCode) || partners.find((p) => p.type === 'SUPPLIER')!;
      const cusCode =
        (CUSTOMER_BY_WH_AND_MONTH[wh.code] && CUSTOMER_BY_WH_AND_MONTH[wh.code][mIdx]) ||
        'KH-2026-01';
      const customer = partnerByCode.get(cusCode) || partners.find((p) => p.type === 'CUSTOMER')!;

      const inLines: any[] = [];
      const outLines: any[] = [];

      for (const p of whProducts) {
        const uName = (p.unitId && unitById.get(p.unitId)) || 'Chiếc';
        const targetEnd = targetStockByPrdId.get(p.id) || 45;
        const prevStock = runningStockByPrdId.get(p.id) || 0;

        const inQty = Math.max(8, Math.round(targetEnd * mp.inFactor));
        let outQty: number;
        if (isLastFullMonth && wh.code !== 'KHO-TT01') {
          outQty = Math.max(1, prevStock + inQty - targetEnd);
        } else {
          outQty = Math.max(5, Math.round(targetEnd * mp.outFactor));
          if (prevStock + inQty - outQty < Math.max(5, Math.floor(targetEnd * 0.2))) {
            outQty = Math.max(1, prevStock + inQty - Math.max(5, Math.floor(targetEnd * 0.2)));
          }
        }

        runningStockByPrdId.set(p.id, prevStock + inQty - outQty);

        inLines.push({
          productId: p.id,
          productCode: p.code,
          productName: p.name,
          unitName: uName,
          quantity: inQty,
          cartonCount: computeCartons(uName, inQty),
          unitPrice: Number(p.costPrice),
        });

        outLines.push({
          productId: p.id,
          productCode: p.code,
          productName: p.name,
          unitName: uName,
          quantity: outQty,
          cartonCount: computeCartons(uName, outQty),
          unitPrice: Number(p.sellingPrice),
        });
      }

      const inTotal = inLines.reduce((s, l) => s + l.quantity * l.unitPrice, 0);
      const outTotal = outLines.reduce((s, l) => s + l.quantity * l.unitPrice, 0);

      const inDayNum = String(Number(mp.inDay) + wIdx).padStart(2, '0');
      const outDayNum = String(Number(mp.outDay) + wIdx).padStart(2, '0');

      const inVoucher = voucherRepo.create({
        kind: 'INBOUND',
        voucherNo: `NK-2026-${String(inSeq++).padStart(3, '0')}`,
        date: `${mp.ym}-${inDayNum}`,
        partnerCode: supplier.code,
        partnerName: supplier.name,
        deliveryPerson: supplier.contactPerson,
        address: supplier.address,
        reasonType: 'SALE',
        warehouseId: wh.id,
        picName: wh.managerName || 'Thủ kho',
        createdBy: 'Admin Management',
        note: `Nhập hàng định kỳ ${mp.label} tại ${wh.name}`,
        status: 'COMPLETED',
        lines: inLines,
        totalAmount: inTotal,
      });

      const outVoucher = voucherRepo.create({
        kind: 'OUTBOUND',
        voucherNo: `XK-2026-${String(outSeq++).padStart(3, '0')}`,
        date: `${mp.ym}-${outDayNum}`,
        partnerCode: customer.code,
        partnerName: customer.name,
        deliveryPerson: customer.contactPerson,
        address: customer.address,
        reasonType: 'SALE',
        warehouseId: wh.id,
        picName: wh.managerName || 'Thủ kho',
        createdBy: 'Admin Management',
        note: `Xuất bán hàng định kỳ ${mp.label} cho ${customer.name}`,
        status: 'COMPLETED',
        lines: outLines,
        totalAmount: outTotal,
      });

      createdVouchers.push(inVoucher, outVoucher);
    }
  }

  const wh1 = whByCode.get('KHO-TT01') || warehouses[0];
  const wh2 = whByCode.get('KHO-LK02') || warehouses[1] || warehouses[0];
  const wh3 = whByCode.get('KHO-TP03') || warehouses[2] || warehouses[0];

  const wh1Prds = productsByWhCode.get(wh1.code) || [];
  const wh2Prds = productsByWhCode.get(wh2.code) || [];
  const wh3Prds = productsByWhCode.get(wh3.code) || [];

  const ncc1 = partnerByCode.get('NCC-2026-01') || partners.find((p) => p.type === 'SUPPLIER')!;
  const ncc3 = partnerByCode.get('NCC-2026-03') || ncc1;
  const kh1 = partnerByCode.get('KH-2026-01') || partners.find((p) => p.type === 'CUSTOMER')!;
  const kh2 = partnerByCode.get('KH-2026-02') || kh1;
  const kh3 = partnerByCode.get('KH-2026-03') || kh1;

  const decApprovedPrds = wh1Prds;
  const decInApprovedLines = decApprovedPrds.map((p) => {
    const uName = (p.unitId && unitById.get(p.unitId)) || 'Chiếc';
    const targetEnd = targetStockByPrdId.get(p.id) || 45;
    const q = Math.max(12, Math.round(targetEnd * 0.85));
    runningStockByPrdId.set(p.id, (runningStockByPrdId.get(p.id) || 0) + q);
    return {
      productId: p.id,
      productCode: p.code,
      productName: p.name,
      unitName: uName,
      quantity: q,
      cartonCount: computeCartons(uName, q),
      unitPrice: Number(p.costPrice),
    };
  });
  const decOutApprovedLines = decApprovedPrds.map((p) => {
    const uName = (p.unitId && unitById.get(p.unitId)) || 'Chiếc';
    const targetEnd = targetStockByPrdId.get(p.id) || 45;
    const curStock = runningStockByPrdId.get(p.id) || 0;
    const q = Math.max(1, curStock - targetEnd);
    runningStockByPrdId.set(p.id, Math.max(0, curStock - q));
    return {
      productId: p.id,
      productCode: p.code,
      productName: p.name,
      unitName: uName,
      quantity: q,
      cartonCount: computeCartons(uName, q),
      unitPrice: Number(p.sellingPrice),
    };
  });

  createdVouchers.push(
    voucherRepo.create({
      kind: 'INBOUND',
      voucherNo: `NK-2026-${String(inSeq++).padStart(3, '0')}`,
      date: '2026-12-01',
      partnerCode: ncc1.code,
      partnerName: ncc1.name,
      deliveryPerson: ncc1.contactPerson,
      address: ncc1.address,
      reasonType: 'SALE',
      warehouseId: wh1.id,
      picName: wh1.managerName || 'Nguyễn Văn Hải',
      createdBy: 'Admin Management',
      note: 'Phiếu nhập kho đầu Tháng 12/2026 (đã duyệt ghi sổ)',
      status: 'COMPLETED',
      lines: decInApprovedLines,
      totalAmount: decInApprovedLines.reduce((s, l) => s + l.quantity * l.unitPrice, 0),
    }),
    voucherRepo.create({
      kind: 'OUTBOUND',
      voucherNo: `XK-2026-${String(outSeq++).padStart(3, '0')}`,
      date: '2026-12-02',
      partnerCode: kh1.code,
      partnerName: kh1.name,
      deliveryPerson: kh1.contactPerson,
      address: kh1.address,
      reasonType: 'SALE',
      warehouseId: wh1.id,
      picName: wh1.managerName || 'Nguyễn Văn Hải',
      createdBy: 'Admin Management',
      note: 'Phiếu xuất bán hàng đầu Tháng 12/2026 (đã duyệt ghi sổ)',
      status: 'COMPLETED',
      lines: decOutApprovedLines,
      totalAmount: decOutApprovedLines.reduce((s, l) => s + l.quantity * l.unitPrice, 0),
    })
  );

  const makeLines = (prds: WmsProductEntity[], qtys: number[], isSale: boolean) =>
    prds.map((p, idx) => {
      const uName = (p.unitId && unitById.get(p.unitId)) || 'Chiếc';
      const q = qtys[idx] || 15;
      return {
        productId: p.id,
        productCode: p.code,
        productName: p.name,
        unitName: uName,
        quantity: q,
        cartonCount: computeCartons(uName, q),
        unitPrice: isSale ? Number(p.sellingPrice) : Number(p.costPrice),
      };
    });

  const draftIn1Lines = makeLines(wh2Prds.slice(0, 2), [20, 15], false);
  const draftIn2Lines = makeLines(wh3Prds.slice(0, 2), [25, 18], false);
  const draftOut1Lines = makeLines(wh2Prds.slice(0, 2), [15, 14], true);
  const draftOut2Lines = makeLines(wh3Prds.slice(0, 2), [16, 12], true);

  createdVouchers.push(
    voucherRepo.create({
      kind: 'INBOUND',
      voucherNo: `NK-2026-${String(inSeq++).padStart(3, '0')}`,
      date: '2026-12-02',
      partnerCode: ncc1.code,
      partnerName: ncc1.name,
      deliveryPerson: ncc1.contactPerson,
      address: ncc1.address,
      reasonType: 'SALE',
      warehouseId: wh2.id,
      picName: wh2.managerName || 'Trần Thị Thu Hương',
      createdBy: 'Admin Management',
      note: 'Phiếu nhập bổ sung linh kiện Tháng 12 (Chờ mô phỏng & duyệt)',
      status: 'DRAFT',
      lines: draftIn1Lines,
      totalAmount: draftIn1Lines.reduce((s, l) => s + l.quantity * l.unitPrice, 0),
    }),
    voucherRepo.create({
      kind: 'INBOUND',
      voucherNo: `NK-2026-${String(inSeq++).padStart(3, '0')}`,
      date: '2026-12-02',
      partnerCode: ncc3.code,
      partnerName: ncc3.name,
      deliveryPerson: ncc3.contactPerson,
      address: ncc3.address,
      reasonType: 'SALE',
      warehouseId: wh3.id,
      picName: wh3.managerName || 'Lê Minh Tuấn',
      createdBy: 'Admin Management',
      note: 'Phiếu nhập bổ sung hàng gia dụng Tháng 12 (Chờ mô phỏng & duyệt)',
      status: 'DRAFT',
      lines: draftIn2Lines,
      totalAmount: draftIn2Lines.reduce((s, l) => s + l.quantity * l.unitPrice, 0),
    }),
    voucherRepo.create({
      kind: 'OUTBOUND',
      voucherNo: `XK-2026-${String(outSeq++).padStart(3, '0')}`,
      date: '2026-12-02',
      partnerCode: kh3.code,
      partnerName: kh3.name,
      deliveryPerson: kh3.contactPerson,
      address: kh3.address,
      reasonType: 'SALE',
      warehouseId: wh2.id,
      picName: wh2.managerName || 'Trần Thị Thu Hương',
      createdBy: 'Admin Management',
      note: 'Đơn xuất thiết bị điện tử cho Đại lý Tháng 12 (Chờ mô phỏng & duyệt)',
      status: 'DRAFT',
      lines: draftOut1Lines,
      totalAmount: draftOut1Lines.reduce((s, l) => s + l.quantity * l.unitPrice, 0),
    }),
    voucherRepo.create({
      kind: 'OUTBOUND',
      voucherNo: `XK-2026-${String(outSeq++).padStart(3, '0')}`,
      date: '2026-12-02',
      partnerCode: kh2.code,
      partnerName: kh2.name,
      deliveryPerson: kh2.contactPerson,
      address: kh2.address,
      reasonType: 'SALE',
      warehouseId: wh3.id,
      picName: wh3.managerName || 'Lê Minh Tuấn',
      createdBy: 'Admin Management',
      note: 'Đơn xuất hàng gia dụng cho TTTM Vincom Tháng 12 (Chờ mô phỏng & duyệt)',
      status: 'DRAFT',
      lines: draftOut2Lines,
      totalAmount: draftOut2Lines.reduce((s, l) => s + l.quantity * l.unitPrice, 0),
    })
  );

  await voucherRepo.save(createdVouchers);

  for (const p of physicalProducts) {
    const exactQty = Math.max(0, runningStockByPrdId.get(p.id) || 0);
    p.currentQty = exactQty;
    await prdRepo.save(p);
  }

  await binRepo.clear();
  for (const wh of warehouses) {
    const whRacks = await rackRepo.find({
      where: { warehouseId: wh.id },
      order: { code: 'ASC' },
    });
    const slots: Array<{ row: string; col: number; tier: number; binCode: string }> = [];
    for (const r of whRacks) {
      for (let col = 1; col <= r.columns; col++) {
        for (let tier = 1; tier <= r.tiers; tier++) {
          slots.push({
            row: r.code,
            col,
            tier,
            binCode: `${r.code}-${String(col).padStart(2, '0')}-T${tier}`,
          });
        }
      }
    }
    const whPrds = (productsByWhCode.get(wh.code) || []).filter(
      (p) => (runningStockByPrdId.get(p.id) || 0) > 0
    );
    for (let i = 0; i < whPrds.length && i < slots.length; i++) {
      const p = whPrds[i];
      const sl = slots[i];
      await binRepo.save(
        binRepo.create({
          warehouseId: wh.id,
          binCode: sl.binCode,
          row: sl.row,
          col: sl.col,
          tier: sl.tier,
          productId: p.id,
          qty: runningStockByPrdId.get(p.id) || 0,
          note: `Tồn kho đồng bộ kỳ T06-T12/2026`,
        })
      );
    }
  }

  const months = ['2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12'];
  const costMap = new Map(physicalProducts.map((p) => [p.id, Number(p.costPrice)]));
  const cumQty = new Map<string, number>();
  let grandIn = 0;
  let grandOut = 0;
  let grandCogs = 0;

  const summaryRows = months.map((ym) => {
    const mIn = createdVouchers.filter(
      (v) => v.status === 'COMPLETED' && v.kind === 'INBOUND' && v.date.startsWith(ym)
    );
    const mOut = createdVouchers.filter(
      (v) => v.status === 'COMPLETED' && v.kind === 'OUTBOUND' && v.date.startsWith(ym)
    );
    const mDraft = createdVouchers.filter(
      (v) => v.status === 'DRAFT' && v.date.startsWith(ym)
    );
    let inVal = 0;
    let outVal = 0;
    for (const v of mIn) {
      inVal += v.totalAmount;
      for (const l of v.lines) {
        cumQty.set(l.productId, (cumQty.get(l.productId) || 0) + Number(l.quantity));
      }
    }
    for (const v of mOut) {
      outVal += v.totalAmount;
      for (const l of v.lines) {
        cumQty.set(l.productId, Math.max(0, (cumQty.get(l.productId) || 0) - Number(l.quantity)));
        grandCogs += Number(l.quantity) * (costMap.get(l.productId) || 0);
      }
    }
    let endStockVal = 0;
    cumQty.forEach((q, pid) => {
      endStockVal += q * (costMap.get(pid) || 0);
    });
    grandIn += inVal;
    grandOut += outVal;
    return {
      month: ym,
      approvedIn: mIn.length,
      approvedOut: mOut.length,
      draftCount: mDraft.length,
      inboundM: Math.round(inVal / 1_000_000),
      outboundM: Math.round(outVal / 1_000_000),
      endStockM: Math.round(endStockVal / 1_000_000),
    };
  });

  const finalStockVal = Array.from(cumQty.entries()).reduce(
    (s, [pid, q]) => s + q * (costMap.get(pid) || 0),
    0
  );

  console.log('\n=== MONTHLY FINANCIAL SUMMARY (TRIEU VND) ===');
  console.table(summaryRows);
  console.log({
    totalVouchers: createdVouchers.length,
    grandInboundM: Math.round(grandIn / 1_000_000),
    grandOutboundM: Math.round(grandOut / 1_000_000),
    grossProfitM: Math.round((grandOut - grandCogs) / 1_000_000),
    finalEndingStockM: Math.round(finalStockVal / 1_000_000),
  });

  await ds.destroy();
}

run().catch((err) => {
  console.error('Seed monthly vouchers error:', err);
  process.exit(1);
});


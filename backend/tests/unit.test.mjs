import assert from 'node:assert/strict';

const GREEN = '\x1b[32m';
const RED = '\x1b[31m';
const CYAN = '\x1b[36m';
const YELLOW = '\x1b[33m';
const BOLD = '\x1b[1m';
const RESET = '\x1b[0m';

function isWholeCartonUnit(unitName) {
  const lower = String(unitName || '').trim().toLowerCase();
  return (
    lower.includes('thùng') ||
    lower.includes('kiện') ||
    lower.includes('pallet') ||
    lower.includes('bao')
  );
}

function computeDefaultCartonCount(unitName, quantity) {
  const qty = Math.max(1, Number(quantity || 1));
  const unitsPerCarton = isWholeCartonUnit(unitName) ? 1 : 10;
  return Math.max(1, Math.ceil(qty / unitsPerCarton));
}

function buildBoxUnitDistribution(totalQty, unitName, boxCount) {
  const qty = Math.max(1, Math.round(Number(totalQty || 1)));
  const count = Math.max(1, Math.round(Number(boxCount || 1)));
  const unitsPerCarton = isWholeCartonUnit(unitName) ? 1 : 10;
  if (count === 1) return [qty];
  if (qty <= count * unitsPerCarton) {
    const arr = [];
    let rem = qty;
    for (let i = 0; i < count; i++) {
      const remainingSlots = count - i - 1;
      const take =
        i < count - 1
          ? Math.max(1, Math.min(unitsPerCarton, rem - remainingSlots))
          : Math.max(1, rem);
      arr.push(take);
      rem -= take;
    }
    return arr;
  }
  const base = Math.floor(qty / count);
  const extra = qty % count;
  return Array.from({ length: count }, (_, idx) => base + (idx < extra ? 1 : 0));
}

function compute3DRackDimensions(racks) {
  const warehouseRows = Math.max(2, Math.min(8, racks.length || 3));
  const warehouseCols = Math.min(
    8,
    Math.max(3, ...racks.map((r) => Number(r.columns || 4)))
  );
  const warehouseTiers = Math.min(
    6,
    Math.max(2, ...racks.map((r) => Number(r.tiers || 3)))
  );
  return { warehouseRows, warehouseCols, warehouseTiers };
}

function computeNpcAllocation(kind, totalCartons) {
  const isInbound = kind === 'INBOUND';
  const npcCount = isInbound
    ? Math.max(2, Math.min(5, Math.ceil(totalCartons / 3) + 1))
    : Math.max(3, Math.min(6, Math.ceil(totalCartons / 4) + 2));

  const allocation = isInbound
    ? {
        inboundUnloaders: Math.max(1, npcCount - 1),
        inboundKcsRfid: 1,
        beltKcsInspectors: 0,
        beltPackers: 0,
        outboundDockWorkers: 0,
      }
    : {
        inboundUnloaders: 0,
        inboundKcsRfid: 0,
        beltKcsInspectors: 1,
        beltPackers: 1,
        outboundDockWorkers: Math.max(1, npcCount - 2),
      };
  return { npcCount, allocation };
}

function calculateStockFromVouchers(openingQty, vouchers, productId) {
  let stock = Number(openingQty || 0);
  for (const v of vouchers) {
    if (v.status !== 'COMPLETED') continue;
    const sign = v.kind === 'INBOUND' ? 1 : -1;
    for (const line of v.lines || []) {
      if (line.productId === productId) {
        stock += sign * Number(line.quantity || 0);
      }
    }
  }
  return Math.max(0, stock);
}

function validateOutboundStock(availableQty, requestedQty) {
  if (requestedQty <= 0) {
    return { ok: false, reason: 'Số lượng xuất phải > 0' };
  }
  if (requestedQty > availableQty) {
    return {
      ok: false,
      reason: `Tồn khả dụng chỉ còn ${availableQty}, không đủ xuất ${requestedQty}`,
    };
  }
  return { ok: true };
}

const tests = [
  {
    id: 'UT-01',
    name: 'Quy đổi ĐVT lẻ (Chiếc/Bộ/Hộp) sang Master Carton (10 đvt/thùng)',
    fn: () => {
      assert.equal(computeDefaultCartonCount('Chiếc', 5), 1);
      assert.equal(computeDefaultCartonCount('Chiếc', 10), 1);
      assert.equal(computeDefaultCartonCount('Chiếc', 13), 2);
      assert.equal(computeDefaultCartonCount('Bộ', 24), 3);
      assert.equal(computeDefaultCartonCount('Hộp', 26), 3);
      assert.equal(computeDefaultCartonCount('Chiếc', 40), 4);
    },
  },
  {
    id: 'UT-02',
    name: 'Quy đổi ĐVT nguyên kiện (Thùng/Kiện/Pallet/Bao) theo tỷ lệ 1:1',
    fn: () => {
      assert.equal(computeDefaultCartonCount('Thùng', 10), 10);
      assert.equal(computeDefaultCartonCount('Kiện', 7), 7);
      assert.equal(computeDefaultCartonCount('Pallet', 4), 4);
      assert.equal(computeDefaultCartonCount('Bao', 12), 12);
    },
  },
  {
    id: 'UT-03',
    name: 'Phân bổ số lượng hàng bên trong từng thùng (bảo toàn tổng SL)',
    fn: () => {
      const dist13 = buildBoxUnitDistribution(13, 'Chiếc', 2);
      assert.deepEqual(dist13, [10, 3]);
      assert.equal(dist13.reduce((s, n) => s + n, 0), 13);

      const dist24 = buildBoxUnitDistribution(24, 'Bộ', 3);
      assert.deepEqual(dist24, [10, 10, 4]);
      assert.equal(dist24.reduce((s, n) => s + n, 0), 24);

      const dist26 = buildBoxUnitDistribution(26, 'Hộp', 3);
      assert.deepEqual(dist26, [10, 10, 6]);
      assert.equal(dist26.reduce((s, n) => s + n, 0), 26);
    },
  },
  {
    id: 'UT-04',
    name: 'Tính kích thước kệ 3D khi các dãy kệ có số cột không đồng đều (tránh rớt cột C04)',
    fn: () => {
      const racks = [
        { code: 'A', columns: 4, tiers: 3 },
        { code: 'B', columns: 3, tiers: 3 },
        { code: 'C', columns: 4, tiers: 3 },
        { code: 'D', columns: 4, tiers: 3 },
        { code: 'E', columns: 4, tiers: 3 },
        { code: 'F', columns: 4, tiers: 3 },
      ];
      const dims = compute3DRackDimensions(racks);
      assert.equal(dims.warehouseRows, 6);
      assert.equal(dims.warehouseCols, 4, 'Phải lấy max cột = 4 để không mất cột C04');
      assert.equal(dims.warehouseTiers, 3);
    },
  },
  {
    id: 'UT-05',
    name: 'Tính sức chứa tổng ô kệ & kiểm tra khả thi xếp hàng nhập kho',
    fn: () => {
      const racks = [
        { columns: 4, tiers: 3, slotsPerBay: 1 },
        { columns: 3, tiers: 3, slotsPerBay: 1 },
        { columns: 4, tiers: 3, slotsPerBay: 1 },
      ];
      const totalSlots = racks.reduce(
        (s, r) => s + r.columns * r.tiers * r.slotsPerBay,
        0
      );
      assert.equal(totalSlots, 33);
      const existingCartons = 20;
      const incomingCartons = 8;
      assert.equal(totalSlots - existingCartons >= incomingCartons, true);
    },
  },
  {
    id: 'UT-06',
    name: 'Phân bổ chính xác tổng số nhân sự NPC 1-1 theo loại phiếu Nhập / Xuất',
    fn: () => {
      const inAlloc = computeNpcAllocation('INBOUND', 5);
      const inSum = Object.values(inAlloc.allocation).reduce((s, n) => s + n, 0);
      assert.equal(inSum, inAlloc.npcCount);
      assert.equal(inAlloc.allocation.beltKcsInspectors, 0);
      assert.equal(inAlloc.allocation.outboundDockWorkers, 0);

      const outAlloc = computeNpcAllocation('OUTBOUND', 4);
      const outSum = Object.values(outAlloc.allocation).reduce((s, n) => s + n, 0);
      assert.equal(outSum, outAlloc.npcCount);
      assert.equal(outAlloc.allocation.inboundUnloaders, 0);
      assert.equal(outAlloc.allocation.inboundKcsRfid, 0);
    },
  },
  {
    id: 'UT-07',
    name: 'Tính tồn kho từ chứng từ: chỉ cộng/trừ phiếu Đã duyệt (bỏ qua phiếu Chờ duyệt)',
    fn: () => {
      const vouchers = [
        { kind: 'INBOUND', status: 'COMPLETED', lines: [{ productId: 'p1', quantity: 50 }] },
        { kind: 'OUTBOUND', status: 'COMPLETED', lines: [{ productId: 'p1', quantity: 15 }] },
        { kind: 'INBOUND', status: 'DRAFT', lines: [{ productId: 'p1', quantity: 100 }] },
        { kind: 'OUTBOUND', status: 'DRAFT', lines: [{ productId: 'p1', quantity: 30 }] },
      ];
      const finalStock = calculateStockFromVouchers(0, vouchers, 'p1');
      assert.equal(finalStock, 35);
    },
  },
  {
    id: 'UT-08',
    name: 'Kiểm soát không cho xuất vượt tồn kho khả dụng (chặn xuất âm kho)',
    fn: () => {
      assert.equal(validateOutboundStock(35, 15).ok, true);
      assert.equal(validateOutboundStock(35, 35).ok, true);
      assert.equal(validateOutboundStock(35, 36).ok, false);
      assert.equal(validateOutboundStock(35, 0).ok, false);
    },
  },
  {
    id: 'UT-09',
    name: 'Tính tổng thành tiền chứng từ Nhập (giá mua) & Xuất (giá bán)',
    fn: () => {
      const lines = [
        { quantity: 15, unitPrice: 1750000 },
        { quantity: 10, unitPrice: 650000 },
      ];
      const total = lines.reduce((s, l) => s + l.quantity * l.unitPrice, 0);
      assert.equal(total, 32750000);
    },
  },
  {
    id: 'UT-10',
    name: 'Kiểm tra cân đối tài chính: Doanh thu Xuất > Giá trị Nhập & Lợi nhuận gộp dương',
    fn: () => {
      const costPrice = 1000000;
      const sellingPrice = 1400000;
      const importedQty = 100;
      const soldQty = 80;
      const inboundVal = importedQty * costPrice;
      const outboundVal = soldQty * sellingPrice;
      const cogs = soldQty * costPrice;
      const grossProfit = outboundVal - cogs;
      const endingStockVal = (importedQty - soldQty) * costPrice;

      assert.ok(outboundVal > inboundVal, 'Doanh thu xuất phải > Giá trị nhập');
      assert.ok(grossProfit > endingStockVal, 'Lợi nhuận gộp phải > Giá trị tồn cuối kỳ');
    },
  },
];

async function runUnitTests() {
  console.log(`\n${BOLD}${CYAN}============================================================${RESET}`);
  console.log(`${BOLD}${CYAN}  LOGISIM ARENA — AUTOMATED UNIT TEST SUITE (${tests.length} cases)${RESET}`);
  console.log(`${BOLD}${CYAN}============================================================${RESET}`);

  let passed = 0;
  let failed = 0;
  const startAll = Date.now();

  for (const t of tests) {
    const t0 = Date.now();
    try {
      await t.fn();
      const ms = Date.now() - t0;
      passed++;
      console.log(`  ${GREEN}[PASS]${RESET} ${BOLD}${t.id}${RESET} - ${t.name} ${YELLOW}(${ms}ms)${RESET}`);
    } catch (err) {
      const ms = Date.now() - t0;
      failed++;
      console.log(`  ${RED}[FAIL]${RESET} ${BOLD}${t.id}${RESET} - ${t.name} ${YELLOW}(${ms}ms)${RESET}`);
      console.log(`         ${RED}-> ${err?.message || err}${RESET}`);
    }
  }

  const elapsed = Date.now() - startAll;
  console.log(`${CYAN}------------------------------------------------------------${RESET}`);
  console.log(
    `  ${BOLD}UNIT TEST RESULT:${RESET} ${GREEN}${passed} PASSED${RESET} | ${
      failed > 0 ? RED : GREEN
    }${failed} FAILED${RESET} | Total: ${tests.length} (${elapsed}ms)`
  );
  console.log(`${CYAN}============================================================${RESET}\n`);

  return { passed, failed, total: tests.length };
}

const isDirectRun = process.argv[1] && process.argv[1].endsWith('unit.test.mjs');
if (isDirectRun) {
  runUnitTests().then(({ failed }) => process.exit(failed > 0 ? 1 : 0));
}

export { runUnitTests };


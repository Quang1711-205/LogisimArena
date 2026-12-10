import assert from 'node:assert/strict';

const API_BASE = (process.env.API_BASE_URL || 'http://localhost:4000/api').replace(/\/$/, '');

const GREEN = '\x1b[32m';
const RED = '\x1b[31m';
const CYAN = '\x1b[36m';
const YELLOW = '\x1b[33m';
const BOLD = '\x1b[1m';
const RESET = '\x1b[0m';

async function apiGet(path) {
  const url = `${API_BASE}${path}`;
  const res = await fetch(url, {
    method: 'GET',
    headers: { 'Content-Type': 'application/json' },
  });
  let body = null;
  const text = await res.text();
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = text;
  }
  return { status: res.status, ok: res.ok, body };
}

function isWholeCartonUnit(unitName) {
  const lower = String(unitName || '').trim().toLowerCase();
  return (
    lower.includes('thùng') ||
    lower.includes('kiện') ||
    lower.includes('pallet') ||
    lower.includes('bao')
  );
}

function computeCartons(unitName, qty) {
  return Math.max(1, Math.ceil(Math.max(1, Number(qty || 1)) / (isWholeCartonUnit(unitName) ? 1 : 10)));
}

async function runIntegrationTests() {
  console.log(`\n${BOLD}${CYAN}============================================================${RESET}`);
  console.log(`${BOLD}${CYAN}  LOGISIM ARENA — READ-ONLY INTEGRATION TEST SUITE${RESET}`);
  console.log(`${BOLD}${CYAN}  Target API: ${API_BASE}${RESET}`);
  console.log(`${BOLD}${CYAN}============================================================${RESET}`);

  try {
    const ping = await apiGet('/wms/bootstrap');
    if (!ping.ok) {
      throw new Error(`HTTP ${ping.status}`);
    }
  } catch (err) {
    console.log(
      `  ${RED}[ERROR] Không thể kết nối tới backend server tại ${API_BASE}!${RESET}`
    );
    console.log(
      `          Vui lòng bật backend server trước (ví dụ: npm run start:dev) rồi chạy lại script test.`
    );
    console.log(`          Chi tiết: ${err?.message || err}\n`);
    return { passed: 0, failed: 1, total: 1 };
  }

  const ctx = { bootstrap: null };

  const tests = [
    {
      id: 'IT-01',
      name: 'GET /wms/bootstrap — Kiểm tra trạng thái HTTP 200 & đầy đủ dữ liệu từ MySQL',
      fn: async () => {
        const res = await apiGet('/wms/bootstrap');
        assert.equal(res.status, 200, `Expected HTTP 200, got ${res.status}`);
        const d = res.body;
        assert.ok(Array.isArray(d.warehouses) && d.warehouses.length >= 3, 'Phải có >= 3 khu vực kho');
        assert.ok(Array.isArray(d.racks) && d.racks.length >= 12, 'Phải có dữ liệu kệ trong DB');
        assert.ok(Array.isArray(d.products) && d.products.length >= 6, 'Phải có danh mục sản phẩm');
        assert.ok(Array.isArray(d.units) && d.units.length >= 3, 'Phải có đơn vị tính');
        assert.ok(Array.isArray(d.categories) && d.categories.length >= 3, 'Phải có danh mục hàng hóa');
        assert.ok(Array.isArray(d.partners) && d.partners.length >= 2, 'Phải có đối tác NCC/KH');
        assert.ok(Array.isArray(d.staffList) && d.staffList.length >= 1, 'Phải có nhân sự quản lý kho');
        assert.ok(Array.isArray(d.inboundVouchers) && d.inboundVouchers.length > 0, 'Phải có phiếu nhập');
        assert.ok(Array.isArray(d.outboundVouchers) && d.outboundVouchers.length > 0, 'Phải có phiếu xuất');
        assert.ok(Array.isArray(d.binLocations), 'Phải có danh sách vị trí ô kệ');
        ctx.bootstrap = d;
      },
    },
    {
      id: 'IT-02',
      name: 'Kiểm tra toàn vẹn dữ liệu Sản phẩm (khóa kho/danh mục/ĐVT, tồn >= 0, giá bán >= giá mua)',
      fn: async () => {
        const d = ctx.bootstrap;
        const whIds = new Set(d.warehouses.map((w) => w.id));
        const catIds = new Set(d.categories.map((c) => c.id));
        const unitIds = new Set(d.units.map((u) => u.id));
        const seenCodes = new Set();

        for (const p of d.products) {
          assert.ok(p.code && !seenCodes.has(p.code), `Mã sản phẩm trùng hoặc rỗng: ${p.code}`);
          seenCodes.add(p.code);
          assert.ok(Number(p.currentQty) >= 0, `Tồn kho âm ở SP ${p.code}`);
          assert.ok(
            Number(p.sellingPrice) >= Number(p.costPrice),
            `Giá bán < giá mua ở SP ${p.code}`
          );
          if (p.warehouseId) assert.ok(whIds.has(p.warehouseId), `warehouseId không hợp lệ ở ${p.code}`);
          if (p.categoryId) assert.ok(catIds.has(p.categoryId), `categoryId không hợp lệ ở ${p.code}`);
          if (p.unitId) assert.ok(unitIds.has(p.unitId), `unitId không hợp lệ ở ${p.code}`);
        }
      },
    },
    {
      id: 'IT-03',
      name: 'Kiểm tra cấu hình Kệ & Vị trí ô kệ (cột/tầng hợp lệ, ô kệ khớp kho & sản phẩm)',
      fn: async () => {
        const d = ctx.bootstrap;
        const whIds = new Set(d.warehouses.map((w) => w.id));
        const prdIds = new Set(d.products.map((p) => p.id));

        for (const r of d.racks) {
          assert.ok(whIds.has(r.warehouseId), `Kệ ${r.code} trỏ kho không tồn tại`);
          assert.ok(Number(r.columns) >= 1 && Number(r.columns) <= 10, `Số cột kệ ${r.code} không hợp lệ`);
          assert.ok(Number(r.tiers) >= 1 && Number(r.tiers) <= 6, `Số tầng kệ ${r.code} không hợp lệ`);
        }

        for (const b of d.binLocations) {
          assert.ok(whIds.has(b.warehouseId), `Ô kệ ${b.binCode} trỏ kho không tồn tại`);
          assert.ok(prdIds.has(b.productId), `Ô kệ ${b.binCode} trỏ sản phẩm không tồn tại`);
          assert.ok(Number(b.qty) > 0, `Ô kệ ${b.binCode} có số lượng <= 0`);
        }
      },
    },
    {
      id: 'IT-04',
      name: 'Kiểm tra cân đối sức chứa kệ 3D: mỗi kho đủ chứa 100% thùng tồn + còn >= 15 ô trống',
      fn: async () => {
        const d = ctx.bootstrap;
        const unitById = new Map(d.units.map((u) => [u.id, u.name]));
        for (const wh of d.warehouses) {
          const whRacks = d.racks.filter((r) => r.warehouseId === wh.id);
          const totalSlots = whRacks.reduce(
            (s, r) => s + Number(r.columns) * Number(r.tiers) * Number(r.slotsPerBay || 1),
            0
          );
          const whPrds = d.products.filter((p) => p.warehouseId === wh.id && p.itemType !== 'SERVICE');
          const existingCartons = whPrds.reduce((s, p) => {
            const uName = unitById.get(p.unitId) || 'Chiếc';
            return s + computeCartons(uName, p.currentQty);
          }, 0);
          const freeSlots = totalSlots - existingCartons;
          assert.ok(
            freeSlots >= 15,
            `Kho ${wh.code} chỉ còn ${freeSlots} ô trống (tổng ${totalSlots}, tồn ${existingCartons} thùng)`
          );
        }
      },
    },
    {
      id: 'IT-05',
      name: 'Kiểm tra cân đối lịch sử T06–T12/2026: đầy đủ 7 tháng & Tổng Xuất > Tổng Nhập',
      fn: async () => {
        const d = ctx.bootstrap;
        const completedIn = d.inboundVouchers.filter((v) => v.status === 'COMPLETED');
        const completedOut = d.outboundVouchers.filter((v) => v.status === 'COMPLETED');
        const totalInVal = completedIn.reduce((s, v) => s + Number(v.totalAmount || 0), 0);
        const totalOutVal = completedOut.reduce((s, v) => s + Number(v.totalAmount || 0), 0);

        assert.ok(
          totalOutVal > totalInVal,
          `Tổng xuất (${totalOutVal}) phải lớn hơn Tổng nhập (${totalInVal})`
        );

        const requiredMonths = ['2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12'];
        for (const ym of requiredMonths) {
          const hasIn = completedIn.some((v) => String(v.date).startsWith(ym));
          const hasOut = completedOut.some((v) => String(v.date).startsWith(ym));
          assert.ok(hasIn && hasOut, `Thiếu dữ liệu Nhập hoặc Xuất đã duyệt ở kỳ ${ym}`);
        }
      },
    },
    {
      id: 'IT-06',
      name: 'Kiểm tra trạng thái Tháng 12/2026: 2 đơn duyệt + 4 đơn chờ (2N+2X) & đơn Xuất chờ đủ tồn kho',
      fn: async () => {
        const d = ctx.bootstrap;
        const completedIn = d.inboundVouchers.filter((v) => v.status === 'COMPLETED');
        const completedOut = d.outboundVouchers.filter((v) => v.status === 'COMPLETED');
        const draftIn = d.inboundVouchers.filter(
          (v) => v.status === 'DRAFT' && String(v.date).startsWith('2026-12')
        );
        const draftOut = d.outboundVouchers.filter(
          (v) => v.status === 'DRAFT' && String(v.date).startsWith('2026-12')
        );

        const decApprovedCount =
          completedIn.filter((v) => String(v.date).startsWith('2026-12')).length +
          completedOut.filter((v) => String(v.date).startsWith('2026-12')).length;

        assert.equal(decApprovedCount, 2, 'Tháng 12 phải có đúng 2 đơn đã duyệt');
        assert.equal(draftIn.length, 2, 'Tháng 12 phải có đúng 2 phiếu Nhập chờ duyệt');
        assert.equal(draftOut.length, 2, 'Tháng 12 phải có đúng 2 phiếu Xuất chờ duyệt');

        const prdById = new Map(d.products.map((p) => [p.id, p]));
        for (const v of draftOut) {
          for (const line of v.lines || []) {
            const prd = prdById.get(line.productId);
            assert.ok(prd, `Phiếu xuất chờ ${v.voucherNo} chứa SP không tồn tại`);
            assert.ok(
              Number(prd.currentQty) >= Number(line.quantity),
              `Phiếu xuất chờ ${v.voucherNo} không đủ tồn kho cho ${prd.code}`
            );
          }
        }
      },
    },
    {
      id: 'IT-07',
      name: 'Kiểm tra chi tiết dòng hàng & thành tiền của toàn bộ phiếu Nhập / Xuất',
      fn: async () => {
        const d = ctx.bootstrap;
        const allVouchers = [...d.inboundVouchers, ...d.outboundVouchers];
        for (const v of allVouchers) {
          assert.ok(Array.isArray(v.lines) && v.lines.length > 0, `Phiếu ${v.voucherNo} không có dòng hàng`);
          let sum = 0;
          for (const l of v.lines) {
            assert.ok(Number(l.quantity) > 0, `Số lượng <= 0 tại phiếu ${v.voucherNo}`);
            assert.ok(Number(l.unitPrice) >= 0, `Đơn giá âm tại phiếu ${v.voucherNo}`);
            sum += Number(l.quantity) * Number(l.unitPrice);
          }
          assert.equal(
            Math.round(Number(v.totalAmount)),
            Math.round(sum),
            `Tổng tiền phiếu ${v.voucherNo} không khớp tổng các dòng`
          );
        }
      },
    },
    {
      id: 'IT-08',
      name: 'Kiểm tra trạng thái Đối tác (NCC/KH) & Nhân lực kho đang hoạt động',
      fn: async () => {
        const d = ctx.bootstrap;
        const suppliers = d.partners.filter((p) => p.type === 'SUPPLIER');
        const customers = d.partners.filter((p) => p.type === 'CUSTOMER');
        assert.ok(suppliers.length >= 1, 'Phải có ít nhất 1 Nhà cung cấp');
        assert.ok(customers.length >= 1, 'Phải có ít nhất 1 Khách hàng');
        const activeStaff = d.staffList.filter((s) => s.status === 'ACTIVE');
        assert.ok(activeStaff.length >= 1, 'Phải có ít nhất 1 nhân sự đang hoạt động');
      },
    },
  ];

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
    `  ${BOLD}INTEGRATION TEST RESULT:${RESET} ${GREEN}${passed} PASSED${RESET} | ${
      failed > 0 ? RED : GREEN
    }${failed} FAILED${RESET} | Total: ${tests.length} (${elapsed}ms)`
  );
  console.log(`${CYAN}============================================================${RESET}\n`);

  return { passed, failed, total: tests.length };
}

const isDirectRun = process.argv[1] && process.argv[1].endsWith('integration.test.mjs');
if (isDirectRun) {
  runIntegrationTests().then(({ failed }) => process.exit(failed > 0 ? 1 : 0));
}

export { runIntegrationTests };

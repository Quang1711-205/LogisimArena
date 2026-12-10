import React from 'react';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  teamBudget?: number;
  inboundCapacity?: number;
  isSoloMode?: boolean;
  configuredSkus?: any[];
  backendInventory?: any[];
  inboundSupplier: string;
  setInboundSupplier: (s: string) => void;
  inboundPurchaseQtys: Record<string, number>;
  setInboundPurchaseQtys: React.Dispatch<React.SetStateAction<Record<string, number>>>;
  inboundPurchaseBusy: boolean;
  setInboundPurchaseBusy: (v: boolean) => void;
  inboundPurchaseError: string;
  setInboundPurchaseError: (v: string) => void;
  onSubmitOrder: (payload: {
    supplierName: string;
    leadTimeSeconds: number;
    autoDeliver: boolean;
    items: Array<{ skuCode: string; skuName: string; quantity: number; unitPrice: number; category: string }>;
    totalBoxes: number;
  }) => Promise<void>;
}

const SUPPLIER_CONFIGS: Record<string, { leadTime: number; discount: number; note: string }> = {
  'NCC Chiến Lược Kho (Giao ngay)': { leadTime: 2, discount: 1.0, note: 'Giá tiêu chuẩn • Xe giao về Dock Nhập ngay' },
  'Tổng Kho Miền Trung (Tiết kiệm 5%)': { leadTime: 4, discount: 0.95, note: 'Chiết khấu 5% • Giao lô số lượng lớn' },
  'NCC Express 24/7': { leadTime: 1, discount: 1.05, note: 'Ưu tiên hỏa tốc +5% phí nhập' },
};

export const InboundPurchaseModal: React.FC<Props> = ({
  isOpen,
  onClose,
  teamBudget,
  inboundCapacity,
  isSoloMode,
  configuredSkus,
  backendInventory,
  inboundSupplier,
  setInboundSupplier,
  inboundPurchaseQtys,
  setInboundPurchaseQtys,
  inboundPurchaseBusy,
  setInboundPurchaseBusy,
  inboundPurchaseError,
  setInboundPurchaseError,
  onSubmitOrder,
}) => {
  if (!isOpen) return null;

  const supCfg = SUPPLIER_CONFIGS[inboundSupplier] || SUPPLIER_CONFIGS['NCC Chiến Lược Kho (Giao ngay)'];

  const skuMap = new Map<
    string,
    { skuCode: string; skuName: string; unitPrice: number; category: string; currentStock: number }
  >();
  (configuredSkus || []).forEach((s: any) => {
    const code = String(s.skuCode || s.code || '');
    if (!code) return;
    skuMap.set(code, {
      skuCode: code,
      skuName: String(s.skuName || s.name || code),
      unitPrice: Number(s.costPrice || s.unitPrice || 150000),
      category: String(s.category || 'B').toUpperCase(),
      currentStock: 0,
    });
  });
  (backendInventory || []).forEach((inv: any) => {
    const code = String(inv.skuCode || '');
    if (!code) return;
    const cur = skuMap.get(code);
    if (cur) {
      cur.currentStock += Number(inv.actualQty || 0);
    } else {
      skuMap.set(code, {
        skuCode: code,
        skuName: String(inv.skuName || code),
        unitPrice: Number(inv.unitPrice || 150000),
        category: String(inv.category || 'B').toUpperCase(),
        currentStock: Number(inv.actualQty || 0),
      });
    }
  });

  const skuList = Array.from(skuMap.values());
  const chosenItems = skuList
    .map((s) => {
      const qty = Math.max(0, Math.floor(Number(inboundPurchaseQtys[s.skuCode] || 0)));
      const effPrice = Math.round(s.unitPrice * supCfg.discount);
      return { ...s, quantity: qty, effPrice, lineTotal: qty * effPrice };
    })
    .filter((x) => x.quantity > 0);

  const grandTotalCost = chosenItems.reduce((sum, x) => sum + x.lineTotal, 0);
  const totalBoxes = chosenItems.reduce((sum, x) => sum + x.quantity, 0);
  const overBudget = grandTotalCost > Number(teamBudget || 0);
  const effectiveInboundCap = Math.max(6, Math.min(18, Math.round(Number(inboundCapacity ?? 18))));
  const currentInboundCount = (backendInventory || [])
    .filter((inv: any) => !inv.locationId && Number(inv.actualQty || 0) > 0)
    .reduce((sum: number, inv: any) => sum + Math.floor(Number(inv.actualQty || 0)), 0);
  const remainingInboundSlots = Math.max(0, effectiveInboundCap - currentInboundCount);
  const overPadCapacity = totalBoxes > remainingInboundSlots;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-3 sm:p-4">
      <div className="w-full max-w-2xl bg-white border border-slate-200 text-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="px-4 py-3 bg-indigo-50/90 border-b border-indigo-100 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="font-semibold text-sm text-indigo-800 truncate">
              🛒 Nhập Hàng Từ Nhà Cung Cấp Về Bãi Tập Kết Inbound
            </div>
            <div className="text-[11px] text-slate-600 mt-0.5">
              Chọn số lượng thùng cần nhập — Xe tải chở về Cửa Dock Nhập &amp; xếp vào Bãi Tập Kết.
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-500 hover:text-slate-800 px-2 py-1 rounded-lg hover:bg-indigo-100 text-xs font-semibold cursor-pointer shrink-0"
          >
            ✕
          </button>
        </div>

        <div className="p-4 space-y-3 overflow-y-auto bg-white">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-2.5 rounded-xl bg-emerald-50/80 border border-emerald-200">
              <div className="text-[10px] font-semibold uppercase text-emerald-700">Ngân sách khả dụng</div>
              <div className="text-base font-semibold text-emerald-700 mt-0.5 font-mono">
                {Number(teamBudget || 0).toLocaleString()}đ
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-[10px] font-semibold uppercase text-slate-500 mb-1">Nhà cung cấp</div>
              <select
                value={inboundSupplier}
                onChange={(e) => setInboundSupplier(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-semibold text-slate-800 focus:outline-none focus:border-indigo-500"
              >
                {Object.keys(SUPPLIER_CONFIGS).map((sup) => (
                  <option key={sup} value={sup}>
                    {sup}
                  </option>
                ))}
              </select>
              <div className="text-[10px] text-indigo-600 mt-1">{supCfg.note}</div>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-700">
              <span>Danh sách mặt hàng đã cấu hình ({skuList.length} SKU):</span>
              <button
                type="button"
                onClick={() => setInboundPurchaseQtys({})}
                className="text-indigo-600 hover:underline cursor-pointer"
              >
                Đặt lại SL = 0
              </button>
            </div>
            {skuList.length === 0 ? (
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-center text-slate-500 text-xs">
                Chưa có danh mục SKU nào trong phòng thi này.
              </div>
            ) : (
              <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
                {skuList.map((s) => {
                  const qty = Number(inboundPurchaseQtys[s.skuCode] || 0);
                  const effPrice = Math.round(s.unitPrice * supCfg.discount);
                  return (
                    <div
                      key={s.skuCode}
                      className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2.5 rounded-xl border transition ${
                        qty > 0
                          ? 'bg-indigo-50 border-indigo-400 shadow-xs'
                          : 'bg-slate-50/70 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-mono font-semibold text-indigo-700 text-xs">{s.skuCode}</span>
                          <span className="px-1.5 py-0.5 rounded bg-white border border-slate-200 text-[9px] font-semibold text-slate-600">
                            Nhóm {s.category}
                          </span>
                          <span className="text-[10px] text-slate-500">Tồn kho: {s.currentStock} thùng</span>
                        </div>
                        <div className="text-xs font-semibold text-slate-800 truncate mt-0.5">{s.skuName}</div>
                        <div className="text-[11px] text-amber-700 font-medium">
                          Giá nhập: {effPrice.toLocaleString()}đ / thùng
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setInboundPurchaseQtys((prev) => ({
                              ...prev,
                              [s.skuCode]: Math.max(0, (prev[s.skuCode] || 0) - 5),
                            }))
                          }
                          className="px-2 py-1 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 text-[10px] font-semibold cursor-pointer"
                        >
                          -5
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setInboundPurchaseQtys((prev) => ({
                              ...prev,
                              [s.skuCode]: Math.max(0, (prev[s.skuCode] || 0) - 1),
                            }))
                          }
                          className="w-7 h-7 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 font-semibold cursor-pointer"
                        >
                          −
                        </button>
                        <input
                          type="number"
                          min={0}
                          value={qty}
                          onChange={(e) =>
                            setInboundPurchaseQtys((prev) => ({
                              ...prev,
                              [s.skuCode]: Math.max(0, Math.floor(Number(e.target.value) || 0)),
                            }))
                          }
                          className="w-14 text-center py-1 rounded-lg bg-white border border-slate-300 font-mono font-semibold text-slate-800 text-xs focus:outline-none focus:border-indigo-500"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setInboundPurchaseQtys((prev) => ({
                              ...prev,
                              [s.skuCode]: (prev[s.skuCode] || 0) + 1,
                            }))
                          }
                          className="w-7 h-7 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 font-semibold cursor-pointer"
                        >
                          +
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setInboundPurchaseQtys((prev) => ({
                              ...prev,
                              [s.skuCode]: (prev[s.skuCode] || 0) + 5,
                            }))
                          }
                          className="px-2 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-[10px] font-semibold text-indigo-700 cursor-pointer"
                        >
                          +5
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {inboundPurchaseError && (
            <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
              ⚠️ {inboundPurchaseError}
            </div>
          )}
        </div>

        <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-[11px] text-slate-600">
              Tổng đặt: <strong className={overPadCapacity ? 'text-rose-600' : 'text-indigo-700'}>{totalBoxes} thùng</strong> ({chosenItems.length} SKU) · Trống trên Bãi Nhập:{' '}
              <strong className={remainingInboundSlots === 0 ? 'text-rose-600' : 'text-emerald-700'}>
                {remainingInboundSlots}/{effectiveInboundCap} ô
              </strong>
              {overPadCapacity && (
                <span className="ml-1 text-rose-600 font-semibold">(Vượt ô trống!)</span>
              )}
            </div>
            <div className={`text-sm font-semibold ${overBudget ? 'text-rose-600' : 'text-amber-700'}`}>
              Thành tiền: {grandTotalCost.toLocaleString()}đ {overBudget ? '(Vượt ngân sách!)' : ''}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-2 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 text-xs font-semibold cursor-pointer"
            >
              Đóng
            </button>
            <button
              type="button"
              disabled={chosenItems.length === 0 || overBudget || overPadCapacity || inboundPurchaseBusy}
              onClick={async () => {
                setInboundPurchaseError('');
                setInboundPurchaseBusy(true);
                try {
                  await onSubmitOrder({
                    supplierName: inboundSupplier,
                    leadTimeSeconds: supCfg.leadTime,
                    autoDeliver: isSoloMode !== false,
                    items: chosenItems.map((it) => ({
                      skuCode: it.skuCode,
                      skuName: it.skuName,
                      quantity: it.quantity,
                      unitPrice: it.effPrice,
                      category: it.category,
                    })),
                    totalBoxes,
                  });
                  setInboundPurchaseQtys({});
                  onClose();
                } catch (err: any) {
                  setInboundPurchaseError(
                    err?.response?.data?.message || err?.message || 'Không thể đặt nhập hàng',
                  );
                } finally {
                  setInboundPurchaseBusy(false);
                }
              }}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white text-xs font-semibold transition cursor-pointer shadow-sm"
            >
              {inboundPurchaseBusy
                ? '⏳ Đang gửi lệnh nhập...'
                : isSoloMode === false
                  ? '📨 Gửi Role 3 duyệt nhập hàng'
                  : `🚛 Đặt Nhập & Chở Về Bãi (${totalBoxes} thùng)`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};


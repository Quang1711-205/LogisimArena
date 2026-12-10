import React from 'react';

export interface InspectedBoxModalData {
  sku: string;
  name: string;
  qty: number;
  exp: number;
  rackCode: string;
  locationId?: string;
  inventoryId?: string;
  tier: number;
}

interface Props {
  modal: InspectedBoxModalData | null;
  activePickOrderId?: string | null;
  backendOrders?: any[];
  backendInventory?: any[];
  backendLocations?: any[];
  boxPickQty: number;
  setBoxPickQty: React.Dispatch<React.SetStateAction<number>>;
  boxPickSubmitting: boolean;
  outboundFreeSlots: number;
  outboundTotalSlots: number;
  onClose: () => void;
  onDispatchPick: (payload: {
    orderId: string;
    orderCode: string;
    orderZone: string;
    sku: string;
    name: string;
    qty: number;
    rackCode: string;
    tier: number;
    locationId?: string;
    inventoryId?: string;
  }) => void;
}

export const InspectedRackBoxModal: React.FC<Props> = ({
  modal,
  activePickOrderId,
  backendOrders,
  backendInventory,
  backendLocations,
  boxPickQty,
  setBoxPickQty,
  boxPickSubmitting,
  outboundFreeSlots,
  outboundTotalSlots,
  onClose,
  onDispatchPick,
}) => {
  if (!modal) return null;

  const activeOrder = activePickOrderId
    ? (backendOrders || []).find(
        (ord) =>
          ord.id === activePickOrderId &&
          ord.status !== 'DELIVERED' &&
          ord.status !== 'READY_TO_SHIP' &&
          ord.status !== 'IN_DELIVERY',
      ) || null
    : null;

  const matchingLineItem = activeOrder
    ? (activeOrder.items || []).find((it: any) => it.skuCode === modal.sku) || null
    : null;
  const pickedForLine = Number(matchingLineItem?.pickedQty || 0);
  const requiredForLine = Number(matchingLineItem?.requiredQty || 0);
  const remainingNeeded = matchingLineItem ? Math.max(0, requiredForLine - pickedForLine) : 0;
  const isSkuInActiveOrder = Boolean(matchingLineItem);
  const isLineAlreadyDone = isSkuInActiveOrder && remainingNeeded <= 0;
  const canDispatchForActiveOrder = isSkuInActiveOrder && remainingNeeded > 0;

  const maxAllowed = Math.max(1, Math.min(modal.qty, Math.max(1, remainingNeeded)));
  const effectiveQty = Math.max(1, Math.min(boxPickQty, maxAllowed));
  const daysLeft = Math.max(0, Math.round((modal.exp - Date.now()) / 86400000));

  let fefoWarning: { rackCode: string; tier: number; daysLeft: number } | null = null;
  if (canDispatchForActiveOrder && (backendInventory || []).length > 0) {
    const locCodeById = new Map<string, string>();
    (backendLocations || []).forEach((l: any) => locCodeById.set(l.id, l.code));
    const sameSkuOnShelf = (backendInventory || []).filter(
      (inv: any) =>
        inv.locationId &&
        String(inv.skuCode) === modal.sku &&
        Number(inv.actualQty || 0) > 0 &&
        inv.expirationDate,
    );
    let earliestMs = modal.exp;
    sameSkuOnShelf.forEach((inv: any) => {
      const ms = new Date(inv.expirationDate).getTime();
      const rCode = locCodeById.get(inv.locationId) || '';
      const tNum = Number(inv.tier || 1);
      if (ms < earliestMs - 86400000 && !(rCode === modal.rackCode && tNum === modal.tier)) {
        earliestMs = ms;
        fefoWarning = {
          rackCode: rCode,
          tier: tNum,
          daysLeft: Math.max(0, Math.round((ms - Date.now()) / 86400000)),
        };
      }
    });
  }

  return (
    <div className="absolute right-3 bottom-14 z-40 w-[calc(100vw-1.5rem)] sm:w-[358px] max-w-sm bg-white/95 backdrop-blur-md border border-indigo-200 text-slate-800 rounded-2xl shadow-2xl p-4 text-xs space-y-3">
      <div className="flex items-start justify-between gap-2 pb-2 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-1.5">
            <span className="px-2 py-0.5 rounded-md bg-indigo-600 text-white font-mono font-semibold text-[11px]">
              {modal.sku}
            </span>
            <span className="text-[11px] font-semibold text-amber-700">
              Kệ {modal.rackCode} • T0{modal.tier}
            </span>
          </div>
          <div className="font-semibold text-sm text-slate-900 mt-1">{modal.name}</div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="text-slate-400 hover:text-slate-800 px-1.5 py-0.5 rounded text-xs font-semibold cursor-pointer"
        >
          ✕
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2 text-[11px]">
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-2">
          <div className="text-slate-500 text-[10px]">Tồn tại ô kệ này</div>
          <div className="font-semibold text-emerald-700 text-sm font-mono">{modal.qty} thùng</div>
        </div>
        <div className="bg-sky-50 border border-sky-200 rounded-xl p-2">
          <div className="text-slate-500 text-[10px]">Hạn sử dụng (FEFO)</div>
          <div className={`font-semibold text-sm ${daysLeft <= 15 ? 'text-rose-600' : 'text-sky-700'}`}>
            Còn {daysLeft} ngày
          </div>
        </div>
      </div>

      {!activeOrder ? (
        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5 text-[11px]">
          <div className="font-semibold text-slate-800">📋 Chưa chọn đơn hàng cần xuất</div>
          <p className="text-slate-600 leading-relaxed">
            Hãy chọn <strong>Chọn lấy hàng</strong> trên 1 đơn ưu tiên ở bảng Điều Hành &amp; Đơn Hàng bên trái trước khi điều AMR.
          </p>
        </div>
      ) : !isSkuInActiveOrder ? (
        <div className="p-3 rounded-xl bg-rose-50 border-2 border-rose-300 space-y-1.5 text-[11px]">
          <div className="font-semibold text-rose-800">❌ Sai mã hàng — Không thuộc đơn #{activeOrder.code}!</div>
          <p className="text-rose-700 leading-relaxed">
            Thùng <strong>{modal.sku}</strong> ({modal.name}) không nằm trong phiếu lấy hàng của đơn <strong>#{activeOrder.code}</strong>.
          </p>
        </div>
      ) : isLineAlreadyDone ? (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-300 space-y-1 text-[11px]">
          <div className="font-semibold text-emerald-800">
            ✅ Đã lấy đủ {modal.sku} cho đơn #{activeOrder.code} ({pickedForLine}/{requiredForLine} thùng)
          </div>
          <p className="text-emerald-700">Chuyển sang tìm các mã SKU còn thiếu khác hoặc đơn hàng tiếp theo.</p>
        </div>
      ) : (
        <div className="pt-2 border-t border-slate-200 space-y-2">
          <div className="p-2.5 rounded-xl bg-indigo-50 border border-indigo-300 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[10px] font-semibold text-indigo-600 uppercase">Đơn đang lấy hàng</div>
              <div className="font-mono font-semibold text-xs text-indigo-900">
                #{activeOrder.code}{' '}
                <span className="font-sans font-normal text-slate-600">
                  · {activeOrder.customerName || activeOrder.deliveryZone}
                </span>
              </div>
            </div>
            <span className="font-mono font-semibold text-[10px] px-2 py-0.5 rounded-md bg-white border border-indigo-200 text-indigo-800 shrink-0">
              {pickedForLine}/{requiredForLine} thùng
            </span>
          </div>

          {fefoWarning && (
            <div className="p-2 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-[10px] font-medium leading-snug">
              ⚠️ <strong>Gợi ý FEFO:</strong> Có thùng <strong>{modal.sku}</strong> cận date hơn (còn{' '}
              <strong>{(fefoWarning as any).daysLeft} ngày</strong>) tại{' '}
              <strong>{(fefoWarning as any).rackCode} · T0{(fefoWarning as any).tier}</strong>.
            </div>
          )}

          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-slate-700">Số lượng gửi AMR (thùng):</span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setBoxPickQty((q) => Math.max(1, q - 1))}
                className="w-6 h-6 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-800 font-semibold cursor-pointer"
              >
                −
              </button>
              <input
                type="number"
                min={1}
                max={maxAllowed}
                value={effectiveQty}
                onChange={(e) => setBoxPickQty(Math.max(1, Math.min(maxAllowed, Number(e.target.value) || 1)))}
                className="w-12 text-center py-1 rounded-lg bg-white border border-slate-300 font-mono font-semibold text-slate-900 text-xs"
              />
              <button
                type="button"
                onClick={() => setBoxPickQty((q) => Math.min(maxAllowed, q + 1))}
                className="w-6 h-6 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-800 font-semibold cursor-pointer"
              >
                +
              </button>
            </div>
          </div>

          <div className="text-[10px] text-amber-700">
            Bãi Xuất còn trống:{' '}
            <strong className={outboundFreeSlots === 0 ? 'text-rose-600' : 'text-emerald-700'}>
              {outboundFreeSlots}/{outboundTotalSlots} ô
            </strong>
          </div>

          {(outboundFreeSlots === 0 || effectiveQty > outboundFreeSlots) && (
            <div className="p-2 rounded-lg bg-rose-50 border border-rose-300 text-rose-700 text-[10px] font-semibold">
              🚫{' '}
              {outboundFreeSlots === 0
                ? `Bãi Tập Kết Xuất đã ĐẦY (${outboundTotalSlots}/${outboundTotalSlots} ô) — Hãy gọi xe xuất bến trước.`
                : `Bãi Tập Kết Xuất chỉ còn ${outboundFreeSlots} ô trống — Vui lòng giảm số lượng hoặc xuất bến trước!`}
            </div>
          )}

          <button
            type="button"
            disabled={boxPickSubmitting || outboundFreeSlots === 0 || effectiveQty > outboundFreeSlots}
            onClick={() =>
              onDispatchPick({
                orderId: activeOrder.id,
                orderCode: activeOrder.code,
                orderZone: activeOrder.deliveryZone,
                sku: modal.sku,
                name: modal.name,
                qty: effectiveQty,
                rackCode: modal.rackCode,
                tier: modal.tier,
                locationId: modal.locationId,
                inventoryId: modal.inventoryId,
              })
            }
            className="w-full py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-semibold text-xs transition cursor-pointer shadow-md"
          >
            {boxPickSubmitting
              ? 'Đang gửi lệnh tới AMR...'
              : outboundFreeSlots === 0
                ? '🚫 Bãi Tập Kết Xuất Đã Đầy (0 ô trống)'
                : `🤖 Gửi AMR lấy cho #${activeOrder.code} (${effectiveQty} thùng)`}
          </button>
        </div>
      )}
    </div>
  );
};


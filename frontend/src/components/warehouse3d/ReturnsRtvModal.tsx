import React from 'react';
import { RtvQueueItemSnapshot } from './RtvQueueBanner';

export interface ReturnsZoneItem {
  skuCode: string;
  skuName: string;
  qty: number;
  supplierName: string;
  slots: string[];
}

interface ReturnsRtvModalProps {
  open: boolean;
  returnsCapacity?: number;
  items: ReturnsZoneItem[];
  selectedSku: string;
  onSelectSku: (sku: string, defaultQty: number) => void;
  selectedQty: number;
  onChangeQty: (qty: number) => void;
  selectedSupplier: string;
  onChangeSupplier: (supplier: string) => void;
  errorText: string;
  onClearError: () => void;
  rtvQueue: RtvQueueItemSnapshot[];
  busy: boolean;
  onClose: () => void;
  onSubmitReturn: (item: ReturnsZoneItem, qty: number, supplier: string) => Promise<void>;
}

const SUPPLIER_LIST = [
  'NCC Chiến Lược Kho (Giao ngay)',
  'Tổng Kho Miền Trung (Tiết kiệm 5%)',
  'NCC Express 24/7',
];

export const ReturnsRtvModal: React.FC<ReturnsRtvModalProps> = ({
  open,
  returnsCapacity,
  items,
  selectedSku,
  onSelectSku,
  selectedQty,
  onChangeQty,
  selectedSupplier,
  onChangeSupplier,
  errorText,
  onClearError,
  rtvQueue,
  busy,
  onClose,
  onSubmitReturn,
}) => {
  if (!open) return null;

  const effectiveReturnsCap = Math.max(3, Math.min(12, Math.round(Number(returnsCapacity ?? 6))));
  const totalInReturns = items.reduce((s, it) => s + it.qty, 0);
  const activeItem = items.find((it) => it.skuCode === selectedSku) || items[0] || null;
  const maxQty = activeItem ? activeItem.qty : 1;
  const effQty = Math.max(1, Math.min(maxQty, selectedQty));
  const supplierMatched = activeItem ? activeItem.supplierName === selectedSupplier : false;
  const nextEstSeconds =
    rtvQueue.length === 0 ? 30 : (rtvQueue[0]?.remainingSeconds || 30) + rtvQueue.length * 30;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
      <div className="w-full max-w-xl bg-white border border-rose-200 text-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[86vh]">
        <div className="px-4 py-3 bg-rose-50 border-b border-rose-200 flex items-center justify-between">
          <div>
            <div className="font-black text-sm text-rose-800">
              ↩ Khu Trả Hàng Lỗi (Cổng RTV Riêng · {totalInReturns}/{effectiveReturnsCap} ô)
            </div>
            <div className="text-[11px] text-rose-700/80">
              Chọn sản phẩm lỗi, số lượng và đúng Nhà cung cấp đã nhập để gọi xe tới Cổng RTV (30s/chuyến, 1 xe/lượt)
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 px-2 py-1 rounded-lg hover:bg-white/70 font-bold cursor-pointer"
          >
            ✕
          </button>
        </div>

        <div className="p-4 space-y-3 overflow-y-auto text-xs">
          {items.length === 0 ? (
            <div className="p-5 rounded-xl bg-slate-50 border border-dashed border-slate-300 text-center space-y-1">
              <div className="font-bold text-slate-700">
                Hiện chưa có thùng hàng lỗi nào trong Khu Trả Hàng Lỗi
              </div>
              <div className="text-[11px] text-slate-500">
                Khi kiểm tra KCS tại Bãi Nhập và bấm "Gắn nhãn Lỗi để xử lý sau", hàng lỗi sẽ được chuyển vào đây để chọn NCC trả hàng.
              </div>
            </div>
          ) : (
            <>
              <div className="space-y-1.5">
                <div className="font-bold text-slate-700 text-[11px]">
                  1. Danh sách sản phẩm đang có mặt tại Khu Trả Hàng Lỗi:
                </div>
                <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                  {items.map((it) => {
                    const selected = activeItem?.skuCode === it.skuCode;
                    return (
                      <button
                        key={it.skuCode}
                        type="button"
                        onClick={() => {
                          onSelectSku(it.skuCode, it.qty);
                          onClearError();
                        }}
                        className={`w-full p-2.5 rounded-xl border text-left transition cursor-pointer flex items-center justify-between gap-2 ${
                          selected
                            ? 'bg-rose-50 border-rose-500 ring-1 ring-rose-300'
                            : 'bg-slate-50 border-slate-200 hover:border-rose-300'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono font-black text-rose-700">{it.skuCode}</span>
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-white border border-rose-200 text-rose-700 font-bold">
                              {it.slots.join(', ')}
                            </span>
                          </div>
                          <div className="font-bold text-slate-800 truncate">{it.skuName}</div>
                          <div className="text-[10px] text-slate-500">
                            NCC nhập gốc: <strong className="text-indigo-700">{it.supplierName}</strong>
                          </div>
                        </div>
                        <span className="px-2 py-1 rounded-lg bg-rose-600 text-white font-mono font-black text-[11px] shrink-0">
                          {it.qty} thùng
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {activeItem && (
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-700">2. Số lượng thùng hoàn trả:</span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onChangeQty(Math.max(1, effQty - 1))}
                        className="w-7 h-7 rounded-lg bg-white border border-slate-300 font-black cursor-pointer"
                      >
                        −
                      </button>
                      <span className="w-10 text-center font-mono font-black text-sm text-rose-700">
                        {effQty}
                      </span>
                      <button
                        type="button"
                        onClick={() => onChangeQty(Math.min(maxQty, effQty + 1))}
                        className="w-7 h-7 rounded-lg bg-white border border-slate-300 font-black cursor-pointer"
                      >
                        +
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="font-bold text-slate-700 block">
                      3. Chọn Nhà Cung Cấp đến lấy hàng lỗi (phải khớp NCC đã nhập):
                    </label>
                    <select
                      value={selectedSupplier}
                      onChange={(e) => {
                        onChangeSupplier(e.target.value);
                        onClearError();
                      }}
                      className="w-full px-2.5 py-2 rounded-xl bg-white border border-slate-300 text-slate-800 font-bold text-xs"
                    >
                      {SUPPLIER_LIST.map((sup) => (
                        <option key={sup} value={sup}>
                          {sup}
                        </option>
                      ))}
                    </select>
                    {!supplierMatched ? (
                      <div className="p-2 rounded-lg bg-rose-50 border border-rose-300 text-rose-700 text-[11px] font-bold">
                        ❌ Sai nhà cung cấp! Lô <strong>{activeItem.skuCode}</strong> được nhập từ{' '}
                        <strong>"{activeItem.supplierName}"</strong>. Vui lòng chọn đúng NCC!
                      </div>
                    ) : (
                      <div className="p-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold">
                        ✅ Khớp nhà cung cấp ({activeItem.supplierName}) — Thời gian dự kiến xe tới & hoàn tất:{' '}
                        <strong>{nextEstSeconds}s</strong>{' '}
                        {rtvQueue.length > 0
                          ? `(Đang xếp hàng đợi #${rtvQueue.length + 1})`
                          : '(Vào Cổng RTV ngay)'}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </>
          )}

          {errorText && (
            <div className="p-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-bold text-[11px]">
              ⚠️ {errorText}
            </div>
          )}
        </div>

        <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2">
          <div className="text-[11px] text-slate-600">
            Cổng RTV riêng: <strong>1 xe/lượt (30s/xe)</strong>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-2 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 text-xs font-bold cursor-pointer"
            >
              Đóng
            </button>
            <button
              type="button"
              disabled={!activeItem || !supplierMatched || busy}
              onClick={() => activeItem && supplierMatched && onSubmitReturn(activeItem, effQty, selectedSupplier)}
              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-white text-xs font-black transition cursor-pointer shadow-sm"
            >
              🚛 Trả Hàng ({effQty} thùng · {nextEstSeconds}s)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};


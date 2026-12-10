import React from 'react';

export interface OverflowItemView {
  skuCode: string;
  skuName: string;
  category: string;
  expMs: number;
  count: number;
  carryingCount: number;
}

interface Props {
  isOpen: boolean;
  totalCount: number;
  items: OverflowItemView[];
  onClose: () => void;
}

export const OverflowBufferModal: React.FC<Props> = ({
  isOpen,
  totalCount,
  items,
  onClose,
}) => {
  if (!isOpen) return null;

  return (
    <div className="absolute right-3 top-28 z-40 w-[calc(100vw-1.5rem)] sm:w-[370px] max-h-[68vh] bg-white/95 backdrop-blur-md border-2 border-sky-300 text-slate-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden text-xs">
      <div className="px-3.5 py-2.5 bg-sky-50 border-b border-sky-200 flex items-center justify-between gap-2 shrink-0">
        <div>
          <div className="font-semibold text-sky-900 text-xs flex items-center gap-1.5">
            <span>📦 Đệm Chờ Nạp Bãi Nhập</span>
            <span className="px-1.5 py-0.5 rounded-full bg-sky-600 text-white font-mono text-[10px]">
              {totalCount} thùng
            </span>
          </div>
          <div className="text-[10px] text-sky-700 mt-0.5">
            NV Bốc xếp Nhập sẽ bê từng thùng vào ô trống Bãi Nhập ở trạng thái <strong>Chưa KCS</strong>.
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="w-6 h-6 rounded-lg bg-white hover:bg-slate-100 border border-sky-200 text-slate-500 font-semibold text-[11px] flex items-center justify-center shrink-0 cursor-pointer"
        >
          ✕
        </button>
      </div>
      <div className="p-2.5 space-y-2 overflow-y-auto flex-1">
        {items.length === 0 ? (
          <div className="p-4 text-center rounded-xl bg-slate-50 border border-slate-200 text-slate-500 text-[11px]">
            Đệm chờ nạp Bãi Nhập hiện đã trống! Tất cả hàng đã được đưa vào Bãi Tập Kết.
          </div>
        ) : (
          items.map((ov) => {
            const daysLeft = Math.max(1, Math.round((ov.expMs - Date.now()) / 86400000));
            return (
              <div
                key={ov.skuCode}
                className="p-2.5 rounded-xl bg-sky-50/50 border border-sky-200 flex items-center justify-between gap-2"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="px-1.5 py-0.5 rounded bg-sky-600 text-white font-mono font-semibold text-[10px]">
                      {ov.skuCode}
                    </span>
                    <span className="px-1 py-0.5 rounded bg-white border border-slate-200 text-slate-600 font-semibold text-[9px]">
                      Nhóm {ov.category}
                    </span>
                    <span className="text-[9px] text-slate-400">HSD {daysLeft}n</span>
                  </div>
                  <div className="font-semibold text-slate-800 text-[11px] mt-0.5 truncate">{ov.skuName}</div>
                  {ov.carryingCount > 0 && (
                    <div className="text-[10px] font-semibold text-indigo-700 mt-0.5">
                      NV Bốc xếp đang bê {ov.carryingCount} thùng vào Bãi Nhập...
                    </div>
                  )}
                </div>
                <span className="px-2 py-1 rounded-lg bg-white border border-sky-300 font-mono font-semibold text-sky-800 text-xs shrink-0">
                  {ov.count} thùng
                </span>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};


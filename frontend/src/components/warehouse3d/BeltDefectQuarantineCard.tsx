import React from 'react';

export interface BeltDefectItemView {
  id: string;
  skuCode: string;
  skuName: string;
  orderCode: string;
  rackCode: string;
  reason: string;
  tier: number;
  leakedFromRole1?: boolean;
  defectType?: string;
}

interface Props {
  defects: BeltDefectItemView[];
  collapsed: boolean;
  busyId: string;
  onToggleCollapse: () => void;
  onResolve: (def: BeltDefectItemView, action: 'REPACK' | 'RETURN_TO_SHELF' | 'DISCARD') => Promise<void>;
}

export const BeltDefectQuarantineCard: React.FC<Props> = ({
  defects,
  collapsed,
  busyId,
  onToggleCollapse,
  onResolve,
}) => {
  if (defects.length === 0) return null;

  return (
    <div className="absolute right-3 bottom-16 z-30 w-[calc(100vw-1.5rem)] sm:w-[400px] bg-white/95 backdrop-blur-md border-2 border-rose-300 text-slate-800 rounded-2xl shadow-2xl overflow-hidden text-xs">
      <div className="px-3.5 py-2.5 bg-rose-50 border-b border-rose-200 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-base">⚠️</span>
          <div>
            <div className="font-semibold text-rose-800 text-xs">
              Khu Cách Ly Hàng Lỗi KCS ({defects.length} kiện)
            </div>
            <div className="text-[10px] text-rose-600">
              Quyết định hướng xử lý để đơn hàng tiếp tục hoặc hoàn kho
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onToggleCollapse}
          className="px-2 py-0.5 rounded-lg bg-white border border-rose-200 text-rose-700 font-semibold text-[10px] cursor-pointer"
        >
          {collapsed ? 'Mở' : 'Thu gọn'}
        </button>
      </div>
      {!collapsed && (
        <div className="p-3 space-y-2.5 max-h-64 overflow-y-auto">
          {defects.map((def) => {
            const isBusy = busyId === def.id;
            return (
              <div key={def.id} className="p-2.5 rounded-xl bg-rose-50/50 border border-rose-200 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="px-1.5 py-0.5 rounded bg-rose-600 text-white font-mono font-semibold text-[10px]">
                        {def.skuCode}
                      </span>
                      {def.orderCode && (
                        <span className="font-mono font-semibold text-indigo-700 text-[10px]">
                          #{def.orderCode}
                        </span>
                      )}
                      {def.rackCode && (
                        <span className="text-[10px] text-slate-500 font-medium">
                          Từ {def.rackCode}
                        </span>
                      )}
                    </div>
                    <div className="font-semibold text-slate-800 mt-0.5">{def.skuName}</div>
                    <div className="text-[10px] text-rose-700">{def.reason}</div>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => onResolve(def, 'REPACK')}
                    className="py-1.5 px-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-semibold text-[10px] cursor-pointer transition"
                  >
                    🔧 Bọc lại (-30k)
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => onResolve(def, 'RETURN_TO_SHELF')}
                    className="py-1.5 px-2 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-300 disabled:opacity-50 text-amber-800 font-semibold text-[10px] cursor-pointer transition"
                  >
                    ↩ Hoàn về Kho K1
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => onResolve(def, 'DISCARD')}
                    className="py-1.5 px-2 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-semibold text-[10px] cursor-pointer transition"
                  >
                    🗑️ Hủy & Lấy bù
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};


import React from 'react';

export interface InspectedRowModalData {
  rowIndex: number;
  rowCode: string;
  totalSlots: number;
  emptyCount: number;
  skuSummary: { sku: string; name: string; totalQty: number; earliestExp: number; slots: string[] }[];
  cols: {
    code: string;
    colIndex: number;
    tiers: {
      tier: number;
      state: 'occupied' | 'pending' | 'empty';
      sku?: string;
      name?: string;
      qty?: number;
      exp?: number;
      locationId?: string;
    }[];
  }[];
}

interface Props {
  modal: InspectedRowModalData | null;
  hidden?: boolean;
  stagedRackTargets: { rackCode: string; tier: number }[];
  onClose: () => void;
  onSelectOccupiedSlot: (colCode: string, tierObj: { tier: number; sku?: string; name?: string; qty?: number; exp?: number; locationId?: string }) => void;
  onToggleEmptySlot: (rackCode: string, tier: number) => void;
}

export const RowInspectModal: React.FC<Props> = ({
  modal,
  hidden,
  stagedRackTargets,
  onClose,
  onSelectOccupiedSlot,
  onToggleEmptySlot,
}) => {
  if (!modal || hidden) return null;

  return (
    <div className="absolute left-3 bottom-14 z-30 w-[calc(100vw-1.5rem)] sm:w-[360px] max-h-[60vh] bg-white/95 backdrop-blur-md border border-sky-200 text-slate-800 rounded-2xl shadow-xl flex flex-col overflow-hidden text-xs">
      <div className="px-3 py-2 bg-sky-50 border-b border-slate-200 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1.5">
          <span className="font-semibold text-xs text-blue-800">🗄️ Dãy Kệ {modal.rowCode}</span>
          <span className="px-1.5 py-0.5 rounded bg-white border border-blue-200 text-blue-700 font-semibold text-[9px]">
            {modal.totalSlots - modal.emptyCount}/{modal.totalSlots} ô có hàng
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="text-slate-400 hover:text-slate-700 px-1.5 py-0.5 rounded text-xs font-semibold cursor-pointer"
        >
          ✕
        </button>
      </div>

      <div className="p-2.5 space-y-2 overflow-y-auto">
        {modal.skuSummary.length > 0 && (
          <div className="space-y-1">
            {modal.skuSummary.map((sum) => (
              <div
                key={sum.sku}
                className="px-2 py-1.5 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between gap-2 text-[11px]"
              >
                <div className="min-w-0">
                  <span className="font-mono font-semibold text-indigo-700 mr-1.5">{sum.sku}</span>
                  <span className="font-medium text-slate-700 truncate">{sum.name}</span>
                </div>
                <span className="font-mono font-semibold text-emerald-700 shrink-0">{sum.totalQty} thùng</span>
              </div>
            ))}
          </div>
        )}

        <div className="space-y-1">
          {modal.cols.map((col) => (
            <div key={col.code} className="p-1.5 rounded-lg bg-slate-50 border border-slate-200 flex items-center gap-1.5">
              <span className="font-mono font-semibold text-[10px] text-slate-600 w-8 shrink-0">C{col.colIndex}</span>
              <div className="flex-1 grid grid-cols-3 gap-1">
                {col.tiers.map((t) => {
                  const isStaged = stagedRackTargets.some((st) => st.rackCode === col.code && st.tier === t.tier);
                  if (t.state === 'occupied') {
                    return (
                      <button
                        key={t.tier}
                        type="button"
                        onClick={() => onSelectOccupiedSlot(col.code, t)}
                        className="px-1 py-1 rounded bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-left transition cursor-pointer truncate"
                      >
                        <div className="text-[9px] font-semibold text-indigo-700 truncate">
                          T{t.tier}:{t.sku}
                        </div>
                        <div className="text-[9px] font-semibold text-slate-800">{t.qty} thùng</div>
                      </button>
                    );
                  }
                  if (t.state === 'pending') {
                    return (
                      <div key={t.tier} className="px-1 py-1 rounded bg-cyan-50 border border-cyan-200 text-cyan-800 text-[9px] font-semibold">
                        T{t.tier}: ⏳
                      </div>
                    );
                  }
                  return (
                    <button
                      key={t.tier}
                      type="button"
                      onClick={() => onToggleEmptySlot(col.code, t.tier)}
                      className={`px-1 py-1 rounded border text-[9px] font-semibold transition cursor-pointer ${
                        isStaged
                          ? 'bg-emerald-600 border-emerald-700 text-white'
                          : 'bg-white hover:bg-amber-50 border-slate-200 text-slate-500'
                      }`}
                    >
                      {isStaged ? `T${t.tier} ✓` : `T${t.tier} Trống`}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};


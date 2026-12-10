import React from 'react';

export interface RtvQueueItemSnapshot {
  id: string;
  skuCode: string;
  skuName: string;
  qty: number;
  supplierName: string;
  remainingSeconds: number;
  phase: 'queued' | 'arriving' | 'loading' | 'leaving';
}

interface RtvQueueBannerProps {
  queue: RtvQueueItemSnapshot[];
}

export const RtvQueueBanner: React.FC<RtvQueueBannerProps> = ({ queue }) => {
  if (queue.length === 0) return null;

  return (
    <div className="bg-white/95 backdrop-blur-md border-2 border-rose-400 text-rose-900 text-[10px] font-bold px-3 py-2 rounded-xl shadow-lg max-w-xs space-y-1.5">
      <div className="flex items-center justify-between gap-2 border-b border-rose-100 pb-1">
        <span className="font-black text-rose-700">
          🚛 Hàng đợi xe Trả Hàng Lỗi (Cổng RTV · {queue.length} xe)
        </span>
      </div>
      <div className="space-y-1 max-h-36 overflow-y-auto">
        {queue.map((job, idx) => (
          <div
            key={job.id}
            className={`p-1.5 rounded-lg border text-[10px] ${
              idx === 0
                ? 'bg-rose-50 border-rose-300 text-rose-900'
                : 'bg-slate-50 border-slate-200 text-slate-700'
            }`}
          >
            <div className="flex items-center justify-between gap-1">
              <span className="font-black truncate">
                #{idx + 1} · {job.supplierName}
              </span>
              <span className="font-mono font-black px-1.5 py-0.5 rounded bg-rose-600 text-white shrink-0">
                ⏳ {job.remainingSeconds}s
              </span>
            </div>
            <div className="text-[9px] text-slate-600 mt-0.5">
              {job.skuCode} ({job.qty} thùng) ·{' '}
              {idx === 0
                ? job.phase === 'arriving'
                  ? 'Xe đang lùi vào Cổng RTV'
                  : job.phase === 'loading'
                    ? 'Bốc xếp đang đưa hàng lên xe'
                    : 'Xe đang rời Cổng RTV về NCC'
                : `Chờ xe #${idx} rời bến`}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};


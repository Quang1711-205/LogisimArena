import React from 'react';

interface PreviewLiveOverlaysProps {
  inspected: number;
  handoverCount: number;
  stagedCount: number;
  outboundCapacity: number;
  shippedCount: number;
  truckStatus: string;
}

export const PreviewLiveOverlays: React.FC<PreviewLiveOverlaysProps> = ({
  inspected,
  handoverCount,
  stagedCount,
  outboundCapacity,
  shippedCount,
  truckStatus,
}) => {
  const effectiveOutboundCap = Math.max(6, Math.min(36, Math.round(Number(outboundCapacity || 36))));

  return (
    <>
      <div className="absolute top-3 left-3 pointer-events-none flex flex-wrap items-center gap-2">
        <div className="bg-slate-900/85 backdrop-blur text-white text-[11px] font-semibold px-3 py-1.5 rounded-xl shadow-lg flex items-center gap-3">
          <span>
            Đã kiểm định KCS: <strong className="text-emerald-400">{inspected}</strong>
          </span>
          <span className="text-slate-500">•</span>
          <span>
            Bàn giao Khu 2→3: <strong className="text-cyan-300">{handoverCount}</strong>
          </span>
          <span className="text-slate-500">•</span>
          <span>
            Đang tập kết:{' '}
            <strong className="text-amber-300">
              {stagedCount}/{effectiveOutboundCap}
            </strong>
          </span>
          <span className="text-slate-500">•</span>
          <span>
            Đã xuất kho: <strong className="text-emerald-300">{shippedCount} thùng</strong>
          </span>
          <span className="text-slate-500">•</span>
          <span>
            Xe tải: <strong className="text-white">{truckStatus}</strong>
          </span>
        </div>
      </div>

      <div className="absolute bottom-3 left-3 right-3 pointer-events-none flex flex-wrap items-center justify-between gap-2">
        <div className="bg-slate-900/80 backdrop-blur text-white text-[11px] font-medium px-3 py-1.5 rounded-xl shadow-lg">
          Kéo chuột trái để xoay • Cuộn chuột để thu phóng • Chuột phải để di chuyển
        </div>
        <div className="bg-white/95 backdrop-blur border border-slate-200 text-slate-700 text-[11px] font-bold px-3 py-1.5 rounded-xl shadow-lg flex items-center gap-3">
          <span className="text-blue-700">● Khu 1: Kệ SKU (Role 2)</span>
          <span className="text-emerald-700">● Khu 2: KCS & Đóng gói (Role 1)</span>
          <span className="text-amber-700">● Khu 3: Tập kết, Trả lỗi & Dock (Role 3)</span>
        </div>
      </div>
    </>
  );
};


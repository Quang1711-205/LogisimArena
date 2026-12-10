import React from 'react';
import { Box, Bot, Users, Gauge } from 'lucide-react';

interface PreviewModalHeaderProps {
  warehouseRows: number;
  warehouseCols: number;
  warehouseTiers: number;
  conveyorCount?: number;
  pickingAmrsCount: number;
  stagingAmrsCount: number;
  amrSpeedMps: number;
  inspectorsCount: number;
  dockWorkersCount: number;
  pickersCount: number;
  packersCount: number;
}

export const PreviewModalHeader: React.FC<PreviewModalHeaderProps> = ({
  warehouseRows,
  warehouseCols,
  warehouseTiers,
  conveyorCount = 2,
  pickingAmrsCount,
  stagingAmrsCount,
  amrSpeedMps,
  inspectorsCount,
  dockWorkersCount,
  pickersCount,
  packersCount,
}) => {
  const totalSlots = warehouseRows * warehouseCols * warehouseTiers;

  return (
    <div className="flex items-center gap-3">
      <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-sm shrink-0">
        <Box className="w-5 h-5" />
      </div>
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-sm font-extrabold text-slate-900">
            Xem trước Mô phỏng 3D — Giao diện người thi
          </h3>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
            ● Đang chạy mô phỏng trực tiếp
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 mt-0.5">
          <span>
            Kho:{' '}
            <strong className="text-slate-700">
              {warehouseRows} dãy kệ liền khối × {warehouseCols} khoang × {warehouseTiers} tầng
            </strong>{' '}
            ({totalSlots} vị trí · {conveyorCount} băng chuyền KCS)
          </span>
          <span className="text-slate-300">|</span>
          <span className="inline-flex items-center gap-1 text-orange-700 font-semibold">
            <Bot className="w-3.5 h-3.5" /> {pickingAmrsCount} AMR lấy hàng
          </span>
          <span className="inline-flex items-center gap-1 text-blue-700 font-semibold">
            <Bot className="w-3.5 h-3.5" /> {stagingAmrsCount} AMR tập kết
          </span>
          <span className="inline-flex items-center gap-1 text-slate-700 font-semibold">
            <Gauge className="w-3.5 h-3.5 text-emerald-600" /> {amrSpeedMps} m/s
          </span>
          <span className="inline-flex items-center gap-1 text-sky-700 font-semibold">
            <Users className="w-3.5 h-3.5" /> {pickersCount} NV bốc xếp nhập (Áo xanh lam)
          </span>
          <span className="inline-flex items-center gap-1 text-rose-700 font-semibold">
            <Users className="w-3.5 h-3.5" /> {inspectorsCount} NV KCS (Áo đỏ)
          </span>
          <span className="inline-flex items-center gap-1 text-purple-700 font-semibold">
            <Users className="w-3.5 h-3.5" /> {packersCount} NV đóng gói (Áo tím)
          </span>
          <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
            <Users className="w-3.5 h-3.5" /> {dockWorkersCount} NV bốc xếp xuất (Áo xanh lá)
          </span>
        </div>
      </div>
    </div>
  );
};


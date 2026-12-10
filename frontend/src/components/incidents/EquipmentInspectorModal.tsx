import React from 'react';
import { Bot, Cog, X, Search, Wrench, Clock, CheckCircle2, AlertTriangle } from 'lucide-react';

export interface EquipmentInspectorState {
  kind: 'ROBOT' | 'CONVEYOR';
  id: string;
  name: string;
  statusText: string;
  activityDetail: string;
  broken: boolean;
  inspected: boolean;
  repairing: boolean;
  technicianArrived: boolean;
  remainingRepairSeconds: number;
  repairDurationMinutes: number;
  repairCost: number;
  faultReason?: string;
  incidentId?: string;
  cartonsOnBelt?: number;
}

interface Props {
  state: EquipmentInspectorState | null;
  onClose: () => void;
  onInspect: () => void;
  onStartRepair: () => void;
}

const formatCountdown = (sec: number) => {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
};

export const EquipmentInspectorModal: React.FC<Props> = ({
  state,
  onClose,
  onInspect,
  onStartRepair,
}) => {
  if (!state) return null;

  const isRobot = state.kind === 'ROBOT';
  const Icon = isRobot ? Bot : Cog;

  const badgeClass = state.repairing
    ? 'bg-sky-50 text-sky-700 border-sky-200'
    : state.broken
    ? 'bg-rose-50 text-rose-700 border-rose-200'
    : 'bg-emerald-50 text-emerald-700 border-emerald-200';

  return (
    <div className="fixed bottom-16 right-3 sm:right-4 z-40 w-[min(360px,calc(100vw-1.5rem))] rounded-2xl bg-white/98 backdrop-blur-md border border-slate-200 shadow-2xl overflow-hidden">
      <div className="px-4 py-3.5 border-b border-slate-100 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
              state.broken ? 'bg-rose-100 text-rose-600' : 'bg-emerald-100 text-emerald-700'
            }`}
          >
            <Icon className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-semibold text-slate-900 truncate">{state.name}</div>
            <span
              className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border mt-0.5 ${badgeClass}`}
            >
              {state.statusText}
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-4 space-y-3.5 text-sm">
        <div className="rounded-xl bg-slate-50 px-3.5 py-2.5 space-y-1 text-xs">
          <div className="flex items-center justify-between text-slate-500">
            <span>Trạng thái vận hành</span>
            <span className="font-medium text-slate-800">{state.activityDetail}</span>
          </div>
          {!isRobot && typeof state.cartonsOnBelt === 'number' && (
            <div className="flex items-center justify-between text-slate-500">
              <span>Hàng trên băng chuyền</span>
              <span className="font-medium text-slate-800">{state.cartonsOnBelt} thùng</span>
            </div>
          )}
        </div>

        {!state.broken && (
          <div className="flex items-center gap-2 text-xs text-emerald-700 bg-emerald-50/70 px-3.5 py-2.5 rounded-xl">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>Thiết bị hoạt động bình thường, không phát hiện lỗi.</span>
          </div>
        )}

        {state.broken && !state.inspected && !state.repairing && (
          <div className="space-y-3">
            <div className="flex items-start gap-2 text-xs text-rose-800 bg-rose-50 px-3.5 py-2.5 rounded-xl">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
              <span>
                {isRobot
                  ? 'Robot dừng đột ngột trên đường line và có thể làm tắc luồng di chuyển. Nhấn kiểm tra để xác định lỗi.'
                  : 'Băng chuyền ngừng chạy trong khi hàng vẫn đang trên băng tải. Nhấn kiểm tra để xác định lỗi.'}
              </span>
            </div>
            <button
              type="button"
              onClick={onInspect}
              className="w-full py-2.5 px-4 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold transition inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Search className="w-4 h-4" />
              <span>Kiểm tra tình trạng hỏng hóc</span>
            </button>
          </div>
        )}

        {state.broken && state.inspected && !state.repairing && (
          <div className="space-y-3">
            <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 space-y-1.5 text-xs">
              <div className="font-semibold text-rose-900">Kết quả chẩn đoán lỗi</div>
              <div className="text-rose-800">
                {state.faultReason || 'Hỏng cụm truyền động cơ khí cần kỹ thuật viên can thiệp'}
              </div>
              <div className="pt-1.5 border-t border-rose-200/70 flex items-center justify-between text-rose-900">
                <span>Thời gian sửa:</span>
                <strong className="font-semibold">{state.repairDurationMinutes} phút</strong>
              </div>
              <div className="flex items-center justify-between text-rose-900">
                <span>Chi phí sửa chữa:</span>
                <strong className="font-semibold tabular-nums">
                  {state.repairCost.toLocaleString('vi-VN')} ₫
                </strong>
              </div>
            </div>

            <button
              type="button"
              onClick={onStartRepair}
              className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Wrench className="w-4 h-4" />
              <span>Gọi kỹ thuật sửa chữa ({state.repairCost.toLocaleString('vi-VN')} ₫)</span>
            </button>
          </div>
        )}

        {state.repairing && (
          <div className="rounded-xl bg-sky-50 border border-sky-200 p-3.5 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-sky-900 inline-flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-sky-600 animate-spin" />
                <span>
                  {state.technicianArrived
                    ? 'Kỹ thuật viên đang sửa chữa'
                    : 'Kỹ thuật viên đang di chuyển tới'}
                </span>
              </span>
              <span className="font-mono text-sm font-semibold text-sky-800 tabular-nums">
                {formatCountdown(state.remainingRepairSeconds)}
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-sky-200/80 overflow-hidden">
              <div
                className="h-full bg-sky-600 transition-all duration-300"
                style={{
                  width: `${Math.min(
                    100,
                    Math.max(
                      5,
                      100 -
                        (state.remainingRepairSeconds /
                          Math.max(1, state.repairDurationMinutes * 60)) *
                          100,
                    ),
                  )}%`,
                }}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};


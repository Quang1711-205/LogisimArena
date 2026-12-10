import React, { useState } from 'react';
import { Truck, Wrench, X, Play, Clock, AlertTriangle, ArrowRightLeft } from 'lucide-react';
import { CustomSelect, SelectOption } from '../ui/CustomSelect';

export type VehicleIncidentPhase =
  | 'awaiting_decision'
  | 'sub_arriving'
  | 'sub_transferring'
  | 'sub_waiting_command'
  | 'sub_departed'
  | 'rescue_arriving'
  | 'rescue_repairing';

export interface VehicleBreakdownModalState {
  incidentId?: string;
  brokenVehicleCode: string;
  substituteVehicleCode?: string;
  destinationLabel: string;
  orderCodes: string[];
  boxCount: number;
  transferredBoxes: number;
  phase: VehicleIncidentPhase;
  faultReason: string;
  repairDurationMinutes: number;
  remainingRepairSeconds: number;
  repairCost: number;
  substituteTransferCost: number;
}

interface Props {
  state: VehicleBreakdownModalState | null;
  availableVehicles: Array<{ id?: string; code: string; name?: string; type?: string }>;
  onClose: () => void;
  onDispatchSubstitute: (vehicleCode: string) => void;
  onStartSubstituteDeparture: () => void;
  onDispatchRescue: () => void;
}

const formatCountdown = (sec: number) => {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
};

export const VehicleBreakdownModal: React.FC<Props> = ({
  state,
  availableVehicles,
  onClose,
  onDispatchSubstitute,
  onStartSubstituteDeparture,
  onDispatchRescue,
}) => {
  const [selectedSubCode, setSelectedSubCode] = useState<string>('');

  if (!state) return null;

  const candidateVehicles = availableVehicles.filter((v) => v.code !== state.brokenVehicleCode);
  const vehicleOptions: SelectOption<string>[] =
    candidateVehicles.length > 0
      ? candidateVehicles.map((v) => ({
          value: v.code,
          label: `${v.code}${v.name ? ` · ${v.name}` : ''}`,
        }))
      : [{ value: 'XE-DU-PHONG-01', label: 'XE-DU-PHONG-01 · Xe cứu tải dự phòng' }];

  const chosenSub = selectedSubCode || vehicleOptions[0]?.value || 'XE-DU-PHONG-01';

  return (
    <div className="fixed bottom-16 right-3 sm:right-4 z-40 w-[min(400px,calc(100vw-1.5rem))] rounded-2xl bg-white/98 backdrop-blur-md border border-slate-200 shadow-2xl overflow-hidden">
      <div className="px-4 py-3.5 border-b border-slate-100 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
              state.phase === 'sub_waiting_command'
                ? 'bg-emerald-100 text-emerald-700'
                : 'bg-rose-100 text-rose-600'
            }`}
          >
            <Truck className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-semibold text-slate-900 truncate">
              {state.phase === 'sub_waiting_command'
                ? `Xe thay thế ${state.substituteVehicleCode || ''}`
                : `Sự cố xe ${state.brokenVehicleCode || 'giao hàng'}`}
            </div>
            <div className="text-xs text-slate-500 truncate">{state.destinationLabel}</div>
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

      <div className="p-4 space-y-3.5 text-xs">
        <div className="rounded-xl bg-slate-50 px-3.5 py-2.5 space-y-1">
          <div className="flex items-center justify-between text-slate-500">
            <span>Đơn hàng trên xe</span>
            <span className="font-mono font-semibold text-slate-800">
              {state.orderCodes.length > 0 ? state.orderCodes.join(', ') : `${state.boxCount} thùng`}
            </span>
          </div>
          <div className="flex items-center justify-between text-slate-500">
            <span>Số kiện hàng</span>
            <span className="font-medium text-slate-800">{state.boxCount} thùng</span>
          </div>
        </div>

        {state.phase === 'awaiting_decision' && (
          <div className="space-y-3">
            <div className="flex items-start gap-2 text-rose-800 bg-rose-50 px-3 py-2.5 rounded-xl">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
              <span>{state.faultReason}</span>
            </div>

            <div className="rounded-xl border border-slate-200 p-3 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-800 inline-flex items-center gap-1.5">
                  <ArrowRightLeft className="w-3.5 h-3.5 text-emerald-600" />
                  <span>1. Điều xe thay thế ra sang tải</span>
                </span>
                <span className="font-semibold text-emerald-700 tabular-nums">
                  {state.substituteTransferCost.toLocaleString('vi-VN')} ₫
                </span>
              </div>
              <CustomSelect
                value={chosenSub}
                options={vehicleOptions}
                placeholder="Chọn xe dự phòng"
                onChange={(val) => setSelectedSubCode(val)}
              />
              <button
                type="button"
                onClick={() => onDispatchSubstitute(chosenSub)}
                className="w-full py-2 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-medium transition cursor-pointer"
              >
                Điều xe {chosenSub} ra chuyển hàng
              </button>
            </div>

            <div className="rounded-xl border border-slate-200 p-3 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-800 inline-flex items-center gap-1.5">
                  <Wrench className="w-3.5 h-3.5 text-amber-600" />
                  <span>2. Gọi đội cứu hộ sửa tại chỗ</span>
                </span>
                <span className="font-semibold text-amber-700 tabular-nums">
                  {state.repairCost.toLocaleString('vi-VN')} ₫
                </span>
              </div>
              <div className="text-slate-500">
                Thời gian sửa dự kiến: <strong className="text-slate-700">{state.repairDurationMinutes} phút</strong>
              </div>
              <button
                type="button"
                onClick={onDispatchRescue}
                className="w-full py-2 px-3 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-medium transition cursor-pointer"
              >
                Gọi đội cứu hộ sửa xe
              </button>
            </div>
          </div>
        )}

        {(state.phase === 'sub_arriving' || state.phase === 'sub_transferring') && (
          <div className="rounded-xl bg-sky-50 border border-sky-200 p-3.5 space-y-2">
            <div className="font-semibold text-sky-900">
              {state.phase === 'sub_arriving'
                ? `Xe thay thế ${state.substituteVehicleCode || ''} đang di chuyển tới vị trí xe hỏng...`
                : `Đang bốc xếp chuyển hàng sang xe ${state.substituteVehicleCode || ''} (${state.transferredBoxes}/${state.boxCount} thùng)`}
            </div>
            <div className="h-1.5 rounded-full bg-sky-200 overflow-hidden">
              <div
                className="h-full bg-sky-600 transition-all duration-300"
                style={{
                  width:
                    state.phase === 'sub_arriving'
                      ? '30%'
                      : `${Math.min(100, Math.round((state.transferredBoxes / Math.max(1, state.boxCount)) * 100))}%`,
                }}
              />
            </div>
          </div>
        )}

        {state.phase === 'sub_waiting_command' && (
          <div className="space-y-3">
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 space-y-1 text-emerald-900">
              <div className="font-semibold">Đã bốc xếp xong toàn bộ hàng sang xe thay thế</div>
              <div>
                Điểm giao: <strong>{state.destinationLabel}</strong>
              </div>
              <div>
                Đơn hàng:{' '}
                <strong className="font-mono">
                  {state.orderCodes.length > 0 ? state.orderCodes.join(', ') : `${state.boxCount} thùng`}
                </strong>
              </div>
            </div>
            <button
              type="button"
              onClick={onStartSubstituteDeparture}
              className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold transition inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Play className="w-4 h-4" />
              <span>Bắt đầu đi giao hàng</span>
            </button>
          </div>
        )}

        {(state.phase === 'rescue_arriving' || state.phase === 'rescue_repairing') && (
          <div className="rounded-xl bg-amber-50 border border-amber-200 p-3.5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-amber-900 inline-flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-amber-600" />
                <span>
                  {state.phase === 'rescue_arriving'
                    ? 'Đội cứu hộ đang di chuyển tới vị trí xe hỏng...'
                    : 'Kỹ thuật viên đang sửa chữa trực tiếp'}
                </span>
              </span>
              {state.phase === 'rescue_repairing' && (
                <span className="font-mono text-sm font-semibold text-amber-800 tabular-nums">
                  {formatCountdown(state.remainingRepairSeconds)}
                </span>
              )}
            </div>
            {state.phase === 'rescue_repairing' && (
              <div className="h-1.5 rounded-full bg-amber-200 overflow-hidden">
                <div
                  className="h-full bg-amber-600 transition-all duration-300"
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
            )}
          </div>
        )}
      </div>
    </div>
  );
};


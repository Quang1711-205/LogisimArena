import React, { useState } from 'react';
import { X, Truck, MapPin, Package, CheckCircle2, RotateCcw, ChevronDown, ChevronUp, AlertCircle } from 'lucide-react';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  vehicles?: any[];
  backendOrders?: any[];
  dockSnapshot: {
    state: string;
    vehicleId: string;
    vehicleCode: string;
    maxWeightKg: number;
    tripId: string;
    dest: string;
    loadedCount: number;
    assignedOrderIds: string[];
    assignedOrderCodes: string[];
    outboundTotalSlots: number;
    stagedSlotsManifest?: any[];
    stagedByOrder: Record<string, { stagedCount: number; inPipelineCount: number; slots: string[] }>;
  };
  selectedOrderIdsToAssign: string[];
  setSelectedOrderIdsToAssign: React.Dispatch<React.SetStateAction<string[]>>;
  dispatchBusy: boolean;
  setDispatchBusy: React.Dispatch<React.SetStateAction<boolean>>;
  dispatchError: string;
  setDispatchError: React.Dispatch<React.SetStateAction<string>>;
  onCallVehicleToDock?: (vehicleId: string) => Promise<any>;
  onRecallVehicleFromDock?: (vehicleId: string) => Promise<any>;
  onAssignOrdersToVehicle?: (vehicleId: string, orderIds: string[], tripId?: string) => Promise<any>;
  onDepartTruck?: (tripId?: string, vehicleId?: string) => Promise<any>;
  callVehicle3D?: (vehicle: { id: string; code: string; maxWeightKg: number }, tripId: string) => void;
  recallOutboundTruck?: () => void;
  assignOrdersToTruck3D?: (orders: { id: string; code: string; deliveryZone?: string }[], tripId: string) => void;
  departOutboundTruck?: () => void;
}

const VEHICLE_TYPE_VI: Record<string, string> = {
  MOTORBIKE: 'Xe máy',
  VAN: 'Xe tải van',
  TRUCK_LIGHT: 'Xe tải nhẹ',
  TRUCK_MEDIUM: 'Xe tải trung',
  TRUCK_HEAVY: 'Xe tải nặng',
  CONTAINER: 'Xe container',
};

const VEHICLE_STATUS_VI: Record<string, { label: string; cls: string }> = {
  AVAILABLE: { label: 'Sẵn sàng', cls: 'bg-emerald-50 text-emerald-700' },
  LOADING: { label: 'Tại cửa xuất', cls: 'bg-amber-50 text-amber-700' },
  AT_DOCK: { label: 'Tại cửa xuất', cls: 'bg-amber-50 text-amber-700' },
  IN_TRANSIT: { label: 'Đang giao', cls: 'bg-blue-50 text-blue-700' },
  DISPATCHED: { label: 'Đang giao', cls: 'bg-blue-50 text-blue-700' },
  MAINTENANCE: { label: 'Đang sửa', cls: 'bg-rose-50 text-rose-700' },
  BROKEN: { label: 'Gặp sự cố', cls: 'bg-rose-50 text-rose-700' },
};

const PRIORITY_VI: Record<string, { label: string; cls: string }> = {
  VIP: { label: 'VIP', cls: 'bg-indigo-50 text-indigo-700' },
  URGENT: { label: 'Gấp', cls: 'bg-rose-50 text-rose-700' },
};

const formatVehicleCapacity = (v: any) => {
  const parts: string[] = [];
  if (Number(v.maxCartons || 0) > 0) parts.push(`${v.maxCartons} thùng`);
  if (Number(v.maxWeightKg || 0) > 0) parts.push(`${Number(v.maxWeightKg).toLocaleString('vi-VN')} kg`);
  if (Number(v.maxVolumeLiters || 0) > 0) parts.push(`${Number(v.maxVolumeLiters).toLocaleString('vi-VN')} L`);
  return parts.length > 0 ? parts.join(' · ') : `${Number(v.maxWeightKg || 1000).toLocaleString('vi-VN')} kg`;
};

export const OutboundDispatchModal: React.FC<Props> = ({
  isOpen,
  onClose,
  vehicles,
  backendOrders,
  dockSnapshot,
  selectedOrderIdsToAssign,
  setSelectedOrderIdsToAssign,
  dispatchBusy,
  setDispatchBusy,
  dispatchError,
  setDispatchError,
  onCallVehicleToDock,
  onRecallVehicleFromDock,
  onAssignOrdersToVehicle,
  onDepartTruck,
  callVehicle3D,
  recallOutboundTruck,
  assignOrdersToTruck3D,
  departOutboundTruck,
}) => {
  const [manifestOpen, setManifestOpen] = useState(true);

  if (!isOpen) return null;

  const fleet = (vehicles || []).length > 0 ? vehicles! : [];
  const activeOrdersList = (backendOrders || []).filter(
    (o: any) => !['DELIVERED', 'CANCELLED', 'FAILED_DELIVERY'].includes(String(o.status || '').toUpperCase())
  );

  const dockVehicle =
    fleet.find((v: any) => v.id === dockSnapshot.vehicleId || v.status === 'LOADING') || null;
  const isAtDock = ['arrive', 'loading', 'ready_depart'].includes(dockSnapshot.state);
  const isInTransit = ['leave', 'delivering', 'returning'].includes(dockSnapshot.state);

  const orderWeightKg = (o: any) => {
    const totalQty = (o.items || []).reduce((s: number, it: any) => s + Number(it.requiredQty || 0), 0);
    return Math.max(0.8, totalQty * 0.8);
  };

  const chosenOrders = activeOrdersList.filter((o: any) => selectedOrderIdsToAssign.includes(o.id));
  const chosenWeightKg = chosenOrders.reduce((s: number, o: any) => s + orderWeightKg(o), 0);
  const maxCap = Number(dockVehicle?.maxWeightKg || dockSnapshot.maxWeightKg || 1500);
  const isOverweight = chosenWeightKg > maxCap;

  const currentStep = !isAtDock ? 1 : dockSnapshot.assignedOrderCodes.length === 0 ? 2 : 3;
  const manifestList = dockSnapshot.stagedSlotsManifest || [];
  const canDepart =
    isAtDock &&
    dockSnapshot.assignedOrderCodes.length > 0 &&
    (dockSnapshot.state === 'ready_depart' || dockSnapshot.loadedCount > 0) &&
    !dispatchBusy;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-xs p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl bg-white border border-slate-200 text-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 bg-white border-b border-slate-200 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
              <Truck className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="font-semibold text-sm sm:text-base text-slate-900 truncate">
                Điều phối xuất hàng
              </h2>
            </div>
          </div>

          <div className="hidden md:flex items-center gap-1.5 text-[11px] font-semibold">
            {[
              { num: 1, label: 'Gọi xe' },
              { num: 2, label: 'Gán đơn' },
              { num: 3, label: 'Xuất bến' },
            ].map((s) => {
              const done = currentStep > s.num;
              const active = currentStep === s.num;
              return (
                <span
                  key={s.num}
                  className={`px-2.5 py-1 rounded-lg ${
                    done
                      ? 'bg-emerald-50 text-emerald-700'
                      : active
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-400'
                  }`}
                >
                  {s.num}. {s.label}
                </span>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-rose-50 text-slate-500 hover:text-rose-600 flex items-center justify-center transition cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5 overflow-y-auto bg-white flex-1">
          <div className="p-3.5 rounded-xl bg-slate-50 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                  isAtDock
                    ? 'bg-emerald-100 text-emerald-700'
                    : isInTransit
                      ? 'bg-blue-100 text-blue-700'
                      : 'bg-white border border-slate-200 text-slate-500'
                }`}
              >
                <Truck className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-semibold text-slate-900">
                  {isAtDock
                    ? `Đang tại cửa xuất: ${dockSnapshot.vehicleCode || dockVehicle?.code || 'XE-01'}`
                    : isInTransit
                      ? `Xe ${dockSnapshot.vehicleCode || ''} đang giao hàng · Khu ${dockSnapshot.dest}`
                      : 'Cửa xuất hàng đang trống'}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  {isAtDock ? (
                    <>
                      <span>
                        Đơn đã gán:{' '}
                        <strong className="text-slate-800">
                          {dockSnapshot.assignedOrderCodes.length > 0
                            ? dockSnapshot.assignedOrderCodes.join(', ')
                            : 'Chưa có'}
                        </strong>
                      </span>
                      <span>·</span>
                      <span>
                        Đã bốc: <strong className="text-emerald-700">{dockSnapshot.loadedCount} thùng</strong>
                      </span>
                      <span>·</span>
                      <span className="font-semibold text-indigo-700">
                        {dockSnapshot.state === 'ready_depart'
                          ? 'Sẵn sàng xuất bến'
                          : dockSnapshot.state === 'loading'
                            ? 'Đang bốc hàng lên xe'
                            : 'Đang lùi vào cửa xuất'}
                      </span>
                    </>
                  ) : isInTransit ? (
                    <span>Chờ xe hoàn tất chuyến giao hoặc chọn xe sẵn sàng khác.</span>
                  ) : (
                    <span>Chọn 1 phương tiện sẵn sàng ở Bước 1 để gọi vào cửa xuất.</span>
                  )}
                </div>
              </div>
            </div>

            {isAtDock && dockSnapshot.loadedCount === 0 && (
              <button
                type="button"
                disabled={dispatchBusy}
                onClick={async () => {
                  setDispatchError('');
                  setDispatchBusy(true);
                  try {
                    if (onRecallVehicleFromDock && (dockSnapshot.vehicleId || dockVehicle?.id)) {
                      await onRecallVehicleFromDock(dockSnapshot.vehicleId || dockVehicle.id);
                    }
                    recallOutboundTruck?.();
                    setSelectedOrderIdsToAssign([]);
                  } catch (err: any) {
                    setDispatchError(err?.response?.data?.message || err?.message || 'Lỗi thu hồi xe');
                  } finally {
                    setDispatchBusy(false);
                  }
                }}
                className="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-700 flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Thu hồi xe</span>
              </button>
            )}
          </div>

          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <button
              type="button"
              onClick={() => setManifestOpen((v) => !v)}
              className="w-full px-3.5 py-2.5 bg-slate-50 hover:bg-slate-100/80 flex items-center justify-between gap-2 text-left transition cursor-pointer"
            >
              <div className="flex items-center gap-2 min-w-0">
                <Package className="w-4 h-4 text-indigo-600 shrink-0" />
                <span className="text-xs font-semibold text-slate-900">
                  Hàng đã bàn giao tại bãi xuất
                </span>
                <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 font-mono text-[11px] font-semibold text-indigo-700">
                  {manifestList.length}/{dockSnapshot.outboundTotalSlots} ô
                </span>
              </div>
              {manifestOpen ? (
                <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
              ) : (
                <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
              )}
            </button>

            {manifestOpen && (
              <div className="border-t border-slate-200 bg-white">
                {manifestList.length === 0 ? (
                  <div className="py-5 px-4 text-center text-xs text-slate-400">
                    Chưa có kiện hàng nào tại bãi xuất
                  </div>
                ) : (
                  <div className="max-h-44 overflow-y-auto overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50/80 text-[11px] text-slate-500 border-b border-slate-100 sticky top-0">
                        <tr>
                          <th className="py-2 px-3 font-semibold">Vị trí</th>
                          <th className="py-2 px-3 font-semibold">Đơn hàng</th>
                          <th className="py-2 px-3 font-semibold">Sản phẩm</th>
                          <th className="py-2 px-3 font-semibold">Tuyến giao</th>
                          <th className="py-2 px-3 font-semibold text-right">Hạn dùng</th>
                          <th className="py-2 px-3 font-semibold text-right">Bàn giao</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {manifestList.map((st) => {
                          const prio = PRIORITY_VI[st.priority];
                          return (
                            <tr key={st.slotCode} className="hover:bg-slate-50/70">
                              <td className="py-2 px-3 whitespace-nowrap">
                                <div className="flex items-center gap-1.5">
                                  <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 font-mono font-semibold text-[11px]">
                                    {st.slotCode}
                                  </span>
                                  {st.isNearDock && (
                                    <span className="text-[10px] text-slate-500 font-medium">Gần cửa</span>
                                  )}
                                </div>
                              </td>
                              <td className="py-2 px-3 whitespace-nowrap">
                                <div className="flex items-center gap-1.5">
                                  <span className="font-mono font-semibold text-slate-900">
                                    {st.orderCode || '—'}
                                  </span>
                                  {prio && (
                                    <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${prio.cls}`}>
                                      {prio.label}
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="py-2 px-3 max-w-[210px]">
                                <div className="font-medium text-slate-800 truncate">
                                  <span className="font-mono text-slate-500 mr-1">{st.skuCode}</span>
                                  {st.skuName}
                                </div>
                              </td>
                              <td className="py-2 px-3 text-slate-600 whitespace-nowrap">
                                {st.deliveryZone}
                              </td>
                              <td className="py-2 px-3 text-right font-mono text-slate-600 whitespace-nowrap">
                                {st.lotExpDays} ngày
                              </td>
                              <td className="py-2 px-3 text-right whitespace-nowrap">
                                {st.handoverVerified ? (
                                  <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold text-[11px]">
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    <span>Đủ</span>
                                  </span>
                                ) : (
                                  <span className="text-amber-700 font-semibold text-[11px]">Thiếu</span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-slate-900">
                1. Chọn phương tiện vào cửa xuất ({fleet.length} xe)
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {fleet.map((v: any) => {
                const isThisAtDock =
                  dockSnapshot.vehicleId === v.id || (dockSnapshot.state !== 'away' && v.status === 'LOADING');
                const canCall = dockSnapshot.state === 'away' && (v.status === 'AVAILABLE' || v.status === 'LOADING');
                const statusInfo = isThisAtDock
                  ? { label: 'Tại cửa xuất', cls: 'bg-amber-50 text-amber-700' }
                  : VEHICLE_STATUS_VI[v.status] || { label: v.status, cls: 'bg-slate-100 text-slate-600' };
                const typeLabel = VEHICLE_TYPE_VI[v.type] || v.type || 'Xe tải';

                return (
                  <div
                    key={v.id}
                    className={`p-3 rounded-xl border flex flex-col justify-between gap-2.5 transition ${
                      isThisAtDock
                        ? 'bg-indigo-50/40 border-indigo-400'
                        : v.status === 'IN_TRANSIT'
                          ? 'bg-slate-50 border-slate-200 opacity-75'
                          : 'bg-white border-slate-200'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-semibold text-slate-900 text-xs truncate">
                          {v.code}
                        </span>
                        <span className={`px-2 py-0.5 rounded-md text-[10px] font-semibold shrink-0 ${statusInfo.cls}`}>
                          {statusInfo.label}
                        </span>
                      </div>
                      {v.name && (
                        <div className="text-[11px] font-medium text-slate-700 truncate">{v.name}</div>
                      )}
                      <div className="text-[11px] text-slate-500">
                        {typeLabel} · {formatVehicleCapacity(v)}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Cước: <span className="font-mono text-slate-700">{Number(v.costPerKm || 0).toLocaleString('vi-VN')}đ/km</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={!canCall || dispatchBusy}
                      onClick={async () => {
                        setDispatchError('');
                        setDispatchBusy(true);
                        try {
                          let tripId = '';
                          if (onCallVehicleToDock) {
                            const res = await onCallVehicleToDock(v.id);
                            tripId = res?.trip?.id || '';
                          }
                          callVehicle3D?.(
                            { id: v.id, code: v.code, maxWeightKg: Number(v.maxWeightKg || 1500) },
                            tripId
                          );
                          setSelectedOrderIdsToAssign([]);
                        } catch (err: any) {
                          setDispatchError(
                            err?.response?.data?.message || err?.message || 'Không thể gọi xe vào cửa xuất'
                          );
                        } finally {
                          setDispatchBusy(false);
                        }
                      }}
                      className={`w-full py-2 rounded-lg font-semibold text-xs transition cursor-pointer ${
                        isThisAtDock
                          ? 'bg-indigo-100 text-indigo-800'
                          : canCall
                            ? 'bg-slate-900 hover:bg-slate-800 text-white'
                            : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                      }`}
                    >
                      {isThisAtDock ? 'Đang tại cửa xuất' : 'Gọi vào cửa xuất'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-slate-900">
                2. Gán đơn hàng lên xe {dockSnapshot.vehicleCode ? `(${dockSnapshot.vehicleCode})` : ''}
              </h3>
              {isAtDock && (
                <span className={`text-xs font-medium ${isOverweight ? 'text-rose-600 font-semibold' : 'text-slate-500'}`}>
                  Tải đã chọn: <strong className="font-mono text-slate-900">{chosenWeightKg.toFixed(1)}</strong> / {maxCap.toLocaleString('vi-VN')} kg
                </span>
              )}
            </div>

            {activeOrdersList.length === 0 ? (
              <div className="p-4 rounded-xl bg-slate-50 text-center text-slate-400 text-xs">
                Không còn đơn hàng chờ xuất bến
              </div>
            ) : (
              <div className="space-y-2 max-h-52 overflow-y-auto pr-0.5">
                {activeOrdersList.map((o: any) => {
                  const st = dockSnapshot.stagedByOrder[o.code] || {
                    stagedCount: 0,
                    inPipelineCount: 0,
                    slots: [],
                  };
                  const isChecked = selectedOrderIdsToAssign.includes(o.id);
                  const isAssigned = dockSnapshot.assignedOrderCodes.includes(o.code);
                  const totalQty = (o.items || []).reduce((s: number, it: any) => s + Number(it.requiredQty || 0), 0);
                  const wKg = orderWeightKg(o);
                  const prio = PRIORITY_VI[o.priority];

                  return (
                    <label
                      key={o.id}
                      className={`flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 p-3 rounded-xl border transition ${
                        !isAtDock ? 'opacity-70 cursor-not-allowed' : 'cursor-pointer'
                      } ${
                        isAssigned
                          ? 'bg-emerald-50/60 border-emerald-300'
                          : isChecked
                            ? 'bg-indigo-50/50 border-indigo-400'
                            : 'bg-white border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <input
                          type="checkbox"
                          disabled={!isAtDock}
                          checked={isChecked || isAssigned}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedOrderIdsToAssign((prev) => (prev.includes(o.id) ? prev : [...prev, o.id]));
                            } else {
                              setSelectedOrderIdsToAssign((prev) => prev.filter((id) => id !== o.id));
                            }
                          }}
                          className="w-4 h-4 accent-indigo-600 shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-mono font-semibold text-slate-900 text-xs">{o.code}</span>
                            {prio && (
                              <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${prio.cls}`}>
                                {prio.label}
                              </span>
                            )}
                            <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                              <MapPin className="w-3 h-3 text-slate-400" />
                              {o.deliveryZone || 'Khu A'}
                            </span>
                            {isAssigned && (
                              <span className="px-2 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] font-semibold">
                                Đã gán lên {dockSnapshot.vehicleCode}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate mt-0.5">
                            {o.customerName} · {totalQty} thùng (~{wKg.toFixed(1)} kg) ·{' '}
                            <span className="font-mono font-semibold text-slate-800">
                              {Number(o.totalValue || 0).toLocaleString('vi-VN')}đ
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="shrink-0 ml-7 sm:ml-0">
                        {st.stagedCount > 0 ? (
                          <span className="inline-block px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 text-[11px] font-semibold">
                            Tại bãi: {st.slots.slice(0, 3).join(', ')}
                            {st.slots.length > 3 ? ` +${st.slots.length - 3}` : ''} ({st.stagedCount} thùng)
                          </span>
                        ) : st.inPipelineCount > 0 ? (
                          <span className="inline-block px-2.5 py-1 rounded-lg bg-amber-50 text-amber-700 text-[11px] font-semibold">
                            Đang kiểm / đóng gói ({st.inPipelineCount})
                          </span>
                        ) : (
                          <span className="inline-block px-2.5 py-1 rounded-lg bg-slate-100 text-slate-500 text-[11px]">
                            Chưa lấy hàng
                          </span>
                        )}
                      </div>
                    </label>
                  );
                })}
              </div>
            )}

            {isAtDock && (
              <button
                type="button"
                disabled={selectedOrderIdsToAssign.length === 0 || isOverweight || dispatchBusy}
                onClick={async () => {
                  setDispatchError('');
                  setDispatchBusy(true);
                  try {
                    const vehicleId = dockSnapshot.vehicleId || dockVehicle?.id;
                    const mergedIds = Array.from(new Set([...dockSnapshot.assignedOrderIds, ...selectedOrderIdsToAssign]));
                    const mergedOrders = activeOrdersList.filter((o: any) => mergedIds.includes(o.id));
                    let nextTripId = dockSnapshot.tripId;
                    if (onAssignOrdersToVehicle && vehicleId) {
                      const res = await onAssignOrdersToVehicle(vehicleId, mergedIds, dockSnapshot.tripId || undefined);
                      nextTripId = res?.trip?.id || nextTripId;
                    }
                    assignOrdersToTruck3D?.(
                      mergedOrders.map((o: any) => ({
                        id: o.id,
                        code: o.code,
                        deliveryZone: o.deliveryZone,
                      })),
                      nextTripId
                    );
                    setSelectedOrderIdsToAssign(mergedIds);
                  } catch (err: any) {
                    setDispatchError(err?.response?.data?.message || err?.message || 'Lỗi gán đơn lên xe');
                  } finally {
                    setDispatchBusy(false);
                  }
                }}
                className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white font-semibold text-xs transition cursor-pointer"
              >
                {dispatchBusy
                  ? 'Đang gán đơn & bốc hàng...'
                  : `Gán ${selectedOrderIdsToAssign.length} đơn lên xe & bắt đầu bốc hàng`}
              </button>
            )}
          </div>

          {dispatchError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{dispatchError}</span>
            </div>
          )}
        </div>

        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="text-xs text-slate-600">
            {isAtDock
              ? dockSnapshot.assignedOrderCodes.length === 0
                ? 'Chọn đơn hàng ở mục 2 rồi gán lên xe'
                : dockSnapshot.state === 'loading'
                  ? `Đang bốc hàng lên xe (${dockSnapshot.loadedCount} thùng)...`
                  : `Xe ${dockSnapshot.vehicleCode} sẵn sàng xuất bến (${dockSnapshot.loadedCount} thùng)`
              : 'Chọn 1 xe ở mục 1 để gọi vào cửa xuất'}
          </div>

          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-semibold cursor-pointer transition"
            >
              Đóng
            </button>
            <button
              type="button"
              disabled={!canDepart}
              onClick={async () => {
                setDispatchError('');
                setDispatchBusy(true);
                try {
                  if (onDepartTruck) {
                    await onDepartTruck(dockSnapshot.tripId || undefined, dockSnapshot.vehicleId || dockVehicle?.id);
                  }
                  departOutboundTruck?.();
                  setSelectedOrderIdsToAssign([]);
                  onClose();
                } catch (err: any) {
                  setDispatchError(err?.response?.data?.message || err?.message || 'Không thể cho xe xuất bến');
                } finally {
                  setDispatchBusy(false);
                }
              }}
              className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white font-semibold text-xs transition cursor-pointer"
            >
              {dispatchBusy ? 'Đang xuất bến...' : 'Xuất bến giao hàng'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

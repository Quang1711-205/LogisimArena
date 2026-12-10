import React, { useState } from 'react';
import {
  Truck,
  ChevronRight,
  Package,
  Clock,
  ScrollText,
  MapPin,
  CheckCircle2,
  Send,
  PanelLeftClose,
  Activity,
} from 'lucide-react';
import type { Order } from '../OrderFulfillment';
import { OrderDetailModal } from './OrderDetailModal';

interface Props {
  orderLeft: number;
  inspected: number;
  handoverCount: number;
  stagedCount: number;
  shippedCount: number;
  truckStatus: string;
  cashBalance: number;
  events: string[];
  speed: number;
  onToggleSpeed: () => void;
  onOpenManagement: (tabIndex?: number) => void;
  orders?: Order[];
  simMinute?: number;
  elapsedSeconds?: number;
  totalRevenue?: number;
  profit?: number;
  onTimeDelivery?: number;
  totalScore?: number;
  manualControlMode?: boolean;
  onPickOrder?: (order: any) => Promise<void> | void;
  onPackOrder?: (orderId: string, boxSize: 'SMALL' | 'MEDIUM' | 'LARGE') => Promise<void> | void;
  onDispatchTruck?: (zone?: 'A' | 'B' | 'C') => void;
  activePickOrderId?: string | null;
  onSelectActivePickOrder?: (orderId: string | null) => void;
  isSubmitted?: boolean;
  onRequestSubmit?: () => void;
  hasUpcomingOrders?: boolean;
  canPickOrders?: boolean;
  canDispatchTransport?: boolean;
}

const ORDER_STATUS_VI: Record<string, { label: string; cls: string }> = {
  NEW: { label: 'Mới nhận', cls: 'bg-slate-100 text-slate-700' },
  ALLOCATED: { label: 'Chờ lấy', cls: 'bg-slate-100 text-slate-700' },
  PICKING: { label: 'Đang lấy', cls: 'bg-amber-50 text-amber-700' },
  PICKED: { label: 'Đã lấy xong', cls: 'bg-sky-50 text-sky-700' },
  PACKING: { label: 'Đang đóng gói', cls: 'bg-indigo-50 text-indigo-700' },
  READY_TO_SHIP: { label: 'Chờ xuất xe', cls: 'bg-teal-50 text-teal-700' },
  IN_DELIVERY: { label: 'Đang giao', cls: 'bg-blue-50 text-blue-700' },
  DELIVERED: { label: 'Đã giao', cls: 'bg-emerald-50 text-emerald-700' },
};

function formatSlaDuration(totalSecs: number): string {
  const abs = Math.max(0, Math.round(totalSecs));
  const m = Math.floor(abs / 60);
  const s = abs % 60;
  if (m <= 0) return `${s}s`;
  return `${m}p ${String(s).padStart(2, '0')}s`;
}

export const WarehouseHud: React.FC<Props> = ({
  orderLeft,
  inspected,
  handoverCount,
  stagedCount,
  shippedCount,
  truckStatus,
  cashBalance,
  events,
  speed,
  onToggleSpeed,
  onOpenManagement,
  orders = [],
  simMinute = 0,
  elapsedSeconds,
  totalRevenue = 0,
  profit = 0,
  onTimeDelivery,
  manualControlMode = false,
  onPickOrder,
  onPackOrder,
  onDispatchTruck,
  activePickOrderId,
  onSelectActivePickOrder,
  isSubmitted = false,
  onRequestSubmit,
  hasUpcomingOrders = false,
  canPickOrders = true,
  canDispatchTransport = true,
}) => {
  const [collapsed, setCollapsed] = useState(false);
  const [activeTab, setActiveTab] = useState<'ORDERS' | 'STATUS' | 'LOG'>('ORDERS');
  const [selectedOrder, setSelectedOrder] = useState<any | null>(null);

  const effectiveElapsedSec = elapsedSeconds !== undefined ? elapsedSeconds : simMinute * 60;
  const pendingOrders = orders.filter((o) => o.status !== 'DELIVERED');
  const deliveredCount = orders.length - pendingOrders.length;
  const allOrdersCompleted = orders.length > 0 && pendingOrders.length === 0 && !hasUpcomingOrders;

  const sortedOrders = [...orders].sort((a, b) => {
    const aDone = a.status === 'DELIVERED' ? 1 : 0;
    const bDone = b.status === 'DELIVERED' ? 1 : 0;
    if (aDone !== bDone) return aDone - bDone;
    return (a.deadlineSimulationMinute || 999) - (b.deadlineSimulationMinute || 999);
  });

  const urgentCount = pendingOrders.filter((o) => {
    const remSec = Number(o.deadlineSimulationMinute || 60) * 60 - effectiveElapsedSec;
    return remSec <= 60;
  }).length;

  return (
    <>
      {collapsed ? (
        <button
          type="button"
          onClick={() => setCollapsed(false)}
          title="Mở bảng điều hành đơn hàng"
          className="absolute left-3 top-3 z-30 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl shadow-lg px-3 py-2 flex items-center gap-2 text-xs font-semibold text-slate-800 transition cursor-pointer"
        >
          <Package className="w-4 h-4 text-indigo-600 shrink-0" />
          <span>Đơn hàng</span>
          <span
            className={`px-1.5 py-0.5 rounded-md text-[11px] font-mono font-semibold ${
              urgentCount > 0 ? 'bg-rose-100 text-rose-700' : 'bg-indigo-50 text-indigo-700'
            }`}
          >
            {pendingOrders.length}
          </span>
          <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
        </button>
      ) : (
        <div className="absolute left-3 top-3 z-30 w-[calc(100vw-1.5rem)] sm:w-[314px] max-w-[330px] bg-white border border-slate-200 rounded-2xl shadow-xl text-xs text-slate-800 select-none overflow-hidden flex flex-col">
          <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-slate-100 bg-white">
            <div className="flex items-center gap-2 min-w-0">
              <Package className="w-4 h-4 text-indigo-600 shrink-0" />
              <span className="font-semibold text-[13px] text-slate-900 truncate">
                Điều hành & Đơn hàng
              </span>
              {urgentCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-rose-50 text-rose-700 shrink-0">
                  {urgentCount} sát hạn
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              title="Thu gọn"
              className="w-7 h-7 rounded-lg hover:bg-slate-100 text-slate-500 hover:text-slate-800 flex items-center justify-center transition cursor-pointer shrink-0"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          </div>

          <div className="p-3 space-y-2.5">
            <div className="grid grid-cols-3 gap-1.5 bg-slate-50 p-2 rounded-xl text-[11px]">
              <div>
                <div className="text-[10px] text-slate-500">Doanh thu</div>
                <div className="font-semibold text-slate-900 font-mono truncate">
                  {Number(totalRevenue || 0).toLocaleString('vi-VN')}đ
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-500">Lợi nhuận</div>
                <div
                  className={`font-semibold font-mono truncate ${
                    profit >= 0 ? 'text-emerald-700' : 'text-rose-600'
                  }`}
                >
                  {profit >= 0 ? '+' : ''}
                  {Number(profit || 0).toLocaleString('vi-VN')}đ
                </div>
              </div>
              <div className="text-right">
                <div className="text-[10px] text-slate-500">Đúng hạn</div>
                <div className="font-semibold text-indigo-700 font-mono">{onTimeDelivery ?? 100}%</div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-1 bg-slate-100 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setActiveTab('ORDERS')}
                className={`py-1.5 px-1.5 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1 transition cursor-pointer ${
                  activeTab === 'ORDERS'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <Package className="w-3.5 h-3.5" />
                <span>Đơn ({pendingOrders.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('STATUS')}
                className={`py-1.5 px-1.5 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1 transition cursor-pointer ${
                  activeTab === 'STATUS'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <Activity className="w-3.5 h-3.5" />
                <span>Kho</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('LOG')}
                className={`py-1.5 px-1.5 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1 transition cursor-pointer ${
                  activeTab === 'LOG'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <ScrollText className="w-3.5 h-3.5" />
                <span>Nhật ký</span>
              </button>
            </div>

            {activeTab === 'ORDERS' && (
              <div className="space-y-2">
                {allOrdersCompleted && !isSubmitted && onRequestSubmit && (
                  <button
                    type="button"
                    onClick={onRequestSubmit}
                    className="w-full py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs transition flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Hoàn tất {deliveredCount}/{orders.length} đơn · Nộp bài</span>
                  </button>
                )}

                <div className="flex items-center justify-between text-[11px] px-0.5">
                  <span className="text-slate-600">
                    Hoàn thành <strong className="text-slate-900 font-semibold">{deliveredCount}/{orders.length}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenManagement(2)}
                    className="text-indigo-600 hover:text-indigo-800 font-semibold cursor-pointer"
                  >
                    Xem sổ đơn →
                  </button>
                </div>

                <div className="max-h-[255px] overflow-y-auto space-y-1.5 pr-0.5">
                  {sortedOrders.length === 0 ? (
                    <div className="text-center py-6 text-xs text-slate-400 bg-slate-50 rounded-xl">
                      Chưa có đơn hàng phát sinh
                    </div>
                  ) : (
                    sortedOrders.map((ord) => {
                      const remainingSec = Math.round(
                        Number(ord.deadlineSimulationMinute || 0) * 60 - effectiveElapsedSec
                      );
                      const isDone = ord.status === 'DELIVERED';
                      const isOverdue = !isDone && remainingSec <= 0;
                      const isNearDeadline = !isDone && remainingSec > 0 && remainingSec <= 60;
                      const isWarning = isOverdue || isNearDeadline;
                      const st = ORDER_STATUS_VI[ord.status] || {
                        label: ord.status,
                        cls: 'bg-slate-100 text-slate-700',
                      };

                      const ordAny = ord as any;
                      const totalQty = (ord.items || []).reduce((s, it) => s + Number(it.requiredQty || 0), 0);
                      const totalPicked = (ord.items || []).reduce((s, it) => s + Number((it as any).pickedQty || 0), 0);
                      const canPickMore =
                        !isDone &&
                        ord.status !== 'READY_TO_SHIP' &&
                        ord.status !== 'IN_DELIVERY' &&
                        totalPicked < totalQty;
                      const isActivePick = Boolean(!isDone && activePickOrderId && activePickOrderId === ord.id);

                      return (
                        <div
                          key={ord.id}
                          onClick={() => setSelectedOrder(ord)}
                          className={`p-2.5 rounded-xl border transition cursor-pointer ${
                            isDone
                              ? 'bg-emerald-50/50 border-emerald-200'
                              : isActivePick
                                ? 'bg-indigo-50/40 border-indigo-400'
                                : isWarning
                                  ? 'bg-rose-50/50 border-rose-200'
                                  : 'bg-white border-slate-200 hover:border-slate-300'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1.5">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="font-mono font-semibold text-slate-900 text-xs shrink-0">
                                {ord.code}
                              </span>
                              {ord.priority === 'VIP' && (
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-indigo-50 text-indigo-700 shrink-0">
                                  VIP
                                </span>
                              )}
                              {ord.priority === 'URGENT' && (
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-rose-50 text-rose-700 shrink-0">
                                  Gấp
                                </span>
                              )}
                            </div>
                            <span className={`px-2 py-0.5 rounded-md text-[10px] font-semibold shrink-0 ${st.cls}`}>
                              {st.label}
                            </span>
                          </div>

                          <div className="flex items-center justify-between gap-2 mt-1 text-[11px]">
                            <span className="font-medium text-slate-800 truncate">
                              {ordAny.customerName || 'Khách hàng'}
                            </span>
                            <span className="font-mono font-semibold text-slate-900 shrink-0">
                              {Number(ord.totalValue || 0).toLocaleString('vi-VN')}đ
                            </span>
                          </div>

                          <div className="flex items-center justify-between gap-1.5 mt-1 text-[11px] text-slate-500">
                            <span className="inline-flex items-center gap-1 truncate">
                              <MapPin className="w-3 h-3 shrink-0 text-slate-400" />
                              <span className="truncate">{ord.deliveryZone}</span>
                            </span>
                            <span className="shrink-0 text-slate-600">{totalQty} thùng</span>
                          </div>

                          <div className="flex items-center justify-between gap-2 mt-1.5 pt-1.5 border-t border-slate-100 text-[11px]">
                            <span
                              className={`inline-flex items-center gap-1 font-medium ${
                                isDone
                                  ? 'text-emerald-700'
                                  : isWarning
                                    ? 'text-rose-600 font-semibold'
                                    : 'text-slate-600'
                              }`}
                            >
                              {isDone ? <CheckCircle2 className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                              {isDone
                                ? 'Hoàn thành'
                                : isOverdue
                                  ? `Trễ ${formatSlaDuration(Math.abs(remainingSec))}`
                                  : `Còn ${formatSlaDuration(remainingSec)} · P.${ord.deadlineSimulationMinute}`}
                            </span>

                            {manualControlMode && canPickOrders && canPickMore && onSelectActivePickOrder ? (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onSelectActivePickOrder(isActivePick ? null : ord.id);
                                }}
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
                                  isActivePick
                                    ? 'bg-slate-900 text-white hover:bg-slate-800'
                                    : 'bg-indigo-600 text-white hover:bg-indigo-700'
                                }`}
                              >
                                {isActivePick ? `Đang lấy (${totalPicked}/${totalQty})` : 'Chọn lấy hàng'}
                              </button>
                            ) : (
                              <span className="text-[10px] text-slate-400 font-mono">
                                {totalPicked}/{totalQty} thùng
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}

            {activeTab === 'STATUS' && (
              <div className="space-y-1.5 text-[11px]">
                <div className="grid grid-cols-2 gap-1.5">
                  <div className="bg-slate-50 px-2.5 py-2 rounded-xl flex justify-between items-center">
                    <span className="text-slate-500">Chờ lấy</span>
                    <strong className="font-mono text-slate-900">{orderLeft} thùng</strong>
                  </div>
                  <div className="bg-slate-50 px-2.5 py-2 rounded-xl flex justify-between items-center">
                    <span className="text-slate-500">Đã kiểm</span>
                    <strong className="font-mono text-slate-900">{inspected}</strong>
                  </div>
                  <div className="bg-slate-50 px-2.5 py-2 rounded-xl flex justify-between items-center">
                    <span className="text-slate-500">Bàn giao</span>
                    <strong className="font-mono text-slate-900">{handoverCount}/6</strong>
                  </div>
                  <div className="bg-slate-50 px-2.5 py-2 rounded-xl flex justify-between items-center">
                    <span className="text-slate-500">Bãi xuất</span>
                    <strong className="font-mono text-emerald-700">{stagedCount}/12</strong>
                  </div>
                </div>

                <div className="flex justify-between items-center bg-slate-50 px-2.5 py-2 rounded-xl">
                  <span className="text-slate-500">Đã bốc lên xe</span>
                  <strong className="font-mono text-slate-900">{shippedCount} thùng</strong>
                </div>

                <div className="flex justify-between items-center bg-slate-50 px-2.5 py-2 rounded-xl gap-2">
                  <span className="text-slate-500 shrink-0">Trạng thái xe</span>
                  <span className="font-semibold text-slate-800 truncate">{truckStatus}</span>
                </div>

                <div className="flex justify-between items-center bg-slate-50 px-2.5 py-2 rounded-xl">
                  <span className="text-slate-500">Ngân sách</span>
                  <strong className="font-mono text-emerald-700">
                    {Number(cashBalance || 0).toLocaleString('vi-VN')}đ
                  </strong>
                </div>
              </div>
            )}

            {activeTab === 'LOG' && (
              <div className="space-y-1.5 max-h-[210px] overflow-y-auto text-[11px] text-slate-600 bg-slate-50 p-2.5 rounded-xl">
                {events.length === 0 ? (
                  <div className="text-center py-4 text-slate-400">Chưa có hoạt động</div>
                ) : (
                  events.map((ev, idx) => (
                    <div key={idx} className="leading-snug border-b border-slate-200/70 last:border-b-0 pb-1.5 last:pb-0">
                      {ev}
                    </div>
                  ))
                )}
              </div>
            )}

            {canDispatchTransport && (
              <div className="pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    if (manualControlMode && onDispatchTruck) {
                      onDispatchTruck();
                    } else {
                      onOpenManagement(3);
                    }
                  }}
                  className={`w-full py-2 px-3 font-semibold text-xs rounded-xl transition flex items-center justify-center gap-1.5 cursor-pointer ${
                    manualControlMode && stagedCount > 0
                      ? 'bg-indigo-600 hover:bg-indigo-700 text-white'
                      : 'bg-slate-900 hover:bg-slate-800 text-white'
                  }`}
                >
                  <Truck className="w-3.5 h-3.5" />
                  <span>{stagedCount > 0 ? `Điều xe xuất hàng (${stagedCount})` : 'Điều xe / Gán đơn'}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      <OrderDetailModal
        order={selectedOrder}
        simMinute={simMinute}
        elapsedSeconds={effectiveElapsedSec}
        onClose={() => setSelectedOrder(null)}
        onActionClick={() => onOpenManagement(2)}
        actionLabel="Xem trong Sổ quản lý kho"
        onPickOrder={manualControlMode ? undefined : onPickOrder}
        onPackOrder={onPackOrder}
        isActivePickOrder={Boolean(selectedOrder && activePickOrderId === selectedOrder.id)}
        onStartManualPicking={
          manualControlMode && canPickOrders && onSelectActivePickOrder
            ? (ordId) => onSelectActivePickOrder(ordId)
            : undefined
        }
      />
    </>
  );
};

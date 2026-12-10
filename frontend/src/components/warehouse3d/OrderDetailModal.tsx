import React, { useState } from 'react';
import { X, Package, MapPin, Clock, CheckCircle2, Bot } from 'lucide-react';

interface OrderItem {
  skuCode: string;
  skuName: string;
  requiredQty: number;
  pickedQty?: number;
}

interface Props {
  order: {
    id: string;
    code: string;
    customerName?: string;
    priority: 'NORMAL' | 'URGENT' | 'VIP' | string;
    status: string;
    deadlineSimulationMinute: number;
    totalValue: number;
    deliveryZone: string;
    chosenBoxSize?: string;
    items?: OrderItem[];
  } | null;
  simMinute?: number;
  elapsedSeconds?: number;
  onClose: () => void;
  onActionClick?: () => void;
  actionLabel?: string;
  onPickOrder?: (order: any) => Promise<void> | void;
  onPackOrder?: (orderId: string, boxSize: 'SMALL' | 'MEDIUM' | 'LARGE') => Promise<void> | void;
  isActivePickOrder?: boolean;
  onStartManualPicking?: (orderId: string) => void;
}

const STATUS_MAP: Record<string, { label: string; cls: string }> = {
  NEW: { label: 'Mới nhận', cls: 'bg-slate-100 text-slate-700' },
  ALLOCATED: { label: 'Chờ lấy hàng', cls: 'bg-slate-100 text-slate-700' },
  PICKING: { label: 'Đang lấy hàng', cls: 'bg-amber-50 text-amber-700' },
  PICKED: { label: 'Đã lấy xong', cls: 'bg-sky-50 text-sky-700' },
  PACKING: { label: 'Đang đóng gói', cls: 'bg-indigo-50 text-indigo-700' },
  READY_TO_SHIP: { label: 'Chờ xuất xe', cls: 'bg-teal-50 text-teal-700' },
  IN_DELIVERY: { label: 'Đang giao hàng', cls: 'bg-blue-50 text-blue-700' },
  DELIVERED: { label: 'Đã giao', cls: 'bg-emerald-50 text-emerald-700' },
};

function getRouteEstimate(zone: string): { distance: string; eta: string } {
  const z = (zone || '').toLowerCase();
  if (z.includes('a') || z.includes('nội thành')) {
    return { distance: '5.2 km', eta: '~4 phút' };
  }
  if (z.includes('c') || z.includes('công nghệ') || z.includes('kcn')) {
    return { distance: '16.5 km', eta: '~11 phút' };
  }
  return { distance: '11.8 km', eta: '~8 phút' };
}

export const OrderDetailModal: React.FC<Props> = ({
  order,
  simMinute = 0,
  elapsedSeconds,
  onClose,
  onActionClick,
  actionLabel,
  onPickOrder,
  onPackOrder,
  isActivePickOrder = false,
  onStartManualPicking,
}) => {
  const [boxSize, setBoxSize] = useState<'SMALL' | 'MEDIUM' | 'LARGE'>('MEDIUM');
  const [submitting, setSubmitting] = useState(false);

  if (!order) return null;

  const items = order.items || [];
  const totalQty = items.reduce((sum, it) => sum + Number(it.requiredQty || 0), 0);
  const pickedQty = items.reduce((sum, it) => sum + Number(it.pickedQty || 0), 0);
  const effectiveElapsedSec = elapsedSeconds !== undefined ? elapsedSeconds : simMinute * 60;
  const remainingSec = Math.round(Number(order.deadlineSimulationMinute || 0) * 60 - effectiveElapsedSec);
  const isDone = order.status === 'DELIVERED';
  const isOverdue = !isDone && remainingSec <= 0;
  const isNearDeadline = !isDone && remainingSec > 0 && remainingSec <= 60;
  const formatSec = (s: number) => {
    const abs = Math.max(0, Math.round(s));
    const m = Math.floor(abs / 60);
    const r = abs % 60;
    return m <= 0 ? `${r}s` : `${m}p ${String(r).padStart(2, '0')}s`;
  };
  const st = STATUS_MAP[order.status] || { label: order.status, cls: 'bg-slate-100 text-slate-700' };
  const routeInfo = getRouteEstimate(order.deliveryZone);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="bg-white border border-slate-200 rounded-2xl max-w-xl w-full shadow-2xl overflow-hidden flex flex-col max-h-[88vh] text-slate-800"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="font-mono font-semibold text-sm text-slate-900">{order.code}</span>
              {order.priority === 'VIP' && (
                <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-indigo-50 text-indigo-700">
                  VIP
                </span>
              )}
              {order.priority === 'URGENT' && (
                <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-rose-50 text-rose-700">
                  Gấp
                </span>
              )}
              <span className={`px-2 py-0.5 rounded-md text-[11px] font-semibold ${st.cls}`}>
                {st.label}
              </span>
            </div>
            <h3 className="text-base font-semibold text-slate-900 mt-1 truncate">
              {order.customerName || 'Khách hàng'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center transition cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4 text-xs">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="p-3 rounded-xl bg-slate-50">
              <div className="text-[11px] text-slate-500 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-slate-400" />
                <span>Hạn giao</span>
              </div>
              <div className="font-semibold text-sm text-slate-900 mt-1">
                Phút {order.deadlineSimulationMinute}
              </div>
              <div
                className={`text-[11px] font-medium mt-0.5 ${
                  isDone ? 'text-emerald-600' : isOverdue || isNearDeadline ? 'text-rose-600' : 'text-slate-500'
                }`}
              >
                {isDone
                  ? 'Đã giao'
                  : isOverdue
                    ? `Trễ ${formatSec(Math.abs(remainingSec))}`
                    : `Còn ${formatSec(remainingSec)}`}
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-50">
              <div className="text-[11px] text-slate-500">Giá trị đơn</div>
              <div className="font-semibold text-sm text-indigo-700 font-mono mt-1">
                {Number(order.totalValue || 0).toLocaleString('vi-VN')}đ
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-50">
              <div className="text-[11px] text-slate-500 flex items-center gap-1">
                <Package className="w-3.5 h-3.5 text-slate-400" />
                <span>Số lượng</span>
              </div>
              <div className="font-semibold text-sm text-slate-900 mt-1">
                {items.length} mã · {totalQty} thùng
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Đã lấy {pickedQty}/{totalQty}
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-50">
              <div className="text-[11px] text-slate-500 flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-slate-400" />
                <span>Tuyến giao</span>
              </div>
              <div className="font-semibold text-xs text-slate-900 mt-1 leading-snug">
                {order.deliveryZone || 'Nội thành'}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                {routeInfo.distance} · {routeInfo.eta}
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h4 className="font-semibold text-xs text-slate-900">
                Sản phẩm trong đơn ({items.length})
              </h4>
              <span className="text-[11px] font-mono text-slate-500">
                Tổng {totalQty} thùng
              </span>
            </div>

            {items.length === 0 ? (
              <div className="p-4 rounded-xl bg-slate-50 text-center text-slate-400">
                Chưa có sản phẩm trong đơn hàng
              </div>
            ) : (
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-slate-50 text-[11px] text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="py-2 px-3 font-semibold">Mã SKU</th>
                      <th className="py-2 px-3 font-semibold">Tên sản phẩm</th>
                      <th className="py-2 px-3 font-semibold text-right">Đã lấy / Cần</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {items.map((item, idx) => {
                      const got = Number(item.pickedQty || 0);
                      const req = Number(item.requiredQty || 0);
                      return (
                        <tr key={idx}>
                          <td className="py-2.5 px-3 font-mono font-semibold text-slate-900">
                            {item.skuCode}
                          </td>
                          <td className="py-2.5 px-3 text-slate-700">{item.skuName}</td>
                          <td className="py-2.5 px-3 text-right font-mono font-semibold">
                            <span className={got >= req ? 'text-emerald-700' : 'text-slate-800'}>
                              {got}/{req} thùng
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        <div className="px-5 py-3 border-t border-slate-100 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {(order.status === 'NEW' || order.status === 'ALLOCATED' || order.status === 'PICKING') &&
              !onPickOrder &&
              onStartManualPicking && (
                <button
                  type="button"
                  onClick={() => {
                    onStartManualPicking(order.id);
                    onClose();
                  }}
                  className={`px-3.5 py-2 rounded-xl font-semibold text-xs flex items-center gap-1.5 transition cursor-pointer ${
                    isActivePickOrder
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-indigo-600 hover:bg-indigo-700 text-white'
                  }`}
                >
                  <Bot className="w-4 h-4" />
                  <span>{isActivePickOrder ? 'Đang chọn lấy đơn này' : 'Chọn lấy hàng'}</span>
                </button>
              )}

            {(order.status === 'NEW' || order.status === 'ALLOCATED') && onPickOrder && (
              <button
                type="button"
                disabled={submitting}
                onClick={async () => {
                  setSubmitting(true);
                  try {
                    await onPickOrder(order);
                    onClose();
                  } finally {
                    setSubmitting(false);
                  }
                }}
                className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-semibold text-xs flex items-center gap-1.5 transition cursor-pointer"
              >
                <Bot className="w-4 h-4" />
                <span>{submitting ? 'Đang gửi...' : 'Gọi robot lấy hàng'}</span>
              </button>
            )}

            {(order.status === 'PICKING' || order.status === 'PICKED') && onPackOrder && (
              <div className="flex items-center gap-1.5">
                <select
                  value={boxSize}
                  onChange={(e) => setBoxSize(e.target.value as any)}
                  className="px-2.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-800"
                >
                  <option value="SMALL">Thùng nhỏ</option>
                  <option value="MEDIUM">Thùng vừa</option>
                  <option value="LARGE">Thùng lớn</option>
                </select>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={async () => {
                    setSubmitting(true);
                    try {
                      await onPackOrder(order.id, boxSize);
                      onClose();
                    } finally {
                      setSubmitting(false);
                    }
                  }}
                  className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-semibold text-xs transition cursor-pointer"
                >
                  {submitting ? 'Đang lưu...' : 'Xác nhận đóng gói'}
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 ml-auto">
            {onActionClick && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onActionClick();
                }}
                className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-xs flex items-center gap-1.5 transition cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{actionLabel || 'Xem sổ đơn'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 font-semibold text-xs hover:bg-slate-100 transition cursor-pointer"
            >
              Đóng
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

import React, { useState } from 'react';
import {
  AlertTriangle,
  Bot,
  Truck,
  Package,
  Cog,
  X,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  Info,
  Navigation,
} from 'lucide-react';

export interface ActiveIncidentItem {
  id: string;
  code: string;
  title: string;
  category?: string;
  description: string;
  triggerSimulationMinute: number;
  status: 'PENDING' | 'ACTIVE' | 'RESOLVED' | 'EXPIRED';
  delayMinutes?: number;
  penaltyAmount?: number;
  metadata?: {
    severity?: string;
    repairDurationMinutes?: number;
    repairCost?: number;
    substituteTransferCost?: number;
    faultReason?: string;
    spawnedOrderCodes?: string[];
    tripId?: string;
    vehicleCode?: string;
    inProgress?: boolean;
    inspected?: boolean;
    actionTaken?: string;
  };
}

export interface CornerToast {
  id: string;
  title: string;
  detail?: string;
  tone: 'info' | 'warning' | 'success' | 'danger';
  createdAt: number;
}

interface Props {
  activeIncidents: ActiveIncidentItem[];
  toasts: CornerToast[];
  onDismissToast: (id: string) => void;
  onFocusIncident: (incident: ActiveIncidentItem) => void;
}

const getCategoryMeta = (category?: string) => {
  switch (category) {
    case 'ORDER_SURGE':
      return { label: 'Đơn hàng khẩn', icon: Package, tone: 'bg-rose-50 text-rose-700 border-rose-200' };
    case 'ROBOT_BREAKDOWN':
      return { label: 'Hỏng robot', icon: Bot, tone: 'bg-amber-50 text-amber-800 border-amber-200' };
    case 'CONVEYOR_BREAKDOWN':
      return { label: 'Hỏng băng chuyền', icon: Cog, tone: 'bg-purple-50 text-purple-800 border-purple-200' };
    case 'VEHICLE_BREAKDOWN':
      return { label: 'Xe hỏng giữa tuyến', icon: Truck, tone: 'bg-rose-50 text-rose-700 border-rose-200' };
    default:
      return { label: 'Sự cố vận hành', icon: AlertTriangle, tone: 'bg-amber-50 text-amber-800 border-amber-200' };
  }
};

export const IncidentCornerHub: React.FC<Props> = ({
  activeIncidents,
  toasts,
  onDismissToast,
  onFocusIncident,
}) => {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  if (activeIncidents.length === 0 && toasts.length === 0) return null;

  return (
    <div className="fixed top-[68px] right-3 sm:right-4 z-40 w-[min(350px,calc(100vw-1.5rem))] pointer-events-none flex flex-col gap-2">
      {activeIncidents.map((inc) => {
        const meta = getCategoryMeta(inc.category);
        const Icon = meta.icon;
        const isExpanded = expandedId === inc.id;
        return (
          <div
            key={inc.id}
            className="pointer-events-auto rounded-xl bg-white/95 backdrop-blur-md border border-rose-200 shadow-lg shadow-slate-900/10 overflow-hidden"
          >
            <button
              type="button"
              onClick={() => setExpandedId(isExpanded ? null : inc.id)}
              className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2.5 text-left hover:bg-rose-50/40 transition cursor-pointer"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-8 h-8 rounded-lg bg-rose-100 text-rose-600 flex items-center justify-center shrink-0 relative">
                  <Icon className="w-4 h-4" />
                  <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-rose-500 animate-ping" />
                  <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-rose-500" />
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border ${meta.tone}`}>
                      {meta.label}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      P.{inc.triggerSimulationMinute}
                    </span>
                  </div>
                  <div className="text-xs font-semibold text-slate-900 truncate mt-0.5">
                    {inc.title}
                  </div>
                </div>
              </div>
              {isExpanded ? (
                <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
              ) : (
                <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
              )}
            </button>

            {isExpanded && (
              <div className="px-3.5 pb-3 pt-2 border-t border-slate-100 space-y-2.5 bg-slate-50/50">
                <p className="text-xs text-slate-600 leading-relaxed">{inc.description}</p>

                {inc.metadata?.faultReason && (
                  <div className="text-[11px] text-rose-700 bg-rose-50 rounded-lg px-2.5 py-1.5 font-medium">
                    Chẩn đoán: {inc.metadata.faultReason}
                  </div>
                )}

                {Array.isArray(inc.metadata?.spawnedOrderCodes) &&
                  inc.metadata!.spawnedOrderCodes!.length > 0 && (
                    <div className="text-[11px] text-slate-700 bg-white border border-slate-200 rounded-lg px-2.5 py-1.5">
                      Đơn phát sinh:{' '}
                      <strong className="font-mono text-rose-700">
                        {inc.metadata!.spawnedOrderCodes!.join(', ')}
                      </strong>
                    </div>
                  )}

                <button
                  type="button"
                  onClick={() => onFocusIncident(inc)}
                  className="w-full py-2 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium transition inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Navigation className="w-3.5 h-3.5" />
                  <span>
                    {inc.category === 'ORDER_SURGE'
                      ? 'Xem đơn hàng khẩn'
                      : inc.category === 'VEHICLE_BREAKDOWN'
                      ? 'Đi tới xe gặp sự cố'
                      : 'Đi tới kiểm tra & xử lý'}
                  </span>
                </button>
              </div>
            )}
          </div>
        );
      })}

      {toasts.map((toast) => {
        const toneStyles =
          toast.tone === 'success'
            ? 'border-emerald-200 bg-emerald-50/95 text-emerald-900'
            : toast.tone === 'danger'
            ? 'border-rose-200 bg-rose-50/95 text-rose-900'
            : toast.tone === 'warning'
            ? 'border-amber-200 bg-amber-50/95 text-amber-900'
            : 'border-slate-200 bg-white/95 text-slate-800';
        const Icon =
          toast.tone === 'success'
            ? CheckCircle2
            : toast.tone === 'danger' || toast.tone === 'warning'
            ? AlertTriangle
            : Info;
        return (
          <div
            key={toast.id}
            className={`pointer-events-auto rounded-xl border px-3.5 py-2.5 shadow-md backdrop-blur-md flex items-start justify-between gap-2.5 ${toneStyles}`}
          >
            <div className="flex items-start gap-2 min-w-0">
              <Icon className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <div className="text-xs font-semibold leading-snug">{toast.title}</div>
                {toast.detail && (
                  <div className="text-[11px] opacity-85 mt-0.5 leading-snug">{toast.detail}</div>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => onDismissToast(toast.id)}
              className="p-0.5 rounded hover:bg-black/5 shrink-0 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};


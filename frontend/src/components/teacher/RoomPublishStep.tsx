import React from 'react';
import { CheckCircle2, AlertCircle, Send, ChevronRight } from 'lucide-react';
import {
  IncidentConfig,
  PredefinedOrder,
  SkuConfig,
  VehicleConfig,
  WorkforceConfig,
} from '../../types/simulation';

interface Props {
  roomName: string;
  durationMinutes: number | '';
  teamCount: number | '';
  maxMembersPerTeam: number | '';
  initialBudget: number | '';
  isStep1Complete: boolean;
  warehouseRows: number;
  warehouseCols: number;
  warehouseTiers: number;
  conveyorCount: number;
  inboundCapacity: number;
  outboundCapacity: number;
  returnsCapacity: number;
  skus: SkuConfig[];
  predefinedOrders: PredefinedOrder[];
  workforce: WorkforceConfig;
  vehicles: VehicleConfig[];
  enableIncidents: boolean;
  incidents: IncidentConfig[];
  isRubricsValid: boolean;
  submitting: boolean;
  onGoToStep: (step: number) => void;
  onPublish: () => void;
}

export const RoomPublishStep: React.FC<Props> = ({
  roomName,
  durationMinutes,
  teamCount,
  maxMembersPerTeam,
  initialBudget,
  isStep1Complete,
  warehouseRows,
  warehouseCols,
  warehouseTiers,
  conveyorCount,
  inboundCapacity,
  outboundCapacity,
  returnsCapacity,
  skus,
  predefinedOrders,
  workforce,
  vehicles,
  enableIncidents,
  incidents,
  isRubricsValid,
  submitting,
  onGoToStep,
  onPublish,
}) => {
  const totalSlots = warehouseRows * warehouseCols * warehouseTiers;
  const totalUnits = skus.reduce((sum, s) => sum + (Number(s.initialQty) || 0), 0);
  const totalRevenue = predefinedOrders.reduce((sum, o) => sum + (o.totalRevenue || 0), 0);
  const urgentOrders = predefinedOrders.filter(
    (o) => o.priority === 'URGENT' || o.priority === 'VIP',
  ).length;
  const totalAmrs = (workforce.pickingAmrsCount || 0) + (workforce.stagingAmrsCount || 0);
  const totalStaff =
    (workforce.inspectorsCount || 0) +
    (workforce.dockWorkersCount || 0) +
    (workforce.pickersCount || 0) +
    (workforce.packersCount || 0);

  const checklist: Array<{
    step: number;
    label: string;
    detail: string;
    ok: boolean;
  }> = [
    {
      step: 1,
      label: 'Thông tin & quy tắc',
      detail: isStep1Complete
        ? `${roomName.trim()} · ${durationMinutes} phút · ${teamCount} đội (${maxMembersPerTeam} SV/đội)`
        : 'Chưa điền đầy đủ thông tin bắt buộc',
      ok: isStep1Complete,
    },
    {
      step: 2,
      label: 'Kho hàng',
      detail: `${totalSlots} ô kệ (${warehouseRows}×${warehouseCols}×${warehouseTiers}) · Bãi nhập ${inboundCapacity} · Bãi xuất ${outboundCapacity} · Trả lỗi ${returnsCapacity} · ${conveyorCount} băng chuyền`,
      ok: true,
    },
    {
      step: 3,
      label: 'Sản phẩm',
      detail:
        skus.length > 0
          ? `${skus.length} SKU · ${totalUnits.toLocaleString('vi-VN')} thùng ban đầu`
          : 'Chưa chọn sản phẩm nào',
      ok: skus.length > 0,
    },
    {
      step: 4,
      label: 'Đơn hàng',
      detail:
        predefinedOrders.length > 0
          ? `${predefinedOrders.length} đơn · ${urgentOrders} gấp/VIP · ${totalRevenue.toLocaleString('vi-VN')} ₫`
          : 'Chưa tạo đơn hàng nào',
      ok: predefinedOrders.length > 0,
    },
    {
      step: 5,
      label: 'Nguồn lực & đội xe',
      detail:
        vehicles.length > 0
          ? `${totalAmrs} AMR · ${totalStaff} nhân sự · ${vehicles.length} phương tiện`
          : 'Chưa chọn phương tiện vận tải',
      ok: vehicles.length > 0,
    },
    {
      step: 6,
      label: 'Sự cố',
      detail: enableIncidents
        ? incidents.length > 0
          ? `Đang bật · ${incidents.length} sự cố`
          : 'Đang bật nhưng chưa có sự cố nào'
        : 'Đang tắt',
      ok: !enableIncidents || incidents.length > 0,
    },
    {
      step: 7,
      label: 'Thang điểm',
      detail: isRubricsValid ? 'Đạt chuẩn 100đ / 5 Role' : 'Có Role chưa đủ 100 điểm',
      ok: isRubricsValid,
    },
  ];

  const allReady = checklist.every((item) => item.ok);

  return (
    <div className="bg-white border border-slate-200 rounded-2xl shadow-xs">
      <div className="px-5 py-4 sm:px-6 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <h2 className="ui-section-title text-slate-900">8. Xem trước &amp; xuất bản</h2>
          <span
            className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${
              allReady
                ? 'bg-emerald-50 text-emerald-700'
                : 'bg-amber-50 text-amber-700'
            }`}
          >
            {allReady ? 'Sẵn sàng xuất bản' : 'Cần bổ sung'}
          </span>
        </div>

        <button
          type="button"
          onClick={onPublish}
          disabled={submitting}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-[13px] font-medium transition cursor-pointer"
        >
          <Send className="w-3.5 h-3.5" />
          <span>{submitting ? 'Đang khởi tạo...' : 'Xuất bản phòng'}</span>
        </button>
      </div>

      <div className="p-5 sm:p-6 space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-xl bg-slate-50/80 px-4 py-3.5">
            <div className="text-xs text-slate-500">Ngân sách / đội</div>
            <div className="text-base font-semibold text-slate-900 mt-0.5 tabular-nums truncate">
              {typeof initialBudget === 'number'
                ? `${initialBudget.toLocaleString('vi-VN')} ₫`
                : 'Chưa nhập'}
            </div>
          </div>

          <div className="rounded-xl bg-slate-50/80 px-4 py-3.5">
            <div className="text-xs text-slate-500">Kho &amp; tồn ban đầu</div>
            <div className="text-base font-semibold text-slate-900 mt-0.5 tabular-nums">
              {totalSlots} ô · {totalUnits} thùng
            </div>
          </div>

          <div className="rounded-xl bg-slate-50/80 px-4 py-3.5">
            <div className="text-xs text-slate-500">Đơn hàng &amp; doanh thu</div>
            <div className="text-base font-semibold text-slate-900 mt-0.5 tabular-nums truncate">
              {predefinedOrders.length} đơn · {totalRevenue.toLocaleString('vi-VN')} ₫
            </div>
          </div>

          <div className="rounded-xl bg-slate-50/80 px-4 py-3.5">
            <div className="text-xs text-slate-500">Nguồn lực</div>
            <div className="text-base font-semibold text-slate-900 mt-0.5 tabular-nums">
              {totalAmrs} AMR · {vehicles.length} xe
            </div>
          </div>
        </div>

        <section className="space-y-2.5">
          <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
            Kiểm tra cấu hình
          </h3>

          <div className="divide-y divide-slate-100 rounded-xl border border-slate-200/90 overflow-hidden">
            {checklist.map((item) => (
              <button
                key={item.step}
                type="button"
                onClick={() => onGoToStep(item.step)}
                className="w-full px-4 py-3 bg-white hover:bg-slate-50/70 transition flex items-center justify-between gap-3 text-left cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  {item.ok ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-amber-500 shrink-0" />
                  )}
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900">
                      {item.step}. {item.label}
                    </div>
                    <div
                      className={`text-xs truncate mt-0.5 ${
                        item.ok ? 'text-slate-500' : 'text-amber-700'
                      }`}
                    >
                      {item.detail}
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};


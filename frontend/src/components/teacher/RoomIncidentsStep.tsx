import React, { useState } from 'react';
import { AlertTriangle, Plus, Pencil, Trash2 } from 'lucide-react';
import {
  IncidentCategory,
  IncidentConfig,
  IncidentSeverity,
  SkuConfig,
} from '../../types/simulation';
import { IncidentFormModal } from './IncidentFormModal';

interface RoomIncidentsStepProps {
  incidents: IncidentConfig[];
  setIncidents: (incidents: IncidentConfig[]) => void;
  enableIncidents?: boolean;
  setEnableIncidents?: (enabled: boolean) => void;
  skus?: SkuConfig[];
}

const CATEGORY_LABELS: Record<IncidentCategory, { label: string; cls: string }> = {
  ORDER_SURGE: { label: 'Đơn hàng khẩn', cls: 'bg-rose-50 text-rose-700' },
  ROBOT_BREAKDOWN: { label: 'Hỏng robot', cls: 'bg-amber-50 text-amber-700' },
  CONVEYOR_BREAKDOWN: { label: 'Hỏng băng chuyền', cls: 'bg-purple-50 text-purple-700' },
  VEHICLE_BREAKDOWN: { label: 'Hỏng xe giao hàng', cls: 'bg-indigo-50 text-indigo-700' },
  INVENTORY_AUDIT: { label: 'Kiểm kê tồn kho', cls: 'bg-slate-100 text-slate-700' },
  WAREHOUSE_EQUIPMENT: { label: 'Thiết bị kho', cls: 'bg-purple-50 text-purple-700' },
};

const SEVERITY_LABELS: Record<IncidentSeverity, { label: string; cls: string }> = {
  LOW: { label: 'Thấp', cls: 'bg-slate-100 text-slate-600' },
  MEDIUM: { label: 'Trung bình', cls: 'bg-amber-50 text-amber-700' },
  HIGH: { label: 'Cao', cls: 'bg-orange-50 text-orange-700' },
  CRITICAL: { label: 'Khẩn cấp', cls: 'bg-rose-50 text-rose-700' },
};

export const RoomIncidentsStep: React.FC<RoomIncidentsStepProps> = ({
  incidents,
  setIncidents,
  enableIncidents = false,
  setEnableIncidents,
  skus = [],
}) => {
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [formState, setFormState] = useState<IncidentConfig>({
    code: '',
    title: '',
    category: 'ORDER_SURGE',
    triggerMode: 'FIXED',
    minute: 5,
    minMinute: 3,
    maxMinute: 15,
    repairDurationMinutes: 2,
    repairCost: 250000,
    substituteTransferCost: 200000,
    delayMinutes: 0,
    penaltyAmount: 0,
    description: '',
    severity: 'MEDIUM',
    targetScope: 'ALL_TEAMS',
    timeoutSeconds: 180,
    surgeOrders: [],
    options: [],
  });

  const openCreateModal = () => {
    const nextNum = incidents.length + 1;
    setEditingIndex(null);
    setFormError(null);
    setFormState({
      code: `INC-${String(nextNum).padStart(2, '0')}`,
      title: '',
      category: 'ORDER_SURGE',
      triggerMode: 'FIXED',
      minute: nextNum * 5,
      minMinute: 3,
      maxMinute: 15,
      repairDurationMinutes: 2,
      repairCost: 250000,
      substituteTransferCost: 200000,
      delayMinutes: 0,
      penaltyAmount: 0,
      description: '',
      severity: 'MEDIUM',
      targetScope: 'ALL_TEAMS',
      timeoutSeconds: 180,
      surgeOrders: [],
      options: [],
    });
    setIsFormModalOpen(true);
  };

  const openEditModal = (inc: IncidentConfig, idx: number) => {
    setEditingIndex(idx);
    setFormError(null);
    setFormState({
      ...inc,
      category: inc.category || 'ORDER_SURGE',
      triggerMode: inc.triggerMode || 'FIXED',
      minMinute: inc.minMinute ?? Math.max(1, inc.minute || 3),
      maxMinute: inc.maxMinute ?? Math.max(5, (inc.minute || 3) + 10),
      repairDurationMinutes: inc.repairDurationMinutes ?? 2,
      repairCost: inc.repairCost ?? 250000,
      substituteTransferCost: inc.substituteTransferCost ?? 200000,
      severity: inc.severity || 'MEDIUM',
      targetScope: 'ALL_TEAMS',
      surgeOrders: inc.surgeOrders ? JSON.parse(JSON.stringify(inc.surgeOrders)) : [],
      options: inc.options || [],
    });
    setIsFormModalOpen(true);
  };

  const closeFormModal = () => {
    setIsFormModalOpen(false);
    setEditingIndex(null);
    setFormError(null);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedCode = formState.code.trim().toUpperCase();
    const trimmedTitle = formState.title.trim();
    const trimmedDesc = formState.description.trim();
    const category = formState.category || 'ORDER_SURGE';

    if (!trimmedCode) {
      setFormError('Vui lòng nhập mã sự cố.');
      return;
    }
    if (!trimmedTitle) {
      setFormError('Vui lòng nhập tiêu đề sự cố.');
      return;
    }
    if (!trimmedDesc) {
      setFormError('Vui lòng nhập mô tả tình huống.');
      return;
    }
    if (category === 'ORDER_SURGE') {
      const surgeOrders = formState.surgeOrders || [];
      if (surgeOrders.length === 0) {
        setFormError('Vui lòng thêm ít nhất 1 đơn hàng khẩn cho sự cố này.');
        return;
      }
      for (let i = 0; i < surgeOrders.length; i++) {
        if (!surgeOrders[i].customerName.trim()) {
          setFormError(`Vui lòng nhập tên khách hàng cho Đơn khẩn #${i + 1}.`);
          return;
        }
        if (!surgeOrders[i].items || surgeOrders[i].items.length === 0) {
          setFormError(`Đơn khẩn #${i + 1} cần ít nhất 1 sản phẩm.`);
          return;
        }
      }
    }

    const triggerMode = formState.triggerMode || 'FIXED';
    const minMinute = Math.max(1, Number(formState.minMinute) || 1);
    const maxMinute = Math.max(minMinute, Number(formState.maxMinute) || minMinute + 5);

    const sanitized: IncidentConfig = {
      code: trimmedCode,
      title: trimmedTitle,
      category,
      triggerMode,
      minute: triggerMode === 'FIXED' ? Math.max(1, Number(formState.minute) || 1) : minMinute,
      minMinute: triggerMode === 'RANDOM' ? minMinute : undefined,
      maxMinute: triggerMode === 'RANDOM' ? maxMinute : undefined,
      repairDurationMinutes: Math.max(1, Math.min(5, Number(formState.repairDurationMinutes) || 2)),
      repairCost: Math.max(0, Number(formState.repairCost) || 0),
      substituteTransferCost: Math.max(0, Number(formState.substituteTransferCost) || 0),
      delayMinutes: Math.max(0, Number(formState.repairDurationMinutes) || 2),
      penaltyAmount: Math.max(0, Number(formState.repairCost) || 0),
      description: trimmedDesc,
      severity: formState.severity || 'MEDIUM',
      targetScope: 'ALL_TEAMS',
      timeoutSeconds: 300,
      surgeOrders: category === 'ORDER_SURGE' ? formState.surgeOrders || [] : undefined,
      options: [],
    };

    if (editingIndex !== null) {
      setIncidents(incidents.map((inc, idx) => (idx === editingIndex ? sanitized : inc)));
    } else {
      setIncidents([...incidents, sanitized]);
    }

    closeFormModal();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
        <div className="flex items-center gap-2.5 min-w-0">
          <h2 className="ui-section-title text-slate-900">6. Sự cố &amp; tình huống</h2>
          {enableIncidents && incidents.length > 0 && (
            <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-xs font-medium text-slate-600 tabular-nums">
              {incidents.length} sự cố
            </span>
          )}
        </div>

        <div className="flex items-center gap-3">
          {setEnableIncidents && (
            <button
              type="button"
              role="switch"
              aria-checked={enableIncidents}
              onClick={() => setEnableIncidents(!enableIncidents)}
              className="inline-flex items-center gap-2.5 text-xs font-medium text-slate-700 cursor-pointer"
            >
              <span>{enableIncidents ? 'Đang bật' : 'Đang tắt'}</span>
              <span
                className={`w-9 h-5 rounded-full relative transition-colors ${
                  enableIncidents ? 'bg-emerald-600' : 'bg-slate-200'
                }`}
              >
                <span
                  className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow-xs transition-transform ${
                    enableIncidents ? 'left-[18px]' : 'left-0.5'
                  }`}
                />
              </span>
            </button>
          )}

          {enableIncidents && (
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[13px] font-medium transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Thêm sự cố</span>
            </button>
          )}
        </div>
      </div>

      {!enableIncidents ? (
        <div className="py-12 px-4 text-center rounded-xl bg-slate-50/70 border border-dashed border-slate-200">
          <AlertTriangle className="w-8 h-8 text-slate-300 mx-auto mb-2.5" />
          <p className="text-sm font-medium text-slate-700">Chế độ sự cố đang tắt</p>
          {setEnableIncidents && (
            <button
              type="button"
              onClick={() => setEnableIncidents(true)}
              className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-[13px] font-medium transition cursor-pointer"
            >
              Bật chế độ sự cố
            </button>
          )}
        </div>
      ) : incidents.length === 0 ? (
        <div className="py-12 px-4 text-center rounded-xl bg-slate-50/70 border border-dashed border-slate-200">
          <AlertTriangle className="w-8 h-8 text-slate-300 mx-auto mb-2.5" />
          <p className="text-sm font-medium text-slate-700">Chưa có sự cố nào được lên lịch</p>
          <button
            type="button"
            onClick={openCreateModal}
            className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[13px] font-medium transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Thêm sự cố</span>
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto border border-slate-200/90 rounded-xl">
          <table className="w-full min-w-[700px] table-fixed text-left">
            <thead className="bg-slate-50/80 border-b border-slate-200/80 text-slate-500">
              <tr>
                <th className="py-2.5 px-3.5 text-xs font-medium w-[28%]">Sự cố</th>
                <th className="py-2.5 px-3 text-xs font-medium w-[17%]">Loại sự cố</th>
                <th className="py-2.5 px-3 text-xs font-medium text-center w-[11%]">Mức độ</th>
                <th className="py-2.5 px-3 text-xs font-medium text-center w-[15%]">Thời điểm</th>
                <th className="py-2.5 px-3.5 text-xs font-medium text-right w-[19%]">Thông số xử lý</th>
                <th className="py-2.5 px-3 text-xs font-medium text-right w-[76px]"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {incidents.map((inc, idx) => {
                const catKey = (inc.category as IncidentCategory) || 'ORDER_SURGE';
                const cat = CATEGORY_LABELS[catKey] || CATEGORY_LABELS.ORDER_SURGE;
                const sev =
                  SEVERITY_LABELS[(inc.severity as IncidentSeverity) || 'MEDIUM'] ||
                  SEVERITY_LABELS.MEDIUM;
                return (
                  <tr key={`${inc.code}-${idx}`} className="hover:bg-slate-50/60 transition">
                    <td className="py-3 px-3.5">
                      <div className="font-mono text-xs font-semibold text-emerald-700">
                        {inc.code}
                      </div>
                      <div className="text-sm font-medium text-slate-800 truncate mt-0.5" title={inc.title}>
                        {inc.title}
                      </div>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-medium ${cat.cls}`}>
                        {cat.label}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-center whitespace-nowrap">
                      <span className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-medium ${sev.cls}`}>
                        {sev.label}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-center whitespace-nowrap text-xs text-slate-700 tabular-nums">
                      {inc.triggerMode === 'RANDOM'
                        ? `Ngẫu nhiên P.${inc.minMinute ?? 2}–${inc.maxMinute ?? 15}`
                        : `Phút ${inc.minute}`}
                    </td>
                    <td className="py-3 px-3.5 text-right whitespace-nowrap text-xs tabular-nums">
                      {catKey === 'ORDER_SURGE' ? (
                        <div className="font-medium text-rose-600">
                          +{(inc.surgeOrders || []).length} đơn khẩn
                        </div>
                      ) : (
                        <>
                          <div className="font-medium text-slate-800">
                            Sửa {inc.repairDurationMinutes ?? 2} phút
                          </div>
                          <div className="text-slate-500">
                            {(inc.repairCost ?? 0).toLocaleString('vi-VN')} ₫
                          </div>
                        </>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => openEditModal(inc, idx)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 transition cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setIncidents(incidents.filter((_, i) => i !== idx))}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <IncidentFormModal
        open={isFormModalOpen}
        isEditing={editingIndex !== null}
        formState={formState}
        setFormState={setFormState}
        formError={formError}
        skus={skus}
        onClose={closeFormModal}
        onSubmit={handleSave}
      />
    </div>
  );
};

import React from 'react';
import { createPortal } from 'react-dom';
import { X, AlertTriangle, Plus, Trash2 } from 'lucide-react';
import { CustomSelect, SelectOption } from '../ui/CustomSelect';
import {
  IncidentCategory,
  IncidentConfig,
  IncidentSeverity,
  OrderPriorityType,
  PredefinedOrder,
  SkuConfig,
} from '../../types/simulation';

interface Props {
  open: boolean;
  isEditing: boolean;
  formState: IncidentConfig;
  setFormState: React.Dispatch<React.SetStateAction<IncidentConfig>>;
  formError: string | null;
  skus: SkuConfig[];
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

const CATEGORY_SELECT_OPTIONS: SelectOption<IncidentCategory>[] = [
  { value: 'ORDER_SURGE', label: 'Đơn hàng khẩn đột xuất' },
  { value: 'ROBOT_BREAKDOWN', label: 'Hỏng robot vận chuyển' },
  { value: 'CONVEYOR_BREAKDOWN', label: 'Hỏng băng chuyền kiểm hàng' },
  { value: 'VEHICLE_BREAKDOWN', label: 'Xe giao hàng hỏng giữa tuyến' },
];

const SEVERITY_SELECT_OPTIONS: SelectOption<IncidentSeverity>[] = [
  { value: 'LOW', label: 'Thấp' },
  { value: 'MEDIUM', label: 'Trung bình' },
  { value: 'HIGH', label: 'Cao' },
  { value: 'CRITICAL', label: 'Khẩn cấp' },
];

const TRIGGER_MODE_OPTIONS: SelectOption<'FIXED' | 'RANDOM'>[] = [
  { value: 'FIXED', label: 'Cố định theo phút' },
  { value: 'RANDOM', label: 'Ngẫu nhiên trong khoảng phút' },
];

const SURGE_PRIORITY_OPTIONS: SelectOption<OrderPriorityType>[] = [
  { value: 'URGENT', label: 'Hỏa tốc' },
  { value: 'VIP', label: 'Khách VIP' },
  { value: 'HIGH', label: 'Ưu tiên cao' },
];

const DELIVERY_ZONES: SelectOption<string>[] = [
  { value: 'Khu vực A (Nội thành)', label: 'Khu vực A (Nội thành)' },
  { value: 'Khu vực B (Ngoại ô)', label: 'Khu vực B (Ngoại ô)' },
  { value: 'Khu vực C (Liên tỉnh)', label: 'Khu vực C (Liên tỉnh)' },
];

const INPUT_CLASS =
  'w-full h-10 rounded-lg border-0 bg-slate-100/80 hover:bg-slate-100 focus:bg-slate-100 px-3.5 text-sm font-normal text-slate-800 placeholder:text-slate-400 transition focus:outline-none';

const LABEL_CLASS = 'block ui-label text-slate-700 mb-1.5';

export const IncidentFormModal: React.FC<Props> = ({
  open,
  isEditing,
  formState,
  setFormState,
  formError,
  skus,
  onClose,
  onSubmit,
}) => {
  if (!open) return null;

  const category = formState.category || 'ORDER_SURGE';
  const triggerMode = formState.triggerMode || 'FIXED';
  const surgeOrders = formState.surgeOrders || [];

  const skuOptions: SelectOption<string>[] = skus.map((s) => ({
    value: s.skuCode,
    label: `${s.skuCode} · ${s.skuName} (${(s.sellingPrice ?? s.unitPrice).toLocaleString('vi-VN')}₫)`,
  }));

  const updateSurgeOrders = (nextOrders: PredefinedOrder[]) => {
    setFormState((prev) => ({ ...prev, surgeOrders: nextOrders }));
  };

  const handleAddSurgeOrder = () => {
    const firstSku = skus[0];
    const nextIdx = surgeOrders.length + 1;
    const newOrder: PredefinedOrder = {
      code: `${(formState.code || 'INC').toUpperCase()}-ORD${nextIdx}`,
      customerName: '',
      priority: 'URGENT',
      releaseMinute: formState.minute || 5,
      slaMinutes: 20,
      latePenalty: 300000,
      deliveryZone: 'Khu vực A (Nội thành)',
      items: firstSku
        ? [
            {
              skuCode: firstSku.skuCode,
              skuName: firstSku.skuName,
              quantity: 1,
              unitPrice: firstSku.sellingPrice ?? firstSku.unitPrice,
              costPrice: firstSku.costPrice,
            },
          ]
        : [],
      totalRevenue: firstSku ? Number(firstSku.sellingPrice ?? firstSku.unitPrice) : 0,
    };
    updateSurgeOrders([...surgeOrders, newOrder]);
  };

  const handleUpdateOrderField = (idx: number, patch: Partial<PredefinedOrder>) => {
    updateSurgeOrders(
      surgeOrders.map((ord, i) => (i === idx ? { ...ord, ...patch } : ord)),
    );
  };

  const handleAddItemToOrder = (orderIdx: number) => {
    if (skus.length === 0) return;
    const target = surgeOrders[orderIdx];
    const used = new Set(target.items.map((it) => it.skuCode));
    const nextSku = skus.find((s) => !used.has(s.skuCode)) || skus[0];
    const nextItems = [
      ...target.items,
      {
        skuCode: nextSku.skuCode,
        skuName: nextSku.skuName,
        quantity: 1,
        unitPrice: nextSku.sellingPrice ?? nextSku.unitPrice,
        costPrice: nextSku.costPrice,
      },
    ];
    const totalRevenue = nextItems.reduce(
      (sum, it) => sum + Number(it.unitPrice || 0) * Number(it.quantity || 1),
      0,
    );
    handleUpdateOrderField(orderIdx, { items: nextItems, totalRevenue });
  };

  const handleUpdateOrderItem = (
    orderIdx: number,
    itemIdx: number,
    patch: { skuCode?: string; quantity?: number },
  ) => {
    const target = surgeOrders[orderIdx];
    const nextItems = target.items.map((it, idx) => {
      if (idx !== itemIdx) return it;
      if (patch.skuCode) {
        const found = skus.find((s) => s.skuCode === patch.skuCode);
        return {
          ...it,
          skuCode: patch.skuCode,
          skuName: found?.skuName || patch.skuCode,
          unitPrice: found ? (found.sellingPrice ?? found.unitPrice) : it.unitPrice,
          costPrice: found?.costPrice ?? it.costPrice,
        };
      }
      return { ...it, quantity: Math.max(1, Number(patch.quantity) || 1) };
    });
    const totalRevenue = nextItems.reduce(
      (sum, it) => sum + Number(it.unitPrice || 0) * Number(it.quantity || 1),
      0,
    );
    handleUpdateOrderField(orderIdx, { items: nextItems, totalRevenue });
  };

  const handleRemoveOrderItem = (orderIdx: number, itemIdx: number) => {
    const target = surgeOrders[orderIdx];
    const nextItems = target.items.filter((_, idx) => idx !== itemIdx);
    const totalRevenue = nextItems.reduce(
      (sum, it) => sum + Number(it.unitPrice || 0) * Number(it.quantity || 1),
      0,
    );
    handleUpdateOrderField(orderIdx, { items: nextItems, totalRevenue });
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/45 backdrop-blur-[2px] p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-3xl max-h-[88vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-3 shrink-0">
          <h3 className="ui-section-title text-slate-900">
            {isEditing ? 'Chỉnh sửa sự cố' : 'Thêm sự cố'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form
          id="incident-form-modal"
          onSubmit={onSubmit}
          className="flex-1 overflow-y-auto overflow-x-hidden px-6 py-5 space-y-5"
        >
          {formError && (
            <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-lg bg-rose-50 text-rose-700 text-xs font-medium">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={LABEL_CLASS}>
                Loại sự cố <span className="text-rose-500">*</span>
              </label>
              <CustomSelect
                value={category}
                options={CATEGORY_SELECT_OPTIONS}
                placeholder="Chọn loại sự cố"
                onChange={(val) =>
                  setFormState((prev) => ({
                    ...prev,
                    category: val,
                    repairDurationMinutes: prev.repairDurationMinutes || 2,
                    repairCost: prev.repairCost ?? (val === 'VEHICLE_BREAKDOWN' ? 350000 : 250000),
                    substituteTransferCost: prev.substituteTransferCost ?? 200000,
                  }))
                }
              />
            </div>

            <div>
              <label className={LABEL_CLASS}>Mức độ</label>
              <CustomSelect
                value={formState.severity || 'MEDIUM'}
                options={SEVERITY_SELECT_OPTIONS}
                placeholder="Chọn mức độ"
                onChange={(val) => setFormState((prev) => ({ ...prev, severity: val }))}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className={LABEL_CLASS}>
                Mã sự cố <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={formState.code}
                onChange={(e) => setFormState((prev) => ({ ...prev, code: e.target.value }))}
                placeholder="VD: INC-01"
                className={INPUT_CLASS}
              />
            </div>

            <div className="sm:col-span-2">
              <label className={LABEL_CLASS}>
                Tiêu đề <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={formState.title}
                onChange={(e) => setFormState((prev) => ({ ...prev, title: e.target.value }))}
                placeholder="Nhập tiêu đề tình huống"
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div>
            <label className={LABEL_CLASS}>
              Mô tả tình huống <span className="text-rose-500">*</span>
            </label>
            <textarea
              rows={2}
              value={formState.description}
              onChange={(e) => setFormState((prev) => ({ ...prev, description: e.target.value }))}
              placeholder="Nhập mô tả tình huống hiển thị khi sự cố phát sinh"
              className="w-full rounded-lg border-0 bg-slate-100/80 hover:bg-slate-100 focus:bg-slate-100 px-3.5 py-2.5 text-sm font-normal text-slate-800 placeholder:text-slate-400 transition focus:outline-none resize-y"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className={LABEL_CLASS}>Cách kích hoạt</label>
              <CustomSelect
                value={triggerMode}
                options={TRIGGER_MODE_OPTIONS}
                placeholder="Chọn cách kích hoạt"
                onChange={(val) =>
                  setFormState((prev) => ({
                    ...prev,
                    triggerMode: val,
                    minMinute: prev.minMinute ?? Math.max(1, prev.minute || 3),
                    maxMinute: prev.maxMinute ?? Math.max(5, (prev.minute || 3) + 10),
                  }))
                }
              />
            </div>

            {triggerMode === 'FIXED' ? (
              <div>
                <label className={LABEL_CLASS}>
                  {category === 'VEHICLE_BREAKDOWN' ? 'Sau phút rời bến tối thiểu' : 'Phút phát sinh'}
                </label>
                <div className="relative">
                  <input
                    type="number"
                    min={1}
                    max={240}
                    value={formState.minute}
                    onChange={(e) =>
                      setFormState((prev) => ({ ...prev, minute: Math.max(1, Number(e.target.value) || 1) }))
                    }
                    className={`${INPUT_CLASS} pr-14`}
                  />
                  <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-slate-400">
                    phút
                  </span>
                </div>
              </div>
            ) : (
              <>
                <div>
                  <label className={LABEL_CLASS}>Ngẫu nhiên từ phút</label>
                  <div className="relative">
                    <input
                      type="number"
                      min={1}
                      max={235}
                      value={formState.minMinute ?? 2}
                      onChange={(e) =>
                        setFormState((prev) => ({
                          ...prev,
                          minMinute: Math.max(1, Number(e.target.value) || 1),
                        }))
                      }
                      className={`${INPUT_CLASS} pr-14`}
                    />
                    <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-slate-400">
                      phút
                    </span>
                  </div>
                </div>

                <div>
                  <label className={LABEL_CLASS}>Đến phút</label>
                  <div className="relative">
                    <input
                      type="number"
                      min={2}
                      max={240}
                      value={formState.maxMinute ?? 15}
                      onChange={(e) =>
                        setFormState((prev) => ({
                          ...prev,
                          maxMinute: Math.max(2, Number(e.target.value) || 2),
                        }))
                      }
                      className={`${INPUT_CLASS} pr-14`}
                    />
                    <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-slate-400">
                      phút
                    </span>
                  </div>
                </div>
              </>
            )}
          </div>

          {(category === 'ROBOT_BREAKDOWN' || category === 'CONVEYOR_BREAKDOWN') && (
            <div className="pt-4 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={LABEL_CLASS}>Thời gian sửa chữa (1–5 phút)</label>
                <div className="relative">
                  <input
                    type="number"
                    min={1}
                    max={5}
                    value={formState.repairDurationMinutes ?? 2}
                    onChange={(e) =>
                      setFormState((prev) => ({
                        ...prev,
                        repairDurationMinutes: Math.max(1, Math.min(5, Number(e.target.value) || 1)),
                      }))
                    }
                    className={`${INPUT_CLASS} pr-14`}
                  />
                  <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-slate-400">
                    phút
                  </span>
                </div>
              </div>

              <div>
                <label className={LABEL_CLASS}>Chi phí gọi kỹ thuật sửa</label>
                <div className="relative">
                  <input
                    type="number"
                    min={0}
                    step={50000}
                    value={formState.repairCost ?? 250000}
                    onChange={(e) =>
                      setFormState((prev) => ({
                        ...prev,
                        repairCost: Math.max(0, Number(e.target.value) || 0),
                      }))
                    }
                    className={`${INPUT_CLASS} pr-14`}
                  />
                  <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-slate-400">
                    VNĐ
                  </span>
                </div>
              </div>
            </div>
          )}

          {category === 'VEHICLE_BREAKDOWN' && (
            <div className="pt-4 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className={LABEL_CLASS}>Thời gian cứu hộ sửa (1–5p)</label>
                <div className="relative">
                  <input
                    type="number"
                    min={1}
                    max={5}
                    value={formState.repairDurationMinutes ?? 2}
                    onChange={(e) =>
                      setFormState((prev) => ({
                        ...prev,
                        repairDurationMinutes: Math.max(1, Math.min(5, Number(e.target.value) || 1)),
                      }))
                    }
                    className={`${INPUT_CLASS} pr-14`}
                  />
                  <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-slate-400">
                    phút
                  </span>
                </div>
              </div>

              <div>
                <label className={LABEL_CLASS}>Chi phí đội cứu hộ</label>
                <div className="relative">
                  <input
                    type="number"
                    min={0}
                    step={50000}
                    value={formState.repairCost ?? 350000}
                    onChange={(e) =>
                      setFormState((prev) => ({
                        ...prev,
                        repairCost: Math.max(0, Number(e.target.value) || 0),
                      }))
                    }
                    className={`${INPUT_CLASS} pr-14`}
                  />
                  <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-slate-400">
                    VNĐ
                  </span>
                </div>
              </div>

              <div>
                <label className={LABEL_CLASS}>Phí điều xe &amp; sang tải</label>
                <div className="relative">
                  <input
                    type="number"
                    min={0}
                    step={50000}
                    value={formState.substituteTransferCost ?? 200000}
                    onChange={(e) =>
                      setFormState((prev) => ({
                        ...prev,
                        substituteTransferCost: Math.max(0, Number(e.target.value) || 0),
                      }))
                    }
                    className={`${INPUT_CLASS} pr-14`}
                  />
                  <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-slate-400">
                    VNĐ
                  </span>
                </div>
              </div>
            </div>
          )}

          {category === 'ORDER_SURGE' && (
            <div className="pt-4 border-t border-slate-100 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  Đơn hàng khẩn phát sinh ({surgeOrders.length})
                </span>
                <button
                  type="button"
                  onClick={handleAddSurgeOrder}
                  disabled={skus.length === 0}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-xs font-medium transition disabled:opacity-40 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Thêm đơn khẩn</span>
                </button>
              </div>

              {skus.length === 0 ? (
                <div className="p-3.5 rounded-xl bg-amber-50 text-amber-800 text-xs">
                  Cần chọn ít nhất 1 sản phẩm ở bước 3 trước khi cấu hình đơn hàng khẩn.
                </div>
              ) : surgeOrders.length === 0 ? (
                <div className="p-4 rounded-xl border border-dashed border-slate-200 text-center text-xs text-slate-400">
                  Chưa có đơn hàng khẩn nào. Nhấn &quot;Thêm đơn khẩn&quot; để soạn đề bài.
                </div>
              ) : (
                <div className="space-y-3">
                  {surgeOrders.map((ord, oIdx) => (
                    <div
                      key={oIdx}
                      className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-700">
                          Đơn khẩn #{oIdx + 1}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateSurgeOrders(surgeOrders.filter((_, i) => i !== oIdx))}
                          className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <input
                          type="text"
                          value={ord.code}
                          onChange={(e) => handleUpdateOrderField(oIdx, { code: e.target.value })}
                          placeholder="Mã đơn"
                          className={INPUT_CLASS}
                        />
                        <input
                          type="text"
                          value={ord.customerName}
                          onChange={(e) =>
                            handleUpdateOrderField(oIdx, { customerName: e.target.value })
                          }
                          placeholder="Tên khách hàng *"
                          className={INPUT_CLASS}
                        />
                        <CustomSelect
                          value={ord.priority}
                          options={SURGE_PRIORITY_OPTIONS}
                          placeholder="Mức ưu tiên"
                          onChange={(val) => handleUpdateOrderField(oIdx, { priority: val })}
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <CustomSelect
                          value={ord.deliveryZone}
                          options={DELIVERY_ZONES}
                          placeholder="Tuyến giao"
                          onChange={(val) => handleUpdateOrderField(oIdx, { deliveryZone: val })}
                        />
                        <div className="relative">
                          <input
                            type="number"
                            min={3}
                            value={ord.slaMinutes}
                            onChange={(e) =>
                              handleUpdateOrderField(oIdx, {
                                slaMinutes: Math.max(3, Number(e.target.value) || 3),
                              })
                            }
                            className={`${INPUT_CLASS} pr-16`}
                          />
                          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400">
                            p hạn giao
                          </span>
                        </div>
                        <div className="relative">
                          <input
                            type="number"
                            min={0}
                            step={50000}
                            value={ord.latePenalty}
                            onChange={(e) =>
                              handleUpdateOrderField(oIdx, {
                                latePenalty: Math.max(0, Number(e.target.value) || 0),
                              })
                            }
                            className={`${INPUT_CLASS} pr-14`}
                          />
                          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400">
                            ₫ phạt
                          </span>
                        </div>
                      </div>

                      <div className="space-y-2 pt-2 border-t border-slate-200/70">
                        <div className="flex items-center justify-between">
                          <span className="text-xs text-slate-500">Sản phẩm yêu cầu</span>
                          <button
                            type="button"
                            onClick={() => handleAddItemToOrder(oIdx)}
                            className="text-xs font-medium text-emerald-700 hover:text-emerald-800 cursor-pointer"
                          >
                            + Thêm dòng
                          </button>
                        </div>
                        {ord.items.map((item, iIdx) => (
                          <div key={iIdx} className="flex flex-col sm:flex-row sm:items-center gap-2">
                            <div className="flex-1 min-w-0">
                              <CustomSelect
                                value={item.skuCode}
                                options={skuOptions}
                                placeholder="Chọn sản phẩm"
                                onChange={(val) =>
                                  handleUpdateOrderItem(oIdx, iIdx, { skuCode: val })
                                }
                              />
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <input
                                type="number"
                                min={1}
                                value={item.quantity}
                                onChange={(e) =>
                                  handleUpdateOrderItem(oIdx, iIdx, {
                                    quantity: Number(e.target.value) || 1,
                                  })
                                }
                                className="w-20 h-10 rounded-lg border-0 bg-slate-100/80 text-center text-sm font-medium text-slate-800 tabular-nums focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => handleRemoveOrderItem(oIdx, iIdx)}
                                className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </form>

        <div className="px-6 py-3.5 border-t border-slate-100 bg-slate-50/60 flex items-center justify-end gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-slate-200 bg-white text-slate-700 text-[13px] font-medium hover:bg-slate-50 transition cursor-pointer"
          >
            Hủy
          </button>
          <button
            type="submit"
            form="incident-form-modal"
            className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[13px] font-medium transition cursor-pointer"
          >
            {isEditing ? 'Lưu thay đổi' : 'Lưu sự cố'}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
};

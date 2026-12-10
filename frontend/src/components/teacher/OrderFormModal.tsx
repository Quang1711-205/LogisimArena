import React from 'react';
import { createPortal } from 'react-dom';
import { Plus, Trash2, X, AlertTriangle } from 'lucide-react';
import { CustomSelect, SelectOption } from '../ui/CustomSelect';
import {
  OrderPriorityType,
  PredefinedOrderItem,
  SkuConfig,
} from '../../types/simulation';

export interface OrderFormState {
  code: string;
  customerName: string;
  priority: OrderPriorityType;
  deliveryZone: string;
  releaseMinute: number;
  slaMinutes: number;
  latePenalty: number;
  items: PredefinedOrderItem[];
}

interface Props {
  open: boolean;
  isEditing: boolean;
  formState: OrderFormState;
  setFormState: React.Dispatch<React.SetStateAction<OrderFormState>>;
  formError: string | null;
  skus: SkuConfig[];
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
  onAddItemRow: () => void;
  onChangeItemSku: (idx: number, skuCode: string) => void;
  onChangeItemQty: (idx: number, qty: number) => void;
  onRemoveItemRow: (idx: number) => void;
  estimatedRevenue: number;
}

const PRIORITY_SELECT_OPTIONS: SelectOption<OrderPriorityType>[] = [
  { value: 'URGENT', label: 'Hỏa tốc' },
  { value: 'VIP', label: 'Khách VIP' },
  { value: 'HIGH', label: 'Ưu tiên cao' },
  { value: 'NORMAL', label: 'Tiêu chuẩn' },
  { value: 'ECONOMY', label: 'Tiết kiệm' },
];

const DELIVERY_ZONE_LIST = [
  'Khu vực A (Nội thành)',
  'Khu vực B (Ngoại ô)',
  'Khu vực C (Liên tỉnh)',
  'Khu công nghiệp / Cảng',
];

const INPUT_CLASS =
  'w-full h-10 rounded-lg border-0 bg-slate-100/80 hover:bg-slate-100 focus:bg-slate-100 px-3.5 text-sm font-normal text-slate-800 placeholder:text-slate-400 transition focus:outline-none';

const LABEL_CLASS = 'block ui-label text-slate-700 mb-1.5';

export const OrderFormModal: React.FC<Props> = ({
  open,
  isEditing,
  formState,
  setFormState,
  formError,
  skus,
  onClose,
  onSubmit,
  onAddItemRow,
  onChangeItemSku,
  onChangeItemQty,
  onRemoveItemRow,
  estimatedRevenue,
}) => {
  if (!open) return null;

  const zoneOptions: SelectOption<string>[] = [
    ...DELIVERY_ZONE_LIST.map((z) => ({ value: z, label: z })),
    ...(!DELIVERY_ZONE_LIST.includes(formState.deliveryZone) && formState.deliveryZone
      ? [{ value: formState.deliveryZone, label: formState.deliveryZone }]
      : []),
  ];

  const skuOptions: SelectOption<string>[] = skus.map((sku) => ({
    value: sku.skuCode,
    label: `${sku.skuCode} · ${sku.skuName} (${(sku.sellingPrice ?? sku.unitPrice).toLocaleString('vi-VN')}₫)`,
  }));

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/45 backdrop-blur-[2px] p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-3xl max-h-[88vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3 shrink-0">
          <h3 className="ui-section-title text-slate-900">
            {isEditing ? 'Chỉnh sửa đơn hàng' : 'Thêm đơn hàng'}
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
          id="order-form-modal"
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
                Mã đơn hàng <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={formState.code}
                onChange={(e) => setFormState((prev) => ({ ...prev, code: e.target.value }))}
                placeholder="VD: ORD-001"
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label className={LABEL_CLASS}>Mức độ ưu tiên</label>
              <CustomSelect
                value={formState.priority}
                options={PRIORITY_SELECT_OPTIONS}
                placeholder="Chọn mức ưu tiên"
                onChange={(val) => setFormState((prev) => ({ ...prev, priority: val }))}
              />
            </div>

            <div>
              <label className={LABEL_CLASS}>
                Khách hàng / Điểm đến <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={formState.customerName}
                onChange={(e) =>
                  setFormState((prev) => ({ ...prev, customerName: e.target.value }))
                }
                placeholder="Nhập tên khách hàng"
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label className={LABEL_CLASS}>Tuyến giao hàng</label>
              <CustomSelect
                value={formState.deliveryZone}
                options={zoneOptions}
                placeholder="Chọn tuyến giao"
                onChange={(val) => setFormState((prev) => ({ ...prev, deliveryZone: val }))}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className={LABEL_CLASS}>Bắt đầu từ</label>
              <div className="relative">
                <input
                  type="number"
                  min={0}
                  value={formState.releaseMinute}
                  onChange={(e) =>
                    setFormState((prev) => ({ ...prev, releaseMinute: Number(e.target.value) }))
                  }
                  className={`${INPUT_CLASS} pr-14`}
                />
                <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-slate-400">
                  phút
                </span>
              </div>
            </div>

            <div>
              <label className={LABEL_CLASS}>Thời hạn giao</label>
              <div className="relative">
                <input
                  type="number"
                  min={1}
                  value={formState.slaMinutes}
                  onChange={(e) =>
                    setFormState((prev) => ({ ...prev, slaMinutes: Number(e.target.value) }))
                  }
                  className={`${INPUT_CLASS} pr-14`}
                />
                <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-slate-400">
                  phút
                </span>
              </div>
            </div>

            <div>
              <label className={LABEL_CLASS}>Phạt trễ hạn</label>
              <div className="relative">
                <input
                  type="number"
                  min={0}
                  step={10000}
                  value={formState.latePenalty}
                  onChange={(e) =>
                    setFormState((prev) => ({ ...prev, latePenalty: Number(e.target.value) }))
                  }
                  className={`${INPUT_CLASS} pr-14`}
                />
                <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-slate-400">
                  VNĐ
                </span>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Sản phẩm trong đơn
              </span>
              <button
                type="button"
                onClick={onAddItemRow}
                disabled={skus.length === 0}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-xs font-medium transition disabled:opacity-40 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Thêm dòng</span>
              </button>
            </div>

            {skus.length === 0 ? (
              <div className="p-3.5 rounded-xl bg-amber-50 text-amber-800 text-xs">
                Cần chọn ít nhất 1 sản phẩm ở bước 3 trước khi thêm mặt hàng vào đơn.
              </div>
            ) : formState.items.length === 0 ? (
              <div className="p-4 rounded-xl border border-dashed border-slate-200 text-center text-xs text-slate-400">
                Chưa có mặt hàng nào
              </div>
            ) : (
              <div className="space-y-2.5">
                {formState.items.map((item, idx) => (
                  <div key={idx} className="flex flex-col sm:flex-row sm:items-center gap-2">
                    <div className="flex-1 min-w-0">
                      <CustomSelect
                        value={item.skuCode}
                        options={skuOptions}
                        placeholder="Chọn sản phẩm"
                        onChange={(val) => onChangeItemSku(idx, val)}
                      />
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <input
                        type="number"
                        min={1}
                        value={item.quantity}
                        onChange={(e) => onChangeItemQty(idx, Number(e.target.value) || 1)}
                        className="w-24 min-w-0 h-10 rounded-lg border-0 bg-slate-100/80 hover:bg-slate-100 focus:bg-slate-100 px-3 text-center text-sm font-medium text-slate-800 tabular-nums focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => onRemoveItemRow(idx)}
                        className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition shrink-0 cursor-pointer"
                        aria-label="Xóa dòng sản phẩm"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="flex items-center justify-between px-4 py-2.5 rounded-xl bg-slate-50 text-sm">
              <span className="text-xs text-slate-500">Doanh thu dự kiến</span>
              <span className="font-semibold text-emerald-700 tabular-nums">
                {estimatedRevenue.toLocaleString('vi-VN')} ₫
              </span>
            </div>
          </div>
        </form>

        <div className="px-5 py-3.5 border-t border-slate-100 bg-slate-50/60 flex items-center justify-end gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-slate-200 bg-white text-slate-700 text-[13px] font-medium hover:bg-slate-50 transition cursor-pointer"
          >
            Hủy
          </button>
          <button
            type="submit"
            form="order-form-modal"
            className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[13px] font-medium transition cursor-pointer"
          >
            {isEditing ? 'Lưu thay đổi' : 'Lưu đơn hàng'}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
};


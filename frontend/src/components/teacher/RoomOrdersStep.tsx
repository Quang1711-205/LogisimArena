import React, { useState, useEffect } from 'react';
import { Plus, Pencil, Trash2, FileText } from 'lucide-react';
import {
  OrderPriorityType,
  PredefinedOrder,
  PredefinedOrderItem,
  SkuConfig,
} from '../../types/simulation';
import { OrderFormModal, OrderFormState } from './OrderFormModal';

export function sanitizePredefinedOrdersWithSkus(
  orders: PredefinedOrder[],
  skus: SkuConfig[],
): { sanitized: PredefinedOrder[]; changed: boolean } {
  if (!Array.isArray(orders) || orders.length === 0 || !Array.isArray(skus) || skus.length === 0) {
    return { sanitized: orders || [], changed: false };
  }

  const skuMap = new Map<string, SkuConfig>();
  skus.forEach((s) => skuMap.set(s.skuCode, s));
  let changed = false;

  const sanitized = orders.map((order) => {
    const rawItems =
      Array.isArray(order.items) && order.items.length > 0
        ? order.items
        : [
            {
              skuCode: skus[0].skuCode,
              skuName: skus[0].skuName,
              quantity: 1,
              unitPrice: skus[0].sellingPrice ?? skus[0].unitPrice,
              costPrice: skus[0].costPrice,
            },
          ];

    const usedValidCodes = new Set<string>(
      rawItems.filter((it) => skuMap.has(it.skuCode)).map((it) => it.skuCode),
    );

    const mappedItems: PredefinedOrderItem[] = [];
    for (const it of rawItems) {
      let targetSku = skuMap.get(it.skuCode);
      if (!targetSku) {
        targetSku = skus.find((s) => !usedValidCodes.has(s.skuCode)) || skus[0];
        usedValidCodes.add(targetSku.skuCode);
        changed = true;
      }

      const expectedPrice = Number(targetSku.sellingPrice ?? targetSku.unitPrice ?? it.unitPrice ?? 0);
      const expectedCost = targetSku.costPrice ?? it.costPrice;
      const expectedName = targetSku.skuName || targetSku.skuCode;
      const qty = Math.max(1, Number(it.quantity) || 1);

      if (
        it.skuCode !== targetSku.skuCode ||
        it.skuName !== expectedName ||
        Number(it.unitPrice) !== expectedPrice ||
        Number(it.quantity) !== qty
      ) {
        changed = true;
      }

      const existingSameSku = mappedItems.find((m) => m.skuCode === targetSku!.skuCode);
      if (existingSameSku) {
        existingSameSku.quantity += qty;
        changed = true;
      } else {
        mappedItems.push({
          skuCode: targetSku.skuCode,
          skuName: expectedName,
          quantity: qty,
          unitPrice: expectedPrice,
          costPrice: expectedCost,
        });
      }
    }

    const expectedRevenue = mappedItems.reduce(
      (sum, it) => sum + Number(it.unitPrice || 0) * Number(it.quantity || 1),
      0,
    );
    if (Number(order.totalRevenue) !== expectedRevenue) {
      changed = true;
    }

    return {
      ...order,
      items: mappedItems,
      totalRevenue: expectedRevenue,
    };
  });

  return { sanitized, changed };
}

interface RoomOrdersStepProps {
  predefinedOrders: PredefinedOrder[];
  setPredefinedOrders: (orders: PredefinedOrder[]) => void;
  defaultSlaMinutes?: number;
  defaultLatePenaltyRate?: number;
  skus: SkuConfig[];
}

const PRIORITY_BADGES: Record<OrderPriorityType, { label: string; cls: string }> = {
  URGENT: { label: 'Hỏa tốc', cls: 'bg-rose-50 text-rose-700' },
  VIP: { label: 'VIP', cls: 'bg-purple-50 text-purple-700' },
  HIGH: { label: 'Ưu tiên cao', cls: 'bg-amber-50 text-amber-700' },
  NORMAL: { label: 'Tiêu chuẩn', cls: 'bg-sky-50 text-sky-700' },
  ECONOMY: { label: 'Tiết kiệm', cls: 'bg-slate-100 text-slate-600' },
};

const DEFAULT_ZONE = 'Khu vực A (Nội thành)';

export const RoomOrdersStep: React.FC<RoomOrdersStepProps> = ({
  predefinedOrders,
  setPredefinedOrders,
  defaultSlaMinutes = 30,
  defaultLatePenaltyRate = 150000,
  skus,
}) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [formState, setFormState] = useState<OrderFormState>({
    code: '',
    customerName: '',
    priority: 'NORMAL',
    deliveryZone: DEFAULT_ZONE,
    releaseMinute: 0,
    slaMinutes: defaultSlaMinutes,
    latePenalty: defaultLatePenaltyRate,
    items: [],
  });

  const getSkuMeta = (skuCode: string) => {
    const found = skus.find((s) => s.skuCode === skuCode);
    return {
      skuName: found?.skuName || skuCode,
      unitPrice: found ? (found.sellingPrice ?? found.unitPrice) : 0,
      costPrice: found?.costPrice,
    };
  };

  useEffect(() => {
    if (skus.length === 0 || predefinedOrders.length === 0) return;
    const { sanitized, changed } = sanitizePredefinedOrdersWithSkus(predefinedOrders, skus);
    if (changed) {
      setPredefinedOrders(sanitized);
    }
  }, [skus, predefinedOrders]);

  const calculateOrderRevenue = (items: PredefinedOrderItem[]) =>
    items.reduce((sum, item) => {
      const metaPrice = getSkuMeta(item.skuCode).unitPrice;
      const price = metaPrice > 0 ? metaPrice : (item.unitPrice ?? 0);
      return sum + price * item.quantity;
    }, 0);

  const openCreateModal = () => {
    const nextNumber = predefinedOrders.length + 1;
    const firstSku = skus[0];
    setEditingIndex(null);
    setFormError(null);
    setFormState({
      code: `ORD-${String(nextNumber).padStart(3, '0')}`,
      customerName: '',
      priority: 'NORMAL',
      deliveryZone: DEFAULT_ZONE,
      releaseMinute: 0,
      slaMinutes: defaultSlaMinutes,
      latePenalty: defaultLatePenaltyRate,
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
    });
    setIsModalOpen(true);
  };

  const openEditModal = (order: PredefinedOrder, index: number) => {
    const { sanitized } = sanitizePredefinedOrdersWithSkus([order], skus);
    const cleanOrder = sanitized[0] || order;
    setEditingIndex(index);
    setFormError(null);
    setFormState({
      code: cleanOrder.code,
      customerName: cleanOrder.customerName,
      priority: cleanOrder.priority,
      deliveryZone: cleanOrder.deliveryZone || DEFAULT_ZONE,
      releaseMinute: cleanOrder.releaseMinute,
      slaMinutes: cleanOrder.slaMinutes,
      latePenalty: cleanOrder.latePenalty,
      items: cleanOrder.items.map((item) => ({ ...item })),
    });
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingIndex(null);
    setFormError(null);
  };

  const handleAddItemRow = () => {
    if (skus.length === 0) return;
    const usedCodes = new Set(formState.items.map((i) => i.skuCode));
    const nextSku = skus.find((s) => !usedCodes.has(s.skuCode)) || skus[0];
    setFormState((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        {
          skuCode: nextSku.skuCode,
          skuName: nextSku.skuName,
          quantity: 1,
          unitPrice: nextSku.sellingPrice ?? nextSku.unitPrice,
          costPrice: nextSku.costPrice,
        },
      ],
    }));
  };

  const handleChangeItemSku = (idx: number, skuCode: string) => {
    const meta = getSkuMeta(skuCode);
    setFormState((prev) => ({
      ...prev,
      items: prev.items.map((item, i) =>
        i === idx
          ? {
              ...item,
              skuCode,
              skuName: meta.skuName,
              unitPrice: meta.unitPrice,
              costPrice: meta.costPrice,
            }
          : item,
      ),
    }));
  };

  const handleChangeItemQty = (idx: number, quantity: number) => {
    setFormState((prev) => ({
      ...prev,
      items: prev.items.map((item, i) =>
        i === idx ? { ...item, quantity: Math.max(1, quantity) } : item,
      ),
    }));
  };

  const handleRemoveItemRow = (idx: number) => {
    setFormState((prev) => ({
      ...prev,
      items: prev.items.filter((_, i) => i !== idx),
    }));
  };

  const handleSaveOrder = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedCode = formState.code.trim().toUpperCase();
    const trimmedCustomer = formState.customerName.trim();

    if (!trimmedCode) {
      setFormError('Vui lòng nhập mã đơn hàng.');
      return;
    }
    if (!trimmedCustomer) {
      setFormError('Vui lòng nhập tên khách hàng.');
      return;
    }
    if (formState.items.length === 0) {
      setFormError('Đơn hàng cần ít nhất 1 sản phẩm.');
      return;
    }

    const normalizedItems: PredefinedOrderItem[] = formState.items.map((it) => {
      const meta = getSkuMeta(it.skuCode);
      return {
        skuCode: it.skuCode,
        skuName: meta.skuName || it.skuName,
        quantity: Math.max(1, Number(it.quantity) || 1),
        unitPrice: meta.unitPrice > 0 ? meta.unitPrice : (it.unitPrice ?? 0),
        costPrice: meta.costPrice ?? it.costPrice,
      };
    });

    const savedOrder: PredefinedOrder = {
      code: trimmedCode,
      customerName: trimmedCustomer,
      priority: formState.priority,
      deliveryZone: formState.deliveryZone,
      releaseMinute: Math.max(0, Number(formState.releaseMinute) || 0),
      slaMinutes: Math.max(1, Number(formState.slaMinutes) || 1),
      latePenalty: Math.max(0, Number(formState.latePenalty) || 0),
      items: normalizedItems,
      totalRevenue: calculateOrderRevenue(normalizedItems),
    };

    if (editingIndex !== null) {
      setPredefinedOrders(
        predefinedOrders.map((order, idx) => (idx === editingIndex ? savedOrder : order)),
      );
    } else {
      setPredefinedOrders([...predefinedOrders, savedOrder]);
    }

    closeModal();
  };

  const totalRevenueAll = predefinedOrders.reduce(
    (sum, o) => sum + (o.totalRevenue || calculateOrderRevenue(o.items)),
    0,
  );
  const urgentCount = predefinedOrders.filter(
    (o) => o.priority === 'URGENT' || o.priority === 'VIP',
  ).length;
  const avgSla =
    predefinedOrders.length > 0
      ? Math.round(
          predefinedOrders.reduce((sum, o) => sum + o.slaMinutes, 0) / predefinedOrders.length,
        )
      : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
        <div className="flex items-center gap-2.5 min-w-0">
          <h2 className="ui-section-title text-slate-900">4. Đơn hàng &amp; đề bài</h2>
          {predefinedOrders.length > 0 && (
            <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-xs font-medium text-slate-600 tabular-nums">
              {predefinedOrders.length} đơn
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {predefinedOrders.length > 0 && (
            <button
              type="button"
              onClick={() => setPredefinedOrders([])}
              className="px-3 py-2 rounded-lg text-[13px] font-medium text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
            >
              Xóa hết
            </button>
          )}
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[13px] font-medium transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Thêm đơn hàng</span>
          </button>
        </div>
      </div>

      {predefinedOrders.length === 0 ? (
        <div className="py-12 px-4 text-center rounded-xl bg-slate-50/70 border border-dashed border-slate-200">
          <FileText className="w-8 h-8 text-slate-300 mx-auto mb-2.5" />
          <p className="text-sm font-medium text-slate-700">Chưa có đơn hàng nào</p>
          {skus.length === 0 && (
            <p className="text-xs text-slate-400 mt-1">
              Chọn sản phẩm ở bước 3 trước khi tạo đơn hàng
            </p>
          )}
          <button
            type="button"
            onClick={openCreateModal}
            className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[13px] font-medium transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Thêm đơn hàng</span>
          </button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl bg-slate-50/80 px-4 py-3">
              <div className="text-xs text-slate-500">Tổng đơn hàng</div>
              <div className="text-base font-semibold text-slate-900 mt-0.5 tabular-nums">
                {predefinedOrders.length} đơn
              </div>
            </div>

            <div className="rounded-xl bg-slate-50/80 px-4 py-3">
              <div className="text-xs text-slate-500">Doanh thu dự kiến</div>
              <div className="text-base font-semibold text-slate-900 mt-0.5 tabular-nums truncate">
                {totalRevenueAll.toLocaleString('vi-VN')} ₫
              </div>
            </div>

            <div className="rounded-xl bg-slate-50/80 px-4 py-3">
              <div className="text-xs text-slate-500">Đơn gấp / VIP</div>
              <div className="text-base font-semibold text-rose-600 mt-0.5 tabular-nums">
                {urgentCount} đơn
              </div>
            </div>

            <div className="rounded-xl bg-slate-50/80 px-4 py-3">
              <div className="text-xs text-slate-500">Hạn giao trung bình</div>
              <div className="text-base font-semibold text-slate-900 mt-0.5 tabular-nums">
                {avgSla} phút
              </div>
            </div>
          </div>

          <div className="overflow-x-auto border border-slate-200/90 rounded-xl">
            <table className="w-full min-w-[780px] table-fixed text-left">
              <thead className="bg-slate-50/80 border-b border-slate-200/80 text-slate-500">
                <tr>
                  <th className="py-2.5 px-3.5 text-xs font-medium w-[17%]">Đơn hàng</th>
                  <th className="py-2.5 px-3.5 text-xs font-medium w-[23%]">Sản phẩm</th>
                  <th className="py-2.5 px-3.5 text-xs font-medium w-[15%]">Tuyến giao</th>
                  <th className="py-2.5 px-3 text-xs font-medium text-center w-[9%]">Ưu tiên</th>
                  <th className="py-2.5 px-3 text-xs font-medium text-center w-[9%]">Bắt đầu</th>
                  <th className="py-2.5 px-3 text-xs font-medium text-center w-[11%]">Hạn giao</th>
                  <th className="py-2.5 px-3.5 text-xs font-medium text-right w-[16%]">Doanh thu / Phạt trễ</th>
                  <th className="py-2.5 px-3 text-xs font-medium text-right w-[76px]"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {predefinedOrders.map((order, orderIdx) => {
                  const badge = PRIORITY_BADGES[order.priority] || PRIORITY_BADGES.NORMAL;
                  const orderRev = order.totalRevenue || calculateOrderRevenue(order.items || []);
                  return (
                    <tr key={`${order.code}-${orderIdx}`} className="hover:bg-slate-50/60 transition">
                      <td className="py-3 px-3.5">
                        <div className="font-mono text-xs font-semibold text-emerald-700 truncate">
                          {order.code}
                        </div>
                        <div
                          className="text-sm font-medium text-slate-800 truncate mt-0.5"
                          title={order.customerName}
                        >
                          {order.customerName}
                        </div>
                      </td>

                      <td className="py-3 px-3.5">
                        <div className="flex flex-wrap gap-1.5">
                          {(order.items || []).map((it, iIdx) => (
                            <span
                              key={`${it.skuCode}-${iIdx}`}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-xs text-slate-700"
                            >
                              <span className="font-mono font-medium text-slate-900">{it.skuCode}</span>
                              <span className="text-emerald-700 font-semibold">×{it.quantity}</span>
                            </span>
                          ))}
                        </div>
                      </td>

                      <td className="py-3 px-3.5">
                        <span
                          className="block truncate text-xs text-slate-600"
                          title={order.deliveryZone || DEFAULT_ZONE}
                        >
                          {order.deliveryZone || DEFAULT_ZONE}
                        </span>
                      </td>

                      <td className="py-3 px-3 text-center whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${badge.cls}`}
                        >
                          {badge.label}
                        </span>
                      </td>

                      <td className="py-3 px-3 text-center whitespace-nowrap text-xs font-medium text-slate-700 tabular-nums">
                        Phút {order.releaseMinute}
                      </td>

                      <td className="py-3 px-3 text-center whitespace-nowrap tabular-nums">
                        <div className="text-sm font-medium text-slate-900">{order.slaMinutes} phút</div>
                        <div className="text-[11px] text-slate-400">
                          Đến phút {order.releaseMinute + order.slaMinutes}
                        </div>
                      </td>

                      <td className="py-3 px-3.5 text-right whitespace-nowrap tabular-nums">
                        <div className="text-sm font-medium text-emerald-700">
                          +{orderRev.toLocaleString('vi-VN')} ₫
                        </div>
                        <div className="text-xs text-rose-600">
                          -{order.latePenalty.toLocaleString('vi-VN')} ₫
                        </div>
                      </td>

                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-0.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(order, orderIdx)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 transition cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setPredefinedOrders(predefinedOrders.filter((_, i) => i !== orderIdx))
                            }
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
        </>
      )}

      <OrderFormModal
        open={isModalOpen}
        isEditing={editingIndex !== null}
        formState={formState}
        setFormState={setFormState}
        formError={formError}
        skus={skus}
        onClose={closeModal}
        onSubmit={handleSaveOrder}
        onAddItemRow={handleAddItemRow}
        onChangeItemSku={handleChangeItemSku}
        onChangeItemQty={handleChangeItemQty}
        onRemoveItemRow={handleRemoveItemRow}
        estimatedRevenue={calculateOrderRevenue(formState.items)}
      />
    </div>
  );
};

import React, { useState, useMemo } from 'react';
import { Plus, Trash2, Package } from 'lucide-react';
import { SkuConfig } from '../../types/simulation';
import { MasterProduct } from '../../data/masterProductsCatalog';
import { getCatalogProducts } from '../../services/productCatalogStore';
import { getCategories, ProductCategoryRule } from '../../services/categoryStore';
import { ProductPickerModal } from './ProductPickerModal';

interface RoomProductsStepProps {
  skus: SkuConfig[];
  setSkus: (skus: SkuConfig[]) => void;
  inboundCapacity?: number;
  totalRackSlots?: number;
  inboundDefectMode?: 'COUNT' | 'PERCENT';
  setInboundDefectMode?: (mode: 'COUNT' | 'PERCENT') => void;
  inboundDefectCount?: number;
  setInboundDefectCount?: (count: number) => void;
  inboundDefectPercent?: number;
  setInboundDefectPercent?: (pct: number) => void;
}

const MAX_INITIAL_BOXES_PER_SKU = 10;

const toRoomSku = (p: MasterProduct, idx: number): SkuConfig => ({
  skuCode: p.skuCode,
  skuName: p.skuName,
  category: p.category,
  unitMeasure: p.unitMeasure,
  costPrice: p.costPrice ?? Math.round((p.unitPrice || 100000) * 0.75),
  unitPrice: p.unitPrice,
  sellingPrice: p.unitPrice,
  unitWeightKg: p.unitWeightKg,
  unitVolumeL: p.unitVolumeL,
  initialQty: Math.min(MAX_INITIAL_BOXES_PER_SKU, Math.max(1, Number(p.initialQty || 5))),
  safetyStock: p.safetyStock,
  shelfLifeDays: p.shelfLifeDays ?? p.expirationDays ?? 365,
  expirationDays: p.expirationDays ?? p.shelfLifeDays ?? 365,
  storageCondition: p.storageCondition,
  isFragile: p.isFragile,
  tier: ((idx % 3) + 1) as 1 | 2 | 3,
});

export const RoomProductsStep: React.FC<RoomProductsStepProps> = ({
  skus,
  setSkus,
  inboundCapacity = 18,
  totalRackSlots = 60,
  inboundDefectMode = 'COUNT',
  setInboundDefectMode,
  inboundDefectCount = 0,
  setInboundDefectCount,
  inboundDefectPercent = 0,
  setInboundDefectPercent,
}) => {
  const [catalog] = useState<MasterProduct[]>(() => getCatalogProducts());
  const [categories] = useState<ProductCategoryRule[]>(() => getCategories());
  const [isSelectModalOpen, setIsSelectModalOpen] = useState(false);

  const selectedCodes = useMemo(() => new Set(skus.map((s) => s.skuCode)), [skus]);

  const totalInventoryUnits = skus.reduce((sum, s) => sum + (Number(s.initialQty) || 0), 0);
  const totalInventoryValue = skus.reduce(
    (sum, s) =>
      sum +
      (Number(s.initialQty) || 0) *
        (s.costPrice || Math.round((s.unitPrice || 100000) * 0.75)),
    0,
  );

  const toggleProduct = (product: MasterProduct) => {
    if (selectedCodes.has(product.skuCode)) {
      setSkus(skus.filter((s) => s.skuCode !== product.skuCode));
    } else {
      setSkus([...skus, toRoomSku(product, skus.length)]);
    }
  };

  const effectiveDefectCount =
    inboundDefectMode === 'PERCENT'
      ? Math.min(
          totalInventoryUnits,
          Math.round((totalInventoryUnits * Number(inboundDefectPercent || 0)) / 100),
        )
      : Math.min(totalInventoryUnits, Math.max(0, Math.floor(Number(inboundDefectCount || 0))));
  const validCartons = Math.max(0, totalInventoryUnits - effectiveDefectCount);
  const effectivePct =
    totalInventoryUnits > 0
      ? Math.round((effectiveDefectCount / totalInventoryUnits) * 1000) / 10
      : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
        <div className="flex items-center gap-2.5 min-w-0">
          <h2 className="ui-section-title text-slate-900">3. Sản phẩm &amp; tồn kho</h2>
          {skus.length > 0 && (
            <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-xs font-medium text-slate-600 tabular-nums">
              {skus.length} SKU
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {skus.length > 0 && (
            <button
              type="button"
              onClick={() => setSkus([])}
              className="px-3 py-2 rounded-lg text-[13px] font-medium text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
            >
              Xóa hết
            </button>
          )}
          <button
            type="button"
            onClick={() => setIsSelectModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[13px] font-medium transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Thêm sản phẩm</span>
          </button>
        </div>
      </div>

      {skus.length === 0 ? (
        <div className="py-12 px-4 text-center rounded-xl bg-slate-50/70 border border-dashed border-slate-200">
          <Package className="w-8 h-8 text-slate-300 mx-auto mb-2.5" />
          <p className="text-sm font-medium text-slate-700">Chưa có sản phẩm nào</p>
          <button
            type="button"
            onClick={() => setIsSelectModalOpen(true)}
            className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[13px] font-medium transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Thêm sản phẩm</span>
          </button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-xl bg-slate-50/80 px-4 py-3">
              <div className="text-xs text-slate-500">Số SKU</div>
              <div className="text-base font-semibold text-slate-900 mt-0.5 tabular-nums">
                {skus.length} sản phẩm
              </div>
            </div>

            <div className="rounded-xl bg-slate-50/80 px-4 py-3">
              <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                <span>Tổng thùng ban đầu</span>
                <span className="text-[11px] text-slate-400">
                  Bãi {inboundCapacity} · Kệ {totalRackSlots}
                </span>
              </div>
              <div className="text-base font-semibold text-slate-900 mt-0.5 tabular-nums">
                {totalInventoryUnits.toLocaleString('vi-VN')} thùng
              </div>
            </div>

            <div className="rounded-xl bg-slate-50/80 px-4 py-3">
              <div className="text-xs text-slate-500">Tổng giá trị vốn</div>
              <div className="text-base font-semibold text-slate-900 mt-0.5 tabular-nums">
                {totalInventoryValue.toLocaleString('vi-VN')} ₫
              </div>
            </div>
          </div>

          <div className="overflow-x-auto border border-slate-200/90 rounded-xl">
            <table className="w-full min-w-[660px] text-left">
              <thead className="bg-slate-50/80 border-b border-slate-200/80 text-slate-500">
                <tr>
                  <th className="py-2.5 px-3.5 text-xs font-medium whitespace-nowrap">Mã SKU</th>
                  <th className="py-2.5 px-3.5 text-xs font-medium min-w-[200px]">Tên sản phẩm</th>
                  <th className="py-2.5 px-3.5 text-xs font-medium whitespace-nowrap">Giá vốn</th>
                  <th className="py-2.5 px-3.5 text-xs font-medium whitespace-nowrap">Giá bán</th>
                  <th className="py-2.5 px-3.5 text-xs font-medium text-center whitespace-nowrap">Hạn dùng</th>
                  <th className="py-2.5 px-3.5 text-xs font-medium text-center whitespace-nowrap">Số thùng</th>
                  <th className="py-2.5 px-3.5 text-xs font-medium text-right whitespace-nowrap"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {skus.map((s, idx) => {
                  const days = s.expirationDays || s.shelfLifeDays || 60;
                  const cost = s.costPrice || Math.round((s.unitPrice || 100000) * 0.75);
                  const selling = s.unitPrice || 100000;
                  return (
                    <tr key={s.skuCode} className="hover:bg-slate-50/60 transition">
                      <td className="py-2.5 px-3.5 font-mono text-xs font-semibold text-emerald-700 whitespace-nowrap">
                        {s.skuCode}
                      </td>
                      <td className="py-2.5 px-3.5 font-medium text-slate-800">{s.skuName}</td>
                      <td className="py-2.5 px-3.5 text-slate-600 tabular-nums whitespace-nowrap">
                        {cost.toLocaleString('vi-VN')} ₫
                      </td>
                      <td className="py-2.5 px-3.5 font-medium text-slate-900 tabular-nums whitespace-nowrap">
                        {selling.toLocaleString('vi-VN')} ₫
                      </td>
                      <td className="py-2.5 px-3.5 text-center whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                            days <= 20
                              ? 'bg-rose-50 text-rose-700'
                              : days <= 60
                              ? 'bg-amber-50 text-amber-700'
                              : 'bg-emerald-50 text-emerald-700'
                          }`}
                        >
                          {days} ngày
                        </span>
                      </td>
                      <td className="py-2.5 px-3.5 text-center whitespace-nowrap">
                        <input
                          type="number"
                          min={1}
                          max={MAX_INITIAL_BOXES_PER_SKU}
                          value={s.initialQty}
                          onChange={(e) => {
                            const updated = [...skus];
                            updated[idx] = {
                              ...updated[idx],
                              initialQty: Math.min(
                                MAX_INITIAL_BOXES_PER_SKU,
                                Math.max(1, Number(e.target.value) || 1),
                              ),
                            };
                            setSkus(updated);
                          }}
                          className="w-20 h-9 rounded-lg border-0 bg-slate-100/80 hover:bg-slate-100 focus:bg-slate-100 text-center text-sm font-medium text-slate-800 tabular-nums focus:outline-none transition"
                        />
                      </td>
                      <td className="py-2.5 px-3.5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setSkus(skus.filter((_, i) => i !== idx))}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                          aria-label={`Xóa ${s.skuCode}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {setInboundDefectCount && (
            <section className="pt-6 border-t border-slate-100 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  Hàng lỗi ngẫu nhiên tại bãi nhập
                </h3>
                {setInboundDefectMode && (
                  <div className="inline-flex items-center rounded-lg bg-slate-100 p-0.5 text-xs font-medium">
                    <button
                      type="button"
                      onClick={() => setInboundDefectMode('COUNT')}
                      className={`px-2.5 py-1 rounded-md transition cursor-pointer ${
                        inboundDefectMode === 'COUNT'
                          ? 'bg-white text-slate-900 shadow-2xs'
                          : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      Số thùng
                    </button>
                    <button
                      type="button"
                      onClick={() => setInboundDefectMode('PERCENT')}
                      className={`px-2.5 py-1 rounded-md transition cursor-pointer ${
                        inboundDefectMode === 'PERCENT'
                          ? 'bg-white text-slate-900 shadow-2xs'
                          : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      Tỷ lệ %
                    </button>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
                <div>
                  <label className="block ui-label text-slate-700 mb-1.5">
                    {inboundDefectMode === 'PERCENT' ? 'Tỷ lệ lỗi' : 'Số thùng lỗi'}
                  </label>
                  <div className="relative">
                    {inboundDefectMode === 'PERCENT' && setInboundDefectPercent ? (
                      <>
                        <input
                          type="number"
                          min={0}
                          max={60}
                          value={inboundDefectPercent}
                          onChange={(e) =>
                            setInboundDefectPercent(
                              Math.max(0, Math.min(60, Number(e.target.value) || 0)),
                            )
                          }
                          className="w-full h-10 rounded-lg border-0 bg-slate-100/80 hover:bg-slate-100 focus:bg-slate-100 px-3.5 pr-12 text-sm text-slate-800 tabular-nums focus:outline-none transition"
                        />
                        <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-slate-400">
                          %
                        </span>
                      </>
                    ) : (
                      <>
                        <input
                          type="number"
                          min={0}
                          max={totalInventoryUnits}
                          value={inboundDefectCount}
                          onChange={(e) =>
                            setInboundDefectCount(
                              Math.max(
                                0,
                                Math.min(totalInventoryUnits, Math.floor(Number(e.target.value) || 0)),
                              ),
                            )
                          }
                          className="w-full h-10 rounded-lg border-0 bg-slate-100/80 hover:bg-slate-100 focus:bg-slate-100 px-3.5 pr-20 text-sm text-slate-800 tabular-nums focus:outline-none transition"
                        />
                        <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-slate-400">
                          / {totalInventoryUnits} thùng
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <div className="h-10 rounded-lg bg-emerald-50/70 px-3.5 flex items-center justify-between text-sm">
                  <span className="text-slate-600 text-xs">Hợp lệ</span>
                  <span className="font-semibold text-emerald-700 tabular-nums">
                    {validCartons} thùng
                  </span>
                </div>

                <div className="h-10 rounded-lg bg-rose-50/70 px-3.5 flex items-center justify-between text-sm">
                  <span className="text-slate-600 text-xs">Lỗi ẩn</span>
                  <span className="font-semibold text-rose-700 tabular-nums">
                    {effectiveDefectCount} thùng ({effectivePct}%)
                  </span>
                </div>
              </div>
            </section>
          )}
        </>
      )}

      <ProductPickerModal
        open={isSelectModalOpen}
        onClose={() => setIsSelectModalOpen(false)}
        catalog={catalog}
        categories={categories}
        selectedCodes={selectedCodes}
        onToggleProduct={toggleProduct}
      />
    </div>
  );
};

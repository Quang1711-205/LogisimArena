import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Package,
  Plus,
  Search,
  Pencil,
  Trash2,
  X,
  Calendar,
} from 'lucide-react';
import { MasterProduct } from '../../data/masterProductsCatalog';
import { UnitMeasureType } from '../../types/simulation';
import {
  ProductCategoryRule,
  getUnitLabel,
  getUnitMeasureKind,
  STORAGE_CONDITION_LABELS,
  getCategories,
} from '../../services/categoryStore';
import {
  getCatalogProducts,
  createCatalogProduct,
  updateCatalogProduct,
  deleteCatalogProduct,
} from '../../services/productCatalogStore';

const EMPTY_FORM: MasterProduct = {
  skuCode: '',
  skuName: '',
  category: 'CATEGORY_A',
  industry: 'ELECTRONICS',
  industryName: 'Điện tử & Công nghệ',
  unitMeasure: 'PIECE',
  costPrice: 100000,
  unitPrice: 150000,
  initialQty: 50,
  safetyStock: 10,
  shelfLifeDays: 365,
  storageCondition: 'NORMAL',
  isFragile: false,
  description: '',
};

export const TeacherProducts: React.FC = () => {
  const [categories] = useState<ProductCategoryRule[]>(() => getCategories());
  const [products, setProducts] = useState<MasterProduct[]>(() => getCatalogProducts());
  const [search, setSearch] = useState('');
  const [industryFilter, setIndustryFilter] = useState<string>('ALL');

  const getCategoryRule = (code: string): ProductCategoryRule =>
    categories.find((c) => c.code === code) || categories[0];

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingSku, setEditingSku] = useState<string | null>(null);
  const [form, setForm] = useState<MasterProduct>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);

  const filtered = products.filter((p) => {
    const matchesInd = industryFilter === 'ALL' || p.industry === industryFilter;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q || p.skuCode.toLowerCase().includes(q) || p.skuName.toLowerCase().includes(q);
    return matchesInd && matchesSearch;
  });

  const openCreateModal = () => {
    const firstCat = categories[0];
    setEditingSku(null);
    setForm({
      ...EMPTY_FORM,
      industry: firstCat.code,
      industryName: firstCat.name,
      unitMeasure: firstCat.defaultUnit,
      storageCondition: firstCat.storageCondition,
      shelfLifeDays: firstCat.defaultShelfLifeDays,
    });
    setFormError(null);
    setIsModalOpen(true);
  };

  const openEditModal = (p: MasterProduct) => {
    setEditingSku(p.skuCode);
    const rule = getCategoryRule(p.industry);
    const inferredUnit: UnitMeasureType =
      p.unitMeasure && rule.allowedUnits.includes(p.unitMeasure)
        ? p.unitMeasure
        : rule.defaultUnit;
    setForm({
      ...p,
      unitMeasure: inferredUnit,
      costPrice: p.costPrice ?? Math.round((p.unitPrice || 100000) * 0.75),
      shelfLifeDays: p.shelfLifeDays ?? p.expirationDays ?? rule.defaultShelfLifeDays,
    });
    setFormError(null);
    setIsModalOpen(true);
  };

  const handleIndustryChange = (newIndustryCode: string) => {
    const rule = getCategoryRule(newIndustryCode);
    const currentUnit = form.unitMeasure || rule.defaultUnit;
    const nextUnit = rule.allowedUnits.includes(currentUnit) ? currentUnit : rule.defaultUnit;
    const nextKind = getUnitMeasureKind(nextUnit);
    setForm({
      ...form,
      industry: rule.code,
      industryName: rule.name,
      unitMeasure: nextUnit,
      storageCondition: rule.storageCondition,
      shelfLifeDays: editingSku ? form.shelfLifeDays : rule.defaultShelfLifeDays,
      unitWeightKg: nextKind === 'WEIGHT' ? (form.unitWeightKg || 1) : undefined,
      unitVolumeL: nextKind === 'VOLUME' || nextKind === 'DIMENSION' ? (form.unitVolumeL || 1) : undefined,
    });
  };

  const handleUnitChange = (newUnit: UnitMeasureType) => {
    const nextKind = getUnitMeasureKind(newUnit);
    setForm({
      ...form,
      unitMeasure: newUnit,
      unitWeightKg: nextKind === 'WEIGHT' ? (form.unitWeightKg || 1) : undefined,
      unitVolumeL: nextKind === 'VOLUME' || nextKind === 'DIMENSION' ? (form.unitVolumeL || 1) : undefined,
    });
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const code = form.skuCode.trim().toUpperCase();
    const name = form.skuName.trim();
    if (!code || !name) {
      setFormError('Vui lòng nhập đầy đủ Mã SKU và Tên sản phẩm.');
      return;
    }

    const rule = getCategoryRule(form.industry);
    const unitMeasure: UnitMeasureType =
      form.unitMeasure && rule.allowedUnits.includes(form.unitMeasure)
        ? form.unitMeasure
        : rule.defaultUnit;

    const payload: MasterProduct = {
      ...form,
      skuCode: code,
      skuName: name,
      industry: rule.code,
      industryName: rule.name,
      unitMeasure,
      storageCondition: rule.storageCondition,
      costPrice: Math.max(0, Number(form.costPrice) || 0),
      unitPrice: Math.max(0, Number(form.unitPrice) || 0),
      sellingPrice: Math.max(0, Number(form.unitPrice) || 0),
      initialQty: Math.max(0, Number(form.initialQty) || 0),
      shelfLifeDays: Math.max(1, Number(form.shelfLifeDays) || rule.defaultShelfLifeDays),
      expirationDays: Math.max(1, Number(form.shelfLifeDays) || rule.defaultShelfLifeDays),
      unitWeightKg:
        getUnitMeasureKind(unitMeasure) === 'WEIGHT'
          ? Math.max(0.01, Number(form.unitWeightKg) || 1)
          : undefined,
      unitVolumeL:
        getUnitMeasureKind(unitMeasure) === 'VOLUME' || getUnitMeasureKind(unitMeasure) === 'DIMENSION'
          ? Math.max(0.01, Number(form.unitVolumeL) || 1)
          : undefined,
    };

    try {
      if (editingSku) {
        setProducts(updateCatalogProduct(editingSku, payload));
      } else {
        setProducts(createCatalogProduct(payload));
      }
      setIsModalOpen(false);
    } catch (err: any) {
      setFormError(err.message || 'Không thể lưu sản phẩm');
    }
  };

  const handleDelete = (skuCode: string, skuName: string) => {
    if (confirm(`Xóa sản phẩm "${skuName}" (${skuCode}) khỏi danh mục kho?`)) {
      setProducts(deleteCatalogProduct(skuCode));
    }
  };

  return (
    <div className="space-y-6 pb-12">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
              PRODUCT MASTER DATA (CRUD)
            </span>
            <span className="text-xs text-slate-500 font-medium">
              Tổng số: {products.length} sản phẩm
            </span>
          </div>
          <h1 className="ui-page-title text-slate-900 flex items-center gap-2">
            <Package className="w-5 h-5 text-emerald-600 shrink-0" />
            <span>Quản Lý Danh Mục Sản Phẩm</span>
          </h1>
          <p className="ui-body text-slate-500 mt-1">
            Tạo, chỉnh sửa và quản lý các đối tượng sản phẩm chuẩn. Tab "Tạo & cấu hình phòng" sẽ lấy dữ liệu trực tiếp từ danh mục này.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openCreateModal}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-xs flex items-center gap-1.5 transition"
          >
            <Plus className="w-4 h-4" />
            <span>Thêm sản phẩm mới</span>
          </button>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Tìm theo mã SKU hoặc tên sản phẩm..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-hidden focus:border-emerald-500 focus:bg-white"
          />
        </div>
        <select
          value={industryFilter}
          onChange={(e) => setIndustryFilter(e.target.value)}
          className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700"
        >
          <option value="ALL">Tất cả danh mục ({products.length})</option>
          {categories.map((cat) => (
            <option key={cat.code} value={cat.code}>
              {cat.name}
            </option>
          ))}
        </select>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
              <tr>
                <th className="py-3 px-4 whitespace-nowrap">Mã SKU</th>
                <th className="py-3 px-4 min-w-[220px]">Tên sản phẩm</th>
                <th className="py-3 px-4 whitespace-nowrap">Ngành hàng</th>
                <th className="py-3 px-4 whitespace-nowrap">Giá vốn (Nhập)</th>
                <th className="py-3 px-4 whitespace-nowrap">Giá bán (Xuất)</th>
                <th className="py-3 px-4 text-center whitespace-nowrap">Hạn dùng (FEFO)</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400 font-medium">
                    Không tìm thấy sản phẩm phù hợp.
                  </td>
                </tr>
              ) : (
                filtered.map((p) => {
                  const cost = p.costPrice ?? Math.round((p.unitPrice || 100000) * 0.75);
                  const days = p.shelfLifeDays ?? p.expirationDays ?? 365;
                  return (
                    <tr key={p.skuCode} className="hover:bg-slate-50/80 transition">
                      <td className="py-2.5 px-4 font-mono font-bold text-emerald-700 whitespace-nowrap">
                        {p.skuCode}
                      </td>
                      <td className="py-2.5 px-4 font-semibold text-slate-850">
                        <div>{p.skuName}</div>
                        {p.description && (
                          <div className="text-[11px] text-slate-400 font-normal line-clamp-1">
                            {p.description}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-4 whitespace-nowrap">
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-bold">
                          {p.industryName}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 font-mono text-slate-600 whitespace-nowrap">
                        {cost.toLocaleString('vi-VN')} đ
                      </td>
                      <td className="py-2.5 px-4 font-mono font-bold text-emerald-800 whitespace-nowrap">
                        {(p.unitPrice || 0).toLocaleString('vi-VN')} đ
                      </td>
                      <td className="py-2.5 px-4 text-center whitespace-nowrap">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                          <Calendar className="w-3 h-3" />
                          <span>{days} ngày</span>
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(p)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 transition"
                            title="Sửa sản phẩm"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(p.skuCode, p.skuName)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition"
                            title="Xóa sản phẩm"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {isModalOpen && createPortal(
        <div className="fixed inset-0 z-[100] bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <h3 className="ui-card-title text-slate-900">
                {editingSku ? `Cập nhật sản phẩm (${editingSku})` : 'Thêm sản phẩm mới vào danh mục'}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-4 text-xs">
              {formError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-semibold">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Mã SKU *</label>
                  <input
                    type="text"
                    required
                    disabled={Boolean(editingSku)}
                    value={form.skuCode}
                    onChange={(e) => setForm({ ...form, skuCode: e.target.value.toUpperCase() })}
                    placeholder="VD: ELC-MON-04"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-mono font-bold disabled:opacity-60"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Danh mục / Ngành hàng *</label>
                  <select
                    value={form.industry}
                    onChange={(e) => handleIndustryChange(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold"
                  >
                    {categories.map((cat) => (
                      <option key={cat.code} value={cat.code}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {(() => {
                const activeRule = getCategoryRule(form.industry);
                return (
                  <div className="p-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200 text-[11px] text-emerald-900 font-medium">
                    <strong>Quy tắc danh mục ({activeRule.name}):</strong> {STORAGE_CONDITION_LABELS[activeRule.storageCondition]}
                    {activeRule.description ? ` — ${activeRule.description}` : ''}
                  </div>
                );
              })()}

              <div>
                <label className="font-bold text-slate-700 block mb-1">Tên sản phẩm *</label>
                <input
                  type="text"
                  required
                  value={form.skuName}
                  onChange={(e) => setForm({ ...form, skuName: e.target.value })}
                  placeholder="VD: Màn hình Gaming 27 inch 165Hz"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Giá vốn (đ)</label>
                  <input
                    type="number"
                    min={0}
                    value={form.costPrice ?? 0}
                    onChange={(e) => setForm({ ...form, costPrice: Number(e.target.value) })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-mono"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Giá bán (đ)</label>
                  <input
                    type="number"
                    min={0}
                    value={form.unitPrice}
                    onChange={(e) => setForm({ ...form, unitPrice: Number(e.target.value) })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-mono"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Hạn dùng (ngày)</label>
                  <input
                    type="number"
                    min={1}
                    value={form.shelfLifeDays ?? 365}
                    onChange={(e) => setForm({ ...form, shelfLifeDays: Number(e.target.value) })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Loại / Đơn vị tính *</label>
                  <select
                    value={form.unitMeasure || getCategoryRule(form.industry).defaultUnit}
                    onChange={(e) => handleUnitChange(e.target.value as UnitMeasureType)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold"
                  >
                    {getCategoryRule(form.industry).allowedUnits.map((u) => (
                      <option key={u} value={u}>
                        {getUnitLabel(u)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Phân loại ABC</label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold"
                  >
                    <option value="CATEGORY_A">Nhóm A (Nhanh)</option>
                    <option value="CATEGORY_B">Nhóm B (Trung bình)</option>
                    <option value="CATEGORY_C">Nhóm C (Chậm)</option>
                  </select>
                </div>

                {getUnitMeasureKind(form.unitMeasure) === 'WEIGHT' && (
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">
                      Khối lượng ({getUnitLabel(form.unitMeasure)}) *
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      value={form.unitWeightKg ?? 1}
                      onChange={(e) => setForm({ ...form, unitWeightKg: Number(e.target.value) })}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-mono"
                    />
                  </div>
                )}

                {(getUnitMeasureKind(form.unitMeasure) === 'VOLUME' ||
                  getUnitMeasureKind(form.unitMeasure) === 'DIMENSION') && (
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">
                      {getUnitMeasureKind(form.unitMeasure) === 'VOLUME' ? 'Thể tích' : 'Kích thước'} ({getUnitLabel(form.unitMeasure)}) *
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      value={form.unitVolumeL ?? 1}
                      onChange={(e) => setForm({ ...form, unitVolumeL: Number(e.target.value) })}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-mono"
                    />
                  </div>
                )}
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Mô tả bảo quản</label>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Ghi chú điều kiện bảo quản hoặc đặc tính hàng hóa..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-bold hover:bg-slate-50"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-xs"
                >
                  {editingSku ? 'Lưu thay đổi' : 'Tạo sản phẩm'}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};


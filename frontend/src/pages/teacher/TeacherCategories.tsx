import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Tags,
  Plus,
  Pencil,
  Trash2,
  X,
  CheckSquare,
  Square,
  Search,
} from 'lucide-react';
import { StorageCondition, UnitMeasureType } from '../../types/simulation';
import {
  ProductCategoryRule,
  UNIT_GROUPS,
  getUnitLabel,
  STORAGE_CONDITION_LABELS,
  getCategories,
  createCategory,
  updateCategory,
  deleteCategory,
} from '../../services/categoryStore';

const EMPTY_CATEGORY: ProductCategoryRule = {
  code: '',
  name: '',
  allowedUnits: ['CARTON'],
  defaultUnit: 'CARTON',
  storageCondition: 'NORMAL',
  defaultShelfLifeDays: 365,
  description: '',
};

export const TeacherCategories: React.FC = () => {
  const [categories, setCategories] = useState<ProductCategoryRule[]>(() => getCategories());
  const [search, setSearch] = useState('');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCode, setEditingCode] = useState<string | null>(null);
  const [form, setForm] = useState<ProductCategoryRule>(EMPTY_CATEGORY);
  const [customUnitInput, setCustomUnitInput] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const filtered = categories.filter((c) => {
    const q = search.trim().toLowerCase();
    return !q || c.code.toLowerCase().includes(q) || c.name.toLowerCase().includes(q);
  });

  const openCreateModal = () => {
    setEditingCode(null);
    setForm({ ...EMPTY_CATEGORY });
    setFormError(null);
    setIsModalOpen(true);
  };

  const openEditModal = (c: ProductCategoryRule) => {
    setEditingCode(c.code);
    setForm({ ...c, allowedUnits: [...c.allowedUnits] });
    setFormError(null);
    setIsModalOpen(true);
  };

  const toggleAllowedUnit = (unit: UnitMeasureType) => {
    const exists = form.allowedUnits.includes(unit);
    let nextUnits = exists
      ? form.allowedUnits.filter((u) => u !== unit)
      : [...form.allowedUnits, unit];

    if (nextUnits.length === 0) {
      setFormError('Mỗi danh mục phải có ít nhất 1 đơn vị tính được phép.');
      return;
    }
    setFormError(null);
    const nextDefault = nextUnits.includes(form.defaultUnit) ? form.defaultUnit : nextUnits[0];
    setForm({ ...form, allowedUnits: nextUnits, defaultUnit: nextDefault });
  };

  const handleAddCustomUnit = () => {
    const val = customUnitInput.trim();
    if (!val) return;

    const lower = val.toLowerCase();
    for (const g of UNIT_GROUPS) {
      const matched = g.units.find(
        (u) => u.code.toLowerCase() === lower || u.label.toLowerCase() === lower,
      );
      if (matched) {
        if (!form.allowedUnits.includes(matched.code)) {
          setForm({ ...form, allowedUnits: [...form.allowedUnits, matched.code] });
        }
        setCustomUnitInput('');
        return;
      }
    }

    const existsCustom = form.allowedUnits.some((u) => u.toLowerCase() === lower);
    if (!existsCustom) {
      setForm({ ...form, allowedUnits: [...form.allowedUnits, val] });
    }
    setCustomUnitInput('');
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const code = form.code.trim().toUpperCase().replace(/\s+/g, '_');
    const name = form.name.trim();
    if (!code || !name) {
      setFormError('Vui lòng nhập đầy đủ Mã danh mục và Tên danh mục.');
      return;
    }
    if (form.allowedUnits.length === 0) {
      setFormError('Vui lòng chọn ít nhất 1 đơn vị tính được phép.');
      return;
    }

    const payload: ProductCategoryRule = {
      ...form,
      code,
      name,
      defaultUnit: form.allowedUnits.includes(form.defaultUnit)
        ? form.defaultUnit
        : form.allowedUnits[0],
      defaultShelfLifeDays: Math.max(1, Number(form.defaultShelfLifeDays) || 365),
    };

    try {
      if (editingCode) {
        setCategories(updateCategory(editingCode, payload));
      } else {
        setCategories(createCategory(payload));
      }
      setIsModalOpen(false);
    } catch (err: any) {
      setFormError(err.message || 'Không thể lưu danh mục');
    }
  };

  const handleDelete = (code: string, name: string) => {
    if (categories.length <= 1) {
      alert('Hệ thống cần giữ lại ít nhất 1 danh mục sản phẩm.');
      return;
    }
    if (confirm(`Xóa danh mục "${name}" (${code})?`)) {
      setCategories(deleteCategory(code));
    }
  };

  return (
    <div className="space-y-6 pb-12">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
              CATEGORY RULES (CRUD)
            </span>
            <span className="text-xs text-slate-500 font-medium">
              Tổng số: {categories.length} danh mục
            </span>
          </div>
          <h1 className="ui-page-title text-slate-900 flex items-center gap-2">
            <Tags className="w-5 h-5 text-emerald-600 shrink-0" />
            <span>Quản Lý Danh Mục & Quy Cách Mặt Hàng</span>
          </h1>
          <p className="ui-body text-slate-500 mt-1">
            Cấu hình các nhóm ngành/loại mặt hàng, đơn vị tính và điều kiện bảo quản.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openCreateModal}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-xs flex items-center gap-1.5 transition"
          >
            <Plus className="w-4 h-4" />
            <span>Thêm danh mục mới</span>
          </button>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Tìm theo mã hoặc tên danh mục..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-hidden focus:border-emerald-500 focus:bg-white"
          />
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
              <tr>
                <th className="py-3 px-4 whitespace-nowrap">Mã danh mục</th>
                <th className="py-3 px-4 min-w-[200px]">Tên danh mục / Ngành hàng</th>
                <th className="py-3 px-4 whitespace-nowrap">Đơn vị cho phép</th>
                <th className="py-3 px-4 whitespace-nowrap">Đơn vị mặc định</th>
                <th className="py-3 px-4 whitespace-nowrap">Bảo quản</th>
                <th className="py-3 px-4 text-center whitespace-nowrap">HSD gợi ý</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((c) => (
                <tr key={c.code} className="hover:bg-slate-50/80 transition">
                  <td className="py-2.5 px-4 font-bold text-emerald-700 whitespace-nowrap">
                    {c.code}
                  </td>
                  <td className="py-2.5 px-4">
                    <div className="font-bold text-slate-850">{c.name}</div>
                    {c.description && (
                      <div className="text-[11px] text-slate-400 line-clamp-1">{c.description}</div>
                    )}
                  </td>
                  <td className="py-2.5 px-4">
                    <div className="flex flex-wrap gap-1">
                      {c.allowedUnits.map((u) => (
                        <span
                          key={u}
                          className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-semibold whitespace-nowrap"
                        >
                          {getUnitLabel(u)}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="py-2.5 px-4 whitespace-nowrap">
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-bold">
                      {getUnitLabel(c.defaultUnit)}
                    </span>
                  </td>
                  <td className="py-2.5 px-4 whitespace-nowrap text-slate-600 font-medium">
                    {STORAGE_CONDITION_LABELS[c.storageCondition]}
                  </td>
                  <td className="py-2.5 px-4 text-center whitespace-nowrap font-bold text-slate-700">
                    {c.defaultShelfLifeDays} ngày
                  </td>
                  <td className="py-2.5 px-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditModal(c)}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 transition"
                        title="Sửa danh mục"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(c.code, c.name)}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition"
                        title="Xóa danh mục"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {isModalOpen &&
        createPortal(
          <div className="fixed inset-0 z-[100] bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-2xl max-w-3xl w-full max-h-[90vh] flex flex-col border border-slate-200 overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50 shrink-0">
                <div>
                  <h3 className="ui-card-title text-slate-900">
                    {editingCode ? `Cập nhật danh mục (${editingCode})` : 'Thêm danh mục mặt hàng mới'}
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Thiết lập tên nhóm ngành, đơn vị tính hợp lệ và điều kiện bảo quản chuẩn.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form id="category-form" onSubmit={handleSave} className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5 text-xs">
                {formError && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-semibold">
                    {formError}
                  </div>
                )}

                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">Mã danh mục *</label>
                      <input
                        type="text"
                        required
                        disabled={Boolean(editingCode)}
                        value={form.code}
                        onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                        placeholder="VD: FROZEN_FOOD"
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-bold disabled:opacity-60 focus:outline-hidden focus:border-emerald-500 focus:bg-white"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">Tên danh mục / Ngành hàng *</label>
                      <input
                        type="text"
                        required
                        value={form.name}
                        onChange={(e) => setForm({ ...form, name: e.target.value })}
                        placeholder="VD: Thực phẩm đông lạnh"
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold focus:outline-hidden focus:border-emerald-500 focus:bg-white"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">Đơn vị mặc định</label>
                      <select
                        value={form.defaultUnit}
                        onChange={(e) => setForm({ ...form, defaultUnit: e.target.value as UnitMeasureType })}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold focus:outline-hidden focus:border-emerald-500 focus:bg-white"
                      >
                        {form.allowedUnits.map((u) => (
                          <option key={u} value={u}>
                            {getUnitLabel(u)}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">Điều kiện bảo quản</label>
                      <select
                        value={form.storageCondition}
                        onChange={(e) =>
                          setForm({ ...form, storageCondition: e.target.value as StorageCondition })
                        }
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold focus:outline-hidden focus:border-emerald-500 focus:bg-white"
                      >
                        <option value="NORMAL">Khô ráo (Nhiệt độ thường)</option>
                        <option value="COOL">Kho mát (15–20°C)</option>
                        <option value="COLD">Chuỗi lạnh (2–8°C)</option>
                      </select>
                    </div>
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">HSD gợi ý (ngày)</label>
                      <input
                        type="number"
                        min={1}
                        value={form.defaultShelfLifeDays}
                        onChange={(e) =>
                          setForm({ ...form, defaultShelfLifeDays: Number(e.target.value) })
                        }
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-bold focus:outline-hidden focus:border-emerald-500 focus:bg-white"
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-3 pt-3 border-t border-slate-100">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="font-bold text-slate-700">
                      Các đơn vị tính được phép ({form.allowedUnits.length} đã chọn) *
                    </label>
                    <span className="text-[11px] text-slate-400">
                      Tích chọn theo nhóm hoặc thêm đơn vị riêng bên dưới
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {UNIT_GROUPS.map((group) => (
                      <div key={group.groupName} className="p-3 rounded-xl bg-slate-50/90 border border-slate-200/80 space-y-2">
                        <div className="text-[11px] font-bold text-slate-700">{group.groupName}</div>
                        <div className="flex flex-wrap gap-1.5">
                          {group.units.map((u) => {
                            const active = form.allowedUnits.includes(u.code);
                            return (
                              <button
                                key={u.code}
                                type="button"
                                onClick={() => toggleAllowedUnit(u.code)}
                                className={`px-2.5 py-1 rounded-lg border text-[11px] flex items-center gap-1.5 transition ${
                                  active
                                    ? 'bg-emerald-50 border-emerald-500 text-emerald-900 font-bold shadow-2xs'
                                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100'
                                }`}
                              >
                                {active ? (
                                  <CheckSquare className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                ) : (
                                  <Square className="w-3.5 h-3.5 text-slate-300 shrink-0" />
                                )}
                                <span>{u.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={customUnitInput}
                      onChange={(e) => setCustomUnitInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddCustomUnit();
                        }
                      }}
                      placeholder="Thêm đơn vị khác nếu chưa có ở trên (VD: Can, Cuộn, Vỉ, Két...)"
                      className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-hidden focus:border-emerald-500 focus:bg-white"
                    />
                    <button
                      type="button"
                      onClick={handleAddCustomUnit}
                      className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white font-bold text-xs shrink-0 transition"
                    >
                      + Thêm đơn vị
                    </button>
                  </div>

                  {form.allowedUnits.some((u) => !UNIT_GROUPS.some((g) => g.units.some((x) => x.code === u))) && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] text-slate-500 font-medium">Đơn vị riêng đã thêm:</span>
                      {form.allowedUnits
                        .filter((u) => !UNIT_GROUPS.some((g) => g.units.some((x) => x.code === u)))
                        .map((customU) => (
                          <button
                            key={customU}
                            type="button"
                            onClick={() => toggleAllowedUnit(customU)}
                            className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-400 text-emerald-900 font-bold text-[11px] flex items-center gap-1"
                          >
                            <span>{customU}</span>
                            <X className="w-3 h-3" />
                          </button>
                        ))}
                    </div>
                  )}
                </div>

                <div className="pt-2 border-t border-slate-100">
                  <label className="font-bold text-slate-700 block mb-1">Ghi chú quy tắc danh mục</label>
                  <textarea
                    rows={2}
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    placeholder="VD: Tính theo Thùng/Hộp, yêu cầu bảo quản lạnh và kiểm soát FEFO..."
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 focus:outline-hidden focus:border-emerald-500 focus:bg-white"
                  />
                </div>
              </form>

              <div className="px-6 py-3.5 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3 shrink-0 text-xs">
                <div className="text-slate-500 font-medium">
                  Đã chọn <strong className="text-emerald-700">{form.allowedUnits.length}</strong> đơn vị • Mặc định:{' '}
                  <strong className="text-slate-800">{getUnitLabel(form.defaultUnit)}</strong>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-600 font-bold hover:bg-slate-100 transition"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    form="category-form"
                    className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-xs transition"
                  >
                    {editingCode ? 'Lưu danh mục' : 'Tạo danh mục'}
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
};


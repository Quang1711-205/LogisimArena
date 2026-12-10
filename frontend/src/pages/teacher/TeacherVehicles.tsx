import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  Truck,
  Plus,
  Search,
  Pencil,
  Trash2,
  X,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { VehicleCapacityMode } from '../../types/simulation';
import {
  MasterVehicle,
  VEHICLE_CAPACITY_MODE_OPTIONS,
  VEHICLE_TYPE_OPTIONS,
  loadMasterVehicles,
  saveMasterVehicles,
  formatVehicleCapacitySummary,
} from '../../data/masterVehiclesCatalog';

export const TeacherVehicles: React.FC = () => {
  const [vehicles, setVehicles] = useState<MasterVehicle[]>(() => loadMasterVehicles());
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<string>('ALL');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCode, setEditingCode] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [formState, setFormState] = useState<MasterVehicle>({
    code: '',
    name: '',
    type: 'VAN',
    capacityMode: 'CARTON_WEIGHT',
    maxWeightKg: 1000,
    maxVolumeL: 0,
    maxCartons: 60,
    costPerKm: 12000,
    description: '',
  });

  useEffect(() => {
    saveMasterVehicles(vehicles);
  }, [vehicles]);

  const filteredVehicles = vehicles.filter((v) => {
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      v.code.toLowerCase().includes(q) ||
      v.name.toLowerCase().includes(q) ||
      v.type.toLowerCase().includes(q) ||
      (v.description || '').toLowerCase().includes(q);
    const matchesMode = filterMode === 'ALL' || v.capacityMode === filterMode;
    return matchesSearch && matchesMode;
  });

  const openAddModal = () => {
    setEditingCode(null);
    setFormError(null);
    setFormState({
      code: '',
      name: '',
      type: 'VAN',
      capacityMode: 'CARTON_WEIGHT',
      maxWeightKg: 1000,
      maxVolumeL: 0,
      maxCartons: 60,
      costPerKm: 12000,
      description: '',
    });
    setIsModalOpen(true);
  };

  const openEditModal = (v: MasterVehicle) => {
    setEditingCode(v.code);
    setFormError(null);
    setFormState({ ...v });
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingCode(null);
    setFormError(null);
  };

  const handleCapacityModeChange = (mode: VehicleCapacityMode) => {
    setFormState((prev) => ({
      ...prev,
      capacityMode: mode,
      maxCartons:
        mode === 'CARTON' || mode === 'CARTON_WEIGHT'
          ? prev.maxCartons || 50
          : 0,
      maxWeightKg:
        mode === 'WEIGHT' || mode === 'CARTON_WEIGHT' || mode === 'WEIGHT_VOLUME'
          ? prev.maxWeightKg || 1000
          : 0,
      maxVolumeL:
        mode === 'VOLUME' || mode === 'WEIGHT_VOLUME'
          ? prev.maxVolumeL || 2000
          : 0,
    }));
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedCode = formState.code.trim().toUpperCase();
    const trimmedName = formState.name.trim();

    if (!trimmedCode) {
      setFormError('Vui lòng nhập mã phương tiện.');
      return;
    }
    if (!trimmedName) {
      setFormError('Vui lòng nhập tên phương tiện.');
      return;
    }

    const mode = formState.capacityMode;
    const needsCartons = mode === 'CARTON' || mode === 'CARTON_WEIGHT';
    const needsWeight =
      mode === 'WEIGHT' || mode === 'CARTON_WEIGHT' || mode === 'WEIGHT_VOLUME';
    const needsVolume = mode === 'VOLUME' || mode === 'WEIGHT_VOLUME';

    if (needsCartons && (!formState.maxCartons || formState.maxCartons <= 0)) {
      setFormError('Số thùng tối đa phải lớn hơn 0.');
      return;
    }
    if (needsWeight && (!formState.maxWeightKg || formState.maxWeightKg <= 0)) {
      setFormError('Tải trọng tối đa (kg) phải lớn hơn 0.');
      return;
    }
    if (needsVolume && (!formState.maxVolumeL || formState.maxVolumeL <= 0)) {
      setFormError('Thể tích thùng xe (Lít) phải lớn hơn 0.');
      return;
    }

    if (
      !editingCode &&
      vehicles.some((v) => v.code.toUpperCase() === trimmedCode)
    ) {
      setFormError(`Mã phương tiện "${trimmedCode}" đã tồn tại.`);
      return;
    }

    const sanitized: MasterVehicle = {
      ...formState,
      code: trimmedCode,
      name: trimmedName,
      maxCartons: needsCartons ? Math.max(1, Number(formState.maxCartons) || 0) : 0,
      maxWeightKg: needsWeight ? Math.max(1, Number(formState.maxWeightKg) || 0) : 0,
      maxVolumeL: needsVolume ? Math.max(1, Number(formState.maxVolumeL) || 0) : 0,
      costPerKm: Math.max(0, Number(formState.costPerKm) || 0),
      description: formState.description.trim(),
    };

    if (editingCode) {
      setVehicles(
        vehicles.map((v) => (v.code === editingCode ? sanitized : v))
      );
    } else {
      setVehicles([sanitized, ...vehicles]);
    }

    closeModal();
  };

  const handleDelete = (code: string) => {
    setVehicles(vehicles.filter((v) => v.code !== code));
  };

  const getModeMeta = (mode: VehicleCapacityMode) =>
    VEHICLE_CAPACITY_MODE_OPTIONS.find((m) => m.value === mode) ||
    VEHICLE_CAPACITY_MODE_OPTIONS[0];

  const getTypeLabel = (type: string) =>
    VEHICLE_TYPE_OPTIONS.find((t) => t.value === type)?.label || type;

  const showCartons =
    formState.capacityMode === 'CARTON' ||
    formState.capacityMode === 'CARTON_WEIGHT';
  const showWeight =
    formState.capacityMode === 'WEIGHT' ||
    formState.capacityMode === 'CARTON_WEIGHT' ||
    formState.capacityMode === 'WEIGHT_VOLUME';
  const showVolume =
    formState.capacityMode === 'VOLUME' ||
    formState.capacityMode === 'WEIGHT_VOLUME';

  const modal = isModalOpen
    ? createPortal(
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/55 backdrop-blur-sm p-4"
          onClick={closeModal}
        >
          <div
            className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between shrink-0 bg-slate-50/70">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                  <Truck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="ui-section-title text-slate-900">
                    {editingCode
                      ? `Cập nhật phương tiện (${editingCode})`
                      : 'Thêm phương tiện vận tải mới'}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Cấu hình loại tải trọng (thùng, lít, kg hoặc kết hợp) và cước vận chuyển.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeModal}
                className="p-2 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              id="vehicle-crud-form"
              onSubmit={handleSave}
              className="flex-1 overflow-y-auto px-6 py-5 space-y-4"
            >
              {formError && (
                <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Mã phương tiện <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={formState.code}
                    disabled={!!editingCode}
                    onChange={(e) =>
                      setFormState((prev) => ({ ...prev, code: e.target.value }))
                    }
                    placeholder="VD: VH-TRUCK-02"
                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 focus:bg-white disabled:opacity-60 transition-all"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Loại phương tiện
                  </label>
                  <select
                    value={formState.type}
                    onChange={(e) =>
                      setFormState((prev) => ({ ...prev, type: e.target.value }))
                    }
                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 focus:bg-white transition-all"
                  >
                    {VEHICLE_TYPE_OPTIONS.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Tên phương tiện <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={formState.name}
                  onChange={(e) =>
                    setFormState((prev) => ({ ...prev, name: e.target.value }))
                  }
                  placeholder="VD: Xe tải 2.5 tấn thùng kín"
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 focus:bg-white transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Phương thức tính tải / Quy cách chở hàng
                </label>
                <select
                  value={formState.capacityMode}
                  onChange={(e) =>
                    handleCapacityModeChange(e.target.value as VehicleCapacityMode)
                  }
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 focus:bg-white transition-all"
                >
                  {VEHICLE_CAPACITY_MODE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200">
                {showCartons && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Số thùng tối đa (Thùng) <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={formState.maxCartons}
                      onChange={(e) =>
                        setFormState((prev) => ({
                          ...prev,
                          maxCartons: Number(e.target.value),
                        }))
                      }
                      className="w-full px-3.5 py-2 bg-white border border-slate-200 rounded-xl text-sm font-semibold text-slate-900 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                )}

                {showWeight && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Tải trọng tối đa (kg) <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={formState.maxWeightKg}
                      onChange={(e) =>
                        setFormState((prev) => ({
                          ...prev,
                          maxWeightKg: Number(e.target.value),
                        }))
                      }
                      className="w-full px-3.5 py-2 bg-white border border-slate-200 rounded-xl text-sm font-semibold text-slate-900 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                )}

                {showVolume && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Thể tích thùng xe (Lít) <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={formState.maxVolumeL}
                      onChange={(e) =>
                        setFormState((prev) => ({
                          ...prev,
                          maxVolumeL: Number(e.target.value),
                        }))
                      }
                      className="w-full px-3.5 py-2 bg-white border border-slate-200 rounded-xl text-sm font-semibold text-slate-900 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Cước vận chuyển (đ/km) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={500}
                    value={formState.costPerKm}
                    onChange={(e) =>
                      setFormState((prev) => ({
                        ...prev,
                        costPerKm: Number(e.target.value),
                      }))
                    }
                    className="w-full px-3.5 py-2 bg-white border border-slate-200 rounded-xl text-sm font-semibold text-emerald-700 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Mô tả / Ghi chú vận hành
                </label>
                <textarea
                  rows={2}
                  value={formState.description}
                  onChange={(e) =>
                    setFormState((prev) => ({
                      ...prev,
                      description: e.target.value,
                    }))
                  }
                  placeholder="Ghi chú đặc tính xe, tuyến đường phù hợp, điều kiện bảo quản..."
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 focus:bg-white transition-all"
                />
              </div>
            </form>

            <div className="px-6 py-4 border-t border-slate-200 flex items-center justify-end gap-2.5 shrink-0 bg-slate-50/70">
              <button
                type="button"
                onClick={closeModal}
                className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-sm font-semibold hover:bg-slate-50 transition-colors"
              >
                Hủy
              </button>
              <button
                type="submit"
                form="vehicle-crud-form"
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-sm transition-colors"
              >
                <CheckCircle2 className="w-4 h-4" />
                {editingCode ? 'Lưu thay đổi' : 'Tạo phương tiện'}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )
    : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
              VEHICLE MASTER DATA (CRUD)
            </span>
            <span className="text-xs font-semibold text-slate-500">
              Tổng số: {vehicles.length} phương tiện
            </span>
          </div>
          <h1 className="ui-page-title text-slate-900 flex items-center gap-2">
            <Truck className="w-5 h-5 text-emerald-600 shrink-0" />
            <span>Quản Lý Phương Tiện Vận Tải</span>
          </h1>
          <p className="ui-body text-slate-500 mt-1">
            Cấu hình đội xe chuẩn (theo thùng, theo lít, theo kg hoặc kết hợp) và cước vận chuyển. Tab "5. Nhân lực, AMR & Đội xe" sẽ chọn trực tiếp từ danh mục này.
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm rounded-xl shadow-xs transition self-start sm:self-auto whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>Thêm phương tiện mới</span>
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm theo mã xe, tên phương tiện hoặc mô tả..."
            className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 focus:bg-white transition-all"
          />
        </div>

        <select
          value={filterMode}
          onChange={(e) => setFilterMode(e.target.value)}
          className="px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm font-medium text-slate-700 focus:outline-none focus:border-emerald-500"
        >
          <option value="ALL">Tất cả quy cách tải ({vehicles.length})</option>
          {VEHICLE_CAPACITY_MODE_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.shortLabel}
            </option>
          ))}
        </select>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
              <tr>
                <th className="py-3.5 px-4 whitespace-nowrap">Mã xe</th>
                <th className="py-3.5 px-4">Tên phương tiện</th>
                <th className="py-3.5 px-3 whitespace-nowrap">Loại xe</th>
                <th className="py-3.5 px-3 whitespace-nowrap">Quy cách tải</th>
                <th className="py-3.5 px-4">Thông số tải tối đa</th>
                <th className="py-3.5 px-4 text-right whitespace-nowrap">
                  Cước vận chuyển
                </th>
                <th className="py-3.5 px-4 text-right whitespace-nowrap">
                  Thao tác
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredVehicles.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-500">
                    Không tìm thấy phương tiện nào phù hợp.
                  </td>
                </tr>
              ) : (
                filteredVehicles.map((v) => {
                  const modeMeta = getModeMeta(v.capacityMode);
                  const capLines = formatVehicleCapacitySummary(v);
                  return (
                    <tr
                      key={v.code}
                      className="hover:bg-slate-50/70 transition-colors"
                    >
                      <td className="py-3.5 px-4 font-bold text-emerald-700 whitespace-nowrap">
                        {v.code}
                      </td>
                      <td className="py-3.5 px-4 max-w-[260px]">
                        <div className="font-semibold text-slate-900">
                          {v.name}
                        </div>
                        {v.description && (
                          <div
                            className="text-[11px] text-slate-500 truncate mt-0.5"
                            title={v.description}
                          >
                            {v.description}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-semibold text-[11px]">
                          {getTypeLabel(v.type)}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-1 rounded-full border text-[11px] font-bold ${modeMeta.badgeClass}`}
                        >
                          {modeMeta.shortLabel}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="space-y-0.5 text-slate-700 font-medium">
                          {capLines.map((line, i) => (
                            <div key={i}>{line}</div>
                          ))}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap font-bold text-emerald-700">
                        {v.costPerKm.toLocaleString('vi-VN')} đ/km
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(v)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 transition-colors"
                            title="Chỉnh sửa phương tiện"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(v.code)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                            title="Xóa phương tiện"
                          >
                            <Trash2 className="w-4 h-4" />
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

      {modal}
    </div>
  );
};


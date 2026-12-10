import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Plus, Trash2, Truck, X, Search, Check } from 'lucide-react';
import { VehicleCapacityMode, VehicleConfig } from '../../types/simulation';
import { CustomSelect, SelectOption } from '../ui/CustomSelect';
import {
  MasterVehicle,
  VEHICLE_CAPACITY_MODE_OPTIONS,
  formatVehicleCapacitySummary,
  inferCapacityMode,
  loadMasterVehicles,
} from '../../data/masterVehiclesCatalog';

const CAPACITY_FILTER_OPTIONS: SelectOption<'ALL' | VehicleCapacityMode>[] = [
  { value: 'ALL', label: 'Tất cả tải trọng' },
  { value: 'CARTON', label: 'Theo thùng' },
  { value: 'WEIGHT', label: 'Theo kg' },
  { value: 'VOLUME', label: 'Theo lít' },
  { value: 'CARTON_WEIGHT', label: 'Thùng + kg' },
  { value: 'WEIGHT_VOLUME', label: 'kg + Lít' },
];

interface RoomVehiclesSectionProps {
  vehicles: VehicleConfig[];
  setVehicles: (vehicles: VehicleConfig[]) => void;
  allowOutsource3PL?: boolean;
  setAllowOutsource3PL?: (allow: boolean) => void;
}

export const RoomVehiclesSection: React.FC<RoomVehiclesSectionProps> = ({
  vehicles,
  setVehicles,
}) => {
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [catalog, setCatalog] = useState<MasterVehicle[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [capacityFilter, setCapacityFilter] = useState<'ALL' | VehicleCapacityMode>('ALL');

  const openPicker = () => {
    setCatalog(loadMasterVehicles());
    setSearchQuery('');
    setCapacityFilter('ALL');
    setIsPickerOpen(true);
  };

  const handleAddVehicleFromMaster = (mv: MasterVehicle) => {
    const existingCodes = new Set(vehicles.map((v) => v.code));
    let assignedCode = mv.code;
    if (existingCodes.has(assignedCode)) {
      let suffix = 2;
      while (existingCodes.has(`${mv.code}-${suffix}`)) {
        suffix += 1;
      }
      assignedCode = `${mv.code}-${suffix}`;
    }

    const newVehicle: VehicleConfig = {
      code: assignedCode,
      name: mv.name,
      type: mv.type,
      capacityMode: mv.capacityMode,
      maxWeightKg: mv.maxWeightKg,
      maxVolumeL: mv.maxVolumeL,
      maxCartons: mv.maxCartons,
      costPerKm: mv.costPerKm,
      description: mv.description,
    };

    setVehicles([...vehicles, newVehicle]);
  };

  const handleRemoveVehicle = (index: number) => {
    setVehicles(vehicles.filter((_, i) => i !== index));
  };

  const getModeBadge = (v: VehicleConfig) => {
    const mode = inferCapacityMode(v);
    return (
      VEHICLE_CAPACITY_MODE_OPTIONS.find((m) => m.value === mode) ||
      VEHICLE_CAPACITY_MODE_OPTIONS[0]
    );
  };

  const filteredCatalog = catalog.filter((mv) => {
    const matchesCapacity =
      capacityFilter === 'ALL' || inferCapacityMode(mv) === capacityFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      mv.code.toLowerCase().includes(q) ||
      mv.name.toLowerCase().includes(q) ||
      mv.type.toLowerCase().includes(q);
    return matchesCapacity && matchesSearch;
  });

  const pickerModal = isPickerOpen
    ? createPortal(
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/45 backdrop-blur-[2px] p-4"
          onClick={() => setIsPickerOpen(false)}
        >
          <div
            className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-2xl h-[min(560px,85vh)] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5">
                <h3 className="ui-section-title text-slate-900">Chọn phương tiện</h3>
                <span className="px-2 py-0.5 rounded-full bg-slate-100 text-xs font-medium text-slate-600 tabular-nums">
                  {vehicles.length} xe
                </span>
              </div>
              <button
                type="button"
                onClick={() => setIsPickerOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 border-b border-slate-100 grid grid-cols-1 sm:grid-cols-12 gap-3 shrink-0 relative z-20">
              <div className="sm:col-span-7 relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tìm mã xe, tên hoặc loại xe"
                  className="w-full h-10 pl-10 pr-3.5 rounded-lg border-0 bg-slate-100/80 hover:bg-slate-100 focus:bg-slate-100 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none transition"
                />
              </div>
              <div className="sm:col-span-5">
                <CustomSelect
                  value={capacityFilter}
                  options={CAPACITY_FILTER_OPTIONS}
                  placeholder="Lọc theo tải trọng"
                  onChange={(val) => setCapacityFilter(val)}
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
              {filteredCatalog.length === 0 ? (
                <div className="py-10 text-center text-sm text-slate-400">
                  Không tìm thấy phương tiện phù hợp
                </div>
              ) : (
                filteredCatalog.map((mv) => {
                  const modeMeta = getModeBadge(mv);
                  const capLines = formatVehicleCapacitySummary(mv);
                  const countInFleet = vehicles.filter(
                    (v) => v.code === mv.code || v.code.startsWith(`${mv.code}-`),
                  ).length;

                  return (
                    <div
                      key={mv.code}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl border border-slate-200 hover:border-slate-300 transition"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-xs font-semibold text-emerald-700">
                            {mv.code}
                          </span>
                          <span className="text-sm font-medium text-slate-900">{mv.name}</span>
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 text-[11px] font-medium text-slate-600">
                            {modeMeta.shortLabel}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-500 tabular-nums">
                          {capLines.map((line, i) => (
                            <span key={i}>{line}</span>
                          ))}
                          <span className="font-medium text-emerald-700">
                            {mv.costPerKm.toLocaleString('vi-VN')} ₫/km
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                        {countInFleet > 0 && (
                          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-50 text-emerald-700 text-xs font-medium">
                            <Check className="w-3.5 h-3.5" />
                            <span>{countInFleet}</span>
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => handleAddVehicleFromMaster(mv)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium transition whitespace-nowrap cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Thêm</span>
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="px-5 py-3.5 border-t border-slate-100 bg-slate-50/60 flex items-center justify-between shrink-0">
              <span className="text-xs text-slate-600">
                Đã chọn <strong className="font-semibold text-slate-900">{vehicles.length}</strong> xe
              </span>
              <button
                type="button"
                onClick={() => setIsPickerOpen(false)}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[13px] font-medium transition cursor-pointer"
              >
                Xong
              </button>
            </div>
          </div>
        </div>,
        document.body,
      )
    : null;

  return (
    <section className="pt-6 border-t border-slate-100 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
            Đội xe vận tải
          </h3>
          {vehicles.length > 0 && (
            <span className="text-xs text-slate-400 tabular-nums">({vehicles.length})</span>
          )}
        </div>

        <button
          type="button"
          onClick={openPicker}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[13px] font-medium transition whitespace-nowrap cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Thêm phương tiện</span>
        </button>
      </div>

      {vehicles.length === 0 ? (
        <div className="py-10 px-4 text-center rounded-xl bg-slate-50/70 border border-dashed border-slate-200">
          <Truck className="w-8 h-8 text-slate-300 mx-auto mb-2" />
          <p className="text-sm font-medium text-slate-700">Chưa có phương tiện nào</p>
          <button
            type="button"
            onClick={openPicker}
            className="mt-3.5 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[13px] font-medium transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Thêm phương tiện</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {vehicles.map((v, idx) => {
            const capLines = formatVehicleCapacitySummary(v);
            return (
              <div
                key={`${v.code}-${idx}`}
                className="p-4 rounded-xl border border-slate-200/90 bg-white flex flex-col justify-between gap-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-emerald-700">
                        {v.code}
                      </span>
                      <span className="text-[11px] px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 font-medium">
                        {v.type}
                      </span>
                    </div>
                    {v.name && (
                      <div className="text-sm font-medium text-slate-900 mt-1 truncate">
                        {v.name}
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleRemoveVehicle(idx)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition shrink-0 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-1 text-xs text-slate-500 pt-2 border-t border-slate-100 tabular-nums">
                  {capLines.map((line, i) => (
                    <div key={i}>{line}</div>
                  ))}
                  <div className="font-medium text-emerald-700">
                    {v.costPerKm.toLocaleString('vi-VN')} ₫/km
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {pickerModal}
    </section>
  );
};

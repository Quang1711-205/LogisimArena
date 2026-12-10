import { VehicleCapacityMode, VehicleConfig } from '../types/simulation';

export type MasterVehicle = VehicleConfig & {
  name: string;
  capacityMode: VehicleCapacityMode;
  maxCartons: number;
  description: string;
};

export const MASTER_VEHICLES_STORAGE_KEY = 'logisim_master_vehicles_v1';

export const VEHICLE_CAPACITY_MODE_OPTIONS: {
  value: VehicleCapacityMode;
  label: string;
  shortLabel: string;
  badgeClass: string;
}[] = [
  {
    value: 'CARTON',
    label: 'Theo Thùng (Số lượng thùng)',
    shortLabel: 'Theo Thùng',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  {
    value: 'VOLUME',
    label: 'Theo Thể tích (Lít)',
    shortLabel: 'Theo Lít',
    badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',
  },
  {
    value: 'WEIGHT',
    label: 'Theo Trọng lượng (kg)',
    shortLabel: 'Theo kg',
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  },
  {
    value: 'CARTON_WEIGHT',
    label: 'Kết hợp Thùng & Trọng lượng (kg)',
    shortLabel: 'Thùng + kg',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  {
    value: 'WEIGHT_VOLUME',
    label: 'Kết hợp Trọng lượng (kg) & Thể tích (Lít)',
    shortLabel: 'kg + Lít',
    badgeClass: 'bg-purple-50 text-purple-700 border-purple-200',
  },
];

export const VEHICLE_TYPE_OPTIONS = [
  { value: 'MOTORBIKE', label: 'Xe máy giao hàng (Motorbike)' },
  { value: 'VAN', label: 'Xe tải Van (Van)' },
  { value: 'TRUCK_LIGHT', label: 'Xe tải nhẹ (1 - 2.5 tấn)' },
  { value: 'TRUCK_MEDIUM', label: 'Xe tải trung (3.5 - 5 tấn)' },
  { value: 'REEFER', label: 'Xe tải lạnh (Reefer)' },
  { value: 'TANKER', label: 'Xe chuyên dụng chất lỏng / Thể tích' },
];

export const DEFAULT_MASTER_VEHICLES: MasterVehicle[] = [
  {
    code: 'VH01',
    name: 'Xe máy giao hàng nhanh #1',
    type: 'MOTORBIKE',
    capacityMode: 'WEIGHT_VOLUME',
    maxWeightKg: 50,
    maxVolumeL: 120,
    maxCartons: 6,
    costPerKm: 3000,
    description: 'Phù hợp đơn hàng hỏa tốc nội thành, kích thước nhỏ gọn.',
  },
  {
    code: 'VH02',
    name: 'Xe máy giao hàng nhanh #2',
    type: 'MOTORBIKE',
    capacityMode: 'CARTON',
    maxWeightKg: 0,
    maxVolumeL: 0,
    maxCartons: 8,
    costPerKm: 3000,
    description: 'Xe máy gắn thùng hàng tiêu chuẩn chở tối đa 8 thùng nhỏ.',
  },
  {
    code: 'VH03',
    name: 'Xe tải Van 800kg',
    type: 'VAN',
    capacityMode: 'WEIGHT_VOLUME',
    maxWeightKg: 800,
    maxVolumeL: 3000,
    maxCartons: 40,
    costPerKm: 12000,
    description: 'Di chuyển linh hoạt trong nội thành giờ cấm tải.',
  },
  {
    code: 'VH-CARTON-01',
    name: 'Xe tải thùng kín 1.5 tấn (Theo Thùng)',
    type: 'TRUCK_LIGHT',
    capacityMode: 'CARTON',
    maxWeightKg: 0,
    maxVolumeL: 0,
    maxCartons: 120,
    costPerKm: 16000,
    description: 'Chuyên chở hàng đóng thùng carton đồng nhất (FMCG, dược phẩm).',
  },
  {
    code: 'VH-COMBO-01',
    name: 'Xe tải 2.5 tấn (Kết hợp Thùng & kg)',
    type: 'TRUCK_LIGHT',
    capacityMode: 'CARTON_WEIGHT',
    maxWeightKg: 2500,
    maxVolumeL: 0,
    maxCartons: 180,
    costPerKm: 20000,
    description: 'Kiểm soát đồng thời cả số lượng thùng xếp pallet và tải trọng tối đa.',
  },
  {
    code: 'VH-WEIGHT-01',
    name: 'Xe tải nặng 5 tấn (Theo Trọng lượng)',
    type: 'TRUCK_MEDIUM',
    capacityMode: 'WEIGHT',
    maxWeightKg: 5000,
    maxVolumeL: 0,
    maxCartons: 0,
    costPerKm: 28000,
    description: 'Chuyên chở hàng công nghiệp, nguyên vật liệu nặng tính theo kg.',
  },
  {
    code: 'VH-VOL-01',
    name: 'Xe chuyên chở dung tích lớn (Theo Lít)',
    type: 'TANKER',
    capacityMode: 'VOLUME',
    maxWeightKg: 0,
    maxVolumeL: 8000,
    maxCartons: 0,
    costPerKm: 24000,
    description: 'Chở hàng hóa chất, dung dịch hoặc hàng cồng kềnh tính theo thể tích Lít.',
  },
  {
    code: 'VH-REEFER-01',
    name: 'Xe tải lạnh bảo quản 2 tấn',
    type: 'REEFER',
    capacityMode: 'CARTON_WEIGHT',
    maxWeightKg: 2000,
    maxVolumeL: 0,
    maxCartons: 140,
    costPerKm: 26000,
    description: 'Giữ nhiệt độ 2°C - 8°C cho hàng lạnh, thực phẩm tươi sống & dược phẩm.',
  },
];

export function loadMasterVehicles(): MasterVehicle[] {
  try {
    const raw = localStorage.getItem(MASTER_VEHICLES_STORAGE_KEY);
    if (!raw) return DEFAULT_MASTER_VEHICLES;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
    }
    return DEFAULT_MASTER_VEHICLES;
  } catch {
    return DEFAULT_MASTER_VEHICLES;
  }
}

export function saveMasterVehicles(vehicles: MasterVehicle[]): void {
  try {
    localStorage.setItem(MASTER_VEHICLES_STORAGE_KEY, JSON.stringify(vehicles));
  } catch (err) {
    console.error('Không thể lưu danh mục phương tiện vào localStorage:', err);
  }
}

export function inferCapacityMode(v: VehicleConfig): VehicleCapacityMode {
  if (v.capacityMode) return v.capacityMode;
  const hasCartons = (v.maxCartons ?? 0) > 0;
  const hasWeight = v.maxWeightKg > 0;
  const hasVolume = v.maxVolumeL > 0;
  if (hasCartons && hasWeight) return 'CARTON_WEIGHT';
  if (hasWeight && hasVolume) return 'WEIGHT_VOLUME';
  if (hasCartons) return 'CARTON';
  if (hasVolume) return 'VOLUME';
  return 'WEIGHT';
}

export function formatVehicleCapacitySummary(v: VehicleConfig): string[] {
  const mode = inferCapacityMode(v);
  const lines: string[] = [];
  if (mode === 'CARTON' || mode === 'CARTON_WEIGHT') {
    lines.push(`Sức chứa thùng: ${(v.maxCartons ?? 0).toLocaleString('vi-VN')} thùng`);
  }
  if (mode === 'WEIGHT' || mode === 'CARTON_WEIGHT' || mode === 'WEIGHT_VOLUME') {
    lines.push(`Tải trọng tối đa: ${v.maxWeightKg.toLocaleString('vi-VN')} kg`);
  }
  if (mode === 'VOLUME' || mode === 'WEIGHT_VOLUME') {
    lines.push(`Thể tích thùng xe: ${v.maxVolumeL.toLocaleString('vi-VN')} L`);
  }
  return lines;
}


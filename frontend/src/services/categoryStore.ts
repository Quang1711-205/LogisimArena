import { StorageCondition, UnitMeasureType } from '../types/simulation';

export interface ProductCategoryRule {
  code: string;
  name: string;
  allowedUnits: UnitMeasureType[];
  defaultUnit: UnitMeasureType;
  storageCondition: StorageCondition;
  defaultShelfLifeDays: number;
  description: string;
}

export interface UnitGroupOption {
  groupName: string;
  units: { code: UnitMeasureType; label: string }[];
}

export const UNIT_GROUPS: UnitGroupOption[] = [
  {
    groupName: 'Đơn vị đếm số lượng (Vật phẩm)',
    units: [
      { code: 'PIECE', label: 'Chiếc' },
      { code: 'CAI', label: 'Cái' },
      { code: 'SET', label: 'Bộ' },
      { code: 'EA', label: 'EA (Each)' },
      { code: 'PCS', label: 'PCS (Pieces)' },
    ],
  },
  {
    groupName: 'Đơn vị đóng gói / Quy cách',
    units: [
      { code: 'CARTON', label: 'Thùng' },
      { code: 'BOX', label: 'Hộp' },
      { code: 'PACK', label: 'Gói' },
      { code: 'BLISTER', label: 'Lốc' },
      { code: 'BAG', label: 'Bao' },
      { code: 'TUBE', label: 'Tuýp' },
      { code: 'BOTTLE', label: 'Chai / Lọ' },
      { code: 'PALLET', label: 'Pallet' },
    ],
  },
  {
    groupName: 'Đơn vị đo lường vật lý / Khối lượng',
    units: [
      { code: 'KG', label: 'Kg' },
      { code: 'GRAM', label: 'Gram (g)' },
      { code: 'TON', label: 'Tấn' },
      { code: 'LITER', label: 'Lít' },
      { code: 'M', label: 'Mét (m)' },
      { code: 'M2', label: 'Mét vuông (m²)' },
      { code: 'M3', label: 'Mét khối (m³)' },
    ],
  },
  {
    groupName: 'Đơn vị thời gian / Dịch vụ',
    units: [
      { code: 'SERVICE_TIME', label: 'Lần' },
      { code: 'SERVICE_HOUR', label: 'Giờ' },
      { code: 'SERVICE_DAY', label: 'Ngày' },
      { code: 'SERVICE_MONTH', label: 'Tháng' },
    ],
  },
];

export const UNIT_LABELS: Record<string, string> = UNIT_GROUPS.reduce(
  (acc, g) => {
    g.units.forEach((u) => {
      acc[u.code] = u.label;
    });
    return acc;
  },
  {} as Record<string, string>,
);

export function getUnitLabel(unit?: string): string {
  if (!unit) return 'Thùng';
  return UNIT_LABELS[unit] || unit;
}

export type UnitMeasureKind = 'COUNT' | 'WEIGHT' | 'VOLUME' | 'DIMENSION';

export function getUnitMeasureKind(unit?: string): UnitMeasureKind {
  if (unit === 'KG' || unit === 'GRAM' || unit === 'TON') return 'WEIGHT';
  if (unit === 'LITER' || unit === 'M3') return 'VOLUME';
  if (unit === 'M' || unit === 'M2') return 'DIMENSION';
  return 'COUNT';
}

export const STORAGE_CONDITION_LABELS: Record<StorageCondition, string> = {
  NORMAL: 'Khô ráo (Nhiệt độ thường)',
  COOL: 'Kho mát (15–20°C)',
  COLD: 'Chuỗi lạnh (2–8°C)',
};

export const DEFAULT_CATEGORIES: ProductCategoryRule[] = [
  {
    code: 'ELECTRONICS',
    name: 'Điện tử & Công nghệ',
    allowedUnits: ['PIECE', 'CAI', 'SET', 'BOX', 'CARTON', 'EA', 'PCS'],
    defaultUnit: 'PIECE',
    storageCondition: 'NORMAL',
    defaultShelfLifeDays: 365,
    description: 'Đếm theo Chiếc, Cái, Bộ, EA/PCS hoặc đóng Hộp/Thùng.',
  },
  {
    code: 'APPLIANCES',
    name: 'Gia dụng thông minh',
    allowedUnits: ['CARTON', 'PIECE', 'CAI', 'SET', 'BOX', 'KG'],
    defaultUnit: 'CARTON',
    storageCondition: 'NORMAL',
    defaultShelfLifeDays: 730,
    description: 'Đóng gói theo Thùng, Bộ, Chiếc hoặc tính Kg cho thiết bị nặng.',
  },
  {
    code: 'FMCG',
    name: 'Tiêu dùng nhanh (FMCG)',
    allowedUnits: ['CARTON', 'BOX', 'PACK', 'BLISTER', 'BAG', 'BOTTLE', 'KG', 'GRAM', 'LITER'],
    defaultUnit: 'CARTON',
    storageCondition: 'NORMAL',
    defaultShelfLifeDays: 180,
    description: 'Đa dạng quy cách đóng gói (Thùng, Hộp, Gói, Lốc, Bao, Chai) hoặc Kg/Gram/Lít.',
  },
  {
    code: 'PHARMA_COLD',
    name: 'Dược phẩm & Chuỗi lạnh',
    allowedUnits: ['BOX', 'TUBE', 'BOTTLE', 'PACK', 'CARTON', 'GRAM', 'LITER'],
    defaultUnit: 'BOX',
    storageCondition: 'COLD',
    defaultShelfLifeDays: 90,
    description: 'Bắt buộc bảo quản Chuỗi lạnh (2–8°C) & kiểm soát hạn dùng FEFO.',
  },
  {
    code: 'LIFESTYLE',
    name: 'Đời sống & Thể thao',
    allowedUnits: ['PIECE', 'SET', 'CARTON', 'PACK', 'KG', 'M', 'M2'],
    defaultUnit: 'PIECE',
    storageCondition: 'NORMAL',
    defaultShelfLifeDays: 365,
    description: 'Tính theo Chiếc, Bộ, Thùng, hoặc Kg/Mét/m² tùy loại dụng cụ.',
  },
];

const STORAGE_KEY = 'logisim_product_categories_v2';

export function getCategories(): ProductCategoryRule[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch {
    // ignore parse errors
  }
  const initial = JSON.parse(JSON.stringify(DEFAULT_CATEGORIES)) as ProductCategoryRule[];
  localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
  return initial;
}

export function saveCategories(categories: ProductCategoryRule[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(categories));
}

export function createCategory(cat: ProductCategoryRule): ProductCategoryRule[] {
  const list = getCategories();
  const exists = list.some((c) => c.code.toUpperCase() === cat.code.toUpperCase());
  if (exists) {
    throw new Error(`Mã danh mục "${cat.code}" đã tồn tại`);
  }
  const next = [cat, ...list];
  saveCategories(next);
  return next;
}

export function updateCategory(originalCode: string, updated: ProductCategoryRule): ProductCategoryRule[] {
  const list = getCategories();
  const next = list.map((c) => (c.code === originalCode ? updated : c));
  saveCategories(next);
  return next;
}

export function deleteCategory(code: string): ProductCategoryRule[] {
  const list = getCategories();
  const next = list.filter((c) => c.code !== code);
  saveCategories(next);
  return next;
}

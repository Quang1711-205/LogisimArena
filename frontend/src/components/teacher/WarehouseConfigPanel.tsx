import React, { useState } from 'react';
import { CustomSelect, SelectOption } from '../ui/CustomSelect';
import { Warehouse3DPreviewModal } from './Warehouse3DPreviewModal';
import {
  StorageStrategy,
  ZoneConfig,
  CapacityUnitType,
  CategoryStorageRules,
  StorageLocationConfig,
} from '../../types/simulation';

interface WarehouseConfigPanelProps {
  warehouseRows: number;
  setWarehouseRows: (v: number) => void;
  warehouseCols: number;
  setWarehouseCols: (v: number) => void;
  warehouseTiers: number;
  setWarehouseTiers: (v: number) => void;
  conveyorCount?: number;
  setConveyorCount?: (v: number) => void;
  locationCapacity?: number;
  setLocationCapacity?: (v: number) => void;
  capacityUnit?: CapacityUnitType;
  setCapacityUnit?: (v: CapacityUnitType) => void;
  storageStrategy?: StorageStrategy;
  setStorageStrategy?: (v: StorageStrategy) => void;
  categoryStorageRules?: CategoryStorageRules;
  setCategoryStorageRules?: (v: CategoryStorageRules) => void;
  zones: ZoneConfig[];
  setZones: (v: ZoneConfig[]) => void;
  locationConfigs?: Record<string, StorageLocationConfig>;
  setLocationConfigs?: (v: Record<string, StorageLocationConfig>) => void;
  onOpen3DPreview?: () => void;
}

const TIER_OPTIONS: SelectOption<number>[] = [
  { value: 1, label: '1 tầng' },
  { value: 2, label: '2 tầng' },
  { value: 3, label: '3 tầng' },
];

const CONVEYOR_OPTIONS: SelectOption<number>[] = [
  { value: 1, label: '1 băng chuyền' },
  { value: 2, label: '2 băng chuyền' },
  { value: 3, label: '3 băng chuyền' },
];

const ZONE_BOUNDS: Record<
  'RECEIVING' | 'DISPATCH' | 'RETURNS',
  { min: number; max: number; defaultCap: number; title: string; label: string; desc: string }
> = {
  RECEIVING: {
    min: 6,
    max: 18,
    defaultCap: 18,
    title: 'Bãi tiếp nhận',
    label: 'Khu Tiếp Nhận',
    desc: 'Bãi nhập BN',
  },
  DISPATCH: {
    min: 6,
    max: 36,
    defaultCap: 36,
    title: 'Bãi xuất hàng',
    label: 'Khu Xuất Hàng',
    desc: 'Bãi xuất TK',
  },
  RETURNS: {
    min: 3,
    max: 12,
    defaultCap: 6,
    title: 'Khu trả hàng lỗi',
    label: 'Khu Trả Hàng Lỗi',
    desc: 'Cổng RTV',
  },
};

const INPUT_CLASS =
  'w-full h-10 rounded-lg border-0 bg-slate-100/80 hover:bg-slate-100 focus:bg-slate-100 px-3.5 text-sm font-normal text-slate-800 transition focus:outline-none';

const LABEL_CLASS = 'block ui-label text-slate-700 mb-1.5';

export const WarehouseConfigPanel: React.FC<WarehouseConfigPanelProps> = ({
  warehouseRows,
  setWarehouseRows,
  warehouseCols,
  setWarehouseCols,
  warehouseTiers,
  setWarehouseTiers,
  conveyorCount = 2,
  setConveyorCount,
  zones,
  setZones,
}) => {
  const [zoneDrafts, setZoneDrafts] = useState<Record<string, string>>({});
  const [show3DPreview, setShow3DPreview] = useState(false);

  const totalSlots = warehouseRows * warehouseCols * warehouseTiers;

  const getClampedZoneCap = (type: 'RECEIVING' | 'DISPATCH' | 'RETURNS') => {
    const b = ZONE_BOUNDS[type];
    const found = zones.find((z) => z.type === type);
    const raw = found ? Number(found.capacity) : b.defaultCap;
    return Math.max(b.min, Math.min(b.max, Math.round(raw || b.defaultCap)));
  };

  const receivingCap = getClampedZoneCap('RECEIVING');
  const dispatchCap = getClampedZoneCap('DISPATCH');
  const returnsCap = getClampedZoneCap('RETURNS');
  const totalBufferCap = receivingCap + dispatchCap + returnsCap;

  const updateZoneCap = (type: 'RECEIVING' | 'DISPATCH' | 'RETURNS', rawVal: number) => {
    const b = ZONE_BOUNDS[type];
    const clamped = Math.max(b.min, Math.min(b.max, Math.round(rawVal || b.min)));
    const existingPacking = zones.find((z) => z.type === 'PACKING');
    const nextList: ZoneConfig[] = [
      {
        type: 'RECEIVING',
        name: ZONE_BOUNDS.RECEIVING.label,
        capacity: type === 'RECEIVING' ? clamped : receivingCap,
        description: ZONE_BOUNDS.RECEIVING.desc,
      },
      {
        type: 'STORAGE',
        name: `Khu Lưu Kho (R01 - R0${warehouseRows})`,
        capacity: totalSlots,
        description: `${totalSlots} ô kệ`,
      },
      {
        type: 'PACKING',
        name: existingPacking?.name || 'Khu KCS & Đóng Gói',
        capacity: existingPacking?.capacity || 12,
        description: existingPacking?.description || 'Băng chuyền KCS',
      },
      {
        type: 'DISPATCH',
        name: ZONE_BOUNDS.DISPATCH.label,
        capacity: type === 'DISPATCH' ? clamped : dispatchCap,
        description: ZONE_BOUNDS.DISPATCH.desc,
      },
      {
        type: 'RETURNS',
        name: ZONE_BOUNDS.RETURNS.label,
        capacity: type === 'RETURNS' ? clamped : returnsCap,
        description: ZONE_BOUNDS.RETURNS.desc,
      },
    ];
    setZones(nextList);
  };

  const editableZones: Array<{
    type: 'RECEIVING' | 'DISPATCH' | 'RETURNS';
    title: string;
    codeRange: string;
    capacity: number;
    min: number;
    max: number;
  }> = [
    {
      type: 'RECEIVING',
      title: ZONE_BOUNDS.RECEIVING.title,
      codeRange: `BN-01..BN-${String(receivingCap).padStart(2, '0')}`,
      capacity: receivingCap,
      min: ZONE_BOUNDS.RECEIVING.min,
      max: ZONE_BOUNDS.RECEIVING.max,
    },
    {
      type: 'DISPATCH',
      title: ZONE_BOUNDS.DISPATCH.title,
      codeRange: `TK01..TK${String(dispatchCap).padStart(2, '0')}`,
      capacity: dispatchCap,
      min: ZONE_BOUNDS.DISPATCH.min,
      max: ZONE_BOUNDS.DISPATCH.max,
    },
    {
      type: 'RETURNS',
      title: ZONE_BOUNDS.RETURNS.title,
      codeRange: `RT-01..RT-${String(returnsCap).padStart(2, '0')}`,
      capacity: returnsCap,
      min: ZONE_BOUNDS.RETURNS.min,
      max: ZONE_BOUNDS.RETURNS.max,
    },
  ];

  return (
    <div className="space-y-7">
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
            Cấu trúc kệ lưu trữ
          </h3>
          <span className="text-xs font-medium text-emerald-700 tabular-nums">
            {totalSlots} ô kệ · 1 thùng/ô
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-x-6 gap-y-5">
          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label htmlFor="wh-rows" className="ui-label text-slate-700">
                Số dãy kệ
              </label>
              <span className="text-[11px] text-slate-400">2–6 dãy</span>
            </div>
            <div className="relative">
              <input
                id="wh-rows"
                type="number"
                min={2}
                max={6}
                value={warehouseRows}
                onChange={(e) => setWarehouseRows(Math.max(2, Math.min(6, Number(e.target.value) || 2)))}
                className={`${INPUT_CLASS} pr-14`}
              />
              <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-slate-400">
                dãy
              </span>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label htmlFor="wh-cols" className="ui-label text-slate-700">
                Số khoang mỗi dãy
              </label>
              <span className="text-[11px] text-slate-400">3–8 khoang</span>
            </div>
            <div className="relative">
              <input
                id="wh-cols"
                type="number"
                min={3}
                max={8}
                value={warehouseCols}
                onChange={(e) => setWarehouseCols(Math.max(3, Math.min(8, Number(e.target.value) || 3)))}
                className={`${INPUT_CLASS} pr-16`}
              />
              <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-slate-400">
                khoang
              </span>
            </div>
          </div>

          <div>
            <label htmlFor="wh-tiers" className={LABEL_CLASS}>
              Số tầng kệ
            </label>
            <CustomSelect
              id="wh-tiers"
              value={warehouseTiers}
              options={TIER_OPTIONS}
              placeholder="Chọn số tầng"
              onChange={(val) => setWarehouseTiers(val)}
            />
          </div>
        </div>
      </section>

      <section className="pt-6 border-t border-slate-100 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
            Khu vực tác nghiệp &amp; băng chuyền
          </h3>
          <span className="text-xs font-medium text-slate-500 tabular-nums">
            Tổng bãi đệm: {totalBufferCap} ô
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-5">
          {editableZones.map((z) => (
            <div key={z.type}>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label htmlFor={`zone-${z.type}`} className="ui-label text-slate-700">
                  {z.title}
                </label>
                <span className="text-[11px] text-slate-400 font-mono">{z.codeRange}</span>
              </div>

              <div className="relative">
                <input
                  id={`zone-${z.type}`}
                  type="number"
                  min={z.min}
                  max={z.max}
                  step={1}
                  value={zoneDrafts[z.type] !== undefined ? zoneDrafts[z.type] : String(z.capacity)}
                  onChange={(e) => {
                    const rawStr = e.target.value;
                    setZoneDrafts((prev) => ({ ...prev, [z.type]: rawStr }));
                    const parsed = Number(rawStr);
                    if (
                      rawStr.trim() !== '' &&
                      !Number.isNaN(parsed) &&
                      parsed >= z.min &&
                      parsed <= z.max
                    ) {
                      updateZoneCap(z.type, parsed);
                    }
                  }}
                  onBlur={() => {
                    const rawStr = zoneDrafts[z.type];
                    if (rawStr !== undefined) {
                      const parsed = Number(rawStr);
                      updateZoneCap(z.type, Number.isNaN(parsed) ? z.capacity : parsed);
                      setZoneDrafts((prev) => {
                        const next = { ...prev };
                        delete next[z.type];
                        return next;
                      });
                    }
                  }}
                  className={`${INPUT_CLASS} pr-16`}
                />
                <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-slate-400">
                  ô ({z.min}–{z.max})
                </span>
              </div>
            </div>
          ))}

          {setConveyorCount && (
            <div>
              <label htmlFor="wh-conveyors" className={LABEL_CLASS}>
                Băng chuyền KCS
              </label>
              <CustomSelect
                id="wh-conveyors"
                value={conveyorCount}
                options={CONVEYOR_OPTIONS}
                placeholder="Chọn số băng chuyền"
                onChange={(val) => setConveyorCount(val)}
              />
            </div>
          )}
        </div>
      </section>

      <Warehouse3DPreviewModal
        open={show3DPreview}
        onClose={() => setShow3DPreview(false)}
        warehouseRows={warehouseRows}
        warehouseCols={warehouseCols}
        warehouseTiers={warehouseTiers}
        conveyorCount={conveyorCount}
        inboundCapacity={receivingCap}
        outboundCapacity={dispatchCap}
        returnsCapacity={returnsCap}
      />
    </div>
  );
};

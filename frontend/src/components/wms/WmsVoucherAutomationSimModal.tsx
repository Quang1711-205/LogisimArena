import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  Bot,
  Box,
  CheckCircle2,
  Cpu,
  Layers,
  MapPin,
  PanelRightClose,
  PanelRightOpen,
  RotateCcw,
  ShieldCheck,
  Truck,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { WmsBinLocation, WmsRackConfig, makeBinCode } from './WmsWarehouseRackSim';
import { WmsAutoWarehouse3DCanvas } from './WmsAutoWarehouse3DCanvas';

interface SimVoucherLine {
  productId: string;
  productCode: string;
  productName: string;
  unitName: string;
  quantity: number;
  cartonCount?: number;
  unitPrice: number;
}

export interface AutomationSimVoucher {
  id: string;
  kind: 'INBOUND' | 'OUTBOUND';
  voucherNo: string;
  date: string;
  partnerName: string;
  warehouseId: string;
  status: 'COMPLETED' | 'DRAFT';
  lines: SimVoucherLine[];
  totalAmount: number;
}

interface SimWarehouse {
  id: string;
  code: string;
  name: string;
  capacityUnits: number;
}

interface SimProduct {
  id: string;
  code: string;
  name: string;
  itemType: string;
  unitId?: string;
  warehouseId?: string;
  currentQty: number;
}

interface SimStaff {
  id: string;
  fullName: string;
  position: string;
  assignedWarehouse: string;
}

interface WmsVoucherAutomationSimModalProps {
  voucher: AutomationSimVoucher;
  warehouse: SimWarehouse | undefined;
  racks: WmsRackConfig[];
  products: SimProduct[];
  binLocations: WmsBinLocation[];
  staffList: SimStaff[];
  getUnitName?: (unitId: string) => string;
  getWarehouseProductStock: (warehouseId: string, productId: string) => number;
  onApproveFromSim: (voucherId: string) => Promise<void> | void;
  onClose: () => void;
}

export function isWholeCartonUnit(unitName: string): boolean {
  const lower = (unitName || '').trim().toLowerCase();
  return (
    lower.includes('thùng') ||
    lower.includes('kiện') ||
    lower.includes('pallet') ||
    lower.includes('bao')
  );
}

export function computeDefaultCartonCount(unitName: string, quantity: number): number {
  const qty = Math.max(1, Number(quantity || 1));
  const unitsPerCarton = isWholeCartonUnit(unitName) ? 1 : 10;
  return Math.max(1, Math.ceil(qty / unitsPerCarton));
}

export function computeCartonPacking(
  unitName: string,
  quantity: number,
  explicitCartonCount?: number
) {
  const qty = Math.max(1, Number(quantity || 1));
  const normUnit = (unitName || 'ĐVT').trim();
  const isCartonUnit = isWholeCartonUnit(normUnit);
  const unitsPerCarton = isCartonUnit ? 1 : 10;
  const defaultCartons = Math.max(1, Math.ceil(qty / unitsPerCarton));
  const hasCustomOverride =
    explicitCartonCount !== undefined &&
    explicitCartonCount !== null &&
    Number(explicitCartonCount) >= 1 &&
    Math.round(Number(explicitCartonCount)) !== defaultCartons;
  const rawCartons =
    explicitCartonCount !== undefined &&
    explicitCartonCount !== null &&
    Number(explicitCartonCount) >= 1
      ? Math.round(Number(explicitCartonCount))
      : defaultCartons;

  const fullCartons = Math.floor(qty / unitsPerCarton);
  const remainder = qty % unitsPerCarton;

  const visualBoxes = Math.max(1, Math.min(12, rawCartons));
  let breakdownText = '';
  if (hasCustomOverride) {
    const avg = Math.round((qty / rawCartons) * 10) / 10;
    breakdownText =
      rawCartons > visualBoxes
        ? `${rawCartons} Thùng theo phiếu (gom ${visualBoxes} kiện mô phỏng • TB ${avg} ${normUnit}/thùng)`
        : `${rawCartons} Thùng theo phiếu (TB ${avg} ${normUnit}/thùng)`;
  } else if (isCartonUnit) {
    breakdownText =
      rawCartons > visualBoxes
        ? `${rawCartons} Thùng (gom ${visualBoxes} kiện pallet trên mô phỏng)`
        : `${rawCartons} Thùng (1 Thùng = 1 kiện AMR)`;
  } else if (remainder === 0) {
    breakdownText = `${rawCartons} Thùng (${rawCartons} × ${unitsPerCarton} ${normUnit}/thùng)`;
  } else if (fullCartons === 0) {
    breakdownText = `1 Thùng lẻ (${remainder} ${normUnit}, chuẩn ${unitsPerCarton} ${normUnit}/thùng)`;
  } else {
    breakdownText = `${rawCartons} Thùng (${fullCartons} thùng × ${unitsPerCarton} ${normUnit} + 1 thùng lẻ × ${remainder} ${normUnit})`;
  }

  return {
    unitsPerCarton,
    rawCartons,
    defaultCartons,
    hasCustomOverride,
    visualBoxes,
    breakdownText,
    isCartonUnit,
  };
}

export function buildBoxUnitDistribution(
  totalQty: number,
  unitName: string,
  boxCount: number
): number[] {
  const qty = Math.max(1, Math.round(Number(totalQty || 1)));
  const count = Math.max(1, Math.round(Number(boxCount || 1)));
  const unitsPerCarton = isWholeCartonUnit(unitName) ? 1 : 10;

  if (count === 1) return [qty];
  if (qty <= count * unitsPerCarton) {
    const arr: number[] = [];
    let rem = qty;
    for (let i = 0; i < count; i++) {
      const remainingSlots = count - i - 1;
      const take =
        i < count - 1
          ? Math.max(1, Math.min(unitsPerCarton, rem - remainingSlots))
          : Math.max(1, rem);
      arr.push(take);
      rem -= take;
    }
    return arr;
  }

  const base = Math.floor(qty / count);
  const extra = qty % count;
  return Array.from({ length: count }, (_, idx) => base + (idx < extra ? 1 : 0));
}

export const WmsVoucherAutomationSimModal: React.FC<WmsVoucherAutomationSimModalProps> = ({
  voucher,
  warehouse,
  racks,
  products,
  binLocations,
  staffList,
  getUnitName,
  getWarehouseProductStock,
  onApproveFromSim,
  onClose,
}) => {
  const isInbound = voucher.kind === 'INBOUND';
  const [speed, setSpeed] = useState<number>(1);
  const [cameraPreset, setCameraPreset] = useState<'all' | 'rack' | 'belt' | 'out' | 'route'>('all');
  const [cameraResetKey, setCameraResetKey] = useState<number>(0);
  const [panelOpen, setPanelOpen] = useState<boolean>(true);
  const [approving, setApproving] = useState<boolean>(false);
  const [simKey, setSimKey] = useState<number>(0);

  const [canvasMounted, setCanvasMounted] = useState<boolean>(false);
  const [sceneReady, setSceneReady] = useState<boolean>(false);
  const [loaderVisible, setLoaderVisible] = useState<boolean>(true);

  useEffect(() => {
    setCanvasMounted(false);
    setSceneReady(false);
    setLoaderVisible(true);
    let cancelled = false;
    let timerId = 0;
    const raf = requestAnimationFrame(() => {
      timerId = window.setTimeout(() => {
        if (!cancelled) setCanvasMounted(true);
      }, 120);
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      window.clearTimeout(timerId);
    };
  }, [voucher.id, simKey]);

  useEffect(() => {
    if (!sceneReady) return;
    const t = window.setTimeout(() => setLoaderVisible(false), 220);
    return () => window.clearTimeout(t);
  }, [sceneReady]);

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      window.dispatchEvent(new Event('resize'));
    });
    return () => cancelAnimationFrame(raf);
  }, [panelOpen]);

  const [liveStats, setLiveStats] = useState<{
    orderLeft: number;
    inspected: number;
    handoverCount: number;
    stagedCount: number;
    shippedCount: number;
    truckStatus: string;
    events: string[];
  }>({
    orderLeft: 0,
    inspected: 0,
    handoverCount: 0,
    stagedCount: 0,
    shippedCount: 0,
    truckStatus: 'Đang khởi động mô phỏng tự động...',
    events: [],
  });

  const whId = voucher.warehouseId;
  const whRacks = useMemo(() => racks.filter((r) => r.warehouseId === whId), [racks, whId]);
  const whBins = useMemo(
    () => binLocations.filter((b) => b.warehouseId === whId),
    [binLocations, whId]
  );

  const warehouseRows = Math.max(2, Math.min(8, whRacks.length || 3));
  const warehouseCols = Math.min(
    8,
    Math.max(3, ...whRacks.map((r) => Number(r.columns || 4)))
  );
  const warehouseTiers = Math.min(
    6,
    Math.max(2, ...whRacks.map((r) => Number(r.tiers || 3)))
  );

  const rackCodeToArenaRow = useMemo(() => {
    const map = new Map<string, number>();
    whRacks.forEach((r, idx) => map.set(r.code, idx + 1));
    return map;
  }, [whRacks]);

  const toArenaRackCode = (wmsRackCode: string, col: number) => {
    const rowNum = rackCodeToArenaRow.get(wmsRackCode) || 1;
    return `R${String(rowNum).padStart(2, '0')}-C${String(col).padStart(2, '0')}`;
  };

  const analysis = useMemo(() => {
    const totalVoucherQty = voucher.lines.reduce((s, l) => s + Number(l.quantity || 0), 0);
    const totalCartons = voucher.lines.reduce(
      (s, l) => s + computeCartonPacking(l.unitName, l.quantity, l.cartonCount).rawCartons,
      0
    );
    const maxCapacity = Number(warehouse?.capacityUnits || 5000);

    const currentWarehouseUnits = products
      .filter((p) => p.itemType !== 'SERVICE')
      .reduce((s, p) => s + getWarehouseProductStock(whId, p.id), 0);

    const remainingCapacity = Math.max(0, maxCapacity - currentWarehouseUnits);

    const allRackSlots: {
      binCode: string;
      rackCode: string;
      col: number;
      tier: number;
      arenaRackCode: string;
    }[] = [];
    whRacks.forEach((r) => {
      for (let col = 1; col <= Math.max(1, r.columns); col++) {
        for (let tier = 1; tier <= Math.max(1, r.tiers); tier++) {
          allRackSlots.push({
            binCode: makeBinCode(r.code, col, tier),
            rackCode: r.code,
            col,
            tier,
            arenaRackCode: toArenaRackCode(r.code, col),
          });
        }
      }
    });

    const existingStockItems = products
      .filter((p) => p.itemType !== 'SERVICE')
      .map((p) => {
        const stockQty =
          p.warehouseId === whId
            ? Math.max(0, Number(p.currentQty || 0))
            : getWarehouseProductStock(whId, p.id);
        const unitName = (p.unitId && getUnitName ? getUnitName(p.unitId) : '') || 'đvt';
        const packing = computeCartonPacking(unitName, Math.max(1, stockQty));
        return {
          productId: p.id,
          productCode: p.code,
          productName: p.name,
          unitName,
          stockQty,
          exactCartons: stockQty > 0 ? packing.rawCartons : 0,
          packing,
          preferredBins: whBins.filter((b) => b.productId === p.id).map((b) => b.binCode),
        };
      })
      .filter((item) => item.stockQty > 0);

    const syncedExistingUnits = existingStockItems.reduce((s, x) => s + x.stockQty, 0);
    const effectiveExistingUnits = Math.max(currentWarehouseUnits, syncedExistingUnits);
    const effectiveRemainingCapacity = Math.max(0, maxCapacity - effectiveExistingUnits);
    const totalExistingExactCartons = existingStockItems.reduce((s, x) => s + x.exactCartons, 0);

    const totalVisualSimCartons = voucher.lines.reduce(
      (s, l) => s + computeCartonPacking(l.unitName, l.quantity, l.cartonCount).visualBoxes,
      0
    );
    const maxSlotsForExisting = isInbound
      ? Math.max(existingStockItems.length, allRackSlots.length - Math.min(allRackSlots.length - existingStockItems.length, totalVisualSimCartons))
      : allRackSlots.length;

    const usedSlotCodes = new Set<string>();
    const existingBoxPlacements: Array<{
      id: string;
      productId: string;
      skuCode: string;
      skuName: string;
      unitName: string;
      unitsInBox: number;
      cartonCount: number;
      cartonOrigin: 'EXISTING' | 'SIM_OUTBOUND';
      binCode: string;
      arenaRackCode: string;
      tier: number;
    }> = [];

    const existingItemsWithBoxCounts = existingStockItems.map((item) => {
      let boxCount = item.exactCartons;
      if (totalExistingExactCartons > maxSlotsForExisting && totalExistingExactCartons > 0) {
        boxCount = Math.max(
          1,
          Math.floor((item.exactCartons / totalExistingExactCartons) * maxSlotsForExisting)
        );
      }
      return { ...item, visualExistingBoxes: boxCount };
    });

    let allocatedBoxes = existingItemsWithBoxCounts.reduce((s, x) => s + x.visualExistingBoxes, 0);
    for (const item of existingItemsWithBoxCounts) {
      while (allocatedBoxes < maxSlotsForExisting && item.visualExistingBoxes < item.exactCartons) {
        item.visualExistingBoxes++;
        allocatedBoxes++;
      }
    }

    existingItemsWithBoxCounts.forEach((item) => {
      const boxUnits = buildBoxUnitDistribution(
        item.stockQty,
        item.unitName,
        item.visualExistingBoxes
      );
      const chosenSlots: typeof allRackSlots = [];
      item.preferredBins.forEach((bCode) => {
        if (chosenSlots.length >= boxUnits.length) return;
        const found = allRackSlots.find((s) => s.binCode === bCode && !usedSlotCodes.has(s.binCode));
        if (found) {
          usedSlotCodes.add(found.binCode);
          chosenSlots.push(found);
        }
      });
      for (const sl of allRackSlots) {
        if (chosenSlots.length >= boxUnits.length) break;
        if (!usedSlotCodes.has(sl.binCode)) {
          usedSlotCodes.add(sl.binCode);
          chosenSlots.push(sl);
        }
      }
      chosenSlots.forEach((sl, bIdx) => {
        existingBoxPlacements.push({
          id: `existing-${item.productId}-${sl.binCode}`,
          productId: item.productId,
          skuCode: item.productCode,
          skuName: item.productName,
          unitName: item.unitName,
          unitsInBox: boxUnits[bIdx] || 1,
          cartonCount: 1,
          cartonOrigin: 'EXISTING',
          binCode: sl.binCode,
          arenaRackCode: sl.arenaRackCode,
          tier: sl.tier,
        });
      });
    });

    const emptySlots = allRackSlots.filter((s) => !usedSlotCodes.has(s.binCode));

    const pickingAmrCount = Math.max(1, Math.min(4, Math.ceil(totalCartons / 4)));
    const stagingAmrCount = isInbound ? 0 : Math.max(1, Math.min(3, Math.ceil(totalCartons / 6)));
    const totalAmrCount = pickingAmrCount + stagingAmrCount;

    const npcCount = isInbound
      ? Math.max(2, Math.min(5, Math.ceil(totalCartons / 3) + 1))
      : Math.max(3, Math.min(6, Math.ceil(totalCartons / 4) + 2));

    const npcAllocation = isInbound
      ? {
          inboundUnloaders: Math.max(1, npcCount - 1),
          inboundKcsRfid: 1,
          beltKcsInspectors: 0,
          beltPackers: 0,
          outboundDockWorkers: 0,
        }
      : {
          inboundUnloaders: 0,
          inboundKcsRfid: 0,
          beltKcsInspectors: 1,
          beltPackers: 1,
          outboundDockWorkers: Math.max(1, npcCount - 2),
        };

    const npcRoster = isInbound
      ? [
          {
            role: 'NV Bốc xếp Nhập (Áo xanh lam)',
            count: npcAllocation.inboundUnloaders,
            location: 'Cửa Dock Nhập & Bãi Tập Kết Nhập (Khu 3)',
            dotColor: 'bg-sky-500',
          },
          {
            role: 'NV KCS Đầu vào RFID (Áo xanh ngọc)',
            count: npcAllocation.inboundKcsRfid,
            location: 'Mép Tây Bãi Tập Kết Nhập (Khu 3)',
            dotColor: 'bg-teal-500',
          },
        ]
      : [
          {
            role: 'NV KCS Băng chuyền (Áo đỏ)',
            count: npcAllocation.beltKcsInspectors,
            location: 'Cổng quét KCS Băng tải #1 (Khu 2)',
            dotColor: 'bg-rose-500',
          },
          {
            role: 'NV Đóng gói & Bàn giao (Áo tím)',
            count: npcAllocation.beltPackers,
            location: 'Đầu ra Băng chuyền Đóng gói (Khu 2)',
            dotColor: 'bg-violet-500',
          },
          {
            role: 'NV Bốc xếp Dock Xuất (Áo xanh lá)',
            count: npcAllocation.outboundDockWorkers,
            location: 'Bãi Tập Kết Xuất & Cửa Dock Xuất (Khu 3)',
            dotColor: 'bg-emerald-500',
          },
        ];

    const availableStaff = warehouse
      ? staffList.filter((s) => s.assignedWarehouse === warehouse.name).length
      : staffList.length;
    const estMinutes = Math.max(
      4,
      Math.round(totalCartons * 1.5 + voucher.lines.length * 2)
    );

    if (isInbound) {
      const hasCapacity = totalVoucherQty <= effectiveRemainingCapacity;
      const hasEnoughRackSlots = emptySlots.length >= voucher.lines.length;

      let slotCursor = 0;
      const slottingPlan = voucher.lines.map((line) => {
        const packing = computeCartonPacking(line.unitName, line.quantity, line.cartonCount);
        const assigned: string[] = [];
        const arenaTargets: { rackCode: string; tier: number }[] = [];
        for (let i = 0; i < packing.visualBoxes && slotCursor < emptySlots.length; i++) {
          const sl = emptySlots[slotCursor];
          assigned.push(sl.binCode);
          arenaTargets.push({ rackCode: sl.arenaRackCode, tier: sl.tier });
          slotCursor++;
        }
        return {
          ...line,
          packing,
          currentWhStock: getWarehouseProductStock(whId, line.productId),
          targetBins: assigned,
          arenaTargets,
          statusOk: assigned.length > 0,
        };
      });

      return {
        totalVoucherQty,
        totalCartons,
        maxCapacity,
        currentWarehouseUnits: effectiveExistingUnits,
        remainingCapacity: effectiveRemainingCapacity,
        existingStockItems: existingItemsWithBoxCounts,
        existingBoxPlacements,
        totalExistingExactCartons,
        totalSlots: allRackSlots.length,
        emptySlotsCount: emptySlots.length,
        pickingAmrCount,
        stagingAmrCount,
        totalAmrCount,
        npcCount,
        npcAllocation,
        npcRoster,
        availableStaff,
        estMinutes,
        feasible: hasCapacity && hasEnoughRackSlots,
        hasCapacity,
        hasEnoughRackSlots,
        slottingPlan,
        pickingPlan: [] as any[],
      };
    } else {
      const pickingPlan = voucher.lines.map((line) => {
        const packing = computeCartonPacking(line.unitName, line.quantity, line.cartonCount);
        const existingItem = existingItemsWithBoxCounts.find((x) => x.productId === line.productId);
        const stockInWh = Math.max(
          getWarehouseProductStock(whId, line.productId),
          existingItem?.stockQty || 0
        );
        const shortage = Math.max(0, Number(line.quantity) - stockInWh);

        const matchingBoxes = existingBoxPlacements.filter((b) => b.productId === line.productId);
        const pickUnitDist = buildBoxUnitDistribution(
          line.quantity,
          line.unitName,
          Math.max(1, packing.visualBoxes)
        );
        const sourceBins: { binCode: string; pickQty: number; binQty: number }[] = [];
        matchingBoxes.slice(0, packing.visualBoxes).forEach((b, idx) => {
          b.cartonOrigin = 'SIM_OUTBOUND';
          const unitsPickedHere = pickUnitDist[idx] ?? b.unitsInBox;
          b.unitsInBox = unitsPickedHere;
          sourceBins.push({
            binCode: b.binCode,
            pickQty: unitsPickedHere,
            binQty: unitsPickedHere,
          });
        });

        return {
          ...line,
          packing,
          stockInWh,
          shortage,
          sourceBins,
          statusOk: shortage === 0,
        };
      });

      return {
        totalVoucherQty,
        totalCartons,
        maxCapacity,
        currentWarehouseUnits: effectiveExistingUnits,
        remainingCapacity: effectiveRemainingCapacity,
        existingStockItems: existingItemsWithBoxCounts,
        existingBoxPlacements,
        totalExistingExactCartons,
        totalSlots: allRackSlots.length,
        emptySlotsCount: emptySlots.length,
        pickingAmrCount,
        stagingAmrCount,
        totalAmrCount,
        npcCount,
        npcAllocation,
        npcRoster,
        availableStaff,
        estMinutes,
        feasible: pickingPlan.every((p) => p.statusOk),
        hasCapacity: true,
        hasEnoughRackSlots: true,
        slottingPlan: [] as any[],
        pickingPlan,
      };
    }
  }, [
    voucher,
    warehouse,
    whRacks,
    whBins,
    products,
    staffList,
    whId,
    isInbound,
    getUnitName,
    getWarehouseProductStock,
    rackCodeToArenaRow,
  ]);

  const { arenaLocations, arenaInventory, arenaSkus, wmsAutoScenario } = useMemo(() => {
    const locs: any[] = [];
    for (let r = 1; r <= warehouseRows; r++) {
      for (let c = 1; c <= warehouseCols; c++) {
        const code = `R${String(r).padStart(2, '0')}-C${String(c).padStart(2, '0')}`;
        locs.push({ id: code, code });
      }
    }

    const invs: any[] = analysis.existingBoxPlacements.map((b) => ({
      id: b.id,
      skuCode: b.skuCode,
      skuName: b.skuName,
      category: 'A',
      actualQty: b.unitsInBox,
      unitsInBox: b.unitsInBox,
      unitName: b.unitName,
      cartonCount: b.cartonCount,
      cartonOrigin: b.cartonOrigin,
      locationId: b.arenaRackCode,
      tier: Math.min(warehouseTiers, Math.max(1, b.tier)),
    }));

    if (!isInbound) {
      const usedArenaKeys = new Set(invs.map((x) => `${x.locationId}|${x.tier}`));
      analysis.pickingPlan.forEach((item) => {
        const existingTagged = invs.filter(
          (x) => x.skuCode === item.productCode && x.cartonOrigin === 'SIM_OUTBOUND'
        ).length;
        const needed = Math.max(0, item.packing.visualBoxes - existingTagged);
        const boxUnitDist = buildBoxUnitDistribution(
          item.quantity,
          item.unitName,
          Math.max(1, item.packing.visualBoxes)
        );
        let placed = 0;
        for (let r = 1; r <= warehouseRows && placed < needed; r++) {
          for (let c = 1; c <= warehouseCols && placed < needed; c++) {
            const locCode = `R${String(r).padStart(2, '0')}-C${String(c).padStart(2, '0')}`;
            for (let t = 1; t <= warehouseTiers && placed < needed; t++) {
              const key = `${locCode}|${t}`;
              if (usedArenaKeys.has(key)) continue;
              usedArenaKeys.add(key);
              const unitsHere =
                boxUnitDist[(existingTagged + placed) % boxUnitDist.length] ||
                item.packing.unitsPerCarton;
              invs.push({
                id: `pick-seed-${item.productCode}-${placed}`,
                skuCode: item.productCode,
                skuName: item.productName,
                category: 'A',
                actualQty: unitsHere,
                unitsInBox: unitsHere,
                unitName: item.unitName || 'đvt',
                cartonCount: 1,
                cartonOrigin: 'SIM_OUTBOUND',
                locationId: locCode,
                tier: t,
              });
              placed++;
            }
          }
        }
      });
    }

    const skus = products
      .filter((p) => p.itemType !== 'SERVICE')
      .map((p) => ({
        skuCode: p.code,
        skuName: p.name,
        category: 'A',
        initialStock: p.currentQty,
      }));

    const scenario = {
      mode: voucher.kind,
      voucherNo: voucher.voucherNo,
      partnerName: voucher.partnerName,
      npcAllocation: analysis.npcAllocation,
      disableStagingAmr: isInbound,
      lines: isInbound
        ? analysis.slottingPlan.map((s) => ({
            productCode: s.productCode,
            productName: s.productName,
            unitName: s.unitName || 'đvt',
            quantity: s.quantity,
            visualBoxCount: s.packing.visualBoxes,
            boxUnitQuantities: buildBoxUnitDistribution(
              s.quantity,
              s.unitName || 'đvt',
              s.packing.visualBoxes
            ),
            targetAssignments: s.arenaTargets,
          }))
        : analysis.pickingPlan.map((p) => ({
            productCode: p.productCode,
            productName: p.productName,
            unitName: p.unitName || 'đvt',
            quantity: p.quantity,
            visualBoxCount: p.packing.visualBoxes,
            boxUnitQuantities: buildBoxUnitDistribution(
              p.quantity,
              p.unitName || 'đvt',
              p.packing.visualBoxes
            ),
          })),
    };

    return {
      arenaLocations: locs,
      arenaInventory: invs,
      arenaSkus: skus,
      wmsAutoScenario: scenario,
    };
  }, [
    warehouseRows,
    warehouseCols,
    warehouseTiers,
    whBins,
    products,
    isInbound,
    analysis,
    voucher,
    rackCodeToArenaRow,
  ]);

  const handleApproveClick = async () => {
    setApproving(true);
    try {
      await onApproveFromSim(voucher.id);
      onClose();
    } finally {
      setApproving(false);
    }
  };

  const handleUpdateStats = React.useCallback((next: typeof liveStats) => {
    setLiveStats((prev) => {
      if (
        prev.events[0] === next.events[0] &&
        prev.events.length === next.events.length &&
        prev.orderLeft === next.orderLeft &&
        prev.inspected === next.inspected &&
        prev.stagedCount === next.stagedCount &&
        prev.shippedCount === next.shippedCount &&
        prev.truckStatus === next.truckStatus
      ) {
        return prev;
      }
      return next;
    });
  }, []);

  const handleSceneReady = React.useCallback(() => {
    setSceneReady(true);
  }, []);

  return createPortal(
    <div className="fixed inset-0 z-[95] bg-slate-950/75 flex flex-col">
      {loaderVisible && (
        <div
          className={`fixed inset-0 z-[120] bg-white flex flex-col items-center justify-center gap-4 transition-opacity duration-200 ${
            sceneReady ? 'opacity-0 pointer-events-none' : 'opacity-100'
          }`}
          role="status"
          aria-label="Đang tải dữ liệu"
        >
          <div className="w-12 h-12 rounded-full border-4 border-slate-200 border-t-indigo-600 animate-spin will-change-transform" />
          <span className="text-sm font-semibold text-slate-600">Đang tải dữ liệu ....</span>
        </div>
      )}

      <div className="px-4 sm:px-6 py-2.5 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 shrink-0 shadow-xs">
        <div className="flex items-center gap-3">
          <div
            className={`w-9 h-9 rounded-xl flex items-center justify-center text-white font-black ${
              isInbound ? 'bg-[#2ca01c]' : 'bg-amber-500'
            }`}
          >
            <Cpu className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              MÔ PHỎNG TỰ ĐỘNG 100% (AUTOMATION) • PHÂN HỆ QUẢN LÝ KHO
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-sm sm:text-base font-black text-slate-900">
                {isInbound ? 'Mô Phỏng Nhập Kho' : 'Mô Phỏng Xuất Kho'}:{' '}
                <span className="font-mono text-indigo-700">{voucher.voucherNo}</span>
              </h2>
              <span className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 font-bold text-[10px]">
                Chờ duyệt
              </span>
              <span className="text-xs text-slate-500 hidden sm:inline">
                • {warehouse?.name || voucher.warehouseId}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl text-xs">
            {[1, 2, 4].map((spd) => (
              <button
                key={spd}
                type="button"
                onClick={() => setSpeed(spd)}
                className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer flex items-center gap-0.5 transition ${
                  speed === spd ? 'bg-indigo-600 text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Zap className="w-3 h-3" />
                <span>×{spd}</span>
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setSimKey((k) => k + 1)}
            className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            title="Chạy lại toàn bộ mô phỏng từ đầu"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Chạy lại</span>
          </button>

          <button
            type="button"
            onClick={() => setPanelOpen((v) => !v)}
            className="px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            {panelOpen ? <PanelRightClose className="w-4 h-4" /> : <PanelRightOpen className="w-4 h-4" />}
            <span className="hidden md:inline">{panelOpen ? 'Ẩn phân tích' : 'Hiện phân tích'}</span>
          </button>

          {analysis.feasible && (
            <button
              type="button"
              disabled={approving}
              onClick={handleApproveClick}
              className="px-4 py-2 rounded-xl bg-[#2ca01c] hover:bg-[#238616] disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{approving ? 'Đang duyệt...' : 'Xác nhận & Duyệt phiếu ngay'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-rose-50 hover:text-rose-600 text-slate-600 cursor-pointer"
            title="Đóng mô phỏng"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="flex-1 min-h-0 relative flex overflow-hidden">
        <div className="flex-1 min-w-0 relative h-full bg-slate-200 overflow-hidden">
          {canvasMounted && (
            <div className="absolute inset-0">
              <WmsAutoWarehouse3DCanvas
                key={`${voucher.id}-${simKey}`}
                speed={speed}
                activeTab={1}
                manualPickMode={false}
                manualInboundMode={false}
                selectedManualSlots={[]}
                selectedManualRacks={[]}
                onSelectCargo={() => {}}
                onSelectRack={() => {}}
                onToggleManualSlot={() => {}}
                onToggleManualRack={() => {}}
                onUpdateStats={handleUpdateStats}
                cameraPreset={cameraPreset}
                cameraResetKey={cameraResetKey}
                warehouseRows={warehouseRows}
                warehouseCols={warehouseCols}
                warehouseTiers={warehouseTiers}
                conveyorCount={isInbound ? 1 : Math.max(1, analysis.npcAllocation.beltKcsInspectors)}
                inboundCapacity={18}
                outboundCapacity={18}
                returnsCapacity={12}
                pickingAmrsCount={analysis.pickingAmrCount}
                stagingAmrsCount={Math.max(1, analysis.stagingAmrCount)}
                inspectorsCount={analysis.npcAllocation.beltKcsInspectors}
                dockWorkersCount={analysis.npcAllocation.outboundDockWorkers}
                pickersCount={analysis.npcAllocation.inboundUnloaders}
                packersCount={analysis.npcAllocation.beltPackers}
                manualControlMode={false}
                backendLocations={arenaLocations}
                backendInventory={arenaInventory}
                configuredSkus={arenaSkus}
                wmsAutoScenario={wmsAutoScenario}
                onSceneReady={handleSceneReady}
              />
            </div>
          )}

          {sceneReady && (
            <div className="absolute top-3 left-3 z-20 flex flex-col gap-1.5 pointer-events-none max-w-md">
              <div className="px-3.5 py-2 rounded-xl bg-slate-900/85 backdrop-blur-xs text-white text-xs font-bold shadow-lg flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                <span className="truncate">
                  {liveStats.events?.[0] ||
                    (isInbound
                      ? `Đang tự động điều xe NCC ${voucher.partnerName} vào Cửa Dock Nhập...`
                      : `Đang tự động điều AMR lấy ${analysis.totalCartons} thùng (${voucher.voucherNo}) từ Kệ ra Băng chuyền KCS...`)}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                <span className="px-2.5 py-1 rounded-lg bg-white/90 border border-slate-200 text-slate-800 font-bold shadow-xs">
                  🤖 AMR: {analysis.totalAmrCount} xe
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-white/90 border border-slate-200 text-slate-800 font-bold shadow-xs">
                  👷 NPC: {analysis.npcCount} nhân sự
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-white/90 border border-slate-200 text-slate-800 font-bold shadow-xs">
                  📦 Phiếu: {analysis.totalCartons} thùng ({analysis.totalVoucherQty} đvt)
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                <span className="px-2.5 py-1 rounded-lg bg-white/95 border-2 border-blue-500 text-blue-900 font-bold shadow-xs inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-blue-600 shrink-0" />
                  <span>
                    Viền Xanh dương: Hàng đang tồn kho ({analysis.existingBoxPlacements.length} thùng •{' '}
                    {analysis.currentWarehouseUnits.toLocaleString('vi-VN')} đvt)
                  </span>
                </span>
                {isInbound ? (
                  <span className="px-2.5 py-1 rounded-lg bg-white/95 border-2 border-emerald-500 text-emerald-900 font-bold shadow-xs inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500 shrink-0" />
                    <span>
                      Viền Xanh lá: Thùng mô phỏng Nhập kho ({analysis.totalCartons} thùng)
                    </span>
                  </span>
                ) : (
                  <span className="px-2.5 py-1 rounded-lg bg-white/95 border-2 border-amber-500 text-amber-900 font-bold shadow-xs inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-amber-500 shrink-0" />
                    <span>
                      Viền Cam vàng: Thùng chọn mô phỏng Xuất kho ({analysis.totalCartons} thùng)
                    </span>
                  </span>
                )}
              </div>
            </div>
          )}

          {sceneReady && (
            <div className="absolute bottom-3 left-3 z-20 flex flex-wrap items-center gap-1.5 bg-white/95 backdrop-blur-md p-1.5 rounded-2xl border border-slate-200 shadow-lg text-xs">
              {[
                { id: 'all', label: 'Toàn cảnh (3 Khu)' },
                { id: 'rack', label: 'Khu 1: Kệ & SKU' },
                { id: 'belt', label: 'Khu 2: KCS & Đóng gói' },
                { id: 'out', label: 'Khu 3: Tập kết & Dock' },
                { id: 'route', label: 'Tuyến đường & Đích' },
              ].map((cam) => (
                <button
                  key={cam.id}
                  type="button"
                  onClick={() => {
                    setCameraPreset(cam.id as any);
                    setCameraResetKey((k) => k + 1);
                  }}
                  className={`px-3 py-1.5 rounded-xl font-bold cursor-pointer transition ${
                    cameraPreset === cam.id
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {cam.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {panelOpen && (
          <div className="w-[385px] xl:w-[425px] shrink-0 bg-slate-50 border-l border-slate-200 overflow-y-auto p-4 space-y-3.5">
            <div
              className={`rounded-xl border p-3.5 flex items-start gap-2.5 ${
                analysis.feasible
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                  : 'bg-rose-50 border-rose-200 text-rose-950'
              }`}
            >
              {analysis.feasible ? (
                <ShieldCheck className="w-5 h-5 text-[#2ca01c] shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              )}
              <div className="text-xs space-y-1">
                <div className="font-black text-sm">
                  {analysis.feasible
                    ? 'ĐẠT ĐIỀU KIỆN KHẢ THI — CÓ THỂ DUYỆT'
                    : isInbound
                      ? 'CẢNH BÁO: KHÔNG ĐỦ SỨC CHỨA / Ô KỆ'
                      : 'CẢNH BÁO: TỒN KHO KHÔNG ĐỦ XUẤT'}
                </div>
                <p className="opacity-85 leading-relaxed">
                  {isInbound
                    ? `Tổng nhập ${analysis.totalVoucherQty.toLocaleString('vi-VN')} đvt (${analysis.totalCartons} thùng vận chuyển) • Sức chứa còn trống: ${analysis.remainingCapacity.toLocaleString('vi-VN')} đvt.`
                    : `Tổng cần xuất ${analysis.totalVoucherQty.toLocaleString('vi-VN')} đvt (${analysis.totalCartons} thùng vận chuyển) tại ${warehouse?.code || 'kho'}.`}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="bg-white rounded-xl border border-slate-200 p-2.5">
                <div className="text-[10px] font-bold uppercase text-slate-400 flex items-center gap-1">
                  <Bot className="w-3.5 h-3.5 text-sky-600" />
                  <span>Robot AMR</span>
                </div>
                <div className="text-base font-black text-sky-700 mt-1">{analysis.totalAmrCount} xe</div>
                <div className="text-[10px] text-slate-500">
                  {isInbound
                    ? `${analysis.pickingAmrCount} AMR Kho`
                    : `${analysis.pickingAmrCount} Kho + ${analysis.stagingAmrCount} Tập kết`}
                </div>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 p-2.5">
                <div className="text-[10px] font-bold uppercase text-slate-400 flex items-center gap-1">
                  <Users className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Nhân sự NPC</span>
                </div>
                <div className="text-base font-black text-emerald-700 mt-1">{analysis.npcCount} người</div>
                <div className="text-[10px] text-slate-500">Kho có: {analysis.availableStaff}</div>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 p-2.5">
                <div className="text-[10px] font-bold uppercase text-slate-400 flex items-center gap-1">
                  <Truck className="w-3.5 h-3.5 text-amber-600" />
                  <span>Thời gian</span>
                </div>
                <div className="text-base font-black text-amber-700 mt-1">~{analysis.estMinutes}p</div>
                <div className="text-[10px] text-slate-500">Dự kiến xong</div>
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-3.5 space-y-2 text-xs">
              <div className="font-black text-slate-900 flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-emerald-600" />
                  <span>Phân Bổ Vị Trí Nhân Sự NPC</span>
                </span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 font-bold text-[10px]">
                  Đúng {analysis.npcCount} người trên 3D
                </span>
              </div>
              <div className="space-y-1.5">
                {analysis.npcRoster.map((r, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between gap-2 p-2 rounded-lg bg-slate-50 border border-slate-100"
                  >
                    <div className="flex items-start gap-2 min-w-0">
                      <span className={`w-2.5 h-2.5 rounded-full mt-1 shrink-0 ${r.dotColor}`} />
                      <div className="min-w-0">
                        <div className="font-bold text-slate-800 truncate">{r.role}</div>
                        <div className="text-[10px] text-slate-500 truncate">{r.location}</div>
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-white border border-slate-200 font-mono font-black text-slate-800 shrink-0">
                      {r.count} người
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-indigo-50/70 rounded-xl border border-indigo-200 p-3.5 space-y-1.5 text-xs">
              <div className="font-black text-indigo-950 flex items-center gap-1.5">
                <Box className="w-4 h-4 text-indigo-600" />
                <span>Quy Cách Đóng Gói &amp; Quy Đổi Thùng AMR</span>
              </div>
              <div className="text-[11px] text-indigo-900/90 leading-relaxed space-y-0.5">
                <div>
                  • <strong>Hàng bán lẻ (Chiếc / Hộp / Bộ):</strong> Chuẩn{' '}
                  <strong>1 Thùng vận chuyển (Master Carton) = 10 ĐVT</strong> (VD: 15 Chiếc → 2 Thùng: 10 + 5).
                </div>
                <div>
                  • <strong>ĐVT Thùng:</strong> <strong>1 Thùng = 1 Kiện vận chuyển (1:1)</strong> cho AMR &amp; NPC.
                </div>
              </div>
            </div>

            <div className="bg-white rounded-xl border border-blue-200 p-3.5 space-y-2.5 text-xs">
              <div className="font-black text-slate-900 flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-blue-600 shrink-0" />
                  <span>Tồn Kho Hiện Có (Tab Sản Phẩm)</span>
                </span>
                <span className="px-2 py-0.5 rounded-full bg-blue-50 border border-blue-200 text-blue-700 font-bold text-[10px]">
                  {analysis.existingStockItems.length} SP • {analysis.totalExistingExactCartons} thùng
                </span>
              </div>
              {analysis.existingStockItems.length === 0 ? (
                <div className="text-[11px] text-slate-400 italic">
                  Kho hiện chưa có tồn kho sản phẩm nào trên kệ.
                </div>
              ) : (
                <div className="space-y-1.5">
                  {analysis.existingStockItems.map((it) => (
                    <div
                      key={it.productId}
                      className="p-2 rounded-lg bg-blue-50/50 border border-blue-100 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-slate-900 truncate">
                          <span className="font-mono text-blue-700 mr-1.5">{it.productCode}</span>
                          {it.productName}
                        </div>
                        <div className="text-[10px] text-slate-500 mt-0.5">
                          Quy đổi trên kệ: <strong>{it.packing.breakdownText}</strong>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-mono font-black text-blue-800">
                          {it.stockQty.toLocaleString('vi-VN')} {it.unitName}
                        </div>
                        <div className="text-[10px] font-bold text-slate-500">
                          {it.visualExistingBoxes} thùng 3D
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              <div className="pt-1.5 border-t border-slate-100 flex flex-wrap items-center gap-2 text-[10px] text-slate-600">
                <span className="inline-flex items-center gap-1 font-bold text-blue-700">
                  <span className="w-2 h-2 rounded-xs bg-blue-600" /> Viền Xanh dương: Hàng đang có
                </span>
                <span className="inline-flex items-center gap-1 font-bold text-emerald-700">
                  <span className="w-2 h-2 rounded-xs bg-emerald-500" /> Viền Xanh lá: Mô phỏng Nhập
                </span>
                <span className="inline-flex items-center gap-1 font-bold text-amber-700">
                  <span className="w-2 h-2 rounded-xs bg-amber-500" /> Viền Cam vàng: Mô phỏng Xuất
                </span>
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-3.5 space-y-2 text-xs">
              <div className="flex items-center justify-between font-black text-slate-900">
                <span className="flex items-center gap-1.5">
                  <Layers className="w-4 h-4 text-[#2ca01c]" />
                  <span>Sức Chứa &amp; Kệ Kho</span>
                </span>
                <span className="font-mono text-slate-500">
                  {analysis.currentWarehouseUnits.toLocaleString('vi-VN')} /{' '}
                  {analysis.maxCapacity.toLocaleString('vi-VN')}
                </span>
              </div>
              <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden flex">
                <div
                  className="bg-slate-400 h-full"
                  style={{
                    width: `${Math.min(
                      100,
                      Math.round((analysis.currentWarehouseUnits / Math.max(1, analysis.maxCapacity)) * 100)
                    )}%`,
                  }}
                />
                {isInbound && (
                  <div
                    className={`h-full ${analysis.hasCapacity ? 'bg-[#2ca01c]' : 'bg-rose-500'}`}
                    style={{
                      width: `${Math.min(
                        100,
                        Math.round((analysis.totalVoucherQty / Math.max(1, analysis.maxCapacity)) * 100)
                      )}%`,
                    }}
                  />
                )}
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-500">
                <span>Ô kệ trống: <strong className="text-slate-800">{analysis.emptySlotsCount}/{analysis.totalSlots} ô</strong></span>
                <span>Trống sức chứa: <strong className="text-slate-800">{analysis.remainingCapacity.toLocaleString('vi-VN')} đvt</strong></span>
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-3.5 space-y-2 text-xs">
              <div className="font-black text-slate-900 flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-indigo-600" />
                <span>
                  {isInbound
                    ? 'Vị Trí Kệ Xếp Hàng Đề Xuất (Auto-Slotting)'
                    : 'Kiểm Tra Tồn Kho & Vị Trí Lấy (Auto-Picking)'}
                </span>
              </div>

              <div className="space-y-2 max-h-52 overflow-y-auto">
                {isInbound
                  ? analysis.slottingPlan.map((item, idx) => (
                      <div
                        key={idx}
                        className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-slate-900 truncate">
                            <span className="font-mono text-indigo-700 mr-1.5">{item.productCode}</span>
                            {item.productName}
                          </span>
                          <span className="font-mono font-black text-[#2ca01c] shrink-0">
                            +{item.quantity} {item.unitName}
                          </span>
                        </div>
                        <div className="text-[10px] font-semibold text-indigo-700">
                          📦 Quy đổi: {item.packing.breakdownText}
                        </div>
                        <div className="flex items-center justify-between text-[11px] flex-wrap gap-1">
                          <span className="text-slate-500">
                            Tồn hiện tại: <strong>{item.currentWhStock}</strong>
                          </span>
                          {item.targetBins.length > 0 ? (
                            <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-mono font-bold">
                              Xếp vào: {item.targetBins.join(', ')}
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-700 font-bold">
                              Hết ô kệ trống!
                            </span>
                          )}
                        </div>
                      </div>
                    ))
                  : analysis.pickingPlan.map((item, idx) => (
                      <div
                        key={idx}
                        className={`p-2.5 rounded-xl border space-y-1 ${
                          item.statusOk
                            ? 'bg-slate-50 border-slate-200'
                            : 'bg-rose-50 border-rose-200'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-slate-900 truncate">
                            <span className="font-mono text-indigo-700 mr-1.5">{item.productCode}</span>
                            {item.productName}
                          </span>
                          <span className="font-mono font-black text-amber-700 shrink-0">
                            Xuất: {item.quantity} {item.unitName}
                          </span>
                        </div>
                        <div className="text-[10px] font-semibold text-indigo-700">
                          📦 Quy đổi: {item.packing.breakdownText}
                        </div>
                        <div className="flex items-center justify-between text-[11px] flex-wrap gap-1">
                          <span className={item.statusOk ? 'text-slate-600' : 'text-rose-700 font-bold'}>
                            Tồn tại kho: <strong>{item.stockInWh}</strong>
                            {item.shortage > 0 ? ` (Thiếu ${item.shortage})` : ' (Đủ xuất)'}
                          </span>
                          {item.sourceBins.length > 0 ? (
                            <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-mono font-bold">
                              Lấy từ: {item.sourceBins.map((b: any) => `${b.binCode} (${b.pickQty})`).join(', ')}
                            </span>
                          ) : (
                            <span className="text-slate-400 italic">Chưa xếp trên kệ</span>
                          )}
                        </div>
                      </div>
                    ))}
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-3.5 space-y-2 text-xs">
              <div className="font-black text-slate-900">Nhật Ký Vận Hành Tự Động (Realtime)</div>
              <div className="space-y-1.5 max-h-36 overflow-y-auto">
                {(liveStats.events || []).length === 0 ? (
                  <div className="text-[11px] text-slate-400 italic">
                    Đang khởi tạo robot AMR, nhân sự NPC và tuyến xe...
                  </div>
                ) : (
                  liveStats.events.slice(0, 8).map((ev, idx) => (
                    <div
                      key={idx}
                      className="text-[11px] text-slate-700 bg-slate-50 border border-slate-100 rounded-lg px-2.5 py-1.5 leading-snug"
                    >
                      {ev}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
};

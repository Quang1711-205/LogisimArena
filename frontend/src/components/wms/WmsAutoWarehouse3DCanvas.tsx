import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RtvQueueBanner } from '../warehouse3d/RtvQueueBanner';
import { ReturnsRtvModal } from '../warehouse3d/ReturnsRtvModal';
import { BeltKcsWorkbenchModal, BeltKcsModalState, FlapDir } from '../warehouse3d/BeltKcsWorkbenchModal';

export interface CargoItemData {
  sku: string;
  name: string;
  qty: number;
  exp: Date;
  tier: number;
  rackCode: string;
  zoneIndex: number;
  status: string;
  orderId?: string | number;
}

export interface RackData {
  code: string;
  zoneIndex: number;
  items: CargoItemData[];
  emptyTiers: number[];
}

export interface StagingSlotData {
  code: string;
  index: number;
  x: number;
  z: number;
  hasCargo: boolean;
  isReserved: boolean;
}

interface Props {
  speed: number;
  activeTab: number;
  manualPickMode: boolean;
  manualInboundMode: boolean;
  selectedManualSlots: number[];
  selectedManualRacks: string[];
  onSelectCargo: (cargo: CargoItemData | null) => void;
  onSelectRack: (rack: RackData | null) => void;
  onToggleManualSlot: (slotCode: string, slotIndex: number) => void;
  onToggleManualRack: (rackCode: string) => void;
  onUpdateStats: (stats: {
    orderLeft: number;
    inspected: number;
    handoverCount: number;
    stagedCount: number;
    shippedCount: number;
    truckStatus: string;
    events: string[];
  }) => void;
  cameraPreset?: 'all' | 'rack' | 'belt' | 'out' | 'route';
  cameraResetKey?: number;
  warehouseRows?: number;
  warehouseCols?: number;
  warehouseTiers?: number;
  conveyorCount?: number;
  inboundCapacity?: number;
  outboundCapacity?: number;
  returnsCapacity?: number;
  pickingAmrsCount?: number;
  stagingAmrsCount?: number;
  amrSpeedMps?: number;
  inspectorsCount?: number;
  dockWorkersCount?: number;
  pickersCount?: number;
  packersCount?: number;
  pickingRatePerMin?: number;
  manualControlMode?: boolean;
  backendLocations?: any[];
  backendInventory?: any[];
  backendOrders?: any[];
  activePickOrderId?: string | null;
  onSelectActivePickOrder?: (orderId: string | null) => void;
  configuredSkus?: any[];
  vehicles?: any[];
  trips?: any[];
  purchaseOrders?: any[];
  teamBudget?: number;
  isSoloMode?: boolean;
  onAssignSkuToRack?: (
    skuCode: string,
    locationId: string,
    rackCode: string,
    tier: number,
    quantity?: number
  ) => Promise<void> | void;
  onAssignBatchSkusToRacks?: (
    assignments: { locationId: string; rackCode: string; tier: number; skuCode: string; quantity?: number }[]
  ) => Promise<void> | void;
  onPickFromBox?: (
    orderId: string,
    skuCode: string,
    qty: number,
    rackCode: string,
    tier?: number,
    locationId?: string,
    inventoryId?: string
  ) => Promise<void> | void;
  onInboundPurchase?: (data: {
    supplierName: string;
    leadTimeSeconds?: number;
    autoDeliver?: boolean;
    items: Array<{ skuCode: string; skuName: string; quantity: number; unitPrice: number; category?: string }>;
  }) => Promise<any>;
  onCallVehicleToDock?: (vehicleId: string) => Promise<any>;
  onRecallVehicleFromDock?: (vehicleId: string) => Promise<any>;
  onAssignOrdersToVehicle?: (vehicleId: string, orderIds: string[], tripId?: string) => Promise<any>;
  onDepartTruck?: (tripId?: string, vehicleId?: string) => Promise<any>;
  onCompleteTripDelivery?: (tripId: string) => Promise<any>;
  onInspectInboundQc?: (
    skuCodes?: string[],
    manualOutcome?: {
      status: 'PASSED_QC' | 'FAILED_QC';
      defectQty?: number;
      countedQty?: number;
      rfidVerified?: boolean;
      reason?: string;
    }
  ) => Promise<any>;
  onResolveInboundQcDefect?: (
    skuCode: string,
    action: 'RETURN_SUPPLIER' | 'REWORK' | 'SCRAP',
    defectQty?: number
  ) => Promise<any>;
  onResolveBeltDefect?: (
    skuCode: string,
    action: 'REPACK' | 'RETURN_TO_SHELF' | 'DISCARD',
    rackCode?: string
  ) => Promise<any>;
  onRecordStagingHandover?: (data: {
    skuCode: string;
    skuName?: string;
    orderCode?: string;
    deliveryZone?: string;
    priority?: string;
    lotExpDays?: number;
    slotCode: string;
    recommendedSlotCode?: string;
    isNearDockForUrgent?: boolean;
    isAdjacentSameRoute?: boolean;
    hasMixedOrderConflict?: boolean;
    handoverVerified?: boolean;
    cycleTimeSec?: number;
    outboundOccupancyPct?: number;
  }) => Promise<any>;
  simCommandRef?: React.MutableRefObject<{
    enqueueOrderPick: (
      orderCode: string,
      items: { skuCode: string; skuName?: string; requiredQty: number }[],
      deliveryZone?: string
    ) => void;
    dispatchOutboundTruck: (zone?: 'A' | 'B' | 'C') => boolean;
    openDispatchModal?: () => void;
    openInboundPurchaseModal?: () => void;
  } | null>;
  wmsAutoScenario?: {
    mode: 'INBOUND' | 'OUTBOUND';
    voucherNo: string;
    partnerName: string;
    npcAllocation?: {
      inboundUnloaders: number;
      inboundKcsRfid: number;
      beltKcsInspectors: number;
      beltPackers: number;
      outboundDockWorkers: number;
    };
    disableStagingAmr?: boolean;
    lines: Array<{
      productCode: string;
      productName: string;
      unitName?: string;
      quantity: number;
      visualBoxCount: number;
      boxUnitQuantities?: number[];
      targetAssignments?: Array<{ rackCode: string; tier: number }>;
    }>;
  };
  onSceneReady?: () => void;
}

export const WmsAutoWarehouse3DCanvas: React.FC<Props> = ({
  speed,
  activeTab,
  manualPickMode,
  manualInboundMode,
  selectedManualSlots,
  selectedManualRacks,
  onSelectCargo,
  onSelectRack,
  onToggleManualSlot,
  onToggleManualRack,
  onUpdateStats,
  cameraPreset = 'all',
  cameraResetKey = 0,
  warehouseRows,
  warehouseCols,
  warehouseTiers,
  conveyorCount = 2,
  inboundCapacity,
  outboundCapacity,
  returnsCapacity,
  pickingAmrsCount,
  stagingAmrsCount,
  amrSpeedMps,
  inspectorsCount,
  dockWorkersCount,
  pickersCount,
  packersCount,
  pickingRatePerMin,
  manualControlMode = false,
  backendLocations,
  backendInventory,
  backendOrders,
  activePickOrderId = null,
  onSelectActivePickOrder,
  configuredSkus,
  vehicles,
  teamBudget = 20000000,
  isSoloMode = true,
  onAssignSkuToRack,
  onAssignBatchSkusToRacks,
  onPickFromBox,
  onInboundPurchase,
  onCallVehicleToDock,
  onRecallVehicleFromDock,
  onAssignOrdersToVehicle,
  onDepartTruck,
  onCompleteTripDelivery,
  onInspectInboundQc,
  onResolveInboundQcDefect,
  onResolveBeltDefect,
  onRecordStagingHandover,
  simCommandRef,
  wmsAutoScenario,
  onSceneReady,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [putawayClickMode, setPutawayClickMode] = useState<boolean>(true);
  const putawayClickModeRef = useRef<boolean>(true);

  const backendLocationsRef = useRef<any[]>(backendLocations || []);
  const backendInventoryRef = useRef<any[]>(backendInventory || []);
  const backendOrdersRef = useRef<any[]>(backendOrders || []);
  const onAssignSkuToRackRef = useRef(onAssignSkuToRack);
  const onAssignBatchSkusToRacksRef = useRef(onAssignBatchSkusToRacks);
  const onPickFromBoxRef = useRef(onPickFromBox);
  const onInboundPurchaseRef = useRef(onInboundPurchase);
  const onCallVehicleToDockRef = useRef(onCallVehicleToDock);
  const onRecallVehicleFromDockRef = useRef(onRecallVehicleFromDock);
  const onAssignOrdersToVehicleRef = useRef(onAssignOrdersToVehicle);
  const onDepartTruckRef = useRef(onDepartTruck);
  const onCompleteTripDeliveryRef = useRef(onCompleteTripDelivery);
  const onInspectInboundQcRef = useRef(onInspectInboundQc);
  const onResolveInboundQcDefectRef = useRef(onResolveInboundQcDefect);
  const onResolveBeltDefectRef = useRef(onResolveBeltDefect);
  const onRecordStagingHandoverRef = useRef(onRecordStagingHandover);

  const [topControlsOpen, setTopControlsOpen] = useState<boolean>(true);
  const [inboundQcFilter, setInboundQcFilter] = useState<'ALL' | 'PENDING_QC' | 'PASSED_QC' | 'FAILED_QC'>('ALL');
  const [inboundQcBusy, setInboundQcBusy] = useState<boolean>(false);
  const [manualQcModal, setManualQcModal] = useState<{
    skuCode: string;
    skuName: string;
    category: 'A' | 'B' | 'C';
    expectedQty: number;
    expMs: number;
    boxOpened: boolean;
    countedQty: number;
    detectedDefectQty: number;
    rfidScanning: boolean;
    rfidScanned: boolean;
    scannedEpc: string;
    scannedSku: string;
    scannedName: string;
    scannedQty: number;
    cinePhase: 'INFO' | 'OPENING_BOX' | 'INSPECT_OPENED' | 'SCANNING_RFID' | 'SCAN_RESULT';
    palletLabel?: string;
    layerNum?: number;
    boxIndexNum?: number;
    shellOk?: boolean;
    innerOk?: boolean;
  } | null>(null);
  const qcPhaseTimerRef = useRef<number | null>(null);
  const [activeRackRowTab, setActiveRackRowTab] = useState<number>(1);
  const [showRackPickerBox, setShowRackPickerBox] = useState<boolean>(false);
  const [beltKcsModal, setBeltKcsModal] = useState<BeltKcsModalState | null>(null);
  const beltKcsModalRef = useRef<BeltKcsModalState | null>(null);
  beltKcsModalRef.current = beltKcsModal;
  const [waitingBeltQcCount, setWaitingBeltQcCount] = useState<number>(0);
  const [inboundOverflowCount, setInboundOverflowCount] = useState<number>(0);
  const [overflowModalOpen, setOverflowModalOpen] = useState<boolean>(false);
  const [overflowItemsSnapshot, setOverflowItemsSnapshot] = useState<
    Array<{
      skuCode: string;
      skuName: string;
      category: string;
      count: number;
      carryingCount: number;
      expMs: number;
    }>
  >([]);
  const [padSkuStats, setPadSkuStats] = useState<
    Record<
      string,
      {
        onPadTotal: number;
        onPadPassed: number;
        onPadPending: number;
        onPadFailed: number;
        inOverflow: number;
        inTransit: number;
      }
    >
  >({});
  const [highlightedInboundProduct, setHighlightedInboundProduct] = useState<{
    skuCode: string;
    skuName: string;
    slots: string[];
    count: number;
  } | null>(null);
  const highlightedInboundSkuRef = useRef<string | null>(null);
  const [beltDefects, setBeltDefects] = useState<
    Array<{
      id: string;
      skuCode: string;
      skuName: string;
      orderCode: string;
      rackCode: string;
      reason: string;
      tier: number;
    }>
  >([]);
  const [beltDefectBusyId, setBeltDefectBusyId] = useState<string>('');
  const [beltDefectPanelCollapsed, setBeltDefectPanelCollapsed] = useState<boolean>(false);

  const [dispatchModalOpen, setDispatchModalOpen] = useState<boolean>(false);
  const [dispatchBusy, setDispatchBusy] = useState<boolean>(false);
  const [dispatchError, setDispatchError] = useState<string>('');
  const [selectedOrderIdsToAssign, setSelectedOrderIdsToAssign] = useState<string[]>([]);
  const [dockSnapshot, setDockSnapshot] = useState<{
    state: string;
    vehicleId: string;
    vehicleCode: string;
    tripId: string;
    dest: 'A' | 'B' | 'C';
    maxWeightKg: number;
    loadedCount: number;
    assignedOrderIds: string[];
    assignedOrderCodes: string[];
    outboundUsedSlots: number;
    outboundFreeSlots: number;
    outboundTotalSlots: number;
    rtvState: 'away' | 'rtv_arrive' | 'rtv_loading' | 'rtv_ready' | 'leave';
    rtvLoaded: number;
    rtvTotal: number;
    stagedByOrder: Record<
      string,
      { stagedCount: number; inPipelineCount: number; slots: string[]; skus: string[] }
    >;
    stagedSlotsManifest?: Array<{
      slotCode: string;
      skuCode: string;
      skuName: string;
      orderCode: string;
      deliveryZone: string;
      priority: string;
      lotExpDays: number;
      handoverVerified: boolean;
      isNearDock: boolean;
    }>;
  }>({
    state: 'away',
    vehicleId: '',
    vehicleCode: '',
    tripId: '',
    dest: 'A',
    maxWeightKg: 1500,
    loadedCount: 0,
    assignedOrderIds: [],
    assignedOrderCodes: [],
    outboundUsedSlots: 0,
    outboundFreeSlots: 36,
    outboundTotalSlots: 36,
    rtvState: 'away',
    rtvLoaded: 0,
    rtvTotal: 0,
    stagedByOrder: {},
    stagedSlotsManifest: [],
  });

  const [inboundPurchaseModalOpen, setInboundPurchaseModalOpen] = useState<boolean>(false);
  const [inboundSupplier, setInboundSupplier] = useState<string>('NCC Chiến Lược Kho (Giao ngay)');
  const [inboundPurchaseQtys, setInboundPurchaseQtys] = useState<Record<string, number>>({});
  const [inboundPurchaseBusy, setInboundPurchaseBusy] = useState<boolean>(false);
  const skuSupplierMapRef = useRef<Record<string, string>>({});

  const [returnsModalOpen, setReturnsModalOpen] = useState<boolean>(false);
  const [returnsSelectedSku, setReturnsSelectedSku] = useState<string>('');
  const [returnsSelectedQty, setReturnsSelectedQty] = useState<number>(1);
  const [returnsSelectedSupplier, setReturnsSelectedSupplier] = useState<string>('NCC Chiến Lược Kho (Giao ngay)');
  const [returnsModalError, setReturnsModalError] = useState<string>('');
  const [returnsZoneItems, setReturnsZoneItems] = useState<
    Array<{ skuCode: string; skuName: string; qty: number; supplierName: string; slots: string[] }>
  >([]);
  const [rtvQueueSnapshot, setRtvQueueSnapshot] = useState<
    Array<{
      id: string;
      skuCode: string;
      skuName: string;
      qty: number;
      supplierName: string;
      remainingSeconds: number;
      phase: 'queued' | 'arriving' | 'loading' | 'leaving';
    }>
  >([]);
  const [inboundPurchaseError, setInboundPurchaseError] = useState<string>('');

  const [inboundPanelOpen, setInboundPanelOpen] = useState<boolean>(false);
  const inboundPanelOpenRef = useRef<boolean>(false);
  const [inboundPanelExpanded, setInboundPanelExpanded] = useState<boolean>(false);
  const [inboundSearch, setInboundSearch] = useState<string>('');
  const [inboundCategoryFilter, setInboundCategoryFilter] = useState<'ALL' | 'A' | 'B' | 'C'>('ALL');
  const [selectedInboundMap, setSelectedInboundMap] = useState<Record<string, number>>({});
  const selectedInboundMapRef = useRef<Record<string, number>>({});
  const [stagedRackTargets, setStagedRackTargets] = useState<{ rackCode: string; tier: number }[]>([]);
  const stagedRackTargetsRef = useRef<{ rackCode: string; tier: number }[]>([]);
  const [applyingPutaway, setApplyingPutaway] = useState<boolean>(false);

  const [selectedInboundBox, setSelectedInboundBox] = useState<{
    sku: string;
    name: string;
    qty: number;
    boxIdx: number;
  } | null>(null);
  const selectedInboundBoxRef = useRef<{
    sku: string;
    name: string;
    qty: number;
    boxIdx: number;
  } | null>(null);

  const [inspectedBoxModal, setInspectedBoxModal] = useState<{
    sku: string;
    name: string;
    qty: number;
    unitsInBox?: number;
    unitName?: string;
    cartonOrigin?: 'EXISTING' | 'SIM_INBOUND' | 'SIM_OUTBOUND';
    exp: number;
    rackCode: string;
    locationId?: string;
    inventoryId?: string;
    tier: number;
  } | null>(null);
  const [boxPickOrderId, setBoxPickOrderId] = useState<string>('');
  const [boxPickQty, setBoxPickQty] = useState<number>(1);
  const [boxPickSubmitting, setBoxPickSubmitting] = useState<boolean>(false);

  const [inboundHud, setInboundHud] = useState<{
    inboundCount: number;
    emptySlotCount: number;
    queuedCount: number;
    inboundTruckStatus: string;
    lastToast: string;
  }>({
    inboundCount: manualControlMode ? 0 : 8,
    emptySlotCount: 0,
    queuedCount: 0,
    inboundTruckStatus: 'Chờ chuyến mới',
    lastToast: '',
  });
  const [inspectedRowModal, setInspectedRowModal] = useState<{
    rowIndex: number;
    rowCode: string;
    totalSlots: number;
    emptyCount: number;
    skuSummary: {
      sku: string;
      name: string;
      totalQty: number;
      totalUnits?: number;
      unitName?: string;
      earliestExp: number;
      slots: string[];
    }[];
    cols: {
      code: string;
      colIndex: number;
      tiers: {
        tier: number;
        state: 'occupied' | 'pending' | 'empty';
        sku?: string;
        name?: string;
        qty?: number;
        unitsInBox?: number;
        unitName?: string;
        cartonOrigin?: 'EXISTING' | 'SIM_INBOUND' | 'SIM_OUTBOUND';
        exp?: number;
        locationId?: string;
      }[];
    }[];
  } | null>(null);
  const inspectedRowModalRef = useRef<number | null>(null);

  const internalRefs = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    renderer: THREE.WebGLRenderer;
    setCameraPreset: (preset: 'all' | 'rack' | 'belt' | 'out' | 'route') => void;
    speedRef: { current: number };
    assignPutawayRack?: (rackCode: string, preferredTier?: number, specificSku?: string, qty?: number) => void;
    executeBatchPutaway?: (
      assignments: { rackCode: string; tier: number; skuCode: string; skuName: string; qty: number; exp?: number }[]
    ) => Promise<void>;
    getAvailableRacksSnapshot?: () => { code: string; locationId?: string; rowIndex: number; emptyTiers: number[]; totalTiers: number }[];
    assignAllEmptyRacks?: () => void;
    spawnMoreInbound?: (qty?: number, skuItems?: Array<{ skuCode: string; skuName?: string; category?: string; quantity?: number }>) => void;
    refreshRowModal?: (rowIndex: number) => void;
    runInboundQcAnim?: (skuCodes?: string[]) => void;
    markOnPadBoxesQcPassed3D?: (skuCodes?: string[]) => void;
    highlightInboundSku3D?: (skuCode: string | null) => void;
    setInboundQcManualView?: (
      skuCode: string | null,
      mode?: 'INFO' | 'OPEN_BOX' | 'SCAN_RFID' | 'CLOSE' | boolean
    ) => void;
    resolveBeltDefect3D?: (defectId: string, action: 'REPACK' | 'RETURN_TO_SHELF' | 'DISCARD') => void;
    syncBackendInventory?: (locs: any[], invs: any[]) => void;
    enqueueOrderPickFromRack?: (
      orderCode: string,
      skuCode: string,
      skuName: string,
      qty: number,
      rackCode: string,
      deliveryZone?: string,
      tier?: number
    ) => boolean;
    focusShelfBox3D?: (rackCode: string | null, tier?: number, sku?: string, name?: string, restoreCam?: boolean) => void;
    callVehicle3D?: (vehicle: { id: string; code: string; maxWeightKg?: number }, tripId?: string) => boolean;
    assignOrdersToTruck3D?: (orders: { id: string; code: string; deliveryZone?: string }[], tripId?: string) => boolean;
    departOutboundTruck?: (zone?: 'A' | 'B' | 'C') => boolean;
    recallOutboundTruck?: () => boolean;
    departRtvTruck?: () => boolean;
    enqueueRtvReturnJob3D?: (skuCode: string, skuName: string, qty: number, supplierName: string) => boolean;
    markInboundDefectBox3D?: (skuCode: string, defectQty?: number) => void;
    resolveInboundDefect3D?: (
      skuCode: string,
      action: 'RETURN_SUPPLIER' | 'REWORK' | 'SCRAP',
      defectQty?: number
    ) => void;
    openNextBeltKcsBox?: () => void;
    beltKcsAction?: (
      action:
        | 'CUT_WRAP'
        | 'OPEN_FLAP'
        | 'PROCEED_CLOSE'
        | 'CLOSE_FLAP'
        | 'APPLY_TAPE'
        | 'APPLY_LABEL'
        | 'SELECT_SLOT'
        | 'TOGGLE_HANDOVER'
        | 'COMPLETE'
        | 'DEFECT'
        | 'CLOSE',
      dir?: FlapDir,
      slotCode?: string
    ) => void;
  } | null>(null);

  useEffect(() => {
    putawayClickModeRef.current = putawayClickMode;
  }, [putawayClickMode]);

  useEffect(() => {
    inboundPanelOpenRef.current = inboundPanelOpen;
  }, [inboundPanelOpen]);

  useEffect(() => {
    selectedInboundMapRef.current = selectedInboundMap;
  }, [selectedInboundMap]);

  useEffect(() => {
    stagedRackTargetsRef.current = stagedRackTargets;
  }, [stagedRackTargets]);

  useEffect(() => {
    selectedInboundBoxRef.current = selectedInboundBox;
  }, [selectedInboundBox]);

  useEffect(() => {
    onAssignSkuToRackRef.current = onAssignSkuToRack;
  }, [onAssignSkuToRack]);

  useEffect(() => {
    onAssignBatchSkusToRacksRef.current = onAssignBatchSkusToRacks;
  }, [onAssignBatchSkusToRacks]);

  useEffect(() => {
    onPickFromBoxRef.current = onPickFromBox;
  }, [onPickFromBox]);

  useEffect(() => {
    onInboundPurchaseRef.current = onInboundPurchase;
  }, [onInboundPurchase]);

  useEffect(() => {
    onCallVehicleToDockRef.current = onCallVehicleToDock;
  }, [onCallVehicleToDock]);

  useEffect(() => {
    onRecallVehicleFromDockRef.current = onRecallVehicleFromDock;
  }, [onRecallVehicleFromDock]);

  useEffect(() => {
    onAssignOrdersToVehicleRef.current = onAssignOrdersToVehicle;
  }, [onAssignOrdersToVehicle]);

  useEffect(() => {
    onDepartTruckRef.current = onDepartTruck;
  }, [onDepartTruck]);

  useEffect(() => {
    onCompleteTripDeliveryRef.current = onCompleteTripDelivery;
  }, [onCompleteTripDelivery]);

  useEffect(() => {
    onInspectInboundQcRef.current = onInspectInboundQc;
  }, [onInspectInboundQc]);

  useEffect(() => {
    onResolveInboundQcDefectRef.current = onResolveInboundQcDefect;
  }, [onResolveInboundQcDefect]);

  useEffect(() => {
    onResolveBeltDefectRef.current = onResolveBeltDefect;
  }, [onResolveBeltDefect]);

  useEffect(() => {
    onRecordStagingHandoverRef.current = onRecordStagingHandover;
  }, [onRecordStagingHandover]);

  useEffect(() => {
    inspectedRowModalRef.current = inspectedRowModal ? inspectedRowModal.rowIndex : null;
  }, [inspectedRowModal]);

  useEffect(() => {
    backendOrdersRef.current = backendOrders || [];
  }, [backendOrders]);

  useEffect(() => {
    backendLocationsRef.current = backendLocations || [];
    backendInventoryRef.current = backendInventory || [];
    if (manualControlMode && internalRefs.current?.syncBackendInventory) {
      internalRefs.current.syncBackendInventory(backendLocations || [], backendInventory || []);
    }
  }, [backendLocations, backendInventory, manualControlMode]);

  useEffect(() => {
    if (internalRefs.current) {
      internalRefs.current.speedRef.current = speed;
    }
  }, [speed]);

  useEffect(() => {
    if (internalRefs.current) {
      internalRefs.current.setCameraPreset(cameraPreset);
    }
  }, [cameraPreset, cameraResetKey]);

  useEffect(() => {
    if (!containerRef.current) return;
    const container = containerRef.current;
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xdfe6ee);
    scene.fog = new THREE.Fog(scene.background, 140, 280);

    const camera = new THREE.PerspectiveCamera(32, width / height, 0.1, 500);
    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, wmsAutoScenario ? 1.25 : 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.BasicShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.touchAction = 'none';
    container.appendChild(renderer.domElement);

    scene.add(new THREE.HemisphereLight(0xffffff, 0x778899, 0.8));
    const sun = new THREE.DirectionalLight(0xffffff, 0.85);
    sun.position.set(-18, 36, 24);
    sun.castShadow = true;
    const shadowRes = wmsAutoScenario ? 1024 : 2048;
    sun.shadow.mapSize.set(shadowRes, shadowRes);
    Object.assign(sun.shadow.camera, { left: -38, right: 38, top: 26, bottom: -26, near: 1, far: 100 });
    scene.add(sun);

    const boxGeoCache = new Map<string, THREE.BoxGeometry>();
    const getBoxGeo = (w: number, h: number, d: number) => {
      const k = `${w}|${h}|${d}`;
      let g = boxGeoCache.get(k);
      if (!g) {
        g = new THREE.BoxGeometry(w, h, d);
        boxGeoCache.set(k, g);
      }
      return g;
    };
    const stdMatCache = new Map<number, THREE.MeshStandardMaterial>();
    const M = (c: number, o?: any) => {
      if (!o || Object.keys(o).length === 0) {
        let cached = stdMatCache.get(c);
        if (!cached) {
          cached = new THREE.MeshStandardMaterial({ color: c, roughness: 0.7, metalness: 0.1 });
          stdMatCache.set(c, cached);
        }
        return cached;
      }
      return new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.7, metalness: 0.1 }, o));
    };
    const bx = (w: number, h: number, d: number, c: number, x: number, y: number, z: number, p: THREE.Object3D = scene, o?: any) => {
      const m = new THREE.Mesh(getBoxGeo(w, h, d), o || M(c));
      m.position.set(x, y, z);
      m.castShadow = m.receiveShadow = !wmsAutoScenario || p === scene;
      p.add(m);
      return m;
    };
    const cy = (r: number, h: number, c: number, x: number, y: number, z: number, p: THREE.Object3D = scene, rz = 0) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 16), M(c));
      m.position.set(x, y, z);
      m.rotation.z = rz;
      m.castShadow = true;
      p.add(m);
      return m;
    };
    const pl = (w: number, d: number, c: number, x: number, z: number, op: number, y = 0.02) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: op, depthWrite: false }));
      m.rotation.x = -Math.PI / 2;
      m.position.set(x, y, z);
      scene.add(m);
      return m;
    };
    const edge = (w: number, d: number, x: number, z: number, c = 0xffffff) => {
      const e = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(w, d)), new THREE.LineBasicMaterial({ color: c }));
      e.rotation.x = -Math.PI / 2;
      e.position.set(x, 0.04, z);
      scene.add(e);
      return e;
    };
    const allSceneSprites: THREE.Sprite[] = [];
    const hitMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
    const label = (t: string, x: number, y: number, z: number, s = 7, bg = 'rgba(20,30,45,.88)') => {
      const c = document.createElement('canvas');
      const ctx = c.getContext('2d')!;
      ctx.font = '600 34px "Inter", sans-serif';
      const textW = Math.ceil(ctx.measureText(t).width);
      c.width = Math.max(512, textW + 88);
      c.height = 104;
      const g = c.getContext('2d')!;
      g.fillStyle = bg;
      g.beginPath();
      g.roundRect(4, 4, c.width - 8, c.height - 8, 22);
      g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.5)';
      g.lineWidth = 3;
      g.stroke();
      g.fillStyle = '#fff';
      g.font = '700 34px system-ui,sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(t, c.width / 2, c.height / 2 + 2);
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c) }));
      sp.position.set(x, y, z);
      const aspect = c.width / c.height;
      const hScale = 1.25 * (s / 8);
      sp.scale.set(hScale * aspect, hScale, 1);
      sp.raycast = () => { };
      allSceneSprites.push(sp);
      scene.add(sp);
    };

    const DOCK = 28.4;
    const PX = -17;
    const EX = -13;

    const effectiveRows = warehouseRows ? Math.max(2, Math.min(8, warehouseRows)) : 6;
    const effectiveCols = warehouseCols ? Math.max(2, Math.min(8, warehouseCols)) : 5;
    const effectiveTiers = warehouseTiers ? Math.max(1, Math.min(6, warehouseTiers)) : 3;

    const rowSpacing = 6.2;
    const totalRackSpanX = (effectiveRows - 1) * rowSpacing;
    const ZX = Array.from({ length: effectiveRows }, (_, i) => {
      const rx = -totalRackSpanX / 2 + i * rowSpacing;
      return rx - 2.2;
    });

    const baySpan = 1.8;
    const totalRackLen = effectiveCols * baySpan;
    const colOffsets = Array.from({ length: effectiveCols }, (_, i) => ((effectiveCols - 1) / 2 - i) * baySpan);

    const tierHeights = Array.from({ length: effectiveTiers }, (_, i) => 0.5 + i * 1.15);
    const rackPostHeight = tierHeights[tierHeights.length - 1] + 0.45;
    const zoneDepth = totalRackLen + 1.6;
    const rackFrontZ = -15.6;
    const ZC = rackFrontZ - totalRackLen / 2;
    const IN_DOCK_Z = -7.8;
    const RTV_DOCK_Z = 18.4;

    const backZ = Math.min(-28, Math.floor(ZC - zoneDepth / 2 - 2.2));
    const frontZ = 24.0;
    const floorDepth = frontZ - backZ;
    const floorCenterZ = (frontZ + backZ) / 2;
    const westWallX = Math.min(-29, Math.floor(ZX[0] - 4.2));
    const eastWallX = 28.85;
    const buildWidth = eastWallX - westWallX;
    const buildCenterX = (eastWallX + westWallX) / 2;

    bx(buildWidth + 0.3, 0.2, floorDepth, 0, buildCenterX, -0.1, floorCenterZ, scene, M(0xb9c0c8, { roughness: 0.9 }));
    bx(62, 0.1, 56, 0, 60, -0.16, 2, scene, M(0x748b75, { roughness: 1 }));
    bx(22, 0.11, 44, 0, 39.5, -0.14, 4, scene, M(0x8e979f, { roughness: 1 }));
    bx(buildWidth + 0.3, 7, 0.3, 0, buildCenterX, 3.5, backZ, scene, M(0xe9edf1));
    bx(0.3, 7, floorDepth, 0, westWallX, 3.5, floorCenterZ, scene, M(0xe3e8ee));

    const inDoorBackZ = IN_DOCK_Z - 3.0;
    const inDoorFrontZ = IN_DOCK_Z + 3.0;
    const wallNorthLen = Math.max(0.5, inDoorBackZ - backZ);
    bx(0.3, 7, wallNorthLen, 0, 28.85, 3.5, (backZ + inDoorBackZ) / 2, scene, M(0xe9edf1));
    bx(0.3, 2.2, 6, 0, 28.85, 5.9, IN_DOCK_Z, scene, M(0xe9edf1));
    bx(0.3, 0.1, 6, 0, 29.2, 0.05, IN_DOCK_Z, scene, M(0x38bdf8));
    const inRamp = bx(2.73, 0.1, 3.0, 0, 27.6, 0.55, IN_DOCK_Z, scene, M(0x6b7684));
    inRamp.rotation.z = 0.414;

    const outDoorBackZ = -3.6;
    const outDoorFrontZ = 4.5;
    bx(0.3, 7, Math.max(0.4, Math.abs(outDoorBackZ - inDoorFrontZ)), 0, 28.85, 3.5, (outDoorBackZ + inDoorFrontZ) / 2, scene, M(0xe9edf1));

    bx(0.3, 2.2, 8.1, 0, 28.85, 5.9, 0.45, scene, M(0xe9edf1));
    bx(0.3, 0.1, 8.1, 0, 29.2, 0.05, 0.45, scene, M(0xf2c230));
    const ramp = bx(2.73, 0.1, 3.2, 0, 27.6, 0.55, 0, scene, M(0x6b7684));
    ramp.rotation.z = 0.414;

    const rtvDoorBackZ = RTV_DOCK_Z - 2.8;
    const rtvDoorFrontZ = RTV_DOCK_Z + 2.8;
    bx(0.3, 7, Math.max(0.5, rtvDoorBackZ - outDoorFrontZ), 0, 28.85, 3.5, (outDoorFrontZ + rtvDoorBackZ) / 2, scene, M(0xe9edf1));

    bx(0.3, 2.2, 5.6, 0, 28.85, 5.9, RTV_DOCK_Z, scene, M(0xe9edf1));
    bx(0.3, 0.1, 5.6, 0, 29.2, 0.05, RTV_DOCK_Z, scene, M(0xef4444));
    const rtvRamp = bx(2.73, 0.1, 3.0, 0, 27.6, 0.55, RTV_DOCK_Z, scene, M(0x7f1d1d));
    rtvRamp.rotation.z = 0.414;

    bx(0.3, 7, Math.max(0.5, frontZ - rtvDoorFrontZ), 0, 28.85, 3.5, (rtvDoorFrontZ + frontZ) / 2, scene, M(0xe9edf1));

    const zone1MinX = ZX[0] - 2.4;
    const zone1MaxX = ZX[ZX.length - 1] + 4.4;
    const zone1CenterX = (zone1MinX + zone1MaxX) / 2;
    const zone1W = zone1MaxX - zone1MinX;
    const zone1Depth = zoneDepth + 2.4;
    const zone1CenterZ = ZC + 0.4;
    pl(zone1W, zone1Depth, 0x2563eb, zone1CenterX, zone1CenterZ, 0.1, 0.012);
    edge(zone1W, zone1Depth, zone1CenterX, zone1CenterZ, 0x3b82f6);

    pl(18.5, 13.5, 0x059669, -16.2, 3.8, 0.11, 0.012);
    edge(18.5, 13.5, -16.2, 3.8, 0x10b981);

    pl(19.5, 34.4, 0xd97706, 17.5, 5.8, 0.1, 0.012);
    edge(19.5, 34.4, 17.5, 5.8, 0xf59e0b);

    const inboundPadX = 14.5;
    const inboundPadZ = -7.2;
    const MAX_INBOUND_SLOTS = Math.max(6, Math.min(18, Math.round(Number(inboundCapacity ?? 18))));
    const inRowsCount = MAX_INBOUND_SLOTS <= 12 ? 2 : 3;
    const inboundRowZs =
      inRowsCount === 2 ? [-9.0, -5.4] : [-9.6, -7.2, -4.8];
    const inMaxCols = Math.ceil(MAX_INBOUND_SLOTS / inRowsCount);
    const inSpanX = inMaxCols <= 1 ? 0 : Math.min((inMaxCols - 1) * 2.2, 9.5);
    const inboundColXs = Array.from({ length: inMaxCols }, (_, i) =>
      inMaxCols <= 1 ? inboundPadX : Number((inboundPadX - inSpanX / 2 + (inSpanX * i) / (inMaxCols - 1)).toFixed(2))
    );
    const inboundSlotLayout: Array<{ colIdx: number; rowIdx: number; x: number; z: number; code: string }> = [];
    {
      let remaining = MAX_INBOUND_SLOTS;
      for (let r = 0; r < inRowsCount; r++) {
        const rowsLeft = inRowsCount - r;
        const countInRow = Math.ceil(remaining / rowsLeft);
        remaining -= countInRow;
        const rowSpanX = countInRow <= 1 ? 0 : Math.min((countInRow - 1) * 2.2, 9.5);
        for (let c = 0; c < countInRow; c++) {
          const sx =
            countInRow <= 1
              ? inboundPadX
              : Number((inboundPadX - rowSpanX / 2 + (rowSpanX * c) / (countInRow - 1)).toFixed(2));
          inboundSlotLayout.push({
            colIdx: c,
            rowIdx: r,
            x: sx,
            z: inboundRowZs[r],
            code: `BN-${String(inboundSlotLayout.length + 1).padStart(2, '0')}`,
          });
        }
      }
    }
    const INBOUND_BOX_Y = 0.04;
    function getInboundRowIdx(zPos: number): number {
      return inboundRowZs.reduce(
        (best, rz, i) => (Math.abs(rz - zPos) < Math.abs(inboundRowZs[best] - zPos) ? i : best),
        0
      );
    }
    function getInboundRowAisle(rowIdx: number): { aisleZ: number; faceRot: number; labelSign: -1 | 1; amrLaneZ: number } {
      if (rowIdx === 0) return { aisleZ: -11.0, faceRot: 0, labelSign: -1, amrLaneZ: -11.2 };
      if (rowIdx === inRowsCount - 1) return { aisleZ: -3.4, faceRot: Math.PI, labelSign: 1, amrLaneZ: -3.2 };
      return { aisleZ: -8.4, faceRot: 0, labelSign: -1, amrLaneZ: -8.4 };
    }
    pl(12.0, 7.4, 0x0284c7, inboundPadX, inboundPadZ, 0.24, 0.024);
    edge(12.0, 7.4, inboundPadX, inboundPadZ, 0x38bdf8);

    const makeSlotHighlightSprite = (title: string, subtitle: string) => {
      const c = document.createElement('canvas');
      c.width = 512;
      c.height = 128;
      const g = c.getContext('2d')!;
      g.clearRect(0, 0, c.width, c.height);
      g.fillStyle = 'rgba(254, 240, 138, 0.96)';
      g.strokeStyle = '#ca8a04';
      g.lineWidth = 6;
      const r = 20;
      g.beginPath();
      g.moveTo(8 + r, 8);
      g.lineTo(504 - r, 8);
      g.quadraticCurveTo(504, 8, 504, 8 + r);
      g.lineTo(504, 120 - r);
      g.quadraticCurveTo(504, 120, 504 - r, 120);
      g.lineTo(8 + r, 120);
      g.quadraticCurveTo(8, 120, 8, 120 - r);
      g.lineTo(8, 8 + r);
      g.quadraticCurveTo(8, 8, 8 + r, 8);
      g.closePath();
      g.fill();
      g.stroke();
      g.fillStyle = '#713f12';
      g.font = 'bold 34px system-ui, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      const clipped = title.length > 26 ? `${title.slice(0, 25)}…` : title;
      g.fillText(clipped, 256, 48);
      g.fillStyle = '#a16207';
      g.font = 'bold 26px monospace';
      g.fillText(subtitle, 256, 92);
      const tex = new THREE.CanvasTexture(c);
      tex.needsUpdate = true;
      return tex;
    };

    const inboundSlotVisuals = inboundSlotLayout.map((sl) => {
      const palMat = M(0x475569);
      const pal = bx(1.24, 0.04, 1.24, 0, sl.x, 0.02, sl.z, scene, palMat);
      pal.userData.inboundPad = true;
      edge(1.32, 1.32, sl.x, sl.z, 0x7dd3fc);

      const hlBgMat = new THREE.MeshBasicMaterial({
        color: 0xfde047,
        transparent: true,
        opacity: 0.52,
        depthWrite: false,
      });
      const hlBgMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.58, 1.58), hlBgMat);
      hlBgMesh.rotation.x = -Math.PI / 2;
      hlBgMesh.position.set(sl.x, 0.036, sl.z);
      hlBgMesh.visible = false;
      scene.add(hlBgMesh);

      const hlBorderGroup = new THREE.Group();
      const bMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
      const bThick = 0.11;
      const bLen = 1.66;
      const bH = 0.055;
      const topBar = new THREE.Mesh(new THREE.BoxGeometry(bLen, bH, bThick), bMat);
      topBar.position.set(sl.x, 0.045, sl.z - bLen / 2 + bThick / 2);
      const botBar = new THREE.Mesh(new THREE.BoxGeometry(bLen, bH, bThick), bMat);
      botBar.position.set(sl.x, 0.045, sl.z + bLen / 2 - bThick / 2);
      const leftBar = new THREE.Mesh(new THREE.BoxGeometry(bThick, bH, bLen), bMat);
      leftBar.position.set(sl.x - bLen / 2 + bThick / 2, 0.045, sl.z);
      const rightBar = new THREE.Mesh(new THREE.BoxGeometry(bThick, bH, bLen), bMat);
      rightBar.position.set(sl.x + bLen / 2 - bThick / 2, 0.045, sl.z);
      hlBorderGroup.add(topBar, botBar, leftBar, rightBar);
      hlBorderGroup.visible = false;
      scene.add(hlBorderGroup);

      const spMat = new THREE.SpriteMaterial({ transparent: true, depthTest: false });
      const hlSprite = new THREE.Sprite(spMat);
      hlSprite.position.set(sl.x, 1.72, sl.z);
      hlSprite.scale.set(2.55, 0.64, 1);
      hlSprite.renderOrder = 20;
      hlSprite.visible = false;
      scene.add(hlSprite);

      return {
        sl,
        palMat,
        hlBgMesh,
        hlBgMat,
        hlBorderGroup,
        hlSprite,
        spMat,
        lastLabelKey: '',
      };
    });

    const MAX_RETURNS_SLOTS = Math.max(3, Math.min(12, Math.round(Number(returnsCapacity ?? 6))));
    const inboundQuarantineX = inboundPadX;
    const inboundQuarantineZ = RTV_DOCK_Z;
    const rtvPadW = 12.0;
    const rtvPadD = 7.4;
    const rtvRowsCount = MAX_RETURNS_SLOTS <= 4 ? 1 : 2;
    const inboundQuarantineSlots: Array<{ code: string; x: number; z: number }> = [];
    {
      let rem = MAX_RETURNS_SLOTS;
      const rtvRowZs = rtvRowsCount === 1 ? [inboundQuarantineZ] : [inboundQuarantineZ - 1.8, inboundQuarantineZ + 1.8];
      for (let r = 0; r < rtvRowsCount; r++) {
        const rowsLeft = rtvRowsCount - r;
        const countInRow = Math.ceil(rem / rowsLeft);
        rem -= countInRow;
        const rz = rtvRowZs[r];
        const rtvSpanX = countInRow <= 1 ? 0 : Math.min((countInRow - 1) * 2.2, 9.5);
        for (let c = 0; c < countInRow; c++) {
          const rx =
            countInRow <= 1
              ? inboundQuarantineX
              : Number((inboundQuarantineX - rtvSpanX / 2 + (rtvSpanX * c) / (countInRow - 1)).toFixed(2));
          inboundQuarantineSlots.push({
            code: `RT-${String(inboundQuarantineSlots.length + 1).padStart(2, '0')}`,
            x: rx,
            z: rz,
          });
        }
      }
    }
    pl(rtvPadW, rtvPadD, 0xef4444, inboundQuarantineX, inboundQuarantineZ, 0.22, 0.024);
    edge(rtvPadW, rtvPadD, inboundQuarantineX, inboundQuarantineZ, 0xfca5a5);
    inboundQuarantineSlots.forEach((qs) => {
      const qMat = bx(1.24, 0.04, 1.24, 0, qs.x, 0.02, qs.z, scene, M(0x7f1d1d));
      qMat.userData.returnsPad = true;
      edge(1.32, 1.32, qs.x, qs.z, 0xfef08a);
    });
    const returnsPadHit = new THREE.Mesh(new THREE.PlaneGeometry(rtvPadW + 0.2, rtvPadD + 0.2), hitMat);
    returnsPadHit.rotation.x = -Math.PI / 2;
    returnsPadHit.position.set(inboundQuarantineX, 0.06, inboundQuarantineZ);
    returnsPadHit.userData.returnsPad = true;
    scene.add(returnsPadHit);
    label(
      `KHU TRẢ HÀNG LỖI (${MAX_RETURNS_SLOTS} Ô: RT-01..RT-${String(MAX_RETURNS_SLOTS).padStart(2, '0')} · CLICK ĐỂ TRẢ NCC)`,
      inboundQuarantineX,
      3.3,
      inboundQuarantineZ + 3.6,
      5.6,
      'rgba(220, 38, 38, 0.96)'
    );

    const inboundPadHit = new THREE.Mesh(
      new THREE.PlaneGeometry(12.2, 7.6),
      hitMat
    );
    inboundPadHit.rotation.x = -Math.PI / 2;
    inboundPadHit.position.set(inboundPadX, 0.05, inboundPadZ);
    inboundPadHit.userData.inboundPad = true;
    scene.add(inboundPadHit);

    label(
      `BÃI TẬP KẾT HÀNG NHẬP (${MAX_INBOUND_SLOTS} Ô: BN-01..BN-${String(MAX_INBOUND_SLOTS).padStart(2, '0')})`,
      inboundPadX,
      3.3,
      inboundPadZ - 3.6,
      5.2,
      'rgba(2, 132, 199, 0.96)'
    );

    const overflowBufX = 24.4;
    const overflowBufZ = -12.6;
    const overflowBufPlane = pl(4.2, 2.2, 0x0ea5e9, overflowBufX, overflowBufZ, 0.22, 0.022);
    overflowBufPlane.userData.overflowBuffer = true;
    edge(4.2, 2.2, overflowBufX, overflowBufZ, 0x7dd3fc);
    const overflowPreviewMeshes: THREE.Group[] = [23.1, 24.4, 25.7].map((ox) => {
      const g = new THREE.Group();
      g.userData.overflowBuffer = true;
      bx(1.0, 0.12, 1.0, 0, 0, 0.06, 0, g, M(0x8a6a3f));
      bx(0.88, 0.72, 0.88, 0, 0, 0.48, 0, g, M(0xc99a5b));
      bx(0.32, 0.015, 0.12, 0, 0, 0.85, 0, g, M(0x38bdf8));
      g.position.set(ox, 0.02, overflowBufZ);
      g.visible = false;
      scene.add(g);
      return g;
    });
    label(
      'ĐỆM CHỜ NẠP BÃI NHẬP (CLICK XEM DS)',
      overflowBufX,
      2.3,
      overflowBufZ - 1.15,
      4.4,
      'rgba(2, 132, 199, 0.94)'
    );
    const overflowBufLabel = allSceneSprites[allSceneSprites.length - 1];
    if (overflowBufLabel) {
      overflowBufLabel.userData.overflowBuffer = true;
      overflowBufLabel.visible = false;
    }

    const qcInX = 7.4;
    const qcInZ = inboundPadZ;

    const racks: any[] = [];
    const cargos: THREE.Group[] = [];
    const cols = [0xc99a5b, 0xbf8f50, 0xd1a468];
    const dynamicSkus = (configuredSkus && configuredSkus.length > 0)
      ? configuredSkus.map((s: any) => [s.code || s.skuCode, s.name || s.productName, Number(s.initialStock || s.quantity || 10)])
      : (backendInventoryRef.current && backendInventoryRef.current.length > 0)
        ? backendInventoryRef.current.map((s: any) => [s.skuCode, s.productName, Number(s.quantity || 10)])
        : [];
    const PROD: [string, string, number][] = dynamicSkus.length > 0
      ? (dynamicSkus as [string, string, number][])
      : [
        ['SKU-001', 'Mặt hàng cấu hình #1', 10],
      ];
    const DAY = 864e5;
    const ZS = PROD.map((_, idx) => idx);

    function newInv(rk: any, tier: number) {
      const p = PROD[ZS[rk.zi % PROD.length]];
      return {
        sku: p[0],
        name: p[1],
        qty: p[2],
        exp: new Date(Date.now() + (8 + ((Math.random() * 350) | 0)) * DAY),
        rk,
        tier,
        obj: null as any,
      };
    }

    ZX.forEach((zx, zi) => {
      const rx = zx + 2.2;
      pl(4.8, zoneDepth, 0x1e40af, zx + 1.1, ZC, 0.12);
      edge(2.0, totalRackLen + 0.3, rx, ZC, 0xf2c230);
      label('DÃY KỆ R' + String(zi + 1).padStart(2, '0'), rx, rackPostHeight + 1.1, ZC + totalRackLen / 2 - 0.5, 4.2, 'rgba(30, 58, 138, 0.92)');

      for (let k = 0; k <= effectiveCols; k++) {
        const frameZ = ZC + (effectiveCols / 2 - k) * baySpan;
        for (const px of [-0.72, 0.72]) {
          bx(0.09, rackPostHeight, 0.09, 0, rx + px, rackPostHeight / 2, frameZ, scene, M(0x1d4ed8));
        }
        for (const y of tierHeights) {
          bx(1.48, 0.06, 0.07, 0, rx, y, frameZ, scene, M(0x1d4ed8));
        }
        bx(1.48, 0.07, 0.07, 0, rx, rackPostHeight - 0.06, frameZ, scene, M(0x1d4ed8));
      }

      for (const y of tierHeights) {
        bx(0.09, 0.11, totalRackLen + 0.08, 0, rx - 0.72, y, ZC, scene, M(0xe58a2b));
        bx(0.09, 0.11, totalRackLen + 0.08, 0, rx + 0.72, y, ZC, scene, M(0xe58a2b));
        bx(1.42, 0.05, totalRackLen, 0, rx, y - 0.02, ZC, scene, M(0xd97706));
      }

      colOffsets.forEach((dz, ci) => {
        const rz = ZC + dz;
        const rk: any = {
          x: rx,
          z: rz,
          zx,
          zi,
          cargo: null,
          t: 0,
          code: `R${String(zi + 1).padStart(2, '0')}-C${String(ci + 1).padStart(2, '0')}`,
          stat: [] as any[],
          pendingTiers: [] as number[],
        };

        const rmk = new THREE.Mesh(
          new THREE.PlaneGeometry(1.65, baySpan - 0.18),
          new THREE.MeshBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.5, depthWrite: false })
        );
        rmk.rotation.x = -Math.PI / 2;
        rmk.position.set(rx, 0.055, rz);
        rmk.visible = false;
        scene.add(rmk);
        rk.mk = rmk;

        if (!manualControlMode && !wmsAutoScenario) {
          tierHeights.slice(1).forEach((y, ti) => {
            const m = bx(1.05, 0.8, 1.15, 0, rx, y + 0.45, rz, scene, M(cols[(zi + ci + ti) % 3]));
            const v = newInv(rk, ti + 2);
            v.obj = m;
            m.userData.inv = v;
            rk.stat.push(v);
          });
        }

        const hit = new THREE.Mesh(
          new THREE.BoxGeometry(1.7, rackPostHeight + 0.1, baySpan),
          hitMat
        );
        hit.position.set(rx, (rackPostHeight + 0.1) / 2, rz);
        hit.userData.rack = rk;
        scene.add(hit);
        racks.push(rk);
      });
    });

    const N: any[] = [];
    const NK: Record<string, any> = {};
    function nd(x: number, z: number) {
      const k = Math.round(x * 10) + ',' + Math.round(z * 10);
      if (NK[k]) return NK[k];
      const n = { id: N.length, x, z, o: null, e: [] as any[] };
      N.push(n);
      NK[k] = n;
      return n;
    }
    function link(a: any, b: any, d: boolean) {
      const w = Math.hypot(a.x - b.x, a.z - b.z);
      a.e.push({ t: b, w });
      if (!d) b.e.push({ t: a, w });
    }
    function line(p: number[][], d: number, c: number) {
      for (let i = 0; i < p.length - 1; i++) {
        const [ax, az] = p[i];
        const [ex, ez] = p[i + 1];
        const L = Math.hypot(ex - ax, ez - az);
        if (L < 0.01) continue;
        const n = Math.max(1, Math.ceil(L / 2.4));
        let pr = nd(ax, az);
        for (let k = 1; k <= n; k++) {
          const cu = nd(ax + ((ex - ax) * k) / n, az + ((ez - az) * k) / n);
          link(pr, cu, !!d);
          pr = cu;
        }
        pl(az === ez ? L + 0.2 : 0.2, ax === ex ? L + 0.2 : 0.2, c, (ax + ex) / 2, (az + ez) / 2, 0.65, 0.03);
      }
    }

    const yel = 0xf2c230;
    const cn = 0x35c9ff;
    const wh = 0xf4f7fa;

    const effectivePickingAmrs = Math.max(1, Math.min(6, Math.round(pickingAmrsCount ?? 2)));
    const effectiveStagingAmrs = Math.max(1, Math.min(6, Math.round(stagingAmrsCount ?? 2)));
    const effectiveAmrSpeed = Math.max(0.5, Math.min(4.0, Number(amrSpeedMps ?? 1.5))) * 2.25;
    const effectiveInspectors = Math.max(1, Math.min(6, Math.round(inspectorsCount ?? 2)));
    const effectiveDockWorkers = Math.max(1, Math.min(8, Math.round(dockWorkersCount ?? 4)));
    const effectivePickers = Math.max(1, Math.min(10, Math.round(pickersCount ?? 2)));
    const effectivePackers = Math.max(1, Math.min(10, Math.round(packersCount ?? 2)));
    const effectiveNpcSpeed = Math.max(2.2, Math.min(6.0, Number(pickingRatePerMin ?? 3) * 1.15));

    const effectiveConveyors = Math.max(1, Math.min(3, Math.round(Number(conveyorCount ?? 2))));
    const beltZs: number[] =
      effectiveConveyors === 1
        ? [0.0]
        : effectiveConveyors === 2
          ? [-1.2, 1.6]
          : [-1.6, 0.6, 2.8];
    const pickingChargeZ = [5.4, 6.8, 8.2, 9.6, 11.0, 12.4].slice(0, effectivePickingAmrs);
    const maxPickChargeZ = Math.max(9.6, pickingChargeZ[pickingChargeZ.length - 1] + 1.2);
    const stagingChargeX = [-5.8, -4.3, -2.8, -1.3, 0.2, 1.7].slice(0, effectiveStagingAmrs);
    const stagingXDesc = stagingChargeX.slice().sort((a, b) => b - a);
    const deepZ = ZC - totalRackLen / 2 - 1.2;

    const westSpineZs = Array.from(new Set([maxPickChargeZ, ...pickingChargeZ, ...beltZs, 0])).sort((a, b) => b - a);
    line(
      westSpineZs.map((sz) => [-24, sz] as [number, number]),
      0,
      cn
    );
    pickingChargeZ.forEach((cz) => {
      line([[-24, cz], [-21.6, cz]], 0, wh);
    });
    const westReturnX = Math.min(-25.6, ZX[0] - 1.8);
    const inboundEntryX = 7.2;
    const inboundExitX = 21.0;
    const topBeltZ = Math.min(0, ...beltZs);
    line([[-24, topBeltZ], [-24, -9.5], [-24, -12.2]], 1, yel);
    const eastHighwayXs = Array.from(new Set([-24, ...ZX, inboundEntryX])).sort((a, b) => a - b);
    line(eastHighwayXs.map((x) => [x, -12.2]), 1, yel);

    const westHighwayXs = Array.from(new Set([westReturnX, -24, ...ZX, inboundEntryX, inboundExitX])).sort((a, b) => b - a);
    line(westHighwayXs.map((x) => [x, -14.0]), 1, cn);

    line([[inboundEntryX, -12.2], [inboundEntryX, -11.2], [inboundEntryX, -8.4], [inboundEntryX, -3.2]], 1, cn);
    line([[inboundEntryX, -11.2], ...inboundColXs.map((cx) => [cx, -11.2] as [number, number]), [inboundExitX, -11.2]], 1, cn);
    line([[inboundEntryX, -8.4], ...inboundColXs.map((cx) => [cx, -8.4] as [number, number]), [inboundExitX, -8.4]], 1, cn);
    line([[inboundEntryX, -3.2], ...inboundColXs.map((cx) => [cx, -3.2] as [number, number]), [inboundExitX, -3.2]], 1, cn);
    line([[inboundExitX, -3.2], [inboundExitX, -8.4], [inboundExitX, -11.2], [inboundExitX, -14.0]], 1, cn);

    ZX.forEach((zx) => {
      const bayZNodes = colOffsets
        .slice()
        .sort((a, b) => b - a)
        .map((dz) => [zx, ZC + dz]);
      line([[zx, -12.2], [zx, -14.0], ...bayZNodes, [zx, deepZ]], 1, wh);
    });
    line(
      [
        ...ZX.slice().reverse().map((x) => [x, deepZ]),
        [westReturnX, deepZ],
        [westReturnX, -14.0],
        [westReturnX, 0],
        [-24, 0],
      ],
      1,
      cn
    );

    const MAX_OUTBOUND_SLOTS = Math.max(6, Math.min(36, Math.round(Number(outboundCapacity ?? 36))));
    const outRowsCount =
      MAX_OUTBOUND_SLOTS <= 8
        ? 2
        : MAX_OUTBOUND_SLOTS <= 12
          ? 3
          : MAX_OUTBOUND_SLOTS <= 20
            ? 4
            : MAX_OUTBOUND_SLOTS <= 30
              ? 5
              : 6;
    const outSpanZ = outRowsCount <= 1 ? 0 : Math.min((outRowsCount - 1) * 2.5, 12.0);
    const outboundRowZs = Array.from({ length: outRowsCount }, (_, r) =>
      outRowsCount <= 1
        ? 5.75
        : Number((5.75 - outSpanZ / 2 + (outSpanZ * r) / (outRowsCount - 1)).toFixed(2))
    );
    const outMaxCols = Math.ceil(MAX_OUTBOUND_SLOTS / outRowsCount);
    const outSpanX = outMaxCols <= 1 ? 0 : Math.min((outMaxCols - 1) * 2.2, 9.5);
    const outboundColXs = Array.from({ length: outMaxCols }, (_, i) =>
      outMaxCols <= 1
        ? 14.5
        : Number((14.5 + outSpanX / 2 - (outSpanX * i) / (outMaxCols - 1)).toFixed(2))
    );

    const outboundSlotLayout: Array<{ x: number; z: number; rowIdx: number }> = [];
    {
      let rem = MAX_OUTBOUND_SLOTS;
      for (let r = 0; r < outRowsCount; r++) {
        const rowsLeft = outRowsCount - r;
        const countInRow = Math.ceil(rem / rowsLeft);
        rem -= countInRow;
        const rowSpanX = countInRow <= 1 ? 0 : Math.min((countInRow - 1) * 2.2, 9.5);
        for (let c = 0; c < countInRow; c++) {
          const sx =
            countInRow <= 1
              ? 14.5
              : Number((14.5 + rowSpanX / 2 - (rowSpanX * c) / (countInRow - 1)).toFixed(2));
          outboundSlotLayout.push({ x: sx, z: outboundRowZs[r], rowIdx: r });
        }
      }
    }

    const PZ = [0.0, 1.35, 2.7, 4.05];
    line(
      [[-7, 5.3], [-7, 4.05], [-7, 2.7], [-7, 1.35], [-7, 0.0], [-7, -2.5], [5, -2.5], ...outboundRowZs.map((rz) => [5, rz] as [number, number])],
      1,
      yel
    );
    for (let r = 0; r < outRowsCount; r++) {
      const rz = outboundRowZs[r];
      const rowStopXs = outboundSlotLayout
        .filter((sl) => sl.rowIdx === r)
        .map((sl) => Number((sl.x - 2.2).toFixed(2)))
        .sort((a, b) => a - b);
      line([[2.8, rz], [5, rz], ...rowStopXs.map((sx) => [sx, rz] as [number, number])], 0, wh);
    }
    const stagingReturnZs = Array.from(new Set([...outboundRowZs, 5.3])).sort((a, b) => a - b);
    line(stagingReturnZs.map((rz) => [2.8, rz]), 0, cn);
    line([[2.8, 5.3], ...stagingXDesc.map((sx) => [sx, 5.3]), [-7, 5.3]], 1, cn);
    stagingChargeX.forEach((sx) => {
      line([[sx, 5.3], [sx, 7.6], [sx, 12]], 0, wh);
    });

    const nn = (x: number, z: number) => N.reduce((b, n) => (Math.hypot(n.x - x, n.z - z) < Math.hypot(b.x - x, b.z - z) ? n : b));
    function isNodeNearOtherAmr(node: any, self: any, radius = 1.12): boolean {
      for (const o of ag) {
        if (o !== self && o.type !== 'n') {
          if (Math.hypot(o.x - node.x, o.z - node.z) < radius) return true;
        }
      }
      return false;
    }

    function plan(a: any, g: any, avoidNode?: any, startNode?: any) {
      const origin = startNode || a.nd;
      const D = new Array(N.length).fill(1e9);
      const P: number[] = [];
      const dn: number[] = [];
      D[origin.id] = 0;
      for (; ;) {
        let u = -1, m = 1e9;
        for (let i = 0; i < N.length; i++) {
          if (!dn[i] && D[i] < m) {
            m = D[i];
            u = i;
          }
        }
        if (u < 0 || u === g.id) break;
        dn[u] = 1;
        for (const e of N[u].e) {
          const t = e.t;
          const occupiedPenalty = t.o && t.o !== a ? 85 : 0;
          const proxPenalty = t !== g && isNodeNearOtherAmr(t, a, 1.12) ? 45 : 0;
          const avoidPenalty = avoidNode && t === avoidNode ? 180 : 0;
          const c = D[u] + e.w + occupiedPenalty + proxPenalty + avoidPenalty;
          if (c < D[t.id]) {
            D[t.id] = c;
            P[t.id] = u;
          }
        }
      }
      if (D[g.id] >= 1e9) return [];
      const r: any[] = [];
      for (let i = g.id; i !== origin.id; i = P[i]) r.unshift(N[i]);
      return r;
    }
    function goTo(a: any, g: any, f?: () => void) {
      a.goal = g;
      a.fn = f;
      a.rt = plan(a, g);
      a.bt = 0;
      a.mvg = false;
    }
    const goN = (a: any, x: number, z: number, f?: () => void) => goTo(a, nn(x, z), f);

    interface BeltLineObj {
      idx: number;
      z: number;
      lamp: THREE.MeshBasicMaterial;
      laser: THREE.Mesh;
      lock: any;
    }
    const belts: BeltLineObj[] = beltZs.map((bz, idx) => {
      bx(10.5, 0.3, 1.4, 0, -17.75, 0.15, bz, scene, M(0x333b45));
      for (const dz of [-0.74, 0.74]) bx(10.5, 0.08, 0.09, 0, -17.75, 0.34, bz + dz, scene, M(0xf2c230));
      for (const dz of [-0.92, 0.92]) bx(0.16, 2.2, 0.16, 0, PX, 1.1, bz + dz, scene, M(0xf2c230));
      bx(0.28, 0.24, 2.0, 0, PX, 2.3, bz, scene, M(0xf2c230));
      const bLamp = new THREE.MeshBasicMaterial({ color: 0xff3b3b });
      bx(0.28, 0.16, 0.45, 0, PX, 2.1, bz, scene, bLamp);
      const bLaser = new THREE.Mesh(
        new THREE.PlaneGeometry(1.8, 0.04),
        new THREE.MeshBasicMaterial({ color: 0xff2a2a, side: 2 })
      );
      bLaser.rotation.y = Math.PI / 2;
      bLaser.position.set(PX, 0.9, bz);
      bLaser.visible = false;
      scene.add(bLaser);
      return { idx, z: bz, lamp: bLamp, laser: bLaser, lock: null };
    });
    const beltZoneCenterZ = (beltZs[0] + beltZs[beltZs.length - 1]) / 2;
    const beltZoneDepth = Math.max(4.4, beltZs[beltZs.length - 1] - beltZs[0] + 2.8);
    pl(11.4, beltZoneDepth, 0x2f6fed, -17.75, beltZoneCenterZ, 0.12);
    bx(1.8, 0.8, 0.9, 0, -18, 0.4, 5.2, scene, M(0x6b7684));
    bx(0.9, 0.5, 0.08, 0, -18, 1.15, 5.0, scene, M(0x111820));
    bx(2.4, 0.82, 1.1, 0, -12.6, 0.41, 5.2, scene, M(0x7c3aed));
    bx(2.5, 0.08, 1.2, 0, -12.6, 0.84, 5.2, scene, M(0xe2e8f0));

    const quarantineX = -18.5;
    const quarantineZ = 7.4;
    pl(3.8, 2.8, 0xef4444, quarantineX, quarantineZ, 0.2, 0.025);
    edge(3.8, 2.8, quarantineX, quarantineZ, 0xfef08a);
    bx(1.5, 0.78, 0.8, 0, quarantineX - 0.9, 0.39, quarantineZ + 0.85, scene, M(0xb91c1c));
    label('KHU CÁCH LY HÀNG LỖI KCS (BĂNG TẢI)', quarantineX, 2.6, quarantineZ + 1.35, 4.6, 'rgba(220, 38, 38, 0.95)');

    pl(3.0, 5.8, 0x2fd16b, -9.5, 2.0, 0.2, 0.03);
    edge(3.0, 5.8, -9.5, 2.0, 0x2fd16b);

    const piles = PZ.map((z) => ({ x: -9.5, z, st: [] as any[], pend: 0, pl: null as any, bl: null as any }));
    pl(12, 14.4, 0x2fb86b, 14.5, 5.75, 0.12);
    edge(12, 14.4, 14.5, 5.75, 0xf2c230);

    const slots: any[] = [];
    outboundSlotLayout.forEach((pos) => {
      const { x: cx, z: cz } = pos;
      const slot = { x: cx, z: cz, c: null as any, res: false, ro: null as any, code: `TK${String(slots.length + 1).padStart(2, '0')}` };
      slots.push(slot);
      bx(1.24, 0.03, 1.24, 0, cx, 0.015, cz, scene, M(0x334155));
      edge(1.32, 1.32, cx, cz, 0x86efac);

      const m = new THREE.Mesh(new THREE.PlaneGeometry(1.26, 1.26), new THREE.MeshBasicMaterial({ color: 0xffd400, transparent: true, opacity: 0.55, depthWrite: false }));
      m.rotation.x = -Math.PI / 2;
      m.position.set(cx, 0.05, cz);
      m.visible = false;
      scene.add(m);
      (slot as any).mk = m;

      const h = new THREE.Mesh(new THREE.PlaneGeometry(1.26, 1.26), hitMat);
      h.rotation.x = -Math.PI / 2;
      h.position.set(cx, 0.06, cz);
      h.userData.slot = slot;
      scene.add(h);
    });

    for (const cz of pickingChargeZ) {
      pl(2.0, 1.5, 0x35e08a, -21.6, cz, 0.5, 0.035);
    }
    for (const sx of stagingChargeX) {
      pl(1.4, 1.8, 0x35e08a, sx, 12, 0.5, 0.035);
    }

    label(
      'KHU 1: KHO KỆ HÀNG LƯU TRỮ (ROLE 2 · TỒN KHO & SẮP XẾP SKU)',
      zone1CenterX,
      rackPostHeight + 2.2,
      ZC - totalRackLen / 2 - 0.6,
      6.0,
      'rgba(29, 78, 216, 0.94)'
    );
    label(
      'KHU 2: TRUNG TÂM KCS & ĐÓNG GÓI (ROLE 1 · VẬN HÀNH)',
      -16.2,
      4.8,
      -2.6,
      5.8,
      'rgba(4, 120, 87, 0.94)'
    );
    label(
      'KHU 3: BÃI TẬP KẾT NHẬP / XUẤT & DOCK (ROLE 3 · LOGISTICS)',
      16.5,
      4.8,
      -11.2,
      5.8,
      'rgba(180, 83, 9, 0.94)'
    );

    label('BĂNG TẢI + CỔNG QUÉT KCS', -16.5, 3.6, -0.5, 6);
    label('KHÂU ĐÓNG GÓI & BÀN GIAO', -9.8, 3.2, 5.8, 6);
    label(`${MAX_OUTBOUND_SLOTS} Ô TẬP KẾT XUẤT (TK01 - TK${String(MAX_OUTBOUND_SLOTS).padStart(2, '0')})`, 14.5, 3.5, 12.8, 6.2);
    label('CỬA DOCK TRẢ HÀNG LỖI (RTV)', 27.5, 7.5, RTV_DOCK_Z, 6.4, 'rgba(220, 38, 38, 0.96)');
    label('CỬA DOCK NHẬP HÀNG (INBOUND)', 27.5, 7.5, IN_DOCK_Z, 6.6, 'rgba(2, 132, 199, 0.95)');
    label('CỬA DOCK XUẤT HÀNG (OUTBOUND)', 27.5, 7.5, 0.5, 6.6, 'rgba(180, 83, 9, 0.95)');
    label('TRẠM SẠC AMR', -3.5, 2.2, 13.8, 5);
    label('TRẠM SẠC AMR KHO', -21.6, 2.2, 9.6, 5.2);

    const roadMat = M(0x334155, { roughness: 0.95 });
    const dashMat = M(0xf8fafc, { roughness: 0.6 });
    const yellowLineMat = M(0xfacc15, { roughness: 0.6 });

    bx(51, 0.06, 5.6, 0, 54.5, -0.07, 0, scene, roadMat);
    bx(43, 0.06, 4.2, 0, 50.5, -0.07, RTV_DOCK_Z, scene, roadMat);
    const rtvDashMat = M(0xfca5a5, { roughness: 0.6 });
    for (let rx = 31; rx <= 69; rx += 3.6) {
      bx(1.8, 0.02, 0.14, 0, rx, -0.03, RTV_DOCK_Z, scene, rtvDashMat);
    }
    for (let rx = 31; rx <= 76; rx += 3.6) {
      bx(1.8, 0.02, 0.16, 0, rx, -0.03, 0, scene, yellowLineMat);
    }

    bx(27, 0.06, 4.4, 0, 42.5, -0.07, IN_DOCK_Z, scene, roadMat);
    for (let rx = 31; rx <= 53; rx += 3.6) {
      bx(1.6, 0.02, 0.14, 0, rx, -0.03, IN_DOCK_Z, scene, dashMat);
    }

    bx(4.8, 0.06, 17, 0, 56, -0.07, -7.5, scene, roadMat);
    bx(20, 0.06, 4.8, 0, 66, -0.07, -15, scene, roadMat);
    for (let rz = -3; rz >= -13; rz -= 3.2) {
      bx(0.15, 0.02, 1.5, 0, 56, -0.03, rz, scene, dashMat);
    }
    for (let rx = 59; rx <= 72; rx += 3.2) {
      bx(1.5, 0.02, 0.15, 0, rx, -0.03, -15, scene, dashMat);
    }

    bx(4.8, 0.06, 16, 0, 56, -0.07, 7, scene, roadMat);
    bx(20, 0.06, 4.8, 0, 66, -0.07, 14, scene, roadMat);
    for (let rz = 3; rz <= 12; rz += 3.2) {
      bx(0.15, 0.02, 1.5, 0, 56, -0.03, rz, scene, dashMat);
    }
    for (let rx = 59; rx <= 72; rx += 3.2) {
      bx(1.5, 0.02, 0.15, 0, rx, -0.03, 14, scene, dashMat);
    }

    const buildTree = (tx: number, tz: number) => {
      cy(0.22, 1.4, 0x78350f, tx, 0.7, tz, scene, 0);
      cy(1.1, 2.2, 0x15803d, tx, 2.3, tz, scene, 0);
    };

    bx(8.5, 0.12, 9.5, 0, 79.5, -0.04, -15, scene, M(0xcbd5e1));
    bx(6.8, 5.2, 7.6, 0, 80.2, 2.6, -15, scene, M(0xf8fafc));
    bx(7.2, 0.4, 8.0, 0, 80.2, 5.3, -15, scene, M(0x0284c7));
    bx(0.2, 1.2, 4.8, 0, 76.7, 3.2, -15, scene, M(0x38bdf8));
    bx(0.2, 2.2, 2.6, 0, 76.7, 1.1, -15, scene, M(0x1e293b));
    bx(0.25, 1.2, 0.35, 0, 76.68, 4.5, -15, scene, M(0xef4444));
    bx(0.25, 0.35, 1.2, 0, 76.68, 4.5, -15, scene, M(0xef4444));
    buildTree(75.5, -20.5);
    buildTree(84.5, -20.5);
    const beaconA = bx(3.8, 0.05, 3.8, 0, 73.5, -0.02, -15, scene, M(0x38bdf8, { transparent: true, opacity: 0.35 }));
    label('🏥 KHU A: NỘI THÀNH (SIÊU THỊ / BV)', 80.2, 7.2, -15, 7.2, 'rgba(2, 132, 199, 0.94)');

    bx(9.5, 0.12, 11, 0, 83.5, -0.04, 0, scene, M(0xd6d3d1));
    bx(5.6, 3.2, 5.8, 0, 83.2, 1.6, 0, scene, M(0xfef3c7));
    const roofB1 = bx(4.5, 4.5, 6.2, 0, 83.2, 3.4, 0, scene, M(0xdc2626));
    roofB1.rotation.z = Math.PI / 4;
    bx(0.2, 1.8, 1.4, 0, 80.3, 0.9, 0, scene, M(0x78350f));
    bx(0.2, 1.1, 1.2, 0, 80.3, 1.8, -1.7, scene, M(0xfde047));
    bx(0.2, 1.1, 1.2, 0, 80.3, 1.8, 1.7, scene, M(0xfde047));
    buildTree(80.5, -5.2);
    buildTree(80.5, 5.2);
    const beaconB = bx(3.8, 0.05, 3.8, 0, 77.2, -0.02, 0, scene, M(0xf59e0b, { transparent: true, opacity: 0.35 }));
    label('🏠 KHU B: NGOẠI Ô (NHÀ KHÁCH HÀNG)', 83.2, 7.2, 0, 7.2, 'rgba(180, 83, 9, 0.94)');

    bx(8.5, 0.12, 9.5, 0, 79.5, -0.04, 14, scene, M(0xcbd5e1));
    bx(6.8, 6.4, 7.4, 0, 80.2, 3.2, 14, scene, M(0x1e293b));
    bx(7.1, 0.35, 7.7, 0, 80.2, 6.5, 14, scene, M(0x10b981));
    bx(0.2, 1.1, 5.4, 0, 76.7, 4.8, 14, scene, M(0x34d399));
    bx(0.2, 1.1, 5.4, 0, 76.7, 3.1, 14, scene, M(0x38bdf8));
    bx(0.2, 2.0, 2.8, 0, 76.7, 1.0, 14, scene, M(0x475569));
    buildTree(75.5, 19.5);
    buildTree(84.5, 19.5);
    const beaconC = bx(3.8, 0.05, 3.8, 0, 73.5, -0.02, 14, scene, M(0x10b981, { transparent: true, opacity: 0.35 }));
    label('🏢 KHU C: KHU CÔNG NGHỆ (KCN)', 80.2, 8.2, 14, 7.2, 'rgba(4, 120, 87, 0.94)');

    const destBeacons: Record<'A' | 'B' | 'C', THREE.Mesh> = { A: beaconA, B: beaconB, C: beaconC };

    const sharedWaybillTex = (() => {
      const c = document.createElement('canvas');
      c.width = 512;
      c.height = 360;
      const g = c.getContext('2d')!;
      g.fillStyle = '#ffffff';
      g.fillRect(0, 0, 512, 360);
      g.strokeStyle = '#0f172a';
      g.lineWidth = 10;
      g.strokeRect(8, 8, 496, 344);
      g.fillStyle = '#1e3a8a';
      g.fillRect(14, 14, 484, 62);
      g.fillStyle = '#ffffff';
      g.font = 'bold 30px system-ui, sans-serif';
      g.fillText('LOGISIM EXPRESS • KCS OK', 28, 55);
      g.fillStyle = '#0f172a';
      g.fillRect(392, 92, 92, 92);
      g.fillStyle = '#ffffff';
      g.fillRect(404, 104, 68, 68);
      g.fillStyle = '#0f172a';
      g.fillRect(414, 114, 20, 20);
      g.fillRect(442, 114, 20, 20);
      g.fillRect(414, 142, 20, 20);
      g.fillRect(446, 146, 16, 16);
      g.fillStyle = '#0f172a';
      g.font = 'bold 26px monospace';
      g.fillText('WB-2026-WMS-01', 28, 122);
      g.fillStyle = '#334155';
      g.font = 'bold 20px system-ui, sans-serif';
      g.fillText('PRIORITY • QC VERIFIED', 28, 158);
      g.fillStyle = '#10b981';
      g.fillRect(28, 174, 160, 12);
      const bars = [8, 4, 12, 4, 6, 10, 4, 8, 14, 4, 6, 8, 4, 12, 6, 4, 10, 4, 8, 6, 12, 4, 6, 10, 8, 4, 12];
      let bxPos = 28;
      g.fillStyle = '#0f172a';
      bars.forEach((bw, idx) => {
        if (idx % 2 === 0) g.fillRect(bxPos, 204, bw * 1.9, 102);
        bxPos += bw * 2.15;
      });
      g.font = 'bold 22px monospace';
      g.fillText('893-6012-4490-8821', 120, 336);
      const tex = new THREE.CanvasTexture(c);
      tex.needsUpdate = true;
      return tex;
    })();

    const kcsScissorsGroup = new THREE.Group();
    kcsScissorsGroup.visible = false;
    const steelMat = M(0xe2e8f0, { metalness: 0.88, roughness: 0.16 });
    const gripOrangeMat = M(0xf97316, { roughness: 0.4 });
    const scisPivot = new THREE.Group();
    const scisScrew = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.045, 14), M(0x94a3b8, { metalness: 0.9, roughness: 0.2 }));
    scisScrew.rotation.z = Math.PI / 2;
    scisPivot.add(scisScrew);

    const scisBladeA = new THREE.Group();
    bx(0.014, 0.036, 0.36, 0, -0.009, 0.01, -0.18, scisBladeA, steelMat);
    const tipA = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.09, 4), steelMat);
    tipA.rotation.x = -Math.PI / 2;
    tipA.position.set(-0.009, 0.01, -0.40);
    scisBladeA.add(tipA);
    bx(0.024, 0.032, 0.15, 0, -0.009, 0.014, 0.08, scisBladeA, gripOrangeMat);
    const ringA = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.016, 10, 20), gripOrangeMat);
    ringA.rotation.y = Math.PI / 2;
    ringA.position.set(-0.009, 0.048, 0.21);
    scisBladeA.add(ringA);
    scisPivot.add(scisBladeA);

    const scisBladeB = new THREE.Group();
    bx(0.014, 0.036, 0.36, 0, 0.009, -0.01, -0.18, scisBladeB, steelMat);
    const tipB = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.09, 4), steelMat);
    tipB.rotation.x = -Math.PI / 2;
    tipB.position.set(0.009, -0.01, -0.40);
    scisBladeB.add(tipB);
    bx(0.024, 0.032, 0.15, 0, 0.009, -0.014, 0.08, scisBladeB, gripOrangeMat);
    const ringB = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.016, 10, 20), gripOrangeMat);
    ringB.rotation.y = Math.PI / 2;
    ringB.position.set(0.009, -0.048, 0.21);
    scisBladeB.add(ringB);
    scisPivot.add(scisBladeB);

    const scisCutGlintMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const scisCutGlint = new THREE.Mesh(new THREE.RingGeometry(0.03, 0.09, 18), scisCutGlintMat);
    scisCutGlint.rotation.x = -Math.PI / 2;
    scisCutGlint.position.set(0, -0.02, -0.18);
    scisPivot.add(scisCutGlint);

    kcsScissorsGroup.add(scisPivot);
    scene.add(kcsScissorsGroup);

    const kcsTapeGunGroup = new THREE.Group();
    kcsTapeGunGroup.visible = false;
    const tapeGunBodyMat = M(0xdc2626, { metalness: 0.25, roughness: 0.35 });
    const tapeGunGripMat = M(0x1e293b, { roughness: 0.7 });
    bx(0.28, 0.14, 0.022, 0, -0.02, 0.19, 0.088, kcsTapeGunGroup, tapeGunBodyMat);
    bx(0.28, 0.14, 0.022, 0, -0.02, 0.19, -0.088, kcsTapeGunGroup, tapeGunBodyMat);
    bx(0.16, 0.026, 0.19, 0, 0.06, 0.25, 0, kcsTapeGunGroup, tapeGunBodyMat);
    const gunHandle = bx(0.075, 0.24, 0.075, 0, -0.19, 0.28, 0, kcsTapeGunGroup, tapeGunGripMat);
    gunHandle.rotation.z = 0.42;
    const tapeGunRoll = new THREE.Group();
    tapeGunRoll.position.set(-0.04, 0.19, 0);
    const tapeBand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.135, 0.135, 0.145, 24),
      M(0xfacc15, { roughness: 0.3 })
    );
    tapeBand.rotation.x = Math.PI / 2;
    tapeGunRoll.add(tapeBand);
    const tapeCore = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068, 0.068, 0.152, 18),
      M(0xf8fafc, { roughness: 0.6 })
    );
    tapeCore.rotation.x = Math.PI / 2;
    tapeGunRoll.add(tapeCore);
    bx(0.11, 0.018, 0.158, 0, 0, 0, 0, tapeGunRoll, M(0x94a3b8));
    bx(0.018, 0.11, 0.158, 0, 0, 0, 0, tapeGunRoll, M(0x94a3b8));
    kcsTapeGunGroup.add(tapeGunRoll);
    const pressRoller = new THREE.Mesh(
      new THREE.CylinderGeometry(0.038, 0.038, 0.16, 16),
      M(0x0f172a, { roughness: 0.85 })
    );
    pressRoller.rotation.x = Math.PI / 2;
    pressRoller.position.set(0.13, 0.038, 0);
    kcsTapeGunGroup.add(pressRoller);
    bx(0.045, 0.018, 0.165, 0, 0.17, 0.085, 0, kcsTapeGunGroup, steelMat);
    const tapeWeb = bx(0.18, 0.008, 0.138, 0, 0.05, 0.085, 0, kcsTapeGunGroup, M(0xfde047));
    tapeWeb.rotation.z = -0.58;
    scene.add(kcsTapeGunGroup);

    const kcsLabelToolGroup = new THREE.Group();
    kcsLabelToolGroup.visible = false;
    bx(0.44, 0.06, 0.34, 0, 0, 0.05, 0, kcsLabelToolGroup, M(0x1e293b, { roughness: 0.4 }));
    bx(0.40, 0.035, 0.30, 0, 0, 0.095, 0, kcsLabelToolGroup, M(0x2563eb, { roughness: 0.35 }));
    const stampStem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.042, 0.052, 0.24, 14),
      M(0x334155, { roughness: 0.5 })
    );
    stampStem.position.set(0, 0.23, 0);
    kcsLabelToolGroup.add(stampStem);
    const stampKnob = new THREE.Mesh(
      new THREE.SphereGeometry(0.068, 16, 12),
      M(0x1d4ed8, { roughness: 0.35 })
    );
    stampKnob.position.set(0, 0.36, 0);
    kcsLabelToolGroup.add(stampKnob);
    const labelStampLedMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
    bx(0.28, 0.02, 0.045, 0, 0, 0.115, 0.12, kcsLabelToolGroup, labelStampLedMat);
    const heldLabelMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.38, 0.28),
      new THREE.MeshBasicMaterial({ map: sharedWaybillTex, side: THREE.DoubleSide })
    );
    heldLabelMesh.rotation.x = -Math.PI / 2;
    heldLabelMesh.position.set(0, 0.012, 0);
    kcsLabelToolGroup.add(heldLabelMesh);
    scene.add(kcsLabelToolGroup);

    const labelStampRingMat = new THREE.MeshBasicMaterial({
      color: 0x10b981,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const labelStampRing = new THREE.Mesh(new THREE.RingGeometry(0.14, 0.22, 28), labelStampRingMat);
    labelStampRing.rotation.x = -Math.PI / 2;
    labelStampRing.visible = false;
    scene.add(labelStampRing);

    let activeBeltToolAnim: {
      type: 'CUT_WRAP' | 'APPLY_TAPE' | 'APPLY_LABEL';
      box: THREE.Group;
      t: number;
      dur: number;
      onDone: () => void;
    } | null = null;

    function abortBeltToolAnim() {
      activeBeltToolAnim = null;
      kcsScissorsGroup.visible = false;
      kcsTapeGunGroup.visible = false;
      kcsLabelToolGroup.visible = false;
      labelStampRing.visible = false;
      scisCutGlintMat.opacity = 0;
    }

    const sharedSideLabelTex = (() => {
      const cv = document.createElement('canvas');
      cv.width = 128;
      cv.height = 96;
      const ctx = cv.getContext('2d')!;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, 128, 96);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(6, 6, 116, 22);
      ctx.fillStyle = '#0f172a';
      for (let i = 0; i < 16; i++) {
        ctx.fillRect(10 + i * 7, 36, i % 2 === 0 ? 4 : 2, 46);
      }
      const tex = new THREE.CanvasTexture(cv);
      tex.needsUpdate = true;
      return tex;
    })();
    const sharedSideLabelMat = new THREE.MeshBasicMaterial({ map: sharedSideLabelTex });
    const sharedSideLabelGeoX = new THREE.BoxGeometry(0.01, 0.30, 0.42);
    const sharedSideLabelGeoZ = new THREE.BoxGeometry(0.42, 0.30, 0.01);
    const sharedTopBadgeGeo = new THREE.PlaneGeometry(0.32, 0.24);
    const sharedHitGeo = new THREE.BoxGeometry(1.16, 1.04, 1.16);

    const sharedBorderCageGeo = (() => {
      const bw = 0.99;
      const bh = 0.84;
      const bd = 0.99;
      const bt = 0.046;
      const byCenter = 0.54;
      const byTop = byCenter + bh / 2;
      const byBot = byCenter - bh / 2;
      const parts: Array<{ w: number; h: number; d: number; x: number; y: number; z: number }> = [];
      [byBot, byTop].forEach((ry) => {
        [-bd / 2, bd / 2].forEach((rz) => {
          parts.push({ w: bw + bt, h: bt, d: bt, x: 0, y: ry, z: rz });
        });
        [-bw / 2, bw / 2].forEach((rx) => {
          parts.push({ w: bt, h: bt, d: bd + bt, x: rx, y: ry, z: 0 });
        });
      });
      [-bw / 2, bw / 2].forEach((rx) => {
        [-bd / 2, bd / 2].forEach((rz) => {
          parts.push({ w: bt, h: bh, d: bt, x: rx, y: byCenter, z: rz });
        });
      });

      const positions: number[] = [];
      const indices: number[] = [];
      let vOffset = 0;
      for (const p of parts) {
        const g = new THREE.BoxGeometry(p.w, p.h, p.d);
        g.translate(p.x, p.y, p.z);
        const posAttr = g.getAttribute('position');
        for (let i = 0; i < posAttr.count; i++) {
          positions.push(posAttr.getX(i), posAttr.getY(i), posAttr.getZ(i));
        }
        const idxAttr = g.getIndex();
        if (idxAttr) {
          for (let i = 0; i < idxAttr.count; i++) {
            indices.push(idxAttr.getX(i) + vOffset);
          }
        }
        vOffset += posAttr.count;
        g.dispose();
      }
      const merged = new THREE.BufferGeometry();
      merged.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      merged.setIndex(indices);
      return merged;
    })();

    function mkCargo() {
      const g = new THREE.Group();
      const boxCol = cols[(Math.random() * 3) | 0];
      const boxMat = M(boxCol);

      if (wmsAutoScenario) {
        bx(1.1, 0.15, 1.1, 0, 0, 0.075, 0, g, M(0x8a6a3f));
        bx(0.95, 0.78, 0.95, 0, 0, 0.54, 0, g, boxMat);

        const innerGoods = new THREE.Group();
        bx(0.76, 0.42, 0.76, 0, 0, 0.48, 0, innerGoods, M(0xd8bc9c));
        innerGoods.visible = false;
        g.add(innerGoods);

        const flapL = new THREE.Group();
        flapL.position.set(-0.475, 0.93, 0);
        bx(0.475, 0.04, 0.95, 0, 0.2375, 0, 0, flapL, boxMat);
        g.add(flapL);

        const flapR = new THREE.Group();
        flapR.position.set(0.475, 0.93, 0);
        bx(0.475, 0.04, 0.95, 0, -0.2375, 0, 0, flapR, boxMat);
        g.add(flapR);

        const flapT = new THREE.Group();
        flapT.position.set(0, 0.94, -0.475);
        g.add(flapT);

        const flapB = new THREE.Group();
        flapB.position.set(0, 0.94, 0.475);
        g.add(flapB);

        const lm = new THREE.MeshBasicMaterial({ color: 0x2563eb });
        const topBadge = new THREE.Mesh(sharedTopBadgeGeo, lm);
        topBadge.rotation.x = -Math.PI / 2;
        topBadge.position.set(-0.23, 0.025, 0.16);
        flapR.add(topBadge);

        const westLabel = new THREE.Mesh(sharedSideLabelGeoX, sharedSideLabelMat);
        westLabel.position.set(-0.478, 0.58, 0);
        g.add(westLabel);

        const southLabel = new THREE.Mesh(sharedSideLabelGeoZ, sharedSideLabelMat);
        southLabel.position.set(0, 0.58, 0.478);
        g.add(southLabel);

        const outerWrap = new THREE.Group();
        const outerWrapFilmMat = M(0xe0f2fe, { transparent: true, opacity: 0.36, roughness: 0.2 });
        const outerWrapFilm = bx(0.99, 0.82, 0.99, 0, 0, 0.55, 0, outerWrap, outerWrapFilmMat);
        const outerWrapTape = bx(0.16, 0.018, 0.99, 0, 0, 0.968, 0, outerWrap, M(0x94a3b8));
        outerWrap.visible = false;
        g.add(outerWrap);

        const sealTape = bx(0.96, 0.016, 0.14, 0, 0, 0.962, 0, g, M(0xfacc15, { roughness: 0.35 }));
        sealTape.visible = false;

        const newShipLabel = new THREE.Group();
        newShipLabel.position.set(0.22, 0.966, -0.22);
        const labelMesh = new THREE.Mesh(
          getBoxGeo(0.38, 0.012, 0.28),
          new THREE.MeshBasicMaterial({ map: sharedWaybillTex })
        );
        newShipLabel.add(labelMesh);
        newShipLabel.visible = false;
        g.add(newShipLabel);

        const borderMat = new THREE.MeshBasicMaterial({ color: 0x2563eb });
        const borderGroup = new THREE.Mesh(sharedBorderCageGeo, borderMat);
        borderGroup.castShadow = false;
        borderGroup.receiveShadow = false;
        g.add(borderGroup);

        const cargoHit = new THREE.Mesh(sharedHitGeo, hitMat);
        cargoHit.position.set(0, 0.52, 0);
        g.add(cargoHit);

        g.userData = {
          lm,
          borderGroup,
          borderMat,
          flapL,
          flapR,
          flapT,
          flapB,
          outerWrap,
          outerWrapFilm,
          outerWrapFilmMat,
          outerWrapTape,
          innerGoods,
          sealTape,
          newShipLabel,
          openAmt: 0,
          targetOpen: 0,
          flapAmts: { L: 0, R: 0, T: 0, B: 0 },
          flapTargets: null as null | { L: number; R: number; T: number; B: number },
          tapeScale: 0,
          targetTapeScale: 0,
          beltIdx: 0,
          slowOpen: false,
          s: 'shelf',
          res: false,
          b: false,
          sc: false,
          t: 0,
          slot: null,
        };
        scene.add(g);
        cargos.push(g);
        return g;
      }

      bx(1.1, 0.15, 1.1, 0, 0, 0.075, 0, g, M(0x8a6a3f));
      bx(0.84, 0.06, 0.84, 0, 0, 0.18, 0, g, M(0x5c4228));
      bx(0.95, 0.78, 0.06, 0, 0, 0.54, 0.445, g, boxMat);
      bx(0.95, 0.78, 0.06, 0, 0, 0.54, -0.445, g, boxMat);
      bx(0.06, 0.78, 0.83, 0, 0.445, 0.54, 0, g, boxMat);
      bx(0.06, 0.78, 0.83, 0, -0.445, 0.54, 0, g, boxMat);

      const innerGoods = new THREE.Group();
      bx(0.82, 0.04, 0.82, 0, 0, 0.24, 0, innerGoods, M(0xf1f5f9));
      const subBoxMat = M(0xd8bc9c);
      const strapMat = M(0xf8fafc);
      for (const ix of [-0.22, 0.22]) {
        for (const iz of [-0.24, 0, 0.24]) {
          bx(0.36, 0.44, 0.22, 0, ix, 0.47, iz, innerGoods, subBoxMat);
          bx(0.365, 0.015, 0.04, 0, ix, 0.695, iz, innerGoods, strapMat);
        }
      }
      bx(0.76, 0.02, 0.74, 0, 0, 0.70, 0, innerGoods, M(0xf8fafc, { transparent: true, opacity: 0.92 }));
      bx(0.34, 0.01, 0.24, 0, 0, 0.715, 0, innerGoods, M(0xffffff));
      bx(0.28, 0.012, 0.04, 0, 0, 0.718, -0.07, innerGoods, M(0x1e293b));
      bx(0.24, 0.012, 0.02, 0, -0.02, 0.718, 0.0, innerGoods, M(0x64748b));
      bx(0.20, 0.012, 0.02, 0, -0.04, 0.718, 0.05, innerGoods, M(0x94a3b8));
      g.add(innerGoods);

      const flapL = new THREE.Group();
      flapL.position.set(-0.475, 0.93, 0);
      bx(0.475, 0.04, 0.95, 0, 0.2375, 0, 0, flapL, boxMat);
      g.add(flapL);

      const flapR = new THREE.Group();
      flapR.position.set(0.475, 0.93, 0);
      bx(0.475, 0.04, 0.95, 0, -0.2375, 0, 0, flapR, boxMat);
      g.add(flapR);

      const lm = new THREE.MeshBasicMaterial({ color: 0xff9d2e });
      const l = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.24), lm);
      l.rotation.x = -Math.PI / 2;
      l.position.set(-0.23, 0.025, 0.16);
      flapR.add(l);

      const sideLabelWest = new THREE.Group();
      sideLabelWest.position.set(-0.478, 0.58, 0);
      bx(0.008, 0.30, 0.42, 0, 0, 0, 0, sideLabelWest, M(0xffffff));
      const westStatusStrip = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.06, 0.38), lm);
      westStatusStrip.position.set(-0.002, 0.10, 0);
      sideLabelWest.add(westStatusStrip);
      [-0.14, -0.10, -0.07, -0.03, 0.01, 0.05, 0.08, 0.12, 0.15].forEach((bz, bi) => {
        bx(0.01, 0.12, bi % 2 === 0 ? 0.018 : 0.01, 0, -0.002, -0.04, bz, sideLabelWest, M(0x0f172a));
      });
      g.add(sideLabelWest);

      const sideLabelSouth = new THREE.Group();
      sideLabelSouth.position.set(0, 0.58, 0.478);
      bx(0.42, 0.30, 0.008, 0, 0, 0, 0, sideLabelSouth, M(0xffffff));
      const southStatusStrip = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.06, 0.01), lm);
      southStatusStrip.position.set(0, 0.10, 0.002);
      sideLabelSouth.add(southStatusStrip);
      [-0.14, -0.09, -0.04, 0.0, 0.05, 0.10, 0.14].forEach((bxOff, bi) => {
        bx(bi % 2 === 0 ? 0.018 : 0.01, 0.12, 0.01, 0, bxOff, -0.04, 0.002, sideLabelSouth, M(0x0f172a));
      });
      g.add(sideLabelSouth);

      const sideLabelNorth = new THREE.Group();
      sideLabelNorth.position.set(0, 0.58, -0.478);
      bx(0.42, 0.30, 0.008, 0, 0, 0, 0, sideLabelNorth, M(0xffffff));
      const northStatusStrip = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.06, 0.01), lm);
      northStatusStrip.position.set(0, 0.10, -0.002);
      sideLabelNorth.add(northStatusStrip);
      [-0.14, -0.09, -0.04, 0.0, 0.05, 0.10, 0.14].forEach((bxOff, bi) => {
        bx(bi % 2 === 0 ? 0.018 : 0.01, 0.12, 0.01, 0, bxOff, -0.04, -0.002, sideLabelNorth, M(0x0f172a));
      });
      g.add(sideLabelNorth);

      const flapT = new THREE.Group();
      flapT.position.set(0, 0.94, -0.475);
      bx(0.95, 0.036, 0.475, 0, 0, 0, 0.2375, flapT, boxMat);
      g.add(flapT);

      const flapB = new THREE.Group();
      flapB.position.set(0, 0.94, 0.475);
      bx(0.95, 0.036, 0.475, 0, 0, 0, -0.2375, flapB, boxMat);
      g.add(flapB);

      const outerWrap = new THREE.Group();
      const outerWrapFilmMat = M(0xe0f2fe, { transparent: true, opacity: 0.36, roughness: 0.2 });
      const outerWrapFilm = bx(0.99, 0.82, 0.99, 0, 0, 0.55, 0, outerWrap, outerWrapFilmMat);
      const outerWrapTape = bx(0.16, 0.018, 0.99, 0, 0, 0.968, 0, outerWrap, M(0x94a3b8));
      outerWrap.visible = false;
      g.add(outerWrap);

      const sealTape = bx(0.96, 0.016, 0.14, 0, 0, 0.962, 0, g, M(0xfacc15, { roughness: 0.35 }));
      sealTape.visible = false;

      const newShipLabel = new THREE.Group();
      newShipLabel.position.set(0.22, 0.966, -0.22);
      const labelMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.38, 0.012, 0.28),
        [
          M(0xf8fafc),
          M(0xf8fafc),
          new THREE.MeshStandardMaterial({ map: sharedWaybillTex, roughness: 0.45 }),
          M(0xf8fafc),
          M(0xf8fafc),
          M(0xf8fafc),
        ]
      );
      newShipLabel.add(labelMesh);
      newShipLabel.visible = false;
      g.add(newShipLabel);

      const borderGroup = new THREE.Group();
      const borderMat = new THREE.MeshBasicMaterial({ color: 0x2563eb });
      const bw = 0.99;
      const bh = 0.84;
      const bd = 0.99;
      const bt = 0.046;
      const byCenter = 0.54;
      const byTop = byCenter + bh / 2;
      const byBot = byCenter - bh / 2;
      [byBot, byTop].forEach((ry) => {
        [-bd / 2, bd / 2].forEach((rz) => {
          bx(bw + bt, bt, bt, 0, 0, ry, rz, borderGroup, borderMat);
        });
      });
      [byBot, byTop].forEach((ry) => {
        [-bw / 2, bw / 2].forEach((rx) => {
          bx(bt, bt, bd + bt, 0, rx, ry, 0, borderGroup, borderMat);
        });
      });
      [-bw / 2, bw / 2].forEach((rx) => {
        [-bd / 2, bd / 2].forEach((rz) => {
          bx(bt, bh, bt, 0, rx, byCenter, rz, borderGroup, borderMat);
        });
      });
      borderGroup.visible = Boolean(wmsAutoScenario);
      g.add(borderGroup);

      const cargoHit = new THREE.Mesh(new THREE.BoxGeometry(1.16, 1.04, 1.16), hitMat);
      cargoHit.position.set(0, 0.52, 0);
      g.add(cargoHit);

      g.userData = {
        lm,
        borderGroup,
        borderMat,
        flapL,
        flapR,
        flapT,
        flapB,
        outerWrap,
        outerWrapFilm,
        outerWrapFilmMat,
        outerWrapTape,
        innerGoods,
        sealTape,
        newShipLabel,
        openAmt: 0,
        targetOpen: 0,
        flapAmts: { L: 0, R: 0, T: 0, B: 0 },
        flapTargets: null as null | { L: number; R: number; T: number; B: number },
        tapeScale: 0,
        targetTapeScale: 0,
        beltIdx: 0,
        slowOpen: false,
        s: 'shelf',
        res: false,
        b: false,
        sc: false,
        t: 0,
        slot: null,
      };
      scene.add(g);
      cargos.push(g);
      return g;
    }
    function applyCartonOriginStyle(
      box: THREE.Group,
      origin?: 'EXISTING' | 'SIM_INBOUND' | 'SIM_OUTBOUND'
    ) {
      if (!wmsAutoScenario || !box?.userData) return;
      const effectiveOrigin = origin || 'EXISTING';
      const hex =
        effectiveOrigin === 'SIM_INBOUND'
          ? 0x10b981
          : effectiveOrigin === 'SIM_OUTBOUND'
            ? 0xf59e0b
            : 0x2563eb;
      if (box.userData.borderMat) {
        box.userData.borderMat.color.setHex(hex);
      }
      if (box.userData.borderGroup) {
        box.userData.borderGroup.visible = true;
      }
      if (box.userData.lm) {
        box.userData.lm.color.setHex(hex);
      }
    }
    function stock(r: any) {
      const c = mkCargo();
      c.position.set(r.x, 0.54, r.z);
      r.cargo = c;
      const v = newInv(r, 1);
      v.obj = c;
      c.userData.inv = v;
    }
    interface PutawayTask {
      taskId: string;
      rack: any;
      rackCode: string;
      locationId?: string;
      tier: number;
      skuCode: string;
      skuName: string;
      qty: number;
      exp: number;
      status: 'queued' | 'carrying';
    }
    const inboundBoxes: THREE.Group[] = [];
    const putawayQueue: PutawayTask[] = [];
    const activePutawayTasks: PutawayTask[] = [];
    const activeInboundUnloadingSkus = new Set<string>();
    const reservedInboundSlots = new Set<number>();
    const pendingInboundTruckBySku = new Map<string, number>();
    const inTransitOverflowBySku = new Map<string, number>();
    const targetUnassignedQtyBySku = new Map<string, number>();
    let hasInitialInboundSeeded = false;

    interface OverflowInboundItem {
      id: any;
      sku: string;
      name: string;
      category: string;
      qty: number;
      exp: number;
      tier: number;
      inboundQcStatus: string;
      inboundDefectQty: number;
    }
    const inboundOverflowQueue: OverflowInboundItem[] = [];

    function updateOverflowBufferVisuals() {
      const waitingCnt = inboundOverflowQueue.length;
      if (overflowBufLabel) overflowBufLabel.visible = waitingCnt > 0;
      overflowPreviewMeshes.forEach((m, idx) => {
        m.visible = waitingCnt > idx;
      });
    }

    function updateInboundSlotHighlights(overrideSku?: string | null) {
      if (overrideSku !== undefined) {
        highlightedInboundSkuRef.current = overrideSku;
      }
      const targetSku = highlightedInboundSkuRef.current;
      const matchedSlots: string[] = [];
      let matchedName = '';

      inboundSlotVisuals.forEach((vis, slotIdx) => {
        const boxAtSlot = targetSku
          ? inboundBoxes.find(
            (b) =>
              !b.userData.res &&
              !b.userData.rtvPending &&
              !b.userData.inInboundQuarantine &&
              b.userData.inboundSlotIdx === slotIdx &&
              String(b.userData.inv?.sku || '') === targetSku
          )
          : null;

        if (boxAtSlot && targetSku) {
          const pName = String(boxAtSlot.userData.inv?.name || targetSku);
          matchedName = pName;
          matchedSlots.push(vis.sl.code);
          vis.palMat.color.setHex(0xfacc15);
          vis.palMat.emissive.setHex(0xca8a04);
          vis.palMat.emissiveIntensity = 0.45;
          vis.hlBgMesh.visible = true;
          vis.hlBorderGroup.visible = true;

          const labelKey = `${targetSku}|${pName}|${vis.sl.code}`;
          if (vis.lastLabelKey !== labelKey) {
            if (vis.spMat.map) vis.spMat.map.dispose();
            vis.spMat.map = makeSlotHighlightSprite(pName, `${targetSku} • ${vis.sl.code}`);
            vis.spMat.needsUpdate = true;
            vis.lastLabelKey = labelKey;
          }
          vis.hlSprite.visible = true;
        } else {
          vis.palMat.color.setHex(0x475569);
          vis.palMat.emissive.setHex(0x000000);
          vis.palMat.emissiveIntensity = 0;
          vis.hlBgMesh.visible = false;
          vis.hlBorderGroup.visible = false;
          vis.hlSprite.visible = false;
        }
      });

      if (targetSku && matchedSlots.length > 0) {
        setHighlightedInboundProduct((prev) => {
          if (
            prev &&
            prev.skuCode === targetSku &&
            prev.skuName === matchedName &&
            prev.count === matchedSlots.length &&
            prev.slots.join(',') === matchedSlots.join(',')
          ) {
            return prev;
          }
          return {
            skuCode: targetSku,
            skuName: matchedName,
            slots: matchedSlots,
            count: matchedSlots.length,
          };
        });
      } else {
        setHighlightedInboundProduct((prev) => (prev ? null : prev));
        if (targetSku && matchedSlots.length === 0) {
          highlightedInboundSkuRef.current = null;
        }
      }
    }

    function computeOverflowAndPadStats() {
      const padMap: Record<
        string,
        {
          onPadTotal: number;
          onPadPassed: number;
          onPadPending: number;
          onPadFailed: number;
          inOverflow: number;
          inTransit: number;
        }
      > = {};
      const ensure = (sku: string) => {
        if (!padMap[sku]) {
          padMap[sku] = {
            onPadTotal: 0,
            onPadPassed: 0,
            onPadPending: 0,
            onPadFailed: 0,
            inOverflow: 0,
            inTransit: 0,
          };
        }
        return padMap[sku];
      };

      inboundBoxes.forEach((b) => {
        if (b.userData.res || b.userData.putawayTaskId || b.userData.rtvPending || b.userData.inInboundQuarantine) {
          return;
        }
        const sku = String(b.userData.inv?.sku || '');
        if (!sku) return;
        const st = ensure(sku);
        st.onPadTotal++;
        const qc = String(b.userData.boxQcStatus || (manualControlMode ? 'PENDING_QC' : 'PASSED_QC'));
        if (qc === 'PASSED_QC') st.onPadPassed++;
        else if (qc === 'FAILED_QC' || b.userData.isMarkedDefect) st.onPadFailed++;
        else st.onPadPending++;
      });

      const ovGroup = new Map<
        string,
        { skuCode: string; skuName: string; category: string; count: number; carryingCount: number; expMs: number }
      >();
      inboundOverflowQueue.forEach((it) => {
        const sku = String(it.sku || '');
        if (!sku) return;
        ensure(sku).inOverflow++;
        const cur = ovGroup.get(sku);
        if (cur) {
          cur.count++;
        } else {
          ovGroup.set(sku, {
            skuCode: sku,
            skuName: it.name || sku,
            category: it.category || 'B',
            count: 1,
            carryingCount: inTransitOverflowBySku.get(sku) || 0,
            expMs: it.exp || Date.now() + 30 * DAY,
          });
        }
      });
      inTransitOverflowBySku.forEach((cnt, sku) => {
        if (cnt > 0) {
          ensure(sku).inTransit += cnt;
          const cur = ovGroup.get(sku);
          if (cur) cur.carryingCount = cnt;
        }
      });

      setPadSkuStats(padMap);
      setOverflowItemsSnapshot(Array.from(ovGroup.values()));
      setInboundOverflowCount(inboundOverflowQueue.length);
      updateInboundSlotHighlights();
    }

    function spawnOneInboundBoxAtFreeSlot(item: OverflowInboundItem, forcePendingQc = false): THREE.Group | null {
      const slotIdx = findNextFreeInboundSlotIdx();
      if (slotIdx < 0) return null;
      const pos = getInboundSlotCoords(slotIdx);
      const c = mkCargo();
      c.userData.s = 'inbound';
      c.userData.inboundSlotIdx = slotIdx;
      const boxStatus = forcePendingQc
        ? 'PENDING_QC'
        : manualControlMode
          ? String(item.inboundQcStatus || 'PENDING_QC')
          : 'PASSED_QC';
      c.userData.boxQcStatus = boxStatus;
      const tagHex =
        boxStatus === 'PASSED_QC'
          ? 0x10b981
          : boxStatus === 'FAILED_QC'
            ? 0xef4444
            : 0xf59e0b;
      c.userData.lm.color.setHex(tagHex);
      c.userData.inv = {
        id: item.id,
        sku: item.sku,
        name: item.name,
        category: item.category,
        qty: 1,
        exp: item.exp,
        tier: item.tier,
        isInbound: true,
        inboundQcStatus: boxStatus,
        inboundDefectQty: boxStatus === 'FAILED_QC' ? 1 : 0,
      };
      c.position.set(pos.x, pos.y, pos.z);
      inboundBoxes.push(c);
      return c;
    }

    function findNextFreeInboundSlotIdx(): number {
      const used = new Set<number>(reservedInboundSlots);
      inboundBoxes.forEach((b) => {
        if (!b.userData.inInboundQuarantine && typeof b.userData.inboundSlotIdx === 'number' && b.userData.inboundSlotIdx >= 0) {
          used.add(b.userData.inboundSlotIdx);
        }
      });
      for (let i = 0; i < MAX_INBOUND_SLOTS; i++) {
        if (!used.has(i)) return i;
      }
      return -1;
    }

    function getInboundSlotCoords(idx: number) {
      const slotIdx = Math.max(0, Math.min(inboundSlotLayout.length - 1, idx));
      const sl = inboundSlotLayout[slotIdx] || { colIdx: 0, rowIdx: 0, x: inboundPadX, z: inboundPadZ };
      return {
        colIdx: sl.colIdx,
        rowIdx: sl.rowIdx,
        layer: 0,
        x: sl.x,
        z: sl.z,
        y: INBOUND_BOX_Y,
      };
    }

    function layoutInboundBoxes() {
      const occupied = new Set<number>(reservedInboundSlots);
      for (let i = inboundBoxes.length - 1; i >= 0; i--) {
        const box = inboundBoxes[i];
        if (box.userData.res || box.userData.inInboundQuarantine) {
          if (!box.userData.inInboundQuarantine && typeof box.userData.inboundSlotIdx === 'number' && box.userData.inboundSlotIdx >= 0) {
            occupied.add(box.userData.inboundSlotIdx);
          }
          continue;
        }
        let sIdx = typeof box.userData.inboundSlotIdx === 'number' ? box.userData.inboundSlotIdx : -1;
        if (sIdx < 0 || sIdx >= MAX_INBOUND_SLOTS || occupied.has(sIdx)) {
          let freeSlot = -1;
          for (let k = 0; k < MAX_INBOUND_SLOTS; k++) {
            if (!occupied.has(k)) {
              freeSlot = k;
              break;
            }
          }
          if (freeSlot < 0) {
            if (!box.userData.putawayTaskId && box.userData.inv?.sku) {
              inboundOverflowQueue.unshift({
                id: box.userData.inv.id,
                sku: String(box.userData.inv.sku),
                name: String(box.userData.inv.name || box.userData.inv.sku),
                category: String(box.userData.inv.category || 'B'),
                qty: 1,
                exp: Number(box.userData.inv.exp || Date.now() + 30 * DAY),
                tier: Number(box.userData.inv.tier || 1),
                inboundQcStatus: 'PENDING_QC',
                inboundDefectQty: 0,
              });
              inboundBoxes.splice(i, 1);
              scene.remove(box);
              const cIdx = cargos.indexOf(box);
              if (cIdx >= 0) cargos.splice(cIdx, 1);
            }
            continue;
          }
          sIdx = freeSlot;
          box.userData.inboundSlotIdx = sIdx;
        }
        occupied.add(sIdx);
        const pos = getInboundSlotCoords(sIdx);
        box.position.set(pos.x, pos.y, pos.z);
      }
      updateOverflowBufferVisuals();
    }

    function spawnInboundBatch(count = 9) {
      for (let i = 0; i < count; i++) {
        const slotIdx = findNextFreeInboundSlotIdx();
        if (slotIdx < 0) break;
        const c = mkCargo();
        c.userData.s = 'inbound';
        c.userData.inboundSlotIdx = slotIdx;
        c.userData.boxQcStatus = manualControlMode ? 'PENDING_QC' : 'PASSED_QC';
        c.userData.lm.color.setHex(manualControlMode ? 0xf59e0b : 0x38bdf8);
        const p = PROD[i % PROD.length];
        c.userData.inv = {
          sku: p[0],
          name: p[1],
          qty: 1,
          exp: Date.now() + 30 * DAY,
          tier: 1,
          isInbound: true,
          inboundQcStatus: manualControlMode ? 'PENDING_QC' : 'PASSED_QC',
        };
        inboundBoxes.push(c);
      }
      layoutInboundBoxes();
    }

    function syncBackendInventory(locs: any[], invs: any[]) {
      const locById = new Map<string, any>();
      racks.forEach((r) => {
        const match = locs.find((l) => l.code === r.code);
        if (match) {
          r.locationId = match.id;
          locById.set(match.id, r);
        }
      });

      const existingShelfMap = new Map<string, THREE.Group[]>();
      const keptShelfBoxes = new Set<THREE.Group>();
      cargos.forEach((c) => {
        if (c.userData.s !== 'shelf') return;
        if (c.userData.res || c.userData.pendingPickOrderId) {
          keptShelfBoxes.add(c);
          return;
        }
        const rkCode = c.userData.inv?.rk?.code || '';
        const tNum = Number(c.userData.inv?.tier || 1);
        const sCode = String(c.userData.inv?.sku || '');
        const key = `${rkCode}|${tNum}|${sCode}`;
        const arr = existingShelfMap.get(key) || [];
        arr.push(c);
        existingShelfMap.set(key, arr);
      });

      racks.forEach((r) => {
        if (r.cargo && !keptShelfBoxes.has(r.cargo)) {
          r.cargo = null;
        }
        r.stat = (r.stat || []).filter(
          (v: any) => v.obj && keptShelfBoxes.has(v.obj)
        );
      });

      const activeUnassignedSkus = new Set<string>();
      const pendingNewSpawnBySku: Array<{ count: number; item: OverflowInboundItem }> = [];

      const totalDbQtyBySku = new Map<string, number>();
      const dbAssignedRackSlots = new Set<string>();
      invs.forEach((inv) => {
        const q = Math.max(0, Math.floor(Number(inv.actualQty ?? 0)));
        if (q <= 0) return;
        const sCode = String(inv.skuCode || '');
        totalDbQtyBySku.set(sCode, (totalDbQtyBySku.get(sCode) || 0) + q);
        const tRack = inv.locationId ? locById.get(inv.locationId) : null;
        if (tRack) {
          const tNum = Math.max(1, Math.min(effectiveTiers, Number(inv.tier || 1)));
          dbAssignedRackSlots.add(`${tRack.code}|${tNum}`);
        }
      });

      const unpersistedPutawayBySku = new Map<string, number>();
      const occupiedOrQueued3DSlotsBySku = new Map<string, Set<string>>();
      activePutawayTasks.forEach((t) => {
        const sCode = String(t.skuCode || '');
        const slotKey = `${t.rackCode}|${Number(t.tier || 1)}`;
        if (!occupiedOrQueued3DSlotsBySku.has(sCode)) {
          occupiedOrQueued3DSlotsBySku.set(sCode, new Set());
        }
        occupiedOrQueued3DSlotsBySku.get(sCode)!.add(slotKey);
        if (!dbAssignedRackSlots.has(slotKey)) {
          unpersistedPutawayBySku.set(sCode, (unpersistedPutawayBySku.get(sCode) || 0) + 1);
        }
      });
      invs.forEach((inv) => {
        const q = Math.max(0, Math.floor(Number(inv.actualQty ?? 0)));
        if (q <= 0 || !inv.locationId) return;
        const tRack = locById.get(inv.locationId);
        if (!tRack) return;
        const sCode = String(inv.skuCode || '');
        const tNum = Math.max(1, Math.min(effectiveTiers, Number(inv.tier || 1)));
        const slotKey = `${tRack.code}|${tNum}`;
        if (!occupiedOrQueued3DSlotsBySku.has(sCode)) {
          occupiedOrQueued3DSlotsBySku.set(sCode, new Set());
        }
        occupiedOrQueued3DSlotsBySku.get(sCode)!.add(slotKey);
      });

      invs.forEach((inv) => {
        const qty = Number(inv.actualQty ?? 0);
        if (qty <= 0) return;
        const expMs = inv.expirationDate ? new Date(inv.expirationDate).getTime() : Date.now() + 30 * DAY;
        const targetRack = inv.locationId ? locById.get(inv.locationId) : null;

        if (!targetRack) {
          if (wmsAutoScenario) return;
          const skuStr = String(inv.skuCode);
          const inTruckForSku = pendingInboundTruckBySku.get(skuStr) || 0;
          const carryingFromOvForSku = inTransitOverflowBySku.get(skuStr) || 0;
          const unpersistedPutaway = unpersistedPutawayBySku.get(skuStr) || 0;
          const totalDbForSku = totalDbQtyBySku.get(skuStr) || Math.floor(qty);
          const totalOnRacksOrPutaway = occupiedOrQueued3DSlotsBySku.get(skuStr)?.size || 0;
          const maxRemainingUnassigned = Math.max(
            0,
            Math.min(Math.floor(qty) - unpersistedPutaway, totalDbForSku - totalOnRacksOrPutaway)
          );
          targetUnassignedQtyBySku.set(skuStr, maxRemainingUnassigned);
          if (maxRemainingUnassigned > 0) {
            activeUnassignedSkus.add(skuStr);
          }
          const targetTotalForSku = Math.max(0, maxRemainingUnassigned - inTruckForSku - carryingFromOvForSku);
          const dbQcStatus = String(inv.inboundQcStatus || 'PENDING_QC');
          const defectQty = Number(inv.inboundDefectQty || 0);

          const existingSkuBoxes = inboundBoxes.filter(
            (b) => b.userData.inv?.sku === skuStr && !b.userData.putawayTaskId && !b.userData.rtvPending && !b.userData.inInboundQuarantine
          );
          let markedRedCount = existingSkuBoxes.filter((b) => b.userData.isMarkedDefect).length;
          existingSkuBoxes.forEach((b) => {
            if (!b.userData.boxQcStatus || (dbQcStatus === 'PASSED_QC' && b.userData.boxQcStatus === 'PENDING_QC')) {
              b.userData.boxQcStatus = manualControlMode ? dbQcStatus : 'PASSED_QC';
            }
            if (dbQcStatus === 'FAILED_QC' && !b.userData.isMarkedDefect && markedRedCount < Math.max(1, defectQty) && b.userData.boxQcStatus !== 'PASSED_QC') {
              b.userData.isMarkedDefect = true;
              b.userData.boxQcStatus = 'FAILED_QC';
              markedRedCount++;
            }
            const curBoxQc = String(b.userData.boxQcStatus || 'PENDING_QC');
            b.userData.lm.color.setHex(
              curBoxQc === 'PASSED_QC' ? 0x10b981 : curBoxQc === 'FAILED_QC' || b.userData.isMarkedDefect ? 0xef4444 : 0xf59e0b
            );
            b.userData.inv = {
              id: inv.id,
              sku: skuStr,
              name: inv.skuName || skuStr,
              category: inv.category || 'B',
              qty: 1,
              exp: expMs,
              tier: inv.tier || 1,
              isInbound: true,
              inboundQcStatus: curBoxQc,
              inboundDefectQty: curBoxQc === 'FAILED_QC' ? 1 : 0,
            };
          });

          const existingInOverflow = inboundOverflowQueue.filter((it) => it.sku === skuStr).length;
          const totalTracked = existingSkuBoxes.length + existingInOverflow;

          if (totalTracked < targetTotalForSku) {
            const needToAdd = targetTotalForSku - totalTracked;
            pendingNewSpawnBySku.push({
              count: needToAdd,
              item: {
                id: inv.id,
                sku: skuStr,
                name: inv.skuName || skuStr,
                category: inv.category || 'B',
                qty: 1,
                exp: expMs,
                tier: inv.tier || 1,
                inboundQcStatus: dbQcStatus,
                inboundDefectQty: 0,
              },
            });
          } else if (totalTracked > targetTotalForSku) {
            let excess = totalTracked - targetTotalForSku;
            for (let k = inboundOverflowQueue.length - 1; k >= 0 && excess > 0; k--) {
              if (inboundOverflowQueue[k].sku === skuStr) {
                inboundOverflowQueue.splice(k, 1);
                excess--;
              }
            }
            if (excess > 0) {
              cargos.forEach((c) => {
                if (excess > 0 && c.userData.s === 'overflow_carry' && String(c.userData.inv?.sku || '') === skuStr && !c.userData.cancelledOverflow) {
                  c.userData.cancelledOverflow = true;
                  excess--;
                }
              });
            }
            const removable = [...existingSkuBoxes].sort((a, b) =>
              a.userData.boxQcStatus === 'PASSED_QC' && b.userData.boxQcStatus !== 'PASSED_QC' ? 1 : -1
            );
            for (let k = removable.length - 1; k >= 0 && excess > 0; k--) {
              const b = removable[k];
              const idx = inboundBoxes.indexOf(b);
              if (idx >= 0) inboundBoxes.splice(idx, 1);
              scene.remove(b);
              const cIdx = cargos.indexOf(b);
              if (cIdx >= 0) cargos.splice(cIdx, 1);
              excess--;
            }
          }
        } else {
          const tierNum = Math.max(1, Math.min(effectiveTiers, Number(inv.tier || 1)));
          const inFlightTask = activePutawayTasks.find(
            (t) => t.rackCode === targetRack.code && Number(t.tier) === tierNum
          );

          if (inFlightTask) {
            const alreadyBound = inboundBoxes.some((b) => b.userData.putawayTaskId === inFlightTask.taskId);
            if (inFlightTask.status === 'queued' && !alreadyBound) {
              const slotIdx = findNextFreeInboundSlotIdx();
              if (slotIdx >= 0) {
                const c = mkCargo();
                c.userData.s = 'inbound';
                c.userData.inboundSlotIdx = slotIdx;
                c.userData.boxQcStatus = 'PASSED_QC';
                c.userData.putawayTaskId = inFlightTask.taskId;
                c.userData.lm.color.setHex(0x10b981);
                c.userData.inv = {
                  id: inv.id,
                  sku: inv.skuCode,
                  name: inv.skuName || inv.skuCode,
                  category: inv.category || 'B',
                  qty: 1,
                  exp: expMs,
                  tier: tierNum,
                  isInbound: true,
                  inboundQcStatus: 'PASSED_QC',
                };
                const pos = getInboundSlotCoords(slotIdx);
                c.position.set(pos.x, pos.y, pos.z);
                inboundBoxes.push(c);
              }
            }
          } else {
            const alreadyQueuedOnSlot = cargos.some(
              (b) =>
                b.userData.s === 'shelf' &&
                (b.userData.res || b.userData.pendingPickOrderId) &&
                b.userData.inv?.rk === targetRack &&
                Number(b.userData.inv?.tier || 1) === tierNum
            );
            if (!alreadyQueuedOnSlot) {
              const reuseKey = `${targetRack.code}|${tierNum}|${inv.skuCode}`;
              const reuseBucket = existingShelfMap.get(reuseKey);
              const reusedBox = reuseBucket && reuseBucket.length > 0 ? reuseBucket.pop()! : null;
              const c = reusedBox || mkCargo();
              keptShelfBoxes.add(c);
              const shelfY = tierNum === 1 ? 0.54 : (tierHeights[tierNum - 1] ?? 1.65) + 0.04;
              c.position.set(targetRack.x, shelfY, targetRack.z);
              c.userData.s = 'shelf';
              const cartonQtyHere = inv.cartonCount !== undefined ? Math.max(1, Number(inv.cartonCount)) : qty;
              const unitsInBoxHere = inv.unitsInBox !== undefined ? Math.max(1, Number(inv.unitsInBox)) : qty;
              const unitNameHere = String(inv.unitName || 'đvt');
              const cartonOriginHere: 'EXISTING' | 'SIM_INBOUND' | 'SIM_OUTBOUND' =
                inv.cartonOrigin === 'SIM_INBOUND' || inv.cartonOrigin === 'SIM_OUTBOUND'
                  ? inv.cartonOrigin
                  : 'EXISTING';
              const invData = {
                id: inv.id,
                sku: inv.skuCode,
                name: inv.skuName || inv.skuCode,
                category: inv.category || 'B',
                qty: cartonQtyHere,
                unitsInBox: unitsInBoxHere,
                unitName: unitNameHere,
                cartonOrigin: cartonOriginHere,
                exp: expMs,
                tier: tierNum,
                rk: targetRack,
                locationId: targetRack.locationId,
                obj: c,
              };
              c.userData.inv = invData;
              applyCartonOriginStyle(c, cartonOriginHere);
              if (tierNum === 1 || !targetRack.cargo) {
                targetRack.cargo = c;
              }
              targetRack.stat.push(invData);
            }
          }
        }
      });

      for (let i = cargos.length - 1; i >= 0; i--) {
        const c = cargos[i];
        if (c.userData.s === 'shelf' && !keptShelfBoxes.has(c)) {
          scene.remove(c);
          cargos.splice(i, 1);
        }
      }

      for (let i = inboundBoxes.length - 1; i >= 0; i--) {
        const b = inboundBoxes[i];
        if (b.userData.rtvPending || b.userData.putawayTaskId || b.userData.inInboundQuarantine) continue;
        const bSku = String(b.userData.inv?.sku || '');
        if (!activeUnassignedSkus.has(bSku)) {
          inboundBoxes.splice(i, 1);
          scene.remove(b);
          const cIdx = cargos.indexOf(b);
          if (cIdx >= 0) cargos.splice(cIdx, 1);
        }
      }
      for (let i = inboundOverflowQueue.length - 1; i >= 0; i--) {
        if (!activeUnassignedSkus.has(String(inboundOverflowQueue[i].sku || ''))) {
          inboundOverflowQueue.splice(i, 1);
        }
      }
      cargos.forEach((c) => {
        if (c.userData.s === 'overflow_carry') {
          const cSku = String(c.userData.inv?.sku || '');
          if (!activeUnassignedSkus.has(cSku)) {
            c.userData.cancelledOverflow = true;
          }
        }
      });

      if (pendingNewSpawnBySku.length > 0) {
        const interleaved: OverflowInboundItem[] = [];
        let moreLeft = true;
        while (moreLeft) {
          moreLeft = false;
          for (const bucket of pendingNewSpawnBySku) {
            if (bucket.count > 0) {
              interleaved.push({ ...bucket.item });
              bucket.count--;
              moreLeft = true;
            }
          }
        }
        if (!hasInitialInboundSeeded || pendingInboundTruckBySku.size === 0) {
          interleaved.forEach((it) => {
            const spawned = spawnOneInboundBoxAtFreeSlot(it, false);
            if (!spawned) {
              inboundOverflowQueue.push(it);
            }
          });
          hasInitialInboundSeeded = true;
        } else {
          interleaved.forEach((it) => {
            inboundOverflowQueue.push({ ...it, inboundQcStatus: it.inboundQcStatus || 'PENDING_QC' });
          });
        }
      } else if (inboundBoxes.length > 0 || invs.length > 0) {
        hasInitialInboundSeeded = true;
      }

      layoutInboundBoxes();
      updateOverflowBufferVisuals();
      computeOverflowAndPadStats();
    }

    if (wmsAutoScenario) {
      syncBackendInventory(backendLocationsRef.current || [], backendInventoryRef.current || []);
    } else if (!manualControlMode) {
      racks.forEach(stock);
      spawnInboundBatch(8);
    } else if ((backendInventoryRef.current || []).length > 0 || (backendLocationsRef.current || []).length > 0) {
      syncBackendInventory(backendLocationsRef.current || [], backendInventoryRef.current || []);
    }

    const ag: any[] = [];
    const attachRoleBadge = (parent: THREE.Object3D, text: string, y: number, bg: string) => {
      const c = document.createElement('canvas');
      const ctx = c.getContext('2d')!;
      ctx.font = '600 30px "Inter", sans-serif';
      const tw = Math.ceil(ctx.measureText(text).width);
      c.width = Math.max(220, tw + 56);
      c.height = 72;
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.roundRect(4, 4, c.width - 8, c.height - 8, 18);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = '600 30px "Inter", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, c.width / 2, c.height / 2 + 1);
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false }));
      sp.position.set(0, y, 0);
      const aspect = c.width / c.height;
      const hScale = 0.62;
      sp.scale.set(hScale * aspect, hScale, 1);
      sp.raycast = () => { };
      allSceneSprites.push(sp);
      parent.add(sp);
    };

    function mkAMR(k: string, id: number, name: string, col: number, hx: number, hz: number, px?: number, pz?: number) {
      const g = new THREE.Group();
      bx(1.2, 0.26, 1.6, 0, 0, 0.21, 0, g, M(col, { metalness: 0.3 }));
      bx(1, 0.06, 1.3, 0, 0, 0.37, 0, g, M(0x222a35));
      bx(0.6, 0.05, 0.05, 0, 0, 0.22, 0.81, g, new THREE.MeshBasicMaterial({ color: 0x35e0ff }));
      for (const sx of [-0.62, 0.62]) {
        for (const sz of [-0.55, 0.55]) {
          cy(0.12, 0.1, 0x111111, sx, 0.12, sz, g, Math.PI / 2);
        }
      }
      const bm = new THREE.MeshBasicMaterial({ color: 0xffb020 });
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.14, 12), bm);
      b.position.set(0.5, 0.45, 0.7);
      g.add(b);

      for (const sx of [-0.28, 0.28]) bx(0.07, 4.1, 0.07, 0, sx, 2.05, -0.9, g, M(0x555d68));
      bx(0.7, 0.07, 0.07, 0, 0, 4.1, -0.9, g, M(0x555d68));

      const car = new THREE.Group();
      car.position.set(0, 0.98, -0.9);
      g.add(car);
      bx(0.64, 0.5, 0.06, 0, 0, 0, 0, car, M(0x444b55));
      const beam = bx(0.1, 0.1, 1, 0, 0, 0.5, 0.45, car, M(0x2a313b));
      const cl = new THREE.Group();
      car.add(cl);
      bx(1.3, 0.1, 0.1, 0, 0, 0.5, 0, cl, M(0x2a313b));
      const pL = bx(0.06, 0.7, 0.7, 0, -0.5, 0, 0, cl, M(0xffb020));
      const pR = bx(0.06, 0.7, 0.7, 0, 0.5, 0, 0, cl, M(0xffb020));

      attachRoleBadge(g, name, 4.55, k === 'A' ? 'rgba(234, 88, 12, 0.92)' : 'rgba(37, 99, 235, 0.92)');

      const hn = nn(hx, hz);
      hn.o = null;
      g.position.set(hn.x, 0, hn.z);
      scene.add(g);

      const a = {
        k,
        id,
        type: 'r',
        name,
        g,
        x: hn.x,
        z: hn.z,
        rot: Math.PI,
        path: [] as any[],
        fn: null as any,
        w: null as any,
        sl: null as any,
        sq: null as any,
        busy: false,
        spd: effectiveAmrSpeed,
        st: 'Chờ lệnh',
        bm,
        home: hn,
        nd: hn,
        rt: null as any,
        mvg: false,
        bt: 0,
        goal: hn,
        cy: 0.98,
        ext: 0,
        jw: 0,
        car,
        cl,
        beam,
        pL,
        pR,
        pk: px !== undefined ? nn(px, pz!) : null,
      };
      hn.o = a;
      ag.push(a);
      return a;
    }

    function mkNPC(k: string, id: number, name: string, col: number, x: number, z: number, badgeBg = 'rgba(30, 41, 59, 0.92)') {
      const g = new THREE.Group();
      const b = new THREE.Group();
      g.add(b);
      bx(0.5, 0.7, 0.3, 0, 0, 1.15, 0, b, M(col));
      bx(0.52, 0.08, 0.32, 0, 0, 0.82, 0, b, M(0x333b45));
      const h = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 12), M(0xf1c9a5));
      h.position.y = 1.72;
      h.castShadow = true;
      b.add(h);
      const hm = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 8, 0, 6.3, 0, 1.5), M(0xffd400));
      hm.position.y = 1.76;
      b.add(hm);

      attachRoleBadge(g, name, 2.38, badgeBg);

      const lg = (sx: number) => {
        const p = new THREE.Group();
        p.position.set(sx, 0.8, 0);
        bx(0.18, 0.8, 0.2, 0, 0, -0.4, 0, p, M(0x2a3340));
        b.add(p);
        return p;
      };
      const ar = (sx: number) => {
        const p = new THREE.Group();
        p.position.set(sx, 1.45, 0);
        bx(0.12, 0.6, 0.12, 0, 0, -0.3, 0, p, M(col));
        b.add(p);
        return p;
      };

      g.position.set(x, 0, z);
      scene.add(g);
      const idleRot =
        k === 'I'
          ? Math.PI
          : k === 'K'
            ? z < 4.8
              ? 0
              : Math.PI
            : k === 'P'
              ? Math.PI / 2
              : -Math.PI / 2;
      const a = {
        k,
        id,
        type: 'n',
        name,
        g,
        b,
        x,
        z,
        rot: idleRot,
        idleRot,
        path: [] as any[],
        fn: null as any,
        w: null as any,
        sl: null as any,
        sq: null as any,
        busy: false,
        inspecting: false,
        zi: -1,
        spd: effectiveNpcSpeed,
        st: 'Chờ lệnh',
        home: { x, z },
        lL: lg(-0.12),
        lR: lg(0.12),
        aL: ar(-0.34),
        aR: ar(0.34),
        carry: false,
        ph: 0,
        waitT: 0,
      };
      ag.push(a);
      return a;
    }

    let nextAgentId = 1;
    pickingChargeZ.forEach((cz, idx) => {
      mkAMR('A', nextAgentId++, `AMR Kho #${idx + 1}`, 0xff7a1a, -21.6, cz);
    });
    if (!wmsAutoScenario?.disableStagingAmr) {
      stagingChargeX.forEach((sx, idx) => {
        mkAMR('B', nextAgentId++, `AMR Tập kết #${idx + 1}`, 0x2f6fed, sx, 12, sx, 7.6);
      });
    }

    const npcAlloc = wmsAutoScenario?.npcAllocation;
    const spawnBeltKcsCount = npcAlloc ? npcAlloc.beltKcsInspectors : effectiveConveyors;
    const spawnPackersCount = npcAlloc
      ? npcAlloc.beltPackers
      : Math.max(effectiveConveyors, Math.min(effectivePackers, effectiveConveyors * 2));
    const spawnInboundUnloadersCount = npcAlloc ? npcAlloc.inboundUnloaders : effectivePickers;
    const spawnInboundKcsRfidCount = npcAlloc ? npcAlloc.inboundKcsRfid : 1;
    const spawnOutboundDockWorkersCount = npcAlloc ? npcAlloc.outboundDockWorkers : effectiveDockWorkers;

    for (let i = 0; i < spawnBeltKcsCount; i++) {
      const bz = beltZs[i % beltZs.length];
      const kcsNpc: any = mkNPC(
        'I',
        nextAgentId++,
        `KCS #${i + 1}`,
        0xe8452c,
        PX,
        bz + 1.05,
        'rgba(220, 38, 38, 0.92)'
      );
      kcsNpc.assignedBeltIdx = i % beltZs.length;
    }
    for (let i = 0; i < spawnPackersCount; i++) {
      const bi = i % Math.max(1, beltZs.length);
      const bz = beltZs[bi];
      const zOff = Math.floor(i / Math.max(1, beltZs.length)) * 0.65;
      const packNpc: any = mkNPC(
        'K',
        nextAgentId++,
        `Đóng gói #${i + 1}`,
        0x7c3aed,
        -11.4,
        bz + zOff,
        'rgba(124, 58, 237, 0.92)'
      );
      packNpc.assignedBeltIdx = bi;
      packNpc.rot = -Math.PI / 2;
      packNpc.idleRot = -Math.PI / 2;
    }
    for (let i = 0; i < spawnInboundUnloadersCount; i++) {
      const colOffset = Math.floor(i / 2) * 1.15;
      const zOff = i % 2 === 0 ? -1.4 : 1.4;
      mkNPC(
        'P',
        nextAgentId++,
        `Bốc xếp Nhập #${i + 1}`,
        0x0284c7,
        22.8 - colOffset,
        IN_DOCK_Z + zOff,
        'rgba(2, 132, 199, 0.92)'
      );
    }
    if (spawnInboundKcsRfidCount > 0) {
      const qcInNpc: any = mkNPC(
        'QC_IN',
        nextAgentId++,
        'NV KCS (RFID)',
        0x0d9488,
        qcInX,
        qcInZ,
        'rgba(13, 148, 136, 0.94)'
      );
      qcInNpc.g.userData.inboundQcStation = true;

      const rfidGun = new THREE.Group();
      rfidGun.position.set(0, -0.54, 0.02);
      rfidGun.rotation.x = 1.35;
      bx(0.046, 0.13, 0.052, 0, 0, -0.04, -0.01, rfidGun, M(0x1e293b));
      bx(0.105, 0.072, 0.19, 0, 0, 0.025, 0.06, rfidGun, M(0xf59e0b));
      bx(0.076, 0.014, 0.10, 0, 0, 0.066, 0.03, rfidGun, new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
      bx(0.112, 0.076, 0.04, 0, 0, 0.025, 0.165, rfidGun, M(0x0f172a));

      const rfidLaser = new THREE.Group();
      rfidLaser.position.set(0, 0.025, 0.185);
      const beamCone = new THREE.Mesh(
        new THREE.ConeGeometry(0.14, 1.0, 16, 1, true),
        new THREE.MeshBasicMaterial({
          color: 0xef4444,
          transparent: true,
          opacity: 0.30,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      beamCone.rotation.x = -Math.PI / 2;
      beamCone.position.set(0, 0, 0.5);
      rfidLaser.add(beamCone);

      const scanLine = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.024, 0.024),
        new THREE.MeshBasicMaterial({ color: 0xff1e1e })
      );
      scanLine.position.set(0, 0, 0.65);
      rfidLaser.add(scanLine);

      const rfidRing = new THREE.Mesh(
        new THREE.RingGeometry(0.08, 0.12, 24),
        new THREE.MeshBasicMaterial({
          color: 0x22d3ee,
          transparent: true,
          opacity: 0.88,
          side: THREE.DoubleSide,
        })
      );
      rfidRing.position.set(0, 0, 0.35);
      rfidLaser.add(rfidRing);

      rfidLaser.visible = false;
      rfidGun.add(rfidLaser);
      qcInNpc.aL.add(rfidGun);
      qcInNpc.rfidGun = rfidGun;
      qcInNpc.rfidLaser = rfidLaser;
      qcInNpc.beamCone = beamCone;
      qcInNpc.scanLine = scanLine;
      qcInNpc.rfidRing = rfidRing;
      qcInNpc.scanTargetPos = new THREE.Vector3(inboundPadX - 2.0 - 0.482, 0.14 + 0.58, inboundPadZ - 2.0);
    }
    const dockWorkerHomes: [number, number][] = [
      [23.5, -3.6],
      [23.5, -1.2],
      [23.5, 1.2],
      [23.5, 3.6],
      [22.2, -4.8],
      [22.2, -2.4],
      [22.2, 2.4],
      [22.2, 4.8],
    ];
    for (let i = 0; i < spawnOutboundDockWorkersCount; i++) {
      const [lx, lz] = dockWorkerHomes[i % dockWorkerHomes.length];
      mkNPC('L', nextAgentId++, `Bốc xếp #${i + 1}`, 0x1fa65a, lx, lz, 'rgba(22, 163, 74, 0.92)');
    }

    const go = (a: any, p: any[], f?: () => void) => {
      a.path = p;
      a.fn = f;
    };
    const slide = (a: any, c: any, to: THREE.Vector3, f: () => void, d = 0.35) => {
      a.sl = { c, from: c.position.clone(), to, t: d, d, f };
    };
    const seq = (a: any, s: any[], f?: () => void) => {
      a.sq = { s, i: 0, t: 0, v0: null, fn: f };
    };

    const waitWork = (a: any, d: number, rot: number, f: () => void) => {
      a.rot = rot;
      a.waitT = d;
      a.waitFn = f;
    };

    function mv(a: any, dt: number) {
      let moved = false;
      let working = false;
      const n = a.type === 'n';
      if (a.stuck) {
        a.st = '⚠ KẸT ĐƯỜNG – chờ gỡ kẹt';
        return;
      }
      if (a.waitT && a.waitT > 0) {
        a.waitT -= dt;
        working = true;
        if (a.waitT <= 0) {
          a.waitT = 0;
          const f = a.waitFn;
          a.waitFn = null;
          if (f) f();
        }
      } else if (a.w) {
        if (a.w.c()) {
          const f = a.w.f;
          a.w = null;
          f();
        }
      } else if (a.sq) {
        const q = a.sq,
          st = q.s[q.i];
        if (!st) {
          const f = q.fn;
          a.sq = null;
          f && f();
        } else if (st.fn) {
          st.fn();
          q.i++;
        } else if (st.ang !== undefined) {
          const da = Math.atan2(Math.sin(st.ang - a.rot), Math.cos(st.ang - a.rot));
          a.rot += da * Math.min(1, dt * 6);
          if (Math.abs(da) < 0.03) {
            a.rot = st.ang;
            q.i++;
          }
        } else {
          if (q.v0 === null) q.v0 = a[st.p];
          q.t += dt;
          const k = Math.min(1, q.t / Math.max(0.05, st.d));
          a[st.p] = q.v0 + (st.to - q.v0) * k;
          if (k >= 1) {
            q.i++;
            q.t = 0;
            q.v0 = null;
          }
        }
      } else if (a.sl) {
        const s = a.sl;
        s.t -= dt;
        const k = 1 - Math.max(s.t, 0) / s.d;
        s.c.position.lerpVectors(s.from, s.to, k);
        if (n) a.b.rotation.x = 0.4 * Math.sin(k * Math.PI);
        if (s.t <= 0) {
          a.sl = null;
          if (n) a.b.rotation.x = 0;
          s.f();
        }
      } else if (n && a.path.length) {
        const t = a.path[0],
          dx = t.x - a.x,
          dz = t.z - a.z,
          d = Math.hypot(dx, dz);
        if (d < 0.05) {
          a.path.shift();
          if (!a.path.length) {
            const f = a.fn;
            a.fn = null;
            f && f();
          }
        } else {
          let st = Math.min(a.spd * dt, d);
          const ta = Math.atan2(dx, dz),
            da = Math.atan2(Math.sin(ta - a.rot), Math.cos(ta - a.rot));
          a.rot += da * Math.min(1, dt * 10);
          let pushX = 0,
            pushZ = 0;
          for (const o of ag) {
            if (o !== a && o.type === 'n') {
              const ox = a.x - o.x,
                oz = a.z - o.z,
                dist = Math.hypot(ox, oz);
              if (dist > 0.001 && dist < 0.72) {
                const rep = ((0.72 - dist) / 0.72) * dt * 1.6;
                pushX += (ox / dist) * rep;
                pushZ += (oz / dist) * rep;
              }
            }
          }
          if (Math.abs(da) > 0.6) st *= 0.35;
          a.x += (dx / d) * st + pushX;
          a.z += (dz / d) * st + pushZ;
          moved = st > 0;
        }
      } else if (!n && a.rt) {
        if (!a.rt.length) {
          const f = a.fn;
          a.rt = null;
          a.fn = null;
          f && f();
        } else {
          const t = a.rt[0];
          const nodeBlockedByOther = Boolean((t.o && t.o !== a) || isNodeNearOtherAmr(t, a, 1.12));
          if (!a.mvg) {
            if (nodeBlockedByOther) {
              const blocker =
                (t.o && t.o !== a ? t.o : null) ||
                ag.find((o) => o !== a && o.type !== 'n' && Math.hypot(o.x - t.x, o.z - t.z) < 1.25) ||
                null;
              a.bt += dt;
              const mutualDeadlock = Boolean(
                blocker && blocker.rt && blocker.rt.length > 0 && (blocker.rt[0] === a.nd || Math.hypot(blocker.rt[0].x - a.x, blocker.rt[0].z - a.z) < 1.15)
              );
              if (a.bt > 0.35) {
                const altRoute = plan(a, a.goal, t);
                if (
                  altRoute.length > 0 &&
                  altRoute[0] !== t &&
                  !(altRoute[0].o && altRoute[0].o !== a) &&
                  !isNodeNearOtherAmr(altRoute[0], a, 1.12)
                ) {
                  a.rt = altRoute;
                  a.bt = 0;
                } else if ((mutualDeadlock && a.bt > 0.55) || a.bt > 1.35) {
                  const shouldYield =
                    !blocker ||
                    (!a.carry && blocker.carry) ||
                    (Boolean(a.carry) === Boolean(blocker.carry) && a.id > blocker.id) ||
                    a.bt > 2.2;
                  if (shouldYield) {
                    const freeEscape = (a.nd?.e || [])
                      .map((e: any) => e.t)
                      .filter(
                        (nb: any) =>
                          nb !== t &&
                          (!nb.o || nb.o === a) &&
                          !isNodeNearOtherAmr(nb, a, 1.12)
                      )
                      .sort((n1: any, n2: any) => {
                        const d1 = blocker ? Math.hypot(n1.x - blocker.x, n1.z - blocker.z) : 0;
                        const d2 = blocker ? Math.hypot(n2.x - blocker.x, n2.z - blocker.z) : 0;
                        return d2 - d1;
                      })[0];
                    if (freeEscape) {
                      freeEscape.o = a;
                      const resumeFromEscape = plan(a, a.goal, undefined, freeEscape);
                      a.rt = [freeEscape, ...resumeFromEscape];
                      a.mvg = true;
                      a.bt = 0;
                    }
                  }
                }
              }
            } else {
              t.o = a;
              a.mvg = true;
              a.bt = 0;
            }
          }
          if (a.mvg) {
            const dx = t.x - a.x,
              dz = t.z - a.z,
              d = Math.hypot(dx, dz);
            if (d < 0.05) {
              a.x = t.x;
              a.z = t.z;
              if (a.nd.o === a) a.nd.o = null;
              a.nd = t;
              a.nd.o = a;
              a.rt.shift();
              a.mvg = false;
              a.bt = 0;
            } else {
              const fx = dx / d;
              const fz = dz / d;
              let blockedAheadByAmr: any = null;
              for (const o of ag) {
                if (o !== a && o.type !== 'n') {
                  const rx = o.x - a.x;
                  const rz = o.z - a.z;
                  const ahead = rx * fx + rz * fz;
                  const lat = Math.abs(rx * -fz + rz * fx);
                  if (ahead > 0.22 && ahead < 1.95 && lat < 1.10) {
                    blockedAheadByAmr = o;
                    break;
                  }
                }
              }
              if (blockedAheadByAmr) {
                a.bt += dt;
                if (Math.hypot(a.x - a.nd.x, a.z - a.nd.z) < 0.28 && a.bt > 0.45) {
                  if (t.o === a) t.o = null;
                  a.mvg = false;
                } else if (a.bt > 0.9 && (!a.carry && blockedAheadByAmr.carry || a.id > blockedAheadByAmr.id)) {
                  const bxDx = a.nd.x - a.x;
                  const bxDz = a.nd.z - a.z;
                  const bxD = Math.hypot(bxDx, bxDz);
                  if (bxD > 0.08) {
                    const backStep = Math.min(a.spd * 0.6 * dt, bxD);
                    a.x += (bxDx / bxD) * backStep;
                    a.z += (bxDz / bxD) * backStep;
                  } else {
                    if (t.o === a) t.o = null;
                    a.mvg = false;
                  }
                }
              } else {
                a.bt = 0;
                const ta = Math.atan2(dx, dz),
                  da = Math.atan2(Math.sin(ta - a.rot), Math.cos(ta - a.rot));
                a.rot += da * Math.min(1, dt * 9);
                let st = Math.min(a.spd * dt, d);
                if (Math.abs(da) > 0.5) st *= 0.15;
                a.x += fx * st;
                a.z += fz * st;
              }
            }
          }
        }
      }

      a.g.rotation.y = a.rot;
      if (n) {
        if (a.inspecting || a.openingBox || a.rfidScanning) working = true;
        if (!moved && !working && !a.busy && a.idleRot !== undefined) {
          const da = Math.atan2(Math.sin(a.idleRot - a.rot), Math.cos(a.idleRot - a.rot));
          a.rot += da * Math.min(1, dt * 8);
          a.g.rotation.y = a.rot;
        }
        a.g.position.set(a.x, a.x > 25.85 ? Math.min(1.1, ((a.x - 25.85) / 2.5) * 1.1) : 0, a.z);
        a.ph += (moved || working) ? dt * 10 : 0;
        const s = moved ? Math.sin(a.ph) : 0;
        const w = working ? Math.sin(a.ph) : 0;
        a.lL.rotation.x = s * 0.7;
        a.lR.rotation.x = -s * 0.7;
        if (a.rfidScanning) {
          if (a.rfidGun) a.rfidGun.visible = true;
          a.b.position.y = -0.05;
          a.b.rotation.x = 0.24;
          a.b.rotation.y = 0.05 * Math.cos(a.ph * 1.1);
          a.lL.rotation.x = -0.16;
          a.lR.rotation.x = 0.16;
          a.aL.rotation.x = -0.78 + 0.07 * Math.sin(a.ph * 2.0);
          a.aL.rotation.y = 0.12 * Math.cos(a.ph * 1.1);
          a.aL.rotation.z = 0;
          a.aR.rotation.x = -0.36;
          a.aR.rotation.y = 0;
          a.aR.rotation.z = 0;

          if (a.rfidGun && a.rfidLaser) {
            const baseTarget: THREE.Vector3 =
              a.scanTargetPos || new THREE.Vector3(a.x, 0.72, a.z + 1.0);
            const sweepY = 0.065 * Math.sin(a.ph * 2.0);
            const sweepHoriz = 0.11 * Math.cos(a.ph * 1.1);
            const isZAxisScan = a.scanAxis === 'Z';
            const targetWorldPt = new THREE.Vector3(
              baseTarget.x + (isZAxisScan ? sweepHoriz : -0.006),
              baseTarget.y + sweepY,
              baseTarget.z + (isZAxisScan ? 0 : sweepHoriz)
            );
            a.g.updateMatrixWorld(true);
            a.rfidGun.lookAt(targetWorldPt);
            a.rfidGun.updateMatrixWorld(true);
            const nozzlePos = new THREE.Vector3();
            a.rfidLaser.getWorldPosition(nozzlePos);
            const distToLabel = Math.max(0.16, nozzlePos.distanceTo(targetWorldPt));
            if (a.beamCone) {
              a.beamCone.scale.set(1, distToLabel, 1);
              a.beamCone.position.set(0, 0, distToLabel * 0.5);
            }
            if (a.scanLine) {
              a.scanLine.position.set(0, 0, Math.max(0.06, distToLabel - 0.008));
            }
            if (a.rfidRing) {
              const pulse = (a.ph * 0.38) % 1;
              a.rfidRing.position.set(0, 0, 0.04 + pulse * Math.max(0.1, distToLabel - 0.05));
              a.rfidRing.scale.setScalar(0.55 + pulse * 0.65);
            }
          }
        } else if (a.openingBox) {
          if (a.rfidGun) a.rfidGun.visible = false;
          a.b.position.y = -0.03;
          a.b.rotation.x = 0.22 + 0.06 * Math.sin(a.ph * 1.3);
          a.b.rotation.y = 0;
          a.aL.rotation.x = -0.98 + 0.16 * Math.sin(a.ph * 1.4);
          a.aR.rotation.x = -0.98 - 0.16 * Math.sin(a.ph * 1.4);
          a.aL.rotation.z = -0.22 * Math.abs(Math.sin(a.ph * 0.8));
          a.aR.rotation.z = 0.22 * Math.abs(Math.sin(a.ph * 0.8));
          a.aL.rotation.y = 0;
          a.aR.rotation.y = 0;
        } else {
          if (a.rfidGun) {
            a.rfidGun.visible = true;
            a.rfidGun.rotation.set(1.35, 0, 0);
          }
          a.b.position.y = 0;
          if (!a.sl) a.b.rotation.x = 0;
          a.b.rotation.y = 0;
          a.aL.rotation.z = 0;
          a.aR.rotation.z = 0;
          a.aL.rotation.y = 0;
          a.aR.rotation.y = 0;
          a.aL.rotation.x = a.carry ? -1.3 : working ? -0.85 + w * 0.35 : -s * 0.6;
          a.aR.rotation.x = a.carry ? -1.3 : working ? -0.85 - w * 0.35 : s * 0.6;
        }
      } else {
        a.g.position.set(a.x, 0, a.z);
        a.car.position.y = a.cy;
        a.cl.position.z = 0.9 + a.ext;
        a.beam.scale.z = 0.9 + a.ext;
        a.beam.position.z = (0.9 + a.ext) / 2;
        a.pL.position.x = -(0.505 + a.jw);
        a.pR.position.x = 0.505 + a.jw;
        a.bm.color.setHex(a.busy ? 0x35e08a : 0xffb020);
      }
    }

    const dy = (a: number, b: number) => Math.abs(a - b) / 1.2 + 0.15;
    function grip(a: any, c: any, P: THREE.Vector3, f?: () => void) {
      const alongZ = Math.abs(P.z - a.z) > Math.abs(P.x - a.x);
      if (alongZ) {
        a.x = P.x;
      } else {
        a.z = P.z;
      }
      a.g.position.set(a.x, 0, a.z);
      const rawAng = Math.atan2(P.x - a.x, P.z - a.z);
      const ang = Math.round(rawAng / (Math.PI / 2)) * (Math.PI / 2),
        d = alongZ ? Math.abs(P.z - a.z) : Math.abs(P.x - a.x),
        yc = P.y + 0.55,
        yr = Math.max(yc, 0.98);
      seq(
        a,
        [
          { ang },
          { p: 'jw', to: 0.2, d: 0.3 },
          { p: 'cy', to: yc, d: dy(a.cy, yc) },
          { p: 'ext', to: d, d: d / 1.4 + 0.15 },
          { p: 'jw', to: 0, d: 0.35 },
          {
            fn: () => {
              a.cl.attach(c);
              c.position.set(0, -0.55, 0);
              c.rotation.set(0, 0, 0);
            },
          },
          { p: 'cy', to: yr, d: dy(yc, yr) },
          { p: 'ext', to: 0, d: d / 1.4 + 0.15 },
          { p: 'cy', to: 0.98, d: dy(yr, 0.98) },
        ],
        f,
      );
    }

    function place(a: any, c: any, P: THREE.Vector3, f?: () => void) {
      a.z = P.z;
      a.g.position.set(a.x, 0, a.z);
      const rawAng = Math.atan2(P.x - a.x, P.z - a.z);
      const ang = Math.round(rawAng / (Math.PI / 2)) * (Math.PI / 2),
        d = Math.abs(P.x - a.x),
        yt = P.y + 0.55,
        yr = Math.max(yt, 0.98);
      seq(
        a,
        [
          { ang },
          { p: 'cy', to: yr, d: dy(a.cy, yr) },
          { p: 'ext', to: d, d: d / 1.4 + 0.15 },
          { p: 'cy', to: yt, d: dy(yr, yt) },
          { p: 'jw', to: 0.2, d: 0.3 },
          {
            fn: () => {
              scene.attach(c);
              c.position.copy(P);
              c.rotation.set(0, 0, 0);
            },
          },
          { p: 'ext', to: 0, d: d / 1.4 + 0.15 },
          { p: 'cy', to: 0.98, d: dy(yt, 0.98) },
          { p: 'jw', to: 0, d: 0.2 },
        ],
        f,
      );
    }

    let inspected = 0;
    let shipped = 0;
    let orderLeft = 12;
    let bLock: any = null;
    const zl: Record<number, any> = {};
    const rl: Record<number, any> = {};
    const eventsLog: string[] = [];

    const addEvent = (msg: string) => {
      eventsLog.unshift(`${Math.floor(SIM)}s · ${msg}`);
      if (eventsLog.length > 5) eventsLog.pop();
    };

    const bed = (k: number) => {
      const layer = Math.floor(k / 12);
      const inLayer = k % 12;
      return new THREE.Vector3(
        8.2 - Math.floor(inLayer / 2) * 1.32,
        1.1 + layer * 0.92,
        inLayer % 2 ? 0.68 : -0.68
      );
    };
    const pipe = () =>
      orderLeft > 0 ||
      ag.some((x) => x.k === 'A' && x.busy) ||
      cargos.some((c) => ['picked', 'belt', 'scan', 'ready', 'held', 'packing', 'atH'].includes(c.userData.s));

    const availableProds = Array.from(new Set(racks.map((r) => r.zi % PROD.length))).map((idx) => PROD[idx]);
    let wmsSlotCursor = 0;
    const ORD: any[] = wmsAutoScenario
      ? wmsAutoScenario.mode === 'OUTBOUND'
        ? wmsAutoScenario.lines.map((l, idx) => {
          const boxQty = Math.max(1, l.visualBoxCount || 1);
          const destSlots = Array.from({ length: boxQty }, () => {
            const sl = slots[wmsSlotCursor % Math.max(1, slots.length)];
            wmsSlotCursor++;
            return sl;
          });
          return {
            id: idx + 1,
            orderCode: wmsAutoScenario.voucherNo,
            sku: l.productCode,
            prodName: l.productName,
            qty: boxQty,
            picked: 0,
            staged: 0,
            shipped: 0,
            dest: destSlots,
          };
        })
        : []
      : manualControlMode
        ? []
        : Array.from({ length: 6 }, (_, idx) => {
          const p = availableProds[idx % Math.max(1, availableProds.length)] || PROD[idx % PROD.length];
          return {
            id: idx + 1,
            sku: String(p[0]),
            prodName: String(p[1]),
            qty: 2,
            picked: 0,
            staged: 0,
            shipped: 0,
            dest: [slots[idx * 2], slots[idx * 2 + 1]],
          };
        });

    if (!manualControlMode && !wmsAutoScenario) {
      [0, 1, 2].forEach((ordIdx, pIdx) => {
        const o = ORD[ordIdx];
        const pile = piles[pIdx];
        if (o && pile && o.picked < o.qty) {
          const c = mkCargo();
          c.position.set(pile.x, 0, pile.z);
          c.userData.s = 'atH';
          c.userData.sc = true;
          c.userData.lm.color.setHex(0x2fd16b);
          c.userData.ord = o;
          c.userData.dest = o.dest[o.picked];
          c.userData.inv = { sku: o.sku, name: o.prodName, qty: 20, exp: Date.now() + 30 * DAY };
          o.picked++;
          pile.st.push(c);
        }
      });
      if (ORD[3] && ORD[3].picked < ORD[3].qty) {
        const o = ORD[3];
        const c = mkCargo();
        c.position.set(-18.8, 0.3, 0);
        c.userData.s = 'belt';
        c.userData.ord = o;
        c.userData.dest = o.dest[o.picked];
        c.userData.inv = { sku: o.sku, name: o.prodName, qty: 20, exp: Date.now() + 30 * DAY };
        o.picked++;
      }
    }

    let nextManualOrderId = 100;
    const getReservedOutboundSlots = () => {
      const reservedByQueue = new Set<any>();
      ORD.forEach((o) => {
        for (let idx = o.picked; idx < (o.dest?.length || 0); idx++) {
          if (o.dest[idx]) reservedByQueue.add(o.dest[idx]);
        }
      });
      cargos.forEach((c) => {
        const st = c.userData.s;
        if (st && !['shelf', 'inbound', 'putaway_carry', 'staged', 'loaded'].includes(st) && c.userData.dest) {
          reservedByQueue.add(c.userData.dest);
        }
      });
      return reservedByQueue;
    };
    const getFreeOutboundSlotCount = () => {
      const reservedByQueue = getReservedOutboundSlots();
      return slots.filter((sl) => !sl.c && !sl.res && !reservedByQueue.has(sl)).length;
    };
    const allocateFreeSlots = (boxQty: number) => {
      const reservedByQueue = getReservedOutboundSlots();
      const assigned: any[] = [];
      for (let i = 0; i < boxQty; i++) {
        const freeSlot = slots.find((sl) => !sl.c && !sl.res && !reservedByQueue.has(sl));
        if (!freeSlot) break;
        reservedByQueue.add(freeSlot);
        assigned.push(freeSlot);
      }
      return assigned;
    };

    const enqueueOrderPick = (
      orderCode: string,
      items: { skuCode: string; skuName?: string; requiredQty: number }[],
      deliveryZone?: string
    ) => {
      if (!manualControlMode) {
        const z = (deliveryZone || '').toLowerCase();
        if (z.includes('a') || z.includes('nội thành')) T.dest = 'A';
        else if (z.includes('c') || z.includes('công nghệ') || z.includes('kcn')) T.dest = 'C';
        else if (z.includes('b') || z.includes('ngoại ô')) T.dest = 'B';
      }

      const list = items && items.length > 0 ? items : [{ skuCode: availableProds[0]?.[0] || 'SP-001', skuName: 'Hàng hóa', requiredQty: 2 }];
      let totalRequested = 0;
      list.forEach((it) => {
        totalRequested += Math.max(1, Math.min(MAX_OUTBOUND_SLOTS, Math.ceil(Number(it.requiredQty || 1))));
      });
      const freeCount = getFreeOutboundSlotCount();
      if (freeCount <= 0) {
        lastPutawayToast = `🚫 Bãi Tập Kết Xuất đã ĐẦY (${MAX_OUTBOUND_SLOTS}/${MAX_OUTBOUND_SLOTS} ô) — Không thể đưa thêm hàng ra bãi! Hãy gọi xe xuất bến trước.`;
        addEvent(`⚠️ Bãi Tập Kết Xuất đã đầy ${MAX_OUTBOUND_SLOTS}/${MAX_OUTBOUND_SLOTS} ô — chặn lệnh lấy hàng #${orderCode}`);
        return;
      }

      let totalBoxes = 0;
      let remainingBudget = freeCount;
      list.forEach((it) => {
        if (remainingBudget <= 0) return;
        const desired = Math.max(1, Math.min(4, Math.ceil(Number(it.requiredQty || 1))));
        const boxQty = Math.min(desired, remainingBudget);
        const destSlots = allocateFreeSlots(boxQty);
        if (destSlots.length === 0) return;
        remainingBudget -= destSlots.length;
        totalBoxes += destSlots.length;
        const matchingRack = racks.find((r) => r.cargo && r.cargo.userData.inv?.sku === it.skuCode);
        const fallbackRack = racks.find((r) => r.cargo);
        const targetSku = matchingRack
          ? it.skuCode
          : fallbackRack?.cargo?.userData?.inv?.sku || String(availableProds[0]?.[0] || 'SP-001');
        ORD.push({
          id: ++nextManualOrderId,
          orderCode,
          sku: targetSku,
          prodName: it.skuName || it.skuCode,
          qty: destSlots.length,
          picked: 0,
          staged: 0,
          shipped: 0,
          dest: destSlots,
          deliveryZone,
        });
      });
      if (totalBoxes < totalRequested) {
        lastPutawayToast = `⚠️ Bãi Xuất chỉ còn ${freeCount}/${MAX_OUTBOUND_SLOTS} ô trống — chỉ nhận ${totalBoxes} thùng để không xếp chồng!`;
      }
      addEvent(`Nhận lệnh điều phối #${orderCode} (${totalBoxes} thùng) — AMR bắt đầu lấy hàng`);
    };

    const shelfHighlightGroup = new THREE.Group();
    shelfHighlightGroup.visible = false;
    const shelfHlBgMat = new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.62,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const shelfHlBg = new THREE.Mesh(new THREE.PlaneGeometry(1.24, 1.24), shelfHlBgMat);
    shelfHlBg.rotation.x = -Math.PI / 2;
    shelfHlBg.position.set(0, -0.015, 0);
    shelfHighlightGroup.add(shelfHlBg);

    const shelfHlBorderMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    const sbLen = 1.3;
    const sbThick = 0.09;
    const sbH = 0.06;
    const sTop = new THREE.Mesh(new THREE.BoxGeometry(sbLen, sbH, sbThick), shelfHlBorderMat);
    sTop.position.set(0, 0.02, -sbLen / 2 + sbThick / 2);
    const sBot = new THREE.Mesh(new THREE.BoxGeometry(sbLen, sbH, sbThick), shelfHlBorderMat);
    sBot.position.set(0, 0.02, sbLen / 2 - sbThick / 2);
    const sLeft = new THREE.Mesh(new THREE.BoxGeometry(sbThick, sbH, sbLen), shelfHlBorderMat);
    sLeft.position.set(-sbLen / 2 + sbThick / 2, 0.02, 0);
    const sRight = new THREE.Mesh(new THREE.BoxGeometry(sbThick, sbH, sbLen), shelfHlBorderMat);
    sRight.position.set(sbLen / 2 - sbThick / 2, 0.02, 0);
    shelfHighlightGroup.add(sTop, sBot, sLeft, sRight);

    const shelfHlShellMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.2,
      depthWrite: false,
    });
    const shelfHlShell = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.92, 1.06), shelfHlShellMat);
    shelfHlShell.position.set(0, 0.45, 0);
    shelfHighlightGroup.add(shelfHlShell);

    const shelfHlWire = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(1.08, 0.94, 1.08)),
      new THREE.LineBasicMaterial({ color: 0xfacc15 })
    );
    shelfHlWire.position.set(0, 0.45, 0);
    shelfHighlightGroup.add(shelfHlWire);

    const shelfHlSpriteMat = new THREE.SpriteMaterial({ transparent: true, depthTest: false });
    const shelfHlSprite = new THREE.Sprite(shelfHlSpriteMat);
    shelfHlSprite.position.set(0, 1.48, 0);
    shelfHlSprite.scale.set(2.85, 0.72, 1);
    shelfHlSprite.renderOrder = 25;
    shelfHighlightGroup.add(shelfHlSprite);
    scene.add(shelfHighlightGroup);

    let savedCamBeforeShelfInspect: {
      tx: number;
      ty: number;
      tz: number;
      az: number;
      el: number;
      R: number;
    } | null = null;

    function focusShelfBox3D(
      rackCode: string | null,
      tier = 1,
      sku = '',
      name = '',
      restoreCam = true
    ) {
      if (!rackCode) {
        shelfHighlightGroup.visible = false;
        if (restoreCam && savedCamBeforeShelfInspect) {
          camTarget = {
            ...savedCamBeforeShelfInspect,
            speed: 3.2,
          };
          savedCamBeforeShelfInspect = null;
          userAdjustedCamera = true;
        }
        return;
      }
      const r = racks.find((rk) => rk.code === rackCode);
      if (!r) return;
      const tierNum = Math.max(1, Math.min(effectiveTiers, Number(tier || 1)));
      const shelfY = tierNum === 1 ? 0.54 : (tierHeights[tierNum - 1] ?? 1.65) + 0.04;

      if (!savedCamBeforeShelfInspect) {
        savedCamBeforeShelfInspect = {
          tx: tg.x,
          ty: tg.y,
          tz: tg.z,
          az,
          el,
          R,
        };
      }

      shelfHighlightGroup.position.set(r.x, shelfY, r.z);
      if (shelfHlSpriteMat.map) shelfHlSpriteMat.map.dispose();
      shelfHlSpriteMat.map = makeSlotHighlightSprite(
        name || sku || rackCode,
        `${sku} • ${rackCode} · T0${tierNum}`
      );
      shelfHlSpriteMat.needsUpdate = true;
      shelfHighlightGroup.visible = true;

      const gentleAz = Math.max(-0.35, Math.min(0.25, az));
      camTarget = {
        tx: r.x,
        ty: shelfY + 0.45,
        tz: r.z,
        az: gentleAz,
        el: 0.52,
        R: 15.0,
        speed: 3.0,
      };
      userAdjustedCamera = true;
    }

    const enqueueOrderPickFromRack = (
      orderCode: string,
      skuCode: string,
      skuName: string,
      qty: number,
      rackCode: string,
      deliveryZone?: string,
      tier?: number
    ): boolean => {
      if (!manualControlMode) {
        const z = (deliveryZone || '').toLowerCase();
        if (z.includes('a') || z.includes('nội thành')) T.dest = 'A';
        else if (z.includes('c') || z.includes('công nghệ') || z.includes('kcn')) T.dest = 'C';
        else if (z.includes('b') || z.includes('ngoại ô')) T.dest = 'B';
      }

      const boxQty = Math.max(1, Math.min(MAX_OUTBOUND_SLOTS, Math.floor(qty)));
      const freeCount = getFreeOutboundSlotCount();
      if (freeCount <= 0 || boxQty > freeCount) {
        lastPutawayToast =
          freeCount <= 0
            ? `🚫 Bãi Tập Kết Xuất đã ĐẦY (${MAX_OUTBOUND_SLOTS}/${MAX_OUTBOUND_SLOTS} ô) — Không cho phép chứa thêm! Hãy gọi xe xuất bến để giải phóng ô trống.`
            : `⚠️ Bãi Tập Kết Xuất chỉ còn ${freeCount}/${MAX_OUTBOUND_SLOTS} ô trống — Không đủ chỗ cho ${boxQty} thùng (không xếp chồng)!`;
        addEvent(lastPutawayToast);
        return false;
      }
      const destSlots = allocateFreeSlots(boxQty);
      if (destSlots.length < boxQty) {
        lastPutawayToast = `🚫 Bãi Tập Kết Xuất không còn đủ ô trống (${destSlots.length}/${boxQty} ô) — Vui lòng xuất bến trước!`;
        return false;
      }

      const ordId = ++nextManualOrderId;
      const candidateBoxes = cargos.filter(
        (c) =>
          c.userData.s === 'shelf' &&
          !c.userData.res &&
          !c.userData.pendingPickOrderId &&
          String(c.userData.inv?.sku || '') === String(skuCode)
      );
      candidateBoxes.sort((a, b) => {
        const aExactRack = a.userData.inv?.rk?.code === rackCode ? 0 : 1;
        const bExactRack = b.userData.inv?.rk?.code === rackCode ? 0 : 1;
        if (aExactRack !== bExactRack) return aExactRack - bExactRack;
        if (tier !== undefined) {
          const aExactTier = Number(a.userData.inv?.tier || 1) === Number(tier) ? 0 : 1;
          const bExactTier = Number(b.userData.inv?.tier || 1) === Number(tier) ? 0 : 1;
          if (aExactTier !== bExactTier) return aExactTier - bExactTier;
        }
        return (a.userData.inv?.exp || 0) - (b.userData.inv?.exp || 0);
      });

      const reservedBoxes: THREE.Group[] = [];
      for (let i = 0; i < Math.min(boxQty, candidateBoxes.length); i++) {
        const bxObj = candidateBoxes[i];
        bxObj.userData.pendingPickOrderId = ordId;
        if (bxObj.userData.lm) bxObj.userData.lm.color.setHex(0x06b6d4);
        reservedBoxes.push(bxObj);
      }

      ORD.push({
        id: ordId,
        orderCode,
        sku: skuCode,
        prodName: skuName || skuCode,
        qty: boxQty,
        picked: 0,
        staged: 0,
        shipped: 0,
        dest: destSlots,
        targetRackCode: rackCode,
        targetTier: tier,
        targetBoxes: reservedBoxes,
        deliveryZone,
      });
      addEvent(`Yêu cầu AMR lấy ${boxQty} thùng ${skuCode} tại ${rackCode}${tier ? `·T0${tier}` : ''} cho #${orderCode} (1 thùng/lượt)`);
      return true;
    };

    function pickA() {
      const st = cargos.filter((c) => c.userData.s === 'staged').length;
      const ac = cargos.filter((c) =>
        ['picked', 'belt', 'scan', 'scan_wait', 'ready', 'pack_carry', 'atH', 'toStage'].includes(c.userData.s)
      ).length;
      if (ac + st >= MAX_OUTBOUND_SLOTS) return null;
      for (const o of ORD) {
        if (o.picked >= o.qty) continue;

        if (Array.isArray(o.targetBoxes) && o.targetBoxes.length > 0) {
          const nextBox = o.targetBoxes.find(
            (b: THREE.Group) =>
              b &&
              cargos.includes(b) &&
              b.userData.s === 'shelf' &&
              !b.userData.res &&
              b.userData.inv?.rk &&
              !zl[b.userData.inv.rk.code]
          );
          if (nextBox) {
            const targetRack = nextBox.userData.inv.rk;
            targetRack.po = o;
            targetRack.pit = nextBox.userData.inv;
            return targetRack;
          }
          const stillHasWaitingOnLockedBay = o.targetBoxes.some(
            (b: THREE.Group) => b && cargos.includes(b) && b.userData.s === 'shelf' && !b.userData.res
          );
          if (stillHasWaitingOnLockedBay) continue;
        }

        const cd: any[] = [];
        racks.forEach((r) => {
          if (zl[r.code]) return;
          if (o.targetRackCode && r.code !== o.targetRackCode) return;
          if (r.cargo && !r.cargo.userData.res && (!r.cargo.userData.pendingPickOrderId || r.cargo.userData.pendingPickOrderId === o.id) && r.cargo.userData.inv.sku === o.sku) {
            cd.push({ r, it: r.cargo.userData.inv });
          }
          r.stat.forEach((v: any) => {
            if (
              v.sku === o.sku &&
              (!v.obj || (!v.obj.userData.res && (!v.obj.userData.pendingPickOrderId || v.obj.userData.pendingPickOrderId === o.id)))
            ) {
              cd.push({ r, it: v });
            }
          });
        });
        cd.sort((a, b) => {
          const simA = a.it?.cartonOrigin === 'SIM_OUTBOUND' ? 0 : 1;
          const simB = b.it?.cartonOrigin === 'SIM_OUTBOUND' ? 0 : 1;
          if (simA !== simB) return simA - simB;
          const busyA = ag.filter((x) => x.k === 'A' && x.busy && x.zi === a.r.zi).length;
          const busyB = ag.filter((x) => x.k === 'A' && x.busy && x.zi === b.r.zi).length;
          if (busyA !== busyB) return busyA - busyB;
          if (a.r.z !== b.r.z) return a.r.z - b.r.z;
          return a.it.exp - b.it.exp;
        });
        const p = cd[0];
        if (p) {
          p.r.po = o;
          p.r.pit = p.it;
          return p.r;
        }
      }
      return null;
    }

    function restA(a: any) {
      a.busy = true;
      a.zi = -1;
      a.st = 'Hết đơn – về trạm sạc';
      goTo(a, a.home, () => {
        a.busy = false;
        a.st = 'Đang sạc';
      });
    }

    function nextA(a: any) {
      if (putawayQueue.length > 0) {
        const nextTask = putawayQueue[0];
        const box =
          inboundBoxes.find(
            (b) =>
              !b.userData.res &&
              b.userData.putawayTaskId === nextTask.taskId &&
              (!manualControlMode || b.userData.boxQcStatus === 'PASSED_QC')
          ) ||
          inboundBoxes.find(
            (b) =>
              !b.userData.res &&
              !b.userData.rtvPending &&
              !b.userData.inInboundQuarantine &&
              b.userData.inv?.sku === nextTask.skuCode &&
              (!manualControlMode || b.userData.boxQcStatus === 'PASSED_QC')
          );
        if (box) {
          const task = putawayQueue.shift()!;
          jobPutAwayAMR(a, task, box);
          return;
        }
      }
      const r = pickA();
      if (r) jobA(a, r);
      else restA(a);
    }

    function jobA(a: any, r: any) {
      const it = r.pit;
      let c: any, P: THREE.Vector3;
      const tierY = (Number(it.tier || 1) === 1 ? 0.54 : (tierHeights[Number(it.tier || 1) - 1] ?? 1.65) + 0.04);
      const targetMesh = (it.obj && cargos.includes(it.obj)) ? it.obj : r.cargo;

      if (targetMesh) {
        c = targetMesh;
        if (manualControlMode && Number(it.qty || 1) > 1) {
          const remQty = Number(it.qty) - 1;
          const remBox = mkCargo();
          remBox.position.copy(c.position);
          remBox.userData.s = 'shelf';
          const updatedInv = { ...it, qty: remQty, rk: r, obj: remBox };
          remBox.userData.inv = updatedInv;
          if (r.cargo === c) r.cargo = remBox;
          r.stat = r.stat.map((v: any) =>
            v === it || (Number(v.tier) === Number(it.tier) && v.sku === it.sku) ? updatedInv : v
          );
          c.userData.inv = { ...it, qty: 1, obj: c };
        } else {
          if (r.cargo === c) r.cargo = null;
          r.stat = r.stat.filter((v: any) => !(v === it || (Number(v.tier) === Number(it.tier) && v.sku === it.sku)));
        }
        P = new THREE.Vector3(r.x, c.position.y, r.z);
      } else {
        r.stat = r.stat.filter((v: any) => v !== it);
        c = mkCargo();
        c.position.set(r.x, tierY, r.z);
        it.obj = c;
        c.userData.inv = it;
        P = new THREE.Vector3(r.x, tierY, r.z);
      }
      const u = c.userData;
      const zx = r.zx;
      u.res = true;
      r.t = 22;
      zl[r.code] = a;
      a.zi = r.zi;
      u.ord = r.po;
      u.dest = r.po.dest[r.po.picked];
      r.po.picked++;
      a.busy = true;
      a.st = 'Vào Dãy R0' + (r.zi + 1) + ' lấy hàng';

      goN(a, zx, r.z, () => {
        a.st = 'Gắp hàng từ kệ';
        grip(a, c, P, () => {
          u.s = 'picked';
          u.pendingPickOrderId = undefined;
          zl[r.code] = null;
          a.zi = -1;
          const chosenBelt = belts
            .slice()
            .sort((b1, b2) => {
              const cnt1 = cargos.filter((k) => ['belt', 'scan', 'scan_wait', 'ready'].includes(k.userData.s) && (k.userData.beltIdx ?? 0) === b1.idx).length;
              const cnt2 = cargos.filter((k) => ['belt', 'scan', 'scan_wait', 'ready'].includes(k.userData.s) && (k.userData.beltIdx ?? 0) === b2.idx).length;
              return cnt1 - cnt2;
            })[0];
          const targetBeltIdx = chosenBelt ? chosenBelt.idx : 0;
          const targetBeltZ = chosenBelt ? chosenBelt.z : 0;
          u.beltIdx = targetBeltIdx;
          a.st = `Chở hàng về Băng tải #${targetBeltIdx + 1}`;
          goN(a, -24, targetBeltZ, () => {
            a.st = `Chờ khoảng trống Băng tải #${targetBeltIdx + 1}`;
            a.w = {
              c: () => {
                const onThisBelt = cargos.filter(
                  (k) =>
                    ['belt', 'scan', 'scan_wait', 'ready'].includes(k.userData.s) &&
                    (k.userData.beltIdx ?? 0) === targetBeltIdx
                );
                const entryClear = !onThisBelt.some((k) => k.position.x < -20.2);
                const hasCapacity = onThisBelt.length < 4;
                return !chosenBelt.lock && entryClear && hasCapacity;
              },
              f: () => {
                chosenBelt.lock = a;
                a.st = `Đặt hàng lên Băng tải #${targetBeltIdx + 1}`;
                place(a, c, new THREE.Vector3(-22.0, 0.3, targetBeltZ), () => {
                  u.s = 'belt';
                  u.beltIdx = targetBeltIdx;
                  u.res = false;
                  chosenBelt.lock = null;
                  nextA(a);
                });
              },
            };
          });
        });
      });
    }

    function pickPile() {
      return piles.filter((p) => !p.pl && !p.bl && p.st.length + p.pend < 2).sort((a, b) => a.st.length + a.pend - (b.st.length + b.pend))[0];
    }

    function jobPackAndHandover(a: any, c: any, p: any) {
      const u = c.userData;
      const myBeltIdx = a.assignedBeltIdx ?? (u.beltIdx ?? 0);
      const beltZ = beltZs[u.beltIdx ?? myBeltIdx] ?? 0;
      const ly = p.st.length + p.pend;
      p.pend++;
      p.pl = a;
      u.res = true;
      a.busy = true;
      const tableX = -12.6 + (myBeltIdx % 2 === 0 ? -0.45 : 0.45);
      a.st = `Ra cuối Băng #${myBeltIdx + 1} nhận hàng đã KCS`;

      const toBeltPath: { x: number; z: number }[] = [];
      if (Math.abs(a.x - -11.4) > 0.25) toBeltPath.push({ x: -11.4, z: a.z });
      toBeltPath.push({ x: -11.4, z: beltZ });

      go(a, toBeltPath, () => {
        a.rot = -Math.PI / 2;
        u.s = 'held';
        a.g.attach(c);
        c.rotation.set(0, 0, 0);
        a.carry = true;
        a.st = `Đưa hàng Băng #${myBeltIdx + 1} tới bàn đóng gói`;
        slide(a, c, new THREE.Vector3(0, 0.55, 0.8), () => {
          go(a, [{ x: -11.4, z: 4.1 }, { x: tableX, z: 4.1 }], () => {
            a.rot = 0;
            scene.attach(c);
            c.rotation.set(0, 0, 0);
            u.s = 'packing';
            a.carry = false;
            a.st = 'Đặt thùng lên bàn đóng gói';
            slide(
              a,
              c,
              new THREE.Vector3(tableX, 1.05, 5.15),
              () => {
                a.st = `Đóng nắp thùng & dán niêm phong ${u.inv?.sku || ''}`;
                u.targetOpen = 0;
                waitWork(a, 1.05 / (effectiveNpcSpeed / 3.4), 0, () => {
                  if (u.sealTape) u.sealTape.visible = true;
                  u.s = 'held';
                  a.g.attach(c);
                  c.position.set(0, 0.55, 0.8);
                  c.rotation.set(0, 0, 0);
                  a.carry = true;
                  a.st = 'Bê thùng đã đóng gói sang khu bàn giao';
                  go(a, [{ x: -10.8, z: 4.1 }, { x: -10.8, z: p.z }], () => {
                    a.rot = Math.PI / 2;
                    scene.attach(c);
                    c.rotation.set(0, 0, 0);
                    a.st = ly ? 'Xếp hàng lên tầng 2' : 'Đặt hàng vào chồng bàn giao';
                    slide(
                      a,
                      c,
                      new THREE.Vector3(p.x, ly * 0.95, p.z),
                      () => {
                        p.st.push(c);
                        p.pend--;
                        p.pl = null;
                        u.s = 'atH';
                        u.res = false;
                        a.carry = false;

                        const nextReady = cargos.find(
                          (b) =>
                            b.userData.s === 'ready' &&
                            !b.userData.res &&
                            !b.userData.fail &&
                            (b.userData.beltIdx ?? 0) === myBeltIdx
                        );
                        const nextPile = nextReady ? pickPile() : null;
                        if (nextReady && nextPile) {
                          jobPackAndHandover(a, nextReady, nextPile);
                        } else {
                          a.st = `Về vị trí trực Băng #${myBeltIdx + 1}`;
                          go(a, [{ x: -11.4, z: p.z }, { x: a.home.x, z: a.home.z }], () => {
                            a.rot = -Math.PI / 2;
                            a.busy = false;
                            a.st = `Trực đóng gói Băng #${myBeltIdx + 1}`;
                          });
                        }
                      },
                      0.38
                    );
                  });
                });
              },
              0.32
            );
          });
        });
      });
    }

    const allTierNums = Array.from({ length: effectiveTiers }, (_, i) => i + 1);
    function isTierOccupied(r: any, t: number) {
      if (r.stat.some((i: any) => Number(i.tier) === t)) return true;
      if (t === 1 && r.cargo && (!r.cargo.userData.inv?.tier || Number(r.cargo.userData.inv?.tier) === 1)) return true;
      return false;
    }
    function getEmptyUnqueuedTiers(r: any): number[] {
      return allTierNums.filter((t) => !isTierOccupied(r, t) && !r.pendingTiers.includes(t));
    }
    function getAvailableRacksSnapshot() {
      return racks.map((r) => ({
        code: r.code,
        locationId: r.locationId,
        rowIndex: r.zi + 1,
        emptyTiers: getEmptyUnqueuedTiers(r),
        totalTiers: effectiveTiers,
      }));
    }

    function buildRowModalState(rowIndex: number) {
      const rowRacks = racks
        .filter((rk) => rk.zi + 1 === rowIndex)
        .sort((a, b) => a.code.localeCompare(b.code));
      const summaryMap = new Map<
        string,
        {
          sku: string;
          name: string;
          totalQty: number;
          totalUnits: number;
          unitName: string;
          earliestExp: number;
          slots: string[];
        }
      >();
      let emptyCount = 0;
      const totalSlots = rowRacks.length * effectiveTiers;

      const cols = rowRacks.map((rk, cIdx) => {
        const tiers = allTierNums.map((t) => {
          if (rk.pendingTiers.includes(t)) {
            return { tier: t, state: 'pending' as const };
          }
          const stItem = rk.stat.find((i: any) => Number(i.tier) === t);
          const item =
            stItem ||
            (t === 1 &&
              rk.cargo?.userData?.inv &&
              (!rk.cargo.userData.inv.tier || Number(rk.cargo.userData.inv.tier) === 1)
              ? rk.cargo.userData.inv
              : null);
          if (item) {
            const qty = Number(item.qty || 1);
            const unitsInBox = Number(item.unitsInBox ?? qty);
            const unitName = String(item.unitName || 'đvt');
            const expMs = item.exp ? new Date(item.exp).getTime() : Date.now() + 30 * DAY;
            const slotLabel = `${rk.code}·T0${t}`;
            const cur = summaryMap.get(item.sku);
            if (cur) {
              cur.totalQty += qty;
              cur.totalUnits += unitsInBox;
              cur.earliestExp = Math.min(cur.earliestExp, expMs);
              cur.slots.push(slotLabel);
            } else {
              summaryMap.set(item.sku, {
                sku: item.sku,
                name: item.name || item.sku,
                totalQty: qty,
                totalUnits: unitsInBox,
                unitName,
                earliestExp: expMs,
                slots: [slotLabel],
              });
            }
            return {
              tier: t,
              state: 'occupied' as const,
              sku: item.sku,
              name: item.name,
              qty,
              unitsInBox,
              unitName,
              cartonOrigin: (item.cartonOrigin || 'EXISTING') as 'EXISTING' | 'SIM_INBOUND' | 'SIM_OUTBOUND',
              exp: expMs,
              locationId: rk.locationId,
            };
          }
          emptyCount++;
          return { tier: t, state: 'empty' as const };
        });
        return {
          code: rk.code,
          colIndex: cIdx + 1,
          tiers,
        };
      });

      return {
        rowIndex,
        rowCode: `R${String(rowIndex).padStart(2, '0')}`,
        totalSlots,
        emptyCount,
        skuSummary: Array.from(summaryMap.values()),
        cols,
      };
    }

    const defectCargoMap = new Map<
      string,
      {
        cargo: THREE.Group;
        slotIdx: number;
        ord: any;
        oldRackCode: string;
        skuCode: string;
        skuName: string;
        tier: number;
      }
    >();

    let camTarget: {
      tx: number;
      ty: number;
      tz: number;
      az: number;
      el: number;
      R: number;
      speed: number;
    } | null = null;
    let savedCamBeforeQc: {
      tx: number;
      ty: number;
      tz: number;
      az: number;
      el: number;
      R: number;
    } | null = null;
    let isInitialCamMount = true;
    let activeInspectedCargo: THREE.Group | null = null;
    let qcAnimTimers: number[] = [];
    const clearQcAnimTimers = () => {
      qcAnimTimers.forEach((id) => window.clearTimeout(id));
      qcAnimTimers = [];
    };

    function markOnPadBoxesQcPassed3D(skuCodes?: string[]) {
      const targetSet = skuCodes && skuCodes.length > 0 ? new Set(skuCodes.map(String)) : null;
      inboundBoxes.forEach((b) => {
        if (b.userData.res || b.userData.putawayTaskId || b.userData.rtvPending || b.userData.inInboundQuarantine) return;
        const bSku = String(b.userData.inv?.sku || '');
        if (targetSet && !targetSet.has(bSku)) return;
        if (b.userData.boxQcStatus === 'FAILED_QC' || b.userData.isMarkedDefect) return;
        b.userData.boxQcStatus = 'PASSED_QC';
        b.userData.lm.color.setHex(0x10b981);
        if (b.userData.inv) {
          b.userData.inv.inboundQcStatus = 'PASSED_QC';
        }
      });
      computeOverflowAndPadStats();
    }

    function runInboundQcAnim(skuCodes?: string[]) {
      const qcAgent = ag.find((a) => a.k === 'QC_IN');
      const skuText = skuCodes && skuCodes.length > 0 ? skuCodes.join(', ') : 'toàn bộ Bãi Nhập';
      clearQcAnimTimers();
      allSceneSprites.forEach((sp) => {
        sp.visible = true;
      });
      inboundBoxes.forEach((b) => {
        if (!skuCodes || skuCodes.length === 0 || skuCodes.includes(b.userData.inv?.sku)) {
          b.userData.targetOpen = 0;
          b.userData.slowOpen = false;
        }
      });
      if (qcAgent) {
        const firstBox = getTopmostBoxAtSameStack(inboundBoxes[0] || null);
        const tx = firstBox ? firstBox.position.x : inboundColXs[0];
        const ty = firstBox ? firstBox.position.y : INBOUND_BOX_Y;
        const tz = firstBox ? firstBox.position.z : inboundRowZs[0];
        const rowIdx = getInboundRowIdx(tz);
        const { aisleZ, faceRot, labelSign } = getInboundRowAisle(rowIdx);
        const standX = faceRot === 0 ? tx + 0.34 : tx - 0.34;
        const labelZ = tz + labelSign * 0.482;
        qcAgent.scanAxis = 'Z';
        qcAgent.scanTargetPos = new THREE.Vector3(tx, ty + 0.58, labelZ);
        qcAgent.busy = true;
        qcAgent.openingBox = false;
        qcAgent.rfidScanning = false;
        if (qcAgent.rfidLaser) qcAgent.rfidLaser.visible = false;
        qcAgent.st = `Kiểm định KCS Nhập: ${skuText}`;
        go(qcAgent, buildQcPerimeterPath(qcAgent.x, qcAgent.z, aisleZ, standX), () => {
          qcAgent.rot = faceRot;
          qcAgent.rfidScanning = true;
          if (qcAgent.rfidLaser) qcAgent.rfidLaser.visible = true;
          waitWork(qcAgent, 1.0 / (effectiveNpcSpeed / 3.4), faceRot, () => {
            qcAgent.rfidScanning = false;
            if (qcAgent.rfidLaser) qcAgent.rfidLaser.visible = false;
            addEvent(`NV KCS (RFID) hoàn tất kiểm định ${skuText}`);
            go(qcAgent, [{ x: 7.4, z: aisleZ }, { x: qcAgent.home.x, z: qcAgent.home.z }], () => {
              qcAgent.busy = false;
              qcAgent.st = 'Trực KCS (RFID)';
            });
          });
        });
      } else {
        addEvent(`KCS Nhập hoàn tất kiểm tra ${skuText}`);
      }
    }

    function pickTargetDefectBoxes(skuCode: string, defectQty = 1): THREE.Group[] {
      const matchingBoxes = inboundBoxes.filter(
        (b) => !b.userData.res && !b.userData.rtvPending && b.userData.inv?.sku === skuCode
      );
      if (matchingBoxes.length === 0) return [];
      const countToHandle = Math.max(1, Math.min(matchingBoxes.length, Math.floor(defectQty || 1)));
      const prioritized: THREE.Group[] = [];
      const addUnique = (b: THREE.Group | null) => {
        if (b && matchingBoxes.includes(b) && !prioritized.includes(b)) {
          prioritized.push(b);
        }
      };
      addUnique(activeInspectedCargo);
      matchingBoxes.filter((b) => b.userData.isMarkedDefect).forEach(addUnique);
      matchingBoxes
        .slice()
        .sort((a, b) => (a.userData.inboundSlotIdx ?? 99) - (b.userData.inboundSlotIdx ?? 99))
        .forEach(addUnique);
      return prioritized.slice(0, countToHandle);
    }

    function markInboundDefectBox3D(skuCode: string, defectQty = 1) {
      const chosen = pickTargetDefectBoxes(skuCode, defectQty);
      chosen.forEach((b, idx) => {
        b.userData.isMarkedDefect = true;
        b.userData.lm.color.setHex(0xef4444);
        if (b.userData.inv) {
          b.userData.inv.inboundQcStatus = 'FAILED_QC';
          b.userData.inv.inboundDefectQty = chosen.length;
        }
        if (b.userData.inInboundQuarantine) return;
        const qSlot = inboundQuarantineSlots[idx % inboundQuarantineSlots.length];
        const unloader = ag.find((a) => a.k === 'P' && !a.busy);
        if (idx === 0 && unloader) {
          const rowIdx = getInboundRowIdx(b.position.z);
          const { aisleZ, faceRot } = getInboundRowAisle(rowIdx);
          const bxPos = b.position.x;
          b.userData.res = true;
          unloader.busy = true;
          unloader.st = `🏷️ Chuyển thùng lỗi ${skuCode} sang Khu Cách Ly Hàng Lỗi Nhập (${qSlot.code})`;
          go(
            unloader,
            [
              { x: 21.8, z: unloader.z },
              { x: 21.8, z: aisleZ },
              { x: bxPos, z: aisleZ },
            ],
            () => {
              unloader.rot = faceRot;
              b.userData.inboundSlotIdx = undefined;
              scene.attach(b);
              b.rotation.set(0, 0, 0);
              unloader.g.attach(b);
              b.position.set(0, 0.85, 0.65);
              unloader.carry = true;
              const qAisleZ = qSlot.z <= inboundQuarantineZ ? 14.2 : 22.6;
              const qFaceRot = qSlot.z <= inboundQuarantineZ ? 0 : Math.PI;
              go(
                unloader,
                [
                  { x: 21.8, z: aisleZ },
                  { x: 21.8, z: qAisleZ },
                  { x: qSlot.x, z: qAisleZ },
                ],
                () => {
                  unloader.rot = qFaceRot;
                  scene.attach(b);
                  b.rotation.set(0, 0, 0);
                  slide(
                    unloader,
                    b,
                    new THREE.Vector3(qSlot.x, 0.04, qSlot.z),
                    () => {
                      b.userData.res = false;
                      b.userData.inInboundQuarantine = true;
                      unloader.carry = false;
                      addEvent(`🏷️ Đã cách ly thùng lỗi ${skuCode} vào Khu Trả Hàng Lỗi (${qSlot.code})`);
                      go(unloader, [{ x: 21.8, z: qAisleZ }, { x: unloader.home.x, z: unloader.home.z }], () => {
                        unloader.busy = false;
                        unloader.st = 'Trực Cửa Dock Nhập – Chờ xe NCC';
                      });
                    },
                    0.28
                  );
                }
              );
            }
          );
        } else {
          b.userData.inboundSlotIdx = undefined;
          b.userData.inInboundQuarantine = true;
          b.position.set(qSlot.x, 0.03, qSlot.z);
        }
      });
    }

    function resolveInboundDefect3D(
      skuCode: string,
      action: 'RETURN_SUPPLIER' | 'REWORK' | 'SCRAP',
      defectQty = 1
    ) {
      const targetBoxes = pickTargetDefectBoxes(skuCode, defectQty);
      if (targetBoxes.length === 0) return;
      const countToHandle = targetBoxes.length;

      if (action === 'REWORK') {
        const qcAgent = ag.find((a) => a.k === 'QC_IN');
        const firstBox = targetBoxes[0];
        targetBoxes.forEach((b) => {
          b.userData.isMarkedDefect = false;
          b.userData.lm.color.setHex(0x10b981);
          if (b.userData.inv) {
            b.userData.inv.inboundQcStatus = 'PASSED_QC';
            b.userData.inv.inboundDefectQty = 0;
          }
        });
        if (qcAgent && firstBox) {
          const rowIdx = getInboundRowIdx(firstBox.position.z);
          const { aisleZ, faceRot } = getInboundRowAisle(rowIdx);
          qcAgent.busy = true;
          qcAgent.st = `🔧 Đang bọc lại & gia cố ${countToHandle} thùng ${skuCode}`;
          go(qcAgent, buildQcPerimeterPath(qcAgent.x, qcAgent.z, aisleZ, firstBox.position.x), () => {
            qcAgent.rot = faceRot;
            qcAgent.openingBox = true;
            waitWork(qcAgent, 1.1 / (effectiveNpcSpeed / 3.4), faceRot, () => {
              qcAgent.openingBox = false;
              addEvent(`🔧 Đã bọc lại vỏ ${countToHandle} thùng ${skuCode} tại Bãi Nhập — Đạt chuẩn KCS`);
              go(qcAgent, [{ x: 7.4, z: aisleZ }, { x: qcAgent.home.x, z: qcAgent.home.z }], () => {
                qcAgent.busy = false;
                qcAgent.st = 'Trực KCS (RFID)';
              });
            });
          });
        } else {
          addEvent(`🔧 Đã bọc lại vỏ ${countToHandle} thùng ${skuCode} tại Bãi Nhập — Đạt chuẩn KCS`);
        }
        return;
      }

      if (action === 'RETURN_SUPPLIER') {
        const firstInv = targetBoxes[0]?.userData?.inv;
        const supplierName =
          firstInv?.supplierName ||
          skuSupplierMapRef.current[skuCode] ||
          'NCC Chiến Lược Kho (Giao ngay)';
        enqueueRtvReturnJob3D(
          skuCode,
          firstInv?.name || skuCode,
          targetBoxes.length,
          supplierName,
          targetBoxes
        );
        return;
      }

      const unloader = ag.find((a) => a.k === 'P' && !a.busy) || ag.find((a) => a.k === 'P');
      const primaryBox = targetBoxes[0];

      targetBoxes.slice(1).forEach((extraBox) => {
        extraBox.userData.lm.color.setHex(0x991b1b);
        const idx = inboundBoxes.indexOf(extraBox);
        if (idx >= 0) inboundBoxes.splice(idx, 1);
        scene.remove(extraBox);
        const cIdx = cargos.indexOf(extraBox);
        if (cIdx >= 0) cargos.splice(cIdx, 1);
      });

      primaryBox.userData.res = true;
      primaryBox.userData.lm.color.setHex(0x991b1b);

      if (!unloader) {
        const idx = inboundBoxes.indexOf(primaryBox);
        if (idx >= 0) inboundBoxes.splice(idx, 1);
        scene.remove(primaryBox);
        const cIdx = cargos.indexOf(primaryBox);
        if (cIdx >= 0) cargos.splice(cIdx, 1);
        layoutInboundBoxes();
        addEvent(`🗑️ Đã tiêu hủy ${countToHandle} thùng hỏng nặng ${skuCode}`);
        return;
      }

      const rowIdx = getInboundRowIdx(primaryBox.position.z);
      const { aisleZ, faceRot } = getInboundRowAisle(rowIdx);
      const bxPos = primaryBox.position.x;

      unloader.busy = true;
      unloader.st = `🗑️ Ra Bãi Nhập chuyển ${countToHandle} thùng hỏng ${skuCode} đi tiêu hủy`;

      go(
        unloader,
        [
          { x: 21.8, z: unloader.z },
          { x: 21.8, z: aisleZ },
          { x: bxPos, z: aisleZ },
        ],
        () => {
          unloader.rot = faceRot;
          const idx = inboundBoxes.indexOf(primaryBox);
          if (idx >= 0) inboundBoxes.splice(idx, 1);
          layoutInboundBoxes();
          scene.attach(primaryBox);
          primaryBox.rotation.set(0, 0, 0);
          unloader.g.attach(primaryBox);
          primaryBox.position.set(0, 0.85, 0.65);
          unloader.carry = true;

          unloader.st = `🗑️ Chuyển ${countToHandle} thùng hỏng ${skuCode} sang Khu Cách Ly tiêu hủy`;
          go(
            unloader,
            [
              { x: 7.4, z: aisleZ },
              { x: 7.4, z: -2.0 },
              { x: -16.0, z: -2.0 },
              { x: quarantineX + 1.2, z: quarantineZ },
            ],
            () => {
              unloader.g.remove(primaryBox);
              scene.remove(primaryBox);
              const cIdx = cargos.indexOf(primaryBox);
              if (cIdx >= 0) cargos.splice(cIdx, 1);
              unloader.carry = false;
              addEvent(`🗑️ Đã tiêu hủy ${countToHandle} thùng hỏng nặng ${skuCode} tại Khu Cách Ly`);
              go(
                unloader,
                [
                  { x: -16.0, z: -2.0 },
                  { x: 21.8, z: -2.0 },
                  { x: unloader.home.x, z: unloader.home.z },
                ],
                () => {
                  unloader.busy = false;
                  unloader.st = 'Trực Cửa Dock Nhập – Chờ xe NCC';
                }
              );
            }
          );
        }
      );
    }

    function getTopmostBoxAtSameStack(box: THREE.Group | null): THREE.Group | null {
      if (!box) return null;
      const sameStack = inboundBoxes.filter(
        (b) =>
          !b.userData.res &&
          Math.abs(b.position.x - box.position.x) < 0.35 &&
          Math.abs(b.position.z - box.position.z) < 0.35
      );
      if (sameStack.length <= 1) return box;
      sameStack.sort((a, b) => b.position.y - a.position.y);
      return sameStack[0];
    }

    function buildQcPerimeterPath(fromX: number, fromZ: number, targetAisleZ: number, targetX: number) {
      const pts: { x: number; z: number }[] = [];
      if (Math.abs(fromZ - targetAisleZ) < 0.35) {
        pts.push({ x: targetX, z: targetAisleZ });
      } else if (fromX <= 8.0) {
        pts.push({ x: 7.4, z: targetAisleZ }, { x: targetX, z: targetAisleZ });
      } else {
        const curAisleZ =
          Math.abs(fromZ - -11.0) <= Math.abs(fromZ - -8.4) && Math.abs(fromZ - -11.0) <= Math.abs(fromZ - -3.4)
            ? -11.0
            : Math.abs(fromZ - -8.4) <= Math.abs(fromZ - -3.4)
              ? -8.4
              : -3.4;
        pts.push(
          { x: fromX, z: curAisleZ },
          { x: 7.4, z: curAisleZ },
          { x: 7.4, z: targetAisleZ },
          { x: targetX, z: targetAisleZ }
        );
      }
      return pts;
    }

    function setInboundQcManualView(
      skuCode: string | null,
      mode: 'INFO' | 'OPEN_BOX' | 'SCAN_RFID' | 'CLOSE' | boolean = 'INFO'
    ) {
      const qcAgent = ag.find((a) => a.k === 'QC_IN');
      clearQcAnimTimers();

      if (!skuCode || mode === 'CLOSE') {
        allSceneSprites.forEach((sp) => {
          sp.visible = true;
        });
        ag.filter((x) => x.k === 'P').forEach((x) => {
          x.g.visible = true;
        });
        inboundBoxes.forEach((b) => {
          b.userData.targetOpen = 0;
          b.userData.slowOpen = false;
        });
        if (qcAgent) {
          qcAgent.openingBox = false;
          qcAgent.rfidScanning = false;
          if (qcAgent.rfidLaser) qcAgent.rfidLaser.visible = false;
          const exitZ =
            Math.abs(qcAgent.z - -11.0) <= Math.abs(qcAgent.z - -8.4) && Math.abs(qcAgent.z - -11.0) <= Math.abs(qcAgent.z - -3.4)
              ? -11.0
              : Math.abs(qcAgent.z - -8.4) <= Math.abs(qcAgent.z - -3.4)
                ? -8.4
                : -3.4;
          const returnPts =
            qcAgent.x <= 8.0
              ? [{ x: qcAgent.home.x, z: qcAgent.home.z }]
              : [
                { x: 7.4, z: exitZ },
                { x: qcAgent.home.x, z: qcAgent.home.z },
              ];
          go(qcAgent, returnPts, () => {
            qcAgent.busy = false;
            qcAgent.st = 'Trực KCS (RFID)';
          });
        }
        activeInspectedCargo = null;
        camTarget =
          savedCamBeforeQc && savedCamBeforeQc.tz < -2
            ? {
              tx: savedCamBeforeQc.tx,
              ty: savedCamBeforeQc.ty,
              tz: savedCamBeforeQc.tz,
              az: savedCamBeforeQc.az,
              el: savedCamBeforeQc.el,
              R: Math.max(22, savedCamBeforeQc.R),
              speed: 3.2,
            }
            : {
              tx: inboundPadX - 1.5,
              ty: 1.35,
              tz: inboundPadZ + 0.5,
              az: 0,
              el: 0.78,
              R: 25,
              speed: 3.2,
            };
        savedCamBeforeQc = null;
        userAdjustedCamera = true;
        return;
      }

      if (!savedCamBeforeQc) {
        savedCamBeforeQc = {
          tx: tg.x,
          ty: tg.y,
          tz: tg.z,
          az,
          el,
          R,
        };
      }

      const rawTargetBox =
        (activeInspectedCargo &&
          activeInspectedCargo.userData?.inv?.sku === skuCode &&
          inboundBoxes.includes(activeInspectedCargo) &&
          activeInspectedCargo.userData?.boxQcStatus !== 'PASSED_QC'
          ? activeInspectedCargo
          : null) ||
        inboundBoxes.find(
          (b) =>
            !b.userData.res &&
            !b.userData.putawayTaskId &&
            !b.userData.inInboundQuarantine &&
            b.userData.inv?.sku === skuCode &&
            b.userData.boxQcStatus !== 'PASSED_QC'
        ) ||
        inboundBoxes.find((b) => b.userData.inv?.sku === skuCode) ||
        inboundBoxes[0] ||
        cargos.find((b) => b.userData.inv?.sku === skuCode && b.userData.inv?.isInbound) ||
        null;

      const targetBox = getTopmostBoxAtSameStack(rawTargetBox);
      if (targetBox) activeInspectedCargo = targetBox;

      const bxPos = targetBox ? targetBox.position.x : inboundColXs[0];
      const byPos = targetBox ? targetBox.position.y : INBOUND_BOX_Y;
      const bzPos = targetBox ? targetBox.position.z : inboundRowZs[0];

      const colIdx = inboundColXs.reduce(
        (best, cx, i) => (Math.abs(cx - bxPos) < Math.abs(inboundColXs[best] - bxPos) ? i : best),
        0
      );
      const rowIdx = getInboundRowIdx(bzPos);
      const { aisleZ, faceRot, labelSign } = getInboundRowAisle(rowIdx);
      const isFacingSouth = faceRot === 0;
      const palletCode = `BN-${String(rowIdx * inboundColXs.length + colIdx + 1).padStart(2, '0')}`;
      const layerNum = 1;
      const boxIndexNum = targetBox ? Math.max(1, inboundBoxes.indexOf(targetBox) + 1) : 1;

      setManualQcModal((prev) =>
        prev && prev.skuCode === skuCode
          ? { ...prev, palletLabel: palletCode, layerNum, boxIndexNum }
          : prev
      );

      const standX = isFacingSouth ? bxPos + 0.34 : bxPos - 0.34;
      const labelZ = bzPos + labelSign * 0.482;

      if (qcAgent) {
        qcAgent.scanAxis = 'Z';
        qcAgent.scanTargetPos = new THREE.Vector3(bxPos, byPos + 0.58, labelZ);
      }

      const resolvedMode =
        mode === true ? 'OPEN_BOX' : mode === false ? 'INFO' : mode;

      if (resolvedMode === 'INFO') {
        allSceneSprites.forEach((sp) => {
          sp.visible = true;
        });
        ag.filter((x) => x.k === 'P').forEach((x) => {
          x.g.visible = true;
        });
        inboundBoxes.forEach((b) => {
          if (b !== targetBox) {
            b.userData.targetOpen = 0;
            b.userData.slowOpen = false;
          }
        });
        camTarget = {
          tx: bxPos,
          ty: byPos + 0.55,
          tz: bzPos,
          az: 0.08,
          el: 0.72,
          R: 12.2,
          speed: 3.8,
        };
        if (qcAgent) {
          qcAgent.busy = true;
          qcAgent.openingBox = false;
          qcAgent.rfidScanning = false;
          if (qcAgent.rfidLaser) qcAgent.rfidLaser.visible = false;
          qcAgent.st = `Chuẩn bị kiểm tra thùng #${boxIndexNum} (${palletCode})`;
          go(qcAgent, buildQcPerimeterPath(qcAgent.x, qcAgent.z, aisleZ, standX), () => {
            qcAgent.rot = faceRot;
          });
        }
      } else if (resolvedMode === 'OPEN_BOX') {
        allSceneSprites.forEach((sp) => {
          sp.visible = false;
        });
        ag.filter((x) => x.k === 'P' && !x.busy).forEach((x) => {
          x.g.visible = false;
        });
        inboundBoxes.forEach((b) => {
          if (b !== targetBox) {
            b.userData.targetOpen = 0;
            b.userData.slowOpen = false;
          }
        });
        camTarget = {
          tx: bxPos,
          ty: byPos + 0.62,
          tz: bzPos,
          az: isFacingSouth ? 0.22 : -0.22,
          el: 0.76,
          R: 6.2,
          speed: 3.0,
        };
        if (qcAgent) {
          qcAgent.busy = true;
          qcAgent.rfidScanning = false;
          if (qcAgent.rfidLaser) qcAgent.rfidLaser.visible = false;
          qcAgent.st = `Đang mở nắp thùng #${boxIndexNum} (${palletCode})`;
          go(qcAgent, buildQcPerimeterPath(qcAgent.x, qcAgent.z, aisleZ, bxPos), () => {
            qcAgent.rot = faceRot;
            qcAgent.openingBox = true;
          });
        }
        const t1 = window.setTimeout(() => {
          if (targetBox) {
            targetBox.userData.slowOpen = true;
            targetBox.userData.targetOpen = 1;
          }
        }, 420);
        const t2 = window.setTimeout(() => {
          if (qcAgent) qcAgent.openingBox = false;
        }, 1750);
        qcAnimTimers.push(t1, t2);
      } else if (resolvedMode === 'SCAN_RFID') {
        allSceneSprites.forEach((sp) => {
          sp.visible = false;
        });
        ag.filter((x) => x.k === 'P' && !x.busy).forEach((x) => {
          x.g.visible = false;
        });
        if (targetBox) {
          targetBox.userData.slowOpen = true;
          targetBox.userData.targetOpen = 0;
        }
        camTarget = {
          tx: bxPos,
          ty: byPos + 0.62,
          tz: isFacingSouth ? bzPos - 0.65 : bzPos + 0.65,
          az: isFacingSouth ? -2.45 : 0.65,
          el: 0.42,
          R: 5.6,
          speed: 3.2,
        };
        if (qcAgent) {
          qcAgent.busy = true;
          qcAgent.openingBox = false;
          qcAgent.st = `Đang cầm máy RFID quét mã vạch thùng #${boxIndexNum} (${palletCode})`;
          go(qcAgent, buildQcPerimeterPath(qcAgent.x, qcAgent.z, aisleZ, standX), () => {
            qcAgent.rot = faceRot;
            qcAgent.rfidScanning = true;
            if (qcAgent.rfidLaser) qcAgent.rfidLaser.visible = true;
          });
          const tScanStart = window.setTimeout(() => {
            if (qcAgent.path.length === 0) {
              qcAgent.rot = faceRot;
              qcAgent.rfidScanning = true;
              if (qcAgent.rfidLaser) qcAgent.rfidLaser.visible = true;
            }
          }, 450);
          const tScanEnd = window.setTimeout(() => {
            qcAgent.rfidScanning = false;
            if (qcAgent.rfidLaser) qcAgent.rfidLaser.visible = false;
            allSceneSprites.forEach((sp) => {
              sp.visible = true;
            });
            ag.filter((x) => x.k === 'P').forEach((x) => {
              x.g.visible = true;
            });
          }, 2150);
          qcAnimTimers.push(tScanStart, tScanEnd);
        }
      }
    }

    function resolveBeltDefect3D(defectId: string, action: 'REPACK' | 'RETURN_TO_SHELF' | 'DISCARD') {
      const entry = defectCargoMap.get(defectId);
      setBeltDefects((prev) => prev.filter((d) => d.id !== defectId));
      if (!entry) return;
      defectCargoMap.delete(defectId);

      const c = entry.cargo;
      const u = c.userData;

      if (action === 'REPACK') {
        u.fail = false;
        u.reworked = true;
        u.lm.color.setHex(0x2fd16b);
        const packer = ag.find((a) => a.k === 'K' && !a.busy) || ag.find((a) => a.k === 'K');
        const pile = pickPile() || piles[0];
        if (packer && !packer.busy && pile) {
          const ly = pile.st.length + pile.pend;
          pile.pend++;
          pile.pl = packer;
          packer.busy = true;
          u.res = true;
          packer.st = 'Tái đóng gói hàng lỗi KCS';
          go(packer, [{ x: quarantineX + 1.4, z: quarantineZ }], () => {
            u.s = 'held';
            packer.g.attach(c);
            c.rotation.set(0, 0, 0);
            packer.carry = true;
            slide(packer, c, new THREE.Vector3(0, 0.55, 0.8), () => {
              go(packer, [{ x: -12.6, z: 3.55 }], () => {
                packer.rot = 0;
                scene.attach(c);
                c.rotation.set(0, 0, 0);
                u.s = 'packing';
                packer.carry = false;
                slide(packer, c, new THREE.Vector3(-12.6, 1.05, 4.75), () => {
                  u.targetOpen = 0;
                  waitWork(packer, 0.85 / (effectiveNpcSpeed / 3.4), 0, () => {
                    if (u.sealTape) u.sealTape.visible = true;
                    u.s = 'held';
                    packer.g.attach(c);
                    c.position.set(0, 0.55, 0.8);
                    packer.carry = true;
                    go(packer, [{ x: -11.0, z: 3.4 }, { x: -10.3, z: pile.z }], () => {
                      packer.rot = Math.PI / 2;
                      scene.attach(c);
                      c.rotation.set(0, 0, 0);
                      slide(packer, c, new THREE.Vector3(pile.x, ly * 0.95, pile.z), () => {
                        pile.st.push(c);
                        pile.pend--;
                        pile.pl = null;
                        u.s = 'atH';
                        u.res = false;
                        packer.carry = false;
                        addEvent(`Đã bọc lại thùng ${entry.skuCode} từ Khu Cách Ly KCS — tiếp tục bàn giao`);
                        go(packer, [{ x: -11.2, z: pile.z }, { x: packer.home.x, z: packer.home.z }], () => {
                          packer.busy = false;
                          packer.st = 'Chờ hàng qua KCS';
                        });
                      });
                    });
                  });
                });
              });
            });
          });
        } else {
          u.s = 'ready';
          u.res = false;
          c.position.set(EX, 0.3, 0);
          addEvent(`Đã xử lý bọc lại ${entry.skuCode} — chuyển bàn đóng gói`);
        }
      } else if (action === 'RETURN_TO_SHELF') {
        scene.remove(c);
        const cIdx = cargos.indexOf(c);
        if (cIdx >= 0) cargos.splice(cIdx, 1);
        if (entry.ord && entry.ord.picked > 0) {
          entry.ord.picked--;
        }
        addEvent(`Hoàn trả kiện ${entry.skuCode} từ Khu Cách Ly KCS về Kho Khu 1 kiểm kê (${entry.oldRackCode || 'Khu 1'})`);
      } else {
        scene.remove(c);
        const cIdx = cargos.indexOf(c);
        if (cIdx >= 0) cargos.splice(cIdx, 1);
        const hasMoreOnRack = racks.some(
          (r) =>
            (r.cargo && r.cargo.userData.inv?.sku === entry.skuCode) ||
            r.stat.some((v: any) => v.sku === entry.skuCode)
        );
        if (entry.ord && entry.ord.picked > 0 && hasMoreOnRack) {
          entry.ord.picked--;
          addEvent(`🗑️ Hủy kiện lỗi ${entry.skuCode} & điều AMR lấy bù 1 thùng chuẩn từ kệ`);
        } else {
          addEvent(`🗑️ Hủy kiện lỗi ${entry.skuCode} tại Khu Cách Ly KCS`);
        }
      }
    }

    let lastPutawayToast = '';
    async function executeBatchPutaway(
      assignments: { rackCode: string; tier: number; skuCode: string; skuName: string; qty: number; exp?: number }[]
    ) {
      if (!assignments || assignments.length === 0) return;
      const backendPayload: { locationId: string; rackCode: string; tier: number; skuCode: string; quantity?: number }[] = [];

      assignments.forEach((a) => {
        const r = racks.find((rk) => rk.code === a.rackCode);
        if (!r) return;
        const freeBox = inboundBoxes.find(
          (b) =>
            !b.userData.res &&
            !b.userData.putawayTaskId &&
            !b.userData.rtvPending &&
            !b.userData.inInboundQuarantine &&
            b.userData.inv?.sku === a.skuCode &&
            (!manualControlMode || b.userData.boxQcStatus === 'PASSED_QC')
        );
        if (!freeBox) return;

        const avail = getEmptyUnqueuedTiers(r);
        const targetTier = avail.includes(a.tier) ? a.tier : avail[0] || a.tier;
        if (!r.pendingTiers.includes(targetTier)) {
          r.pendingTiers.push(targetTier);
        }
        const expMs = a.exp || Date.now() + 30 * DAY;
        const task: PutawayTask = {
          taskId: `${r.code}-T${targetTier}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          rack: r,
          rackCode: r.code,
          locationId: r.locationId,
          tier: targetTier,
          skuCode: a.skuCode,
          skuName: a.skuName || a.skuCode,
          qty: 1,
          exp: expMs,
          status: 'queued',
        };
        putawayQueue.push(task);
        activePutawayTasks.push(task);
        targetUnassignedQtyBySku.set(
          task.skuCode,
          Math.max(0, (targetUnassignedQtyBySku.get(task.skuCode) ?? 1) - 1)
        );

        freeBox.userData.putawayTaskId = task.taskId;
        freeBox.userData.inv = {
          ...freeBox.userData.inv,
          sku: task.skuCode,
          name: task.skuName,
          qty: 1,
          exp: task.exp,
          tier: targetTier,
          isInbound: true,
        };

        if (r.locationId) {
          backendPayload.push({
            locationId: r.locationId,
            rackCode: r.code,
            tier: targetTier,
            skuCode: task.skuCode,
            quantity: 1,
          });
        }
        setInspectedRowModal((prev) => (prev && prev.rowIndex === r.zi + 1 ? buildRowModalState(r.zi + 1) : prev));
      });
      computeOverflowAndPadStats();

      if (backendPayload.length === 0 && putawayQueue.length === 0) {
        lastPutawayToast = '⚠️ Không đủ thùng đã đạt KCS trên Bãi Nhập để xếp lên kệ!';
        return;
      }

      const totalBoxes = assignments.reduce((s, a) => s + Number(a.qty || 1), 0);
      const rackSummary = Array.from(new Set(assignments.map((a) => `${a.rackCode}(T0${a.tier})`))).join(', ');
      lastPutawayToast = `✅ Đã áp dụng & lưu: Xếp ${totalBoxes} thùng lên ${rackSummary}`;
      addEvent(`Áp dụng xếp ${totalBoxes} thùng lên kệ: ${rackSummary}`);

      if (backendPayload.length > 0) {
        if (onAssignBatchSkusToRacksRef.current) {
          await onAssignBatchSkusToRacksRef.current(backendPayload);
        } else if (onAssignSkuToRackRef.current) {
          for (const p of backendPayload) {
            await onAssignSkuToRackRef.current(p.skuCode, p.locationId, p.rackCode, p.tier, p.quantity);
          }
        }
      }
    }

    function assignPutawayRack(rackCode: string, preferredTier?: number, specificSku?: string, specificQty?: number) {
      const r = racks.find((rk) => rk.code === rackCode);
      if (!r) return;
      const avail = getEmptyUnqueuedTiers(r);
      if (!avail.length) {
        lastPutawayToast = `Kệ ${r.code} hiện đã đầy hoặc đang có NV bê hàng vào!`;
        setInspectedRowModal(buildRowModalState(r.zi + 1));
        return;
      }
      const targetTier = preferredTier && avail.includes(preferredTier) ? preferredTier : avail[0];
      const freeInbound = inboundBoxes.filter(
        (b) =>
          !b.userData.res &&
          !b.userData.putawayTaskId &&
          !b.userData.rtvPending &&
          !b.userData.inInboundQuarantine &&
          (!manualControlMode || b.userData.boxQcStatus === 'PASSED_QC')
      );
      if (freeInbound.length === 0) {
        if (!manualControlMode && IT.s === 'away') {
          triggerInboundDelivery(6);
        } else {
          lastPutawayToast = '⚠️ Bãi Nhập chưa có thùng hàng nào ĐÃ DUYỆT KCS sẵn sàng để AMR đưa lên kệ!';
          return;
        }
      }
      const chosenBox = specificSku
        ? freeInbound.find((b) => b.userData.inv?.sku === specificSku) || freeInbound[0]
        : freeInbound[0];
      const skuToAssign = specificSku || chosenBox?.userData?.inv?.sku || PROD[0][0];
      const nameToAssign = chosenBox?.userData?.inv?.name || skuToAssign;
      const qtyToAssign = specificQty || Number(chosenBox?.userData?.inv?.qty || 1);
      const expToAssign = chosenBox?.userData?.inv?.exp || Date.now() + 30 * DAY;

      void executeBatchPutaway([
        {
          rackCode: r.code,
          tier: targetTier,
          skuCode: skuToAssign,
          skuName: nameToAssign,
          qty: qtyToAssign,
          exp: expToAssign,
        },
      ]);
      setSelectedInboundBox(null);
    }

    function assignAllEmptyRacks() {
      const freeInbound = inboundBoxes.filter((b) => !b.userData.res && !b.userData.putawayTaskId);
      let count = 0;
      const batch: { rackCode: string; tier: number; skuCode: string; skuName: string; qty: number; exp?: number }[] = [];
      racks.forEach((r) => {
        const avail = getEmptyUnqueuedTiers(r);
        avail.forEach((tier) => {
          const box = freeInbound[count % Math.max(1, freeInbound.length)];
          const p = PROD[count % PROD.length];
          batch.push({
            rackCode: r.code,
            tier,
            skuCode: box?.userData?.inv?.sku || p[0],
            skuName: box?.userData?.inv?.name || p[1],
            qty: Number(box?.userData?.inv?.qty || p[2] || 10),
          });
          count++;
        });
      });
      if (freeInbound.length < count && !manualControlMode && IT.s === 'away') {
        triggerInboundDelivery(Math.min(8, Math.max(6, count)));
      }
      if (batch.length > 0) {
        void executeBatchPutaway(batch);
      } else {
        lastPutawayToast = 'Tất cả các ô kệ hiện đang đầy hoặc đã được chỉ định!';
      }
    }

    function jobPutAwayAMR(a: any, task: PutawayTask, box: THREE.Group) {
      const r = task.rack;
      const targetTier = task.tier;
      task.status = 'carrying';
      const u = box.userData;
      u.res = true;

      const boxPos = box.position.clone();
      const pickupRowIdx = getInboundRowIdx(boxPos.z);
      const pickupLaneZ = getInboundRowAisle(pickupRowIdx).amrLaneZ;
      const pickupLaneX = inboundColXs.reduce((best, cx) =>
        Math.abs(cx - boxPos.x) < Math.abs(best - boxPos.x) ? cx : best
      );

      a.busy = true;
      a.zi = r.zi;
      a.st = `Ra Bãi Nhập gắp ${task.skuCode} đưa lên ${r.code}`;

      goN(a, pickupLaneX, pickupLaneZ, () => {
        a.st = `Gắp thùng ${task.skuCode} tại Bãi Nhập`;
        grip(a, box, boxPos, () => {
          const idx = inboundBoxes.indexOf(box);
          if (idx >= 0) inboundBoxes.splice(idx, 1);
          layoutInboundBoxes();
          computeOverflowAndPadStats();
          u.s = 'putaway_carry';
          a.st = `Chở ${task.skuCode} (${task.qty} thùng) vào ${r.code} (T0${targetTier})`;
          goN(a, r.zx, r.z, () => {
            const targetY = targetTier === 1 ? 0.54 : (tierHeights[targetTier - 1] ?? 1.65) + 0.04;
            a.st = `Nâng càng đặt ${task.skuCode} lên ${r.code} (Tầng ${targetTier})`;
            place(a, box, new THREE.Vector3(r.x, targetY, r.z), () => {
              const v = {
                ...(u.inv || {}),
                sku: task.skuCode || u.inv?.sku,
                name: task.skuName || u.inv?.name || task.skuCode,
                qty: task.qty || u.inv?.qty || 1,
                cartonOrigin: (u.inv?.cartonOrigin || 'SIM_INBOUND') as
                  | 'EXISTING'
                  | 'SIM_INBOUND'
                  | 'SIM_OUTBOUND',
                exp: task.exp || u.inv?.exp || Date.now() + 30 * DAY,
                rk: r,
                tier: targetTier,
                locationId: r.locationId,
                isInbound: false,
                obj: box,
              };
              u.inv = v;
              u.s = 'shelf';
              u.res = false;
              u.putawayTaskId = undefined;
              if (wmsAutoScenario) {
                applyCartonOriginStyle(box, v.cartonOrigin);
              } else {
                u.lm.color.setHex(0xff9d2e);
              }

              const prevTierItem = r.stat.find((i: any) => Number(i.tier) === targetTier);
              if (prevTierItem && prevTierItem.obj && prevTierItem.obj !== box) {
                scene.remove(prevTierItem.obj);
                const cIdx = cargos.indexOf(prevTierItem.obj);
                if (cIdx >= 0) cargos.splice(cIdx, 1);
              }
              r.stat = [...r.stat.filter((i: any) => Number(i.tier) !== targetTier), v];
              if (targetTier === 1 || !r.cargo) {
                r.cargo = box;
              }

              const actIdx = activePutawayTasks.indexOf(task);
              if (actIdx >= 0) activePutawayTasks.splice(actIdx, 1);
              const pIdx = r.pendingTiers.indexOf(targetTier);
              if (pIdx >= 0) r.pendingTiers.splice(pIdx, 1);

              a.zi = -1;
              const unitsLabel =
                v.unitsInBox && v.unitName ? ` • ${v.unitsInBox} ${v.unitName}` : '';
              addEvent(`AMR Kho đã nâng & xếp ${v.sku} (${v.qty} thùng${unitsLabel}) vào ${r.code} (T0${targetTier})`);
              setInspectedRowModal((prev) => (prev && prev.rowIndex === r.zi + 1 ? buildRowModalState(r.zi + 1) : prev));
              nextA(a);
            });
          });
        });
      });
    }

    function jobDockPrep(a: any, c: any) {
      const u = c.userData;
      const s = u.slot;
      if (!s) return;
      u.wrapLock = a;
      a.busy = true;
      const aisleZ = s.z + 1.2;
      a.st = `Kiểm đếm & niêm phong kiện tại ${s.code}`;
      go(a, [{ x: 22.0, z: aisleZ }, { x: s.x, z: aisleZ }], () => {
        waitWork(a, 0.85 / (effectiveNpcSpeed / 3.4), Math.PI, () => {
          u.wrapped = true;
          u.wrapLock = null;
          go(a, [{ x: 22.0, z: aisleZ }, { x: a.home.x, z: a.home.z }], () => {
            a.busy = false;
            a.st = 'Trực cửa Dock – Chờ xe';
          });
        });
      });
    }

    const slotOk = (s: any) => !s.c && !s.res && !rl[s.z] && slots.every((o) => o.z !== s.z || o === s || (o.x < s.x ? !o.c && !o.res : !(o.ro && !o.c && !o.res)));

    function pickB() {
      const ps = piles
        .filter((p) => p.st.length && p.st[p.st.length - 1].userData.s === 'atH' && !p.pl && !p.bl)
        .sort((a, b) => b.st.length - a.st.length);
      for (const p of ps) {
        const box = p.st[p.st.length - 1];
        let s = box.userData.dest;
        if (!s || !slotOk(s)) {
          s = slots.find((sl) => slotOk(sl));
          if (s) box.userData.dest = s;
        }
        if (s && slotOk(s)) return { p, s };
      }
      return null;
    }

    function restB(a: any, work: boolean) {
      a.busy = true;
      a.st = work ? 'Đỗ chờ hàng bàn giao' : 'Hết hàng – về trạm sạc';
      goTo(a, work ? a.pk : a.home, () => {
        a.busy = false;
        a.park = work;
        a.st = work ? 'Chờ lệnh (đỗ chờ)' : 'Đang sạc';
      });
    }

    function nextB(a: any) {
      const j = pickB();
      if (j) jobB(a, j.p, j.s);
      else restB(a, pipe());
    }

    function jobB(a: any, p: any, s: any) {
      const c = p.st[p.st.length - 1];
      const u = c.userData;
      const ly = p.st.length - 1;
      u.b = true;
      p.bl = a;
      s.res = true;
      rl[s.z] = a;
      a.busy = true;
      a.park = false;
      a.st = 'Đến chồng bàn giao';
      goN(a, -7, p.z, () => {
        a.st = 'Gắp hàng từ chồng';
        grip(a, c, new THREE.Vector3(p.x, ly * 0.95, p.z), () => {
          p.st.pop();
          p.bl = null;
          u.s = 'picked';
          a.st = 'Chở ra khu tập kết';
          goN(a, s.x - 2.2, s.z, () => {
            a.st = 'Đặt hàng vào ô';
            place(a, c, new THREE.Vector3(s.x, 0.03, s.z), () => {
              u.s = 'staged';
              if (u.ord) u.ord.staged++;
              u.res = false;
              u.slot = s;
              s.c = c;
              s.res = false;
              a.st = 'Rời ô hàng';
              goN(a, 2.8, s.z, () => {
                rl[s.z] = null;
                nextB(a);
              });
            });
          });
        });
      });
    }

    function jobL(a: any, c: any) {
      const u = c.userData;
      const s = u.slot;
      const k = T.n++;
      const bd = bed(k);
      const g = s.z + 1.2;
      u.res = true;
      a.busy = true;
      a.st = 'Đi tới ô hàng';
      go(a, [{ x: 22.5, z: g }, { x: s.x, z: g }, { x: s.x, z: s.z + 0.92 }], () => {
        u.s = 'held';
        s.c = null;
        s.ro = null;
        a.g.attach(c);
        c.rotation.set(0, 0, 0);
        a.carry = true;
        a.st = 'Nhấc hàng lên tay';
        slide(a, c, new THREE.Vector3(0, 0.55, 0.8), () => {
          a.st = 'Bê hàng lên xe';
          go(a, [{ x: s.x, z: g }, { x: 22.5, z: g }, { x: 24, z: 0 }, { x: DOCK + bd.x - 0.8, z: bd.z }], () => {
            truck.attach(c);
            c.rotation.set(0, 0, 0);
            a.st = 'Đặt hàng lên thùng xe';
            slide(a, c, bd, () => {
              u.s = 'loaded';
              shipped++;
              if (u.ord) u.ord.shipped++;
              a.carry = false;
              const nextStaged =
                T.s === 'loading'
                  ? cargos
                    .filter(
                      (sc) =>
                        sc.userData.s === 'staged' &&
                        !sc.userData.res &&
                        !sc.userData.wrapLock &&
                        (!manualControlMode || T.assignedOrderCodes.includes(sc.userData.ord?.orderCode || ''))
                    )
                    .sort((x, y) => (x.userData.slot?.x ?? 99) - (y.userData.slot?.x ?? 99))[0]
                  : null;
              if (nextStaged) {
                nextStaged.userData.res = true;
                nextStaged.userData.claimedBy = a.id;
                a.st = 'Qua lấy kiện tiếp theo';
                go(a, [{ x: 25, z: 0 }], () => {
                  jobL(a, nextStaged);
                });
              } else {
                a.st = 'Quay lại vị trí trực';
                go(a, [{ x: 25, z: 0 }, { x: a.home.x, z: a.home.z }], () => {
                  a.busy = false;
                  a.st = 'Chờ lệnh';
                });
              }
            });
          });
        });
      });
    }

    const glass = new THREE.MeshStandardMaterial({ color: 0xaabbcc, transparent: true, opacity: 0.28 });
    function buildTruck(cabColor: number) {
      const tr = new THREE.Group();
      bx(11.5, 0.3, 2.6, 0, 5.75, 0.85, 0, tr, M(0x444b55));
      bx(9, 0.2, 2.8, 0, 4.5, 1, 0, tr, M(0xdfe3e8));
      bx(0.2, 2.4, 2.8, 0, 9, 2.3, 0, tr, M(0xdfe3e8));
      for (const z of [-1.4, 1.4]) bx(9, 2.4, 0.1, 0, 4.5, 2.3, z, tr, glass);
      bx(9, 0.1, 2.8, 0, 4.5, 3.5, 0, tr, glass);
      bx(2.2, 2.3, 2.6, 0, 10.5, 1.4, 0, tr, M(cabColor));
      bx(0.05, 0.9, 2.2, 0, 11.62, 1.9, 0, tr, M(0x9fd3ff));
      for (const x of [1.5, 2.6, 8, 10.3]) {
        for (const z of [-1.35, 1.35]) {
          cy(0.5, 0.4, 0x15181c, x, 0.5, z, tr, 0).rotation.x = Math.PI / 2;
        }
      }
      tr.visible = false;
      scene.add(tr);
      return tr;
    }

    const truck = buildTruck(0xd9362b);
    truck.position.set(66, 0, 0);
    const T = {
      s: 'away' as 'away' | 'arrive' | 'loading' | 'ready_depart' | 'wait' | 'leave' | 'delivering' | 'returning',
      n: 0,
      w: 0,
      force: false,
      dest: 'A' as 'A' | 'B' | 'C',
      routePts: [] as { x: number; z: number }[],
      routeIdx: 0,
      vehicleId: '' as string,
      vehicleCode: '' as string,
      tripId: '' as string,
      maxWeightKg: 1500,
      assignedOrderIds: [] as string[],
      assignedOrderCodes: [] as string[],
      completedTripTriggered: false,
    };

    const inTruck = buildTruck(0x0284c7);
    inTruck.position.set(70, 0, IN_DOCK_Z);
    const IT = {
      s: 'away' as 'away' | 'arrive' | 'unloading' | 'wait' | 'leave',
      w: 0,
    };
    const inTruckCargos: THREE.Group[] = [];

    const rtvTruck = buildTruck(0xdc2626);
    rtvTruck.position.set(70, 0, RTV_DOCK_Z);
    interface RtvDispatchJob {
      id: string;
      skuCode: string;
      skuName: string;
      qty: number;
      supplierName: string;
      remainingSeconds: number;
      phase: 'queued' | 'arriving' | 'loading' | 'leaving';
      boxes: THREE.Group[];
      loadedCount: number;
    }
    const rtvDispatchQueue: RtvDispatchJob[] = [];
    const rtvTruckCargos: THREE.Group[] = [];
    let nextRtvJobSeq = 1;

    function enqueueRtvReturnJob3D(
      skuCode: string,
      skuName: string,
      qty: number,
      supplierName: string,
      explicitBoxes?: THREE.Group[]
    ) {
      const candidateBoxes =
        explicitBoxes && explicitBoxes.length > 0
          ? explicitBoxes
          : inboundBoxes
            .filter(
              (b) =>
                !b.userData.res &&
                !b.userData.rtvPending &&
                b.userData.inv?.sku === skuCode
            )
            .sort((a, b) => Number(Boolean(b.userData.inInboundQuarantine)) - Number(Boolean(a.userData.inInboundQuarantine)))
            .slice(0, Math.max(1, Math.floor(qty || 1)));

      candidateBoxes.forEach((b) => {
        b.userData.lm.color.setHex(0xef4444);
        b.userData.isMarkedDefect = true;
        b.userData.rtvPending = true;
        b.userData.rtvClaimedBy = undefined;
      });

      const job: RtvDispatchJob = {
        id: `RTV-${nextRtvJobSeq++}`,
        skuCode,
        skuName: skuName || skuCode,
        qty: Math.max(1, candidateBoxes.length || Math.floor(qty || 1)),
        supplierName,
        remainingSeconds: 30,
        phase: 'queued',
        boxes: candidateBoxes,
        loadedCount: 0,
      };
      rtvDispatchQueue.push(job);
      const posInQueue = rtvDispatchQueue.length;
      const estWait =
        posInQueue === 1
          ? 30
          : Math.ceil(rtvDispatchQueue[0].remainingSeconds + (posInQueue - 1) * 30);
      lastPutawayToast =
        posInQueue === 1
          ? `🚛 Đã gọi xe ${supplierName} vào Cổng Trả Hàng Lỗi (RTV) nhận ${job.qty} thùng ${skuCode} (30s)!`
          : `⏳ Đã xếp hàng đợi xe #${posInQueue} (${supplierName} · ${job.qty} thùng ${skuCode}) — dự kiến ${estWait}s!`;
      addEvent(
        `Xếp lịch xe trả hàng #${posInQueue} (${supplierName}) lấy ${job.qty} thùng lỗi ${skuCode} tại Cổng RTV (${estWait}s)`
      );
      return true;
    }

    function departRtvTruck() {
      const active = rtvDispatchQueue[0];
      if (!active || active.phase !== 'loading') return false;
      if (active.boxes.some((b) => b.userData.rtvPending) || ag.some((x) => x.k === 'P' && x.busy && x.rtvJobId === active.id)) {
        lastPutawayToast = '⏳ Chờ NV Bốc xếp đưa hết thùng lỗi lên xe NCC trước!';
        return false;
      }
      active.phase = 'leaving';
      return true;
    }

    function triggerInboundDelivery(
      count = 6,
      skuItems?: Array<{
        skuCode: string;
        skuName?: string;
        category?: string;
        quantity?: number;
        unitName?: string;
        boxUnitQuantities?: number[];
      }>
    ) {
      if (IT.s !== 'away') return false;
      inTruckCargos.length = 0;
      activeInboundUnloadingSkus.clear();
      pendingInboundTruckBySku.clear();
      const itemList: Array<{
        skuCode: string;
        skuName?: string;
        category?: string;
        quantity?: number;
        unitsInBox?: number;
        unitName?: string;
      }> = [];
      if (skuItems && skuItems.length > 0) {
        skuItems.forEach((it) => {
          const exactCopies = Math.max(1, Math.floor(Number(it.quantity || 1)));
          for (let k = 0; k < exactCopies && itemList.length < MAX_INBOUND_SLOTS; k++) {
            const boxUnits =
              it.boxUnitQuantities && it.boxUnitQuantities.length > 0
                ? it.boxUnitQuantities[k % it.boxUnitQuantities.length]
                : 10;
            itemList.push({
              ...it,
              unitsInBox: boxUnits,
              unitName: it.unitName || 'đvt',
            });
          }
        });
      }
      const rawQty = itemList.length > 0 ? itemList.length : Math.max(1, Math.min(MAX_INBOUND_SLOTS, Math.floor(count)));

      if (itemList.length > 0) {
        const orderedBySku = new Map<string, number>();
        itemList.forEach((it) => {
          orderedBySku.set(it.skuCode, (orderedBySku.get(it.skuCode) || 0) + 1);
        });
        orderedBySku.forEach((orderedQty, skuCode) => {
          const dbRec = (backendInventoryRef.current || []).find(
            (inv: any) => !inv.locationId && String(inv.skuCode) === skuCode
          );
          if (!dbRec) return;
          const dbQty = Math.floor(Number(dbRec.actualQty || 0));
          const expectedPreExisting = Math.max(0, dbQty - orderedQty);
          const curPadBoxes = inboundBoxes.filter(
            (b) => !b.userData.res && !b.userData.rtvPending && b.userData.inv?.sku === skuCode
          );
          if (curPadBoxes.length > expectedPreExisting) {
            let excess = curPadBoxes.length - expectedPreExisting;
            for (let k = curPadBoxes.length - 1; k >= 0 && excess > 0; k--) {
              const b = curPadBoxes[k];
              const idx = inboundBoxes.indexOf(b);
              if (idx >= 0) inboundBoxes.splice(idx, 1);
              scene.remove(b);
              const cIdx = cargos.indexOf(b);
              if (cIdx >= 0) cargos.splice(cIdx, 1);
              excess--;
            }
          }
        });
      }

      const freeFlatSlots = Math.max(0, MAX_INBOUND_SLOTS - inboundBoxes.length - reservedInboundSlots.size);
      if (freeFlatSlots <= 0) {
        lastPutawayToast = `Bãi Tập Kết Nhập đã đầy ${MAX_INBOUND_SLOTS}/${MAX_INBOUND_SLOTS} ô phẳng — hãy KCS & xếp hàng lên kệ trước khi nhập thêm!`;
        return false;
      }
      const qty = Math.min(rawQty, freeFlatSlots);

      for (let i = 0; i < qty; i++) {
        const c = mkCargo();
        const bd = bed(i);
        const src = itemList[i];
        const fallbackProd = PROD[i % PROD.length];
        const skuCode = src ? src.skuCode : String(fallbackProd[0]);
        activeInboundUnloadingSkus.add(skuCode);
        pendingInboundTruckBySku.set(skuCode, (pendingInboundTruckBySku.get(skuCode) || 0) + 1);
        c.userData.s = 'in_truck';
        c.userData.res = false;
        c.userData.claimedBy = undefined;
        c.userData.lm.color.setHex(manualControlMode ? 0xf59e0b : 0x38bdf8);
        c.userData.inv = {
          sku: skuCode,
          name: src ? (src.skuName || src.skuCode) : String(fallbackProd[1]),
          category: src ? (src.category || 'B') : 'B',
          qty: 1,
          unitsInBox: src?.unitsInBox ?? Number(src?.quantity || fallbackProd[2] || 10),
          unitName: src?.unitName || 'đvt',
          cartonOrigin: 'SIM_INBOUND' as const,
          exp: Date.now() + 180 * DAY,
          tier: 1,
          isInbound: true,
          inboundQcStatus: manualControlMode ? 'PENDING_QC' : 'PASSED_QC',
          inboundDefectQty: 0,
        };
        applyCartonOriginStyle(c, 'SIM_INBOUND');
        c.position.copy(bd);
        inTruck.add(c);
        inTruckCargos.push(c);
      }
      IT.s = 'arrive';
      inTruck.visible = true;
      inTruck.position.set(70, 0, IN_DOCK_Z);
      lastPutawayToast = `Xe nhập hàng chở đúng ${qty} thùng đang lùi vào Cửa Dock Nhập (Inbound)!`;
      addEvent(`Xe tải nhập hàng đang tiến vào Cửa Dock Inbound (${qty} thùng)`);
      return true;
    }

    let pendingInboundDropCount = 0;

    function claimNextRtvBox(agentId: number): { job: RtvDispatchJob; box: THREE.Group } | null {
      const activeJob = rtvDispatchQueue[0];
      if (!activeJob || activeJob.phase !== 'loading') return null;
      const box = activeJob.boxes.find((b) => b.userData.rtvPending && !b.userData.rtvClaimedBy);
      if (!box) return null;
      box.userData.rtvClaimedBy = agentId;
      box.userData.res = true;
      return { job: activeJob, box };
    }

    function dispatchNextRtvLoaderTask(a: any) {
      const next = claimNextRtvBox(a.id);
      if (next) {
        jobLoadRtv(a, next.job, next.box);
        return;
      }
      a.rtvJobId = undefined;
      a.st = 'Đã bốc xong hàng hoàn trả lên xe NCC (Cổng RTV)';
      go(a, [{ x: 25.5, z: RTV_DOCK_Z }, { x: 21.8, z: RTV_DOCK_Z }, { x: a.home.x, z: a.home.z }], () => {
        a.busy = false;
        a.st = 'Trực Cửa Dock Nhập – Chờ xe NCC';
      });
    }

    function jobLoadRtv(a: any, job: RtvDispatchJob, box: THREE.Group) {
      const u = box.userData;
      const fromInboundQuarantine = Boolean(u.inInboundQuarantine);
      const rowIdx = getInboundRowIdx(box.position.z);
      const fromRtvNorth = box.position.z <= inboundQuarantineZ;
      const { aisleZ, faceRot } = fromInboundQuarantine
        ? { aisleZ: fromRtvNorth ? 14.2 : 22.6, faceRot: fromRtvNorth ? 0 : Math.PI }
        : getInboundRowAisle(rowIdx);
      const bxPos = box.position.x;
      a.busy = true;
      a.rtvJobId = job.id;
      a.st = `↩ Lấy thùng lỗi ${u.inv?.sku || ''} đưa lên xe ${job.supplierName} (Cổng RTV)`;

      go(
        a,
        [
          { x: 21.8, z: a.z },
          { x: 21.8, z: aisleZ },
          { x: bxPos, z: aisleZ },
        ],
        () => {
          a.rot = faceRot;
          const padIdx = inboundBoxes.indexOf(box);
          if (padIdx >= 0) inboundBoxes.splice(padIdx, 1);
          u.inboundSlotIdx = undefined;
          u.inInboundQuarantine = false;
          scene.attach(box);
          box.rotation.set(0, 0, 0);
          a.g.attach(box);
          box.position.set(0, 0.85, 0.65);
          a.carry = true;
          a.st = `↩ Bê thùng lỗi ${u.inv?.sku || ''} ra Cổng Trả Hàng (RTV)`;

          const bd = bed(rtvTruckCargos.length);
          go(
            a,
            [
              { x: 21.8, z: aisleZ },
              { x: 21.8, z: RTV_DOCK_Z },
              { x: 25.5, z: RTV_DOCK_Z },
              { x: DOCK + bd.x - 0.8, z: RTV_DOCK_Z + bd.z },
            ],
            () => {
              a.rot = Math.PI / 2;
              rtvTruck.attach(box);
              box.rotation.set(0, 0, 0);
              slide(
                a,
                box,
                bd.clone(),
                () => {
                  u.s = 'rtv_loaded';
                  u.rtvPending = false;
                  rtvTruckCargos.push(box);
                  job.loadedCount++;
                  a.carry = false;
                  dispatchNextRtvLoaderTask(a);
                },
                0.28
              );
            }
          );
        }
      );
    }

    function claimNextTruckBox(agentId: number): THREE.Group | null {
      const candidates = inTruckCargos.filter(
        (b) => b.userData.s === 'in_truck' && !b.userData.res && !b.userData.claimedBy
      );
      if (candidates.length === 0) return null;
      candidates.sort((a, b) => {
        if (Math.abs(b.position.y - a.position.y) > 0.1) return b.position.y - a.position.y;
        return a.position.x - b.position.x;
      });
      const chosen = candidates[0];
      chosen.userData.res = true;
      chosen.userData.claimedBy = agentId;
      return chosen;
    }

    function dispatchNextUnloaderTask(a: any, exitAisleZ: number) {
      if (IT.s === 'unloading') {
        const nextTBox = claimNextTruckBox(a.id);
        if (nextTBox) {
          go(a, [{ x: 21.8, z: exitAisleZ }], () => {
            jobUnloadInbound(a, nextTBox);
          });
          return;
        }
      }
      a.st = 'Đã dỡ hết hàng xe nhập – về Cửa Dock trực';
      go(a, [{ x: 21.8, z: exitAisleZ }, { x: a.home.x, z: a.home.z }], () => {
        a.busy = false;
        a.st = 'Trực Cửa Dock Nhập – Chờ xe NCC';
      });
    }

    function jobCarryOverflowToPad(a: any): boolean {
      if (inboundOverflowQueue.length === 0) return false;
      const reservedSlotIdx = findNextFreeInboundSlotIdx();
      if (reservedSlotIdx < 0) return false;
      const item = inboundOverflowQueue.shift();
      if (!item) return false;

      reservedInboundSlots.add(reservedSlotIdx);
      const skuStr = String(item.sku || '');
      inTransitOverflowBySku.set(skuStr, (inTransitOverflowBySku.get(skuStr) || 0) + 1);
      updateOverflowBufferVisuals();
      computeOverflowAndPadStats();

      a.busy = true;
      a.st = `Ra Đệm chờ lấy 1 thùng ${skuStr} nạp vào Bãi Nhập`;
      const pickupPt = { x: overflowBufX - 0.8, z: overflowBufZ + 1.15 };

      go(a, [{ x: 21.8, z: overflowBufZ + 1.15 }, pickupPt], () => {
        const c = mkCargo();
        c.userData.s = 'overflow_carry';
        c.userData.res = true;
        c.userData.boxQcStatus = manualControlMode ? 'PENDING_QC' : 'PASSED_QC';
        c.userData.lm.color.setHex(manualControlMode ? 0xf59e0b : 0x10b981);
        c.userData.inv = {
          id: item.id,
          sku: skuStr,
          name: item.name || skuStr,
          category: item.category || 'B',
          qty: 1,
          exp: item.exp || Date.now() + 30 * DAY,
          tier: item.tier || 1,
          isInbound: true,
          inboundQcStatus: manualControlMode ? 'PENDING_QC' : 'PASSED_QC',
          inboundDefectQty: 0,
        };
        a.g.attach(c);
        c.position.set(0, 0.85, 0.65);
        c.rotation.set(0, 0, 0);
        a.carry = true;
        a.st = `Bê 1 thùng ${skuStr} vào ô trống Bãi Nhập (Chưa KCS)`;

        const slotPos = getInboundSlotCoords(reservedSlotIdx);
        const { aisleZ, faceRot } = getInboundRowAisle(slotPos.rowIdx);

        go(
          a,
          [
            { x: 21.8, z: overflowBufZ + 1.15 },
            { x: 21.8, z: aisleZ },
            { x: slotPos.x, z: aisleZ },
          ],
          () => {
            a.rot = faceRot;
            scene.attach(c);
            c.rotation.set(0, 0, 0);
            a.st = `Đặt thùng ${skuStr} xuống ô trống Bãi Nhập`;
            slide(
              a,
              c,
              new THREE.Vector3(slotPos.x, slotPos.y, slotPos.z),
              () => {
                reservedInboundSlots.delete(reservedSlotIdx);
                const remTransit = Math.max(0, (inTransitOverflowBySku.get(skuStr) || 1) - 1);
                if (remTransit === 0) inTransitOverflowBySku.delete(skuStr);
                else inTransitOverflowBySku.set(skuStr, remTransit);

                const currentFreeOnPad = inboundBoxes.filter(
                  (b) =>
                    b.userData.inv?.sku === skuStr &&
                    !b.userData.putawayTaskId &&
                    !b.userData.rtvPending &&
                    !b.userData.inInboundQuarantine
                ).length;
                const allowedForSku = targetUnassignedQtyBySku.get(skuStr) ?? 0;

                if (c.userData.cancelledOverflow || currentFreeOnPad >= allowedForSku) {
                  scene.remove(c);
                  const cIdx = cargos.indexOf(c);
                  if (cIdx >= 0) cargos.splice(cIdx, 1);
                  layoutInboundBoxes();
                  computeOverflowAndPadStats();
                  a.carry = false;
                } else {
                  c.userData.s = 'inbound';
                  c.userData.res = false;
                  c.userData.inboundSlotIdx = reservedSlotIdx;
                  c.userData.boxQcStatus = manualControlMode ? 'PENDING_QC' : 'PASSED_QC';
                  inboundBoxes.push(c);
                  layoutInboundBoxes();
                  computeOverflowAndPadStats();
                  a.carry = false;
                  addEvent(`NV Bốc xếp nạp 1 thùng ${skuStr} từ Đệm chờ vào Bãi Nhập (Chờ KCS)`);
                }

                if (IT.s !== 'unloading' && inboundOverflowQueue.length > 0 && findNextFreeInboundSlotIdx() >= 0) {
                  go(a, [{ x: 21.8, z: aisleZ }], () => {
                    if (!jobCarryOverflowToPad(a)) {
                      go(a, [{ x: a.home.x, z: a.home.z }], () => {
                        a.busy = false;
                        a.st = 'Trực Cửa Dock Nhập – Chờ hàng';
                      });
                    }
                  });
                } else {
                  go(a, [{ x: 21.8, z: aisleZ }, { x: a.home.x, z: a.home.z }], () => {
                    a.busy = false;
                    a.st = 'Trực Cửa Dock Nhập – Chờ hàng';
                  });
                }
              },
              0.3
            );
          }
        );
      });
      return true;
    }

    function jobUnloadInbound(a: any, c: any) {
      const u = c.userData;
      if ((u.claimedBy && u.claimedBy !== a.id) || u.s !== 'in_truck') {
        a.busy = false;
        return;
      }
      u.res = true;
      u.claimedBy = a.id;
      a.busy = true;
      a.st = 'Lên cầu dốc xe nhập hạ hàng';
      const toTruckPath = [
        { x: 25.5, z: IN_DOCK_Z },
        { x: DOCK + c.position.x - 0.8, z: IN_DOCK_Z + c.position.z },
      ];

      go(a, toTruckPath, () => {
        const tIdx = inTruckCargos.indexOf(c);
        if (tIdx >= 0) inTruckCargos.splice(tIdx, 1);
        u.s = 'unloading_carry';
        scene.attach(c);
        c.rotation.set(0, 0, 0);
        a.g.attach(c);
        c.position.set(0, 0.85, 0.65);
        c.rotation.set(0, 0, 0);
        a.carry = true;
        a.st = 'Bê hàng nhập theo lối biên vào Bãi Tập Kết';

        const reservedSlotIdx = findNextFreeInboundSlotIdx();
        if (reservedSlotIdx < 0) {
          const skuStr = String(u.inv?.sku || '');
          go(a, [{ x: 25.5, z: IN_DOCK_Z }, { x: overflowBufX - 0.8, z: overflowBufZ + 1.15 }], () => {
            scene.attach(c);
            const cIdx = cargos.indexOf(c);
            if (cIdx >= 0) cargos.splice(cIdx, 1);
            scene.remove(c);
            if (skuStr && pendingInboundTruckBySku.has(skuStr)) {
              const rem = Math.max(0, (pendingInboundTruckBySku.get(skuStr) || 1) - 1);
              if (rem === 0) pendingInboundTruckBySku.delete(skuStr);
              else pendingInboundTruckBySku.set(skuStr, rem);
            }
            inboundOverflowQueue.push({
              id: u.inv?.id,
              sku: skuStr,
              name: String(u.inv?.name || skuStr),
              category: String(u.inv?.category || 'B'),
              qty: 1,
              exp: Number(u.inv?.exp || Date.now() + 30 * DAY),
              tier: Number(u.inv?.tier || 1),
              inboundQcStatus: 'PENDING_QC',
              inboundDefectQty: 0,
            });
            updateOverflowBufferVisuals();
            computeOverflowAndPadStats();
            a.carry = false;
            dispatchNextUnloaderTask(a, -11.0);
          });
          return;
        }
        reservedInboundSlots.add(reservedSlotIdx);
        pendingInboundDropCount++;
        const slotPos = getInboundSlotCoords(reservedSlotIdx);
        const dropX = slotPos.x;
        const dropZ = slotPos.z;
        const dropY = slotPos.y;
        const { aisleZ, faceRot } = getInboundRowAisle(slotPos.rowIdx);

        go(
          a,
          [
            { x: 25.5, z: IN_DOCK_Z },
            { x: 21.8, z: IN_DOCK_Z },
            { x: 21.8, z: aisleZ },
            { x: dropX, z: aisleZ },
          ],
          () => {
            a.rot = faceRot;
            scene.attach(c);
            c.rotation.set(0, 0, 0);
            a.st = 'Đặt thùng lên ô trống Bãi Nhập';
            slide(
              a,
              c,
              new THREE.Vector3(dropX, dropY, dropZ),
              () => {
                reservedInboundSlots.delete(reservedSlotIdx);
                pendingInboundDropCount = Math.max(0, pendingInboundDropCount - 1);
                const skuStr = String(u.inv?.sku || '');
                if (skuStr && pendingInboundTruckBySku.has(skuStr)) {
                  const rem = Math.max(0, (pendingInboundTruckBySku.get(skuStr) || 1) - 1);
                  if (rem === 0) pendingInboundTruckBySku.delete(skuStr);
                  else pendingInboundTruckBySku.set(skuStr, rem);
                }
                u.s = 'inbound';
                u.res = false;
                u.claimedBy = undefined;
                u.inboundSlotIdx = reservedSlotIdx;
                u.boxQcStatus = manualControlMode ? 'PENDING_QC' : 'PASSED_QC';
                inboundBoxes.push(c);
                layoutInboundBoxes();
                computeOverflowAndPadStats();
                a.carry = false;
                dispatchNextUnloaderTask(a, aisleZ);
              },
              0.32
            );
          }
        );
      });
    }

    function moveX(x: number, to: number, dt: number) {
      const d = to - x;
      const v = Math.min(9, Math.max(1, Math.abs(d) * 0.6));
      return x + Math.sign(d) * Math.min(Math.abs(d), v * dt);
    }

    const tg = new THREE.Vector3(0, 1.2, -1);
    let az = 0,
      el = 0.86,
      R = 96;
    let activePresetKey: 'all' | 'rack' | 'belt' | 'out' | 'route' = cameraPreset;
    let userAdjustedCamera = false;

    const setCam = () => {
      camera.position.set(
        tg.x + R * Math.cos(el) * Math.sin(az),
        tg.y + R * Math.sin(el),
        tg.z + R * Math.cos(el) * Math.cos(az)
      );
      camera.lookAt(tg);
    };

    const fitZoneBounds = (
      minX: number,
      maxX: number,
      minZ: number,
      maxZ: number,
      maxY: number,
      elAngle: number
    ) => {
      const w = Math.max(12, maxX - minX);
      const d = Math.max(10, maxZ - minZ);
      const tx = (minX + maxX) / 2;
      const ty = maxY * 0.36;
      const midZ = (minZ + maxZ) / 2;
      const tz =
        midZ +
        ((maxY * 0.45 - ty) * Math.cos(elAngle)) / Math.sin(elAngle) +
        d * 0.14 * Math.cos(elAngle);

      const fovRad = (camera.fov * Math.PI) / 180;
      const halfTan = Math.tan(fovRad / 2);
      const aspect = Math.max(1.15, camera.aspect || 1.6);

      const vSpan = maxY * Math.cos(elAngle) + d * Math.sin(elAngle);
      const frontDepthOffset = (d / 2) * Math.cos(elAngle);

      const rVert = vSpan / (2 * halfTan * 0.72) + frontDepthOffset;
      const rHoriz = w / (2 * halfTan * aspect * 0.78) + frontDepthOffset;

      const targetR = Math.min(185, Math.max(28, rVert, rHoriz));
      if (isInitialCamMount) {
        camTarget = null;
        tg.set(tx, ty, tz);
        az = 0;
        el = elAngle;
        R = targetR;
        isInitialCamMount = false;
      } else {
        camTarget = {
          tx,
          ty,
          tz,
          az: 0,
          el: elAngle,
          R: targetR,
          speed: 3.6,
        };
      }
      userAdjustedCamera = false;
    };

    const setCameraPreset = (p: 'all' | 'rack' | 'belt' | 'out' | 'route') => {
      activePresetKey = p;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      if (w > 0 && h > 0) {
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      }
      if (p === 'rack') {
        fitZoneBounds(
          zone1CenterX - zone1W / 2 - 1.5,
          zone1CenterX + zone1W / 2 + 1.5,
          ZC - totalRackLen / 2 - 1.8,
          -11.2,
          rackPostHeight + 2.5,
          0.80
        );
      } else if (p === 'belt') {
        fitZoneBounds(
          -26.2,
          -6.8,
          -3.6,
          Math.max(10.8, maxPickChargeZ + 0.5),
          5.0,
          0.84
        );
      } else if (p === 'out') {
        fitZoneBounds(-2.0, 33.5, -11.5, 14.5, 6.2, 0.84);
      } else if (p === 'route') {
        fitZoneBounds(24, 86, -21, 19, 8.5, 0.86);
      } else {
        fitZoneBounds(westWallX - 0.5, 31.8, backZ - 0.5, frontZ + 0.5, 7.0, 0.88);
      }
    };

    setCameraPreset(cameraPreset);

    const ptr = new Map<number, [number, number]>();
    let pd = 0;
    const cv = renderer.domElement;
    const ray = new THREE.Raycaster();
    const mp = new THREE.Vector2();
    let dn: { x: number; y: number; b: number } | null = null;

    function pan(dx: number, dy: number) {
      const k = R * 0.0016;
      const fx = -Math.sin(az);
      const fz = -Math.cos(az);
      const rx = Math.cos(az);
      const rz = -Math.sin(az);
      tg.x = Math.max(-60, Math.min(60, tg.x - rx * dx * k + fx * dy * k));
      tg.z = Math.max(-60, Math.min(60, tg.z - rz * dx * k + fz * dy * k));
    }

    cv.oncontextmenu = (e) => e.preventDefault();
    cv.ondblclick = () => {
      setCameraPreset(activePresetKey);
    };
    cv.onpointerdown = (e) => {
      cv.setPointerCapture(e.pointerId);
      ptr.set(e.pointerId, [e.clientX, e.clientY]);
      dn = ptr.size === 1 ? { x: e.clientX, y: e.clientY, b: e.button } : null;
      if (ptr.size === 2) {
        const [p, q] = [...ptr.values()];
        pd = Math.hypot(p[0] - q[0], p[1] - q[1]);
      }
    };

    cv.onpointerup = (e) => {
      if (dn && ptr.size === 1 && dn.b === 0 && Math.hypot(e.clientX - dn.x, e.clientY - dn.y) < 5) {
        const rect = cv.getBoundingClientRect();
        mp.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
        ray.setFromCamera(mp, camera);
        const tags: THREE.Object3D[] = [];
        for (const h of ray.intersectObjects(scene.children, true)) {
          let o: THREE.Object3D | null = h.object;
          while (
            o &&
            !o.userData.inv &&
            !o.userData.rack &&
            !o.userData.slot &&
            !o.userData.inboundPad &&
            !o.userData.returnsPad &&
            !o.userData.inboundQcStation &&
            !o.userData.overflowBuffer
          ) {
            o = o.parent;
          }
          if (o) tags.push(o);
        }
        if (tags.length === 0) {
          if (highlightedInboundSkuRef.current) {
            updateInboundSlotHighlights(null);
          }
        }
        if (tags.length > 0) {
          const f = tags[0];
          const clickedScanWaitCargo = tags.find((t) => t.userData.inv && t.userData.s === 'scan_wait');
          const clickedBeltCargo = tags.find(
            (t) => t.userData.inv && ['scan_wait', 'belt', 'scan'].includes(String(t.userData.s || ''))
          );
          const clickedCargo = clickedScanWaitCargo || clickedBeltCargo || tags.find((t) => t.userData.inv);
          const clickedOverflowBuffer =
            f.userData.overflowBuffer || tags.some((t) => t.userData.overflowBuffer);
          const clickedQcStation = f.userData.inboundQcStation || tags.some((t) => t.userData.inboundQcStation);
          const clickedInboundPad = f.userData.inboundPad || tags.some((t) => t.userData.inboundPad);
          const clickedReturnsPad =
            f.userData.returnsPad ||
            tags.some((t) => t.userData.returnsPad) ||
            Boolean(clickedCargo?.userData?.inInboundQuarantine);
          const clickedRack =
            f.userData.rack ||
            tags.find((t) => t.userData.rack)?.userData.rack ||
            f.userData.inv?.rk;

          if (clickedOverflowBuffer) {
            computeOverflowAndPadStats();
            setOverflowModalOpen(true);
            setInspectedBoxModal(null);
          } else if (clickedReturnsPad) {
            setReturnsModalError('');
            setReturnsModalOpen(true);
            setInspectedBoxModal(null);
          } else if (
            clickedCargo &&
            ['scan_wait', 'belt', 'scan'].includes(String(clickedCargo.userData.s || ''))
          ) {
            const targetBeltIdx = Number(clickedCargo.userData.beltIdx ?? 0);
            const targetScanWaitBox =
              (clickedCargo.userData.s === 'scan_wait' ? (clickedCargo as THREE.Group) : null) ||
              cargos.find(
                (c) => c.userData.s === 'scan_wait' && Number(c.userData.beltIdx ?? 0) === targetBeltIdx
              ) ||
              cargos.find((c) => c.userData.s === 'scan_wait') ||
              null;
            if (targetScanWaitBox) {
              openBeltKcsWorkbench(targetScanWaitBox);
              setInspectedBoxModal(null);
            }
          } else if (f.userData.slot) {
            onToggleManualSlot(f.userData.slot.code, slots.indexOf(f.userData.slot));
          } else if (
            clickedCargo &&
            (clickedCargo.userData.s === 'inbound' ||
              clickedCargo.userData.s === 'in_truck' ||
              clickedCargo.userData.inv?.isInbound)
          ) {
            const inv = clickedCargo.userData.inv;
            if (inv?.sku) {
              const skuCode = String(inv.sku);
              updateInboundSlotHighlights(skuCode);
              const boxQcStatus = String(
                clickedCargo.userData.boxQcStatus ||
                (manualControlMode ? 'PENDING_QC' : 'PASSED_QC')
              );
              const passedOnPadForSku = inboundBoxes.filter(
                (b) =>
                  !b.userData.res &&
                  !b.userData.putawayTaskId &&
                  !b.userData.rtvPending &&
                  !b.userData.inInboundQuarantine &&
                  b.userData.inv?.sku === skuCode &&
                  b.userData.boxQcStatus === 'PASSED_QC'
              ).length;
              const pendingOnPadForSku = inboundBoxes.filter(
                (b) =>
                  !b.userData.res &&
                  !b.userData.putawayTaskId &&
                  !b.userData.rtvPending &&
                  !b.userData.inInboundQuarantine &&
                  b.userData.inv?.sku === skuCode &&
                  b.userData.boxQcStatus !== 'PASSED_QC'
              ).length;

              if (boxQcStatus === 'PASSED_QC' || !manualControlMode) {
                const slotNo =
                  typeof clickedCargo.userData.inboundSlotIdx === 'number'
                    ? `BN-${String(clickedCargo.userData.inboundSlotIdx + 1).padStart(2, '0')}`
                    : 'Bãi Nhập';
                lastPutawayToast = `✅ Thùng ${skuCode} (${slotNo}) đã hoàn tất KCS — không thể kiểm tra lại. Chọn kệ để AMR xếp vào kho!`;
                setInboundPanelOpen(true);
                setShowRackPickerBox(true);
                if (passedOnPadForSku > 0) {
                  setSelectedInboundMap((prev) => ({
                    ...prev,
                    [skuCode]: prev[skuCode]
                      ? Math.min(passedOnPadForSku, prev[skuCode])
                      : passedOnPadForSku,
                  }));
                }
              } else {
                activeInspectedCargo = clickedCargo as THREE.Group;
                const dbMatch = (backendInventoryRef.current || []).find(
                  (it: any) =>
                    !it.locationId &&
                    String(it.skuCode) === skuCode &&
                    Number(it.actualQty || 0) > 0
                );
                const qtyNum = Math.max(1, pendingOnPadForSku);
                const rawCat = String(dbMatch?.category || inv.category || 'B').toUpperCase();
                const cat: 'A' | 'B' | 'C' = rawCat.includes('A') ? 'A' : rawCat.includes('C') ? 'C' : 'B';
                const skuName = String(dbMatch?.skuName || inv.name || skuCode);
                const epcSuffix = skuCode.replace(/[^A-Z0-9]/gi, '').toUpperCase().slice(0, 8);
                const isAlreadyFailed = boxQcStatus === 'FAILED_QC' || Boolean(clickedCargo.userData.isMarkedDefect);
                const defectVal = Math.max(
                  isAlreadyFailed ? 1 : 0,
                  Number(dbMatch?.inboundDefectQty ?? inv.inboundDefectQty ?? 0)
                );
                setManualQcModal({
                  skuCode,
                  skuName,
                  category: cat,
                  expectedQty: qtyNum,
                  expMs: dbMatch?.expirationDate
                    ? new Date(dbMatch.expirationDate).getTime()
                    : inv.exp
                      ? new Date(inv.exp).getTime()
                      : Date.now() + 30 * DAY,
                  boxOpened: isAlreadyFailed,
                  countedQty: qtyNum,
                  detectedDefectQty: defectVal,
                  rfidScanning: false,
                  rfidScanned: isAlreadyFailed,
                  scannedEpc: `EPC-96B-${epcSuffix}-${String(qtyNum).padStart(2, '0')}LOT`,
                  scannedSku: skuCode,
                  scannedName: skuName,
                  scannedQty: qtyNum,
                  cinePhase: isAlreadyFailed ? 'SCAN_RESULT' : 'INFO',
                });
                setInboundQcManualView(skuCode, 'INFO');
              }
            } else {
              setInboundPanelOpen(true);
            }
            setInspectedBoxModal(null);
          } else if (clickedQcStation || clickedInboundPad) {
            const nextPendingBox = inboundBoxes.find(
              (b) =>
                !b.userData.res &&
                !b.userData.putawayTaskId &&
                !b.userData.rtvPending &&
                !b.userData.inInboundQuarantine &&
                b.userData.inv?.sku &&
                String(b.userData.boxQcStatus || 'PENDING_QC') !== 'PASSED_QC'
            );
            if (nextPendingBox && manualControlMode) {
              activeInspectedCargo = nextPendingBox;
              const inv = nextPendingBox.userData.inv;
              const skuCode = String(inv.sku);
              const pendingOnPadForSku = inboundBoxes.filter(
                (b) =>
                  !b.userData.res &&
                  !b.userData.putawayTaskId &&
                  !b.userData.rtvPending &&
                  !b.userData.inInboundQuarantine &&
                  b.userData.inv?.sku === skuCode &&
                  b.userData.boxQcStatus !== 'PASSED_QC'
              ).length;
              const dbMatch = (backendInventoryRef.current || []).find(
                (it: any) => !it.locationId && String(it.skuCode) === skuCode && Number(it.actualQty || 0) > 0
              );
              const skuName = String(dbMatch?.skuName || inv.name || skuCode);
              const rawCat = String(dbMatch?.category || inv.category || 'B').toUpperCase();
              const cat: 'A' | 'B' | 'C' = rawCat.includes('A') ? 'A' : rawCat.includes('C') ? 'C' : 'B';
              const qtyNum = Math.max(1, pendingOnPadForSku);
              const epcSuffix = skuCode.replace(/[^A-Z0-9]/gi, '').toUpperCase().slice(0, 8);
              setManualQcModal({
                skuCode,
                skuName,
                category: cat,
                expectedQty: qtyNum,
                expMs: dbMatch?.expirationDate
                  ? new Date(dbMatch.expirationDate).getTime()
                  : inv.exp
                    ? new Date(inv.exp).getTime()
                    : Date.now() + 30 * DAY,
                boxOpened: false,
                countedQty: qtyNum,
                detectedDefectQty: Number(dbMatch?.inboundDefectQty ?? inv.inboundDefectQty ?? 0),
                rfidScanning: false,
                rfidScanned: false,
                scannedEpc: `EPC-96B-${epcSuffix}-${String(qtyNum).padStart(2, '0')}LOT`,
                scannedSku: skuCode,
                scannedName: skuName,
                scannedQty: qtyNum,
                cinePhase: 'INFO',
              });
              setInboundQcManualView(skuCode, 'INFO');
            } else {
              setInboundPanelOpen(true);
            }
            setInspectedBoxModal(null);
          } else if (clickedCargo && (clickedCargo.userData.s === 'shelf' || clickedCargo.userData.inv?.rk)) {
            const inv = clickedCargo.userData.inv;
            const rkCode = inv.rk?.code || '';
            const tierNum = inv.tier || 1;
            if (clickedCargo.userData.pendingPickOrderId || clickedCargo.userData.res) {
              lastPutawayToast = `⏳ Thùng ${inv.sku} tại ${rkCode} • T0${tierNum} đã được đặt lệnh — Robot AMR đang tới lấy!`;
              focusShelfBox3D(rkCode, tierNum, inv.sku, inv.name, false);
            } else {
              focusShelfBox3D(rkCode, tierNum, inv.sku, inv.name);
              setInspectedBoxModal({
                sku: inv.sku,
                name: inv.name,
                qty: Number(inv.qty || 1),
                unitsInBox: Number(inv.unitsInBox ?? inv.qty ?? 1),
                unitName: String(inv.unitName || 'đvt'),
                cartonOrigin: inv.cartonOrigin || 'EXISTING',
                exp: inv.exp,
                rackCode: rkCode,
                locationId: inv.locationId,
                inventoryId: inv.id,
                tier: tierNum,
              });
              setBoxPickOrderId('');
              setBoxPickQty(1);
              setInspectedRowModal(null);
              onSelectCargo(inv);
            }
          } else if (clickedRack) {
            const r = clickedRack;
            if (manualInboundMode) {
              onToggleManualRack(r.code);
            } else {
              const rowIdx = r.zi + 1;
              const emptyTiers = getEmptyUnqueuedTiers(r);
              const hasSelectedSkus = Object.keys(selectedInboundMapRef.current).length > 0;
              if ((inboundPanelOpenRef.current || hasSelectedSkus) && emptyTiers.length > 0) {
                setStagedRackTargets((prev) => {
                  const existingForRack = prev.filter((t) => t.rackCode === r.code);
                  const nextFreeTier = emptyTiers.find((et) => !existingForRack.some((e) => e.tier === et));
                  if (nextFreeTier) {
                    return [...prev, { rackCode: r.code, tier: nextFreeTier }];
                  }
                  return prev.filter((t) => t.rackCode !== r.code);
                });
              }
              const rowState = buildRowModalState(rowIdx);
              setInspectedRowModal(rowState);
              setInspectedBoxModal(null);
              const allRowItems = racks
                .filter((rk) => rk.zi + 1 === rowIdx)
                .flatMap((rk) => (rk.stat.length > 0 ? rk.stat : rk.cargo?.userData?.inv ? [rk.cargo.userData.inv] : []));
              const allRowEmpty = racks
                .filter((rk) => rk.zi + 1 === rowIdx)
                .flatMap((rk) => getEmptyUnqueuedTiers(rk));
              onSelectRack({
                code: rowState.rowCode,
                zoneIndex: rowIdx,
                items: allRowItems,
                emptyTiers: allRowEmpty,
              });
            }
          } else if (f.userData.inv) {
            onSelectCargo(f.userData.inv);
          }
        } else {
          focusShelfBox3D(null, 1, '', '', true);
          setInspectedRowModal(null);
          setInspectedBoxModal(null);
          setSelectedInboundBox(null);
          onSelectCargo(null);
          onSelectRack(null);
        }
      }
      dn = null;
      ptr.delete(e.pointerId);
    };

    cv.onpointercancel = (e) => {
      dn = null;
      ptr.delete(e.pointerId);
    };

    cv.onpointermove = (e) => {
      if (!ptr.has(e.pointerId)) return;
      const o = ptr.get(e.pointerId)!;
      const dx = e.clientX - o[0];
      const dy = e.clientY - o[1];
      if (Math.hypot(dx, dy) > 1) {
        userAdjustedCamera = true;
        camTarget = null;
      }
      if (ptr.size === 1) {
        if (e.buttons & 2 || e.shiftKey || e.ctrlKey) {
          pan(dx, dy);
        } else {
          az -= dx * 0.0045;
          el = Math.min(1.32, Math.max(0.35, el + dy * 0.0045));
        }
      }
      ptr.set(e.pointerId, [e.clientX, e.clientY]);
      if (ptr.size === 2) {
        pan(dx / 2, dy / 2);
        const [p, q] = [...ptr.values()];
        const d = Math.hypot(p[0] - q[0], p[1] - q[1]);
        R = Math.min(185, Math.max(5.5, (R * pd) / d));
        pd = d;
      }
    };

    cv.onwheel = (e) => {
      e.preventDefault();
      userAdjustedCamera = true;
      camTarget = null;
      R = Math.min(185, Math.max(5.5, R * (1 + e.deltaY * 0.001)));
    };

    const handleResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      if (w <= 0 || h <= 0) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);
    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => handleResize()) : null;
    if (resizeObserver) resizeObserver.observe(container);

    let SIM = 0;
    const clock = new THREE.Clock();
    let animId: number;
    let statTimer = 0;
    const speedRef = { current: speed };

    let wmsAutoInboundStarted = false;
    let wmsAutoQcStarted = false;
    let wmsAutoPutawayTimer = 0;
    const wmsPlannedTargets: Array<{ skuCode: string; rackCode: string; tier: number }> = [];
    if (wmsAutoScenario?.mode === 'INBOUND') {
      wmsAutoScenario.lines.forEach((l) => {
        (l.targetAssignments || []).forEach((t) => {
          wmsPlannedTargets.push({ skuCode: l.productCode, rackCode: t.rackCode, tier: t.tier });
        });
      });
    }

    function loop() {
      animId = requestAnimationFrame(loop);
      const rawDt = Math.min(clock.getDelta(), 0.05);
      const currentSpeed = speedRef.current;
      const dt = rawDt * currentSpeed;
      const nSteps = Math.ceil(currentSpeed);

      SIM += dt;

      updateOverflowBufferVisuals();
      if (highlightedInboundSkuRef.current || shelfHighlightGroup.visible) {
        const pulseOp = 0.44 + 0.2 * Math.sin(SIM * 4.5);
        if (highlightedInboundSkuRef.current) {
          inboundSlotVisuals.forEach((vis) => {
            if (vis.hlBgMesh.visible) {
              vis.hlBgMat.opacity = pulseOp;
            }
          });
        }
        if (shelfHighlightGroup.visible) {
          shelfHlBgMat.opacity = pulseOp + 0.08;
          shelfHlShellMat.opacity = 0.14 + 0.1 * Math.sin(SIM * 4.5);
        }
      }

      cargos.forEach((c) => {
        const u = c.userData;
        if (u.flapL && u.flapR) {
          const stepAmt = u.slowOpen ? rawDt * 1.35 : dt * 8;
          if (u.flapTargets && u.flapAmts) {
            (['L', 'R', 'T', 'B'] as const).forEach((dir) => {
              const target = u.flapTargets[dir] ?? 0;
              const cur = u.flapAmts[dir] ?? 0;
              const diff = target - cur;
              u.flapAmts[dir] =
                Math.abs(diff) > 0.005
                  ? cur + Math.sign(diff) * Math.min(Math.abs(diff), rawDt * 3.8)
                  : target;
            });
            u.flapL.rotation.z = u.flapAmts.L * 2.05;
            u.flapR.rotation.z = -u.flapAmts.R * 2.05;
            if (u.flapT) u.flapT.rotation.x = -u.flapAmts.T * 2.05;
            if (u.flapB) u.flapB.rotation.x = u.flapAmts.B * 2.05;
            const avgOpen = (u.flapAmts.L + u.flapAmts.R + u.flapAmts.T + u.flapAmts.B) / 4;
            if (u.innerGoods) u.innerGoods.position.y = avgOpen * 0.14;
          } else {
            const target = u.targetOpen ?? 0;
            const cur = u.openAmt ?? 0;
            const diff = target - cur;
            u.openAmt =
              Math.abs(diff) > 0.005
                ? cur + Math.sign(diff) * Math.min(Math.abs(diff), stepAmt)
                : target;
            u.flapL.rotation.z = u.openAmt * 2.05;
            u.flapR.rotation.z = -u.openAmt * 2.05;
            if (u.flapT) u.flapT.rotation.x = -u.openAmt * 2.05;
            if (u.flapB) u.flapB.rotation.x = u.openAmt * 2.05;
            if (u.innerGoods) u.innerGoods.position.y = u.openAmt * 0.14;
          }
        }
        if (
          u.sealTape &&
          u.targetTapeScale !== undefined &&
          !(activeBeltToolAnim && activeBeltToolAnim.type === 'APPLY_TAPE' && activeBeltToolAnim.box === c)
        ) {
          const tDiff = u.targetTapeScale - (u.tapeScale ?? 0);
          if (Math.abs(tDiff) > 0.01) {
            u.tapeScale = (u.tapeScale ?? 0) + Math.sign(tDiff) * Math.min(Math.abs(tDiff), rawDt * 2.6);
            u.sealTape.visible = u.tapeScale > 0.02;
            u.sealTape.scale.x = Math.max(0.01, u.tapeScale);
            u.sealTape.position.x = 0;
          } else if (u.targetTapeScale > 0) {
            u.tapeScale = u.targetTapeScale;
            u.sealTape.visible = true;
            u.sealTape.scale.x = 1;
            u.sealTape.position.x = 0;
          }
        }
      });

      if (activeBeltToolAnim) {
        const anim = activeBeltToolAnim;
        anim.t += Math.min(rawDt, 0.04);
        const u = anim.box.userData;
        const bxPos = anim.box.position;
        const boxTopY = bxPos.y + 0.968;
        const pTotal = Math.min(1, anim.t / anim.dur);

        if (anim.type === 'CUT_WRAP') {
          kcsScissorsGroup.visible = true;
          if (pTotal < 0.16) {
            const k = pTotal / 0.16;
            const ease = 1 - Math.pow(1 - k, 3);
            kcsScissorsGroup.position.set(bxPos.x, boxTopY + 0.55 * (1 - ease) + 0.09, bxPos.z + 0.54);
            kcsScissorsGroup.rotation.set(-0.32 * ease, 0, 0);
            scisBladeA.rotation.x = 0.28;
            scisBladeB.rotation.x = -0.28;
            scisCutGlintMat.opacity = 0;
          } else if (pTotal < 0.84) {
            const cutP = (pTotal - 0.16) / 0.68;
            const curZ = bxPos.z + 0.52 - cutP * 1.04;
            const snipCycle = Math.abs(Math.sin(cutP * Math.PI * 6));
            const openAng = 0.04 + 0.34 * snipCycle;
            kcsScissorsGroup.position.set(bxPos.x, boxTopY + 0.085 + 0.012 * snipCycle, curZ);
            kcsScissorsGroup.rotation.set(-0.32, 0, 0);
            scisBladeA.rotation.x = openAng;
            scisBladeB.rotation.x = -openAng;

            scisCutGlintMat.opacity = snipCycle < 0.28 ? (0.28 - snipCycle) * 3.0 : 0;
            scisCutGlint.scale.setScalar(0.8 + (1 - snipCycle) * 0.7);

            if (u.outerWrapTape) {
              const remFrac = Math.max(0.01, 1 - cutP);
              u.outerWrapTape.scale.z = remFrac;
              u.outerWrapTape.position.z = -0.495 * cutP;
            }
            if (u.outerWrapFilm && u.outerWrapFilmMat) {
              const peelP = Math.max(0, (cutP - 0.35) / 0.65);
              u.outerWrapFilm.scale.y = Math.max(0.15, 1 - peelP * 0.85);
              u.outerWrapFilm.position.y = 0.55 - peelP * 0.34;
              u.outerWrapFilmMat.opacity = Math.max(0, 0.36 * (1 - peelP));
            }
          } else {
            const liftP = (pTotal - 0.84) / 0.16;
            const ease = liftP * liftP;
            kcsScissorsGroup.position.set(bxPos.x, boxTopY + 0.09 + ease * 0.6, bxPos.z - 0.52);
            kcsScissorsGroup.rotation.set(-0.32 * (1 - liftP), 0, 0);
            scisBladeA.rotation.x = 0.12;
            scisBladeB.rotation.x = -0.12;
            scisCutGlintMat.opacity = 0;
            if (u.outerWrap) u.outerWrap.visible = false;
          }
        } else if (anim.type === 'APPLY_TAPE') {
          kcsTapeGunGroup.visible = true;
          if (pTotal < 0.16) {
            const k = pTotal / 0.16;
            const ease = 1 - Math.pow(1 - k, 3);
            kcsTapeGunGroup.position.set(bxPos.x - 0.61, boxTopY + 0.55 * (1 - ease), bxPos.z);
            kcsTapeGunGroup.rotation.set(0, 0, 0.15 * (1 - ease));
          } else if (pTotal < 0.82) {
            const rollP = (pTotal - 0.16) / 0.66;
            const easeP = rollP < 0.5 ? 2 * rollP * rollP : 1 - Math.pow(-2 * rollP + 2, 2) / 2;
            const tipX = -0.48 + easeP * 0.96;
            kcsTapeGunGroup.position.set(bxPos.x + tipX - 0.13, boxTopY, bxPos.z);
            kcsTapeGunGroup.rotation.set(0, 0, -0.04);
            tapeGunRoll.rotation.z -= Math.min(rawDt, 0.04) * 14;
            if (u.sealTape) {
              u.sealTape.visible = true;
              const lenFrac = Math.max(0.02, easeP);
              u.sealTape.scale.x = lenFrac;
              u.sealTape.position.x = -0.48 + (lenFrac * 0.96) / 2;
              u.tapeScale = lenFrac;
            }
          } else {
            const liftP = (pTotal - 0.82) / 0.18;
            const flick = liftP < 0.4 ? (liftP / 0.4) * -0.58 : -0.58 * (1 - (liftP - 0.4) / 0.6);
            const liftY = liftP < 0.35 ? 0 : Math.pow((liftP - 0.35) / 0.65, 2) * 0.65;
            kcsTapeGunGroup.position.set(bxPos.x + 0.35 + liftP * 0.14, boxTopY + liftY, bxPos.z);
            kcsTapeGunGroup.rotation.set(0, 0, flick);
            if (u.sealTape) {
              u.sealTape.visible = true;
              u.sealTape.scale.x = 1;
              u.sealTape.position.x = 0;
              u.tapeScale = 1;
              u.targetTapeScale = 1;
            }
          }
        } else if (anim.type === 'APPLY_LABEL') {
          kcsLabelToolGroup.visible = true;
          const lblX = bxPos.x + 0.22;
          const lblZ = bxPos.z - 0.22;
          if (pTotal < 0.36) {
            const k = pTotal / 0.36;
            const ease = 1 - Math.pow(1 - k, 3);
            kcsLabelToolGroup.position.set(lblX, boxTopY + 0.62 * (1 - ease) + 0.01, lblZ);
            kcsLabelToolGroup.rotation.set(0.18 * (1 - ease), 0, -0.14 * (1 - ease));
            heldLabelMesh.visible = true;
            labelStampLedMat.color.setHex(0xf59e0b);
            labelStampRing.visible = false;
          } else if (pTotal < 0.68) {
            const pressP = (pTotal - 0.36) / 0.32;
            const bounceY = -0.012 * Math.sin(pressP * Math.PI);
            kcsLabelToolGroup.position.set(lblX, boxTopY + 0.008 + bounceY, lblZ);
            kcsLabelToolGroup.rotation.set(0, 0, 0);
            heldLabelMesh.visible = false;
            labelStampLedMat.color.setHex(0x10b981);
            if (u.newShipLabel) {
              u.newShipLabel.visible = true;
              const pop = 0.86 + 0.14 * Math.min(1, pressP * 2.5);
              u.newShipLabel.scale.set(pop, 1, pop);
            }
            if (u.lm) u.lm.color.setHex(0x2fd16b);
            labelStampRing.visible = true;
            labelStampRing.position.set(lblX, boxTopY + 0.018, lblZ);
            labelStampRing.scale.setScalar(0.35 + pressP * 1.45);
            labelStampRingMat.opacity = Math.max(0, 0.9 * (1 - pressP));
          } else {
            const liftP = (pTotal - 0.68) / 0.32;
            const ease = liftP * liftP;
            kcsLabelToolGroup.position.set(lblX, boxTopY + 0.01 + ease * 0.68, lblZ);
            kcsLabelToolGroup.rotation.set(-0.12 * liftP, 0, 0.1 * liftP);
            heldLabelMesh.visible = false;
            labelStampRing.visible = false;
            if (u.newShipLabel) u.newShipLabel.scale.set(1, 1, 1);
          }
        }

        if (pTotal >= 1) {
          const doneCb = anim.onDone;
          if (anim.type === 'CUT_WRAP') {
            if (u.outerWrap) u.outerWrap.visible = false;
            if (u.outerWrapTape) {
              u.outerWrapTape.scale.z = 1;
              u.outerWrapTape.position.z = 0;
            }
            if (u.outerWrapFilm && u.outerWrapFilmMat) {
              u.outerWrapFilm.scale.y = 1;
              u.outerWrapFilm.position.y = 0.55;
              u.outerWrapFilmMat.opacity = 0.36;
            }
          }
          abortBeltToolAnim();
          doneCb();
        }
      }

      belts.forEach((beltObj) => {
        const bl = cargos
          .filter(
            (c) =>
              ['belt', 'scan', 'scan_wait', 'ready'].includes(c.userData.s) &&
              (c.userData.beltIdx ?? 0) === beltObj.idx
          )
          .sort((a, b) => b.position.x - a.position.x);

        bl.forEach((c, i) => {
          const u = c.userData;
          c.position.z = beltObj.z;
          if (u.s === 'ready' || u.s === 'scan_wait') return;
          if (u.s === 'scan') {
            u.t -= dt;
            beltObj.laser.position.set(PX, 0.4 + 0.55 * (1 + Math.sin(u.t * 6)), beltObj.z);
            if (u.t <= 0) {
              beltObj.laser.visible = false;
              u.s = 'belt';
              u.sc = true;
              u.targetOpen = 1;
              inspected++;
              u.lm.color.setHex(0x2fd16b);
              addEvent(`KCS Băng #${beltObj.idx + 1} kiểm tra đạt chuẩn thùng ${u.inv?.sku || 'SKU'}`);
            }
            return;
          }
          const lim = i === 0 ? EX : bl[i - 1].position.x - 1.55;
          const nx = Math.min(lim, c.position.x + 2.8 * dt);
          if (!u.sc && nx >= PX) {
            c.position.x = PX;
            if (manualControlMode) {
              u.s = 'scan_wait';
              u.flapTargets = { L: 0, R: 0, T: 0, B: 0 };
              u.flapAmts = { L: 0, R: 0, T: 0, B: 0 };
              if (u.outerWrap) {
                u.outerWrap.visible = true;
                if (u.outerWrapTape) {
                  u.outerWrapTape.scale.z = 1;
                  u.outerWrapTape.position.z = 0;
                }
                if (u.outerWrapFilm && u.outerWrapFilmMat) {
                  u.outerWrapFilm.scale.y = 1;
                  u.outerWrapFilm.position.y = 0.55;
                  u.outerWrapFilmMat.opacity = 0.36;
                }
              }
              if (u.sealTape) {
                u.sealTape.visible = false;
                u.sealTape.position.x = 0;
                u.sealTape.scale.x = 1;
                u.tapeScale = 0;
                u.targetTapeScale = 0;
              }
              if (u.newShipLabel) {
                u.newShipLabel.visible = false;
                u.newShipLabel.scale.set(1, 1, 1);
              }
              u.lm.color.setHex(0xf59e0b);
              beltObj.laser.visible = true;
              addEvent(`🔍 Thùng ${u.inv?.sku || 'SKU'} đã dừng tại cổng KCS Băng #${beltObj.idx + 1} — Click vào thùng để cắt bọc, mở 4 cánh & đóng gói!`);
            } else {
              u.s = 'scan';
              u.t = 1.75;
              u.targetOpen = 1;
              if (u.sealTape) u.sealTape.visible = false;
              beltObj.laser.visible = true;
            }
          } else {
            c.position.x = nx;
          }
          if (u.sc && i === 0 && c.position.x >= EX - 0.01) u.s = 'ready';
        });

        const hasWaiting = bl.some((c) => c.userData.s === 'scan' || c.userData.s === 'scan_wait');
        beltObj.lamp.color.setHex(hasWaiting ? 0xffc400 : bl.length ? 0x2fd16b : 0xff3b3b);
        if (!hasWaiting) beltObj.laser.visible = false;
      });

      for (const x of ag.filter((x) => x.k === 'A' && !x.busy)) {
        if (putawayQueue.length > 0) {
          const nextTask = putawayQueue[0];
          const box =
            inboundBoxes.find(
              (b) =>
                !b.userData.res &&
                b.userData.putawayTaskId === nextTask.taskId &&
                (!manualControlMode || b.userData.boxQcStatus === 'PASSED_QC')
            ) ||
            inboundBoxes.find(
              (b) =>
                !b.userData.res &&
                !b.userData.rtvPending &&
                !b.userData.inInboundQuarantine &&
                b.userData.inv?.sku === nextTask.skuCode &&
                (!manualControlMode || b.userData.boxQcStatus === 'PASSED_QC')
            );
          if (box) {
            const task = putawayQueue.shift()!;
            jobPutAwayAMR(x, task, box);
            continue;
          }
        }
        const r = pickA();
        if (r) jobA(x, r);
      }
      for (const x of ag.filter((x) => x.k === 'P' && !x.busy)) {
        if (IT.s === 'unloading') {
          const tBox = claimNextTruckBox(x.id);
          if (tBox) {
            jobUnloadInbound(x, tBox);
            continue;
          }
        } else {
          const rtvPick = claimNextRtvBox(x.id);
          if (rtvPick) {
            jobLoadRtv(x, rtvPick.job, rtvPick.box);
            continue;
          }
          if (inboundOverflowQueue.length > 0 && findNextFreeInboundSlotIdx() >= 0) {
            if (jobCarryOverflowToPad(x)) continue;
          }
        }
        x.st =
          rtvDispatchQueue.length > 0
            ? 'Hỗ trợ bốc hàng hoàn trả (Cổng RTV)'
            : IT.s !== 'away'
              ? 'Đang đón xe nhập vào Cửa Dock'
              : inboundOverflowQueue.length > 0
                ? 'Chờ Bãi Nhập có ô trống để bê hàng từ Đệm chờ'
                : 'Trực Cửa Dock Nhập – Chờ xe NCC';
      }
      const kcsAgents = ag.filter((x) => x.k === 'I');
      kcsAgents.forEach((x) => {
        const myBeltIdx = x.assignedBeltIdx ?? 0;
        const myBeltZ = beltZs[myBeltIdx] ?? 0;
        const myScanBox = cargos.find(
          (c) => (c.userData.s === 'scan' || c.userData.s === 'scan_wait') && (c.userData.beltIdx ?? 0) === myBeltIdx
        );
        const myIncoming = cargos.find(
          (c) => c.userData.s === 'belt' && !c.userData.sc && (c.userData.beltIdx ?? 0) === myBeltIdx
        );
        if (myScanBox) {
          x.rot = Math.PI;
          x.inspecting = true;
          x.st =
            myScanBox.userData.s === 'scan_wait'
              ? `Chờ thao tác KCS Băng #${myBeltIdx + 1}: ${myScanBox.userData.inv?.sku || ''}`
              : `Đang kiểm KCS Băng #${myBeltIdx + 1}: ${myScanBox.userData.inv?.sku || ''}`;
          if (!x.kcsAtBelt && Math.hypot(x.x - PX, x.z - (myBeltZ + 1.05)) > 0.2) {
            x.kcsAtBelt = true;
            go(x, [{ x: PX, z: myBeltZ + 1.05 }], () => {
              x.rot = Math.PI;
            });
          }
        } else {
          x.inspecting = false;
          x.kcsAtBelt = false;
          x.st = myIncoming ? `Đón hàng vào Băng #${myBeltIdx + 1}` : `Trực Băng #${myBeltIdx + 1} – Chờ hàng`;
        }
      });
      for (const x of ag.filter((x) => x.k === 'K' && !x.busy)) {
        const myBeltIdx = x.assignedBeltIdx ?? 0;
        const c = cargos.find(
          (b) =>
            b.userData.s === 'ready' &&
            !b.userData.res &&
            !b.userData.fail &&
            (b.userData.beltIdx ?? 0) === myBeltIdx
        );
        const p = pickPile();
        if (c && p) jobPackAndHandover(x, c, p);
        else x.st = `Trực đóng gói Băng #${myBeltIdx + 1}`;
      }
      for (const x of ag.filter((x) => x.k === 'B' && !x.busy)) {
        const j = pickB();
        if (j) jobB(x, j.p, j.s);
        else if (!x.park && pipe()) restB(x, true);
      }
      const staged = cargos.filter((c) => c.userData.s === 'staged');
      if (T.s !== 'loading') {
        for (const x of ag.filter((x) => x.k === 'L' && !x.busy)) {
          const unwrapped = staged.find((c) => !c.userData.wrapped && !c.userData.wrapLock && !c.userData.res);
          if (unwrapped) jobDockPrep(x, unwrapped);
          else x.st = 'Trực cửa Dock – Chờ hàng';
        }
      }

      const destMeta: Record<'A' | 'B' | 'C', { label: string; pts: { x: number; z: number }[] }> = {
        A: {
          label: 'Khu A: Nội thành (Siêu thị / BV)',
          pts: [
            { x: 56, z: 0 },
            { x: 56, z: -15 },
            { x: 73.5, z: -15 },
          ],
        },
        B: {
          label: 'Khu B: Ngoại ô (Nhà khách hàng)',
          pts: [
            { x: 56, z: 0 },
            { x: 77.2, z: 0 },
          ],
        },
        C: {
          label: 'Khu C: Khu Công Nghệ (KCN)',
          pts: [
            { x: 56, z: 0 },
            { x: 56, z: 14 },
            { x: 73.5, z: 14 },
          ],
        },
      };

      (['A', 'B', 'C'] as const).forEach((k) => {
        const m = destBeacons[k].material as THREE.MeshStandardMaterial;
        if ((T.s === 'leave' || T.s === 'delivering') && T.dest === k) {
          m.opacity = 0.55 + 0.35 * Math.sin(SIM * 6);
        } else {
          m.opacity = 0.25;
        }
      });

      const moveTruckToward = (tx: number, tz: number, spd: number) => {
        const dx = tx - truck.position.x;
        const dz = tz - truck.position.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.08) {
          truck.position.x = tx;
          truck.position.z = tz;
          return true;
        }
        const step = Math.min(d, spd * dt);
        truck.position.x += (dx / d) * step;
        truck.position.z += (dz / d) * step;
        truck.rotation.y = Math.atan2(-dz, dx);
        return false;
      };

      if (T.s === 'away') {
        if (!manualControlMode && (staged.length >= 4 || (staged.length > 0 && !pipe()))) {
          T.s = 'arrive';
          truck.visible = true;
          truck.position.set(66, 0, 0);
          truck.rotation.y = 0;
          addEvent('Xe tải đang tiến vào Dock xuất hàng');
        }
      } else if (T.s === 'arrive') {
        truck.position.x = moveX(truck.position.x, DOCK, dt);
        truck.rotation.y = 0;
        if (Math.abs(truck.position.x - DOCK) < 0.05) {
          truck.position.x = DOCK;
          T.s = 'loading';
          T.n = 0;
          if (manualControlMode) {
            addEvent(
              `Xe ${T.vehicleCode || 'vận tải'} đã cập bến Dock — ${T.assignedOrderCodes.length > 0
                ? `đang bốc đơn ${T.assignedOrderCodes.join(', ')}`
                : 'hãy gán đơn hàng lên xe'
              }`
            );
          }
        }
      } else if (T.s === 'loading') {
        if (manualControlMode) {
          const matchingStaged = staged
            .filter(
              (c) =>
                !c.userData.res &&
                !c.userData.wrapLock &&
                T.assignedOrderCodes.includes(c.userData.ord?.orderCode || '')
            )
            .sort((a, b) => (a.userData.slot?.x ?? 99) - (b.userData.slot?.x ?? 99));

          for (const idleWorker of ag.filter((a) => a.k === 'L' && !a.busy)) {
            const c = matchingStaged.shift();
            if (c) jobL(idleWorker, c);
            else {
              idleWorker.st =
                T.assignedOrderCodes.length === 0
                  ? `Chờ gán đơn lên xe ${T.vehicleCode || ''}`
                  : 'Đã bốc xong đơn được gán';
            }
          }

          const anyLoading = ag.some((x) => x.k === 'L' && x.busy);
          const wrapPendingForAssigned = staged.some(
            (c) =>
              (c.userData.wrapLock || c.userData.res) &&
              T.assignedOrderCodes.includes(c.userData.ord?.orderCode || '')
          );
          if (
            T.assignedOrderCodes.length > 0 &&
            !anyLoading &&
            matchingStaged.length === 0 &&
            !wrapPendingForAssigned
          ) {
            T.s = 'ready_depart';
            addEvent(
              `Xe ${T.vehicleCode || 'xuất hàng'} đã bốc ${T.n} thùng (${T.assignedOrderCodes.join(', ')}) — chờ ấn "Xuất bến / Xe đi"`
            );
          }
        } else {
          for (const idleWorker of ag.filter((a) => a.k === 'L' && !a.busy)) {
            const c = staged.find((c) => !c.userData.res && !c.userData.wrapLock);
            if (c) jobL(idleWorker, c);
            else idleWorker.st = 'Chờ bốc kiện tiếp theo';
          }
          if (!ag.some((x) => x.k === 'L' && x.busy) && (T.n >= 8 || staged.length === 0)) {
            T.s = 'wait';
            T.w = 1.0;
          }
        }
      } else if (T.s === 'ready_depart') {
        if (manualControlMode && T.n < 12) {
          const lateMatch = staged.find(
            (c) =>
              !c.userData.res &&
              !c.userData.wrapLock &&
              T.assignedOrderCodes.includes(c.userData.ord?.orderCode || '')
          );
          if (lateMatch) {
            T.s = 'loading';
          }
        }
      } else if (T.s === 'wait') {
        T.w -= dt;
        if (T.w <= 0) {
          T.s = 'leave';
          T.routePts = destMeta[T.dest].pts;
          T.routeIdx = 0;
          addEvent(`Xe tải xuất phát đi giao tại ${destMeta[T.dest].label}`);
        }
      } else if (T.s === 'leave') {
        const targetPt = T.routePts[T.routeIdx];
        if (targetPt && moveTruckToward(targetPt.x, targetPt.z, 13)) {
          T.routeIdx++;
          if (T.routeIdx >= T.routePts.length) {
            T.s = 'delivering';
            T.w = 1.6;
            addEvent(`Xe ${T.vehicleCode || 'tải'} đã tới ${destMeta[T.dest].label} – đang giao ${T.n} thùng`);
          }
        }
      } else if (T.s === 'delivering') {
        T.w -= dt;
        if (T.w <= 0) {
          for (let i = cargos.length - 1; i >= 0; i--) {
            if (cargos[i].userData.s === 'loaded') {
              truck.remove(cargos[i]);
              cargos.splice(i, 1);
            }
          }
          addEvent(
            `Giao hàng thành công tại ${destMeta[T.dest].label} (${T.assignedOrderCodes.length > 0 ? T.assignedOrderCodes.join(', ') : `${shipped} thùng`
            })`
          );
          if (manualControlMode && T.tripId && !T.completedTripTriggered) {
            T.completedTripTriggered = true;
            void onCompleteTripDeliveryRef.current?.(T.tripId);
          }
          T.s = 'returning';
          T.routePts = [...destMeta[T.dest].pts].reverse().concat([{ x: 64, z: 0 }]);
          T.routeIdx = 0;
          if (!manualControlMode) {
            T.dest = T.dest === 'A' ? 'B' : T.dest === 'B' ? 'C' : 'A';
          }
        }
      } else if (T.s === 'returning') {
        const targetPt = T.routePts[T.routeIdx];
        if (!targetPt || moveTruckToward(targetPt.x, targetPt.z, 15)) {
          T.routeIdx++;
          if (T.routeIdx >= T.routePts.length) {
            truck.visible = false;
            truck.rotation.y = 0;
            T.s = 'away';
            T.vehicleId = '';
            T.vehicleCode = '';
            T.tripId = '';
            T.assignedOrderIds = [];
            T.assignedOrderCodes = [];
            T.n = 0;
            T.completedTripTriggered = false;

            if (!manualControlMode && !wmsAutoScenario) {
              ORD.forEach((o) => {
                const activeForOrd = cargos.some((c) => c.userData.ord === o && c.userData.s !== 'loaded');
                const slotsFree = o.dest.every((sl: any) => !sl.c && !sl.res);
                const hasShelfStock = racks.some(
                  (r) =>
                    (r.cargo && r.cargo.userData.inv?.sku === o.sku) ||
                    r.stat.some((v: any) => v.sku === o.sku)
                );
                if (o.picked >= o.qty && !activeForOrd && slotsFree && hasShelfStock) {
                  o.picked = 0;
                  o.staged = 0;
                  o.shipped = 0;
                }
              });
              if (inboundBoxes.length < 4 && IT.s === 'away') {
                triggerInboundDelivery(6);
              }
            }
          }
        }
      }

      if (IT.s === 'arrive') {
        inTruck.position.x = moveX(inTruck.position.x, DOCK, dt);
        if (Math.abs(inTruck.position.x - DOCK) < 0.05) {
          inTruck.position.x = DOCK;
          IT.s = 'unloading';
          addEvent('Xe tải nhập hàng đã cập Cửa Dock Inbound — bắt đầu hạ hàng xuống bãi');
        }
      } else if (IT.s === 'unloading') {
        if (inTruckCargos.length === 0 && !ag.some((x) => x.k === 'P' && x.busy && !x.rtvJobId)) {
          IT.s = 'wait';
          IT.w = 0.8;
        }
      } else if (IT.s === 'wait') {
        IT.w -= dt;
        if (IT.w <= 0) IT.s = 'leave';
      } else if (IT.s === 'leave') {
        inTruck.position.x = moveX(inTruck.position.x, 70, dt);
        if (inTruck.position.x > 69.5) {
          inTruck.visible = false;
          IT.s = 'away';
          activeInboundUnloadingSkus.clear();
          pendingInboundTruckBySku.clear();
          if (manualControlMode) {
            syncBackendInventory(backendLocationsRef.current || [], backendInventoryRef.current || []);
          }
          addEvent('Xe tải nhập hàng đã hạ xong toàn bộ kiện vào Bãi Tập Kết và rời Cổng Inbound');
        }
      }

      if (rtvDispatchQueue.length > 0) {
        const activeJob = rtvDispatchQueue[0];
        activeJob.remainingSeconds = Math.max(0, activeJob.remainingSeconds - rawDt);

        if (activeJob.phase === 'queued') {
          activeJob.phase = 'arriving';
          rtvTruck.visible = true;
          rtvTruck.position.set(70, 0, RTV_DOCK_Z);
          addEvent(`🚛 Xe ${activeJob.supplierName} đang tiến vào Cổng Trả Hàng Lỗi (RTV) nhận ${activeJob.qty} thùng ${activeJob.skuCode}`);
        } else if (activeJob.phase === 'arriving') {
          rtvTruck.position.x = moveX(rtvTruck.position.x, DOCK, dt);
          if (Math.abs(rtvTruck.position.x - DOCK) < 0.05) {
            rtvTruck.position.x = DOCK;
            activeJob.phase = 'loading';
            lastPutawayToast = `📦 Xe ${activeJob.supplierName} đã cập Cổng RTV — Bốc xếp đang đưa ${activeJob.qty} thùng lỗi lên xe!`;
          }
        } else if (activeJob.phase === 'loading') {
          const allLoaded =
            !activeJob.boxes.some((b) => b.userData.rtvPending) &&
            !ag.some((x) => x.k === 'P' && x.busy && x.rtvJobId === activeJob.id);
          if (allLoaded && activeJob.remainingSeconds <= 5) {
            activeJob.phase = 'leaving';
            lastPutawayToast = `🚚 Xe ${activeJob.supplierName} đã bốc đủ ${activeJob.qty} thùng lỗi và đang rời Cổng RTV!`;
          }
        } else if (activeJob.phase === 'leaving') {
          rtvTruck.position.x = moveX(rtvTruck.position.x, 70, dt);
          if (rtvTruck.position.x > 69.5) {
            rtvTruck.visible = false;
            rtvTruckCargos.forEach((b) => {
              rtvTruck.remove(b);
              scene.remove(b);
              const cIdx = cargos.indexOf(b);
              if (cIdx >= 0) cargos.splice(cIdx, 1);
            });
            rtvTruckCargos.length = 0;
            rtvDispatchQueue.shift();
            addEvent(`✅ Xe ${activeJob.supplierName} đã hoàn tất nhận ${activeJob.qty} thùng lỗi ${activeJob.skuCode} và rời Cổng RTV`);
            if (manualControlMode) {
              syncBackendInventory(backendLocationsRef.current || [], backendInventoryRef.current || []);
            }
          }
        }
      }

      if (wmsAutoScenario?.mode === 'INBOUND') {
        if (!wmsAutoInboundStarted && SIM > 0.35 && IT.s === 'away') {
          wmsAutoInboundStarted = true;
          const skuItems = wmsAutoScenario.lines.map((l) => ({
            skuCode: l.productCode,
            skuName: l.productName,
            quantity: Math.max(1, l.visualBoxCount || 1),
            unitName: l.unitName || 'đvt',
            boxUnitQuantities: l.boxUnitQuantities,
          }));
          const totalBoxes = skuItems.reduce((s, x) => s + x.quantity, 0);
          triggerInboundDelivery(totalBoxes, skuItems);
          addEvent(
            `🚛 Xe nhà cung cấp ${wmsAutoScenario.partnerName} chở ${totalBoxes} kiện (${wmsAutoScenario.voucherNo}) tiến vào Cửa Dock Nhập!`
          );
        }

        const idlePadBoxes = inboundBoxes.filter(
          (b) => !b.userData.res && !b.userData.putawayTaskId && !b.userData.rtvPending
        );
        if (idlePadBoxes.length > 0 && !wmsAutoQcStarted) {
          wmsAutoQcStarted = true;
          runInboundQcAnim(wmsAutoScenario.lines.map((l) => l.productCode));
          addEvent('🔍 NV KCS tự động kiểm định RFID hàng tại Bãi Tập Kết Nhập');
        }
        if (idlePadBoxes.length > 0) {
          wmsAutoPutawayTimer += dt;
          if (wmsAutoPutawayTimer >= 1.2) {
            wmsAutoPutawayTimer = 0;
            const nextBox = idlePadBoxes[0];
            const skuCode = String(nextBox.userData.inv?.sku || '');
            const skuName = String(nextBox.userData.inv?.name || skuCode);
            const qty = Number(nextBox.userData.inv?.qty || 1);

            let chosenRack: any = null;
            let chosenTier = 1;
            const plannedIdx = wmsPlannedTargets.findIndex((t) => {
              if (t.skuCode !== skuCode) return false;
              const rMatch = racks.find((r) => r.code === t.rackCode);
              return rMatch && getEmptyUnqueuedTiers(rMatch).includes(t.tier);
            });
            if (plannedIdx >= 0) {
              const planned = wmsPlannedTargets.splice(plannedIdx, 1)[0];
              chosenRack = racks.find((r) => r.code === planned.rackCode);
              chosenTier = planned.tier;
            } else {
              for (const r of racks) {
                const tiersFree = getEmptyUnqueuedTiers(r);
                if (tiersFree.length > 0) {
                  chosenRack = r;
                  chosenTier = tiersFree[0];
                  break;
                }
              }
            }

            if (chosenRack) {
              void executeBatchPutaway([
                {
                  rackCode: chosenRack.code,
                  tier: chosenTier,
                  skuCode,
                  skuName,
                  qty,
                },
              ]);
            }
          }
        }
      }

      if (!manualControlMode && !wmsAutoScenario && ORD.every((o) => o.picked >= o.qty) && !pipe() && staged.length === 0 && T.s === 'away') {
        let restartedAny = false;
        ORD.forEach((o) => {
          const hasShelfStock = racks.some(
            (r) =>
              (r.cargo && r.cargo.userData.inv?.sku === o.sku) ||
              r.stat.some((v: any) => v.sku === o.sku)
          );
          if (hasShelfStock) {
            o.picked = 0;
            o.staged = 0;
            o.shipped = 0;
            restartedAny = true;
          }
        });
        if (restartedAny) {
          addEvent('Phát lệnh sóng đơn hàng (Wave) mới cho đội AMR');
        }
      }

      for (let s = 0; s < nSteps; s++) {
        ag.forEach((x) => mv(x, dt / nSteps));
      }

      racks.forEach((r) => {
        if (!r.mk) return;
        const isRowSelected = inspectedRowModalRef.current === r.zi + 1;
        const isStagedTarget = stagedRackTargetsRef.current.some((t) => t.rackCode === r.code);
        const hasPending = r.pendingTiers && r.pendingTiers.length > 0;
        const hasEmpty = getEmptyUnqueuedTiers(r).length > 0;
        if (isStagedTarget) {
          r.mk.visible = true;
          r.mk.material.color.setHex(0x10b981);
          r.mk.material.opacity = 0.82;
        } else if (isRowSelected) {
          r.mk.visible = true;
          r.mk.material.color.setHex(0x38bdf8);
          r.mk.material.opacity = 0.62;
        } else if (hasPending) {
          r.mk.visible = true;
          r.mk.material.color.setHex(0x00e5ff);
          r.mk.material.opacity = 0.65;
        } else if (hasEmpty) {
          r.mk.visible = true;
          r.mk.material.color.setHex(0xfbbf24);
          r.mk.material.opacity = putawayClickModeRef.current || inboundPanelOpenRef.current ? 0.45 : 0.22;
        } else {
          r.mk.visible = false;
        }
      });

      slots.forEach((s, idx) => {
        if (s.mk) {
          const isSelected = selectedManualSlots.includes(idx);
          s.mk.visible = isSelected || manualPickMode;
          s.mk.material.color.setHex(isSelected ? 0xffd400 : 0x2f9bff);
        }
      });

      statTimer -= dt;
      if (statTimer <= 0) {
        statTimer = wmsAutoScenario ? 0.65 : 0.5;
        orderLeft = ORD.reduce((sum, o) => sum + Math.max(0, o.qty - o.picked), 0);
        onUpdateStats({
          orderLeft,
          inspected,
          handoverCount: piles.reduce((s, p) => s + p.st.length, 0),
          stagedCount: staged.length,
          shippedCount: shipped,
          truckStatus:
            {
              away: 'Chưa tới',
              arrive: `Đang vào dock${T.vehicleCode ? ` (${T.vehicleCode})` : ''}`,
              loading: `Đang bốc${T.assignedOrderCodes.length ? ` (${T.assignedOrderCodes.join(', ')})` : ' hàng'}`,
              ready_depart: `Chờ xuất bến (${T.vehicleCode || 'Xe'} · ${T.n} thùng)`,
              wait: 'Chuẩn bị rời',
              leave: `Đang giao → Khu ${T.dest}`,
              delivering: `Đang hạ hàng tại Khu ${T.dest}`,
              returning: 'Đang quay về kho',
            }[T.s] || 'Chưa tới',
          events: [...eventsLog],
        });

        if (!wmsAutoScenario) {
        const emptySlotTotal = racks.reduce((sum, r) => sum + getEmptyUnqueuedTiers(r).length, 0);
        const pendingTotal = racks.reduce((sum, r) => sum + (r.pendingTiers?.length || 0), 0);
        setInboundHud({
          inboundCount: inboundBoxes.filter(
            (b) => !b.userData.res && !b.userData.inInboundQuarantine && !b.userData.rtvPending
          ).length,
          emptySlotCount: emptySlotTotal,
          queuedCount: pendingTotal,
          inboundTruckStatus:
            {
              away: 'Chờ chuyến mới',
              arrive: 'Đang lùi vào Dock Nhập',
              unloading: 'Đang hạ hàng xuống bãi',
              wait: 'Đã hạ xong – chuẩn bị rời',
              leave: 'Đang rời Cổng Inbound',
            }[IT.s] || 'Chờ chuyến mới',
          lastToast: lastPutawayToast,
        });

        const stagedByOrder: Record<
          string,
          { stagedCount: number; inPipelineCount: number; slots: string[]; skus: string[] }
        > = {};
        const ensureOrdEntry = (code: string) => {
          if (!stagedByOrder[code]) {
            stagedByOrder[code] = { stagedCount: 0, inPipelineCount: 0, slots: [], skus: [] };
          }
          return stagedByOrder[code];
        };
        ORD.forEach((o) => {
          const remPick = Math.max(0, o.qty - o.picked);
          if (remPick > 0 && o.orderCode) {
            ensureOrdEntry(o.orderCode).inPipelineCount += remPick;
          }
        });
        cargos.forEach((c) => {
          const ordCode = c.userData.ord?.orderCode;
          if (!ordCode) return;
          const st = c.userData.s;
          const entry = ensureOrdEntry(ordCode);
          if (st === 'staged') {
            entry.stagedCount++;
            if (c.userData.slot?.code && !entry.slots.includes(c.userData.slot.code)) {
              entry.slots.push(c.userData.slot.code);
            }
            if (c.userData.inv?.sku && !entry.skus.includes(c.userData.inv.sku)) {
              entry.skus.push(c.userData.inv.sku);
            }
          } else if (['picked', 'belt', 'ready', 'packing', 'atH'].includes(st)) {
            entry.inPipelineCount++;
          }
        });

        const stagedSlotsManifest = slots
          .filter((sl) => Boolean(sl.c && sl.c.userData.s === 'staged'))
          .map((sl) => {
            const box = sl.c;
            const u = box.userData;
            const ordCode = String(u.ord?.orderCode || u.handoverInfo?.orderCode || '');
            const ordMatch = (backendOrdersRef.current || []).find((o: any) => o.code === ordCode);
            const expMs = Number(u.inv?.exp || Date.now() + 90 * DAY);
            const expDays = Math.max(1, Math.round((expMs - Date.now()) / DAY));
            return {
              slotCode: String(sl.code),
              skuCode: String(u.inv?.sku || u.handoverInfo?.skuCode || 'SKU'),
              skuName: String(u.inv?.name || u.handoverInfo?.skuName || 'Hàng hóa'),
              orderCode: ordCode,
              deliveryZone: String(
                u.handoverInfo?.deliveryZone || ordMatch?.deliveryZone || u.ord?.deliveryZone || 'Khu A (Nội thành)'
              ),
              priority: String(u.handoverInfo?.priority || ordMatch?.priority || 'NORMAL'),
              lotExpDays: Number(u.handoverInfo?.lotExpDays ?? expDays),
              handoverVerified: u.handoverInfo ? Boolean(u.handoverInfo.handoverVerified) : true,
              isNearDock: Number(sl.x) >= 14.5,
            };
          });

        const freeOutboundNow = getFreeOutboundSlotCount();
        setDockSnapshot({
          state: T.s,
          vehicleId: T.vehicleId,
          vehicleCode: T.vehicleCode,
          tripId: T.tripId,
          dest: T.dest,
          maxWeightKg: T.maxWeightKg,
          loadedCount: cargos.filter((c) => c.userData.s === 'loaded').length,
          assignedOrderIds: [...T.assignedOrderIds],
          assignedOrderCodes: [...T.assignedOrderCodes],
          outboundUsedSlots: MAX_OUTBOUND_SLOTS - freeOutboundNow,
          outboundFreeSlots: freeOutboundNow,
          outboundTotalSlots: MAX_OUTBOUND_SLOTS,
          rtvState:
            rtvDispatchQueue.length > 0
              ? rtvDispatchQueue[0].phase === 'arriving'
                ? 'rtv_arrive'
                : rtvDispatchQueue[0].phase === 'loading'
                  ? 'rtv_loading'
                  : rtvDispatchQueue[0].phase === 'leaving'
                    ? 'leave'
                    : 'rtv_arrive'
              : 'away',
          rtvLoaded: rtvDispatchQueue[0]?.loadedCount || 0,
          rtvTotal: rtvDispatchQueue[0]?.qty || 0,
          stagedByOrder,
          stagedSlotsManifest,
        });

        const rtvMap = new Map<
          string,
          { skuCode: string; skuName: string; qty: number; supplierName: string; slots: string[] }
        >();
        inboundBoxes
          .filter((b) => !b.userData.res && !b.userData.rtvPending && (b.userData.inInboundQuarantine || b.userData.isMarkedDefect))
          .forEach((b, idx) => {
            const sku = String(b.userData.inv?.sku || '');
            if (!sku) return;
            const sup =
              b.userData.inv?.supplierName ||
              skuSupplierMapRef.current[sku] ||
              'NCC Chiến Lược Kho (Giao ngay)';
            const slotCode = inboundQuarantineSlots[idx % inboundQuarantineSlots.length]?.code || 'RT-01';
            const cur = rtvMap.get(sku);
            if (cur) {
              cur.qty++;
              if (!cur.slots.includes(slotCode)) cur.slots.push(slotCode);
            } else {
              rtvMap.set(sku, {
                skuCode: sku,
                skuName: String(b.userData.inv?.name || sku),
                qty: 1,
                supplierName: sup,
                slots: [slotCode],
              });
            }
          });
        setReturnsZoneItems(Array.from(rtvMap.values()));

        const activeRem = rtvDispatchQueue[0]?.remainingSeconds ?? 0;
        setRtvQueueSnapshot(
          rtvDispatchQueue.map((j, idx) => ({
            id: j.id,
            skuCode: j.skuCode,
            skuName: j.skuName,
            qty: j.qty,
            supplierName: j.supplierName,
            remainingSeconds: Math.max(0, Math.ceil(idx === 0 ? activeRem : activeRem + idx * 30)),
            phase: j.phase,
          }))
        );
        setWaitingBeltQcCount(cargos.filter((c) => c.userData.s === 'scan_wait').length);
        computeOverflowAndPadStats();
        }
      }

      if (camTarget) {
        const ct: any = camTarget;
        if (ct._t === undefined) {
          ct._t = 0;
          ct._fromTx = tg.x;
          ct._fromTy = tg.y;
          ct._fromTz = tg.z;
          ct._fromAz = az;
          ct._fromEl = el;
          ct._fromR = R;
          ct._dAz = Math.atan2(Math.sin(ct.az - az), Math.cos(ct.az - az));
          const posDist = Math.hypot(ct.tx - tg.x, ct.ty - tg.y, ct.tz - tg.z);
          const zoomDist = Math.abs(ct.R - R);
          const baseDur = ct.speed ? Math.max(0.42, Math.min(0.85, 2.0 / ct.speed)) : 0.6;
          ct._dur = Math.max(0.38, Math.min(0.88, baseDur + (posDist + zoomDist * 0.4) * 0.004));
        }
        const dtCam = Math.min(rawDt, 0.025);
        ct._t += dtCam;
        const u = Math.min(1, ct._t / ct._dur);
        const ease = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
        tg.x = ct._fromTx + (ct.tx - ct._fromTx) * ease;
        tg.y = ct._fromTy + (ct.ty - ct._fromTy) * ease;
        tg.z = ct._fromTz + (ct.tz - ct._fromTz) * ease;
        az = ct._fromAz + ct._dAz * ease;
        el = ct._fromEl + (ct.el - ct._fromEl) * ease;
        R = ct._fromR + (ct.R - ct._fromR) * ease;
        if (u >= 1) {
          tg.set(ct.tx, ct.ty, ct.tz);
          az = ct.az;
          el = ct.el;
          R = ct.R;
          camTarget = null;
        }
      }

      setCam();
      renderer.render(scene, camera);
    }

    loop();
    if (onSceneReady) {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => onSceneReady());
      });
    }

    const callVehicle3D = (
      vehicle: { id: string; code: string; maxWeightKg?: number },
      tripId?: string
    ) => {
      if (T.s !== 'away') return false;
      T.vehicleId = vehicle.id;
      T.vehicleCode = vehicle.code;
      T.maxWeightKg = Number(vehicle.maxWeightKg || 1500);
      T.tripId = tripId || '';
      T.assignedOrderIds = [];
      T.assignedOrderCodes = [];
      T.n = 0;
      T.completedTripTriggered = false;
      T.s = 'arrive';
      truck.visible = true;
      truck.position.set(66, 0, 0);
      truck.rotation.y = 0;
      addEvent(`Lệnh gọi xe ${vehicle.code} đang tiến vào Dock xuất hàng chờ gán đơn`);
      return true;
    };

    const assignOrdersToTruck3D = (
      orders: { id: string; code: string; deliveryZone?: string }[],
      tripId?: string
    ) => {
      if (!['arrive', 'loading', 'ready_depart'].includes(T.s)) return false;
      T.assignedOrderIds = orders.map((o) => o.id);
      T.assignedOrderCodes = orders.map((o) => o.code);
      if (tripId) T.tripId = tripId;
      const firstZone = String(orders[0]?.deliveryZone || '').toLowerCase();
      if (firstZone.includes('c') || firstZone.includes('công nghệ') || firstZone.includes('kcn')) T.dest = 'C';
      else if (firstZone.includes('b') || firstZone.includes('ngoại ô')) T.dest = 'B';
      else T.dest = 'A';
      if (T.s === 'ready_depart') T.s = 'loading';
      addEvent(
        `Đã gán ${orders.length} đơn (${orders.map((o) => o.code).join(', ')}) lên xe ${T.vehicleCode || 'tải'} — Đang bốc hàng`
      );
      return true;
    };

    const recallOutboundTruck = () => {
      if (!['arrive', 'loading', 'ready_depart'].includes(T.s)) return false;
      T.assignedOrderIds = [];
      T.assignedOrderCodes = [];
      T.s = 'returning';
      T.routePts = [{ x: 64, z: 0 }];
      T.routeIdx = 0;
      addEvent(`Đã thu hồi xe ${T.vehicleCode || ''} khỏi Cửa Dock xuất hàng`);
      return true;
    };

    const departOutboundTruck = (zone?: 'A' | 'B' | 'C') => {
      if (zone) T.dest = zone;
      if (manualControlMode) {
        if (!['ready_depart', 'loading'].includes(T.s)) return false;
        const routeByZone: Record<'A' | 'B' | 'C', { label: string; pts: { x: number; z: number }[] }> = {
          A: {
            label: 'Khu A: Nội thành (Siêu thị / BV)',
            pts: [
              { x: 56, z: 0 },
              { x: 56, z: -15 },
              { x: 73.5, z: -15 },
            ],
          },
          B: {
            label: 'Khu B: Ngoại ô (Nhà khách hàng)',
            pts: [
              { x: 56, z: 0 },
              { x: 77.2, z: 0 },
            ],
          },
          C: {
            label: 'Khu C: Khu Công Nghệ (KCN)',
            pts: [
              { x: 56, z: 0 },
              { x: 56, z: 14 },
              { x: 73.5, z: 14 },
            ],
          },
        };
        T.s = 'leave';
        T.routePts = routeByZone[T.dest].pts;
        T.routeIdx = 0;
        addEvent(
          `Xe ${T.vehicleCode || 'tải'} xuất bến giao ${T.assignedOrderCodes.join(', ') || `${T.n} thùng`
          } -> ${routeByZone[T.dest].label}`
        );
        return true;
      }
      if (T.s !== 'away') return false;
      T.s = 'arrive';
      truck.visible = true;
      truck.position.set(66, 0, 0);
      truck.rotation.y = 0;
      addEvent(`Lệnh điều xe: Xe tải đang tiến vào Dock xuất hàng (Tuyến Khu ${T.dest})`);
      return true;
    };

    if (simCommandRef) {
      simCommandRef.current = {
        enqueueOrderPick,
        dispatchOutboundTruck: departOutboundTruck,
        openDispatchModal: () => setDispatchModalOpen(true),
        openInboundPurchaseModal: () => setInboundPurchaseModalOpen(true),
      };
    }

    let activeBeltKcsCargo: THREE.Group | null = null;
    let savedCamBeforeBeltQc: { tx: number; ty: number; tz: number; az: number; el: number; R: number } | null = null;

    function glideBeltKcsCamera(box: THREE.Group, azOffset: number, elTarget: number, radius: number) {
      camTarget = {
        tx: box.position.x,
        ty: box.position.y + 0.65,
        tz: box.position.z,
        az: azOffset,
        el: elTarget,
        R: radius,
        speed: 3.4,
      };
      userAdjustedCamera = true;
    }

    function buildOutboundStagingOptionsForBox(box: THREE.Group) {
      const u = box.userData;
      const ordCode = String(u.ord?.orderCode || '');
      const ordMatch = (backendOrdersRef.current || []).find((o: any) => o.code === ordCode);
      const deliveryZone = String(ordMatch?.deliveryZone || u.ord?.deliveryZone || 'Khu A (Nội thành)');
      const priority = String(ordMatch?.priority || 'NORMAL');
      const isUrgent = priority === 'URGENT' || priority === 'VIP';

      const sameOrderSlots: any[] = [];
      const sameZoneSlots: any[] = [];
      slots.forEach((sl) => {
        const occBox = sl.c;
        if (occBox) {
          const occOrdCode = String(occBox.userData?.ord?.orderCode || occBox.userData?.handoverInfo?.orderCode || '');
          const occZone = String(
            occBox.userData?.handoverInfo?.deliveryZone ||
            occBox.userData?.ord?.deliveryZone ||
            ''
          );
          if (ordCode && occOrdCode === ordCode) sameOrderSlots.push(sl);
          if (deliveryZone && occZone && occZone === deliveryZone) sameZoneSlots.push(sl);
        }
      });

      let bestSlot: any = null;
      let bestScore = -1e9;
      const bestReasonByCode: Record<string, string> = {};

      slots.forEach((sl) => {
        const occupied = Boolean(sl.c || sl.res);
        if (occupied) return;
        let sc = 0;
        let reason = 'Ô trống hợp lệ';
        const eastUnfilled = slots.some((o) => o.z === sl.z && o.x > sl.x && !o.c && !o.res);
        if (!eastUnfilled) {
          sc += 25;
        }
        if (isUrgent && sl.x >= 14.5) {
          sc += 35;
          reason = 'Gần Cửa Dock (Ưu tiên đơn GẤP/VIP)';
        }
        if (sameOrderSlots.length > 0) {
          const minDist = Math.min(...sameOrderSlots.map((o) => Math.hypot(o.x - sl.x, o.z - sl.z)));
          if (minDist <= 3.0) {
            sc += 70 - minDist * 5;
            reason = `Liền kề kiện cùng đơn #${ordCode}`;
          }
        } else if (sameZoneSlots.length > 0) {
          const minDist = Math.min(...sameZoneSlots.map((o) => Math.hypot(o.x - sl.x, o.z - sl.z)));
          if (minDist <= 3.2) {
            sc += 45 - minDist * 4;
            reason = `Gom cùng tuyến ${deliveryZone}`;
          }
        }
        bestReasonByCode[sl.code] = reason;
        if (sc > bestScore) {
          bestScore = sc;
          bestSlot = sl;
        }
      });

      const recCode = bestSlot?.code || u.dest?.code || slots.find((s) => !s.c && !s.res)?.code || 'TK01';
      const stagingSlots = slots.map((sl) => {
        const occBox = sl.c;
        const occOrd = occBox
          ? String(occBox.userData?.ord?.orderCode || occBox.userData?.handoverInfo?.orderCode || '')
          : undefined;
        const occSku = occBox ? String(occBox.userData?.inv?.sku || '') : undefined;
        const occZone = occBox
          ? String(occBox.userData?.handoverInfo?.deliveryZone || occBox.userData?.ord?.deliveryZone || '')
          : undefined;
        return {
          code: String(sl.code),
          occupied: Boolean(sl.c || sl.res),
          occupantOrderCode: occOrd,
          occupantSku: occSku,
          occupantZone: occZone,
          isNearDock: Number(sl.x) >= 14.5,
          isRecommended: sl.code === recCode,
          recommendReason: bestReasonByCode[sl.code],
        };
      });

      return {
        deliveryZone,
        priority,
        recommendedSlotCode: recCode,
        stagingSlots,
      };
    }

    function openBeltKcsWorkbench(box: THREE.Group) {
      if (!savedCamBeforeBeltQc) {
        savedCamBeforeBeltQc = { tx: tg.x, ty: tg.y, tz: tg.z, az, el, R };
      }
      activeBeltKcsCargo = box;
      const u = box.userData;
      allSceneSprites.forEach((sp) => {
        sp.visible = false;
      });
      glideBeltKcsCamera(box, 0.25, 0.72, 4.4);
      const wrapCut = !(u.outerWrap && u.outerWrap.visible);
      const expMs = Number(u.inv?.exp || Date.now() + 90 * DAY);
      const lotExpDays = Math.max(1, Math.round((expMs - Date.now()) / DAY));
      const stagingMeta = buildOutboundStagingOptionsForBox(box);
      setBeltKcsModal({
        skuCode: String(u.inv?.sku || 'SKU'),
        skuName: String(u.inv?.name || u.inv?.sku || 'Hàng hóa'),
        orderCode: String(u.ord?.orderCode || ''),
        deliveryZone: stagingMeta.deliveryZone,
        priority: stagingMeta.priority,
        lotExpDays,
        beltIdx: Number(u.beltIdx ?? 0),
        phase: wrapCut ? 'OPEN_FLAPS' : 'CUT_WRAP',
        wrapCut,
        openedFlaps: [],
        closedFlaps: [],
        tapeApplied: Boolean(u.targetTapeScale && u.targetTapeScale > 0),
        labelApplied: Boolean(u.newShipLabel && u.newShipLabel.visible),
        selectedSlotCode: stagingMeta.recommendedSlotCode,
        recommendedSlotCode: stagingMeta.recommendedSlotCode,
        handoverVerified: true,
        stagingSlots: stagingMeta.stagingSlots,
        openedAtMs: Date.now(),
      });
    }

    function openNextBeltKcsBox() {
      const nextBox = cargos.find((c) => c.userData.s === 'scan_wait');
      if (nextBox) openBeltKcsWorkbench(nextBox);
    }

    function restoreCameraAfterBeltKcs() {
      abortBeltToolAnim();
      allSceneSprites.forEach((sp) => {
        sp.visible = true;
      });
      activeBeltKcsCargo = null;
      setBeltKcsModal(null);
      if (savedCamBeforeBeltQc) {
        camTarget = {
          tx: savedCamBeforeBeltQc.tx,
          ty: savedCamBeforeBeltQc.ty,
          tz: savedCamBeforeBeltQc.tz,
          az: savedCamBeforeBeltQc.az,
          el: savedCamBeforeBeltQc.el,
          R: savedCamBeforeBeltQc.R,
          speed: 3.0,
        };
        savedCamBeforeBeltQc = null;
        userAdjustedCamera = true;
      }
    }

    function beltKcsAction(
      action:
        | 'CUT_WRAP'
        | 'OPEN_FLAP'
        | 'PROCEED_CLOSE'
        | 'CLOSE_FLAP'
        | 'APPLY_TAPE'
        | 'APPLY_LABEL'
        | 'SELECT_SLOT'
        | 'TOGGLE_HANDOVER'
        | 'COMPLETE'
        | 'DEFECT'
        | 'CLOSE',
      dir?: FlapDir,
      slotCode?: string
    ) {
      const box = activeBeltKcsCargo;
      if (action === 'CLOSE' || !box) {
        restoreCameraAfterBeltKcs();
        return;
      }
      if (activeBeltToolAnim) return;
      const u = box.userData;
      if (!u.flapTargets) u.flapTargets = { L: 0, R: 0, T: 0, B: 0 };

      const dirCamAz: Record<FlapDir, number> = {
        T: 0.0,
        B: 0.0,
        L: -0.45,
        R: 0.45,
      };
      const dirCamEl: Record<FlapDir, number> = {
        T: 0.92,
        B: 0.68,
        L: 0.82,
        R: 0.82,
      };

      if (action === 'CUT_WRAP') {
        glideBeltKcsCamera(box, 0.36, 0.78, 3.55);
        setBeltKcsModal((prev) => (prev ? { ...prev, animatingAction: 'CUT_WRAP' } : null));
        activeBeltToolAnim = {
          type: 'CUT_WRAP',
          box,
          t: 0,
          dur: 1.25,
          onDone: () => {
            glideBeltKcsCamera(box, 0.05, 0.92, 4.1);
            setBeltKcsModal((prev) =>
              prev ? { ...prev, wrapCut: true, phase: 'OPEN_FLAPS', animatingAction: null } : null
            );
          },
        };
      } else if (action === 'OPEN_FLAP' && dir) {
        u.flapTargets[dir] = 1;
        glideBeltKcsCamera(box, dirCamAz[dir], dirCamEl[dir], 4.0);
        setBeltKcsModal((prev) => {
          if (!prev || prev.openedFlaps.includes(dir)) return prev;
          return { ...prev, openedFlaps: [...prev.openedFlaps, dir] };
        });
      } else if (action === 'PROCEED_CLOSE') {
        glideBeltKcsCamera(box, -0.35, 0.85, 4.0);
        setBeltKcsModal((prev) => (prev ? { ...prev, phase: 'CLOSE_FLAPS', closedFlaps: [] } : null));
      } else if (action === 'CLOSE_FLAP' && dir) {
        u.flapTargets[dir] = 0;
        glideBeltKcsCamera(box, dirCamAz[dir], dirCamEl[dir], 3.9);
        setBeltKcsModal((prev) => {
          if (!prev || prev.closedFlaps.includes(dir)) return prev;
          const nextClosed = [...prev.closedFlaps, dir];
          return {
            ...prev,
            closedFlaps: nextClosed,
            phase: nextClosed.length >= 4 ? 'TAPE_AND_LABEL' : 'CLOSE_FLAPS',
          };
        });
      } else if (action === 'APPLY_TAPE') {
        glideBeltKcsCamera(box, 0.14, 0.86, 3.35);
        setBeltKcsModal((prev) => (prev ? { ...prev, animatingAction: 'APPLY_TAPE' } : null));
        activeBeltToolAnim = {
          type: 'APPLY_TAPE',
          box,
          t: 0,
          dur: 1.2,
          onDone: () => {
            setBeltKcsModal((prev) =>
              prev ? { ...prev, tapeApplied: true, animatingAction: null } : null
            );
          },
        };
      } else if (action === 'APPLY_LABEL') {
        glideBeltKcsCamera(box, 0.38, 0.84, 3.25);
        setBeltKcsModal((prev) => (prev ? { ...prev, animatingAction: 'APPLY_LABEL' } : null));
        activeBeltToolAnim = {
          type: 'APPLY_LABEL',
          box,
          t: 0,
          dur: 1.05,
          onDone: () => {
            setBeltKcsModal((prev) =>
              prev ? { ...prev, labelApplied: true, animatingAction: null } : null
            );
          },
        };
      } else if (action === 'SELECT_SLOT' && slotCode) {
        setBeltKcsModal((prev) => (prev ? { ...prev, selectedSlotCode: slotCode } : null));
      } else if (action === 'TOGGLE_HANDOVER') {
        setBeltKcsModal((prev) =>
          prev ? { ...prev, handoverVerified: !(prev.handoverVerified !== false) } : null
        );
      } else if (action === 'COMPLETE') {
        const curModal = beltKcsModalRef.current;
        const chosenSlotCode = curModal?.selectedSlotCode || curModal?.recommendedSlotCode || u.dest?.code || 'TK01';
        const chosenSlotObj = slots.find((s) => s.code === chosenSlotCode && !s.c && !s.res) || u.dest;
        if (chosenSlotObj) {
          u.dest = chosenSlotObj;
        }
        const cycleTimeSec = curModal?.openedAtMs
          ? Math.max(4, Math.round((Date.now() - curModal.openedAtMs) / 1000))
          : 12;
        const isNearDock = chosenSlotObj ? Number(chosenSlotObj.x) >= 14.5 : true;
        const sameRouteNeighbors = slots.some((s) => {
          if (!s.c || s === chosenSlotObj) return false;
          const occZone = String(
            s.c.userData?.handoverInfo?.deliveryZone || s.c.userData?.ord?.deliveryZone || ''
          );
          return (
            occZone === (curModal?.deliveryZone || '') &&
            chosenSlotObj &&
            Math.hypot(s.x - chosenSlotObj.x, s.z - chosenSlotObj.z) <= 3.5
          );
        });
        const anySameRouteStaged = slots.some((s) => {
          if (!s.c) return false;
          const occZone = String(
            s.c.userData?.handoverInfo?.deliveryZone || s.c.userData?.ord?.deliveryZone || ''
          );
          return occZone === (curModal?.deliveryZone || '');
        });
        const isAdjacentSameRoute = !anySameRouteStaged || sameRouteNeighbors || chosenSlotCode === curModal?.recommendedSlotCode;
        const usedOutboundCount = slots.filter((s) => s.c || s.res).length;
        const outboundOccupancyPct = Math.round((usedOutboundCount / Math.max(1, MAX_OUTBOUND_SLOTS)) * 100);

        u.handoverInfo = {
          slotCode: chosenSlotCode,
          skuCode: String(u.inv?.sku || curModal?.skuCode || 'SKU'),
          skuName: String(u.inv?.name || curModal?.skuName || 'Hàng hóa'),
          orderCode: String(u.ord?.orderCode || curModal?.orderCode || ''),
          deliveryZone: String(curModal?.deliveryZone || u.ord?.deliveryZone || 'Khu A (Nội thành)'),
          priority: String(curModal?.priority || 'NORMAL'),
          lotExpDays: Number(curModal?.lotExpDays ?? 180),
          handoverVerified: curModal?.handoverVerified !== false,
        };

        if (onRecordStagingHandoverRef.current) {
          Promise.resolve(
            onRecordStagingHandoverRef.current({
              skuCode: u.handoverInfo.skuCode,
              skuName: u.handoverInfo.skuName,
              orderCode: u.handoverInfo.orderCode,
              deliveryZone: u.handoverInfo.deliveryZone,
              priority: u.handoverInfo.priority,
              lotExpDays: u.handoverInfo.lotExpDays,
              slotCode: chosenSlotCode,
              recommendedSlotCode: curModal?.recommendedSlotCode,
              isNearDockForUrgent: isNearDock,
              isAdjacentSameRoute,
              hasMixedOrderConflict: false,
              handoverVerified: u.handoverInfo.handoverVerified,
              cycleTimeSec,
              outboundOccupancyPct,
            })
          ).catch((err) => console.error('Staging handover log error:', err));
        }

        u.s = 'belt';
        u.sc = true;
        u.flapTargets = null;
        u.targetOpen = 0;
        u.lm.color.setHex(0x2fd16b);
        const beltObj = belts[Number(u.beltIdx ?? 0)];
        if (beltObj) beltObj.laser.visible = false;
        inspected++;
        addEvent(
          `✅ Role 4 hoàn tất KCS & điều phối kiện ${u.inv?.sku || 'SKU'} (${u.handoverInfo.orderCode ? `#${u.handoverInfo.orderCode}` : 'Lô xuất'
          }) ra ô tập kết ${chosenSlotCode} (${u.handoverInfo.deliveryZone})`
        );
        restoreCameraAfterBeltKcs();
      } else if (action === 'DEFECT') {
        const slotIdx = defectCargoMap.size;
        const defectId = `DEF-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        u.fail = true;
        u.s = 'quarantine';
        u.res = true;
        u.flapTargets = null;
        u.targetOpen = 0;
        u.lm.color.setHex(0xef4444);
        const beltObj = belts[Number(u.beltIdx ?? 0)];
        if (beltObj) beltObj.laser.visible = false;
        box.position.set(
          quarantineX + (slotIdx % 2 === 0 ? -0.65 : 0.75),
          0.15 + Math.floor(slotIdx / 2) * 0.9,
          quarantineZ - 0.35
        );
        const skuCode = String(u.inv?.sku || 'SKU');
        const skuName = String(u.inv?.name || skuCode);
        const orderCode = String(u.ord?.orderCode || '');
        const oldRackCode = String(u.inv?.rk?.code || '');
        const tierNum = Number(u.inv?.tier || 1);
        defectCargoMap.set(defectId, {
          cargo: box,
          slotIdx,
          ord: u.ord,
          oldRackCode,
          skuCode,
          skuName,
          tier: tierNum,
        });
        setBeltDefects((prev) => [
          ...prev,
          {
            id: defectId,
            skuCode,
            skuName,
            orderCode,
            rackCode: oldRackCode,
            reason: 'KCS phát hiện hàng lỗi khi mở kiểm tra trên băng chuyền',
            tier: tierNum,
          },
        ]);
        addEvent(`⚠️ Đã tách thùng lỗi ${skuCode} từ Băng #${Number(u.beltIdx ?? 0) + 1} sang Khu Cách Ly KCS`);
        restoreCameraAfterBeltKcs();
      }
    }

    internalRefs.current = {
      scene,
      camera,
      renderer,
      setCameraPreset,
      speedRef,
      assignPutawayRack,
      executeBatchPutaway,
      getAvailableRacksSnapshot,
      assignAllEmptyRacks,
      syncBackendInventory,
      enqueueOrderPickFromRack,
      focusShelfBox3D,
      callVehicle3D,
      assignOrdersToTruck3D,
      departOutboundTruck,
      recallOutboundTruck,
      departRtvTruck,
      enqueueRtvReturnJob3D,
      spawnMoreInbound: (
        qty = 6,
        skuItems?: Array<{ skuCode: string; skuName?: string; category?: string; quantity?: number }>
      ) => {
        if (!triggerInboundDelivery(qty, skuItems)) {
          lastPutawayToast = 'Xe nhập hàng hiện đang làm hàng tại Cửa Dock Inbound!';
        }
      },
      refreshRowModal: (rowIndex: number) => {
        setInspectedRowModal(buildRowModalState(rowIndex));
      },
      runInboundQcAnim,
      markOnPadBoxesQcPassed3D,
      highlightInboundSku3D: (skuCode: string | null) => updateInboundSlotHighlights(skuCode),
      setInboundQcManualView,
      markInboundDefectBox3D,
      resolveInboundDefect3D,
      resolveBeltDefect3D,
      openNextBeltKcsBox,
      beltKcsAction,
    };

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', handleResize);
      if (resizeObserver) resizeObserver.disconnect();
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [
    warehouseRows,
    warehouseCols,
    warehouseTiers,
    conveyorCount,
    inboundCapacity,
    outboundCapacity,
    returnsCapacity,
    pickingAmrsCount,
    stagingAmrsCount,
    amrSpeedMps,
    inspectorsCount,
    dockWorkersCount,
    pickersCount,
    packersCount,
    pickingRatePerMin,
    manualControlMode,
    wmsAutoScenario,
  ]);

  return (
    <div className="w-full h-full relative overflow-hidden select-none">
      <div ref={containerRef} className="w-full h-full" />

      {!wmsAutoScenario && (
        <div className="absolute top-2.5 right-3 z-30 flex flex-col items-end gap-1 max-w-[92vw]">
          {!topControlsOpen ? (
            <button
              type="button"
              onClick={() => setTopControlsOpen(true)}
              className="bg-white/95 backdrop-blur-md hover:bg-slate-50 border border-slate-200/90 text-slate-800 text-[11px] font-bold px-2.5 py-1.5 rounded-xl shadow-md flex items-center gap-1.5 transition cursor-pointer"
            >
              <span>⚙️ Kho</span>
              <span className="px-1.5 py-0.5 rounded bg-sky-100 text-sky-700 font-mono text-[10px]">
                {inboundHud.inboundCount}
              </span>
              {dockSnapshot.state === 'ready_depart' && (
                <span className="w-2 h-2 rounded-full bg-amber-500 animate-ping" />
              )}
              <span className="text-slate-400 text-[10px]">▾</span>
            </button>
          ) : (
            <div className="bg-white/95 backdrop-blur-md border border-slate-200/90 text-slate-800 text-[11px] px-2.5 py-1.5 rounded-xl shadow-lg flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setInboundPanelOpen((v) => !v);
                  setInspectedRowModal(null);
                }}
                className={`px-2 py-1 rounded-lg font-bold text-[11px] transition cursor-pointer flex items-center gap-1 ${inboundPanelOpen
                    ? 'bg-sky-600 text-white shadow-2xs'
                    : 'bg-sky-50 text-sky-700 border border-sky-200 hover:bg-sky-100'
                  }`}
                title="Mở/Đóng Bãi Tập Kết & KCS Nhập"
              >
                <span>📦 Bãi nhập ({inboundHud.inboundCount})</span>
              </button>

              <span
                className="px-2 py-1 rounded-lg bg-slate-100 text-slate-600 font-semibold text-[10px]"
                title={`Xe nhập: ${inboundHud.inboundTruckStatus}`}
              >
                🗄️ Trống {inboundHud.emptySlotCount} ô
              </span>

              {inboundHud.queuedCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-lg bg-cyan-50 border border-cyan-200 font-bold text-cyan-700 text-[10px]">
                  🚶 Bê kệ: {inboundHud.queuedCount}
                </span>
              )}

              {manualControlMode ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setInboundPurchaseError('');
                      setInboundPurchaseModalOpen(true);
                    }}
                    className="px-2 py-1 rounded-lg font-bold text-[11px] bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 transition cursor-pointer"
                  >
                    🛒 Nhập NCC
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDispatchError('');
                      setDispatchModalOpen(true);
                    }}
                    className={`px-2 py-1 rounded-lg font-bold text-[11px] transition cursor-pointer ${dockSnapshot.state === 'ready_depart'
                        ? 'bg-amber-500 hover:bg-amber-600 text-white animate-pulse'
                        : dockSnapshot.state !== 'away'
                          ? 'bg-orange-600 hover:bg-orange-700 text-white'
                          : 'bg-amber-50 text-amber-800 border border-amber-300 hover:bg-amber-100'
                      }`}
                  >
                    {dockSnapshot.state === 'ready_depart'
                      ? `🚀 Xuất bến (${dockSnapshot.vehicleCode})`
                      : dockSnapshot.state === 'loading'
                        ? `⏳ Bốc (${dockSnapshot.loadedCount})`
                        : '🚚 Điều xe'}
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => internalRefs.current?.assignAllEmptyRacks?.()}
                    disabled={inboundHud.emptySlotCount === 0}
                    className="px-2 py-1 rounded-lg font-bold text-[10px] bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white transition cursor-pointer"
                  >
                    📥 Châm kệ
                  </button>
                  <button
                    type="button"
                    onClick={() => internalRefs.current?.spawnMoreInbound?.(6)}
                    className="px-2 py-1 rounded-lg font-bold text-[10px] bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 transition cursor-pointer"
                  >
                    +Nhập 6
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => setTopControlsOpen(false)}
                className="w-6 h-6 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-800 font-bold text-[10px] flex items-center justify-center transition cursor-pointer"
                title="Thu gọn thanh công cụ"
              >
                ✕
              </button>
            </div>
          )}
          {topControlsOpen && inboundHud.lastToast && !inboundPanelOpen && (
            <div className="bg-white/95 border border-sky-200 text-sky-800 text-[10px] font-semibold px-2.5 py-1 rounded-lg shadow-sm max-w-xs truncate">
              {inboundHud.lastToast}
            </div>
          )}
          {dockSnapshot.outboundFreeSlots <= 0 && (
            <div className="bg-rose-600 text-white text-[10px] font-black px-2.5 py-1 rounded-lg shadow-md border border-rose-700 max-w-xs">
              🚫 Bãi Tập Kết Xuất ĐÃ ĐẦY ({dockSnapshot.outboundTotalSlots}/{dockSnapshot.outboundTotalSlots} ô) — Gọi xe xuất bến để giải phóng ô trống!
            </div>
          )}
          <RtvQueueBanner queue={rtvQueueSnapshot} />
          {manualControlMode && inboundOverflowCount > 0 && (
            <button
              type="button"
              onClick={() => setOverflowModalOpen((v) => !v)}
              className="bg-sky-600 hover:bg-sky-700 text-white text-[10px] font-black px-2.5 py-1.5 rounded-lg shadow-md border border-sky-700 max-w-xs cursor-pointer transition text-left"
              title="Click 1 lần để xem danh sách mặt hàng đang chờ ở Đệm chờ nạp Bãi Nhập"
            >
              📦 Đệm chờ nạp Bãi Nhập: +{inboundOverflowCount} thùng (Click xem DS • NV bốc xếp nạp từng thùng)
            </button>
          )}
          {manualControlMode && waitingBeltQcCount > 0 && !beltKcsModal && (
            <button
              type="button"
              onClick={() => internalRefs.current?.openNextBeltKcsBox?.()}
              className="bg-indigo-600 hover:bg-indigo-700 text-white text-[10px] font-black px-2.5 py-1.5 rounded-lg shadow-md border border-indigo-700 cursor-pointer transition animate-pulse"
            >
              🔍 Chờ KCS Băng tải ({waitingBeltQcCount} thùng) — Click để mở 4 cánh & đóng gói
            </button>
          )}
          {manualControlMode && returnsZoneItems.length > 0 && !returnsModalOpen && (
            <button
              type="button"
              onClick={() => {
                setReturnsModalError('');
                setReturnsModalOpen(true);
              }}
              className="bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-black px-2.5 py-1.5 rounded-lg shadow-md border border-rose-700 cursor-pointer transition"
            >
              ↩ Khu Trả Hàng Lỗi ({returnsZoneItems.reduce((s, it) => s + it.qty, 0)} thùng) — Click để chọn NCC trả hàng
            </button>
          )}
        </div>
      )}

      {manualControlMode && activePickOrderId && !highlightedInboundProduct && !manualQcModal && (() => {
        const activeOrd = (backendOrders || []).find((o: any) => o.id === activePickOrderId);
        if (!activeOrd) return null;
        const ordItems = activeOrd.items || [];
        const allPicked =
          ordItems.length > 0 &&
          ordItems.every((it: any) => Number(it.pickedQty || 0) >= Number(it.requiredQty || 0));
        return (
          <div className="absolute top-3 left-1/2 -translate-x-1/2 z-30 max-w-[92vw] sm:max-w-xl bg-white/95 backdrop-blur-md border-2 border-emerald-500 text-slate-800 rounded-2xl px-3.5 py-2 shadow-xl flex items-center gap-2.5 text-xs">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-emerald-200 shrink-0 animate-pulse" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="font-black text-emerald-900 text-[11px]">
                  📋 Phiếu Lấy Hàng: #{activeOrd.code}
                </span>
                {activeOrd.priority === 'URGENT' && (
                  <span className="px-1.5 py-0.2 rounded bg-rose-100 text-rose-700 border border-rose-200 font-black text-[9px]">
                    GẤP
                  </span>
                )}
                {activeOrd.priority === 'VIP' && (
                  <span className="px-1.5 py-0.2 rounded bg-purple-100 text-purple-800 border border-purple-200 font-black text-[9px]">
                    VIP
                  </span>
                )}
                <span className="text-[10px] text-slate-500 font-semibold truncate">
                  • {activeOrd.customerName || activeOrd.deliveryZone} (Hạn P.{activeOrd.deadlineSimulationMinute})
                </span>
              </div>
              <div className="flex items-center gap-1.5 flex-wrap mt-1">
                {ordItems.map((it: any, idx: number) => {
                  const p = Number(it.pickedQty || 0);
                  const r = Number(it.requiredQty || 1);
                  const done = p >= r;
                  return (
                    <span
                      key={idx}
                      className={`px-1.5 py-0.5 rounded-md font-mono font-bold text-[10px] border ${done
                          ? 'bg-emerald-50 border-emerald-300 text-emerald-700 line-through'
                          : 'bg-amber-50 border-amber-300 text-amber-900'
                        }`}
                    >
                      {it.skuCode}: {p}/{r} {done ? '✓' : 'thùng'}
                    </span>
                  );
                })}
                {allPicked && (
                  <span className="text-[10px] font-black text-emerald-700">
                    🎉 Đã lấy đủ đơn!
                  </span>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => onSelectActivePickOrder?.(null)}
              className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-rose-50 hover:text-rose-700 border border-slate-200 text-slate-600 font-bold text-[10px] shrink-0 cursor-pointer"
            >
              ✕ Đóng phiếu
            </button>
          </div>
        );
      })()}

      {highlightedInboundProduct && !manualQcModal && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-30 max-w-[92vw] sm:max-w-lg bg-yellow-100/95 backdrop-blur-md border-2 border-yellow-400 text-yellow-950 rounded-2xl px-3.5 py-2 shadow-xl flex items-center gap-2.5 text-xs">
          <span className="w-2.5 h-2.5 rounded-full bg-yellow-500 ring-2 ring-yellow-300 shrink-0 animate-pulse" />
          <div className="min-w-0 flex-1">
            <div className="font-black text-yellow-950 truncate">
              📦 {highlightedInboundProduct.skuName}{' '}
              <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-yellow-300/80 text-yellow-950 ml-1">
                {highlightedInboundProduct.skuCode}
              </span>
            </div>
            <div className="text-[10px] font-bold text-yellow-800 truncate">
              Đang đánh dấu vàng toàn bộ {highlightedInboundProduct.count} thùng cùng loại trên Bãi Nhập:{' '}
              <span className="font-mono">{highlightedInboundProduct.slots.join(', ')}</span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => internalRefs.current?.highlightInboundSku3D?.(null)}
            className="px-2 py-1 rounded-lg bg-white hover:bg-yellow-50 border border-yellow-400 text-yellow-900 font-bold text-[10px] shrink-0 cursor-pointer"
          >
            ✕ Bỏ chọn
          </button>
        </div>
      )}

      {overflowModalOpen && (
        <div className="absolute right-3 top-28 z-40 w-[calc(100vw-1.5rem)] sm:w-[370px] max-h-[68vh] bg-white/95 backdrop-blur-md border-2 border-sky-300 text-slate-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden text-xs">
          <div className="px-3.5 py-2.5 bg-sky-50 border-b border-sky-200 flex items-center justify-between gap-2 shrink-0">
            <div>
              <div className="font-black text-sky-900 text-xs flex items-center gap-1.5">
                <span>📦 Đệm Chờ Nạp Bãi Nhập</span>
                <span className="px-1.5 py-0.5 rounded-full bg-sky-600 text-white font-mono text-[10px]">
                  {inboundOverflowCount} thùng
                </span>
              </div>
              <div className="text-[10px] text-sky-700 mt-0.5">
                NV Bốc xếp Nhập sẽ bê từng thùng (1 thùng/lượt) vào ô trống Bãi Nhập ở trạng thái <strong>Chưa KCS</strong>.
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOverflowModalOpen(false)}
              className="w-6 h-6 rounded-lg bg-white hover:bg-slate-100 border border-sky-200 text-slate-500 font-bold text-[11px] flex items-center justify-center shrink-0 cursor-pointer"
            >
              ✕
            </button>
          </div>
          <div className="p-2.5 space-y-2 overflow-y-auto flex-1">
            {overflowItemsSnapshot.length === 0 ? (
              <div className="p-4 text-center rounded-xl bg-slate-50 border border-slate-200 text-slate-500 text-[11px]">
                🎉 Đệm chờ nạp Bãi Nhập hiện đã trống! Tất cả hàng đã được NV Bốc xếp Nhập đưa vào Bãi Tập Kết.
              </div>
            ) : (
              overflowItemsSnapshot.map((ov) => {
                const daysLeft = Math.max(1, Math.round((ov.expMs - Date.now()) / 86400000));
                return (
                  <div
                    key={ov.skuCode}
                    className="p-2.5 rounded-xl bg-sky-50/50 border border-sky-200 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="px-1.5 py-0.5 rounded bg-sky-600 text-white font-mono font-bold text-[10px]">
                          {ov.skuCode}
                        </span>
                        <span className="px-1 py-0.5 rounded bg-white border border-slate-200 text-slate-600 font-bold text-[9px]">
                          Nhóm {ov.category}
                        </span>
                        <span className="text-[9px] text-slate-400">HSD {daysLeft}n</span>
                      </div>
                      <div className="font-bold text-slate-800 text-[11px] mt-0.5 truncate">{ov.skuName}</div>
                      {ov.carryingCount > 0 && (
                        <div className="text-[10px] font-bold text-indigo-700 mt-0.5">
                          🏃 NV Bốc xếp đang bê {ov.carryingCount} thùng vào Bãi Nhập...
                        </div>
                      )}
                    </div>
                    <span className="px-2 py-1 rounded-lg bg-white border border-sky-300 font-mono font-black text-sky-800 text-xs shrink-0">
                      {ov.count} thùng
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      <BeltKcsWorkbenchModal
        modal={beltKcsModal}
        onCutWrap={() => internalRefs.current?.beltKcsAction?.('CUT_WRAP')}
        onOpenFlap={(dir) => internalRefs.current?.beltKcsAction?.('OPEN_FLAP', dir)}
        onProceedToClose={() => internalRefs.current?.beltKcsAction?.('PROCEED_CLOSE')}
        onCloseFlap={(dir) => internalRefs.current?.beltKcsAction?.('CLOSE_FLAP', dir)}
        onApplyTape={() => internalRefs.current?.beltKcsAction?.('APPLY_TAPE')}
        onApplyLabel={() => internalRefs.current?.beltKcsAction?.('APPLY_LABEL')}
        onSelectSlot={(slotCode) => internalRefs.current?.beltKcsAction?.('SELECT_SLOT', undefined, slotCode)}
        onToggleHandoverVerified={() => internalRefs.current?.beltKcsAction?.('TOGGLE_HANDOVER')}
        onComplete={() => internalRefs.current?.beltKcsAction?.('COMPLETE')}
        onReportDefect={() => internalRefs.current?.beltKcsAction?.('DEFECT')}
        onClose={() => internalRefs.current?.beltKcsAction?.('CLOSE')}
      />

      {beltDefects.length > 0 && (
        <div className="absolute right-3 bottom-16 z-30 w-[calc(100vw-1.5rem)] sm:w-[400px] bg-white/95 backdrop-blur-md border-2 border-rose-300 text-slate-800 rounded-2xl shadow-2xl overflow-hidden text-xs">
          <div className="px-3.5 py-2.5 bg-rose-50 border-b border-rose-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-base">⚠️</span>
              <div>
                <div className="font-black text-rose-800 text-xs">
                  Khu Cách Ly Hàng Lỗi KCS ({beltDefects.length} kiện)
                </div>
                <div className="text-[10px] text-rose-600">
                  Quyết định hướng xử lý để đơn hàng tiếp tục hoặc hoàn kho
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setBeltDefectPanelCollapsed((v) => !v)}
              className="px-2 py-0.5 rounded-lg bg-white border border-rose-200 text-rose-700 font-bold text-[10px] cursor-pointer"
            >
              {beltDefectPanelCollapsed ? 'Mở' : 'Thu gọn'}
            </button>
          </div>
          {!beltDefectPanelCollapsed && (
            <div className="p-3 space-y-2.5 max-h-64 overflow-y-auto">
              {beltDefects.map((def) => {
                const isBusy = beltDefectBusyId === def.id;
                const handleResolveDefect = async (action: 'REPACK' | 'RETURN_TO_SHELF' | 'DISCARD') => {
                  setBeltDefectBusyId(def.id);
                  try {
                    if (onResolveBeltDefectRef.current) {
                      await onResolveBeltDefectRef.current(def.skuCode, action, def.rackCode || undefined);
                    }
                    internalRefs.current?.resolveBeltDefect3D?.(def.id, action);
                  } finally {
                    setBeltDefectBusyId('');
                  }
                };
                return (
                  <div key={def.id} className="p-2.5 rounded-xl bg-rose-50/50 border border-rose-200 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="px-1.5 py-0.5 rounded bg-rose-600 text-white font-mono font-bold text-[10px]">
                            {def.skuCode}
                          </span>
                          {def.orderCode && (
                            <span className="font-mono font-bold text-indigo-700 text-[10px]">
                              #{def.orderCode}
                            </span>
                          )}
                          {def.rackCode && (
                            <span className="text-[10px] text-slate-500 font-semibold">
                              Từ {def.rackCode}
                            </span>
                          )}
                        </div>
                        <div className="font-bold text-slate-800 mt-0.5">{def.skuName}</div>
                        <div className="text-[10px] text-rose-700">{def.reason}</div>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleResolveDefect('REPACK')}
                        className="py-1.5 px-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-[10px] cursor-pointer transition"
                        title="NV Đóng gói bọc lại thùng ngay tại Khu 2 (chi phí 30.000đ) và chuyển sang Bàn Giao"
                      >
                        🔧 Bọc lại (-30k)
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleResolveDefect('RETURN_TO_SHELF')}
                        className="py-1.5 px-2 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-300 disabled:opacity-50 text-amber-800 font-bold text-[10px] cursor-pointer transition"
                        title="Trả kiện lỗi về Kho Khu 1 để kiểm kê lại tồn kho (0đ)"
                      >
                        ↩ Hoàn về Kho K1
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleResolveDefect('DISCARD')}
                        className="py-1.5 px-2 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-bold text-[10px] cursor-pointer transition"
                        title="Hủy bỏ kiện hỏng (-50.000đ) và tự động điều AMR lấy bù kiện chuẩn từ kệ"
                      >
                        🗑️ Hủy & Lấy bù
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {(() => {
        const groupedInbound: {
          skuCode: string;
          skuName: string;
          category: 'A' | 'B' | 'C';
          totalQty: number;
          passedOnPadCount: number;
          pendingOnPadCount: number;
          failedOnPadCount: number;
          inOverflowCount: number;
          onPadTotalCount: number;
          expMs: number;
          qcStatus: 'PENDING_QC' | 'PASSED_QC' | 'FAILED_QC';
          defectQty: number;
        }[] = [];
        const bySku = new Map<string, (typeof groupedInbound)[number]>();

        const rawInbound =
          manualControlMode && (backendInventory || []).length > 0
            ? (backendInventory || [])
              .filter((inv: any) => !inv.locationId && Number(inv.actualQty || 0) > 0)
              .map((inv: any) => ({
                skuCode: String(inv.skuCode),
                skuName: String(inv.skuName || inv.skuCode),
                rawCat: String(inv.category || 'B').toUpperCase(),
                qty: Number(inv.actualQty || 0),
                expMs: inv.expirationDate ? new Date(inv.expirationDate).getTime() : Date.now() + 30 * 86400000,
                qcStatus: (inv.inboundQcStatus || 'PENDING_QC') as 'PENDING_QC' | 'PASSED_QC' | 'FAILED_QC',
                defectQty: Number(inv.inboundDefectQty || 0),
              }))
            : (configuredSkus || []).map((s: any) => ({
              skuCode: String(s.skuCode || s.code),
              skuName: String(s.skuName || s.name || s.skuCode || s.code),
              rawCat: String(s.category || 'B').toUpperCase(),
              qty: Number(s.initialQty || s.initialStock || s.quantity || 10),
              expMs: Date.now() + Number(s.expirationDays || 30) * 86400000,
              qcStatus: 'PASSED_QC' as const,
              defectQty: 0,
            }));

        rawInbound.forEach((it) => {
          const cat: 'A' | 'B' | 'C' = it.rawCat.includes('A') ? 'A' : it.rawCat.includes('C') ? 'C' : 'B';
          const padSt = padSkuStats[it.skuCode];
          const existing = bySku.get(it.skuCode);
          if (existing) {
            existing.totalQty += it.qty;
            if (it.qcStatus === 'FAILED_QC') existing.qcStatus = 'FAILED_QC';
            else if (it.qcStatus === 'PENDING_QC' && existing.qcStatus !== 'FAILED_QC') existing.qcStatus = 'PENDING_QC';
            existing.defectQty += it.defectQty;
          } else {
            const passedOnPad = manualControlMode ? (padSt?.onPadPassed ?? 0) : (padSt?.onPadTotal ?? it.qty);
            const pendingOnPad = manualControlMode ? (padSt?.onPadPending ?? 0) : 0;
            const failedOnPad = manualControlMode ? (padSt?.onPadFailed ?? 0) : 0;
            const inOv = padSt?.inOverflow ?? 0;
            const onPadTotal = padSt?.onPadTotal ?? 0;
            const derivedStatus: 'PENDING_QC' | 'PASSED_QC' | 'FAILED_QC' =
              failedOnPad > 0 || it.qcStatus === 'FAILED_QC'
                ? 'FAILED_QC'
                : passedOnPad > 0
                  ? 'PASSED_QC'
                  : 'PENDING_QC';
            const entry = {
              skuCode: it.skuCode,
              skuName: it.skuName,
              category: cat,
              totalQty: it.qty,
              passedOnPadCount: passedOnPad,
              pendingOnPadCount: pendingOnPad,
              failedOnPadCount: failedOnPad,
              inOverflowCount: inOv,
              onPadTotalCount: onPadTotal,
              expMs: it.expMs,
              qcStatus: derivedStatus,
              defectQty: Math.max(it.defectQty, failedOnPad),
            };
            bySku.set(it.skuCode, entry);
            groupedInbound.push(entry);
          }
        });

        const pendingQcItems = groupedInbound.filter((g) => g.pendingOnPadCount > 0 || g.qcStatus === 'PENDING_QC');
        const passedQcItems = groupedInbound.filter((g) => g.passedOnPadCount > 0);
        const failedQcItems = groupedInbound.filter((g) => g.failedOnPadCount > 0 || g.qcStatus === 'FAILED_QC');

        const filteredInbound = groupedInbound.filter((item) => {
          if (inboundCategoryFilter !== 'ALL' && item.category !== inboundCategoryFilter) return false;
          if (inboundQcFilter === 'PASSED_QC' && item.passedOnPadCount <= 0) return false;
          if (inboundQcFilter === 'PENDING_QC' && item.pendingOnPadCount <= 0 && item.qcStatus !== 'PENDING_QC') return false;
          if (inboundQcFilter === 'FAILED_QC' && item.failedOnPadCount <= 0 && item.qcStatus !== 'FAILED_QC') return false;
          if (inboundSearch.trim()) {
            const q = inboundSearch.trim().toLowerCase();
            if (!item.skuCode.toLowerCase().includes(q) && !item.skuName.toLowerCase().includes(q)) return false;
          }
          return true;
        });

        const selectedEntries = groupedInbound
          .filter((item) => item.passedOnPadCount > 0 && Number(selectedInboundMap[item.skuCode] || 0) > 0)
          .map((item) => ({
            ...item,
            selectedQty: Math.min(item.passedOnPadCount, Math.max(1, Number(selectedInboundMap[item.skuCode] || 1))),
          }));

        const availableRacks = internalRefs.current?.getAvailableRacksSnapshot?.() || [];
        const racksWithEmpty = availableRacks.filter((rk) => rk.emptyTiers.length > 0);

        const rowGroupsMap = new Map<
          number,
          {
            rowIndex: number;
            rowCode: string;
            bays: { code: string; colIndex: number; emptyTiers: number[]; totalTiers: number }[];
            totalEmpty: number;
            totalSlots: number;
          }
        >();
        availableRacks.forEach((rk) => {
          const totalT = rk.totalTiers || 3;
          const colNum = Number(rk.code.split('-C')[1] || 1);
          const cur = rowGroupsMap.get(rk.rowIndex);
          if (cur) {
            cur.bays.push({ code: rk.code, colIndex: colNum, emptyTiers: rk.emptyTiers, totalTiers: totalT });
            cur.totalEmpty += rk.emptyTiers.length;
            cur.totalSlots += totalT;
          } else {
            rowGroupsMap.set(rk.rowIndex, {
              rowIndex: rk.rowIndex,
              rowCode: `Dãy R${String(rk.rowIndex).padStart(2, '0')}`,
              bays: [{ code: rk.code, colIndex: colNum, emptyTiers: rk.emptyTiers, totalTiers: totalT }],
              totalEmpty: rk.emptyTiers.length,
              totalSlots: totalT,
            });
          }
        });
        const rowGroups = Array.from(rowGroupsMap.values()).sort((a, b) => a.rowIndex - b.rowIndex);

        const buildPlannedAssignments = (overrideTargets?: { rackCode: string; tier: number }[]) => {
          const targets = overrideTargets && overrideTargets.length > 0 ? overrideTargets : stagedRackTargets;
          if (selectedEntries.length === 0 || targets.length === 0) return [];
          const result: { rackCode: string; tier: number; skuCode: string; skuName: string; qty: number; exp?: number }[] = [];

          const individualCartons: { skuCode: string; skuName: string; exp?: number }[] = [];
          selectedEntries.forEach((entry) => {
            const count = Math.max(1, Math.floor(entry.selectedQty));
            for (let k = 0; k < count; k++) {
              individualCartons.push({
                skuCode: entry.skuCode,
                skuName: entry.skuName,
                exp: entry.expMs,
              });
            }
          });

          const uniqueTargets: { rackCode: string; tier: number }[] = [];
          targets.forEach((t) => {
            if (!uniqueTargets.some((u) => u.rackCode === t.rackCode && u.tier === t.tier)) {
              uniqueTargets.push(t);
            }
          });

          const pairCount = Math.min(individualCartons.length, uniqueTargets.length);
          for (let i = 0; i < pairCount; i++) {
            result.push({
              rackCode: uniqueTargets[i].rackCode,
              tier: uniqueTargets[i].tier,
              skuCode: individualCartons[i].skuCode,
              skuName: individualCartons[i].skuName,
              qty: 1,
              exp: individualCartons[i].exp,
            });
          }
          return result;
        };

        const plannedAssignments = buildPlannedAssignments();
        const totalSelectedBoxes = selectedEntries.reduce((s, e) => s + e.selectedQty, 0);
        const uniqueStagedRackCount = new Set(stagedRackTargets.map((t) => `${t.rackCode}-T${t.tier}`)).size;
        const isExactRackSlotMatch =
          totalSelectedBoxes > 0 &&
          uniqueStagedRackCount === totalSelectedBoxes &&
          plannedAssignments.length === totalSelectedBoxes;

        const handleApplyPutaway = async (overrideTargets?: { rackCode: string; tier: number }[]) => {
          const toRun = buildPlannedAssignments(overrideTargets);
          if (toRun.length === 0 || (!overrideTargets && !isExactRackSlotMatch)) return;
          setApplyingPutaway(true);
          try {
            await internalRefs.current?.executeBatchPutaway?.(toRun);
            setSelectedInboundMap({});
            setStagedRackTargets([]);
          } finally {
            setApplyingPutaway(false);
          }
        };

        const handleRunInboundQc = async (
          skuCodes?: string[],
          manualOutcome?: {
            status: 'PASSED_QC' | 'FAILED_QC';
            defectQty?: number;
            countedQty?: number;
            rfidVerified?: boolean;
            reason?: string;
          }
        ) => {
          setInboundQcBusy(true);
          try {
            if (manualOutcome?.status === 'FAILED_QC' && skuCodes && skuCodes.length > 0) {
              internalRefs.current?.markInboundDefectBox3D?.(skuCodes[0], manualOutcome.defectQty || 1);
            } else {
              internalRefs.current?.markOnPadBoxesQcPassed3D?.(skuCodes);
            }
            internalRefs.current?.runInboundQcAnim?.(skuCodes);
            if (onInspectInboundQcRef.current) {
              await onInspectInboundQcRef.current(skuCodes, manualOutcome);
            }
          } finally {
            setInboundQcBusy(false);
          }
        };

        const openManualQcWorkbench = (item: {
          skuCode: string;
          skuName: string;
          category: 'A' | 'B' | 'C';
          totalQty: number;
          pendingOnPadCount?: number;
          expMs: number;
          defectQty: number;
        }) => {
          if (qcPhaseTimerRef.current) {
            window.clearTimeout(qcPhaseTimerRef.current);
            qcPhaseTimerRef.current = null;
          }
          const onPadInspectQty = Math.max(1, item.pendingOnPadCount || item.totalQty);
          const epcSuffix = item.skuCode.replace(/[^A-Z0-9]/gi, '').toUpperCase().slice(0, 8);
          setManualQcModal({
            skuCode: item.skuCode,
            skuName: item.skuName,
            category: item.category,
            expectedQty: onPadInspectQty,
            expMs: item.expMs,
            boxOpened: false,
            countedQty: onPadInspectQty,
            detectedDefectQty: item.defectQty > 0 ? item.defectQty : 0,
            rfidScanning: false,
            rfidScanned: false,
            scannedEpc: `EPC-96B-${epcSuffix}-${String(onPadInspectQty).padStart(2, '0')}LOT`,
            scannedSku: item.skuCode,
            scannedName: item.skuName,
            scannedQty: onPadInspectQty,
            cinePhase: 'INFO',
          });
          internalRefs.current?.setInboundQcManualView?.(item.skuCode, 'INFO');
        };

        const handleResolveInboundDefect = async (
          skuCode: string,
          action: 'RETURN_SUPPLIER' | 'REWORK' | 'SCRAP',
          defectQty?: number
        ) => {
          setInboundQcBusy(true);
          try {
            internalRefs.current?.resolveInboundDefect3D?.(skuCode, action, defectQty || 1);
            if (onResolveInboundQcDefectRef.current) {
              await onResolveInboundQcDefectRef.current(skuCode, action, defectQty);
            }
          } finally {
            setInboundQcBusy(false);
          }
        };

        const shouldShowRackSideBox = selectedEntries.length > 0 || showRackPickerBox || stagedRackTargets.length > 0;
        const activeRowGroup =
          rowGroups.find((rg) => rg.rowIndex === activeRackRowTab) || rowGroups[0] || null;

        return (
          <>
            {manualQcModal ? (() => {
              const isSkuMatched = manualQcModal.scannedSku === manualQcModal.skuCode;
              const isQtyMatched = manualQcModal.countedQty === manualQcModal.expectedQty;
              const hasDefect = manualQcModal.detectedDefectQty > 0;
              const daysLeft = Math.max(1, Math.round((manualQcModal.expMs - Date.now()) / 86400000));
              const sampleBoxCount = Math.min(6, Math.max(1, manualQcModal.expectedQty));
              const phase = manualQcModal.cinePhase || 'INFO';

              const clearPhaseTimer = () => {
                if (qcPhaseTimerRef.current) {
                  window.clearTimeout(qcPhaseTimerRef.current);
                  qcPhaseTimerRef.current = null;
                }
              };

              const closeManualQc = () => {
                clearPhaseTimer();
                internalRefs.current?.setInboundQcManualView?.(null, 'CLOSE');
                setManualQcModal(null);
              };

              const startOpenBox3D = () => {
                clearPhaseTimer();
                setManualQcModal((prev) =>
                  prev ? { ...prev, boxOpened: true, cinePhase: 'OPENING_BOX' } : null
                );
                internalRefs.current?.setInboundQcManualView?.(manualQcModal.skuCode, 'OPEN_BOX');
                qcPhaseTimerRef.current = window.setTimeout(() => {
                  setManualQcModal((prev) =>
                    prev ? { ...prev, boxOpened: true, cinePhase: 'INSPECT_OPENED' } : null
                  );
                }, 1850);
              };

              const startRfidScan3D = () => {
                clearPhaseTimer();
                setManualQcModal((prev) =>
                  prev
                    ? {
                      ...prev,
                      boxOpened: true,
                      rfidScanning: true,
                      rfidScanned: false,
                      cinePhase: 'SCANNING_RFID',
                    }
                    : null
                );
                internalRefs.current?.setInboundQcManualView?.(manualQcModal.skuCode, 'SCAN_RFID');
                qcPhaseTimerRef.current = window.setTimeout(() => {
                  setManualQcModal((prev) =>
                    prev
                      ? {
                        ...prev,
                        rfidScanning: false,
                        rfidScanned: true,
                        cinePhase: 'SCAN_RESULT',
                      }
                      : null
                  );
                }, 2200);
              };

              if (phase === 'OPENING_BOX' || phase === 'SCANNING_RFID') {
                return (
                  <div className="absolute top-14 left-1/2 -translate-x-1/2 z-40 bg-white/95 backdrop-blur-md border border-indigo-200 text-slate-800 rounded-full px-4 py-2 shadow-xl flex items-center gap-2.5 text-xs">
                    <span className="w-2.5 h-2.5 rounded-full bg-indigo-600 animate-ping shrink-0" />
                    <span className="font-bold text-slate-800">
                      {phase === 'OPENING_BOX'
                        ? `📂 Đang chuyển góc camera & mở nắp thùng ${manualQcModal.skuCode} để kiểm tra thực tế...`
                        : `📡 NV KCS đang cầm máy RFID quét mã vạch & chip EPC trên thùng ${manualQcModal.skuCode}...`}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        clearPhaseTimer();
                        setManualQcModal((prev) =>
                          prev
                            ? {
                              ...prev,
                              boxOpened: true,
                              rfidScanning: false,
                              rfidScanned: phase === 'SCANNING_RFID' ? true : prev.rfidScanned,
                              cinePhase: phase === 'OPENING_BOX' ? 'INSPECT_OPENED' : 'SCAN_RESULT',
                            }
                            : null
                        );
                      }}
                      className="px-2 py-0.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold text-[10px] cursor-pointer shrink-0"
                    >
                      Bỏ qua chờ
                    </button>
                  </div>
                );
              }

              return (
                <div className="absolute right-3 top-14 z-40 w-[calc(100vw-1.5rem)] sm:w-[375px] max-h-[calc(100vh-5.5rem)] bg-white/95 backdrop-blur-md border border-indigo-200 text-slate-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden text-xs">
                  <div className="px-3.5 py-2.5 bg-indigo-50/90 border-b border-indigo-100 flex items-center justify-between gap-1.5 shrink-0">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <button
                        type="button"
                        onClick={() => {
                          closeManualQc();
                          setInboundPanelOpen(true);
                        }}
                        className="px-2 py-0.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 font-bold text-[10px] cursor-pointer shrink-0"
                        title="Mở danh sách toàn bộ Bãi Tập Kết"
                      >
                        📋 DS Bãi
                      </button>
                      <span className="font-black text-xs text-indigo-900 truncate">
                        {phase === 'INFO'
                          ? `📦 Thùng Hàng Nhập: ${manualQcModal.skuCode}`
                          : phase === 'INSPECT_OPENED'
                            ? `📂 Kiểm Tra Trong Thùng: ${manualQcModal.skuCode}`
                            : `📡 Máy Quét RFID KCS: ${manualQcModal.skuCode}`}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={closeManualQc}
                      className="w-6 h-6 rounded-lg bg-white hover:bg-rose-50 text-slate-500 hover:text-rose-600 font-bold text-[11px] flex items-center justify-center cursor-pointer shrink-0"
                    >
                      ✕
                    </button>
                  </div>

                  {phase === 'INFO' && (
                    <div className="p-3.5 space-y-3 overflow-y-auto">
                      <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="px-2 py-0.5 rounded bg-indigo-600 text-white font-mono font-black text-[11px]">
                            {manualQcModal.skuCode}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-amber-100 border border-amber-300 text-amber-800 font-bold text-[10px]">
                            🟡 Chờ KCS Kiểm Định
                          </span>
                        </div>
                        <div className="font-black text-sm text-slate-900 mt-1">{manualQcModal.skuName}</div>
                        <div className="grid grid-cols-3 gap-1.5 pt-1.5 text-[10px]">
                          <div className="p-1.5 rounded-lg bg-white border border-slate-200">
                            <div className="text-slate-400">Số lượng lô</div>
                            <div className="font-black text-slate-800 text-xs">{manualQcModal.expectedQty} thùng</div>
                          </div>
                          <div className="p-1.5 rounded-lg bg-white border border-slate-200">
                            <div className="text-slate-400">Phân nhóm</div>
                            <div className="font-black text-indigo-700 text-xs">Nhóm {manualQcModal.category}</div>
                          </div>
                          <div className="p-1.5 rounded-lg bg-white border border-slate-200">
                            <div className="text-slate-400">Hạn dùng</div>
                            <div className="font-black text-emerald-700 text-xs">{daysLeft} ngày</div>
                          </div>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <div className="text-[11px] font-bold text-slate-700">
                          Chọn thao tác nghiệp vụ KCS thực tế trên mô hình 3D:
                        </div>
                        <button
                          type="button"
                          onClick={startRfidScan3D}
                          className="w-full py-2.5 px-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-black text-xs flex items-center justify-between cursor-pointer shadow-sm transition"
                        >
                          <span>📡 Cầm Máy RFID Quét Mã Vạch Trên Thùng (NPC Quét 3D)</span>
                          <span className="text-[10px] bg-teal-500 px-1.5 py-0.5 rounded">Chuẩn thực tế →</span>
                        </button>

                        <button
                          type="button"
                          onClick={startOpenBox3D}
                          className="w-full py-2 px-3 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-800 font-bold text-xs flex items-center justify-between cursor-pointer transition"
                        >
                          <span>📂 Mở Nắp Thùng Kiểm Tra Quy Cách Đóng Gói & Phiếu Lô</span>
                          <span className="text-[10px]">Mở 3D →</span>
                        </button>
                      </div>

                      <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-[10px] text-slate-500">
                        <span>Muốn duyệt nhanh không cần mở nắp?</span>
                        <button
                          type="button"
                          disabled={inboundQcBusy}
                          onClick={async () => {
                            const skuCode = manualQcModal.skuCode;
                            const padSt = padSkuStats[skuCode];
                            const expectedPassed = Math.max(
                              1,
                              (padSt?.onPadPassed || 0) + (padSt?.onPadPending || manualQcModal.expectedQty)
                            );
                            await handleRunInboundQc([skuCode], {
                              status: 'PASSED_QC',
                              defectQty: 0,
                              countedQty: manualQcModal.expectedQty,
                              rfidVerified: true,
                            });
                            closeManualQc();
                            setSelectedInboundMap((prev) => ({
                              ...prev,
                              [skuCode]: expectedPassed,
                            }));
                            setInboundPanelOpen(true);
                            setShowRackPickerBox(true);
                          }}
                          className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-emerald-50 text-emerald-700 font-bold cursor-pointer"
                        >
                          ⚡ Duyệt KCS nhanh
                        </button>
                      </div>
                    </div>
                  )}

                  {phase === 'INSPECT_OPENED' && (
                    <div className="p-3.5 space-y-3 overflow-y-auto">
                      <div className="p-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-black text-[11px] text-emerald-900">
                            ✅ Đang mở Thùng #{manualQcModal.boxIndexNum || 1} · Ô {manualQcModal.palletLabel || 'BN-01'}
                          </div>
                          <div className="text-[10px] text-emerald-700 truncate">
                            {manualQcModal.skuCode} — {manualQcModal.skuName}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={startOpenBox3D}
                          className="px-2 py-1 rounded-lg bg-white border border-emerald-300 text-emerald-800 font-bold text-[10px] shrink-0 cursor-pointer"
                          title="Xem lại cảnh mở nắp thùng"
                        >
                          🎥 Xem lại
                        </button>
                      </div>

                      <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-bold text-slate-800">
                            Kiểm tra ngoại quan riêng Thùng #{manualQcModal.boxIndexNum || 1}:
                          </span>
                          <span className="text-[10px] text-slate-500">Click để đánh dấu lỗi (nếu có)</span>
                        </div>

                        <div className="space-y-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setManualQcModal((prev) => {
                                if (!prev) return null;
                                const nextShellOk = prev.shellOk === false;
                                const nextInnerOk = prev.innerOk !== false;
                                const hasIssue = !nextShellOk || !nextInnerOk;
                                return {
                                  ...prev,
                                  shellOk: nextShellOk,
                                  detectedDefectQty: hasIssue ? Math.max(1, prev.detectedDefectQty) : 0,
                                };
                              })
                            }
                            className={`w-full p-2 rounded-xl border flex items-center justify-between text-left transition cursor-pointer ${manualQcModal.shellOk === false
                                ? 'bg-rose-50 border-rose-400 text-rose-800'
                                : 'bg-white border-emerald-300 text-slate-800 hover:border-indigo-300'
                              }`}
                          >
                            <div>
                              <div className="font-bold text-[11px]">1. Vỏ thùng & Băng keo niêm phong</div>
                              <div className="text-[10px] text-slate-500">
                                {manualQcModal.shellOk === false
                                  ? 'Phát hiện vỏ thùng móp méo / rách niêm phong'
                                  : 'Vỏ thùng khô ráo, nguyên đai, không móp góc'}
                              </div>
                            </div>
                            <span className="font-black text-[10px] shrink-0">
                              {manualQcModal.shellOk === false ? '⚠️ Lỗi' : '✓ Đạt'}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              setManualQcModal((prev) => {
                                if (!prev) return null;
                                const nextInnerOk = prev.innerOk === false;
                                const nextShellOk = prev.shellOk !== false;
                                const hasIssue = !nextShellOk || !nextInnerOk;
                                return {
                                  ...prev,
                                  innerOk: nextInnerOk,
                                  detectedDefectQty: hasIssue ? Math.max(1, prev.detectedDefectQty) : 0,
                                };
                              })
                            }
                            className={`w-full p-2 rounded-xl border flex items-center justify-between text-left transition cursor-pointer ${manualQcModal.innerOk === false
                                ? 'bg-rose-50 border-rose-400 text-rose-800'
                                : 'bg-white border-emerald-300 text-slate-800 hover:border-indigo-300'
                              }`}
                          >
                            <div>
                              <div className="font-bold text-[11px]">2. Lớp xốp chống sốc & Quy cách bên trong</div>
                              <div className="text-[10px] text-slate-500">
                                {manualQcModal.innerOk === false
                                  ? 'Hàng bên trong xô lệch / hư hại quy cách'
                                  : 'Đủ lớp xốp bảo vệ, hộp con & Phiếu đóng gói (Packing Slip)'}
                              </div>
                            </div>
                            <span className="font-black text-[10px] shrink-0">
                              {manualQcModal.innerOk === false ? '⚠️ Lỗi' : '✓ Đạt'}
                            </span>
                          </button>

                          {(manualQcModal.shellOk === false || manualQcModal.innerOk === false) && (
                            <div className="p-2 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-between gap-2">
                              <span className="text-[10px] font-bold text-rose-800">
                                🔴 Số thùng phát hiện lỗi trong lô:
                              </span>
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setManualQcModal((prev) =>
                                      prev
                                        ? { ...prev, detectedDefectQty: Math.max(1, prev.detectedDefectQty - 1) }
                                        : null
                                    )
                                  }
                                  className="w-6 h-6 rounded bg-white border border-rose-300 text-rose-700 font-black cursor-pointer"
                                >
                                  -
                                </button>
                                <span className="w-7 text-center font-black text-rose-700 text-xs">
                                  {Math.max(1, manualQcModal.detectedDefectQty)}
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setManualQcModal((prev) =>
                                      prev
                                        ? {
                                          ...prev,
                                          detectedDefectQty: Math.min(prev.expectedQty, Math.max(1, prev.detectedDefectQty) + 1),
                                        }
                                        : null
                                    )
                                  }
                                  className="w-6 h-6 rounded bg-white border border-rose-300 text-rose-700 font-black cursor-pointer"
                                >
                                  +
                                </button>
                              </div>
                            </div>
                          )}
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200 text-[11px]">
                          <span className="text-slate-700 font-bold">
                            Xác nhận tổng SL lô trên bãi (Phiếu giao: {manualQcModal.expectedQty} thùng):
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                setManualQcModal((prev) =>
                                  prev ? { ...prev, countedQty: Math.max(0, prev.countedQty - 1) } : null
                                )
                              }
                              className="w-6 h-6 rounded-lg bg-white border border-slate-300 font-black cursor-pointer"
                            >
                              −
                            </button>
                            <input
                              type="number"
                              min={0}
                              value={manualQcModal.countedQty}
                              onChange={(e) =>
                                setManualQcModal((prev) =>
                                  prev ? { ...prev, countedQty: Math.max(0, Number(e.target.value) || 0) } : null
                                )
                              }
                              className="w-12 text-center py-0.5 rounded-lg bg-white border border-indigo-300 font-mono font-black text-xs"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setManualQcModal((prev) =>
                                  prev ? { ...prev, countedQty: prev.countedQty + 1 } : null
                                )
                              }
                              className="w-6 h-6 rounded-lg bg-white border border-slate-300 font-black cursor-pointer"
                            >
                              +
                            </button>
                          </div>
                        </div>
                      </div>

                      {hasDefect ? (() => {
                        const defectCount = Math.max(1, Math.min(manualQcModal.expectedQty, manualQcModal.detectedDefectQty));
                        const goodRemaining = Math.max(0, manualQcModal.expectedQty - defectCount);
                        const recommendRework = manualQcModal.shellOk === false && manualQcModal.innerOk !== false;
                        const recommendRtv = !recommendRework;
                        const reworkCost = defectCount * 25000;
                        const scrapCost = defectCount * 15000;

                        const executeStep1Defect = async (action: 'RETURN_SUPPLIER' | 'REWORK' | 'SCRAP') => {
                          const targetSku = manualQcModal.skuCode;
                          await handleResolveInboundDefect(targetSku, action, defectCount);
                          closeManualQc();
                          const nextGoodQty = action === 'REWORK' ? manualQcModal.expectedQty : goodRemaining;
                          if (nextGoodQty > 0) {
                            setSelectedInboundMap((prev) => ({
                              ...prev,
                              [targetSku]: nextGoodQty,
                            }));
                            setShowRackPickerBox(true);
                          }
                          setInboundPanelOpen(true);
                        };

                        return (
                          <div className="space-y-2">
                            <div className="p-2.5 rounded-xl bg-rose-50/90 border border-rose-200 space-y-1.5">
                              <div className="font-black text-[11px] text-rose-800">
                                🔴 Phát hiện lỗi ngay khi mở thùng ({defectCount} lỗi · {goodRemaining} đạt) — Xử lý ngay:
                              </div>
                              <button
                                type="button"
                                disabled={inboundQcBusy}
                                onClick={() => executeStep1Defect('RETURN_SUPPLIER')}
                                className={`w-full p-2 rounded-xl border text-left transition cursor-pointer disabled:opacity-40 ${recommendRtv
                                    ? 'bg-rose-600 hover:bg-rose-700 border-rose-700 text-white shadow-sm'
                                    : 'bg-white hover:bg-rose-50 border-rose-300 text-rose-900'
                                  }`}
                              >
                                <div className="flex items-center justify-between gap-1">
                                  <span className="font-black text-[11px]">↩ 1. Trả lại NCC (RTV · Gọi xe NCC tới nhận)</span>
                                  {recommendRtv && (
                                    <span className="px-1.5 py-0.5 rounded bg-white/20 text-[9px] font-black">Gợi ý</span>
                                  )}
                                </div>
                                <div className={`text-[10px] mt-0.5 ${recommendRtv ? 'text-rose-100' : 'text-slate-500'}`}>
                                  Hoàn tiền 100% · Xe NCC lùi vào Dock, Bốc xếp đưa {defectCount} thùng lỗi lên xe
                                </div>
                              </button>
                              <button
                                type="button"
                                disabled={inboundQcBusy}
                                onClick={() => executeStep1Defect('REWORK')}
                                className={`w-full p-2 rounded-xl border text-left transition cursor-pointer disabled:opacity-40 ${recommendRework
                                    ? 'bg-amber-500 hover:bg-amber-600 border-amber-600 text-white shadow-sm'
                                    : 'bg-white hover:bg-amber-50 border-amber-300 text-amber-900'
                                  }`}
                              >
                                <div className="flex items-center justify-between gap-1">
                                  <span className="font-black text-[11px]">
                                    🔧 2. Gia cố / Bọc lại vỏ (-{reworkCost.toLocaleString()}đ)
                                  </span>
                                  {recommendRework && (
                                    <span className="px-1.5 py-0.5 rounded bg-white/20 text-[9px] font-black">Gợi ý</span>
                                  )}
                                </div>
                                <div className={`text-[10px] mt-0.5 ${recommendRework ? 'text-amber-50' : 'text-slate-500'}`}>
                                  Chỉ hỏng vỏ ngoài, ruột hàng còn tốt · Giữ đủ {manualQcModal.expectedQty} thùng xếp kệ
                                </div>
                              </button>
                              <button
                                type="button"
                                disabled={inboundQcBusy}
                                onClick={() => executeStep1Defect('SCRAP')}
                                className="w-full p-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-left transition cursor-pointer disabled:opacity-40"
                              >
                                <div className="font-black text-[11px]">
                                  🗑️ 3. Tiêu hủy hàng hỏng nặng (-{scrapCost.toLocaleString()}đ)
                                </div>
                                <div className="text-[10px] text-slate-500 mt-0.5">
                                  Chuyển {defectCount} thùng hỏng sang Khu Cách Ly tiêu hủy
                                </div>
                              </button>
                              <div className="flex items-center gap-1.5 pt-0.5">
                                <button
                                  type="button"
                                  disabled={inboundQcBusy}
                                  onClick={async () => {
                                    await handleRunInboundQc([manualQcModal.skuCode], {
                                      status: 'FAILED_QC',
                                      defectQty: defectCount,
                                      countedQty: manualQcModal.countedQty,
                                      rfidVerified: false,
                                      reason: `KCS phát hiện lỗi ngay khi mở thùng (${defectCount} thùng)`,
                                    });
                                    closeManualQc();
                                    setInboundPanelOpen(true);
                                  }}
                                  className="flex-1 py-1.5 px-2 rounded-lg bg-rose-100 hover:bg-rose-200 text-rose-800 font-bold text-[10px] cursor-pointer"
                                >
                                  🏷️ Gắn nhãn Lỗi để xử lý sau
                                </button>
                                <button
                                  type="button"
                                  onClick={startRfidScan3D}
                                  className="py-1.5 px-2 rounded-lg bg-teal-50 hover:bg-teal-100 border border-teal-200 text-teal-800 font-bold text-[10px] cursor-pointer"
                                >
                                  📡 Vẫn quét RFID →
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })() : (
                        <button
                          type="button"
                          onClick={startRfidScan3D}
                          className="w-full py-2.5 px-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-black text-xs flex items-center justify-between cursor-pointer shadow-sm transition"
                        >
                          <span>📡 Bước 2: Cầm Máy RFID Quét Mã Vạch Thùng Này</span>
                          <span className="text-[10px] bg-teal-500 px-1.5 py-0.5 rounded">Quét ngay →</span>
                        </button>
                      )}
                    </div>
                  )}

                  {phase === 'SCAN_RESULT' && (
                    <div className="p-3.5 space-y-3 overflow-y-auto">
                      <div className="rounded-xl border-2 border-teal-400 bg-teal-50/60 overflow-hidden shadow-sm">
                        <div className="px-3 py-1.5 bg-teal-600 text-white flex items-center justify-between text-[10px] font-black">
                          <span>📟 MÀN HÌNH MÁY QUÉT RFID CỦA NV KCS</span>
                          <span className="px-1.5 py-0.5 rounded bg-emerald-400 text-slate-950">BEEP! ĐÃ ĐỌC TAG</span>
                        </div>

                        <div className="p-3 space-y-2 bg-white">
                          <div className="px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between">
                            <div>
                              <div className="text-[9px] font-bold text-slate-400 uppercase">Mã EPC-96Bit / Barcode</div>
                              <div className="font-mono text-[11px] font-black text-slate-800">
                                {manualQcModal.scannedEpc}
                              </div>
                            </div>
                            <div className="flex items-center gap-0.5">
                              {[2, 1, 2, 1, 3, 1, 2, 1, 2, 1, 2].map((w, i) => (
                                <span
                                  key={i}
                                  style={{ width: `${w * 1.5}px` }}
                                  className="h-5 bg-slate-800 inline-block"
                                />
                              ))}
                            </div>
                          </div>

                          <div className="space-y-1.5 text-[11px]">
                            <div className="flex items-center justify-between py-1 border-b border-slate-100">
                              <span className="text-slate-500">Mã SKU quét được:</span>
                              <span className="font-mono font-black text-emerald-700">
                                {manualQcModal.scannedSku} {isSkuMatched ? '✅ ĐÚNG MÃ NHẬP' : '❌ SAI MÃ'}
                              </span>
                            </div>
                            <div className="flex items-center justify-between py-1 border-b border-slate-100">
                              <span className="text-slate-500">Tên sản phẩm:</span>
                              <span className="font-bold text-slate-800 truncate max-w-[195px]">
                                {manualQcModal.scannedName}
                              </span>
                            </div>
                            <div className="flex items-center justify-between py-1 border-b border-slate-100">
                              <span className="text-slate-500">Đối chiếu số lượng:</span>
                              <span className={`font-bold ${isQtyMatched ? 'text-emerald-700' : 'text-amber-700'}`}>
                                {manualQcModal.countedQty}/{manualQcModal.expectedQty} thùng{' '}
                                {isQtyMatched ? '✅ Khớp phiếu' : '⚠️ Chênh lệch'}
                              </span>
                            </div>
                            <div className="flex items-center justify-between py-1 border-b border-slate-100">
                              <span className="text-slate-500">Ngoại quan hàng hóa:</span>
                              <span className={`font-bold ${hasDefect ? 'text-rose-600' : 'text-emerald-700'}`}>
                                {hasDefect
                                  ? `⚠️ Phát hiện ${manualQcModal.detectedDefectQty} thùng lỗi`
                                  : '✅ Nguyên vẹn 100%'}
                              </span>
                            </div>
                            <div className="flex items-center justify-between py-1">
                              <span className="text-slate-500">Hạn sử dụng FEFO:</span>
                              <span className="font-bold text-sky-700">Còn {daysLeft} ngày (Đạt chuẩn)</span>
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-1.5 text-[10px]">
                        <button
                          type="button"
                          onClick={startOpenBox3D}
                          className="flex-1 py-1.5 px-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold cursor-pointer"
                        >
                          📂 Xem lại thùng mở
                        </button>
                        <button
                          type="button"
                          onClick={startRfidScan3D}
                          className="flex-1 py-1.5 px-2 rounded-lg bg-teal-50 hover:bg-teal-100 border border-teal-200 text-teal-800 font-bold cursor-pointer"
                        >
                          📡 Quét lại RFID 3D
                        </button>
                      </div>

                      {!hasDefect ? (
                        <div className="pt-1 space-y-1.5">
                          <button
                            type="button"
                            disabled={inboundQcBusy}
                            onClick={async () => {
                              const approvedSku = manualQcModal.skuCode;
                              const approvedQty = manualQcModal.countedQty;
                              const padStBefore = padSkuStats[approvedSku];
                              const expectedOnPadPassedAfter = Math.max(
                                1,
                                (padStBefore?.onPadPassed || 0) + (padStBefore?.onPadPending || approvedQty)
                              );
                              await handleRunInboundQc([approvedSku], {
                                status: 'PASSED_QC',
                                defectQty: 0,
                                countedQty: approvedQty,
                                rfidVerified: true,
                              });
                              closeManualQc();
                              setSelectedInboundMap((prev) => ({
                                ...prev,
                                [approvedSku]: expectedOnPadPassedAfter,
                              }));
                              setInboundPanelOpen(true);
                              setShowRackPickerBox(true);
                            }}
                            className="w-full py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white font-black text-xs cursor-pointer shadow-sm"
                          >
                            {inboundQcBusy ? '⏳ Đang lưu...' : '✅ Đạt KCS Nhập & Chọn Kệ Xếp Hàng'}
                          </button>
                          <button
                            type="button"
                            disabled={inboundQcBusy}
                            onClick={() =>
                              setManualQcModal((prev) =>
                                prev
                                  ? {
                                    ...prev,
                                    detectedDefectQty: Math.max(1, prev.detectedDefectQty || 1),
                                  }
                                  : null
                              )
                            }
                            className="w-full py-1.5 px-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 font-bold text-[11px] cursor-pointer"
                          >
                            ⚠️ Phát hiện hàng lỗi? Chuyển sang Xử lý hàng lỗi
                          </button>
                        </div>
                      ) : (() => {
                        const defectCount = Math.max(1, Math.min(manualQcModal.expectedQty, manualQcModal.detectedDefectQty));
                        const goodRemaining = Math.max(0, manualQcModal.expectedQty - defectCount);
                        const recommendRework = manualQcModal.shellOk === false && manualQcModal.innerOk !== false;
                        const recommendRtv = !recommendRework;
                        const reworkCost = defectCount * 25000;
                        const scrapCost = defectCount * 15000;

                        const executeDefectResolution = async (action: 'RETURN_SUPPLIER' | 'REWORK' | 'SCRAP') => {
                          const targetSku = manualQcModal.skuCode;
                          await handleResolveInboundDefect(targetSku, action, defectCount);
                          closeManualQc();
                          const nextGoodQty = action === 'REWORK' ? manualQcModal.expectedQty : goodRemaining;
                          if (nextGoodQty > 0) {
                            setSelectedInboundMap((prev) => ({
                              ...prev,
                              [targetSku]: nextGoodQty,
                            }));
                            setShowRackPickerBox(true);
                          }
                          setInboundPanelOpen(true);
                        };

                        return (
                          <div className="pt-1 space-y-2">
                            <div className="p-2.5 rounded-xl bg-rose-50/90 border border-rose-200 space-y-2">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-black text-[11px] text-rose-800">
                                  🔴 Xử Lý Hàng Lỗi ({defectCount} lỗi · {goodRemaining} đạt)
                                </span>
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setManualQcModal((prev) =>
                                        prev
                                          ? { ...prev, detectedDefectQty: Math.max(1, prev.detectedDefectQty - 1) }
                                          : null
                                      )
                                    }
                                    className="w-5 h-5 rounded bg-white border border-rose-300 text-rose-700 font-black text-[11px] cursor-pointer"
                                  >
                                    -
                                  </button>
                                  <span className="w-5 text-center font-black text-rose-700 text-[11px]">
                                    {defectCount}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setManualQcModal((prev) =>
                                        prev
                                          ? {
                                            ...prev,
                                            detectedDefectQty: Math.min(prev.expectedQty, prev.detectedDefectQty + 1),
                                          }
                                          : null
                                      )
                                    }
                                    className="w-5 h-5 rounded bg-white border border-rose-300 text-rose-700 font-black text-[11px] cursor-pointer"
                                  >
                                    +
                                  </button>
                                </div>
                              </div>

                              <button
                                type="button"
                                disabled={inboundQcBusy}
                                onClick={() => executeDefectResolution('RETURN_SUPPLIER')}
                                className={`w-full p-2 rounded-xl border text-left transition cursor-pointer disabled:opacity-40 ${recommendRtv
                                    ? 'bg-rose-600 hover:bg-rose-700 border-rose-700 text-white shadow-sm'
                                    : 'bg-white hover:bg-rose-50 border-rose-300 text-rose-900'
                                  }`}
                              >
                                <div className="flex items-center justify-between gap-1">
                                  <span className="font-black text-[11px]">↩ 1. Trả lại NCC (RTV · Hoàn tiền 100%)</span>
                                  {recommendRtv && (
                                    <span className="px-1.5 py-0.5 rounded bg-white/20 text-[9px] font-black">
                                      Gợi ý
                                    </span>
                                  )}
                                </div>
                                <div className={`text-[10px] mt-0.5 ${recommendRtv ? 'text-rose-100' : 'text-slate-500'}`}>
                                  Bốc xếp mang {defectCount} thùng lỗi ra Cửa Dock trả NCC · {goodRemaining > 0 ? `${goodRemaining} thùng đạt xếp kệ` : 'Hoàn tiền toàn lô'}
                                </div>
                              </button>

                              <button
                                type="button"
                                disabled={inboundQcBusy}
                                onClick={() => executeDefectResolution('REWORK')}
                                className={`w-full p-2 rounded-xl border text-left transition cursor-pointer disabled:opacity-40 ${recommendRework
                                    ? 'bg-amber-500 hover:bg-amber-600 border-amber-600 text-white shadow-sm'
                                    : 'bg-white hover:bg-amber-50 border-amber-300 text-amber-900'
                                  }`}
                              >
                                <div className="flex items-center justify-between gap-1">
                                  <span className="font-black text-[11px]">
                                    🔧 2. Gia cố / Bọc lại vỏ (-{reworkCost.toLocaleString()}đ)
                                  </span>
                                  {recommendRework && (
                                    <span className="px-1.5 py-0.5 rounded bg-white/20 text-[9px] font-black">
                                      Gợi ý
                                    </span>
                                  )}
                                </div>
                                <div className={`text-[10px] mt-0.5 ${recommendRework ? 'text-amber-50' : 'text-slate-500'}`}>
                                  Dùng khi chỉ rách/móp vỏ ngoài, ruột hàng còn tốt · Giữ đủ {manualQcModal.expectedQty} thùng xếp kệ
                                </div>
                              </button>

                              <button
                                type="button"
                                disabled={inboundQcBusy}
                                onClick={() => executeDefectResolution('SCRAP')}
                                className="w-full p-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-left transition cursor-pointer disabled:opacity-40"
                              >
                                <div className="font-black text-[11px]">
                                  🗑️ 3. Tiêu hủy hàng hỏng nặng (-{scrapCost.toLocaleString()}đ)
                                </div>
                                <div className="text-[10px] text-slate-500 mt-0.5">
                                  Chuyển {defectCount} thùng hỏng sang Khu Cách Ly tiêu hủy (hàng đổ vỡ/không thể trả NCC)
                                </div>
                              </button>
                            </div>

                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={inboundQcBusy}
                                onClick={async () => {
                                  await handleRunInboundQc([manualQcModal.skuCode], {
                                    status: 'FAILED_QC',
                                    defectQty: defectCount,
                                    countedQty: manualQcModal.countedQty,
                                    rfidVerified: true,
                                    reason: `KCS gắn nhãn lỗi ${defectCount} thùng`,
                                  });
                                  closeManualQc();
                                  setInboundPanelOpen(true);
                                }}
                                className="flex-1 py-1.5 px-2 rounded-lg bg-rose-100 hover:bg-rose-200 text-rose-800 font-bold text-[10px] cursor-pointer"
                              >
                                🏷️ Gắn nhãn Lỗi để xử lý sau
                              </button>
                              <button
                                type="button"
                                disabled={inboundQcBusy}
                                onClick={() =>
                                  setManualQcModal((prev) =>
                                    prev ? { ...prev, shellOk: true, innerOk: true, detectedDefectQty: 0 } : null
                                  )
                                }
                                className="py-1.5 px-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-[10px] cursor-pointer"
                              >
                                ← Không lỗi
                              </button>
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  )}
                </div>
              );
            })() : inboundPanelOpen ? (
              <div className="absolute right-3 top-14 z-30 flex flex-col sm:flex-row-reverse items-start gap-2 max-w-[96vw]">
                <div className="w-[calc(100vw-1.5rem)] sm:w-[345px] max-h-[calc(100vh-5.5rem)] bg-white/95 backdrop-blur-md border border-slate-200 text-slate-800 rounded-2xl shadow-xl flex flex-col overflow-hidden text-xs">
                  <div className="px-3 py-2 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-1.5 shrink-0">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="font-black text-xs text-slate-800 truncate">
                        📦 Bãi Tập Kết Nhập
                      </span>
                      {pendingQcItems.length > 0 && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-bold text-[9px]">
                          {pendingQcItems.length} chờ KCS
                        </span>
                      )}
                      {passedQcItems.length > 0 && (
                        <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold text-[9px]">
                          {passedQcItems.length} đạt
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {passedQcItems.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setShowRackPickerBox((v) => !v)}
                          className={`px-2 py-0.5 rounded-md font-bold text-[10px] cursor-pointer transition ${shouldShowRackSideBox
                              ? 'bg-sky-600 text-white'
                              : 'bg-sky-50 text-sky-700 border border-sky-200 hover:bg-sky-100'
                            }`}
                          title="Đóng/Mở hộp chọn nhanh vị trí kệ ở bên cạnh"
                        >
                          🎯 Chọn kệ ({stagedRackTargets.length})
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setInboundPanelOpen(false)}
                        className="w-6 h-6 rounded-lg bg-slate-100 hover:bg-rose-100 text-slate-500 hover:text-rose-700 font-bold text-[11px] flex items-center justify-center cursor-pointer"
                      >
                        ✕
                      </button>
                    </div>
                  </div>

                  <div className="px-2.5 py-2 bg-slate-50/60 border-b border-slate-200 flex items-center gap-1.5 shrink-0">
                    <input
                      type="text"
                      value={inboundSearch}
                      onChange={(e) => setInboundSearch(e.target.value)}
                      placeholder="🔍 Tìm SKU..."
                      className="flex-1 min-w-0 px-2 py-1 rounded-lg bg-white border border-slate-200 text-slate-800 placeholder-slate-400 text-[11px] focus:outline-none focus:border-sky-500"
                    />
                    <select
                      value={inboundCategoryFilter}
                      onChange={(e) => setInboundCategoryFilter(e.target.value as any)}
                      className="px-1.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-700 font-semibold text-[10px] cursor-pointer"
                    >
                      <option value="ALL">Mọi nhóm</option>
                      <option value="A">Nhóm A</option>
                      <option value="B">Nhóm B</option>
                      <option value="C">Nhóm C</option>
                    </select>
                    <select
                      value={inboundQcFilter}
                      onChange={(e) => setInboundQcFilter(e.target.value as any)}
                      className="px-1.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-700 font-semibold text-[10px] cursor-pointer"
                    >
                      <option value="ALL">Mọi QC</option>
                      <option value="PENDING_QC">Chờ KCS ({pendingQcItems.length})</option>
                      <option value="PASSED_QC">Đạt ({passedQcItems.length})</option>
                      <option value="FAILED_QC">Lỗi ({failedQcItems.length})</option>
                    </select>
                  </div>

                  {passedQcItems.length > 0 && (
                    <div className="px-3 py-1.5 bg-sky-50/50 border-b border-slate-200 flex items-center justify-between text-[10px] shrink-0">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            const next = { ...selectedInboundMap };
                            filteredInbound
                              .filter((it) => it.passedOnPadCount > 0)
                              .forEach((it) => {
                                next[it.skuCode] = it.passedOnPadCount;
                              });
                            setSelectedInboundMap(next);
                            setShowRackPickerBox(true);
                          }}
                          className="text-sky-700 font-bold hover:underline cursor-pointer"
                        >
                          ☑️ Chọn hết đạt KCS trên bãi
                        </button>
                        {selectedEntries.length > 0 && (
                          <>
                            <span className="text-slate-300">|</span>
                            <button
                              type="button"
                              onClick={() => setSelectedInboundMap({})}
                              className="text-slate-500 hover:text-slate-800 cursor-pointer"
                            >
                              Bỏ chọn
                            </button>
                          </>
                        )}
                      </div>
                      <span className="font-bold text-sky-800">
                        Đã chọn: {totalSelectedBoxes} thùng
                      </span>
                    </div>
                  )}

                  <div className="flex-1 overflow-y-auto p-2.5 space-y-2 max-h-[360px]">
                    {filteredInbound.length === 0 ? (
                      <div className="p-4 text-center rounded-xl bg-slate-50 border border-slate-200 text-slate-500 text-[11px]">
                        {groupedInbound.length === 0
                          ? '🎉 Bãi Tập Kết đã trống! Bấm "🛒 Nhập NCC" trên thanh công cụ nếu cần nhập thêm.'
                          : 'Không có lô hàng nào khớp bộ lọc.'}
                      </div>
                    ) : (
                      filteredInbound.map((item) => {
                        const maxPutawayQty = item.passedOnPadCount;
                        const rawSelectedQty = Number(selectedInboundMap[item.skuCode] || 0);
                        const selectedQty = maxPutawayQty > 0 ? Math.min(maxPutawayQty, rawSelectedQty) : 0;
                        const isChecked = maxPutawayQty > 0 && selectedQty > 0;
                        const daysLeft = Math.max(1, Math.round((item.expMs - Date.now()) / 86400000));
                        const canSlot = maxPutawayQty > 0;

                        const isHighlighted = highlightedInboundProduct?.skuCode === item.skuCode;

                        return (
                          <div
                            key={item.skuCode}
                            onClick={() => {
                              if (item.onPadTotalCount > 0) {
                                internalRefs.current?.highlightInboundSku3D?.(item.skuCode);
                              }
                            }}
                            className={`p-2 rounded-xl border transition ${isHighlighted
                                ? 'bg-yellow-50 border-yellow-400 ring-2 ring-yellow-300/80'
                                : item.failedOnPadCount > 0 || item.qcStatus === 'FAILED_QC'
                                  ? 'bg-rose-50/70 border-rose-300'
                                  : !canSlot
                                    ? 'bg-amber-50/40 border-amber-200'
                                    : isChecked
                                      ? 'bg-sky-50 border-sky-400'
                                      : 'bg-white border-slate-200 hover:border-sky-300'
                              }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <label
                                className={`flex items-start gap-2 flex-1 min-w-0 ${canSlot ? 'cursor-pointer' : 'cursor-default'
                                  }`}
                              >
                                <input
                                  type="checkbox"
                                  disabled={!canSlot}
                                  checked={isChecked}
                                  onChange={(e) => {
                                    if (!canSlot) return;
                                    if (e.target.checked) {
                                      setSelectedInboundMap((prev) => ({
                                        ...prev,
                                        [item.skuCode]: maxPutawayQty,
                                      }));
                                      setShowRackPickerBox(true);
                                    } else {
                                      setSelectedInboundMap((prev) => {
                                        const next = { ...prev };
                                        delete next[item.skuCode];
                                        return next;
                                      });
                                    }
                                  }}
                                  className="mt-0.5 w-3.5 h-3.5 accent-sky-600 rounded shrink-0 disabled:opacity-35"
                                />
                                <div className="min-w-0 flex-1">
                                  <div className="flex flex-wrap items-center gap-1">
                                    <span className="px-1.5 py-0.5 rounded bg-sky-600 text-white font-mono font-bold text-[10px]">
                                      {item.skuCode}
                                    </span>
                                    <span className="px-1 py-0.5 rounded bg-slate-100 text-slate-600 font-bold text-[9px]">
                                      Nhóm {item.category}
                                    </span>
                                    <span className="text-[9px] text-slate-400">HSD {daysLeft}n</span>
                                  </div>
                                  <div className="font-bold text-slate-800 text-[11px] mt-0.5 truncate">
                                    {item.skuName}
                                  </div>
                                  <div className="flex flex-wrap items-center gap-1 mt-0.5 text-[9px] font-bold">
                                    <span className="text-emerald-700">
                                      ✅ Đạt trên bãi: {item.passedOnPadCount}
                                    </span>
                                    {item.pendingOnPadCount > 0 && (
                                      <span className="text-amber-700">
                                        • 🟡 Chờ KCS: {item.pendingOnPadCount}
                                      </span>
                                    )}
                                    {item.inOverflowCount > 0 && (
                                      <span className="text-sky-700">
                                        • 📦 Đệm chờ: {item.inOverflowCount}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </label>
                              <span className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 font-mono font-black text-emerald-700 text-[10px] shrink-0">
                                {item.totalQty} thùng
                              </span>
                            </div>

                            {item.pendingOnPadCount > 0 && (
                              <div className="mt-1.5 pt-1.5 border-t border-amber-200/70 flex items-center justify-between gap-1.5">
                                <span className="text-[10px] text-amber-800 font-semibold">
                                  🟡 Chờ KCS trên bãi ({item.pendingOnPadCount} thùng)
                                </span>
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    disabled={inboundQcBusy}
                                    onClick={() => openManualQcWorkbench(item)}
                                    className="px-2 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-[10px] cursor-pointer"
                                  >
                                    🔍 Mở thùng & RFID
                                  </button>
                                  <button
                                    type="button"
                                    disabled={inboundQcBusy}
                                    onClick={() => handleRunInboundQc([item.skuCode])}
                                    className="px-1.5 py-1 rounded-lg bg-teal-50 hover:bg-teal-100 border border-teal-200 text-teal-800 font-bold text-[10px] cursor-pointer"
                                    title="Duyệt KCS nhanh các thùng đang ở trên Bãi Nhập"
                                  >
                                    ⚡ Nhanh
                                  </button>
                                </div>
                              </div>
                            )}

                            {item.pendingOnPadCount === 0 && item.passedOnPadCount === 0 && item.inOverflowCount > 0 && (
                              <div className="mt-1.5 pt-1.5 border-t border-sky-200/70 text-[10px] text-sky-700 font-semibold">
                                📦 Đang chờ ở Đệm chờ ({item.inOverflowCount} thùng) — NV Bốc xếp sẽ bê vào khi Bãi Nhập có ô trống
                              </div>
                            )}

                            {(item.failedOnPadCount > 0 || item.qcStatus === 'FAILED_QC') && (
                              <div className="mt-1.5 pt-1.5 border-t border-rose-200 space-y-1">
                                <div className="text-[10px] text-rose-700 font-bold">
                                  🔴 Phát hiện lỗi {Math.max(1, item.defectQty)} thùng — Chọn phương án xử lý:
                                </div>
                                <div className="flex flex-wrap items-center gap-1">
                                  <button
                                    type="button"
                                    disabled={inboundQcBusy}
                                    onClick={() => handleResolveInboundDefect(item.skuCode, 'RETURN_SUPPLIER', item.defectQty)}
                                    className="px-1.5 py-0.5 rounded bg-rose-600 hover:bg-rose-700 text-white font-bold text-[9px] cursor-pointer"
                                    title="Hoàn trả NCC (RTV) & hoàn tiền 100%"
                                  >
                                    ↩ Trả NCC (RTV)
                                  </button>
                                  <button
                                    type="button"
                                    disabled={inboundQcBusy}
                                    onClick={() => handleResolveInboundDefect(item.skuCode, 'REWORK', item.defectQty)}
                                    className="px-1.5 py-0.5 rounded bg-amber-500 hover:bg-amber-600 text-white font-bold text-[9px] cursor-pointer"
                                    title="Bọc lại vỏ thùng (-25.000đ/thùng)"
                                  >
                                    🔧 Bọc lại (-{(Math.max(1, item.defectQty) * 25).toLocaleString()}k)
                                  </button>
                                  <button
                                    type="button"
                                    disabled={inboundQcBusy}
                                    onClick={() => handleResolveInboundDefect(item.skuCode, 'SCRAP', item.defectQty)}
                                    className="px-1.5 py-0.5 rounded bg-slate-700 hover:bg-slate-800 text-white font-bold text-[9px] cursor-pointer"
                                    title="Tiêu hủy hàng hỏng nặng (-15.000đ/thùng)"
                                  >
                                    🗑️ Tiêu hủy (-{(Math.max(1, item.defectQty) * 15).toLocaleString()}k)
                                  </button>
                                </div>
                              </div>
                            )}

                            {isChecked && (
                              <div className="mt-1.5 pt-1.5 border-t border-sky-200 flex items-center justify-between gap-2">
                                <span className="text-[10px] font-semibold text-sky-800">
                                  SL xếp kệ (tối đa {maxPutawayQty} trên bãi):
                                </span>
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setSelectedInboundMap((prev) => ({
                                        ...prev,
                                        [item.skuCode]: Math.max(1, selectedQty - 1),
                                      }))
                                    }
                                    className="w-5 h-5 rounded bg-white border border-slate-300 font-bold cursor-pointer"
                                  >
                                    −
                                  </button>
                                  <input
                                    type="number"
                                    min={1}
                                    max={maxPutawayQty}
                                    value={selectedQty}
                                    onChange={(e) =>
                                      setSelectedInboundMap((prev) => ({
                                        ...prev,
                                        [item.skuCode]: Math.max(
                                          1,
                                          Math.min(maxPutawayQty, Number(e.target.value) || 1)
                                        ),
                                      }))
                                    }
                                    className="w-10 text-center py-0.5 rounded bg-white border border-sky-400 font-mono font-bold text-[11px]"
                                  />
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setSelectedInboundMap((prev) => ({
                                        ...prev,
                                        [item.skuCode]: Math.min(maxPutawayQty, selectedQty + 1),
                                      }))
                                    }
                                    className="w-5 h-5 rounded bg-white border border-slate-300 font-bold cursor-pointer"
                                  >
                                    +
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

                {shouldShowRackSideBox && (
                  <div className="w-[calc(100vw-1.5rem)] sm:w-[265px] bg-white/95 backdrop-blur-md border border-sky-200 text-slate-800 rounded-2xl shadow-xl p-2.5 space-y-2 text-xs">
                    <div className="flex items-center justify-between border-b border-slate-200 pb-1.5">
                      <span className="font-black text-[11px] text-slate-800">
                        🎯 Chọn Kệ ({uniqueStagedRackCount}/{totalSelectedBoxes} ô)
                      </span>
                      <div className="flex items-center gap-1.5">
                        {stagedRackTargets.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setStagedRackTargets([])}
                            className="text-[10px] font-bold text-rose-600 hover:underline cursor-pointer"
                          >
                            Xóa
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setShowRackPickerBox(false)}
                          className="text-slate-400 hover:text-slate-700 font-bold text-[10px] cursor-pointer"
                        >
                          ✕
                        </button>
                      </div>
                    </div>

                    {totalSelectedBoxes > 0 && (
                      <div
                        className={`px-2 py-1 rounded-lg text-[10px] font-bold border ${isExactRackSlotMatch
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                            : 'bg-amber-50 border-amber-200 text-amber-800'
                          }`}
                      >
                        {isExactRackSlotMatch
                          ? `✅ Đã chọn đủ ${totalSelectedBoxes}/${totalSelectedBoxes} ô kệ (1 thùng = 1 ô)`
                          : uniqueStagedRackCount < totalSelectedBoxes
                            ? `⚠️ Cần chọn đủ ${totalSelectedBoxes} ô kệ cho ${totalSelectedBoxes} thùng (còn thiếu ${totalSelectedBoxes - uniqueStagedRackCount} ô)`
                            : `⚠️ Đang chọn dư ${uniqueStagedRackCount - totalSelectedBoxes} ô — hãy bỏ bớt để khớp đúng ${totalSelectedBoxes} ô`}
                      </div>
                    )}

                    <div className="flex flex-wrap gap-1">
                      {rowGroups.map((rg) => {
                        const isTab = activeRowGroup?.rowIndex === rg.rowIndex;
                        const pickedInRow = stagedRackTargets.filter((t) =>
                          rg.bays.some((b) => b.code === t.rackCode)
                        ).length;
                        return (
                          <button
                            key={rg.rowIndex}
                            type="button"
                            onClick={() => setActiveRackRowTab(rg.rowIndex)}
                            className={`flex-1 min-w-[48px] py-1 px-1.5 rounded-lg font-bold text-[10px] transition cursor-pointer ${isTab
                                ? 'bg-blue-600 text-white shadow-2xs'
                                : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                              }`}
                          >
                            R0{rg.rowIndex}
                            {pickedInRow > 0 ? ` (${pickedInRow})` : ''}
                          </button>
                        );
                      })}
                    </div>

                    {activeRowGroup && (
                      <div className="p-2 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                        <div className="flex items-center justify-between text-[10px]">
                          <span className="font-bold text-blue-800">
                            {activeRowGroup.rowCode} ({activeRowGroup.totalEmpty} trống)
                          </span>
                          {activeRowGroup.totalEmpty > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                setStagedRackTargets((prev) => {
                                  const rowCodes = new Set(activeRowGroup.bays.map((b) => b.code));
                                  const existingOnRow = prev.filter((t) => rowCodes.has(t.rackCode));
                                  if (existingOnRow.length > 0) {
                                    return prev.filter((t) => !rowCodes.has(t.rackCode));
                                  }
                                  const remainingNeeded = Math.max(0, totalSelectedBoxes - prev.length);
                                  if (totalSelectedBoxes > 0 && remainingNeeded === 0) return prev;
                                  const candidates = activeRowGroup.bays.flatMap((b) =>
                                    b.emptyTiers.map((tier) => ({ rackCode: b.code, tier }))
                                  );
                                  const filtered = candidates.filter(
                                    (c) => !prev.some((p) => p.rackCode === c.rackCode && p.tier === c.tier)
                                  );
                                  const additions =
                                    totalSelectedBoxes > 0 ? filtered.slice(0, remainingNeeded) : filtered.slice(0, activeRowGroup.bays.length);
                                  return [...prev, ...additions];
                                });
                              }}
                              className="text-[9px] font-bold text-blue-600 hover:underline cursor-pointer"
                            >
                              +Chọn nhanh dãy này
                            </button>
                          )}
                        </div>

                        <div className="flex flex-wrap gap-1 max-h-32 overflow-y-auto">
                          {activeRowGroup.bays.map((bay) =>
                            bay.emptyTiers.map((tier) => {
                              const isPicked = stagedRackTargets.some(
                                (t) => t.rackCode === bay.code && t.tier === tier
                              );
                              const isLimitReached =
                                !isPicked && totalSelectedBoxes > 0 && uniqueStagedRackCount >= totalSelectedBoxes;
                              return (
                                <button
                                  key={`${bay.code}-T${tier}`}
                                  type="button"
                                  disabled={isLimitReached}
                                  onClick={() => {
                                    setStagedRackTargets((prev) => {
                                      const exists = prev.some(
                                        (t) => t.rackCode === bay.code && t.tier === tier
                                      );
                                      if (exists) {
                                        return prev.filter(
                                          (t) => !(t.rackCode === bay.code && t.tier === tier)
                                        );
                                      }
                                      if (totalSelectedBoxes > 0 && prev.length >= totalSelectedBoxes) {
                                        return prev;
                                      }
                                      return [...prev, { rackCode: bay.code, tier }];
                                    });
                                  }}
                                  className={`px-1.5 py-0.5 rounded font-mono font-bold text-[10px] transition ${isPicked
                                      ? 'bg-emerald-600 text-white cursor-pointer'
                                      : isLimitReached
                                        ? 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed opacity-60'
                                        : 'bg-white hover:bg-sky-50 text-slate-700 border border-slate-200 cursor-pointer'
                                    }`}
                                >
                                  C{bay.colIndex}·T{tier}
                                </button>
                              );
                            })
                          )}
                        </div>
                      </div>
                    )}

                    <button
                      type="button"
                      disabled={!isExactRackSlotMatch || applyingPutaway}
                      onClick={() => handleApplyPutaway()}
                      className="w-full py-2 px-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white font-black text-[11px] transition cursor-pointer shadow-sm"
                    >
                      {applyingPutaway
                        ? '⏳ Đang gửi lệnh AMR...'
                        : isExactRackSlotMatch
                          ? `✅ Áp dụng xếp (${totalSelectedBoxes} thùng → ${uniqueStagedRackCount} ô)`
                          : selectedEntries.length === 0
                            ? 'Tích chọn hàng đạt KCS bên phải'
                            : uniqueStagedRackCount < totalSelectedBoxes
                              ? `Chọn đủ ${totalSelectedBoxes} ô kệ (${uniqueStagedRackCount}/${totalSelectedBoxes})`
                              : `Bỏ bớt ${uniqueStagedRackCount - totalSelectedBoxes} ô kệ (${uniqueStagedRackCount}/${totalSelectedBoxes})`}
                    </button>
                  </div>
                )}
              </div>
            ) : null}

            {inspectedRowModal && !manualQcModal && (
              <div className="absolute left-3 bottom-14 z-30 w-[calc(100vw-1.5rem)] sm:w-[360px] max-h-[60vh] bg-white/95 backdrop-blur-md border border-sky-200 text-slate-800 rounded-2xl shadow-xl flex flex-col overflow-hidden text-xs">
                <div className="px-3 py-2 bg-sky-50 border-b border-slate-200 flex items-center justify-between gap-2 shrink-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-black text-xs text-blue-800">
                      🗄️ Dãy Kệ {inspectedRowModal.rowCode}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-white border border-blue-200 text-blue-700 font-bold text-[9px]">
                      {inspectedRowModal.totalSlots - inspectedRowModal.emptyCount}/{inspectedRowModal.totalSlots} ô có hàng
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setInspectedRowModal(null)}
                    className="text-slate-400 hover:text-slate-700 px-1.5 py-0.5 rounded text-xs font-bold cursor-pointer"
                  >
                    ✕
                  </button>
                </div>

                <div className="p-2.5 space-y-2 overflow-y-auto">
                  {inspectedRowModal.skuSummary.length > 0 && (
                    <div className="space-y-1">
                      {inspectedRowModal.skuSummary.map((sum) => (
                        <div
                          key={sum.sku}
                          className="px-2 py-1.5 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between gap-2 text-[11px]"
                        >
                          <div className="min-w-0">
                            <span className="font-mono font-bold text-indigo-700 mr-1.5">{sum.sku}</span>
                            <span className="font-semibold text-slate-700 truncate">{sum.name}</span>
                          </div>
                          <span className="font-mono font-black text-emerald-700 shrink-0">
                            {sum.totalQty} thùng
                            {sum.totalUnits ? (
                              <span className="text-indigo-700 font-bold ml-1">
                                ({sum.totalUnits} {sum.unitName || 'đvt'})
                              </span>
                            ) : null}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="space-y-1">
                    {inspectedRowModal.cols.map((col) => (
                      <div key={col.code} className="p-1.5 rounded-lg bg-slate-50 border border-slate-200 flex items-center gap-1.5">
                        <span className="font-mono font-bold text-[10px] text-slate-600 w-8 shrink-0">
                          C{col.colIndex}
                        </span>
                        <div className="flex-1 grid grid-cols-3 gap-1">
                          {col.tiers.map((t) => {
                            const isStaged = stagedRackTargets.some(
                              (st) => st.rackCode === col.code && st.tier === t.tier
                            );
                            if (t.state === 'occupied') {
                              return (
                                <button
                                  key={t.tier}
                                  type="button"
                                  onClick={() => {
                                    internalRefs.current?.focusShelfBox3D?.(
                                      col.code,
                                      t.tier,
                                      t.sku || '',
                                      t.name || t.sku || ''
                                    );
                                    setInspectedBoxModal({
                                      sku: t.sku || '',
                                      name: t.name || t.sku || '',
                                      qty: Number(t.qty || 1),
                                      unitsInBox: Number(t.unitsInBox ?? t.qty ?? 1),
                                      unitName: String(t.unitName || 'đvt'),
                                      cartonOrigin: t.cartonOrigin || 'EXISTING',
                                      exp: t.exp || Date.now() + 30 * 86400000,
                                      rackCode: col.code,
                                      locationId: t.locationId,
                                      tier: t.tier,
                                    });
                                    setBoxPickOrderId('');
                                    setBoxPickQty(1);
                                    setInspectedRowModal(null);
                                  }}
                                  className="px-1 py-1 rounded bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-left transition cursor-pointer truncate"
                                >
                                  <div className="text-[9px] font-bold text-indigo-700 truncate">T{t.tier}:{t.sku}</div>
                                  <div className="text-[9px] font-black text-slate-800 truncate">
                                    {t.qty} thùng · {t.unitsInBox ?? t.qty} {t.unitName || 'đvt'}
                                  </div>
                                </button>
                              );
                            }
                            if (t.state === 'pending') {
                              return (
                                <div key={t.tier} className="px-1 py-1 rounded bg-cyan-50 border border-cyan-200 text-cyan-800 text-[9px] font-bold">
                                  T{t.tier}: ⏳
                                </div>
                              );
                            }
                            return (
                              <button
                                key={t.tier}
                                type="button"
                                onClick={() => {
                                  setStagedRackTargets((prev) => {
                                    const exists = prev.some(
                                      (x) => x.rackCode === col.code && x.tier === t.tier
                                    );
                                    if (exists) {
                                      return prev.filter(
                                        (x) => !(x.rackCode === col.code && x.tier === t.tier)
                                      );
                                    }
                                    return [...prev, { rackCode: col.code, tier: t.tier }];
                                  });
                                }}
                                className={`px-1 py-1 rounded border text-[9px] font-bold transition cursor-pointer ${isStaged
                                    ? 'bg-emerald-600 border-emerald-700 text-white'
                                    : 'bg-white hover:bg-amber-50 border-slate-200 text-slate-500'
                                  }`}
                              >
                                {isStaged ? `T${t.tier} ✓` : `T${t.tier} Trống`}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </>
        );
      })()}

      {inspectedBoxModal && (() => {
        const activeOrder = activePickOrderId
          ? (backendOrders || []).find(
            (ord) =>
              ord.id === activePickOrderId &&
              ord.status !== 'DELIVERED' &&
              ord.status !== 'READY_TO_SHIP' &&
              ord.status !== 'IN_DELIVERY'
          ) || null
          : null;

        const matchingLineItem = activeOrder
          ? (activeOrder.items || []).find((it: any) => it.skuCode === inspectedBoxModal.sku) || null
          : null;
        const pickedForLine = Number(matchingLineItem?.pickedQty || 0);
        const requiredForLine = Number(matchingLineItem?.requiredQty || 0);
        const remainingNeeded = matchingLineItem ? Math.max(0, requiredForLine - pickedForLine) : 0;
        const isSkuInActiveOrder = Boolean(matchingLineItem);
        const isLineAlreadyDone = isSkuInActiveOrder && remainingNeeded <= 0;
        const canDispatchForActiveOrder = isSkuInActiveOrder && remainingNeeded > 0;

        const maxAllowed = Math.max(1, Math.min(inspectedBoxModal.qty, Math.max(1, remainingNeeded)));
        const effectiveQty = Math.max(1, Math.min(boxPickQty, maxAllowed));
        const daysLeft = Math.max(0, Math.round((inspectedBoxModal.exp - Date.now()) / 86400000));

        let fefoWarning: { rackCode: string; tier: number; daysLeft: number } | null = null;
        if (canDispatchForActiveOrder && (backendInventory || []).length > 0) {
          const locCodeById = new Map<string, string>();
          (backendLocations || []).forEach((l: any) => locCodeById.set(l.id, l.code));
          const sameSkuOnShelf = (backendInventory || []).filter(
            (inv: any) =>
              inv.locationId &&
              String(inv.skuCode) === inspectedBoxModal.sku &&
              Number(inv.actualQty || 0) > 0 &&
              inv.expirationDate
          );
          let earliestMs = inspectedBoxModal.exp;
          sameSkuOnShelf.forEach((inv: any) => {
            const ms = new Date(inv.expirationDate).getTime();
            const rCode = locCodeById.get(inv.locationId) || '';
            const tNum = Number(inv.tier || 1);
            if (
              ms < earliestMs - 86400000 &&
              !(rCode === inspectedBoxModal.rackCode && tNum === inspectedBoxModal.tier)
            ) {
              earliestMs = ms;
              fefoWarning = {
                rackCode: rCode,
                tier: tNum,
                daysLeft: Math.max(0, Math.round((ms - Date.now()) / 86400000)),
              };
            }
          });
        }

        return (
          <div className="absolute right-3 bottom-14 z-40 w-[calc(100vw-1.5rem)] sm:w-[358px] max-w-sm bg-white/95 backdrop-blur-md border border-indigo-200 text-slate-800 rounded-2xl shadow-2xl p-4 text-xs space-y-3">
            <div className="flex items-start justify-between gap-2 pb-2 border-b border-slate-200">
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="px-2 py-0.5 rounded-md bg-indigo-600 text-white font-mono font-black text-[11px]">
                    {inspectedBoxModal.sku}
                  </span>
                  <span className="text-[11px] font-bold text-amber-700">
                    Kệ {inspectedBoxModal.rackCode} • T0{inspectedBoxModal.tier}
                  </span>
                </div>
                <div className="font-black text-sm text-slate-900 mt-1">{inspectedBoxModal.name}</div>
              </div>
              <button
                type="button"
                onClick={() => {
                  internalRefs.current?.focusShelfBox3D?.(null, 1, '', '', true);
                  setInspectedBoxModal(null);
                }}
                className="text-slate-400 hover:text-slate-800 px-1.5 py-0.5 rounded text-xs font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2 text-[11px]">
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-2">
                <div className="text-slate-500 text-[10px]">Số thùng tại ô</div>
                <div className="font-black text-emerald-700 text-sm font-mono">
                  {inspectedBoxModal.qty} thùng
                </div>
              </div>
              <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-2">
                <div className="text-slate-500 text-[10px]">SL trong thùng</div>
                <div className="font-black text-indigo-700 text-sm font-mono">
                  {(inspectedBoxModal.unitsInBox ?? inspectedBoxModal.qty).toLocaleString('vi-VN')}{' '}
                  <span className="font-sans text-[11px] font-bold">
                    {inspectedBoxModal.unitName || 'đvt'}
                  </span>
                </div>
              </div>
              <div className="bg-sky-50 border border-sky-200 rounded-xl p-2">
                <div className="text-slate-500 text-[10px]">HSD (FEFO)</div>
                <div className={`font-black text-sm ${daysLeft <= 15 ? 'text-rose-600' : 'text-sky-700'}`}>
                  Còn {daysLeft}n
                </div>
              </div>
            </div>

            {wmsAutoScenario ? (
              <div
                className={`p-3 rounded-xl border space-y-1.5 text-[11px] ${
                  inspectedBoxModal.cartonOrigin === 'SIM_INBOUND'
                    ? 'bg-emerald-50 border-emerald-200'
                    : inspectedBoxModal.cartonOrigin === 'SIM_OUTBOUND'
                      ? 'bg-amber-50 border-amber-200'
                      : 'bg-blue-50 border-blue-200'
                }`}
              >
                <div className="font-black flex items-center gap-1.5">
                  <span
                    className={`w-2.5 h-2.5 rounded-xs shrink-0 ${
                      inspectedBoxModal.cartonOrigin === 'SIM_INBOUND'
                        ? 'bg-emerald-500'
                        : inspectedBoxModal.cartonOrigin === 'SIM_OUTBOUND'
                          ? 'bg-amber-500'
                          : 'bg-blue-600'
                    }`}
                  />
                  <span
                    className={
                      inspectedBoxModal.cartonOrigin === 'SIM_INBOUND'
                        ? 'text-emerald-900'
                        : inspectedBoxModal.cartonOrigin === 'SIM_OUTBOUND'
                          ? 'text-amber-900'
                          : 'text-blue-900'
                    }
                  >
                    {inspectedBoxModal.cartonOrigin === 'SIM_INBOUND'
                      ? `Thùng mô phỏng Nhập kho (${wmsAutoScenario.voucherNo})`
                      : inspectedBoxModal.cartonOrigin === 'SIM_OUTBOUND'
                        ? `Thùng chọn mô phỏng Xuất kho (${wmsAutoScenario.voucherNo})`
                        : 'Hàng tồn kho hiện có (Đồng bộ Tab Sản phẩm)'}
                  </span>
                </div>
                <p className="text-slate-700 leading-relaxed">
                  Ô kệ <strong>{inspectedBoxModal.rackCode} • T0{inspectedBoxModal.tier}</strong> chứa{' '}
                  <strong>{inspectedBoxModal.qty} thùng</strong> tương ứng{' '}
                  <strong>
                    {(inspectedBoxModal.unitsInBox ?? inspectedBoxModal.qty).toLocaleString('vi-VN')}{' '}
                    {inspectedBoxModal.unitName || 'đvt'}
                  </strong>{' '}
                  sản phẩm <strong>{inspectedBoxModal.sku}</strong>.
                </p>
              </div>
            ) : !activeOrder ? (
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5 text-[11px]">
                <div className="font-black text-slate-800 flex items-center gap-1.5">
                  <span>📋 Chưa chọn đơn hàng cần xuất</span>
                </div>
                <p className="text-slate-600 leading-relaxed">
                  Theo quy trình WMS chuẩn, hãy xem bảng <strong>Điều Hành &amp; Đơn Hàng</strong> bên trái, chọn <strong>"🎯 Chọn lấy hàng"</strong> trên 1 đơn ưu tiên (<strong>GẤP / VIP / SLA gần hạn</strong>), sau đó tự đối chiếu đúng mã SKU &amp; HSD trên kệ để điều robot AMR.
                </p>
              </div>
            ) : !isSkuInActiveOrder ? (
              <div className="p-3 rounded-xl bg-rose-50 border-2 border-rose-300 space-y-1.5 text-[11px]">
                <div className="font-black text-rose-800">
                  ❌ Sai mã hàng — Không thuộc đơn #{activeOrder.code}!
                </div>
                <p className="text-rose-700 leading-relaxed">
                  Thùng <strong>{inspectedBoxModal.sku}</strong> ({inspectedBoxModal.name}) <strong>không nằm trong phiếu lấy hàng</strong> của đơn <strong>#{activeOrder.code}</strong>. Hãy kiểm tra lại danh sách SKU cần lấy trên thanh phiếu màu xanh phía trên và chọn đúng thùng!
                </p>
              </div>
            ) : isLineAlreadyDone ? (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-300 space-y-1 text-[11px]">
                <div className="font-black text-emerald-800">
                  ✅ Đã lấy đủ {inspectedBoxModal.sku} cho đơn #{activeOrder.code} ({pickedForLine}/{requiredForLine} thùng)
                </div>
                <p className="text-emerald-700">
                  Hãy chuyển sang tìm các mã SKU còn thiếu khác của đơn này hoặc chọn đơn hàng tiếp theo ở bảng bên trái.
                </p>
              </div>
            ) : (
              <div className="pt-2 border-t border-slate-200 space-y-2">
                <div className="p-2.5 rounded-xl bg-indigo-50 border border-indigo-300 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold text-indigo-600 uppercase">Đơn đang lấy hàng</div>
                    <div className="font-mono font-black text-xs text-indigo-900">
                      #{activeOrder.code}{' '}
                      <span className="font-sans font-semibold text-slate-600">
                        · {activeOrder.customerName || activeOrder.deliveryZone}
                      </span>
                    </div>
                  </div>
                  <span className="font-mono font-black text-[10px] px-2 py-0.5 rounded-md bg-white border border-indigo-200 text-indigo-800 shrink-0">
                    {pickedForLine}/{requiredForLine} thùng
                  </span>
                </div>

                {fefoWarning && (
                  <div className="p-2 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-[10px] font-semibold leading-snug">
                    ⚠️ <strong>Gợi ý FEFO:</strong> Có thùng <strong>{inspectedBoxModal.sku}</strong> khác cận date hơn (còn <strong>{(fefoWarning as any).daysLeft} ngày</strong>) tại <strong>{(fefoWarning as any).rackCode} · T0{(fefoWarning as any).tier}</strong>. Nên ưu tiên xuất lô hết hạn trước!
                  </div>
                )}

                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-slate-700">Số lượng gửi AMR (thùng):</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setBoxPickQty((q) => Math.max(1, q - 1))}
                      className="w-6 h-6 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-800 font-black cursor-pointer"
                    >
                      −
                    </button>
                    <input
                      type="number"
                      min={1}
                      max={maxAllowed}
                      value={effectiveQty}
                      onChange={(e) => setBoxPickQty(Math.max(1, Math.min(maxAllowed, Number(e.target.value) || 1)))}
                      className="w-12 text-center py-1 rounded-lg bg-white border border-slate-300 font-mono font-black text-slate-900 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => setBoxPickQty((q) => Math.min(maxAllowed, q + 1))}
                      className="w-6 h-6 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-800 font-black cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </div>
                <div className="text-[10px] text-amber-700 font-medium">
                  * Mỗi lượt robot AMR chỉ bê tối đa <strong>1 thùng</strong> (sẽ chạy {effectiveQty} lượt). · Bãi Xuất còn trống:{' '}
                  <strong className={dockSnapshot.outboundFreeSlots === 0 ? 'text-rose-600' : 'text-emerald-700'}>
                    {dockSnapshot.outboundFreeSlots}/{dockSnapshot.outboundTotalSlots} ô
                  </strong>
                </div>
                {(dockSnapshot.outboundFreeSlots === 0 || effectiveQty > dockSnapshot.outboundFreeSlots) && (
                  <div className="p-2 rounded-lg bg-rose-50 border border-rose-300 text-rose-700 text-[10px] font-bold">
                    🚫{' '}
                    {dockSnapshot.outboundFreeSlots === 0
                      ? `Bãi Tập Kết Xuất đã ĐẦY (${dockSnapshot.outboundTotalSlots}/${dockSnapshot.outboundTotalSlots} ô) — Không cho phép chứa thêm! Hãy gọi xe xuất bến trước.`
                      : `Bãi Tập Kết Xuất chỉ còn ${dockSnapshot.outboundFreeSlots} ô trống (không xếp chồng) — Vui lòng giảm số lượng hoặc xuất bến trước!`}
                  </div>
                )}
                <button
                  type="button"
                  disabled={
                    boxPickSubmitting ||
                    dockSnapshot.outboundFreeSlots === 0 ||
                    effectiveQty > dockSnapshot.outboundFreeSlots
                  }
                  onClick={() => {
                    const orderIdToPick = activeOrder.id;
                    const orderCodeToPick = activeOrder.code;
                    const orderZone = activeOrder.deliveryZone;
                    const skuToPick = inspectedBoxModal.sku;
                    const nameToPick = inspectedBoxModal.name;
                    const rackToPick = inspectedBoxModal.rackCode;
                    const tierToPick = inspectedBoxModal.tier;
                    const locationIdToPick = inspectedBoxModal.locationId;
                    const inventoryIdToPick = inspectedBoxModal.inventoryId;
                    const qtyToPick = effectiveQty;

                    const enqueued = internalRefs.current?.enqueueOrderPickFromRack?.(
                      orderCodeToPick,
                      skuToPick,
                      nameToPick,
                      qtyToPick,
                      rackToPick,
                      orderZone,
                      tierToPick
                    );
                    if (enqueued === false) return;

                    internalRefs.current?.focusShelfBox3D?.(null, 1, '', '', true);
                    setInspectedBoxModal(null);

                    if (onPickFromBoxRef.current) {
                      setBoxPickSubmitting(true);
                      Promise.resolve(
                        onPickFromBoxRef.current(
                          orderIdToPick,
                          skuToPick,
                          qtyToPick,
                          rackToPick,
                          tierToPick,
                          locationIdToPick,
                          inventoryIdToPick
                        )
                      )
                        .catch((err) => console.error('Pick sync error:', err))
                        .finally(() => setBoxPickSubmitting(false));
                    }
                  }}
                  className="w-full py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-black text-xs transition cursor-pointer shadow-md"
                >
                  {boxPickSubmitting
                    ? 'Đang gửi lệnh tới AMR...'
                    : dockSnapshot.outboundFreeSlots === 0
                      ? '🚫 Bãi Tập Kết Xuất Đã Đầy (0 ô trống)'
                      : `🤖 Gửi AMR lấy cho #${activeOrder.code} (${effectiveQty} thùng)`}
                </button>
              </div>
            )}
          </div>
        );
      })()}

      <ReturnsRtvModal
        open={returnsModalOpen}
        returnsCapacity={returnsCapacity}
        items={returnsZoneItems}
        selectedSku={returnsSelectedSku}
        onSelectSku={(sku, defaultQty) => {
          setReturnsSelectedSku(sku);
          setReturnsSelectedQty(defaultQty);
        }}
        selectedQty={returnsSelectedQty}
        onChangeQty={setReturnsSelectedQty}
        selectedSupplier={returnsSelectedSupplier}
        onChangeSupplier={setReturnsSelectedSupplier}
        errorText={returnsModalError}
        onClearError={() => setReturnsModalError('')}
        rtvQueue={rtvQueueSnapshot}
        busy={inboundQcBusy}
        onClose={() => setReturnsModalOpen(false)}
        onSubmitReturn={async (activeItem, effQty, supplier) => {
          setInboundQcBusy(true);
          try {
            internalRefs.current?.enqueueRtvReturnJob3D?.(
              activeItem.skuCode,
              activeItem.skuName,
              effQty,
              supplier
            );
            if (onResolveInboundQcDefectRef.current) {
              await onResolveInboundQcDefectRef.current(
                activeItem.skuCode,
                'RETURN_SUPPLIER',
                effQty
              );
            }
            setReturnsModalOpen(false);
          } finally {
            setInboundQcBusy(false);
          }
        }}
      />

      {inboundPurchaseModalOpen && (() => {
        const supplierConfigs: Record<string, { leadTime: number; discount: number; note: string }> = {
          'NCC Chiến Lược Kho (Giao ngay)': { leadTime: 2, discount: 1.0, note: 'Giá tiêu chuẩn • Xe giao về Dock Nhập ngay' },
          'Tổng Kho Miền Trung (Tiết kiệm 5%)': { leadTime: 4, discount: 0.95, note: 'Chiết khấu 5% • Giao lô số lượng lớn' },
          'NCC Express 24/7': { leadTime: 1, discount: 1.05, note: 'Ưu tiên hỏa tốc +5% phí nhập' },
        };
        const supCfg = supplierConfigs[inboundSupplier] || supplierConfigs['NCC Chiến Lược Kho (Giao ngay)'];

        const skuMap = new Map<
          string,
          { skuCode: string; skuName: string; unitPrice: number; category: string; currentStock: number }
        >();
        (configuredSkus || []).forEach((s: any) => {
          const code = String(s.skuCode || s.code || '');
          if (!code) return;
          skuMap.set(code, {
            skuCode: code,
            skuName: String(s.skuName || s.name || code),
            unitPrice: Number(s.costPrice || s.unitPrice || 150000),
            category: String(s.category || 'B').toUpperCase(),
            currentStock: 0,
          });
        });
        (backendInventory || []).forEach((inv: any) => {
          const code = String(inv.skuCode || '');
          if (!code) return;
          const cur = skuMap.get(code);
          if (cur) {
            cur.currentStock += Number(inv.actualQty || 0);
          } else {
            skuMap.set(code, {
              skuCode: code,
              skuName: String(inv.skuName || code),
              unitPrice: Number(inv.unitPrice || 150000),
              category: String(inv.category || 'B').toUpperCase(),
              currentStock: Number(inv.actualQty || 0),
            });
          }
        });
        const skuList = Array.from(skuMap.values());
        const chosenItems = skuList
          .map((s) => {
            const qty = Math.max(0, Math.floor(Number(inboundPurchaseQtys[s.skuCode] || 0)));
            const effPrice = Math.round(s.unitPrice * supCfg.discount);
            return { ...s, quantity: qty, effPrice, lineTotal: qty * effPrice };
          })
          .filter((x) => x.quantity > 0);
        const grandTotalCost = chosenItems.reduce((sum, x) => sum + x.lineTotal, 0);
        const totalBoxes = chosenItems.reduce((sum, x) => sum + x.quantity, 0);
        const overBudget = grandTotalCost > Number(teamBudget || 0);
        const effectiveInboundCap = Math.max(6, Math.min(18, Math.round(Number(inboundCapacity ?? 18))));
        const currentInboundCount = (backendInventory || [])
          .filter((inv: any) => !inv.locationId && Number(inv.actualQty || 0) > 0)
          .reduce((sum: number, inv: any) => sum + Math.floor(Number(inv.actualQty || 0)), 0);
        const remainingInboundSlots = Math.max(0, effectiveInboundCap - currentInboundCount);
        const overPadCapacity = totalBoxes > remainingInboundSlots;

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
            <div className="w-full max-w-2xl bg-white border border-slate-200 text-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
              <div className="px-4 py-3 bg-indigo-50/90 border-b border-indigo-100 flex items-center justify-between">
                <div>
                  <div className="font-black text-sm text-indigo-800">
                    🛒 Nhập Hàng Từ Nhà Cung Cấp Về Bãi Tập Kết Inbound
                  </div>
                  <div className="text-[11px] text-slate-600 mt-0.5">
                    Chọn số lượng thùng cần nhập — Xe tải xanh sẽ chở về Cửa Dock Nhập & xếp vào Bãi Tập Kết để bạn phân bổ lên kệ.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setInboundPurchaseModalOpen(false)}
                  className="text-slate-500 hover:text-slate-800 px-2 py-1 rounded-lg hover:bg-indigo-100 text-xs font-bold cursor-pointer"
                >
                  ✕
                </button>
              </div>

              <div className="p-4 space-y-3 overflow-y-auto bg-white">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-2.5 rounded-xl bg-emerald-50/80 border border-emerald-200">
                    <div className="text-[10px] font-bold uppercase text-emerald-700">Ngân sách khả dụng</div>
                    <div className="text-base font-black text-emerald-700 mt-0.5">
                      {Number(teamBudget || 0).toLocaleString()}đ
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="text-[10px] font-bold uppercase text-slate-500 mb-1">Nhà cung cấp</div>
                    <select
                      value={inboundSupplier}
                      onChange={(e) => setInboundSupplier(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-semibold text-slate-800 focus:outline-none focus:border-indigo-500"
                    >
                      {Object.keys(supplierConfigs).map((sup) => (
                        <option key={sup} value={sup}>
                          {sup}
                        </option>
                      ))}
                    </select>
                    <div className="text-[10px] text-indigo-600 font-medium mt-1">{supCfg.note}</div>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-bold text-slate-700">
                    <span>Danh sách mặt hàng đã cấu hình ({skuList.length} SKU):</span>
                    <button
                      type="button"
                      onClick={() => setInboundPurchaseQtys({})}
                      className="text-indigo-600 hover:underline cursor-pointer"
                    >
                      Đặt lại SL = 0
                    </button>
                  </div>
                  {skuList.length === 0 ? (
                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-center text-slate-500 text-xs">
                      Chưa có danh mục SKU nào trong phòng thi này.
                    </div>
                  ) : (
                    <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
                      {skuList.map((s) => {
                        const qty = Number(inboundPurchaseQtys[s.skuCode] || 0);
                        const effPrice = Math.round(s.unitPrice * supCfg.discount);
                        return (
                          <div
                            key={s.skuCode}
                            className={`flex items-center justify-between gap-2 p-2.5 rounded-xl border transition ${qty > 0
                                ? 'bg-indigo-50 border-indigo-400 shadow-xs'
                                : 'bg-slate-50/70 border-slate-200 hover:bg-slate-50'
                              }`}
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <span className="font-mono font-black text-indigo-700 text-xs">{s.skuCode}</span>
                                <span className="px-1.5 py-0.5 rounded bg-white border border-slate-200 text-[9px] font-bold text-slate-600">
                                  Nhóm {s.category}
                                </span>
                                <span className="text-[10px] text-slate-500">Tồn kho: {s.currentStock} thùng</span>
                              </div>
                              <div className="text-xs font-semibold text-slate-800 truncate mt-0.5">{s.skuName}</div>
                              <div className="text-[11px] text-amber-700 font-semibold">
                                Giá nhập: {effPrice.toLocaleString()}đ / thùng
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() =>
                                  setInboundPurchaseQtys((prev) => ({
                                    ...prev,
                                    [s.skuCode]: Math.max(0, (prev[s.skuCode] || 0) - 5),
                                  }))
                                }
                                className="px-2 py-1 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 text-[10px] font-bold cursor-pointer"
                              >
                                -5
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setInboundPurchaseQtys((prev) => ({
                                    ...prev,
                                    [s.skuCode]: Math.max(0, (prev[s.skuCode] || 0) - 1),
                                  }))
                                }
                                className="w-7 h-7 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 font-black cursor-pointer"
                              >
                                −
                              </button>
                              <input
                                type="number"
                                min={0}
                                value={qty}
                                onChange={(e) =>
                                  setInboundPurchaseQtys((prev) => ({
                                    ...prev,
                                    [s.skuCode]: Math.max(0, Math.floor(Number(e.target.value) || 0)),
                                  }))
                                }
                                className="w-14 text-center py-1 rounded-lg bg-white border border-slate-300 font-mono font-black text-slate-800 text-xs focus:outline-none focus:border-indigo-500"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  setInboundPurchaseQtys((prev) => ({
                                    ...prev,
                                    [s.skuCode]: (prev[s.skuCode] || 0) + 1,
                                  }))
                                }
                                className="w-7 h-7 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 font-black cursor-pointer"
                              >
                                +
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setInboundPurchaseQtys((prev) => ({
                                    ...prev,
                                    [s.skuCode]: (prev[s.skuCode] || 0) + 5,
                                  }))
                                }
                                className="px-2 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-[10px] font-bold text-indigo-700 cursor-pointer"
                              >
                                +5
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {inboundPurchaseError && (
                  <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                    ⚠️ {inboundPurchaseError}
                  </div>
                )}
              </div>

              <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-[11px] text-slate-600">
                    Tổng đặt: <strong className={overPadCapacity ? 'text-rose-600' : 'text-indigo-700'}>{totalBoxes} thùng</strong> ({chosenItems.length} SKU) · Trống trên Bãi Nhập:{' '}
                    <strong className={remainingInboundSlots === 0 ? 'text-rose-600' : 'text-emerald-700'}>
                      {remainingInboundSlots}/{effectiveInboundCap} ô
                    </strong>
                    {overPadCapacity && (
                      <span className="ml-1 text-rose-600 font-bold">
                        (Vượt ô trống — không xếp chồng!)
                      </span>
                    )}
                  </div>
                  <div className={`text-sm font-black ${overBudget ? 'text-rose-600' : 'text-amber-700'}`}>
                    Thành tiền: {grandTotalCost.toLocaleString()}đ {overBudget ? '(Vượt ngân sách!)' : ''}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setInboundPurchaseModalOpen(false)}
                    className="px-3 py-2 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 text-xs font-bold cursor-pointer"
                  >
                    Đóng
                  </button>
                  <button
                    type="button"
                    disabled={chosenItems.length === 0 || overBudget || overPadCapacity || inboundPurchaseBusy}
                    onClick={async () => {
                      setInboundPurchaseError('');
                      setInboundPurchaseBusy(true);
                      try {
                        chosenItems.forEach((it) => {
                          skuSupplierMapRef.current[it.skuCode] = inboundSupplier;
                        });
                        if (onInboundPurchaseRef.current) {
                          const res = await onInboundPurchaseRef.current({
                            supplierName: inboundSupplier,
                            leadTimeSeconds: supCfg.leadTime,
                            autoDeliver: isSoloMode !== false,
                            items: chosenItems.map((it) => ({
                              skuCode: it.skuCode,
                              skuName: it.skuName,
                              quantity: it.quantity,
                              unitPrice: it.effPrice,
                              category: it.category,
                            })),
                          });
                          if (res?.delivered !== false) {
                            internalRefs.current?.spawnMoreInbound?.(totalBoxes, chosenItems);
                            setInboundPanelOpen(true);
                          }
                        } else {
                          internalRefs.current?.spawnMoreInbound?.(totalBoxes, chosenItems);
                        }
                        setInboundPurchaseQtys({});
                        setInboundPurchaseModalOpen(false);
                      } catch (err: any) {
                        setInboundPurchaseError(
                          err?.response?.data?.message || err?.message || 'Không thể đặt nhập hàng'
                        );
                      } finally {
                        setInboundPurchaseBusy(false);
                      }
                    }}
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white text-xs font-black transition cursor-pointer shadow-sm"
                  >
                    {inboundPurchaseBusy
                      ? '⏳ Đang gửi lệnh nhập...'
                      : isSoloMode === false
                        ? '📨 Gửi Role 3 duyệt nhập hàng'
                        : `🚛 Đặt Nhập & Chở Về Bãi (${totalBoxes} thùng)`}
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {dispatchModalOpen && (() => {
        const fleet = (vehicles || []).length > 0 ? vehicles! : [];
        const activeOrdersList = (backendOrders || []).filter(
          (o: any) => !['DELIVERED', 'CANCELLED', 'FAILED_DELIVERY'].includes(String(o.status || '').toUpperCase())
        );

        const dockVehicle =
          fleet.find((v: any) => v.id === dockSnapshot.vehicleId || v.status === 'LOADING') || null;
        const isAtDock = ['arrive', 'loading', 'ready_depart'].includes(dockSnapshot.state);
        const isInTransit = ['leave', 'delivering', 'returning'].includes(dockSnapshot.state);

        const orderWeightKg = (o: any) => {
          const totalQty = (o.items || []).reduce((s: number, it: any) => s + Number(it.requiredQty || 0), 0);
          return Math.max(0.8, totalQty * 0.8);
        };

        const chosenOrders = activeOrdersList.filter((o: any) => selectedOrderIdsToAssign.includes(o.id));
        const chosenWeightKg = chosenOrders.reduce((s: number, o: any) => s + orderWeightKg(o), 0);
        const maxCap = Number(dockVehicle?.maxWeightKg || dockSnapshot.maxWeightKg || 1500);
        const isOverweight = chosenWeightKg > maxCap;

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
            <div className="w-full max-w-3xl bg-white border border-slate-200 text-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
              <div className="px-4 py-3 bg-amber-50/90 border-b border-amber-100 flex items-center justify-between">
                <div>
                  <div className="font-black text-sm text-amber-800">
                    🚚 Điều Phối Cửa Dock Xuất Hàng: Gọi Xe → Gán Đơn → Xuất Bến
                  </div>
                  <div className="text-[11px] text-slate-600 mt-0.5">
                    Xe không tự ý gọi và không tự ý đi. Hãy gọi xe vào Dock, chọn đơn nào lên xe đó, đợi bốc hàng và bấm <strong>Xuất bến / Xe đi</strong>.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDispatchModalOpen(false)}
                  className="text-slate-500 hover:text-slate-800 px-2 py-1 rounded-lg hover:bg-amber-100 text-xs font-bold cursor-pointer"
                >
                  ✕
                </button>
              </div>

              <div className="p-4 space-y-4 overflow-y-auto bg-white">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="text-2xl">🚛</span>
                    <div>
                      <div className="text-xs font-black text-slate-900">
                        {isAtDock
                          ? `Xe đang tại Cửa Dock: ${dockSnapshot.vehicleCode || dockVehicle?.code || 'XE-01'} (Tối đa ${maxCap} kg)`
                          : isInTransit
                            ? `Xe ${dockSnapshot.vehicleCode || ''} đang di chuyển giao hàng tới Khu ${dockSnapshot.dest}`
                            : 'Cửa Dock Xuất Hàng hiện đang TRỐNG — Chưa có xe'}
                      </div>
                      <div className="text-[11px] text-slate-600 mt-0.5">
                        {isAtDock ? (
                          <>
                            Đơn đã gán:{' '}
                            <strong className="text-amber-700">
                              {dockSnapshot.assignedOrderCodes.length > 0
                                ? dockSnapshot.assignedOrderCodes.join(', ')
                                : 'Chưa gán đơn'}
                            </strong>{' '}
                            • Đã bốc lên thùng xe:{' '}
                            <strong className="text-emerald-700">{dockSnapshot.loadedCount} thùng</strong> • Trạng thái:{' '}
                            <span className="text-sky-700 font-bold">
                              {dockSnapshot.state === 'ready_depart'
                                ? 'Sẵn sàng xuất bến!'
                                : dockSnapshot.state === 'loading'
                                  ? 'NV Bốc xếp đang bốc hàng...'
                                  : 'Đang lùi xe vào Dock...'}
                            </span>
                          </>
                        ) : (
                          'Bước 1: Chọn phương tiện khả dụng bên dưới và bấm "Gọi xe vào Dock".'
                        )}
                      </div>
                    </div>
                  </div>
                  {isAtDock && dockSnapshot.loadedCount === 0 && (
                    <button
                      type="button"
                      disabled={dispatchBusy}
                      onClick={async () => {
                        setDispatchError('');
                        setDispatchBusy(true);
                        try {
                          if (onRecallVehicleFromDockRef.current && (dockSnapshot.vehicleId || dockVehicle?.id)) {
                            await onRecallVehicleFromDockRef.current(dockSnapshot.vehicleId || dockVehicle.id);
                          }
                          internalRefs.current?.recallOutboundTruck?.();
                          setSelectedOrderIdsToAssign([]);
                        } catch (err: any) {
                          setDispatchError(err?.response?.data?.message || err?.message || 'Lỗi thu hồi xe');
                        } finally {
                          setDispatchBusy(false);
                        }
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-[11px] font-bold text-slate-700 cursor-pointer"
                    >
                      ↩ Thu hồi xe khỏi Dock
                    </button>
                  )}
                </div>

                <div className="p-3 rounded-xl bg-indigo-50/70 border border-indigo-200 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-[11px] font-black uppercase tracking-wider text-indigo-900">
                      📋 Bảng Bàn Giao Hàng Tại Bãi Xuất Từ Role 4 ({dockSnapshot.stagedSlotsManifest?.length || 0}/
                      {dockSnapshot.outboundTotalSlots} ô có hàng)
                    </div>
                    <span className="text-[10px] font-semibold text-indigo-700">
                      Role 5 dựa vào thông tin Ô • SKU • Lô/HSD • Đơn • Tuyến giao bên dưới để gom chuyến & chọn xe phù hợp
                    </span>
                  </div>
                  {!dockSnapshot.stagedSlotsManifest || dockSnapshot.stagedSlotsManifest.length === 0 ? (
                    <div className="p-2.5 rounded-lg bg-white/80 border border-indigo-100 text-[11px] text-slate-500 text-center">
                      Hiện chưa có kiện hàng nào nằm tại ô tập kết xuất (TK-01..TK-{dockSnapshot.outboundTotalSlots}). Khi Role 4 KCS xong tại băng chuyền và chọn vị trí ô bãi xuất, thông tin lô hàng sẽ hiển thị tại đây.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-1.5 max-h-36 overflow-y-auto pr-1">
                      {dockSnapshot.stagedSlotsManifest.map((st) => (
                        <div
                          key={st.slotCode}
                          className="p-2 rounded-lg bg-white border border-indigo-200 flex items-center justify-between gap-2 text-[10px]"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1 flex-wrap">
                              <span className="px-1.5 py-0.2 rounded bg-indigo-600 text-white font-mono font-black">
                                {st.slotCode}
                              </span>
                              {st.orderCode && (
                                <span className="font-mono font-black text-slate-900">#{st.orderCode}</span>
                              )}
                              {st.priority !== 'NORMAL' && (
                                <span className="px-1 py-0.2 rounded bg-rose-100 text-rose-700 font-bold text-[8px]">
                                  {st.priority}
                                </span>
                              )}
                              {st.isNearDock && (
                                <span className="px-1 py-0.2 rounded bg-amber-100 text-amber-800 font-bold text-[8px]">
                                  Gần Dock
                                </span>
                              )}
                            </div>
                            <div className="font-bold text-slate-800 truncate mt-0.5">
                              {st.skuCode} · {st.skuName}
                            </div>
                            <div className="text-[9px] text-slate-500 truncate">
                              📍 {st.deliveryZone} • HSD: {st.lotExpDays}n{' '}
                              {st.handoverVerified ? '• ✓ Đủ TT' : '• ⚠️ Thiếu TT'}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <div className="text-[11px] font-black uppercase tracking-wider text-sky-700">
                    Bước 1 · Chọn & Gọi Xe Vào Dock ({fleet.length} phương tiện)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {fleet.map((v: any) => {
                      const isThisAtDock = dockSnapshot.vehicleId === v.id || (dockSnapshot.state !== 'away' && v.status === 'LOADING');
                      const canCall = dockSnapshot.state === 'away' && (v.status === 'AVAILABLE' || v.status === 'LOADING');
                      return (
                        <div
                          key={v.id}
                          className={`p-2.5 rounded-xl border flex flex-col justify-between gap-2 ${isThisAtDock
                              ? 'bg-amber-50 border-amber-400 shadow-xs'
                              : v.status === 'IN_TRANSIT'
                                ? 'bg-slate-50 border-slate-200 opacity-75'
                                : 'bg-white border-slate-200'
                            }`}
                        >
                          <div>
                            <div className="flex items-center justify-between">
                              <span className="font-mono font-black text-slate-900 text-xs">{v.code}</span>
                              <span
                                className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${isThisAtDock
                                    ? 'bg-amber-500 text-white'
                                    : v.status === 'AVAILABLE'
                                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                      : 'bg-sky-50 text-sky-700 border border-sky-200'
                                  }`}
                              >
                                {isThisAtDock
                                  ? 'ĐANG ĐỖ TẠI DOCK'
                                  : v.status === 'AVAILABLE'
                                    ? 'Sẵn sàng'
                                    : v.status}
                              </span>
                            </div>
                            <div className="text-[10px] text-slate-600 mt-1">
                              Loại: {v.type} • Tải: <strong className="text-slate-800">{Number(v.maxWeightKg).toLocaleString()} kg</strong>
                            </div>
                            <div className="text-[10px] text-slate-500">
                              Cước: {Number(v.costPerKm).toLocaleString()}đ/km
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={!canCall || dispatchBusy}
                            onClick={async () => {
                              setDispatchError('');
                              setDispatchBusy(true);
                              try {
                                let tripId = '';
                                if (onCallVehicleToDockRef.current) {
                                  const res = await onCallVehicleToDockRef.current(v.id);
                                  tripId = res?.trip?.id || '';
                                }
                                internalRefs.current?.callVehicle3D?.(
                                  { id: v.id, code: v.code, maxWeightKg: Number(v.maxWeightKg || 1500) },
                                  tripId
                                );
                                setSelectedOrderIdsToAssign([]);
                              } catch (err: any) {
                                setDispatchError(
                                  err?.response?.data?.message || err?.message || 'Không thể gọi xe vào Dock'
                                );
                              } finally {
                                setDispatchBusy(false);
                              }
                            }}
                            className={`w-full py-1.5 rounded-lg font-bold text-[11px] transition cursor-pointer ${isThisAtDock
                                ? 'bg-amber-100 text-amber-800 border border-amber-300'
                                : canCall
                                  ? 'bg-sky-600 hover:bg-sky-700 text-white'
                                  : 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed'
                              }`}
                          >
                            {isThisAtDock ? '✓ Đang đỗ tại Dock' : '📞 Gọi xe vào Dock'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-[11px] font-black uppercase tracking-wider text-emerald-700">
                      Bước 2 · Gán Đơn Lên Xe {dockSnapshot.vehicleCode ? `(${dockSnapshot.vehicleCode})` : '(Cần gọi xe trước)'}
                    </div>
                    {isAtDock && (
                      <div className={`text-[11px] font-bold ${isOverweight ? 'text-rose-600' : 'text-slate-600'}`}>
                        Tải trọng đã chọn: <strong>{chosenWeightKg.toFixed(1)} kg</strong> / {maxCap} kg
                      </div>
                    )}
                  </div>

                  {activeOrdersList.length === 0 ? (
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-center text-slate-500 text-xs">
                      Không còn đơn hàng chờ xuất bến.
                    </div>
                  ) : (
                    <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
                      {activeOrdersList.map((ord: any) => {
                        const info = dockSnapshot.stagedByOrder[ord.code] || {
                          stagedCount: 0,
                          inPipelineCount: 0,
                          slots: [],
                          skus: [],
                        };
                        const isChecked = selectedOrderIdsToAssign.includes(ord.id);
                        const isAlreadyAssignedOnTruck = dockSnapshot.assignedOrderCodes.includes(ord.code);
                        const totalRequiredBoxes = (ord.items || []).reduce(
                          (s: number, it: any) => s + Number(it.requiredQty || 0),
                          0
                        );
                        const estKg = orderWeightKg(ord);
                        return (
                          <label
                            key={ord.id}
                            className={`flex items-center justify-between gap-2 p-2.5 rounded-xl border transition cursor-pointer ${isAlreadyAssignedOnTruck
                                ? 'bg-emerald-50 border-emerald-400'
                                : isChecked
                                  ? 'bg-sky-50 border-sky-400'
                                  : 'bg-slate-50/80 border-slate-200 hover:bg-slate-100/80'
                              }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <input
                                type="checkbox"
                                disabled={!isAtDock}
                                checked={isChecked || isAlreadyAssignedOnTruck}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setSelectedOrderIdsToAssign((prev) =>
                                      prev.includes(ord.id) ? prev : [...prev, ord.id]
                                    );
                                  } else {
                                    setSelectedOrderIdsToAssign((prev) => prev.filter((id) => id !== ord.id));
                                  }
                                }}
                                className="w-4 h-4 accent-sky-600 shrink-0"
                              />
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="font-mono font-black text-slate-900 text-xs">{ord.code}</span>
                                  {ord.priority !== 'NORMAL' && (
                                    <span className="px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200 text-[9px] font-bold">
                                      {ord.priority}
                                    </span>
                                  )}
                                  <span className="text-[10px] text-amber-700 font-semibold">
                                    📍 {ord.deliveryZone || 'Khu A'}
                                  </span>
                                  {isAlreadyAssignedOnTruck && (
                                    <span className="px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[9px] font-bold">
                                      ĐÃ GÁN LÊN {dockSnapshot.vehicleCode}
                                    </span>
                                  )}
                                </div>
                                <div className="text-[11px] text-slate-600 truncate mt-0.5">
                                  {ord.customerName} • {totalRequiredBoxes} thùng (~{estKg.toFixed(1)}kg) •{' '}
                                  <span className="text-emerald-700 font-bold">
                                    +{Number(ord.totalValue || 0).toLocaleString()}đ
                                  </span>
                                </div>
                              </div>
                            </div>
                            <div className="text-right shrink-0">
                              {info.stagedCount > 0 ? (
                                <span className="inline-block px-2 py-0.5 rounded-lg bg-emerald-50 border border-emerald-300 text-emerald-700 text-[10px] font-bold">
                                  ✓ Đủ hàng ở {info.slots.join(', ')} ({info.stagedCount} thùng)
                                </span>
                              ) : info.inPipelineCount > 0 ? (
                                <span className="inline-block px-2 py-0.5 rounded-lg bg-amber-50 border border-amber-300 text-amber-700 text-[10px] font-bold">
                                  ⏳ Đang qua KCS/Đóng gói ({info.inPipelineCount})
                                </span>
                              ) : (
                                <span className="inline-block px-2 py-0.5 rounded-lg bg-white border border-slate-200 text-slate-500 text-[10px]">
                                  Chưa lấy hàng tại Kệ
                                </span>
                              )}
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  )}

                  {isAtDock && (
                    <button
                      type="button"
                      disabled={selectedOrderIdsToAssign.length === 0 || isOverweight || dispatchBusy}
                      onClick={async () => {
                        setDispatchError('');
                        setDispatchBusy(true);
                        try {
                          const targetVehicleId = dockSnapshot.vehicleId || dockVehicle?.id;
                          const finalIds = Array.from(
                            new Set([...dockSnapshot.assignedOrderIds, ...selectedOrderIdsToAssign])
                          );
                          const finalOrders = activeOrdersList.filter((o: any) => finalIds.includes(o.id));
                          let tripId = dockSnapshot.tripId;
                          if (onAssignOrdersToVehicleRef.current && targetVehicleId) {
                            const res = await onAssignOrdersToVehicleRef.current(
                              targetVehicleId,
                              finalIds,
                              dockSnapshot.tripId || undefined
                            );
                            tripId = res?.trip?.id || tripId;
                          }
                          internalRefs.current?.assignOrdersToTruck3D?.(
                            finalOrders.map((o: any) => ({
                              id: o.id,
                              code: o.code,
                              deliveryZone: o.deliveryZone,
                            })),
                            tripId
                          );
                          setSelectedOrderIdsToAssign(finalIds);
                        } catch (err: any) {
                          setDispatchError(err?.response?.data?.message || err?.message || 'Lỗi gán đơn lên xe');
                        } finally {
                          setDispatchBusy(false);
                        }
                      }}
                      className="w-full py-2 px-4 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-40 text-white font-black text-xs transition cursor-pointer shadow-xs"
                    >
                      {dispatchBusy
                        ? '⏳ Đang gán đơn & điều phối NV bốc xếp...'
                        : `📦 Xác Nhận Gán ${selectedOrderIdsToAssign.length} Đơn Lên Xe & Cho NV Bốc Hàng`}
                    </button>
                  )}
                </div>

                {dispatchError && (
                  <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                    ⚠️ {dispatchError}
                  </div>
                )}
              </div>

              <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <div className="text-[11px] text-slate-600">
                  {isAtDock ? (
                    dockSnapshot.assignedOrderCodes.length === 0 ? (
                      'Hãy tích chọn đơn ở Bước 2 và ấn Gán đơn lên xe'
                    ) : dockSnapshot.state === 'loading' ? (
                      `NV đang bốc đơn ${dockSnapshot.assignedOrderCodes.join(', ')} (${dockSnapshot.loadedCount} thùng đã lên xe)...`
                    ) : (
                      `✅ Xe ${dockSnapshot.vehicleCode} đã sẵn sàng xuất bến giao ${dockSnapshot.assignedOrderCodes.join(', ')} (${dockSnapshot.loadedCount} thùng)!`
                    )
                  ) : (
                    'Hãy gọi 1 xe vào Dock ở Bước 1'
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setDispatchModalOpen(false)}
                    className="px-3 py-2 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 text-xs font-bold cursor-pointer"
                  >
                    Đóng
                  </button>
                  <button
                    type="button"
                    disabled={
                      !isAtDock ||
                      dockSnapshot.assignedOrderCodes.length === 0 ||
                      (dockSnapshot.state !== 'ready_depart' && dockSnapshot.loadedCount === 0) ||
                      dispatchBusy
                    }
                    onClick={async () => {
                      setDispatchError('');
                      setDispatchBusy(true);
                      try {
                        if (onDepartTruckRef.current) {
                          await onDepartTruckRef.current(
                            dockSnapshot.tripId || undefined,
                            dockSnapshot.vehicleId || dockVehicle?.id
                          );
                        }
                        internalRefs.current?.departOutboundTruck?.();
                        setSelectedOrderIdsToAssign([]);
                        setDispatchModalOpen(false);
                      } catch (err: any) {
                        setDispatchError(
                          err?.response?.data?.message || err?.message || 'Không thể cho xe xuất bến'
                        );
                      } finally {
                        setDispatchBusy(false);
                      }
                    }}
                    className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white font-black text-xs transition cursor-pointer shadow-sm"
                  >
                    {dispatchBusy ? '⏳ Đang xuất bến...' : '🚀 Xuất Bến / Xe Đi Ngay'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};


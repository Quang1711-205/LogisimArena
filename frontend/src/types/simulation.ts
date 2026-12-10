export type RoomStatus = 'WAITING' | 'RUNNING' | 'PAUSED' | 'FINISHED' | 'CANCELLED';

export type StorageStrategy = 'FIFO' | 'FEFO' | 'LIFO' | 'ABC_OPTIMIZED';
export type StorageCondition = 'NORMAL' | 'COOL' | 'COLD';
export type IncidentSeverity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export type StorageLocationType = 'RACK_SHELF' | 'PALLET' | 'HIGH_TIER' | 'FLOOR';
export type AllowedCargoType = 'ALL' | 'NORMAL' | 'FRAGILE' | 'COLD' | 'HEAVY';
export type CapacityUnitType = 'CARTONS' | 'WEIGHT_KG' | 'VOLUME_L';
export type LocationStatusType = 'EMPTY' | 'IN_USE' | 'FULL' | 'MAINTENANCE';

export interface StorageLocationConfig {
  locationCode: string;
  locationType: StorageLocationType;
  allowedCargo: AllowedCargoType;
  capacityUnit: CapacityUnitType;
  maxCapacity: number;
  status: LocationStatusType;
}

export interface CategoryStorageRules {
  enabled?: boolean;
  categoryA: StorageStrategy;
  categoryB: StorageStrategy;
  categoryC: StorageStrategy;
  perishable: StorageStrategy;
}

export interface ZoneConfig {
  type: 'RECEIVING' | 'STORAGE' | 'PICKING' | 'PACKING' | 'DISPATCH' | 'RETURNS';
  name: string;
  capacity: number;
  description: string;
}

export interface WarehouseConfig {
  rows: number;
  columns: number;
  tiers?: number;
  conveyorCount?: number;
  locationCapacity: number;
  capacityUnit?: CapacityUnitType;
  totalSlots?: number;
  zones?: ZoneConfig[];
  storageStrategy?: StorageStrategy;
  categoryStorageRules?: CategoryStorageRules;
  locationConfigs?: Record<string, StorageLocationConfig>;
}

export type UnitMeasureType =
  | 'CARTON'
  | 'BOX'
  | 'PACK'
  | 'BLISTER'
  | 'BAG'
  | 'TUBE'
  | 'BOTTLE'
  | 'PALLET'
  | 'PIECE'
  | 'CAI'
  | 'SET'
  | 'EA'
  | 'PCS'
  | 'KG'
  | 'GRAM'
  | 'TON'
  | 'LITER'
  | 'M'
  | 'M2'
  | 'M3'
  | 'SERVICE_TIME'
  | 'SERVICE_HOUR'
  | 'SERVICE_DAY'
  | 'SERVICE_MONTH'
  | (string & {});

export interface SkuConfig {
  skuCode: string;
  skuName: string;
  category: 'CATEGORY_A' | 'CATEGORY_B' | 'CATEGORY_C' | string;
  unitMeasure?: UnitMeasureType;
  unitWeightKg?: number;
  unitVolumeL?: number;
  costPrice?: number;
  unitPrice: number;
  sellingPrice?: number;
  initialQty: number;
  safetyStock?: number;
  shelfLifeDays?: number;
  expirationDays?: number;
  expirationDate?: string;
  tier?: number;
  fefoPriority?: 'EXPIRING_SOON' | 'OPTIMAL' | 'LONG_LIFE';
  storageCondition?: StorageCondition;
  isFragile?: boolean;
  assignedLocation?: string;
}

export type OrderPriorityType = 'URGENT' | 'HIGH' | 'NORMAL' | 'VIP' | 'ECONOMY';

export interface PredefinedOrderItem {
  skuCode: string;
  skuName: string;
  quantity: number;
  unitPrice?: number;
  costPrice?: number;
}

export interface PredefinedOrder {
  code: string;
  customerName: string;
  priority: OrderPriorityType;
  releaseMinute: number;
  slaMinutes: number;
  latePenalty: number;
  deliveryZone: string;
  items: PredefinedOrderItem[];
  totalRevenue: number;
}

export interface OrderWaveConfig {
  waveMinute: number;
  orderCount: number;
  priorityDistribution: {
    normalPct: number;
    urgentPct: number;
    vipPct: number;
  };
  deliveryZones: string[];
}

export interface OrdersConfig {
  generationMode: 'PREDEFINED_ORDERS' | 'TIMED_WAVES' | 'BATCH_AT_START';
  totalOrders: number;
  slaMinutes: number;
  latePenaltyRate: number;
  waves: OrderWaveConfig[];
  predefinedOrders?: PredefinedOrder[];
}

export interface WorkforceConfig {
  pickingAmrsCount?: number;
  stagingAmrsCount?: number;
  amrSpeedMps?: number;
  amrHourlyCost?: number;

  inspectorsCount?: number;
  dockWorkersCount?: number;
  pickersCount: number;
  packersCount: number;
  hourlyWage: number;
  pickingSpeedPerMin: number;
}

export type VehicleCapacityMode =
  | 'CARTON'
  | 'VOLUME'
  | 'WEIGHT'
  | 'CARTON_WEIGHT'
  | 'WEIGHT_VOLUME';

export interface VehicleConfig {
  code: string;
  name?: string;
  type: string;
  capacityMode?: VehicleCapacityMode;
  maxWeightKg: number;
  maxVolumeL: number;
  maxCartons?: number;
  costPerKm: number;
  description?: string;
}

export type IncidentCategory =
  | 'ORDER_SURGE'
  | 'ROBOT_BREAKDOWN'
  | 'CONVEYOR_BREAKDOWN'
  | 'VEHICLE_BREAKDOWN'
  | 'INVENTORY_AUDIT'
  | 'WAREHOUSE_EQUIPMENT';

export type IncidentActionEffect =
  | 'NONE'
  | 'DISPATCH_RESCUE_3PL'
  | 'DELAY_ORDERS'
  | 'SPAWN_EXTRA_ORDERS'
  | 'OVERTIME_BOOST';

export interface IncidentOption {
  code: string;
  label: string;
  costImpact: number;
  delayMinutes?: number;
  actionEffect?: IncidentActionEffect;
  extraOrdersCount?: number;
  description: string;
}

export interface IncidentConfig {
  minute: number;
  triggerMode?: 'FIXED' | 'RANDOM';
  minMinute?: number;
  maxMinute?: number;
  code: string;
  title: string;
  category?: IncidentCategory;
  delayMinutes?: number;
  repairDurationMinutes?: number;
  repairCost?: number;
  substituteTransferCost?: number;
  penaltyAmount?: number;
  description: string;
  severity?: IncidentSeverity;
  targetScope?: 'ALL_TEAMS' | 'RANDOM_TEAM';
  timeoutSeconds: number;
  surgeOrders?: PredefinedOrder[];
  options: IncidentOption[];
}

export interface Role1RubricWeights {
  defectDetection: number;
  defectResolution: number;
  poReconciliation: number;
  receivingSpeed: number;
}

export interface Role2RubricWeights {
  slotting: number;
  replenishment: number;
  expiryMgmt: number;
  padClearance: number;
  inventoryAccuracy: number;
}

export interface Role3RubricWeights {
  slackPriority: number;
  pickAccuracy: number;
  fefoCompliance: number;
  pickEfficiency: number;
  shortageHandling: number;
}

export interface Role4RubricWeights {
  beltKcs: number;
  stagingSlots: number;
  handoverManifest: number;
  conveyorPace: number;
  stagingCapacity: number;
}

export interface Role5RubricWeights {
  transportCost: number;
  routeConsolidation: number;
  departureTiming: number;
  incidentHandling: number;
  riskBuffer: number;
}

export interface RoleRubricsConfig {
  role1: Role1RubricWeights;
  role2: Role2RubricWeights;
  role3: Role3RubricWeights;
  role4: Role4RubricWeights;
  role5: Role5RubricWeights;
}

export const DEFAULT_ROLE_RUBRICS: RoleRubricsConfig = {
  role1: {
    defectDetection: 35,
    defectResolution: 30,
    poReconciliation: 20,
    receivingSpeed: 15,
  },
  role2: {
    slotting: 35,
    replenishment: 25,
    expiryMgmt: 15,
    padClearance: 15,
    inventoryAccuracy: 10,
  },
  role3: {
    slackPriority: 30,
    pickAccuracy: 25,
    fefoCompliance: 20,
    pickEfficiency: 15,
    shortageHandling: 10,
  },
  role4: {
    beltKcs: 30,
    stagingSlots: 30,
    handoverManifest: 15,
    conveyorPace: 15,
    stagingCapacity: 10,
  },
  role5: {
    transportCost: 25,
    routeConsolidation: 25,
    departureTiming: 20,
    incidentHandling: 20,
    riskBuffer: 10,
  },
};

export interface SoloStageWeightsConfig {
  role1: number;
  role2: number;
  role3: number;
  role4: number;
  role5: number;
}

export const DEFAULT_SOLO_STAGE_WEIGHTS: SoloStageWeightsConfig = {
  role1: 20,
  role2: 20,
  role3: 20,
  role4: 20,
  role5: 20,
};

export interface ScoringWeightsConfig {
  orderAccuracy: number;
  onTimeDelivery: number;
  costEfficiency: number;
  inventoryAccuracy: number;
  cycleTime: number;
  greenLogistics: number;
  individualRoleWeightPct?: number;
  soloProcessWeightPct?: number;
  soloStageWeights?: SoloStageWeightsConfig;
  roleRubrics?: RoleRubricsConfig;
}

export type TeamAssignmentMode = 'MANUAL' | 'AUTO' | 'SELF_SELECT';

export interface RoomConfigSnapshot {
  scenarioName: string;
  description?: string;
  durationMinutes: number;
  simulationTimeRatio: number;
  initialBudget: number;
  teamCount?: number;
  maxMembersPerTeam?: number;
  teamAssignmentMode?: TeamAssignmentMode;
  joinDeadline?: string;
  scheduledOpenAt?: string;
  leaderboardMode?: 'PUBLIC' | 'TEACHER_ONLY';

  warehouse: WarehouseConfig;

  skus: SkuConfig[];
  inboundDefectMode?: 'COUNT' | 'PERCENT';
  inboundDefectCount?: number;
  inboundDefectPercent?: number;

  ordersConfig?: OrdersConfig;

  workforce?: WorkforceConfig;
  vehicles: VehicleConfig[];
  allowOutsource3PL?: boolean;

  enableIncidents?: boolean;
  incidents: IncidentConfig[];

  scoringWeights?: ScoringWeightsConfig;
}

export interface TeamMember {
  id: string;
  userId: string;
  userName: string;
  role: string;
  isReady: boolean;
}

export interface Team {
  id: string;
  name: string;
  budget: number;
  revenue: number;
  totalCost: number;
  profit: number;
  score: number;
  isSubmitted?: boolean;
  submittedAt?: string | null;
  submittedElapsedSeconds?: number | null;
  submittedSimMinute?: number | null;
  submittedBy?: string | null;
  finalJudgeScore?: number | null;
  members?: TeamMember[];
}

export interface Room {
  id: string;
  roomCode: string;
  roomName: string;
  teacherId?: string;
  status: RoomStatus;
  durationMinutes: number;
  remainingSeconds: number;
  elapsedSeconds: number;
  showLiveLeaderboard: boolean;
  configSnapshot?: RoomConfigSnapshot | null;
  teams?: Team[];
  createdAt: string;
  updatedAt: string;
}

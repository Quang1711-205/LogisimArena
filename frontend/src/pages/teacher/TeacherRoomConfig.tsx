import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Sliders,
  Boxes,
  Truck,
  Coins,
  Warehouse,
  AlertTriangle,
  ArrowLeft,
  Save,
  CheckCircle2,
  RefreshCw,
  Radio,
  FileText,
  Users,
  Target,
  Clock,
  Layers,
  Search,
  Filter,
  Library,
  CheckSquare,
  Square,
  Zap,
  X,
  Trash2,
  Plus,
  RotateCcw,
  Bot,
  Calendar,
  Tag,
  DollarSign,
  Cpu,
  ListPlus,
  Eye,
  Award,
} from 'lucide-react';
import { api } from '../../services/api';
import { RoomOrdersStep, sanitizePredefinedOrdersWithSkus } from '../../components/teacher/RoomOrdersStep';
import { RoomVehiclesSection } from '../../components/teacher/RoomVehiclesSection';
import { RoomIncidentsStep } from '../../components/teacher/RoomIncidentsStep';
import { Warehouse3DPreviewModal } from '../../components/teacher/Warehouse3DPreviewModal';
import {
  RoomScoringRubricStep,
  areAllRoleRubricsValid,
  ensureRoleRubrics,
  ensureSoloStageWeights,
} from '../../components/teacher/RoomScoringRubricStep';
import {
  Room,
  RoomConfigSnapshot,
  SkuConfig,
  ScoringWeightsConfig,
  DEFAULT_ROLE_RUBRICS,
  DEFAULT_SOLO_STAGE_WEIGHTS,
  OrdersConfig,
  WorkforceConfig,
  VehicleConfig,
  IncidentConfig,
  PredefinedOrder,
  OrderPriorityType,
  TeamAssignmentMode,
  ZoneConfig,
  StorageStrategy,
  CapacityUnitType,
  CategoryStorageRules,
  StorageLocationConfig,
} from '../../types/simulation';
import { DEFAULT_SCENARIO_1111, DEFAULT_WAREHOUSE_ZONES } from '../../data/defaultScenarios';
import { MASTER_PRODUCTS_CATALOG, MasterProduct } from '../../data/masterProductsCatalog';
import { WarehouseConfigPanel } from '../../components/teacher/WarehouseConfigPanel';
import { RoomProductsStep } from '../../components/teacher/RoomProductsStep';

export const TeacherRoomConfig: React.FC = () => {
  const { roomId } = useParams<{ roomId: string }>();
  const navigate = useNavigate();

  const [room, setRoom] = useState<Room | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<number>(1);
  const [show3DPreview, setShow3DPreview] = useState(false);

  const [roomName, setRoomName] = useState('');
  const [roomDescription, setRoomDescription] = useState('');
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [durationInput, setDurationInput] = useState('60');
  const [teamCount, setTeamCount] = useState(2);
  const [initialBudget, setInitialBudget] = useState(20000000);
  const [budgetInput, setBudgetInput] = useState('20000000');
  const [maxMembersPerTeam, setMaxMembersPerTeam] = useState(3);
  const [teamAssignmentMode, setTeamAssignmentMode] = useState<TeamAssignmentMode>('SELF_SELECT');
  const [joinDeadline, setJoinDeadline] = useState('');
  const [leaderboardMode, setLeaderboardMode] = useState<'PUBLIC' | 'TEACHER_ONLY'>('PUBLIC');

  const [storageStrategy, setStorageStrategy] = useState<StorageStrategy>('ABC_OPTIMIZED');
  const [warehouseRows, setWarehouseRows] = useState(4);
  const [warehouseCols, setWarehouseCols] = useState(5);
  const [warehouseTiers, setWarehouseTiers] = useState(3);
  const [conveyorCount, setConveyorCount] = useState(2);
  const [locationCapacity, setLocationCapacity] = useState(100);
  const [capacityUnit, setCapacityUnit] = useState<CapacityUnitType>('CARTONS');
  const [categoryStorageRules, setCategoryStorageRules] = useState<CategoryStorageRules>({
    enabled: false,
    categoryA: 'ABC_OPTIMIZED',
    categoryB: 'FIFO',
    categoryC: 'FIFO',
    perishable: 'FEFO',
  });
  const [zones, setZones] = useState<ZoneConfig[]>(DEFAULT_WAREHOUSE_ZONES);
  const [locationConfigs, setLocationConfigs] = useState<Record<string, StorageLocationConfig>>({});

  const [skus, setSkus] = useState<SkuConfig[]>([]);
  const [isCatalogModalOpen, setIsCatalogModalOpen] = useState(false);
  const [catalogSearch, setCatalogSearch] = useState('');
  const [catalogIndustry, setCatalogIndustry] = useState<string>('ALL');
  const [inboundDefectMode, setInboundDefectMode] = useState<'COUNT' | 'PERCENT'>('COUNT');
  const [inboundDefectCount, setInboundDefectCount] = useState<number>(0);
  const [inboundDefectPercent, setInboundDefectPercent] = useState<number>(0);

  const [orderMode, setOrderMode] = useState<'PREDEFINED' | 'WAVES'>('PREDEFINED');
  const [predefinedOrders, setPredefinedOrders] = useState<PredefinedOrder[]>([]);
  const [isAddOrderOpen, setIsAddOrderOpen] = useState(false);
  const [newOrderCode, setNewOrderCode] = useState('');
  const [newOrderCustomer, setNewOrderCustomer] = useState('');
  const [newOrderPriority, setNewOrderPriority] = useState<OrderPriorityType>('URGENT');
  const [newOrderReleaseMin, setNewOrderReleaseMin] = useState(0);
  const [newOrderSlaMin, setNewOrderSlaMin] = useState(25);
  const [newOrderPenalty, setNewOrderPenalty] = useState(200000);
  const [newOrderZone, setNewOrderZone] = useState('Khu vực A (Nội thành)');
  const [newOrderSku, setNewOrderSku] = useState('');
  const [newOrderQty, setNewOrderQty] = useState(2);
  const [slaMinutes, setSlaMinutes] = useState(35);
  const [latePenaltyRate, setLatePenaltyRate] = useState(200000);

  const [vehicles, setVehicles] = useState<VehicleConfig[]>(DEFAULT_SCENARIO_1111.vehicles || []);
  const [allowOutsource3PL, setAllowOutsource3PL] = useState<boolean>(true);
  const [enableIncidents, setEnableIncidents] = useState<boolean>(false);
  const [incidents, setIncidents] = useState<IncidentConfig[]>(
    JSON.parse(JSON.stringify(DEFAULT_SCENARIO_1111.incidents || []))
  );
  const [workforce, setWorkforce] = useState<WorkforceConfig>({
    pickingAmrsCount: 2,
    stagingAmrsCount: 2,
    amrSpeedMps: 1.5,
    amrHourlyCost: 12000,
    inspectorsCount: 2,
    dockWorkersCount: 4,
    pickersCount: 2,
    packersCount: 2,
    hourlyWage: 35000,
    pickingSpeedPerMin: 3,
  });

  const [scoringWeights, setScoringWeights] = useState<ScoringWeightsConfig>({
    orderAccuracy: 25,
    onTimeDelivery: 20,
    costEfficiency: 20,
    inventoryAccuracy: 15,
    cycleTime: 10,
    greenLogistics: 10,
    individualRoleWeightPct: 70,
    soloProcessWeightPct: 100,
    soloStageWeights: { ...DEFAULT_SOLO_STAGE_WEIGHTS },
    roleRubrics: JSON.parse(JSON.stringify(DEFAULT_ROLE_RUBRICS)),
  });

  const fetchRoom = async () => {
    if (!roomId) return;
    setLoading(true);
    try {
      const res = await api.get(`/rooms/${roomId}`);
      setRoom(res.data);
      setRoomName(res.data.roomName);
      const loadedDuration = res.data.durationMinutes || 60;
      setDurationMinutes(loadedDuration);
      setDurationInput(String(loadedDuration));
      setTeamCount(res.data.teams?.length || (res.data.configSnapshot as any)?.teamCount || 2);

      const cfg: RoomConfigSnapshot = res.data.configSnapshot || DEFAULT_SCENARIO_1111;
      setRoomDescription(cfg.description || '');
      const loadedBudget = cfg.initialBudget || Number(res.data.teams?.[0]?.budget) || 20000000;
      setInitialBudget(loadedBudget);
      setBudgetInput(String(loadedBudget));
      setMaxMembersPerTeam(Math.min(5, Math.max(1, cfg.maxMembersPerTeam || 3)));
      setTeamAssignmentMode('SELF_SELECT');
      setJoinDeadline(cfg.scheduledOpenAt || cfg.joinDeadline || '');
      setLeaderboardMode(cfg.leaderboardMode || 'PUBLIC');
      setStorageStrategy(cfg.warehouse?.storageStrategy || 'ABC_OPTIMIZED');
      setWarehouseRows(cfg.warehouse?.rows || 4);
      setWarehouseCols(cfg.warehouse?.columns || 5);
      setWarehouseTiers(cfg.warehouse?.tiers || 3);
      setConveyorCount(cfg.warehouse?.conveyorCount || 2);
      setLocationCapacity(cfg.warehouse?.locationCapacity || 100);
      setCapacityUnit(cfg.warehouse?.capacityUnit || 'CARTONS');
      if (cfg.warehouse?.categoryStorageRules) setCategoryStorageRules(cfg.warehouse.categoryStorageRules);
      if (cfg.warehouse?.locationConfigs) setLocationConfigs(cfg.warehouse.locationConfigs);
      setZones(cfg.warehouse?.zones && cfg.warehouse.zones.length > 0 ? cfg.warehouse.zones : DEFAULT_WAREHOUSE_ZONES);
      const loadedSkus = cfg.skus && cfg.skus.length > 0 ? cfg.skus : DEFAULT_SCENARIO_1111.skus;
      setSkus(loadedSkus);
      setInboundDefectMode(cfg.inboundDefectMode || 'COUNT');
      setInboundDefectCount(Number(cfg.inboundDefectCount ?? 0));
      setInboundDefectPercent(Number(cfg.inboundDefectPercent ?? 0));
      if (cfg.ordersConfig) {
        setSlaMinutes(cfg.ordersConfig.slaMinutes);
        setLatePenaltyRate(cfg.ordersConfig.latePenaltyRate);
        const rawOrders = cfg.ordersConfig.predefinedOrders || DEFAULT_SCENARIO_1111.ordersConfig?.predefinedOrders || [];
        const { sanitized } = sanitizePredefinedOrdersWithSkus(rawOrders, loadedSkus);
        setPredefinedOrders(sanitized);
      }
      if (cfg.workforce) setWorkforce(cfg.workforce);
      if (cfg.vehicles) setVehicles(cfg.vehicles);
      if (cfg.allowOutsource3PL !== undefined) setAllowOutsource3PL(cfg.allowOutsource3PL);
      setEnableIncidents(Boolean(cfg.enableIncidents));
      setIncidents(
        Array.isArray(cfg.incidents)
          ? cfg.incidents
          : JSON.parse(JSON.stringify(DEFAULT_SCENARIO_1111.incidents || []))
      );
      if (cfg.scoringWeights) {
        setScoringWeights({
          ...cfg.scoringWeights,
          individualRoleWeightPct: cfg.scoringWeights.individualRoleWeightPct ?? 70,
          soloProcessWeightPct: cfg.scoringWeights.soloProcessWeightPct ?? 100,
          soloStageWeights: ensureSoloStageWeights(cfg.scoringWeights),
          roleRubrics: ensureRoleRubrics(cfg.scoringWeights),
        });
      }
    } catch (err) {
      console.error('Lỗi khi tải thông tin cấu hình phòng:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRoom();
  }, [roomId]);

  useEffect(() => {
    if (skus.length === 0 || predefinedOrders.length === 0) return;
    const { sanitized, changed } = sanitizePredefinedOrdersWithSkus(predefinedOrders, skus);
    if (changed) {
      setPredefinedOrders(sanitized);
    }
  }, [skus]);

  const handleSkuQtyChange = (index: number, val: number) => {
    const updated = [...skus];
    updated[index].initialQty = Math.max(0, val);
    setSkus(updated);
  };

  const handleSkuSafetyStockChange = (index: number, val: number) => {
    const updated = [...skus];
    updated[index].safetyStock = Math.max(0, val);
    setSkus(updated);
  };

  const handleSkuExpDaysChange = (index: number, val: number) => {
    const updated = [...skus];
    updated[index].expirationDays = Math.max(1, val);
    setSkus(updated);
  };

  const handleSkuTierChange = (index: number, val: number) => {
    const updated = [...skus];
    updated[index].tier = val;
    setSkus(updated);
  };

  const handleSkuCostChange = (index: number, val: number) => {
    const updated = [...skus];
    updated[index].costPrice = Math.max(0, val);
    setSkus(updated);
  };

  const handleSkuPriceChange = (index: number, val: number) => {
    const updated = [...skus];
    updated[index].unitPrice = Math.max(0, val);
    setSkus(updated);
  };

  const handleRemoveSku = (index: number) => {
    setSkus(skus.filter((_, i) => i !== index));
  };

  const handleQuickPickN = (targetCount: number = 25) => {
    const industries: ('ELECTRONICS' | 'APPLIANCES' | 'FMCG' | 'PHARMA_COLD' | 'LIFESTYLE')[] = [
      'ELECTRONICS',
      'APPLIANCES',
      'FMCG',
      'PHARMA_COLD',
      'LIFESTYLE',
    ];
    const perIndustry = Math.floor(targetCount / industries.length);
    let remainder = targetCount % industries.length;

    const picked: SkuConfig[] = [];
    industries.forEach((ind) => {
      const quota = perIndustry + (remainder > 0 ? 1 : 0);
      if (remainder > 0) remainder--;
      const itemsInInd = MASTER_PRODUCTS_CATALOG.filter((p) => p.industry === ind);
      itemsInInd.slice(0, quota).forEach((p) => {
        const { industry, industryName, description, ...sku } = p;
        picked.push({
          ...sku,
          assignedLocation: `R0${(picked.length % warehouseRows) + 1}-C0${(picked.length % warehouseCols) + 1}`,
        });
      });
    });
    setSkus(picked);
  };

  const handleToggleCatalogSku = (product: MasterProduct) => {
    const exists = skus.some((s) => s.skuCode === product.skuCode);
    if (exists) {
      setSkus(skus.filter((s) => s.skuCode !== product.skuCode));
    } else {
      const { industry, industryName, description, ...skuData } = product;
      setSkus([
        ...skus,
        {
          ...skuData,
          assignedLocation: `R0${(skus.length % warehouseRows) + 1}-C0${(skus.length % warehouseCols) + 1}`,
        },
      ]);
    }
  };

  const handleSelectAllCatalog = () => {
    const all = MASTER_PRODUCTS_CATALOG.map((p, idx) => {
      const { industry, industryName, description, ...sku } = p;
      return {
        ...sku,
        assignedLocation: `R0${(idx % warehouseRows) + 1}-C0${(idx % warehouseCols) + 1}`,
      };
    });
    setSkus(all);
  };

  const handleDeselectAllCatalog = () => {
    setSkus([]);
  };

  const filteredCatalog = MASTER_PRODUCTS_CATALOG.filter((product) => {
    const matchesIndustry = catalogIndustry === 'ALL' || product.industry === catalogIndustry;
    const q = catalogSearch.toLowerCase().trim();
    const matchesSearch =
      !q ||
      product.skuCode.toLowerCase().includes(q) ||
      product.skuName.toLowerCase().includes(q) ||
      product.description.toLowerCase().includes(q) ||
      product.industryName.toLowerCase().includes(q);
    return matchesIndustry && matchesSearch;
  });

  const totalInventoryUnits = skus.reduce((sum, item) => sum + (Number(item.initialQty) || 0), 0);
  const totalInventoryValue = skus.reduce((sum, item) => sum + (Number(item.initialQty) * Number(item.unitPrice) || 0), 0);

  const handleAddPredefinedOrder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newOrderCustomer.trim() || !newOrderSku) {
      alert('Vui lòng nhập tên khách hàng và chọn ít nhất 1 sản phẩm');
      return;
    }
    const foundSku = skus.find((s) => s.skuCode === newOrderSku);
    const skuName = foundSku ? foundSku.skuName : newOrderSku;
    const unitPrice = foundSku ? foundSku.unitPrice : 500000;
    const costPrice = foundSku?.costPrice || Math.round(unitPrice * 0.7);
    const totalRev = unitPrice * newOrderQty;
    const orderCode = newOrderCode.trim().toUpperCase() || `ORD-${String(predefinedOrders.length + 1).padStart(3, '0')}`;

    const newOrder: PredefinedOrder = {
      code: orderCode,
      customerName: newOrderCustomer.trim(),
      priority: newOrderPriority,
      releaseMinute: Number(newOrderReleaseMin),
      slaMinutes: Number(newOrderSlaMin),
      latePenalty: Number(newOrderPenalty),
      deliveryZone: newOrderZone,
      items: [
        {
          skuCode: newOrderSku,
          skuName,
          quantity: Number(newOrderQty),
          unitPrice,
          costPrice,
        },
      ],
      totalRevenue: totalRev,
    };

    setPredefinedOrders([...predefinedOrders, newOrder]);
    setIsAddOrderOpen(false);
    setNewOrderCustomer('');
    setNewOrderCode('');
  };

  const handleLoadSampleOrders = (count: number = 10) => {
    if (DEFAULT_SCENARIO_1111.ordersConfig?.predefinedOrders) {
      const samples = DEFAULT_SCENARIO_1111.ordersConfig.predefinedOrders.slice(0, count);
      setPredefinedOrders(JSON.parse(JSON.stringify(samples)));
    }
  };

  const handleSaveConfig = async () => {
    if (!roomId || !room) return;
    if (!areAllRoleRubricsValid(scoringWeights, maxMembersPerTeam)) {
      alert(
        'Tổng điểm các tiêu chí trong mỗi Role (Role 1 -> Role 5) phải đúng bằng 100 điểm (và tỷ trọng 5 khâu Solo = 100%)! Vui lòng kiểm tra lại tại tab "7. Thang điểm chấm (5 Role)".'
      );
      setActiveTab(7);
      return;
    }
    setSaving(true);
    try {
      const safeDuration = Math.max(5, Math.min(240, Number(durationInput) || durationMinutes || 60));
      const safeBudget = Math.max(0, Number(budgetInput) || initialBudget || 0);
      setDurationMinutes(safeDuration);
      setDurationInput(String(safeDuration));
      setInitialBudget(safeBudget);
      setBudgetInput(String(safeBudget));

      const { sanitized: syncedPredefinedOrders } = sanitizePredefinedOrdersWithSkus(predefinedOrders, skus);
      setPredefinedOrders(syncedPredefinedOrders);

      const existingConfig = room.configSnapshot || DEFAULT_SCENARIO_1111;
      const updatedConfig: RoomConfigSnapshot = {
        ...existingConfig,
        scenarioName: roomName,
        description: roomDescription,
        durationMinutes: safeDuration,
        initialBudget: safeBudget,
        maxMembersPerTeam,
        teamAssignmentMode: 'SELF_SELECT',
        scheduledOpenAt: joinDeadline || undefined,
        joinDeadline: joinDeadline || undefined,
        leaderboardMode,
        warehouse: {
          ...existingConfig.warehouse,
          rows: warehouseRows,
          columns: warehouseCols,
          tiers: warehouseTiers,
          conveyorCount,
          totalSlots: warehouseRows * warehouseCols * warehouseTiers,
          locationCapacity,
          capacityUnit,
          storageStrategy,
          categoryStorageRules,
          zones: zones.map((z) =>
            z.type === 'STORAGE'
              ? { ...z, capacity: warehouseRows * warehouseCols * warehouseTiers * locationCapacity }
              : z,
          ),
          locationConfigs,
        },
        skus,
        inboundDefectMode,
        inboundDefectCount,
        inboundDefectPercent,
        ordersConfig: {
          ...(existingConfig.ordersConfig || DEFAULT_SCENARIO_1111.ordersConfig!),
          generationMode: orderMode === 'PREDEFINED' ? 'PREDEFINED_ORDERS' : (existingConfig.ordersConfig?.generationMode || 'TIMED_WAVES'),
          totalOrders: orderMode === 'PREDEFINED' ? syncedPredefinedOrders.length : (existingConfig.ordersConfig?.totalOrders || 10),
          slaMinutes,
          latePenaltyRate,
          predefinedOrders: syncedPredefinedOrders,
        },
        workforce,
        vehicles,
        allowOutsource3PL,
        enableIncidents,
        incidents,
        scoringWeights: {
          ...scoringWeights,
          soloProcessWeightPct: scoringWeights.soloProcessWeightPct ?? 100,
          soloStageWeights: ensureSoloStageWeights(scoringWeights),
          roleRubrics: ensureRoleRubrics(scoringWeights),
        },
      };

      await api.put(`/rooms/${roomId}/config`, {
        roomName,
        durationMinutes: safeDuration,
        teamCount,
        configSnapshot: updatedConfig,
      });

      alert('Đã cập nhật toàn bộ cấu hình kịch bản phòng mô phỏng thành công!');
      fetchRoom();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Lỗi khi lưu cấu hình');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center text-slate-500 text-xs font-bold">
        <RefreshCw className="w-6 h-6 animate-spin mx-auto text-emerald-600 mb-2" />
        Đang tải thông số kịch bản phòng...
      </div>
    );
  }

  if (!room) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center text-slate-500 text-xs font-bold">
        Không tìm thấy phòng mô phỏng.
      </div>
    );
  }

  const isLive = room.status === 'RUNNING';

  const totalWeight =
    scoringWeights.orderAccuracy +
    scoringWeights.onTimeDelivery +
    scoringWeights.costEfficiency +
    scoringWeights.inventoryAccuracy +
    scoringWeights.cycleTime +
    scoringWeights.greenLogistics;

  return (
    <div className="space-y-6 pb-16">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <button
            onClick={() => navigate('/teacher/rooms')}
            className="text-xs font-bold text-slate-500 hover:text-emerald-700 flex items-center gap-1 mb-1 transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Quay lại danh sách phòng</span>
          </button>
          <div className="flex items-center gap-3">
            <h1 className="ui-page-title text-slate-900">Cấu Hình Kịch Bản: {room.roomName}</h1>
            <span className="font-mono font-bold text-xs bg-emerald-100 text-emerald-800 px-2.5 py-0.5 rounded-full border border-emerald-300">
              PIN: {room.roomCode}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShow3DPreview(true)}
            className="px-3.5 py-2.5 rounded-xl bg-teal-50 hover:bg-teal-100 border border-teal-300 text-teal-800 text-xs font-extrabold transition flex items-center gap-1.5 shadow-2xs cursor-pointer"
            title="Xem trước mô phỏng 3D trực tiếp với cấu hình Kho, Robot AMR & Nhân sự hiện tại"
          >
            <Eye className="w-4 h-4 text-teal-600" />
            <span>Xem trước mô phỏng 3D</span>
          </button>
          <button
            onClick={() => navigate(`/teacher/rooms/${room.id}`)}
            className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs px-4 py-2.5 rounded-xl shadow-xs transition flex items-center gap-2"
          >
            <Radio className="w-4 h-4" />
            <span>Mở Bảng Điều Khiển Live</span>
          </button>
          <button
            onClick={handleSaveConfig}
            disabled={saving}
            className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-xs px-5 py-2.5 rounded-xl shadow-xs transition flex items-center gap-2"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Đang lưu...' : 'Lưu Toàn Bộ Cấu Hình'}</span>
          </button>
        </div>
      </div>

      {isLive && (
        <div className="bg-amber-50 border border-amber-300/80 rounded-2xl p-4 text-xs text-amber-800 font-medium flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
          <span>
            <strong>Lưu ý:</strong> Phòng này đang trong trạng thái <strong>RUNNING</strong>. Mọi chỉnh sửa về cấu hình
            kịch bản sẽ áp dụng cho vòng tiếp theo hoặc sau khi kết thúc ca mô phỏng.
          </span>
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-2xl p-1.5 shadow-xs flex items-center gap-1 overflow-x-auto">
        {[
          { id: 1, label: '1. Quy tắc & Vốn', icon: Coins },
          { id: 2, label: '2. Kho & Tầng kệ 3D', icon: Warehouse },
          { id: 3, label: `3. SKU & Tồn kho FEFO (${skus.length})`, icon: Boxes },
          { id: 4, label: `4. Đơn hàng & SLA (${orderMode === 'PREDEFINED' ? predefinedOrders.length : 'Waves'})`, icon: FileText },
          { id: 5, label: '5. Robot AMR, NPC & Xe', icon: Bot },
          {
            id: 6,
            label: `6. Sự kiện & Sự cố (${enableIncidents ? `Bật · ${incidents.length}` : 'Tắt'})`,
            icon: Zap,
          },
          { id: 7, label: '7. Thang điểm chấm (5 Role · 100đ)', icon: Award },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition shrink-0 ${
                isActive
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {activeTab === 1 && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-6">
          <h3 className="text-sm font-bold text-slate-850 uppercase tracking-wider pb-2 border-b border-slate-100 flex items-center gap-2">
            <Coins className="w-4 h-4 text-emerald-600" />
            <span>1. Thông Tin & Quy Tắc Phòng Mô Phỏng</span>
          </h3>

          <div className="space-y-3">
            <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-emerald-600" />
              <span>Thông tin phòng</span>
            </h4>
            <div className="grid grid-cols-1 gap-4 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1.5">Tên phòng mô phỏng</label>
                <input
                  type="text"
                  value={roomName}
                  onChange={(e) => setRoomName(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-slate-800"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1.5">Mục tiêu & Mô tả bối cảnh kịch bản</label>
                <textarea
                  rows={2}
                  value={roomDescription}
                  onChange={(e) => setRoomDescription(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-800"
                />
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 space-y-3">
            <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-emerald-600" />
              <span>Quy tắc trận đấu</span>
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1.5">Thời lượng mô phỏng (Phút)</label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={5}
                    max={240}
                    value={durationInput}
                    onChange={(e) => {
                      const raw = e.target.value;
                      setDurationInput(raw);
                      const parsed = Number(raw);
                      if (raw !== '' && !Number.isNaN(parsed)) {
                        setDurationMinutes(Math.max(5, Math.min(240, parsed)));
                      }
                    }}
                    onBlur={() => {
                      const clamped = Math.max(5, Math.min(240, Number(durationInput) || 60));
                      setDurationMinutes(clamped);
                      setDurationInput(String(clamped));
                    }}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs font-bold text-slate-800 focus:outline-hidden focus:border-emerald-500 focus:bg-white"
                  />
                  <span className="text-xs font-bold text-slate-500 shrink-0">phút</span>
                </div>
                <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                  {[30, 45, 60, 90].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        setDurationMinutes(m);
                        setDurationInput(String(m));
                      }}
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold border transition ${
                        durationMinutes === m
                          ? 'bg-emerald-50 border-emerald-400 text-emerald-800'
                          : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-50'
                      }`}
                    >
                      {m}p
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1.5">Số đội tham gia</label>
                <select
                  value={teamCount}
                  onChange={(e) => setTeamCount(Number(e.target.value))}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-slate-800 focus:outline-hidden focus:border-emerald-500 focus:bg-white"
                >
                  <option value={1}>1 Đội (Thực hành / Demo / Nhóm đơn)</option>
                  <option value={2}>2 Đội (Đội A, Đội B)</option>
                  <option value={3}>3 Đội (Đội A, Đội B, Đội C)</option>
                  <option value={4}>4 Đội (Đội A, Đội B, Đội C, Đội D)</option>
                  <option value={5}>5 Đội (Khuyến nghị tối ưu)</option>
                  <option value={6}>6 Đội (Lớp đông sinh viên)</option>
                  <option value={7}>7 Đội</option>
                  <option value={8}>8 Đội</option>
                </select>
                <span className="text-[11px] text-slate-500 block mt-1">
                  Hiện có {room.teams?.length || 0} đội trong phòng (có thể tăng/giảm trước khi bắt đầu).
                </span>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1.5">Số thành viên mỗi đội (Tối đa 5 vai trò Logistics)</label>
                <select
                  value={maxMembersPerTeam}
                  onChange={(e) => setMaxMembersPerTeam(Number(e.target.value))}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-slate-800 focus:outline-hidden focus:border-emerald-500 focus:bg-white"
                >
                  <option value={1}>1 Sinh viên / đội (Cá nhân - Kiêm đủ 5 Role từ A→Z)</option>
                  <option value={2}>2 Sinh viên / đội (Tồn kho & Kệ + Điều phối Vận tải)</option>
                  <option value={3}>3 Sinh viên / đội (Tồn kho • KCS & Bãi xuất • Vận tải)</option>
                  <option value={4}>4 Sinh viên / đội (Tiếp nhận KCS • Tồn kho • KCS Băng chuyền • Vận tải)</option>
                  <option value={5}>5 Sinh viên / đội (Đủ 5 Role chuẩn Online Judge: R1 Tiếp nhận • R2 Tồn kho • R3 Đơn/Lấy hàng • R4 KCS/Bãi xuất • R5 Vận tải)</option>
                </select>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1.5">Vốn ngân sách mỗi đội (VNĐ)</label>
                <input
                  type="number"
                  min={0}
                  step={1000000}
                  value={budgetInput}
                  onChange={(e) => {
                    const raw = e.target.value;
                    setBudgetInput(raw);
                    const parsed = Number(raw);
                    if (raw !== '' && !Number.isNaN(parsed)) {
                      setInitialBudget(Math.max(0, parsed));
                    }
                  }}
                  onBlur={() => {
                    const clamped = Math.max(0, Number(budgetInput) || 0);
                    setInitialBudget(clamped);
                    setBudgetInput(String(clamped));
                  }}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-slate-800 focus:outline-hidden focus:border-emerald-500 focus:bg-white"
                />
                <span className="text-[11px] text-emerald-700 font-bold block mt-1">
                  = {initialBudget.toLocaleString('vi-VN')} đ
                </span>
                <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                  {[
                    { label: '10tr', value: 10000000 },
                    { label: '20tr', value: 20000000 },
                    { label: '50tr', value: 50000000 },
                    { label: '100tr', value: 100000000 },
                  ].map((b) => (
                    <button
                      key={b.value}
                      type="button"
                      onClick={() => {
                        setInitialBudget(b.value);
                        setBudgetInput(String(b.value));
                      }}
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold border transition ${
                        initialBudget === b.value
                          ? 'bg-emerald-50 border-emerald-400 text-emerald-800'
                          : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-50'
                      }`}
                    >
                      {b.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 space-y-3">
            <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-emerald-600" />
              <span>Quy tắc tham gia</span>
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1.5">Phương thức chia đội</label>
                <div className="w-full bg-emerald-50/70 border border-emerald-200 rounded-xl px-3.5 py-2.5 text-xs font-bold text-emerald-900">
                  Sinh viên tự chọn: Nhập mã PIN, chọn đội & vai trò
                </div>
                <span className="text-[11px] text-slate-500 block mt-1">
                  Hệ thống tự động khóa vai trò đã có người chọn trong cùng đội. Khi giảng viên bấm Bắt đầu, mọi đội phải đủ sĩ số và không trùng vai trò.
                </span>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1.5">Thời gian mở phòng (Vào Sảnh Chờ)</label>
                <input
                  type="datetime-local"
                  value={joinDeadline}
                  onChange={(e) => setJoinDeadline(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-slate-800"
                />
                <span className="text-[11px] text-slate-400 block mt-1">
                  Để trống nếu mở sảnh chờ ngay lập tức. Nếu đặt giờ, sinh viên chỉ vào được sảnh chờ từ thời điểm này.
                </span>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 space-y-3">
            <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
              <Target className="w-3.5 h-3.5 text-emerald-600" />
              <span>Hiển thị kết quả</span>
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1.5">Chế độ hiển thị bảng xếp hạng</label>
                <select
                  value={leaderboardMode}
                  onChange={(e) => setLeaderboardMode(e.target.value as any)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-slate-800"
                >
                  <option value="PUBLIC">Công khai trực tiếp (Sinh viên xem được thứ hạng realtime)</option>
                  <option value="TEACHER_ONLY">Chỉ giảng viên xem (Bảo mật điểm số đến cuối trận)</option>
                </select>
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1.5">
                  {maxMembersPerTeam === 1
                    ? 'Công thức chấm điểm Cá nhân (1 SV kiêm đủ 5 Khâu)'
                    : `Công thức chấm điểm Thành viên Đội (${maxMembersPerTeam} SV / đội)`}
                </label>
                {maxMembersPerTeam === 1 ? (
                  <>
                    <select
                      value={scoringWeights.soloProcessWeightPct ?? 100}
                      onChange={(e) =>
                        setScoringWeights({
                          ...scoringWeights,
                          soloProcessWeightPct: Number(e.target.value),
                        })
                      }
                      className="w-full bg-indigo-50/70 border border-indigo-300 rounded-xl px-3.5 py-2.5 text-xs font-bold text-indigo-950"
                    >
                      <option value={100}>
                        100% Điểm Kỹ Thuật 5 Khâu (Tổng hợp có trọng số Role 1 → Role 5) — Khuyến nghị chuẩn Solo
                      </option>
                      <option value={80}>
                        80% Điểm Kỹ Thuật 5 Khâu + 20% KPI Kết Quả Đích (OTIF &amp; Lợi nhuận)
                      </option>
                      <option value={70}>
                        70% Điểm Kỹ Thuật 5 Khâu + 30% KPI Kết Quả Đích (OTIF &amp; Lợi nhuận)
                      </option>
                    </select>
                    <span className="text-[11px] text-indigo-700 font-medium block mt-1">
                      * Chế độ 1 SV/đội: Không tách "Điểm cá nhân vs Điểm đồng đội". Sinh viên được chấm xuyên suốt cả 5 khâu (có thể tùy chỉnh tỷ trọng % từng khâu ở Tab 6).
                    </span>
                  </>
                ) : (
                  <>
                    <select
                      value={scoringWeights.individualRoleWeightPct ?? 70}
                      onChange={(e) =>
                        setScoringWeights({
                          ...scoringWeights,
                          individualRoleWeightPct: Number(e.target.value),
                        })
                      }
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-slate-800"
                    >
                      <option value={70}>70% Điểm Role cá nhân + 30% Điểm Đội (Khuyến nghị chuẩn)</option>
                      <option value={80}>80% Điểm Role cá nhân + 20% Điểm Đội (Phân hóa cá nhân mạnh)</option>
                      <option value={60}>60% Điểm Role cá nhân + 40% Điểm Đội (Đề cao phối hợp nhóm)</option>
                      <option value={100}>100% Điểm Role cá nhân (Chấm độc lập tuyệt đối từng khâu)</option>
                    </select>
                    <span className="text-[11px] text-slate-500 block mt-1">
                      {maxMembersPerTeam === 5
                        ? '* 5 SV/đội: Mỗi SV giữ đúng 1 Role (R1..R5) và được chấm trên bảng 100đ của riêng Role đó + Điểm Đội.'
                        : maxMembersPerTeam === 4
                        ? '* 4 SV/đội: SV1 (R1) • SV2 (R2) • SV3 kiêm cụm (TB R3 + R4) • SV4 (R5).'
                        : maxMembersPerTeam === 3
                        ? '* 3 SV/đội: SV1 kiêm cụm Nhập & Kho (TB R1 + R2) • SV2 kiêm cụm Đơn & KCS Xuất (TB R3 + R4) • SV3 (R5 Vận tải).'
                        : '* 2 SV/đội: SV1 kiêm cụm Kho & Lấy hàng (TB R1 + R2 + R3) • SV2 kiêm cụm Bãi xuất & Vận tải (TB R4 + R5).'}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 2 && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-6">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
            <h3 className="ui-section-title text-slate-900 flex items-center gap-2">
              <Warehouse className="w-4 h-4 text-emerald-600" />
              <span>Quy mô kho bãi, Loại vị trí, Quy tắc & Phân khu 2D</span>
            </h3>
            <span className="text-xs font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full">
              Tổng {warehouseRows * warehouseCols * warehouseTiers} vị trí lưu trữ (Slots)
            </span>
          </div>

          <WarehouseConfigPanel
            warehouseRows={warehouseRows}
            setWarehouseRows={setWarehouseRows}
            warehouseCols={warehouseCols}
            setWarehouseCols={setWarehouseCols}
            warehouseTiers={warehouseTiers}
            setWarehouseTiers={setWarehouseTiers}
            conveyorCount={conveyorCount}
            setConveyorCount={setConveyorCount}
            locationCapacity={locationCapacity}
            setLocationCapacity={setLocationCapacity}
            capacityUnit={capacityUnit}
            setCapacityUnit={setCapacityUnit}
            storageStrategy={storageStrategy}
            setStorageStrategy={setStorageStrategy}
            categoryStorageRules={categoryStorageRules}
            setCategoryStorageRules={setCategoryStorageRules}
            zones={zones}
            setZones={setZones}
            locationConfigs={locationConfigs}
            setLocationConfigs={setLocationConfigs}
            onOpen3DPreview={() => setShow3DPreview(true)}
          />
        </div>
      )}

      {activeTab === 3 && (
        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 shadow-xs">
          <RoomProductsStep
            skus={skus}
            setSkus={setSkus}
            inboundCapacity={zones.find((z) => z.type === 'RECEIVING')?.capacity ?? 18}
            totalRackSlots={warehouseRows * warehouseCols * warehouseTiers}
            inboundDefectMode={inboundDefectMode}
            setInboundDefectMode={setInboundDefectMode}
            inboundDefectCount={inboundDefectCount}
            setInboundDefectCount={setInboundDefectCount}
            inboundDefectPercent={inboundDefectPercent}
            setInboundDefectPercent={setInboundDefectPercent}
          />
        </div>
      )}

      {activeTab === 4 && (
        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 shadow-xs">
          <RoomOrdersStep
            predefinedOrders={predefinedOrders}
            setPredefinedOrders={setPredefinedOrders}
            defaultSlaMinutes={slaMinutes}
            defaultLatePenaltyRate={latePenaltyRate}
            skus={skus}
          />
        </div>
      )}

      {activeTab === 5 && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-6">
          <div className="pb-3 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="ui-section-title text-slate-900 flex items-center gap-2">
                <Bot className="w-5 h-5 text-emerald-600" />
                <span>Nguồn Lực Vận Hành: Robot AMR, Nhân Sự NPC & Đội Xe</span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Phân chia đội Robot AMR tự hành (Picking, Staging), nhân sự NPC kho (KCS Áo đỏ, Dock Áo xanh, Pickers, Packers) và đội xe cấp cho mỗi đội.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShow3DPreview(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-xs transition shrink-0 cursor-pointer"
            >
              <Eye className="w-4 h-4" />
              <span>Xem trước AMR & Nhân sự trên 3D</span>
            </button>
          </div>

          <div className="p-4 rounded-xl border border-indigo-200 bg-indigo-50/40 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-indigo-900 uppercase tracking-wider flex items-center gap-1.5">
                <Cpu className="w-4 h-4 text-indigo-600" />
                <span>1. Đội Robot Tự Hành AMR (Autonomous Mobile Robots)</span>
              </h4>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 border border-indigo-200">
                Tự động hóa kho 3D
              </span>
            </div>
            <p className="text-[11px] text-slate-600">
              Robot AMR di chuyển theo line kẻ sàn vật lý, nâng hạ thùng hàng tại các tầng kệ T1-T3 chuyển ra băng chuyền và vận chuyển vào 12 ô tập kết TK01-TK12.
            </p>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
              <div>
                <label className="text-slate-700 font-bold block mb-1">AMR Lấy hàng kệ (Picking AMRs)</label>
                <input
                  type="number"
                  min={1}
                  max={6}
                  value={workforce.pickingAmrsCount || 2}
                  onChange={(e) => setWorkforce({ ...workforce, pickingAmrsCount: Number(e.target.value) })}
                  className="w-full bg-white border border-indigo-200 rounded-lg p-2 font-bold text-indigo-900"
                />
                <span className="text-[10px] text-slate-400 block mt-1">Xe vàng có cột nâng kẹp</span>
              </div>

              <div>
                <label className="text-slate-700 font-bold block mb-1">AMR Vùng đệm (Staging AMRs)</label>
                <input
                  type="number"
                  min={1}
                  max={6}
                  value={workforce.stagingAmrsCount || 2}
                  onChange={(e) => setWorkforce({ ...workforce, stagingAmrsCount: Number(e.target.value) })}
                  className="w-full bg-white border border-indigo-200 rounded-lg p-2 font-bold text-indigo-900"
                />
                <span className="text-[10px] text-slate-400 block mt-1">Chở hàng sang ô TK01-TK12</span>
              </div>

              <div>
                <label className="text-slate-700 font-bold block mb-1">Tốc độ di chuyển (m/s)</label>
                <input
                  type="number"
                  step={0.1}
                  min={0.5}
                  max={3.0}
                  value={workforce.amrSpeedMps || 1.5}
                  onChange={(e) => setWorkforce({ ...workforce, amrSpeedMps: Number(e.target.value) })}
                  className="w-full bg-white border border-slate-200 rounded-lg p-2 font-bold"
                />
                <span className="text-[10px] text-slate-400 block mt-1">Vận tốc line navigation</span>
              </div>

              <div>
                <label className="text-slate-700 font-bold block mb-1">Chi phí vận hành AMR (đ/giờ)</label>
                <input
                  type="number"
                  step={1000}
                  value={workforce.amrHourlyCost || 12000}
                  onChange={(e) => setWorkforce({ ...workforce, amrHourlyCost: Number(e.target.value) })}
                  className="w-full bg-white border border-slate-200 rounded-lg p-2 font-bold"
                />
                <span className="text-[10px] text-slate-400 block mt-1">Điện năng & bảo trì P&L</span>
              </div>
            </div>
          </div>

          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-3">
            <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
              <Users className="w-4 h-4 text-emerald-600" />
              <span>2. Đội Ngũ Nhân Sự Kho (NPC Nhân Viên)</span>
            </h4>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3 text-xs">
              <div>
                <label className="text-slate-600 font-medium block mb-1">NPC KCS Băng chuyền</label>
                <input
                  type="number"
                  min={1}
                  max={6}
                  value={workforce.inspectorsCount || 2}
                  onChange={(e) => setWorkforce({ ...workforce, inspectorsCount: Number(e.target.value) })}
                  className="w-full bg-white border border-slate-200 rounded-lg p-2 font-bold text-rose-800"
                  title="NPC áo đỏ kiểm định laser"
                />
                <span className="text-[10px] text-rose-600 font-bold block mt-1">{workforce.inspectorsCount || 2} NPC Áo đỏ (Khu 2)</span>
              </div>

              <div>
                <label className="text-slate-600 font-medium block mb-1">NPC Bốc xếp Dock xe</label>
                <input
                  type="number"
                  min={1}
                  max={8}
                  value={workforce.dockWorkersCount || 4}
                  onChange={(e) => setWorkforce({ ...workforce, dockWorkersCount: Number(e.target.value) })}
                  className="w-full bg-white border border-slate-200 rounded-lg p-2 font-bold text-emerald-800"
                  title="NPC áo xanh bốc xếp dock"
                />
                <span className="text-[10px] text-emerald-600 font-bold block mt-1">{workforce.dockWorkersCount || 4} NPC Áo xanh lá (Khu 3)</span>
              </div>

              <div>
                <label className="text-slate-600 font-medium block mb-1">NV Châm kệ / Nhập kho</label>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={workforce.pickersCount}
                  onChange={(e) => setWorkforce({ ...workforce, pickersCount: Number(e.target.value) })}
                  className="w-full bg-white border border-slate-200 rounded-lg p-2 font-bold text-sky-800"
                />
                <span className="text-[10px] text-sky-600 font-bold block mt-1">{workforce.pickersCount || 2} NPC Áo xanh lam (Châm kệ Khu 1)</span>
              </div>

              <div>
                <label className="text-slate-600 font-medium block mb-1">Nhân viên đóng gói</label>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={workforce.packersCount}
                  onChange={(e) => setWorkforce({ ...workforce, packersCount: Number(e.target.value) })}
                  className="w-full bg-white border border-slate-200 rounded-lg p-2 font-bold text-purple-800"
                />
                <span className="text-[10px] text-purple-600 font-bold block mt-1">{workforce.packersCount || 2} NPC Áo tím (Khu 2)</span>
              </div>

              <div>
                <label className="text-slate-600 font-medium block mb-1">Năng suất (món/p)</label>
                <input
                  type="number"
                  min={1}
                  value={workforce.pickingSpeedPerMin}
                  onChange={(e) => setWorkforce({ ...workforce, pickingSpeedPerMin: Number(e.target.value) })}
                  className="w-full bg-white border border-slate-200 rounded-lg p-2 font-bold"
                />
                <span className="text-[10px] text-slate-400 block mt-1">Tốc độ thao tác</span>
              </div>

              <div>
                <label className="text-slate-600 font-medium block mb-1">Lương nhân sự (đ/h)</label>
                <input
                  type="number"
                  step={5000}
                  value={workforce.hourlyWage}
                  onChange={(e) => setWorkforce({ ...workforce, hourlyWage: Number(e.target.value) })}
                  className="w-full bg-white border border-slate-200 rounded-lg p-2 font-bold"
                />
                <span className="text-[10px] text-slate-400 block mt-1">Hạch toán P&L</span>
              </div>
            </div>
          </div>

          <RoomVehiclesSection
            vehicles={vehicles}
            setVehicles={setVehicles}
            allowOutsource3PL={allowOutsource3PL}
            setAllowOutsource3PL={setAllowOutsource3PL}
          />
        </div>
      )}

      {activeTab === 6 && (
        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 shadow-xs">
          <RoomIncidentsStep
            incidents={incidents}
            setIncidents={setIncidents}
            enableIncidents={enableIncidents}
            setEnableIncidents={setEnableIncidents}
          />
        </div>
      )}

      {activeTab === 7 && (
        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 shadow-xs">
          <RoomScoringRubricStep
            scoringWeights={scoringWeights}
            setScoringWeights={setScoringWeights}
            maxMembersPerTeam={maxMembersPerTeam}
          />
        </div>
      )}

      <Warehouse3DPreviewModal
        open={show3DPreview}
        onClose={() => setShow3DPreview(false)}
        warehouseRows={warehouseRows}
        warehouseCols={warehouseCols}
        warehouseTiers={warehouseTiers}
        conveyorCount={conveyorCount}
        inboundCapacity={zones.find((z) => z.type === 'RECEIVING')?.capacity}
        outboundCapacity={zones.find((z) => z.type === 'DISPATCH')?.capacity}
        returnsCapacity={zones.find((z) => z.type === 'RETURNS')?.capacity}
        pickingAmrsCount={workforce.pickingAmrsCount}
        stagingAmrsCount={workforce.stagingAmrsCount}
        amrSpeedMps={workforce.amrSpeedMps}
        inspectorsCount={workforce.inspectorsCount}
        dockWorkersCount={workforce.dockWorkersCount}
        pickersCount={workforce.pickersCount}
        packersCount={workforce.packersCount}
        pickingRatePerMin={workforce.pickingSpeedPerMin}
      />
    </div>
  );
};

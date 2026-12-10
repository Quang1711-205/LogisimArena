import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import { ArrowRight, ArrowLeft, CheckCircle2, Eye } from 'lucide-react';
import { TeacherLayoutOutletContext } from './TeacherLayout';
import { api } from '../../services/api';
import { User } from '../../types/auth';
import { DEFAULT_WAREHOUSE_ZONES } from '../../data/defaultScenarios';
import { WarehouseConfigPanel } from '../../components/teacher/WarehouseConfigPanel';
import { Warehouse3DPreviewModal } from '../../components/teacher/Warehouse3DPreviewModal';
import { RoomBasicInfoStep, Step1Errors } from '../../components/teacher/RoomBasicInfoStep';
import { RoomProductsStep } from '../../components/teacher/RoomProductsStep';
import { RoomOrdersStep } from '../../components/teacher/RoomOrdersStep';
import { RoomWorkforceStep } from '../../components/teacher/RoomWorkforceStep';
import { RoomIncidentsStep } from '../../components/teacher/RoomIncidentsStep';
import {
  RoomScoringRubricStep,
  areAllRoleRubricsValid,
  ensureRoleRubrics,
  ensureSoloStageWeights,
} from '../../components/teacher/RoomScoringRubricStep';
import { RoomPublishStep } from '../../components/teacher/RoomPublishStep';
import {
  SkuConfig,
  VehicleConfig,
  IncidentConfig,
  RoomConfigSnapshot,
  ZoneConfig,
  StorageStrategy,
  OrdersConfig,
  WorkforceConfig,
  ScoringWeightsConfig,
  DEFAULT_ROLE_RUBRICS,
  DEFAULT_SOLO_STAGE_WEIGHTS,
  PredefinedOrder,
  CapacityUnitType,
  CategoryStorageRules,
  StorageLocationConfig,
} from '../../types/simulation';

interface Props {
  currentUser: User;
}

const WIZARD_STEPS = [
  { step: 1, title: 'Thông tin' },
  { step: 2, title: 'Kho hàng' },
  { step: 3, title: 'Sản phẩm' },
  { step: 4, title: 'Đơn hàng' },
  { step: 5, title: 'Nguồn lực' },
  { step: 6, title: 'Sự cố' },
  { step: 7, title: 'Thang điểm' },
  { step: 8, title: 'Xuất bản' },
];

export const TeacherCreateRoom: React.FC<Props> = ({ currentUser }) => {
  const navigate = useNavigate();
  const outletContext = useOutletContext<TeacherLayoutOutletContext | undefined>();
  const [currentStep, setCurrentStep] = useState(1);
  const [visitedSteps, setVisitedSteps] = useState<number[]>([1]);
  const [show3DPreview, setShow3DPreview] = useState(false);

  const [roomName, setRoomName] = useState('');
  const [roomDescription, setRoomDescription] = useState('');
  const [teamCount, setTeamCount] = useState<number | ''>('');
  const [maxMembersPerTeam, setMaxMembersPerTeam] = useState<number | ''>('');
  const [joinDeadline, setJoinDeadline] = useState<string>('');
  const [durationMinutes, setDurationMinutes] = useState<number | ''>('');
  const [initialBudget, setInitialBudget] = useState<number | ''>('');
  const [leaderboardMode, setLeaderboardMode] = useState<'PUBLIC' | 'TEACHER_ONLY' | ''>('');
  const [step1Errors, setStep1Errors] = useState<Step1Errors>({});

  const [warehouseRows, setWarehouseRows] = useState(4);
  const [warehouseCols, setWarehouseCols] = useState(5);
  const [warehouseTiers, setWarehouseTiers] = useState(3);
  const [conveyorCount, setConveyorCount] = useState(2);
  const [locationCapacity] = useState(1);
  const [capacityUnit] = useState<CapacityUnitType>('CARTONS');
  const [storageStrategy] = useState<StorageStrategy>('ABC_OPTIMIZED');
  const [categoryStorageRules] = useState<CategoryStorageRules>({
    enabled: false,
    categoryA: 'ABC_OPTIMIZED',
    categoryB: 'FIFO',
    categoryC: 'FIFO',
    perishable: 'FEFO',
  });
  const [zones, setZones] = useState<ZoneConfig[]>(DEFAULT_WAREHOUSE_ZONES);
  const [locationConfigs] = useState<Record<string, StorageLocationConfig>>({});

  const [skus, setSkus] = useState<SkuConfig[]>([]);
  const [inboundDefectMode, setInboundDefectMode] = useState<'COUNT' | 'PERCENT'>('COUNT');
  const [inboundDefectCount, setInboundDefectCount] = useState<number>(0);
  const [inboundDefectPercent, setInboundDefectPercent] = useState<number>(0);

  const [predefinedOrders, setPredefinedOrders] = useState<PredefinedOrder[]>([]);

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
  const [vehicles, setVehicles] = useState<VehicleConfig[]>([]);
  const [allowOutsource3PL, setAllowOutsource3PL] = useState(true);

  const [enableIncidents, setEnableIncidents] = useState<boolean>(false);
  const [incidents, setIncidents] = useState<IncidentConfig[]>([]);

  const [scoringWeights, setScoringWeights] = useState<ScoringWeightsConfig>({
    orderAccuracy: 25,
    onTimeDelivery: 20,
    costEfficiency: 20,
    inventoryAccuracy: 15,
    cycleTime: 10,
    greenLogistics: 10,
    individualRoleWeightPct: undefined,
    soloProcessWeightPct: undefined,
    soloStageWeights: { ...DEFAULT_SOLO_STAGE_WEIGHTS },
    roleRubrics: JSON.parse(JSON.stringify(DEFAULT_ROLE_RUBRICS)),
  });

  const [submitting, setSubmitting] = useState(false);

  const goToStep = (step: number) => {
    setCurrentStep(step);
    setVisitedSteps((prev) => (prev.includes(step) ? prev : [...prev, step]));
  };

  const clearStep1Error = (field: keyof Step1Errors) => {
    setStep1Errors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const validateStep1 = (): boolean => {
    const errors: Step1Errors = {};
    if (!roomName.trim()) {
      errors.roomName = 'Vui lòng nhập tên phòng mô phỏng';
    }
    if (
      durationMinutes === '' ||
      Number.isNaN(durationMinutes) ||
      durationMinutes < 5 ||
      durationMinutes > 240
    ) {
      errors.durationMinutes = 'Nhập thời lượng từ 5 đến 240 phút';
    }
    if (initialBudget === '' || Number.isNaN(initialBudget) || initialBudget < 0) {
      errors.initialBudget = 'Vui lòng nhập ngân sách ban đầu';
    }
    if (teamCount === '') {
      errors.teamCount = 'Vui lòng chọn số đội tham gia';
    }
    if (maxMembersPerTeam === '') {
      errors.maxMembersPerTeam = 'Vui lòng chọn số thành viên mỗi đội';
    }
    if (leaderboardMode === '') {
      errors.leaderboardMode = 'Vui lòng chọn chế độ hiển thị';
    }
    const hasScoringFormula =
      maxMembersPerTeam === 1
        ? typeof scoringWeights.soloProcessWeightPct === 'number'
        : maxMembersPerTeam !== ''
        ? typeof scoringWeights.individualRoleWeightPct === 'number'
        : false;
    if (!hasScoringFormula) {
      errors.scoringFormula = 'Vui lòng chọn công thức chấm điểm';
    }
    setStep1Errors(errors);
    return Object.keys(errors).length === 0;
  };

  const isStep1Complete = (() => {
    const hasScoringFormula =
      maxMembersPerTeam === 1
        ? typeof scoringWeights.soloProcessWeightPct === 'number'
        : maxMembersPerTeam !== ''
        ? typeof scoringWeights.individualRoleWeightPct === 'number'
        : false;
    return (
      roomName.trim().length > 0 &&
      durationMinutes !== '' &&
      !Number.isNaN(durationMinutes) &&
      durationMinutes >= 5 &&
      durationMinutes <= 240 &&
      initialBudget !== '' &&
      !Number.isNaN(initialBudget) &&
      initialBudget >= 0 &&
      teamCount !== '' &&
      maxMembersPerTeam !== '' &&
      leaderboardMode !== '' &&
      hasScoringFormula
    );
  })();

  const isRubricsValid = areAllRoleRubricsValid(
    scoringWeights,
    typeof maxMembersPerTeam === 'number' ? maxMembersPerTeam : 3,
  );

  const isStepCompleted = (step: number): boolean => {
    if (step === currentStep) return false;
    if (step === 1) return isStep1Complete;
    if (!visitedSteps.includes(step)) return false;
    switch (step) {
      case 2:
        return warehouseRows >= 2 && warehouseCols >= 3 && warehouseTiers >= 1;
      case 3:
        return skus.length > 0;
      case 4:
        return predefinedOrders.length > 0;
      case 5:
        return vehicles.length > 0;
      case 6:
        return !enableIncidents || incidents.length > 0;
      case 7:
        return isRubricsValid;
      default:
        return false;
    }
  };

  const handlePublishRoom = async () => {
    if (!validateStep1()) {
      goToStep(1);
      return;
    }
    if (skus.length === 0) {
      alert('Vui lòng chọn ít nhất 1 sản phẩm tại bước "3. Sản phẩm"');
      goToStep(3);
      return;
    }
    if (predefinedOrders.length === 0) {
      alert('Vui lòng tạo ít nhất 1 đơn hàng tại bước "4. Đơn hàng"');
      goToStep(4);
      return;
    }
    if (vehicles.length === 0) {
      alert('Vui lòng thêm ít nhất 1 phương tiện vận tải tại bước "5. Nguồn lực"');
      goToStep(5);
      return;
    }

    const resolvedTeamCount = Number(teamCount);
    const resolvedMaxMembers = Number(maxMembersPerTeam);
    const resolvedDuration = Number(durationMinutes);
    const resolvedBudget = Number(initialBudget);
    const resolvedLeaderboard = leaderboardMode as 'PUBLIC' | 'TEACHER_ONLY';

    if (!areAllRoleRubricsValid(scoringWeights, resolvedMaxMembers)) {
      alert('Tổng điểm các tiêu chí trong mỗi Role phải đúng bằng 100 điểm. Vui lòng kiểm tra tại bước "7. Thang điểm".');
      goToStep(7);
      return;
    }

    setSubmitting(true);
    const effectiveOrdersConfig: OrdersConfig = {
      generationMode: 'PREDEFINED_ORDERS',
      totalOrders: predefinedOrders.length,
      slaMinutes: 30,
      latePenaltyRate: 200000,
      waves: [],
      predefinedOrders,
    };

    const totalSlots = warehouseRows * warehouseCols * warehouseTiers;
    const syncedZones = zones.map((z) =>
      z.type === 'STORAGE' ? { ...z, capacity: totalSlots } : z,
    );

    const configSnapshot: RoomConfigSnapshot = {
      scenarioName: roomName.trim(),
      description: roomDescription.trim(),
      durationMinutes: resolvedDuration,
      simulationTimeRatio: 1,
      initialBudget: resolvedBudget,
      teamCount: resolvedTeamCount,
      maxMembersPerTeam: resolvedMaxMembers,
      teamAssignmentMode: 'SELF_SELECT',
      scheduledOpenAt: joinDeadline || undefined,
      joinDeadline: joinDeadline || undefined,
      leaderboardMode: resolvedLeaderboard,
      allowOutsource3PL,
      warehouse: {
        rows: warehouseRows,
        columns: warehouseCols,
        tiers: warehouseTiers,
        conveyorCount,
        totalSlots,
        locationCapacity,
        capacityUnit,
        storageStrategy,
        categoryStorageRules,
        zones: syncedZones,
        locationConfigs,
      },
      skus,
      inboundDefectMode,
      inboundDefectCount,
      inboundDefectPercent,
      ordersConfig: effectiveOrdersConfig,
      workforce,
      vehicles,
      enableIncidents,
      incidents,
      scoringWeights: {
        ...scoringWeights,
        individualRoleWeightPct: scoringWeights.individualRoleWeightPct ?? 70,
        soloProcessWeightPct: scoringWeights.soloProcessWeightPct ?? 100,
        soloStageWeights: ensureSoloStageWeights(scoringWeights),
        roleRubrics: ensureRoleRubrics(scoringWeights),
      },
    };

    try {
      const res = await api.post('/rooms', {
        roomName: roomName.trim(),
        teacherId: currentUser.id,
        teamCount: resolvedTeamCount,
        durationMinutes: resolvedDuration,
        initialBudget: resolvedBudget,
        configSnapshot,
      });

      navigate(`/teacher/rooms/${res.data.id}`);
    } catch (err: any) {
      alert(err.response?.data?.message || 'Lỗi khi khởi tạo phòng mô phỏng');
      setSubmitting(false);
    }
  };

  const handleGoNextStep = () => {
    if (currentStep === 1 && !validateStep1()) {
      return;
    }
    goToStep(Math.min(8, currentStep + 1));
  };

  const publishRoomRef = useRef(handlePublishRoom);
  publishRoomRef.current = handlePublishRoom;

  const nextStepRef = useRef(handleGoNextStep);
  nextStepRef.current = handleGoNextStep;

  useEffect(() => {
    const setHeaderActions = outletContext?.setHeaderActions;
    if (!setHeaderActions) return;

    setHeaderActions(
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setShow3DPreview(true)}
          className="px-3 py-2 rounded-lg bg-white hover:bg-teal-50 border border-slate-200 hover:border-teal-300 text-slate-700 hover:text-teal-700 text-[13px] font-medium transition inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
        >
          <Eye className="w-3.5 h-3.5 text-teal-600" />
          <span className="hidden sm:inline">Xem trước 3D</span>
          <span className="sm:hidden">3D</span>
        </button>

        <span className="hidden sm:block w-px h-5 bg-slate-200 mx-0.5" />

        <button
          type="button"
          onClick={() => goToStep(Math.max(1, currentStep - 1))}
          disabled={currentStep === 1}
          className="px-3 py-2 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-40 text-[13px] font-medium text-slate-700 transition inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:cursor-not-allowed"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Trước</span>
        </button>

        {currentStep < 8 ? (
          <button
            type="button"
            onClick={() => nextStepRef.current()}
            className="bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-[13px] px-4 py-2 rounded-lg shadow-xs transition inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <span>Tiếp theo</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => publishRoomRef.current()}
            disabled={submitting}
            className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-medium text-[13px] px-4 py-2 rounded-lg shadow-xs transition inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>{submitting ? 'Đang xuất bản...' : 'Xuất bản phòng'}</span>
          </button>
        )}
      </div>,
    );

    return () => setHeaderActions(null);
  }, [outletContext?.setHeaderActions, currentStep, submitting]);

  const inboundCapacity = zones.find((z) => z.type === 'RECEIVING')?.capacity ?? 18;
  const outboundCapacity = zones.find((z) => z.type === 'DISPATCH')?.capacity ?? 36;
  const returnsCapacity = zones.find((z) => z.type === 'RETURNS')?.capacity ?? 6;

  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-200 rounded-2xl p-2 shadow-xs">
        <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-1.5">
          {WIZARD_STEPS.map((s) => {
            const isCurrent = currentStep === s.step;
            const isCompleted = isStepCompleted(s.step);
            return (
              <button
                key={s.step}
                type="button"
                onClick={() => goToStep(s.step)}
                className={`px-2.5 py-2 rounded-xl transition flex items-center justify-center gap-2 border cursor-pointer min-w-0 ${
                  isCurrent
                    ? 'bg-emerald-50 border-emerald-500 text-emerald-900'
                    : isCompleted
                    ? 'bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-300'
                    : 'bg-transparent border-transparent text-slate-500 hover:bg-slate-50 hover:text-slate-700'
                }`}
              >
                <span
                  className={`w-5 h-5 rounded-full text-[11px] font-semibold flex items-center justify-center shrink-0 ${
                    isCurrent
                      ? 'bg-emerald-600 text-white'
                      : isCompleted
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {isCompleted ? '✓' : s.step}
                </span>
                <span
                  className={`text-[13px] truncate ${
                    isCurrent ? 'font-semibold' : 'font-medium'
                  }`}
                >
                  {s.title}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {currentStep === 1 && (
        <RoomBasicInfoStep
          roomName={roomName}
          setRoomName={setRoomName}
          roomDescription={roomDescription}
          setRoomDescription={setRoomDescription}
          durationMinutes={durationMinutes}
          setDurationMinutes={setDurationMinutes}
          teamCount={teamCount}
          setTeamCount={setTeamCount}
          maxMembersPerTeam={maxMembersPerTeam}
          setMaxMembersPerTeam={setMaxMembersPerTeam}
          initialBudget={initialBudget}
          setInitialBudget={setInitialBudget}
          joinDeadline={joinDeadline}
          setJoinDeadline={setJoinDeadline}
          leaderboardMode={leaderboardMode}
          setLeaderboardMode={setLeaderboardMode}
          scoringWeights={scoringWeights}
          setScoringWeights={setScoringWeights}
          errors={step1Errors}
          clearError={clearStep1Error}
        />
      )}

      {currentStep === 2 && (
        <div className="bg-white border border-slate-200 rounded-2xl shadow-xs">
          <div className="px-5 py-4 sm:px-6 border-b border-slate-100">
            <h2 className="ui-section-title text-slate-900">2. Kho hàng &amp; phân khu</h2>
          </div>

          <div className="p-5 sm:p-6">
            <WarehouseConfigPanel
              warehouseRows={warehouseRows}
              setWarehouseRows={setWarehouseRows}
              warehouseCols={warehouseCols}
              setWarehouseCols={setWarehouseCols}
              warehouseTiers={warehouseTiers}
              setWarehouseTiers={setWarehouseTiers}
              conveyorCount={conveyorCount}
              setConveyorCount={setConveyorCount}
              zones={zones}
              setZones={setZones}
              onOpen3DPreview={() => setShow3DPreview(true)}
            />
          </div>
        </div>
      )}

      {currentStep === 3 && (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-xs">
          <RoomProductsStep
            skus={skus}
            setSkus={setSkus}
            inboundCapacity={inboundCapacity}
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

      {currentStep === 4 && (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-xs">
          <RoomOrdersStep
            predefinedOrders={predefinedOrders}
            setPredefinedOrders={setPredefinedOrders}
            defaultSlaMinutes={30}
            defaultLatePenaltyRate={200000}
            skus={skus}
          />
        </div>
      )}

      {currentStep === 5 && (
        <RoomWorkforceStep
          workforce={workforce}
          setWorkforce={setWorkforce}
          vehicles={vehicles}
          setVehicles={setVehicles}
          allowOutsource3PL={allowOutsource3PL}
          setAllowOutsource3PL={setAllowOutsource3PL}
        />
      )}

      {currentStep === 6 && (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-xs">
          <RoomIncidentsStep
            incidents={incidents}
            setIncidents={setIncidents}
            enableIncidents={enableIncidents}
            setEnableIncidents={setEnableIncidents}
            skus={skus}
          />
        </div>
      )}

      {currentStep === 7 && (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-xs">
          <RoomScoringRubricStep
            scoringWeights={scoringWeights}
            setScoringWeights={setScoringWeights}
            maxMembersPerTeam={typeof maxMembersPerTeam === 'number' ? maxMembersPerTeam : 3}
          />
        </div>
      )}

      {currentStep === 8 && (
        <RoomPublishStep
          roomName={roomName}
          durationMinutes={durationMinutes}
          teamCount={teamCount}
          maxMembersPerTeam={maxMembersPerTeam}
          initialBudget={initialBudget}
          isStep1Complete={isStep1Complete}
          warehouseRows={warehouseRows}
          warehouseCols={warehouseCols}
          warehouseTiers={warehouseTiers}
          conveyorCount={conveyorCount}
          inboundCapacity={inboundCapacity}
          outboundCapacity={outboundCapacity}
          returnsCapacity={returnsCapacity}
          skus={skus}
          predefinedOrders={predefinedOrders}
          workforce={workforce}
          vehicles={vehicles}
          enableIncidents={enableIncidents}
          incidents={incidents}
          isRubricsValid={isRubricsValid}
          submitting={submitting}
          onGoToStep={goToStep}
          onPublish={handlePublishRoom}
        />
      )}

      <div className="pt-3 flex items-center justify-between gap-3 border-t border-slate-200">
        <button
          type="button"
          onClick={() => goToStep(Math.max(1, currentStep - 1))}
          disabled={currentStep === 1}
          className="px-4 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-40 text-[13px] font-medium text-slate-700 transition inline-flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>
            {currentStep > 1
              ? `Bước ${currentStep - 1}: ${WIZARD_STEPS[currentStep - 2].title}`
              : 'Bước trước'}
          </span>
        </button>

        {currentStep < 8 ? (
          <button
            type="button"
            onClick={handleGoNextStep}
            className="bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-[13px] px-4 py-2 rounded-xl shadow-xs transition inline-flex items-center gap-1.5 cursor-pointer"
          >
            <span>
              Bước {currentStep + 1}: {WIZARD_STEPS[currentStep].title}
            </span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={handlePublishRoom}
            disabled={submitting}
            className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-medium text-[13px] px-5 py-2 rounded-xl shadow-xs transition inline-flex items-center gap-1.5 cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{submitting ? 'Đang xuất bản...' : 'Xuất bản phòng'}</span>
          </button>
        )}
      </div>

      <Warehouse3DPreviewModal
        open={show3DPreview}
        onClose={() => setShow3DPreview(false)}
        warehouseRows={warehouseRows}
        warehouseCols={warehouseCols}
        warehouseTiers={warehouseTiers}
        conveyorCount={conveyorCount}
        inboundCapacity={inboundCapacity}
        outboundCapacity={outboundCapacity}
        returnsCapacity={returnsCapacity}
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

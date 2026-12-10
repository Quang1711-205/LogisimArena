import * as THREE from 'three';
import {
  buildTechnicianNpc,
  buildIncidentTruckRig,
  buildRescueVanRig,
  buildWarningBeaconMesh,
  animateNpcWalk,
  animateNpcRepair,
  resetNpcPose,
  computeCollisionFreeWarehousePath,
} from './incident3dHelpers';
import { EquipmentInspectorState } from '../incidents/EquipmentInspectorModal';
import { VehicleBreakdownModalState, VehicleIncidentPhase } from '../incidents/VehicleBreakdownModal';

export interface Incident3DControllerParams {
  scene: THREE.Scene;
  ag: any[];
  belts: any[];
  cargos: THREE.Group[];
  truck: THREE.Group;
  T: any;
  destMeta: Record<'A' | 'B' | 'C', { label: string; pts: { x: number; z: number }[] }>;
  getActiveIncidents: () => any[];
  onIncidentAction: (incidentId: string, action: string, extra?: Record<string, any>) => void;
  onCornerToast: (toast: {
    title: string;
    detail?: string;
    tone: 'info' | 'warning' | 'success' | 'danger';
  }) => void;
  onCompleteTripDelivery: (tripId: string) => void;
  setEquipmentInspector: (state: EquipmentInspectorState | null) => void;
  setVehicleBreakdownModal: (state: VehicleBreakdownModalState | null) => void;
  glideCameraTo: (tx: number, ty: number, tz: number, radius?: number) => void;
}

export function createIncident3DController(params: Incident3DControllerParams) {
  const {
    scene,
    ag,
    belts,
    cargos,
    truck,
    T,
    destMeta,
    getActiveIncidents,
    onIncidentAction,
    onCornerToast,
    onCompleteTripDelivery,
    setEquipmentInspector,
    setVehicleBreakdownModal,
    glideCameraTo,
  } = params;

  const TECH_HOME = { x: -6.8, z: 11.4 };
  const techNpc = buildTechnicianNpc(0x0d9488, 0xfacc15, true);
  techNpc.group.position.set(TECH_HOME.x, 0, TECH_HOME.z);
  techNpc.group.visible = false;
  scene.add(techNpc.group);

  const subTruckRig = buildIncidentTruckRig(0x10b981);
  subTruckRig.group.userData.subTruck = true;
  scene.add(subTruckRig.group);

  const transferDriverNpc = buildTechnicianNpc(0x0284c7, 0x38bdf8, false);
  scene.add(transferDriverNpc.group);

  const rescueVanRig = buildRescueVanRig();
  scene.add(rescueVanRig.group);

  const rescueMechNpc = buildTechnicianNpc(0xd97706, 0xfef08a, true);
  scene.add(rescueMechNpc.group);

  const truckBeacon = buildWarningBeaconMesh();
  truckBeacon.position.set(10.5, 2.65, 0);
  truck.add(truckBeacon);

  const brokenTruckRearL = new THREE.Group();
  brokenTruckRearL.position.set(0.05, 2.3, -1.35);
  const brokenTruckRearR = new THREE.Group();
  brokenTruckRearR.position.set(0.05, 2.3, 1.35);
  truck.add(brokenTruckRearL);
  truck.add(brokenTruckRearR);

  const appliedIncidentIds = new Set<string>();
  const robotBeacons = new Map<number, THREE.Group>();
  const beltBeacons = new Map<number, THREE.Group>();

  let openEquipmentRef: { kind: 'ROBOT'; id: number } | { kind: 'CONVEYOR'; idx: number } | null = null;
  let vehicleModalOpen = false;
  let uiSyncTimer = 0;

  const techTask: {
    active: boolean;
    phase: 'idle' | 'walking_to_target' | 'repairing' | 'returning';
    kind: 'ROBOT' | 'CONVEYOR';
    robotAgent: any;
    beltObj: any;
    incidentId: string;
    path: { x: number; z: number }[];
    x: number;
    z: number;
    rot: number;
    walkPhase: number;
    remainingSeconds: number;
    totalMinutes: number;
  } = {
    active: false,
    phase: 'idle',
    kind: 'ROBOT',
    robotAgent: null,
    beltObj: null,
    incidentId: '',
    path: [],
    x: TECH_HOME.x,
    z: TECH_HOME.z,
    rot: 0,
    walkPhase: 0,
    remainingSeconds: 0,
    totalMinutes: 2,
  };

  const vehState: {
    active: boolean;
    incidentId: string;
    phase: VehicleIncidentPhase | 'idle' | 'rescue_leaving' | 'sub_returning';
    brokenVehicleCode: string;
    substituteVehicleCode: string;
    faultReason: string;
    repairDurationMinutes: number;
    remainingRepairSeconds: number;
    repairCost: number;
    substituteTransferCost: number;
    orderCodes: string[];
    tripId: string;
    dest: 'A' | 'B' | 'C';
    remainingRoutePts: { x: number; z: number }[];
    subRoutePts: { x: number; z: number }[];
    subRouteIdx: number;
    rescueRoutePts: { x: number; z: number }[];
    rescueRouteIdx: number;
    boxCount: number;
    transferredBoxes: number;
    transferSubStep: 'to_broken' | 'to_sub';
    transferTimer: number;
    carryBoxMesh: THREE.Mesh | null;
    npcPhase: number;
    subDelivered: boolean;
  } = {
    active: false,
    incidentId: '',
    phase: 'idle',
    brokenVehicleCode: '',
    substituteVehicleCode: '',
    faultReason: 'Xe tải gặp sự cố kỹ thuật giữa tuyến giao hàng',
    repairDurationMinutes: 2,
    remainingRepairSeconds: 120,
    repairCost: 350000,
    substituteTransferCost: 200000,
    orderCodes: [],
    tripId: '',
    dest: 'A',
    remainingRoutePts: [],
    subRoutePts: [],
    subRouteIdx: 0,
    rescueRoutePts: [],
    rescueRouteIdx: 0,
    boxCount: 0,
    transferredBoxes: 0,
    transferSubStep: 'to_broken',
    transferTimer: 0,
    carryBoxMesh: null,
    npcPhase: 0,
    subDelivered: false,
  };

  const getRobotInspectorState = (a: any): EquipmentInspectorState => {
    const isRepairing = Boolean(a.repairing);
    const isBroken = Boolean(a.broken);
    const statusText = isRepairing
      ? 'Đang sửa chữa'
      : isBroken
      ? a.inspected
        ? 'Đã kiểm tra lỗi'
        : 'Gặp sự cố'
      : a.busy
      ? 'Đang giao việc'
      : 'Nghỉ ngơi';
    const activityDetail = isRepairing
      ? techTask.phase === 'repairing'
        ? 'Kỹ thuật viên đang khắc phục'
        : 'Kỹ thuật viên đang di chuyển tới'
      : isBroken
      ? 'Dừng đột ngột trên đường line'
      : a.st || (a.busy ? 'Đang vận chuyển hàng' : 'Đang chờ tại trạm');

    return {
      kind: 'ROBOT',
      id: String(a.id),
      name: a.name || `Robot #${a.id}`,
      statusText,
      activityDetail,
      broken: isBroken,
      inspected: Boolean(a.inspected),
      repairing: isRepairing,
      technicianArrived: isRepairing && techTask.phase === 'repairing',
      remainingRepairSeconds: isRepairing ? techTask.remainingSeconds : (a.repairDurationMinutes || 2) * 60,
      repairDurationMinutes: a.repairDurationMinutes || 2,
      repairCost: a.repairCost ?? 250000,
      faultReason: a.faultReason,
      incidentId: a.incidentId,
    };
  };

  const getBeltInspectorState = (beltObj: any): EquipmentInspectorState => {
    const cartonsOnBelt = cargos.filter(
      (c) =>
        ['belt', 'scan', 'scan_wait', 'ready'].includes(String(c.userData.s || '')) &&
        Number(c.userData.beltIdx ?? 0) === beltObj.idx,
    ).length;
    const isRepairing = Boolean(beltObj.repairing);
    const isBroken = Boolean(beltObj.broken);
    const statusText = isRepairing
      ? 'Đang sửa chữa'
      : isBroken
      ? beltObj.inspected
        ? 'Đã kiểm tra lỗi'
        : 'Ngừng hoạt động (Hỏng)'
      : 'Đang hoạt động';

    return {
      kind: 'CONVEYOR',
      id: String(beltObj.idx),
      name: `Băng chuyền #${beltObj.idx + 1}`,
      statusText,
      activityDetail: isRepairing
        ? techTask.phase === 'repairing'
          ? 'Kỹ thuật viên đang sửa băng tải'
          : 'Kỹ thuật viên đang di chuyển tới'
        : isBroken
        ? 'Băng chuyền dừng khẩn cấp'
        : 'Vận hành ổn định',
      broken: isBroken,
      inspected: Boolean(beltObj.inspected),
      repairing: isRepairing,
      technicianArrived: isRepairing && techTask.phase === 'repairing',
      remainingRepairSeconds: isRepairing ? techTask.remainingSeconds : (beltObj.repairDurationMinutes || 2) * 60,
      repairDurationMinutes: beltObj.repairDurationMinutes || 2,
      repairCost: beltObj.repairCost ?? 250000,
      faultReason: beltObj.faultReason,
      incidentId: beltObj.incidentId,
      cartonsOnBelt,
    };
  };

  const getVehicleModalState = (): VehicleBreakdownModalState | null => {
    if (!vehState.active || vehState.phase === 'idle' || vehState.phase === 'rescue_leaving' || vehState.phase === 'sub_returning') {
      return null;
    }
    return {
      incidentId: vehState.incidentId,
      brokenVehicleCode: vehState.brokenVehicleCode,
      substituteVehicleCode: vehState.substituteVehicleCode,
      destinationLabel: destMeta[vehState.dest]?.label || `Khu ${vehState.dest}`,
      orderCodes: vehState.orderCodes,
      boxCount: vehState.boxCount,
      transferredBoxes: vehState.transferredBoxes,
      phase: vehState.phase as VehicleIncidentPhase,
      faultReason: vehState.faultReason,
      repairDurationMinutes: vehState.repairDurationMinutes,
      remainingRepairSeconds: vehState.remainingRepairSeconds,
      repairCost: vehState.repairCost,
      substituteTransferCost: vehState.substituteTransferCost,
    };
  };

  const syncOpenEquipmentModal = () => {
    if (!openEquipmentRef) return;
    if (openEquipmentRef.kind === 'ROBOT') {
      const targetId = openEquipmentRef.id;
      const a = ag.find((x) => x.type === 'r' && x.id === targetId);
      if (a) setEquipmentInspector(getRobotInspectorState(a));
    } else {
      const b = belts[openEquipmentRef.idx];
      if (b) setEquipmentInspector(getBeltInspectorState(b));
    }
  };

  const syncVehicleModal = () => {
    if (!vehicleModalOpen) return;
    setVehicleBreakdownModal(getVehicleModalState());
  };

  const moveRigToward = (
    group: THREE.Group,
    tx: number,
    tz: number,
    speed: number,
    dt: number,
  ) => {
    const dx = tx - group.position.x;
    const dz = tz - group.position.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.25) {
      group.position.x = tx;
      group.position.z = tz;
      return true;
    }
    const step = Math.min(dist, speed * dt);
    group.position.x += (dx / dist) * step;
    group.position.z += (dz / dist) * step;
    const targetRot = Math.atan2(-dz, dx);
    const da = Math.atan2(Math.sin(targetRot - group.rotation.y), Math.cos(targetRot - group.rotation.y));
    group.rotation.y += da * Math.min(1, dt * 8);
    return false;
  };

  const triggerRobotBreakdown = (inc: any) => {
    const robots = ag.filter((a) => a.type === 'r' && !a.broken);
    if (robots.length === 0) return;
    const target = robots.find((r) => r.busy) || robots[0];
    target.broken = true;
    target.stuck = true;
    target.inspected = false;
    target.repairing = false;
    target.incidentId = inc.id;
    target.faultReason =
      inc.metadata?.faultReason || 'Lỗi cụm truyền động & cảm biến dẫn đường trên đường line';
    target.repairDurationMinutes = Math.max(1, Math.min(5, Number(inc.metadata?.repairDurationMinutes || 2)));
    target.repairCost = Math.max(0, Number(inc.metadata?.repairCost ?? 250000));
    target.st = 'Gặp sự cố — Chờ kiểm tra';

    let beacon = robotBeacons.get(target.id);
    if (!beacon) {
      beacon = buildWarningBeaconMesh();
      beacon.position.set(0, 4.35, -0.9);
      target.g.add(beacon);
      robotBeacons.set(target.id, beacon);
    }
    beacon.visible = true;

    onCornerToast({
      title: `${target.name} gặp sự cố dừng trên đường line`,
      detail: 'Nhấn vào robot để kiểm tra lỗi và gọi kỹ thuật viên sửa chữa.',
      tone: 'danger',
    });
  };

  const triggerConveyorBreakdown = (inc: any) => {
    if (belts.length === 0) return;
    const busyBelt = belts.find((b) =>
      cargos.some(
        (c) =>
          ['belt', 'scan', 'scan_wait'].includes(String(c.userData.s || '')) &&
          Number(c.userData.beltIdx ?? 0) === b.idx,
      ),
    );
    const target = busyBelt || belts[0];
    target.broken = true;
    target.inspected = false;
    target.repairing = false;
    target.incidentId = inc.id;
    target.faultReason =
      inc.metadata?.faultReason || 'Đứt cảm biến quang & kẹt trục động cơ băng tải';
    target.repairDurationMinutes = Math.max(1, Math.min(5, Number(inc.metadata?.repairDurationMinutes || 2)));
    target.repairCost = Math.max(0, Number(inc.metadata?.repairCost ?? 250000));

    let beacon = beltBeacons.get(target.idx);
    if (!beacon) {
      beacon = buildWarningBeaconMesh();
      beacon.position.set(-17.75, 2.65, target.z);
      scene.add(beacon);
      beltBeacons.set(target.idx, beacon);
    }
    beacon.visible = true;

    onCornerToast({
      title: `Băng chuyền #${target.idx + 1} ngừng hoạt động`,
      detail: 'Nhấn vào băng chuyền để kiểm tra lỗi và gọi kỹ thuật viên sửa chữa.',
      tone: 'danger',
    });
  };

  const triggerVehicleBreakdown = (inc: any) => {
    if (T.s !== 'leave' && T.s !== 'delivering') return false;
    T.s = 'broken';
    truckBeacon.visible = true;

    const loadedBoxes = cargos.filter((c) => c.userData.s === 'loaded');
    const destKey: 'A' | 'B' | 'C' = T.dest || 'A';
    const remPts = (T.routePts || []).slice(Math.max(0, T.routeIdx || 0));

    vehState.active = true;
    vehState.incidentId = inc.id;
    vehState.phase = 'awaiting_decision';
    vehState.brokenVehicleCode = T.vehicleCode || inc.metadata?.vehicleCode || 'VH01';
    vehState.substituteVehicleCode = '';
    vehState.faultReason =
      inc.metadata?.faultReason || 'Xe gặp sự cố động cơ giữa tuyến giao hàng';
    vehState.repairDurationMinutes = Math.max(1, Math.min(5, Number(inc.metadata?.repairDurationMinutes || 2)));
    vehState.remainingRepairSeconds = vehState.repairDurationMinutes * 60;
    vehState.repairCost = Math.max(0, Number(inc.metadata?.repairCost ?? 350000));
    vehState.substituteTransferCost = Math.max(0, Number(inc.metadata?.substituteTransferCost ?? 200000));
    vehState.orderCodes = [...(T.assignedOrderCodes || [])];
    vehState.tripId = T.tripId || inc.metadata?.tripId || '';
    vehState.dest = destKey;
    vehState.remainingRoutePts = remPts.length > 0 ? remPts : [destMeta[destKey].pts[destMeta[destKey].pts.length - 1]];
    vehState.boxCount = Math.max(1, loadedBoxes.length || T.n || 1);
    vehState.transferredBoxes = 0;
    vehState.subDelivered = false;

    onCornerToast({
      title: `Xe ${vehState.brokenVehicleCode} gặp sự cố giữa tuyến`,
      detail: 'Nhấn vào xe trên đường để điều xe thay thế hoặc gọi đội cứu hộ.',
      tone: 'danger',
    });
    return true;
  };

  const syncActiveIncidents = () => {
    const list = getActiveIncidents() || [];
    for (const inc of list) {
      if (inc.status !== 'ACTIVE') continue;
      if (appliedIncidentIds.has(inc.id)) continue;

      if (inc.category === 'ROBOT_BREAKDOWN') {
        appliedIncidentIds.add(inc.id);
        triggerRobotBreakdown(inc);
      } else if (inc.category === 'CONVEYOR_BREAKDOWN') {
        appliedIncidentIds.add(inc.id);
        triggerConveyorBreakdown(inc);
      } else if (inc.category === 'VEHICLE_BREAKDOWN') {
        const applied = triggerVehicleBreakdown(inc);
        if (applied) {
          appliedIncidentIds.add(inc.id);
        }
      } else if (inc.category === 'ORDER_SURGE') {
        appliedIncidentIds.add(inc.id);
        const codes = Array.isArray(inc.metadata?.spawnedOrderCodes)
          ? inc.metadata.spawnedOrderCodes.join(', ')
          : '';
        onCornerToast({
          title: `Đơn hàng khẩn đột xuất: ${inc.title}`,
          detail: codes ? `Đã thêm đơn ${codes} vào danh sách đơn hàng.` : inc.description,
          tone: 'warning',
        });
      }
    }
  };

  const inspectOpenEquipment = () => {
    if (!openEquipmentRef) return;
    if (openEquipmentRef.kind === 'ROBOT') {
      const targetId = openEquipmentRef.id;
      const a = ag.find((x) => x.type === 'r' && x.id === targetId);
      if (!a || !a.broken) return;
      a.inspected = true;
      a.st = 'Đã chẩn đoán lỗi';
      if (a.incidentId) {
        onIncidentAction(a.incidentId, 'INSPECT', { targetLabel: a.name });
      }
      setEquipmentInspector(getRobotInspectorState(a));
    } else {
      const b = belts[openEquipmentRef.idx];
      if (!b || !b.broken) return;
      b.inspected = true;
      if (b.incidentId) {
        onIncidentAction(b.incidentId, 'INSPECT', { targetLabel: `Băng chuyền #${b.idx + 1}` });
      }
      setEquipmentInspector(getBeltInspectorState(b));
    }
  };

  const startRepairOpenEquipment = () => {
    if (!openEquipmentRef) return;
    if (techTask.active) {
      onCornerToast({
        title: 'Kỹ thuật viên đang bận sửa thiết bị khác',
        detail: 'Vui lòng chờ kỹ thuật viên hoàn tất lượt sửa hiện tại.',
        tone: 'warning',
      });
      return;
    }

    if (openEquipmentRef.kind === 'ROBOT') {
      const targetId = openEquipmentRef.id;
      const a = ag.find((x) => x.type === 'r' && x.id === targetId);
      if (!a || !a.broken || a.repairing) return;
      a.repairing = true;
      a.st = 'Đang chờ kỹ thuật sửa';
      const targetX = a.x + (a.x > -12 ? -1.15 : 1.15);
      const targetZ = a.z;
      techTask.active = true;
      techTask.phase = 'walking_to_target';
      techTask.kind = 'ROBOT';
      techTask.robotAgent = a;
      techTask.beltObj = null;
      techTask.incidentId = a.incidentId || '';
      techTask.x = TECH_HOME.x;
      techTask.z = TECH_HOME.z;
      techTask.path = computeCollisionFreeWarehousePath(TECH_HOME.x, TECH_HOME.z, targetX, targetZ);
      techTask.totalMinutes = a.repairDurationMinutes || 2;
      techTask.remainingSeconds = techTask.totalMinutes * 60;
      techNpc.group.position.set(techTask.x, 0, techTask.z);
      techNpc.group.visible = true;

      if (a.incidentId) {
        onIncidentAction(a.incidentId, 'START_REPAIR', { targetLabel: a.name });
      }
      onCornerToast({
        title: `Đã điều kỹ thuật viên sửa ${a.name}`,
        detail: `Thời gian dự kiến ${techTask.totalMinutes} phút · Phí ${(a.repairCost ?? 250000).toLocaleString('vi-VN')} ₫`,
        tone: 'info',
      });
      setEquipmentInspector(getRobotInspectorState(a));
    } else {
      const b = belts[openEquipmentRef.idx];
      if (!b || !b.broken || b.repairing) return;
      b.repairing = true;
      const targetX = -17.75;
      const targetZ = b.z + 1.35;
      techTask.active = true;
      techTask.phase = 'walking_to_target';
      techTask.kind = 'CONVEYOR';
      techTask.robotAgent = null;
      techTask.beltObj = b;
      techTask.incidentId = b.incidentId || '';
      techTask.x = TECH_HOME.x;
      techTask.z = TECH_HOME.z;
      techTask.path = computeCollisionFreeWarehousePath(TECH_HOME.x, TECH_HOME.z, targetX, targetZ);
      techTask.totalMinutes = b.repairDurationMinutes || 2;
      techTask.remainingSeconds = techTask.totalMinutes * 60;
      techNpc.group.position.set(techTask.x, 0, techTask.z);
      techNpc.group.visible = true;

      if (b.incidentId) {
        onIncidentAction(b.incidentId, 'START_REPAIR', { targetLabel: `Băng chuyền #${b.idx + 1}` });
      }
      onCornerToast({
        title: `Đã điều kỹ thuật viên sửa Băng chuyền #${b.idx + 1}`,
        detail: `Thời gian dự kiến ${techTask.totalMinutes} phút · Phí ${(b.repairCost ?? 250000).toLocaleString('vi-VN')} ₫`,
        tone: 'info',
      });
      setEquipmentInspector(getBeltInspectorState(b));
    }
  };

  const dispatchSubstituteVehicle = (vehicleCode: string) => {
    if (!vehState.active || vehState.phase !== 'awaiting_decision') return;
    vehState.substituteVehicleCode = vehicleCode;
    vehState.phase = 'sub_arriving';
    vehState.transferredBoxes = 0;

    while (subTruckRig.cargoGroup.children.length > 0) {
      subTruckRig.cargoGroup.remove(subTruckRig.cargoGroup.children[0]);
    }
    subTruckRig.cabDoor.rotation.y = 0;
    subTruckRig.rearDoorL.rotation.y = 0;
    subTruckRig.rearDoorR.rotation.y = 0;

    subTruckRig.group.position.set(56, 0, 0);
    subTruckRig.group.rotation.y = 0;
    subTruckRig.group.visible = true;

    const brokenX = truck.position.x;
    const brokenZ = truck.position.z;
    const stopX = Math.abs(brokenZ) > 3 ? brokenX : Math.max(56, brokenX - 13);
    const stopZ = Math.abs(brokenZ) > 3 ? (brokenZ < 0 ? Math.min(-3, brokenZ + 12.5) : Math.max(3, brokenZ - 12.5)) : brokenZ + 3.6;
    const pts: { x: number; z: number }[] = [];
    if (Math.abs(brokenZ) > 3) {
      pts.push({ x: 56, z: brokenZ });
      pts.push({ x: Math.max(56, brokenX - 12.5), z: brokenZ });
    } else {
      pts.push({ x: stopX, z: stopZ });
    }
    vehState.subRoutePts = pts;
    vehState.subRouteIdx = 0;

    if (vehState.incidentId) {
      onIncidentAction(vehState.incidentId, 'DISPATCH_SUBSTITUTE', { vehicleCode });
    }
    onCornerToast({
      title: `Xe thay thế ${vehicleCode} đang tới vị trí xe hỏng`,
      detail: `Phí điều xe & sang tải: ${vehState.substituteTransferCost.toLocaleString('vi-VN')} ₫`,
      tone: 'info',
    });
    syncVehicleModal();
  };

  const startSubstituteDeparture = () => {
    if (!vehState.active || vehState.phase !== 'sub_waiting_command') return;
    vehState.phase = 'sub_departed';
    vehState.subRoutePts = [...vehState.remainingRoutePts];
    vehState.subRouteIdx = 0;

    truck.visible = false;
    truckBeacon.visible = false;
    T.s = 'away';

    if (vehState.incidentId) {
      onIncidentAction(vehState.incidentId, 'START_SUBSTITUTE_DEPARTURE', {
        vehicleCode: vehState.substituteVehicleCode,
      });
    }
    onCornerToast({
      title: `Xe ${vehState.substituteVehicleCode} bắt đầu xuất phát giao hàng`,
      detail: `Đích đến: ${destMeta[vehState.dest]?.label || `Khu ${vehState.dest}`}`,
      tone: 'info',
    });
    vehicleModalOpen = false;
    setVehicleBreakdownModal(null);
  };

  const dispatchRescueTeam = () => {
    if (!vehState.active || vehState.phase !== 'awaiting_decision') return;
    vehState.phase = 'rescue_arriving';
    vehState.remainingRepairSeconds = vehState.repairDurationMinutes * 60;

    rescueVanRig.sideDoor.rotation.y = 0;
    rescueVanRig.group.position.set(56, 0, 0);
    rescueVanRig.group.rotation.y = 0;
    rescueVanRig.group.visible = true;

    const bx = truck.position.x;
    const bz = truck.position.z;
    const pts: { x: number; z: number }[] = [];
    if (Math.abs(bz) > 3) {
      pts.push({ x: 56, z: bz });
      pts.push({ x: bx + 2, z: bz + (bz < 0 ? 3.5 : -3.5) });
    } else {
      pts.push({ x: bx + 2, z: bz - 3.6 });
    }
    vehState.rescueRoutePts = pts;
    vehState.rescueRouteIdx = 0;

    if (vehState.incidentId) {
      onIncidentAction(vehState.incidentId, 'DISPATCH_RESCUE', {
        vehicleCode: vehState.brokenVehicleCode,
      });
    }
    onCornerToast({
      title: `Đội cứu hộ đang tới sửa xe ${vehState.brokenVehicleCode}`,
      detail: `Thời gian sửa: ${vehState.repairDurationMinutes} phút · Chi phí: ${vehState.repairCost.toLocaleString('vi-VN')} ₫`,
      tone: 'info',
    });
    syncVehicleModal();
  };

  const tick = (dt: number, realDt: number, elapsed: number) => {
    syncActiveIncidents();

    for (const a of ag) {
      if (a.type === 'r' && a.broken) {
        const beacon = robotBeacons.get(a.id);
        if (beacon) {
          const bulb = beacon.getObjectByName('beaconBulb') as THREE.Mesh | undefined;
          if (bulb) {
            (bulb.material as THREE.MeshBasicMaterial).color.setHex(
              Math.floor(elapsed * 5) % 2 === 0 ? 0xef4444 : 0xf59e0b,
            );
          }
        }
      }
    }

    for (const b of belts) {
      if (b.broken) {
        b.lamp.color.setHex(Math.floor(elapsed * 5) % 2 === 0 ? 0xef4444 : 0xf59e0b);
        const beacon = beltBeacons.get(b.idx);
        if (beacon) {
          const bulb = beacon.getObjectByName('beaconBulb') as THREE.Mesh | undefined;
          if (bulb) {
            (bulb.material as THREE.MeshBasicMaterial).color.setHex(
              Math.floor(elapsed * 5) % 2 === 0 ? 0xef4444 : 0xf59e0b,
            );
          }
        }
      }
    }

    if (techTask.active) {
      if (techTask.phase === 'walking_to_target' || techTask.phase === 'returning') {
        const pt = techTask.path[0];
        if (!pt) {
          if (techTask.phase === 'walking_to_target') {
            techTask.phase = 'repairing';
            const targetPos =
              techTask.kind === 'ROBOT' && techTask.robotAgent
                ? { x: techTask.robotAgent.x, z: techTask.robotAgent.z }
                : { x: -17.75, z: techTask.beltObj?.z ?? 0 };
            techTask.rot = Math.atan2(targetPos.x - techTask.x, targetPos.z - techTask.z);
            techNpc.group.rotation.y = techTask.rot;
            onCornerToast({
              title:
                techTask.kind === 'ROBOT'
                  ? `Kỹ thuật viên đã tới sửa ${techTask.robotAgent?.name}`
                  : `Kỹ thuật viên đã tới sửa Băng chuyền #${(techTask.beltObj?.idx ?? 0) + 1}`,
              detail: `Đang tiến hành khắc phục (${techTask.totalMinutes} phút).`,
              tone: 'info',
            });
            syncOpenEquipmentModal();
          } else {
            techNpc.group.visible = false;
            resetNpcPose(techNpc);
            techTask.active = false;
            techTask.phase = 'idle';
          }
        } else {
          const dx = pt.x - techTask.x;
          const dz = pt.z - techTask.z;
          const dist = Math.hypot(dx, dz);
          if (dist < 0.12) {
            techTask.path.shift();
          } else {
            const step = Math.min(dist, 3.8 * dt);
            let pushX = 0;
            let pushZ = 0;
            for (const o of ag) {
              const ox = techTask.x - o.x;
              const oz = techTask.z - o.z;
              const d = Math.hypot(ox, oz);
              if (d > 0.01 && d < 1.15) {
                const rep = ((1.15 - d) / 1.15) * dt * 1.8;
                pushX += (ox / d) * rep;
                pushZ += (oz / d) * rep;
              }
            }
            techTask.x += (dx / dist) * step + pushX;
            techTask.z += (dz / dist) * step + pushZ;
            const ta = Math.atan2(dx, dz);
            const da = Math.atan2(Math.sin(ta - techTask.rot), Math.cos(ta - techTask.rot));
            techTask.rot += da * Math.min(1, dt * 10);
            techTask.walkPhase += dt * 10;
            techNpc.group.position.set(techTask.x, 0, techTask.z);
            techNpc.group.rotation.y = techTask.rot;
            animateNpcWalk(techNpc, techTask.walkPhase, false);
          }
        }
      } else if (techTask.phase === 'repairing') {
        techTask.remainingSeconds -= realDt;
        animateNpcRepair(techNpc, elapsed);
        if (techTask.remainingSeconds <= 0) {
          if (techTask.kind === 'ROBOT' && techTask.robotAgent) {
            const a = techTask.robotAgent;
            a.broken = false;
            a.stuck = false;
            a.repairing = false;
            a.inspected = false;
            a.st = a.busy ? 'Tiếp tục nhiệm vụ' : 'Sẵn sàng';
            const beacon = robotBeacons.get(a.id);
            if (beacon) beacon.visible = false;
            if (techTask.incidentId) {
              onIncidentAction(techTask.incidentId, 'COMPLETE_REPAIR', { targetLabel: a.name });
            }
            onCornerToast({
              title: `Đã sửa xong ${a.name}`,
              detail: 'Robot đã hoạt động trở lại bình thường.',
              tone: 'success',
            });
          } else if (techTask.kind === 'CONVEYOR' && techTask.beltObj) {
            const b = techTask.beltObj;
            b.broken = false;
            b.repairing = false;
            b.inspected = false;
            b.lamp.color.setHex(0x2fd16b);
            const beacon = beltBeacons.get(b.idx);
            if (beacon) beacon.visible = false;
            if (techTask.incidentId) {
              onIncidentAction(techTask.incidentId, 'COMPLETE_REPAIR', {
                targetLabel: `Băng chuyền #${b.idx + 1}`,
              });
            }
            onCornerToast({
              title: `Đã sửa xong Băng chuyền #${b.idx + 1}`,
              detail: 'Băng chuyền đã tiếp tục chạy bình thường.',
              tone: 'success',
            });
          }
          syncOpenEquipmentModal();
          techTask.phase = 'returning';
          techTask.path = computeCollisionFreeWarehousePath(
            techTask.x,
            techTask.z,
            TECH_HOME.x,
            TECH_HOME.z,
          );
        }
      }
    }

    if (vehState.active) {
      if (truckBeacon.visible) {
        const bulb = truckBeacon.getObjectByName('beaconBulb') as THREE.Mesh | undefined;
        if (bulb) {
          (bulb.material as THREE.MeshBasicMaterial).color.setHex(
            Math.floor(elapsed * 5) % 2 === 0 ? 0xef4444 : 0xf59e0b,
          );
        }
      }

      if (vehState.phase === 'sub_arriving') {
        const pt = vehState.subRoutePts[vehState.subRouteIdx];
        if (!pt || moveRigToward(subTruckRig.group, pt.x, pt.z, 13, dt)) {
          vehState.subRouteIdx++;
          if (vehState.subRouteIdx >= vehState.subRoutePts.length) {
            vehState.phase = 'sub_transferring';
            vehState.transferSubStep = 'to_broken';
            vehState.transferTimer = 0;
            subTruckRig.cabDoor.rotation.y = 1.1;
            subTruckRig.rearDoorL.rotation.y = -1.7;
            subTruckRig.rearDoorR.rotation.y = 1.7;
            transferDriverNpc.group.position.set(
              subTruckRig.group.position.x + 2,
              0,
              subTruckRig.group.position.z + 2.2,
            );
            transferDriverNpc.group.visible = true;
            onCornerToast({
              title: `Xe ${vehState.substituteVehicleCode} đã tới vị trí xe hỏng`,
              detail: `Nhân viên đang mở cửa thùng và bốc xếp ${vehState.boxCount} thùng sang xe mới.`,
              tone: 'info',
            });
            syncVehicleModal();
          }
        }
      } else if (vehState.phase === 'sub_transferring') {
        const brokenRearX = truck.position.x - 1.0;
        const brokenRearZ = truck.position.z + 1.8;
        const subRearX = subTruckRig.group.position.x - 0.8;
        const subRearZ = subTruckRig.group.position.z + 1.8;
        const targetX = vehState.transferSubStep === 'to_broken' ? brokenRearX : subRearX;
        const targetZ = vehState.transferSubStep === 'to_broken' ? brokenRearZ : subRearZ;

        const dx = targetX - transferDriverNpc.group.position.x;
        const dz = targetZ - transferDriverNpc.group.position.z;
        const dist = Math.hypot(dx, dz);
        const carrying = vehState.transferSubStep === 'to_sub';

        if (dist > 0.25) {
          const step = Math.min(dist, 4.6 * dt);
          transferDriverNpc.group.position.x += (dx / dist) * step;
          transferDriverNpc.group.position.z += (dz / dist) * step;
          transferDriverNpc.group.rotation.y = Math.atan2(dx, dz);
          vehState.npcPhase += dt * 11;
          animateNpcWalk(transferDriverNpc, vehState.npcPhase, carrying);
        } else if (vehState.transferSubStep === 'to_broken') {
          if (!vehState.carryBoxMesh) {
            const boxMesh = new THREE.Mesh(
              new THREE.BoxGeometry(0.68, 0.56, 0.68),
              new THREE.MeshStandardMaterial({ color: 0xc8955c, roughness: 0.75 }),
            );
            transferDriverNpc.carryAnchor.add(boxMesh);
            vehState.carryBoxMesh = boxMesh;
          }
          vehState.transferSubStep = 'to_sub';
        } else {
          if (vehState.carryBoxMesh) {
            transferDriverNpc.carryAnchor.remove(vehState.carryBoxMesh);
            vehState.carryBoxMesh = null;
          }
          const loadedIdx = vehState.transferredBoxes;
          const placed = new THREE.Mesh(
            new THREE.BoxGeometry(0.75, 0.62, 0.75),
            new THREE.MeshStandardMaterial({ color: 0xc8955c, roughness: 0.75 }),
          );
          placed.position.set(
            1.4 + (loadedIdx % 6) * 1.15,
            1.45 + Math.floor(loadedIdx / 12) * 0.66,
            ((Math.floor(loadedIdx / 6) % 2) - 0.5) * 1.05,
          );
          subTruckRig.cargoGroup.add(placed);

          const brokenLoaded = cargos.find((c) => c.userData.s === 'loaded');
          if (brokenLoaded) {
            truck.remove(brokenLoaded);
            const idxInArr = cargos.indexOf(brokenLoaded);
            if (idxInArr >= 0) cargos.splice(idxInArr, 1);
          }

          vehState.transferredBoxes += 1;
          syncVehicleModal();

          if (vehState.transferredBoxes >= vehState.boxCount) {
            transferDriverNpc.group.visible = false;
            resetNpcPose(transferDriverNpc);
            subTruckRig.cabDoor.rotation.y = 0;
            subTruckRig.rearDoorL.rotation.y = 0;
            subTruckRig.rearDoorR.rotation.y = 0;
            vehState.phase = 'sub_waiting_command';
            onCornerToast({
              title: `Đã chuyển xong ${vehState.boxCount} thùng sang xe ${vehState.substituteVehicleCode}`,
              detail: 'Nhấn vào xe thay thế để xác nhận điểm giao và bấm "Bắt đầu đi".',
              tone: 'warning',
            });
            vehicleModalOpen = true;
            setVehicleBreakdownModal(getVehicleModalState());
          } else {
            vehState.transferSubStep = 'to_broken';
          }
        }
      } else if (vehState.phase === 'sub_departed') {
        const pt = vehState.subRoutePts[vehState.subRouteIdx];
        if (!pt || moveRigToward(subTruckRig.group, pt.x, pt.z, 13, dt)) {
          vehState.subRouteIdx++;
          if (vehState.subRouteIdx >= vehState.subRoutePts.length) {
            while (subTruckRig.cargoGroup.children.length > 0) {
              subTruckRig.cargoGroup.remove(subTruckRig.cargoGroup.children[0]);
            }
            if (!vehState.subDelivered) {
              vehState.subDelivered = true;
              if (vehState.tripId) {
                onCompleteTripDelivery(vehState.tripId);
              }
              if (vehState.incidentId) {
                onIncidentAction(vehState.incidentId, 'COMPLETE_VEHICLE_INCIDENT', {
                  vehicleCode: vehState.substituteVehicleCode,
                });
              }
              onCornerToast({
                title: `Xe ${vehState.substituteVehicleCode} đã giao hàng thành công!`,
                detail: `Hoàn tất giao ${vehState.orderCodes.join(', ') || `${vehState.boxCount} thùng`} tới ${destMeta[vehState.dest]?.label || `Khu ${vehState.dest}`}.`,
                tone: 'success',
              });
            }
            vehState.phase = 'sub_returning';
            vehState.subRoutePts = [...destMeta[vehState.dest].pts].reverse().concat([{ x: 64, z: 0 }]);
            vehState.subRouteIdx = 0;
          }
        }
      } else if (vehState.phase === 'sub_returning') {
        const pt = vehState.subRoutePts[vehState.subRouteIdx];
        if (!pt || moveRigToward(subTruckRig.group, pt.x, pt.z, 15, dt)) {
          vehState.subRouteIdx++;
          if (vehState.subRouteIdx >= vehState.subRoutePts.length) {
            subTruckRig.group.visible = false;
            vehState.active = false;
            vehState.phase = 'idle';
          }
        }
      } else if (vehState.phase === 'rescue_arriving') {
        rescueVanRig.beaconMat.color.setHex(Math.floor(elapsed * 6) % 2 === 0 ? 0xf97316 : 0xfef08a);
        const pt = vehState.rescueRoutePts[vehState.rescueRouteIdx];
        if (!pt || moveRigToward(rescueVanRig.group, pt.x, pt.z, 14, dt)) {
          vehState.rescueRouteIdx++;
          if (vehState.rescueRouteIdx >= vehState.rescueRoutePts.length) {
            vehState.phase = 'rescue_repairing';
            rescueVanRig.sideDoor.rotation.y = 1.1;
            const mx = truck.position.x + 8.5;
            const mz = truck.position.z + (rescueVanRig.group.position.z < truck.position.z ? -2.0 : 2.0);
            rescueMechNpc.group.position.set(mx, 0, mz);
            rescueMechNpc.group.rotation.y = Math.atan2(
              truck.position.x + 9.5 - mx,
              truck.position.z - mz,
            );
            rescueMechNpc.group.visible = true;
            onCornerToast({
              title: 'Đội cứu hộ đã tới và đang sửa xe trực tiếp',
              detail: `Kỹ thuật viên đang dùng dụng cụ sửa động cơ (${vehState.repairDurationMinutes} phút).`,
              tone: 'info',
            });
            syncVehicleModal();
          }
        }
      } else if (vehState.phase === 'rescue_repairing') {
        rescueVanRig.beaconMat.color.setHex(Math.floor(elapsed * 6) % 2 === 0 ? 0xf97316 : 0xfef08a);
        animateNpcRepair(rescueMechNpc, elapsed);
        vehState.remainingRepairSeconds -= realDt;
        if (vehState.remainingRepairSeconds <= 0) {
          rescueMechNpc.group.visible = false;
          resetNpcPose(rescueMechNpc);
          rescueVanRig.sideDoor.rotation.y = 0;
          truckBeacon.visible = false;
          T.s = 'leave';
          if (vehState.incidentId) {
            onIncidentAction(vehState.incidentId, 'COMPLETE_VEHICLE_INCIDENT', {
              vehicleCode: vehState.brokenVehicleCode,
            });
          }
          onCornerToast({
            title: `Đã sửa xong xe ${vehState.brokenVehicleCode}`,
            detail: 'Xe đã khởi động lại và tiếp tục hành trình giao hàng.',
            tone: 'success',
          });
          vehicleModalOpen = false;
          setVehicleBreakdownModal(null);
          vehState.phase = 'rescue_leaving';
          vehState.rescueRoutePts = [{ x: 56, z: 0 }, { x: 66, z: 0 }];
          vehState.rescueRouteIdx = 0;
        }
      } else if (vehState.phase === 'rescue_leaving') {
        const pt = vehState.rescueRoutePts[vehState.rescueRouteIdx];
        if (!pt || moveRigToward(rescueVanRig.group, pt.x, pt.z, 15, dt)) {
          vehState.rescueRouteIdx++;
          if (vehState.rescueRouteIdx >= vehState.rescueRoutePts.length) {
            rescueVanRig.group.visible = false;
            vehState.active = false;
            vehState.phase = 'idle';
          }
        }
      }
    }

    uiSyncTimer += realDt;
    if (uiSyncTimer >= 0.4) {
      uiSyncTimer = 0;
      if (openEquipmentRef) syncOpenEquipmentModal();
      if (vehicleModalOpen) syncVehicleModal();
    }
  };

  const handleClickObject = (tags: THREE.Object3D[]): boolean => {
    const subTruckTag = tags.find((t) => t.userData.subTruck);
    const outTruckTag = tags.find((t) => t.userData.outboundTruck);
    if ((subTruckTag || outTruckTag) && vehState.active) {
      openEquipmentRef = null;
      setEquipmentInspector(null);
      vehicleModalOpen = true;
      setVehicleBreakdownModal(getVehicleModalState());
      return true;
    }

    const amrTag = tags.find((t) => t.userData.amrAgent);
    if (amrTag) {
      const a = amrTag.userData.amrAgent;
      vehicleModalOpen = false;
      setVehicleBreakdownModal(null);
      openEquipmentRef = { kind: 'ROBOT', id: a.id };
      setEquipmentInspector(getRobotInspectorState(a));
      return true;
    }

    const beltTag = tags.find((t) => t.userData.conveyorIdx !== undefined);
    if (beltTag) {
      const bIdx = Number(beltTag.userData.conveyorIdx);
      const b = belts[bIdx];
      if (b) {
        vehicleModalOpen = false;
        setVehicleBreakdownModal(null);
        openEquipmentRef = { kind: 'CONVEYOR', idx: bIdx };
        setEquipmentInspector(getBeltInspectorState(b));
        return true;
      }
    }

    return false;
  };

  const focusIncident = (inc: any) => {
    if (inc.category === 'ROBOT_BREAKDOWN') {
      const a = ag.find((x) => x.type === 'r' && (x.incidentId === inc.id || x.broken)) || ag.find((x) => x.type === 'r');
      if (a) {
        glideCameraTo(a.x, 1.5, a.z, 12);
        openEquipmentRef = { kind: 'ROBOT', id: a.id };
        setEquipmentInspector(getRobotInspectorState(a));
      }
    } else if (inc.category === 'CONVEYOR_BREAKDOWN') {
      const b = belts.find((x) => x.incidentId === inc.id || x.broken) || belts[0];
      if (b) {
        glideCameraTo(-17.75, 1.2, b.z, 13);
        openEquipmentRef = { kind: 'CONVEYOR', idx: b.idx };
        setEquipmentInspector(getBeltInspectorState(b));
      }
    } else if (inc.category === 'VEHICLE_BREAKDOWN') {
      const focusObj = subTruckRig.group.visible ? subTruckRig.group : truck;
      glideCameraTo(focusObj.position.x + 4, 2, focusObj.position.z, 22);
      if (vehState.active) {
        vehicleModalOpen = true;
        setVehicleBreakdownModal(getVehicleModalState());
      }
    }
  };

  const closeEquipmentInspector = () => {
    openEquipmentRef = null;
    setEquipmentInspector(null);
  };

  const closeVehicleBreakdownModal = () => {
    vehicleModalOpen = false;
    setVehicleBreakdownModal(null);
  };

  return {
    tick,
    handleClickObject,
    focusIncident,
    inspectOpenEquipment,
    startRepairOpenEquipment,
    dispatchSubstituteVehicle,
    startSubstituteDeparture,
    dispatchRescueTeam,
    closeEquipmentInspector,
    closeVehicleBreakdownModal,
  };
}

import React, { useState, useEffect, useRef } from 'react';
import { api } from '../services/api';
import { socket } from '../services/socket';
import { KpiCards } from '../components/KpiCards';
import { WarehouseGrid } from '../components/WarehouseGrid';
import { OrderFulfillment, Order } from '../components/OrderFulfillment';
import { TransportDispatch } from '../components/TransportDispatch';
import { IncidentModal, Incident } from '../components/IncidentModal';
import { IncidentCornerHub, ActiveIncidentItem, CornerToast } from '../components/incidents/IncidentCornerHub';
import { DecisionReplay } from '../components/DecisionReplay';
import { Warehouse3DCanvas, CargoItemData, RackData } from '../components/warehouse3d/Warehouse3DCanvas';
import { WarehouseHud } from '../components/warehouse3d/WarehouseHud';
import { CameraViewsBar } from '../components/warehouse3d/CameraViewsBar';
import { CargoInfoDrawer } from '../components/warehouse3d/CargoInfoDrawer';
import { WarehouseManagementModal } from '../components/warehouse3d/WarehouseManagementModal';
import { TeamJudgeDetailModal } from '../components/teacher/TeamJudgeDetailModal';
import { Settings2, Maximize2, Minimize2, Send, CheckCircle2, Award, ScrollText, AlertTriangle, Clock } from 'lucide-react';

interface Props {
  data: {
    roomId: string;
    roomCode: string;
    teamId: string;
    teamName: string;
    studentName: string;
    userId?: string;
    role: string;
    status?: string;
  };
  onExit: () => void;
}

export const StudentArenaPage: React.FC<Props> = ({ data, onExit }) => {
  const { roomId, roomCode, teamId, teamName, studentName, userId, role } = data;

  const [viewMode, setViewMode] = useState<'3D' | '2D'>('3D');

  const [activeTab, setActiveTab] = useState<'WAREHOUSE' | 'ORDERS' | 'TRANSPORT' | 'REPLAY'>('WAREHOUSE');

  const [clock, setClock] = useState<{ elapsedSeconds: number; remainingSeconds: number; simMinute: number }>({
    elapsedSeconds: 0,
    remainingSeconds: 3600,
    simMinute: 0,
  });
  const [isFinished, setIsFinished] = useState(data?.status === 'FINISHED' || data?.status === 'CANCELLED');
  const [isPaused, setIsPaused] = useState(data?.status === 'PAUSED' || data?.status === 'WAITING');
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [submittedMeta, setSubmittedMeta] = useState<{
    submittedAt?: string | null;
    submittedElapsedSeconds?: number | null;
    submittedSimMinute?: number | null;
    submittedBy?: string | null;
  } | null>(null);
  const [showSubmitConfirm, setShowSubmitConfirm] = useState(false);
  const [submittingExam, setSubmittingExam] = useState(false);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [detailModalTab, setDetailModalTab] = useState<'SCORING' | 'ACTIVITY_LOG'>('SCORING');

  const [isInitialLoaded, setIsInitialLoaded] = useState(false);
  const [dashboardData, setDashboardData] = useState<any>(null);
  const [myJudgeGrade, setMyJudgeGrade] = useState<any>(null);
  const [myTeamJudge, setMyTeamJudge] = useState<any>(null);
  const [warehouseData, setWarehouseData] = useState<{ locations: any[]; inventory: any[] }>({ locations: [], inventory: [] });
  const [orders, setOrders] = useState<Order[]>([]);
  const [vehicles, setVehicles] = useState<any[]>([]);
  const [activeIncident, setActiveIncident] = useState<Incident | null>(null);
  const [activeIncidents, setActiveIncidents] = useState<ActiveIncidentItem[]>([]);
  const [cornerToasts, setCornerToasts] = useState<CornerToast[]>([]);
  const notifiedReleasedOrderIdsRef = useRef<Set<string>>(new Set());
  const initializedOrderIdsRef = useRef<boolean>(false);
  const lastMinuteSyncedRef = useRef<number>(0);

  const addCornerToast = (toast: {
    title: string;
    detail?: string;
    tone: 'info' | 'warning' | 'success' | 'danger';
  }) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setCornerToasts((prev) => [{ id, ...toast, createdAt: Date.now() }, ...prev].slice(0, 5));
    setTimeout(() => {
      setCornerToasts((prev) => prev.filter((t) => t.id !== id));
    }, 6500);
  };

  const announceNewlyReleasedOrders = (releasedList: any[], simMin?: number) => {
    const unannounced = (releasedList || []).filter(
      (o) => o?.id && !notifiedReleasedOrderIdsRef.current.has(String(o.id))
    );
    if (unannounced.length === 0) return;
    unannounced.forEach((o) => notifiedReleasedOrderIdsRef.current.add(String(o.id)));
    if (unannounced.length === 1) {
      const ord = unannounced[0];
      const priorityTone = ord.priority === 'URGENT' || ord.priority === 'VIP' ? 'warning' : 'info';
      const detailParts = [
        ord.customerName || 'Khách hàng mới',
        ord.deliveryZone || '',
        ord.deadlineSimulationMinute !== undefined ? `Hạn giao: Phút ${ord.deadlineSimulationMinute}` : '',
      ].filter(Boolean);
      addCornerToast({
        title: `Có đơn hàng mới: ${ord.code}`,
        detail: detailParts.join(' · '),
        tone: priorityTone,
      });
    } else {
      const codes = unannounced.map((o) => o.code).join(', ');
      addCornerToast({
        title: `Có ${unannounced.length} đơn hàng mới (${codes})`,
        detail: `Vừa phát sinh tại Phút ${simMin ?? clock.simMinute}. Nhấn danh sách đơn để điều phối.`,
        tone: 'warning',
      });
    }
  };

  const defaultPresetForRole: 'all' | 'inbound' | 'rack' | 'belt' | 'out' =
    role === 'CEO'
      ? 'inbound'
      : role === 'INVENTORY_MANAGER' || role === 'FINANCE_CUSTOMER'
        ? 'rack'
        : role === 'TRANSPORT_DISPATCHER'
          ? 'out'
          : 'belt';
  const defaultTabForRole: number =
    role === 'INVENTORY_MANAGER' || role === 'CEO'
      ? 1
      : role === 'TRANSPORT_DISPATCHER'
        ? 3
        : 2;

  const [simSpeed] = useState<number>(1);
  const [cameraPreset, setCameraPreset] = useState<'all' | 'inbound' | 'rack' | 'belt' | 'out' | 'route'>(defaultPresetForRole);
  const [cameraResetKey, setCameraResetKey] = useState<number>(0);
  const [selectedCargo, setSelectedCargo] = useState<CargoItemData | null>(null);
  const [selectedRack, setSelectedRack] = useState<RackData | null>(null);
  const [isManagementOpen, setIsManagementOpen] = useState<boolean>(false);
  const [managementTab, setManagementTab] = useState<number>(defaultTabForRole);
  const [activePickOrderId, setActivePickOrderId] = useState<string | null>(null);

  const [stats3D, setStats3D] = useState({
    orderLeft: 0,
    inspected: 0,
    handoverCount: 0,
    stagedCount: 0,
    shippedCount: 0,
    truckStatus: 'Chờ lệnh xuất xe',
    events: ['Khởi động hệ thống mô phỏng 3D Logistics...', 'AMR & NPC sẵn sàng vận hành.'],
  });

  const fetchTimerRef = useRef<number | null>(null);
  const fetchInFlightRef = useRef<boolean>(false);
  const fetchQueuedRef = useRef<boolean>(false);
  const initRetryCountRef = useRef<number>(0);

  const scheduleFetchAllData = (delayMs = 350) => {
    if (fetchTimerRef.current !== null) {
      window.clearTimeout(fetchTimerRef.current);
    }
    fetchTimerRef.current = window.setTimeout(() => {
      fetchTimerRef.current = null;
      void fetchAllData();
    }, delayMs);
  };

  const fetchJudgeReport = async () => {
    try {
      const judgeRes = await api.get(`/rooms/${roomId}/judge-report`);
      if (judgeRes?.data?.teams) {
        const tReport = judgeRes.data.teams.find((t: any) => t.teamId === teamId);
        if (tReport) {
          setMyTeamJudge(tReport);
          const mGrade =
            (tReport.memberGrades || []).find(
              (m: any) => (userId && m.userId === userId) || m.roleCode === role
            ) || null;
          setMyJudgeGrade(mGrade);
        }
      }
    } catch {
    }
  };

  const fetchAllData = async () => {
    if (fetchInFlightRef.current) {
      fetchQueuedRef.current = true;
      return;
    }
    fetchInFlightRef.current = true;
    try {
      const [dashRes, whRes, ordRes, vehRes, incRes] = await Promise.all([
        api.get(`/teams/${teamId}/dashboard`),
        api.get(`/teams/${teamId}/warehouse`),
        api.get(`/orders/team/${teamId}`),
        api.get(`/teams/${teamId}/transport/vehicles`),
        api.get(`/incidents/team/${teamId}`),
      ]);

      initRetryCountRef.current = 0;
      setDashboardData(dashRes.data);
      const serverRoom = dashRes.data?.room;
      const roomStatus = serverRoom?.status;
      const teamSubmitted = Boolean(dashRes.data?.isSubmitted || dashRes.data?.team?.isSubmitted);
      if (teamSubmitted) {
        setIsSubmitted(true);
        setSubmittedMeta({
          submittedAt: dashRes.data?.submittedAt || dashRes.data?.team?.submittedAt,
          submittedElapsedSeconds:
            dashRes.data?.submittedElapsedSeconds ?? dashRes.data?.team?.submittedElapsedSeconds ?? null,
          submittedSimMinute:
            dashRes.data?.submittedSimMinute ?? dashRes.data?.team?.submittedSimMinute ?? null,
          submittedBy: dashRes.data?.submittedBy || dashRes.data?.team?.submittedBy,
        });
      }
      if (serverRoom) {
        const isWaiting = roomStatus === 'WAITING';
        const durationSec = Number(serverRoom.durationMinutes || 60) * 60;
        const frozenElapsed =
          teamSubmitted && (dashRes.data?.submittedElapsedSeconds ?? dashRes.data?.team?.submittedElapsedSeconds) != null
            ? Number(dashRes.data?.submittedElapsedSeconds ?? dashRes.data?.team?.submittedElapsedSeconds)
            : null;
        const elapsed = isWaiting ? 0 : frozenElapsed !== null ? frozenElapsed : Number(serverRoom.elapsedSeconds || 0);
        const remaining = isWaiting
          ? durationSec
          : frozenElapsed !== null
            ? Math.max(0, durationSec - frozenElapsed)
            : Number(serverRoom.remainingSeconds ?? durationSec);
        setClock((prev) => {
          if (isInitialLoaded && !teamSubmitted && Math.abs(remaining - prev.remainingSeconds) <= 1) {
            return prev;
          }
          return {
            elapsedSeconds: elapsed,
            remainingSeconds: remaining,
            simMinute: isWaiting ? 0 : Math.floor(elapsed / 60),
          };
        });
      }
      setIsPaused(roomStatus === 'PAUSED' || roomStatus === 'WAITING');
      if (roomStatus === 'FINISHED' || roomStatus === 'CANCELLED') {
        setIsFinished(true);
      }
      setWarehouseData(whRes.data);
      const fetchedOrders: Order[] = Array.isArray(ordRes.data) ? ordRes.data : [];
      if (!initializedOrderIdsRef.current) {
        fetchedOrders.forEach((o) => notifiedReleasedOrderIdsRef.current.add(String(o.id)));
        initializedOrderIdsRef.current = true;
      } else {
        const newlyAppeared = fetchedOrders.filter(
          (o) =>
            Number(o.releaseSimulationMinute || 0) > 0 &&
            !notifiedReleasedOrderIdsRef.current.has(String(o.id))
        );
        if (newlyAppeared.length > 0) {
          announceNewlyReleasedOrders(newlyAppeared);
        }
      }
      setOrders(fetchedOrders);
      setVehicles(vehRes.data);

      const allActiveIncs: ActiveIncidentItem[] = (incRes.data || []).filter(
        (i: any) => i.status === 'ACTIVE'
      );
      setActiveIncidents(allActiveIncs);
      const legacyOptionInc = allActiveIncs.find(
        (i: any) => Array.isArray((i as any).options) && (i as any).options.length > 0
      );
      setActiveIncident((legacyOptionInc as any) || null);

      const pendingCount = ordRes.data.filter((o: any) => o.status === 'PENDING').length;
      if (pendingCount > 0) {
        setStats3D((prev) => ({ ...prev, orderLeft: pendingCount }));
      }
      setIsInitialLoaded(true);
    } catch (err) {
      console.error(err);
      if (!isInitialLoaded && initRetryCountRef.current < 3) {
        initRetryCountRef.current += 1;
        const backoffMs = initRetryCountRef.current * 900;
        scheduleFetchAllData(backoffMs);
      } else {
        setIsInitialLoaded(true);
      }
    } finally {
      fetchInFlightRef.current = false;
      if (fetchQueuedRef.current) {
        fetchQueuedRef.current = false;
        scheduleFetchAllData(250);
      }
    }
  };

  useEffect(() => {
    if (isSubmitted || isFinished || isDetailModalOpen) {
      void fetchJudgeReport();
    }
  }, [isSubmitted, isFinished, isDetailModalOpen]);

  useEffect(() => {
    const initialJitterMs = Math.floor(Math.random() * 400);
    scheduleFetchAllData(initialJitterMs);

    if (!socket.connected) {
      socket.connect();
    }
    const joinSocketChannels = () => {
      socket.emit('join_room', { roomId });
      socket.emit('join_team', { teamId });
    };
    joinSocketChannels();
    socket.on('connect', joinSocketChannels);

    const onClockTick = (c: any) => {
      if (c?.roomId && c.roomId !== roomId) return;
      if (isSubmitted) return;
      setClock((prev) => {
        if (Math.abs((c?.remainingSeconds ?? 0) - prev.remainingSeconds) <= 1) {
          return prev;
        }
        return c;
      });
      if (typeof c?.remainingSeconds === 'number' && c.remainingSeconds <= 0) {
        setIsFinished(true);
      }
    };
    const onTeamSubmitted = (payload: any) => {
      if (payload?.teamId && payload.teamId !== teamId) return;
      setIsSubmitted(true);
      setSubmittedMeta({
        submittedAt: payload.submittedAt,
        submittedElapsedSeconds: payload.submittedElapsedSeconds,
        submittedSimMinute: payload.submittedSimMinute,
        submittedBy: payload.submittedBy,
      });
      if (payload.teamJudge) {
        setMyTeamJudge(payload.teamJudge);
        const mGrade =
          (payload.teamJudge.memberGrades || []).find(
            (m: any) => (userId && m.userId === userId) || m.roleCode === role,
          ) || null;
        setMyJudgeGrade(mGrade);
      }
      if (payload.roomStatus === 'FINISHED') {
        setIsFinished(true);
      }
      fetchAllData();
    };
    const onRoomStatusChanged = (payload: any) => {
      if (payload?.roomId && payload.roomId !== roomId) return;
      if (payload?.status === 'PAUSED') {
        setIsPaused(true);
      } else if (payload?.status === 'RUNNING') {
        setIsPaused(false);
      } else if (payload?.status === 'FINISHED' || payload?.status === 'CANCELLED') {
        setIsPaused(false);
        setIsFinished(true);
        fetchAllData();
      }
    };

    socket.on('clock_tick', onClockTick);
    socket.on('room_status_changed', onRoomStatusChanged);
    socket.on('team_submitted', onTeamSubmitted);
    socket.on('incident_triggered', (inc: any) => {
      if (inc && Array.isArray(inc.options) && inc.options.length > 0) {
        setActiveIncident(inc);
      } else if (inc) {
        setActiveIncidents((prev) => {
          const exists = prev.some((p) => p.id === inc.id);
          return exists ? prev.map((p) => (p.id === inc.id ? inc : p)) : [inc, ...prev];
        });
        const spawnedCodes = Array.isArray(inc.metadata?.spawnedOrderCodes)
          ? inc.metadata.spawnedOrderCodes
          : [];
        const detailText =
          inc.category === 'ORDER_SURGE'
            ? spawnedCodes.length > 0
              ? `Đơn khẩn mới: ${spawnedCodes.join(', ')}. Nhấn thông báo để xem đơn hoặc đặt nhập hàng.`
              : inc.description
            : inc.category === 'VEHICLE_BREAKDOWN'
            ? `Xe ${inc.metadata?.vehicleCode || 'giao hàng'} gặp sự cố giữa tuyến. Nhấn vào xe hoặc thông báo để xử lý.`
            : `${inc.description || 'Nhấn thông báo góc trên phải để kiểm tra và xử lý.'}`;
        addCornerToast({
          title: inc.title || 'Phát sinh sự cố vận hành',
          detail: detailText,
          tone: inc.category === 'ORDER_SURGE' ? 'warning' : 'danger',
        });
      }
      scheduleFetchAllData();
    });
    socket.on('incident_updated', () => scheduleFetchAllData());
    socket.on('incident_resolved', (inc: any) => {
      if (inc?.category === 'ORDER_SURGE') {
        addCornerToast({
          title: 'Đã hoàn tất sự cố đơn hàng khẩn',
          detail: inc.title || 'Tất cả đơn khẩn đã được giao thành công.',
          tone: 'success',
        });
      }
      scheduleFetchAllData();
    });
    socket.on('order_released', (payload: any) => {
      if (Array.isArray(payload?.orders) && payload.orders.length > 0) {
        announceNewlyReleasedOrders(payload.orders, payload.simMinute);
      }
      scheduleFetchAllData();
    });
    socket.on('team_notification', (payload: any) => {
      if (payload?.title) {
        addCornerToast({
          title: String(payload.title),
          detail: payload.detail ? String(payload.detail) : undefined,
          tone:
            payload.tone === 'success' || payload.tone === 'warning' || payload.tone === 'danger'
              ? payload.tone
              : 'info',
        });
      }
    });
    socket.on('orders_updated', () => scheduleFetchAllData());
    socket.on('warehouse_updated', () => scheduleFetchAllData());
    socket.on('order_updated', () => scheduleFetchAllData());
    socket.on('trip_dispatched', () => scheduleFetchAllData());
    socket.on('vehicle_called_to_dock', () => scheduleFetchAllData());
    socket.on('vehicle_recalled', () => scheduleFetchAllData());
    socket.on('trip_orders_assigned', () => scheduleFetchAllData());
    socket.on('trip_departed', () => scheduleFetchAllData());
    socket.on('trip_completed', () => scheduleFetchAllData());
    socket.on('team_budget_updated', () => scheduleFetchAllData());
    socket.on('purchase_order_created', () => scheduleFetchAllData());
    socket.on('purchase_order_updated', () => scheduleFetchAllData());
    socket.on('inbound_delivered', (payload: any) => {
      addCornerToast({
        title: 'Hàng nhập mới đã về bãi nhập',
        detail: payload?.supplierName
          ? `Nhà cung cấp ${payload.supplierName} đã giao hàng vào bãi`
          : 'Kiện hàng mới đang chờ kiểm tra tại bãi nhập',
        tone: 'info',
      });
      scheduleFetchAllData();
    });
    socket.on('sim_3d_action', (msg: any) => {
      if (msg?.type) {
        simCommandRef.current?.applyRemote3dAction?.(String(msg.type), msg.payload || {});
      }
    });

    return () => {
      if (fetchTimerRef.current !== null) {
        window.clearTimeout(fetchTimerRef.current);
        fetchTimerRef.current = null;
      }
      socket.off('connect', joinSocketChannels);
      socket.emit('leave_room', { roomId });
      socket.emit('leave_team', { teamId });
      socket.off('clock_tick', onClockTick);
      socket.off('room_status_changed', onRoomStatusChanged);
      socket.off('team_submitted', onTeamSubmitted);
      socket.off('incident_triggered');
      socket.off('incident_updated');
      socket.off('incident_resolved');
      socket.off('order_released');
      socket.off('team_notification');
      socket.off('orders_updated');
      socket.off('warehouse_updated');
      socket.off('order_updated');
      socket.off('trip_dispatched');
      socket.off('vehicle_called_to_dock');
      socket.off('vehicle_recalled');
      socket.off('trip_orders_assigned');
      socket.off('trip_departed');
      socket.off('trip_completed');
      socket.off('team_budget_updated');
      socket.off('purchase_order_created');
      socket.off('purchase_order_updated');
      socket.off('inbound_delivered');
      socket.off('sim_3d_action');
    };
  }, [roomId, teamId]);

  useEffect(() => {
    if (isPaused || isFinished || isSubmitted) return;
    const secTimer = setInterval(() => {
      setClock((prev) => {
        if (prev.remainingSeconds <= 0) return prev;
        const nextElapsed = prev.elapsedSeconds + 1;
        const nextRemaining = Math.max(0, prev.remainingSeconds - 1);
        return {
          elapsedSeconds: nextElapsed,
          remainingSeconds: nextRemaining,
          simMinute: Math.floor(nextElapsed / 60),
        };
      });
    }, 1000);
    return () => clearInterval(secTimer);
  }, [isPaused, isFinished, isSubmitted]);

  useEffect(() => {
    if (!isInitialLoaded || isPaused || isFinished || isSubmitted) return;
    if (clock.simMinute > lastMinuteSyncedRef.current) {
      lastMinuteSyncedRef.current = clock.simMinute;
      fetchAllData();
    }
  }, [clock.simMinute, isInitialLoaded, isPaused, isFinished, isSubmitted]);

  const logUiActivity = (decisionType: string, note: string, commandData?: Record<string, any>) => {
    if (!teamId || isSubmitted || isFinished) return;
    api
      .post(`/teams/${teamId}/activity-log`, {
        roomId,
        userName: studentName,
        userRole: role,
        decisionType,
        commandData: commandData || {},
        note,
      })
      .catch(() => {
        // Ignore transient network errors for UI telemetry
      });
  };

  const handleConfirmSubmitExam = async () => {
    if (submittingExam || isSubmitted) return;
    setSubmittingExam(true);
    try {
      const res = await api.post(`/teams/${teamId}/submit`, {
        userName: studentName,
      });
      setIsSubmitted(true);
      setShowSubmitConfirm(false);
      if (res.data?.team) {
        setSubmittedMeta({
          submittedAt: res.data.team.submittedAt,
          submittedElapsedSeconds: res.data.team.submittedElapsedSeconds,
          submittedSimMinute: res.data.team.submittedSimMinute,
          submittedBy: res.data.team.submittedBy,
        });
      }
      if (res.data?.teamJudge) {
        setMyTeamJudge(res.data.teamJudge);
        const mGrade =
          (res.data.teamJudge.memberGrades || []).find(
            (m: any) => (userId && m.userId === userId) || m.roleCode === role,
          ) || null;
        setMyJudgeGrade(mGrade);
      }
      if (res.data?.roomStatus === 'FINISHED') {
        setIsFinished(true);
      }
      await fetchAllData();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Lỗi khi nộp bài thi');
    } finally {
      setSubmittingExam(false);
    }
  };

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const getRoleLabel = (r: string) => {
    if (Number(dashboardData?.room?.configSnapshot?.maxMembersPerTeam) === 1) {
      return '👑 Điều hành toàn diện (5 Role: Tiếp nhận • Tồn kho • Đơn hàng • KCS & Bãi xuất • Vận tải)';
    }
    switch (r) {
      case 'CEO':
        return '🔍 Role 1 · Tiếp nhận & KCS đầu vào (Bãi Nhập & Xử lý hàng lỗi)';
      case 'INVENTORY_MANAGER':
        return '📦 Role 2 · Quản lý tồn kho & Sắp xếp kệ (Khu 1: Slotting & ROP/EOQ)';
      case 'FINANCE_CUSTOMER':
        return '📋 Role 3 · Điều phối đơn hàng & Lấy hàng (SLA Slack, FEFO & AMR)';
      case 'WAREHOUSE_MANAGER':
        return '⚙️ Role 4 · KCS băng chuyền & Điều phối bãi tập kết xuất (Khu 2 → TK-XX)';
      case 'TRANSPORT_DISPATCHER':
        return '🚚 Role 5 · Điều phối vận tải, Rủi ro tài chính & Sự cố (Khu 3 & Tuyến giao)';
      default:
        return r;
    }
  };

  const handleToggleSpeed = () => {};

  const handleOpenManagement = (tabIndex?: number) => {
    const tab = tabIndex ?? defaultTabForRole;
    setManagementTab(tab);
    setIsManagementOpen(true);
    logUiActivity('OPEN_MANAGEMENT_MODAL', `Mở Trung tâm điều phối kho (Tab ${tab})`, { tabIndex: tab });
  };

  const simCommandRef = useRef<{
    enqueueOrderPick: (
      orderCode: string,
      items: { skuCode: string; skuName?: string; requiredQty: number }[],
      deliveryZone?: string
    ) => void;
    dispatchOutboundTruck: (zone?: 'A' | 'B' | 'C') => boolean;
    openDispatchModal?: () => void;
    openInboundPurchaseModal?: () => void;
    focusIncident?: (incident: any) => void;
    applyRemote3dAction?: (type: string, payload?: Record<string, any>) => void;
  } | null>(null);

  const handleOperationalIncidentAction = async (
    incidentId: string,
    action: string,
    extra?: Record<string, any>
  ) => {
    try {
      await api.post(`/incidents/${incidentId}/action`, {
        action,
        userName: studentName,
        userRole: role,
        roomId,
        simulationMinute: clock.simMinute,
        ...(extra || {}),
      });
      await fetchAllData();
    } catch (err: any) {
      addCornerToast({
        title: 'Không thể cập nhật xử lý sự cố',
        detail: err?.response?.data?.message || 'Vui lòng thử lại.',
        tone: 'danger',
      });
    }
  };

  const handleFocusIncident = (inc: ActiveIncidentItem) => {
    if (inc.category === 'ORDER_SURGE') {
      const spawnedCodes = inc.metadata?.spawnedOrderCodes || [];
      const matched = orders.find((o) => spawnedCodes.includes(o.code));
      if (matched) {
        setActivePickOrderId(matched.id);
      }
      if (viewMode === '2D') {
        setActiveTab('ORDERS');
      } else {
        setManagementTab(2);
        setIsManagementOpen(true);
      }
      return;
    }
    setIsManagementOpen(false);
    if (viewMode !== '3D') {
      setViewMode('3D');
    }
    setTimeout(() => {
      simCommandRef.current?.focusIncident?.(inc);
    }, 80);
  };

  const handlePickOrder = async (order: any) => {
    try {
      await api.post(`/orders/${order.id}/pick`, { userName: studentName, roomId });
      simCommandRef.current?.enqueueOrderPick(order.code, order.items || [], order.deliveryZone);
      fetchAllData();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Lỗi khi gửi lệnh lấy hàng cho AMR');
    }
  };

  const handlePackOrder = async (orderId: string, boxSize: 'SMALL' | 'MEDIUM' | 'LARGE') => {
    try {
      await api.post(`/orders/${orderId}/pack`, {
        chosenBoxSize: boxSize,
        userName: studentName,
        roomId,
      });
      fetchAllData();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Lỗi khi đóng gói đơn hàng');
    }
  };

  const handlePickFromBox = async (
    orderId: string,
    skuCode: string,
    qty: number,
    rackCode: string,
    tier?: number,
    locationId?: string,
    inventoryId?: string
  ) => {
    try {
      await api.post(`/orders/${orderId}/pick`, {
        skuCode,
        qty,
        locationCode: rackCode,
        tier,
        locationId,
        inventoryId,
        userName: studentName,
        roomId,
      });
      await fetchAllData();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Lỗi khi gửi yêu cầu lấy hàng tới AMR');
      throw err;
    }
  };

  const handleAssignSkuToRack = async (
    skuCode: string,
    locationId: string,
    _rackCode: string,
    tier: number,
    quantity?: number
  ) => {
    try {
      await api.post(`/teams/${teamId}/warehouse/assign`, {
        roomId,
        locationId,
        skuCode,
        tier,
        quantity,
        userName: studentName,
        simulationMinute: clock.simMinute,
      });
      await fetchAllData();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Lỗi khi xếp SKU lên kệ');
    }
  };

  const handleAssignBatchSkusToRacks = async (
    assignments: { locationId: string; rackCode: string; tier: number; skuCode: string; quantity?: number }[]
  ) => {
    try {
      const res = await api.post(`/teams/${teamId}/warehouse/assign-batch`, {
        roomId,
        userName: studentName,
        simulationMinute: clock.simMinute,
        assignments,
      });
      if (res.data?.locations && res.data?.inventory) {
        setWarehouseData({
          locations: res.data.locations,
          inventory: res.data.inventory,
        });
      } else {
        await fetchAllData();
      }
    } catch (err: any) {
      alert(err.response?.data?.message || 'Lỗi khi lưu sắp xếp SKU lên kệ');
      throw err;
    }
  };

  const handleDispatchTruck = () => {
    simCommandRef.current?.openDispatchModal?.();
  };

  const handleInboundPurchase = async (data: {
    supplierName: string;
    leadTimeSeconds?: number;
    autoDeliver?: boolean;
    items: Array<{ skuCode: string; skuName: string; quantity: number; unitPrice: number; category?: string }>;
  }) => {
    const res = await api.post(`/teams/${teamId}/warehouse/inbound-direct`, {
      roomId,
      userName: studentName,
      ...data,
    });
    await fetchAllData();
    return res.data;
  };

  const handleCallVehicleToDock = async (vehicleId: string) => {
    const res = await api.post(`/teams/${teamId}/transport/call-vehicle`, {
      roomId,
      vehicleId,
      userName: studentName,
    });
    await fetchAllData();
    return res.data;
  };

  const handleRecallVehicleFromDock = async (vehicleId: string) => {
    const res = await api.post(`/teams/${teamId}/transport/recall-vehicle`, {
      roomId,
      vehicleId,
      userName: studentName,
    });
    await fetchAllData();
    return res.data;
  };

  const handleAssignOrdersToVehicle = async (vehicleId: string, orderIds: string[], tripId?: string) => {
    const res = await api.post(`/teams/${teamId}/transport/assign-orders`, {
      roomId,
      vehicleId,
      orderIds,
      tripId,
      userName: studentName,
    });
    await fetchAllData();
    return res.data;
  };

  const handleDepartTruck = async (tripId?: string, vehicleId?: string) => {
    const res = await api.post(`/teams/${teamId}/transport/depart`, {
      roomId,
      tripId,
      vehicleId,
      userName: studentName,
    });
    await fetchAllData();
    return res.data;
  };

  const handleCompleteTripDelivery = async (tripId: string) => {
    const res = await api.post(`/teams/${teamId}/transport/complete-delivery`, {
      roomId,
      tripId,
      userName: studentName,
    });
    await fetchAllData();
    return res.data;
  };

  const handleInspectInboundQc = async (
    skuCodes?: string[],
    manualOutcome?: {
      status: 'PASSED_QC' | 'FAILED_QC';
      defectQty?: number;
      countedQty?: number;
      rfidVerified?: boolean;
      quickApprove?: boolean;
      singleBox?: boolean;
      boxHadHiddenDefect?: boolean;
      reason?: string;
    }
  ) => {
    const res = await api.post(`/teams/${teamId}/warehouse/inbound-qc/inspect`, {
      roomId,
      skuCodes,
      userName: studentName,
      manualOutcome,
    });
    await fetchAllData();
    return res.data;
  };

  const handleResolveInboundQcDefect = async (
    skuCode: string,
    action: 'RETURN_SUPPLIER' | 'REWORK' | 'SCRAP',
    defectQty?: number,
    boxHadHiddenDefect?: boolean
  ) => {
    const res = await api.post(`/teams/${teamId}/warehouse/inbound-qc/resolve`, {
      roomId,
      skuCode,
      action,
      defectQty,
      boxHadHiddenDefect,
      userName: studentName,
    });
    await fetchAllData();
    return res.data;
  };

  const handleResolveBeltDefect = async (
    skuCode: string,
    action: 'REPACK' | 'RETURN_TO_SHELF' | 'DISCARD',
    rackCode?: string,
    meta?: { leakedFromRole1?: boolean; defectType?: string; defectReason?: string }
  ) => {
    const res = await api.post(`/teams/${teamId}/warehouse/operations/repack`, {
      roomId,
      skuCode,
      action,
      rackCode,
      userName: studentName,
      leakedFromRole1: meta?.leakedFromRole1,
      defectType: meta?.defectType,
      defectReason: meta?.defectReason,
    });
    await fetchAllData();
    return res.data;
  };

  const handleRecordStagingHandover = async (payload: {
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
    missedHiddenDefect?: boolean;
    hiddenDefectReason?: string;
  }) => {
    const res = await api.post(`/teams/${teamId}/warehouse/operations/staging-handover`, {
      roomId,
      userName: studentName,
      ...payload,
    });
    return res.data;
  };

  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch (err) {
      console.error('Fullscreen error:', err);
    }
  };

  const currentCash = Number(dashboardData?.team?.budget || 20000000);
  const totalRevenue = Number(dashboardData?.team?.revenue || 0);
  const currentProfit = Number(dashboardData?.team?.profit || 0);
  const isSoloMode = Number(dashboardData?.room?.configSnapshot?.maxMembersPerTeam) === 1;
  const canPickOrders = isSoloMode || role === 'FINANCE_CUSTOMER';
  const canDispatchTransport = isSoloMode || role === 'TRANSPORT_DISPATCHER';
  const deliveredOrdersCount = orders.filter((o) => o.status === 'DELIVERED').length;
  const allOrdersDelivered = orders.length > 0 && deliveredOrdersCount === orders.length;
  const isLocked = isFinished || isSubmitted;

  return (
    <div
      className={
        viewMode === '3D'
          ? 'h-dvh w-full overflow-hidden bg-slate-950 text-slate-800 font-sans flex flex-col'
          : 'min-h-screen bg-[#edf2f7] text-slate-800 font-sans flex flex-col'
      }
    >
      {isPaused && !isLocked && (
        <div className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-amber-200 rounded-3xl max-w-md w-full p-6 sm:p-8 text-center shadow-2xl space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center text-3xl mx-auto">
              ⏸️
            </div>
            <div>
              <span className="text-[10px] font-black uppercase tracking-widest text-amber-800 bg-amber-50 px-2.5 py-1 rounded-full border border-amber-200">
                GIẢNG VIÊN ĐÃ TẠM DỪNG
              </span>
              <h2 className="ui-page-title text-slate-900 mt-2">Phòng Thi Đang Tạm Dừng</h2>
              <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                Đồng hồ, robot AMR, nhân sự NPC và mọi thao tác điều hành kho đã được tạm khóa. Vui lòng giữ nguyên màn hình, hệ thống sẽ tự động tiếp tục ngay khi Giảng viên bấm <strong>Tiếp tục (Resume)</strong>.
              </p>
            </div>
            <div className="inline-flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-4 py-2 text-xs font-mono font-bold text-slate-700">
              <span>⏱️ Thời gian còn lại:</span>
              <span className="text-amber-700">{formatTime(clock.remainingSeconds)}</span>
            </div>
          </div>
        </div>
      )}

      {showSubmitConfirm && !isLocked && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !submittingExam && setShowSubmitConfirm(false)}
        >
          <div
            className="bg-white border border-slate-200 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <div
                className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${allOrdersDelivered ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
                  }`}
              >
                {allOrdersDelivered ? <CheckCircle2 className="w-6 h-6" /> : <AlertTriangle className="w-6 h-6" />}
              </div>
              <div>
                <h3 className="ui-section-title text-slate-900">Xác nhận nộp bài &amp; chốt điểm</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {allOrdersDelivered
                    ? `Đội ${teamName} đã hoàn thành toàn bộ ${deliveredOrdersCount}/${orders.length} đơn hàng.`
                    : `Hiện đã giao ${deliveredOrdersCount}/${orders.length} đơn hàng. Bạn có chắc muốn nộp bài sớm?`}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 bg-slate-50 border border-slate-200/80 rounded-2xl p-3 text-center text-xs">
              <div>
                <div className="text-[11px] text-slate-500">Đơn đã giao</div>
                <div className="font-mono font-semibold text-emerald-700 text-sm">
                  {deliveredOrdersCount}/{orders.length}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">Thời gian thi</div>
                <div className="font-mono font-semibold text-indigo-700 text-sm">
                  {formatTime(clock.elapsedSeconds)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">Lợi nhuận</div>
                <div className={`font-mono font-semibold text-xs mt-0.5 ${currentProfit >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                  {currentProfit.toLocaleString('vi-VN')}đ
                </div>
              </div>
            </div>

            <div className="text-xs text-slate-600 bg-slate-50 border border-slate-200/80 rounded-xl p-3 leading-relaxed">
              Sau khi nộp bài, đồng hồ của đội sẽ dừng ngay lập tức và hệ thống tự động tổng hợp điểm chi tiết 5 khâu từ nhật ký thao tác.
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                disabled={submittingExam}
                onClick={() => setShowSubmitConfirm(false)}
                className="flex-1 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium text-xs transition cursor-pointer"
              >
                Tiếp tục làm bài
              </button>
              <button
                type="button"
                disabled={submittingExam}
                onClick={handleConfirmSubmitExam}
                className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-medium text-xs shadow-xs transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{submittingExam ? 'Đang chấm điểm...' : 'Nộp bài & Chốt điểm'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {isLocked && !isDetailModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-3xl max-w-lg w-full p-6 sm:p-7 text-center shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto">
            <div>
              <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
                {isSubmitted ? 'Đã nộp bài thành công' : 'Phòng thi đã kết thúc'}
              </span>
              <h2 className="ui-page-title text-slate-900 mt-2.5">
                {isSubmitted ? `Kết quả — ${teamName}` : 'Phòng thi đã kết thúc'}
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                {isSubmitted
                  ? `Thời gian hoàn thành: ${formatTime(submittedMeta?.submittedElapsedSeconds ?? clock.elapsedSeconds)} (Phút ${submittedMeta?.submittedSimMinute ?? clock.simMinute})`
                  : `Kết quả của ${teamName} đã được chốt tự động.`}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2.5 bg-slate-50 border border-slate-200/80 rounded-2xl p-3.5 text-xs">
              <div>
                <div className="text-[11px] font-semibold text-slate-500">Tổng điểm</div>
                <div className="text-xl font-semibold text-indigo-700 font-mono mt-0.5">
                  {myTeamJudge?.teamScore10 !== undefined
                    ? `${Number(myTeamJudge.teamScore10).toFixed(2)}`
                    : Number((dashboardData?.team?.score || 0) / 10).toFixed(2)}
                  <span className="text-xs font-normal text-slate-400"> /10</span>
                </div>
              </div>
              <div>
                <div className="text-[11px] font-semibold text-slate-500">Đơn hàng</div>
                <div className="text-xl font-semibold text-emerald-700 font-mono mt-0.5">
                  {deliveredOrdersCount}/{orders.length}
                </div>
                <div className="text-[10px] text-slate-500">
                  Đúng hạn {myTeamJudge?.onTimeRate ?? dashboardData?.score?.onTimeDelivery ?? 100}%
                </div>
              </div>
              <div>
                <div className="text-[11px] font-semibold text-slate-500">Lợi nhuận</div>
                <div className="text-base font-semibold text-emerald-700 font-mono mt-1.5">
                  {Number(dashboardData?.team?.profit || 0).toLocaleString('vi-VN')}đ
                </div>
              </div>
            </div>

            {myJudgeGrade && (
              <div className="px-4 py-3 rounded-2xl bg-indigo-50/70 border border-indigo-200/80 flex items-center justify-between gap-3 text-left">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-indigo-950 truncate">{studentName}</div>
                  <div className="text-[11px] text-indigo-700/90 truncate">{myJudgeGrade.roleTitle}</div>
                </div>
                <span className="px-3 py-1 rounded-lg bg-indigo-600 text-white font-mono font-semibold text-xs shrink-0">
                  {myJudgeGrade.finalGrade10 !== null ? `${myJudgeGrade.finalGrade10.toFixed(2)} / 10` : 'N/A'}
                </span>
              </div>
            )}

            {myTeamJudge?.roles && myTeamJudge.roles.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center">
                {myTeamJudge.roles.map((r: any) => (
                  <div
                    key={r.roleIndex}
                    className="py-2.5 px-1.5 rounded-xl bg-slate-50 border border-slate-200/80"
                  >
                    <div className="text-[10px] font-semibold text-slate-500">Role {r.roleIndex}</div>
                    <div
                      className={`font-mono font-semibold text-xs mt-0.5 ${r.finalRoleScore100 !== null ? 'text-indigo-700' : 'text-slate-400'
                        }`}
                    >
                      {r.finalRoleScore100 !== null ? `${r.finalRoleScore100}đ` : '—'}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  setDetailModalTab('SCORING');
                  setIsDetailModalOpen(true);
                }}
                className="py-2.5 px-3 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 font-semibold text-xs transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Award className="w-4 h-4" />
                <span>Xem chi tiết điểm</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setDetailModalTab('ACTIVITY_LOG');
                  setIsDetailModalOpen(true);
                }}
                className="py-2.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 font-semibold text-xs transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <ScrollText className="w-4 h-4" />
                <span>Nhật ký hoạt động</span>
              </button>
            </div>

            <button
              onClick={onExit}
              className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-2.5 rounded-xl text-xs transition shadow-xs cursor-pointer"
            >
              Quay về Cổng Sinh Viên
            </button>
          </div>
        </div>
      )}
      <header className="bg-white/95 backdrop-blur-md border-b border-slate-200 px-3 sm:px-4 h-12 sticky top-0 z-40 shrink-0 flex items-center justify-between gap-2 overflow-x-auto">
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-base font-semibold tracking-tight text-slate-900">
            LOGISIM
          </span>
          <span className="h-4 w-px bg-slate-200" />
          <span className="text-xs px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 font-semibold truncate max-w-[140px]">
            {teamName}
          </span>
          <span className="text-xs px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 font-medium hidden sm:inline-flex items-center gap-1">
            PIN <strong className="text-slate-900 font-mono font-semibold">{roomCode}</strong>
          </span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 text-xs shrink-0">
          <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg ${isPaused ? 'bg-amber-50 text-amber-800' : 'bg-slate-100 text-slate-800'}`}>
            <Clock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
            <span className="font-mono font-semibold">{formatTime(clock.remainingSeconds)}</span>
            <span className="text-[11px] text-indigo-600 font-medium">P.{clock.simMinute}</span>
            {isPaused && (
              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-amber-200 text-amber-900">
                Tạm dừng
              </span>
            )}
          </div>

          <div className="hidden lg:flex items-center gap-3 px-2.5 py-1 rounded-lg bg-slate-50 text-[11px]">
            <span className="text-slate-500">
              Ngân sách <strong className="text-slate-900 font-mono font-semibold">{currentCash.toLocaleString('vi-VN')}đ</strong>
            </span>
            <span className="h-3 w-px bg-slate-200" />
            <span className="text-slate-500">
              Lợi nhuận{' '}
              <strong className={`font-mono font-semibold ${currentProfit >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                {currentProfit.toLocaleString('vi-VN')}đ
              </strong>
            </span>
            <span className="h-3 w-px bg-slate-200 hidden xl:inline-block" />
            <span className="text-slate-500 hidden xl:inline">
              KPI <strong className="text-indigo-700 font-mono font-semibold">{Number(dashboardData?.score?.totalScore ?? 80).toFixed(1)}</strong>
            </span>
          </div>

          <button
            onClick={() => handleOpenManagement(1)}
            className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs px-2.5 py-1.5 rounded-lg transition flex items-center gap-1.5 cursor-pointer"
          >
            <Settings2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Quản lý kho</span>
          </button>

          {!isLocked && (
            <button
              onClick={() => setShowSubmitConfirm(true)}
              className={`font-semibold text-xs px-2.5 py-1.5 rounded-lg transition flex items-center gap-1.5 cursor-pointer ${allOrdersDelivered
                ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700'
                }`}
            >
              <Send className="w-3.5 h-3.5" />
              <span>Nộp bài</span>
            </button>
          )}

          <button
            onClick={toggleFullscreen}
            title={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
            className="bg-slate-100 hover:bg-slate-200 text-slate-600 p-1.5 rounded-lg transition cursor-pointer"
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>

          <button
            onClick={onExit}
            className="bg-slate-100 hover:bg-rose-50 hover:text-rose-600 text-slate-600 text-xs px-2.5 py-1.5 rounded-lg font-medium transition cursor-pointer"
          >
            Rời phòng
          </button>
        </div>
      </header>

      <main className={viewMode === '3D' ? 'flex-1 min-h-0 w-full flex flex-col' : 'max-w-7xl mx-auto p-3 sm:p-5 flex-1 w-full flex flex-col'}>
        {viewMode === '2D' && (
          <div className="mb-4">
            <KpiCards score={dashboardData?.score} />
          </div>
        )}

        {viewMode === '3D' && (
          <div className="relative flex-1 min-h-0 w-full overflow-hidden bg-slate-900">
            {!isInitialLoaded ? (
              <div className="w-full h-full flex items-center justify-center text-slate-300 text-xs font-bold">
                Đang đồng bộ cấu hình kho & dữ liệu kịch bản từ máy chủ...
              </div>
            ) : (
              <Warehouse3DCanvas
                speed={isPaused || isLocked ? 0 : simSpeed}
                activeTab={managementTab}
                manualPickMode={false}
                manualInboundMode={false}
                selectedManualSlots={[]}
                selectedManualRacks={[]}
                onSelectCargo={(cargo) => {
                  setSelectedCargo(cargo);
                  setSelectedRack(null);
                  if (cargo) {
                    logUiActivity('INSPECT_CARGO_3D', `Click kiểm tra thùng ${cargo.sku || cargo.name || ''}`, {
                      skuCode: cargo.sku,
                      rackCode: (cargo as any).rackCode,
                    });
                  }
                }}
                onSelectRack={(rack) => {
                  setSelectedRack(rack);
                  setSelectedCargo(null);
                  if (rack) {
                    logUiActivity('INSPECT_RACK_3D', `Click kiểm tra ô kệ ${rack.code || ''}`, {
                      rackCode: rack.code,
                    });
                  }
                }}
                onToggleManualSlot={() => { }}
                onToggleManualRack={() => { }}
                onUpdateStats={(stats) => {
                  setStats3D((prev) => ({
                    ...prev,
                    ...stats,
                    events: stats.events.length > 0 ? stats.events : prev.events,
                  }));
                }}
                cameraPreset={cameraPreset}
                cameraResetKey={cameraResetKey}
                warehouseRows={
                  dashboardData?.room?.configSnapshot?.warehouse?.rows ??
                  (warehouseData.locations.length > 0
                    ? Math.max(...warehouseData.locations.map((l: any) => Number(l.row || 1)))
                    : undefined)
                }
                warehouseCols={
                  dashboardData?.room?.configSnapshot?.warehouse?.columns ??
                  dashboardData?.room?.configSnapshot?.warehouse?.cols ??
                  (warehouseData.locations.length > 0
                    ? Math.max(...warehouseData.locations.map((l: any) => Number(l.col || 1)))
                    : undefined)
                }
                warehouseTiers={dashboardData?.room?.configSnapshot?.warehouse?.tiers}
                conveyorCount={dashboardData?.room?.configSnapshot?.warehouse?.conveyorCount ?? 2}
                inboundCapacity={
                  dashboardData?.room?.configSnapshot?.warehouse?.zones?.find(
                    (z: any) => z.type === 'RECEIVING'
                  )?.capacity
                }
                outboundCapacity={
                  dashboardData?.room?.configSnapshot?.warehouse?.zones?.find(
                    (z: any) => z.type === 'DISPATCH'
                  )?.capacity
                }
                returnsCapacity={
                  dashboardData?.room?.configSnapshot?.warehouse?.zones?.find(
                    (z: any) => z.type === 'RETURNS'
                  )?.capacity
                }
                pickingAmrsCount={dashboardData?.room?.configSnapshot?.workforce?.pickingAmrsCount}
                stagingAmrsCount={dashboardData?.room?.configSnapshot?.workforce?.stagingAmrsCount}
                amrSpeedMps={dashboardData?.room?.configSnapshot?.workforce?.amrSpeedMps}
                inspectorsCount={dashboardData?.room?.configSnapshot?.workforce?.inspectorsCount}
                dockWorkersCount={dashboardData?.room?.configSnapshot?.workforce?.dockWorkersCount}
                pickersCount={dashboardData?.room?.configSnapshot?.workforce?.pickersCount}
                packersCount={dashboardData?.room?.configSnapshot?.workforce?.packersCount}
                pickingRatePerMin={
                  dashboardData?.room?.configSnapshot?.workforce?.pickingSpeedPerMin ??
                  dashboardData?.room?.configSnapshot?.workforce?.pickingRatePerMin
                }
                configuredSkus={dashboardData?.room?.configSnapshot?.skus}
                manualControlMode={true}
                backendLocations={warehouseData.locations}
                backendInventory={warehouseData.inventory}
                backendOrders={
                  isFinished
                    ? orders
                    : orders.filter((o) => Number(o.releaseSimulationMinute ?? 0) <= clock.simMinute)
                }
                activePickOrderId={activePickOrderId}
                onSelectActivePickOrder={(ordId) => setActivePickOrderId(ordId)}
                vehicles={vehicles}
                teamBudget={currentCash}
                isSoloMode={isSoloMode}
                userRole={role}
                onAssignSkuToRack={handleAssignSkuToRack}
                onAssignBatchSkusToRacks={handleAssignBatchSkusToRacks}
                onPickFromBox={handlePickFromBox}
                onInboundPurchase={handleInboundPurchase}
                onCallVehicleToDock={handleCallVehicleToDock}
                onRecallVehicleFromDock={handleRecallVehicleFromDock}
                onAssignOrdersToVehicle={handleAssignOrdersToVehicle}
                onDepartTruck={handleDepartTruck}
                onCompleteTripDelivery={handleCompleteTripDelivery}
                onInspectInboundQc={handleInspectInboundQc}
                onResolveInboundQcDefect={handleResolveInboundQcDefect}
                onResolveBeltDefect={handleResolveBeltDefect}
                onRecordStagingHandover={handleRecordStagingHandover}
                onLogActivity={logUiActivity}
                activeIncidents={activeIncidents}
                onIncidentAction={handleOperationalIncidentAction}
                onCornerToast={addCornerToast}
                onEmit3dAction={(type, payload) => {
                  if (teamId) {
                    socket.emit('sim_3d_action', { teamId, type, payload });
                  }
                }}
                suspendRender={isDetailModalOpen}
                simCommandRef={simCommandRef}
              />
            )}

            <WarehouseHud
              orderLeft={stats3D.orderLeft}
              inspected={stats3D.inspected}
              handoverCount={stats3D.handoverCount}
              stagedCount={stats3D.stagedCount}
              shippedCount={stats3D.shippedCount}
              truckStatus={stats3D.truckStatus}
              cashBalance={currentCash}
              events={stats3D.events}
              speed={simSpeed}
              onToggleSpeed={handleToggleSpeed}
              onOpenManagement={handleOpenManagement}
              activePickOrderId={activePickOrderId}
              onSelectActivePickOrder={(ordId) => {
                setActivePickOrderId(ordId);
                if (ordId) {
                  const chosenOrd = orders.find((o) => o.id === ordId);
                  if (chosenOrd) {
                    logUiActivity(
                      'SELECT_PICK_ORDER',
                      `Chọn lấy hàng cho đơn #${chosenOrd.code} (${chosenOrd.priority} · Hạn P.${chosenOrd.deadlineSimulationMinute})`,
                      {
                        orderCode: chosenOrd.code,
                        priority: chosenOrd.priority,
                        deadlineSimulationMinute: chosenOrd.deadlineSimulationMinute,
                      },
                    );
                  }
                  setCameraPreset('rack');
                  setCameraResetKey((k) => k + 1);
                }
              }}
              orders={
                isFinished
                  ? orders
                  : orders.filter((o) => Number(o.releaseSimulationMinute ?? 0) <= clock.simMinute)
              }
              hasUpcomingOrders={!isFinished && Number(dashboardData?.upcomingOrdersCount || 0) > 0}
              canPickOrders={canPickOrders}
              canDispatchTransport={canDispatchTransport}
              simMinute={clock.simMinute}
              elapsedSeconds={clock.elapsedSeconds}
              totalRevenue={totalRevenue}
              profit={currentProfit}
              onTimeDelivery={dashboardData?.score?.onTimeDelivery}
              totalScore={dashboardData?.score?.totalScore}
              manualControlMode={true}
              onPickOrder={handlePickOrder}
              onPackOrder={handlePackOrder}
              onDispatchTruck={handleDispatchTruck}
              isSubmitted={isLocked}
              onRequestSubmit={() => setShowSubmitConfirm(true)}
            />

            <CameraViewsBar
              activePreset={cameraPreset}
              onSelectPreset={(p) => {
                setCameraPreset(p);
                setCameraResetKey((k) => k + 1);
                logUiActivity('SWITCH_CAMERA_ZONE', `Chuyển góc nhìn sang phân khu: ${p}`, { preset: p });
              }}
              onOpenManagement={() => handleOpenManagement()}
              userRole={role}
              isSoloMode={isSoloMode}
            />

            <CargoInfoDrawer
              selectedCargo={selectedCargo}
              selectedRack={selectedRack}
              onClose={() => {
                setSelectedCargo(null);
                setSelectedRack(null);
              }}
            />
          </div>
        )}

        {viewMode === '2D' && (
          <div className="flex-1 flex flex-col">
            <div className="flex items-center gap-2 border-b border-slate-300 mb-5 overflow-x-auto">
              {[
                { id: 'WAREHOUSE', label: '📦 Mặt Bằng Kho 2D', desc: 'Bố trí SKU & Sức chứa' },
                { id: 'ORDERS', label: '📋 Đơn Hàng (Fulfillment)', desc: 'Lấy hàng & Đóng gói' },
                { id: 'TRANSPORT', label: '🚚 Điều Phối Vận Tải', desc: 'Ghép chuyến & Xuất xe' },
                { id: 'REPLAY', label: '⏪ Decision Replay', desc: 'Hộp đen phát lại quyết định' },
              ].map((t) => (
                <button
                  key={t.id}
                  onClick={() => setActiveTab(t.id as any)}
                  className={`px-4 py-3 text-xs font-bold border-b-2 transition flex flex-col items-start ${activeTab === t.id
                    ? 'border-indigo-600 text-indigo-700 bg-white/70 rounded-t-xl shadow-xs'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                    }`}
                >
                  <span>{t.label}</span>
                  <span className="text-[10px] text-slate-400 font-normal">{t.desc}</span>
                </button>
              ))}
            </div>

            {activeTab === 'WAREHOUSE' && (
              <WarehouseGrid
                roomId={roomId}
                teamId={teamId}
                userName={studentName}
                locations={warehouseData.locations}
                inventory={warehouseData.inventory}
                onRefresh={fetchAllData}
              />
            )}

            {activeTab === 'ORDERS' && (
              <OrderFulfillment
                roomId={roomId}
                userName={studentName}
                orders={
                  isFinished
                    ? orders
                    : orders.filter((o) => Number(o.releaseSimulationMinute ?? 0) <= clock.simMinute)
                }
                onRefresh={fetchAllData}
              />
            )}

            {activeTab === 'TRANSPORT' && (
              <TransportDispatch
                roomId={roomId}
                teamId={teamId}
                userName={studentName}
                vehicles={vehicles}
                orders={
                  isFinished
                    ? orders
                    : orders.filter((o) => Number(o.releaseSimulationMinute ?? 0) <= clock.simMinute)
                }
                onRefresh={fetchAllData}
              />
            )}

            {activeTab === 'REPLAY' && <DecisionReplay teamId={teamId} />}
          </div>
        )}
      </main>

      <WarehouseManagementModal
        isOpen={isManagementOpen}
        onClose={() => setIsManagementOpen(false)}
        roomId={roomId}
        teamId={teamId}
        userName={studentName}
        userRole={role}
        initialTab={managementTab}
        cashBalance={currentCash}
        onRefreshAll={fetchAllData}
        onOpenDispatchModal={() => {
          setIsManagementOpen(false);
          simCommandRef.current?.openDispatchModal?.();
        }}
        onOpenInboundModal={() => {
          setIsManagementOpen(false);
          simCommandRef.current?.openInboundPurchaseModal?.();
        }}
      />

      <IncidentCornerHub
        activeIncidents={activeIncidents}
        toasts={cornerToasts}
        onDismissToast={(id) => setCornerToasts((prev) => prev.filter((t) => t.id !== id))}
        onFocusIncident={handleFocusIncident}
      />

      <IncidentModal
        incident={activeIncident}
        userRole={role}
        userName={studentName}
        roomId={roomId}
        onResolved={fetchAllData}
      />

      <TeamJudgeDetailModal
        isOpen={isDetailModalOpen}
        onClose={() => setIsDetailModalOpen(false)}
        roomId={roomId}
        teamId={teamId}
        teamName={teamName}
        initialTab={detailModalTab}
        viewerRole="STUDENT"
      />
    </div>
  );
};


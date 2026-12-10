import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Award,
  ScrollText,
  Users,
  ShieldAlert,
  RefreshCw,
  Search,
  Clock,
  CheckCircle2,
  Activity,
  ChevronRight,
  Info,
  Eye,
  EyeOff,
  Lightbulb,
} from 'lucide-react';
import { api } from '../../services/api';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  roomId: string;
  teamId: string;
  teamName?: string;
  initialTab?: 'SCORING' | 'ACTIVITY_LOG';
  viewerRole?: 'TEACHER' | 'STUDENT';
}

interface ActionMeta {
  label: string;
  roleIndex: number;
  roleBadge: string;
  category: 'OPERATION' | 'UI_ACTION' | 'SYSTEM';
  badgeCls: string;
}

export function classifyActivityLog(decisionType: string): ActionMeta {
  switch (decisionType) {
    case 'INBOUND_QC_INSPECT':
      return {
        label: 'Kiểm định hàng nhập (KCS đầu vào)',
        roleIndex: 1,
        roleBadge: 'Khâu 1 · KCS Nhập',
        category: 'OPERATION',
        badgeCls: 'bg-sky-50 text-sky-700 border-sky-200',
      };
    case 'INBOUND_QC_RESOLVE':
      return {
        label: 'Xử lý lô hàng lỗi đầu vào',
        roleIndex: 1,
        roleBadge: 'Khâu 1 · KCS Nhập',
        category: 'OPERATION',
        badgeCls: 'bg-amber-50 text-amber-700 border-amber-200',
      };
    case 'WAREHOUSE_SLOTTING':
    case 'WAREHOUSE_ASSIGN':
      return {
        label: 'Xếp thùng hàng lên kệ kho',
        roleIndex: 2,
        roleBadge: 'Khâu 2 · Tồn & Kệ',
        category: 'OPERATION',
        badgeCls: 'bg-indigo-50 text-indigo-700 border-indigo-200',
      };
    case 'INBOUND_PURCHASE':
    case 'DIRECT_INBOUND_ORDER':
    case 'PURCHASE_ORDER_CREATE':
      return {
        label: 'Đặt nhập bổ sung nhà cung cấp',
        roleIndex: 2,
        roleBadge: 'Khâu 2 · Tồn & Kệ',
        category: 'OPERATION',
        badgeCls: 'bg-violet-50 text-violet-700 border-violet-200',
      };
    case 'INVENTORY_AUDIT':
      return {
        label: 'Kiểm kê đối chiếu tồn kho',
        roleIndex: 2,
        roleBadge: 'Khâu 2 · Tồn & Kệ',
        category: 'OPERATION',
        badgeCls: 'bg-indigo-50 text-indigo-700 border-indigo-200',
      };
    case 'ORDER_PICKING':
      return {
        label: 'Điều robot AMR lấy hàng từ kệ',
        roleIndex: 3,
        roleBadge: 'Khâu 3 · Đơn & Lấy',
        category: 'OPERATION',
        badgeCls: 'bg-cyan-50 text-cyan-700 border-cyan-200',
      };
    case 'SELECT_PICK_ORDER':
      return {
        label: 'Chọn đơn để lấy hàng',
        roleIndex: 3,
        roleBadge: 'Khâu 3 · Đơn & Lấy',
        category: 'UI_ACTION',
        badgeCls: 'bg-cyan-50 text-cyan-700 border-cyan-200',
      };
    case 'WRONG_SKU_PICK_ATTEMPT':
      return {
        label: 'Chọn nhầm thùng sai mã hàng',
        roleIndex: 3,
        roleBadge: 'Khâu 3 · Đơn & Lấy',
        category: 'OPERATION',
        badgeCls: 'bg-rose-50 text-rose-700 border-rose-200',
      };
    case 'BELT_KCS_STAGING_HANDOVER':
      return {
        label: 'KCS băng chuyền & xếp bãi xuất',
        roleIndex: 4,
        roleBadge: 'Khâu 4 · KCS Xuất',
        category: 'OPERATION',
        badgeCls: 'bg-teal-50 text-teal-700 border-teal-200',
      };
    case 'ORDER_PACKING':
      return {
        label: 'Đóng gói kiện hàng',
        roleIndex: 4,
        roleBadge: 'Khâu 4 · KCS Xuất',
        category: 'OPERATION',
        badgeCls: 'bg-purple-50 text-purple-700 border-purple-200',
      };
    case 'DEFECT_HANDLING':
    case 'CARGO_DEFECT_RESOLVE':
    case 'CARGO_DEFECT_RETURN_SHELF':
    case 'ROLE4_CAUGHT_ROLE1_LEAK':
    case 'BELT_KCS_QUARANTINE':
      return {
        label: 'Cách ly & xử lý hàng lỗi băng chuyền',
        roleIndex: 4,
        roleBadge: 'Khâu 4 · KCS Xuất',
        category: 'OPERATION',
        badgeCls: 'bg-rose-50 text-rose-700 border-rose-200',
      };
    case 'CALL_VEHICLE':
    case 'TRANSPORT_CALL_VEHICLE':
      return {
        label: 'Gọi xe vào bến xuất hàng',
        roleIndex: 5,
        roleBadge: 'Khâu 5 · Vận tải',
        category: 'OPERATION',
        badgeCls: 'bg-amber-50 text-amber-700 border-amber-200',
      };
    case 'RECALL_VEHICLE':
      return {
        label: 'Thu hồi xe khỏi bến',
        roleIndex: 5,
        roleBadge: 'Khâu 5 · Vận tải',
        category: 'OPERATION',
        badgeCls: 'bg-slate-100 text-slate-600 border-slate-200',
      };
    case 'ASSIGN_ORDERS_TO_VEHICLE':
    case 'TRANSPORT_ASSIGN_ORDERS':
      return {
        label: 'Gán đơn & bốc hàng lên xe',
        roleIndex: 5,
        roleBadge: 'Khâu 5 · Vận tải',
        category: 'OPERATION',
        badgeCls: 'bg-amber-50 text-amber-700 border-amber-200',
      };
    case 'DEPART_VEHICLE':
    case 'TRANSPORT_DEPART':
      return {
        label: 'Cho xe xuất bến giao hàng',
        roleIndex: 5,
        roleBadge: 'Khâu 5 · Vận tải',
        category: 'OPERATION',
        badgeCls: 'bg-blue-50 text-blue-700 border-blue-200',
      };
    case 'COMPLETE_TRIP_DELIVERY':
    case 'DISPATCH_TRIP':
    case 'TRANSPORT_DISPATCH':
      return {
        label: 'Giao hàng tới khách thành công',
        roleIndex: 5,
        roleBadge: 'Khâu 5 · Vận tải',
        category: 'OPERATION',
        badgeCls: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      };
    case 'RESOLVE_INCIDENT':
    case 'INCIDENT_RESPONSE':
      return {
        label: 'Xử lý sự cố phát sinh',
        roleIndex: 5,
        roleBadge: 'Khâu 5 · Vận tải',
        category: 'OPERATION',
        badgeCls: 'bg-orange-50 text-orange-700 border-orange-200',
      };
    case 'TEAM_SUBMIT_EXAM':
      return {
        label: 'Nộp bài & chốt kết quả',
        roleIndex: 0,
        roleBadge: 'Hệ thống',
        category: 'SYSTEM',
        badgeCls: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      };
    case 'SWITCH_CAMERA_ZONE':
      return {
        label: 'Chuyển góc nhìn khu vực kho',
        roleIndex: 0,
        roleBadge: 'Tương tác',
        category: 'UI_ACTION',
        badgeCls: 'bg-slate-50 text-slate-600 border-slate-200',
      };
    case 'OPEN_MANAGEMENT_MODAL':
      return {
        label: 'Mở bảng quản lý kho',
        roleIndex: 0,
        roleBadge: 'Tương tác',
        category: 'UI_ACTION',
        badgeCls: 'bg-slate-50 text-slate-600 border-slate-200',
      };
    case 'INSPECT_CARGO_3D':
    case 'INSPECT_RACK_3D':
      return {
        label: 'Kiểm tra thông tin thùng / ô kệ',
        roleIndex: 0,
        roleBadge: 'Tương tác',
        category: 'UI_ACTION',
        badgeCls: 'bg-slate-50 text-slate-600 border-slate-200',
      };
    case 'TOGGLE_SIM_SPEED':
    case 'SWITCH_VIEW_MODE':
      return {
        label: 'Thay đổi tốc độ / chế độ xem',
        roleIndex: 0,
        roleBadge: 'Tương tác',
        category: 'UI_ACTION',
        badgeCls: 'bg-slate-50 text-slate-600 border-slate-200',
      };
    default:
      return {
        label: decisionType,
        roleIndex: 0,
        roleBadge: 'Hoạt động',
        category: 'UI_ACTION',
        badgeCls: 'bg-slate-50 text-slate-600 border-slate-200',
      };
  }
}

const CLEAN_CRITERION_NAMES: Record<string, string> = {
  R1_DEFECT_DETECTION: 'Phát hiện hàng lỗi đầu vào',
  R1_DEFECT_RESOLUTION: 'Xử lý lô hàng lỗi',
  R1_PO_RECONCILIATION: 'Đối chiếu mã hàng & số lượng nhập',
  R1_RECEIVING_SPEED: 'Giải phóng bãi tiếp nhận',
  R2_SLOTTING: 'Bố trí vị trí & tầng kệ',
  R2_REPLENISHMENT: 'Nhập bổ sung tồn kho',
  R2_EXPIRY_MGMT: 'Quản lý hạn sử dụng (HSD)',
  R2_PAD_CLEARANCE: 'Đưa hàng từ bãi nhập lên kệ',
  R2_INVENTORY_ACCURACY: 'Độ chính xác tồn kho',
  R3_SLACK_PRIORITY: 'Ưu tiên đơn theo hạn giao (SLA)',
  R3_PICK_ACCURACY: 'Độ chính xác khi lấy hàng',
  R3_FEFO_COMPLIANCE: 'Tuân thủ xuất hàng cận hạn (FEFO)',
  R3_PICK_EFFICIENCY: 'Hiệu quả điều phối robot lấy hàng',
  R3_SHORTAGE_HANDLING: 'Xử lý tình huống thiếu hàng',
  R4_BELT_KCS: 'Kiểm định & đóng gói tại băng chuyền',
  R4_STAGING_SLOTS: 'Sắp xếp vị trí bãi tập kết xuất',
  R4_HANDOVER_MANIFEST: 'Xác nhận thông tin bàn giao vận tải',
  R4_CONVEYOR_PACE: 'Tốc độ xử lý trên băng chuyền',
  R4_STAGING_CAPACITY: 'Kiểm soát độ đầy bãi xuất',
  R5_TRANSPORT_COST: 'Chi phí vận tải trên mỗi đơn',
  R5_ROUTE_CONSOLIDATION: 'Gom tuyến & tận dụng tải trọng xe',
  R5_DEPARTURE_TIMING: 'Giao hàng đúng hạn (OTIF)',
  R5_INCIDENT_HANDLING: 'Xử lý sự cố vận chuyển',
  R5_RISK_BUFFER: 'Thời gian dự phòng trước hạn giao',
};

const SHORT_ROLE_NAMES: Record<number, string> = {
  1: 'Tiếp nhận & KCS đầu vào',
  2: 'Tồn kho & Sắp xếp kệ',
  3: 'Điều phối đơn & Lấy hàng',
  4: 'KCS xuất & Bãi tập kết',
  5: 'Vận tải & Giao hàng',
};

function cleanActualSummary(raw: string): string {
  if (!raw) return 'Chưa có dữ liệu';
  return raw
    .replace(/\s*\(N\/A[^)]*\)/gi, '')
    .replace(/\s*\(Σ[^)]*\)/gi, '')
    .replace(/\s*→\s*[\d.]+\/100đ/gi, '')
    .replace(/•\s*Recall\s*(\d+%)\s*•\s*Precision\s*(\d+%)/gi, '• Phát hiện $1 · Chính xác $2')
    .replace(/Chi phí quãng đường lấy hàng chuẩn hóa:\s*[\d.]+\/100đ/gi, 'Bố trí vị trí kệ theo nhóm hàng')
    .trim();
}

function formatElapsed(sec: number | null | undefined): string {
  if (sec === null || sec === undefined) return '--:--';
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const TeamJudgeDetailModal: React.FC<Props> = React.memo(({
  isOpen,
  onClose,
  roomId,
  teamId,
  teamName,
  initialTab = 'SCORING',
  viewerRole = 'STUDENT',
}) => {
  const isTeacherView = viewerRole === 'TEACHER';
  const [activeTab, setActiveTab] = useState<'SCORING' | 'ACTIVITY_LOG'>(initialTab);
  const [loading, setLoading] = useState(false);
  const [teamJudge, setTeamJudge] = useState<any | null>(null);
  const [logs, setLogs] = useState<any[]>([]);
  const [selectedRoleIndex, setSelectedRoleIndex] = useState<number>(1);
  const [showTeacherBreakdown, setShowTeacherBreakdown] = useState<boolean>(true);

  const [roleFilter, setRoleFilter] = useState<string>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | 'OPERATION' | 'UI_ACTION'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  const fetchDetails = async () => {
    if (!roomId || !teamId) return;
    setLoading(true);
    try {
      const [judgeRes, logRes] = await Promise.all([
        api.get(`/rooms/${roomId}/judge-report`),
        api.get(`/teams/${teamId}/replay`),
      ]);
      const found = (judgeRes.data?.teams || []).find((t: any) => t.teamId === teamId) || null;
      setTeamJudge(found);
      setLogs(Array.isArray(logRes.data) ? logRes.data : []);
    } catch (err) {
      console.error('Lỗi tải chi tiết chấm điểm & nhật ký:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      fetchDetails();
    }
  }, [isOpen, roomId, teamId, initialTab]);

  const enrichedLogs = useMemo(() => {
    return logs.map((l) => ({
      ...l,
      meta: classifyActivityLog(l.decisionType),
    }));
  }, [logs]);

  const filteredLogs = useMemo(() => {
    return enrichedLogs.filter((item) => {
      if (roleFilter !== 'ALL' && String(item.meta.roleIndex) !== roleFilter) return false;
      if (categoryFilter === 'OPERATION' && item.meta.category === 'UI_ACTION') return false;
      if (categoryFilter === 'UI_ACTION' && item.meta.category !== 'UI_ACTION') return false;
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const hay = `${item.meta.label} ${item.userName || ''} ${item.note || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [enrichedLogs, roleFilter, categoryFilter, searchQuery]);

  const operationCount = enrichedLogs.filter((l) => l.meta.category === 'OPERATION').length;
  const uiCount = enrichedLogs.filter((l) => l.meta.category === 'UI_ACTION').length;

  const activeRoleCard = useMemo(() => {
    const roles: any[] = teamJudge?.roles || [];
    return roles.find((r) => r.roleIndex === selectedRoleIndex) || roles[0] || null;
  }, [teamJudge, selectedRoleIndex]);

  if (!isOpen) return null;

  const modalContent = (
    <div
      className="fixed inset-0 z-[9999] bg-slate-50 flex flex-col w-screen h-screen overflow-hidden text-slate-800"
      style={{ contain: 'strict' }}
    >
      <header className="bg-white border-b border-slate-200 px-5 sm:px-8 py-3.5 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-base sm:text-lg font-semibold text-slate-900 truncate">
                {teamJudge?.teamName || teamName || 'Chi tiết kết quả'}
              </h1>
              {teamJudge?.isSubmitted ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Đã nộp bài · {formatElapsed(teamJudge.submittedElapsedSeconds)}
                </span>
              ) : (
                <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-50 text-amber-700 border border-amber-200">
                  Đang thi
                </span>
              )}
              {isTeacherView && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-indigo-50 text-indigo-700 border border-indigo-200">
                  <Info className="w-3.5 h-3.5" />
                  Chế độ Giảng viên · Có giải trình trừ điểm
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200/80">
          <button
            type="button"
            onClick={() => setActiveTab('SCORING')}
            className={`px-4 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'SCORING'
                ? 'bg-white text-indigo-700 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Award className="w-3.5 h-3.5" />
            <span>Kết quả chấm điểm</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('ACTIVITY_LOG')}
            className={`px-4 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'ACTIVITY_LOG'
                ? 'bg-white text-indigo-700 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ScrollText className="w-3.5 h-3.5" />
            <span>Nhật ký hoạt động ({logs.length})</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={fetchDetails}
            className="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 font-semibold text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Làm mới</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs flex items-center gap-1 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            <span>Đóng</span>
          </button>
        </div>
      </header>

      <main
        className="flex-1 overflow-y-auto overscroll-contain px-5 sm:px-8 py-6"
        style={{
          WebkitOverflowScrolling: 'touch',
          willChange: 'scroll-position',
          transform: 'translateZ(0)',
        }}
      >
        <div className="max-w-7xl mx-auto space-y-6">
          {teamJudge && (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white rounded-2xl border border-slate-200/90 p-4">
                <div className="text-xs font-semibold text-slate-500">Tổng điểm</div>
                <div className="flex items-baseline gap-2 mt-1">
                  <span className="text-2xl font-semibold text-indigo-700 font-mono">
                    {Number(teamJudge.teamScore10 || 0).toFixed(2)}
                  </span>
                  <span className="text-xs text-slate-400">/ 10</span>
                  <span className="ml-auto text-xs font-medium text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-md">
                    {Number(teamJudge.teamScore100 || 0).toFixed(1)} / 100đ
                  </span>
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200/90 p-4">
                <div className="text-xs font-semibold text-slate-500">Đơn hàng hoàn thành</div>
                <div className="flex items-baseline gap-2 mt-1">
                  <span className="text-2xl font-semibold text-slate-900 font-mono">
                    {teamJudge.ordersDelivered}/{teamJudge.ordersTotal}
                  </span>
                  <span className="ml-auto text-xs font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md">
                    Đúng hạn {teamJudge.onTimeRate}%
                  </span>
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200/90 p-4">
                <div className="text-xs font-semibold text-slate-500">Lợi nhuận ròng</div>
                <div className="flex items-baseline justify-between gap-2 mt-1">
                  <span
                    className={`text-xl font-semibold font-mono ${
                      teamJudge.profit >= 0 ? 'text-emerald-700' : 'text-rose-600'
                    }`}
                  >
                    {Number(teamJudge.profit || 0).toLocaleString('vi-VN')}đ
                  </span>
                  <span className="text-[11px] text-slate-400 font-mono">
                    DT {Number(teamJudge.revenue || 0).toLocaleString('vi-VN')}đ
                  </span>
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200/90 p-4">
                <div className="text-xs font-semibold text-slate-500">Hoạt động ghi nhận</div>
                <div className="flex items-baseline justify-between gap-2 mt-1">
                  <span className="text-2xl font-semibold text-slate-900 font-mono">{logs.length}</span>
                  <span className="text-[11px] text-slate-500">
                    {operationCount} nghiệp vụ · {uiCount} tương tác
                  </span>
                </div>
              </div>
            </div>
          )}

          {loading ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-16 text-center text-sm text-slate-500">
              <RefreshCw className="w-6 h-6 animate-spin mx-auto text-indigo-600 mb-2" />
              Đang tải dữ liệu...
            </div>
          ) : activeTab === 'SCORING' ? (
            !teamJudge ? (
              <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center text-sm text-slate-500">
                Chưa có dữ liệu chấm điểm cho đội này.
              </div>
            ) : (
              <div className="space-y-6">
                {teamJudge.memberGrades && teamJudge.memberGrades.length > 0 && (
                  <div className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden">
                    <div className="px-5 py-3.5 border-b border-slate-100 flex items-center gap-2">
                      <Users className="w-4 h-4 text-indigo-600" />
                      <h2 className="text-sm font-semibold text-slate-800">Kết quả từng thành viên</h2>
                    </div>
                    <div className="divide-y divide-slate-100">
                      {teamJudge.memberGrades.map((mg: any) => (
                        <div
                          key={mg.memberId}
                          className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-8 h-8 rounded-full bg-indigo-50 text-indigo-700 font-semibold text-xs flex items-center justify-center shrink-0">
                              {(mg.userName || 'S').charAt(0).toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <div className="text-sm font-semibold text-slate-900 truncate">{mg.userName}</div>
                              <div className="text-xs text-slate-500 truncate">{mg.roleTitle}</div>
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            {mg.gateTriggered && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 text-xs font-medium">
                                <ShieldAlert className="w-3.5 h-3.5" />
                                Vi phạm quy tắc an toàn
                              </span>
                            )}
                            {mg.finalGrade10 !== null ? (
                              <span
                                className={`px-3 py-1 rounded-lg font-mono font-semibold text-sm border ${
                                  mg.finalGrade10 >= 8
                                    ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                                    : mg.finalGrade10 >= 6
                                      ? 'bg-indigo-50 border-indigo-200 text-indigo-700'
                                      : 'bg-amber-50 border-amber-200 text-amber-700'
                                }`}
                              >
                                {mg.finalGrade10.toFixed(2)} / 10
                              </span>
                            ) : (
                              <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-500 text-xs">
                                Chưa có dữ liệu
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                  <div className="lg:col-span-4 space-y-2.5">
                    <div className="text-xs font-semibold text-slate-600 px-1">
                      Chọn khâu để xem chi tiết điểm
                    </div>
                    {(teamJudge.roles || []).map((r: any) => {
                      const isSelected = activeRoleCard?.roleIndex === r.roleIndex;
                      const score100 = r.finalRoleScore100;
                      const pct = score100 !== null ? Math.min(100, Math.max(0, Number(score100))) : 0;
                      return (
                        <button
                          key={r.roleIndex}
                          type="button"
                          onClick={() => setSelectedRoleIndex(r.roleIndex)}
                          className={`w-full text-left p-4 rounded-2xl border cursor-pointer ${
                            isSelected
                              ? 'bg-white border-indigo-500 ring-2 ring-indigo-100 shadow-xs'
                              : 'bg-white border-slate-200/90 hover:border-slate-300'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className={`px-2 py-0.5 rounded-md text-[11px] font-semibold shrink-0 ${
                                  isSelected
                                    ? 'bg-indigo-600 text-white'
                                    : 'bg-slate-100 text-slate-600'
                                }`}
                              >
                                Role {r.roleIndex}
                              </span>
                              <span className="text-sm font-semibold text-slate-800 truncate">
                                {SHORT_ROLE_NAMES[r.roleIndex] || r.roleTitle}
                              </span>
                            </div>
                            <ChevronRight
                              className={`w-4 h-4 shrink-0 ${isSelected ? 'text-indigo-600' : 'text-slate-300'}`}
                            />
                          </div>

                          <div className="mt-3 flex items-center justify-between text-xs">
                            <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden mr-3">
                              <div
                                className={`h-full rounded-full ${
                                  score100 === null
                                    ? 'bg-slate-300'
                                    : score100 >= 80
                                      ? 'bg-emerald-500'
                                      : score100 >= 60
                                        ? 'bg-indigo-500'
                                        : 'bg-amber-500'
                                }`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                            {score100 !== null ? (
                              <span className="font-mono font-semibold text-slate-800 shrink-0">
                                {score100} / 100đ
                              </span>
                            ) : (
                              <span className="text-slate-400 shrink-0">Chưa thao tác</span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <div className="lg:col-span-8">
                    {activeRoleCard && (
                      <div className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden">
                        <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <div className="text-xs text-indigo-600 font-semibold">
                              Role {activeRoleCard.roleIndex}
                            </div>
                            <h3 className="text-base font-semibold text-slate-900 mt-0.5">
                              {SHORT_ROLE_NAMES[activeRoleCard.roleIndex] || activeRoleCard.roleTitle}
                            </h3>
                          </div>

                          <div className="flex items-center gap-4">
                            {isTeacherView && activeRoleCard.finalRoleScore100 !== null && (
                              <button
                                type="button"
                                onClick={() => setShowTeacherBreakdown((v) => !v)}
                                className={`px-3 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                                  showTeacherBreakdown
                                    ? 'bg-indigo-50 border-indigo-200 text-indigo-700'
                                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                                }`}
                              >
                                {showTeacherBreakdown ? (
                                  <>
                                    <EyeOff className="w-3.5 h-3.5" />
                                    <span>Ẩn giải trình trừ điểm</span>
                                  </>
                                ) : (
                                  <>
                                    <Eye className="w-3.5 h-3.5" />
                                    <span>Hiện giải trình trừ điểm</span>
                                  </>
                                )}
                              </button>
                            )}

                            {activeRoleCard.finalRoleScore100 !== null ? (
                              <div className="text-right">
                                <div className="text-xl font-semibold font-mono text-indigo-700">
                                  {activeRoleCard.finalRoleScore100} / 100đ
                                </div>
                                <div className="text-xs text-slate-500">
                                  Quy đổi {activeRoleCard.finalRoleScore10?.toFixed(2)} / 10
                                </div>
                              </div>
                            ) : (
                              <span className="px-3 py-1 rounded-lg bg-slate-100 text-slate-500 text-xs font-medium">
                                Chưa có thao tác ở khâu này
                              </span>
                            )}
                          </div>
                        </div>

                        {activeRoleCard.gateTriggered && activeRoleCard.gateReason && (
                          <div className="mx-6 mt-4 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs space-y-2">
                            <div className="font-semibold flex items-center gap-2">
                              <ShieldAlert className="w-4 h-4 shrink-0 text-rose-600" />
                              <span>{activeRoleCard.gateReason}</span>
                            </div>
                            {isTeacherView && showTeacherBreakdown && (
                              <div className="bg-white/90 border border-rose-200/80 rounded-lg px-3 py-2 text-[11px] text-slate-700 flex flex-wrap items-center justify-between gap-2">
                                <span>
                                  <span className="font-semibold text-rose-700">Công thức tính điểm sau phạt Gate: </span>
                                  {activeRoleCard.gateCalculationText ||
                                    `Tổng tiêu chí ${activeRoleCard.rawNormalizedScore100}đ − Phạt Gate ${activeRoleCard.gatePenaltyPoints}đ = ${activeRoleCard.finalRoleScore100}đ`}
                                </span>
                                <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-700 font-mono font-semibold shrink-0">
                                  −{activeRoleCard.gatePenaltyPoints}đ Gate
                                </span>
                              </div>
                            )}
                          </div>
                        )}

                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-xs">
                            <thead className="bg-slate-50/80 border-b border-slate-100 text-slate-600 font-semibold">
                              <tr>
                                <th className="py-3 px-6 font-semibold">Tiêu chí đánh giá</th>
                                <th className="py-3 px-4 font-semibold">Kết quả thực tế</th>
                                <th className="py-3 px-6 text-right whitespace-nowrap font-semibold">Điểm đạt</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {(activeRoleCard.criteria || []).map((c: any) => {
                                const cleanName = CLEAN_CRITERION_NAMES[c.key] || c.title;
                                const isNa = c.earnedPoints === null;
                                const ratio =
                                  !isNa && c.effectiveWeight > 0
                                    ? Math.min(100, Math.round((c.earnedPoints / c.effectiveWeight) * 100))
                                    : 0;
                                const lostPoints =
                                  !isNa
                                    ? Number(
                                        c.lostPoints !== undefined
                                          ? c.lostPoints
                                          : Math.max(0, Math.round((c.effectiveWeight - c.earnedPoints) * 10) / 10)
                                      )
                                    : 0;
                                const deductionReasons: any[] = Array.isArray(c.deductionReasons)
                                  ? c.deductionReasons
                                  : [];
                                const showDeductionBox =
                                  isTeacherView && showTeacherBreakdown && !isNa && lostPoints > 0;
                                const benchmarkParts: string[] = c.benchmarkText
                                  ? String(c.benchmarkText)
                                      .split('|')
                                      .map((s) => s.trim())
                                      .filter(Boolean)
                                  : [];

                                return (
                                  <React.Fragment key={c.key}>
                                    <tr className={showDeductionBox ? 'bg-white' : undefined}>
                                      <td className="py-3.5 px-6 font-semibold text-slate-800 whitespace-nowrap align-top">
                                        {cleanName}
                                      </td>
                                      <td className="py-3.5 px-4 text-slate-600 font-normal leading-relaxed align-top">
                                        {cleanActualSummary(c.actualSummary)}
                                      </td>
                                      <td className="py-3.5 px-6 text-right whitespace-nowrap align-top">
                                        {isNa ? (
                                          <span className="text-xs text-slate-400">Không phát sinh</span>
                                        ) : (
                                          <div className="inline-flex flex-col items-end gap-1 min-w-[96px]">
                                            <div className="flex items-center gap-1.5">
                                              {isTeacherView && lostPoints > 0 && (
                                                <span className="px-1.5 py-0.5 rounded bg-rose-50 border border-rose-200 text-rose-600 font-mono text-[10px] font-semibold">
                                                  −{lostPoints}đ
                                                </span>
                                              )}
                                              <span
                                                className={`font-mono font-semibold text-sm ${
                                                  ratio >= 85
                                                    ? 'text-emerald-700'
                                                    : ratio >= 60
                                                      ? 'text-indigo-700'
                                                      : ratio > 0
                                                        ? 'text-amber-700'
                                                        : 'text-rose-600'
                                                }`}
                                              >
                                                {c.earnedPoints} / {c.effectiveWeight}đ
                                              </span>
                                            </div>
                                            <div className="w-20 h-1 bg-slate-100 rounded-full overflow-hidden">
                                              <div
                                                className={`h-full rounded-full ${
                                                  ratio >= 85
                                                    ? 'bg-emerald-500'
                                                    : ratio >= 60
                                                      ? 'bg-indigo-500'
                                                      : ratio > 0
                                                        ? 'bg-amber-500'
                                                        : 'bg-rose-400'
                                                }`}
                                                style={{ width: `${ratio}%` }}
                                              />
                                            </div>
                                          </div>
                                        )}
                                      </td>
                                    </tr>

                                    {showDeductionBox && (
                                      <tr className="bg-slate-50/60">
                                        <td colSpan={3} className="px-6 pt-0 pb-4">
                                          <div className="rounded-xl bg-white border border-slate-200 border-l-4 border-l-rose-400 p-3.5 space-y-2.5 text-xs">
                                            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
                                              <div className="flex items-center gap-1.5 text-slate-800">
                                                <span className="font-semibold text-rose-700">
                                                  Giải trình trừ {lostPoints}đ
                                                </span>
                                                <span className="text-slate-300">·</span>
                                                <span className="text-slate-600 font-normal">
                                                  {c.calculationText ||
                                                    `Mức đạt ${c.normalizedScore}% × ${c.effectiveWeight}đ = ${c.earnedPoints}đ (trừ ${lostPoints}đ)`}
                                                </span>
                                              </div>
                                            </div>

                                            {benchmarkParts.length > 0 && (
                                              <div className="flex flex-wrap items-center gap-2">
                                                {benchmarkParts.map((part, idx) => (
                                                  <span
                                                    key={idx}
                                                    className={`px-2.5 py-1 rounded-lg text-[11px] font-normal border ${
                                                      idx === 0
                                                        ? 'bg-amber-50/70 border-amber-200 text-amber-900'
                                                        : idx === 1
                                                          ? 'bg-emerald-50/70 border-emerald-200 text-emerald-800'
                                                          : 'bg-slate-50 border-slate-200 text-slate-600'
                                                    }`}
                                                  >
                                                    {part}
                                                  </span>
                                                ))}
                                              </div>
                                            )}

                                            {deductionReasons.length > 0 ? (
                                              <div className="space-y-1.5">
                                                <div className="text-[11px] font-semibold text-slate-600">
                                                  Hành vi / Lượt thao tác cụ thể gây trừ điểm:
                                                </div>
                                                <div className="divide-y divide-slate-100 rounded-lg border border-slate-200/80 bg-slate-50/40 overflow-hidden">
                                                  {deductionReasons.map((dr, idx) => (
                                                    <div
                                                      key={idx}
                                                      className="px-3 py-2 flex flex-wrap sm:flex-nowrap items-start justify-between gap-2.5"
                                                    >
                                                      <div className="min-w-0 flex-1 space-y-0.5">
                                                        <div className="flex items-center gap-1.5 flex-wrap">
                                                          {dr.simMinute !== undefined && dr.simMinute !== null && (
                                                            <span className="px-1.5 py-0.2 rounded bg-slate-200/80 text-slate-700 font-mono text-[10px] font-semibold shrink-0">
                                                              P.{dr.simMinute}
                                                            </span>
                                                          )}
                                                          <span className="font-semibold text-slate-800 text-[11px]">
                                                            {dr.actionLabel}
                                                          </span>
                                                        </div>
                                                        <p className="text-[11px] text-slate-600 font-normal leading-relaxed">
                                                          {dr.reason}
                                                        </p>
                                                      </div>
                                                      {dr.impactNote && (
                                                        <span className="px-2 py-0.5 rounded-md bg-rose-50 border border-rose-200 text-rose-700 font-mono text-[10px] font-medium shrink-0 self-start">
                                                          {dr.impactNote}
                                                        </span>
                                                      )}
                                                    </div>
                                                  ))}
                                                </div>
                                              </div>
                                            ) : (
                                              <div className="text-[11px] text-slate-600 font-normal">
                                                Lý do: Kết quả thực tế chưa đạt mốc chuẩn tối ưu 100% theo công thức chấm ({c.formulaDesc}).
                                              </div>
                                            )}

                                            {c.optimalSummary && (
                                              <div className="flex items-start gap-1.5 pt-1 text-[11px] text-emerald-800 bg-emerald-50/50 border border-emerald-100 rounded-lg px-2.5 py-1.5">
                                                <Lightbulb className="w-3.5 h-3.5 shrink-0 text-emerald-600 mt-0.5" />
                                                <span>
                                                  <span className="font-semibold">Cách đạt tối đa: </span>
                                                  <span className="font-normal">{c.optimalSummary}</span>
                                                </span>
                                              </div>
                                            )}
                                          </div>
                                        </td>
                                      </tr>
                                    )}
                                  </React.Fragment>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>

                        {activeRoleCard.crossRoleCredits && activeRoleCard.crossRoleCredits.length > 0 && (
                          <div className="px-6 py-3.5 bg-indigo-50/50 border-t border-indigo-100 text-xs text-indigo-800 space-y-1">
                            {activeRoleCard.crossRoleCredits.map((cr: string, idx: number) => (
                              <div key={idx}>• {cr}</div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )
          ) : (
            <div className="space-y-4">
              <div className="bg-white border border-slate-200/90 rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <select
                    value={roleFilter}
                    onChange={(e) => setRoleFilter(e.target.value)}
                    className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-medium text-slate-700"
                  >
                    <option value="ALL">Tất cả khâu ({logs.length})</option>
                    <option value="1">Khâu 1 · KCS Nhập</option>
                    <option value="2">Khâu 2 · Tồn &amp; Kệ</option>
                    <option value="3">Khâu 3 · Đơn &amp; Lấy</option>
                    <option value="4">Khâu 4 · KCS Xuất</option>
                    <option value="5">Khâu 5 · Vận tải</option>
                    <option value="0">Tương tác &amp; Hệ thống</option>
                  </select>

                  <div className="flex items-center bg-slate-100 p-0.5 rounded-xl text-xs font-semibold">
                    {([
                      { id: 'ALL', label: `Tất cả (${logs.length})` },
                      { id: 'OPERATION', label: `Nghiệp vụ (${operationCount})` },
                      { id: 'UI_ACTION', label: `Tương tác (${uiCount})` },
                    ] as const).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setCategoryFilter(opt.id)}
                        className={`px-3 py-1 rounded-lg cursor-pointer ${
                          categoryFilter === opt.id
                            ? 'bg-white text-indigo-700 shadow-2xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="relative min-w-[240px] flex-1 sm:flex-initial">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Tìm theo mã hàng, đơn, thao tác..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 focus:outline-none focus:border-indigo-400"
                  />
                </div>
              </div>

              <div className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden">
                {filteredLogs.length === 0 ? (
                  <div className="p-12 text-center text-xs text-slate-400">
                    <Activity className="w-6 h-6 mx-auto mb-2 text-slate-300" />
                    Không có hoạt động nào khớp bộ lọc.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50/80 border-b border-slate-100 text-slate-600 font-semibold">
                        <tr>
                          <th className="py-3 px-4 w-12 font-semibold">#</th>
                          <th className="py-3 px-4 whitespace-nowrap font-semibold">Thời gian</th>
                          <th className="py-3 px-4 font-semibold">Người thực hiện</th>
                          <th className="py-3 px-4 font-semibold">Khâu</th>
                          <th className="py-3 px-4 font-semibold">Nội dung thao tác</th>
                          <th className="py-3 px-4 text-right whitespace-nowrap font-semibold">Chi phí</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredLogs.map((log, idx) => {
                          const ts = log.createdAt
                            ? new Date(log.createdAt).toLocaleTimeString('vi-VN', {
                                hour: '2-digit',
                                minute: '2-digit',
                                second: '2-digit',
                              })
                            : '--:--:--';
                          const costImpact = Number(log.costImpact || 0);
                          return (
                            <tr key={log.id || idx}>
                              <td className="py-3 px-4 font-mono text-slate-400">{idx + 1}</td>
                              <td className="py-3 px-4 whitespace-nowrap">
                                <div className="font-mono text-slate-700 flex items-center gap-1.5">
                                  <Clock className="w-3 h-3 text-slate-400" />
                                  <span>{ts}</span>
                                  <span className="text-[11px] text-indigo-600">· P.{log.simulationMinute ?? 0}</span>
                                </div>
                              </td>
                              <td className="py-3 px-4 font-normal text-slate-700 whitespace-nowrap">
                                {log.userName || 'Sinh viên'}
                              </td>
                              <td className="py-3 px-4 whitespace-nowrap">
                                <span
                                  className={`px-2 py-0.5 rounded-md text-[11px] font-medium border ${log.meta.badgeCls}`}
                                >
                                  {log.meta.roleBadge}
                                </span>
                              </td>
                              <td className="py-3 px-4">
                                <div className="font-semibold text-slate-800">{log.meta.label}</div>
                                {log.note && (
                                  <div className="text-slate-500 font-normal mt-0.5 leading-snug">{log.note}</div>
                                )}
                              </td>
                              <td className="py-3 px-4 text-right whitespace-nowrap font-mono">
                                {costImpact !== 0 ? (
                                  <span
                                    className={`font-medium ${
                                      costImpact > 0 ? 'text-rose-600' : 'text-emerald-700'
                                    }`}
                                  >
                                    {costImpact > 0
                                      ? `-${costImpact.toLocaleString('vi-VN')}đ`
                                      : `+${Math.abs(costImpact).toLocaleString('vi-VN')}đ`}
                                  </span>
                                ) : (
                                  <span className="text-slate-300">—</span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );

  return createPortal(modalContent, document.body);
});

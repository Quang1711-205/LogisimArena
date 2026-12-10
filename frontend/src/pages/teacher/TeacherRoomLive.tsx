import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Play,
  Pause,
  StopCircle,
  Copy,
  Check,
  Radio,
  Sliders,
  Users,
  Clock,
  AlertTriangle,
  Award,
  Zap,
  ArrowLeft,
  RefreshCw,
  Send,
  Boxes,
  Truck,
  UserCheck,
  UserX,
  UserPlus,
  Eye,
  CheckCircle2,
  ScrollText,
} from 'lucide-react';
import { api } from '../../services/api';
import { socket } from '../../services/socket';
import { Room } from '../../types/simulation';
import { TeamJudgeDetailModal } from '../../components/teacher/TeamJudgeDetailModal';

export const TeacherRoomLive: React.FC = () => {
  const { roomId } = useParams<{ roomId: string }>();
  const navigate = useNavigate();

  const [room, setRoom] = useState<Room | null>(null);
  const roomStatusRef = React.useRef<string | undefined>(undefined);
  roomStatusRef.current = room?.status;
  const [loading, setLoading] = useState(true);
  const [leaderboard, setLeaderboard] = useState<any[]>([]);
  const [judgeScoreMap, setJudgeScoreMap] = useState<Record<string, { score10: number; score100: number; logCount: number }>>({});
  const [detailModal, setDetailModal] = useState<{
    open: boolean;
    teamId: string;
    teamName: string;
    initialTab: 'SCORING' | 'ACTIVITY_LOG';
  }>({ open: false, teamId: '', teamName: '', initialTab: 'SCORING' });
  const [clock, setClock] = useState<{ elapsedSeconds: number; remainingSeconds: number; simMinute: number }>({
    elapsedSeconds: 0,
    remainingSeconds: 3600,
    simMinute: 0,
  });

  const [copiedCode, setCopiedCode] = useState(false);

  const [pendingRequests, setPendingRequests] = useState<any[]>([]);
  const [processingReqId, setProcessingReqId] = useState<string | null>(null);
  const [approvingAll, setApprovingAll] = useState(false);
  const [startingRoom, setStartingRoom] = useState(false);

  const [isTriggerModalOpen, setIsTriggerModalOpen] = useState(false);
  const [incidentTitle, setIncidentTitle] = useState('Đợt Flash Sale đột xuất (+15 đơn hàng)');
  const [incidentDesc, setIncidentDesc] = useState('Lượng đơn hàng phát sinh tăng vọt trong 15 phút tới. Các đội cần tăng tốc độ nhặt hàng hoặc gọi xe hỗ trợ.');
  const [triggering, setTriggering] = useState(false);

  const fetchRoomData = async () => {
    if (!roomId) return;
    try {
      const [roomRes, lbRes, reqRes, judgeRes] = await Promise.all([
        api.get(`/rooms/${roomId}`),
        api.get(`/rooms/${roomId}/leaderboard`),
        api.get(`/rooms/${roomId}/join-requests`).catch(() => ({ data: [] })),
        api.get(`/rooms/${roomId}/judge-report`).catch(() => ({ data: null })),
      ]);
      setRoom(roomRes.data);
      setLeaderboard(lbRes.data);
      setPendingRequests(Array.isArray(reqRes.data) ? reqRes.data : []);
      if (judgeRes?.data?.teams) {
        const map: Record<string, { score10: number; score100: number; logCount: number }> = {};
        judgeRes.data.teams.forEach((t: any) => {
          map[t.teamId] = {
            score10: Number(t.teamScore10 || 0),
            score100: Number(t.teamScore100 || 0),
            logCount: Number(t.activityLogCount || 0),
          };
        });
        setJudgeScoreMap(map);
      }
      const isWaitingLobby = roomRes.data.status === 'WAITING';
      setClock({
        elapsedSeconds: isWaitingLobby ? 0 : roomRes.data.elapsedSeconds || 0,
        remainingSeconds: isWaitingLobby
          ? (roomRes.data.durationMinutes || 60) * 60
          : roomRes.data.remainingSeconds || roomRes.data.durationMinutes * 60,
        simMinute: isWaitingLobby ? 0 : Math.floor((roomRes.data.elapsedSeconds || 0) / 60),
      });
    } catch (err) {
      console.error('Lỗi khi tải dữ liệu phòng:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRoomData();
    if (!roomId) return;

    const joinSocketRoom = () => socket.emit('join_room', { roomId });
    joinSocketRoom();

    const onTick = (data: any) => {
      if (data?.roomId && data.roomId !== roomId) return;
      if (roomStatusRef.current === 'WAITING') return;
      setClock((prev) => {
        if (Math.abs((data?.remainingSeconds ?? 0) - prev.remainingSeconds) <= 1) {
          return prev;
        }
        return data;
      });
    };
    const onStatus = (data: any) => {
      if (data?.roomId && data.roomId !== roomId) return;
      roomStatusRef.current = data.status;
      setRoom((prev) => (prev ? { ...prev, status: data.status } : null));
    };
    const onLb = (data: any) => setLeaderboard(data);
    const onLobbyUpdated = (data: any) => {
      if (data?.teams) {
        setRoom((prev) => (prev ? { ...prev, teams: data.teams } : null));
      }
    };
    const onJoinRequestsUpdated = (data: any) => {
      if (Array.isArray(data?.requests)) {
        setPendingRequests(data.requests);
      }
    };
    const onTeamSubmitted = (data: any) => {
      if (data?.roomId && data.roomId !== roomId) return;
      fetchRoomData();
    };

    socket.on('connect', joinSocketRoom);
    socket.on('clock_tick', onTick);
    socket.on('room_status_changed', onStatus);
    socket.on('leaderboard_updated', onLb);
    socket.on('lobby_updated', onLobbyUpdated);
    socket.on('join_requests_updated', onJoinRequestsUpdated);
    socket.on('team_submitted', onTeamSubmitted);

    const interval = setInterval(async () => {
      try {
        const [lbRes, reqRes, roomRes, judgeRes] = await Promise.all([
          api.get(`/rooms/${roomId}/leaderboard`),
          api.get(`/rooms/${roomId}/join-requests`).catch(() => ({ data: null })),
          roomStatusRef.current === 'RUNNING'
            ? api.get(`/rooms/${roomId}`).catch(() => ({ data: null }))
            : Promise.resolve({ data: null }),
          api.get(`/rooms/${roomId}/judge-report`).catch(() => ({ data: null })),
        ]);
        setLeaderboard(lbRes.data);
        if (judgeRes?.data?.teams) {
          const map: Record<string, { score10: number; score100: number; logCount: number }> = {};
          judgeRes.data.teams.forEach((t: any) => {
            map[t.teamId] = {
              score10: Number(t.teamScore10 || 0),
              score100: Number(t.teamScore100 || 0),
              logCount: Number(t.activityLogCount || 0),
            };
          });
          setJudgeScoreMap(map);
        }
        if (Array.isArray(reqRes.data)) {
          setPendingRequests(reqRes.data);
        }
        if (roomRes.data && roomRes.data.status === 'RUNNING') {
          setClock((prev) => {
            const serverRemaining = roomRes.data.remainingSeconds ?? roomRes.data.durationMinutes * 60;
            if (Math.abs(serverRemaining - prev.remainingSeconds) <= 2) return prev;
            return {
              elapsedSeconds: roomRes.data.elapsedSeconds || 0,
              remainingSeconds: serverRemaining,
              simMinute: Math.floor((roomRes.data.elapsedSeconds || 0) / 60),
            };
          });
        }
      } catch (e) {
        // ignore
      }
    }, 4000);

    return () => {
      clearInterval(interval);
      socket.emit('leave_room', { roomId });
      socket.off('connect', joinSocketRoom);
      socket.off('clock_tick', onTick);
      socket.off('room_status_changed', onStatus);
      socket.off('leaderboard_updated', onLb);
      socket.off('lobby_updated', onLobbyUpdated);
      socket.off('join_requests_updated', onJoinRequestsUpdated);
      socket.off('team_submitted', onTeamSubmitted);
    };
  }, [roomId]);

  useEffect(() => {
    if (room?.status !== 'RUNNING') return;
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
  }, [room?.status]);

  const handleApproveRequest = async (requestId: string) => {
    if (!roomId) return;
    setProcessingReqId(requestId);
    try {
      const res = await api.post(`/rooms/${roomId}/join-requests/${requestId}/approve`);
      if (Array.isArray(res.data?.pendingRequests)) {
        setPendingRequests(res.data.pendingRequests);
      }
      fetchRoomData();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Không thể duyệt sinh viên vào phòng');
    } finally {
      setProcessingReqId(null);
    }
  };

  const handleRejectRequest = async (requestId: string) => {
    if (!roomId) return;
    setProcessingReqId(requestId);
    try {
      const res = await api.post(`/rooms/${roomId}/join-requests/${requestId}/reject`);
      if (Array.isArray(res.data?.pendingRequests)) {
        setPendingRequests(res.data.pendingRequests);
      }
    } catch (err: any) {
      alert(err.response?.data?.message || 'Không thể từ chối yêu cầu');
    } finally {
      setProcessingReqId(null);
    }
  };

  const handleApproveAllRequests = async () => {
    if (!roomId || pendingRequests.length === 0) return;
    setApprovingAll(true);
    try {
      const res = await api.post(`/rooms/${roomId}/join-requests/approve-all`);
      if (Array.isArray(res.data?.pendingRequests)) {
        setPendingRequests(res.data.pendingRequests);
      }
      if (res.data?.skipped?.length > 0) {
        alert(
          `Đã duyệt ${res.data.approvedCount} sinh viên. Có ${res.data.skipped.length} yêu cầu không thể duyệt do trùng vai trò/đội đã đủ:\n` +
            res.data.skipped.map((s: any) => `- ${s.studentName}: ${s.reason}`).join('\n'),
        );
      }
      fetchRoomData();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Lỗi khi duyệt tất cả yêu cầu');
    } finally {
      setApprovingAll(false);
    }
  };

  const copyPin = () => {
    if (!room) return;
    navigator.clipboard.writeText(room.roomCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleStart = async () => {
    if (!roomId || startingRoom) return;
    setStartingRoom(true);
    try {
      await api.post(`/rooms/${roomId}/start`);
      roomStatusRef.current = 'RUNNING';
      socket.emit('join_room', { roomId });
      fetchRoomData();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Không thể bắt đầu phòng thi. Vui lòng kiểm tra sĩ số và vai trò các đội.');
    } finally {
      setStartingRoom(false);
    }
  };

  const handlePause = async () => {
    if (!roomId) return;
    await api.post(`/rooms/${roomId}/pause`);
    fetchRoomData();
  };

  const handleFinish = async () => {
    if (!roomId) return;
    if (confirm('Bạn có chắc chắn muốn kết thúc trận đấu mô phỏng và chốt bảng điểm cuối cùng cho tất cả các đội?')) {
      await api.post(`/rooms/${roomId}/finish`);
      fetchRoomData();
    }
  };

  const handleTriggerEmergencyIncident = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomId || !incidentTitle.trim()) return;
    setTriggering(true);
    try {
      await api.post(`/rooms/${roomId}/trigger-incident`, {
        title: incidentTitle.trim(),
        description: incidentDesc.trim(),
      });
      alert('Đã kích hoạt sự cố khẩn cấp tới tất cả các đội thi thành công!');
      setIsTriggerModalOpen(false);
    } catch (err: any) {
      alert(err.response?.data?.message || 'Lỗi khi kích hoạt sự cố');
    } finally {
      setTriggering(false);
    }
  };

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  if (loading) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center text-slate-500 text-xs font-bold">
        <RefreshCw className="w-6 h-6 animate-spin mx-auto text-emerald-600 mb-2" />
        Đang đồng bộ dữ liệu phòng mô phỏng...
      </div>
    );
  }

  if (!room) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center text-slate-500 text-xs font-bold">
        Không tìm thấy phòng mô phỏng này.
      </div>
    );
  }

  const isRunning = room.status === 'RUNNING';
  const isWaiting = room.status === 'WAITING';
  const isPaused = room.status === 'PAUSED';
  const isFinished = room.status === 'FINISHED';

  return (
    <div className="space-y-6 pb-12">
      <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <button
            onClick={() => navigate('/teacher/rooms')}
            className="text-xs font-bold text-slate-500 hover:text-emerald-700 flex items-center gap-1 mb-2 transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Quay lại danh sách phòng</span>
          </button>
          <div className="flex items-center gap-3">
            <h1 className="ui-page-title text-slate-900">{room.roomName}</h1>
            <span
              className={`text-[11px] font-bold px-3 py-1 rounded-full border ${
                isRunning
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-300 flex items-center gap-1.5'
                  : isWaiting
                  ? 'bg-amber-50 text-amber-700 border-amber-300'
                  : isPaused
                  ? 'bg-orange-50 text-orange-700 border-orange-300'
                  : 'bg-slate-100 text-slate-600 border-slate-200'
              }`}
            >
              {isRunning && <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>}
              {isRunning
                ? '⚡ ĐANG MÔ PHỎNG LIVE'
                : isWaiting
                ? '⏳ ĐANG CHỜ SINH VIÊN VÀO PHÒNG'
                : isPaused
                ? '⏸️ ĐANG TẠM DỪNG'
                : '⏹️ ĐÃ KẾT THÚC'}
            </span>
          </div>
          <div className="text-xs text-slate-500 mt-1 flex items-center gap-3 font-medium">
            <span>Thời lượng: <strong>{room.durationMinutes} phút</strong></span>
            <span>•</span>
            <span>Số đội thi: <strong>{room.teams?.length || 2} Đội</strong></span>
            <span>•</span>
            <span>
              Kịch bản:{' '}
              <strong>{room.configSnapshot?.scenarioName || 'Cao điểm thương mại điện tử 11.11'}</strong>
            </span>
          </div>
        </div>

        <div className="bg-white border-2 border-emerald-500 rounded-2xl px-6 py-3 text-center shadow-sm flex items-center gap-4">
          <div>
            <span className="text-[10px] text-slate-400 uppercase font-black tracking-wider block">
              MÃ PIN SINH VIÊN VÀO PHÒNG
            </span>
            <span className="text-3xl font-mono font-black text-emerald-700 tracking-widest">
              {room.roomCode}
            </span>
          </div>
          <button
            onClick={copyPin}
            className="p-2 rounded-xl bg-slate-50 hover:bg-emerald-50 text-slate-600 hover:text-emerald-700 transition border border-slate-200"
            title="Sao chép mã PIN"
          >
            {copiedCode ? <Check className="w-5 h-5 text-emerald-600" /> : <Copy className="w-5 h-5" />}
          </button>
        </div>

        <div className="flex items-center gap-2">
          {isWaiting || isPaused ? (
            <button
              onClick={handleStart}
              disabled={startingRoom}
              className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-xs px-5 py-3 rounded-xl shadow-xs transition flex items-center gap-2"
            >
              <Play className="w-4 h-4" />
              <span>{startingRoom ? 'Đang bắt đầu...' : isPaused ? 'Tiếp Tục (Resume)' : 'Bắt Đầu Trận (Start)'}</span>
            </button>
          ) : (
            <button
              onClick={handlePause}
              disabled={isFinished}
              className="bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs px-5 py-3 rounded-xl shadow-xs transition flex items-center gap-2"
            >
              <Pause className="w-4 h-4" />
              <span>Tạm Dừng (Pause)</span>
            </button>
          )}

          <button
            onClick={handleFinish}
            disabled={isFinished}
            className="bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-white font-bold text-xs px-4 py-3 rounded-xl shadow-xs transition flex items-center gap-2"
          >
            <StopCircle className="w-4 h-4" />
            <span>Kết Thúc & Chốt Điểm</span>
          </button>

          <button
            onClick={() => navigate(`/teacher/rooms/${room.id}/config`)}
            className="bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 font-bold text-xs p-3 rounded-xl shadow-xs transition"
            title="Cấu hình chi tiết phòng"
          >
            <Sliders className="w-4 h-4" />
          </button>
        </div>
      </div>

      {isWaiting && (
        <div className="bg-white border border-amber-200 rounded-2xl p-5 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div>
              <h2 className="ui-section-title text-slate-900 flex items-center gap-2">
                <Users className="w-4 h-4 text-amber-600" />
                <span>Sảnh Chờ Sinh Viên & Kiểm Tra Sĩ Số / Vai Trò</span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Mỗi đội cần đủ {Math.min(5, Math.max(1, room.configSnapshot?.maxMembersPerTeam || 3))} thành viên với các vai trò khác nhau trước khi bạn bấm <strong>Bắt đầu</strong>.
              </p>
            </div>
            <span className="text-[11px] font-bold px-3 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 self-start sm:self-auto">
              Đang mở sảnh chờ (Tự động chuyển hướng khi Bắt đầu)
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {(room.teams || []).map((team: any) => {
              const maxM = Math.min(5, Math.max(1, room.configSnapshot?.maxMembersPerTeam || 3));
              const members = team.members || [];
              const uniqueRoles = new Set(members.map((m: any) => m.role));
              const isTeamReady = members.length === maxM && uniqueRoles.size === maxM;
              return (
                <div
                  key={team.id}
                  className={`p-4 rounded-xl border ${
                    isTeamReady ? 'bg-emerald-50/40 border-emerald-200' : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-bold text-xs text-slate-850">{team.name}</span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        isTeamReady
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {members.length}/{maxM} thành viên {isTeamReady ? '• Sẵn sàng' : '• Chưa đủ'}
                    </span>
                  </div>
                  {members.length === 0 ? (
                    <div className="text-[11px] text-slate-400 italic py-2">Chưa có sinh viên vào đội này...</div>
                  ) : (
                    <div className="space-y-1.5">
                      {members.map((m: any) => (
                        <div key={m.id || m.userId} className="flex items-center justify-between text-[11px] bg-white px-2.5 py-1.5 rounded-lg border border-slate-200/80">
                          <span className="font-semibold text-slate-800 truncate">{m.userName}</span>
                          <span className="text-[10px] font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded shrink-0">
                            {m.role === 'WAREHOUSE_MANAGER'
                              ? 'Operations Manager'
                              : m.role === 'INVENTORY_MANAGER'
                              ? 'Inventory & Procurement'
                              : 'Logistics & Finance'}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {(isRunning || isPaused || pendingRequests.length > 0) && !isFinished && (
        <div
          className={`rounded-2xl p-5 shadow-xs border transition ${
            pendingRequests.length > 0
              ? 'bg-indigo-50/70 border-indigo-300'
              : 'bg-white border-slate-200'
          }`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                  pendingRequests.length > 0
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-500'
                }`}
              >
                <UserPlus className="w-4 h-4" />
              </div>
              <div>
                <h2 className="ui-section-title text-slate-900 flex items-center gap-2 flex-wrap">
                  <span>Danh Sách Xin Vào Phòng (Thí Sinh Đến Muộn)</span>
                  <span
                    className={`text-[11px] font-black px-2.5 py-0.5 rounded-full ${
                      pendingRequests.length > 0
                        ? 'bg-indigo-600 text-white animate-pulse'
                        : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {pendingRequests.length} đang chờ duyệt
                  </span>
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Thí sinh vào sau khi phòng đã bắt đầu phải chọn đội &amp; vai trò rồi chờ bạn phê duyệt mới được vào thi.
                </p>
              </div>
            </div>

            {pendingRequests.length > 0 && (
              <button
                type="button"
                onClick={handleApproveAllRequests}
                disabled={approvingAll}
                className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-xs px-4 py-2.5 rounded-xl shadow-xs transition flex items-center gap-1.5 self-start sm:self-auto shrink-0 cursor-pointer"
              >
                <UserCheck className="w-4 h-4" />
                <span>{approvingAll ? 'Đang duyệt...' : `Cho tất cả vào (${pendingRequests.length})`}</span>
              </button>
            )}
          </div>

          {pendingRequests.length > 0 && (
            <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3">
              {pendingRequests.map((req) => {
                const roleLabel =
                  req.role === 'WAREHOUSE_MANAGER'
                    ? 'Operations Manager (Vận hành)'
                    : req.role === 'INVENTORY_MANAGER'
                    ? 'Inventory & Procurement (Tồn kho)'
                    : 'Logistics & Finance (Logistics)';
                const isBusy = processingReqId === req.id;
                return (
                  <div
                    key={req.id}
                    className="bg-white border border-indigo-200 rounded-xl p-3.5 flex items-center justify-between gap-3 shadow-2xs"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-xs text-slate-850 truncate">{req.studentName}</div>
                      <div className="flex items-center gap-1.5 flex-wrap mt-1">
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-cyan-50 text-cyan-800 border border-cyan-200">
                          {req.teamName}
                        </span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200">
                          {roleLabel}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={isBusy || approvingAll}
                        onClick={() => handleApproveRequest(req.id)}
                        className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-[11px] px-3 py-1.5 rounded-lg transition flex items-center gap-1 cursor-pointer"
                      >
                        <UserCheck className="w-3.5 h-3.5" />
                        <span>Cho vào</span>
                      </button>
                      <button
                        type="button"
                        disabled={isBusy || approvingAll}
                        onClick={() => handleRejectRequest(req.id)}
                        className="bg-rose-50 hover:bg-rose-100 disabled:opacity-50 text-rose-700 border border-rose-200 font-bold text-[11px] px-2.5 py-1.5 rounded-lg transition flex items-center gap-1 cursor-pointer"
                        title="Từ chối cho vào phòng"
                      >
                        <UserX className="w-3.5 h-3.5" />
                        <span>Từ chối</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 space-y-6">
          <div className="bg-white border border-slate-200/90 rounded-2xl p-6 text-center shadow-xs">
            <span className="text-xs text-slate-400 font-bold uppercase tracking-wider flex items-center justify-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-emerald-600" />
              <span>Đồng Hồ Server Monotonic</span>
            </span>

            <div className="text-5xl font-mono font-black text-slate-850 my-3 tracking-tight">
              {room.status === 'WAITING'
                ? formatTime((room.durationMinutes || 60) * 60)
                : formatTime(clock.remainingSeconds)}
            </div>

            <div className="text-xs bg-emerald-50 border border-emerald-200 py-1.5 px-3.5 rounded-lg text-emerald-800 inline-block font-bold">
              Phút bối cảnh kho: {room.status === 'WAITING' ? 0 : clock.simMinute} / {room.durationMinutes} phút
            </div>
            {room.status === 'WAITING' && (
              <div className="mt-2.5 text-[11px] font-semibold text-amber-700">
                Sảnh chờ mở phòng — Chỉ bắt đầu đếm ngược khi nhấn &ldquo;Bắt Đầu Trận&rdquo;
              </div>
            )}
          </div>

          <div className="bg-gradient-to-br from-amber-50 to-orange-50 border border-amber-200 rounded-2xl p-5 shadow-xs">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-black text-amber-900 uppercase tracking-wider flex items-center gap-1.5">
                <Zap className="w-4 h-4 text-amber-600" />
                <span>Kích Hoạt Sự Cố Đột Xuất</span>
              </span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-200/60 text-amber-900">
                Thao tác Giảng Viên
              </span>
            </div>

            <p className="text-xs text-amber-800/90 mb-3 leading-relaxed">
              Giảng viên có thể phát động tình huống bất ngờ bất kỳ lúc nào để thử thách khả năng ra quyết định phản xạ
              của sinh viên.
            </p>

            <button
              onClick={() => setIsTriggerModalOpen(true)}
              className="w-full bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs py-2.5 rounded-xl shadow-xs transition flex items-center justify-center gap-2"
            >
              <AlertTriangle className="w-4 h-4" />
              <span>Phát Động Tình Huống Mới...</span>
            </button>
          </div>

          <div className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-xs">
            <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-3 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-slate-400" />
              <span>Chuỗi Sự Cố Vận Hành Tự Động</span>
            </h3>

            <div className="space-y-2 text-xs">
              {!room.configSnapshot?.enableIncidents ? (
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-600 font-medium">
                  🚫 <strong>Đang tắt sự cố tự động:</strong> Phòng này được cấu hình chạy thuần luồng vận hành chính (không tự động kích hoạt sự cố). Bạn vẫn có thể bấm nút <strong>"Phát Động Tình Huống Mới..."</strong> phía trên nếu muốn thử thách đột xuất.
                </div>
              ) : (room.configSnapshot?.incidents || []).length > 0 ? (
                room.configSnapshot?.incidents.map((inc) => (
                  <div key={inc.code} className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-800">
                        Phút {inc.minute}: {inc.title}
                      </span>
                      <span className="text-[10px] text-slate-400 font-mono">{inc.code}</span>
                    </div>
                  </div>
                ))
              ) : (
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-500">
                  Chưa có sự cố tự động nào trong lịch.
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="lg:col-span-8 space-y-6">
          <div className="bg-white border border-slate-200/90 rounded-2xl p-6 shadow-xs">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Award className="w-5 h-5 text-amber-500" />
                <h2 className="ui-section-title text-slate-900">
                  Bảng Xếp Hạng Realtime (Lợi nhuận &rarr; Đúng hạn &rarr; Thời gian)
                </h2>
              </div>
              <span className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full font-bold">
                Đồng bộ Realtime từng giây
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 font-bold border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-3">Hạng</th>
                    <th className="py-3 px-3">Đội chơi &amp; Trạng thái</th>
                    <th className="py-3 px-2.5 text-center">Đơn xử lý</th>
                    <th className="py-3 px-2.5 text-center">OTIF</th>
                    <th className="py-3 px-2.5 text-right">Doanh thu / Chi phí</th>
                    <th className="py-3 px-3 text-right">Lợi nhuận ròng</th>
                    <th className="py-3 px-3 text-center">Điểm 5 Role</th>
                    <th className="py-3 px-3 text-right">Chi tiết &amp; Log</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {leaderboard.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-6 text-center text-slate-400">
                        Chưa có dữ liệu bảng xếp hạng. Hãy bấm "Bắt đầu trận".
                      </td>
                    </tr>
                  ) : (
                    leaderboard.map((t, idx) => {
                      const judgeInfo = judgeScoreMap[t.teamId];
                      const displayScore10 =
                        t.judgeScore10 !== null && t.judgeScore10 !== undefined
                          ? Number(t.judgeScore10)
                          : judgeInfo
                            ? judgeInfo.score10
                            : null;
                      const displayLogCount = t.activityLogCount ?? judgeInfo?.logCount ?? 0;

                      return (
                        <tr key={t.teamId || idx} className="hover:bg-slate-50/80 transition">
                          <td className="py-3.5 px-3">
                            <span
                              className={`w-6 h-6 rounded-full flex items-center justify-center font-bold text-xs ${
                                idx === 0
                                  ? 'bg-amber-100 text-amber-800 border border-amber-300'
                                  : idx === 1
                                  ? 'bg-slate-200 text-slate-800'
                                  : 'bg-slate-100 text-slate-600'
                              }`}
                            >
                              {t.rank || idx + 1}
                            </span>
                          </td>
                          <td className="py-3.5 px-3">
                            <div className="font-bold text-slate-800 text-sm">{t.name}</div>
                            <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                              {t.isSubmitted ? (
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-bold">
                                  <CheckCircle2 className="w-3 h-3" />
                                  Đã nộp ({formatTime(t.submittedElapsedSeconds ?? 0)})
                                </span>
                              ) : (
                                <span className="px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-500 text-[10px] font-semibold">
                                  Đang thi
                                </span>
                              )}
                              <span className="text-[10px] text-slate-400 font-mono">
                                {displayLogCount} thao tác
                              </span>
                            </div>
                          </td>
                          <td className="py-3.5 px-2.5 text-center whitespace-nowrap">
                            <span className="font-bold text-slate-800">
                              {t.ordersDelivered ?? 0}/{t.ordersTotal ?? 0}
                            </span>
                            {(t.ordersLate ?? 0) > 0 && (
                              <span className="ml-1.5 px-1.5 py-0.5 rounded bg-rose-50 text-rose-600 text-[10px] font-bold">
                                {t.ordersLate} trễ
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-2.5 text-center whitespace-nowrap">
                            <span className="font-bold text-sky-700">
                              {t.onTimeRate ?? 100}%
                            </span>
                          </td>
                          <td className="py-3.5 px-2.5 text-right whitespace-nowrap">
                            <div className="font-semibold text-slate-700">
                              +{Number(t.revenue || 0).toLocaleString('vi-VN')} đ
                            </div>
                            <div className="text-[11px] text-slate-400">
                              -{Number(t.totalCost || 0).toLocaleString('vi-VN')} đ
                            </div>
                          </td>
                          <td className="py-3.5 px-3 text-right whitespace-nowrap">
                            <span
                              className={`font-black text-sm ${
                                Number(t.profit || 0) >= 0 ? 'text-emerald-700' : 'text-rose-600'
                              }`}
                            >
                              {Number(t.profit || 0).toLocaleString('vi-VN')} đ
                            </span>
                          </td>
                          <td className="py-3.5 px-3 text-center whitespace-nowrap">
                            {displayScore10 !== null ? (
                              <span
                                className={`px-2.5 py-1 rounded-lg font-mono font-semibold text-xs border inline-block ${
                                  displayScore10 >= 8
                                    ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                                    : displayScore10 >= 6
                                      ? 'bg-indigo-50 border-indigo-200 text-indigo-700'
                                      : 'bg-amber-50 border-amber-200 text-amber-700'
                                }`}
                              >
                                {displayScore10.toFixed(2)} / 10
                              </span>
                            ) : (
                              <span className="text-[10px] text-slate-400">—</span>
                            )}
                          </td>
                          <td className="py-3.5 px-3 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  setDetailModal({
                                    open: true,
                                    teamId: t.teamId,
                                    teamName: t.name,
                                    initialTab: 'SCORING',
                                  })
                                }
                                className="px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-[11px] transition inline-flex items-center gap-1 cursor-pointer shadow-2xs"
                                title="Xem chi tiết điểm & nhật ký thao tác"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>Xem chi tiết</span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setDetailModal({
                                    open: true,
                                    teamId: t.teamId,
                                    teamName: t.name,
                                    initialTab: 'ACTIVITY_LOG',
                                  })
                                }
                                className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 transition cursor-pointer"
                                title="Xem nhật ký hoạt động trong phòng thi"
                              >
                                <ScrollText className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white border border-slate-200/90 rounded-2xl p-6 shadow-xs">
            <h3 className="text-sm font-bold text-slate-850 uppercase tracking-wider mb-4 flex items-center gap-2">
              <Users className="w-4 h-4 text-emerald-600" />
              <span>Các Đội Thi & Thành Viên Tham Gia ({room.teams?.length || 0} Đội)</span>
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {(room.teams || []).map((team) => (
                <div key={team.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50/50">
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-bold text-slate-850 text-sm">{team.name}</span>
                    <span className="text-[11px] font-bold text-emerald-700">
                      Vốn: {Number(team.budget).toLocaleString('vi-VN')} đ
                    </span>
                  </div>

                  <div className="space-y-1.5 text-xs text-slate-600">
                    <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                      Thành viên ({team.members?.length || 0}):
                    </div>
                    {team.members && team.members.length > 0 ? (
                      team.members.map((m) => (
                        <div key={m.id} className="flex items-center justify-between py-1 border-b border-slate-100">
                          <span className="font-medium text-slate-800">{m.userName}</span>
                          <span className="px-2 py-0.5 rounded bg-slate-200/70 text-slate-700 text-[10px] font-semibold">
                            {m.role === 'CEO'
                              ? 'Role 1 · Tiếp nhận & KCS đầu vào'
                              : m.role === 'INVENTORY_MANAGER'
                              ? 'Role 2 · Tồn kho & Sắp xếp kệ'
                              : m.role === 'FINANCE_CUSTOMER'
                              ? 'Role 3 · Điều phối đơn & Lấy hàng'
                              : m.role === 'WAREHOUSE_MANAGER'
                              ? 'Role 4 · KCS băng chuyền & Bãi xuất'
                              : 'Role 5 · Điều phối vận tải & Sự cố'}
                          </span>
                        </div>
                      ))
                    ) : (
                      <div className="text-[11px] text-slate-400 italic py-1">
                        Chưa có sinh viên tham gia đội này.
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {isTriggerModalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="font-bold text-slate-850 text-sm flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600" />
                <span>Kích Hoạt Tình Huống Sự Cố Khẩn Cấp</span>
              </h3>
              <button
                onClick={() => setIsTriggerModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleTriggerEmergencyIncident} className="space-y-4 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Tiêu đề tình huống sự cố</label>
                <input
                  type="text"
                  value={incidentTitle}
                  onChange={(e) => setIncidentTitle(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 font-semibold text-slate-800"
                  required
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Mô tả chi tiết & Áp lực ra quyết định</label>
                <textarea
                  rows={3}
                  value={incidentDesc}
                  onChange={(e) => setIncidentDesc(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-slate-800"
                  required
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsTriggerModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-bold"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={triggering}
                  className="bg-amber-600 hover:bg-amber-700 text-white font-bold px-4 py-2 rounded-xl transition flex items-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{triggering ? 'Đang gửi...' : 'Phát Động Ngay'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {roomId && (
        <TeamJudgeDetailModal
          isOpen={detailModal.open}
          onClose={() => setDetailModal((prev) => ({ ...prev, open: false }))}
          roomId={roomId}
          teamId={detailModal.teamId}
          teamName={detailModal.teamName}
          initialTab={detailModal.initialTab}
          viewerRole="TEACHER"
        />
      )}
    </div>
  );
};


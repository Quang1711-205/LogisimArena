import React, { useState, useEffect, useRef } from 'react';
import { api } from '../services/api';
import { socket } from '../services/socket';
import { User } from '../types/auth';
import { StudentArenaPage } from './StudentArenaPage';

interface Props {
  currentUser: User;
  onLogout: () => void;
}

const ROLE_LABELS: Record<string, { label: string; icon: string; desc: string }> = {
  CEO: {
    label: 'Role 1 · Tiếp nhận hàng & KCS đầu vào (Inbound QC & RTV)',
    icon: '🔍',
    desc: 'Bãi Nhập · Kiểm soát chất lượng đầu vào (Recall/Precision), đối chiếu PO & xử lý hàng lỗi (RTV/Bọc lại/Hủy)',
  },
  INVENTORY_MANAGER: {
    label: 'Role 2 · Quản lý tồn kho & Sắp xếp kệ (Slotting & ROP/EOQ)',
    icon: '📦',
    desc: 'Khu 1 · Bố trí hàng từ bãi nhập lên kệ tối ưu ABC/tầng kệ, quản lý HSD & đặt hàng bổ sung ROP/EOQ',
  },
  FINANCE_CUSTOMER: {
    label: 'Role 3 · Điều phối đơn hàng & Lấy hàng (Order & Picking)',
    icon: '📋',
    desc: 'Khu 1→2 · Ưu tiên đơn theo SLA Slack, điều AMR lấy đúng SKU/SL ngay lần đầu & tuân thủ FEFO',
  },
  WAREHOUSE_MANAGER: {
    label: 'Role 4 · KCS băng chuyền & Điều phối bãi tập kết xuất (Outbound Staging)',
    icon: '⚙️',
    desc: 'Khu 2→3 · KCS hàng xuất tại băng chuyền, chọn vị trí ô tập kết TK-01..TK-N & bàn giao thông tin Lô/Đơn/Tuyến',
  },
  TRANSPORT_DISPATCHER: {
    label: 'Role 5 · Điều phối vận tải, Rủi ro tài chính & Sự cố (Transport & Risk)',
    icon: '🚚',
    desc: 'Khu 3 · Dựa trên thông tin bàn giao ở bãi xuất để gom tuyến, chọn xe tối ưu sức chứa/chi phí & xử lý sự cố đường đi',
  },
};

export const StudentPortal: React.FC<Props> = ({ currentUser, onLogout }) => {
  const [roomCode, setRoomCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [joiningSlot, setJoiningSlot] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [lobby, setLobby] = useState<any | null>(null);
  const lobbyRef = useRef<any | null>(null);
  lobbyRef.current = lobby;
  const [selectedTeamId, setSelectedTeamId] = useState<string>('');
  const [selectedRole, setSelectedRole] = useState<string>('');
  const [joinedSession, setJoinedSession] = useState<any | null>(null);
  const joinedSessionRef = useRef<any | null>(null);
  joinedSessionRef.current = joinedSession;

  const [pendingRequest, setPendingRequest] = useState<any | null>(null);
  const pendingRequestRef = useRef<any | null>(null);
  pendingRequestRef.current = pendingRequest;
  const [requestingAdmission, setRequestingAdmission] = useState(false);

  const [activeSession, setActiveSession] = useState<any | null>(null);

  const findMyMembership = (teams: any[] = []) => {
    const myId = String(currentUser.id || '');
    for (const t of teams) {
      const existing = (t.members || []).find((m: any) => String(m.userId || '') === myId);
      if (existing) return { team: t, member: existing };
    }
    return null;
  };

  const findMyPendingRequest = (requests: any[] = []) => {
    const myId = String(currentUser.id || '');
    return requests.find((r: any) => String(r.userId || '') === myId) || null;
  };

  const buildSessionFromLobby = (lobbyObj: any, membership: { team: any; member: any }, statusOverride?: string) => ({
    roomId: lobbyObj.roomId,
    roomCode: lobbyObj.roomCode,
    roomName: lobbyObj.roomName,
    status: statusOverride || lobbyObj.status,
    teamId: membership.team.id,
    teamName: membership.team.name,
    role: membership.member.role,
    studentName: membership.member.userName,
    userId: membership.member.userId,
  });

  useEffect(() => {
    if (!lobby?.roomId || activeSession) return;

    if (!socket.connected) {
      socket.connect();
    }
    const joinSocketRoom = () => socket.emit('join_room', { roomId: lobby.roomId });
    joinSocketRoom();

    let pollInFlight = false;
    let isDisposed = false;

    const syncLobbyAndCheckEntry = async () => {
      if (pollInFlight || isDisposed) return;
      pollInFlight = true;
      try {
        const res = await api.get(`/rooms/lobby/${lobby.roomCode}`);
        if (isDisposed) return;
        const fresh = res.data;
        lobbyRef.current = fresh;
        setLobby(fresh);

        if (fresh.status === 'FINISHED' || fresh.status === 'CANCELLED') {
          setErrorMsg('Phòng thi đã kết thúc.');
          setLobby(null);
          setJoinedSession(null);
          setPendingRequest(null);
          return;
        }

        const membership = findMyMembership(fresh.teams || []);
        if (membership) {
          const sessionObj = buildSessionFromLobby(fresh, membership);
          joinedSessionRef.current = sessionObj;
          setJoinedSession(sessionObj);
          setPendingRequest(null);
          if (fresh.status === 'RUNNING' || fresh.status === 'PAUSED') {
            setActiveSession(sessionObj);
          }
        } else {
          const myReq = findMyPendingRequest(fresh.pendingRequests || []);
          if (pendingRequestRef.current && !myReq) {
            setPendingRequest(null);
            setErrorMsg('Giảng viên chưa cho phép bạn vào phòng. Vui lòng chờ hoặc gửi lại yêu cầu.');
          } else if (myReq) {
            setPendingRequest(myReq);
          }
        }
      } catch {
      } finally {
        pollInFlight = false;
      }
    };

    const enterArenaIfAdmitted = (nextStatus: string) => {
      const currentLobby = lobbyRef.current;
      if (joinedSessionRef.current) {
        setActiveSession({ ...joinedSessionRef.current, status: nextStatus });
        return true;
      }
      if (currentLobby?.teams) {
        const mine = findMyMembership(currentLobby.teams);
        if (mine) {
          const sessionObj = buildSessionFromLobby(currentLobby, mine, nextStatus);
          joinedSessionRef.current = sessionObj;
          setJoinedSession(sessionObj);
          setActiveSession(sessionObj);
          return true;
        }
      }
      return false;
    };

    const onLobbyUpdated = (data: any) => {
      if (data?.teams) {
        setLobby((prev: any) => {
          const next = prev ? { ...prev, teams: data.teams } : prev;
          lobbyRef.current = next;
          return next;
        });
        const mine = findMyMembership(data.teams);
        const curLobby = lobbyRef.current;
        if (mine && curLobby) {
          const sessionObj = buildSessionFromLobby(curLobby, mine);
          joinedSessionRef.current = sessionObj;
          setJoinedSession(sessionObj);
          if (curLobby.status === 'RUNNING' || curLobby.status === 'PAUSED') {
            setActiveSession(sessionObj);
          }
        }
      }
    };

    const onRoomStatusChanged = (data: any) => {
      if (data?.roomId && data.roomId !== lobby.roomId) return;
      const nextStatus = data?.status;
      if (nextStatus) {
        setLobby((prev: any) => {
          const next = prev ? { ...prev, status: nextStatus } : prev;
          lobbyRef.current = next;
          return next;
        });
      }
      if (nextStatus === 'RUNNING' || nextStatus === 'PAUSED') {
        if (!enterArenaIfAdmitted(nextStatus)) {
          void syncLobbyAndCheckEntry();
        }
      } else if (nextStatus === 'FINISHED' || nextStatus === 'CANCELLED') {
        setErrorMsg('Phòng thi đã kết thúc.');
        setLobby(null);
        setJoinedSession(null);
        setPendingRequest(null);
        setActiveSession(null);
      }
    };

    const onClockTick = (data: any) => {
      if (data?.roomId && data.roomId !== lobby.roomId) return;
      if (!enterArenaIfAdmitted('RUNNING')) {
        void syncLobbyAndCheckEntry();
      }
    };

    const onJoinRequestResolved = (data: any) => {
      const isMe = String(data?.userId || '') === String(currentUser.id || '');
      if (!isMe) return;

      if (data?.action === 'APPROVED' && data?.session) {
        setErrorMsg(null);
        setPendingRequest(null);
        joinedSessionRef.current = data.session;
        setJoinedSession(data.session);
        setActiveSession(data.session);
      } else if (data?.action === 'REJECTED') {
        setPendingRequest(null);
        setErrorMsg(data?.reason || 'Giảng viên chưa cho phép bạn vào phòng. Bạn không thể vào phòng thi lúc này.');
      }
    };

    const onSocketConnect = () => {
      joinSocketRoom();
      void syncLobbyAndCheckEntry();
    };

    socket.on('connect', onSocketConnect);
    socket.on('lobby_updated', onLobbyUpdated);
    socket.on('room_status_changed', onRoomStatusChanged);
    socket.on('clock_tick', onClockTick);
    socket.on('join_request_resolved', onJoinRequestResolved);

    const pollInterval = setInterval(() => {
      void syncLobbyAndCheckEntry();
    }, 1500);

    return () => {
      isDisposed = true;
      clearInterval(pollInterval);
      socket.off('connect', onSocketConnect);
      socket.off('lobby_updated', onLobbyUpdated);
      socket.off('room_status_changed', onRoomStatusChanged);
      socket.off('clock_tick', onClockTick);
      socket.off('join_request_resolved', onJoinRequestResolved);
    };
  }, [lobby?.roomId, lobby?.roomCode, activeSession]);

  const handleEnterLobby = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = roomCode.trim().toUpperCase();
    if (!cleanCode) return;
    setErrorMsg(null);
    setPendingRequest(null);
    setJoinedSession(null);
    setLoading(true);

    try {
      const res = await api.get(`/rooms/lobby/${cleanCode}`);
      const lobbyData = res.data;
      const membership = findMyMembership(lobbyData.teams || []);

      if (membership && (lobbyData.status === 'RUNNING' || lobbyData.status === 'PAUSED')) {
        const joinRes = await api.post('/rooms/join', {
          roomCode: cleanCode,
          userId: currentUser.id,
          studentName: currentUser.fullName,
          teamId: membership.team.id,
          role: membership.member.role,
        });
        setJoinedSession(joinRes.data);
        setActiveSession(joinRes.data);
        return;
      }

      let preTeamId = lobbyData.teams?.[0]?.id || '';
      let preRole = '';
      if (membership) {
        preTeamId = membership.team.id;
        preRole = membership.member.role;
        setJoinedSession({
          roomId: lobbyData.roomId,
          roomCode: lobbyData.roomCode,
          roomName: lobbyData.roomName,
          status: lobbyData.status,
          teamId: membership.team.id,
          teamName: membership.team.name,
          role: membership.member.role,
          studentName: membership.member.userName,
          userId: membership.member.userId,
        });
      }

      const existingPending = findMyPendingRequest(lobbyData.pendingRequests || []);
      if (existingPending) {
        preTeamId = existingPending.teamId;
        preRole = existingPending.role;
        setPendingRequest(existingPending);
      }

      const isSoloSingleTeam =
        Number(lobbyData.maxMembersPerTeam || 1) === 1 && (lobbyData.teams || []).length === 1;
      if (isSoloSingleTeam && !preRole) {
        preRole = lobbyData.requiredRoles?.[0] || 'WAREHOUSE_MANAGER';
      }

      setLobby(lobbyData);
      setSelectedTeamId(preTeamId);
      setSelectedRole(preRole);

      if (lobbyData.status === 'WAITING' && isSoloSingleTeam && !membership && preTeamId) {
        const autoRole = lobbyData.requiredRoles?.[0] || 'WAREHOUSE_MANAGER';
        try {
          const joinRes = await api.post('/rooms/join', {
            roomCode: lobbyData.roomCode,
            userId: currentUser.id,
            studentName: currentUser.fullName,
            teamId: preTeamId,
            role: autoRole,
          });
          setJoinedSession(joinRes.data);
          setSelectedRole(autoRole);
          if (joinRes.data.teams) {
            setLobby((prev: any) => (prev ? { ...prev, teams: joinRes.data.teams } : prev));
          }
        } catch {
          // If slot already taken by another student, leave lobby open to show status
        }
      }
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Không thể vào sảnh chờ. Vui lòng kiểm tra lại mã PIN');
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmSlot = async (teamId: string, role: string) => {
    if (!lobby || !teamId || !role) return;
    setErrorMsg(null);

    if ((lobby.status === 'RUNNING' || lobby.status === 'PAUSED') && !joinedSession) {
      setSelectedTeamId(teamId);
      setSelectedRole(role);
      return;
    }

    setJoiningSlot(true);
    try {
      const res = await api.post('/rooms/join', {
        roomCode: lobby.roomCode,
        userId: currentUser.id,
        studentName: currentUser.fullName,
        teamId,
        role,
      });
      setJoinedSession(res.data);
      setSelectedTeamId(teamId);
      setSelectedRole(role);
      if (res.data.teams) {
        setLobby((prev: any) => (prev ? { ...prev, teams: res.data.teams } : prev));
      }
      if (res.data.status === 'RUNNING' || res.data.status === 'PAUSED') {
        setActiveSession(res.data);
      }
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Không thể chọn vai trò này. Vui lòng thử lại.');
    } finally {
      setJoiningSlot(false);
    }
  };

  const handleRequestLateJoin = async () => {
    if (!lobby) return;
    const roleToUse =
      selectedRole ||
      (Number(lobby.maxMembersPerTeam) === 1 ? lobby.requiredRoles?.[0] || 'WAREHOUSE_MANAGER' : '');

    if (!selectedTeamId) {
      setErrorMsg('Vui lòng chọn Đội thi trước khi gửi yêu cầu xin vào phòng.');
      return;
    }
    if (!roleToUse) {
      setErrorMsg('Vui lòng chọn Vai trò trước khi gửi yêu cầu xin vào phòng.');
      return;
    }

    setErrorMsg(null);
    setRequestingAdmission(true);
    try {
      const res = await api.post('/rooms/request-join', {
        roomCode: lobby.roomCode,
        userId: currentUser.id,
        studentName: currentUser.fullName,
        teamId: selectedTeamId,
        role: roleToUse,
      });
      if (res.data?.alreadyAdmitted && res.data?.session) {
        setJoinedSession(res.data.session);
        setActiveSession(res.data.session);
      } else if (res.data?.request) {
        setPendingRequest(res.data.request);
      }
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Không thể gửi yêu cầu xin vào phòng. Vui lòng kiểm tra lại đội và vai trò.');
    } finally {
      setRequestingAdmission(false);
    }
  };

  if (activeSession) {
    return (
      <StudentArenaPage
        data={activeSession}
        onExit={() => {
          setActiveSession(null);
          setLobby(null);
          setJoinedSession(null);
        }}
      />
    );
  }

  const selectedTeam = lobby?.teams?.find((t: any) => t.id === selectedTeamId);
  const isRoomStarted = lobby?.status === 'RUNNING' || lobby?.status === 'PAUSED';
  const isLateJoinMode = Boolean(isRoomStarted && !joinedSession);

  return (
    <div className="min-h-screen bg-[#edf2f7] text-slate-800 font-sans flex flex-col">
      <header className="bg-[#fbfcfd] border-b border-slate-300/80 px-4 sm:px-6 py-3 sm:py-4 sticky top-0 z-40 shadow-xs">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
            <span className="text-lg sm:text-xl font-black bg-gradient-to-r from-cyan-600 to-blue-600 bg-clip-text text-transparent">
              LOGISIM ARENA
            </span>
            <span className="text-[10px] sm:text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-cyan-100 border border-cyan-200 text-cyan-800">
              🎓 CỔNG SINH VIÊN
            </span>
          </div>

          <div className="flex items-center gap-3 text-xs">
            <div className="text-right hidden sm:block">
              <div className="font-bold text-slate-800">{currentUser.fullName}</div>
              <div className="text-[10px] text-slate-500 font-medium">
                MSSV: <strong className="text-cyan-700 font-mono">{currentUser.studentCode || 'N/A'}</strong>
              </div>
            </div>
            <button
              onClick={onLogout}
              className="bg-[#f1f5f9] hover:bg-rose-50 text-rose-700 border border-slate-300 hover:border-rose-300 px-3 py-1.5 rounded-xl font-bold transition shadow-xs"
            >
              Đăng Xuất
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto p-4 sm:p-6 flex-1 flex items-center justify-center w-full">
        {!lobby ? (
          <div className="bg-[#fbfcfd] border border-slate-300/80 rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-xl shadow-slate-300/30 relative overflow-hidden">
            <div className="flex items-center gap-3.5 pb-5 border-b border-slate-200 mb-5">
              <div className="w-12 h-12 rounded-2xl bg-cyan-100 border border-cyan-200 flex items-center justify-center text-2xl shadow-xs shrink-0">
                🎓
              </div>
              <div className="min-w-0">
                <span className="text-[10px] font-bold text-cyan-700 uppercase tracking-widest block">
                  THÔNG TIN NGƯỜI HỌC
                </span>
                <h2 className="ui-section-title text-slate-900 truncate">{currentUser.fullName}</h2>
                <div className="text-xs text-slate-500 mt-0.5 font-medium truncate">
                  Mã sinh viên: <span className="text-slate-800 font-mono font-bold">{currentUser.studentCode || currentUser.email}</span>
                </div>
              </div>
            </div>

            <div className="mb-5">
              <h3 className="ui-card-title text-slate-900">Vào Sảnh Chờ Phòng Thi</h3>
              <p className="ui-body text-slate-500 mt-1">
                Nhập mã PIN 6 ký tự do Giảng viên cung cấp để vào sảnh chờ, chọn đội và nhận vai trò.
              </p>
            </div>

            {errorMsg && (
              <div className="mb-4 p-3 bg-rose-50 border border-rose-300 text-rose-800 text-xs rounded-xl font-medium flex items-center gap-2">
                <span>⚠️</span>
                <span>{errorMsg}</span>
              </div>
            )}

            <form onSubmit={handleEnterLobby} className="space-y-4">
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1.5">
                  MÃ PIN PHÒNG (6 KÝ TỰ)
                </label>
                <input
                  type="text"
                  placeholder="VD: LGA711"
                  value={roomCode}
                  onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                  maxLength={6}
                  required
                  className="w-full bg-[#f1f5f9] border border-slate-300 rounded-2xl px-4 py-3.5 text-center text-2xl font-mono font-black tracking-widest text-cyan-700 focus:outline-none focus:ring-2 focus:ring-cyan-500 transition"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-cyan-600 hover:bg-cyan-700 disabled:opacity-50 text-cyan-50 font-black py-3 rounded-xl text-xs transition shadow-md shadow-cyan-600/20 mt-2 tracking-wide"
              >
                {loading ? 'Đang kiểm tra phòng...' : '🚪 VÀO SẢNH CHỜ CHỌN ĐỘI'}
              </button>
            </form>
          </div>
        ) : (
          <div className="bg-[#fbfcfd] border border-slate-300/80 rounded-3xl w-full p-5 sm:p-7 shadow-xl shadow-slate-300/30 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  {isRoomStarted ? (
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-black border flex items-center gap-1.5 ${
                        lobby.status === 'PAUSED'
                          ? 'bg-orange-100 text-orange-800 border-orange-300'
                          : 'bg-indigo-100 text-indigo-800 border-indigo-300'
                      }`}
                    >
                      <span
                        className={`w-2 h-2 rounded-full animate-pulse ${
                          lobby.status === 'PAUSED' ? 'bg-orange-500' : 'bg-indigo-600'
                        }`}
                      ></span>
                      {lobby.status === 'PAUSED'
                        ? 'PHÒNG ĐANG TẠM DỪNG • CHỜ DUYỆT VÀO'
                        : 'PHÒNG ĐANG DIỄN RA • CHỜ DUYỆT VÀO'}
                    </span>
                  ) : (
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-amber-100 text-amber-800 border border-amber-300 flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse"></span>
                      SẢNH CHỜ (LOBBY)
                    </span>
                  )}
                  <span className="text-xs font-mono font-bold text-cyan-700 bg-cyan-50 px-2 py-0.5 rounded border border-cyan-200">
                    PIN: {lobby.roomCode}
                  </span>
                  <span className="text-xs text-slate-500 font-semibold">
                    ⏱️ {lobby.durationMinutes} phút •{' '}
                    {Number(lobby.maxMembersPerTeam) === 1
                      ? '👤 Thi cá nhân (Kiêm cả 3 Khâu)'
                      : `${lobby.maxMembersPerTeam} thành viên/đội`}
                  </span>
                </div>
                <h2 className="ui-page-title text-slate-900 mt-1.5">{lobby.roomName}</h2>
              </div>

              <button
                type="button"
                onClick={() => {
                  setLobby(null);
                  setJoinedSession(null);
                  setPendingRequest(null);
                  setErrorMsg(null);
                }}
                className="text-xs font-bold text-slate-500 hover:text-rose-600 px-3 py-1.5 rounded-xl border border-slate-200 bg-white self-start sm:self-auto"
              >
                ← Đổi phòng khác
              </button>
            </div>

            {errorMsg && (
              <div className="p-3 bg-rose-50 border border-rose-300 text-rose-800 text-xs rounded-xl font-medium flex items-center gap-2">
                <span>⚠️</span>
                <span>{errorMsg}</span>
              </div>
            )}

            {isLateJoinMode && (
              pendingRequest ? (
                <div className="p-4 rounded-2xl bg-indigo-50 border-2 border-indigo-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-black text-indigo-900">
                      🙋 Đã gửi yêu cầu xin vào phòng ({pendingRequest.teamName} •{' '}
                      {ROLE_LABELS[pendingRequest.role]?.label || pendingRequest.role})
                    </div>
                    <div className="text-[11px] text-indigo-700 mt-0.5">
                      Bạn đang ở trong <strong>danh sách chờ duyệt</strong> của Giảng viên. Nếu Giảng viên đồng ý, hệ thống sẽ <strong>tự động chuyển bạn vào phòng thi</strong> ngay lập tức!
                    </div>
                  </div>
                  <span className="text-[11px] font-bold px-3 py-1.5 rounded-xl bg-white text-indigo-700 border border-indigo-200 shrink-0 animate-pulse">
                    ⏳ Chờ Giảng viên duyệt...
                  </span>
                </div>
              ) : (
                <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-black text-amber-900">
                      🔔 Phòng thi đã bắt đầu — Cần Giảng viên phê duyệt để vào phòng
                    </div>
                    <div className="text-[11px] text-amber-800 mt-0.5">
                      Hãy chọn <strong>Đội thi</strong> và <strong>Vai trò</strong> còn trống bên dưới, sau đó bấm nút <strong>Gửi yêu cầu xin vào phòng</strong>.
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={
                      requestingAdmission ||
                      !selectedTeamId ||
                      (Number(lobby.maxMembersPerTeam) > 1 && !selectedRole)
                    }
                    onClick={handleRequestLateJoin}
                    className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white font-black text-xs px-4 py-2.5 rounded-xl shadow-xs transition shrink-0 cursor-pointer"
                  >
                    {requestingAdmission ? 'Đang gửi yêu cầu...' : '✋ Gửi yêu cầu xin vào phòng'}
                  </button>
                </div>
              )
            )}

            {joinedSession && (
              <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-black text-emerald-900">
                    {Number(lobby.maxMembersPerTeam) === 1 ? (
                      <>
                        ✅ Bạn đã sẵn sàng tham gia mô phỏng • Chế độ:{' '}
                        <span className="text-indigo-800">Điều hành toàn diện (Kiêm Khu 1 + Khu 2 + Khu 3)</span>
                      </>
                    ) : (
                      <>
                        ✅ Bạn đã sẵn sàng trong {joinedSession.teamName} • Vai trò:{' '}
                        {ROLE_LABELS[joinedSession.role]?.label || joinedSession.role}
                      </>
                    )}
                  </div>
                  <div className="text-[11px] text-emerald-700 mt-0.5">
                    {isRoomStarted
                      ? 'Phòng thi đã bắt đầu! Bấm nút bên phải để vào giao diện mô phỏng ngay.'
                      : 'Vui lòng giữ nguyên màn hình này. Hệ thống sẽ tự động chuyển bạn vào phòng thi ngay khi Giảng viên bấm Bắt đầu!'}
                  </div>
                </div>
                {isRoomStarted ? (
                  <button
                    type="button"
                    onClick={() => setActiveSession({ ...joinedSession, status: lobby.status })}
                    className="text-xs font-black px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs shrink-0 cursor-pointer"
                  >
                    🚀 Vào Phòng Thi Ngay
                  </button>
                ) : (
                  <span className="text-[11px] font-bold px-3 py-1.5 rounded-xl bg-white text-emerald-700 border border-emerald-200 shrink-0 animate-pulse">
                    ⏳ Đang chờ Giảng viên...
                  </span>
                )}
              </div>
            )}

            {Number(lobby.maxMembersPerTeam) === 1 && (lobby.teams?.length || 0) <= 1 ? (
              <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="text-xs font-black text-slate-800 uppercase tracking-wider">
                    📋 Thông Tin Chế Độ Mô Phỏng Cá Nhân
                  </div>
                  <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-800 border border-indigo-200">
                    1 Sinh viên điều hành toàn bộ kho
                  </span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Phòng thi này được cấu hình cho <strong>1 sinh viên điều hành độc lập toàn bộ chuỗi vận hành Logistics</strong> mà không cần chọn đội hay chia vai trò:
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-[11px]">
                  <div className="p-3 rounded-xl bg-white border border-blue-200">
                    <div className="font-bold text-blue-800">📦 Khu 1: Kệ hàng & SKU</div>
                    <div className="text-slate-500 mt-0.5">Quản lý tồn kho, chỉ định kệ nhập hàng & bổ sung PO.</div>
                  </div>
                  <div className="p-3 rounded-xl bg-white border border-emerald-200">
                    <div className="font-bold text-emerald-800">⚙️ Khu 2: KCS & Đóng gói</div>
                    <div className="text-slate-500 mt-0.5">Xử lý đơn hàng, kiểm định chất lượng KCS & đóng gói.</div>
                  </div>
                  <div className="p-3 rounded-xl bg-white border border-amber-200">
                    <div className="font-bold text-amber-800">🚚 Khu 3: Tập kết & Dock</div>
                    <div className="text-slate-500 mt-0.5">Điều phối xe vận chuyển, kiểm soát chi phí & KPI.</div>
                  </div>
                </div>
              </div>
            ) : (
              <>
                <div>
                  <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2.5">
                    1. Chọn Đội Thi ({lobby.teams?.length || 0} đội)
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {(lobby.teams || []).map((t: any) => {
                      const isSelected = selectedTeamId === t.id;
                      const members = t.members || [];
                      const isFull = members.length >= t.maxMembers;
                      const amInThisTeam = joinedSession?.teamId === t.id;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => {
                            setSelectedTeamId(t.id);
                            if (Number(lobby.maxMembersPerTeam) === 1 && (!isFull || amInThisTeam)) {
                              handleConfirmSlot(t.id, lobby.requiredRoles?.[0] || 'WAREHOUSE_MANAGER');
                            }
                          }}
                          className={`p-3.5 rounded-2xl border text-left transition ${
                            isSelected
                              ? 'bg-cyan-50/70 border-cyan-500 ring-2 ring-cyan-200'
                              : 'bg-white border-slate-200 hover:border-cyan-300'
                          }`}
                        >
                          <div className="flex items-center justify-between mb-2">
                            <span className="font-bold text-xs text-slate-850">{t.name}</span>
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                isFull ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'
                              }`}
                            >
                              {members.length}/{t.maxMembers} {amInThisTeam ? '(Đội của bạn)' : ''}
                            </span>
                          </div>
                          <div className="space-y-1">
                            {members.length === 0 ? (
                              <div className="text-[11px] text-slate-400 italic">Chưa có thành viên</div>
                            ) : (
                              members.map((m: any) => (
                                <div key={m.id || m.userId} className="flex items-center justify-between text-[11px] text-slate-600">
                                  <span className="truncate font-medium">{m.userName}</span>
                                  <span className="text-[10px] font-bold text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded shrink-0">
                                    {Number(lobby.maxMembersPerTeam) === 1
                                      ? '👑 Điều hành toàn kho'
                                      : `${ROLE_LABELS[m.role]?.icon || ''} ${ROLE_LABELS[m.role]?.label || m.role}`}
                                  </span>
                                </div>
                              ))
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {selectedTeam && Number(lobby.maxMembersPerTeam) > 1 && (
                  <div className="pt-3 border-t border-slate-200">
                    <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2.5">
                      2. Chọn Vai Trò Trong {selectedTeam.name} (Không được trùng vai trò)
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      {(lobby.requiredRoles || []).map((r: string) => {
                        const info = ROLE_LABELS[r] || { label: r, icon: '👤', desc: '' };
                        const takenBy = (selectedTeam.members || []).find((m: any) => m.role === r);
                        const isMe = Boolean(takenBy && takenBy.userId === currentUser.id);
                        const isTakenByOther = Boolean(takenBy && !isMe);
                        const isPickedForRequest = Boolean(isLateJoinMode && selectedRole === r && !isTakenByOther);

                        return (
                          <button
                            key={r}
                            type="button"
                            disabled={isTakenByOther || joiningSlot}
                            onClick={() => handleConfirmSlot(selectedTeam.id, r)}
                            className={`p-3 rounded-xl border text-left transition flex items-start gap-2.5 ${
                              isMe
                                ? 'bg-emerald-50 border-emerald-500 ring-2 ring-emerald-200'
                                : isPickedForRequest
                                ? 'bg-indigo-50 border-indigo-500 ring-2 ring-indigo-200'
                                : isTakenByOther
                                ? 'bg-slate-100 border-slate-200 opacity-60 cursor-not-allowed'
                                : 'bg-white border-slate-200 hover:border-cyan-400 hover:bg-cyan-50/40'
                            }`}
                          >
                            <span className="text-lg shrink-0">{info.icon}</span>
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-bold text-slate-850 flex items-center justify-between gap-1">
                                <span className="truncate">{info.label}</span>
                                {isMe && (
                                  <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-emerald-600 text-white shrink-0">
                                    ĐÃ CHỌN
                                  </span>
                                )}
                                {isPickedForRequest && (
                                  <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-indigo-600 text-white shrink-0">
                                    ĐANG CHỌN
                                  </span>
                                )}
                              </div>
                              <div className="text-[10px] text-slate-500 mt-0.5">{info.desc}</div>
                              {isTakenByOther && (
                                <div className="text-[10px] font-bold text-rose-600 mt-1">
                                  🔒 Đã chọn bởi: {takenBy.userName}
                                </div>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </main>
    </div>
  );
};

import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { socket } from '../services/socket';
import { User } from '../types/auth';

interface Props {
  currentUser: User;
  onLogout: () => void;
}

export const TeacherDashboard: React.FC<Props> = ({ currentUser, onLogout }) => {
  const [rooms, setRooms] = useState<any[]>([]);
  const [activeRoom, setActiveRoom] = useState<any | null>(null);

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [roomName, setRoomName] = useState('Đại Chiến Logistics 11.11 - Khóa K17');
  const [teamCount, setTeamCount] = useState(2);
  const [creating, setCreating] = useState(false);

  const [clock, setClock] = useState<{ elapsedSeconds: number; remainingSeconds: number; simMinute: number }>({
    elapsedSeconds: 0,
    remainingSeconds: 3600,
    simMinute: 0,
  });
  const [leaderboard, setLeaderboard] = useState<any[]>([]);

  const fetchRooms = async () => {
    try {
      const res = await api.get('/rooms');
      setRooms(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchRooms();
  }, []);

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await api.post('/rooms', {
        roomName,
        teacherId: currentUser.id,
        teamCount,
      });
      setIsCreateModalOpen(false);
      fetchRooms();
      openRoomControl(res.data);
    } catch (err: any) {
      alert(err.response?.data?.message || 'Lỗi khi tạo phòng');
    } finally {
      setCreating(false);
    }
  };

  const openRoomControl = async (room: any) => {
    try {
      const res = await api.get(`/rooms/${room.id}`);
      setActiveRoom(res.data);
      const lbRes = await api.get(`/rooms/${room.id}/leaderboard`);
      setLeaderboard(lbRes.data);

      socket.emit('join_room', { roomId: room.id });
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    if (!activeRoom) return;

    const onTick = (data: any) => setClock(data);
    const onStatus = (data: any) => {
      setActiveRoom((prev: any) => (prev ? { ...prev, status: data.status } : null));
    };
    const onLb = (data: any) => setLeaderboard(data);

    socket.on('clock_tick', onTick);
    socket.on('room_status_changed', onStatus);
    socket.on('leaderboard_updated', onLb);

    const interval = setInterval(async () => {
      if (activeRoom) {
        const lbRes = await api.get(`/rooms/${activeRoom.id}/leaderboard`);
        setLeaderboard(lbRes.data);
      }
    }, 4000);

    return () => {
      clearInterval(interval);
      socket.off('clock_tick', onTick);
      socket.off('room_status_changed', onStatus);
      socket.off('leaderboard_updated', onLb);
    };
  }, [activeRoom?.id]);

  const handleStart = async () => {
    if (!activeRoom) return;
    await api.post(`/rooms/${activeRoom.id}/start`);
    openRoomControl(activeRoom);
  };

  const handlePause = async () => {
    if (!activeRoom) return;
    await api.post(`/rooms/${activeRoom.id}/pause`);
    openRoomControl(activeRoom);
  };

  const handleFinish = async () => {
    if (!activeRoom) return;
    if (confirm('Bạn có chắc chắn muốn kết thúc buổi mô phỏng và chốt điểm cho tất cả các đội?')) {
      await api.post(`/rooms/${activeRoom.id}/finish`);
      openRoomControl(activeRoom);
      fetchRooms();
    }
  };

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="min-h-screen bg-[#edf2f7] text-slate-800 font-sans">
      <header className="bg-[#fbfcfd] border-b border-slate-300/80 px-6 py-4 sticky top-0 z-40 shadow-xs">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="text-xl font-black bg-gradient-to-r from-emerald-600 to-teal-600 bg-clip-text text-transparent">
              LOGISIM ARENA
            </span>
            <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 border border-emerald-200 text-emerald-800">
              👨‍🏫 CỔNG GIẢNG VIÊN ĐIỀU PHỐI (TEACHER PORTAL)
            </span>
          </div>

          <div className="flex items-center gap-4 text-xs">
            <div className="text-right">
              <div className="font-bold text-slate-800">{currentUser.fullName}</div>
              <div className="text-[10px] text-slate-500 font-medium">{currentUser.email}</div>
            </div>
            <button
              onClick={onLogout}
              className="bg-[#f1f5f9] hover:bg-rose-50 text-rose-700 border border-slate-300 hover:border-rose-300 px-3.5 py-1.5 rounded-xl font-bold transition shadow-xs"
            >
              Đăng Xuất
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto p-6 space-y-6">
        {!activeRoom ? (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
              <div>
                <h1 className="ui-page-title text-slate-900">Quản Lý Phòng Mô Phỏng Thực Chiến</h1>
                <p className="ui-body text-slate-500 mt-1">
                  Tạo phòng mới để cấp mã PIN cho sinh viên tham gia, hoặc mở lại phòng đang vận hành.
                </p>
              </div>

              <button
                onClick={() => setIsCreateModalOpen(true)}
                className="bg-emerald-600 hover:bg-emerald-700 text-emerald-50 font-bold text-xs px-5 py-2.5 rounded-xl shadow-sm transition flex items-center gap-2"
              >
                <span>➕</span>
                <span>Tạo Phòng Mô Phỏng Mới</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {rooms.map((r) => {
                let statusBadge = 'bg-slate-100 text-slate-600 border-slate-300';
                if (r.status === 'RUNNING') statusBadge = 'bg-emerald-50 text-emerald-700 border-emerald-300 font-bold';
                if (r.status === 'WAITING') statusBadge = 'bg-amber-50 text-amber-700 border-amber-300 font-bold';
                if (r.status === 'FINISHED') statusBadge = 'bg-slate-100 text-slate-500 border-slate-300';

                return (
                  <div
                    key={r.id}
                    className="bg-[#fbfcfd] border border-slate-300/80 hover:border-slate-400 rounded-2xl p-5 shadow-sm flex flex-col justify-between transition"
                  >
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${statusBadge}`}>
                          {r.status === 'RUNNING' ? '⚡ ĐANG MÔ PHỎNG' : r.status === 'WAITING' ? '⏳ ĐANG CHỜ SINH VIÊN' : '⏹️ ĐÃ KẾT THÚC'}
                        </span>
                        <span className="text-[11px] text-slate-500 font-medium">
                          {new Date(r.createdAt).toLocaleDateString()}
                        </span>
                      </div>

                      <h3 className="text-base font-bold text-slate-800 mb-1.5">{r.roomName}</h3>

                      <div className="bg-[#f1f5f9] p-3 rounded-xl border border-slate-200 my-3 flex items-center justify-between">
                        <div>
                          <span className="text-[10px] text-slate-500 uppercase font-bold block">MÃ PIN PHÒNG</span>
                          <span className="text-2xl font-mono font-black text-emerald-700 tracking-widest">{r.roomCode}</span>
                        </div>
                        <div className="text-right text-xs">
                          <span className="text-slate-500 block font-medium">Số đội tham gia:</span>
                          <span className="font-bold text-slate-800">{r.teams?.length || 2} Đội</span>
                        </div>
                      </div>
                    </div>

                    <button
                      onClick={() => openRoomControl(r)}
                      className="w-full mt-2 bg-indigo-600 hover:bg-indigo-700 text-indigo-50 font-bold text-xs py-2.5 rounded-xl transition shadow-xs"
                    >
                      Mở Bảng Điều Khiển Live →
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between pb-6 border-b border-slate-200 gap-4">
              <div>
                <button
                  onClick={() => { setActiveRoom(null); fetchRooms(); }}
                  className="text-xs text-indigo-700 hover:text-indigo-800 font-bold mb-2 flex items-center gap-1"
                >
                  ← Quay lại danh sách phòng
                </button>
                <h1 className="ui-page-title text-slate-900">{activeRoom.roomName}</h1>
                <div className="flex items-center gap-3 mt-1 text-xs text-slate-500 font-medium">
                  <span>Trạng thái: <strong className="text-emerald-700">{activeRoom.status}</strong></span>
                  <span>•</span>
                  <span>Kịch bản: <strong>Cao điểm 11.11</strong></span>
                </div>
              </div>

              <div className="bg-[#fbfcfd] border-2 border-emerald-500 rounded-2xl px-6 py-3 text-center shadow-sm">
                <span className="text-[10px] text-slate-500 uppercase font-bold tracking-wider block">Mã PIN Sinh Viên Vào Phòng</span>
                <span className="text-3xl font-mono font-black text-emerald-700 tracking-widest">{activeRoom.roomCode}</span>
              </div>

              <div className="flex items-center gap-2">
                {activeRoom.status === 'WAITING' || activeRoom.status === 'PAUSED' ? (
                  <button
                    onClick={handleStart}
                    className="bg-emerald-600 hover:bg-emerald-700 text-emerald-50 font-bold text-xs px-5 py-2.5 rounded-xl shadow-xs transition"
                  >
                    ▶️ {activeRoom.status === 'PAUSED' ? 'Tiếp Tục (Resume)' : 'Bắt Đầu Trận (Start)'}
                  </button>
                ) : (
                  <button
                    onClick={handlePause}
                    className="bg-amber-600 hover:bg-amber-700 text-amber-50 font-bold text-xs px-5 py-2.5 rounded-xl shadow-xs transition"
                  >
                    ⏸️ Tạm Dừng (Pause)
                  </button>
                )}

                <button
                  onClick={handleFinish}
                  disabled={activeRoom.status === 'FINISHED'}
                  className="bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-rose-50 font-bold text-xs px-4 py-2.5 rounded-xl transition shadow-xs"
                >
                  ⏹️ Kết Thúc & Chốt Điểm
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
              <div className="md:col-span-4 space-y-6">
                <div className="bg-[#fbfcfd] border border-slate-300/80 rounded-2xl p-6 text-center shadow-sm">
                  <span className="text-xs text-slate-500 font-bold uppercase tracking-wider">Đồng Hồ Mô Phỏng (Server Monotonic)</span>
                  <div className="text-5xl font-mono font-black text-slate-850 my-3">
                    {formatTime(clock.remainingSeconds)}
                  </div>
                  <div className="text-xs bg-emerald-100/70 border border-emerald-200 py-1.5 px-3 rounded-lg text-emerald-800 inline-block font-bold">
                    Phút bối cảnh: {clock.simMinute} / 60 phút
                  </div>
                </div>

                <div className="bg-[#fbfcfd] border border-slate-300/80 rounded-2xl p-5 shadow-sm">
                  <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-3">
                    ⏱️ Chuỗi Sự Cố Vận Hành Tự Động
                  </h3>
                  <div className="space-y-2 text-xs">
                    <div className="p-2.5 rounded-xl bg-[#f1f5f9] border border-slate-200">
                      <span className="font-bold text-emerald-700">Phút 15:</span> Sai lệch tồn kho ô R01-C02
                    </div>
                    <div className="p-2.5 rounded-xl bg-[#f1f5f9] border border-slate-200">
                      <span className="font-bold text-emerald-700">Phút 25:</span> Flash Sale (+20 đơn dồn)
                    </div>
                    <div className="p-2.5 rounded-xl bg-[#f1f5f9] border border-slate-200">
                      <span className="font-bold text-emerald-700">Phút 35:</span> Xe máy VH01 hỏng trên đường
                    </div>
                  </div>
                </div>
              </div>

              <div className="md:col-span-8 bg-[#fbfcfd] border border-slate-300/80 rounded-2xl p-6 shadow-sm">
                <div className="flex items-center justify-between pb-4 border-b border-slate-200">
                  <div>
                    <h2 className="ui-section-title text-slate-900">🏆 Bảng Xếp Hạng Năng Lực Trực Tiếp (Leaderboard)</h2>
                    <p className="text-xs text-slate-500 mt-0.5 font-medium">Xếp hạng dựa trên Tổng điểm kết hợp 5 KPI Logistics</p>
                  </div>
                </div>

                <div className="overflow-x-auto mt-4">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#f1f5f9] text-slate-600 uppercase text-[11px] border-b border-slate-200">
                      <tr>
                        <th className="py-3 px-4 font-bold">Hạng</th>
                        <th className="py-3 px-4 font-bold">Đội Chơi</th>
                        <th className="py-3 px-4 font-bold">Điểm Tổng (100)</th>
                        <th className="py-3 px-4 font-bold">Tổng Chi Phí</th>
                        <th className="py-3 px-4 font-bold">Lợi Nhuận Thuần</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200/80 font-medium">
                      {leaderboard.map((team, idx) => (
                        <tr key={team.teamId} className="hover:bg-[#f8fafc]">
                          <td className="py-3 px-4">
                            <span className={`w-6 h-6 rounded-full inline-flex items-center justify-center font-bold text-xs ${idx === 0 ? 'bg-amber-100 text-amber-800 border border-amber-300' : idx === 1 ? 'bg-slate-200 text-slate-800' : 'bg-slate-100 text-slate-600'}`}>
                              {idx + 1}
                            </span>
                          </td>
                          <td className="py-3 px-4 font-bold text-slate-850 text-sm">{team.name}</td>
                          <td className="py-3 px-4 text-emerald-700 font-extrabold text-sm">{team.score}</td>
                          <td className="py-3 px-4 text-slate-600">{Number(team.totalCost).toLocaleString()} đ</td>
                          <td className="py-3 px-4 text-indigo-700 font-bold">{Number(team.profit).toLocaleString()} đ</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {isCreateModalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-[#fbfcfd] border border-slate-300 rounded-3xl max-w-md w-full p-6 shadow-2xl relative">
            <h3 className="text-base font-bold text-slate-800 mb-1">➕ Khởi Tạo Phòng Mô Phỏng Mới</h3>
            <p className="text-xs text-slate-500 mb-4 font-medium">Hệ thống sẽ sinh mã PIN ngẫu nhiên để cung cấp cho sinh viên</p>

            <form onSubmit={handleCreateRoom} className="space-y-4 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Tên Buổi Học / Lớp Thực Hành</label>
                <input
                  type="text"
                  value={roomName}
                  onChange={(e) => setRoomName(e.target.value)}
                  required
                  className="w-full bg-[#f1f5f9] border border-slate-300 rounded-xl px-3 py-2 text-slate-800 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Số Lượng Đội Đối Đầu</label>
                <select
                  value={teamCount}
                  onChange={(e) => setTeamCount(parseInt(e.target.value, 10))}
                  className="w-full bg-[#f1f5f9] border border-slate-300 rounded-xl px-3 py-2 text-slate-800 focus:outline-none focus:ring-1 focus:ring-emerald-500 font-medium"
                >
                  <option value={2}>2 Đội (Đội A vs Đội B)</option>
                  <option value={3}>3 Đội (Đội A, B, C)</option>
                  <option value={4}>4 Đội (Đội A, B, C, D)</option>
                </select>
              </div>

              <div className="bg-[#f1f5f9] p-3 rounded-xl border border-slate-200 text-[11px] text-slate-600 space-y-1">
                <div>🎯 <strong>Kịch bản:</strong> Cao điểm thương mại điện tử 11.11</div>
                <div>⏱️ <strong>Thời lượng:</strong> 60 phút (Tỷ lệ mô phỏng 1:10)</div>
              </div>

              <div className="flex justify-end gap-2 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="bg-[#f1f5f9] hover:bg-slate-200 text-slate-700 font-bold px-4 py-2 rounded-xl transition"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="bg-emerald-600 hover:bg-emerald-700 text-emerald-50 font-bold px-5 py-2 rounded-xl shadow-md transition"
                >
                  {creating ? 'Đang tạo...' : 'Tạo Phòng Ngay'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

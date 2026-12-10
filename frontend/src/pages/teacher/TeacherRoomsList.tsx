import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  PlusCircle,
  Copy,
  Check,
  Play,
  Pause,
  Sliders,
  Trash2,
  Users,
  Clock,
  Coins,
  Search,
  RefreshCw,
  Radio,
  Boxes,
} from 'lucide-react';
import { api } from '../../services/api';
import { Room } from '../../types/simulation';
import { User } from '../../types/auth';

interface Props {
  currentUser: User;
}

export const TeacherRoomsList: React.FC<Props> = ({ currentUser }) => {
  const navigate = useNavigate();
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const fetchRooms = async () => {
    setLoading(true);
    try {
      const res = await api.get('/rooms');
      setRooms(res.data);
    } catch (err) {
      console.error('Lỗi khi tải danh sách phòng:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRooms();
  }, []);

  const copyPin = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  const handleDeleteRoom = async (e: React.MouseEvent, roomId: string, roomName: string) => {
    e.stopPropagation();
    if (!confirm(`Bạn có chắc chắn muốn xóa phòng mô phỏng "${roomName}"? Thao tác này không thể hoàn tác.`)) {
      return;
    }
    try {
      await api.delete(`/rooms/${roomId}`);
      fetchRooms();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Không thể xóa phòng mô phỏng');
    }
  };

  const filteredRooms = rooms.filter((r) => {
    const matchSearch =
      r.roomName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      r.roomCode.toLowerCase().includes(searchTerm.toLowerCase());
    const matchStatus = statusFilter === 'ALL' || r.status === statusFilter;
    return matchSearch && matchStatus;
  });

  const totalRooms = rooms.length;
  const runningRooms = rooms.filter((r) => r.status === 'RUNNING').length;
  const waitingRooms = rooms.filter((r) => r.status === 'WAITING').length;
  const totalTeams = rooms.reduce((acc, r) => acc + (r.teams?.length || 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <h1 className="ui-page-title text-slate-900">Danh sách phòng mô phỏng</h1>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200/90 rounded-2xl p-4 shadow-xs flex items-center justify-between">
          <div>
            <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Tổng số phòng</div>
            <div className="text-2xl font-black text-slate-850 mt-0.5">{totalRooms}</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center text-slate-700">
            <Boxes className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border border-emerald-200/80 rounded-2xl p-4 shadow-xs flex items-center justify-between">
          <div>
            <div className="text-[11px] font-bold text-emerald-600 uppercase tracking-wider">Đang mô phỏng (Live)</div>
            <div className="text-2xl font-black text-emerald-700 mt-0.5">{runningRooms}</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <Radio className="w-5 h-5 animate-pulse" />
          </div>
        </div>

        <div className="bg-white border border-amber-200/80 rounded-2xl p-4 shadow-xs flex items-center justify-between">
          <div>
            <div className="text-[11px] font-bold text-amber-600 uppercase tracking-wider">Đang chờ sinh viên</div>
            <div className="text-2xl font-black text-amber-700 mt-0.5">{waitingRooms}</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
            <Clock className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border border-indigo-200/80 rounded-2xl p-4 shadow-xs flex items-center justify-between">
          <div>
            <div className="text-[11px] font-bold text-indigo-600 uppercase tracking-wider">Tổng số đội thi</div>
            <div className="text-2xl font-black text-indigo-700 mt-0.5">{totalTeams} Đội</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <Users className="w-5 h-5" />
          </div>
        </div>
      </div>

      <div className="bg-white border border-slate-200/90 rounded-2xl p-4 shadow-xs flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-xl w-full md:w-auto">
          {[
            { id: 'ALL', label: 'Tất cả' },
            { id: 'RUNNING', label: '⚡ Đang chạy' },
            { id: 'WAITING', label: '⏳ Đang chờ' },
            { id: 'FINISHED', label: '⏹️ Đã kết thúc' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex-1 md:flex-none ${
                statusFilter === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3 w-full md:w-auto">
          <div className="relative flex-1 md:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Tìm theo tên hoặc mã PIN..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-3 py-1.5 text-xs text-slate-800 placeholder-slate-400 focus:outline-hidden focus:border-emerald-500 focus:bg-white transition"
            />
          </div>

          <button
            onClick={fetchRooms}
            title="Làm mới danh sách"
            className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 transition shrink-0"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>

          <button
            onClick={() => navigate('/teacher/rooms/create')}
            className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs px-4 py-2 rounded-xl shadow-xs transition flex items-center gap-1.5 shrink-0"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Tạo phòng mới</span>
          </button>
        </div>
      </div>

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center text-slate-500 text-xs font-bold">
          <RefreshCw className="w-6 h-6 animate-spin mx-auto text-emerald-600 mb-2" />
          Đang tải danh sách phòng mô phỏng...
        </div>
      ) : filteredRooms.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center text-slate-500">
          <Boxes className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <div className="font-bold text-slate-800 text-sm">Chưa tìm thấy phòng mô phỏng nào</div>
          <div className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
            {searchTerm || statusFilter !== 'ALL'
              ? 'Không có phòng nào khớp với bộ lọc hiện tại. Thử đổi từ khóa hoặc bộ lọc.'
              : 'Hãy nhấn nút "Tạo phòng mới" để cấu hình kho, sản phẩm ban đầu và cấp mã PIN cho sinh viên.'}
          </div>
          <button
            onClick={() => navigate('/teacher/rooms/create')}
            className="mt-4 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs px-5 py-2.5 rounded-xl shadow-xs transition inline-flex items-center gap-2"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Tạo Phòng Mô Phỏng Đầu Tiên</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredRooms.map((r) => {
            const isRunning = r.status === 'RUNNING';
            const isWaiting = r.status === 'WAITING';
            const isPaused = r.status === 'PAUSED';

            return (
              <div
                key={r.id}
                className="bg-white border border-slate-200/90 hover:border-slate-300 rounded-2xl p-5 shadow-xs hover:shadow-sm transition flex flex-col justify-between group"
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <span
                      className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${
                        isRunning
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-300 flex items-center gap-1'
                          : isWaiting
                          ? 'bg-amber-50 text-amber-700 border-amber-300'
                          : isPaused
                          ? 'bg-orange-50 text-orange-700 border-orange-300'
                          : 'bg-slate-100 text-slate-600 border-slate-200'
                      }`}
                    >
                      {isRunning && <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>}
                      {isRunning
                        ? '⚡ ĐANG MÔ PHỎNG'
                        : isWaiting
                        ? '⏳ ĐANG CHỜ SINH VIÊN'
                        : isPaused
                        ? '⏸️ ĐANG TẠM DỪNG'
                        : '⏹️ ĐÃ KẾT THÚC'}
                    </span>
                    <span className="text-[11px] text-slate-400 font-medium">
                      {new Date(r.createdAt).toLocaleDateString('vi-VN')}
                    </span>
                  </div>

                  <h3 className="ui-section-title text-slate-900 group-hover:text-emerald-700 transition mb-2">
                    {r.roomName}
                  </h3>

                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 my-3 flex items-center justify-between">
                    <div>
                      <span className="text-[9px] text-slate-400 font-black uppercase tracking-wider block">
                        MÃ PIN SINH VIÊN VÀO PHÒNG
                      </span>
                      <span className="text-2xl font-mono font-black text-emerald-700 tracking-wider">
                        {r.roomCode}
                      </span>
                    </div>

                    <button
                      onClick={() => copyPin(r.roomCode)}
                      title="Sao chép mã PIN"
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 hover:border-emerald-400 hover:text-emerald-700 text-slate-600 font-bold text-[11px] shadow-2xs transition"
                    >
                      {copiedCode === r.roomCode ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          <span className="text-emerald-600">Đã chép</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Chép mã</span>
                        </>
                      )}
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs py-2 border-t border-b border-slate-100 mb-4">
                    <div className="flex items-center gap-1.5 text-slate-600">
                      <Users className="w-3.5 h-3.5 text-slate-400" />
                      <span>{r.teams?.length || 2} Đội tham gia</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-slate-600">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      <span>{r.durationMinutes || 60} Phút ca đấu</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-slate-600 col-span-2">
                      <Coins className="w-3.5 h-3.5 text-slate-400" />
                      <span>
                        Vốn ban đầu:{' '}
                        <strong className="text-slate-800">
                          {Number(r.teams?.[0]?.budget || 20000000).toLocaleString('vi-VN')} đ
                        </strong>
                      </span>
                    </div>
                  </div>
                </div>

                <div className="space-y-2 pt-2">
                  <button
                    onClick={() => navigate(`/teacher/rooms/${r.id}`)}
                    className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs py-2.5 rounded-xl shadow-xs transition flex items-center justify-center gap-2"
                  >
                    <span>Mở Bảng Điều Khiển Live</span>
                    <span>→</span>
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => navigate(`/teacher/rooms/${r.id}/config`)}
                      className="flex-1 bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 font-bold text-xs py-2 rounded-xl transition flex items-center justify-center gap-1.5"
                    >
                      <Sliders className="w-3.5 h-3.5 text-slate-500" />
                      <span>Cấu hình phòng</span>
                    </button>

                    <button
                      onClick={(e) => handleDeleteRoom(e, r.id, r.roomName)}
                      title="Xóa phòng này"
                      className="p-2 rounded-xl border border-slate-200 hover:bg-rose-50 hover:border-rose-300 text-slate-400 hover:text-rose-600 transition shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};


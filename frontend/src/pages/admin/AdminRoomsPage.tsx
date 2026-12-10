import React, { useEffect, useState } from 'react';
import { Search, RefreshCw, StopCircle, Trash2, Users, Clock } from 'lucide-react';
import { api } from '../../services/api';

interface AdminRoomItem {
  id: string;
  roomCode: string;
  roomName: string;
  status: string;
  durationMinutes: number;
  teacherName?: string;
  teacherEmail?: string;
  teams?: any[];
  createdAt: string;
}

const STATUS_BADGE: Record<string, { label: string; cls: string }> = {
  WAITING: { label: 'Chờ bắt đầu', cls: 'bg-slate-100 text-slate-700 border-slate-200' },
  RUNNING: { label: 'Đang chạy', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  PAUSED: { label: 'Tạm dừng', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  FINISHED: { label: 'Đã kết thúc', cls: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  CANCELLED: { label: 'Đã hủy', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
};

export const AdminRoomsPage: React.FC = () => {
  const [rooms, setRooms] = useState<AdminRoomItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');

  const loadRooms = async () => {
    setLoading(true);
    try {
      const res = await api.get('/admin/rooms');
      setRooms(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRooms();
  }, []);

  const handleForceFinish = async (room: AdminRoomItem) => {
    if (!confirm(`Xác nhận kết thúc khẩn cấp phòng "${room.roomName}" (${room.roomCode})?`)) return;
    try {
      await api.post(`/admin/rooms/${room.id}/force-finish`);
      await loadRooms();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Không thể kết thúc phòng');
    }
  };

  const handleDeleteRoom = async (room: AdminRoomItem) => {
    if (!confirm(`Xác nhận xóa vĩnh viễn phòng "${room.roomName}"?`)) return;
    try {
      await api.delete(`/admin/rooms/${room.id}`);
      await loadRooms();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Không thể xóa phòng');
    }
  };

  const filtered = rooms.filter((r) => {
    if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const hay = `${r.roomName} ${r.roomCode} ${r.teacherName || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="ui-page-title text-slate-900">Giám sát toàn bộ phòng mô phỏng</h1>
          <p className="ui-body text-slate-500 mt-1">
            Theo dõi tất cả phòng thi do các Giảng viên khởi tạo, dừng khẩn cấp hoặc dọn dẹp phòng cũ.
          </p>
        </div>
        <button
          type="button"
          onClick={loadRooms}
          className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Làm mới</span>
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo tên phòng, mã PIN hoặc giảng viên..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs focus:outline-none focus:border-indigo-500 focus:bg-white"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-medium text-slate-700"
        >
          <option value="ALL">Tất cả trạng thái</option>
          <option value="WAITING">Chờ bắt đầu</option>
          <option value="RUNNING">Đang chạy</option>
          <option value="PAUSED">Tạm dừng</option>
          <option value="FINISHED">Đã kết thúc</option>
        </select>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {loading ? (
          <div className="col-span-full bg-white border border-slate-200 rounded-2xl p-10 text-center text-xs text-slate-500">
            Đang tải danh sách phòng...
          </div>
        ) : filtered.length === 0 ? (
          <div className="col-span-full bg-white border border-slate-200 rounded-2xl p-10 text-center text-xs text-slate-500">
            Không có phòng mô phỏng nào phù hợp.
          </div>
        ) : (
          filtered.map((room) => {
            const st = STATUS_BADGE[room.status] || {
              label: room.status,
              cls: 'bg-slate-100 text-slate-700 border-slate-200',
            };
            const canStop = room.status === 'RUNNING' || room.status === 'PAUSED';
            return (
              <div key={room.id} className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2 py-0.5 rounded-md bg-slate-900 text-white font-mono text-[11px] font-semibold">
                        PIN: {room.roomCode}
                      </span>
                      <span className={`px-2 py-0.5 rounded-full border text-[11px] font-semibold ${st.cls}`}>
                        {st.label}
                      </span>
                    </div>
                    <h3 className="ui-card-title text-slate-900 mt-2 truncate">{room.roomName}</h3>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Giảng viên: <span className="font-semibold text-slate-700">{room.teacherName}</span>
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-600 pt-1 border-t border-slate-100">
                  <span className="inline-flex items-center gap-1">
                    <Users className="w-3.5 h-3.5 text-slate-400" />
                    {room.teams?.length || 0} đội thi
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-slate-400" />
                    {room.durationMinutes} phút
                  </span>
                  <span className="ml-auto font-mono text-slate-400">
                    {new Date(room.createdAt).toLocaleDateString('vi-VN')}
                  </span>
                </div>

                <div className="flex items-center justify-end gap-2 pt-1">
                  {canStop && (
                    <button
                      type="button"
                      onClick={() => handleForceFinish(room)}
                      className="px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <StopCircle className="w-3.5 h-3.5" />
                      <span>Dừng phòng</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDeleteRoom(room)}
                    className="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Xóa</span>
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};


import React, { useState } from 'react';
import { api } from '../services/api';

interface Props {
  onEnterAsStudent: (data: { roomId: string; roomCode: string; teamId: string; teamName: string; studentName: string; role: string }) => void;
  onEnterAsTeacher: (roomId: string, roomCode: string) => void;
}

export const LobbyPage: React.FC<Props> = ({ onEnterAsStudent, onEnterAsTeacher }) => {
  const [mode, setMode] = useState<'STUDENT' | 'TEACHER'>('STUDENT');

  const [roomCode, setRoomCode] = useState('');
  const [studentName, setStudentName] = useState('');
  const [role, setRole] = useState('WAREHOUSE_MANAGER');

  const [roomName, setRoomName] = useState('Đại Chiến Logistics 11.11 - Khóa K17');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleStudentJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomCode || !studentName) return;
    setErrorMsg(null);
    setLoading(true);

    try {
      const res = await api.post('/rooms/join', {
        roomCode: roomCode.trim().toUpperCase(),
        studentName: studentName.trim(),
        role,
      });
      onEnterAsStudent(res.data);
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Không thể tham gia phòng');
    } finally {
      setLoading(false);
    }
  };

  const handleTeacherCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);

    try {
      const res = await api.post('/rooms', { roomName, teamCount: 2 });
      onEnterAsTeacher(res.data.id, res.data.roomCode);
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Không thể tạo phòng');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-slate-950">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full p-8 shadow-2xl">
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-indigo-600/20 border border-indigo-500 mb-3 text-3xl">
            📦
          </div>
          <h1 className="ui-page-title text-white">LOGISIM ARENA</h1>
          <p className="text-xs text-slate-400 mt-1">
            Nền tảng Mô phỏng Số Đa Người Chơi & Đánh Giá Năng Lực Logistics
          </p>
        </div>

        <div className="grid grid-cols-2 bg-slate-800/80 p-1 rounded-xl mb-6 border border-slate-700">
          <button
            onClick={() => setMode('STUDENT')}
            className={`py-2 text-xs font-bold rounded-lg transition ${mode === 'STUDENT' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:text-white'}`}
          >
            🎓 Sinh Viên (Vào Chơi)
          </button>
          <button
            onClick={() => setMode('TEACHER')}
            className={`py-2 text-xs font-bold rounded-lg transition ${mode === 'TEACHER' ? 'bg-indigo-600 text-white shadow' : 'text-slate-400 hover:text-white'}`}
          >
            👨‍🏫 Giảng Viên (Tạo Phòng)
          </button>
        </div>

        {errorMsg && (
          <div className="mb-4 p-3 bg-rose-950/80 border border-rose-500 text-rose-200 text-xs rounded-xl font-medium">
            ⚠️ {errorMsg}
          </div>
        )}

        {mode === 'STUDENT' ? (
          <form onSubmit={handleStudentJoin} className="space-y-4">
            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">Mã Phòng (6 Ký Tự)</label>
              <input
                type="text"
                placeholder="VD: LGA711"
                value={roomCode}
                onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                maxLength={6}
                required
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-3 text-center text-lg font-mono font-bold tracking-widest text-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">Họ Và Tên Sinh Viên</label>
              <input
                type="text"
                placeholder="VD: Nguyễn Văn A"
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                required
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">Vai Trò Đảm Nhận Trong Đội</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
              >
                <option value="WAREHOUSE_MANAGER">⚙️ Role 1: Operations Manager (Quản lý vận hành - Khu 2: Xử lý đơn, KCS & Đóng gói)</option>
                <option value="INVENTORY_MANAGER">📦 Role 2: Inventory & Procurement Manager (Tồn kho & Cung ứng - Khu 1: Kệ hàng/SKU)</option>
                <option value="TRANSPORT_DISPATCHER">🚚 Role 3: Logistics & Finance Manager (Logistics & Tài chính - Khu 3: Tập kết & Đội xe)</option>
              </select>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-bold py-3 rounded-xl text-xs transition shadow-lg mt-2"
            >
              {loading ? 'Đang kết nối...' : 'Tham Gia Phòng Mô Phỏng'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleTeacherCreate} className="space-y-4">
            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">Tên Buổi Mô Phỏng / Lớp Học</label>
              <input
                type="text"
                value={roomName}
                onChange={(e) => setRoomName(e.target.value)}
                required
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
            </div>

            <div className="bg-slate-800/50 p-3 rounded-xl border border-slate-800 text-[11px] text-slate-400 space-y-1">
              <div>🎯 <strong>Kịch bản:</strong> Cao điểm thương mại điện tử 11.11</div>
              <div>⏱️ <strong>Thời lượng:</strong> 60 phút (Tỷ lệ mô phỏng 1:10)</div>
              <div>👥 <strong>Cấu hình mặc định:</strong> 2 Đội đối đầu (Đội A vs Đội B)</div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-3 rounded-xl text-xs transition shadow-lg mt-2"
            >
              {loading ? 'Đang khởi tạo...' : 'Tạo Phòng & Mở Bảng Điều Khiển Giảng Viên'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};


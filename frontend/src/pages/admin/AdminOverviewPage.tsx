import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  GraduationCap,
  Briefcase,
  Building2,
  Activity,
  ShieldAlert,
  RefreshCw,
  ArrowRight,
} from 'lucide-react';
import { api } from '../../services/api';
import { AuditLogItem, AuditLogTable } from '../../components/audit/AuditLogTable';

interface SystemStats {
  totalUsers: number;
  adminsCount: number;
  teachersCount: number;
  studentsCount: number;
  activeUsersCount: number;
  totalRooms: number;
  activeRooms: number;
  totalTeams: number;
  totalLogs: number;
  loginCount: number;
  failedLoginCount: number;
  roomActionsCount: number;
}

export const AdminOverviewPage: React.FC = () => {
  const [stats, setStats] = useState<SystemStats | null>(null);
  const [recentLogs, setRecentLogs] = useState<AuditLogItem[]>([]);
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    setLoading(true);
    try {
      const [statsRes, logsRes] = await Promise.all([
        api.get('/admin/stats'),
        api.get('/admin/audit-logs', { params: { page: 1, limit: 8 } }),
      ]);
      setStats(statsRes.data);
      setRecentLogs(logsRes.data?.items || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const kpiCards = [
    { label: 'Tổng tài khoản', value: stats?.totalUsers ?? 0, sub: `${stats?.activeUsersCount ?? 0} đang hoạt động`, icon: Users, color: 'text-indigo-600 bg-indigo-50' },
    { label: 'Giảng viên', value: stats?.teachersCount ?? 0, sub: `${stats?.adminsCount ?? 0} Quản trị viên`, icon: Briefcase, color: 'text-emerald-600 bg-emerald-50' },
    { label: 'Sinh viên', value: stats?.studentsCount ?? 0, sub: `${stats?.totalTeams ?? 0} đội đã tạo`, icon: GraduationCap, color: 'text-cyan-600 bg-cyan-50' },
    { label: 'Phòng mô phỏng', value: stats?.totalRooms ?? 0, sub: `${stats?.activeRooms ?? 0} phòng đang chạy`, icon: Building2, color: 'text-amber-600 bg-amber-50' },
    { label: 'Nhật ký ghi nhận', value: stats?.totalLogs ?? 0, sub: `${stats?.loginCount ?? 0} lượt đăng nhập`, icon: Activity, color: 'text-violet-600 bg-violet-50' },
    { label: 'Đăng nhập lỗi', value: stats?.failedLoginCount ?? 0, sub: `${stats?.roomActionsCount ?? 0} thao tác phòng`, icon: ShieldAlert, color: 'text-rose-600 bg-rose-50' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="ui-page-title text-slate-900">Tổng quan hệ thống</h1>
          <p className="ui-body text-slate-500 mt-1">
            Theo dõi tài khoản, phòng mô phỏng và hoạt động bảo mật toàn hệ thống theo thời gian thực.
          </p>
        </div>
        <button
          type="button"
          onClick={loadData}
          className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Làm mới</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="bg-white border border-slate-200 rounded-2xl p-4 flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-slate-500">{card.label}</div>
                <div className="text-2xl font-semibold text-slate-900 font-mono mt-1">{card.value}</div>
                <div className="text-[11px] text-slate-500 mt-1">{card.sub}</div>
              </div>
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${card.color}`}>
                <Icon className="w-5 h-5" />
              </div>
            </div>
          );
        })}
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="ui-section-title text-slate-900">Hoạt động gần nhất toàn hệ thống</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Tự động ghi nhận đăng nhập, đăng xuất, tạo/sửa phòng thi và thay đổi phân quyền.
            </p>
          </div>
          <Link
            to="/admin/audit-logs"
            className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 inline-flex items-center gap-1"
          >
            <span>Xem toàn bộ nhật ký</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
        <AuditLogTable
          items={recentLogs}
          loading={loading}
          page={1}
          totalPages={1}
          total={recentLogs.length}
          showUserColumn
          onPageChange={() => {}}
        />
      </div>
    </div>
  );
};


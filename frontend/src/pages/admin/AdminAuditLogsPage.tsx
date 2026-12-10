import React, { useEffect, useState } from 'react';
import { Search, RefreshCw } from 'lucide-react';
import { api } from '../../services/api';
import { AuditLogItem, AuditLogTable } from '../../components/audit/AuditLogTable';

export const AdminAuditLogsPage: React.FC = () => {
  const [items, setItems] = useState<AuditLogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [actionFilter, setActionFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  const loadLogs = async (targetPage = page) => {
    setLoading(true);
    try {
      const res = await api.get('/admin/audit-logs', {
        params: {
          role: roleFilter,
          action: actionFilter,
          search: search.trim() || undefined,
          page: targetPage,
          limit: 25,
        },
      });
      setItems(res.data?.items || []);
      setTotal(res.data?.total || 0);
      setTotalPages(res.data?.totalPages || 1);
      setPage(res.data?.page || targetPage);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLogs(1);
  }, [roleFilter, actionFilter]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="ui-page-title text-slate-900">Nhật ký hoạt động &amp; Bảo mật</h1>
          <p className="ui-body text-slate-500 mt-1">
            Theo dõi toàn bộ thao tác theo UserID: đăng nhập, đăng xuất, làm mới token, tạo/sửa cấu hình phòng và phân quyền.
          </p>
        </div>
        <button
          type="button"
          onClick={() => loadLogs(page)}
          className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Làm mới</span>
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') loadLogs(1);
            }}
            placeholder="Tìm theo email, tên người dùng hoặc nội dung..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs focus:outline-none focus:border-indigo-500 focus:bg-white"
          />
        </div>

        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-medium text-slate-700"
        >
          <option value="ALL">Tất cả vai trò</option>
          <option value="ADMIN">ADMIN</option>
          <option value="TEACHER">TEACHER</option>
          <option value="STUDENT">STUDENT</option>
        </select>

        <select
          value={actionFilter}
          onChange={(e) => setActionFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-medium text-slate-700"
        >
          <option value="ALL">Tất cả hành động</option>
          <option value="LOGIN">Đăng nhập</option>
          <option value="LOGOUT">Đăng xuất</option>
          <option value="LOGIN_FAILED">Đăng nhập lỗi</option>
          <option value="TOKEN_REFRESH">Làm mới Token</option>
          <option value="ROOM_CREATE">Tạo phòng</option>
          <option value="ROOM_CONFIG_UPDATE">Cập nhật cấu hình phòng</option>
          <option value="ROOM_START">Bắt đầu phòng</option>
          <option value="ROOM_PAUSE">Tạm dừng phòng</option>
          <option value="ROOM_FINISH">Kết thúc phòng</option>
          <option value="ADMIN_USER_ROLE_CHANGE">Đổi phân quyền</option>
          <option value="ADMIN_USER_STATUS_CHANGE">Khóa / Mở tài khoản</option>
        </select>

        <button
          type="button"
          onClick={() => loadLogs(1)}
          className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer"
        >
          Tìm kiếm
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <AuditLogTable
          items={items}
          loading={loading}
          page={page}
          totalPages={totalPages}
          total={total}
          showUserColumn
          onPageChange={(next) => loadLogs(next)}
        />
      </div>
    </div>
  );
};


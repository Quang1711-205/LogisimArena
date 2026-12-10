import React, { useEffect, useState } from 'react';
import {
  UserPlus,
  Search,
  Lock,
  Unlock,
  KeyRound,
  Trash2,
  ScrollText,
  X,
  RefreshCw,
} from 'lucide-react';
import { api } from '../../services/api';
import { Role, User } from '../../types/auth';
import { AuditLogItem, AuditLogTable } from '../../components/audit/AuditLogTable';

interface Props {
  currentUser: User;
}

export const AdminUsersPage: React.FC<Props> = ({ currentUser }) => {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterRole, setFilterRole] = useState<'ALL' | Role>('ALL');
  const [search, setSearch] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<Role>('TEACHER');
  const [studentCode, setStudentCode] = useState('');
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);

  const [resetTarget, setResetTarget] = useState<User | null>(null);
  const [newPassword, setNewPassword] = useState('');

  const [logTarget, setLogTarget] = useState<User | null>(null);
  const [userLogs, setUserLogs] = useState<AuditLogItem[]>([]);
  const [userLogsLoading, setUserLogsLoading] = useState(false);
  const [userLogsPage, setUserLogsPage] = useState(1);
  const [userLogsTotalPages, setUserLogsTotalPages] = useState(1);
  const [userLogsTotal, setUserLogsTotal] = useState(0);

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const res = await api.get('/admin/users');
      setUsers(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const openUserLogs = async (u: User, page = 1) => {
    setLogTarget(u);
    setUserLogsLoading(true);
    try {
      const res = await api.get(`/admin/users/${u.id}/audit-logs`, {
        params: { page, limit: 15 },
      });
      setUserLogs(res.data?.items || []);
      setUserLogsPage(res.data?.page || page);
      setUserLogsTotalPages(res.data?.totalPages || 1);
      setUserLogsTotal(res.data?.total || 0);
    } catch (err) {
      console.error(err);
    } finally {
      setUserLogsLoading(false);
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setBusy(true);
    try {
      await api.post('/admin/users', {
        email: email.trim(),
        fullName: fullName.trim(),
        password,
        role,
        studentCode: studentCode.trim() || undefined,
      });
      setCreateOpen(false);
      setEmail('');
      setFullName('');
      setPassword('');
      setStudentCode('');
      await fetchUsers();
    } catch (err: any) {
      setFormError(err.response?.data?.message || 'Không thể tạo tài khoản');
    } finally {
      setBusy(false);
    }
  };

  const handleRoleChange = async (userId: string, newRole: Role) => {
    try {
      await api.patch(`/admin/users/${userId}/role`, { role: newRole });
      await fetchUsers();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Không thể đổi vai trò');
    }
  };

  const handleToggleActive = async (u: User) => {
    const nextActive = u.isActive === false;
    try {
      await api.patch(`/admin/users/${u.id}/status`, { isActive: nextActive });
      await fetchUsers();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Không thể thay đổi trạng thái tài khoản');
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    setBusy(true);
    try {
      await api.patch(`/admin/users/${resetTarget.id}/reset-password`, { newPassword });
      setResetTarget(null);
      setNewPassword('');
      alert('Đã đặt lại mật khẩu thành công.');
    } catch (err: any) {
      alert(err.response?.data?.message || 'Lỗi đặt lại mật khẩu');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteUser = async (u: User) => {
    if (!confirm(`Xác nhận xóa tài khoản "${u.fullName}" (${u.email})?`)) return;
    try {
      await api.delete(`/admin/users/${u.id}`);
      await fetchUsers();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Không thể xóa tài khoản');
    }
  };

  const filtered = users.filter((u) => {
    if (filterRole !== 'ALL' && u.role !== filterRole) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const hay = `${u.fullName} ${u.email} ${u.studentCode || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="ui-page-title text-slate-900">Quản lý tài khoản &amp; Phân quyền</h1>
          <p className="ui-body text-slate-500 mt-1">
            Quản trị tài khoản Admin, Giảng viên và Sinh viên; khóa/mở quyền đăng nhập và tra cứu nhật ký từng UserID.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={fetchUsers}
            className="px-3 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Làm mới</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setFormError('');
              setCreateOpen(true);
            }}
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>Thêm tài khoản</span>
          </button>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo tên, email hoặc mã số..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs focus:outline-none focus:border-indigo-500 focus:bg-white"
          />
        </div>
        <div className="flex items-center bg-slate-100 p-1 rounded-xl overflow-x-auto">
          {(['ALL', 'ADMIN', 'TEACHER', 'STUDENT'] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setFilterRole(r)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer ${
                filterRole === r ? 'bg-white text-indigo-700 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {r === 'ALL' ? 'Tất cả' : r === 'ADMIN' ? 'Admin' : r === 'TEACHER' ? 'Giảng viên' : 'Sinh viên'}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="hidden lg:block overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="py-3 px-4 font-semibold">Người dùng</th>
                <th className="py-3 px-4 font-semibold">Mã số</th>
                <th className="py-3 px-4 font-semibold">Vai trò</th>
                <th className="py-3 px-4 font-semibold">Trạng thái</th>
                <th className="py-3 px-4 font-semibold">Ngày tạo</th>
                <th className="py-3 px-4 font-semibold text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((u) => {
                const isSelf = u.id === currentUser.id;
                const active = u.isActive !== false;
                return (
                  <tr key={u.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900">{u.fullName}</div>
                      <div className="text-[11px] text-slate-500">{u.email}</div>
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-600">{u.studentCode || '—'}</td>
                    <td className="py-3 px-4">
                      {isSelf ? (
                        <span className="px-2.5 py-1 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-700 text-[11px] font-semibold">
                          ADMIN (Bạn)
                        </span>
                      ) : (
                        <select
                          value={u.role}
                          onChange={(e) => handleRoleChange(u.id, e.target.value as Role)}
                          className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 cursor-pointer"
                        >
                          <option value="STUDENT">Sinh viên</option>
                          <option value="TEACHER">Giảng viên</option>
                          <option value="ADMIN">Quản trị viên</option>
                        </select>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                          active
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-rose-50 text-rose-700 border-rose-200'
                        }`}
                      >
                        {active ? 'Hoạt động' : 'Đã khóa'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-500 font-mono text-[11px]">
                      {u.createdAt ? new Date(u.createdAt).toLocaleDateString('vi-VN') : '—'}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => openUserLogs(u, 1)}
                          className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <ScrollText className="w-3.5 h-3.5" />
                          <span>Nhật ký</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setResetTarget(u);
                            setNewPassword('');
                          }}
                          className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-amber-50 text-amber-700 cursor-pointer"
                          title="Đặt lại mật khẩu"
                        >
                          <KeyRound className="w-3.5 h-3.5" />
                        </button>
                        {!isSelf && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleToggleActive(u)}
                              className={`p-1.5 rounded-lg border cursor-pointer ${
                                active
                                  ? 'border-slate-200 bg-white hover:bg-rose-50 text-rose-600'
                                  : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                              }`}
                              title={active ? 'Khóa tài khoản' : 'Mở khóa tài khoản'}
                            >
                              {active ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteUser(u)}
                              className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-rose-50 text-rose-600 cursor-pointer"
                              title="Xóa tài khoản"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="lg:hidden divide-y divide-slate-100">
          {filtered.map((u) => {
            const isSelf = u.id === currentUser.id;
            const active = u.isActive !== false;
            return (
              <div key={u.id} className="p-4 space-y-3 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-900 truncate">{u.fullName}</div>
                    <div className="text-[11px] text-slate-500 truncate">{u.email}</div>
                    <div className="text-[11px] font-mono text-slate-500 mt-0.5">{u.studentCode || '—'}</div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border shrink-0 ${
                      active
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-rose-50 text-rose-700 border-rose-200'
                    }`}
                  >
                    {active ? 'Hoạt động' : 'Đã khóa'}
                  </span>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  {isSelf ? (
                    <span className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 font-semibold text-[11px]">
                      ADMIN (Bạn)
                    </span>
                  ) : (
                    <select
                      value={u.role}
                      onChange={(e) => handleRoleChange(u.id, e.target.value as Role)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700"
                    >
                      <option value="STUDENT">Sinh viên</option>
                      <option value="TEACHER">Giảng viên</option>
                      <option value="ADMIN">Quản trị viên</option>
                    </select>
                  )}
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openUserLogs(u, 1)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-700 font-semibold text-[11px] inline-flex items-center gap-1"
                    >
                      <ScrollText className="w-3.5 h-3.5" />
                      <span>Nhật ký</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setResetTarget(u);
                        setNewPassword('');
                      }}
                      className="p-1.5 rounded-lg border border-slate-200 text-amber-700"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                    </button>
                    {!isSelf && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleToggleActive(u)}
                          className="p-1.5 rounded-lg border border-slate-200 text-rose-600"
                        >
                          {active ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteUser(u)}
                          className="p-1.5 rounded-lg border border-slate-200 text-rose-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {createOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-md p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="ui-section-title text-slate-900">Tạo tài khoản mới</h2>
              <button type="button" onClick={() => setCreateOpen(false)} className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            {formError && (
              <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                {formError}
              </div>
            )}
            <form onSubmit={handleCreateUser} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Họ và tên</label>
                <input
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Vai trò</label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as Role)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  >
                    <option value="TEACHER">Giảng viên</option>
                    <option value="STUDENT">Sinh viên</option>
                    <option value="ADMIN">Quản trị viên</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Mã số (tuỳ chọn)</label>
                  <input
                    value={studentCode}
                    onChange={(e) => setStudentCode(e.target.value)}
                    placeholder="GV002 / SV2026..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Mật khẩu</label>
                <input
                  type="password"
                  required
                  minLength={4}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 font-semibold cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold cursor-pointer disabled:opacity-50"
                >
                  {busy ? 'Đang tạo...' : 'Tạo tài khoản'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {resetTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-sm p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="ui-section-title text-slate-900">Đặt lại mật khẩu</h2>
              <button type="button" onClick={() => setResetTarget(null)} className="p-1 text-slate-400 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600">
              Tài khoản: <span className="font-semibold text-slate-900">{resetTarget.fullName}</span> ({resetTarget.email})
            </p>
            <form onSubmit={handleResetPassword} className="space-y-3 text-xs">
              <input
                type="password"
                required
                minLength={4}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Nhập mật khẩu mới (tối thiểu 4 ký tự)"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-indigo-500"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setResetTarget(null)}
                  className="px-3.5 py-2 rounded-xl border border-slate-200 font-semibold text-slate-600 cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-semibold cursor-pointer"
                >
                  Xác nhận
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {logTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-3 sm:p-6">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-4xl max-h-[88vh] flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
              <div>
                <h2 className="ui-section-title text-slate-900">
                  Nhật ký hoạt động — {logTarget.fullName}
                </h2>
                <p className="text-[11px] text-slate-500">
                  {logTarget.email} · Vai trò: {logTarget.role}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLogTarget(null)}
                className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="overflow-y-auto flex-1">
              <AuditLogTable
                items={userLogs}
                loading={userLogsLoading}
                page={userLogsPage}
                totalPages={userLogsTotalPages}
                total={userLogsTotal}
                showUserColumn={false}
                onPageChange={(next) => openUserLogs(logTarget, next)}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};


import React from 'react';
import { Clock, ShieldCheck, ChevronLeft, ChevronRight } from 'lucide-react';

export interface AuditLogItem {
  id: string;
  userId?: string | null;
  userEmail?: string | null;
  userName?: string | null;
  userRole?: string | null;
  action: string;
  method?: string | null;
  path?: string | null;
  resourceType?: string | null;
  resourceId?: string | null;
  summary: string;
  ipAddress?: string | null;
  statusCode?: number;
  createdAt: string;
}

interface Props {
  items: AuditLogItem[];
  loading: boolean;
  page: number;
  totalPages: number;
  total: number;
  showUserColumn?: boolean;
  onPageChange: (page: number) => void;
}

const ACTION_META: Record<string, { label: string; cls: string }> = {
  LOGIN: { label: 'Đăng nhập', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  LOGOUT: { label: 'Đăng xuất', cls: 'bg-slate-100 text-slate-700 border-slate-200' },
  TOKEN_REFRESH: { label: 'Làm mới Token', cls: 'bg-sky-50 text-sky-700 border-sky-200' },
  LOGIN_FAILED: { label: 'Đăng nhập lỗi', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
  LOGIN_BLOCKED: { label: 'Bị khóa', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
  REGISTER: { label: 'Đăng ký mới', cls: 'bg-cyan-50 text-cyan-700 border-cyan-200' },
  ROOM_CREATE: { label: 'Tạo phòng', cls: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  ROOM_CONFIG_UPDATE: { label: 'Sửa cấu hình phòng', cls: 'bg-violet-50 text-violet-700 border-violet-200' },
  ROOM_START: { label: 'Bắt đầu phòng', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  ROOM_PAUSE: { label: 'Tạm dừng phòng', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  ROOM_FINISH: { label: 'Kết thúc phòng', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
  ROOM_DELETE: { label: 'Xóa phòng', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
  INCIDENT_TRIGGER: { label: 'Phát sự cố', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  ADMIN_USER_CREATE: { label: 'Tạo tài khoản', cls: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  ADMIN_USER_ROLE_CHANGE: { label: 'Đổi phân quyền', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  ADMIN_USER_STATUS_CHANGE: { label: 'Khóa/Mở TK', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
  ADMIN_USER_PASSWORD_RESET: { label: 'Đặt lại MK', cls: 'bg-violet-50 text-violet-700 border-violet-200' },
  ADMIN_USER_DELETE: { label: 'Xóa tài khoản', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
  TEAM_SUBMIT_EXAM: { label: 'Nộp bài thi', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
};

const ROLE_BADGE: Record<string, string> = {
  ADMIN: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  TEACHER: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  STUDENT: 'bg-cyan-50 text-cyan-700 border-cyan-200',
};

function formatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}

export const AuditLogTable: React.FC<Props> = ({
  items,
  loading,
  page,
  totalPages,
  total,
  showUserColumn = true,
  onPageChange,
}) => {
  if (loading) {
    return (
      <div className="py-12 text-center text-xs text-slate-500">
        Đang tải nhật ký hoạt động...
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="py-12 text-center text-xs text-slate-500">
        Chưa có bản ghi nhật ký hoạt động nào phù hợp bộ lọc.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 border-y border-slate-200 text-slate-600">
            <tr>
              <th className="py-3 px-4 font-semibold whitespace-nowrap">Thời gian</th>
              {showUserColumn && <th className="py-3 px-4 font-semibold">Tài khoản</th>}
              <th className="py-3 px-4 font-semibold whitespace-nowrap">Hành động</th>
              <th className="py-3 px-4 font-semibold">Nội dung chi tiết</th>
              <th className="py-3 px-4 font-semibold whitespace-nowrap text-right">IP / Mã</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.map((item) => {
              const meta = ACTION_META[item.action] || {
                label: item.action,
                cls: 'bg-slate-100 text-slate-700 border-slate-200',
              };
              const roleCls = ROLE_BADGE[item.userRole || ''] || 'bg-slate-100 text-slate-600 border-slate-200';
              return (
                <tr key={item.id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                    {formatTime(item.createdAt)}
                  </td>
                  {showUserColumn && (
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-800">{item.userName || 'Hệ thống / Khách'}</div>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <span className="text-[11px] text-slate-500">{item.userEmail || '—'}</span>
                        {item.userRole && (
                          <span className={`px-1.5 py-0.2 rounded border text-[9px] font-semibold ${roleCls}`}>
                            {item.userRole}
                          </span>
                        )}
                      </div>
                    </td>
                  )}
                  <td className="py-3 px-4 whitespace-nowrap">
                    <span className={`inline-flex px-2 py-0.5 rounded-md border text-[11px] font-semibold ${meta.cls}`}>
                      {meta.label}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-slate-700 leading-relaxed max-w-md">
                    {item.summary}
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-[11px] text-slate-500 whitespace-nowrap">
                    <div>{item.ipAddress || 'localhost'}</div>
                    <div className={Number(item.statusCode || 200) >= 400 ? 'text-rose-600 font-semibold' : 'text-emerald-600'}>
                      HTTP {item.statusCode || 200}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="md:hidden divide-y divide-slate-100">
        {items.map((item) => {
          const meta = ACTION_META[item.action] || {
            label: item.action,
            cls: 'bg-slate-100 text-slate-700 border-slate-200',
          };
          const roleCls = ROLE_BADGE[item.userRole || ''] || 'bg-slate-100 text-slate-600 border-slate-200';
          return (
            <div key={item.id} className="p-3.5 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className={`inline-flex px-2 py-0.5 rounded-md border text-[11px] font-semibold ${meta.cls}`}>
                  {meta.label}
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 font-mono">
                  <Clock className="w-3 h-3" />
                  {formatTime(item.createdAt)}
                </span>
              </div>
              <p className="text-slate-800 leading-relaxed">{item.summary}</p>
              <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 flex-wrap">
                {showUserColumn ? (
                  <span className="inline-flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-slate-400" />
                    <span className="font-semibold text-slate-700">{item.userName || 'Khách'}</span>
                    {item.userRole && (
                      <span className={`px-1.5 py-0.2 rounded border text-[9px] font-semibold ${roleCls}`}>
                        {item.userRole}
                      </span>
                    )}
                  </span>
                ) : (
                  <span className="font-mono">{item.ipAddress || 'localhost'}</span>
                )}
                <span className="font-mono">HTTP {item.statusCode || 200}</span>
              </div>
            </div>
          );
        })}
      </div>

      <div className="px-4 py-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
        <span>
          Hiển thị <span className="font-semibold text-slate-800">{items.length}</span> /{' '}
          <span className="font-semibold text-slate-800">{total}</span> bản ghi
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>Trước</span>
          </button>
          <span className="px-2.5 py-1 font-mono text-slate-700">
            {page} / {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => onPageChange(page + 1)}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
          >
            <span>Sau</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};


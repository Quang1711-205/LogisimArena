import React from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { ShieldAlert, ArrowLeft } from 'lucide-react';
import { Role, User } from '../../types/auth';
import { getAccessToken, getHomeRouteForRole } from '../../services/authStorage';

interface Props {
  currentUser: User | null;
  allowedRoles: Role[];
  children: React.ReactNode;
}

export const ProtectedRoute: React.FC<Props> = ({
  currentUser,
  allowedRoles,
  children,
}) => {
  const navigate = useNavigate();
  const hasToken = Boolean(getAccessToken());

  if (!currentUser || !hasToken) {
    return <Navigate to="/login" replace />;
  }

  if (!allowedRoles.includes(currentUser.role)) {
    const homeRoute = getHomeRouteForRole(currentUser.role);
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 text-center shadow-sm space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <div className="space-y-1.5">
            <div className="text-xs font-semibold uppercase tracking-wider text-rose-600">
              403 · Không có quyền truy cập
            </div>
            <h1 className="text-lg font-semibold text-slate-900">
              Tài khoản không được phép vào đường dẫn này
            </h1>
            <p className="text-xs text-slate-600 leading-relaxed">
              Phiên đăng nhập hiện tại thuộc vai trò{' '}
              <span className="font-semibold text-slate-800">{currentUser.role}</span>. Hệ thống đã
              chặn truy cập trái phép theo cơ chế xác thực JWT và phân quyền vai trò.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate(homeRoute, { replace: true })}
            className="w-full py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Quay về cổng làm việc của bạn</span>
          </button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};


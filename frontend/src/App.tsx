import React, { useState, useEffect, useCallback } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import { LoginPage } from './pages/LoginPage';
import { StudentPortal } from './pages/StudentPortal';
import { TeacherLayout } from './pages/teacher/TeacherLayout';
import { TeacherRoomsList } from './pages/teacher/TeacherRoomsList';
import { TeacherCreateRoom } from './pages/teacher/TeacherCreateRoom';
import { TeacherRoomLive } from './pages/teacher/TeacherRoomLive';
import { TeacherRoomConfig } from './pages/teacher/TeacherRoomConfig';
import { TeacherScenarios } from './pages/teacher/TeacherScenarios';
import { TeacherProducts } from './pages/teacher/TeacherProducts';
import { TeacherCategories } from './pages/teacher/TeacherCategories';
import { TeacherVehicles } from './pages/teacher/TeacherVehicles';
import { TeacherReports } from './pages/teacher/TeacherReports';
import { TeacherActivityLogs } from './pages/teacher/TeacherActivityLogs';
import { WarehouseManagementPage } from './pages/teacher/WarehouseManagementPage';
import { AdminLayout } from './pages/admin/AdminLayout';
import { AdminOverviewPage } from './pages/admin/AdminOverviewPage';
import { AdminUsersPage } from './pages/admin/AdminUsersPage';
import { AdminRoomsPage } from './pages/admin/AdminRoomsPage';
import { AdminAuditLogsPage } from './pages/admin/AdminAuditLogsPage';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { api } from './services/api';
import {
  AUTH_EXPIRED_EVENT,
  clearAuthSession,
  getAccessToken,
  getHomeRouteForRole,
  getRefreshToken,
  setAuthSession,
} from './services/authStorage';
import { User } from './types/auth';

const AppRoutes: React.FC<{
  currentUser: User | null;
  onLoginSuccess: (user: User, accessToken: string, refreshToken?: string | null) => void;
  onLogout: () => void;
}> = ({ currentUser, onLoginSuccess, onLogout }) => {
  const navigate = useNavigate();

  const handleSuccess = (user: User, accessToken: string, refreshToken?: string | null) => {
    onLoginSuccess(user, accessToken, refreshToken);
    navigate(getHomeRouteForRole(user.role), { replace: true });
  };

  return (
    <Routes>
      <Route
        path="/login"
        element={
          currentUser ? (
            <Navigate to={getHomeRouteForRole(currentUser.role)} replace />
          ) : (
            <LoginPage onLoginSuccess={handleSuccess} />
          )
        }
      />

      <Route
        path="/admin"
        element={
          <ProtectedRoute currentUser={currentUser} allowedRoles={['ADMIN']}>
            <AdminLayout currentUser={currentUser!} onLogout={onLogout} />
          </ProtectedRoute>
        }
      >
        <Route index element={<AdminOverviewPage />} />
        <Route path="users" element={<AdminUsersPage currentUser={currentUser!} />} />
        <Route path="rooms" element={<AdminRoomsPage />} />
        <Route path="audit-logs" element={<AdminAuditLogsPage />} />
      </Route>

      <Route
        path="/teacher"
        element={
          <ProtectedRoute currentUser={currentUser} allowedRoles={['TEACHER']}>
            <TeacherLayout currentUser={currentUser!} onLogout={onLogout} />
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="/teacher/rooms" replace />} />
        <Route path="rooms" element={<TeacherRoomsList currentUser={currentUser!} />} />
        <Route path="rooms/create" element={<TeacherCreateRoom currentUser={currentUser!} />} />
        <Route path="rooms/:roomId" element={<TeacherRoomLive />} />
        <Route path="rooms/:roomId/config" element={<TeacherRoomConfig />} />
        <Route path="categories" element={<TeacherCategories />} />
        <Route path="products" element={<TeacherProducts />} />
        <Route path="vehicles" element={<TeacherVehicles />} />
        <Route path="scenarios" element={<TeacherScenarios currentUser={currentUser!} />} />
        <Route path="reports" element={<TeacherReports />} />
        <Route path="kho" element={<WarehouseManagementPage />} />
        <Route path="activity-logs" element={<TeacherActivityLogs />} />
      </Route>

      <Route
        path="/student/*"
        element={
          <ProtectedRoute currentUser={currentUser} allowedRoles={['STUDENT']}>
            <StudentPortal currentUser={currentUser!} onLogout={onLogout} />
          </ProtectedRoute>
        }
      />

      <Route
        path="/"
        element={<Navigate to={currentUser ? getHomeRouteForRole(currentUser.role) : '/login'} replace />}
      />
      <Route
        path="*"
        element={<Navigate to={currentUser ? getHomeRouteForRole(currentUser.role) : '/login'} replace />}
      />
    </Routes>
  );
};

export const App: React.FC = () => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const verifySession = useCallback(async () => {
    const token = getAccessToken();
    const refreshToken = getRefreshToken();
    if (!token && !refreshToken) {
      clearAuthSession();
      setCurrentUser(null);
      setLoading(false);
      return;
    }

    try {
      const res = await api.get('/auth/me');
      const verifiedUser: User | undefined = res.data?.user;
      if (verifiedUser && verifiedUser.id && verifiedUser.role) {
        setCurrentUser(verifiedUser);
        localStorage.setItem('logisim_user', JSON.stringify(verifiedUser));
      } else {
        clearAuthSession();
        setCurrentUser(null);
      }
    } catch {
      clearAuthSession();
      setCurrentUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    verifySession();
  }, [verifySession]);

  useEffect(() => {
    const handleExpired = () => {
      setCurrentUser(null);
    };
    window.addEventListener(AUTH_EXPIRED_EVENT, handleExpired);
    return () => window.removeEventListener(AUTH_EXPIRED_EVENT, handleExpired);
  }, []);

  const handleLoginSuccess = (user: User, accessToken: string, refreshToken?: string | null) => {
    setAuthSession(user, accessToken, refreshToken);
    setCurrentUser(user);
  };

  const handleLogout = async () => {
    const refreshToken = getRefreshToken();
    try {
      if (getAccessToken()) {
        await api.post('/auth/logout', { refreshToken: refreshToken || undefined });
      }
    } catch {
      void 0;
    } finally {
      clearAuthSession();
      setCurrentUser(null);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#edf2f7] flex items-center justify-center text-slate-600 text-xs font-semibold">
        Đang xác thực phiên đăng nhập LogiSim Arena...
      </div>
    );
  }

  return (
    <BrowserRouter>
      <AppRoutes
        currentUser={currentUser}
        onLoginSuccess={handleLoginSuccess}
        onLogout={handleLogout}
      />
    </BrowserRouter>
  );
};

export default App;

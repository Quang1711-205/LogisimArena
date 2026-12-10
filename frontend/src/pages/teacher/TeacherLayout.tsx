import React, { useState, useEffect } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  PlusCircle,
  Boxes,
  Package,
  Tags,
  Truck,
  BarChart3,
  LogOut,
  ChevronRight,
  ShieldCheck,
  Radio,
  Menu,
  X,
  Warehouse,
  ScrollText,
} from 'lucide-react';
import { User } from '../../types/auth';

export interface TeacherLayoutOutletContext {
  setHeaderActions: (actions: React.ReactNode | null) => void;
}

interface Props {
  currentUser: User;
  onLogout: () => void;
}

export const TeacherLayout: React.FC<Props> = ({ currentUser, onLogout }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [headerActions, setHeaderActions] = useState<React.ReactNode>(null);

  useEffect(() => {
    setSidebarOpen(false);
    setHeaderActions(null);
  }, [location.pathname]);

  const pathParts = location.pathname.split('/').filter(Boolean);
  const isRoomLive = pathParts.length >= 3 && pathParts[1] === 'rooms' && pathParts[2] !== 'create';

  return (
    <div className="min-h-screen bg-[#edf2f7] text-slate-800 flex font-sans">
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px] z-30 lg:hidden"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-[#fbfcfd] border-r border-slate-300/80 flex flex-col justify-between shrink-0 h-screen shadow-md lg:shadow-xs transition-transform duration-200 lg:sticky lg:top-0 lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div>
          <div className="p-5 border-b border-slate-200/80">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-500 flex items-center justify-center text-white font-semibold text-base shadow-sm">
                L
              </div>
              <div>
                <div className="text-[15px] font-semibold tracking-tight text-slate-900 leading-none">
                  LOGISIM ARENA
                </div>
                <div className="text-[11px] font-medium text-emerald-700 tracking-wide uppercase mt-1 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                  Giảng viên điều phối
                </div>
              </div>
            </div>
          </div>

          <nav className="p-3 space-y-1">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 px-3 py-1.5">
              Quản lý mô phỏng
            </div>

            <NavLink
              to="/teacher/rooms"
              className={({ isActive }) =>
                `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[13px] transition ${
                  isActive && !location.pathname.includes('/create')
                    ? 'bg-emerald-600 text-white font-semibold shadow-xs'
                    : 'text-slate-600 font-medium hover:bg-slate-100/80 hover:text-slate-900'
                }`
              }
            >
              <LayoutDashboard className="w-4 h-4" />
              <span>Phòng mô phỏng</span>
            </NavLink>

            <NavLink
              to="/teacher/rooms/create"
              className={({ isActive }) =>
                `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[13px] transition ${
                  isActive
                    ? 'bg-emerald-600 text-white font-semibold shadow-xs'
                    : 'text-slate-600 font-medium hover:bg-slate-100/80 hover:text-slate-900'
                }`
              }
            >
              <PlusCircle className="w-4 h-4" />
              <span>Tạo & Cấu hình phòng</span>
            </NavLink>

            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 px-3 pt-4 pb-1.5">
              Tài nguyên & Dữ liệu
            </div>

            <NavLink
              to="/teacher/categories"
              className={({ isActive }) =>
                `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[13px] transition ${
                  isActive
                    ? 'bg-emerald-600 text-white font-semibold shadow-xs'
                    : 'text-slate-600 font-medium hover:bg-slate-100/80 hover:text-slate-900'
                }`
              }
            >
              <Tags className="w-4 h-4" />
              <span>Quản lý danh mục</span>
            </NavLink>

            <NavLink
              to="/teacher/products"
              className={({ isActive }) =>
                `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[13px] transition ${
                  isActive
                    ? 'bg-emerald-600 text-white font-semibold shadow-xs'
                    : 'text-slate-600 font-medium hover:bg-slate-100/80 hover:text-slate-900'
                }`
              }
            >
              <Package className="w-4 h-4" />
              <span>Quản lý sản phẩm</span>
            </NavLink>

            <NavLink
              to="/teacher/vehicles"
              className={({ isActive }) =>
                `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[13px] transition ${
                  isActive
                    ? 'bg-emerald-600 text-white font-semibold shadow-xs'
                    : 'text-slate-600 font-medium hover:bg-slate-100/80 hover:text-slate-900'
                }`
              }
            >
              <Truck className="w-4 h-4" />
              <span>Quản lý phương tiện</span>
            </NavLink>

            <NavLink
              to="/teacher/scenarios"
              className={({ isActive }) =>
                `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[13px] transition ${
                  isActive
                    ? 'bg-emerald-600 text-white font-semibold shadow-xs'
                    : 'text-slate-600 font-medium hover:bg-slate-100/80 hover:text-slate-900'
                }`
              }
            >
              <Boxes className="w-4 h-4" />
              <span>Thư viện kịch bản & SKU</span>
            </NavLink>

            <NavLink
              to="/teacher/reports"
              className={({ isActive }) =>
                `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[13px] transition ${
                  isActive
                    ? 'bg-emerald-600 text-white font-semibold shadow-xs'
                    : 'text-slate-600 font-medium hover:bg-slate-100/80 hover:text-slate-900'
                }`
              }
            >
              <BarChart3 className="w-4 h-4" />
              <span>Báo cáo & Xếp hạng KPI</span>
            </NavLink>

            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 px-3 pt-4 pb-1.5">
              Phân hệ Quản lý kho
            </div>

            <NavLink
              to="/teacher/kho"
              className={({ isActive }) =>
                `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[13px] transition ${
                  isActive
                    ? 'bg-emerald-600 text-white font-semibold shadow-xs'
                    : 'text-slate-600 font-medium hover:bg-slate-100/80 hover:text-slate-900'
                }`
              }
            >
              <Warehouse className="w-4 h-4" />
              <span>Kho</span>
            </NavLink>

            <NavLink
              to="/teacher/activity-logs"
              className={({ isActive }) =>
                `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[13px] transition ${
                  isActive
                    ? 'bg-emerald-600 text-white font-semibold shadow-xs'
                    : 'text-slate-600 font-medium hover:bg-slate-100/80 hover:text-slate-900'
                }`
              }
            >
              <ScrollText className="w-4 h-4" />
              <span>Nhật ký hoạt động</span>
            </NavLink>
          </nav>
        </div>

        <div className="p-3 border-t border-slate-200/80 bg-slate-50/50">
          <div className="p-2.5 rounded-xl bg-white border border-slate-200 shadow-xs mb-2">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-emerald-100 border border-emerald-300 text-emerald-800 font-bold flex items-center justify-center text-xs">
                GV
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-xs font-bold text-slate-850 truncate">{currentUser.fullName}</div>
                <div className="text-[10px] text-slate-500 truncate">{currentUser.email}</div>
              </div>
            </div>
            <div className="mt-2 pt-2 border-t border-slate-100 flex items-center justify-between text-[10px] text-emerald-700 font-semibold">
              <span className="flex items-center gap-1">
                <ShieldCheck className="w-3 h-3 text-emerald-600" />
                Mã GV: {currentUser.studentCode || 'GV001'}
              </span>
              <span className="px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-200 uppercase text-[9px] font-bold">
                Teacher
              </span>
            </div>
          </div>

          <button
            onClick={onLogout}
            className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50 border border-transparent hover:border-rose-200 transition"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Đăng xuất</span>
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="min-h-16 py-2 bg-[#fbfcfd] border-b border-slate-300/80 px-4 sm:px-6 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 sticky top-0 z-20 shadow-xs">
          <div className="flex items-center gap-2 text-[13px] font-medium text-slate-500 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="lg:hidden p-2 -ml-1 rounded-lg text-slate-600 hover:bg-slate-100 border border-slate-200"
              aria-label="Mở menu điều hướng"
            >
              {sidebarOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
            <span
              onClick={() => navigate('/teacher/rooms')}
              className="hover:text-emerald-700 cursor-pointer font-medium transition hidden sm:inline"
            >
              Cổng Giảng Viên
            </span>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400 hidden sm:inline shrink-0" />
            {location.pathname.includes('/create') ? (
              <span className="text-slate-900 font-semibold truncate">Tạo &amp; Cấu hình phòng mới</span>
            ) : location.pathname.includes('/categories') ? (
              <span className="text-slate-900 font-semibold truncate">Quản lý danh mục</span>
            ) : location.pathname.includes('/products') ? (
              <span className="text-slate-900 font-semibold truncate">Quản lý sản phẩm</span>
            ) : location.pathname.includes('/vehicles') ? (
              <span className="text-slate-900 font-semibold truncate">Quản lý phương tiện</span>
            ) : location.pathname.includes('/scenarios') ? (
              <span className="text-slate-900 font-semibold truncate">Thư viện Kịch bản &amp; Sản phẩm SKU</span>
            ) : location.pathname.includes('/reports') ? (
              <span className="text-slate-900 font-semibold truncate">Báo cáo &amp; Tổng kết KPI</span>
            ) : location.pathname.includes('/activity-logs') ? (
              <span className="text-slate-900 font-semibold truncate">Nhật ký hoạt động tài khoản</span>
            ) : location.pathname.includes('/kho') ? (
              <span className="text-slate-900 font-semibold truncate">Phân hệ Quản lý Kho</span>
            ) : isRoomLive ? (
              <span className="text-emerald-700 font-semibold flex items-center gap-1.5 truncate">
                <Radio className="w-3.5 h-3.5 text-emerald-600 animate-pulse shrink-0" />
                Bảng điều khiển trực tiếp (Live Room)
              </span>
            ) : (
              <span className="text-slate-900 font-semibold truncate">Danh sách phòng mô phỏng</span>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {headerActions ? (
              headerActions
            ) : !location.pathname.includes('/create') ? (
              <button
                onClick={() => navigate('/teacher/rooms/create')}
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-[13px] px-3.5 py-2 rounded-xl shadow-xs transition flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <PlusCircle className="w-4 h-4" />
                <span>Tạo phòng mới</span>
              </button>
            ) : null}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full min-w-0 mx-auto">
          <Outlet context={{ setHeaderActions } satisfies TeacherLayoutOutletContext} />
        </main>
      </div>
    </div>
  );
};


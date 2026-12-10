import React, { useState } from 'react';
import {
  Eye,
  Layers,
  Box,
  Truck,
  BookOpen,
  MapPin,
  ChevronLeft,
  ChevronRight,
  Video,
  PackageCheck,
} from 'lucide-react';

interface Props {
  activePreset: 'all' | 'inbound' | 'rack' | 'belt' | 'out' | 'route';
  onSelectPreset: (preset: 'all' | 'inbound' | 'rack' | 'belt' | 'out' | 'route') => void;
  onOpenManagement: () => void;
  userRole?: string;
  isSoloMode?: boolean;
}

const CAMERA_PRESETS: Array<{
  id: 'all' | 'inbound' | 'rack' | 'belt' | 'out' | 'route';
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'all', label: 'Toàn cảnh', icon: Eye },
  { id: 'inbound', label: 'Bãi nhập', icon: PackageCheck },
  { id: 'rack', label: 'Khu kệ hàng', icon: Layers },
  { id: 'belt', label: 'Băng chuyền', icon: Box },
  { id: 'out', label: 'Bãi xuất & Dock', icon: Truck },
  { id: 'route', label: 'Tuyến giao', icon: MapPin },
];

export const CameraViewsBar: React.FC<Props> = ({
  activePreset,
  onSelectPreset,
  onOpenManagement,
}) => {
  const [collapsed, setCollapsed] = useState(false);
  const currentPreset = CAMERA_PRESETS.find((p) => p.id === activePreset) || CAMERA_PRESETS[0];

  return (
    <div className="absolute left-3 right-3 bottom-3 z-30 flex items-center justify-between gap-2 pointer-events-none">
      {collapsed ? (
        <button
          type="button"
          onClick={() => setCollapsed(false)}
          title="Mở thanh chuyển góc nhìn"
          className="pointer-events-auto bg-white hover:bg-slate-50 border border-slate-200 rounded-xl shadow-lg px-3 py-2 flex items-center gap-2 text-xs font-semibold text-slate-800 transition cursor-pointer"
        >
          <Video className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
          <span>{currentPreset.label}</span>
          <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
        </button>
      ) : (
        <div className="pointer-events-auto bg-white border border-slate-200 rounded-2xl shadow-lg p-1 flex items-center gap-1 overflow-x-auto max-w-full">
          {CAMERA_PRESETS.map((preset) => {
            const Icon = preset.icon;
            const active = activePreset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onSelectPreset(preset.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-xl transition flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{preset.label}</span>
              </button>
            );
          })}

          <div className="h-5 w-px bg-slate-200 mx-0.5 shrink-0" />

          <button
            type="button"
            onClick={() => setCollapsed(true)}
            title="Thu gọn góc nhìn"
            className="w-7 h-7 rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-100 flex items-center justify-center transition shrink-0 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
        </div>
      )}

      <button
        type="button"
        onClick={onOpenManagement}
        className="pointer-events-auto px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs rounded-xl shadow-lg transition flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
      >
        <BookOpen className="w-4 h-4" />
        <span className="hidden sm:inline">Sổ quản lý kho</span>
        <span className="sm:hidden">Sổ kho</span>
      </button>
    </div>
  );
};

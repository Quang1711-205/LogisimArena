import React from 'react';
import { Camera, RotateCcw, X } from 'lucide-react';

export type PreviewCameraPreset = 'all' | 'rack' | 'belt' | 'out';

interface PreviewToolbarProps {
  simSpeed: number;
  onChangeSpeed: (spd: number) => void;
  cameraPreset: PreviewCameraPreset;
  onSelectCameraPreset: (preset: PreviewCameraPreset) => void;
  onResetCamera: () => void;
  onClose: () => void;
}

const CAMERA_PRESETS: ReadonlyArray<{ id: PreviewCameraPreset; label: string }> = [
  { id: 'all', label: 'Toàn cảnh (3 Khu)' },
  { id: 'rack', label: 'Khu 1: Kệ SKU (Role 2)' },
  { id: 'belt', label: 'Khu 2: KCS & Đóng gói (Role 1)' },
  { id: 'out', label: 'Khu 3: Tập kết & Dock (Role 3)' },
];

export const PreviewToolbar: React.FC<PreviewToolbarProps> = ({
  simSpeed,
  onChangeSpeed,
  cameraPreset,
  onSelectCameraPreset,
  onResetCamera,
  onClose,
}) => {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div
        className="flex items-center gap-1 bg-white border border-slate-200 rounded-xl p-1"
        title="Tốc độ tua mô phỏng"
      >
        <span className="text-[11px] font-bold text-slate-400 px-1.5">Tốc độ:</span>
        {[1, 2, 4].map((spd) => (
          <button
            key={spd}
            type="button"
            onClick={() => onChangeSpeed(spd)}
            className={`px-2 py-1 rounded-lg text-xs font-extrabold transition cursor-pointer ${
              simSpeed === spd
                ? 'bg-slate-900 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {spd}×
          </button>
        ))}
      </div>

      <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-xl p-1">
        <Camera className="w-3.5 h-3.5 text-slate-400 ml-1.5 mr-0.5" />
        {CAMERA_PRESETS.map((cam) => (
          <button
            key={cam.id}
            type="button"
            onClick={() => onSelectCameraPreset(cam.id)}
            className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
              cameraPreset === cam.id
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {cam.label}
          </button>
        ))}
        <button
          type="button"
          onClick={onResetCamera}
          className="px-2.5 py-1 rounded-lg text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 transition flex items-center gap-1 cursor-pointer ml-0.5"
          title="Cân chỉnh lại góc nhìn thẳng & đưa về chính giữa"
        >
          <RotateCcw className="w-3 h-3" />
          <span>Cân giữa</span>
        </button>
      </div>

      <button
        type="button"
        onClick={onClose}
        className="p-2 rounded-xl bg-slate-100 hover:bg-rose-100 text-slate-600 hover:text-rose-700 transition cursor-pointer"
        title="Đóng xem trước"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
};


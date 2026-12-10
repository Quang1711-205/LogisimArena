import React from 'react';
import { X, Package, Calendar, MapPin, AlertCircle, CheckCircle2 } from 'lucide-react';
import { CargoItemData, RackData } from './Warehouse3DCanvas';

interface Props {
  selectedCargo: CargoItemData | null;
  selectedRack: RackData | null;
  onClose: () => void;
}

export const CargoInfoDrawer: React.FC<Props> = ({ selectedCargo, selectedRack, onClose }) => {
  if (!selectedCargo && !selectedRack) return null;

  return (
    <div className="absolute right-3 bottom-14 z-30 max-w-[320px] w-full bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-4 text-xs text-slate-800 dark:text-slate-100 animate-in fade-in slide-in-from-bottom-2 duration-150">
      <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-1.5 font-bold text-sm text-indigo-700 dark:text-indigo-400">
          <Package className="w-4 h-4 text-emerald-600" />
          <span>{selectedCargo ? 'Chi Tiết Kiện Hàng' : 'Chi Tiết Kệ Kho'}</span>
        </div>
        <button
          onClick={onClose}
          className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg transition"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {selectedCargo ? (
        <div className="space-y-2 mt-3">
          <div>
            <h3 className="font-bold text-sm text-slate-900 dark:text-slate-100">{selectedCargo.name}</h3>
            <span className="font-mono text-xs font-bold text-emerald-700 dark:text-emerald-400">
              {selectedCargo.sku}
            </span>
          </div>

          <div className="flex justify-between items-center text-slate-600 dark:text-slate-300">
            <span>Số lượng</span>
            <strong className="font-bold text-slate-900 dark:text-slate-100 font-mono">
              {selectedCargo.qty} đơn vị / thùng
            </strong>
          </div>

          <div className="flex justify-between items-center text-slate-600 dark:text-slate-300">
            <span>Trạng thái</span>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300">
              {selectedCargo.status}
            </span>
          </div>

          <div className="flex justify-between items-center text-slate-600 dark:text-slate-300">
            <span>Hạn sử dụng</span>
            <span className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1">
              <Calendar className="w-3 h-3 text-slate-400" />
              <span>{new Date(selectedCargo.exp).toLocaleDateString('vi-VN')}</span>
            </span>
          </div>

          <div className="flex justify-between items-center text-slate-600 dark:text-slate-300">
            <span>Vị trí lưu kho</span>
            <span className="font-mono font-bold text-indigo-700 dark:text-indigo-400 flex items-center gap-1">
              <MapPin className="w-3 h-3" />
              <span>
                {selectedCargo.rackCode} - T0{selectedCargo.tier} - 01
              </span>
            </span>
          </div>

          <div className="flex justify-between items-center text-slate-600 dark:text-slate-300">
            <span>Khu vực</span>
            <strong className="font-bold text-slate-900 dark:text-slate-100">
              KHU {selectedCargo.zoneIndex}
            </strong>
          </div>

          {selectedCargo.orderId && (
            <div className="flex justify-between items-center text-slate-600 dark:text-slate-300 pt-1 border-t border-slate-200 dark:border-slate-800">
              <span>Đơn hàng gán</span>
              <span className="font-bold text-amber-700 dark:text-amber-400">
                #{selectedCargo.orderId}
              </span>
            </div>
          )}
        </div>
      ) : selectedRack ? (
        <div className="space-y-2 mt-3">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-sm text-slate-900 dark:text-slate-100">
              Kệ {selectedRack.code} · KHU {selectedRack.zoneIndex}
            </h3>
            <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200">
              {3 - selectedRack.emptyTiers.length} / 3 tầng có hàng
            </span>
          </div>

          <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-1">
              Hàng hóa trên kệ:
            </span>
            {selectedRack.items.length === 0 ? (
              <div className="italic text-slate-400 text-[11px]">Kệ hiện đang trống cả 3 tầng.</div>
            ) : (
              selectedRack.items.map((item, idx) => (
                <div
                  key={idx}
                  className="p-2 mb-1.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200/60 dark:border-slate-800 text-[11px]"
                >
                  <div className="flex items-center justify-between font-bold">
                    <span className="text-indigo-700 dark:text-indigo-400">{item.sku}</span>
                    <span className="text-slate-500">Tầng {item.tier}</span>
                  </div>
                  <div className="text-slate-700 dark:text-slate-300 font-medium truncate mt-0.5">
                    {item.name}
                  </div>
                  <div className="flex items-center justify-between text-slate-500 mt-1">
                    <span>Số lượng: <strong>{item.qty} đv</strong></span>
                    <span>HSD: {new Date(item.exp).toLocaleDateString('vi-VN')}</span>
                  </div>
                </div>
              ))
            )}

            {selectedRack.emptyTiers.length > 0 && (
              <div className="mt-2 text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>
                  Tầng trống: {selectedRack.emptyTiers.map((t) => `T0${t}`).join(', ')}
                </span>
              </div>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
};


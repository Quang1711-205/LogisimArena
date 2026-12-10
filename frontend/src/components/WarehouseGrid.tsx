import React, { useState } from 'react';
import { api } from '../services/api';

interface Location {
  id: string;
  code: string;
  row: number;
  col: number;
  capacity: number;
  currentLoad: number;
  assignedSkuCode: string | null;
}

interface InventoryItem {
  skuCode: string;
  skuName: string;
  category: 'A' | 'B' | 'C';
  actualQty: number;
  systemQty: number;
}

interface Props {
  roomId: string;
  teamId: string;
  userName: string;
  locations: Location[];
  inventory: InventoryItem[];
  onRefresh: () => void;
}

export const WarehouseGrid: React.FC<Props> = ({
  roomId,
  teamId,
  userName,
  locations,
  inventory,
  onRefresh,
}) => {
  const [selectedLocation, setSelectedLocation] = useState<Location | null>(null);
  const [selectedSku, setSelectedSku] = useState<string>('');
  const [notification, setNotification] = useState<{ type: 'success' | 'warn'; msg: string } | null>(null);

  const handleAssign = async () => {
    if (!selectedLocation || !selectedSku) return;

    try {
      const res = await api.post(`/teams/${teamId}/warehouse/assign`, {
        roomId,
        locationId: selectedLocation.id,
        skuCode: selectedSku,
        userName,
      });

      if (res.data.note) {
        setNotification({
          type: res.data.timeImpactSeconds > 0 ? 'warn' : 'success',
          msg: res.data.note,
        });
      }
      setSelectedLocation(null);
      setSelectedSku('');
      onRefresh();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Lỗi khi xếp hàng vào kho');
    }
  };

  return (
    <div className="bg-[#fbfcfd] border border-slate-300/80 rounded-2xl p-5 shadow-xs">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between pb-4 border-b border-slate-200 gap-2">
        <div>
          <h2 className="text-lg font-black text-slate-850 flex items-center gap-2">
            📦 Mặt Bằng Kho 2D (4 Dãy x 5 Ô Kệ)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 font-medium">
            Nguyên tắc ABC: Nhóm A (luân chuyển nhanh) nên đặt tại Hàng 1 (gần Cửa xuất). Đặt tại Hàng 3-4 sẽ bị phạt tăng thời gian picking!
          </p>
        </div>
        <div className="flex items-center gap-2.5 text-xs font-semibold text-slate-600">
          <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-md bg-emerald-200 border border-emerald-400"></span> Nhóm A (Nhanh)</span>
          <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-md bg-amber-200 border border-amber-400"></span> Nhóm B (Vừa)</span>
          <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-md bg-sky-200 border border-sky-400"></span> Nhóm C (Chậm)</span>
          <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-md bg-slate-200 border border-slate-300"></span> Trống</span>
        </div>
      </div>

      {notification && (
        <div className={`my-3 p-3 rounded-xl text-xs font-bold ${notification.type === 'warn' ? 'bg-amber-50 border border-amber-300 text-amber-800' : 'bg-emerald-50 border border-emerald-300 text-emerald-800'}`}>
          {notification.msg}
        </div>
      )}

      <div className="mt-4 mb-2 bg-[#edf2f7] border border-dashed border-slate-300 rounded-xl py-2 text-center text-xs font-bold text-slate-600">
        🚪 CỬA XUẤT HÀNG (DISPATCH & PACKING DOCK) - HÀNG 1 GẦN NHẤT
      </div>

      {locations.length === 0 ? (
        <div className="py-12 text-center text-xs text-slate-500 font-medium bg-[#f8fafc] border border-dashed border-slate-300 rounded-xl my-3">
          <p className="font-bold text-slate-700">Đang chuẩn bị sơ đồ kệ kho...</p>
          <p className="text-[11px] text-slate-400 mt-1">Dữ liệu kệ kho và tồn kho ban đầu đang được nạp vào đội của bạn.</p>
          <button
            onClick={onRefresh}
            className="mt-3 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-lg transition shadow-xs"
          >
            Làm mới dữ liệu kho
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-5 gap-3">
          {locations.map((loc) => {
            const invItem = inventory.find((i) => i.skuCode === loc.assignedSkuCode);
            let badgeColor = 'bg-[#f1f5f9] border-slate-300 text-slate-600';
            if (invItem?.category === 'A') badgeColor = 'bg-emerald-50 border-emerald-300 text-emerald-900';
            if (invItem?.category === 'B') badgeColor = 'bg-amber-50 border-amber-300 text-amber-900';
            if (invItem?.category === 'C') badgeColor = 'bg-sky-50 border-sky-300 text-sky-900';

            const isSelected = selectedLocation?.id === loc.id;

            return (
              <div
                key={loc.id}
                onClick={() => setSelectedLocation(loc)}
                className={`border-2 rounded-xl p-2.5 cursor-pointer transition-all duration-150 flex flex-col justify-between min-h-[95px] relative ${badgeColor} ${isSelected ? 'ring-2 ring-indigo-500 scale-[1.02]' : 'hover:border-slate-400'}`}
              >
                <div className="flex items-center justify-between text-[11px] font-bold">
                  <span>{loc.code}</span>
                  <span className="text-[10px] text-slate-500 font-medium">Hàng {loc.row}</span>
                </div>

                {loc.assignedSkuCode ? (
                  <div className="my-1">
                    <div className="text-xs font-black truncate">{loc.assignedSkuCode}</div>
                    <div className="text-[11px] text-slate-600 truncate font-medium">{invItem?.skuName}</div>
                    <div className="text-[10px] text-slate-500 mt-1 font-semibold">Tồn: <span className="font-bold text-slate-850">{loc.currentLoad}</span>/{loc.capacity}</div>
                  </div>
                ) : (
                  <div className="text-xs text-slate-400 italic py-2 text-center font-medium">Ô kệ trống</div>
                )}

                {invItem && (
                  <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded text-[9px] font-bold bg-[#edf2f7] border border-slate-300 text-slate-700">
                    Nhóm {invItem.category}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      )}

      {selectedLocation && (
        <div className="mt-4 p-4 bg-[#f1f5f9] border border-slate-300 rounded-xl flex flex-col sm:flex-row items-center justify-between gap-3 shadow-xs">
          <div>
            <span className="text-xs font-bold text-slate-800">Đang chọn ô: <span className="text-indigo-700 font-black">{selectedLocation.code}</span> (Hàng {selectedLocation.row})</span>
            <p className="text-[11px] text-slate-500 font-medium">Chọn mã SKU để xếp vào kệ này:</p>
          </div>
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <select
              value={selectedSku}
              onChange={(e) => setSelectedSku(e.target.value)}
              className="bg-[#fbfcfd] border border-slate-300 text-slate-800 text-xs rounded-xl px-3 py-2 flex-1 sm:w-64 focus:outline-none focus:ring-1 focus:ring-indigo-500 font-medium"
            >
              <option value="">-- Chọn mã SKU --</option>
              {inventory.map((i) => (
                <option key={i.skuCode} value={i.skuCode}>
                  [{i.skuCode}] {i.skuName} (Nhóm {i.category} - SL: {i.actualQty})
                </option>
              ))}
            </select>
            <button
              onClick={handleAssign}
              disabled={!selectedSku}
              className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-indigo-50 font-bold text-xs px-4 py-2 rounded-xl transition shadow-xs"
            >
              Lưu Vị Trí
            </button>
            <button
              onClick={() => setSelectedLocation(null)}
              className="bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs px-3 py-2 rounded-xl font-bold transition"
            >
              Hủy
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

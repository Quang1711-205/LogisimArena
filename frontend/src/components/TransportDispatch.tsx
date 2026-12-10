import React, { useState } from 'react';
import { api } from '../services/api';
import { Order } from './OrderFulfillment';

interface Vehicle {
  id: string;
  code: string;
  type: 'MOTORBIKE' | 'VAN';
  maxWeightKg: number;
  maxVolumeL: number;
  costPerKm: number;
  status: 'AVAILABLE' | 'IN_TRANSIT' | 'BROKEN';
}

interface Props {
  roomId: string;
  teamId: string;
  userName: string;
  vehicles: Vehicle[];
  orders: Order[];
  onRefresh: () => void;
}

export const TransportDispatch: React.FC<Props> = ({
  roomId,
  teamId,
  userName,
  vehicles,
  orders,
  onRefresh,
}) => {
  const readyOrders = orders.filter((o) => o.status === 'READY_TO_SHIP');
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>('');
  const [selectedOrderIds, setSelectedOrderIds] = useState<string[]>([]);
  const [dispatchError, setDispatchError] = useState<string | null>(null);

  const selectedVehicle = vehicles.find((v) => v.id === selectedVehicleId);

  let selectedWeight = 0;
  for (const ord of readyOrders.filter((o) => selectedOrderIds.includes(o.id))) {
    for (const it of ord.items) {
      selectedWeight += it.requiredQty * 0.8;
    }
  }

  const isOverweight = selectedVehicle ? selectedWeight > selectedVehicle.maxWeightKg : false;

  const handleToggleOrder = (orderId: string) => {
    if (selectedOrderIds.includes(orderId)) {
      setSelectedOrderIds(selectedOrderIds.filter((id) => id !== orderId));
    } else {
      setSelectedOrderIds([...selectedOrderIds, orderId]);
    }
  };

  const handleDispatch = async () => {
    if (!selectedVehicleId || selectedOrderIds.length === 0) return;
    setDispatchError(null);

    try {
      await api.post(`/teams/${teamId}/transport/dispatch`, {
        roomId,
        vehicleId: selectedVehicleId,
        orderIds: selectedOrderIds,
        userName,
      });

      setSelectedOrderIds([]);
      setSelectedVehicleId('');
      onRefresh();
    } catch (err: any) {
      setDispatchError(err.response?.data?.message || 'Lỗi khi khởi hành chuyến xe');
    }
  };

  return (
    <div className="bg-[#fbfcfd] border border-slate-300/80 rounded-2xl p-5 shadow-xs">
      <div className="flex items-center justify-between pb-4 border-b border-slate-200">
        <div>
          <h2 className="text-lg font-black text-slate-850 flex items-center gap-2">
            🚚 Điều Phối Vận Tải Chặng Cuối (Last-Mile Dispatch)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 font-medium">
            Ghép các đơn đã đóng gói vào chuyến xe. Tuyệt đối không để xe quá tải trọng!
          </p>
        </div>
      </div>

      {dispatchError && (
        <div className="my-3 p-3 bg-rose-50 border border-rose-300 rounded-xl text-rose-800 text-xs font-bold">
          ⚠️ {dispatchError}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 my-4">
        {vehicles.map((v) => {
          const isSelected = selectedVehicleId === v.id;
          return (
            <div
              key={v.id}
              onClick={() => setSelectedVehicleId(v.id)}
              className={`border-2 rounded-2xl p-4 cursor-pointer transition ${isSelected ? 'border-indigo-600 bg-indigo-50/70 ring-2 ring-indigo-300' : 'border-slate-300 bg-[#f8fafc] hover:border-slate-400'}`}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-black text-slate-850">{v.code}</span>
                <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${v.status === 'AVAILABLE' ? 'bg-emerald-100 text-emerald-800 border border-emerald-300' : 'bg-rose-100 text-rose-800 border border-rose-300'}`}>
                  {v.status === 'AVAILABLE' ? 'Sẵn Sàng' : 'Xe Đang Hỏng'}
                </span>
              </div>
              <div className="text-xs text-slate-500 mt-1.5 font-medium">Loại: <span className="text-slate-800 font-bold">{v.type === 'VAN' ? 'Xe Tải Van' : 'Xe Máy'}</span></div>
              <div className="text-xs text-slate-500 font-medium">Tải trọng tối đa: <span className="text-slate-800 font-bold">{v.maxWeightKg} kg</span></div>
              <div className="text-xs text-slate-500 font-medium">Đơn giá: <span className="text-slate-700 font-semibold">{Number(v.costPerKm).toLocaleString()} đ/km</span></div>
            </div>
          );
        })}
      </div>

      <div className="mt-4 bg-[#f1f5f9] border border-slate-300 rounded-2xl p-4">
        <div className="flex items-center justify-between mb-3">
          <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">
            Đơn Hàng Sẵn Sàng Xuất Kho ({readyOrders.length})
          </span>
          {selectedVehicle && (
            <div className="text-xs font-semibold text-slate-600">
              Khối lượng hàng chọn: <span className={`font-bold ${isOverweight ? 'text-rose-700' : 'text-emerald-700'}`}>{selectedWeight.toFixed(1)} kg</span> / {selectedVehicle.maxWeightKg} kg
            </div>
          )}
        </div>

        {readyOrders.length === 0 ? (
          <div className="text-xs text-slate-400 py-6 text-center italic font-medium">
            Chưa có đơn hàng nào hoàn tất đóng gói. Hãy sang tab Fulfillment để Pick & Pack hàng!
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {readyOrders.map((ord) => {
              const isChecked = selectedOrderIds.includes(ord.id);
              return (
                <label
                  key={ord.id}
                  className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer text-xs transition ${isChecked ? 'bg-indigo-50 border-indigo-400' : 'bg-[#fbfcfd] border-slate-300'}`}
                >
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => handleToggleOrder(ord.id)}
                    className="rounded"
                  />
                  <div className="flex-1 truncate">
                    <div className="font-bold text-slate-850 flex items-center justify-between">
                      <span>{ord.code}</span>
                      <span className="text-[10px] text-slate-500 font-medium">{ord.deliveryZone}</span>
                    </div>
                    <div className="text-[10px] text-slate-600 font-semibold mt-0.5">Giá trị: {Number(ord.totalValue).toLocaleString()} đ</div>
                  </div>
                </label>
              );
            })}
          </div>
        )}

        <div className="mt-4 flex items-center justify-end gap-3 pt-3 border-t border-slate-300">
          <button
            onClick={handleDispatch}
            disabled={!selectedVehicleId || selectedOrderIds.length === 0 || isOverweight}
            className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-emerald-50 text-xs font-bold px-5 py-2.5 rounded-xl shadow-xs transition"
          >
            🚀 Khởi Hành Chuyến Xe Giao Hàng
          </button>
        </div>
      </div>
    </div>
  );
};

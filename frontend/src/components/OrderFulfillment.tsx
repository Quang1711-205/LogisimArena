import React, { useState } from 'react';
import { api } from '../services/api';

export interface Order {
  id: string;
  code: string;
  priority: 'NORMAL' | 'URGENT' | 'VIP';
  status: 'NEW' | 'ALLOCATED' | 'PICKING' | 'PICKED' | 'PACKING' | 'READY_TO_SHIP' | 'IN_DELIVERY' | 'DELIVERED';
  releaseSimulationMinute?: number;
  deadlineSimulationMinute: number;
  totalValue: number;
  deliveryZone: string;
  chosenBoxSize?: 'SMALL' | 'MEDIUM' | 'LARGE';
  items: {
    skuCode: string;
    skuName: string;
    requiredQty: number;
  }[];
}

interface Props {
  roomId: string;
  userName: string;
  orders: Order[];
  onRefresh: () => void;
}

export const OrderFulfillment: React.FC<Props> = ({ roomId, userName, orders, onRefresh }) => {
  const [packingOrder, setPackingOrder] = useState<Order | null>(null);
  const [selectedBox, setSelectedBox] = useState<'SMALL' | 'MEDIUM' | 'LARGE'>('MEDIUM');

  const handlePick = async (orderId: string) => {
    try {
      await api.post(`/orders/${orderId}/pick`, { userName, roomId });
      onRefresh();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Lỗi khi lấy hàng');
    }
  };

  const handlePack = async () => {
    if (!packingOrder) return;
    try {
      await api.post(`/orders/${packingOrder.id}/pack`, {
        chosenBoxSize: selectedBox,
        userName,
        roomId,
      });
      setPackingOrder(null);
      onRefresh();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Lỗi khi đóng gói');
    }
  };

  return (
    <div className="bg-[#fbfcfd] border border-slate-300/80 rounded-2xl p-5 shadow-xs">
      <div className="flex items-center justify-between pb-4 border-b border-slate-200">
        <div>
          <h2 className="text-lg font-black text-slate-850 flex items-center gap-2">
            📋 Xử Lý Đơn Hàng & Đóng Gói (Fulfillment)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 font-medium">
            Ưu tiên xử lý đơn VIP/Khẩn cấp trước hạn chót. Chọn cỡ hộp vừa vặn để tối ưu Điểm Xanh.
          </p>
        </div>
        <span className="text-xs bg-[#f1f5f9] border border-slate-300 px-3 py-1 rounded-full text-slate-700 font-bold">
          Tổng đơn: {orders.length}
        </span>
      </div>

      <div className="overflow-x-auto mt-4">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#f1f5f9] text-slate-600 border-b border-slate-200 uppercase font-bold text-[11px]">
            <tr>
              <th className="py-3 px-3">Mã Đơn</th>
              <th className="py-3 px-3">Độ Ưu Tiên</th>
              <th className="py-3 px-3">Hạn Chót</th>
              <th className="py-3 px-3">Khu Vực Giao</th>
              <th className="py-3 px-3">Sản Phẩm</th>
              <th className="py-3 px-3">Trạng Thái</th>
              <th className="py-3 px-3 text-right">Thao Tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200/80">
            {orders.map((ord) => {
              let prioBadge = 'bg-slate-100 text-slate-700 border-slate-300';
              if (ord.priority === 'VIP') prioBadge = 'bg-amber-100 text-amber-800 border-amber-300 font-bold';
              if (ord.priority === 'URGENT') prioBadge = 'bg-rose-100 text-rose-800 border-rose-300 font-bold';

              let statusBadge = 'bg-slate-100 text-slate-600 border-slate-300';
              if (ord.status === 'NEW') statusBadge = 'bg-blue-50 text-blue-700 border-blue-300 font-semibold';
              if (ord.status === 'PICKED') statusBadge = 'bg-amber-50 text-amber-700 border-amber-300 font-semibold';
              if (ord.status === 'READY_TO_SHIP') statusBadge = 'bg-emerald-50 text-emerald-700 border-emerald-300 font-bold';
              if (ord.status === 'DELIVERED') statusBadge = 'bg-slate-100 text-emerald-700 font-bold';

              return (
                <tr key={ord.id} className="hover:bg-[#f8fafc] transition">
                  <td className="py-3 px-3 font-mono font-bold text-slate-850">{ord.code}</td>
                  <td className="py-3 px-3">
                    <span className={`px-2 py-0.5 rounded-md text-[10px] border ${prioBadge}`}>{ord.priority}</span>
                  </td>
                  <td className="py-3 px-3 font-bold text-slate-700">Phút {ord.deadlineSimulationMinute}</td>
                  <td className="py-3 px-3 text-slate-600 font-medium">{ord.deliveryZone}</td>
                  <td className="py-3 px-3 text-slate-700 font-medium">
                    {ord.items.map((i, idx) => (
                      <span key={idx} className="block text-[11px]">
                        • {i.skuCode} ({i.skuName}) x{i.requiredQty}
                      </span>
                    ))}
                  </td>
                  <td className="py-3 px-3">
                    <span className={`px-2 py-0.5 rounded-md text-[10px] border ${statusBadge}`}>{ord.status}</span>
                  </td>
                  <td className="py-3 px-3 text-right">
                    {ord.status === 'NEW' && (
                      <button
                        onClick={() => handlePick(ord.id)}
                        className="bg-indigo-600 hover:bg-indigo-700 text-indigo-50 px-3 py-1.5 rounded-lg text-[11px] font-bold shadow-2xs transition"
                      >
                        Lấy Hàng (Pick)
                      </button>
                    )}
                    {ord.status === 'PICKED' && (
                      <button
                        onClick={() => setPackingOrder(ord)}
                        className="bg-amber-600 hover:bg-amber-700 text-amber-50 px-3 py-1.5 rounded-lg text-[11px] font-bold shadow-2xs transition"
                      >
                        Đóng Gói (Pack)
                      </button>
                    )}
                    {ord.status === 'READY_TO_SHIP' && (
                      <span className="text-[11px] text-emerald-700 font-bold">Sẵn sàng xuất xe</span>
                    )}
                    {ord.status === 'DELIVERED' && (
                      <span className="text-[11px] text-slate-400 font-semibold">Đã giao hoàn tất</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {packingOrder && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-[#fbfcfd] border border-slate-300 rounded-3xl p-6 max-w-md w-full shadow-2xl relative">
            <h3 className="text-base font-bold text-slate-850 mb-1">📦 Đóng Gói Đơn Hàng {packingOrder.code}</h3>
            <p className="text-xs text-slate-500 mb-4 font-medium">
              Chọn kích cỡ hộp carton tiêu chuẩn. Hộp quá to sẽ tốn chi phí và bị trừ điểm Logistics Xanh:
            </p>

            <div className="space-y-2 mb-5">
              {[
                { size: 'SMALL', label: 'Hộp Nhỏ (S) - Phí 3.000đ', desc: 'Dành cho linh kiện điện thoại, tai nghe' },
                { size: 'MEDIUM', label: 'Hộp Vừa (M) - Phí 5.000đ', desc: 'Dành cho bình giữ nhiệt, đồ gia dụng nhỏ' },
                { size: 'LARGE', label: 'Hộp To (L) - Phí 15.000đ', desc: 'Dành cho nồi chiên, chăn ga gối' },
              ].map((b) => (
                <label
                  key={b.size}
                  className={`flex items-start gap-3 p-3 rounded-2xl border cursor-pointer transition ${selectedBox === b.size ? 'border-indigo-500 bg-indigo-50/70' : 'border-slate-200 bg-[#f8fafc] hover:border-slate-300'}`}
                >
                  <input
                    type="radio"
                    name="box"
                    checked={selectedBox === b.size}
                    onChange={() => setSelectedBox(b.size as any)}
                    className="mt-1"
                  />
                  <div>
                    <div className="text-xs font-bold text-slate-800">{b.label}</div>
                    <div className="text-[11px] text-slate-500 font-medium">{b.desc}</div>
                  </div>
                </label>
              ))}
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
              <button
                onClick={() => setPackingOrder(null)}
                className="bg-[#f1f5f9] hover:bg-slate-200 text-slate-700 font-bold text-xs px-4 py-2 rounded-xl transition"
              >
                Hủy
              </button>
              <button
                onClick={handlePack}
                className="bg-indigo-600 hover:bg-indigo-700 text-indigo-50 text-xs font-bold px-4 py-2 rounded-xl shadow-xs transition"
              >
                Xác Nhận Đóng Gói
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

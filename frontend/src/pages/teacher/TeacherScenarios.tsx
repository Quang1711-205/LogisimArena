import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Boxes,
  Truck,
  Warehouse,
  AlertTriangle,
  Coins,
  Sparkles,
  ArrowRight,
  ShieldAlert,
  Clock,
  CheckCircle2,
} from 'lucide-react';
import { PRESET_SCENARIOS } from '../../data/defaultScenarios';
import { api } from '../../services/api';
import { User } from '../../types/auth';

interface Props {
  currentUser: User;
}

export const TeacherScenarios: React.FC<Props> = ({ currentUser }) => {
  const navigate = useNavigate();
  const [selectedScenario, setSelectedScenario] = useState(PRESET_SCENARIOS[0]);
  const [creating, setCreating] = useState(false);

  const handleQuickCreate = async (scenario: typeof PRESET_SCENARIOS[0]) => {
    setCreating(true);
    try {
      const res = await api.post('/rooms', {
        roomName: `${scenario.name} - Khóa K17`,
        teacherId: currentUser.id,
        teamCount: 2,
        durationMinutes: scenario.config.durationMinutes,
        initialBudget: scenario.config.initialBudget,
        configSnapshot: scenario.config,
      });
      navigate(`/teacher/rooms/${res.data.id}`);
    } catch (err: any) {
      alert(err.response?.data?.message || 'Lỗi khi tạo phòng từ kịch bản');
    } finally {
      setCreating(false);
    }
  };

  const totalSKUs = selectedScenario.config.skus.length;
  const totalStockUnits = selectedScenario.config.skus.reduce((sum, s) => sum + s.initialQty, 0);

  return (
    <div className="space-y-6 pb-12">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <h1 className="ui-page-title text-slate-900">Thư Viện Kịch Bản &amp; Sản Phẩm Logistics Chuẩn</h1>
          <p className="ui-body text-slate-500 mt-1">
            Các kịch bản thực chiến được thiết kế sẵn cho sinh viên thực hành: Kho E-commerce, Chuỗi lạnh Dược phẩm, FMCG Siêu thị.
          </p>
        </div>

        <button
          onClick={() => handleQuickCreate(selectedScenario)}
          disabled={creating}
          className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-xs px-5 py-2.5 rounded-xl shadow-xs transition flex items-center gap-2"
        >
          <Sparkles className="w-4 h-4" />
          <span>{creating ? 'Đang khởi tạo...' : 'Tạo Phòng Từ Kịch Bản Này →'}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {PRESET_SCENARIOS.map((item) => {
          const isSelected = selectedScenario.id === item.id;
          return (
            <div
              key={item.id}
              onClick={() => setSelectedScenario(item)}
              className={`p-5 rounded-2xl border cursor-pointer transition flex flex-col justify-between ${
                isSelected
                  ? 'bg-white border-emerald-500 shadow-sm ring-2 ring-emerald-500/20'
                  : 'bg-white hover:border-slate-300 border-slate-200'
              }`}
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                    {item.tag}
                  </span>
                  {isSelected && <span className="text-xs text-emerald-600 font-bold">✓ Đang xem</span>}
                </div>
                <h3 className="ui-card-title text-slate-900 mb-1.5">{item.name}</h3>
                <p className="text-xs text-slate-500 leading-relaxed mb-4">{item.description}</p>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                <span>{item.config.durationMinutes} phút</span>
                <span>•</span>
                <span>{item.config.skus.length} SKU</span>
                <span>•</span>
                <span>{(item.config.initialBudget / 1000000).toFixed(0)}tr vốn</span>
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
            <h3 className="ui-card-title text-slate-900 uppercase tracking-wider flex items-center gap-2">
              <Boxes className="w-4 h-4 text-emerald-600" />
              <span>Danh mục hàng hóa ban đầu ({totalSKUs} SKU • {totalStockUnits.toLocaleString()} món)</span>
            </h3>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                <tr>
                  <th className="py-2.5 px-3">Mã SKU</th>
                  <th className="py-2.5 px-3">Tên sản phẩm</th>
                  <th className="py-2.5 px-3">Đơn giá</th>
                  <th className="py-2.5 px-3">Trọng lượng/Thể tích</th>
                  <th className="py-2.5 px-3 text-center">Tồn ban đầu</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {selectedScenario.config.skus.map((s) => (
                  <tr key={s.skuCode} className="hover:bg-slate-50/80 transition">
                    <td className="py-2.5 px-3 font-mono font-bold text-emerald-700">{s.skuCode}</td>
                    <td className="py-2.5 px-3 font-semibold text-slate-800">{s.skuName}</td>
                    <td className="py-2.5 px-3 font-medium text-slate-700">
                      {s.unitPrice.toLocaleString('vi-VN')} đ
                    </td>
                    <td className="py-2.5 px-3 text-slate-500 text-[11px]">
                      {s.unitWeightKg}kg • {s.unitVolumeL}L
                    </td>
                    <td className="py-2.5 px-3 text-center font-bold text-slate-800">{s.initialQty}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-4 space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-3">
            <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
              <Warehouse className="w-4 h-4 text-slate-400" />
              <span>Quy mô kho bãi</span>
            </h4>
            <div className="space-y-1.5 text-xs text-slate-600">
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span>Số hàng kệ:</span>
                <strong className="text-slate-800">{selectedScenario.config.warehouse.rows} Hàng</strong>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span>Số cột vị trí:</span>
                <strong className="text-slate-800">{selectedScenario.config.warehouse.columns} Cột</strong>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span>Sức chứa mỗi ô:</span>
                <strong className="text-slate-800">
                  {selectedScenario.config.warehouse.locationCapacity} sản phẩm
                </strong>
              </div>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-3">
            <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
              <Truck className="w-4 h-4 text-slate-400" />
              <span>Đội xe cấp ban đầu ({selectedScenario.config.vehicles.length} Xe)</span>
            </h4>
            <div className="space-y-2 text-xs">
              {selectedScenario.config.vehicles.map((v) => (
                <div key={v.code} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex justify-between items-center">
                  <div>
                    <span className="font-mono font-bold text-indigo-700">{v.code}</span>
                    <span className="text-[11px] text-slate-500 block">
                      Tải {v.maxWeightKg}kg • {v.maxVolumeL}L
                    </span>
                  </div>
                  <span className="text-emerald-700 font-bold">{v.costPerKm.toLocaleString()} đ/km</span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-3">
            <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-slate-400" />
              <span>Sự cố vận hành ({selectedScenario.config.incidents.length})</span>
            </h4>
            <div className="space-y-2 text-xs">
              {selectedScenario.config.incidents.map((inc) => (
                <div key={inc.code} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="font-bold text-slate-800">Phút {inc.minute}: {inc.title}</div>
                  <div className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">{inc.description}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};


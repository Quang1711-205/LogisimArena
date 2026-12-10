import React from 'react';

interface ScoreProps {
  score?: {
    orderAccuracy: number;
    onTimeDelivery: number;
    costEfficiency: number;
    completionRate: number;
    inventoryAccuracy: number;
    greenScore: number;
    totalScore: number;
  };
}

export const KpiCards: React.FC<ScoreProps> = ({ score }) => {
  const s = score || {
    orderAccuracy: 98.0,
    onTimeDelivery: 100.0,
    costEfficiency: 100.0,
    completionRate: 0.0,
    inventoryAccuracy: 100.0,
    greenScore: 92.0,
    totalScore: 80.0,
  };

  const kpis = [
    { label: 'Tổng Điểm Năng Lực', value: `${s.totalScore}`, unit: 'điểm', dotColor: 'bg-indigo-600', valColor: 'text-indigo-700', sub: 'Trọng số 100%' },
    { label: 'Độ Chính Xác Đơn', value: `${s.orderAccuracy}%`, unit: '', dotColor: 'bg-emerald-600', valColor: 'text-emerald-700', sub: 'Trọng số 25%' },
    { label: 'Giao Đúng Hạn (SLA)', value: `${s.onTimeDelivery}%`, unit: '', dotColor: 'bg-blue-600', valColor: 'text-blue-700', sub: 'Trọng số 20%' },
    { label: 'Hiệu Quả Chi Phí', value: `${s.costEfficiency}%`, unit: '', dotColor: 'bg-amber-600', valColor: 'text-amber-700', sub: 'Trọng số 20%' },
    { label: 'Tỷ Lệ Hoàn Thành', value: `${s.completionRate}%`, unit: '', dotColor: 'bg-purple-600', valColor: 'text-purple-700', sub: 'Trọng số 15%' },
    { label: 'Chính Xác Tồn Kho', value: `${s.inventoryAccuracy}%`, unit: '', dotColor: 'bg-teal-600', valColor: 'text-teal-700', sub: 'Trọng số 10%' },
    { label: 'Logistics Xanh', value: `${s.greenScore}%`, unit: '', dotColor: 'bg-lime-600', valColor: 'text-lime-700', sub: 'Trọng số 10%' },
  ];

  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 my-4">
      {kpis.map((kpi, idx) => (
        <div key={idx} className="bg-[#fbfcfd] border border-slate-300/80 rounded-2xl p-3.5 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-slate-500 font-bold truncate">{kpi.label}</span>
            <div className={`w-2 h-2 rounded-full ${kpi.dotColor}`}></div>
          </div>
          <div className="my-1.5">
            <span className={`text-xl font-black ${kpi.valColor}`}>{kpi.value}</span>
            <span className="text-xs text-slate-500 ml-1 font-semibold">{kpi.unit}</span>
          </div>
          <span className="text-[10px] text-slate-400 font-bold">{kpi.sub}</span>
        </div>
      ))}
    </div>
  );
};

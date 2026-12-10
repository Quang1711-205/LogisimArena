import React, { useState } from 'react';
import { api } from '../services/api';

export interface Incident {
  id: string;
  code: string;
  title: string;
  description: string;
  triggerSimulationMinute: number;
  status: 'PENDING' | 'ACTIVE' | 'RESOLVED' | 'EXPIRED';
  options: {
    code: string;
    label: string;
    costImpact: number;
    description: string;
  }[];
}

interface Props {
  incident: Incident | null;
  userRole: string;
  userName: string;
  roomId: string;
  onResolved: () => void;
}

export const IncidentModal: React.FC<Props> = ({
  incident,
  userRole,
  userName,
  roomId,
  onResolved,
}) => {
  const [selectedOptionCode, setSelectedOptionCode] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!incident || incident.status !== 'ACTIVE') return null;

  const handleResolve = async () => {
    if (!selectedOptionCode) return;
    setErrorMsg(null);

    try {
      await api.post(`/incidents/${incident.id}/respond`, {
        optionCode: selectedOptionCode,
        userName,
        userRole,
        roomId,
      });
      onResolved();
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Lỗi khi xử lý sự cố');
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
      <div className="bg-[#fbfcfd] border-2 border-rose-500 rounded-3xl p-6 max-w-lg w-full shadow-2xl relative">
        <div className="flex items-center gap-3 mb-3">
          <div className="w-10 h-10 rounded-2xl bg-rose-100 border border-rose-300 flex items-center justify-center text-xl shadow-xs">
            🚨
          </div>
          <div>
            <span className="text-[10px] font-black text-rose-700 uppercase tracking-widest block">
              SỰ CỐ VẬN HÀNH ĐỘT XUẤT (PHÚT {incident.triggerSimulationMinute})
            </span>
            <h3 className="text-base font-black text-slate-850">{incident.title}</h3>
          </div>
        </div>

        <p className="text-xs text-rose-950 font-medium leading-relaxed bg-rose-50 p-3.5 rounded-2xl border border-rose-200 my-3">
          {incident.description}
        </p>

        {errorMsg && (
          <div className="p-2.5 bg-rose-100 border border-rose-400 text-rose-900 text-xs rounded-xl my-2 font-bold">
            ⚠️ {errorMsg}
          </div>
        )}

        <div className="space-y-2.5 my-4">
          <div className="text-xs font-bold text-slate-700">Chọn phương án giải quyết:</div>
          {incident.options.map((opt) => (
            <label
              key={opt.code}
              className={`flex items-start gap-3 p-3.5 rounded-2xl border cursor-pointer transition ${selectedOptionCode === opt.code ? 'border-rose-500 bg-rose-50/70 shadow-2xs' : 'border-slate-300 bg-[#f8fafc] hover:border-slate-400'}`}
            >
              <input
                type="radio"
                name="incidentOpt"
                checked={selectedOptionCode === opt.code}
                onChange={() => setSelectedOptionCode(opt.code)}
                className="mt-1"
              />
              <div className="flex-1">
                <div className="text-xs font-bold text-slate-850 flex items-center justify-between">
                  <span>{opt.label}</span>
                  <span className="text-[11px] text-amber-700 font-black">
                    {opt.costImpact > 0 ? `+${opt.costImpact.toLocaleString()} đ` : '0 đ'}
                  </span>
                </div>
                <div className="text-[11px] text-slate-500 font-medium mt-0.5">{opt.description}</div>
              </div>
            </label>
          ))}
        </div>

        <div className="flex items-center justify-between pt-3 border-t border-slate-200 text-xs">
          <span className="text-slate-500 font-medium">
            Vai trò của bạn: <strong className="text-slate-800">{userRole}</strong>
            {userRole !== 'CEO' && <span className="block text-[10px] text-amber-700 font-bold">* Chi phí &gt; 500k cần Giám đốc (CEO) duyệt</span>}
          </span>
          <button
            onClick={handleResolve}
            disabled={!selectedOptionCode}
            className="bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-rose-50 font-bold px-5 py-2.5 rounded-xl shadow-xs transition"
          >
            Chốt Phương Án
          </button>
        </div>
      </div>
    </div>
  );
};

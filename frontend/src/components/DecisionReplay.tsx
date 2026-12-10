import React, { useState, useEffect } from 'react';
import { api } from '../services/api';

interface DecisionLog {
  id: string;
  userName: string;
  decisionType: string;
  simulationMinute: number;
  beforeData: any;
  commandData: any;
  afterData: any;
  costImpact: number;
  timeImpactSeconds: number;
  scoreImpact: any;
  note: string;
  createdAt: string;
}

interface Props {
  teamId: string;
}

export const DecisionReplay: React.FC<Props> = ({ teamId }) => {
  const [logs, setLogs] = useState<DecisionLog[]>([]);
  const [selectedLog, setSelectedLog] = useState<DecisionLog | null>(null);

  const fetchLogs = async () => {
    try {
      const res = await api.get(`/teams/${teamId}/replay`);
      setLogs(res.data);
      if (res.data.length > 0 && !selectedLog) {
        setSelectedLog(res.data[0]);
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, [teamId]);

  return (
    <div className="bg-[#fbfcfd] border border-slate-300/80 rounded-2xl p-5 shadow-xs">
      <div className="flex items-center justify-between pb-4 border-b border-slate-200">
        <div>
          <h2 className="text-lg font-black text-slate-850 flex items-center gap-2">
            ⏪ Decision Replay (Hộp Đen Phát Lại Chuỗi Quyết Định)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 font-medium">
            Tua lại toàn bộ quá trình ra quyết định theo dòng thời gian để đánh giá điểm ngoặt (Turning Points) và nguyên nhân thành bại.
          </p>
        </div>
        <button
          onClick={fetchLogs}
          className="text-xs bg-[#f1f5f9] hover:bg-slate-200 text-slate-700 px-3.5 py-1.5 rounded-xl border border-slate-300 font-bold transition"
        >
          🔄 Cập nhật Timeline
        </button>
      </div>

      {logs.length === 0 ? (
        <div className="py-12 text-center text-xs text-slate-400 italic font-medium">
          Chưa có quyết định nào được ghi nhận. Các thao tác xếp kho, lấy hàng, giao xe hoặc xử lý sự cố sẽ tự động lưu vào đây.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 mt-4">
          <div className="lg:col-span-5 space-y-2 max-h-[460px] overflow-y-auto pr-2">
            {logs.map((log) => {
              const isSelected = selectedLog?.id === log.id;
              return (
                <div
                  key={log.id}
                  onClick={() => setSelectedLog(log)}
                  className={`p-3.5 rounded-xl border cursor-pointer transition text-xs ${isSelected ? 'border-indigo-500 bg-indigo-50/70 ring-1 ring-indigo-300' : 'border-slate-300 bg-[#f8fafc] hover:border-slate-400'}`}
                >
                  <div className="flex items-center justify-between text-[11px] mb-1">
                    <span className="font-black text-indigo-700">Phút {log.simulationMinute}</span>
                    <span className="text-slate-400 font-medium">{new Date(log.createdAt).toLocaleTimeString()}</span>
                  </div>
                  <div className="font-bold text-slate-850 text-[12px]">{log.decisionType}</div>
                  <div className="text-slate-500 mt-0.5 truncate font-medium">{log.note || 'Không có ghi chú'}</div>
                  <div className="flex items-center justify-between mt-2 pt-1 border-t border-slate-200 text-[10px]">
                    <span className="text-slate-500">Người thực hiện: <strong className="text-slate-800">{log.userName}</strong></span>
                    {log.costImpact > 0 && (
                      <span className="text-rose-700 font-black">Chi phí: +{Number(log.costImpact).toLocaleString()}đ</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="lg:col-span-7 bg-[#f1f5f9] border border-slate-300 rounded-2xl p-5 flex flex-col justify-between">
            {selectedLog ? (
              <div className="space-y-4">
                <div className="border-b border-slate-300 pb-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-indigo-700 uppercase tracking-wider">{selectedLog.decisionType}</span>
                    <span className="text-xs bg-[#fbfcfd] border border-slate-300 px-2.5 py-0.5 rounded-md text-slate-700 font-bold">Thời điểm: Phút {selectedLog.simulationMinute}</span>
                  </div>
                  <h3 className="text-sm font-bold text-slate-850 mt-1">{selectedLog.note}</h3>
                  <div className="text-xs text-slate-500 mt-0.5 font-medium">Tác viên: <strong className="text-slate-800">{selectedLog.userName}</strong></div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="bg-[#fbfcfd] p-3 rounded-xl border border-slate-300">
                    <span className="text-slate-500 text-[11px] font-semibold">Tác động Chi phí</span>
                    <div className="text-base font-black text-amber-700 mt-0.5">
                      {selectedLog.costImpact > 0 ? `+${Number(selectedLog.costImpact).toLocaleString()} đ` : '0 đ'}
                    </div>
                  </div>
                  <div className="bg-[#fbfcfd] p-3 rounded-xl border border-slate-300">
                    <span className="text-slate-500 text-[11px] font-semibold">Tác động Thời gian picking</span>
                    <div className="text-base font-black text-blue-700 mt-0.5">
                      {selectedLog.timeImpactSeconds !== 0 ? `${selectedLog.timeImpactSeconds > 0 ? '+' : ''}${selectedLog.timeImpactSeconds} giây` : '0s'}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <span className="text-[11px] font-bold text-slate-600 block mb-1">Trạng thái Trước (Before State)</span>
                    <pre className="bg-[#eaeff5] p-3 rounded-xl border border-slate-300 text-[10px] text-slate-800 overflow-x-auto max-h-40 font-mono">
                      {JSON.stringify(selectedLog.beforeData, null, 2)}
                    </pre>
                  </div>
                  <div>
                    <span className="text-[11px] font-bold text-slate-600 block mb-1">Trạng thái Sau (After State)</span>
                    <pre className="bg-[#e6f4ea] p-3 rounded-xl border border-emerald-300 text-[10px] text-emerald-900 overflow-x-auto max-h-40 font-mono font-medium">
                      {JSON.stringify(selectedLog.afterData, null, 2)}
                    </pre>
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-center text-xs text-slate-400 py-12 font-medium">Chọn một quyết định bên trái để xem chi tiết đối chiếu.</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

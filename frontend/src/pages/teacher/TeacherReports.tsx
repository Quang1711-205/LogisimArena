import React, { useState, useEffect } from 'react';
import {
  Award,
  CheckCircle,
  Download,
  Users,
  ShieldAlert,
  ChevronDown,
  ChevronUp,
  Bot,
  FileText,
  Sparkles,
  RefreshCw,
  ScrollText,
} from 'lucide-react';
import { api } from '../../services/api';
import { Room } from '../../types/simulation';
import { TeamJudgeDetailModal } from '../../components/teacher/TeamJudgeDetailModal';

export const TeacherReports: React.FC = () => {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [selectedRoomId, setSelectedRoomId] = useState<string>('');
  const [judgeReport, setJudgeReport] = useState<any | null>(null);
  const [selectedTeamId, setSelectedTeamId] = useState<string>('');
  const [expandedRoleIndex, setExpandedRoleIndex] = useState<number | null>(1);
  const [loading, setLoading] = useState(true);
  const [loadingReport, setLoadingReport] = useState(false);
  const [activityModalOpen, setActivityModalOpen] = useState(false);

  useEffect(() => {
    const fetchRooms = async () => {
      try {
        const res = await api.get('/rooms');
        const list: Room[] = res.data || [];
        setRooms(list);
        if (list.length > 0) {
          setSelectedRoomId(list[0].id);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchRooms();
  }, []);

  const fetchJudgeReport = async (rId: string) => {
    if (!rId) return;
    setLoadingReport(true);
    try {
      const res = await api.get(`/rooms/${rId}/judge-report`);
      setJudgeReport(res.data);
      if (res.data?.teams?.length > 0) {
        setSelectedTeamId(res.data.teams[0].teamId);
      } else {
        setSelectedTeamId('');
      }
    } catch (err) {
      console.error('Lỗi tải báo cáo Online Judge:', err);
    } finally {
      setLoadingReport(false);
    }
  };

  useEffect(() => {
    if (selectedRoomId) {
      fetchJudgeReport(selectedRoomId);
    }
  }, [selectedRoomId]);

  const handleExportCsv = () => {
    if (!judgeReport || !Array.isArray(judgeReport.teams)) {
      alert('Chưa có dữ liệu bảng điểm để xuất.');
      return;
    }

    const rows: string[][] = [
      [
        'Phòng thi',
        'Mã PIN',
        'Hạng Đội',
        'Tên Đội',
        'Lợi Nhuận Đội (VND)',
        'OTIF (%)',
        'Điểm Đội (/10)',
        'Sinh Viên',
        'Role Đảm Nhận',
        'Điểm Role (/10)',
        'Bot Tham Chiếu (/10)',
        'Công Thức Tỷ Trọng',
        'Điểm Cá Nhân Cuối (/10)',
        'Trạng Thái Gate',
        'Bằng Chứng (Evidence Trail)',
      ],
    ];

    for (const t of judgeReport.teams) {
      if (Array.isArray(t.memberGrades) && t.memberGrades.length > 0) {
        for (const mg of t.memberGrades) {
          rows.push([
            judgeReport.roomName,
            judgeReport.roomCode,
            String(t.rank),
            t.teamName,
            String(t.profit),
            `${t.onTimeRate}%`,
            String(t.teamScore10),
            mg.userName,
            mg.roleTitle,
            mg.roleScore10 !== null ? String(mg.roleScore10) : 'Chưa đủ dữ liệu (N/A)',
            String(mg.naiveBotBenchmark10),
            mg.formulaText,
            mg.finalGrade10 !== null ? String(mg.finalGrade10) : 'N/A',
            mg.gateTriggered ? `VI PHẠM GATE: ${mg.gateReason}` : 'Đạt chuẩn',
            (mg.evidenceSummary || []).join(' | '),
          ]);
        }
      } else {
        for (const r of t.roles || []) {
          rows.push([
            judgeReport.roomName,
            judgeReport.roomCode,
            String(t.rank),
            t.teamName,
            String(t.profit),
            `${t.onTimeRate}%`,
            String(t.teamScore10),
            '(Chưa có SV nhận Role)',
            r.roleTitle,
            r.finalRoleScore10 !== null ? String(r.finalRoleScore10) : 'Chưa đủ dữ liệu (N/A)',
            String(r.naiveBotScore10),
            `${t.roleWeightPct}% Role + ${t.teamWeightPct}% Đội`,
            r.finalRoleScore10 !== null
              ? String(
                  Math.round(
                    ((r.finalRoleScore10 * t.roleWeightPct + t.teamScore10 * t.teamWeightPct) / 100) * 100
                  ) / 100
                )
              : 'N/A',
            r.gateTriggered ? `VI PHẠM GATE: ${r.gateReason}` : 'Đạt chuẩn',
            (r.evidenceTrail || []).join(' | '),
          ]);
        }
      }
    }

    const csvContent =
      '\uFEFF' +
      rows
        .map((r) =>
          r.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(',')
        )
        .join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `logisim_online_judge_${judgeReport.roomCode || 'report'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const totalFinished = rooms.filter((r) => r.status === 'FINISHED').length;
  const activeTeam =
    judgeReport?.teams?.find((t: any) => t.teamId === selectedTeamId) ||
    judgeReport?.teams?.[0] ||
    null;

  return (
    <div className="space-y-6 pb-12">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-indigo-100 text-indigo-800 border border-indigo-300">
              ONLINE JUDGE 5-ROLE RUBRIC
            </span>
            <span className="text-xs text-slate-400 font-semibold">
              • Chấm tự động theo tỷ lệ chuẩn hóa &amp; tách biệt trách nhiệm từng khâu
            </span>
          </div>
          <h1 className="ui-page-title text-slate-900">
            Hệ Thống Chấm Điểm Online Judge (5 Role Logistics &amp; Cá Nhân)
          </h1>
          <p className="ui-body text-slate-500 mt-1">
            Công thức chuẩn hóa:{' '}
            <code className="px-1.5 py-0.5 rounded bg-slate-100 text-indigo-700 font-mono font-bold">
              Điểm = 100 × (Thực tế − Tệ nhất) / (Tối ưu − Tệ nhất)
            </code>{' '}
            • Không chấm gộp cả đội 10đ • Kèm Bot tham chiếu (~5.5đ) &amp; Bằng chứng từng thao tác (Evidence Trail).
          </p>
        </div>

        <div className="flex items-center gap-2">
          {selectedRoomId && (
            <button
              type="button"
              onClick={() => fetchJudgeReport(selectedRoomId)}
              className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs px-3 py-2 rounded-xl transition flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingReport ? 'animate-spin' : ''}`} />
              <span>Làm mới</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleExportCsv}
            className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs px-4 py-2 rounded-xl shadow-xs transition flex items-center gap-2 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Xuất Bảng Điểm 5 Role (CSV/Excel)</span>
          </button>
        </div>
      </div>

      <div className="bg-gradient-to-r from-indigo-50 via-sky-50 to-emerald-50 border border-indigo-200 rounded-2xl p-4 text-xs space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="font-black text-indigo-950 flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-indigo-600" />
            <span>7 Nguyên Tắc Online Judge Đảm Bảo Không Ai Cũng Mặc Định 10 Điểm:</span>
          </div>
          {judgeReport && (
            <span className="px-2.5 py-0.5 rounded-full bg-white border border-indigo-300 text-indigo-800 font-black text-[11px]">
              Công thức phòng này: {judgeReport.roleWeightPct}% Điểm Role + {judgeReport.teamWeightPct}% Điểm Đội
            </span>
          )}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-[11px] text-slate-700">
          <div className="p-2.5 rounded-xl bg-white/85 border border-indigo-100">
            <strong className="text-indigo-900">1. Ranh giới trách nhiệm &amp; Cộng điểm chéo:</strong> Mỗi role chỉ bị chấm trên quyết định trong khâu của mình. Lỗi lọt qua Role 1 mà Role 4 bắt được tại băng chuyền thì Role 1 bị trừ, Role 4 được cộng thưởng. Role 4 ghi sai bàn giao làm Role 5 điều xe lệch thì lỗi tính cho Role 4.
          </div>
          <div className="p-2.5 rounded-xl bg-white/85 border border-indigo-100">
            <strong className="text-indigo-900">2. Bot tham chiếu &amp; Chia lại trọng số N/A:</strong> Bot ngây thơ (FIFO, xếp kệ ngẫu nhiên, gọi xe ngay) đạt <strong>~5.3–5.6/10đ</strong>; sinh viên làm tốt đạt <strong>7.5–9.0/10đ</strong>; <strong>10/10đ</strong> chỉ dành cho phương án trùng tối ưu. Sinh viên ngồi không ghi <strong>"Chưa đủ dữ liệu (N/A)"</strong>.
          </div>
          <div className="p-2.5 rounded-xl bg-white/85 border border-indigo-100">
            <strong className="text-indigo-900">3. Lỗi nghiêm trọng là Gate (Chốt chặn):</strong> Cho hàng lỗi nặng đi tiếp lên kệ (Role 1), đặt hàng nặng ở tầng kệ cao T03 (Role 2), hoặc xếp hàng vượt tải trọng xe (Role 5) sẽ kích hoạt <strong>Gate</strong> trừ nặng và giới hạn trần điểm.
          </div>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 flex-wrap">
          <label className="text-xs font-black text-slate-700 uppercase">Chọn phòng mô phỏng:</label>
          <select
            value={selectedRoomId}
            onChange={(e) => setSelectedRoomId(e.target.value)}
            className="bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2 text-xs font-bold text-slate-850 min-w-[280px]"
          >
            {rooms.map((r) => (
              <option key={r.id} value={r.id}>
                [{r.roomCode}] {r.roomName} ({r.status} • {r.teams?.length || 0} đội)
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-4 text-xs">
          <div className="px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200">
            <span className="text-slate-500">Tổng số phòng: </span>
            <strong className="text-slate-850">{rooms.length}</strong> ({totalFinished} đã kết thúc)
          </div>
          {judgeReport && (
            <div className="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold">
              Cấu hình: {judgeReport.maxMembersPerTeam} thành viên / đội
            </div>
          )}
        </div>
      </div>

      {loading || loadingReport ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center text-xs font-bold text-slate-500">
          <RefreshCw className="w-6 h-6 animate-spin mx-auto text-indigo-600 mb-2" />
          Đang chạy bộ chấm điểm Online Judge 5 Role &amp; phân tích nhật ký quyết định...
        </div>
      ) : !judgeReport || !activeTeam ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-xs text-slate-500">
          Chưa có dữ liệu đội thi cho phòng này.
        </div>
      ) : (
        <div className="space-y-6">
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {judgeReport.teams.map((t: any) => {
              const isSelected = t.teamId === activeTeam.teamId;
              return (
                <button
                  key={t.teamId}
                  type="button"
                  onClick={() => setSelectedTeamId(t.teamId)}
                  className={`px-4 py-2.5 rounded-2xl border text-xs font-bold transition flex items-center gap-2.5 shrink-0 cursor-pointer ${
                    isSelected
                      ? 'bg-indigo-600 border-indigo-700 text-white shadow-md'
                      : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-700'
                  }`}
                >
                  <span
                    className={`w-5 h-5 rounded-full text-[10px] font-black flex items-center justify-center ${
                      isSelected ? 'bg-white text-indigo-700' : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    #{t.rank}
                  </span>
                  <div className="text-left">
                    <div className="font-black">{t.teamName}</div>
                    <div className={`text-[10px] ${isSelected ? 'text-indigo-100' : 'text-slate-400'}`}>
                      Điểm Đội: {t.teamScore10}/10 • Lợi nhuận: {Number(t.profit || 0).toLocaleString('vi-VN')}đ
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div>
                <h2 className="ui-section-title text-slate-900 flex items-center gap-2">
                  <Users className="w-4 h-4 text-indigo-600" />
                  <span>
                    Bảng Điểm Cá Nhân Từng Thành Viên — {activeTeam.teamName} (Hạng #{activeTeam.rank})
                  </span>
                </h2>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Điểm cuối mỗi sinh viên = <strong>{activeTeam.roleWeightPct}% × Điểm Role đảm nhận</strong> +{' '}
                  <strong>{activeTeam.teamWeightPct}% × Điểm Đội ({activeTeam.teamScore10}/10)</strong>. Dù cả đội đứng đầu bảng xếp hạng, mỗi cá nhân vẫn có điểm phân hóa rõ ràng theo thao tác thực tế của mình.
                </p>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setActivityModalOpen(true)}
                  className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold flex items-center gap-1.5 cursor-pointer shadow-2xs"
                >
                  <ScrollText className="w-3.5 h-3.5" />
                  <span>Nhật ký hoạt động ({activeTeam.activityLogCount ?? 0})</span>
                </button>
                <span className="px-2.5 py-1 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 font-bold flex items-center gap-1">
                  <Bot className="w-3.5 h-3.5" />
                  <span>Bot tham chiếu: ~5.5/10đ</span>
                </span>
                <span className="px-2.5 py-1 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold">
                  Điểm Đội: {activeTeam.teamScore10}/10 ({activeTeam.teamScore100}/100)
                </span>
              </div>
            </div>

            {activeTeam.memberGrades && activeTeam.memberGrades.length > 0 ? (
              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                    <tr>
                      <th className="py-3 px-4">Sinh viên</th>
                      <th className="py-3 px-4">Vai trò (Role) trong chuỗi Logistics</th>
                      <th className="py-3 px-3 text-center">Điểm Role (/10)</th>
                      <th className="py-3 px-3 text-center">Bot tham chiếu</th>
                      <th className="py-3 px-3 text-center">Điểm Đội (/10)</th>
                      <th className="py-3 px-4">Công thức tính &amp; Bằng chứng</th>
                      <th className="py-3 px-4 text-right">Điểm Cá Nhân Cuối</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {activeTeam.memberGrades.map((mg: any) => (
                      <tr key={mg.memberId} className="hover:bg-slate-50/80 transition">
                        <td className="py-3.5 px-4">
                          <div className="font-black text-slate-900">{mg.userName}</div>
                          <div className="text-[10px] font-mono text-slate-400">{mg.userId}</div>
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="px-2.5 py-1 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-800 font-bold text-[11px] inline-block">
                            {mg.roleTitle}
                          </span>
                          {mg.gateTriggered && (
                            <div className="mt-1 text-[10px] font-bold text-rose-600 flex items-center gap-1">
                              <ShieldAlert className="w-3 h-3 shrink-0" />
                              <span>{mg.gateReason}</span>
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-3 text-center font-mono font-black text-sm">
                          {mg.roleScore10 !== null ? (
                            <span
                              className={
                                mg.roleScore10 >= 8.0
                                  ? 'text-emerald-700'
                                  : mg.roleScore10 >= 6.0
                                    ? 'text-indigo-700'
                                    : 'text-amber-700'
                              }
                            >
                              {mg.roleScore10.toFixed(2)}
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-500 text-[10px]">
                              Chưa đủ dữ liệu
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-3 text-center font-mono text-slate-500 font-bold">
                          {mg.naiveBotBenchmark10.toFixed(1)} / 10
                        </td>
                        <td className="py-3.5 px-3 text-center font-mono font-bold text-slate-700">
                          {mg.teamScore10.toFixed(2)}
                        </td>
                        <td className="py-3.5 px-4 max-w-md">
                          <div className="font-mono text-[11px] font-bold text-slate-800">{mg.formulaText}</div>
                          {mg.evidenceSummary && mg.evidenceSummary.length > 0 && (
                            <ul className="mt-1 space-y-0.5 text-[10px] text-slate-500 list-disc list-inside">
                              {mg.evidenceSummary.slice(0, 2).map((ev: string, i: number) => (
                                <li key={i} className="truncate">
                                  {ev}
                                </li>
                              ))}
                            </ul>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          {mg.finalGrade10 !== null ? (
                            <span
                              className={`px-3 py-1.5 rounded-xl font-mono font-black text-sm inline-block border ${
                                mg.finalGrade10 >= 8.0
                                  ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                                  : mg.finalGrade10 >= 6.5
                                    ? 'bg-indigo-50 border-indigo-300 text-indigo-800'
                                    : 'bg-amber-50 border-amber-300 text-amber-800'
                              }`}
                            >
                              {mg.finalGrade10.toFixed(2)} / 10
                            </span>
                          ) : (
                            <span className="px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200 text-slate-500 font-bold text-[10px]">
                              N/A (Chưa thao tác)
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-500">
                Đội này chưa có sinh viên đăng ký tên vào Sảnh chờ — xem chi tiết thang điểm 5 Role bên dưới.
              </div>
            )}
          </div>

          <div className="space-y-3">
            <h3 className="ui-card-title text-slate-900 uppercase tracking-wider flex items-center gap-2">
              <Award className="w-4 h-4 text-emerald-600" />
              <span>Chi Tiết Thang Điểm 5 Role &amp; Bằng Chứng Chấm Tự Động (Evidence Trail)</span>
            </h3>

            {activeTeam.roles.map((roleCard: any) => {
              const isExpanded = expandedRoleIndex === roleCard.roleIndex;
              const combinedFinal10 =
                roleCard.finalRoleScore10 !== null
                  ? Math.round(
                      ((roleCard.finalRoleScore10 * activeTeam.roleWeightPct +
                        activeTeam.teamScore10 * activeTeam.teamWeightPct) /
                        100) *
                        100
                    ) / 100
                  : null;

              return (
                <div
                  key={roleCard.roleIndex}
                  className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedRoleIndex(isExpanded ? null : roleCard.roleIndex)
                    }
                    className="w-full p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 text-left hover:bg-slate-50/80 transition cursor-pointer"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="px-2.5 py-0.5 rounded-lg bg-indigo-600 text-white font-black text-xs">
                          ROLE {roleCard.roleIndex} (100đ)
                        </span>
                        <span className="font-black text-sm text-slate-900">
                          {roleCard.roleTitle}
                        </span>
                        {roleCard.assignedMembers && roleCard.assignedMembers.length > 0 ? (
                          roleCard.assignedMembers.map((m: any) => (
                            <span
                              key={m.id}
                              className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-300 text-emerald-800 font-bold text-[11px]"
                            >
                              👤 {m.userName}
                            </span>
                          ))
                        ) : (
                          <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 text-[10px] font-semibold">
                            Chưa có SV nhận role
                          </span>
                        )}
                        {roleCard.gateTriggered && (
                          <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white font-black text-[10px]">
                            ⚠️ VI PHẠM GATE (-{roleCard.gatePenaltyPoints}đ)
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500">{roleCard.roleSubtitle}</div>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <div className="text-[10px] font-bold text-slate-400 uppercase">
                          Điểm Role / Bot tham chiếu
                        </div>
                        {roleCard.finalRoleScore100 !== null ? (
                          <div className="font-mono font-black text-sm text-slate-900">
                            <span className="text-indigo-700">{roleCard.finalRoleScore100}/100đ</span>{' '}
                            <span className="text-xs text-slate-500">
                              ({roleCard.finalRoleScore10?.toFixed(2)}/10 vs Bot {roleCard.naiveBotScore10}/10)
                            </span>
                          </div>
                        ) : (
                          <div className="text-xs font-bold text-amber-700">
                            Chưa đủ dữ liệu (N/A)
                          </div>
                        )}
                      </div>

                      {combinedFinal10 !== null && (
                        <div className="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-300 text-right">
                          <div className="text-[9px] font-bold text-emerald-700 uppercase">
                            Điểm Cuối ({activeTeam.roleWeightPct}/{activeTeam.teamWeightPct})
                          </div>
                          <div className="font-mono font-black text-sm text-emerald-800">
                            {combinedFinal10.toFixed(2)} / 10
                          </div>
                        </div>
                      )}

                      {isExpanded ? (
                        <ChevronUp className="w-5 h-5 text-slate-400" />
                      ) : (
                        <ChevronDown className="w-5 h-5 text-slate-400" />
                      )}
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="px-4 sm:px-5 pb-5 pt-2 border-t border-slate-100 space-y-4 bg-slate-50/40">
                      {roleCard.gateTriggered && roleCard.gateReason && (
                        <div className="p-3 rounded-xl bg-rose-50 border border-rose-300 text-rose-800 text-xs font-bold flex items-center gap-2">
                          <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" />
                          <span>{roleCard.gateReason}</span>
                        </div>
                      )}

                      {roleCard.crossRoleCredits && roleCard.crossRoleCredits.length > 0 && (
                        <div className="p-3 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-900 text-xs space-y-1">
                          <div className="font-black text-[11px] uppercase text-indigo-700">
                            🔄 Liên kết trách nhiệm &amp; Cộng/Trừ điểm chéo giữa các Role:
                          </div>
                          {roleCard.crossRoleCredits.map((cr: string, idx: number) => (
                            <div key={idx} className="text-[11px] font-semibold">
                              • {cr}
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="overflow-x-auto bg-white border border-slate-200 rounded-xl">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                            <tr>
                              <th className="py-2.5 px-3">Tiêu chí chấm</th>
                              <th className="py-2.5 px-2.5 text-center">Trọng số</th>
                              <th className="py-2.5 px-3">Cách đo &amp; Thực tế đạt được</th>
                              <th className="py-2.5 px-3">Phương án tối ưu chuẩn (10đ)</th>
                              <th className="py-2.5 px-2.5 text-center">Chuẩn hóa</th>
                              <th className="py-2.5 px-3 text-right">Điểm đạt</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {roleCard.criteria.map((c: any) => (
                              <tr key={c.key} className="hover:bg-slate-50/60">
                                <td className="py-3 px-3">
                                  <div className="font-bold text-slate-850">{c.title}</div>
                                  <div className="text-[10px] text-slate-400 mt-0.5">{c.formulaDesc}</div>
                                </td>
                                <td className="py-3 px-2.5 text-center font-mono font-bold text-slate-700">
                                  <div>{c.weight}đ</div>
                                  {c.effectiveWeight !== c.weight && c.effectiveWeight > 0 && (
                                    <div className="text-[9px] text-indigo-600">
                                      (Quy đổi: {c.effectiveWeight}đ)
                                    </div>
                                  )}
                                </td>
                                <td className="py-3 px-3 text-[11px] text-slate-700 font-medium">
                                  {c.actualSummary}
                                </td>
                                <td className="py-3 px-3 text-[11px] text-emerald-800 bg-emerald-50/30">
                                  {c.optimalSummary}
                                </td>
                                <td className="py-3 px-2.5 text-center font-mono">
                                  {c.normalizedScore !== null ? (
                                    <div>
                                      <span className="font-black text-slate-800">{c.normalizedScore}%</span>
                                      <div className="text-[9px] text-slate-400">Bot: {c.naiveBotScore}%</div>
                                    </div>
                                  ) : (
                                    <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-400 text-[10px] font-bold">
                                      N/A
                                    </span>
                                  )}
                                </td>
                                <td className="py-3 px-3 text-right font-mono font-black">
                                  {c.earnedPoints !== null ? (
                                    <span
                                      className={
                                        c.status === 'OPTIMAL'
                                          ? 'text-emerald-700'
                                          : c.status === 'GOOD'
                                            ? 'text-indigo-700'
                                            : c.status === 'PARTIAL'
                                              ? 'text-amber-700'
                                              : 'text-rose-600'
                                      }
                                    >
                                      {c.earnedPoints} / {c.effectiveWeight}đ
                                    </span>
                                  ) : (
                                    <span className="text-slate-400 text-[10px]">Chia lại TS</span>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      <div className="p-3.5 rounded-xl bg-white border border-slate-200 space-y-1.5">
                        <div className="text-[11px] font-black uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                          <FileText className="w-3.5 h-3.5 text-indigo-600" />
                          <span>Bằng Chứng Chấm Điểm Từng Thao Tác (Evidence Trail — Role {roleCard.roleIndex}):</span>
                        </div>
                        <ul className="space-y-1 text-xs text-slate-700 font-mono">
                          {(roleCard.evidenceTrail || []).map((ev: string, i: number) => (
                            <li key={i} className="px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200/80">
                              {ev}
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {selectedRoomId && activeTeam && (
        <TeamJudgeDetailModal
          isOpen={activityModalOpen}
          onClose={() => setActivityModalOpen(false)}
          roomId={selectedRoomId}
          teamId={activeTeam.teamId}
          teamName={activeTeam.teamName}
          initialTab="ACTIVITY_LOG"
          viewerRole="TEACHER"
        />
      )}
    </div>
  );
};

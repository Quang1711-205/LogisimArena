import React from 'react';
import { ScoringWeightsConfig } from '../../types/simulation';
import { CustomSelect, SelectOption } from '../ui/CustomSelect';

export type Step1Errors = Partial<
  Record<
    | 'roomName'
    | 'durationMinutes'
    | 'initialBudget'
    | 'teamCount'
    | 'maxMembersPerTeam'
    | 'leaderboardMode'
    | 'scoringFormula',
    string
  >
>;

interface Props {
  roomName: string;
  setRoomName: (value: string) => void;
  roomDescription: string;
  setRoomDescription: (value: string) => void;
  durationMinutes: number | '';
  setDurationMinutes: (value: number | '') => void;
  teamCount: number | '';
  setTeamCount: (value: number | '') => void;
  maxMembersPerTeam: number | '';
  setMaxMembersPerTeam: (value: number | '') => void;
  initialBudget: number | '';
  setInitialBudget: (value: number | '') => void;
  joinDeadline: string;
  setJoinDeadline: (value: string) => void;
  leaderboardMode: 'PUBLIC' | 'TEACHER_ONLY' | '';
  setLeaderboardMode: (value: 'PUBLIC' | 'TEACHER_ONLY' | '') => void;
  scoringWeights: ScoringWeightsConfig;
  setScoringWeights: React.Dispatch<React.SetStateAction<ScoringWeightsConfig>>;
  errors: Step1Errors;
  clearError: (field: keyof Step1Errors) => void;
}

const DURATION_PRESETS = [30, 45, 60, 90];

const TEAM_COUNT_OPTIONS: SelectOption<number>[] = [
  { value: 1, label: '1 đội' },
  { value: 2, label: '2 đội' },
  { value: 3, label: '3 đội' },
  { value: 4, label: '4 đội' },
  { value: 5, label: '5 đội' },
  { value: 6, label: '6 đội' },
];

const MEMBER_COUNT_OPTIONS: SelectOption<number>[] = [
  { value: 1, label: '1 sinh viên' },
  { value: 2, label: '2 sinh viên' },
  { value: 3, label: '3 sinh viên' },
  { value: 4, label: '4 sinh viên' },
  { value: 5, label: '5 sinh viên' },
];

const LEADERBOARD_OPTIONS: SelectOption<'PUBLIC' | 'TEACHER_ONLY'>[] = [
  { value: 'PUBLIC', label: 'Công khai trực tiếp' },
  { value: 'TEACHER_ONLY', label: 'Chỉ giảng viên xem' },
];

const SOLO_SCORING_OPTIONS: SelectOption<number>[] = [
  { value: 100, label: '100% kỹ thuật 5 khâu' },
  { value: 80, label: '80% kỹ thuật 5 khâu + 20% KPI' },
  { value: 70, label: '70% kỹ thuật 5 khâu + 30% KPI' },
];

const TEAM_SCORING_OPTIONS: SelectOption<number>[] = [
  { value: 70, label: '70% điểm cá nhân + 30% điểm đội' },
  { value: 80, label: '80% điểm cá nhân + 20% điểm đội' },
  { value: 60, label: '60% điểm cá nhân + 40% điểm đội' },
  { value: 100, label: '100% điểm cá nhân' },
];

const BASE_INPUT_CLASS =
  'w-full h-10 rounded-lg border-0 px-3.5 text-sm font-normal placeholder:text-slate-400 transition focus:outline-none focus:ring-0';

const LABEL_CLASS = 'block ui-label text-slate-700 mb-1.5';

const getInputClass = (hasError: boolean, isPlaceholder = false) =>
  `${BASE_INPUT_CLASS} ${isPlaceholder ? 'text-slate-400' : 'text-slate-800'} ${
    hasError
      ? 'bg-rose-50 hover:bg-rose-50/90 focus:bg-rose-50'
      : 'bg-slate-100/80 hover:bg-slate-100 focus:bg-slate-100'
  }`;

export const RoomBasicInfoStep: React.FC<Props> = ({
  roomName,
  setRoomName,
  roomDescription,
  setRoomDescription,
  durationMinutes,
  setDurationMinutes,
  teamCount,
  setTeamCount,
  maxMembersPerTeam,
  setMaxMembersPerTeam,
  initialBudget,
  setInitialBudget,
  joinDeadline,
  setJoinDeadline,
  leaderboardMode,
  setLeaderboardMode,
  scoringWeights,
  setScoringWeights,
  errors,
  clearError,
}) => {
  const scoringValue =
    maxMembersPerTeam === 1
      ? scoringWeights.soloProcessWeightPct ?? ''
      : maxMembersPerTeam !== ''
      ? scoringWeights.individualRoleWeightPct ?? ''
      : '';

  return (
    <div className="bg-white border border-slate-200 rounded-2xl shadow-xs">
      <div className="px-5 py-4 sm:px-6 border-b border-slate-100">
        <h2 className="ui-section-title text-slate-900">1. Thông tin &amp; quy tắc</h2>
      </div>

      <div className="p-5 sm:p-6 space-y-7">
        <section className="space-y-4">
          <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
            Thông tin chung
          </h3>

          <div className="space-y-4">
            <div>
              <label htmlFor="room-name" className={LABEL_CLASS}>
                Tên phòng mô phỏng <span className="text-rose-500">*</span>
              </label>
              <input
                id="room-name"
                type="text"
                value={roomName}
                onChange={(e) => {
                  setRoomName(e.target.value);
                  clearError('roomName');
                }}
                placeholder="Nhập tên phòng mô phỏng"
                className={getInputClass(Boolean(errors.roomName))}
              />
              {errors.roomName && (
                <p className="mt-1 text-xs text-rose-600">{errors.roomName}</p>
              )}
            </div>

            <div>
              <label htmlFor="room-description" className={LABEL_CLASS}>
                Mô tả kịch bản
              </label>
              <textarea
                id="room-description"
                rows={2}
                value={roomDescription}
                onChange={(e) => setRoomDescription(e.target.value)}
                placeholder="Nhập mục tiêu hoặc bối cảnh kịch bản"
                className="w-full rounded-lg border-0 bg-slate-100/80 hover:bg-slate-100 focus:bg-slate-100 px-3.5 py-2.5 text-sm font-normal text-slate-800 placeholder:text-slate-400 transition focus:outline-none focus:ring-0 resize-y"
              />
            </div>
          </div>
        </section>

        <section className="pt-6 border-t border-slate-100 space-y-4">
          <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
            Quy tắc thi đấu
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5">
            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label htmlFor="room-duration" className="ui-label text-slate-700">
                  Thời lượng ca mô phỏng <span className="text-rose-500">*</span>
                </label>
                <div className="flex items-center gap-1">
                  {DURATION_PRESETS.map((minutes) => (
                    <button
                      key={minutes}
                      type="button"
                      onClick={() => {
                        setDurationMinutes(minutes);
                        clearError('durationMinutes');
                      }}
                      className={`px-2 py-0.5 rounded-md text-[11px] font-medium border transition cursor-pointer ${
                        durationMinutes === minutes
                          ? 'bg-emerald-50 border-emerald-400 text-emerald-700'
                          : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-50'
                      }`}
                    >
                      {minutes}p
                    </button>
                  ))}
                </div>
              </div>
              <div className="relative">
                <input
                  id="room-duration"
                  type="number"
                  min={5}
                  max={240}
                  value={durationMinutes}
                  onChange={(e) => {
                    const raw = e.target.value;
                    setDurationMinutes(raw === '' ? '' : Number(raw));
                    clearError('durationMinutes');
                  }}
                  placeholder="Nhập thời lượng (5 - 240)"
                  className={`${getInputClass(Boolean(errors.durationMinutes))} pr-14`}
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400">
                  phút
                </span>
              </div>
              {errors.durationMinutes && (
                <p className="mt-1 text-xs text-rose-600">{errors.durationMinutes}</p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label htmlFor="room-budget" className="ui-label text-slate-700">
                  Ngân sách ban đầu mỗi đội <span className="text-rose-500">*</span>
                </label>
                {typeof initialBudget === 'number' && initialBudget > 0 && (
                  <span className="text-xs font-medium text-emerald-700 tabular-nums">
                    {initialBudget.toLocaleString('vi-VN')} ₫
                  </span>
                )}
              </div>
              <div className="relative">
                <input
                  id="room-budget"
                  type="number"
                  min={0}
                  step={1000000}
                  value={initialBudget}
                  onChange={(e) => {
                    const raw = e.target.value;
                    setInitialBudget(raw === '' ? '' : Math.max(0, Number(raw)));
                    clearError('initialBudget');
                  }}
                  placeholder="Nhập ngân sách ban đầu"
                  className={`${getInputClass(Boolean(errors.initialBudget))} pr-14`}
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400">
                  VNĐ
                </span>
              </div>
              {errors.initialBudget && (
                <p className="mt-1 text-xs text-rose-600">{errors.initialBudget}</p>
              )}
            </div>

            <div>
              <label htmlFor="room-team-count" className={LABEL_CLASS}>
                Số đội tham gia <span className="text-rose-500">*</span>
              </label>
              <CustomSelect
                id="room-team-count"
                value={teamCount}
                options={TEAM_COUNT_OPTIONS}
                placeholder="Chọn số đội"
                hasError={Boolean(errors.teamCount)}
                onChange={(val) => {
                  setTeamCount(val);
                  clearError('teamCount');
                }}
              />
              {errors.teamCount && (
                <p className="mt-1 text-xs text-rose-600">{errors.teamCount}</p>
              )}
            </div>

            <div>
              <label htmlFor="room-member-count" className={LABEL_CLASS}>
                Số thành viên mỗi đội <span className="text-rose-500">*</span>
              </label>
              <CustomSelect
                id="room-member-count"
                value={maxMembersPerTeam}
                options={MEMBER_COUNT_OPTIONS}
                placeholder="Chọn số thành viên"
                hasError={Boolean(errors.maxMembersPerTeam)}
                onChange={(val) => {
                  setMaxMembersPerTeam(val);
                  clearError('maxMembersPerTeam');
                  clearError('scoringFormula');
                }}
              />
              {errors.maxMembersPerTeam && (
                <p className="mt-1 text-xs text-rose-600">{errors.maxMembersPerTeam}</p>
              )}
            </div>
          </div>
        </section>

        <section className="pt-6 border-t border-slate-100 space-y-4">
          <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
            Tham gia &amp; kết quả
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5">
            <div>
              <span className={LABEL_CLASS}>Phương thức chia đội</span>
              <div className="h-10 rounded-lg border-0 bg-slate-100/70 px-3.5 flex items-center justify-between gap-2 text-sm text-slate-700">
                <span className="truncate">Sinh viên tự chọn qua mã PIN</span>
                <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-500 shrink-0">
                  Mặc định
                </span>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label htmlFor="room-open-time" className="ui-label text-slate-700">
                  Thời gian mở phòng
                </label>
                {joinDeadline ? (
                  <button
                    type="button"
                    onClick={() => setJoinDeadline('')}
                    className="text-[11px] font-medium text-slate-500 hover:text-rose-600 transition cursor-pointer"
                  >
                    Xóa
                  </button>
                ) : (
                  <span className="text-[11px] text-slate-400">Tùy chọn</span>
                )}
              </div>
              <input
                id="room-open-time"
                type="datetime-local"
                value={joinDeadline}
                onChange={(e) => setJoinDeadline(e.target.value)}
                className={getInputClass(false, !joinDeadline)}
              />
            </div>

            <div>
              <label htmlFor="room-leaderboard-mode" className={LABEL_CLASS}>
                Hiển thị bảng xếp hạng <span className="text-rose-500">*</span>
              </label>
              <CustomSelect
                id="room-leaderboard-mode"
                value={leaderboardMode}
                options={LEADERBOARD_OPTIONS}
                placeholder="Chọn chế độ hiển thị"
                hasError={Boolean(errors.leaderboardMode)}
                onChange={(val) => {
                  setLeaderboardMode(val);
                  clearError('leaderboardMode');
                }}
              />
              {errors.leaderboardMode && (
                <p className="mt-1 text-xs text-rose-600">{errors.leaderboardMode}</p>
              )}
            </div>

            <div>
              <label htmlFor="room-scoring-formula" className={LABEL_CLASS}>
                Công thức chấm điểm <span className="text-rose-500">*</span>
              </label>
              {maxMembersPerTeam === '' ? (
                <CustomSelect
                  id="room-scoring-formula"
                  value=""
                  options={[]}
                  placeholder="Chọn số thành viên trước"
                  disabled
                  hasError={Boolean(errors.scoringFormula)}
                  onChange={() => {}}
                />
              ) : maxMembersPerTeam === 1 ? (
                <CustomSelect
                  id="room-scoring-formula"
                  value={scoringValue}
                  options={SOLO_SCORING_OPTIONS}
                  placeholder="Chọn công thức chấm điểm"
                  hasError={Boolean(errors.scoringFormula)}
                  onChange={(val) => {
                    setScoringWeights({
                      ...scoringWeights,
                      soloProcessWeightPct: val,
                    });
                    clearError('scoringFormula');
                  }}
                />
              ) : (
                <CustomSelect
                  id="room-scoring-formula"
                  value={scoringValue}
                  options={TEAM_SCORING_OPTIONS}
                  placeholder="Chọn công thức chấm điểm"
                  hasError={Boolean(errors.scoringFormula)}
                  onChange={(val) => {
                    setScoringWeights({
                      ...scoringWeights,
                      individualRoleWeightPct: val,
                    });
                    clearError('scoringFormula');
                  }}
                />
              )}
              {errors.scoringFormula && (
                <p className="mt-1 text-xs text-rose-600">{errors.scoringFormula}</p>
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};

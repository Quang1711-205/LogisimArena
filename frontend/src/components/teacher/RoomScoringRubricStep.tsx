import React, { useState } from 'react';
import { RotateCcw, Check, AlertCircle } from 'lucide-react';
import {
  ScoringWeightsConfig,
  RoleRubricsConfig,
  DEFAULT_ROLE_RUBRICS,
  SoloStageWeightsConfig,
  DEFAULT_SOLO_STAGE_WEIGHTS,
} from '../../types/simulation';

interface Props {
  scoringWeights: ScoringWeightsConfig;
  setScoringWeights: React.Dispatch<React.SetStateAction<ScoringWeightsConfig>>;
  maxMembersPerTeam?: number;
}

interface CriterionMeta {
  field: string;
  title: string;
  defaultPoints: number;
}

interface RoleRubricSectionMeta {
  roleKey: keyof RoleRubricsConfig;
  roleIndex: number;
  shortName: string;
  roleTitle: string;
  criteria: CriterionMeta[];
}

export const ROLE_RUBRIC_SECTIONS: RoleRubricSectionMeta[] = [
  {
    roleKey: 'role1',
    roleIndex: 1,
    shortName: 'Tiếp nhận & kiểm tra đầu vào',
    roleTitle: 'Vai trò 1 · Tiếp nhận & kiểm tra đầu vào',
    criteria: [
      { field: 'defectDetection', title: 'Phát hiện hàng lỗi đầu vào', defaultPoints: 35 },
      { field: 'defectResolution', title: 'Xử lý lô hàng lỗi', defaultPoints: 30 },
      { field: 'poReconciliation', title: 'Đối chiếu mã hàng & số lượng nhập', defaultPoints: 20 },
      { field: 'receivingSpeed', title: 'Giải phóng bãi tiếp nhận', defaultPoints: 15 },
    ],
  },
  {
    roleKey: 'role2',
    roleIndex: 2,
    shortName: 'Tồn kho & sắp xếp kệ',
    roleTitle: 'Vai trò 2 · Tồn kho & sắp xếp kệ',
    criteria: [
      { field: 'slotting', title: 'Tối ưu vị trí xếp kệ', defaultPoints: 35 },
      { field: 'replenishment', title: 'Nhập bổ sung hàng kịp thời', defaultPoints: 25 },
      { field: 'expiryMgmt', title: 'Quản lý hạn sử dụng', defaultPoints: 15 },
      { field: 'padClearance', title: 'Đưa hàng từ bãi nhập lên kệ', defaultPoints: 15 },
      { field: 'inventoryAccuracy', title: 'Độ chính xác tồn kho', defaultPoints: 10 },
    ],
  },
  {
    roleKey: 'role3',
    roleIndex: 3,
    shortName: 'Điều phối đơn & lấy hàng',
    roleTitle: 'Vai trò 3 · Điều phối đơn & lấy hàng',
    criteria: [
      { field: 'slackPriority', title: 'Ưu tiên đơn theo hạn giao', defaultPoints: 30 },
      { field: 'pickAccuracy', title: 'Lấy đúng sản phẩm & số lượng', defaultPoints: 25 },
      { field: 'fefoCompliance', title: 'Ưu tiên xuất hàng cận hạn', defaultPoints: 20 },
      { field: 'pickEfficiency', title: 'Hiệu quả điều phối robot lấy hàng', defaultPoints: 15 },
      { field: 'shortageHandling', title: 'Xử lý khi thiếu hàng trong kho', defaultPoints: 10 },
    ],
  },
  {
    roleKey: 'role4',
    roleIndex: 4,
    shortName: 'Kiểm tra xuất & bãi xuất',
    roleTitle: 'Vai trò 4 · Kiểm tra xuất & bãi xuất',
    criteria: [
      { field: 'beltKcs', title: 'Kiểm tra hàng trên băng chuyền', defaultPoints: 30 },
      { field: 'stagingSlots', title: 'Sắp xếp hàng tại bãi xuất', defaultPoints: 30 },
      { field: 'handoverManifest', title: 'Ghi nhận thông tin bàn giao xe', defaultPoints: 15 },
      { field: 'conveyorPace', title: 'Tốc độ xử lý trên băng chuyền', defaultPoints: 15 },
      { field: 'stagingCapacity', title: 'Kiểm soát sức chứa bãi xuất', defaultPoints: 10 },
    ],
  },
  {
    roleKey: 'role5',
    roleIndex: 5,
    shortName: 'Vận tải & giao hàng',
    roleTitle: 'Vai trò 5 · Vận tải & giao hàng',
    criteria: [
      { field: 'transportCost', title: 'Chi phí vận chuyển trên mỗi đơn', defaultPoints: 25 },
      { field: 'routeConsolidation', title: 'Gom tuyến & tận dụng tải trọng xe', defaultPoints: 25 },
      { field: 'departureTiming', title: 'Tỷ lệ giao hàng đúng hạn', defaultPoints: 20 },
      { field: 'incidentHandling', title: 'Xử lý sự cố trên đường giao', defaultPoints: 20 },
      { field: 'riskBuffer', title: 'Thời gian dự phòng trước hạn giao', defaultPoints: 10 },
    ],
  },
];

export function ensureRoleRubrics(weights?: ScoringWeightsConfig): RoleRubricsConfig {
  const src = weights?.roleRubrics;
  return {
    role1: { ...DEFAULT_ROLE_RUBRICS.role1, ...(src?.role1 || {}) },
    role2: { ...DEFAULT_ROLE_RUBRICS.role2, ...(src?.role2 || {}) },
    role3: { ...DEFAULT_ROLE_RUBRICS.role3, ...(src?.role3 || {}) },
    role4: { ...DEFAULT_ROLE_RUBRICS.role4, ...(src?.role4 || {}) },
    role5: { ...DEFAULT_ROLE_RUBRICS.role5, ...(src?.role5 || {}) },
  };
}

export function getRoleRubricSum(
  rubrics: RoleRubricsConfig,
  roleKey: keyof RoleRubricsConfig,
): number {
  const obj = rubrics[roleKey] as unknown as Record<string, number>;
  return Object.values(obj).reduce((s, v) => s + (Number(v) || 0), 0);
}

export function ensureSoloStageWeights(weights?: ScoringWeightsConfig): SoloStageWeightsConfig {
  const src = weights?.soloStageWeights;
  return {
    role1: Number(src?.role1 ?? DEFAULT_SOLO_STAGE_WEIGHTS.role1),
    role2: Number(src?.role2 ?? DEFAULT_SOLO_STAGE_WEIGHTS.role2),
    role3: Number(src?.role3 ?? DEFAULT_SOLO_STAGE_WEIGHTS.role3),
    role4: Number(src?.role4 ?? DEFAULT_SOLO_STAGE_WEIGHTS.role4),
    role5: Number(src?.role5 ?? DEFAULT_SOLO_STAGE_WEIGHTS.role5),
  };
}

export function getSoloStageWeightsSum(weights?: ScoringWeightsConfig): number {
  const sw = ensureSoloStageWeights(weights);
  return sw.role1 + sw.role2 + sw.role3 + sw.role4 + sw.role5;
}

export function areAllRoleRubricsValid(
  weights?: ScoringWeightsConfig,
  maxMembersPerTeam: number = 3,
): boolean {
  const rubrics = ensureRoleRubrics(weights);
  const allRoles100 = (
    ['role1', 'role2', 'role3', 'role4', 'role5'] as (keyof RoleRubricsConfig)[]
  ).every((rk) => getRoleRubricSum(rubrics, rk) === 100);
  if (!allRoles100) return false;
  if (Number(maxMembersPerTeam) === 1) {
    return getSoloStageWeightsSum(weights) === 100;
  }
  return true;
}

export const RoomScoringRubricStep: React.FC<Props> = ({
  scoringWeights,
  setScoringWeights,
  maxMembersPerTeam = 3,
}) => {
  const [selectedRoleKey, setSelectedRoleKey] = useState<keyof RoleRubricsConfig>('role1');

  const rubrics = ensureRoleRubrics(scoringWeights);
  const isSoloMode = Number(maxMembersPerTeam) === 1;
  const soloStageWeights = ensureSoloStageWeights(scoringWeights);
  const soloStageSum = getSoloStageWeightsSum(scoringWeights);
  const isSoloStageValid = soloStageSum === 100;

  const activeSection =
    ROLE_RUBRIC_SECTIONS.find((sec) => sec.roleKey === selectedRoleKey) || ROLE_RUBRIC_SECTIONS[0];
  const activeRoleSum = getRoleRubricSum(rubrics, activeSection.roleKey);
  const activeRoleValid = activeRoleSum === 100;

  const invalidRoleCount = ROLE_RUBRIC_SECTIONS.filter(
    (sec) => getRoleRubricSum(rubrics, sec.roleKey) !== 100,
  ).length;

  const handlePointChange = (
    roleKey: keyof RoleRubricsConfig,
    field: string,
    rawValue: string,
  ) => {
    const parsed =
      rawValue === '' ? 0 : Math.max(0, Math.min(100, Math.round(Number(rawValue) || 0)));
    setScoringWeights((prev) => ({
      ...prev,
      roleRubrics: {
        ...ensureRoleRubrics(prev),
        [roleKey]: {
          ...(ensureRoleRubrics(prev)[roleKey] as unknown as Record<string, number>),
          [field]: parsed,
        },
      },
    }));
  };

  const handleResetRole = (roleKey: keyof RoleRubricsConfig) => {
    setScoringWeights((prev) => ({
      ...prev,
      roleRubrics: {
        ...ensureRoleRubrics(prev),
        [roleKey]: { ...DEFAULT_ROLE_RUBRICS[roleKey] },
      },
    }));
  };

  const handleResetAllRoles = () => {
    setScoringWeights((prev) => ({
      ...prev,
      soloStageWeights: { ...DEFAULT_SOLO_STAGE_WEIGHTS },
      roleRubrics: JSON.parse(JSON.stringify(DEFAULT_ROLE_RUBRICS)),
    }));
  };

  const handleSoloStageWeightChange = (
    stageKey: keyof SoloStageWeightsConfig,
    rawVal: string,
  ) => {
    const parsed =
      rawVal === '' ? 0 : Math.max(0, Math.min(100, Math.round(Number(rawVal) || 0)));
    setScoringWeights((prev) => ({
      ...prev,
      soloStageWeights: {
        ...ensureSoloStageWeights(prev),
        [stageKey]: parsed,
      },
    }));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
        <div className="flex items-center gap-2.5">
          <h2 className="ui-section-title text-slate-900">7. Thang điểm chấm</h2>
          {invalidRoleCount > 0 ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700 text-xs font-medium">
              <AlertCircle className="w-3.5 h-3.5" />
              <span>{invalidRoleCount} vai trò chưa đủ 100đ</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-xs font-medium">
              <Check className="w-3.5 h-3.5" />
              <span>Đủ 100đ / vai trò</span>
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={handleResetAllRoles}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200/80 text-slate-700 text-[13px] font-medium transition cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Khôi phục mặc định</span>
        </button>
      </div>

      {isSoloMode && (
        <section className="space-y-3 pb-6 border-b border-slate-100">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Tỷ trọng 5 khâu (Thi cá nhân)
            </h3>
            <span
              className={`text-xs font-medium tabular-nums ${
                isSoloStageValid ? 'text-emerald-700' : 'text-rose-600'
              }`}
            >
              Tổng: {soloStageSum}%
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {ROLE_RUBRIC_SECTIONS.map((sec) => (
              <div key={sec.roleKey}>
                <label className="block ui-label text-slate-700 mb-1.5">
                  Khâu {sec.roleIndex}
                </label>
                <div className="relative">
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={soloStageWeights[sec.roleKey]}
                    onChange={(e) => handleSoloStageWeightChange(sec.roleKey, e.target.value)}
                    className="w-full h-10 rounded-lg border-0 bg-slate-100/80 hover:bg-slate-100 focus:bg-slate-100 px-3.5 pr-10 text-sm font-medium text-slate-800 tabular-nums focus:outline-none transition"
                  />
                  <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-slate-400">
                    %
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-4 space-y-1.5">
          {ROLE_RUBRIC_SECTIONS.map((sec) => {
            const sum = getRoleRubricSum(rubrics, sec.roleKey);
            const valid = sum === 100;
            const active = selectedRoleKey === sec.roleKey;
            return (
              <button
                key={sec.roleKey}
                type="button"
                onClick={() => setSelectedRoleKey(sec.roleKey)}
                className={`w-full px-3.5 py-3 rounded-xl border text-left transition flex items-center justify-between gap-2 cursor-pointer ${
                  active
                    ? 'bg-emerald-50/70 border-emerald-400'
                    : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50/60'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-emerald-700">Vai trò {sec.roleIndex}</div>
                  <div className="text-sm font-medium text-slate-800 truncate mt-0.5">
                    {sec.shortName}
                  </div>
                </div>
                <span
                  className={`px-2 py-0.5 rounded-full text-xs font-medium tabular-nums shrink-0 ${
                    valid
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-rose-50 text-rose-700'
                  }`}
                >
                  {sum}/100
                </span>
              </button>
            );
          })}
        </div>

        <div className="lg:col-span-8 rounded-xl border border-slate-200/90 bg-white overflow-hidden">
          <div className="px-4 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 bg-slate-50/60">
            <h3 className="ui-card-title text-slate-900">{activeSection.roleTitle}</h3>
            <div className="flex items-center gap-3">
              <span
                className={`text-xs font-semibold tabular-nums ${
                  activeRoleValid ? 'text-emerald-700' : 'text-rose-600'
                }`}
              >
                Tổng: {activeRoleSum} / 100đ
              </span>
              <button
                type="button"
                onClick={() => handleResetRole(activeSection.roleKey)}
                className="text-xs font-medium text-slate-500 hover:text-slate-800 transition cursor-pointer"
              >
                Mặc định
              </button>
            </div>
          </div>

          <div className="divide-y divide-slate-100">
            {activeSection.criteria.map((criterion) => {
              const currentVal = Number(
                (rubrics[activeSection.roleKey] as unknown as Record<string, number>)[
                  criterion.field
                ] ?? criterion.defaultPoints,
              );
              return (
                <div
                  key={criterion.field}
                  className="px-4 py-3 flex items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-800">{criterion.title}</div>
                  </div>
                  <div className="relative w-28 shrink-0">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={currentVal}
                      onChange={(e) =>
                        handlePointChange(activeSection.roleKey, criterion.field, e.target.value)
                      }
                      className="w-full h-9 rounded-lg border-0 bg-slate-100/80 hover:bg-slate-100 focus:bg-slate-100 px-3 pr-9 text-right text-sm font-medium text-slate-800 tabular-nums focus:outline-none transition"
                    />
                    <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400">
                      đ
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

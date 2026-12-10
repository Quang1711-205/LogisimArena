import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Score } from '../../entities/score.entity';
import { Order, OrderStatus } from '../../entities/order.entity';
import { OrderItem } from '../../entities/order-item.entity';
import { Team } from '../../entities/team.entity';
import { TeamMember, SimulationRole } from '../../entities/team-member.entity';
import { Room } from '../../entities/room.entity';
import { InventoryItem } from '../../entities/inventory.entity';
import { WarehouseLocation } from '../../entities/warehouse-location.entity';
import { DecisionLog } from '../../entities/decision-log.entity';
import { Trip } from '../../entities/trip.entity';
import { Vehicle } from '../../entities/vehicle.entity';
import { Incident, IncidentStatus } from '../../entities/incident.entity';
import { PurchaseOrder } from '../../entities/purchase-order.entity';

export interface LiveLeaderboardEntry {
  rank: number;
  teamId: string;
  name: string;
  revenue: number;
  totalCost: number;
  profit: number;
  ordersTotal: number;
  ordersDelivered: number;
  ordersLate: number;
  onTimeRate: number;
  completionTimeMs: number;
  score: number;
  isSubmitted: boolean;
  submittedAt: Date | null;
  submittedElapsedSeconds: number | null;
  submittedSimMinute: number | null;
  submittedBy: string | null;
  judgeScore10: number | null;
  judgeScore100: number | null;
  activityLogCount: number;
}

export interface JudgeDeductionItem {
  actionLabel: string;
  reason: string;
  simMinute?: number | null;
  impactNote?: string;
}

export interface JudgeCriterionResult {
  key: string;
  title: string;
  weight: number;
  effectiveWeight: number;
  normalizedScore: number | null;
  earnedPoints: number | null;
  lostPoints: number;
  naiveBotScore: number;
  status: 'OPTIMAL' | 'GOOD' | 'PARTIAL' | 'POOR' | 'NA';
  formulaDesc: string;
  actualSummary: string;
  optimalSummary: string;
  calculationText?: string;
  benchmarkText?: string;
  deductionReasons?: JudgeDeductionItem[];
}

export interface JudgeRoleScorecard {
  roleCode: SimulationRole;
  roleIndex: number;
  roleTitle: string;
  roleSubtitle: string;
  assignedMembers: { id: string; userId: string; userName: string }[];
  hasSufficientData: boolean;
  rawNormalizedScore100: number | null;
  gateTriggered: boolean;
  gateReason: string | null;
  gatePenaltyPoints: number;
  gateCalculationText?: string | null;
  finalRoleScore100: number | null;
  finalRoleScore10: number | null;
  naiveBotScore10: number;
  crossRoleCredits: string[];
  criteria: JudgeCriterionResult[];
  evidenceTrail: string[];
}

export interface JudgeMemberFinalGrade {
  memberId: string;
  userId: string;
  userName: string;
  roleCode: SimulationRole;
  roleIndex: number;
  roleTitle: string;
  isSoloMode: boolean;
  hasSufficientData: boolean;
  roleScore10: number | null;
  teamScore10: number;
  roleWeightPct: number;
  teamWeightPct: number;
  finalGrade10: number | null;
  naiveBotBenchmark10: number;
  gateTriggered: boolean;
  gateReason: string | null;
  formulaText: string;
  evidenceSummary: string[];
}

export interface JudgeTeamReport {
  teamId: string;
  teamName: string;
  rank: number;
  budget: number;
  revenue: number;
  totalCost: number;
  profit: number;
  ordersDelivered: number;
  ordersTotal: number;
  onTimeRate: number;
  isSubmitted: boolean;
  submittedAt: Date | null;
  submittedElapsedSeconds: number | null;
  submittedSimMinute: number | null;
  submittedBy: string | null;
  activityLogCount: number;
  teamScore100: number;
  teamScore10: number;
  naiveBotTeamScore10: number;
  roleWeightPct: number;
  teamWeightPct: number;
  roles: JudgeRoleScorecard[];
  memberGrades: JudgeMemberFinalGrade[];
}

export interface RoomJudgeReport {
  roomId: string;
  roomCode: string;
  roomName: string;
  status: string;
  maxMembersPerTeam: number;
  roleWeightPct: number;
  teamWeightPct: number;
  naiveBotBenchmarkNote: string;
  teams: JudgeTeamReport[];
}

@Injectable()
export class ScoringService {
  constructor(
    @InjectRepository(Score) private scoreRepo: Repository<Score>,
    @InjectRepository(Order) private orderRepo: Repository<Order>,
    @InjectRepository(OrderItem) private orderItemRepo: Repository<OrderItem>,
    @InjectRepository(Team) private teamRepo: Repository<Team>,
    @InjectRepository(TeamMember) private memberRepo: Repository<TeamMember>,
    @InjectRepository(Room) private roomRepo: Repository<Room>,
    @InjectRepository(InventoryItem) private invRepo: Repository<InventoryItem>,
    @InjectRepository(WarehouseLocation) private locRepo: Repository<WarehouseLocation>,
    @InjectRepository(DecisionLog) private logRepo: Repository<DecisionLog>,
    @InjectRepository(Trip) private tripRepo: Repository<Trip>,
    @InjectRepository(Vehicle) private vehicleRepo: Repository<Vehicle>,
    @InjectRepository(Incident) private incidentRepo: Repository<Incident>,
    @InjectRepository(PurchaseOrder) private poRepo: Repository<PurchaseOrder>,
  ) {}

  private normalizeMetric(actual: number, optimal: number, worst: number): number {
    if (Math.abs(optimal - worst) < 1e-6) return 100;
    const ratio = (actual - worst) / (optimal - worst);
    return Math.round(Math.max(0, Math.min(100, ratio * 100)) * 10) / 10;
  }

  private classifyCriterionStatus(score: number | null): 'OPTIMAL' | 'GOOD' | 'PARTIAL' | 'POOR' | 'NA' {
    if (score === null) return 'NA';
    if (score >= 90) return 'OPTIMAL';
    if (score >= 75) return 'GOOD';
    if (score >= 50) return 'PARTIAL';
    return 'POOR';
  }

  private finalizeRoleScorecard(
    base: Omit<
      JudgeRoleScorecard,
      'hasSufficientData' | 'rawNormalizedScore100' | 'finalRoleScore100' | 'finalRoleScore10' | 'criteria' | 'gateCalculationText'
    >,
    rawCriteria: Omit<JudgeCriterionResult, 'effectiveWeight' | 'earnedPoints' | 'lostPoints' | 'status'>[],
  ): JudgeRoleScorecard {
    const activeTotalWeight = rawCriteria
      .filter((c) => c.normalizedScore !== null)
      .reduce((s, c) => s + c.weight, 0);

    const hasSufficientData = activeTotalWeight > 0;
    const criteria: JudgeCriterionResult[] = rawCriteria.map((c) => {
      if (c.normalizedScore === null || !hasSufficientData) {
        return {
          ...c,
          effectiveWeight: 0,
          earnedPoints: null,
          lostPoints: 0,
          status: 'NA',
          calculationText: 'Tiêu chí không phát sinh trong phiên thi (trọng số được chia tỷ lệ sang các tiêu chí còn lại).',
          deductionReasons: [],
        };
      }
      const effWeight = Math.round(((c.weight / activeTotalWeight) * 100) * 10) / 10;
      const earned = Math.round(((c.normalizedScore / 100) * effWeight) * 10) / 10;
      const lost = Math.max(0, Math.round((effWeight - earned) * 10) / 10);
      const reweightNote =
        Math.abs(effWeight - c.weight) >= 0.1
          ? ` (trọng số quy đổi từ ${c.weight}đ → ${effWeight}đ do có tiêu chí không phát sinh)`
          : '';
      const defaultCalc =
        lost > 0
          ? `Mức đạt ${c.normalizedScore}% × ${effWeight}đ = ${earned}đ (trừ ${lost}đ)${reweightNote}`
          : `Đạt tối đa ${c.normalizedScore}% × ${effWeight}đ = ${earned}đ (không trừ điểm)${reweightNote}`;
      return {
        ...c,
        effectiveWeight: effWeight,
        earnedPoints: earned,
        lostPoints: lost,
        status: this.classifyCriterionStatus(c.normalizedScore),
        calculationText: c.calculationText || defaultCalc,
        deductionReasons: lost > 0 ? (c.deductionReasons || []) : [],
      };
    });

    if (!hasSufficientData) {
      return {
        ...base,
        hasSufficientData: false,
        rawNormalizedScore100: null,
        gateCalculationText: null,
        finalRoleScore100: null,
        finalRoleScore10: null,
        criteria,
      };
    }

    const rawScore100 = Math.round(
      Math.max(
        0,
        Math.min(
          100,
          criteria.reduce((s, c) => s + (c.earnedPoints || 0), 0),
        ),
      ) * 10,
    ) / 10;

    let afterGate100 = rawScore100;
    let gateCalculationText: string | null = null;
    if (base.gateTriggered) {
      const deducted = Math.max(0, Math.round((rawScore100 - base.gatePenaltyPoints) * 10) / 10);
      const capped = Math.min(60, deducted);
      afterGate100 = capped;
      gateCalculationText =
        deducted > 60
          ? `Tổng các tiêu chí ${rawScore100}đ − Phạt vi phạm Gate ${base.gatePenaltyPoints}đ = ${deducted}đ → Áp trần tối đa 60đ khi vi phạm Gate = ${afterGate100}đ`
          : `Tổng các tiêu chí ${rawScore100}đ − Phạt vi phạm Gate ${base.gatePenaltyPoints}đ = ${afterGate100}đ`;
    }
    const final10 = Math.round((afterGate100 / 10) * 100) / 100;

    return {
      ...base,
      hasSufficientData: true,
      rawNormalizedScore100: rawScore100,
      gateCalculationText,
      finalRoleScore100: afterGate100,
      finalRoleScore10: final10,
      criteria,
    };
  }

  async recalculateTeamScore(teamId: string, currentSimMinute: number): Promise<Score> {
    let score = await this.scoreRepo.findOne({ where: { teamId } });
    if (!score) {
      score = this.scoreRepo.create({ teamId });
    }

    const [team, orders, inventory, logs] = await Promise.all([
      this.teamRepo.findOne({ where: { id: teamId } }),
      this.orderRepo.find({ where: { teamId }, relations: ['items'] }),
      this.invRepo.find({ where: { teamId } }),
      this.logRepo.find({ where: { teamId } }),
    ]);

    const totalOrders = orders.length || 1;
    const deliveredOrders = orders.filter((o) => o.status === OrderStatus.DELIVERED);
    const completionRate = Math.min(100, Math.round((deliveredOrders.length / totalOrders) * 100));

    let onTimeCount = 0;
    for (const ord of deliveredOrders) {
      const deliveredMin =
        ord.deliveredSimulationMinute !== null && ord.deliveredSimulationMinute !== undefined
          ? Number(ord.deliveredSimulationMinute)
          : currentSimMinute;
      if (deliveredMin <= Number(ord.deadlineSimulationMinute || 999)) {
        onTimeCount++;
      }
    }
    const onTimeDelivery =
      deliveredOrders.length > 0 ? Math.round((onTimeCount / deliveredOrders.length) * 100) : 100;

    const wrongPickCount = logs.filter((l) => l.decisionType === 'WRONG_SKU_PICK_ATTEMPT').length;
    let totalPickedLines = 0;
    let exactLines = 0;
    orders.forEach((o) => {
      if (o.status === OrderStatus.NEW || o.status === OrderStatus.ALLOCATED) return;
      (o.items || []).forEach((it) => {
        totalPickedLines++;
        if (Number(it.pickedQty || 0) === Number(it.requiredQty || 1)) {
          exactLines++;
        }
      });
    });
    const orderAccuracy =
      totalPickedLines + wrongPickCount > 0
        ? Math.round((exactLines / (totalPickedLines + wrongPickCount)) * 1000) / 10
        : 100;

    let totalInvDiff = 0;
    let totalSys = 0;
    for (const inv of inventory) {
      totalInvDiff += Math.abs(inv.systemQty - inv.actualQty);
      totalSys += Math.max(inv.actualQty, 1);
    }
    const inventoryAccuracy = Math.max(
      0,
      Math.min(100, Math.round((1 - totalInvDiff / (totalSys || 1)) * 100)),
    );

    const budget = Number(team?.budget || 20000000);
    const cost = Number(team?.totalCost || 0);
    const costEfficiency = Math.max(0, Math.min(100, Math.round(((budget - cost) / Math.max(1, budget)) * 100)));

    const packLogs = logs.filter((l) => l.decisionType === 'ORDER_PACKING');
    const oversizedPacks = packLogs.filter((l) => l.commandData?.boxSize === 'LARGE').length;
    const greenScore =
      packLogs.length > 0
        ? Math.max(40, Math.round((1 - (oversizedPacks * 0.25) / packLogs.length) * 100))
        : 100;

    const totalScore = Number(
      (onTimeDelivery * 0.45 + completionRate * 0.35 + orderAccuracy * 0.2).toFixed(2),
    );

    score.orderAccuracy = orderAccuracy;
    score.onTimeDelivery = onTimeDelivery;
    score.costEfficiency = costEfficiency;
    score.completionRate = completionRate;
    score.inventoryAccuracy = inventoryAccuracy;
    score.greenScore = greenScore;
    score.totalScore = totalScore;

    await this.scoreRepo.save(score);

    if (team) {
      team.score = totalScore;
      team.profit = Number(team.revenue || 0) - Number(team.totalCost || 0);
      await this.teamRepo.save(team);
    }

    return score;
  }

  async getRoomLeaderboard(roomId: string, currentSimMinute?: number): Promise<LiveLeaderboardEntry[]> {
    const teams = await this.teamRepo.find({ where: { roomId } });
    if (teams.length === 0) return [];

    const entries: Omit<LiveLeaderboardEntry, 'rank'>[] = [];

    for (const team of teams) {
      const [orders, activityLogCount] = await Promise.all([
        this.orderRepo.find({ where: { teamId: team.id } }),
        this.logRepo.count({ where: { teamId: team.id } }),
      ]);
      const delivered = orders.filter((o) => o.status === OrderStatus.DELIVERED);
      const effectiveSimMin = team.isSubmitted && team.submittedSimMinute !== null && team.submittedSimMinute !== undefined
        ? Number(team.submittedSimMinute)
        : currentSimMinute;

      const deliveredLateCount = delivered.filter((o) => {
        if (o.deliveredSimulationMinute !== null && o.deliveredSimulationMinute !== undefined) {
          return Number(o.deliveredSimulationMinute) > Number(o.deadlineSimulationMinute || 999);
        }
        return false;
      }).length;

      const undeliveredLateCount = orders.filter((o) => {
        if (o.status === OrderStatus.FAILED_DELIVERY) return true;
        if (
          effectiveSimMin !== undefined &&
          o.status !== OrderStatus.DELIVERED &&
          o.status !== OrderStatus.CANCELLED
        ) {
          return effectiveSimMin > Number(o.deadlineSimulationMinute || 999);
        }
        return false;
      }).length;

      const lateCount = deliveredLateCount + undeliveredLateCount;
      const onTimeDeliveredCount = Math.max(0, delivered.length - deliveredLateCount);
      const onTimeRate =
        delivered.length > 0 ? Math.round((onTimeDeliveredCount / delivered.length) * 100) : 100;

      const completionTimeMs =
        team.isSubmitted && team.submittedAt
          ? new Date(team.submittedAt).getTime()
          : delivered.length > 0
            ? Math.max(...delivered.map((o) => new Date(o.deliveredAt || o.updatedAt).getTime()))
            : Number.MAX_SAFE_INTEGER;

      const revenue = Number(team.revenue || 0);
      const totalCost = Number(team.totalCost || 0);
      const profit = revenue - totalCost;
      const judgeScore100 =
        team.finalJudgeScore !== null && team.finalJudgeScore !== undefined
          ? Number(team.finalJudgeScore)
          : null;
      const judgeScore10 =
        judgeScore100 !== null ? Math.round((judgeScore100 / 10) * 100) / 100 : null;

      entries.push({
        teamId: team.id,
        name: team.name,
        revenue,
        totalCost,
        profit,
        ordersTotal: orders.length,
        ordersDelivered: delivered.length,
        ordersLate: lateCount,
        onTimeRate,
        completionTimeMs,
        score: Number(team.score || 0),
        isSubmitted: Boolean(team.isSubmitted),
        submittedAt: team.submittedAt || null,
        submittedElapsedSeconds: team.submittedElapsedSeconds ?? null,
        submittedSimMinute: team.submittedSimMinute ?? null,
        submittedBy: team.submittedBy || null,
        judgeScore10,
        judgeScore100,
        activityLogCount,
      });
    }

    entries.sort((a, b) => {
      if (b.profit !== a.profit) return b.profit - a.profit;
      if (b.onTimeRate !== a.onTimeRate) return b.onTimeRate - a.onTimeRate;
      if (a.completionTimeMs !== b.completionTimeMs) return a.completionTimeMs - b.completionTimeMs;
      return b.ordersDelivered - a.ordersDelivered;
    });

    return entries.map((entry, idx) => ({
      rank: idx + 1,
      ...entry,
    }));
  }

  async getRoomJudgeReport(roomId: string): Promise<RoomJudgeReport> {
    const room = await this.roomRepo.findOne({
      where: { id: roomId },
      relations: ['teams', 'teams.members'],
    });
    if (!room) {
      throw new Error('Room not found');
    }

    const cfg = room.configSnapshot || {};
    const maxMembersPerTeam = Math.max(1, Math.min(5, Number(cfg.maxMembersPerTeam || 3)));
    const roleWeightPct = Math.max(0, Math.min(100, Number(cfg.scoringWeights?.individualRoleWeightPct ?? 70)));
    const teamWeightPct = 100 - roleWeightPct;
    const soloProcessWeightPct = Math.max(0, Math.min(100, Number(cfg.scoringWeights?.soloProcessWeightPct ?? 100)));
    const soloOutcomeWeightPct = 100 - soloProcessWeightPct;
    const rawSoloStage = cfg.scoringWeights?.soloStageWeights || {};
    const soloStageWeights = {
      role1: Number(rawSoloStage.role1 ?? 20),
      role2: Number(rawSoloStage.role2 ?? 20),
      role3: Number(rawSoloStage.role3 ?? 20),
      role4: Number(rawSoloStage.role4 ?? 20),
      role5: Number(rawSoloStage.role5 ?? 20),
    };
    const customRubrics = cfg.scoringWeights?.roleRubrics || {};
    const r1W = {
      defectDetection: Number(customRubrics?.role1?.defectDetection ?? 35),
      defectResolution: Number(customRubrics?.role1?.defectResolution ?? 30),
      poReconciliation: Number(customRubrics?.role1?.poReconciliation ?? 20),
      receivingSpeed: Number(customRubrics?.role1?.receivingSpeed ?? 15),
    };
    const r2W = {
      slotting: Number(customRubrics?.role2?.slotting ?? 35),
      replenishment: Number(customRubrics?.role2?.replenishment ?? 25),
      expiryMgmt: Number(customRubrics?.role2?.expiryMgmt ?? 15),
      padClearance: Number(customRubrics?.role2?.padClearance ?? 15),
      inventoryAccuracy: Number(customRubrics?.role2?.inventoryAccuracy ?? 10),
    };
    const r3W = {
      slackPriority: Number(customRubrics?.role3?.slackPriority ?? 30),
      pickAccuracy: Number(customRubrics?.role3?.pickAccuracy ?? 25),
      fefoCompliance: Number(customRubrics?.role3?.fefoCompliance ?? 20),
      pickEfficiency: Number(customRubrics?.role3?.pickEfficiency ?? 15),
      shortageHandling: Number(customRubrics?.role3?.shortageHandling ?? 10),
    };
    const r4W = {
      beltKcs: Number(customRubrics?.role4?.beltKcs ?? 30),
      stagingSlots: Number(customRubrics?.role4?.stagingSlots ?? 30),
      handoverManifest: Number(customRubrics?.role4?.handoverManifest ?? 15),
      conveyorPace: Number(customRubrics?.role4?.conveyorPace ?? 15),
      stagingCapacity: Number(customRubrics?.role4?.stagingCapacity ?? 10),
    };
    const r5W = {
      transportCost: Number(customRubrics?.role5?.transportCost ?? 25),
      routeConsolidation: Number(customRubrics?.role5?.routeConsolidation ?? 25),
      departureTiming: Number(customRubrics?.role5?.departureTiming ?? 20),
      incidentHandling: Number(customRubrics?.role5?.incidentHandling ?? 20),
      riskBuffer: Number(customRubrics?.role5?.riskBuffer ?? 10),
    };
    const currentSimMinute = Math.floor((room.elapsedSeconds || 0) / 60);
    const leaderboard = await this.getRoomLeaderboard(roomId, currentSimMinute);

    const teamReports: JudgeTeamReport[] = [];

    for (const team of room.teams || []) {
      const lbEntry = leaderboard.find((l) => l.teamId === team.id);
      const rank = lbEntry?.rank || 1;

      const [locations, inventory, orders, logs, trips, vehicles, incidents, purchaseOrders] = await Promise.all([
        this.locRepo.find({ where: { teamId: team.id } }),
        this.invRepo.find({ where: { teamId: team.id } }),
        this.orderRepo.find({ where: { teamId: team.id }, relations: ['items'] }),
        this.logRepo.find({ where: { teamId: team.id }, order: { createdAt: 'ASC' } }),
        this.tripRepo.find({ where: { teamId: team.id } }),
        this.vehicleRepo.find({ where: { teamId: team.id } }),
        this.incidentRepo.find({ where: { teamId: team.id } }),
        this.poRepo.find({ where: { teamId: team.id } }),
      ]);

      const members = team.members || [];
      const isSoloTeam = maxMembersPerTeam === 1 || members.length === 1;

      const inboundQcLogs = logs.filter((l) => l.decisionType === 'INBOUND_QC_INSPECT');
      const inboundResolveLogs = logs.filter((l) => l.decisionType === 'INBOUND_QC_RESOLVE');
      const beltDefectLogs = logs.filter(
        (l) =>
          l.decisionType === 'DEFECT_HANDLING' ||
          l.decisionType === 'CARGO_DEFECT_RESOLVE' ||
          l.decisionType === 'CARGO_DEFECT_RETURN_SHELF',
      );
      const beltHandoverLogs = logs.filter((l) => l.decisionType === 'BELT_KCS_STAGING_HANDOVER');
      const slottingLogs = logs.filter(
        (l) => l.decisionType === 'WAREHOUSE_SLOTTING' || l.decisionType === 'WAREHOUSE_ASSIGN',
      );
      const inboundOrderLogs = logs.filter(
        (l) =>
          l.decisionType === 'INBOUND_PURCHASE' ||
          l.decisionType === 'DIRECT_INBOUND_ORDER' ||
          l.decisionType === 'PURCHASE_ORDER_CREATE',
      );
      const pickLogs = logs.filter((l) => l.decisionType === 'ORDER_PICKING');
      const wrongPickLogs = logs.filter((l) => l.decisionType === 'WRONG_SKU_PICK_ATTEMPT');
      const packLogs = logs.filter((l) => l.decisionType === 'ORDER_PACKING');
      const dispatchLogs = logs.filter(
        (l) =>
          l.decisionType === 'DISPATCH_TRIP' ||
          l.decisionType === 'CALL_VEHICLE' ||
          l.decisionType === 'RECALL_VEHICLE' ||
          l.decisionType === 'ASSIGN_ORDERS_TO_VEHICLE' ||
          l.decisionType === 'DEPART_VEHICLE' ||
          l.decisionType === 'COMPLETE_TRIP_DELIVERY' ||
          l.decisionType === 'TRANSPORT_DISPATCH' ||
          l.decisionType === 'TRANSPORT_ASSIGN_ORDERS' ||
          l.decisionType === 'TRANSPORT_DEPART' ||
          l.decisionType === 'TRANSPORT_CALL_VEHICLE',
      );
      const incidentLogs = logs.filter(
        (l) => l.decisionType === 'RESOLVE_INCIDENT' || l.decisionType === 'INCIDENT_RESPONSE',
      );

      const uninspectedOnRacks = inventory.filter(
        (inv) =>
          inv.locationId &&
          (inv.inboundQcStatus === 'FAILED_QC' ||
            (Boolean(inv.leakedThroughQuickApprove) && Number(inv.hiddenDefectQty || 0) > 0)),
      );
      const leakedThroughQcLogsCount = inboundQcLogs.reduce(
        (sum, l) => sum + Math.max(0, Number(l.afterData?.leakedDefectQty || 0)),
        0,
      );
      const leakedCaughtByRole4 = beltDefectLogs.filter(
        (l) => Boolean(l.commandData?.leakedFromRole1 || l.afterData?.leakedFromRole1),
      ).length;
      const leakedMissedByRole4 = beltHandoverLogs.filter(
        (l) => Boolean(l.afterData?.missedHiddenDefect),
      ).length;
      const leakedDefectsCaughtByRole4 = Math.max(leakedCaughtByRole4, beltDefectLogs.length);
      const totalLeakedDefectsByRole1 = Math.max(
        leakedThroughQcLogsCount,
        uninspectedOnRacks.length + leakedCaughtByRole4 + leakedMissedByRole4,
      );

      const r1Evidence: string[] = [];
      const r1CrossCredits: string[] = [];
      const hasR1Activity = inboundQcLogs.length > 0 || inboundResolveLogs.length > 0;

      let r1DefectScore: number | null = null;
      let r1DefectActual = 'Chưa thực hiện kiểm định lô hàng đầu vào';
      let r1DefectBenchmark = '';
      const r1DefectReasons: JudgeDeductionItem[] = [];
      if (hasR1Activity) {
        let totalInspectedLots = 0;
        let trueDefectsDetected = 0;
        let falseAlarms = 0;
        let quickApproveCount = 0;
        inboundQcLogs.forEach((l) => {
          const isQuick = Boolean(l.commandData?.quickApprove || l.afterData?.quickApprove);
          if (isQuick) {
            quickApproveCount++;
          }
          const results: any[] = l.afterData?.results || [];
          totalInspectedLots += Math.max(1, results.length);
          results.forEach((r) => {
            if (r.status === 'FAILED_QC' && Number(r.defectQty || 0) > 0) {
              trueDefectsDetected += Number(r.defectQty || 1);
            } else if (r.status === 'FAILED_QC' && Number(r.defectQty || 0) === 0) {
              falseAlarms++;
              r1DefectReasons.push({
                actionLabel: `Báo lỗi nhầm mã ${r.skuCode || 'SKU'}`,
                reason: 'Đánh dấu hàng lỗi nhưng thực tế không có thùng lỗi (giảm độ chính xác Precision).',
                simMinute: l.simulationMinute,
                impactNote: 'Báo nhầm (False Alarm)',
              });
            }
            const leakedHere = Number(r.leakedDefectQty || 0);
            if (leakedHere > 0) {
              r1DefectReasons.push({
                actionLabel: isQuick
                  ? `Duyệt KCS nhanh mã ${r.skuCode || 'SKU'}`
                  : `Duyệt đạt mã ${r.skuCode || 'SKU'} khi chưa phát hiện lỗi`,
                reason: isQuick
                  ? `Bấm "Duyệt nhanh" bỏ qua bước mở nắp & quét RFID khiến ${leakedHere} thùng hàng lỗi lọt vào kho.`
                  : `Cho qua ${leakedHere} thùng có lỗi ẩn mà không phát hiện/cách ly.`,
                simMinute: l.simulationMinute,
                impactNote: `Bỏ lọt ${leakedHere} thùng lỗi`,
              });
            }
          });
        });
        const missedByR1 = totalLeakedDefectsByRole1;
        if (missedByR1 > 0 && r1DefectReasons.length === 0) {
          r1DefectReasons.push({
            actionLabel: 'Bỏ lọt hàng lỗi đầu vào',
            reason: `Có ${missedByR1} thùng lỗi ẩn đi qua Bãi Nhập lên kệ kho${leakedCaughtByRole4 > 0 ? ` (Role 4 đã phát hiện ${leakedCaughtByRole4} thùng tại băng chuyền)` : ''}.`,
            impactNote: `Bỏ lọt ${missedByR1} thùng`,
          });
        }
        const recall =
          trueDefectsDetected + missedByR1 > 0
            ? trueDefectsDetected / (trueDefectsDetected + missedByR1)
            : 1.0;
        const precision =
          trueDefectsDetected + falseAlarms > 0
            ? trueDefectsDetected / (trueDefectsDetected + falseAlarms)
            : 1.0;
        const fScore = 0.6 * recall + 0.4 * precision;
        r1DefectScore = this.normalizeMetric(fScore, 1.0, 0.25);
        r1DefectBenchmark = `Chỉ số tổng hợp F = 0.6 × Recall (${Math.round(recall * 100)}%) + 0.4 × Precision (${Math.round(precision * 100)}%) = ${(fScore * 100).toFixed(1)}%  |  Tối ưu (100%): 100%  |  Mức 0%: ≤ 25%`;
        r1DefectActual = `Kiểm định ${totalInspectedLots} lượt (Duyệt nhanh: ${quickApproveCount}) • Phát hiện ${trueDefectsDetected} thùng lỗi, bỏ lọt ${missedByR1} thùng`;
        r1Evidence.push(
          `[Phát hiện lỗi ${r1W.defectDetection}đ] ${r1DefectActual} → ${r1DefectScore}/100đ`,
        );
        if (missedByR1 > 0) {
          r1CrossCredits.push(
            leakedCaughtByRole4 > 0
              ? `Bị phạt nặng do duyệt nhanh làm lọt ${missedByR1} thùng lỗi vào kho (Role 4 phát hiện ${leakedCaughtByRole4} thùng tại KCS xuất)!`
              : `Bị phạt nặng do duyệt nhanh làm lọt ${missedByR1} thùng hàng lỗi ẩn lên kệ kho!`,
          );
        }
      }

      let r1ResolutionScore: number | null = null;
      let r1ResolutionActual = 'Không phát sinh lô hàng lỗi tại Bãi Nhập (N/A — tự động chia lại trọng số)';
      let r1ResolutionBenchmark = '';
      const r1ResolutionReasons: JudgeDeductionItem[] = [];
      const failedPendingOnPad = inventory.filter(
        (i) => !i.locationId && i.inboundQcStatus === 'FAILED_QC' && Number(i.actualQty || 0) > 0,
      );
      if (inboundResolveLogs.length > 0) {
        let totalRegretRatio = 0;
        inboundResolveLogs.forEach((l) => {
          const act = l.commandData?.action;
          const sku = l.commandData?.skuCode || 'SKU';
          const qty = Number(l.commandData?.defectQty || 1);
          const optScore = act === 'RETURN_SUPPLIER' ? 1.0 : act === 'REWORK' ? 0.88 : 0.45;
          totalRegretRatio += optScore;
          if (act === 'REWORK') {
            r1ResolutionReasons.push({
              actionLabel: `Xử lý ${sku} (${qty} thùng): Chọn "Bọc lại vỏ" (-${(qty * 25000).toLocaleString('vi-VN')}đ)`,
              reason: 'Phương án Bọc lại tốn 25.000đ/thùng (hiệu quả 88%) thay vì Trả lại NCC (RTV hoàn tiền 100% — hiệu quả 100%).',
              simMinute: l.simulationMinute,
              impactNote: 'Hiệu quả chi phí 88%',
            });
          } else if (act === 'SCRAP') {
            r1ResolutionReasons.push({
              actionLabel: `Xử lý ${sku} (${qty} thùng): Chọn "Tiêu hủy" (-${(qty * 15000).toLocaleString('vi-VN')}đ + mất vốn hàng)`,
              reason: 'Tiêu hủy làm mất toàn bộ giá trị vốn lô hàng kèm phí xử lý (chỉ đạt 45% hiệu quả chi phí so với Trả NCC RTV).',
              simMinute: l.simulationMinute,
              impactNote: 'Hiệu quả chi phí 45%',
            });
          }
          r1Evidence.push(
            `[Xử lý hàng lỗi] Lô ${sku} (${qty} thùng): chọn phương án ${act} → Hiệu quả chi phí ${Math.round(optScore * 100)}%`,
          );
        });
        failedPendingOnPad.forEach((f) => {
          r1ResolutionReasons.push({
            actionLabel: `Chưa xử lý lô lỗi ${f.skuCode} (${f.actualQty} thùng)`,
            reason: 'Đã gắn nhãn hàng lỗi nhưng vẫn để tồn đọng tại Bãi Nhập, chưa hoàn trả NCC hoặc tiêu hủy/bọc lại.',
            impactNote: 'Tồn đọng chưa xử lý',
          });
        });
        const pendingPenalty = failedPendingOnPad.length > 0 ? failedPendingOnPad.length / (inboundResolveLogs.length + failedPendingOnPad.length) : 0;
        const avgRatio = Math.max(0, (totalRegretRatio / inboundResolveLogs.length) * (1 - pendingPenalty));
        r1ResolutionScore = this.normalizeMetric(avgRatio, 1.0, 0.2);
        r1ResolutionBenchmark = `Tỷ lệ tối ưu chi phí thực tế: ${(avgRatio * 100).toFixed(0)}%  |  Tối ưu (100%): 100% (Trả NCC RTV)  |  Mức 0%: ≤ 20%`;
        r1ResolutionActual = `Đã xử lý ${inboundResolveLogs.length} lô lỗi (tồn đọng chưa xử lý: ${failedPendingOnPad.length}) • Tỷ lệ tối ưu chi phí ${(avgRatio * 100).toFixed(0)}%`;
      } else if (failedPendingOnPad.length > 0) {
        r1ResolutionScore = 0;
        r1ResolutionActual = `Còn ${failedPendingOnPad.length} lô lỗi đã phát hiện nhưng chưa xử lý tại Bãi Nhập`;
        r1ResolutionBenchmark = `Đã xử lý 0/${failedPendingOnPad.length} lô lỗi tồn đọng trên Bãi Nhập`;
        failedPendingOnPad.forEach((f) => {
          r1ResolutionReasons.push({
            actionLabel: `Lô lỗi ${f.skuCode} (${f.actualQty} thùng) bị bỏ quên`,
            reason: 'Đã phát hiện lỗi nhưng không thực hiện bước Trả NCC / Bọc lại / Tiêu hủy trước khi kết thúc.',
            impactNote: 'Chưa xử lý',
          });
        });
        r1Evidence.push(`[Cảnh báo] Còn ${failedPendingOnPad.length} lô FAILED_QC chưa xử lý RTV/Bọc lại`);
      }

      let r1ReconcileScore: number | null = null;
      let r1ReconcileActual = 'Chưa đối chiếu PO / RFID';
      let r1ReconcileBenchmark = '';
      const r1ReconcileReasons: JudgeDeductionItem[] = [];
      if (hasR1Activity) {
        const allSkusSet = new Set(inventory.map((i) => i.skuCode));
        const totalInboundSkus = Math.max(1, allSkusSet.size);
        const inspectedSkus = new Set<string>();
        inboundQcLogs.forEach((l) => {
          (l.commandData?.skuCodes || []).forEach((s: string) => inspectedSkus.add(s));
          (l.afterData?.results || []).forEach((r: any) => {
            if (r?.skuCode) inspectedSkus.add(r.skuCode);
          });
        });
        allSkusSet.forEach((s) => {
          if (!inspectedSkus.has(s)) {
            r1ReconcileReasons.push({
              actionLabel: `Mã ${s} chưa được kiểm đếm / đối chiếu`,
              reason: 'Chưa ghi nhận lượt kiểm tra KCS đầu vào nào cho mã hàng này.',
              impactNote: 'Thiếu đối chiếu',
            });
          }
        });
        const coverage = Math.min(1, inspectedSkus.size / totalInboundSkus);
        r1ReconcileScore = this.normalizeMetric(coverage, 1.0, 0.0);
        r1ReconcileBenchmark = `Độ phủ kiểm đếm: ${inspectedSkus.size}/${totalInboundSkus} mã SKU (${Math.round(coverage * 100)}%)  |  Tối ưu (100%): 100% mã SKU nhập`;
        r1ReconcileActual = `Đã đối chiếu RFID & kiểm đếm ${inspectedSkus.size}/${totalInboundSkus} mã SKU nhập (${Math.round(coverage * 100)}%)`;
        r1Evidence.push(`[Đối chiếu nhập ${r1W.poReconciliation}đ] ${r1ReconcileActual}`);
      }

      let r1SpeedScore: number | null = null;
      let r1SpeedActual = 'Chưa có dữ liệu tốc độ KCS đầu vào';
      let r1SpeedBenchmark = '';
      const r1SpeedReasons: JudgeDeductionItem[] = [];
      if (hasR1Activity) {
        const uninspectedPadRows = inventory.filter(
          (i) => !i.locationId && i.inboundQcStatus === 'PENDING_QC' && Number(i.actualQty) > 0,
        );
        const uninspectedPadCount = uninspectedPadRows.length;
        const inspectedCount = inboundQcLogs.reduce(
          (sum, l) => sum + Math.max(1, (l.afterData?.results || []).length),
          0,
        );
        uninspectedPadRows.forEach((u) => {
          r1SpeedReasons.push({
            actionLabel: `Lô ${u.skuCode} còn tồn ${u.actualQty} thùng Chờ KCS`,
            reason: 'Vẫn còn hàng nằm chờ kiểm định trên Bãi Nhập khi kết thúc phiên thi.',
            impactNote: `Tồn ${u.actualQty} thùng`,
          });
        });
        const clearanceRatio = inspectedCount / Math.max(1, inspectedCount + uninspectedPadCount);
        r1SpeedScore = this.normalizeMetric(clearanceRatio, 1.0, 0.1);
        r1SpeedBenchmark = `Tỷ lệ giải phóng bãi nhập: ${Math.round(clearanceRatio * 100)}% (${inspectedCount} đã KCS / ${uninspectedPadCount} còn tồn)  |  Tối ưu: 100%`;
        r1SpeedActual =
          uninspectedPadCount === 0
            ? `Giải phóng KCS 100% (${inspectedCount} lô đã kiểm định, 0 lô tồn đọng trên Bãi Nhập)`
            : `Đã KCS ${inspectedCount} lô • Còn ${uninspectedPadCount} lô chờ KCS trên Bãi Nhập`;
        r1Evidence.push(`[Tốc độ tiếp nhận ${r1W.receivingSpeed}đ] ${r1SpeedActual} → ${r1SpeedScore}/100đ`);
      }

      const r1GateTriggered = uninspectedOnRacks.length > 0 || totalLeakedDefectsByRole1 > 0;
      const r1GateReason = r1GateTriggered
        ? leakedCaughtByRole4 > 0
          ? `GATE VI PHẠM: Lạm dụng duyệt nhanh làm lọt ${totalLeakedDefectsByRole1} thùng hàng lỗi vào kho (Role 4 đã bắt ${leakedCaughtByRole4} thùng lỗi tại KCS xuất)!`
          : `GATE VI PHẠM: Để lọt ${totalLeakedDefectsByRole1} thùng hàng lỗi vào kho mà không kiểm tra/cách ly!`
        : null;

      const role1Card = this.finalizeRoleScorecard(
        {
          roleCode: SimulationRole.CEO,
          roleIndex: 1,
          roleTitle: 'Role 1 · Tiếp nhận & KCS đầu vào, xử lý hàng lỗi',
          roleSubtitle: 'Khu Hàng Nhập & Cổng Trả Hàng Lỗi (RTV)',
          assignedMembers: members
            .filter((m) => m.role === SimulationRole.CEO || isSoloTeam)
            .map((m) => ({ id: m.id, userId: m.userId, userName: m.userName })),
          gateTriggered: r1GateTriggered,
          gateReason: r1GateReason,
          gatePenaltyPoints: r1GateTriggered ? Math.min(50, 30 + totalLeakedDefectsByRole1 * 10) : 0,
          naiveBotScore10: 5.5,
          crossRoleCredits: r1CrossCredits,
          evidenceTrail:
            r1Evidence.length > 0
              ? r1Evidence
              : ['Chưa ghi nhận thao tác KCS đầu vào từ sinh viên đảm nhận Role 1.'],
        },
        [
          {
            key: 'R1_DEFECT_DETECTION',
            title: 'Phát hiện lỗi (0.6×Recall + 0.4×Precision)',
            weight: r1W.defectDetection,
            normalizedScore: r1DefectScore,
            naiveBotScore: 54,
            formulaDesc: '0.6 × Recall + 0.4 × Precision trên các lô nhập (bỏ lọt phạt nặng hơn loại nhầm)',
            actualSummary: r1DefectActual,
            optimalSummary: 'Mở nắp kiểm tra & quét RFID từng thùng để phát hiện 100% hàng lỗi, không lạm dụng Duyệt nhanh',
            benchmarkText: r1DefectBenchmark,
            deductionReasons: r1DefectReasons,
          },
          {
            key: 'R1_DEFECT_RESOLUTION',
            title: 'Xử lý hàng lỗi (Regret chi phí RTV / Bọc lại / Hủy)',
            weight: r1W.defectResolution,
            normalizedScore: r1ResolutionScore,
            naiveBotScore: 52,
            formulaDesc: '1 − (Chi phí chọn − Tốt nhất) / (Tệ nhất − Tốt nhất)',
            actualSummary: r1ResolutionActual,
            optimalSummary: 'Ưu tiên Hoàn trả NCC (RTV, hoàn 100% vốn) cho lỗi từ NCC; chỉ Bọc lại (-25k) khi vỏ móp nhẹ',
            benchmarkText: r1ResolutionBenchmark,
            deductionReasons: r1ResolutionReasons,
          },
          {
            key: 'R1_PO_RECONCILIATION',
            title: 'Đối chiếu nhập (SKU, Số lượng, HSD với PO)',
            weight: r1W.poReconciliation,
            normalizedScore: r1ReconcileScore,
            naiveBotScore: 58,
            formulaDesc: 'Tỷ lệ lô nhập được quét RFID & kiểm đếm khớp thực tế trước khi nhập kho',
            actualSummary: r1ReconcileActual,
            optimalSummary: 'Đối chiếu 100% mã SKU, số lượng thùng và HSD ngay tại Bãi Nhập',
            benchmarkText: r1ReconcileBenchmark,
            deductionReasons: r1ReconcileReasons,
          },
          {
            key: 'R1_RECEIVING_SPEED',
            title: 'Tốc độ tiếp nhận & Chống ứ bãi nhập',
            weight: r1W.receivingSpeed,
            normalizedScore: r1SpeedScore,
            naiveBotScore: 60,
            formulaDesc: 'Tỷ lệ giải phóng lô chờ KCS trên Bãi Tập Kết Nhập (BN-01..BN-18)',
            actualSummary: r1SpeedActual,
            optimalSummary: 'Hoàn tất KCS ngay khi NV bốc xếp hạ hàng xuống Bãi Nhập (0 lô tồn đọng)',
            benchmarkText: r1SpeedBenchmark,
            deductionReasons: r1SpeedReasons,
          },
        ],
      );

      const r2Evidence: string[] = [];
      const r2CrossCredits: string[] = [];
      const rackInventory = inventory.filter((i) => Boolean(i.locationId));
      const locMap = new Map<string, WarehouseLocation>();
      locations.forEach((l) => locMap.set(l.id, l));
      const locByCodeMap = new Map<string, WarehouseLocation>();
      locations.forEach((l) => locByCodeMap.set(l.code, l));

      const hasR2Activity =
        slottingLogs.length > 0 ||
        rackInventory.length > 0 ||
        inboundOrderLogs.length > 0 ||
        purchaseOrders.length > 0 ||
        logs.some((l) => l.decisionType === 'INVENTORY_AUDIT');

      let r2SlottingScore: number | null = null;
      let r2SlottingActual = 'Chưa xếp thùng hàng nào từ Bãi Nhập lên kệ Khu 1';
      let r2SlottingBenchmark = '';
      const r2SlottingReasons: JudgeDeductionItem[] = [];
      let r2HeavyOnHighTierGate = false;
      if (slottingLogs.length > 0 || rackInventory.length > 0) {
        let actualCostSum = 0;
        let optimalCostSum = 0;
        let worstCostSum = 0;
        let evaluatedItems = 0;
        const maxRow = Math.max(4, ...locations.map((l) => Number(l.row || 1)));
        const suboptimalPlacements: Array<{ extraCost: number; item: JudgeDeductionItem }> = [];

        const evaluateSlotPlacement = (
          skuCode: string,
          category: string,
          locCode: string,
          rowNum: number,
          tierNum: number,
          unitWeightKg?: number,
          simMinute?: number | null,
        ) => {
          evaluatedItems++;
          const cat = String(category || 'B').toUpperCase();
          const catLetter = cat.includes('A') ? 'A' : cat.includes('C') ? 'C' : 'B';
          const freqWeight = catLetter === 'A' ? 3.0 : catLetter === 'B' ? 1.8 : 1.0;
          const tierFactor = tierNum === 1 ? 1.0 : tierNum === 2 ? 1.25 : 1.6;
          const optimalRow = catLetter === 'A' ? 1 : catLetter === 'B' ? 2 : 3;

          const itemActualCost = freqWeight * rowNum * tierFactor;
          const itemOptimalCost = freqWeight * optimalRow * 1.0;
          const itemWorstCost = freqWeight * maxRow * 1.6;

          actualCostSum += itemActualCost;
          optimalCostSum += itemOptimalCost;
          worstCostSum += itemWorstCost;

          if (itemActualCost > itemOptimalCost * 1.05) {
            const extraCost = itemActualCost - itemOptimalCost;
            const detailParts: string[] = [];
            if (rowNum > optimalRow) detailParts.push(`đặt ở dãy R0${rowNum} xa cửa hơn chuẩn R0${optimalRow}`);
            if (tierNum > 1) detailParts.push(`đặt ở tầng T0${tierNum} (hệ số ×${tierFactor}) thay vì T01`);
            suboptimalPlacements.push({
              extraCost,
              item: {
                actionLabel: `Xếp ${skuCode} (Nhóm ${catLetter}) vào ô ${locCode}·T0${tierNum}`,
                reason: detailParts.length > 0
                  ? `Hàng nhóm ${catLetter} ${detailParts.join(' và ')}, làm tăng quãng đường lấy hàng của AMR.`
                  : `Vị trí ${locCode}·T0${tierNum} có chi phí di chuyển cao hơn chuẩn tối ưu R0${optimalRow}·T01.`,
                simMinute,
                impactNote: `Chi phí ${itemActualCost.toFixed(1)} vs chuẩn ${itemOptimalCost.toFixed(1)}`,
              },
            });
          }

          if (r2Evidence.length < 12) {
            if (catLetter === 'A' && (rowNum >= 3 || tierNum === 3)) {
              r2Evidence.push(
                `[Slotting] ${skuCode} (Nhóm A - xuất nhanh) xếp tại ${locCode}·T0${tierNum} (xa cửa/tầng cao; chuẩn tối ưu R01·T01)`,
              );
            } else if (catLetter === 'A' && rowNum === 1 && tierNum === 1) {
              r2Evidence.push(
                `[Slotting Tối Ưu] ${skuCode} (Nhóm A) xếp chuẩn tại ${locCode}·T01 gần băng chuyền xuất`,
              );
            }
          }

          const skuCfg = (cfg.skus || []).find((s: any) => s.skuCode === skuCode);
          const wt = Number(unitWeightKg ?? skuCfg?.unitWeightKg ?? 1);
          if (wt >= 15 && tierNum >= 3) {
            r2HeavyOnHighTierGate = true;
            r2Evidence.push(
              `[GATE VI PHẠM] Hàng nặng ${skuCode} (${wt}kg) xếp ở tầng cao T0${tierNum} tại ${locCode}!`,
            );
          }
        };

        if (slottingLogs.length > 0) {
          slottingLogs.forEach((l) => {
            const skuCode = String(l.commandData?.skuCode || l.afterData?.assignedSku || 'SKU');
            const locCode = String(l.commandData?.locationCode || l.afterData?.locationCode || 'R01-C01');
            const locRec = locByCodeMap.get(locCode);
            const rowNum = Number(
              l.afterData?.row ?? l.commandData?.row ?? locRec?.row ?? (Number(locCode.match(/R0?(\d+)/i)?.[1]) || 1),
            );
            const tierNum = Number(l.afterData?.tier ?? l.commandData?.tier ?? 1);
            const skuCfg = (cfg.skus || []).find((s: any) => s.skuCode === skuCode);
            const invMatch = inventory.find((i) => i.skuCode === skuCode);
            const cat = String(l.afterData?.category || invMatch?.category || skuCfg?.category || 'B');
            const wt = l.afterData?.unitWeightKg ?? invMatch?.unitWeightKg ?? skuCfg?.unitWeightKg;
            evaluateSlotPlacement(skuCode, cat, locCode, rowNum, tierNum, wt, l.simulationMinute);
          });
        } else {
          rackInventory.forEach((inv) => {
            const loc = inv.locationId ? locMap.get(inv.locationId) : undefined;
            if (!loc) return;
            evaluateSlotPlacement(
              inv.skuCode,
              inv.category,
              loc.code,
              Number(loc.row || 1),
              Number(inv.tier || 1),
              Number(inv.unitWeightKg || 1),
              null,
            );
          });
        }

        if (evaluatedItems > 0) {
          r2SlottingScore = this.normalizeMetric(actualCostSum, optimalCostSum, worstCostSum);
          r2SlottingBenchmark = `Tổng chi phí lấy hàng kỳ vọng: ${actualCostSum.toFixed(1)}  |  Tối ưu (100%): ≤ ${optimalCostSum.toFixed(1)}  |  Kém nhất (0%): ≥ ${worstCostSum.toFixed(1)}`;
          r2SlottingActual = `Đánh giá ${evaluatedItems} lượt xếp kệ từ nhật ký • Chi phí quãng đường lấy hàng chuẩn hóa: ${r2SlottingScore}/100đ (Σ thực tế: ${actualCostSum.toFixed(1)} vs tối ưu: ${optimalCostSum.toFixed(1)})`;
          suboptimalPlacements
            .sort((a, b) => b.extraCost - a.extraCost)
            .slice(0, 6)
            .forEach((p) => r2SlottingReasons.push(p.item));
          if (suboptimalPlacements.length > 6) {
            r2SlottingReasons.push({
              actionLabel: `Và ${suboptimalPlacements.length - 6} lượt xếp kệ chưa tối ưu khác`,
              reason: 'Một số thùng khác cũng được đặt ở tầng T02–T03 hoặc dãy xa hơn vị trí chuẩn của nhóm ABC.',
              impactNote: `Tổng ${suboptimalPlacements.length}/${evaluatedItems} lượt lệch chuẩn`,
            });
          }
        }
      }

      let r2ReplenishScore: number | null = null;
      let r2ReplenishActual = 'Không phát sinh tình huống thiếu hàng/chạm ROP cần nhập bổ sung (N/A — tự động chia lại trọng số)';
      let r2ReplenishBenchmark = '';
      const r2ReplenishReasons: JudgeDeductionItem[] = [];
      const pendingOrdersForStockCheck = orders.filter(
        (o) => o.status !== OrderStatus.DELIVERED && o.status !== OrderStatus.CANCELLED,
      );
      const neededBySku = new Map<string, number>();
      pendingOrdersForStockCheck.forEach((o) => {
        (o.items || []).forEach((it) => {
          const rem = Math.max(0, Number(it.requiredQty || 0) - Number(it.pickedQty || 0));
          if (rem > 0) neededBySku.set(it.skuCode, (neededBySku.get(it.skuCode) || 0) + rem);
        });
      });
      const stockBySku = new Map<string, number>();
      inventory.forEach((i) => {
        stockBySku.set(i.skuCode, (stockBySku.get(i.skuCode) || 0) + Number(i.actualQty || 0));
      });
      const trueStockoutSkus = Array.from(neededBySku.entries()).filter(
        ([sku, need]) => (stockBySku.get(sku) || 0) < need,
      );
      const lowSafetySkus = (cfg.skus || []).filter((s: any) => {
        const safety = Number(s.safetyStock || 2);
        return (stockBySku.get(s.skuCode) || 0) < safety;
      });

      trueStockoutSkus.forEach(([sku, need]) => {
        r2ReplenishReasons.push({
          actionLabel: `Đứt hàng (Stockout) mã ${sku}`,
          reason: `Đơn hàng cần ${need} thùng nhưng tồn kho chỉ còn ${stockBySku.get(sku) || 0} thùng — chưa đặt nhập bổ sung kịp thời.`,
          impactNote: `Thiếu ${need - (stockBySku.get(sku) || 0)} thùng`,
        });
      });
      lowSafetySkus.forEach((s: any) => {
        if (!trueStockoutSkus.some(([sku]) => sku === s.skuCode)) {
          r2ReplenishReasons.push({
            actionLabel: `Tồn kho mã ${s.skuCode} tụt dưới mức an toàn`,
            reason: `Hiện còn ${stockBySku.get(s.skuCode) || 0} thùng, thấp hơn tồn an toàn (${Number(s.safetyStock || 2)} thùng).`,
            impactNote: 'Dưới Safety Stock',
          });
        }
      });

      if (inboundOrderLogs.length > 0 || purchaseOrders.length > 0) {
        const count = Math.max(inboundOrderLogs.length, purchaseOrders.length);
        const totalSkusCount = Math.max(1, new Set(inventory.map((i) => i.skuCode)).size);
        const stockoutRate = trueStockoutSkus.length / totalSkusCount;
        r2ReplenishScore = this.normalizeMetric(1 - stockoutRate, 1.0, 0.3);
        r2ReplenishBenchmark = `Tỷ lệ giữ hàng không đứt: ${Math.round((1 - stockoutRate) * 100)}%  |  Tối ưu: 100% (0 SKU đứt hàng)`;
        r2ReplenishActual = `Đã đặt nhập bổ sung ${count} đợt PO/NCC • Số SKU đứt hàng (Stockout): ${trueStockoutSkus.length}/${totalSkusCount}`;
        r2Evidence.push(`[Nhập bổ sung ROP/EOQ ${r2W.replenishment}đ] ${r2ReplenishActual}`);
      } else if (trueStockoutSkus.length > 0 || lowSafetySkus.length > 0) {
        const totalChecked = Math.max(1, (cfg.skus || []).length || new Set(inventory.map((i) => i.skuCode)).size);
        const healthyRatio = Math.max(0, 1 - (trueStockoutSkus.length * 1.5 + lowSafetySkus.length * 0.5) / totalChecked);
        r2ReplenishScore = this.normalizeMetric(healthyRatio, 1.0, 0.2);
        r2ReplenishBenchmark = `Chỉ số an toàn tồn kho: ${Math.round(healthyRatio * 100)}%  |  Tối ưu: 100% (0 SKU đứt/thấp tồn)`;
        r2ReplenishActual = `Có ${trueStockoutSkus.length} SKU đứt hàng và ${lowSafetySkus.length} SKU tụt dưới Safety Stock chưa đặt nhập bổ sung`;
        r2Evidence.push(`[Nhập bổ sung ROP/EOQ ${r2W.replenishment}đ] ${r2ReplenishActual}`);
      }

      let r2ExpiryScore: number | null = null;
      let r2ExpiryActual = 'Chưa có dữ liệu phân bổ HSD trên kệ';
      let r2ExpiryBenchmark = '';
      const r2ExpiryReasons: JudgeDeductionItem[] = [];
      if (slottingLogs.length > 0 || rackInventory.length > 0) {
        let nearExpiryTotal = 0;
        let nearExpiryOnHighTier = 0;
        let totalCheckedLots = 0;
        const nowMs = Date.now();

        if (slottingLogs.length > 0) {
          slottingLogs.forEach((l) => {
            totalCheckedLots++;
            const tierNum = Number(l.afterData?.tier ?? l.commandData?.tier ?? 1);
            const skuCode = String(l.commandData?.skuCode || 'SKU');
            const locCode = String(l.commandData?.locationCode || l.afterData?.locationCode || 'Kệ');
            const invMatch = inventory.find((i) => i.skuCode === skuCode);
            const daysLeft =
              l.afterData?.expirationDaysLeft !== undefined
                ? Number(l.afterData.expirationDaysLeft)
                : invMatch?.expirationDate
                  ? Math.round((new Date(invMatch.expirationDate).getTime() - nowMs) / 86400000)
                  : 180;
            if (daysLeft <= 20) {
              nearExpiryTotal++;
              if (tierNum >= 3) {
                nearExpiryOnHighTier++;
                r2ExpiryReasons.push({
                  actionLabel: `Đặt lô cận date ${skuCode} (còn ${daysLeft} ngày) lên tầng cao ${locCode}·T0${tierNum}`,
                  reason: 'Hàng cận hạn dùng (≤ 20 ngày) cần đặt ở tầng T01–T02 để ưu tiên xuất FEFO nhanh.',
                  simMinute: l.simulationMinute,
                  impactNote: `Tầng T0${tierNum}`,
                });
                r2Evidence.push(
                  `[Quản lý HSD] Lô cận date ${skuCode} (còn ${daysLeft} ngày) đặt ở tầng cao T0${tierNum}`,
                );
              }
            }
          });
        } else {
          rackInventory.forEach((inv) => {
            totalCheckedLots++;
            const daysLeft = inv.expirationDate
              ? Math.round((new Date(inv.expirationDate).getTime() - nowMs) / 86400000)
              : 180;
            if (daysLeft <= 20) {
              nearExpiryTotal++;
              if (Number(inv.tier || 1) >= 3) {
                nearExpiryOnHighTier++;
                r2ExpiryReasons.push({
                  actionLabel: `Lô cận date ${inv.skuCode} (còn ${daysLeft} ngày) nằm ở tầng T0${inv.tier}`,
                  reason: 'Hàng cận date đặt trên tầng cao gây khó khăn khi xuất theo FEFO.',
                  impactNote: `Tầng T0${inv.tier}`,
                });
                r2Evidence.push(
                  `[Quản lý HSD] Lô cận date ${inv.skuCode} (còn ${daysLeft} ngày) đặt ở tầng cao T0${inv.tier}`,
                );
              }
            }
          });
        }

        const ratio =
          nearExpiryTotal > 0
            ? Math.max(0, (nearExpiryTotal - nearExpiryOnHighTier) / nearExpiryTotal)
            : 1.0;
        r2ExpiryScore = this.normalizeMetric(ratio, 1.0, 0.3);
        r2ExpiryBenchmark = `Tỷ lệ tuân thủ tầng thấp cho hàng cận date: ${Math.round(ratio * 100)}%  |  Tối ưu: 100%`;
        r2ExpiryActual =
          nearExpiryOnHighTier === 0
            ? `100% trong ${totalCheckedLots} lượt xếp kệ tuân thủ tách lô & đặt lô cận date (${nearExpiryTotal} lượt) ở tầng thấp`
            : `Có ${nearExpiryOnHighTier}/${nearExpiryTotal} lượt lô cận date bị đặt ở tầng cao T03`;
      }

      let r2ClearPadScore: number | null = null;
      let r2ClearPadActual = 'Chưa giải phóng Bãi Tập Kết Nhập';
      let r2ClearPadBenchmark = '';
      const r2ClearPadReasons: JudgeDeductionItem[] = [];
      if (hasR2Activity) {
        const passedWaitingRows = inventory.filter((i) => !i.locationId && i.inboundQcStatus === 'PASSED_QC' && Number(i.actualQty || 0) > 0);
        const passedWaitingOnPad = passedWaitingRows.reduce((s, i) => s + Number(i.actualQty || 0), 0);
        passedWaitingRows.forEach((r) => {
          r2ClearPadReasons.push({
            actionLabel: `Còn ${r.actualQty} thùng ${r.skuCode} (Đã đạt KCS) chưa đưa lên kệ`,
            reason: 'Hàng đã qua KCS nhưng vẫn tồn trên Bãi Nhập gây chiếm ô tiếp nhận.',
            impactNote: `Tồn bãi ${r.actualQty} thùng`,
          });
        });
        const totalPlacedCartons = Math.max(
          slottingLogs.reduce((s, l) => s + Number(l.commandData?.quantity || 1), 0),
          rackInventory.reduce((s, i) => s + Number(i.actualQty || 0), 0),
        );
        const putawayRatio =
          totalPlacedCartons + passedWaitingOnPad > 0
            ? totalPlacedCartons / (totalPlacedCartons + passedWaitingOnPad)
            : 0;
        r2ClearPadScore = this.normalizeMetric(putawayRatio, 1.0, 0.1);
        r2ClearPadBenchmark = `Tỷ lệ đưa hàng lên kệ: ${Math.round(putawayRatio * 100)}% (${totalPlacedCartons} đã xếp / ${passedWaitingOnPad} còn trên bãi)  |  Tối ưu: 100%`;
        r2ClearPadActual = `Đã đưa lên kệ ${totalPlacedCartons} thùng • Còn chờ trên Bãi Nhập (đã đạt KCS): ${passedWaitingOnPad} thùng (${Math.round(putawayRatio * 100)}%)`;
      }

      let r2AuditScore: number | null = null;
      let r2AuditActual = 'Chưa đối chiếu tồn kho hệ thống & thực tế';
      let r2AuditBenchmark = '';
      const r2AuditReasons: JudgeDeductionItem[] = [];
      if (hasR2Activity) {
        let diffUnits = 0;
        let totalUnits = 0;
        inventory.forEach((i) => {
          const d = Math.abs(Number(i.systemQty || 0) - Number(i.actualQty || 0));
          if (d > 0) {
            r2AuditReasons.push({
              actionLabel: `Lệch tồn kho mã ${i.skuCode}`,
              reason: `Số liệu hệ thống (${i.systemQty} thùng) không khớp tồn thực tế (${i.actualQty} thùng) — chưa kiểm kê cân bằng.`,
              impactNote: `Lệch ${d} thùng`,
            });
          }
          diffUnits += d;
          totalUnits += Math.max(1, Number(i.actualQty || 0));
        });
        const acc = Math.max(0, 1 - diffUnits / Math.max(1, totalUnits));
        r2AuditScore = this.normalizeMetric(acc, 1.0, 0.7);
        r2AuditBenchmark = `Độ khớp tồn kho: ${(acc * 100).toFixed(1)}%  |  Tối ưu (100%): 100%  |  Mức 0%: ≤ 70%`;
        r2AuditActual = `Độ khớp tồn kho Hệ thống vs Thực tế: ${(acc * 100).toFixed(1)}% (Lệch ${diffUnits} thùng)`;
      }

      const role2Card = this.finalizeRoleScorecard(
        {
          roleCode: SimulationRole.INVENTORY_MANAGER,
          roleIndex: 2,
          roleTitle: 'Role 2 · Quản lý tồn kho & sắp xếp hàng lên kệ',
          roleSubtitle: 'Khu 1: Slotting ABC/Tầng Kệ, Quản lý HSD & Nhập bổ sung ROP/EOQ',
          assignedMembers: members
            .filter((m) => m.role === SimulationRole.INVENTORY_MANAGER || isSoloTeam)
            .map((m) => ({ id: m.id, userId: m.userId, userName: m.userName })),
          gateTriggered: r2HeavyOnHighTierGate,
          gateReason: r2HeavyOnHighTierGate
            ? 'GATE VI PHẠM: Đặt hàng nặng lên tầng kệ cao (T03) gây mất an toàn kho!'
            : null,
          gatePenaltyPoints: r2HeavyOnHighTierGate ? 30 : 0,
          naiveBotScore10: 5.4,
          crossRoleCredits: r2CrossCredits,
          evidenceTrail:
            r2Evidence.length > 0
              ? r2Evidence
              : ['Chưa có nhật ký xếp kệ hoặc đặt hàng bổ sung từ Role 2.'],
        },
        [
          {
            key: 'R2_SLOTTING',
            title: 'Slotting — Tối ưu vị trí kệ & tầng kệ',
            weight: r2W.slotting,
            normalizedScore: r2SlottingScore,
            naiveBotScore: 52,
            formulaDesc: 'Σ(Tần suất xuất × Khoảng cách cửa × Hệ số tầng), chuẩn hóa giữa Tối ưu và Tệ nhất',
            actualSummary: r2SlottingActual,
            optimalSummary: 'Xếp hàng nhóm A ở Dãy R01·Tầng 1 gần băng chuyền; nhóm B ở R02·Tầng 1; hạn chế xếp tầng T02–T03 khi tầng T01 còn trống',
            benchmarkText: r2SlottingBenchmark,
            deductionReasons: r2SlottingReasons,
          },
          {
            key: 'R2_REPLENISHMENT',
            title: 'Nhập bổ sung (Thời điểm ROP & Số lượng EOQ)',
            weight: r2W.replenishment,
            normalizedScore: r2ReplenishScore,
            naiveBotScore: 55,
            formulaDesc: 'Chấm điểm đặt hàng tại ngưỡng ROP và lượng đặt EOQ có chặn bởi sức chứa bãi & ngân sách',
            actualSummary: r2ReplenishActual,
            optimalSummary: 'Đặt hàng ngay khi tồn khả dụng chạm ROP, không để đứt hàng (Stockout) và không tràn bãi nhập',
            benchmarkText: r2ReplenishBenchmark,
            deductionReasons: r2ReplenishReasons,
          },
          {
            key: 'R2_EXPIRY_MGMT',
            title: 'Quản lý HSD (Không trộn lô, cận date dễ lấy)',
            weight: r2W.expiryMgmt,
            normalizedScore: r2ExpiryScore,
            naiveBotScore: 56,
            formulaDesc: 'Tỷ lệ lô cận date đặt ở tầng thấp dễ tiếp cận & 0 thùng bị hủy do quá hạn',
            actualSummary: r2ExpiryActual,
            optimalSummary: '100% lô cận date ở Tầng 1-2, tách riêng từng ô kệ (1 thùng = 1 ô)',
            benchmarkText: r2ExpiryBenchmark,
            deductionReasons: r2ExpiryReasons,
          },
          {
            key: 'R2_PAD_CLEARANCE',
            title: 'Giải phóng bãi nhập (Tốc độ Put-away lên kệ)',
            weight: r2W.padClearance,
            normalizedScore: r2ClearPadScore,
            naiveBotScore: 58,
            formulaDesc: 'Tỷ lệ hàng đã đạt KCS được AMR chuyển lên kệ kịp thời, không làm nghẽn Bãi Nhập',
            actualSummary: r2ClearPadActual,
            optimalSummary: 'Đưa 100% thùng PASSED_QC lên kệ ngay sau khi Role 1 duyệt KCS',
            benchmarkText: r2ClearPadBenchmark,
            deductionReasons: r2ClearPadReasons,
          },
          {
            key: 'R2_INVENTORY_ACCURACY',
            title: 'Chính xác tồn kho (Khớp hệ thống & kiểm kê)',
            weight: r2W.inventoryAccuracy,
            normalizedScore: r2AuditScore,
            naiveBotScore: 62,
            formulaDesc: '1 − |Tồn hệ thống − Tồn thực tế| / Tổng tồn',
            actualSummary: r2AuditActual,
            optimalSummary: 'Khớp 100% giữa số liệu WMS và số thùng vật lý trên kệ',
            benchmarkText: r2AuditBenchmark,
            deductionReasons: r2AuditReasons,
          },
        ],
      );

      const r3Evidence: string[] = [];
      const r3CrossCredits: string[] = [];
      const pickedOrLaterOrders = orders.filter(
        (o) => o.status !== OrderStatus.NEW && o.status !== OrderStatus.ALLOCATED,
      );
      const hasR3Activity = pickLogs.length > 0 || pickedOrLaterOrders.length > 0;

      let r3SlackScore: number | null = null;
      let r3SlackActual = 'Chưa điều phối lấy đơn hàng nào';
      let r3SlackBenchmark = '';
      const r3SlackReasons: JudgeDeductionItem[] = [];
      if (hasR3Activity) {
        const orderByCode = new Map<string, Order>();
        orders.forEach((o) => orderByCode.set(o.code, o));

        const firstPickOrderSeq: Order[] = [];
        const seenOrderCodes = new Set<string>();
        pickLogs.forEach((l) => {
          const code = String(l.commandData?.orderCode || l.beforeData?.orderCode || '');
          const ord = orderByCode.get(code);
          if (ord && !seenOrderCodes.has(code)) {
            seenOrderCodes.add(code);
            firstPickOrderSeq.push(ord);
          }
        });

        let pairsTotal = 0;
        let pairsCorrect = 0;
        for (let i = 0; i < firstPickOrderSeq.length; i++) {
          for (let j = i + 1; j < firstPickOrderSeq.length; j++) {
            const a = firstPickOrderSeq[i];
            const b = firstPickOrderSeq[j];
            if (Number(a.deadlineSimulationMinute) !== Number(b.deadlineSimulationMinute)) {
              pairsTotal++;
              if (Number(a.deadlineSimulationMinute) <= Number(b.deadlineSimulationMinute)) {
                pairsCorrect++;
              } else {
                r3SlackReasons.push({
                  actionLabel: `Lấy đơn #${a.code} (Hạn P.${a.deadlineSimulationMinute}) trước #${b.code} (Hạn P.${b.deadlineSimulationMinute})`,
                  reason: `Đơn #${b.code} có hạn SLA gấp hơn (P.${b.deadlineSimulationMinute}) nhưng lại được lấy sau đơn hạn xa hơn (P.${a.deadlineSimulationMinute}).`,
                  impactNote: 'Ngược thứ tự SLA',
                });
              }
            }
          }
        }
        const urgentOrders = orders.filter((o) => o.priority === 'URGENT' || o.priority === 'VIP');
        const urgentPicked = urgentOrders.filter(
          (o) => o.status !== OrderStatus.NEW && o.status !== OrderStatus.ALLOCATED,
        );
        urgentOrders.forEach((uo) => {
          if (uo.status === OrderStatus.NEW || uo.status === OrderStatus.ALLOCATED) {
            r3SlackReasons.push({
              actionLabel: `Chưa lấy đơn ưu tiên #${uo.code} (${uo.priority})`,
              reason: `Đơn ${uo.priority} có hạn P.${uo.deadlineSimulationMinute} chưa được điều AMR lấy hàng.`,
              impactNote: 'Bỏ sót đơn ưu tiên',
            });
          }
        });
        const urgentCoverage = urgentOrders.length > 0 ? urgentPicked.length / urgentOrders.length : 1.0;
        const seqCompliance = pairsTotal > 0 ? pairsCorrect / pairsTotal : 1.0;
        const combinedSlackRatio = seqCompliance * 0.6 + urgentCoverage * 0.4;

        r3SlackScore = this.normalizeMetric(combinedSlackRatio, 1.0, 0.2);
        r3SlackBenchmark = `Tổng hợp = 60% × Thứ tự hạn SLA (${Math.round(seqCompliance * 100)}%) + 40% × Phủ đơn GẤP/VIP (${Math.round(urgentCoverage * 100)}%) = ${Math.round(combinedSlackRatio * 100)}%  |  Tối ưu: 100%`;
        r3SlackActual = `Thứ tự ưu tiên SLA: ${
          firstPickOrderSeq.length > 0 ? firstPickOrderSeq.map((o) => `${o.code}(P.${o.deadlineSimulationMinute})`).join(' → ') : 'Theo nhật ký'
        } • Khớp thứ tự Slack ${Math.round(seqCompliance * 100)}% • Phủ đơn GẤP/VIP ${urgentPicked.length}/${urgentOrders.length}`;
        r3Evidence.push(`[Ưu tiên theo Slack ${r3W.slackPriority}đ] ${r3SlackActual} → ${r3SlackScore}/100đ`);
      }

      let r3AccuracyScore: number | null = null;
      let r3AccuracyActual = 'Chưa có lượt lấy hàng từ kệ';
      let r3AccuracyBenchmark = '';
      const r3AccuracyReasons: JudgeDeductionItem[] = [];
      if (hasR3Activity) {
        let totalLines = 0;
        let exactLines = 0;
        pickedOrLaterOrders.forEach((o) => {
          (o.items || []).forEach((it) => {
            totalLines++;
            if (Number(it.pickedQty || 0) >= Number(it.requiredQty || 1)) {
              exactLines++;
            } else {
              r3AccuracyReasons.push({
                actionLabel: `Thiếu số lượng mã ${it.skuCode} thuộc đơn #${o.code}`,
                reason: `Mới lấy ${it.pickedQty || 0}/${it.requiredQty} thùng cho dòng đơn này.`,
                impactNote: `Thiếu ${Number(it.requiredQty || 1) - Number(it.pickedQty || 0)} thùng`,
              });
            }
          });
        });
        wrongPickLogs.slice(0, 6).forEach((wl) => {
          const clickedSku = wl.commandData?.clickedSku || wl.commandData?.skuCode || 'SKU';
          const ordCode = wl.commandData?.orderCode || 'đơn đang chọn';
          r3AccuracyReasons.push({
            actionLabel: `Chọn nhầm thùng ${clickedSku} khi lấy ${ordCode}`,
            reason: wl.note || `Bấm nhầm thùng không thuộc danh sách SKU của đơn hàng đang mở phiếu lấy.`,
            simMinute: wl.simulationMinute,
            impactNote: 'Bấm nhầm mã hàng',
          });
        });
        const wrongAttempts = wrongPickLogs.length;
        const lineAcc =
          totalLines + wrongAttempts > 0 ? exactLines / (totalLines + wrongAttempts) : 1.0;
        r3AccuracyScore = this.normalizeMetric(lineAcc, 1.0, 0.35);
        r3AccuracyBenchmark = `Tỷ lệ chính xác = ${exactLines} dòng đúng / (${totalLines} dòng + ${wrongAttempts} lần bấm nhầm) = ${Math.round(lineAcc * 100)}%  |  Tối ưu (100%): 100%  |  Mức 0%: ≤ 35%`;
        r3AccuracyActual = `Lấy đúng SKU & đủ SL cho ${exactLines}/${Math.max(1, totalLines)} dòng đơn • Số lần bấm nhầm thùng sai SKU: ${wrongAttempts} (${Math.round(lineAcc * 100)}%)`;
        r3Evidence.push(`[Chính xác lấy hàng ${r3W.pickAccuracy}đ] ${r3AccuracyActual}`);
      }

      let r3FefoScore: number | null = null;
      let r3FefoActual = 'Chưa phát sinh lượt chọn lô theo FEFO';
      let r3FefoBenchmark = '';
      const r3FefoReasons: JudgeDeductionItem[] = [];
      if (pickLogs.length > 0) {
        const fefoChecks = pickLogs.length;
        let fefoViolations = 0;
        pickLogs.forEach((l) => {
          if (
            l.afterData?.fefoCompliant === false ||
            (l.note && l.note.toLowerCase().includes('vi phạm fefo'))
          ) {
            fefoViolations++;
            r3FefoReasons.push({
              actionLabel: `Vi phạm FEFO khi lấy ${l.commandData?.skuCode || 'SKU'} (${l.commandData?.orderCode || 'Đơn'})`,
              reason: l.note || 'Chọn thùng có hạn sử dụng dài hơn trong khi trên kệ còn thùng cận date hơn.',
              simMinute: l.simulationMinute,
              impactNote: 'Sai lô FEFO',
            });
          }
        });
        const fefoRate = Math.max(0, (fefoChecks - fefoViolations) / fefoChecks);
        r3FefoScore = this.normalizeMetric(fefoRate, 1.0, 0.25);
        r3FefoBenchmark = `Tỷ lệ tuân thủ FEFO: ${fefoChecks - fefoViolations}/${fefoChecks} lượt (${Math.round(fefoRate * 100)}%)  |  Tối ưu: 100%  |  Mức 0%: ≤ 25%`;
        r3FefoActual = `Tuân thủ FEFO ${fefoChecks - fefoViolations}/${fefoChecks} lượt điều AMR lấy hàng (${Math.round(fefoRate * 100)}% • Vi phạm: ${fefoViolations})`;
        r3Evidence.push(`[Tuân thủ FEFO ${r3W.fefoCompliance}đ] ${r3FefoActual}`);
      }

      let r3EfficiencyScore: number | null = null;
      let r3EfficiencyActual = 'Chưa có dữ liệu hành trình AMR lấy hàng';
      let r3EfficiencyBenchmark = '';
      const r3EfficiencyReasons: JudgeDeductionItem[] = [];
      if (pickLogs.length > 0) {
        const slowPicks: Array<{ sec: number; item: JudgeDeductionItem }> = [];
        const totalTimeImpact = pickLogs.reduce((s, l) => {
          const explicitSec = Number(l.timeImpactSeconds || 0);
          const row = Number(l.commandData?.row || 1);
          const tier = Number(l.commandData?.tier || 1);
          const sec = explicitSec > 0 ? explicitSec : 6 + row * 2.5 + (tier - 1) * 2;
          if (sec > 9.5) {
            const locLabel = l.commandData?.locationCode || `R0${row}`;
            slowPicks.push({
              sec,
              item: {
                actionLabel: `Điều AMR lấy ${l.commandData?.skuCode || 'SKU'} tại ${locLabel}·T0${tier} (${l.commandData?.orderCode || 'Đơn'})`,
                reason: `Hàng nằm ở dãy R0${row} tầng T0${tier} nên hành trình AMR mất ${sec.toFixed(1)}s (vượt mốc tối ưu ≤ 8.0s/lượt).`,
                simMinute: l.simulationMinute,
                impactNote: `${sec.toFixed(1)}s / chuẩn ≤ 8s`,
              },
            });
          }
          return s + sec;
        }, 0);
        const avgTimeImpact = totalTimeImpact / pickLogs.length;
        r3EfficiencyScore = this.normalizeMetric(avgTimeImpact, 8, 25);
        r3EfficiencyBenchmark = `Thời gian AMR TB: ${avgTimeImpact.toFixed(1)}s/lượt  |  Tối ưu (100%): ≤ 8.0s/lượt  |  Mức 0%: ≥ 25.0s/lượt`;
        r3EfficiencyActual = `Hành trình AMR lấy hàng trung bình: ${avgTimeImpact.toFixed(1)}s/lượt qua ${pickLogs.length} lệnh lấy kệ`;
        slowPicks
          .sort((a, b) => b.sec - a.sec)
          .slice(0, 5)
          .forEach((p) => r3EfficiencyReasons.push(p.item));
        r3Evidence.push(`[Hiệu quả lấy hàng ${r3W.pickEfficiency}đ] ${r3EfficiencyActual} → ${r3EfficiencyScore}/100đ`);
      }

      let r3ShortageScore: number | null = null;
      let r3ShortageActual = 'Không phát sinh tình huống thiếu tồn kho (N/A — tự động chia lại trọng số cho 4 tiêu chí chính)';
      if (hasR3Activity && trueStockoutSkus.length > 0) {
        r3ShortageActual = `Có ${trueStockoutSkus.length} SKU hết tồn trên kệ (Lỗi thuộc Role 2 nhập thiếu — miễn trừ không phạt Role 3, chia lại trọng số)`;
        r3CrossCredits.push(
          `Miễn trừ trách nhiệm cho Role 3 trên ${trueStockoutSkus.length} mã SKU đứt hàng do Role 2 chưa nhập bổ sung kịp ROP.`,
        );
      }

      const role3Card = this.finalizeRoleScorecard(
        {
          roleCode: SimulationRole.FINANCE_CUSTOMER,
          roleIndex: 3,
          roleTitle: 'Role 3 · Điều phối đơn hàng & lấy hàng (Order & Picking)',
          roleSubtitle: 'Ưu tiên đơn theo SLA Slack, Chính xác dòng đơn, Tuân thủ FEFO & Điều phối AMR',
          assignedMembers: members
            .filter((m) => m.role === SimulationRole.FINANCE_CUSTOMER || isSoloTeam)
            .map((m) => ({ id: m.id, userId: m.userId, userName: m.userName })),
          gateTriggered: false,
          gateReason: null,
          gatePenaltyPoints: 0,
          naiveBotScore10: 5.6,
          crossRoleCredits: r3CrossCredits,
          evidenceTrail:
            r3Evidence.length > 0
              ? r3Evidence
              : ['Chưa ghi nhận thao tác chọn phiếu lấy hàng hoặc gửi lệnh AMR từ Role 3.'],
        },
        [
          {
            key: 'R3_SLACK_PRIORITY',
            title: 'Ưu tiên đơn theo Slack (Hạn SLA − Thời gian xử lý còn lại)',
            weight: r3W.slackPriority,
            normalizedScore: r3SlackScore,
            naiveBotScore: 50,
            formulaDesc: 'Chỉ phạt khi thứ tự chọn đơn làm Slack của đơn GẤP/VIP tụt dưới ngưỡng an toàn',
            actualSummary: r3SlackActual,
            optimalSummary: 'Xử lý các đơn có hạn SLA sớm nhất & đơn GẤP/VIP trước',
            benchmarkText: r3SlackBenchmark,
            deductionReasons: r3SlackReasons,
          },
          {
            key: 'R3_PICK_ACCURACY',
            title: 'Chính xác lấy hàng (% dòng đơn đúng SKU & SL lần đầu)',
            weight: r3W.pickAccuracy,
            normalizedScore: r3AccuracyScore,
            naiveBotScore: 60,
            formulaDesc: 'Tỷ lệ dòng đơn hàng (Order Lines) lấy đúng mã SKU và đủ số lượng ngay từ lần đầu',
            actualSummary: r3AccuracyActual,
            optimalSummary: 'Đối chiếu đúng mã SKU trong Phiếu Lấy Hàng trước khi bấm điều AMR (0 lần bấm nhầm)',
            benchmarkText: r3AccuracyBenchmark,
            deductionReasons: r3AccuracyReasons,
          },
          {
            key: 'R3_FEFO_COMPLIANCE',
            title: 'Tuân thủ FEFO (% lấy đúng lô hết hạn sớm nhất)',
            weight: r3W.fefoCompliance,
            normalizedScore: r3FefoScore,
            naiveBotScore: 48,
            formulaDesc: 'Tỷ lệ lần chọn đúng thùng có HSD ngắn nhất khi trên kệ có ≥ 2 lô cùng SKU',
            actualSummary: r3FefoActual,
            optimalSummary: 'Luôn ưu tiên xuất thùng có số ngày HSD còn lại thấp nhất (FEFO 100%)',
            benchmarkText: r3FefoBenchmark,
            deductionReasons: r3FefoReasons,
          },
          {
            key: 'R3_PICK_EFFICIENCY',
            title: 'Hiệu quả điều phối AMR (Quãng đường & Nhịp độ lấy)',
            weight: r3W.pickEfficiency,
            normalizedScore: r3EfficiencyScore,
            naiveBotScore: 55,
            formulaDesc: 'Chuẩn hóa quãng đường di chuyển AMR/đơn và giảm thời gian AMR chờ rỗi',
            actualSummary: r3EfficiencyActual,
            optimalSummary: 'Ưu tiên lấy các thùng ở dãy R01 và tầng thấp T01 (≤ 8s/lượt) để rút ngắn hành trình AMR',
            benchmarkText: r3EfficiencyBenchmark,
            deductionReasons: r3EfficiencyReasons,
          },
          {
            key: 'R3_SHORTAGE_HANDLING',
            title: 'Xử lý thiếu hàng (Tách bạch trách nhiệm với Role 2)',
            weight: r3W.shortageHandling,
            normalizedScore: r3ShortageScore,
            naiveBotScore: 58,
            formulaDesc: 'Phản ứng chuyển đơn/báo nhập khi thiếu tồn (Thiếu hàng do Role 2 không trừ điểm Role 3)',
            actualSummary: r3ShortageActual,
            optimalSummary: 'Phát hiện sớm SKU sắp thiếu, ưu tiên phân bổ tồn kho cho đơn GẤP/VIP trước',
          },
        ],
      );

      const r4Evidence: string[] = [];
      const r4CrossCredits: string[] = [];
      const hasR4Activity =
        beltHandoverLogs.length > 0 ||
        beltDefectLogs.length > 0 ||
        packLogs.length > 0;

      let r4BeltKcsScore: number | null = null;
      let r4BeltKcsActual = 'Chưa thực hiện KCS & đóng gói kiện hàng tại băng chuyền Khu 2';
      let r4BeltKcsBenchmark = '';
      const r4BeltKcsReasons: JudgeDeductionItem[] = [];
      if (hasR4Activity) {
        const totalInspectedAtBelt = beltHandoverLogs.length + beltDefectLogs.length + packLogs.length;
        const totalPickedCartons = Math.max(
          totalInspectedAtBelt,
          orders.reduce(
            (s, o) => s + (o.items || []).reduce((is, it) => is + Number(it.pickedQty || 0), 0),
            0,
          ),
        );
        const caughtDefects = beltDefectLogs.length;
        const missedAtBelt = leakedMissedByRole4;
        if (totalInspectedAtBelt < totalPickedCartons) {
          r4BeltKcsReasons.push({
            actionLabel: `Còn ${totalPickedCartons - totalInspectedAtBelt} kiện đã lấy chưa qua KCS băng chuyền`,
            reason: `Đã kiểm tra ${totalInspectedAtBelt}/${totalPickedCartons} kiện hàng được lấy ra từ kệ.`,
            impactNote: `Độ phủ ${Math.round((totalInspectedAtBelt / Math.max(1, totalPickedCartons)) * 100)}%`,
          });
        }
        beltHandoverLogs.forEach((l) => {
          if (l.afterData?.missedHiddenDefect) {
            r4BeltKcsReasons.push({
              actionLabel: `Bỏ lọt kiện lỗi ${l.commandData?.skuCode || 'SKU'} (#${l.commandData?.orderCode || 'ORD'}) tại băng chuyền`,
              reason: `Kiện hàng có lỗi ẩn (${l.afterData?.hiddenDefectReason || 'hàng lỗi'}) nhưng vẫn cho đóng gói xuất đi thay vì bấm Cách ly.`,
              simMinute: l.simulationMinute,
              impactNote: 'Bỏ lọt lỗi xuất',
            });
          }
        });
        const coverage = Math.min(1.0, totalInspectedAtBelt / Math.max(1, totalPickedCartons));
        const defectRecallPenalty =
          caughtDefects + missedAtBelt > 0
            ? (missedAtBelt / (caughtDefects + missedAtBelt)) * 0.45
            : 0;
        const bonus = Math.min(0.12, caughtDefects * 0.06);
        r4BeltKcsScore = this.normalizeMetric(
          Math.max(0, Math.min(1.0, coverage + bonus - defectRecallPenalty)),
          1.0,
          0.25,
        );
        r4BeltKcsBenchmark = `Độ phủ KCS ${Math.round(coverage * 100)}%${bonus > 0 ? ` + Thưởng bắt lỗi ${Math.round(bonus * 100)}%` : ''}${defectRecallPenalty > 0 ? ` − Phạt bỏ lọt ${Math.round(defectRecallPenalty * 100)}%` : ''}  |  Tối ưu: 100%`;
        r4BeltKcsActual = `Đã KCS & đóng gói ${totalInspectedAtBelt}/${totalPickedCartons} kiện • Bắt & cách ly ${caughtDefects} kiện lỗi${
          missedAtBelt > 0 ? ` • Bỏ lọt ${missedAtBelt} kiện lỗi` : ''
        }`;
        r4Evidence.push(`[KCS băng chuyền ${r4W.beltKcs}đ] ${r4BeltKcsActual} → ${r4BeltKcsScore}/100đ`);
        if (caughtDefects > 0) {
          r4CrossCredits.push(
            `+Điểm thưởng phát hiện chéo: Bắt được ${caughtDefects} kiện lỗi tại băng chuyền KCS xuất (lọt từ KCS nhập Role 1) và cách ly kịp thời!`,
          );
        }
        if (missedAtBelt > 0) {
          r4CrossCredits.push(
            `Cảnh báo: Bỏ lọt ${missedAtBelt} kiện hàng lỗi qua KCS băng chuyền xuất ra khách hàng.`,
          );
        }
      }

      let r4StagingSlotScore: number | null = null;
      let r4StagingSlotActual = 'Chưa có nhật ký chọn vị trí ô tập kết xuất (TK-01..TK-N)';
      let r4StagingSlotBenchmark = '';
      const r4StagingSlotReasons: JudgeDeductionItem[] = [];
      if (beltHandoverLogs.length > 0) {
        let optimalSlotsCount = 0;
        beltHandoverLogs.forEach((l) => {
          const isOpt = l.afterData?.isOptimalSlot !== false;
          const slotCode = l.commandData?.slotCode || 'TK01';
          const recCode = l.beforeData?.recommendedSlotCode || slotCode;
          const ordCode = l.commandData?.orderCode || 'ORD';
          const zone = l.commandData?.deliveryZone || 'Khu A';
          if (isOpt) {
            optimalSlotsCount++;
            r4Evidence.push(
              `[Xếp bãi xuất Tối Ưu] Kiện ${l.commandData?.skuCode} (#${ordCode} · ${zone}) xếp vào ô ${slotCode} liền kề cùng tuyến/gần Dock`,
            );
          } else {
            r4StagingSlotReasons.push({
              actionLabel: `Xếp ${l.commandData?.skuCode || 'SKU'} (#${ordCode} · ${zone}) vào ô ${slotCode}`,
              reason: `Không chọn ô gợi ý tối ưu ${recCode} (liền kề cùng tuyến / sát cửa Dock cho đơn GẤP).`,
              simMinute: l.simulationMinute,
              impactNote: `Chọn ${slotCode} vs gợi ý ${recCode}`,
            });
            r4Evidence.push(
              `[Xếp bãi xuất Lệch] Kiện ${l.commandData?.skuCode} (#${ordCode}) gợi ý chuẩn ${recCode}, thực tế chọn ${slotCode}`,
            );
          }
        });
        const optRatio = optimalSlotsCount / beltHandoverLogs.length;
        r4StagingSlotScore = this.normalizeMetric(optRatio, 1.0, 0.2);
        r4StagingSlotBenchmark = `Tỷ lệ chọn ô tối ưu: ${optimalSlotsCount}/${beltHandoverLogs.length} kiện (${Math.round(optRatio * 100)}%)  |  Tối ưu: 100%  |  Mức 0%: ≤ 20%`;
        r4StagingSlotActual = `Chọn vị trí ô tập kết tối ưu (gom tuyến & gần Dock): ${optimalSlotsCount}/${beltHandoverLogs.length} kiện (${Math.round(optRatio * 100)}%)`;
      }

      let r4HandoverInfoScore: number | null = null;
      let r4HandoverInfoActual = 'Chưa có phiếu bàn giao thông tin lô/đơn/tuyến cho Role 5';
      let r4HandoverInfoBenchmark = '';
      const r4HandoverInfoReasons: JudgeDeductionItem[] = [];
      let r4WrongHandoverCount = 0;
      if (beltHandoverLogs.length > 0) {
        const verifiedCount = beltHandoverLogs.filter((l) => l.afterData?.handoverVerified !== false).length;
        r4WrongHandoverCount = beltHandoverLogs.length - verifiedCount;
        beltHandoverLogs.forEach((l) => {
          if (l.afterData?.handoverVerified === false) {
            r4HandoverInfoReasons.push({
              actionLabel: `Bàn giao ô ${l.commandData?.slotCode || 'TK'} (#${l.commandData?.orderCode || 'ORD'}) thiếu xác nhận`,
              reason: 'Chưa tích xác nhận đủ thông tin SKU • HSD • Mã đơn • Tuyến giao trước khi bàn giao sang Role 5.',
              simMinute: l.simulationMinute,
              impactNote: 'Thiếu xác nhận bàn giao',
            });
          }
        });
        const verifiedRatio = verifiedCount / beltHandoverLogs.length;
        r4HandoverInfoScore = this.normalizeMetric(verifiedRatio, 1.0, 0.0);
        r4HandoverInfoBenchmark = `Tỷ lệ bàn giao đủ thông tin: ${verifiedCount}/${beltHandoverLogs.length} kiện (${Math.round(verifiedRatio * 100)}%)  |  Tối ưu: 100%`;
        r4HandoverInfoActual = `Đính kèm đầy đủ thông tin (Ô TK • Mã SKU • Lô/HSD • Mã Đơn • Tuyến giao) cho ${verifiedCount}/${beltHandoverLogs.length} kiện (${Math.round(verifiedRatio * 100)}%)`;
        if (r4WrongHandoverCount > 0) {
          r4CrossCredits.push(
            `Cảnh báo trách nhiệm bàn giao: Có ${r4WrongHandoverCount} kiện thiếu xác nhận thông tin bàn giao cho Role 5 (Lỗi tính cho Role 4, không trừ Role 5).`,
          );
        }
      }

      let r4PaceScore: number | null = null;
      let r4PaceActual = 'Chưa có dữ liệu cycle time băng chuyền';
      let r4PaceBenchmark = '';
      const r4PaceReasons: JudgeDeductionItem[] = [];
      if (beltHandoverLogs.length > 0) {
        const slowCycles: Array<{ sec: number; item: JudgeDeductionItem }> = [];
        const avgCycleSec =
          beltHandoverLogs.reduce((s, l) => {
            const sec = Number(l.commandData?.cycleTimeSec || 12);
            if (sec > 10) {
              slowCycles.push({
                sec,
                item: {
                  actionLabel: `KCS kiện ${l.commandData?.skuCode || 'SKU'} (#${l.commandData?.orderCode || 'ORD'}) mất ${sec.toFixed(1)}s`,
                  reason: `Thời gian thao tác KCS & đóng gói tại băng chuyền vượt mốc chuẩn ≤ 8.0s/thùng.`,
                  simMinute: l.simulationMinute,
                  impactNote: `${sec.toFixed(1)}s / chuẩn ≤ 8s`,
                },
              });
            }
            return s + sec;
          }, 0) / beltHandoverLogs.length;
        r4PaceScore = this.normalizeMetric(avgCycleSec, 8, 35);
        r4PaceBenchmark = `Cycle time TB: ${avgCycleSec.toFixed(1)}s/thùng  |  Tối ưu (100%): ≤ 8.0s/thùng  |  Mức 0%: ≥ 35.0s/thùng`;
        r4PaceActual = `Cycle time KCS & đóng gói trung bình: ${avgCycleSec.toFixed(1)}s/thùng qua ${beltHandoverLogs.length} kiện`;
        slowCycles
          .sort((a, b) => b.sec - a.sec)
          .slice(0, 5)
          .forEach((p) => r4PaceReasons.push(p.item));
      }

      let r4CapacityScore: number | null = null;
      let r4CapacityActual = 'Chưa có dữ liệu tải trọng Bãi Tập Kết Xuất';
      let r4CapacityBenchmark = '';
      const r4CapacityReasons: JudgeDeductionItem[] = [];
      if (beltHandoverLogs.length > 0) {
        let maxOcc = 0;
        let peakLog: DecisionLog | null = null;
        beltHandoverLogs.forEach((l) => {
          const occ = Number(l.beforeData?.outboundOccupancyPct || 0);
          if (occ > maxOcc) {
            maxOcc = occ;
            peakLog = l;
          }
        });
        if (maxOcc > 45 && peakLog) {
          r4CapacityReasons.push({
            actionLabel: `Bãi tập kết xuất đạt đỉnh ${maxOcc}% khi xếp ô ${(peakLog as DecisionLog).commandData?.slotCode || 'TK'}`,
            reason: maxOcc >= 85
              ? 'Bãi xuất bị dồn ứ vượt ngưỡng an toàn 85%, cần phối hợp Role 5 gọi xe xuất bến sớm hơn.'
              : 'Mức lấp đầy bãi xuất vượt ngưỡng lý tưởng (≤ 45%), làm giảm nhẹ điểm tối ưu sức chứa.',
            simMinute: (peakLog as DecisionLog).simulationMinute,
            impactNote: `Đỉnh ${maxOcc}% / chuẩn ≤ 45%`,
          });
        }
        r4CapacityScore = maxOcc >= 100 ? 20 : this.normalizeMetric(Math.max(45, maxOcc), 45, 100);
        r4CapacityBenchmark = `Độ đầy đỉnh điểm: ${maxOcc}%  |  Tối ưu (100%): ≤ 45%  |  Nghẽn bãi: 100%`;
        r4CapacityActual = `Độ đầy đỉnh điểm Bãi Tập Kết Xuất: ${maxOcc}% (Ngưỡng an toàn < 85%)`;
      }

      const role4Card = this.finalizeRoleScorecard(
        {
          roleCode: SimulationRole.WAREHOUSE_MANAGER,
          roleIndex: 4,
          roleTitle: 'Role 4 · KCS băng chuyền & điều phối vị trí bãi tập kết xuất',
          roleSubtitle: 'Khu 2 → Khu 3: KCS 4 bước tại băng chuyền, Chọn ô TK-01..TK-N & Bàn giao thông tin Lô/Đơn/Tuyến cho Role 5',
          assignedMembers: members
            .filter((m) => m.role === SimulationRole.WAREHOUSE_MANAGER || isSoloTeam)
            .map((m) => ({ id: m.id, userId: m.userId, userName: m.userName })),
          gateTriggered: false,
          gateReason: null,
          gatePenaltyPoints: 0,
          naiveBotScore10: 5.5,
          crossRoleCredits: r4CrossCredits,
          evidenceTrail:
            r4Evidence.length > 0
              ? r4Evidence
              : ['Chưa ghi nhận thao tác KCS băng chuyền hoặc chọn ô tập kết TK-XX từ Role 4.'],
        },
        [
          {
            key: 'R4_BELT_KCS',
            title: 'KCS băng chuyền (Recall/Precision & Cách ly hàng lỗi)',
            weight: r4W.beltKcs,
            normalizedScore: r4BeltKcsScore,
            naiveBotScore: 55,
            formulaDesc: 'Kiểm tra mở 4 cánh thùng tại băng chuyền, tách kiện lỗi sang Khu Cách Ly & dán niêm phong/tem vận đơn',
            actualSummary: r4BeltKcsActual,
            optimalSummary: 'Kiểm tra 100% kiện qua cổng KCS; bắt toàn bộ lỗi phát sinh hoặc lỗi lọt từ khâu trước',
            benchmarkText: r4BeltKcsBenchmark,
            deductionReasons: r4BeltKcsReasons,
          },
          {
            key: 'R4_STAGING_SLOTS',
            title: 'Xếp vị trí bãi tập kết xuất (Gom tuyến, Đơn GẤP gần Dock)',
            weight: r4W.stagingSlots,
            normalizedScore: r4StagingSlotScore,
            naiveBotScore: 50,
            formulaDesc: 'Gom hàng cùng tuyến/chuyến xe vào các ô TK-XX liền kề, đơn GẤP đặt gần Cửa Dock, không trộn đơn',
            actualSummary: r4StagingSlotActual,
            optimalSummary: '100% kiện cùng tuyến (Khu A/B/C) nằm ở các ô TK liền kề; đơn GẤP nằm ở hàng ô sát Cửa Dock Xuất',
            benchmarkText: r4StagingSlotBenchmark,
            deductionReasons: r4StagingSlotReasons,
          },
          {
            key: 'R4_HANDOVER_MANIFEST',
            title: 'Thông tin bàn giao cho Role 5 (SKU • Lô/HSD • Đơn • Tuyến)',
            weight: r4W.handoverManifest,
            normalizedScore: r4HandoverInfoScore,
            naiveBotScore: 58,
            formulaDesc: '% ô tập kết có đủ & đúng thông tin sản phẩm, lô, đơn hàng, tuyến giao (Role 4 ghi sai thì lỗi tính cho Role 4)',
            actualSummary: r4HandoverInfoActual,
            optimalSummary: '100% kiện tại Bãi Xuất có Phiếu Bàn Giao đầy đủ để Role 5 gọi đúng loại xe & gom đúng tuyến',
            benchmarkText: r4HandoverInfoBenchmark,
            deductionReasons: r4HandoverInfoReasons,
          },
          {
            key: 'R4_CONVEYOR_PACE',
            title: 'Nhịp độ băng chuyền (Cycle time / thùng & Chống nghẽn)',
            weight: r4W.conveyorPace,
            normalizedScore: r4PaceScore,
            naiveBotScore: 56,
            formulaDesc: 'Thời gian xử lý trung bình mỗi thùng tại trạm KCS & độ dài hàng đợi trên băng tải',
            actualSummary: r4PaceActual,
            optimalSummary: 'Thao tác dứt khoát đạt cycle time ≤ 8–10s/thùng, không để băng chuyền dừng chờ lâu',
            benchmarkText: r4PaceBenchmark,
            deductionReasons: r4PaceReasons,
          },
          {
            key: 'R4_STAGING_CAPACITY',
            title: 'Quản lý sức chứa bãi xuất (Không để đầy 100% gây nghẽn kho)',
            weight: r4W.stagingCapacity,
            normalizedScore: r4CapacityScore,
            naiveBotScore: 60,
            formulaDesc: 'Duy trì tỷ lệ lấp đầy Bãi Tập Kết Xuất dưới ngưỡng nghẽn (< 85%)',
            actualSummary: r4CapacityActual,
            optimalSummary: 'Phối hợp nhịp nhàng với Role 5 để giải phóng ô TK-XX theo từng chuyến xe (giữ độ đầy ≤ 45%)',
            benchmarkText: r4CapacityBenchmark,
            deductionReasons: r4CapacityReasons,
          },
        ],
      );

      const r5Evidence: string[] = [];
      const r5CrossCredits: string[] = [];
      const deliveredOrders = orders.filter((o) => o.status === OrderStatus.DELIVERED);
      const activeTrips = trips.filter((t) => t.status === 'DISPATCHED' || t.status === 'COMPLETED');
      const hasR5Activity =
        dispatchLogs.length > 0 ||
        activeTrips.length > 0 ||
        deliveredOrders.length > 0 ||
        incidentLogs.length > 0;

      if (r4WrongHandoverCount > 0) {
        r5CrossCredits.push(
          `Bảo vệ ranh giới chấm điểm Role 5: ${r4WrongHandoverCount} kiện do Role 4 thiếu xác nhận bàn giao không bị trừ vào điểm chọn xe của Role 5.`,
        );
      }

      let r5CostScore: number | null = null;
      let r5CostActual = 'Chưa phát sinh chuyến xe xuất bến';
      let r5CostBenchmark = '';
      const r5CostReasons: JudgeDeductionItem[] = [];
      const orderByIdMap = new Map<string, Order>();
      orders.forEach((o) => orderByIdMap.set(o.id, o));
      if (activeTrips.length > 0) {
        const totalTransportCost = activeTrips.reduce((s, t) => s + Number(t.tripCost || 0), 0);
        const latePenaltySum = deliveredOrders.reduce((s, o) => {
          const delivMin = o.deliveredSimulationMinute ?? currentSimMinute;
          return s + (delivMin > Number(o.deadlineSimulationMinute || 999) ? Number(o.penaltyValue || 0) : 0);
        }, 0);
        const shippedOrdersCount = Math.max(
          1,
          deliveredOrders.length || activeTrips.reduce((s, t) => s + (t.orderIds || []).length, 0),
        );
        const avgCostPerOrder = (totalTransportCost + latePenaltySum) / shippedOrdersCount;
        const minVehCostPerKm =
          vehicles.length > 0 ? Math.min(...vehicles.map((v) => Number(v.costPerKm || 10000))) : 8000;
        const maxVehCostPerKm =
          vehicles.length > 0 ? Math.max(...vehicles.map((v) => Number(v.costPerKm || 22000))) : 22000;
        const optimalCostPerOrder = Math.max(30000, minVehCostPerKm * 10 * 0.5);
        const worstCostPerOrder = Math.max(optimalCostPerOrder + 150000, maxVehCostPerKm * 18 + 200000);

        r5CostScore = this.normalizeMetric(avgCostPerOrder, optimalCostPerOrder, worstCostPerOrder);
        r5CostBenchmark = `Thực tế: ${Math.round(avgCostPerOrder).toLocaleString('vi-VN')}đ/đơn  |  Tối ưu (100%): ≤ ${Math.round(optimalCostPerOrder).toLocaleString('vi-VN')}đ/đơn  |  Mức 0%: ≥ ${Math.round(worstCostPerOrder).toLocaleString('vi-VN')}đ/đơn`;
        if (avgCostPerOrder > optimalCostPerOrder) {
          activeTrips.forEach((tr, idx) => {
            const veh = vehicles.find((v) => v.id === tr.vehicleId);
            const tripOrders = (tr.orderIds || []).map((id) => orderByIdMap.get(id)).filter(Boolean) as Order[];
            const ordCount = Math.max(1, tripOrders.length);
            const costPerOrd = Number(tr.tripCost || 0) / ordCount;
            if (costPerOrd > optimalCostPerOrder) {
              const ordCodes = tripOrders.map((o) => `#${o.code}`).join(', ') || `${ordCount} đơn`;
              const vehRate = Number(veh?.costPerKm || 0);
              r5CostReasons.push({
                actionLabel: `Chuyến #${idx + 1} — Xe ${veh?.code || tr.vehicleCode || 'XE'} (${ordCodes})`,
                reason:
                  ordCount === 1
                    ? `Chạy lẻ 1 đơn với cước ${Number(tr.tripCost || 0).toLocaleString('vi-VN')}đ${vehRate > minVehCostPerKm ? ` (xe cước ${vehRate.toLocaleString('vi-VN')}đ/km cao hơn xe rẻ nhất ${minVehCostPerKm.toLocaleString('vi-VN')}đ/km)` : ''} — chưa gom chung đơn để chia sẻ cước.`
                    : `Cước chuyến ${Number(tr.tripCost || 0).toLocaleString('vi-VN')}đ (${Math.round(costPerOrd).toLocaleString('vi-VN')}đ/đơn) cao hơn mốc tối ưu ${Math.round(optimalCostPerOrder).toLocaleString('vi-VN')}đ/đơn.`,
                impactNote: `${Math.round(costPerOrd).toLocaleString('vi-VN')}đ/đơn`,
              });
            }
          });
          deliveredOrders.forEach((o) => {
            const delivMin = o.deliveredSimulationMinute ?? currentSimMinute;
            if (delivMin > Number(o.deadlineSimulationMinute || 999) && Number(o.penaltyValue || 0) > 0) {
              r5CostReasons.push({
                actionLabel: `Phạt trễ SLA đơn #${o.code}`,
                reason: `Giao lúc P.${delivMin} (Hạn P.${o.deadlineSimulationMinute}), cộng thêm ${Number(o.penaltyValue || 0).toLocaleString('vi-VN')}đ phạt trễ vào tổng chi phí vận tải.`,
                impactNote: `+${Number(o.penaltyValue || 0).toLocaleString('vi-VN')}đ phạt`,
              });
            }
          });
        }
        r5CostActual = `Chi phí vận tải (+ phạt trễ) TB: ${Math.round(avgCostPerOrder).toLocaleString('vi-VN')}đ/đơn (${activeTrips.length} chuyến • Cước ${totalTransportCost.toLocaleString('vi-VN')}đ • Phạt SLA ${latePenaltySum.toLocaleString('vi-VN')}đ)`;
        r5Evidence.push(`[Chi phí vận tải/đơn ${r5W.transportCost}đ] ${r5CostActual} → ${r5CostScore}/100đ`);
      }

      let r5ConsolidationScore: number | null = null;
      let r5ConsolidationActual = 'Chưa có dữ liệu gom tuyến & hệ số lấp đầy xe';
      let r5ConsolidationBenchmark = '';
      const r5ConsolidationReasons: JudgeDeductionItem[] = [];
      let r5OverloadGate = false;
      if (activeTrips.length > 0) {
        let totalEfficiency = 0;
        let tripCount = 0;

        activeTrips.forEach((tr, idx) => {
          const veh = vehicles.find((v) => v.id === tr.vehicleId);
          const maxCap = Number(veh?.maxWeightKg || 1500);
          const tripOrders = (tr.orderIds || []).map((id) => orderByIdMap.get(id)).filter(Boolean) as Order[];
          const loadKg = Number(tr.totalWeightKg || 0);
          if (loadKg > maxCap * 1.01) {
            r5OverloadGate = true;
            r5Evidence.push(
              `[GATE VI PHẠM] Chuyến xe ${veh?.code || tr.vehicleCode} chở ${loadKg}kg vượt quá tải trọng cho phép (${maxCap}kg)!`,
            );
          }
          const zones = new Set(tripOrders.map((o) => o.deliveryZone).filter(Boolean));
          const zoneCoherence = zones.size <= 1 ? 1.0 : zones.size === 2 ? 0.8 : 0.6;
          const ordersPerTripFactor = Math.min(1.0, Math.max(0.45, tripOrders.length / 2));
          const lf = Math.min(1.0, loadKg / Math.max(1, maxCap));
          const tripEff = zoneCoherence * 0.5 + ordersPerTripFactor * 0.3 + Math.min(1.0, lf * 2.5) * 0.2;
          totalEfficiency += tripEff;
          tripCount++;

          if (tripEff < 0.92) {
            const subReasons: string[] = [];
            if (zones.size > 1) {
              subReasons.push(`trộn ${zones.size} tuyến (${Array.from(zones).join(' + ')})`);
            }
            if (tripOrders.length < 2) {
              subReasons.push(`chạy lẻ chỉ 1 đơn/chuyến (không gom đơn)`);
            }
            if (lf < 0.4) {
              subReasons.push(`tận dụng tải trọng thấp (${loadKg.toFixed(1)}/${maxCap}kg = ${Math.round(lf * 100)}%)`);
            }
            const ordCodes = tripOrders.map((o) => `#${o.code}`).join(', ') || 'chuyến xe';
            r5ConsolidationReasons.push({
              actionLabel: `Chuyến #${idx + 1} — Xe ${veh?.code || tr.vehicleCode || 'XE'} (${ordCodes})`,
              reason: subReasons.length > 0
                ? `Hiệu suất chuyến chỉ đạt ${Math.round(tripEff * 100)}% do ${subReasons.join('; ')}.`
                : `Hiệu suất gom tuyến & tải trọng chuyến đạt ${Math.round(tripEff * 100)}% (dưới mốc tối ưu 92%).`,
              impactNote: `Hiệu suất ${Math.round(tripEff * 100)}% · Tải ${Math.round(lf * 100)}%`,
            });
          }

          r5Evidence.push(
            `[Gom tuyến & Tải] Chuyến ${veh?.code || tr.vehicleCode || 'XE'} (${tripOrders.length} đơn · ${zones.size || 1} khu vực): Tải ${loadKg.toFixed(1)}/${maxCap}kg (LF ${Math.round(lf * 100)}%)`,
          );
        });
        const avgEff = tripCount > 0 ? totalEfficiency / tripCount : 0;
        r5ConsolidationScore = this.normalizeMetric(avgEff, 0.92, 0.35);
        r5ConsolidationBenchmark = `Hiệu suất TB: ${Math.round(avgEff * 100)}% (50% Đồng tuyến + 30% Gom ≥ 2 đơn + 20% Tải xe)  |  Tối ưu (100%): ≥ 92%  |  Mức 0%: ≤ 35%`;
        r5ConsolidationActual = `Hiệu suất gom tuyến & sử dụng tải xe TB: ${Math.round(avgEff * 100)}% qua ${tripCount} chuyến thực tế`;
      }

      let r5DepartTimingScore: number | null = null;
      let r5DepartTimingActual = 'Chưa có dữ liệu thời điểm xuất bến';
      let r5DepartTimingBenchmark = '';
      const r5DepartTimingReasons: JudgeDeductionItem[] = [];
      if (hasR5Activity && (deliveredOrders.length > 0 || activeTrips.length > 0)) {
        orders.forEach((o) => {
          if (o.status === OrderStatus.DELIVERED) {
            const delivMin = o.deliveredSimulationMinute ?? currentSimMinute;
            const deadline = Number(o.deadlineSimulationMinute || 999);
            if (delivMin > deadline) {
              r5DepartTimingReasons.push({
                actionLabel: `Đơn #${o.code} giao trễ hạn SLA`,
                reason: `Hoàn tất giao hàng ở P.${delivMin} trong khi hạn SLA là P.${deadline} (trễ ${delivMin - deadline} phút).`,
                impactNote: `Trễ ${delivMin - deadline} phút`,
              });
            }
          } else if (o.status !== OrderStatus.CANCELLED) {
            r5DepartTimingReasons.push({
              actionLabel: `Đơn #${o.code} chưa hoàn thành giao khách`,
              reason: `Trạng thái hiện tại: ${o.status} (Hạn SLA P.${o.deadlineSimulationMinute}).`,
              impactNote: 'Chưa giao',
            });
          }
        });
        const onTimeRate = (lbEntry?.onTimeRate ?? 100) / 100;
        const completionRatio = orders.length > 0 ? deliveredOrders.length / orders.length : 1;
        const combinedTiming = onTimeRate * 0.7 + completionRatio * 0.3;
        r5DepartTimingScore = this.normalizeMetric(combinedTiming, 1.0, 0.25);
        r5DepartTimingBenchmark = `Tổng hợp = 70% × Đúng hạn (${Math.round(onTimeRate * 100)}%) + 30% × Hoàn thành (${Math.round(completionRatio * 100)}%) = ${Math.round(combinedTiming * 100)}%  |  Tối ưu: 100%`;
        r5DepartTimingActual = `Giao đúng hạn SLA (OTIF): ${lbEntry?.onTimeRate ?? 100}% • Hoàn thành: ${deliveredOrders.length}/${orders.length} đơn`;
        r5Evidence.push(`[Thời điểm xuất bến ${r5W.departureTiming}đ] ${r5DepartTimingActual} → ${r5DepartTimingScore}/100đ`);
      }

      const isRoomIncidentsEnabled = Boolean(cfg.enableIncidents);
      let r5IncidentScore: number | null = null;
      let r5IncidentActual = isRoomIncidentsEnabled
        ? 'Chưa phát sinh sự cố vận tải nào (N/A — tự động chia lại trọng số)'
        : 'Đang TẮT chế độ Sự cố (N/A — tự động chia lại trọng số sang các tiêu chí vận tải chính)';
      let r5IncidentBenchmark = '';
      const r5IncidentReasons: JudgeDeductionItem[] = [];
      const resolvedIncidents = incidents.filter((i) => i.status === IncidentStatus.RESOLVED);
      const activeUnresolvedIncidents = incidents.filter(
        (i) => i.status === IncidentStatus.ACTIVE || i.status === IncidentStatus.EXPIRED,
      );
      if (resolvedIncidents.length > 0 || incidentLogs.length > 0 || activeUnresolvedIncidents.length > 0) {
        const totalTriggered = Math.max(1, resolvedIncidents.length + activeUnresolvedIncidents.length);
        const resolveRatio = resolvedIncidents.length / totalTriggered;
        let responseQualitySum = 0;
        resolvedIncidents.forEach((inc) => {
          const meta = inc.metadata || {};
          const isOperational = [
            'ORDER_SURGE',
            'ROBOT_BREAKDOWN',
            'CONVEYOR_BREAKDOWN',
            'VEHICLE_BREAKDOWN',
          ].includes(String(inc.category || ''));

          if (isOperational) {
            const triggeredAt = Number(meta.triggeredAt || 0);
            const firstActionAt = Number(meta.firstActionAt || meta.resolvedAt || triggeredAt);
            const responseSec =
              triggeredAt > 0 && firstActionAt >= triggeredAt
                ? Math.round((firstActionAt - triggeredAt) / 1000)
                : 20;
            const speedFactor = responseSec <= 30 ? 1.0 : responseSec <= 90 ? 0.85 : 0.65;
            const resCost = Number(meta.resolutionCost || 0);
            const minPossibleCost =
              inc.category === 'VEHICLE_BREAKDOWN'
                ? Math.min(Number(meta.repairCost || 350000), Number(meta.substituteTransferCost || 200000))
                : Number(meta.repairCost || 0);
            const costFactor =
              resCost > minPossibleCost && minPossibleCost > 0
                ? Math.max(0.7, 1 - ((resCost - minPossibleCost) / Math.max(1, resCost)) * 0.3)
                : 1.0;
            const quality = speedFactor * 0.55 + costFactor * 0.45;
            responseQualitySum += quality;

            if (responseSec > 45) {
              r5IncidentReasons.push({
                actionLabel: `Sự cố "${inc.title}": Phản ứng chậm (${responseSec}s)`,
                reason: `Mất ${responseSec} giây từ lúc phát sinh sự cố đến thao tác xử lý đầu tiên (chuẩn tối ưu ≤ 30 giây).`,
                impactNote: `Trễ phản hồi ${responseSec - 30}s`,
              });
            }
            if (resCost > minPossibleCost && minPossibleCost > 0) {
              r5IncidentReasons.push({
                actionLabel: `Sự cố "${inc.title}": Phương án tốn chi phí cao hơn`,
                reason: `Chi phí thực tế (${resCost.toLocaleString('vi-VN')}đ) cao hơn mức tối ưu (${minPossibleCost.toLocaleString('vi-VN')}đ).`,
                impactNote: `Chênh ${(resCost - minPossibleCost).toLocaleString('vi-VN')}đ`,
              });
            }
            r5Evidence.push(
              `[Xử lý sự cố] "${inc.title}": Đã khắc phục (${meta.actionTaken || inc.category}) · Phản hồi ${responseSec}s · Chi phí ${resCost.toLocaleString('vi-VN')}đ`,
            );
          } else {
            const opts = inc.options || [];
            const chosen = opts.find((o) => o.code === inc.chosenOptionCode) || opts[0];
            const minCost = opts.length > 0 ? Math.min(...opts.map((o) => Number(o.costImpact || 0))) : 0;
            const maxCost = opts.length > 0 ? Math.max(...opts.map((o) => Number(o.costImpact || 800000))) : 800000;
            const chosenCost = Number(chosen?.costImpact || 0);
            const optScore =
              maxCost > minCost ? 1 - ((chosenCost - minCost) / (maxCost - minCost)) * 0.35 : 0.9;
            responseQualitySum += optScore;
            if (chosenCost > minCost) {
              r5IncidentReasons.push({
                actionLabel: `Sự cố "${inc.title}": Chọn "${chosen?.label || inc.chosenOptionCode}"`,
                reason: `Chi phí phương án đã chọn (${chosenCost.toLocaleString('vi-VN')}đ) cao hơn phương án tối ưu (${minCost.toLocaleString('vi-VN')}đ).`,
                impactNote: `Tốn thêm ${(chosenCost - minCost).toLocaleString('vi-VN')}đ`,
              });
            }
            r5Evidence.push(
              `[Xử lý sự cố] "${inc.title}": chọn phương án "${chosen?.label || inc.chosenOptionCode}" (Chi phí: ${chosenCost.toLocaleString('vi-VN')}đ)`,
            );
          }
        });
        activeUnresolvedIncidents.forEach((inc) => {
          r5IncidentReasons.push({
            actionLabel: `Sự cố "${inc.title}" chưa được khắc phục`,
            reason: 'Đội chưa hoàn tất thao tác kiểm tra/sửa chữa hoặc bỏ qua sự cố đang diễn ra.',
            impactNote: 'Chưa xử lý',
          });
        });
        const avgOpt =
          resolvedIncidents.length > 0 ? responseQualitySum / resolvedIncidents.length : 0.2;
        const combined = resolveRatio * 0.65 + avgOpt * 0.35;
        r5IncidentScore = this.normalizeMetric(combined, 1.0, 0.15);
        r5IncidentBenchmark = `Đã xử lý ${resolvedIncidents.length}/${totalTriggered} sự cố • Hiệu quả phản ứng & chi phí: ${Math.round(avgOpt * 100)}%`;
        r5IncidentActual = `Đã xử lý ${resolvedIncidents.length}/${totalTriggered} sự cố phát sinh (Chưa xử lý: ${activeUnresolvedIncidents.length})`;
      }

      let r5RiskBufferScore: number | null = null;
      let r5RiskBufferActual = 'Chưa có dữ liệu buffer thời gian giao hàng';
      let r5RiskBufferBenchmark = '';
      const r5RiskBufferReasons: JudgeDeductionItem[] = [];
      if (deliveredOrders.length > 0) {
        const buffers = deliveredOrders.map((o) => {
          const delivMin = o.deliveredSimulationMinute ?? currentSimMinute;
          const buf = Number(o.deadlineSimulationMinute || 0) - delivMin;
          if (buf < 5) {
            r5RiskBufferReasons.push({
              actionLabel: `Đơn #${o.code} có độ dự phòng thời gian thấp (${buf >= 0 ? '+' : ''}${buf} phút)`,
              reason: buf < 0
                ? `Đã vượt quá hạn SLA ${Math.abs(buf)} phút.`
                : `Chỉ kịp trước hạn SLA ${buf} phút (dưới ngưỡng dự phòng an toàn ≥ 5 phút).`,
              impactNote: `Buffer ${buf >= 0 ? '+' : ''}${buf} phút`,
            });
          }
          return buf;
        });
        const avgBufferMin = buffers.reduce((s, b) => s + b, 0) / buffers.length;
        const urgentCrammedOnSingleTrip = activeTrips.some((t) => (t.orderIds || []).length >= 5);
        if (urgentCrammedOnSingleTrip) {
          r5RiskBufferReasons.push({
            actionLabel: 'Dồn quá nhiều đơn (≥ 5 đơn) vào cùng 1 chuyến xe',
            reason: 'Tập trung rủi ro vào 1 chuyến duy nhất gây trừ 20% điểm dự phòng rủi ro.',
            impactNote: 'Trừ 20% rủi ro dồn chuyến',
          });
        }
        const rawBufferScore = this.normalizeMetric(avgBufferMin, 5, -5);
        r5RiskBufferScore = urgentCrammedOnSingleTrip
          ? Math.max(0, Math.round((rawBufferScore - 20) * 10) / 10)
          : rawBufferScore;
        r5RiskBufferBenchmark = `Buffer TB: ${avgBufferMin >= 0 ? '+' : ''}${avgBufferMin.toFixed(1)} phút  |  Tối ưu (100%): ≥ +5.0 phút  |  Mức 0%: ≤ -5.0 phút`;
        r5RiskBufferActual = `Buffer an toàn TB trước hạn SLA: ${avgBufferMin >= 0 ? '+' : ''}${avgBufferMin.toFixed(1)} phút${
          urgentCrammedOnSingleTrip ? ' (Cảnh báo: dồn ≥5 đơn lên cùng 1 chuyến xe)' : ' • Phân bổ rủi ro hợp lý'
        }`;
        r5Evidence.push(`[Dự phòng rủi ro ${r5W.riskBuffer}đ] ${r5RiskBufferActual} → ${r5RiskBufferScore}/100đ`);
      }

      const role5Card = this.finalizeRoleScorecard(
        {
          roleCode: SimulationRole.TRANSPORT_DISPATCHER,
          roleIndex: 5,
          roleTitle: 'Role 5 · Điều phối vận tải, rủi ro tài chính & xử lý sự cố',
          roleSubtitle: 'Khu 3 & Tuyến giao: Dựa vào bảng bàn giao của Role 4 tại bãi xuất để chọn xe, gom tuyến & xử lý sự cố đường đi',
          assignedMembers: members
            .filter((m) => m.role === SimulationRole.TRANSPORT_DISPATCHER || isSoloTeam)
            .map((m) => ({ id: m.id, userId: m.userId, userName: m.userName })),
          gateTriggered: r5OverloadGate,
          gateReason: r5OverloadGate
            ? 'GATE VI PHẠM RÀNG BUỘC CỨNG: Xếp hàng vượt quá sức chứa trọng tải của xe vận tải!'
            : null,
          gatePenaltyPoints: r5OverloadGate ? 35 : 0,
          naiveBotScore10: 5.3,
          crossRoleCredits: r5CrossCredits,
          evidenceTrail:
            r5Evidence.length > 0
              ? r5Evidence
              : ['Chưa ghi nhận thao tác gọi xe, gán đơn hoặc xuất bến từ Role 5.'],
        },
        [
          {
            key: 'R5_TRANSPORT_COST',
            title: 'Chi phí vận tải / đơn (Phí thuê xe + Phạt trễ SLA)',
            weight: r5W.transportCost,
            normalizedScore: r5CostScore,
            naiveBotScore: 50,
            formulaDesc: 'So sánh tổng chi phí vận tải & tiền phạt trễ hạn trên mỗi đơn với phương án đội xe tối ưu',
            actualSummary: r5CostActual,
            optimalSummary: 'Chọn xe cước phù hợp và gom nhiều đơn cùng tuyến để hạ cước/đơn xuống mức tối ưu',
            benchmarkText: r5CostBenchmark,
            deductionReasons: r5CostReasons,
          },
          {
            key: 'R5_ROUTE_CONSOLIDATION',
            title: 'Gom tuyến & Hệ số lấp đầy xe (Load Factor vs SLA)',
            weight: r5W.routeConsolidation,
            normalizedScore: r5ConsolidationScore,
            naiveBotScore: 52,
            formulaDesc: 'Cân bằng giữa hệ số lấp đầy thùng xe (Load Factor) và gom các đơn cùng Khu A / B / C',
            actualSummary: r5ConsolidationActual,
            optimalSummary: 'Gom ≥ 2 đơn cùng khu vực lên 1 xe cỡ vừa khớp tải trọng thay vì chạy lẻ từng đơn trên xe tải lớn',
            benchmarkText: r5ConsolidationBenchmark,
            deductionReasons: r5ConsolidationReasons,
          },
          {
            key: 'R5_DEPARTURE_TIMING',
            title: 'Thời điểm xuất bến (Độ trễ tại bãi xuất & ETA ≤ Hạn SLA)',
            weight: r5W.departureTiming,
            normalizedScore: r5DepartTimingScore,
            naiveBotScore: 55,
            formulaDesc: 'Độ trễ từ lúc đơn đủ hàng ở Bãi Tập Kết Xuất đến lúc xe rời Dock so với Slack & tỷ lệ giao kịp SLA',
            actualSummary: r5DepartTimingActual,
            optimalSummary: 'Gọi xe vào Dock đón sẵn khi hàng đang qua KCS và bấm Xuất bến ngay khi NV bốc xếp hoàn tất',
            benchmarkText: r5DepartTimingBenchmark,
            deductionReasons: r5DepartTimingReasons,
          },
          {
            key: 'R5_INCIDENT_HANDLING',
            title: 'Xử lý sự cố trên đường (Thời gian phản ứng & Regret chi phí)',
            weight: r5W.incidentHandling,
            normalizedScore: r5IncidentScore,
            naiveBotScore: 54,
            formulaDesc: 'Tốc độ phản hồi sự cố (xe hỏng, tắc đường, Flash Sale) & tối ưu chi phí khắc phục vs tiền phạt SLA',
            actualSummary: r5IncidentActual,
            optimalSummary: 'Phản ứng trong thời hạn Timeout; chọn phương án cứu hộ chi phí tối ưu so với tiền phạt SLA',
            benchmarkText: r5IncidentBenchmark,
            deductionReasons: r5IncidentReasons,
          },
          {
            key: 'R5_RISK_BUFFER',
            title: 'Dự phòng rủi ro (Phân tán đơn GẤP & Buffer thời gian)',
            weight: r5W.riskBuffer,
            normalizedScore: r5RiskBufferScore,
            naiveBotScore: 58,
            formulaDesc: 'Không dồn toàn bộ đơn GẤP rủi ro cao vào 1 xe duy nhất và duy trì buffer thời gian trước hạn SLA',
            actualSummary: r5RiskBufferActual,
            optimalSummary: 'Tách đơn GẤP sát hạn đi xe nhanh riêng, giữ buffer ≥ 5 phút mô phỏng trước hạn SLA',
            benchmarkText: r5RiskBufferBenchmark,
            deductionReasons: r5RiskBufferReasons,
          },
        ],
      );

      const allRoles: JudgeRoleScorecard[] = [role1Card, role2Card, role3Card, role4Card, role5Card];

      const activeRoleCards = allRoles.filter((r) => r.hasSufficientData && r.finalRoleScore100 !== null);
      const avgActiveRoles100 =
        activeRoleCards.length > 0
          ? activeRoleCards.reduce((s, r) => s + (r.finalRoleScore100 || 0), 0) / activeRoleCards.length
          : 0;
      const outcomeScore100 =
        deliveredOrders.length > 0 || activeRoleCards.length > 0 ? Number(team.score || 0) : 0;

      let teamScore100 = 0;
      if (isSoloTeam) {
        if (activeRoleCards.length > 0) {
          const soloStageList = [
            { card: role1Card, w: soloStageWeights.role1 },
            { card: role2Card, w: soloStageWeights.role2 },
            { card: role3Card, w: soloStageWeights.role3 },
            { card: role4Card, w: soloStageWeights.role4 },
            { card: role5Card, w: soloStageWeights.role5 },
          ];
          const totalW = Math.max(1, soloStageList.reduce((s, x) => s + x.w, 0));
          const soloTech100 = soloStageList.reduce(
            (s, x) => s + ((x.card.finalRoleScore100 ?? 0) * x.w) / totalW,
            0,
          );
          teamScore100 =
            Math.round(
              ((soloTech100 * soloProcessWeightPct + outcomeScore100 * soloOutcomeWeightPct) / 100) * 10,
            ) / 10;
        }
      } else if (activeRoleCards.length > 0) {
        teamScore100 = Math.round((avgActiveRoles100 * 0.6 + outcomeScore100 * 0.4) * 10) / 10;
      } else if (deliveredOrders.length > 0) {
        teamScore100 = Math.round(outcomeScore100 * 10) / 10;
      }
      const teamScore10 = Math.round((teamScore100 / 10) * 100) / 100;
      const outcomeScore10 = Math.round((outcomeScore100 / 10) * 100) / 100;

      const getOwnedRolesForMember = (roleCode: SimulationRole): { cards: JudgeRoleScorecard[]; clusterTitle: string } => {
        if (maxMembersPerTeam === 2) {
          if (roleCode === SimulationRole.INVENTORY_MANAGER) {
            return {
              cards: [role1Card, role2Card, role3Card],
              clusterTitle: 'Cụm Đầu vào, Tồn kho & Lấy hàng (Kiêm Role 1 + Role 2 + Role 3)',
            };
          }
          return {
            cards: [role4Card, role5Card],
            clusterTitle: 'Cụm KCS Xuất, Bãi tập kết & Vận tải (Kiêm Role 4 + Role 5)',
          };
        }
        if (maxMembersPerTeam === 3) {
          if (roleCode === SimulationRole.INVENTORY_MANAGER) {
            return {
              cards: [role1Card, role2Card],
              clusterTitle: 'Cụm Tiếp nhận KCS & Tồn kho Kệ (Kiêm Role 1 + Role 2)',
            };
          }
          if (roleCode === SimulationRole.WAREHOUSE_MANAGER) {
            return {
              cards: [role3Card, role4Card],
              clusterTitle: 'Cụm Điều phối Đơn, KCS Băng chuyền & Bãi xuất (Kiêm Role 3 + Role 4)',
            };
          }
          return {
            cards: [role5Card],
            clusterTitle: role5Card.roleTitle,
          };
        }
        if (maxMembersPerTeam === 4) {
          if (roleCode === SimulationRole.CEO) {
            return { cards: [role1Card], clusterTitle: role1Card.roleTitle };
          }
          if (roleCode === SimulationRole.INVENTORY_MANAGER) {
            return { cards: [role2Card], clusterTitle: role2Card.roleTitle };
          }
          if (roleCode === SimulationRole.WAREHOUSE_MANAGER) {
            return {
              cards: [role3Card, role4Card],
              clusterTitle: 'Cụm Điều phối Đơn, KCS Băng chuyền & Bãi xuất (Kiêm Role 3 + Role 4)',
            };
          }
          return { cards: [role5Card], clusterTitle: role5Card.roleTitle };
        }
        const single = allRoles.find((r) => r.roleCode === roleCode) || role4Card;
        return { cards: [single], clusterTitle: single.roleTitle };
      };

      const memberGrades: JudgeMemberFinalGrade[] = members.map((m) => {
        if (isSoloTeam) {
          const stageWeightList = [
            { card: role1Card, w: soloStageWeights.role1 },
            { card: role2Card, w: soloStageWeights.role2 },
            { card: role3Card, w: soloStageWeights.role3 },
            { card: role4Card, w: soloStageWeights.role4 },
            { card: role5Card, w: soloStageWeights.role5 },
          ];
          const totalStageW = Math.max(
            1,
            stageWeightList.reduce((s, x) => s + x.w, 0),
          );
          const hasAnyAction = activeRoleCards.length > 0;
          const soloTechScore10 = hasAnyAction
            ? Math.round(
                (stageWeightList.reduce(
                  (s, x) => s + ((x.card.finalRoleScore10 ?? 0) * x.w) / totalStageW,
                  0,
                )) * 100,
              ) / 100
            : null;
          const anyGate = allRoles.find((r) => r.gateTriggered);
          const final10 =
            soloTechScore10 !== null
              ? Math.round(
                  ((soloTechScore10 * soloProcessWeightPct + outcomeScore10 * soloOutcomeWeightPct) / 100) * 100,
                ) / 100
              : null;
          const breakdownStages = stageWeightList
            .map((x) => `R${x.card.roleIndex}(${x.w}%): ${(x.card.finalRoleScore10 ?? 0).toFixed(1)}đ`)
            .join(' + ');
          return {
            memberId: m.id,
            userId: m.userId,
            userName: m.userName,
            roleCode: m.role,
            roleIndex: 0,
            roleTitle: 'Cá nhân (Kiêm nhiệm toàn trình 5 Khâu Logistics)',
            isSoloMode: true,
            hasSufficientData: soloTechScore10 !== null,
            roleScore10: soloTechScore10,
            teamScore10: outcomeScore10,
            roleWeightPct: soloProcessWeightPct,
            teamWeightPct: soloOutcomeWeightPct,
            finalGrade10: final10,
            naiveBotBenchmark10: 5.5,
            gateTriggered: Boolean(anyGate),
            gateReason: anyGate?.gateReason || null,
            formulaText:
              soloTechScore10 !== null
                ? soloOutcomeWeightPct === 0
                  ? `100% Kỹ thuật 5 Khâu [${breakdownStages}] = ${final10?.toFixed(2)}/10`
                  : `${soloProcessWeightPct}% × ${soloTechScore10.toFixed(2)} (Kỹ thuật 5 Khâu) + ${soloOutcomeWeightPct}% × ${outcomeScore10.toFixed(2)} (KPI Đích) = ${final10?.toFixed(2)}/10`
                : 'Chưa đủ dữ liệu thao tác (N/A)',
            evidenceSummary: allRoles.flatMap((r) => r.evidenceTrail.slice(0, 1)),
          };
        }

        const owned = getOwnedRolesForMember(m.role);
        const activeOwned = owned.cards.filter((c) => c.hasSufficientData && c.finalRoleScore10 !== null);
        const rScore10 =
          activeOwned.length > 0
            ? Math.round(
                (activeOwned.reduce((s, c) => s + (c.finalRoleScore10 || 0), 0) / activeOwned.length) * 100,
              ) / 100
            : null;
        const anyOwnedGate = owned.cards.find((c) => c.gateTriggered);
        const final10 =
          rScore10 !== null
            ? Math.round(((rScore10 * roleWeightPct + teamScore10 * teamWeightPct) / 100) * 100) / 100
            : null;
        const ownedIndicesLabel =
          owned.cards.length > 1
            ? `TB Role ${owned.cards.map((c) => c.roleIndex).join('+')}`
            : `Điểm Role ${owned.cards[0].roleIndex}`;

        return {
          memberId: m.id,
          userId: m.userId,
          userName: m.userName,
          roleCode: m.role,
          roleIndex: owned.cards[0].roleIndex,
          roleTitle: owned.clusterTitle,
          isSoloMode: false,
          hasSufficientData: activeOwned.length > 0,
          roleScore10: rScore10,
          teamScore10,
          roleWeightPct,
          teamWeightPct,
          finalGrade10: final10,
          naiveBotBenchmark10:
            Math.round(
              (owned.cards.reduce((s, c) => s + c.naiveBotScore10, 0) / owned.cards.length) * 10,
            ) / 10,
          gateTriggered: Boolean(anyOwnedGate),
          gateReason: anyOwnedGate?.gateReason || null,
          formulaText:
            rScore10 !== null
              ? `${roleWeightPct}% × ${rScore10.toFixed(2)} (${ownedIndicesLabel}) + ${teamWeightPct}% × ${teamScore10.toFixed(2)} (Điểm Đội) = ${final10?.toFixed(2)}/10`
              : 'Chưa đủ dữ liệu thao tác trong ranh giới Role (N/A — Không cấp điểm cao mặc định)',
          evidenceSummary: owned.cards
            .flatMap((c) => [...c.crossRoleCredits, ...c.evidenceTrail])
            .slice(0, 4),
        };
      });

      teamReports.push({
        teamId: team.id,
        teamName: team.name,
        rank,
        budget: Number(team.budget || 0),
        revenue: Number(team.revenue || 0),
        totalCost: Number(team.totalCost || 0),
        profit: Number(team.revenue || 0) - Number(team.totalCost || 0),
        ordersDelivered: lbEntry?.ordersDelivered ?? deliveredOrders.length,
        ordersTotal: lbEntry?.ordersTotal ?? orders.length,
        onTimeRate: lbEntry?.onTimeRate ?? 100,
        isSubmitted: Boolean(team.isSubmitted),
        submittedAt: team.submittedAt || null,
        submittedElapsedSeconds: team.submittedElapsedSeconds ?? null,
        submittedSimMinute: team.submittedSimMinute ?? null,
        submittedBy: team.submittedBy || null,
        activityLogCount: logs.length,
        teamScore100,
        teamScore10,
        naiveBotTeamScore10: 5.5,
        roleWeightPct,
        teamWeightPct,
        roles: allRoles,
        memberGrades,
      });
    }

    teamReports.sort((a, b) => a.rank - b.rank);

    return {
      roomId: room.id,
      roomCode: room.roomCode,
      roomName: room.roomName,
      status: room.status,
      maxMembersPerTeam,
      roleWeightPct,
      teamWeightPct,
      naiveBotBenchmarkNote:
        'Bot tham chiếu (Naive Bot: lấy đơn FIFO, xếp kệ ngẫu nhiên, gọi xe ngay khi có đơn) đạt ~5.3–5.6/10đ. Sinh viên vận hành tốt đạt 7.5–9.0/10đ; 10/10đ chỉ dành cho phương án trùng khớp tối ưu chuẩn.',
      teams: teamReports,
    };
  }
}

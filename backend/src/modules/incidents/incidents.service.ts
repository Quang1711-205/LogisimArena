import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Incident, IncidentStatus } from '../../entities/incident.entity';
import { Team } from '../../entities/team.entity';
import { Order, OrderPriority, OrderStatus } from '../../entities/order.entity';
import { DecisionLoggerService } from '../simulation/decision-logger.service';
import { SimulationGateway } from '../realtime/simulation.gateway';
import { ScoringService } from '../simulation/scoring.service';

@Injectable()
export class IncidentsService {
  constructor(
    @InjectRepository(Incident) private incidentRepo: Repository<Incident>,
    @InjectRepository(Team) private teamRepo: Repository<Team>,
    @InjectRepository(Order) private orderRepo: Repository<Order>,
    private logger: DecisionLoggerService,
    private gateway: SimulationGateway,
    private scoringService: ScoringService,
  ) {}

  async getTeamIncidents(teamId: string) {
    return await this.incidentRepo.find({
      where: { teamId },
      order: { triggerSimulationMinute: 'ASC' },
    });
  }

  async respondToIncident(data: {
    incidentId: string;
    optionCode: string;
    userName: string;
    userRole: string;
    roomId: string;
  }) {
    const inc = await this.incidentRepo.findOne({ where: { id: data.incidentId } });
    if (!inc) throw new NotFoundException('Sự cố không tồn tại');
    if (inc.status !== IncidentStatus.ACTIVE) {
      throw new BadRequestException('Sự cố không ở trạng thái chờ phản hồi');
    }

    const selectedOption = inc.options.find((opt) => opt.code === data.optionCode);
    if (!selectedOption) throw new BadRequestException('Phương án phản hồi không hợp lệ');

    if (
      selectedOption.costImpact > 500000 &&
      data.userRole !== 'CEO' &&
      data.userRole !== 'TRANSPORT_DISPATCHER' &&
      data.userRole !== 'WAREHOUSE_MANAGER'
    ) {
      throw new BadRequestException(
        'Phương án chi phí trên 500.000đ cần được xử lý bởi Role 5 (Điều phối vận tải & rủi ro tài chính) hoặc Quản lý điều hành',
      );
    }

    inc.status = IncidentStatus.RESOLVED;
    inc.chosenOptionCode = data.optionCode;
    await this.incidentRepo.save(inc);

    const team = await this.teamRepo.findOne({ where: { id: inc.teamId } });
    if (team) {
      team.totalCost = Number(team.totalCost) + selectedOption.costImpact;
      team.profit = Number(team.revenue) - Number(team.totalCost);
      await this.teamRepo.save(team);
    }

    const delayMinutes = Number(selectedOption.delayMinutes || 0);
    const actionEffect = selectedOption.actionEffect || 'NONE';
    let operationalSummary = '';

    if (delayMinutes > 0) {
      const activeOrders = await this.orderRepo.find({
        where: [
          { teamId: inc.teamId, status: OrderStatus.IN_DELIVERY },
          { teamId: inc.teamId, status: OrderStatus.PICKING },
          { teamId: inc.teamId, status: OrderStatus.PACKING },
          { teamId: inc.teamId, status: OrderStatus.READY_TO_SHIP },
        ],
      });

      for (const ord of activeOrders) {
        if (actionEffect === 'DELAY_ORDERS') {
          ord.deadlineSimulationMinute += delayMinutes;
        } else {
          ord.deadlineSimulationMinute = Math.max(1, ord.deadlineSimulationMinute - delayMinutes);
        }
      }
      if (activeOrders.length > 0) {
        await this.orderRepo.save(activeOrders);
      }
      operationalSummary += ` | Trễ/chuyển tải: ${delayMinutes} phút (${activeOrders.length} đơn bị ảnh hưởng)`;
    }

    if (actionEffect === 'SPAWN_EXTRA_ORDERS') {
      const count = Math.max(1, Number(selectedOption.extraOrdersCount || 3));
      const newOrders: Order[] = [];
      for (let i = 0; i < count; i++) {
        newOrders.push(
          this.orderRepo.create({
            teamId: inc.teamId,
            code: `INC-${inc.code}-${i + 1}`,
            priority: OrderPriority.URGENT,
            status: OrderStatus.NEW,
            deadlineSimulationMinute: inc.triggerSimulationMinute + 25,
            totalValue: 1200000,
            penaltyValue: 250000,
          })
        );
      }
      await this.orderRepo.save(newOrders);
      operationalSummary += ` | Phát sinh thêm ${count} đơn hàng khẩn`;
    } else if (actionEffect === 'DISPATCH_RESCUE_3PL') {
      operationalSummary += ' | Điều phối xe cứu trợ / thuê ngoài 3PL';
    } else if (actionEffect === 'OVERTIME_BOOST') {
      operationalSummary += ' | Kích hoạt tăng ca nhân sự';
    }

    await this.logger.logDecision({
      roomId: data.roomId,
      teamId: inc.teamId,
      userName: data.userName,
      decisionType: 'RESOLVE_INCIDENT',
      simulationMinute: inc.triggerSimulationMinute,
      beforeData: { incidentTitle: inc.title, status: 'ACTIVE' },
      commandData: {
        optionCode: data.optionCode,
        chosenLabel: selectedOption.label,
        delayMinutes,
        actionEffect,
      },
      afterData: {
        status: 'RESOLVED',
        costImpact: selectedOption.costImpact,
        delayMinutes,
        actionEffect,
      },
      costImpact: selectedOption.costImpact,
      note: `Phản ứng sự cố "${inc.title}": Chọn "${selectedOption.label}". Chi phí phát sinh: ${selectedOption.costImpact.toLocaleString()}đ${operationalSummary}`,
    });

    const newScore = await this.scoringService.recalculateTeamScore(inc.teamId, inc.triggerSimulationMinute);

    this.gateway.broadcastTeamUpdate(inc.teamId, 'incident_resolved', {
      incident: inc,
      team,
      score: newScore,
    });

    return { success: true, incident: inc, costImpact: selectedOption.costImpact };
  }

  async performOperationalAction(data: {
    incidentId: string;
    action:
      | 'INSPECT'
      | 'START_REPAIR'
      | 'COMPLETE_REPAIR'
      | 'DISPATCH_SUBSTITUTE'
      | 'START_SUBSTITUTE_DEPARTURE'
      | 'DISPATCH_RESCUE'
      | 'COMPLETE_VEHICLE_INCIDENT';
    userName: string;
    userRole: string;
    roomId: string;
    simulationMinute?: number;
    vehicleCode?: string;
    targetLabel?: string;
  }) {
    const inc = await this.incidentRepo.findOne({ where: { id: data.incidentId } });
    if (!inc) throw new NotFoundException('Sự cố không tồn tại');

    const meta = { ...(inc.metadata || {}) };
    const simMinute = Number(data.simulationMinute ?? meta.triggeredSimMinute ?? inc.triggerSimulationMinute ?? 0);
    const now = Date.now();
    let costImpact = 0;
    let note = '';
    let decisionType = 'INCIDENT_RESPONSE';

    if (!meta.firstActionAt) {
      meta.firstActionAt = now;
    }

    if (data.action === 'INSPECT') {
      meta.inspected = true;
      meta.inspectedAt = now;
      decisionType = 'INSPECT_INCIDENT';
      note = `Kiểm tra chẩn đoán sự cố "${inc.title}" (${data.targetLabel || inc.code})`;
    } else if (data.action === 'START_REPAIR') {
      if (!meta.repairCharged) {
        costImpact = Math.max(0, Number(meta.repairCost ?? inc.penaltyAmount ?? 250000));
        meta.repairCharged = true;
        meta.resolutionCost = Number(meta.resolutionCost || 0) + costImpact;
      }
      meta.inProgress = true;
      meta.repairStartedAt = now;
      meta.actionTaken = inc.category === 'CONVEYOR_BREAKDOWN' ? 'REPAIR_CONVEYOR' : 'REPAIR_ROBOT';
      decisionType = inc.category === 'CONVEYOR_BREAKDOWN' ? 'REPAIR_CONVEYOR' : 'REPAIR_ROBOT';
      note = `Gọi kỹ thuật sửa chữa "${inc.title}" (${data.targetLabel || inc.code}) · Chi phí: ${costImpact.toLocaleString('vi-VN')}đ`;
    } else if (data.action === 'DISPATCH_SUBSTITUTE') {
      if (!meta.vehicleActionCharged) {
        costImpact = Math.max(0, Number(meta.substituteTransferCost ?? 200000));
        meta.vehicleActionCharged = true;
        meta.resolutionCost = Number(meta.resolutionCost || 0) + costImpact;
      }
      meta.inProgress = true;
      meta.actionTaken = 'SUBSTITUTE_VEHICLE';
      meta.substituteVehicleCode = data.vehicleCode || 'XE-THAY-THE';
      decisionType = 'DISPATCH_SUBSTITUTE_VEHICLE';
      note = `Điều xe thay thế ${meta.substituteVehicleCode} ra sang tải cho sự cố "${inc.title}" · Phí: ${costImpact.toLocaleString('vi-VN')}đ`;
    } else if (data.action === 'START_SUBSTITUTE_DEPARTURE') {
      meta.substituteDepartedAt = now;
      decisionType = 'START_SUBSTITUTE_VEHICLE';
      note = `Ra lệnh xuất phát cho xe thay thế ${data.vehicleCode || meta.substituteVehicleCode || ''} tiếp tục giao hàng`;
    } else if (data.action === 'DISPATCH_RESCUE') {
      if (!meta.vehicleActionCharged) {
        costImpact = Math.max(0, Number(meta.repairCost ?? inc.penaltyAmount ?? 350000));
        meta.vehicleActionCharged = true;
        meta.resolutionCost = Number(meta.resolutionCost || 0) + costImpact;
      }
      meta.inProgress = true;
      meta.actionTaken = 'RESCUE_REPAIR';
      meta.repairStartedAt = now;
      decisionType = 'DISPATCH_RESCUE_REPAIR';
      note = `Gọi đội cứu hộ sửa chữa trực tiếp cho sự cố "${inc.title}" · Phí: ${costImpact.toLocaleString('vi-VN')}đ`;
    } else if (data.action === 'COMPLETE_REPAIR' || data.action === 'COMPLETE_VEHICLE_INCIDENT') {
      inc.status = IncidentStatus.RESOLVED;
      inc.chosenOptionCode = String(meta.actionTaken || data.action);
      meta.inProgress = false;
      meta.resolvedAt = now;
      meta.resolvedSimMinute = simMinute;
      decisionType = 'RESOLVE_INCIDENT';
      note = `Hoàn tất khắc phục sự cố "${inc.title}" (${data.targetLabel || meta.actionTaken || ''})`;
    }

    inc.metadata = meta;
    await this.incidentRepo.save(inc);

    let team: Team | null = null;
    if (costImpact > 0) {
      team = await this.teamRepo.findOne({ where: { id: inc.teamId } });
      if (team) {
        team.totalCost = Number(team.totalCost) + costImpact;
        team.budget = Math.max(0, Number(team.budget) - costImpact);
        team.profit = Number(team.revenue) - Number(team.totalCost);
        await this.teamRepo.save(team);
      }
    }

    await this.logger.logDecision({
      roomId: data.roomId,
      teamId: inc.teamId,
      userName: data.userName,
      decisionType,
      simulationMinute: simMinute,
      beforeData: { incidentId: inc.id, category: inc.category },
      commandData: {
        action: data.action,
        vehicleCode: data.vehicleCode,
        targetLabel: data.targetLabel,
      },
      afterData: { status: inc.status, costImpact, actionTaken: meta.actionTaken },
      costImpact,
      note,
    });

    const newScore = await this.scoringService.recalculateTeamScore(inc.teamId, simMinute);
    this.gateway.broadcastTeamUpdate(
      inc.teamId,
      inc.status === IncidentStatus.RESOLVED ? 'incident_resolved' : 'incident_updated',
      { incident: inc, team, score: newScore },
    );

    return { success: true, incident: inc, costImpact, team };
  }
}


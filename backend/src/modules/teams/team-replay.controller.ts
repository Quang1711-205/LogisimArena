import { Controller, Get, Post, Param, Body } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { DecisionLoggerService } from '../simulation/decision-logger.service';
import { SimulationService } from '../simulation/simulation.service';
import { Team } from '../../entities/team.entity';
import { Score } from '../../entities/score.entity';
import { Order } from '../../entities/order.entity';

@Controller('teams/:teamId')
export class TeamReplayController {
  constructor(
    private decisionLogger: DecisionLoggerService,
    private simulationService: SimulationService,
    @InjectRepository(Team) private teamRepo: Repository<Team>,
    @InjectRepository(Score) private scoreRepo: Repository<Score>,
    @InjectRepository(Order) private orderRepo: Repository<Order>,
  ) {}

  @Get('replay')
  async getReplayTimeline(@Param('teamId') teamId: string) {
    return await this.decisionLogger.getTeamReplayTimeline(teamId);
  }

  @Post('activity-log')
  async recordActivityLog(
    @Param('teamId') teamId: string,
    @Body()
    body: {
      roomId?: string;
      userId?: string;
      userName?: string;
      userRole?: string;
      decisionType: string;
      commandData?: any;
      afterData?: any;
      note?: string;
    },
  ) {
    let resolvedRoomId = body.roomId;
    if (!resolvedRoomId) {
      const team = await this.teamRepo.findOne({ where: { id: teamId } });
      resolvedRoomId = team?.roomId || '';
    }
    const simMin = await this.decisionLogger.getCurrentSimMinute(resolvedRoomId);
    const saved = await this.decisionLogger.logDecision({
      roomId: resolvedRoomId,
      teamId,
      userId: body.userId,
      userName: body.userName || 'Sinh viên',
      decisionType: body.decisionType || 'UI_INTERACTION',
      simulationMinute: simMin,
      commandData: {
        ...(body.commandData || {}),
        userRole: body.userRole || undefined,
      },
      afterData: body.afterData || null,
      note: body.note || '',
    });
    return { success: true, log: saved };
  }

  @Post('submit')
  async submitTeamExam(
    @Param('teamId') teamId: string,
    @Body() body: { userName?: string; userId?: string },
  ) {
    return await this.simulationService.submitTeam(
      teamId,
      body?.userName || 'Sinh viên',
      body?.userId,
    );
  }

  @Get('dashboard')
  async getTeamDashboard(@Param('teamId') teamId: string) {
    const team = await this.teamRepo.findOne({
      where: { id: teamId },
      relations: ['members', 'room'],
    });
    const score = await this.scoreRepo.findOne({ where: { teamId } });
    const orders = await this.orderRepo.find({ where: { teamId } });
    const room = team?.room;
    const currentSimMinute = !room || room.status === 'WAITING'
      ? 0
      : room.status === 'FINISHED' || room.status === 'CANCELLED'
        ? Math.max(Number(room.durationMinutes || 60), Math.floor(Number(room.elapsedSeconds || 0) / 60))
        : Math.max(0, Math.floor(Number(room.elapsedSeconds || 0) / 60));
    const releasedOrders = orders.filter(
      (o) => Number(o.releaseSimulationMinute || 0) <= currentSimMinute,
    );

    return {
      team,
      room: team?.room || null,
      score,
      totalOrders: releasedOrders.length,
      deliveredOrders: releasedOrders.filter((o) => o.status === 'DELIVERED').length,
      pendingOrders: releasedOrders.filter((o) => o.status !== 'DELIVERED' && o.status !== 'CANCELLED').length,
      upcomingOrdersCount: Math.max(0, orders.length - releasedOrders.length),
      isSubmitted: Boolean(team?.isSubmitted),
      submittedAt: team?.submittedAt || null,
      submittedElapsedSeconds: team?.submittedElapsedSeconds ?? null,
      submittedSimMinute: team?.submittedSimMinute ?? null,
      submittedBy: team?.submittedBy || null,
    };
  }
}


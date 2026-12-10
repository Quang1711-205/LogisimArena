import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { DecisionLog } from '../../entities/decision-log.entity';
import { Room } from '../../entities/room.entity';

@Injectable()
export class DecisionLoggerService {
  constructor(
    @InjectRepository(DecisionLog) private decisionRepo: Repository<DecisionLog>,
    @InjectRepository(Room) private roomRepo: Repository<Room>,
  ) {}

  async getCurrentSimMinute(roomId?: string): Promise<number> {
    if (!roomId) return 0;
    try {
      const room = await this.roomRepo.findOne({ where: { id: roomId } });
      if (!room) return 0;
      return Math.floor(Number(room.elapsedSeconds || 0) / 60);
    } catch {
      return 0;
    }
  }

  async logDecision(data: {
    roomId: string;
    teamId: string;
    userId?: string;
    userName: string;
    decisionType: string;
    simulationMinute?: number;
    beforeData?: any;
    commandData: any;
    afterData?: any;
    costImpact?: number;
    timeImpactSeconds?: number;
    scoreImpact?: any;
    note?: string;
  }): Promise<DecisionLog> {
    let simMin = Number(data.simulationMinute ?? 0);
    if ((!simMin || simMin <= 0) && data.roomId) {
      simMin = await this.getCurrentSimMinute(data.roomId);
    }

    const log = this.decisionRepo.create({
      roomId: data.roomId,
      teamId: data.teamId,
      userId: data.userId,
      userName: data.userName || 'Sinh viên',
      decisionType: data.decisionType,
      simulationMinute: simMin,
      beforeData: data.beforeData,
      commandData: data.commandData || {},
      afterData: data.afterData,
      costImpact: data.costImpact || 0,
      timeImpactSeconds: data.timeImpactSeconds || 0,
      scoreImpact: data.scoreImpact,
      note: data.note,
    });

    return await this.decisionRepo.save(log);
  }

  async getTeamReplayTimeline(teamId: string): Promise<DecisionLog[]> {
    return await this.decisionRepo.find({
      where: { teamId },
      order: { createdAt: 'ASC', simulationMinute: 'ASC' },
    });
  }
}


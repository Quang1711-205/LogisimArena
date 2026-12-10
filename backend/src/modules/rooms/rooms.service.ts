import { Injectable, NotFoundException, BadRequestException, UnauthorizedException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Room, RoomStatus } from '../../entities/room.entity';
import { Team } from '../../entities/team.entity';
import { TeamMember, SimulationRole } from '../../entities/team-member.entity';
import { SimulationService } from '../simulation/simulation.service';
import { SimulationGateway } from '../realtime/simulation.gateway';
import { ScoringService } from '../simulation/scoring.service';

export interface PendingJoinRequest {
  id: string;
  roomId: string;
  userId: string;
  studentName: string;
  teamId: string;
  teamName: string;
  role: SimulationRole;
  requestedAt: string;
}

@Injectable()
export class RoomsService {
  private pendingJoinRequests = new Map<string, PendingJoinRequest[]>();

  constructor(
    @InjectRepository(Room) private roomRepo: Repository<Room>,
    @InjectRepository(Team) private teamRepo: Repository<Team>,
    @InjectRepository(TeamMember) private memberRepo: Repository<TeamMember>,
    private simulationService: SimulationService,
    private gateway: SimulationGateway,
    private scoringService: ScoringService,
  ) {}

  getRequiredRoles(maxMembers: number): SimulationRole[] {
    const clamped = Math.max(1, Math.min(5, Number(maxMembers) || 3));
    if (clamped === 1) {
      return [SimulationRole.WAREHOUSE_MANAGER];
    }
    if (clamped === 2) {
      return [SimulationRole.INVENTORY_MANAGER, SimulationRole.TRANSPORT_DISPATCHER];
    }
    if (clamped === 3) {
      return [
        SimulationRole.INVENTORY_MANAGER,
        SimulationRole.WAREHOUSE_MANAGER,
        SimulationRole.TRANSPORT_DISPATCHER,
      ];
    }
    if (clamped === 4) {
      return [
        SimulationRole.CEO,
        SimulationRole.INVENTORY_MANAGER,
        SimulationRole.WAREHOUSE_MANAGER,
        SimulationRole.TRANSPORT_DISPATCHER,
      ];
    }
    return [
      SimulationRole.CEO,
      SimulationRole.INVENTORY_MANAGER,
      SimulationRole.FINANCE_CUSTOMER,
      SimulationRole.WAREHOUSE_MANAGER,
      SimulationRole.TRANSPORT_DISPATCHER,
    ];
  }

  private validateRoomAccessibleForStudent(room: Room) {
    if (room.status === RoomStatus.FINISHED || room.status === RoomStatus.CANCELLED) {
      throw new BadRequestException('Phòng mô phỏng này đã kết thúc và đóng bài thi, không thể truy cập.');
    }
    const scheduledOpenAt = room.configSnapshot?.scheduledOpenAt;
    if (scheduledOpenAt) {
      const openDate = new Date(scheduledOpenAt);
      if (!isNaN(openDate.getTime()) && new Date() < openDate) {
        const formatted = openDate.toLocaleString('vi-VN', {
          hour: '2-digit',
          minute: '2-digit',
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
        });
        throw new BadRequestException(`Phòng thi chưa mở sảnh chờ. Vui lòng quay lại lúc ${formatted}.`);
      }
    }
  }

  generateRoomCode(): string {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
  }

  async createRoom(data: {
    roomName: string;
    teacherId?: string;
    teamCount?: number;
    durationMinutes?: number;
    initialBudget?: number;
    configSnapshot?: any;
  }): Promise<Room> {
    const roomCode = this.generateRoomCode();
    const duration = data.durationMinutes || 60;
    const room = this.roomRepo.create({
      roomCode,
      roomName: data.roomName || 'Cao điểm 11.11 - Logistics Arena',
      teacherId: data.teacherId || 'TEACHER-DEFAULT',
      status: RoomStatus.WAITING,
      durationMinutes: duration,
      remainingSeconds: duration * 60,
      elapsedSeconds: 0,
      showLiveLeaderboard: true,
      configSnapshot: data.configSnapshot || null,
    });
    const savedRoom = await this.roomRepo.save(room);

    const count = data.teamCount || 2;
    const initialBudget = data.initialBudget || data.configSnapshot?.initialBudget || 20000000;
    for (let i = 1; i <= count; i++) {
      const team = this.teamRepo.create({
        roomId: savedRoom.id,
        name: `Đội Logistics ${String.fromCharCode(64 + i)}`,
        budget: initialBudget,
        revenue: 0,
        totalCost: 0,
        profit: 0,
        score: 80.0,
      });
      await this.teamRepo.save(team);
    }

    await this.simulationService.initializeRoomData(savedRoom.id);

    return await this.getRoomById(savedRoom.id);
  }

  async updateRoomConfig(
    id: string,
    data: {
      roomName?: string;
      durationMinutes?: number;
      teamCount?: number;
      configSnapshot?: any;
    },
  ): Promise<Room> {
    const room = await this.getRoomById(id);

    const updatePayload: Partial<Room> = {};
    if (data.roomName !== undefined && data.roomName.trim()) {
      updatePayload.roomName = data.roomName.trim();
    }
    if (data.durationMinutes !== undefined) {
      const clampedDuration = Math.max(5, Math.min(240, Number(data.durationMinutes) || 60));
      updatePayload.durationMinutes = clampedDuration;
      if (room.status === RoomStatus.WAITING) {
        updatePayload.remainingSeconds = clampedDuration * 60;
      }
    }
    if (data.configSnapshot) {
      updatePayload.configSnapshot = data.configSnapshot;
      if (data.configSnapshot.leaderboardMode) {
        updatePayload.showLiveLeaderboard = data.configSnapshot.leaderboardMode !== 'TEACHER_ONLY';
      }
    }

    const initialBudget =
      Number(data.configSnapshot?.initialBudget) ||
      Number(room.configSnapshot?.initialBudget) ||
      Number(room.teams?.[0]?.budget) ||
      20000000;

    const rawDesiredTeamCount = data.teamCount ?? data.configSnapshot?.teamCount;
    if (rawDesiredTeamCount !== undefined) {
      const desiredTeamCount = Math.max(1, Math.min(8, Number(rawDesiredTeamCount) || 2));
      const sortedTeams = [...(room.teams || [])].sort(
        (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime() || a.name.localeCompare(b.name),
      );

      if (desiredTeamCount > sortedTeams.length) {
        const usedNames = new Set(sortedTeams.map((t) => t.name));
        let letterIndex = 1;
        const toAdd = desiredTeamCount - sortedTeams.length;
        for (let i = 0; i < toAdd; i++) {
          let candidateName = `Đội Logistics ${String.fromCharCode(64 + letterIndex)}`;
          while (usedNames.has(candidateName) && letterIndex < 26) {
            letterIndex++;
            candidateName = `Đội Logistics ${String.fromCharCode(64 + letterIndex)}`;
          }
          usedNames.add(candidateName);
          letterIndex++;

          const newTeam = this.teamRepo.create({
            roomId: room.id,
            name: candidateName,
            budget: initialBudget,
            revenue: 0,
            totalCost: 0,
            profit: 0,
            score: 80.0,
          });
          await this.teamRepo.save(newTeam);
        }
      } else if (desiredTeamCount < sortedTeams.length) {
        const excessCount = sortedTeams.length - desiredTeamCount;
        const candidatesToRemove = sortedTeams.slice(sortedTeams.length - excessCount);
        const occupied = candidatesToRemove.filter((t) => (t.members?.length || 0) > 0);
        if (occupied.length > 0) {
          throw new BadRequestException(
            `Không thể giảm số đội xuống ${desiredTeamCount} vì ${occupied.map((t) => t.name).join(', ')} đã có sinh viên tham gia.`,
          );
        }
        for (const teamToRemove of candidatesToRemove) {
          await this.simulationService.cleanupTeamData(teamToRemove.id);
          await this.teamRepo.delete(teamToRemove.id);
        }
      }
    }

    if (Object.keys(updatePayload).length > 0) {
      await this.roomRepo.update(id, updatePayload);
    }

    if (room.status === RoomStatus.WAITING && data.configSnapshot?.initialBudget !== undefined) {
      await this.teamRepo.update({ roomId: id }, { budget: initialBudget });
    }

    if (room.status === RoomStatus.WAITING && (data.configSnapshot || rawDesiredTeamCount !== undefined)) {
      await this.simulationService.initializeRoomData(id);
    } else if (data.configSnapshot) {
      await this.simulationService.syncRoomOrdersWithConfig(id);
    }

    return await this.getRoomById(id);
  }

  async deleteRoom(id: string): Promise<{ success: boolean; message: string }> {
    const room = await this.getRoomById(id);
    await this.roomRepo.remove(room);
    return { success: true, message: 'Đã xóa phòng mô phỏng' };
  }

  async getAllRooms(): Promise<Room[]> {
    return await this.roomRepo.find({
      relations: ['teams'],
      order: { createdAt: 'DESC' },
    });
  }

  async getRoomsByTeacher(teacherId: string): Promise<Room[]> {
    return await this.roomRepo.find({
      where: { teacherId },
      relations: ['teams', 'teams.members'],
      order: { createdAt: 'DESC' },
    });
  }

  async getRoomById(id: string): Promise<Room> {
    const room = await this.roomRepo.findOne({
      where: { id },
      relations: ['teams', 'teams.members'],
    });
    if (!room) throw new NotFoundException('Phòng không tồn tại');
    return room;
  }

  private serializeLobbyTeams(room: Room) {
    const maxMembers = Math.min(5, Math.max(1, room.configSnapshot?.maxMembersPerTeam || 3));
    const requiredRoles = this.getRequiredRoles(maxMembers);
    return (room.teams || []).map((t) => ({
      id: t.id,
      name: t.name,
      maxMembers,
      requiredRoles,
      members: (t.members || []).map((m) => ({
        id: m.id,
        userId: m.userId,
        userName: m.userName,
        role: m.role,
        isReady: m.isReady,
      })),
    }));
  }

  async getLobbyByCode(roomCode: string) {
    const cleanCode = (roomCode || '').trim().toUpperCase();
    const room = await this.roomRepo.findOne({
      where: { roomCode: cleanCode },
      relations: ['teams', 'teams.members'],
    });
    if (!room) throw new NotFoundException('Mã phòng không chính xác hoặc phòng không tồn tại');

    this.validateRoomAccessibleForStudent(room);

    const maxMembers = Math.min(5, Math.max(1, room.configSnapshot?.maxMembersPerTeam || 3));
    const requiredRoles = this.getRequiredRoles(maxMembers);

    return {
      roomId: room.id,
      roomCode: room.roomCode,
      roomName: room.roomName,
      status: room.status,
      durationMinutes: room.durationMinutes,
      scheduledOpenAt: room.configSnapshot?.scheduledOpenAt || null,
      maxMembersPerTeam: maxMembers,
      requiredRoles,
      teams: this.serializeLobbyTeams(room),
      pendingRequests: this.getJoinRequests(room.id),
    };
  }

  getJoinRequests(roomId: string): PendingJoinRequest[] {
    return this.pendingJoinRequests.get(roomId) || [];
  }

  async requestLateJoin(data: {
    roomCode: string;
    userId?: string;
    studentName: string;
    teamId: string;
    role: SimulationRole;
  }) {
    const cleanCode = (data.roomCode || '').trim().toUpperCase();
    const cleanUserId = (data.userId || '').trim();
    const cleanName = (data.studentName || '').trim();
    if (!cleanUserId) throw new UnauthorizedException('Phiên đăng nhập không hợp lệ, vui lòng đăng nhập lại');
    if (!cleanName) throw new BadRequestException('Vui lòng nhập họ tên sinh viên');
    if (!data.teamId) throw new BadRequestException('Vui lòng chọn đội thi trước khi gửi yêu cầu vào phòng');
    if (!data.role) throw new BadRequestException('Vui lòng chọn vai trò trước khi gửi yêu cầu vào phòng');

    const room = await this.roomRepo.findOne({
      where: { roomCode: cleanCode },
      relations: ['teams', 'teams.members'],
    });
    if (!room) throw new NotFoundException('Mã phòng không chính xác hoặc phòng không tồn tại');

    this.validateRoomAccessibleForStudent(room);

    const maxMembers = Math.min(5, Math.max(1, room.configSnapshot?.maxMembersPerTeam || 3));
    const requiredRoles = this.getRequiredRoles(maxMembers);
    if (!requiredRoles.includes(data.role)) {
      throw new BadRequestException(`Vai trò ${data.role} không hợp lệ cho phòng thi này`);
    }

    let existingMember: TeamMember | undefined;
    const existingTeam = room.teams.find((t) => {
      const found = t.members?.find((m) => m.userId === cleanUserId);
      if (found) {
        existingMember = found;
        return true;
      }
      return false;
    });

    if (existingMember && existingTeam) {
      return {
        alreadyAdmitted: true,
        session: {
          roomId: room.id,
          roomCode: room.roomCode,
          roomName: room.roomName,
          status: room.status,
          teamId: existingTeam.id,
          teamName: existingTeam.name,
          role: existingMember.role,
          studentName: existingMember.userName,
          userId: existingMember.userId,
          teams: this.serializeLobbyTeams(room),
        },
        pendingRequests: this.getJoinRequests(room.id),
      };
    }

    const targetTeam = room.teams.find((t) => t.id === data.teamId);
    if (!targetTeam) throw new BadRequestException('Đội thi bạn chọn không tồn tại trong phòng này');

    const currentMembers = targetTeam.members || [];
    if (currentMembers.length >= maxMembers) {
      throw new BadRequestException(`${targetTeam.name} đã đủ sĩ số (${maxMembers}/${maxMembers}). Vui lòng chọn đội khác.`);
    }

    const roleTaken = currentMembers.find((m) => m.role === data.role);
    if (roleTaken) {
      throw new BadRequestException(
        `Vai trò này trong ${targetTeam.name} đã được chọn bởi ${roleTaken.userName}. Vui lòng chọn vai trò khác.`,
      );
    }

    const resolvedUserId = cleanUserId;
    const existingList = this.getJoinRequests(room.id).filter((r) => r.userId !== resolvedUserId);

    const request: PendingJoinRequest = {
      id: `REQ-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
      roomId: room.id,
      userId: resolvedUserId,
      studentName: cleanName,
      teamId: targetTeam.id,
      teamName: targetTeam.name,
      role: data.role,
      requestedAt: new Date().toISOString(),
    };

    const nextList = [...existingList, request];
    this.pendingJoinRequests.set(room.id, nextList);
    this.gateway.broadcastJoinRequestsUpdated(room.id, nextList);

    return {
      alreadyAdmitted: false,
      request,
      pendingRequests: nextList,
    };
  }

  async approveJoinRequest(roomId: string, requestId: string) {
    const list = this.getJoinRequests(roomId);
    const req = list.find((r) => r.id === requestId);
    if (!req) throw new NotFoundException('Yêu cầu xin vào phòng không còn tồn tại hoặc đã được xử lý');

    const room = await this.roomRepo.findOne({
      where: { id: roomId },
      relations: ['teams', 'teams.members'],
    });
    if (!room) throw new NotFoundException('Phòng không tồn tại');

    const maxMembers = Math.min(5, Math.max(1, room.configSnapshot?.maxMembersPerTeam || 3));
    const targetTeam = room.teams.find((t) => t.id === req.teamId);
    if (!targetTeam) throw new BadRequestException('Đội thi không còn tồn tại');

    const existingMember = (targetTeam.members || []).find((m) => m.userId === req.userId);

    let member = existingMember;
    if (!member) {
      const currentMembers = targetTeam.members || [];
      if (currentMembers.length >= maxMembers) {
        throw new BadRequestException(`${targetTeam.name} đã đủ sĩ số (${maxMembers}/${maxMembers}), không thể duyệt thêm.`);
      }
      const roleTaken = currentMembers.find((m) => m.role === req.role);
      if (roleTaken) {
        throw new BadRequestException(
          `Vai trò ${req.role} trong ${targetTeam.name} đã có ${roleTaken.userName} đảm nhận.`,
        );
      }
      member = this.memberRepo.create({
        teamId: targetTeam.id,
        userId: req.userId,
        userName: req.studentName,
        role: req.role,
        isReady: true,
      });
      await this.memberRepo.save(member);
    }

    const remaining = list.filter((r) => r.id !== requestId);
    this.pendingJoinRequests.set(roomId, remaining);

    const updatedRoom = await this.roomRepo.findOne({
      where: { id: roomId },
      relations: ['teams', 'teams.members'],
    });
    const serializedTeams = this.serializeLobbyTeams(updatedRoom || room);

    const session = {
      roomId: room.id,
      roomCode: room.roomCode,
      roomName: room.roomName,
      status: room.status,
      teamId: targetTeam.id,
      teamName: targetTeam.name,
      role: member.role,
      studentName: member.userName,
      userId: member.userId,
      teams: serializedTeams,
    };

    this.gateway.broadcastLobbyUpdated(roomId, serializedTeams);
    this.gateway.broadcastJoinRequestsUpdated(roomId, remaining);
    this.gateway.broadcastJoinRequestResolved(roomId, {
      requestId: req.id,
      userId: req.userId,
      studentName: req.studentName,
      action: 'APPROVED',
      session,
    });

    return { success: true, session, pendingRequests: remaining };
  }

  async approveAllJoinRequests(roomId: string) {
    const list = [...this.getJoinRequests(roomId)];
    let approvedCount = 0;
    const skipped: { studentName: string; reason: string }[] = [];

    for (const req of list) {
      try {
        await this.approveJoinRequest(roomId, req.id);
        approvedCount++;
      } catch (err: any) {
        skipped.push({
          studentName: req.studentName,
          reason: err?.message || 'Không thể duyệt do đội/vai trò đã kín',
        });
      }
    }

    return {
      success: true,
      approvedCount,
      skipped,
      pendingRequests: this.getJoinRequests(roomId),
    };
  }

  async rejectJoinRequest(roomId: string, requestId: string) {
    const list = this.getJoinRequests(roomId);
    const req = list.find((r) => r.id === requestId);
    if (!req) {
      return { success: true, pendingRequests: list };
    }

    const remaining = list.filter((r) => r.id !== requestId);
    this.pendingJoinRequests.set(roomId, remaining);
    this.gateway.broadcastJoinRequestsUpdated(roomId, remaining);
    this.gateway.broadcastJoinRequestResolved(roomId, {
      requestId: req.id,
      userId: req.userId,
      studentName: req.studentName,
      action: 'REJECTED',
      reason: 'Giảng viên chưa cho phép bạn vào phòng lúc này.',
    });

    return { success: true, pendingRequests: remaining };
  }

  async joinByCode(data: { roomCode: string; userId?: string; studentName: string; role: SimulationRole; teamId?: string }) {
    const cleanCode = (data.roomCode || '').trim().toUpperCase();
    const cleanUserId = (data.userId || '').trim();
    const cleanName = (data.studentName || '').trim();
    if (!cleanUserId) throw new UnauthorizedException('Phiên đăng nhập không hợp lệ, vui lòng đăng nhập lại');
    if (!cleanName) throw new BadRequestException('Vui lòng nhập họ tên sinh viên');

    const room = await this.roomRepo.findOne({
      where: { roomCode: cleanCode },
      relations: ['teams', 'teams.members'],
    });
    if (!room) throw new NotFoundException('Mã phòng không chính xác hoặc phòng không tồn tại');

    this.validateRoomAccessibleForStudent(room);

    const maxMembers = Math.min(5, Math.max(1, room.configSnapshot?.maxMembersPerTeam || 3));
    const requiredRoles = this.getRequiredRoles(maxMembers);
    const chosenRole = data.role || requiredRoles[0];

    if (!requiredRoles.includes(chosenRole)) {
      throw new BadRequestException(`Vai trò ${chosenRole} không thuộc danh sách vai trò của phòng này`);
    }

    let currentMember: TeamMember | undefined;
    let currentTeam = room.teams.find((t) => {
      const found = t.members?.find((m) => m.userId === cleanUserId);
      if (found) {
        currentMember = found;
        return true;
      }
      return false;
    });

    if (room.status === RoomStatus.RUNNING || room.status === RoomStatus.PAUSED) {
      if (!currentMember || !currentTeam) {
        throw new BadRequestException(
          'Phòng thi đã bắt đầu. Vui lòng chọn đội & vai trò rồi gửi yêu cầu xin vào phòng để Giảng viên phê duyệt.',
        );
      }
      return {
        roomId: room.id,
        roomCode: room.roomCode,
        roomName: room.roomName,
        status: room.status,
        teamId: currentTeam.id,
        teamName: currentTeam.name,
        role: currentMember.role,
        studentName: currentMember.userName,
        userId: currentMember.userId,
        teams: this.serializeLobbyTeams(room),
      };
    }

    let targetTeam = data.teamId ? room.teams.find((t) => t.id === data.teamId) : currentTeam;
    if (!targetTeam) {
      targetTeam = room.teams.reduce((prev, curr) => {
        const prevCount = prev.members?.length || 0;
        const currCount = curr.members?.length || 0;
        return currCount < prevCount ? curr : prev;
      }, room.teams[0]);
    }
    if (!targetTeam) throw new BadRequestException('Phòng chưa có đội thi nào được khởi tạo');

    const otherMembersInTarget = (targetTeam.members || []).filter((m) => m.id !== currentMember?.id);
    if (otherMembersInTarget.length >= maxMembers) {
      throw new BadRequestException(`${targetTeam.name} đã đủ sĩ số (${maxMembers}/${maxMembers} thành viên). Vui lòng chọn đội khác.`);
    }

    const roleTaken = otherMembersInTarget.find((m) => m.role === chosenRole);
    if (roleTaken) {
      throw new BadRequestException(`Vai trò này trong ${targetTeam.name} đã được chọn bởi ${roleTaken.userName}. Vui lòng chọn vai trò khác.`);
    }

    if (!currentMember) {
      currentMember = this.memberRepo.create({
        teamId: targetTeam.id,
        userId: cleanUserId,
        userName: cleanName,
        role: chosenRole,
        isReady: true,
      });
      await this.memberRepo.save(currentMember);
    } else {
      currentMember.teamId = targetTeam.id;
      currentMember.userName = cleanName;
      currentMember.role = chosenRole;
      currentMember.isReady = true;
      await this.memberRepo.save(currentMember);
    }

    const updatedRoom = await this.roomRepo.findOne({
      where: { id: room.id },
      relations: ['teams', 'teams.members'],
    });
    const serializedTeams = this.serializeLobbyTeams(updatedRoom || room);
    this.gateway.broadcastLobbyUpdated(room.id, serializedTeams);

    return {
      roomId: room.id,
      roomCode: room.roomCode,
      roomName: room.roomName,
      status: room.status,
      teamId: targetTeam.id,
      teamName: targetTeam.name,
      role: currentMember.role,
      studentName: currentMember.userName,
      userId: currentMember.userId,
      teams: serializedTeams,
    };
  }

  async getLeaderboard(roomId: string) {
    const room = await this.roomRepo.findOne({ where: { id: roomId } });
    if (!room) throw new NotFoundException('Phòng không tồn tại');
    const currentSimMinute =
      room.status === RoomStatus.WAITING ? 0 : Math.floor((room.elapsedSeconds || 0) / 60);
    return await this.scoringService.getRoomLeaderboard(roomId, currentSimMinute);
  }

  async getJudgeReport(roomId: string) {
    const room = await this.roomRepo.findOne({ where: { id: roomId } });
    if (!room) throw new NotFoundException('Phòng không tồn tại');
    return await this.scoringService.getRoomJudgeReport(roomId);
  }
}

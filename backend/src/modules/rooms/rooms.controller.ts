import {
  Controller,
  Post,
  Get,
  Put,
  Delete,
  Body,
  Param,
  Query,
  Request,
  UnauthorizedException,
} from '@nestjs/common';
import { RoomsService } from './rooms.service';
import { SimulationService } from '../simulation/simulation.service';
import { SimulationRole } from '../../entities/team-member.entity';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../../entities/user.entity';

@Controller('rooms')
export class RoomsController {
  constructor(
    private readonly roomsService: RoomsService,
    private readonly simService: SimulationService,
  ) {}

  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @Get()
  async getRooms(@Query('teacherId') teacherId?: string) {
    if (teacherId) {
      return await this.roomsService.getRoomsByTeacher(teacherId);
    }
    return await this.roomsService.getAllRooms();
  }

  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @Post()
  async createRoom(
    @Body()
    body: {
      roomName: string;
      teacherId?: string;
      teamCount?: number;
      durationMinutes?: number;
      initialBudget?: number;
      configSnapshot?: any;
    },
    @Request() req: any,
  ) {
    return await this.roomsService.createRoom({
      ...body,
      teacherId: req?.user?.id || body.teacherId,
    });
  }

  @Get('lobby/:roomCode')
  async getLobby(@Param('roomCode') roomCode: string) {
    return await this.roomsService.getLobbyByCode(roomCode);
  }

  @Get(':id')
  async getRoom(@Param('id') id: string) {
    return await this.roomsService.getRoomById(id);
  }

  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @Put(':id/config')
  async updateConfig(
    @Param('id') id: string,
    @Body()
    body: {
      roomName?: string;
      durationMinutes?: number;
      teamCount?: number;
      configSnapshot?: any;
    },
  ) {
    return await this.roomsService.updateRoomConfig(id, body);
  }

  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @Delete(':id')
  async deleteRoom(@Param('id') id: string) {
    return await this.roomsService.deleteRoom(id);
  }

  @Post('join')
  async joinRoom(
    @Body()
    body: {
      roomCode: string;
      userId?: string;
      studentName?: string;
      role: SimulationRole;
      teamId?: string;
    },
    @Request() req: any,
  ) {
    if (!req?.user?.id) {
      throw new UnauthorizedException('Phiên đăng nhập không hợp lệ, vui lòng đăng nhập lại');
    }
    return await this.roomsService.joinByCode({
      roomCode: body.roomCode,
      role: body.role,
      teamId: body.teamId,
      userId: String(req.user.id),
      studentName: String(req.user.fullName || body.studentName || '').trim(),
    });
  }

  @Post('request-join')
  async requestLateJoin(
    @Body()
    body: {
      roomCode: string;
      userId?: string;
      studentName?: string;
      teamId: string;
      role: SimulationRole;
    },
    @Request() req: any,
  ) {
    if (!req?.user?.id) {
      throw new UnauthorizedException('Phiên đăng nhập không hợp lệ, vui lòng đăng nhập lại');
    }
    return await this.roomsService.requestLateJoin({
      roomCode: body.roomCode,
      teamId: body.teamId,
      role: body.role,
      userId: String(req.user.id),
      studentName: String(req.user.fullName || body.studentName || '').trim(),
    });
  }

  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @Get(':id/join-requests')
  async getJoinRequests(@Param('id') id: string) {
    return this.roomsService.getJoinRequests(id);
  }

  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @Post(':id/join-requests/approve-all')
  async approveAllJoinRequests(@Param('id') id: string) {
    return await this.roomsService.approveAllJoinRequests(id);
  }

  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @Post(':id/join-requests/:requestId/approve')
  async approveJoinRequest(@Param('id') id: string, @Param('requestId') requestId: string) {
    return await this.roomsService.approveJoinRequest(id, requestId);
  }

  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @Post(':id/join-requests/:requestId/reject')
  async rejectJoinRequest(@Param('id') id: string, @Param('requestId') requestId: string) {
    return await this.roomsService.rejectJoinRequest(id, requestId);
  }

  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @Post(':id/start')
  async startRoom(@Param('id') id: string) {
    await this.simService.startRoom(id);
    return { success: true, message: 'Phòng đã bắt đầu mô phỏng' };
  }

  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @Post(':id/pause')
  async pauseRoom(@Param('id') id: string) {
    await this.simService.pauseRoom(id);
    return { success: true, message: 'Phòng đã tạm dừng' };
  }

  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @Post(':id/finish')
  async finishRoom(@Param('id') id: string) {
    await this.simService.finishRoom(id);
    return { success: true, message: 'Phòng đã kết thúc' };
  }

  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @Post(':id/trigger-incident')
  async triggerIncident(
    @Param('id') id: string,
    @Body() body: { title: string; description: string; options?: any[] },
  ) {
    return await this.simService.triggerEmergencyIncident(id, body);
  }

  @Get(':id/leaderboard')
  async getLeaderboard(@Param('id') id: string) {
    return await this.roomsService.getLeaderboard(id);
  }

  @Get(':id/judge-report')
  async getJudgeReport(@Param('id') id: string) {
    return await this.roomsService.getJudgeReport(id);
  }
}

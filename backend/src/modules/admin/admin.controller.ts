import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  BadRequestException,
  Request,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuthService } from '../auth/auth.service';
import { AuditService } from '../audit/audit.service';
import { RoomsService } from '../rooms/rooms.service';
import { SimulationService } from '../simulation/simulation.service';
import { Room } from '../../entities/room.entity';
import { Team } from '../../entities/team.entity';
import { User, UserRole } from '../../entities/user.entity';
import { Roles } from '../auth/decorators/roles.decorator';

@Roles(UserRole.ADMIN)
@Controller('admin')
export class AdminController {
  constructor(
    private readonly authService: AuthService,
    private readonly auditService: AuditService,
    private readonly roomsService: RoomsService,
    private readonly simService: SimulationService,
    @InjectRepository(Room) private readonly roomRepo: Repository<Room>,
    @InjectRepository(Team) private readonly teamRepo: Repository<Team>,
    @InjectRepository(User) private readonly userRepo: Repository<User>,
  ) {}

  @Get('stats')
  async getSystemStats() {
    const [
      totalUsers,
      adminsCount,
      teachersCount,
      studentsCount,
      activeUsersCount,
      totalRooms,
      activeRooms,
      totalTeams,
      auditStats,
    ] = await Promise.all([
      this.userRepo.count(),
      this.userRepo.count({ where: { role: UserRole.ADMIN } }),
      this.userRepo.count({ where: { role: UserRole.TEACHER } }),
      this.userRepo.count({ where: { role: UserRole.STUDENT } }),
      this.userRepo.count({ where: { isActive: true } }),
      this.roomRepo.count(),
      this.roomRepo.count({ where: { status: 'RUNNING' as any } }),
      this.teamRepo.count(),
      this.auditService.getStats(),
    ]);

    return {
      totalUsers,
      adminsCount,
      teachersCount,
      studentsCount,
      activeUsersCount,
      totalRooms,
      activeRooms,
      totalTeams,
      ...auditStats,
    };
  }

  @Get('users')
  async listUsers() {
    return await this.authService.getAllUsers();
  }

  @Post('users')
  async createUser(
    @Body()
    body: {
      email: string;
      fullName: string;
      password: string;
      role?: UserRole;
      studentCode?: string;
    },
  ) {
    return await this.authService.register(body, true);
  }

  @Patch('users/:id/role')
  async updateUserRole(
    @Param('id') id: string,
    @Body() body: { role: UserRole },
    @Request() req: any,
  ) {
    if (req.user?.id === id) {
      throw new BadRequestException('Không thể tự thay đổi vai trò của chính tài khoản Admin đang đăng nhập');
    }
    return await this.authService.updateUserRole(id, body.role);
  }

  @Patch('users/:id/status')
  async updateUserStatus(
    @Param('id') id: string,
    @Body() body: { isActive: boolean },
    @Request() req: any,
  ) {
    if (req.user?.id === id && body.isActive === false) {
      throw new BadRequestException('Không thể tự khóa tài khoản Admin đang đăng nhập');
    }
    return await this.authService.updateUserStatus(id, body.isActive);
  }

  @Patch('users/:id/reset-password')
  async resetUserPassword(
    @Param('id') id: string,
    @Body() body: { newPassword: string },
  ) {
    return await this.authService.resetUserPassword(id, body.newPassword);
  }

  @Delete('users/:id')
  async deleteUser(@Param('id') id: string, @Request() req: any) {
    if (req.user?.id === id) {
      throw new BadRequestException('Không thể tự xóa tài khoản Admin đang đăng nhập');
    }
    return await this.authService.deleteUser(id);
  }

  @Get('users/:id/audit-logs')
  async getUserAuditLogs(
    @Param('id') id: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return await this.auditService.queryLogs({
      userId: id,
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 30,
    });
  }

  @Get('rooms')
  async listAllRooms() {
    const rooms = await this.roomsService.getAllRooms();
    const users = await this.userRepo.find();
    const userById = new Map(users.map((u) => [u.id, u]));
    return rooms.map((r: any) => ({
      ...r,
      teacherName: userById.get(r.teacherId)?.fullName || 'Chưa xác định',
      teacherEmail: userById.get(r.teacherId)?.email || '',
    }));
  }

  @Post('rooms/:id/force-finish')
  async forceFinishRoom(@Param('id') id: string) {
    await this.simService.finishRoom(id);
    return { success: true, message: 'Đã dừng và kết thúc phòng mô phỏng' };
  }

  @Delete('rooms/:id')
  async deleteRoom(@Param('id') id: string) {
    return await this.roomsService.deleteRoom(id);
  }

  @Get('audit-logs')
  async getSystemAuditLogs(
    @Query('userId') userId?: string,
    @Query('role') role?: string,
    @Query('action') action?: string,
    @Query('search') search?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return await this.auditService.queryLogs({
      userId,
      role,
      action,
      search,
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 30,
    });
  }
}

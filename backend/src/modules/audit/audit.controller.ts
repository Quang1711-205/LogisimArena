import { Controller, Get, Query, Request } from '@nestjs/common';
import { AuditService } from './audit.service';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../../entities/user.entity';

@Controller('audit-logs')
export class AuditController {
  constructor(private readonly auditService: AuditService) {}

  @Get('my')
  async getMyLogs(
    @Request() req: any,
    @Query('action') action?: string,
    @Query('search') search?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return await this.auditService.queryLogs({
      userId: req.user?.id,
      action,
      search,
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 30,
    });
  }

  @Roles(UserRole.ADMIN)
  @Get()
  async getAllLogs(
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


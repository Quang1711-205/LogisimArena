import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UserActivityLog } from '../../entities/user-activity-log.entity';

export interface AuditLogInput {
  userId?: string | null;
  userEmail?: string | null;
  userName?: string | null;
  userRole?: string | null;
  action: string;
  method?: string | null;
  path?: string | null;
  resourceType?: string | null;
  resourceId?: string | null;
  summary: string;
  metadata?: Record<string, any> | null;
  ipAddress?: string | null;
  userAgent?: string | null;
  statusCode?: number;
}

export interface AuditLogQuery {
  userId?: string;
  role?: string;
  action?: string;
  search?: string;
  page?: number;
  limit?: number;
}

@Injectable()
export class AuditService {
  constructor(
    @InjectRepository(UserActivityLog)
    private readonly auditRepo: Repository<UserActivityLog>,
  ) {}

  async log(entry: AuditLogInput): Promise<UserActivityLog | null> {
    try {
      const record = this.auditRepo.create({
        userId: entry.userId || null,
        userEmail: entry.userEmail || null,
        userName: entry.userName || null,
        userRole: entry.userRole || null,
        action: entry.action,
        method: entry.method || null,
        path: entry.path ? entry.path.slice(0, 250) : null,
        resourceType: entry.resourceType || null,
        resourceId: entry.resourceId ? String(entry.resourceId).slice(0, 64) : null,
        summary: entry.summary,
        metadata: entry.metadata || null,
        ipAddress: entry.ipAddress ? String(entry.ipAddress).slice(0, 64) : null,
        userAgent: entry.userAgent ? String(entry.userAgent).slice(0, 250) : null,
        statusCode: entry.statusCode ?? 200,
      });
      return await this.auditRepo.save(record);
    } catch {
      return null;
    }
  }

  async queryLogs(query: AuditLogQuery) {
    const page = Math.max(1, Number(query.page || 1));
    const limit = Math.min(100, Math.max(1, Number(query.limit || 30)));

    const qb = this.auditRepo.createQueryBuilder('log');

    if (query.userId) {
      qb.andWhere('log.userId = :userId', { userId: query.userId });
    }
    if (query.role && query.role !== 'ALL') {
      qb.andWhere('log.userRole = :role', { role: query.role });
    }
    if (query.action && query.action !== 'ALL') {
      qb.andWhere('log.action = :action', { action: query.action });
    }
    if (query.search && query.search.trim()) {
      const q = `%${query.search.trim().toLowerCase()}%`;
      qb.andWhere(
        '(LOWER(log.summary) LIKE :q OR LOWER(COALESCE(log.userName, \'\')) LIKE :q OR LOWER(COALESCE(log.userEmail, \'\')) LIKE :q OR LOWER(log.action) LIKE :q)',
        { q },
      );
    }

    qb.orderBy('log.createdAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);

    const [items, total] = await qb.getManyAndCount();
    return {
      items,
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };
  }

  async getStats() {
    const totalLogs = await this.auditRepo.count();
    const loginCount = await this.auditRepo.count({ where: { action: 'LOGIN' } });
    const failedLoginCount = await this.auditRepo.count({ where: { action: 'LOGIN_FAILED' } });
    const roomActionsCount = await this.auditRepo
      .createQueryBuilder('log')
      .where('log.action LIKE :prefix', { prefix: 'ROOM_%' })
      .getCount();
    return {
      totalLogs,
      loginCount,
      failedLoginCount,
      roomActionsCount,
    };
  }
}


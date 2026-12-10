import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { AuditService } from './audit.service';

interface MappedAuditAction {
  action: string;
  resourceType: string;
  resourceId?: string | null;
  summary: string;
}

function resolveRequestAudit(
  method: string,
  rawPath: string,
  body: any,
  result: any,
): MappedAuditAction | null {
  const path = rawPath.split('?')[0].replace(/^\/api/, '');

  if (
    path.startsWith('/auth/login') ||
    path.startsWith('/auth/logout') ||
    path.startsWith('/auth/refresh') ||
    path.startsWith('/auth/me')
  ) {
    return null;
  }

  if (method === 'POST' && path === '/rooms') {
    const name = body?.roomName || result?.roomName || 'Phòng mới';
    const code = result?.roomCode ? ` (PIN: ${result.roomCode})` : '';
    return {
      action: 'ROOM_CREATE',
      resourceType: 'ROOM',
      resourceId: result?.id || null,
      summary: `Tạo phòng mô phỏng "${name}"${code}`,
    };
  }

  const roomConfigMatch = path.match(/^\/rooms\/([^/]+)\/config$/);
  if (method === 'PUT' && roomConfigMatch) {
    const name = body?.roomName || result?.roomName || roomConfigMatch[1];
    const parts: string[] = [];
    if (body?.roomName) parts.push(`tên "${body.roomName}"`);
    if (body?.durationMinutes) parts.push(`thời lượng ${body.durationMinutes} phút`);
    if (body?.teamCount) parts.push(`${body.teamCount} đội`);
    if (body?.configSnapshot) parts.push('cấu hình kịch bản/kho/thang điểm');
    return {
      action: 'ROOM_CONFIG_UPDATE',
      resourceType: 'ROOM',
      resourceId: roomConfigMatch[1],
      summary: `Cập nhật cấu hình phòng "${name}"${parts.length ? ` (${parts.join(', ')})` : ''}`,
    };
  }

  const roomStartMatch = path.match(/^\/rooms\/([^/]+)\/start$/);
  if (method === 'POST' && roomStartMatch) {
    return {
      action: 'ROOM_START',
      resourceType: 'ROOM',
      resourceId: roomStartMatch[1],
      summary: `Bắt đầu / Tiếp tục phòng mô phỏng`,
    };
  }

  const roomPauseMatch = path.match(/^\/rooms\/([^/]+)\/pause$/);
  if (method === 'POST' && roomPauseMatch) {
    return {
      action: 'ROOM_PAUSE',
      resourceType: 'ROOM',
      resourceId: roomPauseMatch[1],
      summary: `Tạm dừng phòng mô phỏng`,
    };
  }

  const roomFinishMatch = path.match(/^\/rooms\/([^/]+)\/finish$/);
  if (method === 'POST' && roomFinishMatch) {
    return {
      action: 'ROOM_FINISH',
      resourceType: 'ROOM',
      resourceId: roomFinishMatch[1],
      summary: `Kết thúc & chốt điểm phòng mô phỏng`,
    };
  }

  const roomDeleteMatch = path.match(/^\/rooms\/([^/]+)$/);
  if (method === 'DELETE' && roomDeleteMatch) {
    return {
      action: 'ROOM_DELETE',
      resourceType: 'ROOM',
      resourceId: roomDeleteMatch[1],
      summary: `Xóa phòng mô phỏng`,
    };
  }

  const incidentTriggerMatch = path.match(/^\/rooms\/([^/]+)\/trigger-incident$/);
  if (method === 'POST' && incidentTriggerMatch) {
    return {
      action: 'INCIDENT_TRIGGER',
      resourceType: 'ROOM',
      resourceId: incidentTriggerMatch[1],
      summary: `Phát động sự cố đột xuất: "${body?.title || 'Sự cố'}"`,
    };
  }

  const approveJoinMatch = path.match(/^\/rooms\/([^/]+)\/join-requests/);
  if (method === 'POST' && approveJoinMatch) {
    const isReject = path.includes('/reject');
    const isAll = path.includes('/approve-all');
    return {
      action: isReject ? 'ROOM_REJECT_JOIN' : 'ROOM_APPROVE_JOIN',
      resourceType: 'ROOM',
      resourceId: approveJoinMatch[1],
      summary: isAll
        ? 'Phê duyệt tất cả yêu cầu xin vào phòng'
        : isReject
          ? 'Từ chối yêu cầu xin vào phòng'
          : 'Phê duyệt thí sinh vào phòng thi',
    };
  }

  if (path.startsWith('/admin/users')) {
    const idMatch = path.match(/^\/admin\/users\/([^/]+)/);
    const targetId = idMatch ? idMatch[1] : result?.user?.id || result?.id || null;
    if (method === 'POST' && path === '/admin/users') {
      return {
        action: 'ADMIN_USER_CREATE',
        resourceType: 'USER',
        resourceId: targetId,
        summary: `Tạo tài khoản ${body?.email || ''} (${body?.role || 'STUDENT'})`,
      };
    }
    if (method === 'PATCH' && path.endsWith('/role')) {
      return {
        action: 'ADMIN_USER_ROLE_CHANGE',
        resourceType: 'USER',
        resourceId: targetId,
        summary: `Đổi vai trò tài khoản sang ${body?.role}`,
      };
    }
    if (method === 'PATCH' && path.endsWith('/status')) {
      return {
        action: 'ADMIN_USER_STATUS_CHANGE',
        resourceType: 'USER',
        resourceId: targetId,
        summary: body?.isActive ? 'Mở khóa tài khoản người dùng' : 'Khóa tài khoản người dùng',
      };
    }
    if (method === 'PATCH' && path.endsWith('/reset-password')) {
      return {
        action: 'ADMIN_USER_PASSWORD_RESET',
        resourceType: 'USER',
        resourceId: targetId,
        summary: 'Đặt lại mật khẩu cho tài khoản người dùng',
      };
    }
    if (method === 'DELETE') {
      return {
        action: 'ADMIN_USER_DELETE',
        resourceType: 'USER',
        resourceId: targetId,
        summary: 'Xóa tài khoản người dùng khỏi hệ thống',
      };
    }
  }

  if (path.startsWith('/admin/rooms')) {
    const idMatch = path.match(/^\/admin\/rooms\/([^/]+)/);
    return {
      action: method === 'DELETE' ? 'ADMIN_ROOM_DELETE' : 'ADMIN_ROOM_ACTION',
      resourceType: 'ROOM',
      resourceId: idMatch ? idMatch[1] : null,
      summary:
        method === 'DELETE'
          ? 'Quản trị viên xóa phòng mô phỏng'
          : 'Quản trị viên dừng khẩn cấp phòng mô phỏng',
    };
  }

  if (path.startsWith('/wms/')) {
    const segment = path.split('/')[2] || 'wms';
    const verb =
      method === 'POST' ? 'Thêm mới' : method === 'PUT' || method === 'PATCH' ? 'Cập nhật' : 'Xóa';
    const labelMap: Record<string, string> = {
      warehouses: 'kho hàng',
      units: 'đơn vị tính',
      categories: 'danh mục sản phẩm',
      products: 'sản phẩm',
      racks: 'dãy kệ',
      bins: 'vị trí ô kệ',
      partners: 'đối tác / NCC',
      staff: 'nhân sự kho',
      vouchers: 'phiếu nhập xuất',
      'transfer-audits': 'phiếu luân chuyển',
    };
    const itemName = body?.name || body?.skuName || body?.code || body?.skuCode || '';
    return {
      action: `WMS_${segment.toUpperCase().replace(/[^A-Z0-9]/g, '_')}_${method}`,
      resourceType: 'WMS',
      resourceId: result?.id || null,
      summary: `${verb} ${labelMap[segment] || segment}${itemName ? `: ${itemName}` : ''}`,
    };
  }

  if (path === '/rooms/join' || path === '/rooms/request-join') {
    return {
      action: path === '/rooms/join' ? 'ROOM_JOIN' : 'ROOM_REQUEST_JOIN',
      resourceType: 'ROOM',
      resourceId: body?.roomCode || null,
      summary:
        path === '/rooms/join'
          ? `Tham gia phòng thi mã PIN ${body?.roomCode || ''}`
          : `Gửi yêu cầu xin vào phòng muộn mã PIN ${body?.roomCode || ''}`,
    };
  }

  const submitMatch = path.match(/^\/teams\/([^/]+)\/submit$/);
  if (method === 'POST' && submitMatch) {
    return {
      action: 'TEAM_SUBMIT_EXAM',
      resourceType: 'TEAM',
      resourceId: submitMatch[1],
      summary: 'Nộp bài & chốt kết quả phòng mô phỏng',
    };
  }

  return null;
}

@Injectable()
export class ActivityAuditInterceptor implements NestInterceptor {
  constructor(private readonly auditService: AuditService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const httpCtx = context.switchToHttp();
    const request = httpCtx.getRequest();
    const response = httpCtx.getResponse();

    const method = String(request?.method || 'GET').toUpperCase();
    if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
      return next.handle();
    }

    const rawPath: string = request?.originalUrl || request?.url || '';
    const ipAddress =
      (request?.headers?.['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
      request?.ip ||
      null;
    const userAgent = (request?.headers?.['user-agent'] as string) || null;

    return next.handle().pipe(
      tap({
        next: (result) => {
          const user = request?.user;
          if (!user?.id) return;
          const mapped = resolveRequestAudit(method, rawPath, request?.body, result);
          if (!mapped) return;

          const safeMeta: Record<string, any> = {};
          if (request?.body && typeof request.body === 'object') {
            const keys = Object.keys(request.body).filter(
              (k) => !['password', 'pass', 'passwordHash', 'refreshToken'].includes(k),
            );
            keys.slice(0, 10).forEach((k) => {
              const val = request.body[k];
              if (k === 'configSnapshot' && val && typeof val === 'object') {
                safeMeta.configKeys = Object.keys(val);
              } else {
                safeMeta[k] = val;
              }
            });
          }

          void this.auditService.log({
            userId: user.id,
            userEmail: user.email,
            userName: user.fullName,
            userRole: user.role,
            action: mapped.action,
            method,
            path: rawPath.split('?')[0],
            resourceType: mapped.resourceType,
            resourceId: mapped.resourceId || null,
            summary: mapped.summary,
            metadata: Object.keys(safeMeta).length > 0 ? safeMeta : null,
            ipAddress,
            userAgent,
            statusCode: response?.statusCode || 200,
          });
        },
      }),
    );
  }
}


import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { User } from '../../../entities/user.entity';

export const JWT_ACCESS_SECRET =
  process.env.JWT_SECRET || 'super-secret-logisim-arena-key-2026';

export const JWT_REFRESH_SECRET =
  process.env.JWT_REFRESH_SECRET || 'super-secret-logisim-arena-refresh-key-2026';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwtService: JwtService,
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const authHeader: string = request.headers?.authorization || '';
    const [scheme, token] = authHeader.split(' ');

    if (scheme !== 'Bearer' || !token) {
      throw new UnauthorizedException('Phiên đăng nhập không hợp lệ hoặc thiếu Access Token');
    }

    let payload: any;
    try {
      payload = await this.jwtService.verifyAsync(token, {
        secret: JWT_ACCESS_SECRET,
      });
    } catch {
      throw new UnauthorizedException('Access Token đã hết hạn hoặc không hợp lệ');
    }

    if (payload?.tokenType && payload.tokenType !== 'access') {
      throw new UnauthorizedException('Token không đúng loại Access Token');
    }

    const user = await this.userRepo.findOne({ where: { id: payload.sub } });
    if (!user) {
      throw new UnauthorizedException('Tài khoản không còn tồn tại trong hệ thống');
    }
    if (user.isActive === false) {
      throw new UnauthorizedException('Tài khoản của bạn đã bị khóa bởi Quản trị viên');
    }

    request.user = {
      id: user.id,
      sub: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      studentCode: user.studentCode,
      isActive: user.isActive,
    };

    return true;
  }
}


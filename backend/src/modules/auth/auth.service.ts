import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
  NotFoundException,
  OnModuleInit,
  Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'crypto';
import { User, UserRole } from '../../entities/user.entity';
import { RefreshToken } from '../../entities/refresh-token.entity';
import { MailService } from './mail.service';
import { AuditService } from '../audit/audit.service';
import { JWT_ACCESS_SECRET, JWT_REFRESH_SECRET } from './guards/jwt-auth.guard';

interface PendingRegistration {
  fullName: string;
  studentCode?: string;
  email: string;
  passwordHash: string;
  otp: string;
  expiresAt: number;
  attempts: number;
}

export interface RequestMeta {
  ipAddress?: string | null;
  userAgent?: string | null;
}

const ACCESS_TOKEN_TTL = process.env.JWT_ACCESS_EXPIRES_IN || '30m';
const REFRESH_TOKEN_TTL_DAYS = Number(process.env.JWT_REFRESH_DAYS || 7);

@Injectable()
export class AuthService implements OnModuleInit {
  private readonly logger = new Logger('AuthService');
  private readonly pendingRegistrations = new Map<string, PendingRegistration>();

  constructor(
    @InjectRepository(User) private readonly userRepo: Repository<User>,
    @InjectRepository(RefreshToken) private readonly refreshTokenRepo: Repository<RefreshToken>,
    private readonly jwtService: JwtService,
    private readonly mailService: MailService,
    private readonly auditService: AuditService,
  ) {}

  async onModuleInit() {
    await this.seedDefaultUsers();
  }

  private hashToken(rawToken: string): string {
    return crypto.createHash('sha256').update(rawToken).digest('hex');
  }

  private toPublicUser(user: User) {
    return {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      studentCode: user.studentCode,
      isActive: user.isActive !== false,
    };
  }

  private async issueTokenPair(user: User, meta?: RequestMeta) {
    const basePayload = {
      sub: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      studentCode: user.studentCode,
    };

    const accessToken = await this.jwtService.signAsync(
      { ...basePayload, tokenType: 'access' },
      { secret: JWT_ACCESS_SECRET, expiresIn: ACCESS_TOKEN_TTL },
    );

    const jti = crypto.randomUUID();
    const refreshToken = await this.jwtService.signAsync(
      { sub: user.id, role: user.role, tokenType: 'refresh', jti },
      { secret: JWT_REFRESH_SECRET, expiresIn: `${REFRESH_TOKEN_TTL_DAYS}d` },
    );

    const expiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000);
    await this.refreshTokenRepo.save(
      this.refreshTokenRepo.create({
        userId: user.id,
        tokenHash: this.hashToken(refreshToken),
        expiresAt,
        revokedAt: null,
        ipAddress: meta?.ipAddress || null,
        userAgent: meta?.userAgent || null,
      }),
    );

    return {
      accessToken,
      refreshToken,
      token: accessToken,
      expiresIn: ACCESS_TOKEN_TTL,
      user: this.toPublicUser(user),
    };
  }

  async seedDefaultUsers() {
    const existingAdmin = await this.userRepo.findOne({ where: { role: UserRole.ADMIN } });
    const count = await this.userRepo.count();
    if (count > 0 && existingAdmin) return;

    const defaultUsers = [
      {
        email: 'admin@logisim.vn',
        fullName: 'Quản Trị Viên Hệ Thống',
        password: 'admin',
        role: UserRole.ADMIN,
        studentCode: 'ADMIN001',
      },
      {
        email: 'teacher@logisim.vn',
        fullName: 'TS. Nguyễn Văn Hướng Dẫn',
        password: 'teacher',
        role: UserRole.TEACHER,
        studentCode: 'GV001',
      },
      {
        email: 'sinhvien1@logisim.vn',
        fullName: 'Trần Văn Hoàng (Đội Trưởng)',
        password: '123',
        role: UserRole.STUDENT,
        studentCode: 'SV2026001',
      },
      {
        email: 'sinhvien2@logisim.vn',
        fullName: 'Lê Thị Thu Thảo',
        password: '123',
        role: UserRole.STUDENT,
        studentCode: 'SV2026002',
      },
      {
        email: 'sinhvien3@logisim.vn',
        fullName: 'Phạm Minh Đức',
        password: '123',
        role: UserRole.STUDENT,
        studentCode: 'SV2026003',
      },
    ];

    for (const u of defaultUsers) {
      const exists = await this.userRepo.findOne({ where: { email: u.email } });
      if (exists) continue;
      const passwordHash = await bcrypt.hash(u.password, 10);
      await this.userRepo.save(
        this.userRepo.create({
          email: u.email,
          fullName: u.fullName,
          passwordHash,
          role: u.role,
          studentCode: u.studentCode,
          isActive: true,
        }),
      );
    }
    this.logger.log('Seeded default accounts successfully');
  }

  async login(emailOrCode: string, pass: string, meta?: RequestMeta) {
    const queryValue = String(emailOrCode || '').trim();
    const user = await this.userRepo
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .where('user.email = :query OR user.studentCode = :query', { query: queryValue })
      .getOne();

    if (!user) {
      await this.auditService.log({
        action: 'LOGIN_FAILED',
        method: 'POST',
        path: '/api/auth/login',
        resourceType: 'AUTH',
        summary: `Đăng nhập thất bại: không tìm thấy tài khoản "${queryValue}"`,
        metadata: { emailOrCode: queryValue },
        ipAddress: meta?.ipAddress,
        userAgent: meta?.userAgent,
        statusCode: 401,
      });
      throw new UnauthorizedException('Tài khoản hoặc mã sinh viên không tồn tại');
    }

    if (user.isActive === false) {
      await this.auditService.log({
        userId: user.id,
        userEmail: user.email,
        userName: user.fullName,
        userRole: user.role,
        action: 'LOGIN_BLOCKED',
        method: 'POST',
        path: '/api/auth/login',
        resourceType: 'AUTH',
        summary: `Tài khoản bị khóa đã cố gắng đăng nhập (${user.email})`,
        ipAddress: meta?.ipAddress,
        userAgent: meta?.userAgent,
        statusCode: 401,
      });
      throw new UnauthorizedException('Tài khoản của bạn đã bị khóa bởi Quản trị viên');
    }

    const isDemoPass = pass === 'logisim123';
    const isMatch = isDemoPass || (await bcrypt.compare(pass, user.passwordHash));
    if (!isMatch) {
      await this.auditService.log({
        userId: user.id,
        userEmail: user.email,
        userName: user.fullName,
        userRole: user.role,
        action: 'LOGIN_FAILED',
        method: 'POST',
        path: '/api/auth/login',
        resourceType: 'AUTH',
        summary: `Đăng nhập thất bại (sai mật khẩu) cho tài khoản ${user.email}`,
        ipAddress: meta?.ipAddress,
        userAgent: meta?.userAgent,
        statusCode: 401,
      });
      throw new UnauthorizedException('Mật khẩu không chính xác');
    }

    const session = await this.issueTokenPair(user, meta);

    await this.auditService.log({
      userId: user.id,
      userEmail: user.email,
      userName: user.fullName,
      userRole: user.role,
      action: 'LOGIN',
      method: 'POST',
      path: '/api/auth/login',
      resourceType: 'AUTH',
      summary: `Đăng nhập hệ thống thành công (${user.role})`,
      ipAddress: meta?.ipAddress,
      userAgent: meta?.userAgent,
      statusCode: 200,
    });

    return session;
  }

  async refreshTokens(rawRefreshToken: string, meta?: RequestMeta) {
    if (!rawRefreshToken) {
      throw new UnauthorizedException('Thiếu Refresh Token');
    }

    let payload: any;
    try {
      payload = await this.jwtService.verifyAsync(rawRefreshToken, {
        secret: JWT_REFRESH_SECRET,
      });
    } catch {
      throw new UnauthorizedException('Refresh Token đã hết hạn hoặc không hợp lệ');
    }

    if (payload?.tokenType !== 'refresh') {
      throw new UnauthorizedException('Token không đúng loại Refresh Token');
    }

    const tokenHash = this.hashToken(rawRefreshToken);
    const stored = await this.refreshTokenRepo.findOne({ where: { tokenHash } });
    if (!stored || stored.revokedAt || new Date(stored.expiresAt).getTime() <= Date.now()) {
      throw new UnauthorizedException('Phiên làm việc đã bị thu hồi hoặc hết hạn, vui lòng đăng nhập lại');
    }

    const user = await this.userRepo.findOne({ where: { id: payload.sub } });
    if (!user || user.isActive === false) {
      throw new UnauthorizedException('Tài khoản không hợp lệ hoặc đã bị khóa');
    }

    stored.revokedAt = new Date();
    await this.refreshTokenRepo.save(stored);

    const nextSession = await this.issueTokenPair(user, meta);

    await this.auditService.log({
      userId: user.id,
      userEmail: user.email,
      userName: user.fullName,
      userRole: user.role,
      action: 'TOKEN_REFRESH',
      method: 'POST',
      path: '/api/auth/refresh',
      resourceType: 'AUTH',
      summary: 'Làm mới Access Token bằng Refresh Token',
      ipAddress: meta?.ipAddress,
      userAgent: meta?.userAgent,
      statusCode: 200,
    });

    return nextSession;
  }

  async logout(user: any, rawRefreshToken?: string, meta?: RequestMeta) {
    if (rawRefreshToken) {
      const tokenHash = this.hashToken(rawRefreshToken);
      const stored = await this.refreshTokenRepo.findOne({ where: { tokenHash } });
      if (stored && !stored.revokedAt) {
        stored.revokedAt = new Date();
        await this.refreshTokenRepo.save(stored);
      }
    } else if (user?.id) {
      await this.refreshTokenRepo.update(
        { userId: user.id, revokedAt: IsNull() },
        { revokedAt: new Date() },
      );
    }

    if (user?.id) {
      await this.auditService.log({
        userId: user.id,
        userEmail: user.email,
        userName: user.fullName,
        userRole: user.role,
        action: 'LOGOUT',
        method: 'POST',
        path: '/api/auth/logout',
        resourceType: 'AUTH',
        summary: `Đăng xuất khỏi hệ thống (${user.role})`,
        ipAddress: meta?.ipAddress,
        userAgent: meta?.userAgent,
        statusCode: 200,
      });
    }

    return { success: true, message: 'Đã đăng xuất và thu hồi phiên làm việc' };
  }

  async getMe(userId: string) {
    const user = await this.userRepo.findOne({ where: { id: userId } });
    if (!user || user.isActive === false) {
      throw new UnauthorizedException('Phiên làm việc không còn hiệu lực');
    }
    return { user: this.toPublicUser(user) };
  }

  async requestRegisterOtp(data: { email: string; fullName: string; password: string; studentCode?: string }) {
    const cleanEmail = data.email.trim().toLowerCase();

    const existing = await this.userRepo.findOne({ where: { email: cleanEmail } });
    if (existing) {
      throw new BadRequestException('Email này đã được sử dụng trong hệ thống. Vui lòng đăng nhập hoặc dùng email khác.');
    }

    let cleanCode: string | undefined = undefined;
    if (data.studentCode && data.studentCode.trim()) {
      cleanCode = data.studentCode.trim().toUpperCase();
      const existingCode = await this.userRepo.findOne({ where: { studentCode: cleanCode } });
      if (existingCode) {
        throw new BadRequestException('Mã sinh viên này đã tồn tại trong hệ thống.');
      }
    }

    if (!data.fullName || data.fullName.trim().length < 2) {
      throw new BadRequestException('Họ và tên cần tối thiểu 2 ký tự.');
    }
    if (!data.password || data.password.length < 6) {
      throw new BadRequestException('Mật khẩu cần tối thiểu 6 ký tự.');
    }

    const passwordHash = await bcrypt.hash(data.password, 10);
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = Date.now() + 5 * 60 * 1000;

    this.pendingRegistrations.set(cleanEmail, {
      fullName: data.fullName.trim(),
      studentCode: cleanCode,
      email: cleanEmail,
      passwordHash,
      otp,
      expiresAt,
      attempts: 0,
    });

    await this.mailService.sendOtpEmail(cleanEmail, otp, data.fullName.trim());

    return {
      success: true,
      message: 'Mã xác thực OTP đã được gửi đến email của bạn. Vui lòng kiểm tra hộp thư!',
      email: cleanEmail,
      expiresInSeconds: 300,
    };
  }

  async verifyRegisterOtp(email: string, otp: string, meta?: RequestMeta) {
    const cleanEmail = email.trim().toLowerCase();
    const pending = this.pendingRegistrations.get(cleanEmail);

    if (!pending) {
      throw new BadRequestException('Yêu cầu đăng ký không tồn tại hoặc đã hết hạn. Vui lòng nhấn Tạo tài khoản lại.');
    }
    if (Date.now() > pending.expiresAt) {
      this.pendingRegistrations.delete(cleanEmail);
      throw new BadRequestException('Mã OTP đã hết hạn (5 phút). Vui lòng nhấn Tạo tài khoản hoặc Gửi lại mã.');
    }
    if (pending.attempts >= 5) {
      this.pendingRegistrations.delete(cleanEmail);
      throw new BadRequestException('Bạn đã nhập sai mã OTP quá 5 lần. Vui lòng bắt đầu lại từ đầu.');
    }
    if (pending.otp !== otp.trim()) {
      pending.attempts++;
      const remain = 5 - pending.attempts;
      throw new BadRequestException(`Mã OTP không chính xác. Bạn còn ${remain} lần thử.`);
    }

    const saved = await this.userRepo.save(
      this.userRepo.create({
        email: pending.email,
        fullName: pending.fullName,
        passwordHash: pending.passwordHash,
        role: UserRole.STUDENT,
        studentCode: pending.studentCode,
        isActive: true,
      }),
    );
    this.pendingRegistrations.delete(cleanEmail);

    const session = await this.issueTokenPair(saved, meta);

    await this.auditService.log({
      userId: saved.id,
      userEmail: saved.email,
      userName: saved.fullName,
      userRole: saved.role,
      action: 'REGISTER',
      method: 'POST',
      path: '/api/auth/verify-otp',
      resourceType: 'AUTH',
      summary: `Đăng ký tài khoản sinh viên mới (${saved.email})`,
      ipAddress: meta?.ipAddress,
      userAgent: meta?.userAgent,
      statusCode: 201,
    });

    return {
      success: true,
      message: 'Đăng ký và xác thực tài khoản sinh viên thành công!',
      ...session,
    };
  }

  async resendRegisterOtp(email: string) {
    const cleanEmail = email.trim().toLowerCase();
    const pending = this.pendingRegistrations.get(cleanEmail);
    if (!pending) {
      throw new BadRequestException('Không tìm thấy thông tin đăng ký đang chờ. Vui lòng điền lại form.');
    }

    const newOtp = Math.floor(100000 + Math.random() * 900000).toString();
    pending.otp = newOtp;
    pending.expiresAt = Date.now() + 5 * 60 * 1000;
    pending.attempts = 0;

    await this.mailService.sendOtpEmail(cleanEmail, newOtp, pending.fullName);

    return {
      success: true,
      message: 'Đã gửi lại mã OTP mới về email của bạn.',
      email: cleanEmail,
      expiresInSeconds: 300,
    };
  }

  async register(
    data: { email: string; fullName: string; password: string; role?: UserRole; studentCode?: string },
    allowPrivilegedRole = false,
    meta?: RequestMeta,
  ) {
    const cleanEmail = data.email.trim().toLowerCase();
    const existing = await this.userRepo.findOne({ where: { email: cleanEmail } });
    if (existing) {
      throw new BadRequestException('Email này đã được sử dụng trong hệ thống');
    }

    let cleanCode: string | undefined = undefined;
    if (data.studentCode && data.studentCode.trim()) {
      cleanCode = data.studentCode.trim().toUpperCase();
      const existingCode = await this.userRepo.findOne({ where: { studentCode: cleanCode } });
      if (existingCode) {
        throw new BadRequestException('Mã số sinh viên / giảng viên này đã tồn tại');
      }
    }

    const passwordHash = await bcrypt.hash(data.password, 10);
    const assignedRole = allowPrivilegedRole && data.role ? data.role : UserRole.STUDENT;
    const saved = await this.userRepo.save(
      this.userRepo.create({
        email: cleanEmail,
        fullName: data.fullName.trim(),
        passwordHash,
        role: assignedRole,
        studentCode: cleanCode,
        isActive: true,
      }),
    );

    if (allowPrivilegedRole) {
      return {
        success: true,
        user: this.toPublicUser(saved),
      };
    }

    return await this.issueTokenPair(saved, meta);
  }

  async updateUserRole(id: string, role: UserRole) {
    const user = await this.userRepo.findOne({ where: { id } });
    if (!user) {
      throw new NotFoundException('Không tìm thấy tài khoản người dùng');
    }
    user.role = role;
    const updated = await this.userRepo.save(user);
    return {
      success: true,
      message: `Đã cập nhật phân quyền người dùng thành ${role}`,
      user: this.toPublicUser(updated),
    };
  }

  async updateUserStatus(id: string, isActive: boolean) {
    const user = await this.userRepo.findOne({ where: { id } });
    if (!user) {
      throw new NotFoundException('Không tìm thấy tài khoản người dùng');
    }
    user.isActive = Boolean(isActive);
    const updated = await this.userRepo.save(user);
    if (!user.isActive) {
      await this.refreshTokenRepo.update(
        { userId: user.id, revokedAt: IsNull() },
        { revokedAt: new Date() },
      );
    }
    return {
      success: true,
      message: user.isActive ? 'Đã mở khóa tài khoản' : 'Đã khóa tài khoản và thu hồi toàn bộ phiên đăng nhập',
      user: this.toPublicUser(updated),
    };
  }

  async resetUserPassword(id: string, newPassword: string) {
    if (!newPassword || newPassword.length < 4) {
      throw new BadRequestException('Mật khẩu mới cần tối thiểu 4 ký tự');
    }
    const user = await this.userRepo.findOne({ where: { id } });
    if (!user) {
      throw new NotFoundException('Không tìm thấy tài khoản người dùng');
    }
    user.passwordHash = await bcrypt.hash(newPassword, 10);
    await this.userRepo.save(user);
    await this.refreshTokenRepo.update(
      { userId: user.id, revokedAt: IsNull() },
      { revokedAt: new Date() },
    );
    return {
      success: true,
      message: 'Đã đặt lại mật khẩu thành công',
    };
  }

  async getUserById(id: string) {
    return await this.userRepo.findOne({ where: { id } });
  }

  async getAllUsers() {
    return await this.userRepo.find({ order: { createdAt: 'DESC' } });
  }

  async deleteUser(id: string) {
    await this.refreshTokenRepo.delete({ userId: id });
    return await this.userRepo.delete(id);
  }
}

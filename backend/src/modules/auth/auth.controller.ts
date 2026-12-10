import { Controller, Post, Body, Get, Request } from '@nestjs/common';
import { AuthService, RequestMeta } from './auth.service';
import { UserRole } from '../../entities/user.entity';
import { Public } from './decorators/public.decorator';
import { Roles } from './decorators/roles.decorator';

function extractMeta(req: any): RequestMeta {
  const ipAddress =
    (req?.headers?.['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
    req?.ip ||
    null;
  const userAgent = (req?.headers?.['user-agent'] as string) || null;
  return { ipAddress, userAgent };
}

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('login')
  async login(@Body() body: { emailOrCode: string; pass: string }, @Request() req: any) {
    return await this.authService.login(body.emailOrCode, body.pass, extractMeta(req));
  }

  @Public()
  @Post('refresh')
  async refresh(@Body() body: { refreshToken: string }, @Request() req: any) {
    return await this.authService.refreshTokens(body.refreshToken, extractMeta(req));
  }

  @Post('logout')
  async logout(@Body() body: { refreshToken?: string }, @Request() req: any) {
    return await this.authService.logout(req.user, body?.refreshToken, extractMeta(req));
  }

  @Get('me')
  async me(@Request() req: any) {
    return await this.authService.getMe(req.user?.id);
  }

  @Public()
  @Post('register-otp')
  async requestRegisterOtp(
    @Body() body: { email: string; fullName: string; password: string; studentCode?: string },
  ) {
    return await this.authService.requestRegisterOtp(body);
  }

  @Public()
  @Post('verify-otp')
  async verifyRegisterOtp(@Body() body: { email: string; otp: string }, @Request() req: any) {
    return await this.authService.verifyRegisterOtp(body.email, body.otp, extractMeta(req));
  }

  @Public()
  @Post('resend-otp')
  async resendRegisterOtp(@Body() body: { email: string }) {
    return await this.authService.resendRegisterOtp(body.email);
  }

  @Public()
  @Post('register')
  async register(
    @Body() body: { email: string; fullName: string; password: string; studentCode?: string },
    @Request() req: any,
  ) {
    return await this.authService.register(body, false, extractMeta(req));
  }

  @Roles(UserRole.ADMIN)
  @Post('seed')
  async seed() {
    await this.authService.seedDefaultUsers();
    return { success: true, message: 'Đã nạp tài khoản mẫu' };
  }
}

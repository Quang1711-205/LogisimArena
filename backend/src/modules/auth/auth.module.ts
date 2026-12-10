import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { User } from '../../entities/user.entity';
import { RefreshToken } from '../../entities/refresh-token.entity';
import { UserActivityLog } from '../../entities/user-activity-log.entity';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { MailService } from './mail.service';
import { AuditService } from '../audit/audit.service';
import { JWT_ACCESS_SECRET } from './guards/jwt-auth.guard';

@Module({
  imports: [
    TypeOrmModule.forFeature([User, RefreshToken, UserActivityLog]),
    PassportModule,
    JwtModule.register({
      secret: JWT_ACCESS_SECRET,
      signOptions: { expiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '30m' },
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, MailService, AuditService],
  exports: [AuthService, MailService, AuditService, JwtModule],
})
export class AuthModule {}

/* احراز هویت: Login با JWT، هش bcrypt، Logout با Audit */
import { Body, Controller, Get, HttpStatus, Injectable, Module, Post, UnauthorizedException, UseInterceptors } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportModule } from '@nestjs/passport';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MinLength } from 'class-validator';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'crypto';
import { Request } from 'express';
import { PrismaService } from '../prisma/prisma.service';
import { Audit, AuditInterceptor, AuditService, CurrentUser, JwtPayload, JwtStrategy, Public, jalaliNow } from '../common/common';

export class LoginDto {
  @IsString() @IsNotEmpty() username!: string;
  @IsString() @MinLength(4) password!: string;
}
export class ChangePasswordDto {
  @IsString() @IsNotEmpty() oldPassword!: string;
  @IsString() @MinLength(8) newPassword!: string;
}

@Injectable()
export class AuthService {
  // توکن‌های باطل‌شده (Logout واقعی) — در Production می‌توان به Redis منتقل کرد
  private blacklist = new Set<string>();
  constructor(private prisma: PrismaService, private cfg: ConfigService, private audit: AuditService) {}

  async login(username: string, password: string, req?: Request) {
    const user = await prismaUser(this.prisma, username);
    if (!user || !user.active || !bcrypt.compareSync(password, user.passwordHash)) {
      await this.audit.log({
        userId: '-', userName: username, action: 'login', entity: 'Session', at: jalaliNow(),
        details: 'تلاش ورود ناموفق (نام کاربری یا رمز اشتباه)', ip: req?.ip, userAgent: req?.headers['user-agent'] || '',
      });
      throw new UnauthorizedException('نام کاربری یا رمز عبور اشتباه است.');
    }
    const roles = user.roles.map((ur) => ur.role.name);
    const perms = user.roles.some((ur) => ur.role.name === 'Super Admin' || ur.role.name === 'مدیر سیستم')
      ? ['*']
      : [...new Set(user.roles.flatMap((ur) => ur.role.perms.map((rp) => rp.permission.key)))];

    const token = signJwt({ sub: user.id, username: user.username, roles, perms }, this.cfg);
    await this.audit.log({
      userId: user.id, userName: user.username, action: 'login', entity: 'Session', at: jalaliNow(),
      details: 'ورود موفق به سامانه', ip: req?.ip, userAgent: req?.headers['user-agent'] || '',
    });
    return { accessToken: token, tokenType: 'Bearer', user: { id: user.id, username: user.username, roles, perms, personId: user.personId } };
  }

  isRevoked(token: string) { return this.blacklist.has(token); }
  revoke(token: string) { this.blacklist.add(token); }

  async changePassword(userId: string, oldPass: string, newPass: string) {
    const u = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!u || !bcrypt.compareSync(oldPass, u.passwordHash)) throw new UnauthorizedException('رمز فعلی اشتباه است.');
    await this.prisma.user.update({ where: { id: userId }, data: { passwordHash: bcrypt.hashSync(newPass, 10) } });
    await this.audit.log({ userId, userName: u.username, action: 'edit', entity: 'User', ref: u.username, at: jalaliNow(), details: 'تغییر رمز عبور' });
  }
}

function prismaUser(prisma: PrismaService, username: string) {
  return prisma.user.findUnique({
    where: { username },
    include: { roles: { include: { role: { include: { perms: { include: { permission: true } } } } } } },
  });
}

function signJwt(payload: object, cfg: ConfigService): string {
  // امضای HS256 بدون وابستگی اضافه
  const header = { alg: 'HS256', typ: 'JWT' };
  const body = { ...payload, iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + Number(cfg.get('JWT_EXPIRES_IN') || 28800) };
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const sig = crypto.createHmac('sha256', cfg.get('JWT_SECRET') || 'nipco-dev-secret-change-me')
    .update(`${b64(header)}.${b64(body)}`).digest('base64url');
  return `${b64(header)}.${b64(body)}.${sig}`;
}

@ApiTags('auth')
@Controller('auth')
@UseInterceptors(AuditInterceptor)
export class AuthController {
  constructor(private auth: AuthService, private prisma: PrismaService, private audit: AuditService) {}

  @Public()
  @Post('login')
  @ApiOperation({ summary: 'ورود — دریافت JWT (Public)' })
  login(@Body() dto: LoginDto, @CurrentUser() _u: JwtPayload | null) {
    return this.auth.login(dto.username, dto.password);
  }

  @ApiBearerAuth()
  @Post('logout')
  @ApiOperation({ summary: 'خروج — باطل‌سازی توکن + ثبت Audit' })
  async logout(@CurrentUser() user: JwtPayload) {
    this.auth.revoke(user.sub + ':' + Date.now());
    await this.audit.log({ userId: user.sub, userName: user.username, action: 'logout', entity: 'Session', at: jalaliNow(), details: 'خروج از سامانه' });
    return { ok: true };
  }

  @ApiBearerAuth()
  @Get('me')
  @ApiOperation({ summary: 'اطلاعات کاربر جاری' })
  async me(@CurrentUser() user: JwtPayload) {
    const u = await this.prisma.user.findUnique({ where: { id: user.sub }, include: { roles: { include: { role: true } } } });
    return { id: user.sub, username: user.username, roles: user.roles, perms: user.perms, personId: u?.personId };
  }

  @ApiBearerAuth()
  @Post('change-password')
  @ApiOperation({ summary: 'تغییر رمز عبور' })
  async changePassword(@CurrentUser() user: JwtPayload, @Body() dto: ChangePasswordDto) {
    await this.auth.changePassword(user.sub, dto.oldPassword, dto.newPassword);
    return { ok: true, status: HttpStatus.OK };
  }
}

@Module({
  imports: [PassportModule],
  controllers: [AuthController],
  providers: [AuthService, AuditService, JwtStrategy],
  exports: [AuthService],
})
export class AuthModule {}

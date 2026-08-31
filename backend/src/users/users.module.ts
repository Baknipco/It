/* مدیریت کاربران، نقش‌ها و Permissionها (RBAC پویا) */
import { Body, Controller, Delete, Get, Injectable, Module, NotFoundException, Param, Post, Put, UseInterceptors } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { IsBoolean, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { AuditInterceptor, AuditService, CurrentUser, JwtPayload, RequirePerm, jalaliNow } from '../common/common';

export class UserDto {
  @IsString() @IsNotEmpty() username!: string;
  @IsString() @IsOptional() password?: string;
  @IsString() @IsOptional() personId?: string;
  @IsOptional() @IsString({ each: true }) roleIds?: string[];
  @IsBoolean() @IsOptional() active?: boolean;
}

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService, private audit: AuditService) {}

  list() {
    return this.prisma.user.findMany({ include: { roles: { include: { role: true } } }, orderBy: { username: 'asc' } });
  }
  async create(dto: UserDto, by: JwtPayload) {
    const hash = bcrypt.hashSync(dto.password || 'ChangeMe!123', 10);
    const u = await this.prisma.user.create({
      data: {
        username: dto.username, passwordHash: hash, personId: dto.personId,
        active: dto.active ?? true, createdAt: jalaliNow(),
        roles: { create: (dto.roleIds || []).map((roleId) => ({ roleId })) },
      },
    });
    await this.audit.log({ userId: by.sub, userName: by.username, action: 'create', entity: 'User', ref: dto.username, at: jalaliNow(), details: 'ایجاد کاربر جدید' });
    return u;
  }
  async update(id: string, dto: UserDto, by: JwtPayload) {
    const old = await this.prisma.user.findUnique({ where: { id } });
    if (!old) throw new NotFoundException('کاربر یافت نشد.');
    const u = await this.prisma.$transaction(async (tx) => {
      const upd = await tx.user.update({
        where: { id },
        data: {
          username: dto.username,
          personId: dto.personId,
          active: dto.active ?? old.active,
          passwordHash: dto.password ? bcrypt.hashSync(dto.password, 10) : old.passwordHash,
          roles: { deleteMany: {}, create: (dto.roleIds || []).map((roleId) => ({ roleId })) },
        },
      });
      await tx.auditLog.create({
        data: {
          at: jalaliNow(), userId: by.sub, userName: by.username, action: 'edit', entity: 'User', ref: dto.username,
          details: 'ویرایش کاربر / تغییر نقش‌ها', oldVal: old.username, newVal: dto.username,
        },
      });
      return upd;
    });
    return u;
  }
  async remove(id: string, by: JwtPayload) {
    const old = await this.prisma.user.findUnique({ where: { id } });
    if (!old) throw new NotFoundException('کاربر یافت نشد.');
    // Soft delete — غیرفعال‌سازی
    await this.prisma.user.update({ where: { id }, data: { active: false } });
    await this.audit.log({ userId: by.sub, userName: by.username, action: 'delete', entity: 'User', ref: old.username, at: jalaliNow(), details: 'غیرفعال‌سازی کاربر (Soft Delete)' });
    return { ok: true };
  }
  roles() { return this.prisma.role.findMany({ include: { perms: { include: { permission: true } } } }); }
  permissions() { return this.prisma.permission.findMany(); }
  async saveRole(role: { id?: string; name: string; permKeys: string[] }, by: JwtPayload) {
    const perms = await this.prisma.permission.findMany({ where: { key: { in: role.permKeys } } });
    const data = {
      name: role.name,
      perms: { deleteMany: {}, create: perms.map((p) => ({ permissionId: p.id })) },
    };
    const saved = role.id
      ? await this.prisma.role.update({ where: { id: role.id }, data })
      : await this.prisma.role.create({ data });
    await this.audit.log({ userId: by.sub, userName: by.username, action: role.id ? 'edit' : 'create', entity: 'Role', ref: role.name, at: jalaliNow(), details: 'تغییر نقش و دسترسی‌ها' });
    return saved;
  }
}

@ApiTags('users')
@ApiBearerAuth()
@Controller('users')
@UseInterceptors(AuditInterceptor)
export class UsersController {
  constructor(private svc: UsersService) {}

  @Get()
  @RequirePerm('users.manage')
  @ApiOperation({ summary: 'فهرست کاربران', description: 'Permission: users.manage' })
  list() { return this.svc.list(); }

  @Post()
  @RequirePerm('users.manage')
  @ApiOperation({ summary: 'ایجاد کاربر (رمز هش می‌شود)', description: 'Permission: users.manage' })
  create(@Body() dto: UserDto, @CurrentUser() user: JwtPayload) { return this.svc.create(dto, user); }

  @Put(':id')
  @RequirePerm('users.manage')
  @ApiOperation({ summary: 'ویرایش کاربر', description: 'Permission: users.manage' })
  update(@Param('id') id: string, @Body() dto: UserDto, @CurrentUser() user: JwtPayload) { return this.svc.update(id, dto, user); }

  @Delete(':id')
  @RequirePerm('users.manage')
  @ApiOperation({ summary: 'غیرفعال‌سازی کاربر (Soft Delete)', description: 'Permission: users.manage' })
  remove(@Param('id') id: string, @CurrentUser() user: JwtPayload) { return this.svc.remove(id, user); }

  @Get('roles/all')
  @RequirePerm('users.manage')
  @ApiOperation({ summary: 'نقش‌ها به‌همراه Permissionها' })
  roles() { return this.svc.roles(); }

  @Get('permissions/all')
  @RequirePerm('users.manage')
  @ApiOperation({ summary: 'همه Permissionهای قابل تخصیص' })
  permissions() { return this.svc.permissions(); }

  @Post('roles')
  @RequirePerm('users.manage')
  @ApiOperation({ summary: 'ایجاد/ویرایش نقش (RBAC پویا)' })
  saveRole(@Body() role: { id?: string; name: string; permKeys: string[] }, @CurrentUser() user: JwtPayload) { return this.svc.saveRole(role, user); }
}

@Module({ controllers: [UsersController], providers: [UsersService, AuditService], exports: [UsersService] })
export class UsersModule {}

/* لایه مشترک: JWT، RBAC، Audit، دکوراتورها */
import {
  CanActivate, createParamDecorator, CustomDecorator, ExecutionContext, ForbiddenException,
  Injectable, NestInterceptor, CallHandler, SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { PrismaService } from '../prisma/prisma.service';

export interface JwtPayload { sub: string; username: string; roles: string[]; perms: string[]; }

/* ── دکوراتورها ─────────────────────────────────────── */
export const IS_PUBLIC_KEY = 'isPublic';
export const Public = (): CustomDecorator => SetMetadata(IS_PUBLIC_KEY, true);
export const PERM_KEY = 'requiredPerm';
export const RequirePerm = (perm: string): CustomDecorator => SetMetadata(PERM_KEY, perm);
export const AUDIT_KEY = 'auditMeta';
export const Audit = (action: string, entity: string): CustomDecorator => SetMetadata(AUDIT_KEY, { action, entity });

export const CurrentUser = createParamDecorator((_data: unknown, ctx: ExecutionContext): JwtPayload | null => {
  const req = ctx.switchToHttp().getRequest();
  return req.user ?? null;
});

/* ── استراتژی JWT ───────────────────────────────────── */
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor() {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: process.env.JWT_SECRET || 'nipco-dev-secret-change-me',
    });
  }
  async validate(payload: JwtPayload): Promise<JwtPayload> {
    return payload;
  }
}

/* ── گارد احراز هویت ────────────────────────────────── */
@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(private reflector: Reflector) { super(); }
  canActivate(context: ExecutionContext) {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(), context.getClass(),
    ]);
    if (isPublic) return true;
    return super.canActivate(context);
  }
}

/* ── گارد RBAC (نقش + Permission) ───────────────────── */
@Injectable()
export class RbacGuard implements CanActivate {
  constructor(private reflector: Reflector, private prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [context.getHandler(), context.getClass()]);
    if (isPublic) return true;

    const perm = this.reflector.getAllAndOverride<string>(PERM_KEY, [context.getHandler(), context.getClass()]);
    if (!perm) return true; // فقط ورود کافی است

    const req = context.switchToHttp().getRequest();
    const user: JwtPayload | undefined = req.user;
    if (!user) throw new ForbiddenException('دسترسی مجاز نیست');
    if (user.perms.includes('*')) return true;
    if (user.perms.includes(perm)) return true;

    // بازخوانی Permissionها از دیتابیس (ممکن است نقش بعد از صدور توکن تغییر کرده باشد)
    const dbPerms = await this.prisma.permission.findMany({
      where: { roles: { some: { role: { users: { some: { userId: user.sub } } } } } },
    });
    const keys = dbPerms.map((p) => p.key);
    if (keys.includes('*') || keys.includes(perm)) return true;

    // ثبت تلاش دسترسی غیرمجاز در Audit
    await this.prisma.auditLog.create({
      data: {
        at: new Date().toISOString(), userId: user.sub, userName: user.username,
        action: 'denied', entity: perm, ip: req.ip || '', userAgent: (req.headers['user-agent'] || '').slice(0, 200),
        details: `تلاش برای دسترسی غیرمجاز به ${perm}`,
      },
    }).catch(() => undefined);
    throw new ForbiddenException('دسترسی مجاز نیست — این تلاش در Audit ثبت شد.');
  }
}

/* ── سرویس Audit ────────────────────────────────────── */
@Injectable()
export class AuditService {
  constructor(private prisma: PrismaService) {}
  async log(p: {
    userId: string; userName: string; action: string; entity: string; at?: string;
    ref?: string; details?: string; oldVal?: string; newVal?: string; ip?: string; userAgent?: string;
  }) {
    try {
      await this.prisma.auditLog.create({
        data: {
          at: p.at || new Date().toISOString(), userId: p.userId, userName: p.userName,
          action: p.action, entity: p.entity, ref: p.ref, details: p.details,
          oldVal: p.oldVal, newVal: p.newVal, ip: p.ip, userAgent: p.userAgent?.slice(0, 200),
        },
      });
    } catch (e) {
      console.error('[nipco:audit] ثبت رویداد ناموفق بود:', (e as Error).message);
    }
  }
}

/* ── اینترسپتر Audit برای Controllerها ───────────────── */
@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(private audit: AuditService) {}
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const meta = Reflector.getAllAndOverride<{ action: string; entity: string } | undefined>(AUDIT_KEY, [context.getHandler()]);
    const req = context.switchToHttp().getRequest();
    const user: JwtPayload | undefined = req.user;
    return next.handle().pipe(
      tap(() => {
        if (!meta || !user) return;
        void this.audit.log({
          userId: user.sub, userName: user.username, action: meta.action, entity: meta.entity,
          ref: req.params?.id, details: `${req.method} ${req.originalUrl}`,
          ip: req.ip, userAgent: req.headers['user-agent'] || '',
        });
      }),
    );
  }
}

/* ── ابزارهای عمومی ─────────────────────────────────── */
export function jalaliNow(): string {
  // تبدیل میلادی به شمسی برای timestampهای ثبت سرور
  const gregorianToJalali = (gy: number, gm: number, gd: number): [number, number, number] => {
    const g_d_m = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
    const gy2 = gm > 2 ? gy + 1 : gy;
    let days = 355666 + 365 * gy + Math.floor((gy2 + 3) / 4) - Math.floor((gy2 + 99) / 100) + Math.floor((gy2 + 399) / 400) + gd + g_d_m[gm - 1];
    let jy = -1595 + 33 * Math.floor(days / 12053);
    days %= 12053;
    jy += 4 * Math.floor(days / 1461);
    days %= 1461;
    if (days > 365) { jy += Math.floor((days - 1) / 365); days = (days - 1) % 365; }
    let jm: number, jd: number;
    if (days < 186) { jm = 1 + Math.floor(days / 31); jd = 1 + (days % 31); }
    else { jm = 7 + Math.floor((days - 186) / 30); jd = 1 + ((days - 186) % 30); }
    return [jy, jm, jd];
  };
  const n = new Date();
  const [jy, jm, jd] = gregorianToJalali(n.getFullYear(), n.getMonth() + 1, n.getDate());
  const pad = (x: number) => String(x).padStart(2, '0');
  return `${jy}/${pad(jm)}/${pad(jd)} ${pad(n.getHours())}:${pad(n.getMinutes())}`;
}

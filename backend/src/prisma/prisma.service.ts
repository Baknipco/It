import { Global, Injectable, Module, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor() {
    super({ log: [{ level: 'error', emit: 'event' }, { level: 'warn', emit: 'event' }] });
    // لاگ خطاهای دیتابیس — بدون اطلاعات حساس
    (this as any).$on?.('error', (e: any) => console.error('[nipco:db:error]', e.message));
    (this as any).$on?.('warn', (e: any) => console.warn('[nipco:db:warn]', e.message));
  }
  async onModuleInit() {
    await this.$connect();
  }
  async onModuleDestroy() {
    await this.$disconnect();
  }
}

@Global()
@Module({ providers: [PrismaService], exports: [PrismaService] })
export class PrismaModule {}

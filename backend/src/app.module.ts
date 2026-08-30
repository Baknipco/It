import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { PrismaModule } from './prisma/prisma.service';
import { JwtAuthGuard, RbacGuard } from './common/common';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { MastersModule } from './masters/masters.module';
import { EquipmentModule } from './equipment/equipment.module';
import { WorkOrdersModule } from './workorders/workorders.module';
import { InspectionsModule } from './inspections/inspections.module';
import { InventoryModule } from './inventory/inventory.module';
import { PmModule } from './pm/pm.module';
import { ReportsModule } from './reports/reports.module';
import { SystemModule } from './system/system.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, envFilePath: ['../.env', '.env'] }),
    // Rate Limiting: حداکثر ۳۰۰ درخواست در دقیقه برای هر IP
    ThrottlerModule.forRoot([{ ttl: 60000, limit: 300 }]),
    PrismaModule,
    AuthModule,
    UsersModule,
    MastersModule,
    EquipmentModule,
    WorkOrdersModule,
    InspectionsModule,
    InventoryModule,
    PmModule,
    ReportsModule,
    SystemModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard }, // احراز هویت سراسری (JWT)
    { provide: APP_GUARD, useClass: RbacGuard },   // کنترل دسترسی سراسری (RBAC)
  ],
})
export class AppModule {}

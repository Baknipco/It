/* تست End-to-End دستور کار: ایجاد → اتمام با قطعه → کسر موجودی اتمی + Audit */
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

describe('WorkOrder + Inventory Transaction (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let adminToken = '';
  let techToken = '';
  const partId = 'test-part-001';
  const eqId = 'test-eq-001';

  beforeAll(async () => {
    process.env.JWT_SECRET = 'test-secret';
    const moduleFixture: TestingModule = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();
    prisma = app.get(PrismaService);

    // داده تست
    await prisma.sparePart.upsert({ where: { id: partId }, update: {}, create: { id: partId, code: 'PT-TEST-1', name: 'قطعه تست', groupId: 'pg-test', warehouseId: 'wh-test', price: 1000, min: 1, max: 10, reorderPoint: 2 } });
    await prisma.inventory.upsert({ where: { partId_warehouseId: { partId, warehouseId: 'wh-test' } }, update: { stock: 10 }, create: { partId, warehouseId: 'wh-test', stock: 10 } });
    await prisma.equipment.upsert({ where: { id: eqId }, update: {}, create: { id: eqId, code: 'EQ-TEST-1', name: 'تجهیز تست', groupId: 'g-test', typeId: 'ty-test', unitId: 'u-test', statusId: 'E-01', criticality: 'B' } });

    const login = async (u: string, p: string) => (await request(app.getHttpServer()).post('/api/auth/login').send({ username: u, password: p })).body.accessToken;
    adminToken = await login('admin', process.env.ADMIN_PASSWORD || 'admin123');
    techToken = await login('tech', process.env.TECH_PASSWORD || '123456');
  });

  afterAll(async () => {
    await prisma.stockMovement.deleteMany({ where: { partId } });
    await prisma.workOrder.deleteMany({ where: { equipmentId: eqId } });
    await prisma.inventory.deleteMany({ where: { partId } });
    await prisma.sparePart.delete({ where: { id: partId } }).catch(() => undefined);
    await prisma.equipment.delete({ where: { id: eqId } }).catch(() => undefined);
    await app.close();
  });

  it('ایجاد WO توسط تکنسین (wo.create)', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/work-orders')
      .set('Authorization', `Bearer ${techToken}`)
      .send({
        id: 'wo-test-001', type: 'EM', equipmentId: eqId, unitId: 'u-test',
        creatorId: 'tech', priorityId: 'PR-1', statusId: 'S-05',
        plannedDate: '1404/12/10', actualDate: '1404/12/10', // تاریخ گذشته — باید قبول شود
        downtimeMin: 0, description: 'خرابی تست', partsUsed: [], laborCost: 0, contractorCost: 0, otherCost: 0,
      })
      .expect(201);
    expect(res.body.number).toMatch(/^EM-1404-/);
  });

  it('اتمام WO با مصرف قطعه → موجودی باید اتمی کسر شود', async () => {
    await request(app.getHttpServer())
      .put('/api/work-orders/wo-test-001')
      .set('Authorization', `Bearer ${techToken}`)
      .send({
        id: 'wo-test-001', type: 'EM', equipmentId: eqId, unitId: 'u-test',
        creatorId: 'tech', priorityId: 'PR-1', statusId: 'S-08',
        plannedDate: '1404/12/10', actualDate: '1404/12/10',
        startTime: '08:30', endTime: '13:20', downtimeMin: 290,
        description: 'خرابی تست', partsUsed: [{ partId, qty: 3, cost: 3000 }],
        laborCost: 5000000, contractorCost: 0, otherCost: 0,
        action: 'تعویض قطعه', result: 'رفع خرابی',
      })
      .expect(200);

    const inv = await prisma.inventory.findFirst({ where: { partId } });
    expect(inv!.stock).toBe(7); // 10 - 3

    const mv = await prisma.stockMovement.findFirst({ where: { partId, kind: 'consume' } });
    expect(mv).toBeTruthy();
    expect(mv!.qty).toBe(-3);

    const audit = await prisma.auditLog.findFirst({ where: { ref: 'wo-test-001' } });
    expect(audit).toBeTruthy();
  });

  it('مصرف بیش از موجودی → باید Rollback شود و 400 برگردد', async () => {
    await request(app.getHttpServer())
      .post('/api/work-orders')
      .set('Authorization', `Bearer ${techToken}`)
      .send({
        id: 'wo-test-002', type: 'CM', equipmentId: eqId, unitId: 'u-test',
        creatorId: 'tech', priorityId: 'PR-2', statusId: 'S-08',
        plannedDate: '1404/12/11', actualDate: '1404/12/11',
        description: 'تست کمبود', partsUsed: [{ partId, qty: 999, cost: 0 }],
        laborCost: 0, contractorCost: 0, otherCost: 0,
      })
      .expect(400);

    const inv = await prisma.inventory.findFirst({ where: { partId } });
    expect(inv!.stock).toBe(7); // تغییر نکرده — Rollback
    const wo = await prisma.workOrder.findUnique({ where: { id: 'wo-test-002' } });
    expect(wo).toBeNull(); // WO هم ثبت نشده
  });

  it('تکنسین نتواند WO را ببندد (wo.close ندارد) → 403', async () => {
    await request(app.getHttpServer())
      .delete('/api/work-orders/wo-test-001')
      .set('Authorization', `Bearer ${techToken}`)
      .expect(403);
  });

  it('Admin بتواند WO را ببندد → 200', async () => {
    await request(app.getHttpServer())
      .delete('/api/work-orders/wo-test-001')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
  });
});

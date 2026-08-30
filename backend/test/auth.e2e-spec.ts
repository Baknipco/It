/* تست احراز هویت: Login با JWT، رمز اشتباه، حفاظت مسیرها */
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';

describe('Authentication (e2e)', () => {
  let app: INestApplication;
  let token = '';

  beforeAll(async () => {
    process.env.DATABASE_URL = process.env.TEST_DATABASE_URL || process.env.DATABASE_URL || '';
    process.env.JWT_SECRET = 'test-secret';
    const moduleFixture: TestingModule = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();
  });

  afterAll(async () => { await app.close(); });

  it('POST /api/auth/login — رمز اشتباه باید 401 برگرداند', async () => {
    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ username: 'admin', password: 'wrong-password' })
      .expect(401);
  });

  it('POST /api/auth/login — ورود صحیح باید JWT برگرداند', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ username: 'admin', password: process.env.ADMIN_PASSWORD || 'admin123' })
      .expect(201);
    expect(res.body.accessToken).toBeDefined();
    expect(res.body.user.perms).toContain('*');
    token = res.body.accessToken;
  });

  it('GET /api/equipment — بدون توکن باید 401 باشد', async () => {
    await request(app.getHttpServer()).get('/api/equipment').expect(401);
  });

  it('GET /api/equipment — با توکن باید 200 باشد', async () => {
    await request(app.getHttpServer())
      .get('/api/equipment')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
  });

  it('GET /api/health — بدون توکن (Public) باید 200 باشد', async () => {
    const res = await request(app.getHttpServer()).get('/api/health').expect(200);
    expect(res.body.backend).toBe('ok');
    expect(res.body.database).toBe('ok');
  });

  it('POST /api/auth/logout — خروج باید ثبت شود', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/auth/logout')
      .set('Authorization', `Bearer ${token}`)
      .expect(201);
    expect(res.body.ok).toBe(true);
  });
});

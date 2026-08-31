/* NIPCO CMMS — Bootstrap سرور NestJS */
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  const cfg = app.get(ConfigService);

  // امنیت: هدرهای امن، CORS محدود، Rate Limiting در AppModule
  app.use(helmet());
  app.enableCors({
    origin: (cfg.get<string>('CORS_ORIGIN') || 'http://localhost:5173').split(','),
    credentials: true,
  });
  app.setGlobalPrefix('api');
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));

  // مستندات Swagger/OpenAPI در /api/docs
  const doc = new DocumentBuilder()
    .setTitle('NIPCO CMMS/EAM API')
    .setDescription('مستندات REST API سامانه جامع نگهداری و تعمیرات نیپکو — همه Endpointها نیازمند JWT هستند مگر آن‌هایی که Public علامت‌گذاری شده‌اند.')
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  SwaggerModule.setup('api/docs', app, SwaggerModule.createDocument(app, doc));

  const port = Number(cfg.get('BACKEND_PORT') || 3000);
  await app.listen(port, '0.0.0.0');
  console.log(`[nipco] Backend آماده — http://0.0.0.0:${port}/api — مستندات: /api/docs`);
}
bootstrap();

import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { Logger } from '@nestjs/common';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const logger = new Logger('LOGISIM_ARENA');

  const rawCorsOrigins = (process.env.CORS_ORIGINS || '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  app.enableCors({
    origin: rawCorsOrigins.length > 0 ? rawCorsOrigins : true,
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS',
    credentials: true,
  });

  const httpServer = app.getHttpAdapter().getInstance();
  httpServer.get('/api/health', (_req: any, res: any) => {
    res.status(200).json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  app.setGlobalPrefix('api');

  const port = parseInt(process.env.PORT || '4000', 10) || 4000;
  await app.listen(port, '0.0.0.0');
  logger.log(`=======================================================`);
  logger.log(`🚀 LOGISIM ARENA Backend Engine running on port: ${port}/api`);
  logger.log(`📡 WebSocket Gateway ready on port: ${port}`);
  logger.log(`=======================================================`);
}
bootstrap();


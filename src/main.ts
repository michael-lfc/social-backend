// Loads .env first, so every setting is ready before the app modules load
import 'dotenv/config';
import { RequestMethod, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { WINSTON_MODULE_NEST_PROVIDER } from 'nest-winston';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { LoggingInterceptor } from './common/interceptors/logging.interceptor';
import { RedisIoAdapter } from './common/redis-io.adapter';
import { getAllowedOrigins } from './config/cors';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });

  const logger = app.get(WINSTON_MODULE_NEST_PROVIDER);
  app.useLogger(logger);

  // With Redis, WebSocket messages reach users on any server instance
  const redisUrl = process.env.REDIS_URL;
  if (redisUrl) {
    const redisAdapter = new RedisIoAdapter(app);
    redisAdapter.connectToRedis(redisUrl);
    app.useWebSocketAdapter(redisAdapter);
  }

  app.use(
    helmet({
      contentSecurityPolicy: false, // lets the Swagger UI load its assets
    }),
  );
  app.enableCors({ origin: getAllowedOrigins(), credentials: true });

  // Everything lives under /api/v1, except the friendly message at "/"
  app.setGlobalPrefix('api/v1', {
    exclude: [{ path: '/', method: RequestMethod.GET }],
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.useGlobalFilters(new AllExceptionsFilter(logger));
  app.useGlobalInterceptors(new LoggingInterceptor(logger));

  // Swagger docs
  const swaggerConfig = new DocumentBuilder()
    .setTitle('Social App API')
    .setDescription('Backend API for the Facebook-like social app')
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, swaggerConfig);

  // On Vercel the Swagger page loads its files from a CDN instead of the server
  const swaggerAssets = process.env.VERCEL
    ? {
        customCssUrl:
          'https://cdn.jsdelivr.net/npm/swagger-ui-dist@5/swagger-ui.css',
        customJs: [
          'https://cdn.jsdelivr.net/npm/swagger-ui-dist@5/swagger-ui-bundle.js',
          'https://cdn.jsdelivr.net/npm/swagger-ui-dist@5/swagger-ui-standalone-preset.js',
        ],
      }
    : undefined;

  SwaggerModule.setup('api/docs', app, document, swaggerAssets);

  const port = process.env.PORT || 3000;
  await app.listen(port);
  logger.log(`Server running on port ${port}`, 'Bootstrap');
  logger.log(`Swagger docs at /api/docs`, 'Bootstrap');
}
bootstrap();

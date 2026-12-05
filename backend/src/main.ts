import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { AppModule } from './app.module';
import { LOCAL_DEV_CORS_ORIGINS, LOCAL_DEV_PORTS } from './config/dev-ports';

function parseCorsOrigins():
  | boolean
  | string
  | string[]
  | ((origin: string | undefined, cb: (err: Error | null, allow?: boolean | string) => void) => void) {
  const raw = process.env.CORS_ORIGIN ?? LOCAL_DEV_CORS_ORIGINS;
  const configured = raw.split(',').map((o) => o.trim()).filter(Boolean);
  const isDev = (process.env.NODE_ENV ?? 'development') !== 'production';

  // Local/private browsers often open 127.0.0.1 or a leftover Next port (3022…).
  // In development, allow any localhost / 127.0.0.1 origin so login fetch is not blocked.
  if (isDev) {
    return (origin, cb) => {
      if (!origin) return cb(null, true);
      if (configured.includes(origin)) return cb(null, true);
      if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)) {
        return cb(null, true);
      }
      return cb(null, false);
    };
  }

  return configured.length === 1 ? configured[0] : configured;
}

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.enableCors({
    origin: parseCorsOrigins(),
    credentials: true,
  });

  app.setGlobalPrefix('api');

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
    }),
  );

  const port = process.env.PORT ?? LOCAL_DEV_PORTS.api;
  await app.listen(port);
  console.log(`Kalvettu API running on http://localhost:${port}/api`);
}
bootstrap();

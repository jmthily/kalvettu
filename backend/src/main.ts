import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import { LOCAL_DEV_CORS_ORIGINS, LOCAL_DEV_PORTS } from './config/dev-ports';

/** Kalvettu bookConfig can exceed Express's default 100kb JSON limit. */
const JSON_BODY_LIMIT = '2mb';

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
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bodyParser: false,
  });
  app.useBodyParser('json', {
    limit: JSON_BODY_LIMIT,
    verify: (
      req: { rawBody?: Buffer },
      _res: unknown,
      buf: Buffer,
    ) => {
      req.rawBody = buf;
    },
  });
  app.useBodyParser('urlencoded', { extended: true, limit: JSON_BODY_LIMIT });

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

  // Extra probes for App Runner (Nest serves /api/health via HealthController).
  const http = app.getHttpAdapter().getInstance();
  const ok = (_req: unknown, res: { status: (code: number) => { json: (body: unknown) => void } }) => {
    res.status(200).json({ ok: true, service: 'kalvettu-api' });
  };
  http.get('/', ok);
  http.get('/health', ok);

  const port = Number(process.env.PORT ?? LOCAL_DEV_PORTS.api);
  // Bind all interfaces so App Runner health checks can reach the process.
  await app.listen(port, '0.0.0.0');
  console.log(`Kalvettu API running on http://0.0.0.0:${port}/api`);
}
bootstrap();

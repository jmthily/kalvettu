/** Local dev ports — keep in sync with src/lib/config/dev-ports.ts */
export const LOCAL_DEV_PORTS = {
  web: 3020,
  api: 3021,
} as const;

export const LOCAL_DEV_SITE_URL = `http://localhost:${LOCAL_DEV_PORTS.web}`;
export const LOCAL_DEV_API_URL = `http://localhost:${LOCAL_DEV_PORTS.api}/api`;

/** Both hostnames — private/incognito windows often open 127.0.0.1 instead of localhost. */
export const LOCAL_DEV_CORS_ORIGINS = [
  `http://localhost:${LOCAL_DEV_PORTS.web}`,
  `http://127.0.0.1:${LOCAL_DEV_PORTS.web}`,
].join(',');

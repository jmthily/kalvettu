const HUB_HOSTS = new Set(["tamilmarabu.com", "www.tamilmarabu.com"]);

export const KALVETTU_HOST = "kalvettu.tamilmarabu.com";

export function requestHost(headers: {
  get(name: string): string | null;
}) {
  return (
    headers.get("x-forwarded-host") ||
    headers.get("host") ||
    ""
  )
    .split(",")[0]
    .trim()
    .split(":")[0]
    .toLowerCase();
}

export function isHubHost(host: string) {
  return HUB_HOSTS.has(host);
}

export function isKalvettuHost(host: string) {
  return host === KALVETTU_HOST;
}

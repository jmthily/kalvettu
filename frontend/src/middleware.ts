import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const KALVETTU_HOSTS = new Set(["kalvettu.tamilmarabu.com"]);

function requestHost(request: NextRequest) {
  return (
    request.headers.get("x-forwarded-host") ||
    request.headers.get("host") ||
    ""
  )
    .split(",")[0]
    .trim()
    .split(":")[0]
    .toLowerCase();
}

function isHubOnlyPath(pathname: string) {
  return (
    pathname === "/tamilmarabu" ||
    pathname.startsWith("/tamilmarabu/") ||
    pathname === "/rituals" ||
    pathname.startsWith("/rituals/")
  );
}

export function middleware(request: NextRequest) {
  if (
    KALVETTU_HOSTS.has(requestHost(request)) &&
    isHubOnlyPath(request.nextUrl.pathname)
  ) {
    const url = request.nextUrl.clone();
    url.pathname = "/__hub-page-removed";
    return NextResponse.rewrite(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/tamilmarabu", "/tamilmarabu/:path*", "/rituals", "/rituals/:path*"],
};

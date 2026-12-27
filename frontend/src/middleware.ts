import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { isKalvettuHost, requestHost } from "@/lib/site-host";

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
    isKalvettuHost(requestHost(request.headers)) &&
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

import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const HUB_HOSTS = new Set(["tamilmarabu.com", "www.tamilmarabu.com"]);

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

export function middleware(request: NextRequest) {
  if (!HUB_HOSTS.has(requestHost(request))) {
    return NextResponse.next();
  }

  if (request.nextUrl.pathname === "/") {
    const url = request.nextUrl.clone();
    url.pathname = "/tamilmarabu";
    return NextResponse.rewrite(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/"],
};

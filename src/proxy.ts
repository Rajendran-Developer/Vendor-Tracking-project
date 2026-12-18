import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE_NAME } from "@/lib/auth/session";

const PUBLIC_PATHS = ["/login", "/api/auth/login", "/api/health"];
// PWA assets: browsers and installed-app shells fetch these without an auth
// session (e.g. before login, or the service worker's own background checks).
const PUBLIC_ASSET_PATHS = ["/manifest.json", "/sw.js", "/icons/"];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const isPublic = PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(p + "/"));
  const isPublicAsset = PUBLIC_ASSET_PATHS.some((p) => pathname === p || pathname.startsWith(p));
  const isStaticAsset = pathname.startsWith("/_next") || pathname.startsWith("/favicon");

  if (isPublic || isPublicAsset || isStaticAsset) {
    return NextResponse.next();
  }

  const hasSession = request.cookies.has(SESSION_COOKIE_NAME);

  if (!hasSession) {
    if (pathname.startsWith("/api")) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("from", pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};

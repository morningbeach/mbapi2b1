import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// 公開路徑（不需登入即可存取）
const publicPaths = [
  "/login",
  "/api/auth/login",
  "/s/",                    // 短網址分享頁（公開 24hr）
  "/api/calculator/share/", // 分享 API（公開 24hr）
  "/api/exchange-rate",     // 匯率 API（公開）
  "/_next",
  "/favicon.ico",
];

function isPublicPath(pathname: string): boolean {
  return publicPaths.some((path) => pathname.startsWith(path));
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // 公開路徑直接放行
  if (isPublicPath(pathname)) {
    return NextResponse.next();
  }

  // 檢查 session cookie
  const sessionCookie = request.cookies.get("session");

  if (!sessionCookie) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "未登入" }, { status: 401 });
    }
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("redirect", pathname);
    return NextResponse.redirect(loginUrl);
  }

  // 驗證 session
  try {
    const session = JSON.parse(sessionCookie.value);
    if (!session.id) throw new Error("Invalid session");
  } catch {
    const response = pathname.startsWith("/api/")
      ? NextResponse.json({ error: "無效的登入狀態" }, { status: 401 })
      : NextResponse.redirect(new URL("/login", request.url));
    response.cookies.delete("session");
    return response;
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};

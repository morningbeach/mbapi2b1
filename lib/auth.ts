import { cookies } from "next/headers";

export interface SessionUser {
  id: string;
  username: string;
  name: string;
  role: string;
}

/**
 * 從 cookie 獲取當前登入用戶
 */
export async function getSessionUser(): Promise<SessionUser | null> {
  try {
    const cookieStore = await cookies();
    const sessionCookie = cookieStore.get("session");
    if (!sessionCookie) return null;
    return JSON.parse(sessionCookie.value) as SessionUser;
  } catch {
    return null;
  }
}

/**
 * 檢查用戶是否為管理員
 */
export function isAdmin(user: SessionUser | null): boolean {
  return user?.role === "ADMIN";
}

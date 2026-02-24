import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createHash } from "crypto";

export async function POST(request: Request) {
  try {
    const { username, password } = await request.json();

    if (!username || !password) {
      return NextResponse.json({ error: "請輸入帳號和密碼" }, { status: 400 });
    }

    const hashedPassword = createHash("sha256").update(password).digest("hex");

    const user = await prisma.user.findUnique({
      where: { username },
    });

    if (!user || user.password !== hashedPassword) {
      return NextResponse.json({ error: "帳號或密碼錯誤" }, { status: 401 });
    }

    const sessionData = {
      id: user.id,
      username: user.username,
      name: user.name,
      role: user.role,
    };

    const response = NextResponse.json({ success: true, user: sessionData });
    response.cookies.set("session", JSON.stringify(sessionData), {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 7, // 7 天
      path: "/",
    });

    return response;
  } catch (error) {
    console.error("Login error:", error);
    return NextResponse.json({ error: "登入失敗" }, { status: 500 });
  }
}

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const SHARE_EXPIRY_MS = 24 * 60 * 60 * 1000; // 24 小時

// GET /api/calculator/share/[token] - 公開存取（不需登入，24hr 有效）
export async function GET(
  request: Request,
  { params }: { params: { token: string } }
) {
  try {
    const record = await prisma.calculatorRecord.findFirst({
      where: { shareToken: params.token },
    });

    if (!record) {
      return NextResponse.json({ error: "找不到此紀錄" }, { status: 404 });
    }

    // 24hr 過期檢查
    const elapsed = Date.now() - new Date(record.createdAt).getTime();
    if (elapsed > SHARE_EXPIRY_MS) {
      return NextResponse.json({ error: "此分享連結已過期（超過 24 小時）", expired: true }, { status: 410 });
    }

    return NextResponse.json(record);
  } catch (error) {
    console.error("取得分享紀錄失敗:", error);
    return NextResponse.json({ error: "取得紀錄失敗" }, { status: 500 });
  }
}

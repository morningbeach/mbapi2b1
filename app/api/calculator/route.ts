import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

// GET - 取得歷史存檔列表（只看自己的，admin 看全部）
export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "未授權訪問" }, { status: 401 });
    }

    const isAdmin = user.role === "ADMIN";
    const records = await prisma.calculatorRecord.findMany({
      where: isAdmin ? {} : { createdById: String(user.id) },
      orderBy: { createdAt: "desc" },
      take: 50,
    });

    return NextResponse.json(records);
  } catch (error) {
    console.error("取得計算機紀錄失敗:", error);
    return NextResponse.json({ error: "取得紀錄失敗" }, { status: 500 });
  }
}

// POST - 儲存計算結果
export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "未授權訪問" }, { status: 401 });
    }

    const body = await request.json();
    const {
      unitPrice, quantity, shippingCost, shippingCurrency,
      importTaxRate, currency, note, results, extraItems, items, sumState,
    } = body;

    if (unitPrice == null || quantity == null || shippingCost == null) {
      return NextResponse.json({ error: "缺少必要欄位" }, { status: 400 });
    }

    // 產生短 token（8 碼英數）
    const shareToken = crypto.randomUUID().replace(/-/g, "").slice(0, 8);

    const record = await prisma.calculatorRecord.create({
      data: {
        id: crypto.randomUUID(),
        unitPrice: Number(unitPrice),
        quantity: Number(quantity),
        shippingCost: Number(shippingCost),
        shippingCurrency: shippingCurrency || "TWD",
        importTaxRate: Number(importTaxRate ?? 3),
        currency: currency || "RMB",
        note: note || null,
        results: typeof results === "string" ? results : JSON.stringify(results),
        extraItems: extraItems ? (typeof extraItems === "string" ? extraItems : JSON.stringify(extraItems)) : null,
        items: items ? (typeof items === "string" ? items : JSON.stringify(items)) : null,
        sumState: sumState ? (typeof sumState === "string" ? sumState : JSON.stringify(sumState)) : null,
        shareToken,
        createdBy: user.name,
        createdById: String(user.id),
      },
    });

    return NextResponse.json(record);
  } catch (error) {
    console.error("儲存計算機紀錄失敗:", error);
    return NextResponse.json({ error: "儲存失敗" }, { status: 500 });
  }
}

// DELETE - 刪除存檔（擁有者或 admin 才能刪）
export async function DELETE(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "未授權訪問" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "缺少 ID" }, { status: 400 });
    }

    const record = await prisma.calculatorRecord.findUnique({ where: { id } });
    if (!record) {
      return NextResponse.json({ error: "紀錄不存在" }, { status: 404 });
    }

    const isAdmin = user.role === "ADMIN";
    if (!isAdmin && record.createdById !== String(user.id)) {
      return NextResponse.json({ error: "無權刪除此紀錄" }, { status: 403 });
    }

    await prisma.calculatorRecord.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("刪除計算機紀錄失敗:", error);
    return NextResponse.json({ error: "刪除失敗" }, { status: 500 });
  }
}

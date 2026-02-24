import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

// 匯率 API
const CNY_API_URL = "https://api.exchangerate-api.com/v4/latest/CNY";
const USD_API_URL = "https://api.exchangerate-api.com/v4/latest/USD";

async function getCachedOrFetch(
  fromCurrency: string,
  toCurrency: string,
  apiUrl: string,
  rateKey: string,
  fallbackRate: number
) {
  // 先檢查最近一小時內是否有快取的匯率
  const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
  const cached = await prisma.exchangeRate.findFirst({
    where: {
      fromCurrency,
      toCurrency,
      fetchedAt: { gte: oneHourAgo },
    },
    orderBy: { fetchedAt: "desc" },
  });

  if (cached) {
    return { rate: cached.rate, fetchedAt: cached.fetchedAt, cached: true };
  }

  // 從 API 取得最新匯率
  try {
    const response = await fetch(apiUrl, { next: { revalidate: 3600 } });
    if (!response.ok) throw new Error("Failed to fetch");
    const data = await response.json();
    const rate = data.rates?.[rateKey] || fallbackRate;

    const saved = await prisma.exchangeRate.create({
      data: { fromCurrency, toCurrency, rate },
    });

    return { rate: saved.rate, fetchedAt: saved.fetchedAt, cached: false };
  } catch {
    // 嘗試取得最近的快取匯率
    const lastKnown = await prisma.exchangeRate.findFirst({
      where: { fromCurrency, toCurrency },
      orderBy: { fetchedAt: "desc" },
    });

    if (lastKnown) {
      return { rate: lastKnown.rate, fetchedAt: lastKnown.fetchedAt, cached: true, stale: true };
    }

    return { rate: fallbackRate, fetchedAt: new Date(), default: true };
  }
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const requestAll = searchParams.get("all") === "true";

    if (requestAll) {
      const [rmb, usd] = await Promise.all([
        getCachedOrFetch("RMB", "TWD", CNY_API_URL, "TWD", 4.5),
        getCachedOrFetch("USD", "TWD", USD_API_URL, "TWD", 32),
      ]);

      return NextResponse.json({
        rates: { RMB: rmb.rate, USD: usd.rate, TWD: 1 },
        details: { rmb, usd },
      });
    }

    // 預設行為：只回傳 RMB→TWD
    const result = await getCachedOrFetch("RMB", "TWD", CNY_API_URL, "TWD", 4.5);
    return NextResponse.json(result);
  } catch (error) {
    console.error("Exchange rate error:", error);
    return NextResponse.json({
      rate: 4.5,
      fetchedAt: new Date(),
      default: true,
    });
  }
}

"use client";

import { useEffect, useState, useCallback } from "react";
import { useParams } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Slider } from "@/components/ui/slider";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Calculator,
  Share2,
  Package,
  ChevronDown,
  ChevronUp,
  Clock,
  AlertTriangle,
  Loader2,
} from "lucide-react";

// ── 常數與型別 ──────────────────────────────────────────

const CURRENCY_MAP: Record<string, { label: string; symbol: string; flag: string }> = {
  TWD: { label: "台幣", symbol: "NT$", flag: "🇹🇼" },
  RMB: { label: "人民幣", symbol: "¥", flag: "🇨🇳" },
  USD: { label: "美金", symbol: "$", flag: "🇺🇸" },
};

const MARGIN_RATES = [10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95];

type RoundMode = "off" | "ceil" | "floor";

interface MarginResult {
  marginRate: number;
  unitSellingPrice: number;
  unitProfit: number;
  totalSellingPrice: number;
  totalProfit: number;
  totalCost: number;
}

interface ExtraItemData {
  name: string;
  amount: number;
  perUnit: boolean;
  currency?: string;
}

interface ScenarioData {
  name: string;
  unitPrice: number;
  quantity: number;
  shippingCost: number;
  shippingCurrency: string;
  importTaxRate: number;
  currency: string;
  targetMargin: number;
  resultCurrency: string;
  extraItems: ExtraItemData[];
  results: MarginResult[];
}

interface RecordData {
  id: string;
  unitPrice: number;
  quantity: number;
  shippingCost: number;
  shippingCurrency: string;
  importTaxRate: number;
  currency: string;
  note: string | null;
  results: string;
  extraItems: string | null;
  items: string | null;
  sumState: string | null;
  shareToken: string | null;
  createdBy: string | null;
  createdAt: string;
}

// ── 工具函式 ──────────────────────────────────────────

function fmt(num: number, decimals = 2): string {
  return num.toLocaleString("zh-TW", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function fmtInt(num: number): string {
  return Math.round(num).toLocaleString("zh-TW", { minimumFractionDigits: 0, maximumFractionDigits: 0 });
}

function fmtCurrency(amount: number, currency: string): string {
  const c = CURRENCY_MAP[currency] || CURRENCY_MAP.RMB;
  return `${c.symbol} ${fmt(amount)}`;
}

function roundPrice(price: number, mode: RoundMode): number {
  if (mode === "ceil") return Math.ceil(price);
  if (mode === "floor") return Math.floor(price);
  return price;
}

function adjustedResult(
  r: MarginResult,
  baseCurrency: string,
  resultCurrency: string,
  convertFn: (v: number, from: string, to: string) => number,
  qty: number,
  mode: RoundMode,
): { unitPrice: number; unitProfit: number; totalPrice: number; totalProfit: number; actualMargin: number; isRounded: boolean } {
  const rawUnitPrice = convertFn(r.unitSellingPrice, baseCurrency, resultCurrency);
  const unitCostRC = convertFn(r.totalCost / qty, baseCurrency, resultCurrency);
  const unitPrice = roundPrice(rawUnitPrice, mode);
  const isRounded = mode !== "off" && unitPrice !== rawUnitPrice;
  const unitProfit = unitPrice - unitCostRC;
  const totalPrice = unitPrice * qty;
  const totalProfit = unitProfit * qty;
  const actualMargin = unitPrice > 0 ? ((unitPrice - unitCostRC) / unitPrice) * 100 : 0;
  return { unitPrice, unitProfit, totalPrice, totalProfit, actualMargin, isRounded };
}

// ── 子元件：情境卡片 ──────────────────────────────────────

function ScenarioCard({
  s,
  rates,
  roundMode,
  onMarginChange,
}: {
  s: ScenarioData;
  rates: Record<string, number>;
  roundMode: RoundMode;
  onMarginChange: (margin: number) => void;
}) {
  const [tableOpen, setTableOpen] = useState(false);

  const convert = useCallback(
    (amount: number, from: string, to: string): number => {
      if (from === to) return amount;
      const fromRate = rates[from] || 1;
      const toRate = rates[to] || 1;
      return (amount * fromRate) / toRate;
    },
    [rates],
  );

  const currency = s.currency;
  const currencyInfo = CURRENCY_MAP[currency] || CURRENCY_MAP.RMB;
  const results = s.results || [];
  const qty = s.quantity;
  const target = results[0];
  const rc = s.resultCurrency || "TWD";
  const rcSym = CURRENCY_MAP[rc]?.symbol || "NT$";

  // 成本明細
  const subtotal = s.unitPrice * qty;
  const importTaxAmt = subtotal * (s.importTaxRate / 100);
  const shippingCurr = s.shippingCurrency || "TWD";
  const shippingInBase = convert(s.shippingCost, shippingCurr, currency);
  const shippingTotal = shippingInBase * qty;
  let extraTotal = 0;
  for (const item of s.extraItems || []) {
    const amt = convert(item.amount, item.currency || currency, currency);
    extraTotal += item.perUnit ? amt * qty : amt;
  }
  const totalCost = results.length > 0 ? results[0].totalCost : 0;

  // adjustedResult for target
  const adj = target ? adjustedResult(target, currency, rc, convert, qty, roundMode) : null;

  return (
    <Card className="overflow-hidden">
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <Package className="h-4 w-4" />
          {s.name}
          {adj && (
            <Badge variant="default" className="text-xs">
              {roundMode !== "off" ? `${fmt(adj.actualMargin, 1)}%` : `${target.marginRate}%`}
            </Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* 基本資訊 */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
          <div className="p-3 rounded-md bg-muted/50 text-center">
            <div className="text-xs text-muted-foreground mb-1">幣值</div>
            <div className="font-semibold">{currencyInfo.flag} {currencyInfo.label}</div>
          </div>
          <div className="p-3 rounded-md bg-muted/50 text-center">
            <div className="text-xs text-muted-foreground mb-1">單價 × 數量</div>
            <div className="font-semibold">{fmtCurrency(s.unitPrice, currency)} × {qty.toLocaleString()}</div>
          </div>
          <div className="p-3 rounded-md bg-muted/50 text-center">
            <div className="text-xs text-muted-foreground mb-1">進口稅率</div>
            <div className="font-semibold">{s.importTaxRate}%</div>
          </div>
          <div className="p-3 rounded-md bg-muted/50 text-center">
            <div className="text-xs text-muted-foreground mb-1">單個運費</div>
            <div className="font-semibold">{fmtCurrency(s.shippingCost, shippingCurr)}</div>
          </div>
        </div>

        {/* 額外費用 */}
        {(s.extraItems || []).length > 0 && (
          <div className="space-y-1">
            <div className="text-xs text-muted-foreground">額外費用</div>
            <div className="flex flex-wrap gap-2">
              {s.extraItems.map((item, i) => (
                <Badge key={i} variant="outline" className="text-xs">
                  {item.name || "(未命名)"}: {fmtCurrency(item.amount, item.currency || currency)}
                  {item.perUnit ? " ×數量" : " (固定)"}
                </Badge>
              ))}
            </div>
          </div>
        )}

        {/* 成本摘要 */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-2 rounded-md bg-muted/50 text-center">
            <div className="text-xs text-muted-foreground">商品小計</div>
            <div className="font-semibold text-sm">{fmtCurrency(subtotal, currency)}</div>
          </div>
          <div className="p-2 rounded-md bg-muted/50 text-center">
            <div className="text-xs text-muted-foreground">進口稅</div>
            <div className="font-semibold text-sm">{fmtCurrency(importTaxAmt, currency)}</div>
          </div>
          <div className="p-2 rounded-md bg-muted/50 text-center">
            <div className="text-xs text-muted-foreground">運費 + 額外</div>
            <div className="font-semibold text-sm">{fmtCurrency(shippingTotal + extraTotal, currency)}</div>
          </div>
          <div className="p-2 rounded-md bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 text-center">
            <div className="text-xs text-red-600 dark:text-red-400">總成本</div>
            <div className="font-bold text-sm text-red-600 dark:text-red-400">{fmtCurrency(totalCost, currency)}</div>
          </div>
        </div>

        {/* 互動 Slider + 結果 */}
        {adj && target && (
          <div className="space-y-3">
            <div className="flex items-center gap-3 px-1">
              <span className="text-xs text-muted-foreground whitespace-nowrap">毛利率</span>
              <Slider
                value={[target.marginRate]}
                min={5}
                max={95}
                step={1}
                onValueChange={([v]) => onMarginChange(v)}
                className="flex-1"
              />
              <span className="text-xl font-bold tabular-nums w-[60px] text-right">{target.marginRate}%</span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-lg bg-primary/5 border border-primary/20 text-center">
                <div className="text-xs text-muted-foreground">單位售價</div>
                <div className="text-xl font-bold text-primary">
                  {roundMode !== "off" ? `${rcSym} ${fmtInt(adj.unitPrice)}` : `${rcSym} ${fmt(adj.unitPrice)}`}
                </div>
                {adj.isRounded && (
                  <div className="text-[10px] text-muted-foreground mt-0.5">
                    原 {rcSym} {fmt(convert(target.unitSellingPrice, currency, rc))}
                  </div>
                )}
              </div>
              <div className="p-3 rounded-lg bg-green-50 dark:bg-green-950/30 border border-green-200 dark:border-green-800 text-center">
                <div className="text-xs text-green-600 dark:text-green-400">單位毛利</div>
                <div className="text-xl font-bold text-green-600 dark:text-green-400">
                  {roundMode !== "off" ? `${rcSym} ${fmtInt(adj.unitProfit)}` : `${rcSym} ${fmt(adj.unitProfit)}`}
                </div>
                {adj.isRounded && (
                  <div className="text-[10px] text-muted-foreground mt-0.5">
                    實際毛利 {fmt(adj.actualMargin, 1)}%
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* 可收合的毛利率表 */}
        {results.length > 0 && (
          <Collapsible open={tableOpen} onOpenChange={setTableOpen}>
            <CollapsibleTrigger asChild>
              <Button variant="ghost" size="sm" className="w-full justify-between text-xs text-muted-foreground hover:text-foreground">
                <span>毛利率報價表（{results.length} 筆）</span>
                {tableOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
              </Button>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <div className="rounded-md border overflow-auto mt-2">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-[90px]">毛利率</TableHead>
                      <TableHead className="text-right">單位售價</TableHead>
                      <TableHead className="text-right">單位毛利</TableHead>
                      <TableHead className="text-right">總售價</TableHead>
                      <TableHead className="text-right">總毛利</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {results.map((r, ridx) => {
                      const isTarget = ridx === 0;
                      const a = adjustedResult(r, currency, rc, convert, qty, roundMode);
                      return (
                        <TableRow
                          key={`${r.marginRate}-${ridx}`}
                          className={isTarget ? "bg-yellow-50 dark:bg-yellow-950/30 font-semibold border-b-2 border-yellow-300 dark:border-yellow-700" : ""}
                        >
                          <TableCell>
                            <Badge
                              variant={isTarget ? "default" : r.marginRate <= 15 ? "destructive" : "secondary"}
                              className="text-xs"
                            >
                              {isTarget ? `★ ${r.marginRate}%` : `${r.marginRate}%`}
                              {roundMode !== "off" && a.isRounded && ` → ${fmt(a.actualMargin, 1)}%`}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right font-mono text-sm">
                            {roundMode !== "off" ? `${rcSym} ${fmtInt(a.unitPrice)}` : `${rcSym} ${fmt(a.unitPrice)}`}
                          </TableCell>
                          <TableCell className="text-right font-mono text-sm text-green-600">
                            {roundMode !== "off" ? `${rcSym} ${fmtInt(a.unitProfit)}` : `${rcSym} ${fmt(a.unitProfit)}`}
                          </TableCell>
                          <TableCell className="text-right font-mono text-sm font-semibold">
                            {roundMode !== "off" ? `${rcSym} ${fmtInt(a.totalPrice)}` : `${rcSym} ${fmt(a.totalPrice)}`}
                          </TableCell>
                          <TableCell className="text-right font-mono text-sm font-semibold text-green-600">
                            {roundMode !== "off" ? `${rcSym} ${fmtInt(a.totalProfit)}` : `${rcSym} ${fmt(a.totalProfit)}`}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
              <p className="text-xs text-muted-foreground mt-2">
                * 單位成本 = <span className="font-mono">{fmtCurrency(totalCost / qty, currency)}</span>
                ，售價 = 成本 ÷ (1 − 毛利率)
              </p>
            </CollapsibleContent>
          </Collapsible>
        )}
      </CardContent>
    </Card>
  );
}

// ── 主頁面 ──────────────────────────────────────────

export default function SharePage() {
  const params = useParams();
  const token = params.token as string;

  const [record, setRecord] = useState<RecordData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expired, setExpired] = useState(false);
  const [rates, setRates] = useState<Record<string, number>>({ TWD: 1, RMB: 4.5, USD: 32 });
  const [roundMode, setRoundMode] = useState<RoundMode>("off");

  // 解析後的多品項資料（帶 state 可互動調整 margin）
  const [scenarios, setScenarios] = useState<ScenarioData[]>([]);
  // 單品項的 results
  const [singleResults, setSingleResults] = useState<MarginResult[]>([]);

  const convert = useCallback(
    (amount: number, from: string, to: string): number => {
      if (from === to) return amount;
      const fromRate = rates[from] || 1;
      const toRate = rates[to] || 1;
      return (amount * fromRate) / toRate;
    },
    [rates],
  );

  // 根據情境重新算 results
  const calcResults = useCallback(
    (s: ScenarioData, newMargin: number): MarginResult[] => {
      const price = s.unitPrice;
      const qty = s.quantity;
      if (!price || price <= 0 || !qty || qty <= 0) return [];

      const shippingConverted = convert(s.shippingCost, s.shippingCurrency || "TWD", s.currency);
      const totalShipping = shippingConverted * qty;
      const subtotal = price * qty;
      const importTax = subtotal * (s.importTaxRate / 100);

      let extraCost = 0;
      for (const item of s.extraItems || []) {
        const amt = convert(item.amount, item.currency || s.currency, s.currency);
        extraCost += item.perUnit ? amt * qty : amt;
      }

      const totalCost = subtotal + totalShipping + importTax + extraCost;
      const unitCost = totalCost / qty;

      const calcRow = (rate: number): MarginResult => {
        const unitSellingPrice = unitCost / (1 - rate / 100);
        const unitProfit = unitSellingPrice - unitCost;
        const totalSellingPrice = unitSellingPrice * qty;
        const totalProfit = unitProfit * qty;
        return { marginRate: rate, unitSellingPrice, unitProfit, totalSellingPrice, totalProfit, totalCost };
      };

      const allRates = [newMargin, ...MARGIN_RATES.filter((r) => r !== newMargin)];
      return allRates.map(calcRow);
    },
    [convert],
  );

  // 取得即時匯率
  useEffect(() => {
    fetch("/api/exchange-rate?all=true")
      .then((r) => r.json())
      .then((data) => {
        if (data.rates) setRates(data.rates);
        else if (data.rate) setRates((prev) => ({ ...prev, RMB: data.rate }));
      })
      .catch(() => {});
  }, []);

  // 取得分享紀錄
  useEffect(() => {
    if (!token) return;
    setLoading(true);
    fetch(`/api/calculator/share/${token}`)
      .then(async (res) => {
        if (res.status === 410) {
          setExpired(true);
          setLoading(false);
          return;
        }
        if (!res.ok) {
          setError("找不到此紀錄");
          setLoading(false);
          return;
        }
        const data: RecordData = await res.json();
        setRecord(data);

        // 解析多品項
        let multi: ScenarioData[] | null = null;
        try {
          if (data.items) {
            const parsed = JSON.parse(data.items);
            if (Array.isArray(parsed) && parsed.length > 0) multi = parsed;
          }
        } catch {}

        if (multi && multi.length > 0) {
          setScenarios(multi);
        } else {
          // 單品項 → results
          try {
            setSingleResults(JSON.parse(data.results));
          } catch {
            setSingleResults([]);
          }
        }
        setLoading(false);
      })
      .catch(() => {
        setError("載入失敗，請稍後再試");
        setLoading(false);
      });
  }, [token]);

  // 更新某個情境的 margin
  const handleScenarioMarginChange = useCallback(
    (idx: number, newMargin: number) => {
      setScenarios((prev) =>
        prev.map((s, i) => {
          if (i !== idx) return s;
          const newResults = calcResults(s, newMargin);
          return { ...s, targetMargin: newMargin, results: newResults.length > 0 ? newResults : s.results };
        }),
      );
    },
    [calcResults],
  );

  // 更新單品項的 margin
  const handleSingleMarginChange = useCallback(
    (newMargin: number) => {
      if (!record) return;
      // 建構 pseudo-scenario 來重算
      let extraItems: ExtraItemData[] = [];
      try { if (record.extraItems) extraItems = JSON.parse(record.extraItems); } catch {}

      const pseudo: ScenarioData = {
        name: "",
        unitPrice: record.unitPrice,
        quantity: record.quantity,
        shippingCost: record.shippingCost,
        shippingCurrency: record.shippingCurrency || "TWD",
        importTaxRate: record.importTaxRate,
        currency: record.currency,
        targetMargin: newMargin,
        resultCurrency: "TWD",
        extraItems,
        results: [],
      };
      const newResults = calcResults(pseudo, newMargin);
      if (newResults.length > 0) setSingleResults(newResults);
    },
    [record, calcResults],
  );

  // ── 計算多品項合計 ──

  const multiSummary = scenarios.length > 1
    ? scenarios.reduce(
        (acc, s) => {
          if (s.results && s.results.length > 0) {
            const t = s.results[0];
            const rc = s.resultCurrency || "TWD";
            const adj = adjustedResult(t, s.currency, rc, convert, s.quantity, roundMode);
            acc.totalCost += convert(t.totalCost, s.currency, "TWD");
            acc.totalSelling += convert(adj.totalPrice, rc, "TWD");
            acc.totalProfit += convert(adj.totalProfit, rc, "TWD");
          }
          return acc;
        },
        { totalCost: 0, totalSelling: 0, totalProfit: 0 },
      )
    : null;

  // ── 過期計時 ──

  const [timeLeft, setTimeLeft] = useState("");
  useEffect(() => {
    if (!record) return;
    const update = () => {
      const created = new Date(record.createdAt).getTime();
      const expires = created + 24 * 60 * 60 * 1000;
      const remaining = expires - Date.now();
      if (remaining <= 0) {
        setTimeLeft("已過期");
        setExpired(true);
        return;
      }
      const h = Math.floor(remaining / 3600000);
      const m = Math.floor((remaining % 3600000) / 60000);
      setTimeLeft(`${h}h ${m}m`);
    };
    update();
    const timer = setInterval(update, 60000);
    return () => clearInterval(timer);
  }, [record]);

  // ── Loading ──
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-background to-muted/30">
        <div className="text-center space-y-3">
          <Loader2 className="h-8 w-8 animate-spin mx-auto text-primary" />
          <p className="text-sm text-muted-foreground">載入試算表...</p>
        </div>
      </div>
    );
  }

  // ── 過期 ──
  if (expired) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-background to-muted/30">
        <Card className="max-w-md mx-auto">
          <CardContent className="pt-8 pb-6 text-center space-y-3">
            <div className="h-12 w-12 rounded-full bg-orange-100 dark:bg-orange-950/50 flex items-center justify-center mx-auto">
              <Clock className="h-6 w-6 text-orange-500" />
            </div>
            <h2 className="text-lg font-semibold">分享連結已過期</h2>
            <p className="text-sm text-muted-foreground">此試算表分享連結已超過 24 小時，如需查看請聯繫建立者重新分享。</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  // ── 404 ──
  if (error || !record) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-background to-muted/30">
        <Card className="max-w-md mx-auto">
          <CardContent className="pt-8 pb-6 text-center space-y-3">
            <div className="h-12 w-12 rounded-full bg-red-100 dark:bg-red-950/50 flex items-center justify-center mx-auto">
              <AlertTriangle className="h-6 w-6 text-red-500" />
            </div>
            <h2 className="text-lg font-semibold">找不到紀錄</h2>
            <p className="text-sm text-muted-foreground">{error || "此分享連結無效或已被刪除。"}</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  // ── 解析單品項 extras & costs ──
  const currency = record.currency;
  const currencyInfo = CURRENCY_MAP[currency] || CURRENCY_MAP.RMB;
  let extraItems: ExtraItemData[] = [];
  try { if (record.extraItems) extraItems = JSON.parse(record.extraItems); } catch {}

  const qty = record.quantity;
  const subtotal = record.unitPrice * qty;
  const importTaxAmt = subtotal * (record.importTaxRate / 100);
  const shippingCurr = record.shippingCurrency || "TWD";
  const shippingInBase = convert(record.shippingCost, shippingCurr, currency);
  const shippingTotal = shippingInBase * qty;
  let extraTotal = 0;
  for (const item of extraItems) {
    const amt = convert(item.amount, item.currency || currency, currency);
    extraTotal += item.perUnit ? amt * qty : amt;
  }
  const totalCost = singleResults.length > 0 ? singleResults[0].totalCost : 0;

  const isMulti = scenarios.length > 0;
  const singleTarget = singleResults[0] || null;

  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted/20">
      <div className="max-w-4xl mx-auto py-8 px-4 space-y-6">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
              <Calculator className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2 flex-wrap">
                成本利潤試算表
                <Badge variant="secondary" className="text-xs">
                  <Share2 className="h-3 w-3 mr-1" />
                  分享
                </Badge>
                {isMulti && scenarios.length > 1 && (
                  <Badge variant="outline" className="text-xs">{scenarios.length} 個品項</Badge>
                )}
              </h1>
              <p className="text-sm text-muted-foreground">
                建立者：{record.createdBy || "未知"} ·{" "}
                {new Date(record.createdAt).toLocaleDateString("zh-TW", {
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                })}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {timeLeft && !expired && (
              <Badge variant="outline" className="text-xs gap-1">
                <Clock className="h-3 w-3" />
                {timeLeft}
              </Badge>
            )}
          </div>
        </div>

        {/* 備注 */}
        {record.note && (
          <Card>
            <CardContent className="pt-4 pb-3">
              <p className="text-sm">{record.note}</p>
            </CardContent>
          </Card>
        )}

        {/* 進退位按鈕 */}
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium">單價進退位</p>
            <p className="text-xs text-muted-foreground">僅調整單位售價，毛利率自動重算</p>
          </div>
          <div className="flex gap-1">
            <Button
              variant={roundMode === "ceil" ? "default" : "outline"}
              size="sm"
              className="h-7 text-xs px-2.5"
              onClick={() => setRoundMode(roundMode === "ceil" ? "off" : "ceil")}
            >
              ⬆ 進位
            </Button>
            <Button
              variant={roundMode === "floor" ? "default" : "outline"}
              size="sm"
              className="h-7 text-xs px-2.5"
              onClick={() => setRoundMode(roundMode === "floor" ? "off" : "floor")}
            >
              ⬇ 退位
            </Button>
          </div>
        </div>

        {/* 多品項模式 */}
        {isMulti ? (
          <>
            {multiSummary && (
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base">合計摘要</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-3 gap-3">
                    <div className="p-3 rounded-md bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 text-center">
                      <div className="text-xs text-red-600">總成本</div>
                      <div className="font-bold text-lg text-red-600">{fmtCurrency(multiSummary.totalCost, "TWD")}</div>
                    </div>
                    <div className="p-3 rounded-md bg-primary/5 border border-primary/20 text-center">
                      <div className="text-xs text-muted-foreground">總售價</div>
                      <div className="font-bold text-lg">
                        {roundMode !== "off" ? `NT$ ${fmtInt(multiSummary.totalSelling)}` : fmtCurrency(multiSummary.totalSelling, "TWD")}
                      </div>
                    </div>
                    <div className="p-3 rounded-md bg-green-50 dark:bg-green-950/30 border border-green-200 dark:border-green-800 text-center">
                      <div className="text-xs text-green-600">總毛利</div>
                      <div className="font-bold text-lg text-green-600">
                        {roundMode !== "off" ? `NT$ ${fmtInt(multiSummary.totalProfit)}` : fmtCurrency(multiSummary.totalProfit, "TWD")}
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}
            {scenarios.map((s, idx) => (
              <ScenarioCard
                key={idx}
                s={s}
                rates={rates}
                roundMode={roundMode}
                onMarginChange={(v) => handleScenarioMarginChange(idx, v)}
              />
            ))}
          </>
        ) : (
          /* 單品項模式 */
          <>
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">成本摘要</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
                  <div className="p-3 rounded-md bg-muted/50 text-center">
                    <div className="text-xs text-muted-foreground mb-1">幣值</div>
                    <div className="font-semibold">{currencyInfo.flag} {currencyInfo.label}</div>
                  </div>
                  <div className="p-3 rounded-md bg-muted/50 text-center">
                    <div className="text-xs text-muted-foreground mb-1">單價 × 數量</div>
                    <div className="font-semibold">{fmtCurrency(record.unitPrice, currency)} × {qty.toLocaleString()}</div>
                  </div>
                  <div className="p-3 rounded-md bg-muted/50 text-center">
                    <div className="text-xs text-muted-foreground mb-1">進口稅率</div>
                    <div className="font-semibold">{record.importTaxRate}%</div>
                  </div>
                  <div className="p-3 rounded-md bg-muted/50 text-center">
                    <div className="text-xs text-muted-foreground mb-1">單個運費</div>
                    <div className="font-semibold">{fmtCurrency(record.shippingCost, shippingCurr)}</div>
                  </div>
                </div>

                {extraItems.length > 0 && (
                  <div className="space-y-1">
                    <div className="text-xs text-muted-foreground">額外費用</div>
                    <div className="flex flex-wrap gap-2">
                      {extraItems.map((item, i) => (
                        <Badge key={i} variant="outline" className="text-xs">
                          {item.name || "(未命名)"}: {fmtCurrency(item.amount, item.currency || currency)}
                          {item.perUnit ? " ×數量" : " (固定)"}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-2 rounded-md bg-muted/50 text-center">
                    <div className="text-xs text-muted-foreground">商品小計</div>
                    <div className="font-semibold text-sm">{fmtCurrency(subtotal, currency)}</div>
                  </div>
                  <div className="p-2 rounded-md bg-muted/50 text-center">
                    <div className="text-xs text-muted-foreground">進口稅</div>
                    <div className="font-semibold text-sm">{fmtCurrency(importTaxAmt, currency)}</div>
                  </div>
                  <div className="p-2 rounded-md bg-muted/50 text-center">
                    <div className="text-xs text-muted-foreground">運費 + 額外</div>
                    <div className="font-semibold text-sm">{fmtCurrency(shippingTotal + extraTotal, currency)}</div>
                  </div>
                  <div className="p-2 rounded-md bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 text-center">
                    <div className="text-xs text-red-600 dark:text-red-400">總成本</div>
                    <div className="font-bold text-sm text-red-600 dark:text-red-400">{fmtCurrency(totalCost, currency)}</div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* 單品項互動 Slider */}
            {singleTarget && (
              <Card>
                <CardContent className="pt-5 space-y-4">
                  <div className="flex items-center gap-3 px-1">
                    <span className="text-xs text-muted-foreground whitespace-nowrap">毛利率</span>
                    <Slider
                      value={[singleTarget.marginRate]}
                      min={5}
                      max={95}
                      step={1}
                      onValueChange={([v]) => handleSingleMarginChange(v)}
                      className="flex-1"
                    />
                    <span className="text-xl font-bold tabular-nums w-[60px] text-right">{singleTarget.marginRate}%</span>
                  </div>

                  {(() => {
                    const adj = adjustedResult(singleTarget, currency, "TWD", convert, qty, roundMode);
                    const rcSym = "NT$";
                    return (
                      <div className="grid grid-cols-2 gap-3">
                        <div className="p-3 rounded-lg bg-primary/5 border border-primary/20 text-center">
                          <div className="text-xs text-muted-foreground">單位售價</div>
                          <div className="text-xl font-bold text-primary">
                            {roundMode !== "off" ? `${rcSym} ${fmtInt(adj.unitPrice)}` : `${rcSym} ${fmt(adj.unitPrice)}`}
                          </div>
                          {adj.isRounded && (
                            <div className="text-[10px] text-muted-foreground mt-0.5">
                              原 {rcSym} {fmt(convert(singleTarget.unitSellingPrice, currency, "TWD"))}
                            </div>
                          )}
                        </div>
                        <div className="p-3 rounded-lg bg-green-50 dark:bg-green-950/30 border border-green-200 dark:border-green-800 text-center">
                          <div className="text-xs text-green-600 dark:text-green-400">單位毛利</div>
                          <div className="text-xl font-bold text-green-600 dark:text-green-400">
                            {roundMode !== "off" ? `${rcSym} ${fmtInt(adj.unitProfit)}` : `${rcSym} ${fmt(adj.unitProfit)}`}
                          </div>
                          {adj.isRounded && (
                            <div className="text-[10px] text-muted-foreground mt-0.5">
                              實際毛利 {fmt(adj.actualMargin, 1)}%
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })()}
                </CardContent>
              </Card>
            )}

            {/* 單品項可收合報價表 */}
            {singleResults.length > 0 && (
              <SingleMarginTable
                results={singleResults}
                currency={currency}
                qty={qty}
                totalCost={totalCost}
                convert={convert}
                roundMode={roundMode}
              />
            )}
          </>
        )}

        {/* Footer */}
        <div className="text-center text-xs text-muted-foreground pt-4 border-t">
          明日島喼 · 成本利潤試算系統
        </div>
      </div>
    </div>
  );
}

// ── 單品項毛利率表（可收合）──

function SingleMarginTable({
  results,
  currency,
  qty,
  totalCost,
  convert,
  roundMode,
}: {
  results: MarginResult[];
  currency: string;
  qty: number;
  totalCost: number;
  convert: (v: number, from: string, to: string) => number;
  roundMode: RoundMode;
}) {
  const [open, setOpen] = useState(false);
  const currencyInfo = CURRENCY_MAP[currency] || CURRENCY_MAP.RMB;
  const sym = currencyInfo.symbol;

  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <Card>
        <CardHeader className="pb-0">
          <CollapsibleTrigger asChild>
            <Button variant="ghost" className="w-full justify-between px-0 hover:bg-transparent">
              <CardTitle className="text-base">毛利率報價表</CardTitle>
              {open ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </Button>
          </CollapsibleTrigger>
        </CardHeader>
        <CollapsibleContent>
          <CardContent className="pt-3">
            <div className="rounded-md border overflow-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[90px]">毛利率</TableHead>
                    <TableHead className="text-right">單位售價</TableHead>
                    <TableHead className="text-right">單位毛利</TableHead>
                    <TableHead className="text-right">總售價 <span className="text-xs text-muted-foreground">(×{qty})</span></TableHead>
                    <TableHead className="text-right">總毛利</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {results.map((r, idx) => {
                    const isTarget = idx === 0;
                    const a = adjustedResult(r, currency, "TWD", convert, qty, roundMode);
                    const rcSym = "NT$";
                    return (
                      <TableRow
                        key={`${r.marginRate}-${idx}`}
                        className={isTarget ? "bg-yellow-50 dark:bg-yellow-950/30 font-semibold border-b-2 border-yellow-300 dark:border-yellow-700" : ""}
                      >
                        <TableCell>
                          <Badge
                            variant={isTarget ? "default" : r.marginRate <= 15 ? "destructive" : "secondary"}
                            className="text-xs"
                          >
                            {isTarget ? `★ ${r.marginRate}%` : `${r.marginRate}%`}
                            {roundMode !== "off" && a.isRounded && ` → ${fmt(a.actualMargin, 1)}%`}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right font-mono text-sm">
                          {roundMode !== "off" ? `${rcSym} ${fmtInt(a.unitPrice)}` : `${rcSym} ${fmt(a.unitPrice)}`}
                        </TableCell>
                        <TableCell className="text-right font-mono text-sm text-green-600">
                          {roundMode !== "off" ? `${rcSym} ${fmtInt(a.unitProfit)}` : `${rcSym} ${fmt(a.unitProfit)}`}
                        </TableCell>
                        <TableCell className="text-right font-mono text-sm font-semibold">
                          {roundMode !== "off" ? `${rcSym} ${fmtInt(a.totalPrice)}` : `${rcSym} ${fmt(a.totalPrice)}`}
                        </TableCell>
                        <TableCell className="text-right font-mono text-sm font-semibold text-green-600">
                          {roundMode !== "off" ? `${rcSym} ${fmtInt(a.totalProfit)}` : `${rcSym} ${fmt(a.totalProfit)}`}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
            <p className="text-xs text-muted-foreground mt-2">
              * 單位成本 = <span className="font-mono">{fmtCurrency(totalCost / qty, currency)}</span>
              ，售價 = 成本 ÷ (1 − 毛利率)
            </p>
          </CardContent>
        </CollapsibleContent>
      </Card>
    </Collapsible>
  );
}

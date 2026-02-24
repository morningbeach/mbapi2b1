"use client";

import { useState, useCallback, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { Separator } from "@/components/ui/separator";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Calculator,
  Save,
  Trash2,
  History,
  ArrowRightLeft,
  Plus,
  Minus,
  ArrowUpDown,
  GitCompareArrows,
  X,
  FileDown,
  Loader2,
  Link2,
  Sparkles,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Sigma,
  ScrollText,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";

// ============================================================
// Types & Constants
// ============================================================

const MARGIN_RATES = [10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95];

const CURRENCY_MAP: Record<string, { label: string; symbol: string; flag: string }> = {
  TWD: { label: "台幣", symbol: "NT$", flag: "🇹🇼" },
  RMB: { label: "人民幣", symbol: "¥", flag: "🇨🇳" },
  USD: { label: "美金", symbol: "$", flag: "🇺🇸" },
};

type RoundMode = "off" | "ceil" | "floor";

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

/** 對單價做無條件進位或退位，回傳調整後的單價 */
function roundPrice(price: number, mode: RoundMode): number {
  if (mode === "ceil") return Math.ceil(price);
  if (mode === "floor") return Math.floor(price);
  return price;
}

/** 以調整後的單價反推實際毛利率等欄位 */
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

interface MarginResult {
  marginRate: number;
  unitSellingPrice: number;
  unitProfit: number;
  totalSellingPrice: number;
  totalProfit: number;
  totalCost: number;
}

interface ExtraItem {
  id: string;
  name: string;
  amount: string;
  perUnit: boolean;
  currency: string;
}

const EXTRA_NAME_PRESETS = ["打樣費", "版費", "模具費", "刀模費"];

interface ScenarioState {
  id: string;
  name: string;
  unitPrice: string;
  quantity: string;
  shippingCost: string;
  shippingCurrency: string;
  importTaxRate: string;
  targetMargin: string;
  currency: string;
  extraItems: ExtraItem[];
  results: MarginResult[];
  resultCurrency: string;
  reversePrice: string;
  fromAi?: boolean;
}

interface SavedRecord {
  id: string;
  unitPrice: number;
  quantity: number;
  shippingCost: number;
  shippingCurrency?: string;
  importTaxRate: number;
  currency: string;
  note: string | null;
  results: string;
  extraItems?: string | null;
  items?: string | null;
  shareToken?: string | null;
  createdBy: string | null;
  createdAt: string;
}

function createScenario(name: string): ScenarioState {
  return {
    id: crypto.randomUUID(),
    name,
    unitPrice: "",
    quantity: "",
    shippingCost: "",
    shippingCurrency: "TWD",
    importTaxRate: "3",
    targetMargin: "33",
    currency: "RMB",
    extraItems: [],
    results: [],
    resultCurrency: "TWD",
    reversePrice: "",
  };
}

// ============================================================
// Component
// ============================================================

export default function CalculatorPage() {
  const { toast } = useToast();

  // 情境管理
  const [scenarios, setScenarios] = useState<ScenarioState[]>([createScenario("情境 A")]);
  const [activeScenarioIdx, setActiveScenarioIdx] = useState(0);
  const [showCompare, setShowCompare] = useState(false);

  // 歷史紀錄
  const [showHistory, setShowHistory] = useState(false);
  const [records, setRecords] = useState<SavedRecord[]>([]);
  const [loadingRecords, setLoadingRecords] = useState(false);

  // 匯率
  const [rates, setRates] = useState<Record<string, number>>({
    TWD: 1, RMB: 4.5, USD: 32,
  });

  // Dialog states
  const [saveOpen, setSaveOpen] = useState(false);
  const [saveNote, setSaveNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  // 顯示選項：off=原始 | ceil=無條件進位 | floor=無條件退位
  const [roundMode, setRoundMode] = useState<RoundMode>("off");

  // AI 解析報價
  const [aiOpen, setAiOpen] = useState(false);
  const [aiText, setAiText] = useState("");
  const [aiParsing, setAiParsing] = useState(false);
  const [aiResults, setAiResults] = useState<Array<{
    name: string;
    specs?: string;
    quantity: number;
    unitPrice: number;
    currency: string;
    extraItems?: Array<{ name: string; amount: number; perUnit: boolean; currency?: string }>;
    notes?: string;
  }> | null>(null);

  // 結果面板
  const [showAllRates, setShowAllRates] = useState(false);
  const [sumSelectedIds, setSumSelectedIds] = useState<Set<string>>(new Set());
  const [showSumPanel, setShowSumPanel] = useState(false);

  // 報價單草稿
  const [quoteDialogOpen, setQuoteDialogOpen] = useState(false);
  const [quoteCustomerName, setQuoteCustomerName] = useState("");
  const [quoteNotes, setQuoteNotes] = useState("");
  const [quoteSaving, setQuoteSaving] = useState(false);

  // ---- Helpers ----
  const sc = scenarios[activeScenarioIdx];

  const updateScenario = useCallback(
    (updates: Partial<ScenarioState>) => {
      setScenarios((prev) =>
        prev.map((s, i) => (i === activeScenarioIdx ? { ...s, ...updates } : s))
      );
    },
    [activeScenarioIdx]
  );

  // 取得即時匯率（RMB + USD）
  useEffect(() => {
    fetch("/api/exchange-rate?all=true")
      .then((r) => r.json())
      .then((data) => {
        if (data.rates) {
          setRates(data.rates);
        } else if (data.rate) {
          setRates((prev) => ({ ...prev, RMB: data.rate }));
        }
      })
      .catch(() => {});
  }, []);

  const convert = useCallback(
    (amount: number, from: string, to: string): number => {
      if (from === to) return amount;
      const fromRate = rates[from] || 1;
      const toRate = rates[to] || 1;
      return (amount * fromRate) / toRate;
    },
    [rates]
  );

  // ---- 核心計算 ----
  const calcScenario = useCallback(
    (s: ScenarioState): MarginResult[] => {
      const price = parseFloat(s.unitPrice);
      const qty = parseInt(s.quantity);
      if (!price || price <= 0 || !qty || qty <= 0) return [];

      const shippingPerUnit = parseFloat(s.shippingCost) || 0;
      const shippingConverted = convert(shippingPerUnit, s.shippingCurrency, s.currency);
      const totalShipping = shippingConverted * qty;
      const taxRate = parseFloat(s.importTaxRate) || 0;

      const subtotal = price * qty;
      const importTax = subtotal * (taxRate / 100);

      let extraCost = 0;
      for (const item of s.extraItems) {
        const amt = parseFloat(item.amount) || 0;
        const convertedAmt = convert(amt, item.currency || s.currency, s.currency);
        extraCost += item.perUnit ? convertedAmt * qty : convertedAmt;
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

      const target = parseFloat(s.targetMargin) || 33;
      const allRates = [target, ...MARGIN_RATES.filter((r) => r !== target)];
      return allRates.map(calcRow);
    },
    [convert]
  );

  const handleCalculate = useCallback(() => {
    const price = parseFloat(sc.unitPrice);
    const qty = parseInt(sc.quantity);
    if (!price || price <= 0 || !qty || qty <= 0) {
      toast({ title: "請填寫完整", description: "請輸入產品單價和數量", variant: "destructive" });
      return;
    }
    const results = calcScenario(sc);
    updateScenario({ results });
  }, [sc, calcScenario, updateScenario, toast]);

  // ---- 反向試算 ----
  const reverseResult = (() => {
    if (!sc.reversePrice || sc.results.length === 0) return null;
    const targetSellPrice = parseFloat(sc.reversePrice);
    if (!targetSellPrice || targetSellPrice <= 0) return null;
    const unitCost = sc.results[0].totalCost / (parseInt(sc.quantity) || 1);
    const margin = ((targetSellPrice - unitCost) / targetSellPrice) * 100;
    const unitProfit = targetSellPrice - unitCost;
    return { margin, unitProfit, unitCost, targetSellPrice };
  })();

  // ---- 額外費用管理 ----
  const addExtraItem = () => {
    updateScenario({
      extraItems: [
        ...sc.extraItems,
        { id: crypto.randomUUID(), name: "", amount: "", perUnit: false, currency: sc.currency },
      ],
    });
  };

  const updateExtraItem = (id: string, updates: Partial<ExtraItem>) => {
    updateScenario({
      extraItems: sc.extraItems.map((item) =>
        item.id === id ? { ...item, ...updates } : item
      ),
    });
  };

  const removeExtraItem = (id: string) => {
    updateScenario({
      extraItems: sc.extraItems.filter((item) => item.id !== id),
    });
  };

  // ---- 情境管理 ----
  const addScenario = () => {
    const names = ["情境 A", "情境 B", "情境 C", "情境 D"];
    const name = names[scenarios.length] || `情境 ${scenarios.length + 1}`;
    setScenarios((prev) => [...prev, createScenario(name)]);
    setActiveScenarioIdx(scenarios.length);
  };

  const removeScenario = (idx: number) => {
    if (scenarios.length <= 1) return;
    setScenarios((prev) => prev.filter((_, i) => i !== idx));
    setActiveScenarioIdx((prev) => (prev >= idx ? Math.max(0, prev - 1) : prev));
  };

  // ---- AI 解析報價 ----
  const handleAiParse = async () => {
    if (!aiText.trim()) {
      toast({ title: "請貼上報價訊息", variant: "destructive" });
      return;
    }
    setAiParsing(true);
    setAiResults(null);
    try {
      const res = await fetch("/api/calculator/parse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: aiText }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "解析失敗");
      if (!data.products || data.products.length === 0) {
        toast({ title: "未能識別任何產品", description: "請確認訊息內容包含報價資訊", variant: "destructive" });
        return;
      }
      setAiResults(data.products);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "未知錯誤";
      toast({ title: "AI 解析失敗", description: msg, variant: "destructive" });
    } finally {
      setAiParsing(false);
    }
  };

  const applyAiResults = () => {
    if (!aiResults || aiResults.length === 0) return;

    const newScenarios: ScenarioState[] = aiResults.map((p, i) => {
      const extraItems: ExtraItem[] = (p.extraItems || []).map((e) => ({
        id: crypto.randomUUID(),
        name: e.name || "",
        amount: String(e.amount || 0),
        perUnit: e.perUnit ?? false,
        currency: e.currency || p.currency || "RMB",
      }));

      const sc: ScenarioState = {
        id: crypto.randomUUID(),
        name: p.name ? (p.name.length > 8 ? p.name.slice(0, 8) : p.name) : `產品 ${i + 1}`,
        unitPrice: String(p.unitPrice || ""),
        quantity: String(p.quantity || ""),
        shippingCost: "",
        shippingCurrency: "TWD",
        importTaxRate: "3",
        targetMargin: "33",
        currency: p.currency || "RMB",
        extraItems,
        results: [],
        resultCurrency: "TWD",
        reversePrice: "",
        fromAi: true,
      };
      return sc;
    });

    // 自動計算每個情境
    const calculated = newScenarios.map((s) => {
      const results = calcScenario(s);
      return results.length > 0 ? { ...s, results } : s;
    });

    // 檢查哪些情境有缺漏欄位
    const incomplete = calculated.filter((s) => !s.unitPrice || !s.quantity);

    setScenarios(calculated);
    setActiveScenarioIdx(incomplete.length > 0 ? calculated.indexOf(incomplete[0]) : 0);
    setAiOpen(false);
    setAiText("");
    setAiResults(null);

    if (incomplete.length > 0) {
      toast({
        title: `已匯入 ${calculated.length} 個產品`,
        description: `⚠️ 其中 ${incomplete.length} 個有未填欄位，且每個情境需補填運費後重新試算`,
        variant: "destructive",
      });
    } else {
      toast({
        title: `已匯入 ${calculated.length} 個產品`,
        description: "⚠️ 請補填各情境的運費後重新試算，運費尚未填寫",
        variant: "destructive",
      });
    }
  };

  // ---- 歷史紀錄 ----
  const fetchRecords = async () => {
    setLoadingRecords(true);
    try {
      const res = await fetch("/api/calculator");
      if (res.ok) setRecords(await res.json());
    } catch (err) {
      console.error("載入歷史紀錄失敗:", err);
    } finally {
      setLoadingRecords(false);
    }
  };

  useEffect(() => {
    if (showHistory) fetchRecords();
  }, [showHistory]);

  const loadRecord = (record: SavedRecord) => {
    // 嘗試解析多情境 items
    let multiItems: any[] | null = null;
    if ((record as any).items) {
      try {
        multiItems = JSON.parse((record as any).items);
      } catch {}
    }

    if (multiItems && Array.isArray(multiItems) && multiItems.length > 0) {
      // 多情境載入
      const restored: ScenarioState[] = multiItems.map((item: any, idx: number) => {
        const extras: ExtraItem[] = (item.extraItems || []).map((e: any) => ({
          ...e,
          id: e.id || crypto.randomUUID(),
          amount: String(e.amount ?? 0),
          currency: e.currency || item.currency,
        }));
        const base: ScenarioState = {
          id: crypto.randomUUID(),
          name: item.name || `情境 ${String.fromCharCode(65 + idx)}`,
          unitPrice: String(item.unitPrice ?? ""),
          quantity: String(item.quantity ?? ""),
          shippingCost: String(item.shippingCost ?? ""),
          shippingCurrency: item.shippingCurrency || "TWD",
          importTaxRate: String(item.importTaxRate ?? 3),
          targetMargin: String(item.targetMargin ?? 33),
          currency: item.currency || "RMB",
          extraItems: extras,
          results: item.results || [],
          resultCurrency: item.resultCurrency || "TWD",
          reversePrice: "",
        };
        // 重新計算以確保結果最新
        if (base.unitPrice && base.quantity) {
          const results = calcScenario(base);
          if (results.length > 0) base.results = results;
        }
        return base;
      });
      setScenarios(restored);
      setActiveScenarioIdx(0);
      // 自動勾選全部
      setSumSelectedIds(new Set(restored.map((s) => s.id)));
      toast({ title: "已載入", description: `已還原 ${restored.length} 個情境` });
    } else {
      // 單情境載入（向下相容）
      let extraItems: ExtraItem[] = record.extraItems
        ? (() => { try { return JSON.parse(record.extraItems); } catch { return []; } })()
        : [];
      extraItems = extraItems.map((item) => ({
        ...item,
        id: item.id || crypto.randomUUID(),
        currency: item.currency || record.currency,
      }));

      const updated: Partial<ScenarioState> = {
        unitPrice: String(record.unitPrice),
        quantity: String(record.quantity),
        shippingCost: String(record.shippingCost),
        shippingCurrency: record.shippingCurrency || "TWD",
        importTaxRate: String(record.importTaxRate),
        currency: record.currency,
        extraItems,
      };
      const updatedSc = { ...sc, ...updated };
      const results = calcScenario(updatedSc);
      updateScenario({ ...updated, results });
      toast({ title: "已載入並計算", description: record.note || "歷史紀錄已載入" });
    }
    setShowHistory(false);
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      const res = await fetch(`/api/calculator?id=${deleteTarget}`, { method: "DELETE" });
      if (res.ok) {
        toast({ title: "已刪除" });
        setRecords((prev) => prev.filter((r) => r.id !== deleteTarget));
      } else {
        const data = await res.json();
        toast({ title: "刪除失敗", description: data.error, variant: "destructive" });
      }
    } catch {
      toast({ title: "刪除失敗", variant: "destructive" });
    } finally {
      setDeleteTarget(null);
    }
  };

  // ---- 儲存 ----
  const handleSave = async () => {
    // 多情境：任一有結果即可存；單情境：當前有結果
    const scenariosWithResults = scenarios.filter((s) => s.results.length > 0);
    if (scenariosWithResults.length === 0) return;
    setSaving(true);
    try {
      // 多情境時，把所有情境序列化到 items 欄位
      const isMulti = scenarios.length > 1;
      const primary = isMulti ? scenariosWithResults[0] : sc;
      const itemsPayload = isMulti
        ? JSON.stringify(
            scenarios.map((s) => ({
              name: s.name,
              unitPrice: parseFloat(s.unitPrice) || 0,
              quantity: parseInt(s.quantity) || 0,
              shippingCost: parseFloat(s.shippingCost) || 0,
              shippingCurrency: s.shippingCurrency,
              importTaxRate: parseFloat(s.importTaxRate) || 0,
              currency: s.currency,
              targetMargin: parseFloat(s.targetMargin) || 33,
              resultCurrency: s.resultCurrency,
              extraItems: s.extraItems.map(({ name, amount, perUnit, currency }) => ({
                name,
                amount: parseFloat(amount) || 0,
                perUnit,
                currency: currency || s.currency,
              })),
              results: s.results,
            }))
          )
        : null;

      const res = await fetch("/api/calculator", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          unitPrice: parseFloat(primary.unitPrice) || 0,
          quantity: parseInt(primary.quantity) || 0,
          shippingCost: parseFloat(primary.shippingCost) || 0,
          shippingCurrency: primary.shippingCurrency,
          importTaxRate: parseFloat(primary.importTaxRate) || 0,
          currency: primary.currency,
          note: saveNote.trim() || null,
          results: JSON.stringify(primary.results),
          extraItems: primary.extraItems.length > 0
            ? JSON.stringify(primary.extraItems.map(({ name, amount, perUnit }) => ({ name, amount: parseFloat(amount) || 0, perUnit })))
            : null,
          items: itemsPayload,
          sumState: isMulti ? JSON.stringify({
            selectedNames: scenarios.filter((s) => sumSelectedIds.has(s.id)).map((s) => s.name),
            roundMode,
          }) : null,
        }),
      });
      if (res.ok) {
        toast({ title: "已儲存", description: isMulti ? `已存檔 ${scenarios.length} 個情境` : "計算結果已存檔" });
        setSaveOpen(false);
        setSaveNote("");
        if (showHistory) fetchRecords();
      } else {
        const data = await res.json();
        toast({ title: "儲存失敗", description: data.error, variant: "destructive" });
      }
    } catch {
      toast({ title: "儲存失敗", description: "請稍後再試", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  // ---- 匯出 CSV ----
  const handleExportCSV = () => {
    if (sc.results.length === 0) return;
    const sym = CURRENCY_MAP[sc.currency]?.symbol || sc.currency;
    const qtyNum = parseInt(sc.quantity) || 0;
    const rows: string[] = [];

    rows.push("=== 成本資訊 ===");
    rows.push(`幣值,${sc.currency}`);
    rows.push(`產品單價,${sym} ${sc.unitPrice}`);
    rows.push(`數量,${sc.quantity}`);
    rows.push(`單個運費,${CURRENCY_MAP[sc.shippingCurrency]?.symbol || sc.shippingCurrency} ${sc.shippingCost || 0}`);
    rows.push(`進口稅率,${sc.importTaxRate}%`);

    if (sc.extraItems.length > 0) {
      rows.push("");
      rows.push("=== 額外費用 ===");
      rows.push("名稱,金額,是否乘以數量");
      for (const item of sc.extraItems) {
        rows.push(`${item.name || "(未命名)"},${sym} ${item.amount || 0},${item.perUnit ? "是" : "否"}`);
      }
    }

    if (sc.results.length > 0) {
      rows.push("");
      rows.push(`總成本,${sym} ${sc.results[0].totalCost.toFixed(2)}`);
      rows.push(`單位成本,${sym} ${(sc.results[0].totalCost / qtyNum).toFixed(2)}`);
    }

    rows.push("");
    rows.push("=== 毛利率報價表 ===");
    rows.push("毛利率,單位售價,單位毛利,總售價,總毛利");
    for (const r of sc.results) {
      const cv = (v: number) => convert(v, sc.currency, sc.resultCurrency);
      const s = CURRENCY_MAP[sc.resultCurrency]?.symbol || sc.resultCurrency;
      rows.push(
        `${r.marginRate}%,${s} ${cv(r.unitSellingPrice).toFixed(2)},${s} ${cv(r.unitProfit).toFixed(2)},${s} ${cv(r.totalSellingPrice).toFixed(2)},${s} ${cv(r.totalProfit).toFixed(2)}`
      );
    }

    const BOM = "\uFEFF";
    const blob = new Blob([BOM + rows.join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `calculator_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast({ title: "已匯出 CSV" });
  };

  // ---- 複製分享連結 ----
  const handleCopyShare = async (record: SavedRecord) => {
    if (!record.shareToken) {
      toast({ title: "此紀錄沒有分享連結", variant: "destructive" });
      return;
    }
    const url = `${window.location.origin}/s/${record.shareToken}`;
    await navigator.clipboard.writeText(url);
    toast({ title: "已複製分享連結" });
  };

  // ---- 存成報價單草稿 ----
  const handleSaveAsQuote = async () => {
    if (!quoteCustomerName.trim()) {
      toast({ title: "請輸入客戶名稱", variant: "destructive" });
      return;
    }

    const selected = scenarios.filter((s) => sumSelectedIds.has(s.id) && s.results.length > 0);
    if (selected.length < 1) {
      toast({ title: "請至少勾選一個情境", variant: "destructive" });
      return;
    }

    setQuoteSaving(true);
    try {
      const items = selected.map((s) => {
        const target = s.results[0];
        const sqty = parseInt(s.quantity) || 0;
        const adj = adjustedResult(target, s.currency, "TWD", convert, sqty, roundMode);
        return {
          description: s.name,
          quantity: sqty,
          unitPrice: roundMode !== "off" ? adj.unitPrice : Math.round(adj.unitPrice * 100) / 100,
          specs: `成本幣值: ${s.currency}, 毛利率: ${fmt(adj.actualMargin, 1)}%`,
        };
      });

      const res = await fetch("/api/calculator/to-quote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName: quoteCustomerName.trim(),
          notes: quoteNotes.trim() || undefined,
          items,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "建立失敗");

      toast({
        title: "報價單草稿已建立",
        description: `編號 ${data.number}，可前往報價單頁面編輯`,
      });
      setQuoteDialogOpen(false);
      setQuoteCustomerName("");
      setQuoteNotes("");

      // 在獨立版中不跳轉
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "未知錯誤";
      toast({ title: "建立報價單失敗", description: msg, variant: "destructive" });
    } finally {
      setQuoteSaving(false);
    }
  };

  // ---- Derived values ----
  const currencyInfo = CURRENCY_MAP[sc.currency] || CURRENCY_MAP.RMB;
  const totalCost = sc.results.length > 0 ? sc.results[0].totalCost : 0;
  const qty = parseInt(sc.quantity) || 0;

  const subtotal = (parseFloat(sc.unitPrice) || 0) * qty;
  const importTaxAmt = subtotal * ((parseFloat(sc.importTaxRate) || 0) / 100);
  const shippingTotal = convert(parseFloat(sc.shippingCost) || 0, sc.shippingCurrency, sc.currency) * qty;
  let extraTotal = 0;
  for (const item of sc.extraItems) {
    const amt = parseFloat(item.amount) || 0;
    const convertedAmt = convert(amt, item.currency || sc.currency, sc.currency);
    extraTotal += item.perUnit ? convertedAmt * qty : convertedAmt;
  }

  // ============================================================
  // RENDER
  // ============================================================

  return (
    <div className="space-y-4">
      {/* ===== 頂部標題列 ===== */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
            <Calculator className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">成本利潤計算機</h1>
            <p className="text-sm text-muted-foreground">
              建入產品成本與運費，產生毛利試算表。支援額外費用、反向試算、情境比較。
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setAiOpen(true)} className="gap-1.5">
            <Sparkles className="h-4 w-4" />
            AI 解析報價
          </Button>
          <Button variant="outline" size="sm" onClick={() => setShowHistory(!showHistory)}>
            <History className="h-4 w-4 mr-1" />
            歷史存檔
          </Button>
        </div>
      </div>

      {/* ===== 情境 Tabs ===== */}
      <Card className="border-2">
        <CardContent className="py-3 px-4">
          <div className="flex items-center gap-3 flex-wrap">
            <div className="flex items-center gap-1.5 shrink-0">
              <ArrowRightLeft className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm font-medium text-muted-foreground">情境</span>
            </div>
            <Tabs
              value={String(activeScenarioIdx)}
              onValueChange={(v) => setActiveScenarioIdx(Number(v))}
              className="flex-1"
            >
              <TabsList className="h-9">
                {scenarios.map((s, i) => (
                  <TabsTrigger key={s.id} value={String(i)} className="relative group gap-1.5 px-3">
                    <span className="font-medium">{s.name}</span>
                    {s.results.length > 0 && (
                      <Badge variant="secondary" className="h-4 px-1 text-[10px] font-mono leading-none">
                        {s.results[0]?.marginRate}%
                      </Badge>
                    )}
                    {scenarios.length > 1 && (
                      <button
                        className="ml-0.5 opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-destructive"
                        onClick={(e) => { e.stopPropagation(); removeScenario(i); }}
                      >
                        <X className="h-3 w-3" />
                      </button>
                    )}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
            <div className="flex items-center gap-1.5">
              {scenarios.length < 8 && (
                <Button variant="outline" size="sm" onClick={addScenario} className="h-8 gap-1">
                  <Plus className="h-3.5 w-3.5" />
                  新增
                </Button>
              )}
              {scenarios.length >= 2 && (
                <Button
                  variant={showCompare ? "default" : "outline"}
                  size="sm"
                  onClick={() => {
                    setScenarios((prev) =>
                      prev.map((s) => {
                        const r = calcScenario(s);
                        return r.length > 0 ? { ...s, results: r } : s;
                      })
                    );
                    setShowCompare(!showCompare);
                  }}
                  className="h-8 gap-1"
                >
                  <GitCompareArrows className="h-3.5 w-3.5" />
                  比較
                </Button>
              )}
              {scenarios.length >= 2 && (
                <Button
                  variant={showSumPanel ? "default" : "outline"}
                  size="sm"
                  onClick={() => setShowSumPanel(!showSumPanel)}
                  className="h-8 gap-1"
                >
                  <Sigma className="h-3.5 w-3.5" />
                  加總
                  {sumSelectedIds.size > 0 && (
                    <Badge variant={showSumPanel ? "secondary" : "default"} className="h-4 px-1 text-[10px] leading-none ml-0.5">
                      {sumSelectedIds.size}
                    </Badge>
                  )}
                </Button>
              )}
            </div>
          </div>

          {/* ===== 多情境時：左右佈局 ===== */}
          {scenarios.length > 1 && (
            <div className="border-t pt-3 mt-1">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                {/* ===== 左欄：加總面板 ===== */}
                {showSumPanel && (
                <div className="lg:col-span-5 space-y-3">
                  <p className="text-xs text-muted-foreground">勾選情境並調整毛利率</p>
                  <div className="space-y-1.5">
                    {scenarios.filter((s) => s.results.length > 0).map((s) => {
                      const checked = sumSelectedIds.has(s.id);
                      const target = s.results[0];
                      const sqty = parseInt(s.quantity) || 0;
                      const adj = target ? adjustedResult(target, s.currency, "TWD", convert, sqty, roundMode) : null;
                      const unitPriceTWD = adj?.unitPrice || 0;
                      const unitProfitTWD = adj?.unitProfit || 0;
                      const origIdx = scenarios.findIndex((x) => x.id === s.id);
                      const isActive = origIdx === activeScenarioIdx;
                      return (
                        <div key={s.id} className={`rounded-lg border-2 transition-colors ${isActive ? "border-primary ring-1 ring-primary/30" : checked ? "bg-primary/5 border-primary/30" : "border-transparent bg-muted/30"}`}>
                          <div
                            className="flex items-center gap-3 p-2 cursor-pointer hover:bg-muted/50 transition-colors"
                            onClick={() => {
                              // 切換到該情境
                              if (origIdx >= 0) setActiveScenarioIdx(origIdx);
                            }}
                          >
                            <Checkbox checked={checked} onClick={(e) => {
                              e.stopPropagation();
                              setSumSelectedIds((prev) => {
                                const next = new Set(prev);
                                if (next.has(s.id)) next.delete(s.id);
                                else next.add(s.id);
                                return next;
                              });
                            }} />
                            <div className="flex-1 min-w-0">
                              <div className="font-medium text-sm">{s.name}</div>
                              <div className="text-xs text-muted-foreground truncate">
                                {fmtCurrency(parseFloat(s.unitPrice) || 0, s.currency)} × {sqty}
                              </div>
                            </div>
                            <div className="text-right shrink-0">
                              <div className="text-sm font-semibold tabular-nums">{roundMode !== "off" ? `NT$ ${fmtInt(unitPriceTWD)}` : fmtCurrency(unitPriceTWD, "TWD")}</div>
                              <div className="text-xs text-green-600 tabular-nums">毛利 {roundMode !== "off" ? `NT$ ${fmtInt(unitProfitTWD)}` : fmtCurrency(unitProfitTWD, "TWD")}{adj ? ` (${fmt(adj.actualMargin, 1)}%)` : ""}</div>
                            </div>
                          </div>
                          {checked && target && (
                            <div className="px-3 pb-2.5 pt-0.5">
                              <div className="flex items-center gap-3">
                                <Slider
                                  value={[target.marginRate]}
                                  min={5}
                                  max={95}
                                  step={1}
                                  onValueChange={([v]) => {
                                    setScenarios((prev) =>
                                      prev.map((item) => {
                                        if (item.id !== s.id) return item;
                                        const updated = { ...item, targetMargin: String(v) };
                                        const results = calcScenario(updated);
                                        return results.length > 0 ? { ...updated, results } : updated;
                                      })
                                    );
                                  }}
                                  className="flex-1"
                                />
                                <Badge variant="outline" className="shrink-0 tabular-nums text-xs w-[52px] justify-center">
                                  {target.marginRate}%
                                </Badge>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* 合計 + 報價明細表 */}
                  {sumSelectedIds.size >= 1 && (() => {
                    const selected = scenarios.filter((s) => sumSelectedIds.has(s.id) && s.results.length > 0);
                    if (selected.length < 1) return null;

                    let sumTotalCost = 0;
                    let sumTotalSelling = 0;
                    let sumTotalProfit = 0;

                    const rows = selected.map((s) => {
                      const target = s.results[0];
                      if (!target) return null;
                      const sqty = parseInt(s.quantity) || 0;
                      const adj = adjustedResult(target, s.currency, "TWD", convert, sqty, roundMode);
                      sumTotalCost += convert(target.totalCost, s.currency, "TWD");
                      sumTotalSelling += adj.totalPrice;
                      sumTotalProfit += adj.totalProfit;
                      return {
                        name: s.name,
                        qty: sqty,
                        unitPrice: adj.unitPrice,
                        total: adj.totalPrice,
                      };
                    }).filter(Boolean) as { name: string; qty: number; unitPrice: number; total: number }[];

                    const avgMargin = sumTotalSelling > 0 ? ((sumTotalSelling - sumTotalCost) / sumTotalSelling) * 100 : 0;
                    const grandTotal = rows.reduce((sum, r) => sum + r.total, 0);
                    const fmtV = (v: number) => roundMode !== "off" ? `NT$ ${fmtInt(v)}` : fmtCurrency(v, "TWD");

                    return (
                      <div className="space-y-3">
                        <div className="p-3 rounded-lg bg-primary/5 border border-primary/20 space-y-2">
                          <div className="flex items-center gap-2 text-sm font-semibold">
                            <Sigma className="h-4 w-4" />
                            合計（{selected.length} 個品項）
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <div className="text-center p-1.5 rounded-md bg-background/80">
                              <div className="text-[10px] text-muted-foreground">總成本</div>
                              <div className="font-bold text-sm text-red-600 tabular-nums">{fmtCurrency(sumTotalCost, "TWD")}</div>
                            </div>
                            <div className="text-center p-1.5 rounded-md bg-background/80">
                              <div className="text-[10px] text-muted-foreground">總售價</div>
                              <div className="font-bold text-sm tabular-nums">{fmtV(sumTotalSelling)}</div>
                            </div>
                            <div className="text-center p-1.5 rounded-md bg-background/80">
                              <div className="text-[10px] text-muted-foreground">總毛利</div>
                              <div className="font-bold text-sm text-green-600 tabular-nums">{fmtV(sumTotalProfit)}</div>
                            </div>
                            <div className="text-center p-1.5 rounded-md bg-background/80">
                              <div className="text-[10px] text-muted-foreground">平均毛利率</div>
                              <div className="font-bold text-sm tabular-nums">{fmt(avgMargin, 1)}%</div>
                            </div>
                          </div>
                        </div>

                        <div className="rounded-md border overflow-hidden">
                          <Table>
                            <TableHeader>
                              <TableRow>
                                <TableHead>商品</TableHead>
                                <TableHead className="text-right w-[70px]">數量</TableHead>
                                <TableHead className="text-right w-[100px]">單價</TableHead>
                                <TableHead className="text-right w-[100px]">總價</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {rows.map((r, idx) => (
                                <TableRow key={idx}>
                                  <TableCell className="font-medium">{r.name}</TableCell>
                                  <TableCell className="text-right tabular-nums">{r.qty.toLocaleString()}</TableCell>
                                  <TableCell className="text-right tabular-nums font-mono text-sm">{fmtV(r.unitPrice)}</TableCell>
                                  <TableCell className="text-right tabular-nums font-mono text-sm">{fmtV(r.total)}</TableCell>
                                </TableRow>
                              ))}
                              <TableRow className="border-t-2 font-bold">
                                <TableCell colSpan={3} className="text-right">總價</TableCell>
                                <TableCell className="text-right tabular-nums font-mono">{fmtV(grandTotal)}</TableCell>
                              </TableRow>
                            </TableBody>
                          </Table>
                        </div>

                        <Button
                          variant="outline"
                          size="sm"
                          className="w-full gap-1.5"
                          onClick={() => setQuoteDialogOpen(true)}
                        >
                          <ScrollText className="h-3.5 w-3.5" />
                          存成報價單草稿
                        </Button>
                      </div>
                    );
                  })()}
                </div>
                )}

                {/* ===== 右欄：當前情境控制器 + 結果 ===== */}
                <div className={showSumPanel ? "lg:col-span-7 space-y-4" : "lg:col-span-12 space-y-4"}>
                  {/* 輸入面板 — 緊湊版 */}
                  <div className="grid grid-cols-[1fr_1fr_70px_1.2fr_0.8fr_0.8fr] gap-2">
                    <div className="space-y-1">
                      <Label className="text-xs">幣值</Label>
                      <Select value={sc.currency} onValueChange={(v) => updateScenario({ currency: v })}>
                        <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {Object.entries(CURRENCY_MAP).map(([key, c]) => (
                            <SelectItem key={key} value={key}>{c.flag} {c.label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">單價 <span className="text-muted-foreground">({currencyInfo.symbol})</span></Label>
                      <Input type="number" min="0" step="0.01" value={sc.unitPrice} onChange={(e) => updateScenario({ unitPrice: e.target.value })} className="h-9" />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">數量</Label>
                      <Input type="number" min="1" step="1" value={sc.quantity} onChange={(e) => updateScenario({ quantity: e.target.value })} className="h-9 px-2" />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">
                        單個運費
                        {sc.fromAi && !sc.shippingCost && <span className="text-red-500 ml-1">⚠</span>}
                      </Label>
                      <div className="flex gap-1">
                        <Select value={sc.shippingCurrency} onValueChange={(v) => updateScenario({ shippingCurrency: v })}>
                          <SelectTrigger className={`h-9 w-[72px] shrink-0 ${sc.fromAi && !sc.shippingCost ? "border-red-400 bg-red-50 dark:bg-red-950/20" : ""}`}><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {Object.entries(CURRENCY_MAP).map(([key, c]) => (
                              <SelectItem key={key} value={key}>{c.flag}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <Input
                          type="number" min="0" step="0.01" value={sc.shippingCost}
                          onChange={(e) => updateScenario({ shippingCost: e.target.value })}
                          className={`h-9 ${sc.fromAi && !sc.shippingCost ? "border-red-400 bg-red-50 dark:bg-red-950/20" : ""}`}
                        />
                      </div>
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">進口稅率 (%)</Label>
                      <Input type="number" min="0" max="30" step="0.5" value={sc.importTaxRate} onChange={(e) => updateScenario({ importTaxRate: e.target.value })} className="h-9" />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">期望毛利 (%)</Label>
                      <Input type="number" min="1" max="95" step="1" value={sc.targetMargin} onChange={(e) => updateScenario({ targetMargin: e.target.value })} className="h-9" />
                    </div>
                  </div>

                  {/* 額外費用 */}
                  {sc.extraItems.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <Label className="text-xs text-muted-foreground">額外費用 ({sc.extraItems.length})</Label>
                        <Button variant="outline" size="sm" className="h-6 text-[10px] px-2" onClick={addExtraItem}>
                          <Plus className="h-2.5 w-2.5 mr-0.5" />新增
                        </Button>
                      </div>
                      {sc.extraItems.map((item) => (
                        <div key={item.id} className="flex items-center gap-2 p-1.5 rounded bg-muted/50">
                          <Select
                            value={EXTRA_NAME_PRESETS.includes(item.name) ? item.name : "__custom__"}
                            onValueChange={(v) => updateExtraItem(item.id, { name: v === "__custom__" ? "" : v })}
                          >
                            <SelectTrigger className="h-7 text-xs w-[90px] shrink-0"><SelectValue placeholder="類型" /></SelectTrigger>
                            <SelectContent>
                              {EXTRA_NAME_PRESETS.map((p) => (<SelectItem key={p} value={p}>{p}</SelectItem>))}
                              <SelectItem value="__custom__">自行填</SelectItem>
                            </SelectContent>
                          </Select>
                          {!EXTRA_NAME_PRESETS.includes(item.name) && (
                            <Input placeholder="名稱" value={item.name} onChange={(e) => updateExtraItem(item.id, { name: e.target.value })} className="h-7 text-xs w-[70px]" />
                          )}
                          <Select value={item.currency || sc.currency} onValueChange={(v) => updateExtraItem(item.id, { currency: v })}>
                            <SelectTrigger className="h-7 text-xs w-[65px] shrink-0"><SelectValue /></SelectTrigger>
                            <SelectContent>
                              {Object.entries(CURRENCY_MAP).map(([key, c]) => (<SelectItem key={key} value={key}>{c.flag}</SelectItem>))}
                            </SelectContent>
                          </Select>
                          <Input type="number" min="0" step="0.01" placeholder="金額" value={item.amount} onChange={(e) => updateExtraItem(item.id, { amount: e.target.value })} className="h-7 text-xs flex-1" />
                          <div className="flex items-center gap-1 shrink-0">
                            <Switch checked={item.perUnit} onCheckedChange={(v) => updateExtraItem(item.id, { perUnit: v })} />
                            <span className="text-[10px] text-muted-foreground">{item.perUnit ? "×量" : "固定"}</span>
                          </div>
                          <Button variant="ghost" size="icon" className="h-6 w-6 shrink-0 text-muted-foreground hover:text-destructive" onClick={() => removeExtraItem(item.id)}>
                            <Minus className="h-3 w-3" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                  {sc.extraItems.length === 0 && (
                    <Button variant="ghost" size="sm" className="h-7 text-xs gap-1 text-muted-foreground" onClick={addExtraItem}>
                      <Plus className="h-3 w-3" />
                      新增額外費用
                    </Button>
                  )}

                  {/* 試算 + 進退位按鈕 */}
                  <div className="flex items-center gap-2 flex-wrap">
                    <Button size="sm" className="gap-1" onClick={handleCalculate}>
                      <Calculator className="h-3.5 w-3.5" />
                      試算
                    </Button>
                    {sc.results.length > 0 && (
                      <div className="flex items-center gap-1 ml-auto">
                        <Button
                          variant={roundMode === "ceil" ? "default" : "outline"}
                          size="sm"
                          className="h-7 text-[10px] px-2"
                          onClick={() => setRoundMode(roundMode === "ceil" ? "off" : "ceil")}
                        >
                          ⬆ 進位
                        </Button>
                        <Button
                          variant={roundMode === "floor" ? "default" : "outline"}
                          size="sm"
                          className="h-7 text-[10px] px-2"
                          onClick={() => setRoundMode(roundMode === "floor" ? "off" : "floor")}
                        >
                          ⬇ 退位
                        </Button>
                      </div>
                    )}
                  </div>

                  {/* 結果：精簡版 */}
                  {sc.results.length > 0 && (() => {
                    const target = sc.results[0];
                    const adj = adjustedResult(target, sc.currency, sc.resultCurrency, convert, qty, roundMode);
                    const rcSym = CURRENCY_MAP[sc.resultCurrency]?.symbol || "NT$";
                    const fmtR = (v: number) => roundMode !== "off" ? fmtInt(v) : fmt(v);
                    return (
                      <div className="space-y-3">
                        <div className="grid grid-cols-4 gap-2">
                          <div className="text-center p-1.5 rounded-md bg-muted/50">
                            <div className="text-[10px] text-muted-foreground">商品小計</div>
                            <div className="font-semibold text-xs">{fmtCurrency(subtotal, sc.currency)}</div>
                          </div>
                          <div className="text-center p-1.5 rounded-md bg-muted/50">
                            <div className="text-[10px] text-muted-foreground">進口稅 {sc.importTaxRate}%</div>
                            <div className="font-semibold text-xs">{fmtCurrency(importTaxAmt, sc.currency)}</div>
                          </div>
                          <div className="text-center p-1.5 rounded-md bg-muted/50">
                            <div className="text-[10px] text-muted-foreground">運費+額外</div>
                            <div className="font-semibold text-xs">{fmtCurrency(shippingTotal + extraTotal, sc.currency)}</div>
                          </div>
                          <div className="text-center p-1.5 rounded-md bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50">
                            <div className="text-[10px] text-red-600">總成本</div>
                            <div className="font-bold text-xs text-red-600">{fmtCurrency(totalCost, sc.currency)}</div>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <Select value={sc.resultCurrency} onValueChange={(v) => updateScenario({ resultCurrency: v })}>
                            <SelectTrigger className="w-[80px] h-8 text-xs"><SelectValue /></SelectTrigger>
                            <SelectContent>
                              {Object.entries(CURRENCY_MAP).map(([key, v]) => (
                                <SelectItem key={key} value={key}>{v.flag} {v.label}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <Slider
                            value={[target.marginRate]}
                            min={5}
                            max={95}
                            step={1}
                            onValueChange={([v]) => {
                              const updatedSc = { ...sc, targetMargin: String(v) };
                              const results = calcScenario(updatedSc);
                              updateScenario({ targetMargin: String(v), results });
                            }}
                            className="flex-1"
                          />
                          <span className="text-xl font-bold tabular-nums w-[60px] text-right">{target.marginRate}%</span>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <div className="p-3 rounded-lg bg-primary/5 border border-primary/20 text-center">
                            <div className="text-[10px] text-muted-foreground">單位售價{adj.isRounded ? ` (${roundMode === "ceil" ? "進位" : "退位"})` : ""}</div>
                            <div className="text-xl font-bold text-primary tabular-nums">
                              {rcSym} {fmtR(adj.unitPrice)}
                            </div>
                          </div>
                          <div className="p-3 rounded-lg bg-green-50 dark:bg-green-950/30 border border-green-200 dark:border-green-800 text-center">
                            <div className="text-[10px] text-green-600 dark:text-green-400">單位毛利 ({fmt(adj.actualMargin, 1)}%)</div>
                            <div className="text-xl font-bold text-green-600 dark:text-green-400 tabular-nums">
                              {rcSym} {fmtR(adj.unitProfit)}
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-sm">
                          <div className="p-1.5 rounded-md bg-muted/50 text-center">
                            <div className="text-[10px] text-muted-foreground">總售價 (×{qty})</div>
                            <div className="font-semibold text-xs tabular-nums">{rcSym} {fmtR(adj.totalPrice)}</div>
                          </div>
                          <div className="p-1.5 rounded-md bg-muted/50 text-center">
                            <div className="text-[10px] text-muted-foreground">總毛利 (×{qty})</div>
                            <div className="font-semibold text-xs text-green-600 tabular-nums">{rcSym} {fmtR(adj.totalProfit)}</div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <button className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1" onClick={() => setShowAllRates(!showAllRates)}>
                            {showAllRates ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                            完整毛利率表 ({sc.results.length})
                          </button>
                          <div className="flex-1" />
                          <Button variant="outline" size="sm" className="h-6 text-[10px] px-2" onClick={handleExportCSV}>
                            <FileDown className="h-3 w-3 mr-0.5" />CSV
                          </Button>
                          <Button size="sm" className="h-6 text-[10px] px-2" onClick={() => setSaveOpen(true)}>
                            <Save className="h-3 w-3 mr-0.5" />存檔
                          </Button>
                        </div>

                        {showAllRates && (
                          <div className="rounded-md border overflow-auto max-h-[300px]">
                            <Table>
                              <TableHeader>
                                <TableRow>
                                  <TableHead className="w-[80px] sticky top-0 bg-background">毛利率</TableHead>
                                  <TableHead className="text-right sticky top-0 bg-background">單位售價</TableHead>
                                  <TableHead className="text-right sticky top-0 bg-background">單位毛利</TableHead>
                                  <TableHead className="text-right sticky top-0 bg-background">總售價</TableHead>
                                  <TableHead className="text-right sticky top-0 bg-background">總毛利</TableHead>
                                </TableRow>
                              </TableHeader>
                              <TableBody>
                                {sc.results.map((r, idx) => {
                                  const isTarget = idx === 0;
                                  const a = adjustedResult(r, sc.currency, sc.resultCurrency, convert, qty, roundMode);
                                  return (
                                    <TableRow key={`${r.marginRate}-${idx}`} className={isTarget ? "bg-yellow-50 dark:bg-yellow-950/30 font-semibold border-b-2 border-yellow-300" : ""}>
                                      <TableCell>
                                        <Badge variant={isTarget ? "default" : r.marginRate <= 15 ? "destructive" : "secondary"} className="text-xs">
                                          {isTarget ? `★ ${fmt(a.actualMargin, 1)}%` : `${fmt(a.actualMargin, 1)}%`}
                                        </Badge>
                                      </TableCell>
                                      <TableCell className="text-right font-mono text-sm">{rcSym} {fmtR(a.unitPrice)}</TableCell>
                                      <TableCell className="text-right font-mono text-sm text-green-600">{rcSym} {fmtR(a.unitProfit)}</TableCell>
                                      <TableCell className="text-right font-mono text-sm">{rcSym} {fmtR(a.totalPrice)}</TableCell>
                                      <TableCell className="text-right font-mono text-sm text-green-600">{rcSym} {fmtR(a.totalProfit)}</TableCell>
                                    </TableRow>
                                  );
                                })}
                              </TableBody>
                            </Table>
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* ===== 歷史存檔 Panel ===== */}
      {showHistory && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <History className="h-4 w-4" />
              歷史存檔
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loadingRecords ? (
              <div className="flex items-center justify-center py-8 text-muted-foreground">
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                載入中...
              </div>
            ) : records.length === 0 ? (
              <p className="text-muted-foreground text-sm py-6 text-center">尚無存檔紀錄</p>
            ) : (
              <div className="rounded-md border overflow-auto max-h-[300px]">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-[90px]">日期</TableHead>
                      <TableHead>幣值</TableHead>
                      <TableHead className="text-right">單價</TableHead>
                      <TableHead className="text-right">數量</TableHead>
                      <TableHead className="text-right">運費</TableHead>
                      <TableHead className="text-right">稅率</TableHead>
                      <TableHead>備注</TableHead>
                      <TableHead>建立者</TableHead>
                      <TableHead className="w-[120px] text-right">操作</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {records.map((record) => {
                      let itemCount = 0;
                      try { if (record.items) itemCount = JSON.parse(record.items).length; } catch {}
                      return (
                      <TableRow key={record.id}>
                        <TableCell className="text-xs whitespace-nowrap">
                          {new Date(record.createdAt).toLocaleDateString("zh-TW")}
                          {itemCount > 1 && <Badge variant="secondary" className="ml-1 text-[10px] px-1 py-0">{itemCount}項</Badge>}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="text-xs">
                            {CURRENCY_MAP[record.currency]?.label || record.currency}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right font-mono text-sm">{itemCount > 1 ? "-" : fmt(record.unitPrice)}</TableCell>
                        <TableCell className="text-right font-mono text-sm">{itemCount > 1 ? "-" : record.quantity.toLocaleString()}</TableCell>
                        <TableCell className="text-right font-mono text-sm">{itemCount > 1 ? "-" : fmt(record.shippingCost)}</TableCell>
                        <TableCell className="text-right text-sm">{itemCount > 1 ? "-" : `${record.importTaxRate}%`}</TableCell>
                        <TableCell className="max-w-[150px] truncate text-xs">{record.note || "-"}</TableCell>
                        <TableCell className="text-xs">{record.createdBy || "-"}</TableCell>
                        <TableCell>
                          <div className="flex gap-1 justify-end">
                            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => loadRecord(record)} title="載入">
                              <ArrowRightLeft className="h-3.5 w-3.5" />
                            </Button>
                            {record.shareToken && (
                              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleCopyShare(record)} title="複製連結">
                                <Link2 className="h-3.5 w-3.5" />
                              </Button>
                            )}
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 text-destructive hover:text-destructive"
                              onClick={() => setDeleteTarget(record.id)}
                              title="刪除"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* ===== 主區域：雙欄佈局（單一情境時顯示）===== */}
      {scenarios.length === 1 && (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* ===== 左欄：輸入面板 ===== */}
        <div className="lg:col-span-5 space-y-4">
          {/* 基本參數 */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <ArrowRightLeft className="h-4 w-4" />
                基本參數
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-5 gap-3">
                <div className="col-span-2 space-y-1.5">
                  <Label className="text-xs">幣值</Label>
                  <Select value={sc.currency} onValueChange={(v) => updateScenario({ currency: v })}>
                    <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {Object.entries(CURRENCY_MAP).map(([key, v]) => (
                        <SelectItem key={key} value={key}>{v.flag} {v.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="col-span-3 space-y-1.5">
                  <Label className="text-xs">產品單價 <span className="text-muted-foreground">({currencyInfo.symbol})</span></Label>
                  <Input type="number" min="0" step="0.01" placeholder="例：5.50" value={sc.unitPrice} onChange={(e) => updateScenario({ unitPrice: e.target.value })} className="h-9" />
                </div>
              </div>

              <div className="grid grid-cols-5 gap-3">
                <div className="col-span-2 space-y-1.5">
                  <Label className="text-xs">數量</Label>
                  <Input type="number" min="1" step="1" placeholder="例：1000" value={sc.quantity} onChange={(e) => updateScenario({ quantity: e.target.value })} className="h-9" />
                </div>
                <div className="col-span-3 space-y-1.5">
                  <Label className={`text-xs ${sc.fromAi && !sc.shippingCost ? "text-red-500 font-semibold" : ""}`}>
                    單個運費 {sc.fromAi && !sc.shippingCost && <span className="text-red-500 animate-pulse">(必填)</span>}
                  </Label>
                  <div className="flex gap-1.5">
                    <Input
                      type="number" min="0" step="0.01" placeholder="例：2.5"
                      value={sc.shippingCost}
                      onChange={(e) => updateScenario({ shippingCost: e.target.value })}
                      className={`h-9 flex-1 ${sc.fromAi && !sc.shippingCost ? "border-red-500 ring-1 ring-red-500/30 bg-red-50 dark:bg-red-950/20" : ""}`}
                      autoFocus={!!(sc.fromAi && !sc.shippingCost)}
                    />
                    <Select value={sc.shippingCurrency} onValueChange={(v) => updateScenario({ shippingCurrency: v })}>
                      <SelectTrigger className="w-[72px] h-9 shrink-0"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {Object.entries(CURRENCY_MAP).map(([key, v]) => (
                          <SelectItem key={key} value={key}>{v.symbol}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs">進口稅 <span className="text-muted-foreground">(%)</span></Label>
                  <Input type="number" min="0" max="100" step="0.1" value={sc.importTaxRate} onChange={(e) => updateScenario({ importTaxRate: e.target.value })} className="h-9" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">期望毛利 <span className="text-muted-foreground">(%)</span></Label>
                  <Input type="number" min="1" max="95" step="1" value={sc.targetMargin} onChange={(e) => updateScenario({ targetMargin: e.target.value })} className="h-9" />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* 額外費用 */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base flex items-center gap-2">
                  <Plus className="h-4 w-4" />
                  額外費用
                </CardTitle>
                <Button variant="outline" size="sm" onClick={addExtraItem} className="h-7 text-xs">
                  <Plus className="h-3 w-3 mr-1" />
                  新增項目
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {sc.extraItems.length === 0 ? (
                <p className="text-xs text-muted-foreground text-center py-3">
                  可新增打樣費、模具費等額外費用
                </p>
              ) : (
                <div className="space-y-2">
                  {sc.extraItems.map((item) => (
                    <div key={item.id} className="space-y-1.5 p-2 rounded-md bg-muted/50">
                      <div className="flex items-center gap-2">
                        {/* 名稱：預設選項 or 自行填寫 */}
                        <Select
                          value={EXTRA_NAME_PRESETS.includes(item.name) ? item.name : "__custom__"}
                          onValueChange={(v) => updateExtraItem(item.id, { name: v === "__custom__" ? "" : v })}
                        >
                          <SelectTrigger className="h-8 text-sm w-[100px] shrink-0">
                            <SelectValue placeholder="選擇類型" />
                          </SelectTrigger>
                          <SelectContent>
                            {EXTRA_NAME_PRESETS.map((preset) => (
                              <SelectItem key={preset} value={preset}>{preset}</SelectItem>
                            ))}
                            <SelectItem value="__custom__">自行填寫</SelectItem>
                          </SelectContent>
                        </Select>
                        {!EXTRA_NAME_PRESETS.includes(item.name) && (
                          <Input placeholder="費用名稱" value={item.name} onChange={(e) => updateExtraItem(item.id, { name: e.target.value })} className="h-8 text-sm flex-1" />
                        )}
                        {EXTRA_NAME_PRESETS.includes(item.name) && <div className="flex-1" />}
                        <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0 text-muted-foreground hover:text-destructive" onClick={() => removeExtraItem(item.id)}>
                          <Minus className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                      <div className="flex items-center gap-2">
                        {/* 幣值選擇 */}
                        <Select value={item.currency || sc.currency} onValueChange={(v) => updateExtraItem(item.id, { currency: v })}>
                          <SelectTrigger className="h-8 text-sm w-[100px] shrink-0">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {Object.entries(CURRENCY_MAP).map(([key, c]) => (
                              <SelectItem key={key} value={key}>{c.flag} {c.label}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <Input type="number" min="0" step="0.01" placeholder="金額" value={item.amount} onChange={(e) => updateExtraItem(item.id, { amount: e.target.value })} className="h-8 text-sm flex-1" />
                        <div className="flex items-center gap-1.5 shrink-0">
                          <Switch checked={item.perUnit} onCheckedChange={(v) => updateExtraItem(item.id, { perUnit: v })} />
                          <span className="text-xs text-muted-foreground whitespace-nowrap">{item.perUnit ? "×數量" : "固定"}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* 運費未填警告 */}
          {sc.fromAi && !sc.shippingCost && (
            <div className="flex items-start gap-2 p-3 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-300 dark:border-red-800 text-red-700 dark:text-red-300">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <div className="text-xs">
                <p className="font-semibold">請填寫運費</p>
                <p>AI 無法判斷運費，請手動輸入單個運費後再試算，否則成本會低估</p>
              </div>
            </div>
          )}

          {/* 試算按鈕 */}
          <Button size="lg" className="w-full" onClick={handleCalculate}>
            <Calculator className="h-4 w-4 mr-2" />
            試算
          </Button>
        </div>

        {/* ===== 右欄：結果面板 ===== */}
        <div className="lg:col-span-7 space-y-4">
          {sc.results.length === 0 ? (
            <Card>
              <CardContent className="py-16 text-center">
                <Calculator className="h-12 w-12 mx-auto text-muted-foreground/30 mb-4" />
                <p className="text-muted-foreground">填寫左側參數後按「試算」查看結果</p>
              </CardContent>
            </Card>
          ) : (
            <>
              {/* 成本摘要 */}
              <Card>
                <CardContent className="pt-5 pb-4">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="text-center p-2 rounded-md bg-muted/50">
                      <div className="text-xs text-muted-foreground mb-1">商品小計</div>
                      <div className="font-semibold text-sm">{fmtCurrency(subtotal, sc.currency)}</div>
                    </div>
                    <div className="text-center p-2 rounded-md bg-muted/50">
                      <div className="text-xs text-muted-foreground mb-1">進口稅 ({sc.importTaxRate}%)</div>
                      <div className="font-semibold text-sm">{fmtCurrency(importTaxAmt, sc.currency)}</div>
                    </div>
                    <div className="text-center p-2 rounded-md bg-muted/50">
                      <div className="text-xs text-muted-foreground mb-1">運費{sc.extraItems.length > 0 ? " + 額外" : ""}</div>
                      <div className="font-semibold text-sm">{fmtCurrency(shippingTotal + extraTotal, sc.currency)}</div>
                    </div>
                    <div className="text-center p-2 rounded-md bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50">
                      <div className="text-xs text-red-600 dark:text-red-400 mb-1">總成本</div>
                      <div className="font-bold text-sm text-red-600 dark:text-red-400">{fmtCurrency(totalCost, sc.currency)}</div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* 進口稅率滑桿 + 小數開關 */}
              <Card>
                <CardContent className="pt-5 pb-4 space-y-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <Label className="text-sm font-medium">進口稅率調整</Label>
                      <span className="text-sm font-bold tabular-nums">{sc.importTaxRate}%</span>
                    </div>
                    <Slider
                      value={[parseFloat(sc.importTaxRate) || 0]}
                      min={0}
                      max={30}
                      step={0.5}
                      onValueChange={([v]) => {
                        const newTaxRate = String(v);
                        const updatedSc = { ...sc, importTaxRate: newTaxRate };
                        const results = calcScenario(updatedSc);
                        updateScenario({ importTaxRate: newTaxRate, results });
                      }}
                      className="w-full"
                    />
                    <div className="flex justify-between text-[10px] text-muted-foreground">
                      <span>0%</span>
                      <span>5%</span>
                      <span>10%</span>
                      <span>15%</span>
                      <span>20%</span>
                      <span>25%</span>
                      <span>30%</span>
                    </div>
                  </div>
                  <Separator />
                  <div className="flex items-center justify-between">
                    <div>
                      <Label className="text-sm font-medium">單價進退位</Label>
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
                </CardContent>
              </Card>

              {/* 期望毛利率 + 單位售價 (主要結果) */}
              <Card>
                <CardContent className="pt-5 pb-4 space-y-4">
                  {(() => {
                    const target = sc.results[0];
                    if (!target) return null;
                    const adj = adjustedResult(target, sc.currency, sc.resultCurrency, convert, qty, roundMode);
                    const rcSym = CURRENCY_MAP[sc.resultCurrency]?.symbol || sc.resultCurrency;
                    const fmtR = (v: number) => roundMode !== "off" ? fmtInt(v) : fmt(v);
                    return (
                      <>
                        {/* 期望毛利率滑桿 */}
                        <div className="space-y-3">
                          <div className="flex items-center justify-between">
                            <Label className="text-sm font-medium">期望毛利率</Label>
                            <div className="flex items-center gap-2">
                              <Select value={sc.resultCurrency} onValueChange={(v) => updateScenario({ resultCurrency: v })}>
                                <SelectTrigger className="w-[100px] h-7 text-xs"><SelectValue /></SelectTrigger>
                                <SelectContent>
                                  {Object.entries(CURRENCY_MAP).map(([key, v]) => (
                                    <SelectItem key={key} value={key}>{v.flag} {v.label}</SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>
                          </div>
                          <div className="flex items-center gap-4">
                            <Slider
                              value={[target.marginRate]}
                              min={5}
                              max={95}
                              step={1}
                              onValueChange={([v]) => {
                                const updatedSc = { ...sc, targetMargin: String(v) };
                                const results = calcScenario(updatedSc);
                                updateScenario({ targetMargin: String(v), results });
                              }}
                              className="flex-1"
                            />
                            <span className="text-2xl font-bold tabular-nums w-[70px] text-right">{target.marginRate}%</span>
                          </div>
                        </div>

                        {/* 主要結果：單位售價 */}
                        <div className="grid grid-cols-2 gap-3">
                          <div className="p-4 rounded-lg bg-primary/5 border border-primary/20 text-center">
                            <div className="text-xs text-muted-foreground mb-1">單位售價{adj.isRounded ? ` (${roundMode === "ceil" ? "進位" : "退位"})` : ""}</div>
                            <div className="text-2xl font-bold text-primary tabular-nums">
                              {rcSym} {fmtR(adj.unitPrice)}
                            </div>
                          </div>
                          <div className="p-4 rounded-lg bg-green-50 dark:bg-green-950/30 border border-green-200 dark:border-green-800 text-center">
                            <div className="text-xs text-green-600 dark:text-green-400 mb-1">單位毛利 ({fmt(adj.actualMargin, 1)}%)</div>
                            <div className="text-2xl font-bold text-green-600 dark:text-green-400 tabular-nums">
                              {rcSym} {fmtR(adj.unitProfit)}
                            </div>
                          </div>
                        </div>

                        {/* 展開：總售價、總毛利 */}
                        <div className="grid grid-cols-2 gap-3 text-sm">
                          <div className="p-2 rounded-md bg-muted/50 text-center">
                            <div className="text-xs text-muted-foreground">總售價 (×{qty})</div>
                            <div className="font-semibold tabular-nums">{rcSym} {fmtR(adj.totalPrice)}</div>
                          </div>
                          <div className="p-2 rounded-md bg-muted/50 text-center">
                            <div className="text-xs text-muted-foreground">總毛利 (×{qty})</div>
                            <div className="font-semibold text-green-600 tabular-nums">{rcSym} {fmtR(adj.totalProfit)}</div>
                          </div>
                        </div>

                        <p className="text-xs text-muted-foreground">
                          * 單位成本 = <span className="font-mono">{fmtCurrency(convert(totalCost / qty, sc.currency, sc.resultCurrency), sc.resultCurrency)}</span>
                          ，售價 = 成本 ÷ (1 − 毛利率)
                          {sc.currency !== sc.resultCurrency && (
                            <span className="ml-2">（匯率：1 {currencyInfo.symbol} ≈ {fmt((rates[sc.currency] || 1) / (rates[sc.resultCurrency] || 1), 4)} {CURRENCY_MAP[sc.resultCurrency]?.symbol}）</span>
                          )}
                        </p>
                      </>
                    );
                  })()}
                </CardContent>
              </Card>

              {/* 完整毛利率表（可收攏） */}
              <Card>
                <CardHeader className="pb-0">
                  <button
                    className="flex items-center justify-between w-full text-left"
                    onClick={() => setShowAllRates(!showAllRates)}
                  >
                    <div className="flex items-center gap-2">
                      <CardTitle className="text-base">完整毛利率報價表</CardTitle>
                      <Badge variant="secondary" className="text-xs">{sc.results.length} 個毛利率</Badge>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <div className="flex items-center gap-1.5">
                        <Button variant="outline" size="sm" className="h-7 text-xs" onClick={(e) => { e.stopPropagation(); handleExportCSV(); }}>
                          <FileDown className="h-3.5 w-3.5 mr-1" />
                          CSV
                        </Button>
                        <Button size="sm" className="h-7 text-xs" onClick={(e) => { e.stopPropagation(); setSaveOpen(true); }}>
                          <Save className="h-3.5 w-3.5 mr-1" />
                          存檔
                        </Button>
                      </div>
                      {showAllRates ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
                    </div>
                  </button>
                </CardHeader>
                {showAllRates && (
                  <CardContent className="pt-3">
                    <div className="rounded-md border overflow-auto max-h-[400px]">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead className="w-[90px] sticky top-0 bg-background">毛利率</TableHead>
                            <TableHead className="text-right sticky top-0 bg-background">單位售價</TableHead>
                            <TableHead className="text-right sticky top-0 bg-background">單位毛利</TableHead>
                            <TableHead className="text-right sticky top-0 bg-background">總售價 <span className="text-xs text-muted-foreground">(×{qty})</span></TableHead>
                            <TableHead className="text-right sticky top-0 bg-background">總毛利</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {sc.results.map((r, idx) => {
                            const isTarget = idx === 0;
                            const a = adjustedResult(r, sc.currency, sc.resultCurrency, convert, qty, roundMode);
                            const rcSym = CURRENCY_MAP[sc.resultCurrency]?.symbol || sc.resultCurrency;
                            const fmtR = (v: number) => roundMode !== "off" ? fmtInt(v) : fmt(v);
                            return (
                              <TableRow
                                key={`${r.marginRate}-${idx}`}
                                className={isTarget ? "bg-yellow-50 dark:bg-yellow-950/30 font-semibold border-b-2 border-yellow-300 dark:border-yellow-700" : ""}
                              >
                                <TableCell>
                                  <Badge variant={isTarget ? "default" : a.actualMargin <= 15 ? "destructive" : a.actualMargin <= 25 ? "default" : "secondary"} className="text-xs">
                                    {isTarget ? `★ ${fmt(a.actualMargin, 1)}%` : `${fmt(a.actualMargin, 1)}%`}
                                  </Badge>
                                </TableCell>
                                <TableCell className="text-right font-mono text-sm">{rcSym} {fmtR(a.unitPrice)}</TableCell>
                                <TableCell className="text-right font-mono text-sm text-green-600">{rcSym} {fmtR(a.unitProfit)}</TableCell>
                                <TableCell className="text-right font-mono text-sm font-semibold">{rcSym} {fmtR(a.totalPrice)}</TableCell>
                                <TableCell className="text-right font-mono text-sm font-semibold text-green-600">{rcSym} {fmtR(a.totalProfit)}</TableCell>
                              </TableRow>
                            );
                          })}
                        </TableBody>
                      </Table>
                    </div>
                  </CardContent>
                )}
              </Card>

              {/* 反向試算 */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base flex items-center gap-2">
                    <ArrowUpDown className="h-4 w-4" />
                    反向試算
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-end gap-3">
                    <div className="flex-1 space-y-1.5">
                      <Label className="text-xs">輸入目標售價 <span className="text-muted-foreground">({CURRENCY_MAP[sc.resultCurrency]?.symbol})</span></Label>
                      <Input type="number" min="0" step="0.01" placeholder="輸入想要的售價" value={sc.reversePrice} onChange={(e) => updateScenario({ reversePrice: e.target.value })} className="h-9" />
                    </div>
                    {reverseResult && (
                      <div className="flex gap-4 pb-0.5">
                        <div className="text-center">
                          <div className="text-xs text-muted-foreground">毛利率</div>
                          <div className={`font-bold text-lg ${reverseResult.margin >= 0 ? "text-green-600" : "text-red-600"}`}>
                            {fmt(reverseResult.margin, 1)}%
                          </div>
                        </div>
                        <div className="text-center">
                          <div className="text-xs text-muted-foreground">單位毛利</div>
                          <div className={`font-bold text-lg ${reverseResult.unitProfit >= 0 ? "text-green-600" : "text-red-600"}`}>
                            {fmtCurrency(convert(reverseResult.unitProfit, sc.currency, sc.resultCurrency), sc.resultCurrency)}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                  {reverseResult && reverseResult.margin < 0 && (
                    <p className="text-xs text-red-500 mt-2">⚠️ 此售價低於成本，將產生虧損</p>
                  )}
                </CardContent>
              </Card>
            </>
          )}
        </div>
      </div>
      )}

      {/* ===== 情境比較 ===== */}
      {showCompare && scenarios.length >= 2 && (
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base flex items-center gap-2">
                <GitCompareArrows className="h-4 w-4" />
                情境比較
              </CardTitle>
              <Button variant="ghost" size="sm" onClick={() => setShowCompare(false)}>
                <X className="h-4 w-4" />
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {(() => {
              const withResults = scenarios.filter((s) => s.results.length > 0);
              if (withResults.length < 2) {
                return <p className="text-sm text-muted-foreground text-center py-4">至少需要 2 個有結果的情境才能比較。請在各情境分別按「試算」。</p>;
              }
              const baseRates = withResults[0].results.map((r) => r.marginRate);
              return (
                <div className="rounded-md border overflow-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-[90px]">毛利率</TableHead>
                        {withResults.map((s) => (
                          <TableHead key={s.id} className="text-center min-w-[180px]">
                            <div className="font-semibold">{s.name}</div>
                            <div className="grid grid-cols-2 gap-1 mt-1 text-xs font-normal text-muted-foreground">
                              <span>單價</span>
                              <span>毛利</span>
                            </div>
                          </TableHead>
                        ))}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {baseRates.map((rate, rIdx) => (
                        <TableRow key={rate} className={rIdx === 0 ? "bg-yellow-50 dark:bg-yellow-950/30 font-semibold" : ""}>
                          <TableCell>
                            <Badge variant={rIdx === 0 ? "default" : "secondary"} className="text-xs">
                              {rIdx === 0 ? `★ ${rate}%` : `${rate}%`}
                            </Badge>
                          </TableCell>
                          {withResults.map((s) => {
                            const r = s.results.find((x) => x.marginRate === rate) || s.results[rIdx];
                            if (!r) return <TableCell key={s.id}>-</TableCell>;
                            const sym = CURRENCY_MAP[s.resultCurrency]?.symbol || "NT$";
                            const sqty = parseInt(s.quantity) || 0;
                            const a = adjustedResult(r, s.currency, s.resultCurrency, convert, sqty, roundMode);
                            const fmtR = (v: number) => roundMode !== "off" ? fmtInt(v) : fmt(v);
                            return (
                              <TableCell key={s.id}>
                                <div className="grid grid-cols-2 gap-1 text-sm font-mono">
                                  <span className="text-right">{sym} {fmtR(a.unitPrice)}</span>
                                  <span className="text-right text-green-600">{sym} {fmtR(a.unitProfit)}</span>
                                </div>
                              </TableCell>
                            );
                          })}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              );
            })()}
          </CardContent>
        </Card>
      )}

      {/* ===== 報價單草稿 Dialog ===== */}
      <Dialog open={quoteDialogOpen} onOpenChange={setQuoteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ScrollText className="h-4 w-4" />
              存成報價單草稿
            </DialogTitle>
            <DialogDescription>
              將勾選的情境以台幣售價存入報價單系統，可後續編輯與列印
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1.5">
              <Label className="text-sm">客戶名稱 <span className="text-red-500">*</span></Label>
              <Input
                placeholder="輸入客戶名稱"
                value={quoteCustomerName}
                onChange={(e) => setQuoteCustomerName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-sm">備註</Label>
              <Textarea
                placeholder="選填，例如：報價有效期限、付款條件等"
                value={quoteNotes}
                onChange={(e) => setQuoteNotes(e.target.value)}
                rows={2}
              />
            </div>
            {/* 預覽 */}
            <div className="rounded-md border p-3 bg-muted/30 space-y-1 text-sm">
              <div className="font-medium text-xs text-muted-foreground mb-1.5">報價預覽</div>
              {scenarios.filter((s) => sumSelectedIds.has(s.id) && s.results.length > 0).map((s) => {
                const target = s.results[0];
                const sqty = parseInt(s.quantity) || 0;
                const adj = adjustedResult(target, s.currency, "TWD", convert, sqty, roundMode);
                return (
                  <div key={s.id} className="flex justify-between text-xs">
                    <span>{s.name} × {sqty}</span>
                    <span className="font-mono tabular-nums">{roundMode !== "off" ? `NT$ ${fmtInt(adj.totalPrice)}` : fmtCurrency(adj.totalPrice, "TWD")}</span>
                  </div>
                );
              })}
              <Separator className="my-1" />
              <div className="flex justify-between font-bold text-xs">
                <span>總計</span>
                <span className="font-mono tabular-nums">
                  {(() => {
                    const total = scenarios
                      .filter((s) => sumSelectedIds.has(s.id) && s.results.length > 0)
                      .reduce((sum, s) => {
                        const target = s.results[0];
                        const sqty = parseInt(s.quantity) || 0;
                        const adj = adjustedResult(target, s.currency, "TWD", convert, sqty, roundMode);
                        return sum + adj.totalPrice;
                      }, 0);
                    return roundMode !== "off" ? `NT$ ${fmtInt(total)}` : fmtCurrency(total, "TWD");
                  })()}
                </span>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setQuoteDialogOpen(false)}>取消</Button>
            <Button onClick={handleSaveAsQuote} disabled={quoteSaving}>
              {quoteSaving ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <ScrollText className="h-4 w-4 mr-1" />}
              建立報價單草稿
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ===== 存檔 Dialog ===== */}
      <Dialog open={saveOpen} onOpenChange={setSaveOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              儲存計算結果
              {scenarios.length > 1 && <Badge variant="secondary" className="text-xs">{scenarios.length} 個情境</Badge>}
            </DialogTitle>
            <DialogDescription>儲存後可隨時載入，並產生分享連結</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            {scenarios.length > 1 ? (
              <div className="space-y-2">
                {scenarios.map((s, idx) => {
                  const t = s.results[0];
                  const sqty = parseInt(s.quantity) || 0;
                  return (
                    <div key={s.id} className="p-2.5 bg-muted rounded-lg text-sm space-y-0.5">
                      <div className="flex justify-between items-center">
                        <span className="font-medium">{s.name}</span>
                        {t ? (
                          <Badge variant="outline" className="text-xs tabular-nums">{t.marginRate}%</Badge>
                        ) : (
                          <Badge variant="secondary" className="text-xs">未計算</Badge>
                        )}
                      </div>
                      <div className="flex justify-between text-xs text-muted-foreground">
                        <span>{fmtCurrency(parseFloat(s.unitPrice) || 0, s.currency)} × {sqty}</span>
                        {t && <span className="text-foreground font-medium">售 {fmtCurrency(convert(t.unitSellingPrice, s.currency, "TWD"), "TWD")}</span>}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="p-3 bg-muted rounded-lg text-sm space-y-1">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">幣值</span>
                  <span>{currencyInfo.label} ({currencyInfo.symbol})</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">單價 × 數量</span>
                  <span>{fmtCurrency(parseFloat(sc.unitPrice) || 0, sc.currency)} × {qty}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">運費 / 進口稅</span>
                  <span>{fmtCurrency(parseFloat(sc.shippingCost) || 0, sc.shippingCurrency)} / {sc.importTaxRate}%</span>
                </div>
                {sc.extraItems.length > 0 && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">額外費用 ({sc.extraItems.length} 項)</span>
                    <span>{fmtCurrency(extraTotal, sc.currency)}</span>
                  </div>
                )}
                <Separator className="my-1" />
                <div className="flex justify-between font-semibold">
                  <span>總成本</span>
                  <span className="text-red-600">{fmtCurrency(totalCost, sc.currency)}</span>
                </div>
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="note" className="text-sm">備注（選填）</Label>
              <Textarea id="note" placeholder="例：XX客戶報價、特殊包裝..." value={saveNote} onChange={(e) => setSaveNote(e.target.value)} rows={2} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSaveOpen(false)}>取消</Button>
            <Button onClick={handleSave} disabled={saving}>
              <Save className="h-4 w-4 mr-1" />
              {saving ? "儲存中..." : "確認存檔"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ===== 刪除確認 ===== */}
      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>確定要刪除此紀錄嗎？</AlertDialogTitle>
            <AlertDialogDescription>此操作無法撤銷，紀錄將被永久刪除。</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete}>確定刪除</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* ===== AI 解析報價 Dialog ===== */}
      <Dialog open={aiOpen} onOpenChange={(open) => { setAiOpen(open); if (!open) { setAiResults(null); } }}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-yellow-500" />
              AI 解析報價訊息
            </DialogTitle>
            <DialogDescription>
              貼上供應商報價訊息（LINE、微信、Email 等），AI 會自動擷取產品資訊並建立計算情境
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label className="text-sm">報價訊息</Label>
              <Textarea
                placeholder={"例如：\n40絲PVC車縫娃包\n寬10x高13x底側寬5cm\n數量:兩萬三千個\n單價5.5\n打樣200大貨退100"}
                value={aiText}
                onChange={(e) => setAiText(e.target.value)}
                rows={10}
                className="font-mono text-sm"
                disabled={aiParsing}
              />
            </div>

            {!aiResults && (
              <Button onClick={handleAiParse} disabled={aiParsing || !aiText.trim()} className="w-full">
                {aiParsing ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    AI 解析中...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4 mr-2" />
                    開始解析
                  </>
                )}
              </Button>
            )}

            {aiResults && aiResults.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Label className="text-sm font-semibold">解析結果（{aiResults.length} 個產品）</Label>
                  <Button variant="ghost" size="sm" onClick={() => setAiResults(null)} className="h-7 text-xs">
                    重新解析
                  </Button>
                </div>
                {(() => {
                  const allMissing = aiResults.reduce((sum, p) => {
                    let c = 0;
                    if (!p.unitPrice && p.unitPrice !== 0) c++;
                    if (!p.quantity && p.quantity !== 0) c++;
                    if (!p.currency) c++;
                    return sum + c;
                  }, 0);
                  return allMissing > 0 ? (
                    <div className="flex items-start gap-2 p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300">
                      <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                      <div className="text-xs">
                        <p className="font-semibold">有 {allMissing} 個欄位未能識別</p>
                        <p className="text-amber-600 dark:text-amber-400">匯入後請手動補填標示為缺漏的欄位</p>
                      </div>
                    </div>
                  ) : null;
                })()}
                <div className="space-y-2 max-h-[40vh] overflow-y-auto">
                  {aiResults.map((p, i) => {
                    const cInfo = CURRENCY_MAP[p.currency] || CURRENCY_MAP.RMB;
                    const missing: string[] = [];
                    if (!p.unitPrice && p.unitPrice !== 0) missing.push("單價");
                    if (!p.quantity && p.quantity !== 0) missing.push("數量");
                    if (!p.currency) missing.push("幣值");
                    return (
                      <div key={i} className={`p-3 rounded-lg border space-y-1.5 ${missing.length > 0 ? "bg-amber-50/50 dark:bg-amber-950/20 border-amber-300 dark:border-amber-800" : "bg-muted/30"}`}>
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-sm">{p.name || `產品 ${i + 1}`}</span>
                          <Badge variant="outline" className="text-xs">{cInfo.flag} {cInfo.label}</Badge>
                        </div>
                        {p.specs && (
                          <p className="text-xs text-muted-foreground">{p.specs}</p>
                        )}
                        <div className="flex flex-wrap gap-3 text-sm">
                          <span className={!p.unitPrice && p.unitPrice !== 0 ? "text-red-500" : ""}>
                            單價: {p.unitPrice || p.unitPrice === 0 ? <strong>{cInfo.symbol} {p.unitPrice}</strong> : <strong className="text-red-500">⚠ 未識別</strong>}
                          </span>
                          <span className={!p.quantity && p.quantity !== 0 ? "text-red-500" : ""}>
                            數量: {p.quantity || p.quantity === 0 ? <strong>{p.quantity.toLocaleString()}</strong> : <strong className="text-red-500">⚠ 未識別</strong>}
                          </span>
                        </div>
                        {missing.length > 0 && (
                          <div className="flex items-center gap-1.5 text-xs text-amber-600 dark:text-amber-400">
                            <AlertTriangle className="h-3 w-3" />
                            缺少：{missing.join("、")}，匯入後請手動補填
                          </div>
                        )}
                        {p.extraItems && p.extraItems.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {p.extraItems.map((e, j) => {
                              const eCInfo = CURRENCY_MAP[e.currency || p.currency] || CURRENCY_MAP.RMB;
                              return (
                                <Badge key={j} variant="secondary" className="text-xs">
                                  {e.name}: {eCInfo.symbol} {e.amount}
                                </Badge>
                              );
                            })}
                          </div>
                        )}
                        {p.notes && (
                          <p className="text-xs text-amber-600 dark:text-amber-400">💡 {p.notes}</p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {aiResults && aiResults.length > 0 && (
            <DialogFooter>
              <Button variant="outline" onClick={() => { setAiOpen(false); setAiResults(null); setAiText(""); }}>
                取消
              </Button>
              <Button onClick={applyAiResults}>
                <Calculator className="h-4 w-4 mr-1" />
                匯入並試算（{aiResults.length} 個情境）
              </Button>
            </DialogFooter>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

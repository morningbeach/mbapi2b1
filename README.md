# mbapi2b1 — 成本利潤計算機（獨立部署版）

> **MB Cost & Profit Calculator** — 一個可獨立部署的包裝報價成本利潤試算工具。
> 從 morningbeach ERP 系統中抽取、獨立打包，適合嵌入其他網站或作為公開工具使用。

---

## 📋 目錄

- [功能概覽](#功能概覽)
- [技術架構](#技術架構)
- [專案結構](#專案結構)
- [環境需求](#環境需求)
- [快速開始](#快速開始)
  - [方式一：本機開發](#方式一本機開發)
  - [方式二：Docker 部署](#方式二docker-部署)
- [環境變數](#環境變數)
- [資料庫](#資料庫)
  - [Schema 說明](#schema-說明)
  - [初始化與種子資料](#初始化與種子資料)
- [認證系統](#認證系統)
- [API 文件](#api-文件)
  - [認證 API](#認證-api)
  - [計算機 API](#計算機-api)
  - [匯率 API](#匯率-api)
- [頁面路由](#頁面路由)
- [計算機功能詳解](#計算機功能詳解)
  - [核心計算邏輯](#核心計算邏輯)
  - [多情境管理](#多情境管理)
  - [額外費用](#額外費用)
  - [進位模式（RoundMode）](#進位模式roundmode)
  - [反向試算](#反向試算)
  - [情境比較與加總](#情境比較與加總)
  - [匯率自動換算](#匯率自動換算)
  - [CSV 匯出](#csv-匯出)
  - [分享連結](#分享連結)
  - [AI 解析報價（可選）](#ai-解析報價可選)
- [分享頁面功能](#分享頁面功能)
- [部署指南](#部署指南)
  - [Docker 獨立部署](#docker-獨立部署)
  - [Google Cloud Run](#google-cloud-run)
  - [Vercel](#vercel)
  - [其他平台](#其他平台)
- [客製化指南](#客製化指南)
- [常見問題](#常見問題)

---

## 功能概覽

| 功能 | 說明 |
|------|------|
| 🧮 **成本試算** | 輸入產品單價、數量、運費、稅率，自動產生 18 種毛利率的報價表 |
| 💱 **多幣值支援** | 台幣 (TWD)、人民幣 (RMB)、美金 (USD)，即時匯率自動換算 |
| 📊 **多情境管理** | 最多 8 個情境同時計算，支援情境切換、比較、加總 |
| 💰 **額外費用** | 打樣費、版費、模具費等可逐項加入，支援「乘以數量」切換 |
| 🔄 **進位模式** | 原始值 / 無條件進位 / 無條件退位（僅調整單位售價，毛利率隨之浮動） |
| ↩️ **反向試算** | 輸入期望售價，反推實際毛利率 |
| 📈 **互動式毛利率滑桿** | 拖曳即時調整目標毛利率 |
| 🔗 **短網址分享** | 一鍵產生 24 小時有效的公開分享連結 (`/s/<token>`) |
| 📁 **歷史存檔** | 儲存 / 載入 / 刪除計算紀錄，支援多情境完整還原 |
| 📤 **CSV 匯出** | 將結果匯出為 CSV 檔案 |
| 🤖 **AI 解析報價**（可選） | 貼上報價訊息，AI 自動解析為多個情境 |
| 🔒 **簡易登入** | Cookie-based 認證，SHA-256 密碼雜湊 |

---

## 技術架構

```
┌─────────────────────────────────────────────┐
│                   Browser                    │
│  ┌────────────────┐  ┌────────────────────┐  │
│  │  /calculator   │  │  /s/<token>        │  │
│  │  (需登入)       │  │  (公開，24hr有效)   │  │
│  └───────┬────────┘  └────────┬───────────┘  │
└──────────┼────────────────────┼──────────────┘
           │                    │
           ▼                    ▼
┌─────────────────────────────────────────────┐
│              Next.js App Router              │
│  ┌──────────────────────────────────────┐   │
│  │          Middleware (auth)            │   │
│  │  • 公開: /login, /s/*, /api/exchange │   │
│  │  • 保護: /calculator, /api/calculator│   │
│  └──────────────────────────────────────┘   │
│  ┌─────────────┐ ┌────────┐ ┌───────────┐  │
│  │ /api/       │ │ /api/  │ │ /api/     │  │
│  │ calculator  │ │ auth   │ │ exchange  │  │
│  │ (CRUD+分享) │ │ (登入) │ │ -rate     │  │
│  └──────┬──────┘ └───┬────┘ └─────┬─────┘  │
└─────────┼────────────┼────────────┼─────────┘
          │            │            │
          ▼            ▼            ▼
┌─────────────────────────────────────────────┐
│            PostgreSQL (Prisma ORM)           │
│  • CalculatorRecord  (計算紀錄)              │
│  • User              (使用者)                │
│  • ExchangeRate      (匯率快取)              │
└─────────────────────────────────────────────┘
```

| 層級 | 技術 | 版本 |
|------|------|------|
| 框架 | Next.js (App Router) | 14.2.5 |
| 語言 | TypeScript | ^5 |
| ORM | Prisma | 5.22.0 |
| 資料庫 | PostgreSQL | 15+ |
| UI 元件 | shadcn/ui (Radix primitives) | latest |
| 樣式 | Tailwind CSS | ^3.4 |
| 圖示 | lucide-react | ^0.400.0 |

---

## 專案結構

```
mbapi2b1/
├── README.md                    # 本文件
├── package.json                 # 依賴與腳本
├── tsconfig.json                # TypeScript 設定
├── next.config.mjs              # Next.js 設定 (standalone output)
├── tailwind.config.ts           # Tailwind CSS 設定
├── postcss.config.mjs           # PostCSS 設定
├── components.json              # shadcn/ui 設定
├── middleware.ts                 # 路由認證中介層
├── .env.example                 # 環境變數範本
├── .gitignore                   # Git 忽略規則
├── Dockerfile                   # Docker 容器化建構
├── docker-compose.yml           # Docker Compose 一鍵部署
│
├── prisma/
│   ├── schema.prisma            # 資料庫 Schema（3 個 Model）
│   └── seed.js                  # 種子腳本（建立初始管理員）
│
├── app/
│   ├── globals.css              # 全域樣式 + CSS 變數
│   ├── layout.tsx               # 根 Layout (html lang="zh-TW")
│   ├── page.tsx                 # 根頁面 → 重導至 /calculator
│   │
│   ├── calculator/
│   │   ├── layout.tsx           # 計算機 Layout（頂部導覽列）
│   │   └── page.tsx             # 🔑 主要計算機頁面（~2260 行）
│   │
│   ├── login/
│   │   └── page.tsx             # 登入頁面
│   │
│   ├── s/
│   │   └── [token]/
│   │       └── page.tsx         # 公開分享頁面（互動式）
│   │
│   └── api/
│       ├── auth/
│       │   ├── login/route.ts   # POST 登入
│       │   ├── logout/route.ts  # POST 登出
│       │   └── me/route.ts      # GET 當前使用者
│       │
│       ├── calculator/
│       │   ├── route.ts         # GET 列表 / POST 儲存 / DELETE 刪除
│       │   └── share/
│       │       └── [token]/
│       │           └── route.ts # GET 公開分享資料（24hr 過期）
│       │
│       └── exchange-rate/
│           └── route.ts         # GET 即時匯率（DB 快取 1hr）
│
├── components/
│   └── ui/                      # shadcn/ui 元件（18 個）
│       ├── alert-dialog.tsx     # 確認對話框
│       ├── badge.tsx            # 標籤
│       ├── button.tsx           # 按鈕
│       ├── card.tsx             # 卡片
│       ├── checkbox.tsx         # 核取方塊
│       ├── collapsible.tsx      # 可折疊區塊
│       ├── dialog.tsx           # 對話框
│       ├── input.tsx            # 輸入框
│       ├── label.tsx            # 標籤文字
│       ├── select.tsx           # 下拉選單
│       ├── separator.tsx        # 分隔線
│       ├── slider.tsx           # 滑桿
│       ├── switch.tsx           # 開關
│       ├── table.tsx            # 表格
│       ├── tabs.tsx             # 分頁籤
│       ├── textarea.tsx         # 多行文字
│       ├── toast.tsx            # 通知
│       └── toaster.tsx          # 通知容器
│
├── hooks/
│   ├── use-mobile.tsx           # 手機偵測 Hook
│   └── use-toast.ts             # Toast 通知 Hook
│
└── lib/
    ├── auth.ts                  # 伺服器端認證工具
    ├── prisma.ts                # Prisma Client 單例
    └── utils.ts                 # cn() 工具函式
```

---

## 環境需求

| 項目 | 最低版本 | 建議版本 |
|------|---------|---------|
| Node.js | 18.0 | 20 LTS |
| npm | 9.0 | 10+ |
| PostgreSQL | 13 | 15+ |
| Docker（選用） | 20.0 | 24+ |

---

## 快速開始

### 方式一：本機開發

```bash
# 1. 進入專案目錄
cd mbapi2b1

# 2. 安裝依賴
npm install

# 3. 設定環境變數
cp .env.example .env
# 編輯 .env，填入你的 PostgreSQL 連線字串：
#   DATABASE_URL="postgresql://user:password@localhost:5432/calculator"

# 4. 初始化資料庫（建立 tables）
npx prisma db push

# 5. 建立初始管理員帳號
node prisma/seed.js
# 預設帳號：admin / 密碼：admin123
# 可透過環境變數自訂：
#   ADMIN_USERNAME=myuser ADMIN_PASSWORD=mypass node prisma/seed.js

# 6. 啟動開發伺服器
npm run dev

# 7. 開啟瀏覽器
# → http://localhost:3000
# → 使用 admin / admin123 登入
```

### 方式二：Docker 部署

```bash
# 1. 進入專案目錄
cd mbapi2b1

# 2. 設定環境變數（可選，docker-compose 已有預設值）
cp .env.example .env

# 3. 一鍵啟動（含 PostgreSQL + App）
docker compose up -d --build

# 4. 等待啟動完成後，初始化資料庫
docker compose exec app npx prisma db push
docker compose exec app node prisma/seed.js

# 5. 開啟瀏覽器
# → http://localhost:3000
```

---

## 環境變數

| 變數名稱 | 必填 | 預設值 | 說明 |
|----------|------|--------|------|
| `DATABASE_URL` | ✅ | — | PostgreSQL 連線字串。格式：`postgresql://USER:PASS@HOST:PORT/DBNAME` |
| `PORT` | ❌ | `3000` | 應用程式埠號 |
| `ADMIN_USERNAME` | ❌ | `admin` | 種子腳本建立的管理員帳號 |
| `ADMIN_PASSWORD` | ❌ | `admin123` | 種子腳本建立的管理員密碼 |
| `ADMIN_NAME` | ❌ | `管理員` | 種子腳本建立的管理員顯示名稱 |

> ⚠️ **安全提醒**：正式環境請務必修改預設密碼！

---

## 資料庫

### Schema 說明

本專案使用 3 個 Model，定義在 `prisma/schema.prisma`：

#### 1. `User`（使用者）

| 欄位 | 型別 | 說明 |
|------|------|------|
| `id` | String (cuid) | 主鍵 |
| `username` | String (unique) | 登入帳號 |
| `password` | String | SHA-256 雜湊後的密碼 |
| `name` | String | 顯示名稱 |
| `role` | String | 角色：`"ADMIN"` 或 `"USER"` |
| `createdAt` | DateTime | 建立時間 |
| `updatedAt` | DateTime | 更新時間 |

#### 2. `CalculatorRecord`（計算機紀錄）

| 欄位 | 型別 | 說明 |
|------|------|------|
| `id` | String (cuid) | 主鍵 |
| `unitPrice` | Float | 產品單價 |
| `quantity` | Int | 數量 |
| `shippingCost` | Float | 單個運費 |
| `shippingCurrency` | String | 運費幣值 (`"TWD"`, `"RMB"`, `"USD"`) |
| `importTaxRate` | Float | 進口稅率 (%) |
| `currency` | String | 成本幣值 |
| `note` | String? | 使用者備註 |
| `results` | String | JSON 字串：各毛利率計算結果陣列 |
| `extraItems` | String? | JSON 字串：額外費用項目 |
| `items` | String? | JSON 字串：多情境模式的所有情境資料 |
| `sumState` | String? | JSON 字串：加總面板狀態 (`{selectedNames, roundMode}`) |
| `shareToken` | String? (unique) | 8 碼英數分享 token |
| `createdBy` | String? | 建立者名稱 |
| `createdById` | String? | 建立者 ID |
| `createdAt` | DateTime | 建立時間 |
| `updatedAt` | DateTime | 更新時間 |

**`results` JSON 格式**：
```json
[
  {
    "marginRate": 33,
    "unitSellingPrice": 14.925,
    "unitProfit": 4.925,
    "totalSellingPrice": 14925,
    "totalProfit": 4925,
    "totalCost": 10000
  },
  ...
]
```

**`items` JSON 格式**（多情境時）：
```json
[
  {
    "name": "情境 A",
    "unitPrice": 10,
    "quantity": 1000,
    "shippingCost": 5,
    "shippingCurrency": "TWD",
    "importTaxRate": 3,
    "currency": "RMB",
    "targetMargin": 33,
    "resultCurrency": "TWD",
    "extraItems": [
      { "name": "打樣費", "amount": 500, "perUnit": false, "currency": "RMB" }
    ],
    "results": [...]
  },
  ...
]
```

**`sumState` JSON 格式**：
```json
{
  "selectedNames": ["情境 A", "情境 B"],
  "roundMode": "ceil"
}
```

#### 3. `ExchangeRate`（匯率快取）

| 欄位 | 型別 | 說明 |
|------|------|------|
| `id` | String (cuid) | 主鍵 |
| `fromCurrency` | String | 來源幣別 (e.g. `"RMB"`) |
| `toCurrency` | String | 目標幣別 (e.g. `"TWD"`) |
| `rate` | Float | 匯率值 |
| `fetchedAt` | DateTime | 取得時間 |

### 初始化與種子資料

```bash
# 建立/同步資料庫 Schema（開發用）
npx prisma db push

# 正式環境建議使用 Migration
npx prisma migrate dev --name init

# 建立初始管理員
node prisma/seed.js

# 自訂管理員帳號
ADMIN_USERNAME=boss ADMIN_PASSWORD=SecureP@ss123 ADMIN_NAME=老闆 node prisma/seed.js

# 開啟 Prisma Studio 瀏覽資料
npx prisma studio
```

---

## 認證系統

### 機制

- **方式**：Cookie-based Session
- **Cookie 名稱**：`session`
- **有效期**：7 天
- **內容**：JSON 字串 `{ id, username, name, role }`
- **密碼雜湊**：SHA-256（使用 Node.js `crypto.createHash("sha256")`）
- **Cookie 屬性**：`httpOnly`、`secure`（生產環境）、`sameSite: lax`、`path: /`

### 流程

```
使用者輸入帳密 → POST /api/auth/login
    → 查詢 DB (username)
    → SHA-256 比對密碼
    → 成功：Set-Cookie session=JSON → 302 /calculator
    → 失敗：401 帳號或密碼錯誤
```

### 中介層 (Middleware)

所有請求經過 `middleware.ts` 進行路由保護：

| 路徑模式 | 存取權限 |
|----------|---------|
| `/login` | 🔓 公開 |
| `/api/auth/login` | 🔓 公開 |
| `/s/*` | 🔓 公開（分享頁面） |
| `/api/calculator/share/*` | 🔓 公開（分享 API） |
| `/api/exchange-rate` | 🔓 公開（匯率 API） |
| `/_next/*`, `/favicon.ico` | 🔓 公開（靜態資源） |
| `/calculator` | 🔒 需登入 |
| `/api/calculator` | 🔒 需登入 |
| `/api/auth/me` | 🔒 需登入 |
| `/api/auth/logout` | 🔒 需登入 |

未登入存取保護路徑：
- API 路由 → 回傳 `401 JSON`
- 頁面路由 → 重導至 `/login?redirect=<原路徑>`

---

## API 文件

### 認證 API

#### `POST /api/auth/login`

登入並取得 session cookie。

**Request Body**：
```json
{
  "username": "admin",
  "password": "admin123"
}
```

**Response 200**：
```json
{
  "success": true,
  "user": { "id": "clx...", "username": "admin", "name": "管理員", "role": "ADMIN" }
}
```

**Response 401**：
```json
{ "error": "帳號或密碼錯誤" }
```

#### `POST /api/auth/logout`

登出（刪除 session cookie）。

**Response 200**：
```json
{ "success": true }
```

#### `GET /api/auth/me`

取得當前登入使用者資訊。

**Response 200**：
```json
{ "id": "clx...", "username": "admin", "name": "管理員", "role": "ADMIN" }
```

**Response 401**：
```json
{ "error": "未登入" }
```

---

### 計算機 API

#### `GET /api/calculator`

取得歷史存檔列表。

- **ADMIN**：看到所有紀錄
- **USER**：只看到自己的紀錄
- **排序**：建立時間倒序
- **限制**：最多 50 筆

**Response 200**：
```json
[
  {
    "id": "clx...",
    "unitPrice": 10,
    "quantity": 1000,
    "shippingCost": 5,
    "shippingCurrency": "TWD",
    "importTaxRate": 3,
    "currency": "RMB",
    "note": "測試計算",
    "results": "[{\"marginRate\":33,...}]",
    "extraItems": null,
    "items": null,
    "shareToken": "a1b2c3d4",
    "createdBy": "管理員",
    "createdAt": "2026-02-24T10:00:00.000Z"
  }
]
```

#### `POST /api/calculator`

儲存計算結果，自動產生 8 碼分享 token。

**Request Body**：
```json
{
  "unitPrice": 10,
  "quantity": 1000,
  "shippingCost": 5,
  "shippingCurrency": "TWD",
  "importTaxRate": 3,
  "currency": "RMB",
  "note": "備註文字",
  "results": "[{...}]",
  "extraItems": "[{\"name\":\"打樣費\",\"amount\":500,\"perUnit\":false}]",
  "items": "[{...多情境資料...}]",
  "sumState": "{\"selectedNames\":[\"情境 A\"],\"roundMode\":\"ceil\"}"
}
```

**Response 200**：完整的 `CalculatorRecord` 物件（含 `shareToken`）。

#### `DELETE /api/calculator?id=<record_id>`

刪除一筆存檔。

- **擁有者**或 **ADMIN** 才能刪除
- **Response 200**：`{ "success": true }`
- **Response 403**：`{ "error": "無權刪除此紀錄" }`

#### `GET /api/calculator/share/[token]`

🔓 **公開 API** — 以分享 token 取得計算紀錄。

- **24 小時過期**：超過建立時間 24hr 回傳 410
- **Response 200**：完整的 `CalculatorRecord` 物件
- **Response 404**：`{ "error": "找不到此紀錄" }`
- **Response 410**：`{ "error": "此分享連結已過期（超過 24 小時）", "expired": true }`

---

### 匯率 API

#### `GET /api/exchange-rate`

🔓 **公開 API** — 取得即時匯率。

**無參數** — 回傳 RMB→TWD：
```json
{
  "rate": 4.52,
  "fetchedAt": "2026-02-24T10:00:00.000Z",
  "cached": true
}
```

**`?all=true`** — 回傳所有幣別：
```json
{
  "rates": { "RMB": 4.52, "USD": 32.1, "TWD": 1 },
  "details": {
    "rmb": { "rate": 4.52, "fetchedAt": "...", "cached": true },
    "usd": { "rate": 32.1, "fetchedAt": "...", "cached": false }
  }
}
```

**快取策略**：
- 每小時從 `exchangerate-api.com` 取得最新匯率
- 快取存入 `ExchangeRate` table
- API 失敗時使用最後已知匯率
- 完全無資料時使用 fallback：RMB→TWD = 4.5, USD→TWD = 32

---

## 頁面路由

| 路徑 | 存取 | 元件類型 | 說明 |
|------|------|---------|------|
| `/` | 🔒 | Server | 重導至 `/calculator` |
| `/login` | 🔓 | Client | 登入表單 |
| `/calculator` | 🔒 | Client | 主要計算機頁面 |
| `/s/[token]` | 🔓 | Client | 互動式分享頁面（24hr 有效） |

---

## 計算機功能詳解

### 核心計算邏輯

計算公式：

$$
\text{總成本} = (\text{單價} \times \text{數量}) + (\text{單個運費}_{\text{換算}} \times \text{數量}) + \text{進口稅} + \text{額外費用}
$$

$$
\text{進口稅} = (\text{單價} \times \text{數量}) \times \frac{\text{稅率}}{100}
$$

$$
\text{單位成本} = \frac{\text{總成本}}{\text{數量}}
$$

$$
\text{單位售價}(\text{毛利率} M) = \frac{\text{單位成本}}{1 - \frac{M}{100}}
$$

$$
\text{單位毛利} = \text{單位售價} - \text{單位成本}
$$

**報價表產生**：以使用者指定的目標毛利率為首列，接著列出 10%~95%（每 5% 一個檔次）共 18 組毛利率的完整報價。

### 多情境管理

- 最多同時建立 **8 個情境**（情境 A ~ H）
- 每個情境獨立輸入：單價、數量、運費、稅率、幣值、額外費用
- 以 **Tabs** 切換情境
- 情境名稱可自訂
- 單一情境可刪除（至少保留 1 個）

### 額外費用

每個情境可新增多筆額外費用：

| 欄位 | 說明 |
|------|------|
| 名稱 | 費用名稱（預設選項：打樣費、版費、模具費、刀模費） |
| 金額 | 費用金額 |
| 幣值 | 可獨立選擇幣值（自動換算至情境幣值） |
| 乘以數量 | 開啟時：金額 × 數量；關閉時：僅加一次 |

### 進位模式（RoundMode）

三態切換，僅作用於「單位售價」，毛利率隨之浮動：

| 模式 | 行為 | 範例 |
|------|------|------|
| `off` | 原始計算值 | 14.925 → 14.925 |
| `ceil` | 無條件進位（Math.ceil） | 14.925 → 15 |
| `floor` | 無條件退位（Math.floor） | 14.925 → 14 |

進位/退位後，系統會重新計算 `actualMargin`（實際毛利率），與原始目標毛利率會有差異，差異以標記顯示。

### 反向試算

在結果面板中輸入「期望售價」，系統反推：

$$
\text{實際毛利率} = \frac{\text{期望售價} - \text{單位成本}}{\text{期望售價}} \times 100\%
$$

### 情境比較與加總

當有 2 個以上情境時，啟用以下功能：

**比較模式**：並排顯示所有情境的目標毛利率結果，一目了然。

**加總面板**：
- 勾選要加總的情境
- 顯示合計總售價、合計總毛利
- 自動計算加權平均毛利率
- 加總結果隨進位模式即時更新
- 儲存時自動記錄 `sumState`

### 匯率自動換算

- 頁面載入時自動取得即時匯率（RMB→TWD, USD→TWD）
- 成本與結果可使用不同幣值顯示（例：成本以 RMB 計算、結果以 TWD 顯示）
- 運費幣值可獨立設定
- 額外費用每項可獨立設定幣值
- 所有幣值間的換算自動處理

### CSV 匯出

匯出當前情境的完整計算結果為 CSV 檔案：
- 成本資訊區塊
- 額外費用區塊
- 各毛利率報價表
- UTF-8 BOM 編碼（支援 Excel 開啟）
- 檔名格式：`calculator_YYYY-MM-DD.csv`

### 分享連結

1. **儲存**計算結果後，紀錄會自動產生 8 碼英數 `shareToken`
2. 在歷史存檔清單中點擊「🔗 分享」按鈕
3. 自動複製短網址至剪貼簿：`https://your-domain.com/s/<token>`
4. 分享頁面**不需登入**，任何人都可檢視
5. 連結有效期限：**24 小時**（自儲存時起算）

### AI 解析報價（可選）

> ⚠️ 此功能需要後端 `/api/calculator/parse` 端點。獨立版預設未包含此 API，
> 但前端 UI 仍保留。如需啟用，請自行實作 AI 解析端點。

功能說明：
1. 使用者貼上供應商的報價訊息（文字格式）
2. AI 自動解析出：產品名稱、單價、數量、幣值、額外費用
3. 一鍵匯入為多個情境，自動計算

---

## 分享頁面功能

公開分享頁面 (`/s/[token]`) 提供完整的互動式報價檢視：

| 功能 | 說明 |
|------|------|
| 📊 完整報價表 | 顯示所有毛利率的計算結果 |
| 🎚️ 互動式滑桿 | 拖曳調整目標毛利率，表格即時更新 |
| 🔄 進位模式切換 | 原始 / 進位 / 退位三態切換 |
| 📋 可折疊表格 | 預設顯示目標毛利率，可展開完整表格 |
| ⏱️ 倒計時 | 顯示剩餘有效時間（24hr 倒數） |
| 📱 響應式 | 手機 / 平板 / 桌面都適配 |
| 🔒 過期處理 | 超過 24hr 顯示過期訊息 |
| 🚫 無需登入 | 公開存取，適合分享給客戶 |

---

## 部署指南

### Docker 獨立部署

最簡單的方式，一鍵包含 PostgreSQL + 應用程式：

```bash
# 啟動
docker compose up -d --build

# 初始化 DB + 管理員
docker compose exec app npx prisma db push
docker compose exec app node prisma/seed.js

# 查看日誌
docker compose logs -f app

# 停止
docker compose down

# 停止並清除資料
docker compose down -v
```

**自訂 Docker Compose**：

```yaml
# docker-compose.yml
services:
  db:
    environment:
      POSTGRES_DB: your_db_name
      POSTGRES_USER: your_user
      POSTGRES_PASSWORD: your_strong_password
    ports:
      - "5432:5432"   # 可移除，僅 app 需要連線

  app:
    ports:
      - "8080:3000"   # 對外用 8080
    environment:
      DATABASE_URL: "postgresql://your_user:your_strong_password@db:5432/your_db_name"
```

### Google Cloud Run

```bash
# 1. 建構 Docker image
docker build -t gcr.io/YOUR_PROJECT/mbapi2b1 .

# 2. 推送到 Container Registry
docker push gcr.io/YOUR_PROJECT/mbapi2b1

# 3. 部署到 Cloud Run
gcloud run deploy mbapi2b1 \
  --image gcr.io/YOUR_PROJECT/mbapi2b1 \
  --platform managed \
  --region asia-east1 \
  --allow-unauthenticated \
  --set-env-vars DATABASE_URL="postgresql://..." \
  --memory 512Mi \
  --cpu 1
```

> 💡 Cloud Run 搭配 Cloud SQL 需要設定 Cloud SQL Proxy 連線。

### Vercel

```bash
# 1. 安裝 Vercel CLI
npm i -g vercel

# 2. 部署
vercel

# 3. 設定環境變數
vercel env add DATABASE_URL
# 輸入 PostgreSQL 連線字串（建議使用 Supabase / Neon / PlanetScale）
```

> ⚠️ Vercel 部署需移除 `next.config.mjs` 中的 `output: 'standalone'`。

### 其他平台

本專案是標準的 Next.js 應用，支援任何可執行 Node.js 的平台：

| 平台 | 注意事項 |
|------|---------|
| Railway | 自動偵測 Next.js，設定 `DATABASE_URL` 即可 |
| Fly.io | 使用 Dockerfile 部署，需設定 PostgreSQL |
| AWS EC2/ECS | 使用 Docker 或直接執行 `npm start` |
| DigitalOcean App | 支援 Dockerfile 部署 |
| 自有伺服器 | `npm run build && npm start`，搭配 pm2 / systemd |

---

## 客製化指南

### 修改品牌名稱 / Logo

**應用程式標題**：
- `app/layout.tsx` → `metadata.title` 與 `metadata.description`
- `app/calculator/layout.tsx` → 導覽列中的 `<span>成本利潤計算機</span>`

**分享頁面標題**：
- `app/s/[token]/page.tsx` → 頁面頂部的標題文字

### 修改預設毛利率

在 `app/calculator/page.tsx` 中修改常數：
```typescript
const MARGIN_RATES = [10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95];
```

### 修改幣值選項

在 `app/calculator/page.tsx` 中修改：
```typescript
const CURRENCY_MAP: Record<string, { label: string; symbol: string; flag: string }> = {
  TWD: { label: "台幣", symbol: "NT$", flag: "🇹🇼" },
  RMB: { label: "人民幣", symbol: "¥", flag: "🇨🇳" },
  USD: { label: "美金", symbol: "$", flag: "🇺🇸" },
  // 新增其他幣值...
};
```

> 新增幣值時也需在 `app/api/exchange-rate/route.ts` 中加入對應的匯率取得邏輯。

### 修改分享過期時間

在 `app/api/calculator/share/[token]/route.ts` 中修改：
```typescript
const SHARE_EXPIRY_MS = 24 * 60 * 60 * 1000; // 24 小時 → 改為你想要的毫秒數
```

同步修改分享頁面的倒計時邏輯（`app/s/[token]/page.tsx`）。

### 修改額外費用預設選項

在 `app/calculator/page.tsx` 中修改：
```typescript
const EXTRA_NAME_PRESETS = ["打樣費", "版費", "模具費", "刀模費"];
```

### 修改 UI 主題色

在 `app/globals.css` 中修改 CSS 變數（HSL 格式）：
```css
:root {
  --primary: 222.2 47.4% 11.2%;      /* 主色 */
  --primary-foreground: 210 40% 98%;  /* 主色上的文字 */
  /* ... 其他顏色變數 ... */
}
```

### 新增 API 端點

1. 建立 `app/api/<route>/route.ts`
2. 使用 `getSessionUser()` 驗證身份：
```typescript
import { getSessionUser } from "@/lib/auth";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "未授權訪問" }, { status: 401 });
  // ... 你的邏輯 ...
  return NextResponse.json(data);
}
```

### 新增使用者

目前無 UI 管理使用者。可透過 Prisma Studio 或直接操作 DB：

```bash
# 開啟 Prisma Studio
npx prisma studio
# → 在瀏覽器中新增 User 紀錄
# → password 欄位需填入 SHA-256 雜湊值
```

**產生 SHA-256 密碼**：
```bash
echo -n "your_password" | shasum -a 256 | cut -d' ' -f1
```

或使用 Node.js：
```javascript
require("crypto").createHash("sha256").update("your_password").digest("hex")
```

---

## 常見問題

### Q: 啟動後出現資料庫連線錯誤？

確認：
1. PostgreSQL 正在運行
2. `DATABASE_URL` 環境變數正確
3. 資料庫已建立（`createdb calculator`）
4. 已執行 `npx prisma db push`

### Q: 登入後被導回登入頁？

確認：
1. 已執行 `node prisma/seed.js` 建立管理員帳號
2. 密碼正確（預設 `admin123`）
3. Cookie 可正常設定（不要在 HTTP 環境下使用 `secure` 設定）

### Q: 匯率顯示為預設值（4.5）？

1. 匯率 API 可能暫時無法連線（`exchangerate-api.com`）
2. 快取機制會在 1 小時後重試
3. 離線環境下將持續使用 fallback 值

### Q: Docker 啟動後無法連線資料庫？

PostgreSQL 容器可能需要幾秒鐘初始化。稍等後再執行 `prisma db push`：
```bash
# 等待 DB 就緒
sleep 5
docker compose exec app npx prisma db push
```

### Q: AI 解析報價按鈕點了沒反應 / 出現錯誤？

獨立版預設未包含 `/api/calculator/parse` 端點。此功能需要 Google Gemini 或 OpenAI API。
如需啟用，請自行實作此端點並設定對應的 API Key。

### Q: 如何在生產環境使用 HTTPS？

本應用本身不處理 SSL。建議：
- 使用反向代理（Nginx / Caddy）終止 SSL
- 在 Cloud Run / Vercel 等平台上自動處理
- 使用 Let's Encrypt 取得免費憑證

### Q: 如何備份資料？

```bash
# PostgreSQL 資料匯出
pg_dump -U calcuser -d calculator > backup.sql

# Docker 環境
docker compose exec db pg_dump -U calcuser calculator > backup.sql

# 還原
psql -U calcuser -d calculator < backup.sql
```

---

## 授權與版權

本專案由 **明日島喼有限公司 (Morningbeach)** 開發維護。
抽取為獨立部署版供內部使用與合作夥伴部署。

---

*最後更新：2026-02-24*

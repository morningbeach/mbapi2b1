"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Calculator, LogOut } from "lucide-react";

export default function CalculatorLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [userName, setUserName] = useState("");

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((data) => {
        if (data.name) setUserName(data.name);
      })
      .catch(() => {});
  }, []);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/login";
  };

  return (
    <div className="min-h-screen">
      {/* 頂部導航列 */}
      <header className="sticky top-0 z-50 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="max-w-7xl mx-auto flex items-center justify-between h-14 px-4">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-md bg-primary/10 flex items-center justify-center">
              <Calculator className="h-4 w-4 text-primary" />
            </div>
            <span className="font-semibold text-sm">成本利潤計算機</span>
          </div>
          <div className="flex items-center gap-3">
            {userName && (
              <span className="text-sm text-muted-foreground">{userName}</span>
            )}
            <Button variant="ghost" size="sm" onClick={handleLogout} className="h-8 gap-1.5">
              <LogOut className="h-3.5 w-3.5" />
              登出
            </Button>
          </div>
        </div>
      </header>

      {/* 主要內容 */}
      <main className="max-w-7xl mx-auto p-4">
        {children}
      </main>
    </div>
  );
}

'use client';

import { useCallback, useEffect, useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Legend,
  LineChart,
  Line,
  CartesianGrid,
  ReferenceLine,
} from "recharts";
import {
  LayoutDashboard,
  Receipt,
  Package,
  Calculator,
  FlaskConical,
  ShieldAlert,
  LogOut,
  FileSpreadsheet,
  Menu,
  X,
} from "lucide-react";
import {
  AlertThresholds,
  AuditLogRecord,
  BatchRecord,
  calculateBatchSummary,
  calculateBusinessPLTrajectory,
  calculatePartnerPerformance,
  ExpenseCategory,
  ExpenseRecord,
  InventoryItemRecord,
  ItemStatus,
  Partner,
  SalePaymentRecord,
  SaleRecord,
} from "@/lib/finance";
import { ParsedStockRow } from "@/lib/excelImport";
import { AuthGate } from "@/components/AuthGate";
import { MissingPriceModal } from "@/components/MissingPriceModal";
import { AlertThresholdsWidget } from "@/components/AlertThresholdsWidget";
import { PartnerSaleCard } from "@/components/PartnerSaleCard";
import { SalesLedgerView } from "@/components/SalesLedgerView";
import { StockPreviewTable } from "@/components/StockPreviewTable";
import { BatchManagerView } from "@/components/BatchManagerView";
import { CalculatorExpensesView } from "@/components/CalculatorExpensesView";
import { TestingSlotView } from "@/components/TestingSlotView";
import { DayEndModal } from "@/components/DayEndModal";

export type WorkspaceTab =
  | "overview"
  | "sales"
  | "stock"
  | "expenses"
  | "testing"
  | "security";

interface Props {
  initialTab?: WorkspaceTab;
}

export function WorkspaceShell({ initialTab = "overview" }: Props) {
  const [token, setToken] = useState<string | null>(null);
  const [activePartner, setActivePartner] = useState<Partner>("BILAL");
  const [tab, setTab] = useState<WorkspaceTab>(initialTab);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [showDayEnd, setShowDayEnd] = useState(false);

  const [storageMode, setStorageMode] = useState<"supabase" | "server-file">("server-file");
  const [batches, setBatches] = useState<BatchRecord[]>([]);
  const [items, setItems] = useState<InventoryItemRecord[]>([]);
  const [sales, setSales] = useState<SaleRecord[]>([]);
  const [payments, setPayments] = useState<SalePaymentRecord[]>([]);
  const [expenses, setExpenses] = useState<ExpenseRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const [thresholds, setThresholds] = useState<AlertThresholds>({
    lowStockThreshold: 5,
    minProfitMarginPercent: 10,
  });
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<{ type: "ok" | "err"; msg: string } | null>(null);

  function showToast(type: "ok" | "err", msg: string) {
    setToast({ type, msg });
    setTimeout(() => setToast(null), 3500);
  }

  const fetchState = useCallback(async (authToken: string) => {
    setLoading(true);
    try {
      const res = await fetch("/api/state", {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.status === 401) {
        setToken(null);
        return;
      }
      const data = await res.json();
      setStorageMode(data.storageMode ?? "server-file");
      setBatches(data.batches ?? []);
      setItems(data.items ?? []);
      setSales(data.sales ?? []);
      setPayments(data.payments ?? []);
      setExpenses(data.expenses ?? []);
      setAuditLogs(data.auditLogs ?? []);
      if (data.thresholds) setThresholds(data.thresholds);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    fetch("/api/state", {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => {
        if (res.status === 401) {
          if (!cancelled) setToken(null);
          return null;
        }
        return res.json();
      })
      .then((data) => {
        if (!data || cancelled) return;
        setStorageMode(data.storageMode ?? "server-file");
        setBatches(data.batches ?? []);
        setItems(data.items ?? []);
        setSales(data.sales ?? []);
        setPayments(data.payments ?? []);
        setExpenses(data.expenses ?? []);
        setAuditLogs(data.auditLogs ?? []);
        if (data.thresholds) setThresholds(data.thresholds);
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  async function authedFetch(url: string, options: RequestInit) {
    if (!token) throw new Error("Not authenticated");
    const res = await fetch(url, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        ...(options.headers ?? {}),
      },
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || "Operation failed");
    }
    await fetchState(token);
    return data;
  }

  if (!token) {
    return (
      <AuthGate
        onAuthenticated={(newToken, partner) => {
          setToken(newToken);
          setActivePartner(partner);
        }}
      />
    );
  }

  const ongoingBatch = batches.find((b) => b.status === "ONGOING") ?? batches[0] ?? null;
  const ongoingItems = ongoingBatch
    ? items.filter((i) => i.batchId === ongoingBatch.id)
    : items;
  const ongoingSales = ongoingBatch
    ? sales.filter((s) => s.batchId === ongoingBatch.id)
    : sales;

  const summary = ongoingBatch
    ? calculateBatchSummary(ongoingBatch.id, ongoingBatch.status, items, sales)
    : null;
  const partnerPerf = calculatePartnerPerformance(ongoingItems, ongoingSales);
  const plTrajectory = ongoingBatch
    ? calculateBusinessPLTrajectory(ongoingBatch.id, items, sales)
    : [];
  const businessOverviewBars = summary
    ? [
        { metric: "Total Stock Cost", amount: summary.totalPurchased },
        { metric: "Total Sold Yet", amount: summary.totalSoldAgreed },
        { metric: "Realized Profit", amount: summary.realizedProfit },
        { metric: "Unsold Stock", amount: summary.unsoldStockValue },
        { metric: "Cash-Flow P/L", amount: summary.cashFlowProfitLoss },
      ]
    : [];

  const navItems: Array<{
    id: WorkspaceTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    count?: number;
  }> = [
    { id: "overview", label: "Overview & Quick Sale", icon: LayoutDashboard },
    { id: "sales", label: "Saved Sales Records", icon: Receipt, count: sales.length },
    {
      id: "stock",
      label: "Shop Stock & Batches",
      icon: Package,
      count: ongoingItems.filter((i) => i.status === "AVAILABLE").length,
    },
    { id: "expenses", label: "Calculator & Expenses", icon: Calculator, count: expenses.length },
    { id: "testing", label: "Testing Slot", icon: FlaskConical },
    { id: "security", label: "Security & Audit Log", icon: ShieldAlert },
  ];

  const activeNavLabel = navItems.find((n) => n.id === tab)?.label ?? "Overview";

  async function handleRecordSale(payload: {
    itemId: string;
    soldBy: Partner;
    agreedPrice: number;
    initialPaid: number;
    customerNote?: string;
  }) {
    await authedFetch("/api/sales", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    showToast("ok", `Sale saved under ${payload.soldBy}.`);
  }

  async function handleFollowUp(saleId: string, amount: number, recordedBy: Partner, note?: string) {
    await authedFetch("/api/sales", {
      method: "POST",
      body: JSON.stringify({ type: "FOLLOW_UP_PAYMENT", saleId, amount, recordedBy, note }),
    });
    showToast("ok", `Collected Rs ${amount.toLocaleString()}.`);
  }

  async function handleEditSale(updated: {
    id: string;
    soldBy: Partner;
    agreedPrice: number;
    totalPaid: number;
    customerNote?: string;
  }) {
    await authedFetch("/api/sales", {
      method: "PATCH",
      body: JSON.stringify(updated),
    });
    showToast("ok", "Sale record updated.");
  }

  async function handleDeleteSale(saleId: string) {
    await authedFetch(`/api/sales?id=${encodeURIComponent(saleId)}`, {
      method: "DELETE",
    });
    showToast("ok", "Sale deleted and unit restored to available stock.");
  }

  async function handleFixItem(itemId: string, modelName: string, buyingPrice: number) {
    await authedFetch("/api/inventory", {
      method: "PATCH",
      body: JSON.stringify({ id: itemId, modelName, buyingPrice }),
    });
    showToast("ok", `Updated "${modelName}".`);
  }

  async function handleEditItem(updated: {
    id: string;
    modelName: string;
    buyingPrice: number;
    imei1?: string;
    imei2?: string;
    notes?: string;
    status: ItemStatus;
  }) {
    await authedFetch("/api/inventory", {
      method: "PATCH",
      body: JSON.stringify(updated),
    });
    showToast("ok", `Saved changes to "${updated.modelName}".`);
  }

  async function handleDeleteItem(itemId: string) {
    await authedFetch(`/api/inventory?id=${encodeURIComponent(itemId)}`, {
      method: "DELETE",
    });
    showToast("ok", "Stock item deleted.");
  }

  async function handleAddSingleItem(item: {
    batchId?: string;
    modelName: string;
    buyingPrice: number;
    imei1?: string;
    notes?: string;
  }) {
    await authedFetch("/api/inventory", {
      method: "POST",
      body: JSON.stringify({ batchId: item.batchId, items: [item] }),
    });
    showToast("ok", `Added "${item.modelName}" to stock.`);
  }

  async function handleAddItemsToOngoing(newItems: ParsedStockRow[], batchId?: string) {
    await authedFetch("/api/inventory", {
      method: "POST",
      body: JSON.stringify({ batchId, items: newItems }),
    });
    showToast("ok", `Imported ${newItems.length} unit(s) into active batch.`);
  }

  async function handleCreateBatch(payload: {
    batchName: string;
    oldBatchId: string | null;
    newItems: ParsedStockRow[];
  }) {
    await authedFetch("/api/batches", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    showToast("ok", `Started new batch "${payload.batchName}".`);
  }

  async function handleAddExpense(payload: {
    title: string;
    category: ExpenseCategory;
    amount: number;
    recordedBy: Partner | "SHOP";
    note?: string;
  }) {
    await authedFetch("/api/expenses", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    showToast("ok", `Expense "${payload.title}" logged.`);
  }

  async function handleEditExpense(payload: {
    id: string;
    title: string;
    category: ExpenseCategory;
    amount: number;
    recordedBy: Partner | "SHOP";
    note?: string;
  }) {
    await authedFetch("/api/expenses", {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
    showToast("ok", "Expense updated.");
  }

  async function handleDeleteExpense(id: string) {
    await authedFetch(`/api/expenses?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    showToast("ok", "Expense deleted.");
  }

  async function handleUpdateThresholds(next: AlertThresholds) {
    await authedFetch("/api/settings", {
      method: "PATCH",
      body: JSON.stringify(next),
    });
    showToast("ok", "Alert thresholds saved.");
  }

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:w-[256px] lg:flex-col lg:fixed lg:inset-y-0 border-r border-slate-200 bg-white">
        <div className="h-16 px-6 flex items-center border-b border-slate-200">
          <span className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap">
            World Mobile Exchange
          </span>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4 shrink-0" />
                  {item.label}
                </span>
                {item.count !== undefined && (
                  <span
                    className={`font-mono tabular-nums text-[11px] ${
                      active ? "text-slate-300" : "text-slate-400"
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-500">Signed in as</span>
            <span className="font-bold text-slate-900">{activePartner}</span>
          </div>
          <button
            onClick={() => setToken(null)}
            className="w-full flex items-center justify-center gap-2 rounded-lg border border-slate-200 py-2 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <LogOut className="w-3.5 h-3.5" /> Lock &amp; Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/50" onClick={() => setMobileNavOpen(false)} />
          <div className="relative w-64 bg-white h-full flex flex-col border-r border-slate-200 z-10">
            <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200">
              <span className="font-bold text-sm text-slate-900">World Mobile Exchange</span>
              <button onClick={() => setMobileNavOpen(false)} className="p-1 text-slate-500">
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      setTab(item.id);
                      setMobileNavOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-semibold ${
                      active ? "bg-slate-900 text-white" : "text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="w-4 h-4" />
                      {item.label}
                    </span>
                    {item.count !== undefined && (
                      <span className="font-mono text-[11px]">{item.count}</span>
                    )}
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-slate-200">
              <button
                onClick={() => setToken(null)}
                className="w-full flex items-center justify-center gap-2 rounded-lg border border-slate-300 py-2 text-xs font-semibold text-slate-700"
              >
                <LogOut className="w-3.5 h-3.5" /> Sign Out ({activePartner})
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-[256px] flex flex-col min-w-0">
        {/* Top Bar Contract: 3 zones */}
        <header className="h-16 bg-white border-b border-slate-200 px-6 flex items-center justify-between gap-8 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-1.5 rounded-lg border border-slate-200 text-slate-700"
            >
              <Menu className="w-4 h-4" />
            </button>
            <span className="text-sm font-semibold text-slate-900 truncate whitespace-nowrap">
              {activeNavLabel}
            </span>
          </div>

          <div className="hidden md:flex items-center gap-6 text-xs font-medium text-slate-600">
            <button onClick={() => setTab("overview")} className="hover:text-slate-900 whitespace-nowrap shrink-0">
              Overview
            </button>
            <button onClick={() => setTab("sales")} className="hover:text-slate-900 whitespace-nowrap shrink-0">
              Saved Sales
            </button>
            <button onClick={() => setTab("stock")} className="hover:text-slate-900 whitespace-nowrap shrink-0">
              Stock List
            </button>
            <button onClick={() => setTab("expenses")} className="hover:text-slate-900 whitespace-nowrap shrink-0">
              Calculator &amp; Expenses
            </button>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={() => setShowDayEnd(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" /> Day-End Closing
            </button>
          </div>
        </header>

        <main className="flex-1 p-6 max-w-[1440px] w-full mx-auto space-y-6">
          {toast && (
            <div
              className={`rounded-lg px-4 py-2.5 text-xs font-semibold border ${
                toast.type === "ok"
                  ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                  : "bg-red-50 border-red-200 text-red-800"
              }`}
            >
              {toast.msg}
            </div>
          )}

          {/* Persistent Missing Buying Price / Model Notification Banner */}
          <MissingPriceModal
            items={items}
            onFixItem={handleFixItem}
            onDeleteItem={handleDeleteItem}
          />

          {loading && items.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
              Loading World Mobile Exchange ledger...
            </div>
          ) : (
            <>
              {tab === "overview" && (
                <div className="space-y-6">
                  <AlertThresholdsWidget
                    summary={summary}
                    thresholds={thresholds}
                    onUpdateThresholds={handleUpdateThresholds}
                  />

                  {/* Live Ongoing Batch KPIs */}
                  {summary && (
                    <section className="grid grid-cols-2 lg:grid-cols-5 gap-4">
                      <KpiCard
                        label="Total Stock Price"
                        value={`Rs ${summary.totalPurchased.toLocaleString()}`}
                        sub={`${summary.totalUnits} total units`}
                      />
                      <KpiCard
                        label="Total Sale (Sold Yet)"
                        value={`Rs ${summary.totalSoldAgreed.toLocaleString()}`}
                        sub={`${summary.soldUnits} sold · Cash: Rs ${summary.totalCashReceived.toLocaleString()}`}
                      />
                      <KpiCard
                        label="Realized Profit / Loss"
                        value={`${summary.realizedProfit >= 0 ? "+" : ""}Rs ${summary.realizedProfit.toLocaleString()}`}
                        sub={`Ongoing Margin: ${summary.profitLossPercent}%`}
                        tone={summary.realizedProfit >= 0 ? "green" : "red"}
                      />
                      <KpiCard
                        label="Batch Cash-Flow P/L"
                        value={`${summary.cashFlowProfitLoss >= 0 ? "+" : ""}Rs ${summary.cashFlowProfitLoss.toLocaleString()}`}
                        sub="Sold − Full Batch Cost"
                        tone={summary.cashFlowProfitLoss >= 0 ? "green" : "red"}
                      />
                      <KpiCard
                        label="Unsold Stock / Pending"
                        value={`Rs ${summary.unsoldStockValue.toLocaleString()}`}
                        sub={`${summary.unsoldUnits} unsold · Due: Rs ${summary.totalPendingReceivable.toLocaleString()}`}
                        tone={summary.totalPendingReceivable > 0 ? "amber" : undefined}
                      />
                    </section>
                  )}

                  {/* 3 Equal Partner Quick-Sale Savers */}
                  <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {(["BILAL", "USAMA", "RANA"] as Partner[]).map((p) => (
                      <PartnerSaleCard
                        key={p}
                        partner={p}
                        availableItems={ongoingItems}
                        minMarginPercent={thresholds.minProfitMarginPercent}
                        onRecordSale={handleRecordSale}
                      />
                    ))}
                  </section>

                  {/* Saved Sales Records (Live Editable Preview) */}
                  <SalesLedgerView
                    sales={ongoingSales}
                    items={items}
                    compact
                    onRecordFollowUp={handleFollowUp}
                    onEditSale={handleEditSale}
                    onDeleteSale={handleDeleteSale}
                  />

                  {/* Current Stock Preview List (Inline Edit / Delete / Add) */}
                  <StockPreviewTable
                    items={ongoingItems}
                    sales={ongoingSales}
                    activeBatchId={ongoingBatch?.id}
                    onAddSingleItem={handleAddSingleItem}
                    onEditItem={handleEditItem}
                    onDeleteItem={handleDeleteItem}
                  />

                  {/* Business Profit/Loss & Performance Graphs */}
                  <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <div className="rounded-xl border border-slate-200 bg-white p-5">
                      <h3 className="text-sm font-bold text-slate-900 mb-1">
                        Business Profit / Loss Recovery Curve (Per-Sale)
                      </h3>
                      <p className="text-xs text-slate-500 mb-4">
                        Updates automatically on every single sale (1st sale through full batch) showing Realized Profit vs. Cash-Flow Break-Even.
                      </p>
                      <div className="h-64">
                        <ResponsiveContainer width="100%" height="100%">
                          <LineChart data={plTrajectory}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                            <XAxis dataKey="step" tick={{ fontSize: 11 }} />
                            <YAxis tick={{ fontSize: 11 }} />
                            <Tooltip />
                            <Legend />
                            <ReferenceLine y={0} stroke="#64748b" strokeDasharray="4 4" />
                            <Line
                              type="monotone"
                              dataKey="cumulativeRealizedProfit"
                              name="Realized Profit (PKR)"
                              stroke="#16a34a"
                              strokeWidth={2.5}
                            />
                            <Line
                              type="monotone"
                              dataKey="cashFlowPL"
                              name="Batch Cash-Flow P/L"
                              stroke="#dc2626"
                              strokeWidth={2}
                            />
                            <Line
                              type="monotone"
                              dataKey="cumulativeSold"
                              name="Cumulative Sales"
                              stroke="#0f172a"
                              strokeWidth={2}
                            />
                          </LineChart>
                        </ResponsiveContainer>
                      </div>
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-white p-5">
                      <h3 className="text-sm font-bold text-slate-900 mb-1">
                        Business Performance: Stock Cost vs. Total Sale vs. Profit
                      </h3>
                      <p className="text-xs text-slate-500 mb-4">
                        Instant comparison of total batch purchase cost, total sold yet, realized profit, and unsold inventory value.
                      </p>
                      <div className="h-64">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={businessOverviewBars}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                            <XAxis dataKey="metric" tick={{ fontSize: 11 }} />
                            <YAxis tick={{ fontSize: 11 }} />
                            <Tooltip />
                            <ReferenceLine y={0} stroke="#64748b" />
                            <Bar dataKey="amount" name="Amount (PKR)" fill="#0f172a" radius={[4, 4, 0, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  </section>

                  {/* Partner Performance Graphs */}
                  <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <div className="rounded-xl border border-slate-200 bg-white p-5">
                      <h3 className="text-sm font-bold text-slate-900 mb-1">
                        Partner Sales vs. Net Profit (PKR)
                      </h3>
                      <p className="text-xs text-slate-500 mb-4">
                        Comparing total sales volume and realized profit across Bilal, Usama, and Rana.
                      </p>
                      <div className="h-64">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={partnerPerf}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                            <XAxis dataKey="partner" tick={{ fontSize: 12 }} />
                            <YAxis tick={{ fontSize: 11 }} />
                            <Tooltip />
                            <Legend />
                            <Bar dataKey="totalSales" name="Total Sales" fill="#0f172a" radius={[4, 4, 0, 0]} />
                            <Bar dataKey="totalProfit" name="Total Profit" fill="#16a34a" radius={[4, 4, 0, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-white p-5">
                      <h3 className="text-sm font-bold text-slate-900 mb-1">
                        Average Profit Per Phone &amp; Pending Receivables
                      </h3>
                      <p className="text-xs text-slate-500 mb-4">
                        Average realized margin per phone sold vs. uncollected partial payments.
                      </p>
                      <div className="h-64">
                        <ResponsiveContainer width="100%" height="100%">
                          <LineChart data={partnerPerf}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                            <XAxis dataKey="partner" tick={{ fontSize: 12 }} />
                            <YAxis tick={{ fontSize: 11 }} />
                            <Tooltip />
                            <Legend />
                            <Line
                              type="monotone"
                              dataKey="avgProfitPerPhone"
                              name="Avg Profit/Phone"
                              stroke="#2563eb"
                              strokeWidth={2}
                            />
                            <Line
                              type="monotone"
                              dataKey="pendingReceivables"
                              name="Pending Receivables"
                              stroke="#d97706"
                              strokeWidth={2}
                            />
                          </LineChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  </section>
                </div>
              )}

              {tab === "sales" && (
                <SalesLedgerView
                  sales={sales}
                  items={items}
                  onRecordFollowUp={handleFollowUp}
                  onEditSale={handleEditSale}
                  onDeleteSale={handleDeleteSale}
                />
              )}

              {tab === "stock" && (
                <BatchManagerView
                  batches={batches}
                  items={items}
                  sales={sales}
                  onCreateBatch={handleCreateBatch}
                  onAddItemsToOngoing={handleAddItemsToOngoing}
                  onAddSingleItem={handleAddSingleItem}
                  onEditItem={handleEditItem}
                  onDeleteItem={handleDeleteItem}
                />
              )}

              {tab === "expenses" && (
                <CalculatorExpensesView
                  expenses={expenses}
                  stockRealizedProfit={summary?.realizedProfit ?? 0}
                  activePartner={activePartner}
                  onAddExpense={handleAddExpense}
                  onEditExpense={handleEditExpense}
                  onDeleteExpense={handleDeleteExpense}
                />
              )}

              {tab === "testing" && <TestingSlotView />}

              {tab === "security" && (
                <div className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="rounded-xl border border-slate-200 bg-white p-5">
                      <div className="text-xs text-slate-500">Active Session</div>
                      <div className="mt-1 text-lg font-bold text-slate-900">{activePartner}</div>
                      <div className="mt-1 text-xs text-slate-500">
                        Signed HMAC-SHA256 Bearer auth
                      </div>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-white p-5">
                      <div className="text-xs text-slate-500">Persistence Engine</div>
                      <div className="mt-1 text-lg font-bold text-slate-900">
                        {storageMode === "supabase" ? "Supabase PostgreSQL" : "Server Persistent Store"}
                      </div>
                      <div className="mt-1 text-xs text-slate-500">
                        {storageMode === "supabase"
                          ? "Connected via service role key"
                          : "Add Supabase env vars in .env.local to switch to cloud Postgres"}
                      </div>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-white p-5">
                      <div className="text-xs text-slate-500">Password Hashing</div>
                      <div className="mt-1 text-lg font-bold text-slate-900">Node scrypt + Salt</div>
                      <div className="mt-1 text-xs text-slate-500">
                        All API mutations verify session &amp; log activity
                      </div>
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
                    <div className="border-b border-slate-200 px-5 py-4">
                      <h2 className="text-base font-bold text-slate-900">
                        Partner Audit Trail ({auditLogs.length})
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Every sale, stock edit, price fix, expense, and deletion recorded with partner identity.
                      </p>
                    </div>
                    <div className="divide-y divide-slate-100 max-h-[500px] overflow-y-auto">
                      {auditLogs.map((log) => (
                        <div key={log.id} className="px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div className="flex items-center gap-3">
                            <span className="font-bold text-slate-900 w-16">{log.actor}</span>
                            <span className="font-mono text-[11px] text-slate-500 w-36">{log.action}</span>
                            <span className="text-slate-700">{log.details}</span>
                          </div>
                          <span className="font-mono text-[11px] text-slate-400">
                            {new Date(log.createdAt).toLocaleString()}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </main>
      </div>

      {showDayEnd && (
        <DayEndModal
          items={items}
          sales={sales}
          payments={payments}
          expenses={expenses}
          onClose={() => setShowDayEnd(false)}
        />
      )}
    </div>
  );
}

function KpiCard({
  label,
  value,
  sub,
  tone,
}: {
  label: string;
  value: string;
  sub?: string;
  tone?: "green" | "red" | "amber";
}) {
  const color =
    tone === "green"
      ? "text-emerald-700"
      : tone === "red"
      ? "text-red-700"
      : tone === "amber"
      ? "text-amber-700"
      : "text-slate-900";

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="text-xs font-medium text-slate-500">{label}</div>
      <div className={`mt-1 text-lg font-bold font-mono tabular-nums ${color}`}>{value}</div>
      {sub && <div className="mt-1 text-xs text-slate-500">{sub}</div>}
    </div>
  );
}

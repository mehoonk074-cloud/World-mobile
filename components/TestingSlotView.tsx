'use client';

import { useState } from "react";
import { RotateCcw, Plus } from "lucide-react";
import {
  calculateBatchSummary,
  InventoryItemRecord,
  SaleRecord,
  Partner,
} from "@/lib/finance";

export function TestingSlotView() {
  const [items, setItems] = useState<InventoryItemRecord[]>([
    { id: "t1", batchId: "test", modelName: "TEST PIXEL 7", buyingPrice: 40000, status: "AVAILABLE" },
    { id: "t2", batchId: "test", modelName: "TEST IPHONE 13", buyingPrice: 60000, status: "AVAILABLE" },
    { id: "t3", batchId: "test", modelName: "TEST SAMSUNG S23", buyingPrice: 65000, status: "AVAILABLE" },
  ]);
  const [sales, setSales] = useState<SaleRecord[]>([]);
  const [status, setStatus] = useState<"ONGOING" | "CLOSED">("ONGOING");

  const [modelInput, setModelInput] = useState("TEST ONEPLUS 11");
  const [buyInput, setBuyInput] = useState("25000");
  const [sellInput, setSellInput] = useState("45000");
  const [paidInput, setPaidInput] = useState("45000");
  const [partner, setPartner] = useState<Partner>("BILAL");

  const summary = calculateBatchSummary("test", status, items, sales);

  function addTestPhone(e: React.FormEvent) {
    e.preventDefault();
    const buy = parseInt(buyInput, 10);
    if (!Number.isFinite(buy) || buy <= 0) return;
    setItems((prev) => [
      ...prev,
      {
        id: `t-${Date.now()}`,
        batchId: "test",
        modelName: modelInput.trim() || `TEST PHONE #${prev.length + 1}`,
        buyingPrice: buy,
        status: "AVAILABLE",
      },
    ]);
  }

  function simulateSale(itemId: string) {
    const agreed = parseInt(sellInput, 10);
    const paid = parseInt(paidInput, 10);
    if (!Number.isFinite(agreed) || !Number.isFinite(paid) || paid < 0 || paid > agreed) return;

    setItems((prev) =>
      prev.map((i) =>
        i.id === itemId ? { ...i, status: paid === agreed ? "SOLD" : "PARTIAL_PAID" } : i
      )
    );
    setSales((prev) => [
      ...prev,
      {
        id: `s-${Date.now()}`,
        itemId,
        batchId: "test",
        soldBy: partner,
        agreedPrice: agreed,
        totalPaid: paid,
        isFullyPaid: paid === agreed,
        soldAt: new Date().toISOString(),
      },
    ]);
  }

  function resetSandbox() {
    setItems([
      { id: "t1", batchId: "test", modelName: "TEST PIXEL 7", buyingPrice: 40000, status: "AVAILABLE" },
      { id: "t2", batchId: "test", modelName: "TEST IPHONE 13", buyingPrice: 60000, status: "AVAILABLE" },
      { id: "t3", batchId: "test", modelName: "TEST SAMSUNG S23", buyingPrice: 65000, status: "AVAILABLE" },
    ]);
    setSales([]);
    setStatus("ONGOING");
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#E4DFD5] bg-white p-5">
        <div>
          <h2 className="font-display text-lg font-bold text-[#161922]">P/L Math Verification Sandbox</h2>
          <p className="text-xs text-[#6E6A61] mt-0.5">
            Isolated testing slot — verify Decimal.js integer PKR formulas without touching live shop stock.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setStatus((s) => (s === "ONGOING" ? "CLOSED" : "ONGOING"))}
            className="rounded-lg border border-[#D8D2C7] px-3.5 py-2 text-xs font-semibold text-[#3F3D38] hover:bg-[#FAF8F4]"
          >
            Batch Mode: {status}
          </button>
          <button
            onClick={resetSandbox}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B1120] border border-[#C9A24D]/45 px-3.5 py-2 text-xs font-semibold text-[#F5E7C4] hover:bg-[#141E36]"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[#E5C675]" /> Reset Sandbox
          </button>
        </div>
      </div>

      {/* Controls */}
      <div className="grid gap-6 md:grid-cols-2">
        <form onSubmit={addTestPhone} className="rounded-xl border border-[#E4DFD5] bg-white p-5 space-y-3">
          <h3 className="font-display text-base font-bold text-[#161922]">1. Add Simulated Stock</h3>
          <div className="grid grid-cols-2 gap-2.5">
            <input
              type="text"
              value={modelInput}
              onChange={(e) => setModelInput(e.target.value)}
              className="rounded-lg border border-[#D8D2C7] px-3 py-2 text-xs focus:border-[#0B1120] focus:outline-none"
              placeholder="Model name"
            />
            <input
              type="number"
              min={1}
              value={buyInput}
              onChange={(e) => setBuyInput(e.target.value)}
              className="rounded-lg border border-[#D8D2C7] px-3 py-2 text-xs font-mono focus:border-[#0B1120] focus:outline-none"
              placeholder="Buying Price"
            />
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B1120] px-4 py-2 text-xs font-semibold text-[#F5E7C4]"
          >
            <Plus className="w-3.5 h-3.5 text-[#E5C675]" /> Add Unit
          </button>
        </form>

        <div className="rounded-xl border border-[#E4DFD5] bg-white p-5 space-y-3">
          <h3 className="font-display text-base font-bold text-[#161922]">2. Sale Simulation Parameters</h3>
          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[11px] text-[#6E6A61] mb-1">Agreed Price</label>
              <input
                type="number"
                value={sellInput}
                onChange={(e) => setSellInput(e.target.value)}
                className="w-full rounded-lg border border-[#D8D2C7] px-2.5 py-2 text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#6E6A61] mb-1">Paid Now</label>
              <input
                type="number"
                value={paidInput}
                onChange={(e) => setPaidInput(e.target.value)}
                className="w-full rounded-lg border border-[#D8D2C7] px-2.5 py-2 text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#6E6A61] mb-1">Partner</label>
              <select
                value={partner}
                onChange={(e) => setPartner(e.target.value as Partner)}
                className="w-full rounded-lg border border-[#D8D2C7] px-2.5 py-2 text-xs"
              >
                <option value="BILAL">BILAL</option>
                <option value="USAMA">USAMA</option>
                <option value="RANA">RANA</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Formula Proof Breakdown */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <div className="rounded-xl border border-[#E4DFD5] bg-white p-4">
          <div className="text-xs text-[#6E6A61]">Total Purchased</div>
          <div className="mt-1 text-lg font-bold font-mono tabular-nums text-[#161922]">
            Rs {summary.totalPurchased.toLocaleString()}
          </div>
        </div>
        <div className="rounded-xl border border-[#E4DFD5] bg-white p-4">
          <div className="text-xs text-[#6E6A61]">Total Sold Agreed</div>
          <div className="mt-1 text-lg font-bold font-mono tabular-nums text-[#161922]">
            Rs {summary.totalSoldAgreed.toLocaleString()}
          </div>
        </div>
        <div className="rounded-xl border border-[#E4DFD5] bg-white p-4">
          <div className="text-xs text-[#6E6A61]">Cash-Flow P/L (1-B)</div>
          <div className={`mt-1 text-lg font-bold font-mono tabular-nums ${summary.cashFlowProfitLoss >= 0 ? "text-[#0D7A5F]" : "text-[#B91C1C]"}`}>
            Rs {summary.cashFlowProfitLoss.toLocaleString()}
          </div>
        </div>
        <div className="rounded-xl border border-[#E4DFD5] bg-white p-4">
          <div className="text-xs text-[#6E6A61]">Realized Profit</div>
          <div className="mt-1 text-lg font-bold font-mono tabular-nums text-[#0D7A5F]">
            Rs {summary.realizedProfit.toLocaleString()}
          </div>
        </div>
        <div className="rounded-xl border border-[#E4DFD5] bg-white p-4">
          <div className="text-xs text-[#6E6A61]">{status === "ONGOING" ? "Ongoing Margin %" : "Closed Final %"}</div>
          <div className="mt-1 text-lg font-bold font-mono tabular-nums text-[#161922]">
            {summary.profitLossPercent}%
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-[#E4DFD5] bg-white overflow-hidden">
        <div className="border-b border-[#E4DFD5] px-5 py-3 font-display text-base font-bold text-[#161922]">
          Simulated Units
        </div>
        <div className="divide-y divide-[#F0ECE4]">
          {items.map((item) => (
            <div key={item.id} className="flex items-center justify-between px-5 py-3 text-xs">
              <div>
                <span className="font-semibold text-[#161922]">{item.modelName}</span>
                <span className="ml-3 font-mono text-[#57534E]">
                  Buy: Rs {item.buyingPrice.toLocaleString()}
                </span>
                <span className="ml-3 text-[#6E6A61]">· {item.status}</span>
              </div>
              {item.status === "AVAILABLE" && (
                <button
                  onClick={() => simulateSale(item.id)}
                  className="rounded-lg bg-[#0B1120] px-3 py-1.5 font-semibold text-[#F5E7C4] hover:bg-[#141E36]"
                >
                  Simulate Sale
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

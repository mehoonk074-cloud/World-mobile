'use client';

import { useState } from "react";
import { SlidersHorizontal } from "lucide-react";
import { BatchSummary, AlertThresholds } from "@/lib/finance";

interface Props {
  summary: BatchSummary | null;
  thresholds: AlertThresholds;
  onUpdateThresholds: (t: AlertThresholds) => Promise<void>;
}

export function AlertThresholdsWidget({ summary, thresholds, onUpdateThresholds }: Props) {
  const [isOpen, setIsOpen] = useState(false);
  const [lowStock, setLowStock] = useState(String(thresholds.lowStockThreshold));
  const [minMargin, setMinMargin] = useState(String(thresholds.minProfitMarginPercent));

  if (!summary) return null;

  const isLowStock = summary.unsoldUnits <= thresholds.lowStockThreshold;
  const isLowMargin = summary.soldUnits > 0 && summary.profitLossPercent < thresholds.minProfitMarginPercent;

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const ls = parseInt(lowStock, 10);
    const mm = parseFloat(minMargin);
    if (Number.isFinite(ls) && Number.isFinite(mm)) {
      await onUpdateThresholds({ lowStockThreshold: ls, minProfitMarginPercent: mm });
      setIsOpen(false);
    }
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-4 text-xs">
        <span className="font-semibold text-slate-700">Threshold Monitors</span>
        <span className="text-slate-300">|</span>
        <span className={`font-semibold ${isLowStock ? "text-red-700" : "text-emerald-700"}`}>
          {isLowStock
            ? `Low Stock Alert: ${summary.unsoldUnits} unsold (limit ${thresholds.lowStockThreshold})`
            : `Stock Healthy: ${summary.unsoldUnits} unsold`}
        </span>
        <span className="text-slate-300">·</span>
        <span className={`font-semibold ${isLowMargin ? "text-amber-700" : "text-emerald-700"}`}>
          {isLowMargin
            ? `Margin Below Target: ${summary.profitLossPercent}% (min ${thresholds.minProfitMarginPercent}%)`
            : `Margin On Target: ${summary.profitLossPercent}%`}
        </span>
      </div>

      <button
        onClick={() => {
          setLowStock(String(thresholds.lowStockThreshold));
          setMinMargin(String(thresholds.minProfitMarginPercent));
          setIsOpen(true);
        }}
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
      >
        <SlidersHorizontal className="w-3.5 h-3.5" /> Configure Alerts
      </button>

      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form onSubmit={handleSave} className="w-full max-w-sm space-y-4 rounded-xl bg-white p-6 border border-slate-200 shadow-xl">
            <h3 className="text-base font-bold text-slate-900">Custom Alert Thresholds</h3>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Warn When Unsold Stock Drops To Or Below
              </label>
              <input
                type="number"
                min={0}
                value={lowStock}
                onChange={(e) => setLowStock(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Minimum Target Profit Margin %
              </label>
              <input
                type="number"
                step="0.1"
                value={minMargin}
                onChange={(e) => setMinMargin(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                required
              />
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white"
              >
                Save Thresholds
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

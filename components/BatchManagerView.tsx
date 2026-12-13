'use client';

import { useState } from "react";
import { Upload, AlertTriangle, Trash2, Layers } from "lucide-react";
import {
  BatchRecord,
  calculateBatchSummary,
  InventoryItemRecord,
  ItemStatus,
  SaleRecord,
} from "@/lib/finance";
import { ParsedStockRow, parseStockWorkbookDetailed } from "@/lib/excelImport";
import { StockPreviewTable } from "@/components/StockPreviewTable";

interface Props {
  batches: BatchRecord[];
  items: InventoryItemRecord[];
  sales: SaleRecord[];
  onCreateBatch: (payload: {
    batchName: string;
    oldBatchId: string | null;
    newItems: ParsedStockRow[];
  }) => Promise<void>;
  onAddItemsToOngoing: (newItems: ParsedStockRow[], batchId?: string) => Promise<void>;
  onAddSingleItem: (item: {
    batchId?: string;
    modelName: string;
    buyingPrice: number;
    imei1?: string;
    notes?: string;
  }) => Promise<void>;
  onEditItem: (updated: {
    id: string;
    modelName: string;
    buyingPrice: number;
    imei1?: string;
    imei2?: string;
    notes?: string;
    status: ItemStatus;
  }) => Promise<void>;
  onDeleteItem: (itemId: string) => Promise<void>;
}

export function BatchManagerView({
  batches,
  items,
  sales,
  onCreateBatch,
  onAddItemsToOngoing,
  onAddSingleItem,
  onEditItem,
  onDeleteItem,
}: Props) {
  const [batchName, setBatchName] = useState("");
  const [previewRows, setPreviewRows] = useState<ParsedStockRow[]>([]);
  const [fileName, setFileName] = useState("");
  const [rolloverWarning, setRolloverWarning] = useState<{
    unsoldCount: number;
    batchId: string;
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const ongoingBatch = batches.find((b) => b.status === "ONGOING") ?? null;

  const batchRows = batches.map((b) => ({
    batch: b,
    summary: calculateBatchSummary(b.id, b.status, items, sales),
  }));

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    const buf = await file.arrayBuffer();
    const parsed = parseStockWorkbookDetailed(buf);
    setPreviewRows(parsed.items);
  }

  function updatePreviewRow(idx: number, patch: Partial<ParsedStockRow>) {
    setPreviewRows((prev) =>
      prev.map((r, i) => {
        if (i !== idx) return r;
        const next = { ...r, ...patch };
        next.hasMissingPrice = next.buyingPrice <= 0;
        next.hasMissingModel = !next.modelName.trim() || next.modelName.startsWith("UNIDENTIFIED MODEL");
        return next;
      })
    );
  }

  function removePreviewRow(idx: number) {
    setPreviewRows((prev) => prev.filter((_, i) => i !== idx));
  }

  function triggerStartNewBatch() {
    if (ongoingBatch) {
      const ongoingSummary = calculateBatchSummary(ongoingBatch.id, "ONGOING", items, sales);
      if (ongoingSummary.unsoldUnits > 0) {
        setRolloverWarning({
          unsoldCount: ongoingSummary.unsoldUnits,
          batchId: ongoingBatch.id,
        });
        return;
      }
      confirmCreateBatch(ongoingBatch.id);
      return;
    }
    confirmCreateBatch(null);
  }

  async function confirmCreateBatch(oldBatchId: string | null) {
    setSubmitting(true);
    try {
      await onCreateBatch({
        batchName: batchName.trim() || `Stock Lot ${new Date().toLocaleDateString()}`,
        oldBatchId,
        newItems: previewRows,
      });
      setRolloverWarning(null);
      setBatchName("");
      setPreviewRows([]);
      setFileName("");
    } finally {
      setSubmitting(false);
    }
  }

  async function appendToOngoing() {
    if (previewRows.length === 0) return;
    setSubmitting(true);
    try {
      await onAddItemsToOngoing(previewRows, ongoingBatch?.id);
      setPreviewRows([]);
      setFileName("");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Upload & Preview Panel */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Upload Stock Sheet or Start New Purchase Batch
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Upload Excel (.xlsx/.xls) or CSV to inspect every phone and buying price in the preview list before saving.
            </p>
          </div>
          {ongoingBatch && (
            <span className="text-xs text-slate-600 font-medium">
              Active Batch: <strong className="text-slate-900">{ongoingBatch.name}</strong>
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <input
            type="text"
            value={batchName}
            onChange={(e) => setBatchName(e.target.value)}
            placeholder="New Batch Name (e.g. Dec Lot 3)"
            className="rounded-lg border border-slate-300 px-3.5 py-2 text-sm min-w-[230px] focus:border-slate-900 focus:outline-none"
          />

          <label className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer">
            <Upload className="w-4 h-4" />
            {fileName ? fileName : "Choose CSV / Excel File"}
            <input
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleFileChange}
              className="sr-only"
            />
          </label>

          {previewRows.length > 0 && ongoingBatch && (
            <button
              onClick={appendToOngoing}
              disabled={submitting}
              className="rounded-lg border border-slate-900 px-4 py-2 text-xs font-semibold text-slate-900 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
            >
              Append {previewRows.length} Units to Current Batch
            </button>
          )}

          <button
            onClick={triggerStartNewBatch}
            disabled={submitting}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap"
          >
            <Layers className="w-3.5 h-3.5" />
            {previewRows.length > 0
              ? `Start New Batch (${previewRows.length} units)`
              : "Start New Batch"}
          </button>
        </div>

        {/* Interactive Stock Import Preview List */}
        {previewRows.length > 0 && (
          <div className="rounded-lg border border-slate-200 overflow-hidden">
            <div className="bg-slate-50 px-4 py-2.5 border-b border-slate-200 flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800">
                Import Preview List ({previewRows.length} parsed units)
              </span>
              <button
                onClick={() => {
                  setPreviewRows([]);
                  setFileName("");
                }}
                className="text-xs text-slate-500 hover:text-slate-900 font-medium"
              >
                Clear Preview
              </button>
            </div>
            <div className="max-h-72 overflow-y-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-white border-b border-slate-200 text-slate-500 sticky top-0">
                  <tr>
                    <th className="py-2 px-3">Model Name</th>
                    <th className="py-2 px-3">Buying Price (PKR)</th>
                    <th className="py-2 px-3">Notes / IMEI</th>
                    <th className="py-2 px-3 text-right">Remove</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {previewRows.map((row, idx) => (
                    <tr
                      key={idx}
                      className={
                        row.hasMissingPrice || row.hasMissingModel ? "bg-red-50/70" : ""
                      }
                    >
                      <td className="py-1.5 px-3">
                        <input
                          type="text"
                          value={row.modelName}
                          onChange={(e) =>
                            updatePreviewRow(idx, { modelName: e.target.value })
                          }
                          className="w-full rounded border border-slate-200 px-2 py-1 text-xs font-semibold"
                        />
                      </td>
                      <td className="py-1.5 px-3">
                        <input
                          type="number"
                          min={0}
                          value={row.buyingPrice}
                          onChange={(e) =>
                            updatePreviewRow(idx, {
                              buyingPrice: parseInt(e.target.value || "0", 10),
                            })
                          }
                          className={`w-32 rounded border px-2 py-1 text-xs font-mono tabular-nums ${
                            row.hasMissingPrice
                              ? "border-red-400 bg-white text-red-700"
                              : "border-slate-200"
                          }`}
                        />
                      </td>
                      <td className="py-1.5 px-3 text-slate-500">
                        {row.notes || row.imei1 || "—"}
                      </td>
                      <td className="py-1.5 px-3 text-right">
                        <button
                          onClick={() => removePreviewRow(idx)}
                          className="text-slate-400 hover:text-red-700 p-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* Old & Ongoing Batches History Table */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="text-base font-bold text-slate-900">
            Purchase Batches (Ongoing &amp; Closed History)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Ongoing batches show realized margin %; closed batches show final batch return %.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
              <tr>
                <th className="py-2.5 px-4">Batch Name</th>
                <th className="py-2.5 px-3">State</th>
                <th className="py-2.5 px-3 text-right">Sold / Total</th>
                <th className="py-2.5 px-3 text-right">Total Purchased</th>
                <th className="py-2.5 px-3 text-right">Total Sold</th>
                <th className="py-2.5 px-3 text-right">Realized Profit</th>
                <th className="py-2.5 px-3 text-right">Cash-Flow P/L</th>
                <th className="py-2.5 px-4 text-right">P/L %</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {batchRows.map(({ batch, summary }) => (
                <tr key={batch.id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4 font-semibold text-slate-900">{batch.name}</td>
                  <td className="py-3 px-3">
                    <span
                      className={`font-semibold ${
                        batch.status === "ONGOING" ? "text-blue-700" : "text-slate-500"
                      }`}
                    >
                      {batch.status === "ONGOING" ? "Ongoing" : "Closed"}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums">
                    {summary.soldUnits} / {summary.totalUnits} ({summary.unsoldUnits} left)
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums">
                    Rs {summary.totalPurchased.toLocaleString()}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums">
                    Rs {summary.totalSoldAgreed.toLocaleString()}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-emerald-700 font-semibold">
                    Rs {summary.realizedProfit.toLocaleString()}
                  </td>
                  <td
                    className={`py-3 px-3 text-right font-mono tabular-nums font-semibold ${
                      summary.cashFlowProfitLoss >= 0 ? "text-emerald-700" : "text-red-600"
                    }`}
                  >
                    {summary.cashFlowProfitLoss >= 0 ? "+" : ""}Rs{" "}
                    {summary.cashFlowProfitLoss.toLocaleString()}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-slate-900">
                    {summary.profitLossPercent}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Full Editable Stock Table */}
      <StockPreviewTable
        items={items}
        sales={sales}
        activeBatchId={ongoingBatch?.id}
        onAddSingleItem={onAddSingleItem}
        onEditItem={onEditItem}
        onDeleteItem={onDeleteItem}
      />

      {/* Rollover Unsold Stock Warning Modal */}
      {rolloverWarning && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 border border-slate-200 shadow-xl space-y-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Old Stock Still Has {rolloverWarning.unsoldCount} Unsold Units
                </h3>
                <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                  Your current ongoing batch still has{" "}
                  <strong>{rolloverWarning.unsoldCount} unsold phones</strong>. If you proceed, the old batch will close with its realized numbers and all{" "}
                  <strong>{rolloverWarning.unsoldCount} unsold phones</strong> (with their exact buying prices) will carry forward into the new batch slot.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                onClick={() => setRolloverWarning(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                onClick={() => confirmCreateBatch(rolloverWarning.batchId)}
                disabled={submitting}
                className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                {submitting ? "Rolling Over..." : "Yes, Carry Over & Start New"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

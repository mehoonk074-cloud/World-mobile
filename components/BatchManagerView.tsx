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
      <section className="rounded-xl border border-[#E4DFD5] bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-bold text-[#161922]">
              Upload Stock Sheet or Start New Purchase Batch
            </h2>
            <p className="text-xs text-[#6E6A61] mt-0.5">
              Upload Excel (.xlsx/.xls) or CSV to inspect every phone and buying price in the preview list before saving.
            </p>
          </div>
          {ongoingBatch && (
            <span className="text-xs text-[#57534E] font-medium">
              Active Batch: <strong className="text-[#161922]">{ongoingBatch.name}</strong>
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <input
            type="text"
            value={batchName}
            onChange={(e) => setBatchName(e.target.value)}
            placeholder="New Batch Name (e.g. Dec Lot 3)"
            className="rounded-lg border border-[#D8D2C7] px-3.5 py-2 text-sm min-w-[230px] focus:border-[#0B1120] focus:outline-none"
          />

          <label className="inline-flex items-center gap-2 rounded-lg border border-[#D8D2C7] bg-[#FAF8F4] px-3.5 py-2 text-xs font-semibold text-[#3F3D38] hover:bg-[#EFEBE3] cursor-pointer">
            <Upload className="w-4 h-4 text-[#9A7420]" />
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
              className="rounded-lg border border-[#0B1120] px-4 py-2 text-xs font-semibold text-[#161922] hover:bg-[#FAF8F4] disabled:opacity-50 whitespace-nowrap"
            >
              Append {previewRows.length} Units to Current Batch
            </button>
          )}

          <button
            onClick={triggerStartNewBatch}
            disabled={submitting}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B1120] border border-[#C9A24D]/45 px-4 py-2 text-xs font-semibold text-[#F5E7C4] hover:bg-[#141E36] disabled:opacity-50 whitespace-nowrap"
          >
            <Layers className="w-3.5 h-3.5 text-[#E5C675]" />
            {previewRows.length > 0
              ? `Start New Batch (${previewRows.length} units)`
              : "Start New Batch"}
          </button>
        </div>

        {/* Interactive Stock Import Preview List */}
        {previewRows.length > 0 && (
          <div className="rounded-lg border border-[#E4DFD5] overflow-hidden">
            <div className="bg-[#FAF8F4] px-4 py-2.5 border-b border-[#E4DFD5] flex items-center justify-between">
              <span className="text-xs font-bold text-[#161922]">
                Import Preview List ({previewRows.length} parsed units)
              </span>
              <button
                onClick={() => {
                  setPreviewRows([]);
                  setFileName("");
                }}
                className="text-xs text-[#6E6A61] hover:text-[#161922] font-medium"
              >
                Clear Preview
              </button>
            </div>
            <div className="max-h-72 overflow-y-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-white border-b border-[#E4DFD5] text-[#6E6A61] sticky top-0">
                  <tr>
                    <th className="py-2 px-3">Model Name</th>
                    <th className="py-2 px-3">Buying Price (PKR)</th>
                    <th className="py-2 px-3">Notes / IMEI</th>
                    <th className="py-2 px-3 text-right">Remove</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0ECE4]">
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
                          className="w-full rounded border border-[#D8D2C7] px-2 py-1 text-xs font-semibold"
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
                              ? "border-red-400 bg-white text-[#B91C1C]"
                              : "border-[#D8D2C7]"
                          }`}
                        />
                      </td>
                      <td className="py-1.5 px-3 text-[#6E6A61]">
                        {row.notes || row.imei1 || "—"}
                      </td>
                      <td className="py-1.5 px-3 text-right">
                        <button
                          onClick={() => removePreviewRow(idx)}
                          className="text-[#8A857C] hover:text-[#B91C1C] p-1"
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
      <section className="rounded-xl border border-[#E4DFD5] bg-white overflow-hidden">
        <div className="border-b border-[#E4DFD5] px-5 py-4">
          <h2 className="font-display text-lg font-bold text-[#161922]">
            Purchase Batches (Ongoing &amp; Closed History)
          </h2>
          <p className="text-xs text-[#6E6A61] mt-0.5">
            Ongoing batches show realized margin %; closed batches show final batch return %.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#FAF8F4] border-b border-[#E4DFD5] text-[#57534E] font-semibold">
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
            <tbody className="divide-y divide-[#F0ECE4]">
              {batchRows.map(({ batch, summary }) => (
                <tr key={batch.id} className="hover:bg-[#FAF8F4]">
                  <td className="py-3 px-4 font-semibold text-[#161922]">{batch.name}</td>
                  <td className="py-3 px-3">
                    <span
                      className={`font-semibold ${
                        batch.status === "ONGOING" ? "text-[#9A7420]" : "text-[#6E6A61]"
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
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-[#0D7A5F] font-semibold">
                    Rs {summary.realizedProfit.toLocaleString()}
                  </td>
                  <td
                    className={`py-3 px-3 text-right font-mono tabular-nums font-semibold ${
                      summary.cashFlowProfitLoss >= 0 ? "text-[#0D7A5F]" : "text-[#B91C1C]"
                    }`}
                  >
                    {summary.cashFlowProfitLoss >= 0 ? "+" : ""}Rs{" "}
                    {summary.cashFlowProfitLoss.toLocaleString()}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-[#161922]">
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 border border-[#E4DFD5] shadow-xl space-y-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-[#B45309] shrink-0 mt-0.5" />
              <div>
                <h3 className="font-display text-lg font-bold text-[#161922]">
                  Old Stock Still Has {rolloverWarning.unsoldCount} Unsold Units
                </h3>
                <p className="mt-1.5 text-xs text-[#57534E] leading-relaxed">
                  Your current ongoing batch still has{" "}
                  <strong>{rolloverWarning.unsoldCount} unsold phones</strong>. If you proceed, the old batch will close with its realized numbers and all{" "}
                  <strong>{rolloverWarning.unsoldCount} unsold phones</strong> (with their exact buying prices) will carry forward into the new batch slot.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-[#EFEBE3]">
              <button
                onClick={() => setRolloverWarning(null)}
                className="rounded-lg border border-[#D8D2C7] px-4 py-2 text-xs font-semibold text-[#3F3D38] hover:bg-[#FAF8F4]"
              >
                Cancel
              </button>
              <button
                onClick={() => confirmCreateBatch(rolloverWarning.batchId)}
                disabled={submitting}
                className="rounded-lg bg-[#0B1120] px-4 py-2 text-xs font-semibold text-[#F5E7C4] hover:bg-[#141E36] disabled:opacity-50"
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

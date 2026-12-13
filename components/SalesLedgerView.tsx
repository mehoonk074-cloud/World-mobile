'use client';

import { useState } from "react";
import { Pencil, Trash2, Banknote, Search } from "lucide-react";
import { InventoryItemRecord, Partner, SaleRecord } from "@/lib/finance";
import { EditSaleModal } from "@/components/EditSaleModal";

interface Props {
  sales: SaleRecord[];
  items: InventoryItemRecord[];
  compact?: boolean;
  onRecordFollowUp: (saleId: string, amount: number, recordedBy: Partner, note?: string) => Promise<void>;
  onEditSale: (updated: {
    id: string;
    soldBy: Partner;
    agreedPrice: number;
    totalPaid: number;
    customerNote?: string;
  }) => Promise<void>;
  onDeleteSale: (saleId: string) => Promise<void>;
}

type FilterTab = "ALL" | Partner | "PARTIAL";

export function SalesLedgerView({
  sales,
  items,
  compact = false,
  onRecordFollowUp,
  onEditSale,
  onDeleteSale,
}: Props) {
  const [filter, setFilter] = useState<FilterTab>("ALL");
  const [search, setSearch] = useState("");
  const [payingSale, setPayingSale] = useState<SaleRecord | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [payBy, setPayBy] = useState<Partner>("BILAL");
  const [payNote, setPayNote] = useState("");
  const [editingSale, setEditingSale] = useState<SaleRecord | null>(null);
  const [deletingSale, setDeletingSale] = useState<SaleRecord | null>(null);

  const itemMap = new Map(items.map((i) => [i.id, i]));

  const filtered = sales.filter((s) => {
    if (filter === "PARTIAL" && s.isFullyPaid) return false;
    if ((filter === "BILAL" || filter === "USAMA" || filter === "RANA") && s.soldBy !== filter) {
      return false;
    }
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const item = itemMap.get(s.itemId);
      const hitModel = item?.modelName.toLowerCase().includes(q);
      const hitNote = s.customerNote?.toLowerCase().includes(q);
      const hitImei = item?.imei1?.toLowerCase().includes(q);
      if (!hitModel && !hitNote && !hitImei) return false;
    }
    return true;
  });

  const rows = compact ? filtered.slice(0, 10) : filtered;

  async function submitFollowUp(e: React.FormEvent) {
    e.preventDefault();
    if (!payingSale) return;
    const amt = parseInt(payAmount, 10);
    const rem = payingSale.agreedPrice - payingSale.totalPaid;
    if (!Number.isFinite(amt) || amt <= 0 || amt > rem) return;
    await onRecordFollowUp(payingSale.id, amt, payBy, payNote.trim() || undefined);
    setPayingSale(null);
    setPayAmount("");
    setPayNote("");
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 px-5 py-4">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            Saved Sales Records ({filtered.length})
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Every saved sale across Bilal, Usama, and Rana — collect balances, edit prices, or delete to restore phone to stock.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search model or buyer..."
              className="rounded-lg border border-slate-300 pl-8 pr-3 py-1.5 text-xs focus:border-slate-900 focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(["ALL", "BILAL", "USAMA", "RANA", "PARTIAL"] as FilterTab[]).map((tab) => (
              <button
                key={tab}
                onClick={() => setFilter(tab)}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  filter === tab
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {tab === "ALL" ? "All" : tab === "PARTIAL" ? "Partial Only" : tab}
              </button>
            ))}
          </div>
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="p-8 text-center text-sm text-slate-500">
          No saved sale records match this filter.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
              <tr>
                <th className="py-2.5 px-4">Model &amp; Buyer Note</th>
                <th className="py-2.5 px-3">Sold By</th>
                <th className="py-2.5 px-3 text-right">Buy Cost</th>
                <th className="py-2.5 px-3 text-right">Sold Price</th>
                <th className="py-2.5 px-3 text-right">Paid</th>
                <th className="py-2.5 px-3 text-right">Pending</th>
                <th className="py-2.5 px-3 text-right">Net Profit</th>
                <th className="py-2.5 px-3">Payment Status</th>
                <th className="py-2.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((s) => {
                const item = itemMap.get(s.itemId);
                const buy = item?.buyingPrice ?? 0;
                const profit = s.agreedPrice - buy;
                const remaining = s.agreedPrice - s.totalPaid;
                return (
                  <tr key={s.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4">
                      <div className="font-semibold text-slate-900">
                        {item?.modelName ?? "Deleted Unit"}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {s.customerNote || "Walk-in customer"} · {new Date(s.soldAt).toLocaleDateString()}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-slate-800">{s.soldBy}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                      Rs {buy.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                      Rs {s.agreedPrice.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-700">
                      Rs {s.totalPaid.toLocaleString()}
                    </td>
                    <td className={`py-2.5 px-3 text-right font-mono tabular-nums font-semibold ${remaining > 0 ? "text-amber-700" : "text-slate-400"}`}>
                      Rs {remaining.toLocaleString()}
                    </td>
                    <td className={`py-2.5 px-3 text-right font-mono tabular-nums font-semibold ${profit >= 0 ? "text-emerald-700" : "text-red-600"}`}>
                      {profit >= 0 ? "+" : ""}Rs {profit.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className={`font-semibold ${s.isFullyPaid ? "text-emerald-700" : "text-amber-700"}`}>
                        {s.isFullyPaid ? "Fully Paid" : "Partial Paid"}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap space-x-2">
                      {!s.isFullyPaid && (
                        <button
                          onClick={() => {
                            setPayingSale(s);
                            setPayAmount(String(remaining));
                            setPayBy(s.soldBy);
                          }}
                          className="inline-flex items-center gap-1 rounded border border-amber-300 bg-amber-50 px-2 py-1 text-[11px] font-semibold text-amber-800 hover:bg-amber-100"
                        >
                          <Banknote className="w-3 h-3" /> Collect
                        </button>
                      )}
                      <button
                        onClick={() => setEditingSale(s)}
                        className="inline-flex items-center gap-1 rounded border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        <Pencil className="w-3 h-3" /> Edit
                      </button>
                      <button
                        onClick={() => setDeletingSale(s)}
                        className="inline-flex items-center gap-1 rounded border border-red-200 px-2 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-50"
                      >
                        <Trash2 className="w-3 h-3" /> Delete
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Collect Follow-up Payment Modal */}
      {payingSale && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form onSubmit={submitFollowUp} className="w-full max-w-sm space-y-4 rounded-xl bg-white p-6 border border-slate-200 shadow-xl">
            <div>
              <h4 className="text-base font-bold text-slate-900">Collect Pending Payment</h4>
              <p className="text-xs text-slate-500 mt-0.5">
                {itemMap.get(payingSale.itemId)?.modelName} · Remaining:{" "}
                <strong className="font-mono text-red-700">
                  Rs {(payingSale.agreedPrice - payingSale.totalPaid).toLocaleString()}
                </strong>
              </p>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Amount Received (PKR)</label>
              <input
                type="number"
                min={1}
                max={payingSale.agreedPrice - payingSale.totalPaid}
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums"
                required
                autoFocus
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Received By</label>
              <select
                value={payBy}
                onChange={(e) => setPayBy(e.target.value as Partner)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="BILAL">BILAL</option>
                <option value="USAMA">USAMA</option>
                <option value="RANA">RANA</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Note (optional)</label>
              <input
                type="text"
                value={payNote}
                onChange={(e) => setPayNote(e.target.value)}
                placeholder="e.g. Cash / Easypaisa"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setPayingSale(null)}
                className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white"
              >
                Record Payment
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Edit Sale Modal */}
      {editingSale && (
        <EditSaleModal
          sale={editingSale}
          modelName={itemMap.get(editingSale.itemId)?.modelName ?? "Unknown Model"}
          buyingPrice={itemMap.get(editingSale.itemId)?.buyingPrice ?? 0}
          onSave={onEditSale}
          onClose={() => setEditingSale(null)}
        />
      )}

      {/* Delete Sale Confirmation Modal */}
      {deletingSale && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-xl bg-white p-6 border border-slate-200 shadow-xl space-y-4">
            <h4 className="text-base font-bold text-red-700">Delete Sale &amp; Restore Stock?</h4>
            <p className="text-xs text-slate-600 leading-relaxed">
              Deleting the sale for <strong>{itemMap.get(deletingSale.itemId)?.modelName}</strong>{" "}
              (Rs {deletingSale.agreedPrice.toLocaleString()}) will remove the sale record and put the phone back into <strong>AVAILABLE</strong> stock.
            </p>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                onClick={() => setDeletingSale(null)}
                className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                onClick={async () => {
                  await onDeleteSale(deletingSale.id);
                  setDeletingSale(null);
                }}
                className="rounded-lg bg-red-700 px-4 py-2 text-xs font-semibold text-white hover:bg-red-800"
              >
                Delete &amp; Restore
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

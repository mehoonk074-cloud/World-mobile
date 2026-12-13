'use client';

import { useState } from "react";
import { Partner, SaleRecord } from "@/lib/finance";

interface Props {
  sale: SaleRecord;
  modelName: string;
  buyingPrice: number;
  onSave: (updated: {
    id: string;
    soldBy: Partner;
    agreedPrice: number;
    totalPaid: number;
    customerNote?: string;
  }) => Promise<void>;
  onClose: () => void;
}

export function EditSaleModal({ sale, modelName, buyingPrice, onSave, onClose }: Props) {
  const [soldBy, setSoldBy] = useState<Partner>(sale.soldBy);
  const [agreedPrice, setAgreedPrice] = useState(String(sale.agreedPrice));
  const [totalPaid, setTotalPaid] = useState(String(sale.totalPaid));
  const [customerNote, setCustomerNote] = useState(sale.customerNote ?? "");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const agreed = parseInt(agreedPrice, 10);
    const paid = parseInt(totalPaid, 10);
    if (!Number.isFinite(agreed) || agreed <= 0) {
      setError("Sold price must be greater than 0.");
      return;
    }
    if (!Number.isFinite(paid) || paid < 0 || paid > agreed) {
      setError("Total paid must be between 0 and the sold price.");
      return;
    }

    setSubmitting(true);
    try {
      await onSave({
        id: sale.id,
        soldBy,
        agreedPrice: agreed,
        totalPaid: paid,
        customerNote: customerNote.trim() || undefined,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save changes.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <form onSubmit={handleSubmit} className="w-full max-w-md space-y-4 rounded-xl bg-white p-6 border border-slate-200 shadow-xl">
        <div>
          <h3 className="text-base font-bold text-slate-900">Edit Saved Sale Record</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {modelName} · Buy Cost: <span className="font-mono">Rs {buyingPrice.toLocaleString()}</span>
          </p>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Sold By</label>
          <select
            value={soldBy}
            onChange={(e) => setSoldBy(e.target.value as Partner)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
          >
            <option value="BILAL">BILAL</option>
            <option value="USAMA">USAMA</option>
            <option value="RANA">RANA</option>
          </select>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Agreed Sold Price (PKR)
            </label>
            <input
              type="number"
              min={1}
              value={agreedPrice}
              onChange={(e) => setAgreedPrice(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums focus:border-slate-900 focus:outline-none"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Amount Paid (PKR)
            </label>
            <input
              type="number"
              min={0}
              max={agreedPrice || undefined}
              value={totalPaid}
              onChange={(e) => setTotalPaid(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums focus:border-slate-900 focus:outline-none"
              required
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Customer / Note
          </label>
          <input
            type="text"
            value={customerNote}
            onChange={(e) => setCustomerNote(e.target.value)}
            placeholder="e.g. Basura Sale, Qasim"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
          />
        </div>

        {error && <p className="text-xs font-medium text-red-600">{error}</p>}

        <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {submitting ? "Saving..." : "Update Sale"}
          </button>
        </div>
      </form>
    </div>
  );
}

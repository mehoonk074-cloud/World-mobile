'use client';

import { useState } from "react";
import { InventoryItemRecord, ItemStatus } from "@/lib/finance";

interface Props {
  item: InventoryItemRecord;
  onSave: (updated: {
    id: string;
    modelName: string;
    buyingPrice: number;
    imei1?: string;
    imei2?: string;
    notes?: string;
    status: ItemStatus;
  }) => Promise<void>;
  onClose: () => void;
}

export function EditStockModal({ item, onSave, onClose }: Props) {
  const [modelName, setModelName] = useState(item.modelName);
  const [buyingPrice, setBuyingPrice] = useState(String(item.buyingPrice));
  const [imei1, setImei1] = useState(item.imei1 ?? "");
  const [imei2, setImei2] = useState(item.imei2 ?? "");
  const [notes, setNotes] = useState(item.notes ?? "");
  const [status, setStatus] = useState<ItemStatus>(item.status);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const price = parseInt(buyingPrice, 10);
    if (!Number.isFinite(price) || price < 0 || !modelName.trim()) return;

    setSubmitting(true);
    try {
      await onSave({
        id: item.id,
        modelName: modelName.trim(),
        buyingPrice: price,
        imei1: imei1.trim() || undefined,
        imei2: imei2.trim() || undefined,
        notes: notes.trim() || undefined,
        status,
      });
      onClose();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
      <form onSubmit={handleSubmit} className="w-full max-w-md space-y-4 rounded-xl bg-white p-6 border border-[#E4DFD5] shadow-xl">
        <h3 className="font-display text-lg font-bold text-[#161922]">Edit Stock Unit</h3>

        <div>
          <label className="block text-xs font-semibold text-[#3F3D38] mb-1">Model Name</label>
          <input
            type="text"
            value={modelName}
            onChange={(e) => setModelName(e.target.value)}
            className="w-full rounded-lg border border-[#D8D2C7] px-3 py-2 text-sm focus:border-[#0B1120] focus:outline-none"
            required
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#3F3D38] mb-1">Buying Price (PKR)</label>
          <input
            type="number"
            min={0}
            value={buyingPrice}
            onChange={(e) => setBuyingPrice(e.target.value)}
            className="w-full rounded-lg border border-[#D8D2C7] px-3 py-2 text-sm font-mono tabular-nums focus:border-[#0B1120] focus:outline-none"
            required
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-[#3F3D38] mb-1">IMEI 1</label>
            <input
              type="text"
              value={imei1}
              onChange={(e) => setImei1(e.target.value)}
              className="w-full rounded-lg border border-[#D8D2C7] px-3 py-2 text-sm font-mono focus:border-[#0B1120] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#3F3D38] mb-1">IMEI 2</label>
            <input
              type="text"
              value={imei2}
              onChange={(e) => setImei2(e.target.value)}
              className="w-full rounded-lg border border-[#D8D2C7] px-3 py-2 text-sm font-mono focus:border-[#0B1120] focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#3F3D38] mb-1">Notes / Identifier</label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g. 2 MOBILE, PTA approved, box"
            className="w-full rounded-lg border border-[#D8D2C7] px-3 py-2 text-sm focus:border-[#0B1120] focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#3F3D38] mb-1">Status</label>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as ItemStatus)}
            className="w-full rounded-lg border border-[#D8D2C7] px-3 py-2 text-sm focus:border-[#0B1120] focus:outline-none"
          >
            <option value="AVAILABLE">AVAILABLE</option>
            <option value="PARTIAL_PAID">PARTIAL_PAID</option>
            <option value="SOLD">SOLD</option>
          </select>
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t border-[#EFEBE3]">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#D8D2C7] px-4 py-2 text-xs font-semibold text-[#3F3D38] hover:bg-[#FAF8F4]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-[#0B1120] px-4 py-2 text-xs font-semibold text-[#F5E7C4] hover:bg-[#141E36] disabled:opacity-50"
          >
            {submitting ? "Saving..." : "Save Changes"}
          </button>
        </div>
      </form>
    </div>
  );
}

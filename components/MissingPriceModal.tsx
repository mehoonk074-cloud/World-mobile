'use client';

import { useState } from "react";
import { AlertCircle, Trash2, Pencil } from "lucide-react";
import { InventoryItemRecord } from "@/lib/finance";

interface Props {
  items: InventoryItemRecord[];
  onFixItem: (itemId: string, modelName: string, buyingPrice: number) => Promise<void>;
  onDeleteItem: (itemId: string) => Promise<void>;
}

export function MissingPriceModal({ items, onFixItem, onDeleteItem }: Props) {
  const flaggedItems = items.filter(
    (i) => i.buyingPrice <= 0 || i.modelName.startsWith("UNIDENTIFIED MODEL")
  );
  const [activeItem, setActiveItem] = useState<InventoryItemRecord | null>(null);
  const [modelInput, setModelInput] = useState("");
  const [priceInput, setPriceInput] = useState("");
  const [saving, setSaving] = useState(false);

  if (flaggedItems.length === 0) return null;

  function openFix(item: InventoryItemRecord) {
    setActiveItem(item);
    setModelInput(item.modelName.startsWith("UNIDENTIFIED MODEL") ? "" : item.modelName);
    setPriceInput(item.buyingPrice > 0 ? String(item.buyingPrice) : "");
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!activeItem) return;
    const price = parseInt(priceInput, 10);
    if (!modelInput.trim() || !Number.isFinite(price) || price <= 0) return;

    setSaving(true);
    try {
      await onFixItem(activeItem.id, modelInput.trim(), price);
      // Auto-advance to next flagged item if any remain
      const remaining = flaggedItems.filter((i) => i.id !== activeItem.id);
      if (remaining.length > 0) {
        openFix(remaining[0]);
      } else {
        setActiveItem(null);
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(itemId: string) {
    await onDeleteItem(itemId);
    if (activeItem?.id === itemId) {
      const remaining = flaggedItems.filter((i) => i.id !== itemId);
      if (remaining.length > 0) {
        openFix(remaining[0]);
      } else {
        setActiveItem(null);
      }
    }
  }

  return (
    <>
      <div className="rounded-xl border border-red-200 bg-red-50/70 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-bold text-red-900">
                Attention: {flaggedItems.length} Stock Row(s) Need Model Name or Buying Price
              </h3>
              <p className="text-xs text-red-700 mt-0.5">
                Missing purchase price or model name affects P/L accuracy. Fix or delete each item below.
              </p>
            </div>
          </div>
          <button
            onClick={() => openFix(flaggedItems[0])}
            className="rounded-lg bg-red-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-800 whitespace-nowrap"
          >
            Resolve All ({flaggedItems.length})
          </button>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          {flaggedItems.map((item) => (
            <div
              key={item.id}
              className="flex items-center gap-2.5 rounded-lg bg-white px-3 py-1.5 border border-red-200 text-xs"
            >
              <span className="font-semibold text-slate-900">{item.modelName}</span>
              <span className="text-slate-500 font-mono tabular-nums">
                Rs {item.buyingPrice.toLocaleString()}
              </span>
              <button
                onClick={() => openFix(item)}
                className="inline-flex items-center gap-1 text-red-700 hover:text-red-900 font-semibold"
              >
                <Pencil className="w-3 h-3" /> Fix
              </button>
              <button
                onClick={() => handleDelete(item.id)}
                className="inline-flex items-center text-slate-400 hover:text-red-700"
                title="Delete Row"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {activeItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <form
            onSubmit={handleSave}
            className="w-full max-w-md space-y-4 rounded-xl bg-white p-6 border border-[#E4DFD5] shadow-xl"
          >
            <div>
              <h3 className="font-display text-lg font-bold text-[#B91C1C]">
                Complete Stock Details
              </h3>
              <p className="text-xs text-[#6E6A61] mt-1">
                Verify the model name and purchase price for this entry, or delete it if it was an empty sheet row.
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#3F3D38] mb-1">
                Mobile Model Name
              </label>
              <input
                type="text"
                value={modelInput}
                onChange={(e) => setModelInput(e.target.value)}
                placeholder="e.g. SAMSUNG A54 5G"
                className="w-full rounded-lg border border-[#D8D2C7] px-3 py-2 text-sm focus:border-[#0B1120] focus:outline-none"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#3F3D38] mb-1">
                Purchase Price (PKR)
              </label>
              <input
                type="number"
                min={1}
                value={priceInput}
                onChange={(e) => setPriceInput(e.target.value)}
                placeholder="e.g. 17000"
                className="w-full rounded-lg border border-[#D8D2C7] px-3 py-2 text-sm font-mono tabular-nums focus:border-[#0B1120] focus:outline-none"
                required
                autoFocus
              />
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-[#EFEBE3]">
              <button
                type="button"
                onClick={() => handleDelete(activeItem.id)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-[#B91C1C] hover:bg-red-50"
              >
                <Trash2 className="w-3.5 h-3.5" /> Delete Row
              </button>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setActiveItem(null)}
                  className="rounded-lg border border-[#D8D2C7] px-3.5 py-2 text-xs font-semibold text-[#3F3D38] hover:bg-[#FAF8F4]"
                >
                  Remind Me Later
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-[#0B1120] px-4 py-2 text-xs font-semibold text-[#F5E7C4] hover:bg-[#141E36] disabled:opacity-50"
                >
                  {saving ? "Saving..." : "Save & Next"}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </>
  );
}

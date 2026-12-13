'use client';

import { useState } from "react";
import { Pencil, Trash2, Plus, Search } from "lucide-react";
import { InventoryItemRecord, ItemStatus, SaleRecord } from "@/lib/finance";
import { EditStockModal } from "@/components/EditStockModal";

interface Props {
  items: InventoryItemRecord[];
  sales: SaleRecord[];
  activeBatchId?: string;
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

type StatusFilter = "ALL" | ItemStatus;

export function StockPreviewTable({
  items,
  sales,
  activeBatchId,
  onAddSingleItem,
  onEditItem,
  onDeleteItem,
}: Props) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [editingItem, setEditingItem] = useState<InventoryItemRecord | null>(null);
  const [deletingItem, setDeletingItem] = useState<InventoryItemRecord | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);

  const [newModel, setNewModel] = useState("");
  const [newBuy, setNewBuy] = useState("");
  const [newImei, setNewImei] = useState("");
  const [newNotes, setNewNotes] = useState("");

  const saleMap = new Map(sales.map((s) => [s.itemId, s]));

  const filtered = items.filter((item) => {
    if (statusFilter !== "ALL" && item.status !== statusFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const hit =
        item.modelName.toLowerCase().includes(q) ||
        (item.imei1 && item.imei1.toLowerCase().includes(q)) ||
        (item.notes && item.notes.toLowerCase().includes(q));
      if (!hit) return false;
    }
    return true;
  });

  async function handleAddSubmit(e: React.FormEvent) {
    e.preventDefault();
    const price = parseInt(newBuy, 10);
    if (!newModel.trim() || !Number.isFinite(price) || price < 0) return;
    await onAddSingleItem({
      batchId: activeBatchId,
      modelName: newModel.trim(),
      buyingPrice: price,
      imei1: newImei.trim() || undefined,
      notes: newNotes.trim() || undefined,
    });
    setNewModel("");
    setNewBuy("");
    setNewImei("");
    setNewNotes("");
    setShowAddModal(false);
  }

  return (
    <section className="rounded-xl border border-[#E4DFD5] bg-white overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E4DFD5] px-5 py-4">
        <div>
          <h2 className="font-display text-lg font-bold text-[#161922]">
            Current Stock Preview List ({filtered.length} units)
          </h2>
          <p className="text-xs text-[#6E6A61] mt-0.5">
            Live inventory with buying costs, IMEI/notes, sold status, and inline edit or delete controls.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#8A857C] absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter model, IMEI, note..."
              className="rounded-lg border border-[#D8D2C7] pl-8 pr-3 py-1.5 text-xs focus:border-[#0B1120] focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#F3EFE7] rounded-lg">
            {(["ALL", "AVAILABLE", "PARTIAL_PAID", "SOLD"] as StatusFilter[]).map((st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  statusFilter === st
                    ? "bg-[#0B1120] text-[#F5E7C4] shadow-sm"
                    : "text-[#57534E] hover:text-[#161922]"
                }`}
              >
                {st === "ALL" ? "All" : st === "AVAILABLE" ? "Unsold" : st === "PARTIAL_PAID" ? "Partial" : "Sold"}
              </button>
            ))}
          </div>

          <button
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B1120] border border-[#C9A24D]/45 px-3.5 py-1.5 text-xs font-semibold text-[#F5E7C4] hover:bg-[#141E36] whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5 text-[#E5C675]" /> Add Phone
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="p-8 text-center text-sm text-[#6E6A61]">
          No stock units match your filter.
        </div>
      ) : (
        <div className="overflow-x-auto max-h-[460px] overflow-y-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#FAF8F4] border-b border-[#E4DFD5] text-[#57534E] font-semibold sticky top-0 z-10">
              <tr>
                <th className="py-2.5 px-4">Mobile Model</th>
                <th className="py-2.5 px-3">IMEI / Notes</th>
                <th className="py-2.5 px-3 text-right">Buying Price</th>
                <th className="py-2.5 px-3 text-right">Sold Price</th>
                <th className="py-2.5 px-3">Sold By</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0ECE4]">
              {filtered.map((item) => {
                const sale = saleMap.get(item.id);
                const flagged = item.buyingPrice <= 0 || item.modelName.startsWith("UNIDENTIFIED MODEL");
                return (
                  <tr
                    key={item.id}
                    className={`hover:bg-[#FAF8F4] ${flagged ? "bg-red-50/40" : ""}`}
                  >
                    <td className="py-2.5 px-4 font-semibold text-[#161922]">
                      {item.modelName}
                    </td>
                    <td className="py-2.5 px-3 text-[#6E6A61] max-w-[220px] truncate">
                      {[item.imei1, item.notes].filter(Boolean).join(" · ") || "—"}
                    </td>
                    <td className={`py-2.5 px-3 text-right font-mono tabular-nums font-semibold ${item.buyingPrice <= 0 ? "text-[#B91C1C]" : "text-[#161922]"}`}>
                      Rs {item.buyingPrice.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#3F3D38]">
                      {sale ? `Rs ${sale.agreedPrice.toLocaleString()}` : "—"}
                    </td>
                    <td className="py-2.5 px-3 text-[#3F3D38] font-medium">
                      {sale ? sale.soldBy : "—"}
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`font-semibold ${
                          item.status === "AVAILABLE"
                            ? "text-[#0D7A5F]"
                            : item.status === "PARTIAL_PAID"
                            ? "text-[#B45309]"
                            : "text-[#6E6A61]"
                        }`}
                      >
                        {item.status === "AVAILABLE"
                          ? "In Stock"
                          : item.status === "PARTIAL_PAID"
                          ? "Partial Paid"
                          : "Sold"}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap space-x-2">
                      <button
                        onClick={() => setEditingItem(item)}
                        className="inline-flex items-center gap-1 rounded border border-[#D8D2C7] px-2 py-1 text-[11px] font-semibold text-[#3F3D38] hover:bg-[#FAF8F4]"
                      >
                        <Pencil className="w-3 h-3" /> Edit
                      </button>
                      <button
                        onClick={() => setDeletingItem(item)}
                        className="inline-flex items-center gap-1 rounded border border-red-200 px-2 py-1 text-[11px] font-semibold text-[#B91C1C] hover:bg-red-50"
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

      {editingItem && (
        <EditStockModal
          item={editingItem}
          onSave={onEditItem}
          onClose={() => setEditingItem(null)}
        />
      )}

      {deletingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <div className="w-full max-w-sm rounded-xl bg-white p-6 border border-[#E4DFD5] shadow-xl space-y-4">
            <h4 className="font-display text-lg font-bold text-[#B91C1C]">Delete Stock Unit?</h4>
            <p className="text-xs text-[#57534E] leading-relaxed">
              Permanently remove <strong>{deletingItem.modelName}</strong> (Buy: Rs{" "}
              {deletingItem.buyingPrice.toLocaleString()})? Any linked sale record for this unit will also be removed.
            </p>
            <div className="flex justify-end gap-2 pt-2 border-t border-[#EFEBE3]">
              <button
                onClick={() => setDeletingItem(null)}
                className="rounded-lg border border-[#D8D2C7] px-3.5 py-2 text-xs font-semibold text-[#3F3D38]"
              >
                Cancel
              </button>
              <button
                onClick={async () => {
                  await onDeleteItem(deletingItem.id);
                  setDeletingItem(null);
                }}
                className="rounded-lg bg-[#B91C1C] px-4 py-2 text-xs font-semibold text-white hover:bg-red-800"
              >
                Delete Unit
              </button>
            </div>
          </div>
        </div>
      )}

      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <form onSubmit={handleAddSubmit} className="w-full max-w-md space-y-4 rounded-xl bg-white p-6 border border-[#E4DFD5] shadow-xl">
            <h3 className="font-display text-lg font-bold text-[#161922]">Add Single Mobile Unit</h3>
            <div>
              <label className="block text-xs font-semibold text-[#3F3D38] mb-1">Model Name</label>
              <input
                type="text"
                value={newModel}
                onChange={(e) => setNewModel(e.target.value)}
                placeholder="e.g. IPHONE 14 PRO MAX PTA"
                className="w-full rounded-lg border border-[#D8D2C7] px-3 py-2 text-sm focus:border-[#0B1120] focus:outline-none"
                required
                autoFocus
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#3F3D38] mb-1">Buying Price (PKR)</label>
              <input
                type="number"
                min={0}
                value={newBuy}
                onChange={(e) => setNewBuy(e.target.value)}
                placeholder="e.g. 185000"
                className="w-full rounded-lg border border-[#D8D2C7] px-3 py-2 text-sm font-mono tabular-nums focus:border-[#0B1120] focus:outline-none"
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#3F3D38] mb-1">IMEI (optional)</label>
                <input
                  type="text"
                  value={newImei}
                  onChange={(e) => setNewImei(e.target.value)}
                  className="w-full rounded-lg border border-[#D8D2C7] px-3 py-2 text-sm font-mono focus:border-[#0B1120] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#3F3D38] mb-1">Notes (optional)</label>
                <input
                  type="text"
                  value={newNotes}
                  onChange={(e) => setNewNotes(e.target.value)}
                  placeholder="Condition / seller"
                  className="w-full rounded-lg border border-[#D8D2C7] px-3 py-2 text-sm focus:border-[#0B1120] focus:outline-none"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-[#EFEBE3]">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="rounded-lg border border-[#D8D2C7] px-3.5 py-2 text-xs font-semibold text-[#3F3D38]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#0B1120] px-4 py-2 text-xs font-semibold text-[#F5E7C4]"
              >
                Add to Stock
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}

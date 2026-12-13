'use client';

import { useState } from "react";
import { AlertTriangle, CheckCircle2, Search } from "lucide-react";
import { InventoryItemRecord, Partner, searchAvailableUnits } from "@/lib/finance";

interface Props {
  partner: Partner;
  availableItems: InventoryItemRecord[];
  minMarginPercent: number;
  onRecordSale: (payload: {
    itemId: string;
    soldBy: Partner;
    agreedPrice: number;
    initialPaid: number;
    customerNote?: string;
  }) => Promise<void>;
}

export function PartnerSaleCard({
  partner,
  availableItems,
  minMarginPercent,
  onRecordSale,
}: Props) {
  const [query, setQuery] = useState("");
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<InventoryItemRecord | null>(null);
  const [agreedPrice, setAgreedPrice] = useState("");
  const [customerNote, setCustomerNote] = useState("");
  const [isPartialPaid, setIsPartialPaid] = useState(false);
  const [initialPaid, setInitialPaid] = useState("");
  const [notFoundModal, setNotFoundModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");

  const matches = searchAvailableUnits(availableItems, query);

  const parsedPrice = parseInt(agreedPrice, 10);
  const hasPrice = Number.isFinite(parsedPrice) && parsedPrice > 0;
  const projectedProfit = selectedItem && hasPrice ? parsedPrice - selectedItem.buyingPrice : null;
  const projectedMargin =
    selectedItem && hasPrice && selectedItem.buyingPrice > 0
      ? ((parsedPrice - selectedItem.buyingPrice) / selectedItem.buyingPrice) * 100
      : null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");

    const exactSingle =
      matches.length === 1 &&
      matches[0].modelName.toLowerCase() === query.trim().toLowerCase()
        ? matches[0]
        : null;
    const target = selectedItem ?? exactSingle;

    if (!target) {
      setNotFoundModal(true);
      return;
    }

    if (!hasPrice) {
      setFormError("Enter a valid selling price.");
      return;
    }

    const paidNum = isPartialPaid ? parseInt(initialPaid || "0", 10) : parsedPrice;
    if (!Number.isFinite(paidNum) || paidNum < 0 || paidNum > parsedPrice) {
      setFormError("Paid amount must be between 0 and the selling price.");
      return;
    }

    setSubmitting(true);
    try {
      await onRecordSale({
        itemId: target.id,
        soldBy: partner,
        agreedPrice: parsedPrice,
        initialPaid: paidNum,
        customerNote: customerNote.trim() || undefined,
      });
      setQuery("");
      setSelectedItem(null);
      setAgreedPrice("");
      setCustomerNote("");
      setInitialPaid("");
      setIsPartialPaid(false);
      setDropdownOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Failed to save sale.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="rounded-xl border border-[#E4DFD5] bg-white p-5">
      <div className="mb-4 flex items-center justify-between border-b border-[#EFEBE3] pb-3">
        <div>
          <h3 className="font-display text-xl font-bold text-[#161922] leading-tight">{partner}</h3>
          <p className="text-xs text-[#6E6A61]">Quick Sale Recorder</p>
        </div>
        <span className="text-xs font-mono text-[#6E6A61] tabular-nums">
          {availableItems.filter((i) => i.status === "AVAILABLE").length} ready
        </span>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div className="relative">
          <label className="block text-xs font-medium text-[#3F3D38] mb-1">
            Sold Model Name / IMEI
          </label>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#8A857C] absolute left-3 top-3" />
            <input
              type="text"
              value={query}
              onFocus={() => setDropdownOpen(true)}
              onChange={(e) => {
                setQuery(e.target.value);
                setSelectedItem(null);
                setDropdownOpen(true);
              }}
              placeholder="Search stock model..."
              className="w-full rounded-lg border border-[#D8D2C7] pl-8 pr-3 py-2 text-sm text-[#161922] focus:border-[#0B1120] focus:ring-2 focus:ring-[#C9A24D]/25 focus:outline-none"
              required
            />
          </div>

          {dropdownOpen && !selectedItem && matches.length > 0 && (
            <ul className="absolute z-30 mt-1 max-h-56 w-full overflow-auto rounded-lg border border-[#E4DFD5] bg-white shadow-lg divide-y divide-[#F0ECE4]">
              {matches.slice(0, 15).map((item) => (
                <li
                  key={item.id}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    setSelectedItem(item);
                    setQuery(item.modelName);
                    setDropdownOpen(false);
                  }}
                  className="cursor-pointer px-3 py-2 text-xs hover:bg-[#F7F5F0]"
                >
                  <div className="font-semibold text-[#161922]">{item.modelName}</div>
                  <div className="mt-0.5 flex items-center justify-between text-[#6E6A61] font-mono tabular-nums">
                    <span>Buy: Rs {item.buyingPrice.toLocaleString()}</span>
                    {item.notes && <span className="truncate max-w-[130px]">{item.notes}</span>}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {selectedItem && (
          <div className="flex items-center justify-between rounded-lg bg-[#FAF8F4] px-3 py-2 text-xs border border-[#E4DFD5]">
            <span className="text-[#57534E]">
              Cost: <strong className="font-mono text-[#161922]">Rs {selectedItem.buyingPrice.toLocaleString()}</strong>
            </span>
            <button
              type="button"
              onClick={() => {
                setSelectedItem(null);
                setQuery("");
              }}
              className="text-[#9A7420] hover:text-[#161922] font-semibold"
            >
              Change
            </button>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="block text-xs font-medium text-[#3F3D38] mb-1">
              Sold For (PKR)
            </label>
            <input
              type="number"
              min={1}
              value={agreedPrice}
              onChange={(e) => setAgreedPrice(e.target.value)}
              placeholder="e.g. 45000"
              className="w-full rounded-lg border border-[#D8D2C7] px-3 py-2 text-sm font-mono tabular-nums text-[#161922] focus:border-[#0B1120] focus:ring-2 focus:ring-[#C9A24D]/25 focus:outline-none"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#3F3D38] mb-1">
              Buyer / Note
            </label>
            <input
              type="text"
              value={customerNote}
              onChange={(e) => setCustomerNote(e.target.value)}
              placeholder="Customer name"
              className="w-full rounded-lg border border-[#D8D2C7] px-3 py-2 text-sm text-[#161922] focus:border-[#0B1120] focus:ring-2 focus:ring-[#C9A24D]/25 focus:outline-none"
            />
          </div>
        </div>

        {/* Live Margin Guardrail Feedback */}
        {projectedProfit !== null && (
          <div
            className={`flex items-center justify-between rounded-lg px-3 py-2 text-xs font-medium ${
              projectedProfit < 0
                ? "bg-red-50 text-[#B91C1C] border border-red-200"
                : projectedMargin !== null && projectedMargin < minMarginPercent
                ? "bg-amber-50 text-[#B45309] border border-amber-200"
                : "bg-emerald-50 text-[#0D7A5F] border border-emerald-200"
            }`}
          >
            <span className="flex items-center gap-1.5">
              {projectedProfit < 0 || (projectedMargin !== null && projectedMargin < minMarginPercent) ? (
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              )}
              {projectedProfit < 0 ? "Loss Warning" : "Est. Profit"}
            </span>
            <span className="font-mono tabular-nums font-semibold">
              {projectedProfit >= 0 ? "+" : ""}Rs {projectedProfit.toLocaleString()}
              {projectedMargin !== null ? ` (${projectedMargin.toFixed(1)}%)` : ""}
            </span>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2 pt-0.5">
          <label
            className={`flex items-center justify-center gap-2 rounded-lg border py-2 px-3 text-xs font-semibold cursor-pointer transition-colors ${
              !isPartialPaid
                ? "bg-[#0B1120] text-[#F5E7C4] border-[#C9A24D]/70"
                : "bg-white text-[#3F3D38] border-[#E4DFD5] hover:bg-[#FAF8F4]"
            }`}
          >
            <input
              type="radio"
              name={`paymode-${partner}`}
              checked={!isPartialPaid}
              onChange={() => setIsPartialPaid(false)}
              className="sr-only"
            />
            Fully Paid
          </label>
          <label
            className={`flex items-center justify-center gap-2 rounded-lg border py-2 px-3 text-xs font-semibold cursor-pointer transition-colors ${
              isPartialPaid
                ? "bg-[#B45309] text-white border-[#B45309]"
                : "bg-white text-[#3F3D38] border-[#E4DFD5] hover:bg-[#FAF8F4]"
            }`}
          >
            <input
              type="radio"
              name={`paymode-${partner}`}
              checked={isPartialPaid}
              onChange={() => setIsPartialPaid(true)}
              className="sr-only"
            />
            Partial Paid
          </label>
        </div>

        {isPartialPaid && (
          <div>
            <label className="block text-xs font-medium text-[#B45309] mb-1">
              Cash Received Now (PKR)
            </label>
            <input
              type="number"
              min={0}
              max={agreedPrice || undefined}
              value={initialPaid}
              onChange={(e) => setInitialPaid(e.target.value)}
              placeholder="e.g. 20000"
              className="w-full rounded-lg border border-amber-300 bg-amber-50/50 px-3 py-2 text-sm font-mono tabular-nums focus:border-[#B45309] focus:outline-none"
              required
            />
          </div>
        )}

        {formError && <p className="text-xs font-medium text-[#B91C1C]">{formError}</p>}

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-lg bg-[#0B1120] border border-[#C9A24D]/45 py-2.5 px-4 text-sm font-semibold text-[#F5E7C4] hover:bg-[#141E36] disabled:opacity-50 transition-colors"
        >
          {submitting ? "Saving Record..." : `Save Sale (${partner})`}
        </button>
      </form>

      {notFoundModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <div className="w-full max-w-sm rounded-xl bg-white p-6 border border-[#E4DFD5] shadow-xl">
            <h4 className="font-display text-lg font-bold text-[#B91C1C]">Model Not Found in Stock</h4>
            <p className="mt-2 text-sm text-[#57534E] leading-relaxed">
              &ldquo;{query}&rdquo; does not match any available phone in the ongoing batch. Please pick the exact unit from the dropdown list (or add it to Stock first).
            </p>
            <button
              onClick={() => setNotFoundModal(false)}
              className="mt-5 w-full rounded-lg bg-[#0B1120] py-2.5 px-4 text-sm font-semibold text-[#F5E7C4] hover:bg-[#141E36]"
            >
              Understood
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

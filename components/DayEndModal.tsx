'use client';

import { useState } from "react";
import { Copy, Check, Download, X } from "lucide-react";
import {
  calculateDayEndSummary,
  ExpenseRecord,
  InventoryItemRecord,
  SalePaymentRecord,
  SaleRecord,
} from "@/lib/finance";

interface Props {
  items: InventoryItemRecord[];
  sales: SaleRecord[];
  payments: SalePaymentRecord[];
  expenses: ExpenseRecord[];
  onClose: () => void;
}

export function DayEndModal({ items, sales, payments, expenses, onClose }: Props) {
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().slice(0, 10));
  const [copied, setCopied] = useState(false);

  const summary = calculateDayEndSummary(items, sales, payments, expenses, selectedDate);

  function buildTextReport() {
    const lines = [
      `WORLD MOBILE EXCHANGE — DAY-END CLOSING (${summary.dateLabel})`,
      `--------------------------------------------------`,
      `Units Sold Today: ${summary.unitsSoldToday}`,
      `Total Sales Agreed: Rs ${summary.totalSalesAgreedToday.toLocaleString()}`,
      `Cash Collected Today: Rs ${summary.cashCollectedToday.toLocaleString()}`,
      `New Pending Receivables: Rs ${summary.newReceivablesToday.toLocaleString()}`,
      `Shop Expenses Today: Rs ${summary.expensesToday.toLocaleString()}`,
      `NET CASH IN DRAWER: Rs ${summary.netDrawerCashToday.toLocaleString()}`,
      `--------------------------------------------------`,
      ...summary.byPartner.map(
        (p) =>
          `${p.partner}: ${p.units} unit(s) | Sold Rs ${p.salesAgreed.toLocaleString()} | Profit Rs ${p.profit.toLocaleString()}`
      ),
    ];
    return lines.join("\n");
  }

  async function copyReport() {
    try {
      await navigator.clipboard.writeText(buildTextReport());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  }

  function downloadCsv() {
    const rows = [
      ["Metric", "Value (PKR)"],
      ["Date", summary.dateLabel],
      ["Units Sold", String(summary.unitsSoldToday)],
      ["Total Sales Agreed", String(summary.totalSalesAgreedToday)],
      ["Cash Collected", String(summary.cashCollectedToday)],
      ["Pending Receivables", String(summary.newReceivablesToday)],
      ["Expenses", String(summary.expensesToday)],
      ["Net Drawer Cash", String(summary.netDrawerCashToday)],
      ...summary.byPartner.map((p) => [`Partner ${p.partner} Profit`, String(p.profit)]),
    ];
    const csv = rows.map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `day-end-closing-${summary.dateLabel}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
      <div className="w-full max-w-lg rounded-xl bg-white border border-[#E4DFD5] shadow-xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#E4DFD5] px-6 py-4">
          <div>
            <h3 className="font-display text-lg font-bold text-[#161922]">Day-End Closing Sheet</h3>
            <p className="text-xs text-[#6E6A61]">Exact cash drawer reconciliation for Bilal, Usama &amp; Rana</p>
          </div>
          <button onClick={onClose} className="text-[#8A857C] hover:text-[#161922] p-1">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold text-[#3F3D38]">Closing Date</label>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="rounded-lg border border-[#D8D2C7] px-3 py-1.5 text-xs font-mono"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-lg border border-[#E4DFD5] p-3">
              <div className="text-xs text-[#6E6A61]">Cash Collected</div>
              <div className="mt-1 text-lg font-bold font-mono tabular-nums text-[#0D7A5F]">
                Rs {summary.cashCollectedToday.toLocaleString()}
              </div>
            </div>
            <div className="rounded-lg border border-[#E4DFD5] p-3">
              <div className="text-xs text-[#6E6A61]">Expenses Paid</div>
              <div className="mt-1 text-lg font-bold font-mono tabular-nums text-[#B91C1C]">
                Rs {summary.expensesToday.toLocaleString()}
              </div>
            </div>
            <div className="rounded-lg border border-[#E4DFD5] p-3">
              <div className="text-xs text-[#6E6A61]">New Receivables</div>
              <div className="mt-1 text-lg font-bold font-mono tabular-nums text-[#B45309]">
                Rs {summary.newReceivablesToday.toLocaleString()}
              </div>
            </div>
            <div className="rounded-lg bg-[#0B1120] border border-[#C9A24D]/50 p-3 text-[#FAF8F4]">
              <div className="text-xs text-[#D8BE7B]">Net Cash in Drawer</div>
              <div className="mt-1 text-lg font-bold font-mono tabular-nums">
                Rs {summary.netDrawerCashToday.toLocaleString()}
              </div>
            </div>
          </div>

          <div className="border-t border-[#EFEBE3] pt-4">
            <div className="text-xs font-semibold text-[#3F3D38] mb-2">
              Partner Breakdown ({summary.unitsSoldToday} units sold)
            </div>
            <div className="divide-y divide-[#F0ECE4] border border-[#E4DFD5] rounded-lg">
              {summary.byPartner.map((p) => (
                <div key={p.partner} className="flex items-center justify-between px-3.5 py-2.5 text-xs">
                  <span className="font-semibold text-[#161922]">{p.partner}</span>
                  <span className="text-[#6E6A61] font-mono">{p.units} units</span>
                  <span className="font-mono tabular-nums text-[#3F3D38]">
                    Sold Rs {p.salesAgreed.toLocaleString()}
                  </span>
                  <span className="font-mono tabular-nums font-semibold text-[#0D7A5F]">
                    +Rs {p.profit.toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#EFEBE3]">
            <button
              onClick={copyReport}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D8D2C7] px-3.5 py-2 text-xs font-semibold text-[#3F3D38] hover:bg-[#FAF8F4]"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-[#0D7A5F]" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? "Copied" : "Copy Closing Text"}
            </button>
            <button
              onClick={downloadCsv}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B1120] border border-[#C9A24D]/45 px-4 py-2 text-xs font-semibold text-[#F5E7C4] hover:bg-[#141E36]"
            >
              <Download className="w-3.5 h-3.5 text-[#E5C675]" /> Export CSV
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

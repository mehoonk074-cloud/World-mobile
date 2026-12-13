'use client';

import { useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import { Delete, Pencil, Trash2, ArrowRight, Plus } from "lucide-react";
import {
  calculateExpenseSummary,
  EXPENSE_CATEGORIES,
  ExpenseCategory,
  ExpenseRecord,
  Partner,
} from "@/lib/finance";

interface Props {
  expenses: ExpenseRecord[];
  stockRealizedProfit: number;
  activePartner: Partner;
  onAddExpense: (payload: {
    title: string;
    category: ExpenseCategory;
    amount: number;
    recordedBy: Partner | "SHOP";
    note?: string;
  }) => Promise<void>;
  onEditExpense: (payload: {
    id: string;
    title: string;
    category: ExpenseCategory;
    amount: number;
    recordedBy: Partner | "SHOP";
    note?: string;
  }) => Promise<void>;
  onDeleteExpense: (id: string) => Promise<void>;
}

const CALC_KEYS = [
  ["7", "8", "9", "/"],
  ["4", "5", "6", "*"],
  ["1", "2", "3", "-"],
  ["0", "00", ".", "+"],
];

export function CalculatorExpensesView({
  expenses,
  stockRealizedProfit,
  activePartner,
  onAddExpense,
  onEditExpense,
  onDeleteExpense,
}: Props) {
  // Calculator State
  const [expr, setExpr] = useState("");
  const [lastResult, setLastResult] = useState<number | null>(null);
  const [tape, setTape] = useState<Array<{ expr: string; result: number }>>([]);

  // Expense Form State
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<ExpenseCategory>("Food & Tea");
  const [amount, setAmount] = useState("");
  const [recordedBy, setRecordedBy] = useState<Partner | "SHOP">(activePartner);
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Edit Expense Modal
  const [editingExpense, setEditingExpense] = useState<ExpenseRecord | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editCategory, setEditCategory] = useState<ExpenseCategory>("Other");
  const [editAmount, setEditAmount] = useState("");
  const [editRecordedBy, setEditRecordedBy] = useState<Partner | "SHOP">("SHOP");
  const [editNote, setEditNote] = useState("");

  const expSummary = calculateExpenseSummary(expenses);
  const netShopCash = stockRealizedProfit - expSummary.totalExpenses;

  function evaluateExpr() {
    try {
      const sanitized = expr.replace(/[^0-9+\-*/().\s]/g, "").trim();
      if (!sanitized) return;
      const result = Function(`"use strict"; return (${sanitized})`)();
      if (typeof result === "number" && Number.isFinite(result)) {
        const rounded = Math.round(result);
        setLastResult(rounded);
        setTape((prev) => [{ expr: sanitized, result: rounded }, ...prev.slice(0, 7)]);
        setExpr(String(rounded));
      }
    } catch {
      // ignore invalid math expression
    }
  }

  function appendKey(k: string) {
    setExpr((prev) => prev + k);
  }

  function sendCalcToExpense() {
    const val = lastResult ?? parseInt(expr, 10);
    if (Number.isFinite(val) && val > 0) {
      setAmount(String(Math.round(val)));
    }
  }

  async function handleAddExpense(e: React.FormEvent) {
    e.preventDefault();
    const amt = parseInt(amount, 10);
    if (!title.trim() || !Number.isFinite(amt) || amt <= 0) return;
    setSubmitting(true);
    try {
      await onAddExpense({
        title: title.trim(),
        category,
        amount: amt,
        recordedBy,
        note: note.trim() || undefined,
      });
      setTitle("");
      setAmount("");
      setNote("");
    } finally {
      setSubmitting(false);
    }
  }

  function openEdit(exp: ExpenseRecord) {
    setEditingExpense(exp);
    setEditTitle(exp.title);
    setEditCategory(exp.category);
    setEditAmount(String(exp.amount));
    setEditRecordedBy(exp.recordedBy);
    setEditNote(exp.note ?? "");
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingExpense) return;
    const amt = parseInt(editAmount, 10);
    if (!editTitle.trim() || !Number.isFinite(amt) || amt <= 0) return;
    await onEditExpense({
      id: editingExpense.id,
      title: editTitle.trim(),
      category: editCategory,
      amount: amt,
      recordedBy: editRecordedBy,
      note: editNote.trim() || undefined,
    });
    setEditingExpense(null);
  }

  return (
    <div className="space-y-6">
      {/* Top Separation Summary: Inventory P/L vs Expenses */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Inventory Realized Profit</div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-emerald-700">
            Rs {stockRealizedProfit.toLocaleString()}
          </div>
          <div className="mt-1 text-xs text-slate-500">Excluded from shop expenses</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Total Shop Expenses</div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-red-700">
            Rs {expSummary.totalExpenses.toLocaleString()}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {expSummary.count} recorded entries across {expSummary.byCategory.length} categories
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Net Shop Cash (Profit − Expenses)</div>
          <div
            className={`mt-1 text-2xl font-bold font-mono tabular-nums ${
              netShopCash >= 0 ? "text-slate-900" : "text-red-700"
            }`}
          >
            Rs {netShopCash.toLocaleString()}
          </div>
          <div className="mt-1 text-xs text-slate-500">Overall shop cash position</div>
        </div>
      </section>

      {/* Calculator + Add Expense Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: Tactile Business Calculator */}
        <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5 flex flex-col justify-between space-y-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">Shop Calculator</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              For daily manual calculations — optionally push result directly to an expense.
            </p>
          </div>

          <div className="rounded-lg bg-slate-900 p-4 text-right">
            <input
              type="text"
              value={expr}
              onChange={(e) => setExpr(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  evaluateExpr();
                }
              }}
              placeholder="0"
              className="w-full bg-transparent text-right text-2xl font-mono tabular-nums text-white focus:outline-none"
            />
            <div className="mt-1 text-xs font-mono text-slate-400">
              {lastResult !== null ? `= Rs ${lastResult.toLocaleString()}` : "Type or tap keys"}
            </div>
          </div>

          <div className="grid grid-cols-4 gap-2">
            <button
              type="button"
              onClick={() => {
                setExpr("");
                setLastResult(null);
              }}
              className="rounded-lg border border-slate-200 bg-slate-100 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-200"
            >
              AC
            </button>
            <button
              type="button"
              onClick={() => setExpr((p) => p.slice(0, -1))}
              className="rounded-lg border border-slate-200 bg-slate-100 py-2.5 flex items-center justify-center text-slate-700 hover:bg-slate-200"
            >
              <Delete className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={sendCalcToExpense}
              className="col-span-2 rounded-lg border border-slate-300 bg-white py-2.5 px-2 text-xs font-semibold text-slate-900 hover:bg-slate-50 inline-flex items-center justify-center gap-1"
            >
              Send to Expense <ArrowRight className="w-3.5 h-3.5" />
            </button>

            {CALC_KEYS.flat().map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => appendKey(key)}
                className={`rounded-lg py-2.5 text-sm font-mono font-semibold border transition-colors ${
                  ["/", "*", "-", "+"].includes(key)
                    ? "bg-slate-100 border-slate-200 text-slate-900 hover:bg-slate-200"
                    : "bg-white border-slate-200 text-slate-900 hover:bg-slate-50"
                }`}
              >
                {key}
              </button>
            ))}

            <button
              type="button"
              onClick={evaluateExpr}
              className="col-span-4 rounded-lg bg-slate-900 py-2.5 text-sm font-bold text-white hover:bg-slate-800"
            >
              = Calculate
            </button>
          </div>

          {tape.length > 0 && (
            <div className="border-t border-slate-100 pt-3">
              <div className="text-[11px] font-semibold text-slate-500 mb-1.5">Recent Tape</div>
              <ul className="space-y-1 text-xs font-mono tabular-nums text-slate-600">
                {tape.slice(0, 4).map((t, i) => (
                  <li
                    key={i}
                    onClick={() => setExpr(String(t.result))}
                    className="flex justify-between cursor-pointer hover:text-slate-900"
                  >
                    <span>{t.expr}</span>
                    <span className="font-semibold text-slate-900">= {t.result.toLocaleString()}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Right: Add Expense & Category Breakdown */}
        <div className="lg:col-span-7 flex flex-col gap-6">
          <form onSubmit={handleAddExpense} className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">Add Shop Expense</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Log rent, food, ride, basura, repairs, or partner draws with categories.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Expense Title</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Shop Lunch / Ride Basura"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                >
                  {EXPENSE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Amount (PKR)</label>
                <input
                  type="number"
                  min={1}
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="e.g. 2000"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums focus:border-slate-900 focus:outline-none"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Paid / Recorded By</label>
                <select
                  value={recordedBy}
                  onChange={(e) => setRecordedBy(e.target.value as Partner | "SHOP")}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                >
                  <option value="SHOP">SHOP COUNTER</option>
                  <option value="BILAL">BILAL</option>
                  <option value="USAMA">USAMA</option>
                  <option value="RANA">RANA</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Optional note..."
                className="flex-1 min-w-[200px] rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
              />
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                <Plus className="w-4 h-4" /> {submitting ? "Adding..." : "Save Expense"}
              </button>
            </div>
          </form>

          {/* Category Breakdown Chart */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 flex-1">
            <h3 className="text-sm font-bold text-slate-900 mb-3">
              Expenses by Category (PKR)
            </h3>
            {expSummary.byCategory.length === 0 ? (
              <div className="h-44 flex items-center justify-center text-xs text-slate-400">
                No expenses recorded yet.
              </div>
            ) : (
              <div className="h-48">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={expSummary.byCategory}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="category" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="total" name="Amount (PKR)" fill="#0f172a" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Saved Expenses Ledger Table */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Saved Shop Expenses ({expenses.length})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Edit or delete any expense entry below.
            </p>
          </div>
        </div>

        {expenses.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">No expenses logged yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                <tr>
                  <th className="py-2.5 px-4">Title</th>
                  <th className="py-2.5 px-3">Category</th>
                  <th className="py-2.5 px-3">Recorded By</th>
                  <th className="py-2.5 px-3">Date</th>
                  <th className="py-2.5 px-3 text-right">Amount</th>
                  <th className="py-2.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {expenses.map((exp) => (
                  <tr key={exp.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4">
                      <div className="font-semibold text-slate-900">{exp.title}</div>
                      {exp.note && <div className="text-[11px] text-slate-500">{exp.note}</div>}
                    </td>
                    <td className="py-2.5 px-3 text-slate-700 font-medium">{exp.category}</td>
                    <td className="py-2.5 px-3 text-slate-700">{exp.recordedBy}</td>
                    <td className="py-2.5 px-3 text-slate-500 font-mono">
                      {new Date(exp.incurredAt).toLocaleDateString()}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-red-700">
                      Rs {exp.amount.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap space-x-2">
                      <button
                        onClick={() => openEdit(exp)}
                        className="inline-flex items-center gap-1 rounded border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        <Pencil className="w-3 h-3" /> Edit
                      </button>
                      <button
                        onClick={() => onDeleteExpense(exp.id)}
                        className="inline-flex items-center gap-1 rounded border border-red-200 px-2 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-50"
                      >
                        <Trash2 className="w-3 h-3" /> Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {editingExpense && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form onSubmit={handleSaveEdit} className="w-full max-w-md space-y-4 rounded-xl bg-white p-6 border border-slate-200 shadow-xl">
            <h3 className="text-base font-bold text-slate-900">Edit Expense</h3>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Title</label>
              <input
                type="text"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
                <select
                  value={editCategory}
                  onChange={(e) => setEditCategory(e.target.value as ExpenseCategory)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  {EXPENSE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Amount (PKR)</label>
                <input
                  type="number"
                  min={1}
                  value={editAmount}
                  onChange={(e) => setEditAmount(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums"
                  required
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Recorded By</label>
              <select
                value={editRecordedBy}
                onChange={(e) => setEditRecordedBy(e.target.value as Partner | "SHOP")}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="SHOP">SHOP COUNTER</option>
                <option value="BILAL">BILAL</option>
                <option value="USAMA">USAMA</option>
                <option value="RANA">RANA</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Note</label>
              <input
                type="text"
                value={editNote}
                onChange={(e) => setEditNote(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setEditingExpense(null)}
                className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white"
              >
                Save Expense
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/server/auth";
import {
  appendAuditLog,
  getSupabaseAdmin,
  readLocalStore,
  writeLocalStore,
} from "@/lib/server/store";
import { EXPENSE_CATEGORIES, ExpenseCategory } from "@/lib/finance";

function normalizeCategory(val: unknown): ExpenseCategory {
  if (typeof val === "string" && (EXPENSE_CATEGORIES as readonly string[]).includes(val)) {
    return val as ExpenseCategory;
  }
  return "Other";
}

export async function POST(req: NextRequest) {
  const session = requireAuth(req);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await req.json();
    const { title, category, amount, recordedBy, note } = body ?? {};
    const amt = Math.round(Number(amount));
    if (typeof title !== "string" || !title.trim() || !Number.isFinite(amt) || amt <= 0) {
      return NextResponse.json({ error: "Title and positive amount are required." }, { status: 400 });
    }

    const cat = normalizeCategory(category);
    const recBy =
      recordedBy === "BILAL" || recordedBy === "USAMA" || recordedBy === "RANA" || recordedBy === "SHOP"
        ? recordedBy
        : session.partner;
    const now = new Date().toISOString();

    const sb = getSupabaseAdmin();
    if (sb) {
      const { error } = await sb.from("expenses").insert({
        title: title.trim(),
        category: cat,
        amount: amt,
        recorded_by: recBy,
        note: note ? String(note).trim() : null,
        incurred_at: now,
      });
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      await sb.from("audit_logs").insert({
        actor: session.partner,
        action: "ADD_EXPENSE",
        details: `Added expense "${title.trim()}" (${cat}) for Rs ${amt.toLocaleString()}.`,
      });
    } else {
      const store = readLocalStore();
      store.expenses.unshift({
        id: crypto.randomUUID(),
        title: title.trim(),
        category: cat,
        amount: amt,
        recordedBy: recBy,
        note: note ? String(note).trim() : null,
        incurredAt: now,
      });
      appendAuditLog(
        store,
        session.partner,
        "ADD_EXPENSE",
        `Added expense "${title.trim()}" (${cat}) — Rs ${amt.toLocaleString()}.`
      );
      writeLocalStore(store);
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Failed to add expense." }, { status: 400 });
  }
}

export async function PATCH(req: NextRequest) {
  const session = requireAuth(req);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await req.json();
    const { id, title, category, amount, recordedBy, note } = body ?? {};
    const amt = Math.round(Number(amount));
    if (typeof id !== "string" || !id || typeof title !== "string" || !title.trim() || !Number.isFinite(amt) || amt <= 0) {
      return NextResponse.json({ error: "Valid expense fields required." }, { status: 400 });
    }

    const cat = normalizeCategory(category);
    const sb = getSupabaseAdmin();
    if (sb) {
      const { error } = await sb
        .from("expenses")
        .update({
          title: title.trim(),
          category: cat,
          amount: amt,
          recorded_by: recordedBy ?? session.partner,
          note: note ? String(note).trim() : null,
        })
        .eq("id", id);
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    } else {
      const store = readLocalStore();
      const idx = store.expenses.findIndex((e) => e.id === id);
      if (idx < 0) return NextResponse.json({ error: "Expense not found." }, { status: 404 });
      store.expenses[idx] = {
        ...store.expenses[idx],
        title: title.trim(),
        category: cat,
        amount: amt,
        recordedBy:
          recordedBy === "BILAL" || recordedBy === "USAMA" || recordedBy === "RANA" || recordedBy === "SHOP"
            ? recordedBy
            : store.expenses[idx].recordedBy,
        note: note ? String(note).trim() : null,
      };
      appendAuditLog(
        store,
        session.partner,
        "EDIT_EXPENSE",
        `Updated expense "${title.trim()}" (${cat}) — Rs ${amt.toLocaleString()}.`
      );
      writeLocalStore(store);
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Failed to update expense." }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  const session = requireAuth(req);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const id = req.nextUrl.searchParams.get("id");
    if (!id) return NextResponse.json({ error: "Expense id is required." }, { status: 400 });

    const sb = getSupabaseAdmin();
    if (sb) {
      const { error } = await sb.from("expenses").delete().eq("id", id);
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    } else {
      const store = readLocalStore();
      const target = store.expenses.find((e) => e.id === id);
      if (!target) return NextResponse.json({ error: "Expense not found." }, { status: 404 });
      store.expenses = store.expenses.filter((e) => e.id !== id);
      appendAuditLog(
        store,
        session.partner,
        "DELETE_EXPENSE",
        `Deleted expense "${target.title}" (Rs ${target.amount.toLocaleString()}).`
      );
      writeLocalStore(store);
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Failed to delete expense." }, { status: 400 });
  }
}

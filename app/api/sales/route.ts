import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { isValidPartner, requireAuth } from "@/lib/server/auth";
import {
  appendAuditLog,
  getSupabaseAdmin,
  readLocalStore,
  writeLocalStore,
} from "@/lib/server/store";

export async function POST(req: NextRequest) {
  const session = requireAuth(req);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await req.json();

    // Branch 1: Follow-up payment on an existing Partial Paid sale
    if (body?.type === "FOLLOW_UP_PAYMENT") {
      const { saleId, amount, recordedBy, note } = body;
      const amt = Math.round(Number(amount));
      if (typeof saleId !== "string" || !Number.isFinite(amt) || amt <= 0) {
        return NextResponse.json({ error: "Valid saleId and positive amount required." }, { status: 400 });
      }
      const partner = isValidPartner(recordedBy) ? recordedBy : session.partner;

      const sb = getSupabaseAdmin();
      if (sb) {
        const { error } = await sb.from("sale_payments").insert({
          sale_id: saleId,
          amount: amt,
          recorded_by: partner,
          note: note ? String(note).trim() : "Follow-up payment",
        });
        if (error) return NextResponse.json({ error: error.message }, { status: 400 });
        await sb.from("audit_logs").insert({
          actor: session.partner,
          action: "PARTIAL_PAYMENT",
          details: `Recorded Rs ${amt.toLocaleString()} follow-up payment on sale ${saleId}.`,
        });
      } else {
        const store = readLocalStore();
        const sale = store.sales.find((s) => s.id === saleId);
        if (!sale) return NextResponse.json({ error: "Sale record not found." }, { status: 404 });

        const remaining = sale.agreedPrice - sale.totalPaid;
        if (amt > remaining) {
          return NextResponse.json(
            { error: `Payment exceeds remaining balance of Rs ${remaining.toLocaleString()}.` },
            { status: 400 }
          );
        }

        const now = new Date().toISOString();
        store.payments.unshift({
          id: crypto.randomUUID(),
          saleId,
          amount: amt,
          recordedBy: partner,
          note: note ? String(note).trim() : "Follow-up payment",
          paidAt: now,
        });

        sale.totalPaid += amt;
        sale.isFullyPaid = sale.totalPaid >= sale.agreedPrice;

        const item = store.items.find((i) => i.id === sale.itemId);
        if (item) {
          item.status = sale.isFullyPaid ? "SOLD" : "PARTIAL_PAID";
        }

        appendAuditLog(
          store,
          session.partner,
          "PARTIAL_PAYMENT",
          `Collected Rs ${amt.toLocaleString()} for "${item?.modelName ?? sale.itemId}" (Remaining: Rs ${(sale.agreedPrice - sale.totalPaid).toLocaleString()}).`
        );
        writeLocalStore(store);
      }

      return NextResponse.json({ ok: true });
    }

    // Branch 2: New Sale Record
    const { itemId, soldBy, agreedPrice, initialPaid, customerNote } = body ?? {};
    const partner = isValidPartner(soldBy) ? soldBy : session.partner;
    const agreed = Math.round(Number(agreedPrice));
    const paid = Math.round(Number(initialPaid));

    if (typeof itemId !== "string" || !itemId) {
      return NextResponse.json({ error: "MODEL_NOT_FOUND" }, { status: 400 });
    }
    if (!Number.isFinite(agreed) || agreed <= 0) {
      return NextResponse.json({ error: "Agreed selling price must be greater than 0." }, { status: 400 });
    }
    if (!Number.isFinite(paid) || paid < 0 || paid > agreed) {
      return NextResponse.json({ error: "Paid amount must be between 0 and agreed price." }, { status: 400 });
    }

    const sb = getSupabaseAdmin();
    if (sb) {
      const { error } = await sb.rpc("record_sale", {
        p_item_id: itemId,
        p_sold_by: partner,
        p_agreed_price: agreed,
        p_initial_paid: paid,
        p_customer_note: customerNote ? String(customerNote).trim() : null,
      });
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });

      const { data: itemMeta } = await sb
        .from("inventory_items")
        .select("batch_id, model_name")
        .eq("id", itemId)
        .single();

      if (itemMeta?.batch_id) {
        const { count: nonSoldCount } = await sb
          .from("inventory_items")
          .select("*", { count: "exact", head: true })
          .eq("batch_id", itemMeta.batch_id)
          .neq("status", "SOLD");
        if ((nonSoldCount ?? 1) === 0) {
          await sb
            .from("batches")
            .update({ status: "CLOSED", closed_at: new Date().toISOString() })
            .eq("id", itemMeta.batch_id)
            .eq("status", "ONGOING");
        }
      }

      await sb.from("audit_logs").insert({
        actor: session.partner,
        action: "RECORD_SALE",
        details: `${partner} recorded sale of "${itemMeta?.model_name ?? itemId}" for Rs ${agreed.toLocaleString()} (Paid: Rs ${paid.toLocaleString()}).`,
      });
    } else {
      const store = readLocalStore();
      const item = store.items.find((i) => i.id === itemId);
      if (!item) return NextResponse.json({ error: "MODEL_NOT_FOUND" }, { status: 404 });
      if (item.status !== "AVAILABLE") {
        return NextResponse.json(
          { error: "This phone is already sold or locked by another partner." },
          { status: 409 }
        );
      }

      const now = new Date().toISOString();
      const saleId = crypto.randomUUID();
      const isFullyPaid = paid >= agreed;
      item.status = isFullyPaid ? "SOLD" : "PARTIAL_PAID";

      store.sales.unshift({
        id: saleId,
        itemId: item.id,
        batchId: item.batchId,
        soldBy: partner,
        customerNote: customerNote ? String(customerNote).trim() : null,
        agreedPrice: agreed,
        totalPaid: paid,
        isFullyPaid,
        soldAt: now,
      });

      if (paid > 0) {
        store.payments.unshift({
          id: crypto.randomUUID(),
          saleId,
          amount: paid,
          recordedBy: partner,
          note: "Initial sale payment",
          paidAt: now,
        });
      }

      const batchItems = store.items.filter((i) => i.batchId === item.batchId);
      if (batchItems.length > 0 && batchItems.every((i) => i.status === "SOLD")) {
        const batch = store.batches.find((b) => b.id === item.batchId);
        if (batch && batch.status === "ONGOING") {
          batch.status = "CLOSED";
          batch.closedAt = now;
        }
      }

      appendAuditLog(
        store,
        session.partner,
        "RECORD_SALE",
        `${partner} sold "${item.modelName}" for Rs ${agreed.toLocaleString()} (Paid: Rs ${paid.toLocaleString()}).`
      );
      writeLocalStore(store);
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Failed to record sale." }, { status: 400 });
  }
}

export async function PATCH(req: NextRequest) {
  const session = requireAuth(req);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await req.json();
    const { id, soldBy, agreedPrice, totalPaid, customerNote, soldAt } = body ?? {};
    if (typeof id !== "string" || !id) {
      return NextResponse.json({ error: "Sale id is required." }, { status: 400 });
    }

    const agreed = Math.round(Number(agreedPrice));
    const paid = Math.round(Number(totalPaid));
    if (!Number.isFinite(agreed) || agreed <= 0) {
      return NextResponse.json({ error: "Valid agreed price is required." }, { status: 400 });
    }
    if (!Number.isFinite(paid) || paid < 0 || paid > agreed) {
      return NextResponse.json({ error: "Paid amount must be between 0 and agreed price." }, { status: 400 });
    }

    const sb = getSupabaseAdmin();
    if (sb) {
      const updates: Record<string, unknown> = {
        agreed_price: agreed,
        total_paid: paid,
        customer_note: customerNote ? String(customerNote).trim() : null,
      };
      if (isValidPartner(soldBy)) updates.sold_by = soldBy;
      if (typeof soldAt === "string" && soldAt) updates.sold_at = soldAt;

      const { data: updatedSale, error } = await sb
        .from("sales")
        .update(updates)
        .eq("id", id)
        .select()
        .single();
      if (error || !updatedSale) {
        return NextResponse.json({ error: error?.message ?? "Sale not found" }, { status: 400 });
      }

      await sb
        .from("inventory_items")
        .update({ status: paid >= agreed ? "SOLD" : "PARTIAL_PAID" })
        .eq("id", updatedSale.item_id);

      await sb.from("audit_logs").insert({
        actor: session.partner,
        action: "EDIT_SALE",
        details: `Edited sale ${id}: Agreed Rs ${agreed.toLocaleString()}, Paid Rs ${paid.toLocaleString()}.`,
      });
    } else {
      const store = readLocalStore();
      const sale = store.sales.find((s) => s.id === id);
      if (!sale) return NextResponse.json({ error: "Sale record not found." }, { status: 404 });

      sale.soldBy = isValidPartner(soldBy) ? soldBy : sale.soldBy;
      sale.agreedPrice = agreed;
      sale.totalPaid = paid;
      sale.isFullyPaid = paid >= agreed;
      sale.customerNote = customerNote !== undefined ? (customerNote ? String(customerNote).trim() : null) : sale.customerNote;
      if (typeof soldAt === "string" && soldAt) sale.soldAt = soldAt;

      const item = store.items.find((i) => i.id === sale.itemId);
      if (item) {
        item.status = sale.isFullyPaid ? "SOLD" : "PARTIAL_PAID";
      }

      appendAuditLog(
        store,
        session.partner,
        "EDIT_SALE",
        `Edited sale for "${item?.modelName ?? sale.itemId}": Agreed Rs ${agreed.toLocaleString()}, Paid Rs ${paid.toLocaleString()}, Partner ${sale.soldBy}.`
      );
      writeLocalStore(store);
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Failed to update sale." }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  const session = requireAuth(req);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const id = req.nextUrl.searchParams.get("id");
    if (!id) return NextResponse.json({ error: "Sale id is required." }, { status: 400 });

    const sb = getSupabaseAdmin();
    if (sb) {
      const { data: saleRow } = await sb
        .from("sales")
        .select("item_id, batch_id")
        .eq("id", id)
        .single();
      const { error } = await sb.from("sales").delete().eq("id", id);
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      if (saleRow?.item_id) {
        await sb.from("inventory_items").update({ status: "AVAILABLE" }).eq("id", saleRow.item_id);
      }
      if (saleRow?.batch_id) {
        await sb
          .from("batches")
          .update({ status: "ONGOING", closed_at: null })
          .eq("id", saleRow.batch_id)
          .eq("status", "CLOSED");
      }
      await sb.from("audit_logs").insert({
        actor: session.partner,
        action: "DELETE_SALE",
        details: `Deleted sale ${id} and restored unit to AVAILABLE stock.`,
      });
    } else {
      const store = readLocalStore();
      const sale = store.sales.find((s) => s.id === id);
      if (!sale) return NextResponse.json({ error: "Sale record not found." }, { status: 404 });

      const item = store.items.find((i) => i.id === sale.itemId);
      if (item) {
        item.status = "AVAILABLE";
      }
      // If batch was auto-closed, reopen it since an item is now unsold
      const batch = store.batches.find((b) => b.id === sale.batchId);
      if (batch && batch.status === "CLOSED") {
        batch.status = "ONGOING";
        batch.closedAt = null;
      }

      store.sales = store.sales.filter((s) => s.id !== id);
      store.payments = store.payments.filter((p) => p.saleId !== id);

      appendAuditLog(
        store,
        session.partner,
        "DELETE_SALE",
        `Deleted sale of "${item?.modelName ?? sale.itemId}" (Rs ${sale.agreedPrice.toLocaleString()}) and restored unit to AVAILABLE stock.`
      );
      writeLocalStore(store);
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Failed to delete sale." }, { status: 400 });
  }
}

import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/server/auth";
import {
  appendAuditLog,
  getSupabaseAdmin,
  readLocalStore,
  writeLocalStore,
} from "@/lib/server/store";
import { ItemStatus } from "@/lib/finance";

export async function POST(req: NextRequest) {
  const session = requireAuth(req);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await req.json();
    const { batchId, items } = body ?? {};
    if (!Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ error: "At least one item is required." }, { status: 400 });
    }

    const sb = getSupabaseAdmin();
    const store = readLocalStore();
    let targetBatchId = typeof batchId === "string" && batchId ? batchId : "";

    if (!targetBatchId) {
      if (sb) {
        const { data: ongoingRow } = await sb
          .from("batches")
          .select("id")
          .eq("status", "ONGOING")
          .order("created_at", { ascending: false })
          .limit(1)
          .single();
        targetBatchId = ongoingRow?.id ?? "";
      } else {
        targetBatchId = store.batches.find((b) => b.status === "ONGOING")?.id ?? "";
      }
    }

    if (!targetBatchId) {
      return NextResponse.json({ error: "No target batch found." }, { status: 400 });
    }

    const now = new Date().toISOString();
    const createdItems = items.map((raw) => {
      const modelName = String(raw.modelName ?? "").trim();
      const buyingPrice = Math.max(0, Math.round(Number(raw.buyingPrice) || 0));
      return {
        id: crypto.randomUUID(),
        batchId: targetBatchId,
        modelName: modelName || "UNIDENTIFIED MODEL",
        imei1: raw.imei1 ? String(raw.imei1).trim() : null,
        imei2: raw.imei2 ? String(raw.imei2).trim() : null,
        notes: raw.notes ? String(raw.notes).trim() : null,
        buyingPrice,
        status: "AVAILABLE" as ItemStatus,
        needsAttention: buyingPrice <= 0 || !modelName || modelName.startsWith("UNIDENTIFIED MODEL"),
        createdAt: now,
      };
    });

    if (sb) {
      const { error } = await sb.from("inventory_items").insert(
        createdItems.map((i) => ({
          id: i.id,
          batch_id: i.batchId,
          model_name: i.modelName,
          imei_1: i.imei1,
          imei_2: i.imei2,
          notes: i.notes,
          buying_price: i.buyingPrice,
          status: i.status,
        }))
      );
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      await sb.from("audit_logs").insert({
        actor: session.partner,
        action: "ADD_STOCK",
        details: `Added ${createdItems.length} mobile unit(s) to batch.`,
      });
    } else {
      store.items.push(...createdItems);
      appendAuditLog(
        store,
        session.partner,
        "ADD_STOCK",
        `Added ${createdItems.length} mobile unit(s): ${createdItems[0].modelName}${createdItems.length > 1 ? ` +${createdItems.length - 1} more` : ""}`
      );
      writeLocalStore(store);
    }

    return NextResponse.json({ ok: true, count: createdItems.length });
  } catch {
    return NextResponse.json({ error: "Failed to add inventory items." }, { status: 400 });
  }
}

export async function PATCH(req: NextRequest) {
  const session = requireAuth(req);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await req.json();
    const { id, modelName, buyingPrice, imei1, imei2, notes, status } = body ?? {};
    if (typeof id !== "string" || !id) {
      return NextResponse.json({ error: "Item id is required." }, { status: 400 });
    }

    const sb = getSupabaseAdmin();
    if (sb) {
      const updates: Record<string, unknown> = {};
      if (typeof modelName === "string" && modelName.trim()) updates.model_name = modelName.trim();
      if (buyingPrice !== undefined) updates.buying_price = Math.max(0, Math.round(Number(buyingPrice) || 0));
      if (imei1 !== undefined) updates.imei_1 = imei1 ? String(imei1).trim() : null;
      if (imei2 !== undefined) updates.imei_2 = imei2 ? String(imei2).trim() : null;
      if (notes !== undefined) updates.notes = notes ? String(notes).trim() : null;
      if (status && ["AVAILABLE", "PARTIAL_PAID", "SOLD"].includes(status)) updates.status = status;

      const { error } = await sb.from("inventory_items").update(updates).eq("id", id);
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      await sb.from("audit_logs").insert({
        actor: session.partner,
        action: "EDIT_STOCK",
        details: `Updated stock item ${modelName ?? id}.`,
      });
    } else {
      const store = readLocalStore();
      const idx = store.items.findIndex((i) => i.id === id);
      if (idx < 0) return NextResponse.json({ error: "Item not found." }, { status: 404 });

      const current = store.items[idx];
      const nextModel =
        typeof modelName === "string" && modelName.trim() ? modelName.trim() : current.modelName;
      const nextPrice =
        buyingPrice !== undefined
          ? Math.max(0, Math.round(Number(buyingPrice) || 0))
          : current.buyingPrice;

      store.items[idx] = {
        ...current,
        modelName: nextModel,
        buyingPrice: nextPrice,
        imei1: imei1 !== undefined ? (imei1 ? String(imei1).trim() : null) : current.imei1,
        imei2: imei2 !== undefined ? (imei2 ? String(imei2).trim() : null) : current.imei2,
        notes: notes !== undefined ? (notes ? String(notes).trim() : null) : current.notes,
        status:
          status && ["AVAILABLE", "PARTIAL_PAID", "SOLD"].includes(status)
            ? status
            : current.status,
        needsAttention: nextPrice <= 0 || nextModel.startsWith("UNIDENTIFIED MODEL"),
      };

      appendAuditLog(
        store,
        session.partner,
        "EDIT_STOCK",
        `Updated "${nextModel}" (Buy: Rs ${nextPrice.toLocaleString()}).`
      );
      writeLocalStore(store);
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Failed to update item." }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  const session = requireAuth(req);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const id = req.nextUrl.searchParams.get("id");
    if (!id) return NextResponse.json({ error: "Item id is required." }, { status: 400 });

    const sb = getSupabaseAdmin();
    if (sb) {
      const { error } = await sb.from("inventory_items").delete().eq("id", id);
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      await sb.from("audit_logs").insert({
        actor: session.partner,
        action: "DELETE_STOCK",
        details: `Deleted stock item ${id}.`,
      });
    } else {
      const store = readLocalStore();
      const target = store.items.find((i) => i.id === id);
      if (!target) return NextResponse.json({ error: "Item not found." }, { status: 404 });

      store.items = store.items.filter((i) => i.id !== id);
      // Clean up any linked sale/payments if deleting item directly
      const linkedSaleIds = new Set(store.sales.filter((s) => s.itemId === id).map((s) => s.id));
      store.sales = store.sales.filter((s) => s.itemId !== id);
      store.payments = store.payments.filter((p) => !linkedSaleIds.has(p.saleId));

      appendAuditLog(
        store,
        session.partner,
        "DELETE_STOCK",
        `Deleted "${target.modelName}" (Buy: Rs ${target.buyingPrice.toLocaleString()}).`
      );
      writeLocalStore(store);
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Failed to delete item." }, { status: 400 });
  }
}

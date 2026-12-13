import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/server/auth";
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
    const { batchName, oldBatchId, newItems } = body ?? {};
    const itemsToInsert = Array.isArray(newItems) ? newItems : [];
    const now = new Date().toISOString();

    const sb = getSupabaseAdmin();
    if (sb) {
      let unsoldCount = 0;
      if (typeof oldBatchId === "string" && oldBatchId) {
        const { count } = await sb
          .from("inventory_items")
          .select("*", { count: "exact", head: true })
          .eq("batch_id", oldBatchId)
          .eq("status", "AVAILABLE");
        unsoldCount = count ?? 0;
      }

      const label =
        (typeof batchName === "string" && batchName.trim()
          ? batchName.trim()
          : `Batch ${new Date().toLocaleDateString()}`) +
        (unsoldCount > 0 ? ` (${unsoldCount} Unsold Rollover)` : "");

      const { data: created, error } = await sb
        .from("batches")
        .insert({ name: label, status: "ONGOING", rollover_unsold_count: unsoldCount })
        .select()
        .single();

      if (error || !created) {
        return NextResponse.json({ error: error?.message ?? "Failed to create batch" }, { status: 400 });
      }

      if (typeof oldBatchId === "string" && oldBatchId) {
        await sb
          .from("inventory_items")
          .update({ batch_id: created.id, origin_batch_id: oldBatchId })
          .eq("batch_id", oldBatchId)
          .eq("status", "AVAILABLE");

        await sb
          .from("batches")
          .update({ status: "CLOSED", closed_at: now })
          .eq("id", oldBatchId);
      }

      if (itemsToInsert.length > 0) {
        await sb.from("inventory_items").insert(
          itemsToInsert.map((r) => ({
            batch_id: created.id,
            model_name: String(r.modelName ?? "").trim() || "UNIDENTIFIED MODEL",
            buying_price: Math.max(0, Math.round(Number(r.buyingPrice) || 0)),
            imei_1: r.imei1 ? String(r.imei1).trim() : null,
            imei_2: r.imei2 ? String(r.imei2).trim() : null,
            notes: r.notes ? String(r.notes).trim() : null,
          }))
        );
      }

      await sb.from("audit_logs").insert({
        actor: session.partner,
        action: "NEW_BATCH",
        details: `Created batch "${label}" with ${itemsToInsert.length} new items and ${unsoldCount} rolled over.`,
      });
    } else {
      const store = readLocalStore();
      let unsoldCount = 0;
      if (typeof oldBatchId === "string" && oldBatchId) {
        unsoldCount = store.items.filter(
          (i) => i.batchId === oldBatchId && i.status === "AVAILABLE"
        ).length;
      }

      const label =
        (typeof batchName === "string" && batchName.trim()
          ? batchName.trim()
          : `Batch ${new Date().toLocaleDateString()}`) +
        (unsoldCount > 0 ? ` (${unsoldCount} Unsold Rollover)` : "");

      const newBatchId = crypto.randomUUID();
      store.batches.unshift({
        id: newBatchId,
        name: label,
        status: "ONGOING",
        rolloverUnsoldCount: unsoldCount,
        createdAt: now,
      });

      if (typeof oldBatchId === "string" && oldBatchId) {
        for (const item of store.items) {
          if (item.batchId === oldBatchId && item.status === "AVAILABLE") {
            item.originBatchId = oldBatchId;
            item.batchId = newBatchId;
          }
        }
        const oldBatch = store.batches.find((b) => b.id === oldBatchId);
        if (oldBatch) {
          oldBatch.status = "CLOSED";
          oldBatch.closedAt = now;
        }
      }

      for (const raw of itemsToInsert) {
        const modelName = String(raw.modelName ?? "").trim() || "UNIDENTIFIED MODEL";
        const buyingPrice = Math.max(0, Math.round(Number(raw.buyingPrice) || 0));
        store.items.push({
          id: crypto.randomUUID(),
          batchId: newBatchId,
          modelName,
          buyingPrice,
          imei1: raw.imei1 ? String(raw.imei1).trim() : null,
          imei2: raw.imei2 ? String(raw.imei2).trim() : null,
          notes: raw.notes ? String(raw.notes).trim() : null,
          status: "AVAILABLE",
          needsAttention: buyingPrice <= 0 || modelName.startsWith("UNIDENTIFIED MODEL"),
          createdAt: now,
        });
      }

      appendAuditLog(
        store,
        session.partner,
        "NEW_BATCH",
        `Started "${label}" (${itemsToInsert.length} new units, ${unsoldCount} carried over).`
      );
      writeLocalStore(store);
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Failed to create batch." }, { status: 400 });
  }
}

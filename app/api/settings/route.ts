import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/server/auth";
import { appendAuditLog, readLocalStore, writeLocalStore } from "@/lib/server/store";

export async function PATCH(req: NextRequest) {
  const session = requireAuth(req);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await req.json();
    const lowStock = Math.max(0, Math.round(Number(body?.lowStockThreshold) || 0));
    const minMargin = Number(body?.minProfitMarginPercent);
    if (!Number.isFinite(minMargin)) {
      return NextResponse.json({ error: "Invalid threshold values." }, { status: 400 });
    }

    const store = readLocalStore();
    store.thresholds = {
      lowStockThreshold: lowStock,
      minProfitMarginPercent: minMargin,
    };
    appendAuditLog(
      store,
      session.partner,
      "UPDATE_THRESHOLDS",
      `Set low-stock threshold to ${lowStock} units and min margin alert to ${minMargin}%.`
    );
    writeLocalStore(store);

    return NextResponse.json({ ok: true, thresholds: store.thresholds });
  } catch {
    return NextResponse.json({ error: "Failed to update settings." }, { status: 400 });
  }
}

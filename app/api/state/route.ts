import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/server/auth";
import { getStorageMode, readStore } from "@/lib/server/store";

export async function GET(req: NextRequest) {
  const session = requireAuth(req);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const store = await readStore();
  return NextResponse.json({
    partner: session.partner,
    storageMode: getStorageMode(),
    batches: store.batches,
    items: store.items,
    sales: store.sales,
    payments: store.payments,
    expenses: store.expenses,
    thresholds: store.thresholds,
    auditLogs: store.auditLogs,
  });
}

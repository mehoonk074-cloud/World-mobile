import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { createClient, SupabaseClient } from "@supabase/supabase-js";
import {
  AlertThresholds,
  AuditLogRecord,
  BatchRecord,
  ExpenseRecord,
  InventoryItemRecord,
  Partner,
  SalePaymentRecord,
  SaleRecord,
} from "@/lib/finance";
import { parseStockWorkbookDetailed } from "@/lib/excelImport";

export interface ErpStoreData {
  passcodeHash: string | null;
  batches: BatchRecord[];
  items: InventoryItemRecord[];
  sales: SaleRecord[];
  payments: SalePaymentRecord[];
  expenses: ExpenseRecord[];
  auditLogs: AuditLogRecord[];
  thresholds: AlertThresholds;
}

const DATA_DIR = path.resolve(process.cwd(), ".data");
const STORE_PATH = path.resolve(DATA_DIR, "erp-store.json");
const SEED_CSV_PATH = path.resolve(
  process.cwd(),
  "public/assets/aistudio/WORLD_MOBILE_EXCHANGE_2.1_54857172.csv"
);

function getSupabaseAdmin(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false } });
}

export function getStorageMode(): "supabase" | "server-file" {
  return getSupabaseAdmin() ? "supabase" : "server-file";
}

function createSeededStore(): ErpStoreData {
  const batchId = crypto.randomUUID();
  const now = new Date().toISOString();

  const batches: BatchRecord[] = [
    {
      id: batchId,
      name: "Current Ongoing Stock (World Mobile Exchange)",
      status: "ONGOING",
      rolloverUnsoldCount: 0,
      createdAt: now,
    },
  ];

  const items: InventoryItemRecord[] = [];
  const sales: SaleRecord[] = [];
  const payments: SalePaymentRecord[] = [];
  const expenses: ExpenseRecord[] = [];

  if (fs.existsSync(SEED_CSV_PATH)) {
    const csvText = fs.readFileSync(SEED_CSV_PATH, "utf8");
    const parsed = parseStockWorkbookDetailed(csvText);

    for (const row of parsed.items) {
      const itemId = crypto.randomUUID();
      let status: InventoryItemRecord["status"] = "AVAILABLE";

      if (row.preSold) {
        status = row.preSold.totalPaid >= row.preSold.agreedPrice ? "SOLD" : "PARTIAL_PAID";
        const saleId = crypto.randomUUID();
        sales.push({
          id: saleId,
          itemId,
          batchId,
          soldBy: row.preSold.soldBy,
          customerNote: row.preSold.customerNote ?? null,
          agreedPrice: row.preSold.agreedPrice,
          totalPaid: row.preSold.totalPaid,
          isFullyPaid: row.preSold.totalPaid >= row.preSold.agreedPrice,
          soldAt: now,
        });
        if (row.preSold.totalPaid > 0) {
          payments.push({
            id: crypto.randomUUID(),
            saleId,
            amount: row.preSold.totalPaid,
            recordedBy: row.preSold.soldBy,
            note: "Seeded from sheet",
            paidAt: now,
          });
        }
      }

      items.push({
        id: itemId,
        batchId,
        modelName: row.modelName,
        imei1: row.imei1 ?? null,
        imei2: row.imei2 ?? null,
        notes: row.notes ?? null,
        buyingPrice: row.buyingPrice,
        status,
        needsAttention: row.hasMissingPrice || row.hasMissingModel,
        createdAt: now,
      });
    }

    for (const exp of parsed.expenses) {
      expenses.push({
        id: crypto.randomUUID(),
        title: exp.title,
        category: exp.category,
        amount: exp.amount,
        recordedBy: exp.recordedBy,
        note: exp.note ?? null,
        incurredAt: now,
      });
    }
  }

  return {
    passcodeHash: null,
    batches,
    items,
    sales,
    payments,
    expenses,
    auditLogs: [
      {
        id: crypto.randomUUID(),
        actor: "BILAL",
        action: "SYSTEM_SEED",
        details: `Seeded ${items.length} mobile units, ${sales.length} sales, and ${expenses.length} shop expenses from WORLD_MOBILE_EXCHANGE_2.1 CSV.`,
        createdAt: now,
      },
    ],
    thresholds: {
      lowStockThreshold: 5,
      minProfitMarginPercent: 10,
    },
  };
}

export function readLocalStore(): ErpStoreData {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(STORE_PATH)) {
    const seeded = createSeededStore();
    fs.writeFileSync(STORE_PATH, JSON.stringify(seeded, null, 2), "utf8");
    return seeded;
  }
  const raw = fs.readFileSync(STORE_PATH, "utf8");
  return JSON.parse(raw) as ErpStoreData;
}

export function writeLocalStore(data: ErpStoreData): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(STORE_PATH, JSON.stringify(data, null, 2), "utf8");
}

export function appendAuditLog(
  store: ErpStoreData,
  actor: Partner,
  action: string,
  details: string
): void {
  store.auditLogs.unshift({
    id: crypto.randomUUID(),
    actor,
    action,
    details,
    createdAt: new Date().toISOString(),
  });
  if (store.auditLogs.length > 250) {
    store.auditLogs = store.auditLogs.slice(0, 250);
  }
}

async function seedSupabaseIfEmpty(sb: SupabaseClient): Promise<void> {
  const { count, error } = await sb
    .from("batches")
    .select("*", { count: "exact", head: true });
  if (error || (count ?? 0) > 0) return;

  const seeded = createSeededStore();
  if (seeded.batches.length === 0) return;

  await sb.from("batches").insert(
    seeded.batches.map((b) => ({
      id: b.id,
      name: b.name,
      status: b.status,
      rollover_unsold_count: b.rolloverUnsoldCount,
      created_at: b.createdAt,
      closed_at: b.closedAt ?? null,
    }))
  );

  if (seeded.items.length > 0) {
    await sb.from("inventory_items").insert(
      seeded.items.map((i) => ({
        id: i.id,
        batch_id: i.batchId,
        origin_batch_id: i.originBatchId ?? null,
        model_name: i.modelName,
        imei_1: i.imei1 ?? null,
        imei_2: i.imei2 ?? null,
        notes: i.notes ?? null,
        buying_price: i.buyingPrice,
        status: i.status,
        created_at: i.createdAt,
      }))
    );
  }

  if (seeded.sales.length > 0) {
    await sb.from("sales").insert(
      seeded.sales.map((s) => ({
        id: s.id,
        item_id: s.itemId,
        batch_id: s.batchId,
        sold_by: s.soldBy,
        customer_note: s.customerNote ?? null,
        agreed_price: s.agreedPrice,
        total_paid: s.totalPaid,
        sold_at: s.soldAt,
      }))
    );
  }

  if (seeded.payments.length > 0) {
    await sb.from("sale_payments").insert(
      seeded.payments.map((p) => ({
        id: p.id,
        sale_id: p.saleId,
        amount: p.amount,
        recorded_by: p.recordedBy,
        note: p.note ?? null,
        paid_at: p.paidAt,
      }))
    );
  }

  if (seeded.expenses.length > 0) {
    await sb.from("expenses").insert(
      seeded.expenses.map((e) => ({
        id: e.id,
        title: e.title,
        category: e.category,
        amount: e.amount,
        recorded_by: e.recordedBy,
        note: e.note ?? null,
        incurred_at: e.incurredAt,
      }))
    );
  }

  if (seeded.auditLogs.length > 0) {
    await sb.from("audit_logs").insert(
      seeded.auditLogs.map((a) => ({
        id: a.id,
        actor: a.actor,
        action: a.action,
        details: a.details,
        created_at: a.createdAt,
      }))
    );
  }
}

export async function readStore(): Promise<ErpStoreData> {
  const sb = getSupabaseAdmin();
  if (!sb) {
    return readLocalStore();
  }

  await seedSupabaseIfEmpty(sb);

  // When Supabase service role is configured, fetch live tables from Supabase
  const [
    { data: bRows },
    { data: iRows },
    { data: sRows },
    { data: pRows },
    { data: eRows },
    { data: aRows },
  ] = await Promise.all([
    sb.from("batches").select("*").order("created_at", { ascending: false }),
    sb.from("inventory_items").select("*").order("created_at", { ascending: true }),
    sb.from("sales").select("*").order("sold_at", { ascending: false }),
    sb.from("sale_payments").select("*").order("paid_at", { ascending: false }),
    sb.from("expenses").select("*").order("incurred_at", { ascending: false }),
    sb.from("audit_logs").select("*").order("created_at", { ascending: false }).limit(200),
  ]);

  const localMeta = readLocalStore();

  return {
    passcodeHash: localMeta.passcodeHash,
    thresholds: localMeta.thresholds,
    batches: (bRows ?? []).map((b) => ({
      id: b.id,
      name: b.name,
      status: b.status,
      rolloverUnsoldCount: Number(b.rollover_unsold_count ?? 0),
      createdAt: b.created_at,
      closedAt: b.closed_at,
    })),
    items: (iRows ?? []).map((r) => ({
      id: r.id,
      batchId: r.batch_id,
      originBatchId: r.origin_batch_id,
      modelName: r.model_name,
      imei1: r.imei_1,
      imei2: r.imei_2,
      notes: r.notes,
      buyingPrice: Number(r.buying_price),
      status: r.status,
      needsAttention: Number(r.buying_price) <= 0 || r.model_name.startsWith("UNIDENTIFIED MODEL"),
      createdAt: r.created_at,
    })),
    sales: (sRows ?? []).map((s) => ({
      id: s.id,
      itemId: s.item_id,
      batchId: s.batch_id,
      soldBy: s.sold_by,
      customerNote: s.customer_note,
      agreedPrice: Number(s.agreed_price),
      totalPaid: Number(s.total_paid),
      isFullyPaid: Boolean(s.is_fully_paid),
      soldAt: s.sold_at,
    })),
    payments: (pRows ?? []).map((p) => ({
      id: p.id,
      saleId: p.sale_id,
      amount: Number(p.amount),
      recordedBy: p.recorded_by,
      note: p.note,
      paidAt: p.paid_at,
    })),
    expenses: (eRows ?? []).map((e) => ({
      id: e.id,
      title: e.title,
      category: e.category,
      amount: Number(e.amount),
      recordedBy: e.recorded_by,
      note: e.note,
      incurredAt: e.incurred_at,
    })),
    auditLogs: (aRows ?? []).map((a) => ({
      id: a.id,
      actor: a.actor,
      action: a.action,
      details: a.details,
      createdAt: a.created_at,
    })),
  };
}

export { getSupabaseAdmin };

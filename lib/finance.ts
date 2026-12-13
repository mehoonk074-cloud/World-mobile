import Decimal from "decimal.js";

export type Partner = "BILAL" | "USAMA" | "RANA";
export type ItemStatus = "AVAILABLE" | "PARTIAL_PAID" | "SOLD";
export type BatchStatus = "ONGOING" | "CLOSED";

export const EXPENSE_CATEGORIES = [
  "Food & Tea",
  "Ride & Fuel",
  "Shop Rent",
  "Basura / Commission",
  "Repair / Parts",
  "Lost / Damage",
  "Partner Draw",
  "Other",
] as const;

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export interface BatchRecord {
  id: string;
  name: string;
  status: BatchStatus;
  rolloverUnsoldCount: number;
  createdAt: string;
  closedAt?: string | null;
}

export interface InventoryItemRecord {
  id: string;
  batchId: string;
  originBatchId?: string | null;
  modelName: string;
  imei1?: string | null;
  imei2?: string | null;
  notes?: string | null;
  buyingPrice: number; // integer PKR
  status: ItemStatus;
  needsAttention?: boolean;
  createdAt?: string;
}

export interface SaleRecord {
  id: string;
  itemId: string;
  batchId: string;
  soldBy: Partner;
  customerNote?: string | null;
  agreedPrice: number; // integer PKR
  totalPaid: number;   // integer PKR
  isFullyPaid: boolean;
  soldAt: string;
}

export interface SalePaymentRecord {
  id: string;
  saleId: string;
  amount: number;
  recordedBy: Partner;
  note?: string | null;
  paidAt: string;
}

export interface ExpenseRecord {
  id: string;
  title: string;
  category: ExpenseCategory;
  amount: number; // integer PKR
  recordedBy: Partner | "SHOP";
  note?: string | null;
  incurredAt: string;
}

export interface AuditLogRecord {
  id: string;
  actor: Partner;
  action: string;
  details: string;
  createdAt: string;
}

export interface AlertThresholds {
  lowStockThreshold: number;
  minProfitMarginPercent: number;
}

export interface BatchSummary {
  batchId: string;
  status: BatchStatus;
  totalUnits: number;
  soldUnits: number;       // SOLD + PARTIAL_PAID (locked)
  unsoldUnits: number;     // AVAILABLE
  totalPurchased: number;  // Sum of all buying prices in batch
  totalSoldAgreed: number; // Sum of agreed_price for sold/locked items
  totalCashReceived: number;
  totalPendingReceivable: number;
  costOfSoldItems: number;
  unsoldStockValue: number;
  cashFlowProfitLoss: number; // Rule 1-B: Total Sold - Total Batch Cost
  realizedProfit: number;     // Total Sold - Cost of Sold Items
  profitLossPercent: number;  // Rule 2-A
}

export interface PartnerPerformance {
  partner: Partner;
  unitsSold: number;
  totalSales: number;
  totalCost: number;
  totalProfit: number;
  avgProfitPerPhone: number;
  cashCollected: number;
  pendingReceivables: number;
}

export interface ExpenseSummary {
  totalExpenses: number;
  count: number;
  byCategory: Array<{ category: ExpenseCategory; total: number; count: number }>;
}

export interface DayEndSummary {
  dateLabel: string;
  unitsSoldToday: number;
  totalSalesAgreedToday: number;
  cashCollectedToday: number;
  newReceivablesToday: number;
  expensesToday: number;
  netDrawerCashToday: number;
  byPartner: Array<{
    partner: Partner;
    units: number;
    salesAgreed: number;
    profit: number;
  }>;
}

export interface BusinessPLPoint {
  step: string;
  modelName: string;
  soldBy: Partner;
  salePrice: number;
  buyCost: number;
  itemProfit: number;
  cumulativeSold: number;
  cumulativeSoldCost: number;
  cumulativeRealizedProfit: number;
  cashFlowPL: number;
  marginPercent: number;
}

export function calculateBatchSummary(
  batchId: string,
  status: BatchStatus,
  items: InventoryItemRecord[],
  sales: SaleRecord[]
): BatchSummary {
  const batchItems = items.filter((i) => i.batchId === batchId);
  const saleByItemId = new Map(sales.map((s) => [s.itemId, s]));

  let totalPurchased = new Decimal(0);
  let totalSoldAgreed = new Decimal(0);
  let totalCashReceived = new Decimal(0);
  let costOfSoldItems = new Decimal(0);
  let unsoldStockValue = new Decimal(0);
  let soldUnits = 0;
  let unsoldUnits = 0;

  for (const item of batchItems) {
    const buy = new Decimal(item.buyingPrice || 0);
    totalPurchased = totalPurchased.plus(buy);

    const sale = saleByItemId.get(item.id);
    if (sale) {
      soldUnits++;
      totalSoldAgreed = totalSoldAgreed.plus(sale.agreedPrice);
      totalCashReceived = totalCashReceived.plus(sale.totalPaid);
      costOfSoldItems = costOfSoldItems.plus(buy);
    } else {
      unsoldUnits++;
      unsoldStockValue = unsoldStockValue.plus(buy);
    }
  }

  const cashFlowProfitLoss = totalSoldAgreed.minus(totalPurchased);
  const realizedProfit = totalSoldAgreed.minus(costOfSoldItems);
  const totalPendingReceivable = totalSoldAgreed.minus(totalCashReceived);

  let profitLossPercent = new Decimal(0);
  if (status === "CLOSED") {
    if (totalPurchased.gt(0)) {
      profitLossPercent = cashFlowProfitLoss.div(totalPurchased).times(100);
    }
  } else {
    if (costOfSoldItems.gt(0)) {
      profitLossPercent = realizedProfit.div(costOfSoldItems).times(100);
    }
  }

  return {
    batchId,
    status,
    totalUnits: batchItems.length,
    soldUnits,
    unsoldUnits,
    totalPurchased: totalPurchased.toNumber(),
    totalSoldAgreed: totalSoldAgreed.toNumber(),
    totalCashReceived: totalCashReceived.toNumber(),
    totalPendingReceivable: totalPendingReceivable.toNumber(),
    costOfSoldItems: costOfSoldItems.toNumber(),
    unsoldStockValue: unsoldStockValue.toNumber(),
    cashFlowProfitLoss: cashFlowProfitLoss.toNumber(),
    realizedProfit: realizedProfit.toNumber(),
    profitLossPercent: Number(profitLossPercent.toFixed(2)),
  };
}

export function calculatePartnerPerformance(
  items: InventoryItemRecord[],
  sales: SaleRecord[]
): PartnerPerformance[] {
  const itemById = new Map(items.map((i) => [i.id, i]));
  const partners: Partner[] = ["BILAL", "USAMA", "RANA"];

  return partners.map((partner) => {
    const pSales = sales.filter((s) => s.soldBy === partner);
    let totalSales = new Decimal(0);
    let totalCost = new Decimal(0);
    let cashCollected = new Decimal(0);
    let pending = new Decimal(0);

    for (const s of pSales) {
      const item = itemById.get(s.itemId);
      totalSales = totalSales.plus(s.agreedPrice);
      totalCost = totalCost.plus(item ? item.buyingPrice : 0);
      cashCollected = cashCollected.plus(s.totalPaid);
      pending = pending.plus(s.agreedPrice - s.totalPaid);
    }

    const totalProfit = totalSales.minus(totalCost);
    const avgProfit =
      pSales.length > 0 ? totalProfit.div(pSales.length) : new Decimal(0);

    return {
      partner,
      unitsSold: pSales.length,
      totalSales: totalSales.toNumber(),
      totalCost: totalCost.toNumber(),
      totalProfit: totalProfit.toNumber(),
      avgProfitPerPhone: Number(avgProfit.toFixed(2)),
      cashCollected: cashCollected.toNumber(),
      pendingReceivables: pending.toNumber(),
    };
  });
}

export function calculateExpenseSummary(expenses: ExpenseRecord[]): ExpenseSummary {
  const map = new Map<ExpenseCategory, { total: Decimal; count: number }>();
  for (const cat of EXPENSE_CATEGORIES) {
    map.set(cat, { total: new Decimal(0), count: 0 });
  }

  let totalExpenses = new Decimal(0);
  for (const exp of expenses) {
    const amt = new Decimal(exp.amount || 0);
    totalExpenses = totalExpenses.plus(amt);
    const entry = map.get(exp.category) ?? { total: new Decimal(0), count: 0 };
    entry.total = entry.total.plus(amt);
    entry.count += 1;
    map.set(exp.category, entry);
  }

  const byCategory = Array.from(map.entries())
    .map(([category, v]) => ({
      category,
      total: v.total.toNumber(),
      count: v.count,
    }))
    .filter((c) => c.count > 0)
    .sort((a, b) => b.total - a.total);

  return {
    totalExpenses: totalExpenses.toNumber(),
    count: expenses.length,
    byCategory,
  };
}

export function calculateDayEndSummary(
  items: InventoryItemRecord[],
  sales: SaleRecord[],
  payments: SalePaymentRecord[],
  expenses: ExpenseRecord[],
  targetIsoDate?: string
): DayEndSummary {
  const dateKey = (targetIsoDate ?? new Date().toISOString()).slice(0, 10);
  const itemMap = new Map(items.map((i) => [i.id, i]));

  const todaySales = sales.filter((s) => s.soldAt.slice(0, 10) === dateKey);
  const todayPayments = payments.filter((p) => p.paidAt.slice(0, 10) === dateKey);
  const todayExpenses = expenses.filter((e) => e.incurredAt.slice(0, 10) === dateKey);

  let totalSalesAgreedToday = new Decimal(0);
  let newReceivablesToday = new Decimal(0);

  for (const s of todaySales) {
    totalSalesAgreedToday = totalSalesAgreedToday.plus(s.agreedPrice);
    newReceivablesToday = newReceivablesToday.plus(s.agreedPrice - s.totalPaid);
  }

  const cashCollectedToday = todayPayments.reduce(
    (acc, p) => acc.plus(p.amount),
    new Decimal(0)
  );
  const expensesToday = todayExpenses.reduce(
    (acc, e) => acc.plus(e.amount),
    new Decimal(0)
  );

  const partners: Partner[] = ["BILAL", "USAMA", "RANA"];
  const byPartner = partners.map((partner) => {
    const pSales = todaySales.filter((s) => s.soldBy === partner);
    const salesAgreed = pSales.reduce((acc, s) => acc.plus(s.agreedPrice), new Decimal(0));
    const cost = pSales.reduce((acc, s) => {
      const it = itemMap.get(s.itemId);
      return acc.plus(it ? it.buyingPrice : 0);
    }, new Decimal(0));
    return {
      partner,
      units: pSales.length,
      salesAgreed: salesAgreed.toNumber(),
      profit: salesAgreed.minus(cost).toNumber(),
    };
  });

  return {
    dateLabel: dateKey,
    unitsSoldToday: todaySales.length,
    totalSalesAgreedToday: totalSalesAgreedToday.toNumber(),
    cashCollectedToday: cashCollectedToday.toNumber(),
    newReceivablesToday: newReceivablesToday.toNumber(),
    expensesToday: expensesToday.toNumber(),
    netDrawerCashToday: cashCollectedToday.minus(expensesToday).toNumber(),
    byPartner,
  };
}

export function calculateBusinessPLTrajectory(
  batchId: string,
  items: InventoryItemRecord[],
  sales: SaleRecord[]
): BusinessPLPoint[] {
  const batchItems = items.filter((i) => i.batchId === batchId);
  const itemMap = new Map(batchItems.map((i) => [i.id, i]));
  const totalBatchPurchase = batchItems.reduce(
    (acc, i) => acc.plus(i.buyingPrice || 0),
    new Decimal(0)
  );

  const batchSales = sales
    .filter((s) => s.batchId === batchId)
    .slice()
    .sort((a, b) => new Date(a.soldAt).getTime() - new Date(b.soldAt).getTime());

  let cumSold = new Decimal(0);
  let cumCost = new Decimal(0);

  const points: BusinessPLPoint[] = [
    {
      step: "Start",
      modelName: "Batch Purchased",
      soldBy: "BILAL",
      salePrice: 0,
      buyCost: 0,
      itemProfit: 0,
      cumulativeSold: 0,
      cumulativeSoldCost: 0,
      cumulativeRealizedProfit: 0,
      cashFlowPL: totalBatchPurchase.neg().toNumber(),
      marginPercent: 0,
    },
  ];

  batchSales.forEach((sale, idx) => {
    const item = itemMap.get(sale.itemId);
    const buy = new Decimal(item?.buyingPrice ?? 0);
    const sold = new Decimal(sale.agreedPrice);

    cumSold = cumSold.plus(sold);
    cumCost = cumCost.plus(buy);

    const realized = cumSold.minus(cumCost);
    const cashFlow = cumSold.minus(totalBatchPurchase);
    const margin = cumCost.gt(0) ? realized.div(cumCost).times(100) : new Decimal(0);

    points.push({
      step: `#${idx + 1}`,
      modelName: item?.modelName ?? "Phone",
      soldBy: sale.soldBy,
      salePrice: sold.toNumber(),
      buyCost: buy.toNumber(),
      itemProfit: sold.minus(buy).toNumber(),
      cumulativeSold: cumSold.toNumber(),
      cumulativeSoldCost: cumCost.toNumber(),
      cumulativeRealizedProfit: realized.toNumber(),
      cashFlowPL: cashFlow.toNumber(),
      marginPercent: Number(margin.toFixed(2)),
    });
  });

  return points;
}

export function searchAvailableUnits(
  items: InventoryItemRecord[],
  query: string
): InventoryItemRecord[] {
  const q = query.trim().toLowerCase();
  if (!q) return items.filter((i) => i.status === "AVAILABLE");
  return items.filter(
    (i) =>
      i.status === "AVAILABLE" &&
      (i.modelName.toLowerCase().includes(q) ||
        (i.imei1 && i.imei1.toLowerCase().includes(q)) ||
        (i.imei2 && i.imei2.toLowerCase().includes(q)) ||
        (i.notes && i.notes.toLowerCase().includes(q)))
  );
}

import fs from "node:fs";
import path from "node:path";
import { describe, it, expect } from "vitest";
import {
  calculateBatchSummary,
  calculateBusinessPLTrajectory,
  calculatePartnerPerformance,
  calculateExpenseSummary,
  calculateDayEndSummary,
  searchAvailableUnits,
  InventoryItemRecord,
  SaleRecord,
  SalePaymentRecord,
  ExpenseRecord,
} from "../finance";
import { parseStockWorkbookDetailed } from "../excelImport";

const sampleItems: InventoryItemRecord[] = [
  { id: "1", batchId: "b1", modelName: "ONE PLUS 6", buyingPrice: 10000, status: "SOLD" },
  { id: "2", batchId: "b1", modelName: "ONE PLUS 6", buyingPrice: 11000, status: "AVAILABLE" },
  { id: "3", batchId: "b1", modelName: "IPHONE 13 PTA", buyingPrice: 69000, status: "PARTIAL_PAID" },
];

const sampleSales: SaleRecord[] = [
  {
    id: "s1",
    itemId: "1",
    batchId: "b1",
    soldBy: "BILAL",
    agreedPrice: 15000,
    totalPaid: 15000,
    isFullyPaid: true,
    soldAt: "2026-12-13T10:00:00Z",
  },
  {
    id: "s2",
    itemId: "3",
    batchId: "b1",
    soldBy: "USAMA",
    agreedPrice: 80000,
    totalPaid: 50000,
    isFullyPaid: false,
    soldAt: "2026-12-13T11:00:00Z",
  },
];

const samplePayments: SalePaymentRecord[] = [
  { id: "p1", saleId: "s1", amount: 15000, recordedBy: "BILAL", paidAt: "2026-12-13T10:00:00Z" },
  { id: "p2", saleId: "s2", amount: 50000, recordedBy: "USAMA", paidAt: "2026-12-13T11:00:00Z" },
];

const sampleExpenses: ExpenseRecord[] = [
  { id: "e1", title: "Lunch", category: "Food & Tea", amount: 2500, recordedBy: "SHOP", incurredAt: "2026-12-13T13:00:00Z" },
  { id: "e2", title: "Ride", category: "Ride & Fuel", amount: 1500, recordedBy: "BILAL", incurredAt: "2026-12-13T14:00:00Z" },
];

describe("Financial P/L & Business Engine", () => {
  it("calculates Rule 1-B Cash-Flow P/L and Rule 2-A Ongoing % accurately", () => {
    const summary = calculateBatchSummary("b1", "ONGOING", sampleItems, sampleSales);
    expect(summary.totalPurchased).toBe(90000);
    expect(summary.totalSoldAgreed).toBe(95000);
    expect(summary.cashFlowProfitLoss).toBe(5000);
    expect(summary.realizedProfit).toBe(16000);
    expect(summary.profitLossPercent).toBe(20.25);
    expect(summary.totalPendingReceivable).toBe(30000);
  });

  it("calculates Closed Batch Final P/L % against total batch cost", () => {
    const summary = calculateBatchSummary("b1", "CLOSED", sampleItems, sampleSales);
    expect(summary.profitLossPercent).toBe(5.56);
  });

  it("computes partner performance & average profit per phone", () => {
    const perf = calculatePartnerPerformance(sampleItems, sampleSales);
    const bilal = perf.find((p) => p.partner === "BILAL")!;
    const usama = perf.find((p) => p.partner === "USAMA")!;
    const rana = perf.find((p) => p.partner === "RANA")!;

    expect(bilal.totalProfit).toBe(5000);
    expect(usama.totalProfit).toBe(11000);
    expect(usama.pendingReceivables).toBe(30000);
    expect(rana.unitsSold).toBe(0);
  });

  it("keeps expenses separate from inventory P/L and computes day-end drawer cash", () => {
    const expSummary = calculateExpenseSummary(sampleExpenses);
    expect(expSummary.totalExpenses).toBe(4000);
    expect(expSummary.byCategory).toHaveLength(2);

    const dayEnd = calculateDayEndSummary(
      sampleItems,
      sampleSales,
      samplePayments,
      sampleExpenses,
      "2026-12-13"
    );
    expect(dayEnd.unitsSoldToday).toBe(2);
    expect(dayEnd.cashCollectedToday).toBe(65000);
    expect(dayEnd.expensesToday).toBe(4000);
    expect(dayEnd.netDrawerCashToday).toBe(61000);
  });

  it("filters only AVAILABLE units for duplicate model disambiguation", () => {
    const matches = searchAvailableUnits(sampleItems, "ONE PLUS 6");
    expect(matches).toHaveLength(1);
    expect(matches[0].id).toBe("2");
    expect(matches[0].buyingPrice).toBe(11000);
  });

  it("parses the shared WORLD_MOBILE_EXCHANGE_2.1 CSV accurately", () => {
    const csvPath = path.resolve(
      process.cwd(),
      "public/assets/aistudio/WORLD_MOBILE_EXCHANGE_2.1_54857172.csv"
    );
    const csvText = fs.readFileSync(csvPath, "utf8");
    const parsed = parseStockWorkbookDetailed(csvText);

    // 13 unsold rows (incl. unidentified row 21 at 17000) + 9 sold/partial rows = 22 phones
    expect(parsed.items.length).toBe(22);
    // 6 expenses in tail (BASURA, RIDE BASURA, FOOD, RANA, 14 PRO DD, BUTT)
    expect(parsed.expenses.length).toBe(6);

    const s23Pink = parsed.items.find((i) => i.modelName.includes("SAMSUNG S23 CPTA PINK"))!;
    expect(s23Pink.buyingPrice).toBe(65000);
    expect(s23Pink.preSold?.agreedPrice).toBe(75000);
    expect(s23Pink.preSold?.totalPaid).toBe(10000);

    const basuraSale = parsed.items.find((i) => i.modelName.includes("SAMSUNG S23 PLUS"))!;
    expect(basuraSale.buyingPrice).toBe(30000);
    expect(basuraSale.preSold?.agreedPrice).toBe(82500);
    expect(basuraSale.preSold?.totalPaid).toBe(0);

    const unidentified = parsed.items.find((i) => i.hasMissingModel)!;
    expect(unidentified.buyingPrice).toBe(17000);
  });

  it("tracks Business P/L trajectory accurately from 1 sale through multiple sales", () => {
    const points = calculateBusinessPLTrajectory("b1", sampleItems, sampleSales);
    // Start + 2 sales = 3 points
    expect(points).toHaveLength(3);
    expect(points[0].cashFlowPL).toBe(-90000); // Total batch buy = 90000
    expect(points[1].cumulativeSold).toBe(15000);
    expect(points[1].cumulativeRealizedProfit).toBe(5000);
    expect(points[1].cashFlowPL).toBe(-75000);
    expect(points[2].cumulativeSold).toBe(95000);
    expect(points[2].cumulativeRealizedProfit).toBe(16000);
    expect(points[2].cashFlowPL).toBe(5000);
  });
});

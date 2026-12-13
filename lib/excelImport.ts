import * as XLSX from "xlsx";
import { ExpenseCategory, Partner } from "./finance";

export interface ParsedStockRow {
  modelName: string;
  buyingPrice: number;
  imei1?: string;
  imei2?: string;
  notes?: string;
  hasMissingPrice: boolean;
  hasMissingModel: boolean;
  preSold?: {
    agreedPrice: number;
    totalPaid: number;
    soldBy: Partner;
    customerNote?: string;
  };
}

export interface ParsedExpenseRow {
  title: string;
  category: ExpenseCategory;
  amount: number;
  recordedBy: Partner | "SHOP";
  note?: string;
}

export interface ParsedWorkbookResult {
  items: ParsedStockRow[];
  expenses: ParsedExpenseRow[];
}

function cleanNum(val: unknown): number {
  if (val === null || val === undefined) return 0;
  const cleaned = String(val).replace(/[^0-9.]/g, "");
  if (!cleaned) return 0;
  const n = Number(cleaned);
  return Number.isFinite(n) ? Math.round(n) : 0;
}

function inferExpenseCategory(label: string): ExpenseCategory {
  const up = label.toUpperCase();
  if (up.includes("FOOD")) return "Food & Tea";
  if (up.includes("RIDE") || up.includes("FUEL")) return "Ride & Fuel";
  if (up.includes("RENT")) return "Shop Rent";
  if (up.includes("BASURA")) return "Basura / Commission";
  if (up.includes("RANA") || up.includes("BILAL") || up.includes("USAMA")) return "Partner Draw";
  if (up.includes("LOST")) return "Lost / Damage";
  return "Other";
}

/**
 * Parses messy real-world mobile exchange CSV/XLSX sheets including
 * section markers ("SOLD"), Excel summary rows, partial-paid rows, and tail expenses.
 */
export function parseStockWorkbookDetailed(buffer: ArrayBuffer | string): ParsedWorkbookResult {
  const wb =
    typeof buffer === "string"
      ? XLSX.read(buffer, { type: "string" })
      : XLSX.read(buffer, { type: "array" });

  const items: ParsedStockRow[] = [];
  const expenses: ParsedExpenseRow[] = [];

  for (const sheetName of wb.SheetNames) {
    const ws = wb.Sheets[sheetName];
    const matrix = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: "" });
    if (matrix.length === 0) continue;

    // Locate header columns
    const headerRow = matrix[0].map((h) => String(h).trim().toUpperCase());
    const colModel = headerRow.findIndex((h) => h.includes("MODEL"));
    const colImei1 = headerRow.findIndex((h) => h.includes("IMEI NO.1") || h === "IMEI 1");
    const colImei2 = headerRow.findIndex((h) => h.includes("IMEI NO.2") || h === "IMEI 2");
    const colBuy = headerRow.findIndex((h) => h.includes("BUYING") || h === "COST");
    const colSell = headerRow.findIndex((h) => h.includes("SELLING PRICE"));
    const colDatePurch = headerRow.findIndex((h) => h.includes("DATE PURCHASE"));
    const colDateSell = headerRow.findIndex((h) => h.includes("DATE SELLING"));

    const mIdx = colModel >= 0 ? colModel : 0;
    const i1Idx = colImei1 >= 0 ? colImei1 : 1;
    const i2Idx = colImei2 >= 0 ? colImei2 : 2;
    const bIdx = colBuy >= 0 ? colBuy : 3;
    const sIdx = colSell >= 0 ? colSell : 4;
    const dpIdx = colDatePurch >= 0 ? colDatePurch : 5;
    const dsIdx = colDateSell >= 0 ? colDateSell : 6;

    let inSoldSection = false;
    let runningUnsoldBuySum = 0;

    for (let r = 1; r < matrix.length; r++) {
      const row = matrix[r];
      if (!row || row.every((cell) => String(cell).trim() === "")) continue;

      const modelRaw = String(row[mIdx] ?? "").trim();
      const imei1Raw = String(row[i1Idx] ?? "").trim();
      const imei2Raw = String(row[i2Idx] ?? "").trim();
      const buyVal = cleanNum(row[bIdx]);
      const sellColVal = cleanNum(row[sIdx]);
      const sellColText = String(row[sIdx] ?? "").trim().toUpperCase();
      const dateSellNumeric = cleanNum(row[dsIdx]) || cleanNum(row[dpIdx]);

      // Detect section divider like "SOLD"
      if (!modelRaw && sellColText === "SOLD") {
        inSoldSection = true;
        continue;
      }

      if (modelRaw.toUpperCase().includes("TOTAL AMOUNT")) continue;

      // Skip Excel sum row when model is blank and buying column equals running unsold sum
      if (!modelRaw && buyVal > 0 && runningUnsoldBuySum > 0 && buyVal === runningUnsoldBuySum) {
        continue;
      }

      // Expense-like rows in tail: model name present, no buying price, numeric value in selling/amount column
      if (modelRaw && buyVal === 0 && sellColVal > 0 && !inSoldSection) {
        expenses.push({
          title: modelRaw,
          category: inferExpenseCategory(modelRaw),
          amount: sellColVal,
          recordedBy: modelRaw.toUpperCase().includes("RANA") ? "RANA" : "SHOP",
          note: `Imported from ${sheetName} row ${r + 1}`,
        });
        continue;
      }

      // After sold section, if there's no buying price and no date-selling numeric (like BASURA 3000, FOOD 20000)
      if (inSoldSection && modelRaw && buyVal === 0 && dateSellNumeric === 0 && sellColVal > 0) {
        expenses.push({
          title: modelRaw,
          category: inferExpenseCategory(modelRaw),
          amount: sellColVal,
          recordedBy: modelRaw.toUpperCase().includes("RANA") ? "RANA" : "SHOP",
          note: `Imported from ${sheetName} row ${r + 1}`,
        });
        continue;
      }

      // Blank model with a buying price (e.g., Row 21: ",,,17000,,,") -> Flag as needsAttention!
      const hasMissingModel = !modelRaw && buyVal > 0;
      const effectiveModel = hasMissingModel ? `UNIDENTIFIED MODEL (Row ${r + 1})` : modelRaw;
      if (!effectiveModel) continue;

      if (!inSoldSection) {
        runningUnsoldBuySum += buyVal;
      }

      const notesParts = [imei1Raw, imei2Raw].filter(Boolean);
      const notes = notesParts.length > 0 ? notesParts.join(" · ") : undefined;

      // Determine if row is already sold or partial paid in sheet
      let preSold: ParsedStockRow["preSold"];
      const agreedFromSheet = dateSellNumeric > 0 ? dateSellNumeric : sellColVal;
      if (inSoldSection && agreedFromSheet > 0) {
        const isNotReceived = imei2Raw.toUpperCase().includes("NOT RECEIVED");
        let totalPaid = agreedFromSheet;
        if (isNotReceived) {
          totalPaid = 0;
        } else if (dateSellNumeric > 0 && sellColVal > 0 && sellColVal < dateSellNumeric) {
          // e.g. SAMSUNG S23 CPTA PINK: buying 65000, paid deposit 10000, total 75000
          totalPaid = sellColVal;
        }
        preSold = {
          agreedPrice: agreedFromSheet,
          totalPaid,
          soldBy: "BILAL",
          customerNote: notes,
        };
      }

      items.push({
        modelName: effectiveModel,
        buyingPrice: buyVal,
        imei1: /^\d{10,}$/.test(imei1Raw) ? imei1Raw : undefined,
        imei2: /^\d{10,}$/.test(imei2Raw) ? imei2Raw : undefined,
        notes,
        hasMissingPrice: buyVal <= 0,
        hasMissingModel,
        preSold,
      });
    }
  }

  return { items, expenses };
}

export function parseStockWorkbook(buffer: ArrayBuffer): ParsedStockRow[] {
  return parseStockWorkbookDetailed(buffer).items;
}

import "server-only";
import ExcelJS from "exceljs";
import { prisma } from "@/lib/prisma";

export type ImportRow = {
  rowNumber: number;
  vendorName: string;
  invoiceNumber: string;
  invoiceDate: string;
  dueDate?: string;
  poNumber?: string;
  itemName: string;
  quantity: number;
  unitPrice: number;
  taxPercent: number;
};

export type ImportRowError = { rowNumber: number; message: string };

export type GroupedInvoicePreview = {
  key: string;
  vendorName: string;
  vendorId: string | null;
  invoiceNumber: string;
  invoiceDate: string;
  dueDate?: string;
  purchaseOrderId: string | null;
  poNumber?: string;
  items: { itemName: string; quantity: number; unitPrice: number; taxPercent: number }[];
  totalAmount: number;
  valid: boolean;
  errors: string[];
};

const REQUIRED_COLUMNS = ["Vendor Name", "Invoice Number", "Invoice Date", "Item Name", "Quantity", "Unit Price"];

export const EXCEL_TEMPLATE_COLUMNS = [
  "Vendor Name",
  "Invoice Number",
  "Invoice Date",
  "Due Date",
  "PO Number",
  "Item Name",
  "Quantity",
  "Unit Price",
  "Tax %",
];

export async function parseInvoiceWorkbook(buffer: Buffer): Promise<{ rows: ImportRow[]; errors: ImportRowError[] }> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer as unknown as ArrayBuffer);
  const sheet = workbook.worksheets[0];
  if (!sheet) return { rows: [], errors: [{ rowNumber: 0, message: "The workbook has no sheets." }] };

  const headerRow = sheet.getRow(1).values as unknown[];
  const headers = headerRow.map((h) => (typeof h === "string" ? h.trim() : h));
  const colIndex = (name: string) => headers.findIndex((h) => h === name);

  const missing = REQUIRED_COLUMNS.filter((c) => colIndex(c) === -1);
  if (missing.length > 0) {
    return { rows: [], errors: [{ rowNumber: 1, message: `Missing required column(s): ${missing.join(", ")}` }] };
  }

  const rows: ImportRow[] = [];
  const errors: ImportRowError[] = [];

  sheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return;
    const get = (name: string) => {
      const idx = colIndex(name);
      if (idx === -1) return undefined;
      const cell = row.getCell(idx);
      return cell.value;
    };

    const vendorName = String(get("Vendor Name") ?? "").trim();
    const invoiceNumber = String(get("Invoice Number") ?? "").trim();
    if (!vendorName && !invoiceNumber) return; // blank row

    const quantity = Number(get("Quantity"));
    const unitPrice = Number(get("Unit Price"));
    const taxPercent = Number(get("Tax %") ?? 0);
    const invoiceDateRaw = get("Invoice Date");
    const dueDateRaw = get("Due Date");

    const rowErrors: string[] = [];
    if (!vendorName) rowErrors.push("Vendor Name is required");
    if (!invoiceNumber) rowErrors.push("Invoice Number is required");
    if (!invoiceDateRaw) rowErrors.push("Invoice Date is required");
    if (!get("Item Name")) rowErrors.push("Item Name is required");
    if (!Number.isFinite(quantity) || quantity <= 0) rowErrors.push("Quantity must be a positive number");
    if (!Number.isFinite(unitPrice) || unitPrice < 0) rowErrors.push("Unit Price must be a non-negative number");

    if (rowErrors.length > 0) {
      errors.push({ rowNumber, message: rowErrors.join("; ") });
      return;
    }

    rows.push({
      rowNumber,
      vendorName,
      invoiceNumber,
      invoiceDate: toIsoDate(invoiceDateRaw),
      dueDate: dueDateRaw ? toIsoDate(dueDateRaw) : undefined,
      poNumber: get("PO Number") ? String(get("PO Number")).trim() : undefined,
      itemName: String(get("Item Name")).trim(),
      quantity,
      unitPrice,
      taxPercent: Number.isFinite(taxPercent) ? taxPercent : 0,
    });
  });

  return { rows, errors };
}

function toIsoDate(value: unknown): string {
  if (value instanceof Date) return value.toISOString();
  const parsed = new Date(String(value));
  return isNaN(parsed.getTime()) ? String(value) : parsed.toISOString();
}

export async function groupAndValidateRows(rows: ImportRow[]): Promise<GroupedInvoicePreview[]> {
  const vendorNames = [...new Set(rows.map((r) => r.vendorName.toLowerCase()))];
  const poNumbers = [...new Set(rows.map((r) => r.poNumber).filter(Boolean))] as string[];

  const [vendors, purchaseOrders, existingInvoices] = await Promise.all([
    prisma.vendor.findMany({ where: { deletedAt: null } }),
    poNumbers.length ? prisma.purchaseOrder.findMany({ where: { poNumber: { in: poNumbers } } }) : Promise.resolve([]),
    prisma.invoice.findMany({ select: { vendorId: true, invoiceNumber: true } }),
  ]);
  void vendorNames;

  const vendorByName = new Map(vendors.map((v) => [v.companyName.toLowerCase(), v]));
  const poByNumber = new Map(purchaseOrders.map((p) => [p.poNumber, p]));
  const existingKeySet = new Set(existingInvoices.map((i) => `${i.vendorId}::${i.invoiceNumber.toLowerCase()}`));

  const groups = new Map<string, GroupedInvoicePreview>();

  for (const row of rows) {
    const key = `${row.vendorName.toLowerCase()}::${row.invoiceNumber.toLowerCase()}`;
    if (!groups.has(key)) {
      const vendor = vendorByName.get(row.vendorName.toLowerCase());
      const po = row.poNumber ? poByNumber.get(row.poNumber) : undefined;
      const errors: string[] = [];
      if (!vendor) errors.push(`Vendor "${row.vendorName}" not found in the vendor directory`);
      if (row.poNumber && !po) errors.push(`PO "${row.poNumber}" not found`);
      if (vendor && existingKeySet.has(`${vendor.id}::${row.invoiceNumber.toLowerCase()}`)) {
        errors.push(`Invoice ${row.invoiceNumber} already exists for this vendor`);
      }
      groups.set(key, {
        key,
        vendorName: row.vendorName,
        vendorId: vendor?.id ?? null,
        invoiceNumber: row.invoiceNumber,
        invoiceDate: row.invoiceDate,
        dueDate: row.dueDate,
        purchaseOrderId: po?.id ?? null,
        poNumber: row.poNumber,
        items: [],
        totalAmount: 0,
        valid: errors.length === 0,
        errors,
      });
    }
    const group = groups.get(key)!;
    group.items.push({ itemName: row.itemName, quantity: row.quantity, unitPrice: row.unitPrice, taxPercent: row.taxPercent });
    group.totalAmount += row.quantity * row.unitPrice * (1 + row.taxPercent / 100);
  }

  return Array.from(groups.values());
}

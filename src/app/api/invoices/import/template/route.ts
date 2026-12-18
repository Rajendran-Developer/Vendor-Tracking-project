import ExcelJS from "exceljs";
import { requirePermission, toApiError } from "@/lib/rbac/guard";
import { EXCEL_TEMPLATE_COLUMNS } from "@/lib/excel-invoice-import";

export async function GET() {
  try {
    await requirePermission("invoice.create");

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Invoices");
    sheet.columns = EXCEL_TEMPLATE_COLUMNS.map((header) => ({ header, key: header, width: 20 }));
    sheet.getRow(1).font = { bold: true };
    sheet.addRow({
      "Vendor Name": "Cisco Systems India Pvt Ltd",
      "Invoice Number": "CIS-2026-001",
      "Invoice Date": "2026-08-01",
      "Due Date": "2026-08-31",
      "PO Number": "PO-IT-2026-0001",
      "Item Name": "Catalyst 2960X Switch",
      Quantity: 5,
      "Unit Price": 20000,
      "Tax %": 18,
    });

    const buffer = await workbook.xlsx.writeBuffer();
    return new Response(buffer, {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": 'attachment; filename="invoice-import-template.xlsx"',
      },
    });
  } catch (err) {
    const { status, message } = toApiError(err);
    return Response.json({ error: message }, { status });
  }
}

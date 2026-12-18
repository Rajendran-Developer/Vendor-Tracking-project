import { NextResponse } from "next/server";
import { requirePermission, toApiError } from "@/lib/rbac/guard";
import { parseInvoiceWorkbook, groupAndValidateRows } from "@/lib/excel-invoice-import";

const MAX_IMPORT_BYTES = 5 * 1024 * 1024;

export async function POST(request: Request) {
  try {
    await requirePermission("invoice.create");

    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No file uploaded." }, { status: 400 });
    }
    if (file.size > MAX_IMPORT_BYTES) {
      return NextResponse.json({ error: "File exceeds the 5MB import limit." }, { status: 400 });
    }
    if (!/\.(xlsx|xls)$/i.test(file.name)) {
      return NextResponse.json({ error: "Please upload an .xlsx or .xls file." }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const { rows, errors } = await parseInvoiceWorkbook(buffer);
    const groups = await groupAndValidateRows(rows);

    return NextResponse.json({
      invoices: groups,
      rowErrors: errors,
      summary: {
        totalInvoices: groups.length,
        validInvoices: groups.filter((g) => g.valid).length,
        invalidInvoices: groups.filter((g) => !g.valid).length,
        rowErrors: errors.length,
      },
    });
  } catch (err) {
    const { status, message } = toApiError(err);
    return NextResponse.json({ error: message }, { status });
  }
}

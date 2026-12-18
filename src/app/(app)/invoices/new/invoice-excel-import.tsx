"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatINR } from "@/lib/format";
import { Download, Upload, CheckCircle2, XCircle } from "lucide-react";

type GroupedInvoicePreview = {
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

export function InvoiceExcelImport() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [preview, setPreview] = useState<{ invoices: GroupedInvoicePreview[]; rowErrors: { rowNumber: number; message: string }[] } | null>(null);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading(true);
    setPreview(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/invoices/import/preview", { method: "POST", body: formData });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Unable to parse the file.");
        return;
      }
      setPreview(data);
    } finally {
      setLoading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function handleCommit() {
    if (!preview) return;
    const validInvoices = preview.invoices.filter((g) => g.valid);
    if (validInvoices.length === 0) {
      toast.error("No valid invoices to import.");
      return;
    }
    setCommitting(true);
    try {
      const res = await fetch("/api/invoices/import/commit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          invoices: validInvoices.map((g) => ({
            vendorId: g.vendorId,
            invoiceNumber: g.invoiceNumber,
            invoiceDate: g.invoiceDate,
            dueDate: g.dueDate,
            purchaseOrderId: g.purchaseOrderId,
            items: g.items,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Import failed.");
        return;
      }
      toast.success(`Imported ${data.created} invoice(s)${data.skipped ? `, skipped ${data.skipped}` : ""}.`);
      router.push("/invoices");
      router.refresh();
    } finally {
      setCommitting(false);
    }
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="flex flex-col items-start gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-medium">Bulk-upload invoices from an Excel sheet</p>
            <p className="text-sm text-muted-foreground">
              Columns: Vendor Name, Invoice Number, Invoice Date, Due Date, PO Number, Item Name, Quantity, Unit Price, Tax %.
              Multiple rows with the same Vendor + Invoice Number are combined into one invoice.
            </p>
          </div>
          <div className="flex shrink-0 gap-2">
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- this is a file download, not a page route */}
            <Button variant="outline" size="sm" render={<a href="/api/invoices/import/template" />}>
              <Download className="mr-1.5 h-4 w-4" /> Download Template
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-5">
          <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-md border-2 border-dashed p-8 text-center hover:bg-muted/50">
            <Upload className="h-6 w-6 text-muted-foreground" />
            <span className="text-sm font-medium">{loading ? "Parsing file..." : "Click to select a .xlsx file"}</span>
            <span className="text-xs text-muted-foreground">or drag and drop</span>
            <input ref={fileInputRef} type="file" accept=".xlsx,.xls" className="hidden" onChange={handleFileChange} disabled={loading} />
          </label>
        </CardContent>
      </Card>

      {preview && (
        <Card>
          <CardContent className="space-y-4 p-5">
            <div className="flex flex-wrap items-center gap-4 text-sm">
              <span className="flex items-center gap-1 text-emerald-600"><CheckCircle2 className="h-4 w-4" /> {preview.invoices.filter((g) => g.valid).length} valid</span>
              <span className="flex items-center gap-1 text-red-600"><XCircle className="h-4 w-4" /> {preview.invoices.filter((g) => !g.valid).length} invalid</span>
              {preview.rowErrors.length > 0 && <span className="text-red-600">{preview.rowErrors.length} row error(s)</span>}
            </div>

            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Vendor</TableHead>
                    <TableHead>Invoice No.</TableHead>
                    <TableHead>Items</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {preview.invoices.map((g) => (
                    <TableRow key={g.key}>
                      <TableCell>{g.vendorName}</TableCell>
                      <TableCell>{g.invoiceNumber}</TableCell>
                      <TableCell>{g.items.length}</TableCell>
                      <TableCell className="text-right">{formatINR(g.totalAmount)}</TableCell>
                      <TableCell>
                        {g.valid ? (
                          <span className="text-emerald-600 text-xs">Ready to import</span>
                        ) : (
                          <span className="text-red-600 text-xs">{g.errors.join("; ")}</span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            {preview.rowErrors.length > 0 && (
              <div className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-xs text-destructive">
                {preview.rowErrors.map((e) => <p key={e.rowNumber}>Row {e.rowNumber}: {e.message}</p>)}
              </div>
            )}

            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setPreview(null)}>Clear</Button>
              <Button onClick={handleCommit} disabled={committing || preview.invoices.every((g) => !g.valid)}>
                {committing ? "Importing..." : `Import ${preview.invoices.filter((g) => g.valid).length} Invoice(s)`}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

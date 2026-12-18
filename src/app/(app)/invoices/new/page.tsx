import { prisma } from "@/lib/prisma";
import { requirePagePermission } from "@/lib/rbac/guard";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { InvoiceManualForm } from "./invoice-manual-form";
import { InvoiceExcelImport } from "./invoice-excel-import";
import { InvoiceOcrCapture } from "./invoice-ocr-capture";
import { PenLine, FileSpreadsheet, ScanLine } from "lucide-react";

export default async function NewInvoicePage({ searchParams }: { searchParams: Promise<{ poId?: string }> }) {
  await requirePagePermission("invoice.create");
  const { poId } = await searchParams;

  const [vendors, purchaseOrders] = await Promise.all([
    prisma.vendor.findMany({ where: { status: "ACTIVE", deletedAt: null }, orderBy: { companyName: "asc" } }),
    prisma.purchaseOrder.findMany({
      where: { status: { in: ["SENT", "PARTIALLY_DELIVERED", "FULLY_DELIVERED"] } },
      include: { items: true, vendor: true },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div>
        <h1 className="text-xl font-semibold">Add Invoice</h1>
        <p className="text-sm text-muted-foreground">Enter manually, bulk-upload from Excel, or capture a photo for OCR extraction</p>
      </div>

      <Tabs defaultValue="manual">
        <TabsList>
          <TabsTrigger value="manual"><PenLine className="mr-1.5 h-4 w-4" /> Manual Entry</TabsTrigger>
          <TabsTrigger value="excel"><FileSpreadsheet className="mr-1.5 h-4 w-4" /> Excel Upload</TabsTrigger>
          <TabsTrigger value="ocr"><ScanLine className="mr-1.5 h-4 w-4" /> Scan / Photo (OCR)</TabsTrigger>
        </TabsList>

        <TabsContent value="manual" className="mt-4">
          <InvoiceManualForm vendors={vendors} purchaseOrders={purchaseOrders} defaultPoId={poId} />
        </TabsContent>

        <TabsContent value="excel" className="mt-4">
          <InvoiceExcelImport />
        </TabsContent>

        <TabsContent value="ocr" className="mt-4">
          <InvoiceOcrCapture vendors={vendors} purchaseOrders={purchaseOrders} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

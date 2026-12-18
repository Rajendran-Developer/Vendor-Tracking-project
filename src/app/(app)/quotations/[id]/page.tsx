import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/rbac/permissions";
import { Card, CardContent } from "@/components/ui/card";
import { StatusBadge } from "@/components/status-badge";
import { formatINR } from "@/lib/format";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { QuotationSelectAction } from "./select-action";
import { requireModuleEnabled } from "@/lib/rbac/guard";
import { DocumentAttachments } from "@/components/document-attachments";

export default async function QuotationDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  await requireModuleEnabled("quotations");
  const { id } = await params;
  const quotation = await prisma.quotation.findUnique({
    where: { id },
    include: { vendor: true, items: true, purchaseRequest: true, purchaseOrder: true, documents: true },
  });
  if (!quotation) notFound();

  const canSelect = session && hasPermission(session.role, "quotation.select");

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-semibold">{quotation.quotationNumber}</h1>
            <StatusBadge status={quotation.status} />
          </div>
          <p className="text-sm text-muted-foreground">
            {quotation.vendor.companyName}
            {quotation.purchaseRequest && (
              <>
                {" "}· Against{" "}
                <Link href={`/purchase-requests/${quotation.purchaseRequestId}`} className="hover:underline">
                  {quotation.purchaseRequest.prNumber}
                </Link>
              </>
            )}
          </p>
        </div>
        {canSelect && quotation.status !== "SELECTED" && quotation.status !== "REJECTED" && !quotation.purchaseOrder && (
          <QuotationSelectAction quotationId={quotation.id} />
        )}
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <InfoCard label="Total Amount" value={formatINR(Number(quotation.totalAmount))} />
        <InfoCard label="Delivery Time" value={quotation.deliveryTimeDays ? `${quotation.deliveryTimeDays} days` : "--"} />
        <InfoCard label="Warranty" value={quotation.warrantyText ?? "--"} />
        <InfoCard label="Payment Terms" value={quotation.paymentTerms ?? "--"} />
      </div>

      {quotation.selectionJustification && (
        <Card className="border-emerald-500/30 bg-emerald-500/5">
          <CardContent className="p-4 text-sm">
            <p className="font-medium">Selection Justification</p>
            <p className="mt-1 text-muted-foreground">{quotation.selectionJustification}</p>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Item</TableHead>
                <TableHead className="text-right">Qty</TableHead>
                <TableHead className="text-right">Unit Price</TableHead>
                <TableHead className="text-right">Tax %</TableHead>
                <TableHead className="text-right">Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {quotation.items.map((it) => (
                <TableRow key={it.id}>
                  <TableCell>{it.itemName}</TableCell>
                  <TableCell className="text-right">{Number(it.quantity)}</TableCell>
                  <TableCell className="text-right">{formatINR(Number(it.unitPrice))}</TableCell>
                  <TableCell className="text-right">{Number(it.taxPercent)}%</TableCell>
                  <TableCell className="text-right">{formatINR(Number(it.total))}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {quotation.purchaseOrder && (
        <p className="text-sm text-muted-foreground">
          Purchase order generated:{" "}
          <Link href={`/purchase-orders/${quotation.purchaseOrder.id}`} className="text-primary hover:underline">
            {quotation.purchaseOrder.poNumber}
          </Link>
        </p>
      )}

      <DocumentAttachments entityType="QUOTATION" entityId={quotation.id} documents={quotation.documents} />
    </div>
  );
}

function InfoCard({ label, value }: { label: string; value: string }) {
  return (
    <Card>
      <CardContent className="p-4">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="mt-1 text-lg font-semibold">{value}</p>
      </CardContent>
    </Card>
  );
}


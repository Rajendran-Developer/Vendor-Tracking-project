import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/rbac/permissions";
import { Card, CardContent } from "@/components/ui/card";
import { StatusBadge } from "@/components/status-badge";
import { formatDate, formatINR } from "@/lib/format";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { InvoiceActions } from "./invoice-actions";
import { DocumentAttachments } from "@/components/document-attachments";

export default async function InvoiceDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  const { id } = await params;

  const invoice = await prisma.invoice.findUnique({
    where: { id },
    include: {
      vendor: true,
      items: { include: { purchaseOrderItem: true } },
      purchaseOrder: { include: { vendor: true } },
      payments: { include: { payment: true } },
      documents: { orderBy: { createdAt: "desc" } },
    },
  });
  if (!invoice) notFound();

  const permissions = session
    ? {
        verify: hasPermission(session.role, "invoice.verify"),
        approve: hasPermission(session.role, "invoice.approve"),
        reject: hasPermission(session.role, "invoice.reject"),
        override: hasPermission(session.role, "invoice.match_override"),
      }
    : { verify: false, approve: false, reject: false, override: false };

  const paidAmount = invoice.payments.reduce((sum, p) => sum + Number(p.amount), 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-semibold">{invoice.invoiceId}</h1>
            <StatusBadge status={invoice.status} />
          </div>
          <p className="text-sm text-muted-foreground">
            {invoice.vendor.companyName} · Vendor Ref: {invoice.invoiceNumber}
            {invoice.purchaseOrder && (
              <> · <Link href={`/purchase-orders/${invoice.purchaseOrder.id}`} className="hover:underline">{invoice.purchaseOrder.poNumber}</Link></>
            )}
          </p>
        </div>
        <InvoiceActions
          invoiceId={invoice.id}
          status={invoice.status}
          matchStatus={invoice.matchStatus}
          permissions={permissions}
        />
      </div>

      {invoice.matchStatus === "MISMATCH" && (
        <Card className="border-amber-500/30 bg-amber-500/5">
          <CardContent className="p-4 text-sm">
            <p className="font-medium text-amber-700 dark:text-amber-400">3-Way Match: Mismatch Detected</p>
            <p className="mt-1 text-muted-foreground">
              This invoice doesn&apos;t match its linked purchase order. This is informational only — it does not
              block payment. Use &quot;Run 3-Way Match&quot; to see the exact reasons.
            </p>
          </CardContent>
        </Card>
      )}
      {invoice.matchOverrideReason && (
        <Card className="border-amber-500/30 bg-amber-500/5">
          <CardContent className="p-4 text-sm">
            <p className="font-medium">Match Override Reason</p>
            <p className="mt-1 text-muted-foreground">{invoice.matchOverrideReason}</p>
          </CardContent>
        </Card>
      )}
      {invoice.rejectionReason && (
        <Card className="border-red-500/30 bg-red-500/5">
          <CardContent className="p-4 text-sm">
            <p className="font-medium text-red-700 dark:text-red-400">Rejection Reason</p>
            <p className="mt-1 text-muted-foreground">{invoice.rejectionReason}</p>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <InfoCard label="Total Amount" value={formatINR(Number(invoice.totalAmount))} />
        <InfoCard label="Paid Amount" value={formatINR(paidAmount)} />
        <InfoCard label="Invoice Date" value={formatDate(invoice.invoiceDate)} />
        <InfoCard label="Due Date" value={formatDate(invoice.dueDate)} />
      </div>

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
              {invoice.items.map((it) => (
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

      {invoice.payments.length > 0 && (
        <Card>
          <CardContent className="p-5">
            <h3 className="mb-3 text-sm font-semibold">Payments</h3>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Payment No.</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {invoice.payments.map((alloc) => (
                  <TableRow key={alloc.id}>
                    <TableCell>{alloc.payment.paymentNumber}</TableCell>
                    <TableCell>{formatDate(alloc.payment.paymentDate)}</TableCell>
                    <TableCell className="text-right">{formatINR(Number(alloc.amount))}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      <DocumentAttachments entityType="INVOICE" entityId={invoice.id} documents={invoice.documents} />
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

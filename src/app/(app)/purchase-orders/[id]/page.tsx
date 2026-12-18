import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/rbac/permissions";
import { Card, CardContent } from "@/components/ui/card";
import { StatusBadge } from "@/components/status-badge";
import { formatDate, formatINR } from "@/lib/format";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PoActions } from "./po-actions";
import { ReceiveGoodsDialog } from "./receive-goods-dialog";
import { requireModuleEnabled } from "@/lib/rbac/guard";

export default async function PurchaseOrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  await requireModuleEnabled("purchaseOrders");
  const { id } = await params;

  const po = await prisma.purchaseOrder.findUnique({
    where: { id },
    include: {
      vendor: true,
      items: true,
      purchaseRequest: true,
      goodsReceipts: { include: { items: { include: { purchaseOrderItem: true } } }, orderBy: { createdAt: "desc" } },
      invoices: true,
    },
  });
  if (!po) notFound();

  const receivedByItem = new Map<string, number>();
  for (const grn of po.goodsReceipts) {
    for (const item of grn.items) {
      receivedByItem.set(item.purchaseOrderItemId, (receivedByItem.get(item.purchaseOrderItemId) ?? 0) + Number(item.receivedQuantity));
    }
  }

  const canUpdate = session && hasPermission(session.role, "po.update");
  const canCreateGrn = session && hasPermission(session.role, "grn.create");
  const canCreateInvoice = session && hasPermission(session.role, "invoice.create");

  const itemsWithReceipt = po.items.map((item) => ({
    ...item,
    received: receivedByItem.get(item.id) ?? 0,
    pending: Number(item.quantity) - (receivedByItem.get(item.id) ?? 0),
  }));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-semibold">{po.poNumber}</h1>
            <StatusBadge status={po.status} />
          </div>
          <p className="text-sm text-muted-foreground">
            {po.vendor.companyName} · {formatDate(po.poDate)}
            {po.purchaseRequest && (
              <> · <Link href={`/purchase-requests/${po.purchaseRequest.id}`} className="hover:underline">{po.purchaseRequest.prNumber}</Link></>
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <PoActions poId={po.id} status={po.status} canUpdate={!!canUpdate} />
          {canCreateGrn && ["SENT", "APPROVED", "PARTIALLY_DELIVERED"].includes(po.status) && (
            <ReceiveGoodsDialog poId={po.id} items={itemsWithReceipt} />
          )}
          {canCreateInvoice && (
            <Link href={`/invoices/new?poId=${po.id}`} className="inline-flex h-8 items-center rounded-lg border px-3 text-sm hover:bg-muted">
              Record Invoice
            </Link>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <InfoCard label="Total Amount" value={formatINR(Number(po.totalAmount))} />
        <InfoCard label="Payment Terms" value={po.paymentTerms ?? "--"} />
        <InfoCard label="Warranty" value={po.warrantyText ?? "--"} />
        <InfoCard label="Expected Delivery" value={formatDate(po.expectedDelivery)} />
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Item</TableHead>
                <TableHead className="text-right">Ordered</TableHead>
                <TableHead className="text-right">Received</TableHead>
                <TableHead className="text-right">Pending</TableHead>
                <TableHead className="text-right">Unit Price</TableHead>
                <TableHead className="text-right">Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {itemsWithReceipt.map((item) => (
                <TableRow key={item.id}>
                  <TableCell>{item.itemName}</TableCell>
                  <TableCell className="text-right">{Number(item.quantity)}</TableCell>
                  <TableCell className="text-right">{item.received}</TableCell>
                  <TableCell className="text-right">
                    {item.pending > 0 ? <span className="text-amber-600">{item.pending}</span> : <span className="text-emerald-600">0</span>}
                  </TableCell>
                  <TableCell className="text-right">{formatINR(Number(item.unitPrice))}</TableCell>
                  <TableCell className="text-right">{formatINR(Number(item.total))}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {po.goodsReceipts.length > 0 && (
        <Card>
          <CardContent className="p-5">
            <h3 className="mb-3 text-sm font-semibold">Goods Receipt History</h3>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>GRN No.</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Items</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {po.goodsReceipts.map((g) => (
                  <TableRow key={g.id}>
                    <TableCell>{g.grnNumber}</TableCell>
                    <TableCell>{formatDate(g.receivedDate)}</TableCell>
                    <TableCell>
                      {g.items.map((i) => `${i.purchaseOrderItem.itemName}: ${Number(i.receivedQuantity)}`).join(", ")}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {po.invoices.length > 0 && (
        <Card>
          <CardContent className="p-5">
            <h3 className="mb-3 text-sm font-semibold">Invoices</h3>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Invoice</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {po.invoices.map((inv) => (
                  <TableRow key={inv.id}>
                    <TableCell><Link href={`/invoices/${inv.id}`} className="hover:underline">{inv.invoiceId}</Link></TableCell>
                    <TableCell className="text-right">{formatINR(Number(inv.totalAmount))}</TableCell>
                    <TableCell><StatusBadge status={inv.status} /></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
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

import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requirePagePermission, requireModuleEnabled } from "@/lib/rbac/guard";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StatusBadge } from "@/components/status-badge";
import { formatDate, formatINR } from "@/lib/format";

export default async function PurchaseOrdersPage() {
  await requirePagePermission("po.read");
  await requireModuleEnabled("purchaseOrders");
  const purchaseOrders = await prisma.purchaseOrder.findMany({
    include: { vendor: true },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold">Purchase Orders</h1>
        <p className="text-sm text-muted-foreground">Create, view and manage purchase orders</p>
      </div>

      <div className="rounded-md border bg-background">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>PO No.</TableHead>
              <TableHead>Vendor</TableHead>
              <TableHead>PO Date</TableHead>
              <TableHead className="text-right">Total Amount</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Delivery Date</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {purchaseOrders.length === 0 ? (
              <TableRow><TableCell colSpan={6} className="py-10 text-center text-muted-foreground">No purchase orders yet.</TableCell></TableRow>
            ) : (
              purchaseOrders.map((po) => (
                <TableRow key={po.id}>
                  <TableCell><Link href={`/purchase-orders/${po.id}`} className="font-medium hover:underline">{po.poNumber}</Link></TableCell>
                  <TableCell>{po.vendor.companyName}</TableCell>
                  <TableCell>{formatDate(po.poDate)}</TableCell>
                  <TableCell className="text-right">{formatINR(Number(po.totalAmount))}</TableCell>
                  <TableCell><StatusBadge status={po.status} /></TableCell>
                  <TableCell>{formatDate(po.expectedDelivery)}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

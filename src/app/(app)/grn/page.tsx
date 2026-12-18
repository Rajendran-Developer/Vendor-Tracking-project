import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requirePagePermission, requireModuleEnabled } from "@/lib/rbac/guard";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate } from "@/lib/format";

export default async function GrnPage() {
  await requirePagePermission("grn.read");
  await requireModuleEnabled("grn");
  const goodsReceipts = await prisma.goodsReceipt.findMany({
    include: { purchaseOrder: { include: { vendor: true } }, items: true },
    orderBy: { createdAt: "desc" },
    take: 200,
  });

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold">GRN / Goods Received</h1>
        <p className="text-sm text-muted-foreground">
          Goods receipts are recorded from a Purchase Order&apos;s detail page once it&apos;s sent to the vendor.
        </p>
      </div>

      <div className="rounded-md border bg-background">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>GRN No.</TableHead>
              <TableHead>Purchase Order</TableHead>
              <TableHead>Vendor</TableHead>
              <TableHead>Received Date</TableHead>
              <TableHead>Items</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {goodsReceipts.length === 0 ? (
              <TableRow><TableCell colSpan={5} className="py-10 text-center text-muted-foreground">No goods receipts recorded yet.</TableCell></TableRow>
            ) : (
              goodsReceipts.map((g) => (
                <TableRow key={g.id}>
                  <TableCell className="font-medium">{g.grnNumber}</TableCell>
                  <TableCell><Link href={`/purchase-orders/${g.purchaseOrderId}`} className="hover:underline">{g.purchaseOrder.poNumber}</Link></TableCell>
                  <TableCell>{g.purchaseOrder.vendor.companyName}</TableCell>
                  <TableCell>{formatDate(g.receivedDate)}</TableCell>
                  <TableCell>{g.items.length} item(s)</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

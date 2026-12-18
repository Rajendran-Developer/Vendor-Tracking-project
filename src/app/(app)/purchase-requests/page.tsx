import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requirePagePermission, requireModuleEnabled } from "@/lib/rbac/guard";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StatusBadge } from "@/components/status-badge";
import { formatDate, formatINR } from "@/lib/format";
import { Plus } from "lucide-react";

export default async function PurchaseRequestsPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  await requirePagePermission("purchase_request.read");
  await requireModuleEnabled("purchaseRequests");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page ?? 1));
  const pageSize = 20;

  const [total, requests] = await Promise.all([
    prisma.purchaseRequest.count(),
    prisma.purchaseRequest.findMany({
      include: { requestedBy: true, department: true, items: true },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Purchase Requests</h1>
          <p className="text-sm text-muted-foreground">Request, approve and track IT purchase requisitions</p>
        </div>
        <Button render={<Link href="/purchase-requests/new" />}>
          <Plus className="mr-1.5 h-4 w-4" /> New Request
        </Button>
      </div>

      <div className="rounded-md border bg-background">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>PR No.</TableHead>
              <TableHead>Requested By</TableHead>
              <TableHead>Department</TableHead>
              <TableHead>Priority</TableHead>
              <TableHead>Budget</TableHead>
              <TableHead>Required Date</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {requests.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="py-10 text-center text-muted-foreground">No purchase requests yet.</TableCell>
              </TableRow>
            ) : (
              requests.map((pr) => (
                <TableRow key={pr.id}>
                  <TableCell>
                    <Link href={`/purchase-requests/${pr.id}`} className="font-medium hover:underline">{pr.prNumber}</Link>
                  </TableCell>
                  <TableCell>{pr.requestedBy.name}</TableCell>
                  <TableCell>{pr.department?.name ?? "--"}</TableCell>
                  <TableCell><StatusBadge status={pr.priority} /></TableCell>
                  <TableCell>{pr.budget ? formatINR(Number(pr.budget)) : "--"}</TableCell>
                  <TableCell>{formatDate(pr.requiredDate)}</TableCell>
                  <TableCell><StatusBadge status={pr.status} /></TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
      <p className="text-sm text-muted-foreground">{total} total requests</p>
    </div>
  );
}

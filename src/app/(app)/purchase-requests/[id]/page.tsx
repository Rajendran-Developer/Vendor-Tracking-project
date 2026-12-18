import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth/session";
import { hasPermission } from "@/lib/rbac/permissions";
import { Card, CardContent } from "@/components/ui/card";
import { StatusBadge } from "@/components/status-badge";
import { formatDate, formatINR } from "@/lib/format";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { PrApprovalActions } from "./approval-actions";
import { requireModuleEnabled } from "@/lib/rbac/guard";

const STEPS = ["DRAFT", "SUBMITTED", "MANAGER_APPROVAL", "IT_APPROVAL", "APPROVED", "PURCHASE_IN_PROGRESS", "COMPLETED"];

export default async function PurchaseRequestDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  await requireModuleEnabled("purchaseRequests");
  const { id } = await params;

  const pr = await prisma.purchaseRequest.findUnique({
    where: { id },
    include: {
      requestedBy: true,
      department: true,
      items: { include: { category: true } },
      quotations: { include: { vendor: true } },
      purchaseOrders: { include: { vendor: true } },
    },
  });
  if (!pr) notFound();

  const canApprove = session ? hasPermission(session.role, "purchase_request.approve") : false;
  const isPending = ["SUBMITTED", "MANAGER_APPROVAL", "IT_APPROVAL"].includes(pr.status);
  const stepIndex = pr.status === "REJECTED" || pr.status === "CANCELLED" ? -1 : STEPS.indexOf(pr.status);

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-semibold">{pr.prNumber}</h1>
            <StatusBadge status={pr.status} />
          </div>
          <p className="text-sm text-muted-foreground">
            {pr.requestedBy.name} · {pr.department?.name ?? "No department"} · {formatDate(pr.createdAt)}
          </p>
        </div>
        {pr.status === "APPROVED" && (
          <Button render={<Link href={`/quotations/new?prId=${pr.id}`} />}>Add Quotation</Button>
        )}
      </div>

      {stepIndex >= 0 && (
        <Card>
          <CardContent className="flex flex-wrap items-center gap-2 p-4 text-xs">
            {STEPS.map((step, i) => (
              <div key={step} className="flex items-center gap-2">
                <span
                  className={
                    "rounded-full px-2.5 py-1 " +
                    (i < stepIndex
                      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                      : i === stepIndex
                        ? "bg-blue-500/15 text-blue-700 dark:text-blue-400 font-medium"
                        : "bg-muted text-muted-foreground")
                  }
                >
                  {step.replace(/_/g, " ")}
                </span>
                {i < STEPS.length - 1 && <span className="text-muted-foreground">→</span>}
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {canApprove && isPending && <PrApprovalActions prId={pr.id} />}

      <Card>
        <CardContent className="grid grid-cols-1 gap-x-8 gap-y-2 p-5 text-sm sm:grid-cols-2">
          <div className="flex justify-between"><span className="text-muted-foreground">Priority</span><StatusBadge status={pr.priority} /></div>
          <div className="flex justify-between"><span className="text-muted-foreground">Required Date</span><span>{formatDate(pr.requiredDate)}</span></div>
          <div className="flex justify-between"><span className="text-muted-foreground">Budget</span><span>{pr.budget ? formatINR(Number(pr.budget)) : "--"}</span></div>
          <div className="sm:col-span-2">
            <span className="text-muted-foreground">Purpose</span>
            <p className="mt-1">{pr.purpose}</p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Item</TableHead>
                <TableHead>Specification</TableHead>
                <TableHead>Category</TableHead>
                <TableHead className="text-right">Qty</TableHead>
                <TableHead className="text-right">Est. Price</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pr.items.map((item) => (
                <TableRow key={item.id}>
                  <TableCell>{item.itemName}</TableCell>
                  <TableCell>{item.specification ?? "--"}</TableCell>
                  <TableCell>{item.category?.name ?? "--"}</TableCell>
                  <TableCell className="text-right">{Number(item.quantity)} {item.uom}</TableCell>
                  <TableCell className="text-right">{item.estimatedPrice ? formatINR(Number(item.estimatedPrice)) : "--"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {pr.quotations.length > 0 && (
        <Card>
          <CardContent className="p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold">Quotations ({pr.quotations.length})</h3>
              {pr.quotations.length > 1 && (
                <Button variant="outline" size="sm" render={<Link href={`/purchase-requests/${pr.id}/compare`} />}>
                  Compare Quotations
                </Button>
              )}
            </div>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Quotation</TableHead>
                  <TableHead>Vendor</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pr.quotations.map((q) => (
                  <TableRow key={q.id}>
                    <TableCell><Link href={`/quotations/${q.id}`} className="hover:underline">{q.quotationNumber}</Link></TableCell>
                    <TableCell>{q.vendor.companyName}</TableCell>
                    <TableCell className="text-right">{formatINR(Number(q.totalAmount))}</TableCell>
                    <TableCell><StatusBadge status={q.status} /></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {pr.purchaseOrders.length > 0 && (
        <Card>
          <CardContent className="p-5">
            <h3 className="mb-3 text-sm font-semibold">Purchase Orders</h3>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>PO No.</TableHead>
                  <TableHead>Vendor</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pr.purchaseOrders.map((po) => (
                  <TableRow key={po.id}>
                    <TableCell><Link href={`/purchase-orders/${po.id}`} className="hover:underline">{po.poNumber}</Link></TableCell>
                    <TableCell>{po.vendor.companyName}</TableCell>
                    <TableCell className="text-right">{formatINR(Number(po.totalAmount))}</TableCell>
                    <TableCell><StatusBadge status={po.status} /></TableCell>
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

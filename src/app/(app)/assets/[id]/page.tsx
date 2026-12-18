import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requirePagePermission, requireModuleEnabled } from "@/lib/rbac/guard";
import { Card, CardContent } from "@/components/ui/card";
import { StatusBadge } from "@/components/status-badge";
import { formatDate, daysUntil } from "@/lib/format";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DocumentAttachments } from "@/components/document-attachments";
import { AssignAssetDialog } from "./assign-asset-dialog";

export default async function AssetDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePagePermission("asset.read");
  await requireModuleEnabled("assets");
  const { id } = await params;

  const [asset, users] = await Promise.all([
    prisma.asset.findUnique({
      where: { id },
      include: {
        vendor: true,
        department: true,
        purchaseOrder: true,
        assignments: { include: { assignedTo: true }, orderBy: { assignedDate: "desc" } },
        amcContracts: true,
        documents: true,
      },
    }),
    prisma.user.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
  ]);
  if (!asset) notFound();

  const warrantyDays = asset.warrantyEnd ? daysUntil(asset.warrantyEnd) : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-semibold">{asset.assetTag}</h1>
            <StatusBadge status={asset.status} />
          </div>
          <p className="text-sm text-muted-foreground">{asset.assetType} · {asset.brand} {asset.model}</p>
        </div>
        <AssignAssetDialog assetId={asset.id} users={users} />
      </div>

      {warrantyDays !== null && warrantyDays <= 90 && warrantyDays >= 0 && (
        <Card className="border-amber-500/30 bg-amber-500/5">
          <CardContent className="p-4 text-sm">
            Warranty expires in <span className="font-medium">{warrantyDays} day(s)</span> ({formatDate(asset.warrantyEnd)})
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="grid grid-cols-1 gap-x-8 gap-y-2 p-5 text-sm sm:grid-cols-2">
          <Row label="Serial Number" value={asset.serialNumber} mono />
          <Row label="Location" value={asset.location} />
          <Row label="Department" value={asset.department?.name} />
          <Row label="Vendor" value={asset.vendor?.companyName} />
          <Row label="Purchase Date" value={asset.purchaseDate ? formatDate(asset.purchaseDate) : undefined} />
          <Row label="Purchase Cost" value={asset.purchaseCost ? `₹${Number(asset.purchaseCost).toLocaleString("en-IN")}` : undefined} />
          <Row label="Warranty" value={asset.warrantyStart ? `${formatDate(asset.warrantyStart)} - ${formatDate(asset.warrantyEnd)}` : undefined} />
          <Row label="Warranty Provider" value={asset.warrantyProvider} />
          {asset.purchaseOrder && (
            <div className="flex justify-between">
              <span className="text-muted-foreground">Purchase Order</span>
              <Link href={`/purchase-orders/${asset.purchaseOrder.id}`} className="hover:underline">{asset.purchaseOrder.poNumber}</Link>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-5">
          <h3 className="mb-3 text-sm font-semibold">Assignment History</h3>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Assigned To</TableHead>
                <TableHead>Assigned Date</TableHead>
                <TableHead>Returned Date</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {asset.assignments.length === 0 ? (
                <TableRow><TableCell colSpan={3} className="py-6 text-center text-muted-foreground">No assignment history.</TableCell></TableRow>
              ) : (
                asset.assignments.map((a) => (
                  <TableRow key={a.id}>
                    <TableCell>{a.assignedTo.name}</TableCell>
                    <TableCell>{formatDate(a.assignedDate)}</TableCell>
                    <TableCell>{a.returnedDate ? formatDate(a.returnedDate) : "Current"}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <DocumentAttachments entityType="ASSET" entityId={asset.id} documents={asset.documents} />
    </div>
  );
}

function Row({ label, value, mono }: { label: string; value?: string | null; mono?: boolean }) {
  return (
    <div className="flex justify-between">
      <span className="text-muted-foreground">{label}</span>
      <span className={mono ? "font-mono" : ""}>{value || "--"}</span>
    </div>
  );
}

import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requirePagePermission, requireModuleEnabled } from "@/lib/rbac/guard";
import { Card, CardContent } from "@/components/ui/card";
import { StatusBadge } from "@/components/status-badge";
import { formatDate, formatINR } from "@/lib/format";
import { DocumentAttachments } from "@/components/document-attachments";

export default async function AmcDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePagePermission("contract.read");
  await requireModuleEnabled("contracts");
  const { id } = await params;
  const amc = await prisma.amcContract.findUnique({ where: { id }, include: { vendor: true, asset: true, documents: true } });
  if (!amc) notFound();

  return (
    <div className="space-y-4">
      <div>
        <div className="flex items-center gap-2">
          <h1 className="text-xl font-semibold">{amc.amcNumber}</h1>
          <StatusBadge status={amc.status} />
        </div>
        <p className="text-sm text-muted-foreground">
          <Link href={`/vendors/${amc.vendorId}`} className="hover:underline">{amc.vendor.companyName}</Link>
          {amc.asset && <> · <Link href={`/assets/${amc.asset.id}`} className="hover:underline">{amc.asset.assetTag}</Link></>}
        </p>
      </div>

      <Card>
        <CardContent className="grid grid-cols-1 gap-x-8 gap-y-2 p-5 text-sm sm:grid-cols-2">
          <Row label="Service" value={amc.serviceDescription} />
          <Row label="Start Date" value={formatDate(amc.startDate)} />
          <Row label="End Date" value={formatDate(amc.endDate)} />
          <Row label="Annual Value" value={formatINR(Number(amc.annualValue))} />
          <Row label="SLA" value={amc.sla} />
          <Row label="Contact Person" value={amc.contactPerson} />
        </CardContent>
      </Card>

      <DocumentAttachments entityType="AMC_CONTRACT" entityId={amc.id} documents={amc.documents} />
    </div>
  );
}

function Row({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="flex justify-between">
      <span className="text-muted-foreground">{label}</span>
      <span>{value || "--"}</span>
    </div>
  );
}

import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requirePagePermission, requireModuleEnabled } from "@/lib/rbac/guard";
import { Card, CardContent } from "@/components/ui/card";
import { StatusBadge } from "@/components/status-badge";
import { formatDate, formatINR } from "@/lib/format";
import { DocumentAttachments } from "@/components/document-attachments";

export default async function ContractDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePagePermission("contract.read");
  await requireModuleEnabled("contracts");
  const { id } = await params;
  const contract = await prisma.contract.findUnique({ where: { id }, include: { vendor: true, documents: true } });
  if (!contract) notFound();

  return (
    <div className="space-y-4">
      <div>
        <div className="flex items-center gap-2">
          <h1 className="text-xl font-semibold">{contract.contractNumber}</h1>
          <StatusBadge status={contract.status} />
        </div>
        <p className="text-sm text-muted-foreground">
          <Link href={`/vendors/${contract.vendorId}`} className="hover:underline">{contract.vendor.companyName}</Link> · {contract.title}
        </p>
      </div>

      <Card>
        <CardContent className="grid grid-cols-1 gap-x-8 gap-y-2 p-5 text-sm sm:grid-cols-2">
          <Row label="Type" value={contract.contractType.replace(/_/g, " ")} />
          <Row label="Sub Category" value={contract.subCategory} />
          <Row label="Start Date" value={formatDate(contract.startDate)} />
          <Row label="End Date" value={formatDate(contract.endDate)} />
          <Row label="Cost" value={contract.cost ? formatINR(Number(contract.cost)) : undefined} />
          <Row label="Billing Frequency" value={contract.paymentFrequency ?? undefined} />
          <Row label="Auto Renew" value={contract.autoRenew ? "Yes" : "No"} />
        </CardContent>
      </Card>

      <DocumentAttachments entityType="CONTRACT" entityId={contract.id} documents={contract.documents} />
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

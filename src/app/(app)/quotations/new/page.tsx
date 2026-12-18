import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requirePagePermission, requireModuleEnabled } from "@/lib/rbac/guard";
import { QuotationForm } from "../quotation-form";

export default async function NewQuotationPage({ searchParams }: { searchParams: Promise<{ prId?: string }> }) {
  await requirePagePermission("quotation.create");
  await requireModuleEnabled("quotations");
  const { prId } = await searchParams;

  const [pr, vendors] = await Promise.all([
    prId ? prisma.purchaseRequest.findUnique({ where: { id: prId }, include: { items: true } }) : Promise.resolve(null),
    prisma.vendor.findMany({ where: { status: "ACTIVE", deletedAt: null }, orderBy: { companyName: "asc" } }),
  ]);
  if (prId && !pr) notFound();

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div>
        <h1 className="text-xl font-semibold">New Quotation</h1>
        <p className="text-sm text-muted-foreground">
          {pr ? `Against ${pr.prNumber} — ${pr.purpose}` : "Record a vendor quotation and attach the document"}
        </p>
      </div>
      <QuotationForm purchaseRequestId={pr?.id} vendors={vendors} prItems={pr?.items ?? []} />
    </div>
  );
}

import { prisma } from "@/lib/prisma";
import { requirePagePermission, requireModuleEnabled } from "@/lib/rbac/guard";
import { PurchaseRequestForm } from "../pr-form";

export default async function NewPurchaseRequestPage() {
  await requirePagePermission("purchase_request.create");
  await requireModuleEnabled("purchaseRequests");
  const [departments, categories] = await Promise.all([
    prisma.department.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
    prisma.category.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
  ]);

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div>
        <h1 className="text-xl font-semibold">New Purchase Request</h1>
        <p className="text-sm text-muted-foreground">Request IT equipment or services for procurement</p>
      </div>
      <PurchaseRequestForm departments={departments} categories={categories} />
    </div>
  );
}

import { prisma } from "@/lib/prisma";
import { requirePagePermission, requireModuleEnabled } from "@/lib/rbac/guard";
import { AssetForm } from "../asset-form";

export default async function NewAssetPage() {
  await requirePagePermission("asset.create");
  await requireModuleEnabled("assets");
  const [vendors, departments] = await Promise.all([
    prisma.vendor.findMany({ where: { deletedAt: null }, orderBy: { companyName: "asc" } }),
    prisma.department.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
  ]);

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div>
        <h1 className="text-xl font-semibold">New Asset</h1>
        <p className="text-sm text-muted-foreground">Register a new IT asset</p>
      </div>
      <AssetForm vendors={vendors} departments={departments} />
    </div>
  );
}

import { prisma } from "@/lib/prisma";
import { requirePagePermission } from "@/lib/rbac/guard";
import { VendorForm } from "../vendor-form";

export default async function NewVendorPage() {
  await requirePagePermission("vendor.create");
  const categories = await prisma.category.findMany({ where: { active: true }, orderBy: { name: "asc" } });

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div>
        <h1 className="text-xl font-semibold">New Vendor</h1>
        <p className="text-sm text-muted-foreground">Add a new IT vendor to the directory</p>
      </div>
      <VendorForm categories={categories} />
    </div>
  );
}

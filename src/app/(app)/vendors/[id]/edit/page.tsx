import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requirePagePermission } from "@/lib/rbac/guard";
import { VendorForm } from "../../vendor-form";

export default async function EditVendorPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePagePermission("vendor.update");
  const { id } = await params;
  const [vendor, categories] = await Promise.all([
    prisma.vendor.findUnique({ where: { id } }),
    prisma.category.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
  ]);
  if (!vendor || vendor.deletedAt) notFound();

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div>
        <h1 className="text-xl font-semibold">Edit Vendor</h1>
        <p className="text-sm text-muted-foreground">{vendor.companyName}</p>
      </div>
      <VendorForm
        categories={categories}
        vendor={{
          id: vendor.id,
          companyName: vendor.companyName,
          legalName: vendor.legalName ?? undefined,
          vendorType: vendor.vendorType,
          categoryId: vendor.categoryId,
          email: vendor.email ?? "",
          phone: vendor.phone ?? undefined,
          addressLine1: vendor.addressLine1 ?? undefined,
          addressLine2: vendor.addressLine2 ?? undefined,
          city: vendor.city ?? undefined,
          state: vendor.state ?? undefined,
          country: vendor.country,
          pincode: vendor.pincode ?? undefined,
          gstin: vendor.gstin ?? "",
          pan: vendor.pan ?? "",
          cin: vendor.cin ?? undefined,
          msmeStatus: vendor.msmeStatus,
          paymentTerms: vendor.paymentTerms ?? undefined,
          currency: vendor.currency,
          status: vendor.status,
          notes: vendor.notes ?? undefined,
        }}
      />
    </div>
  );
}

import { prisma } from "@/lib/prisma";
import { requirePagePermission, requireModuleEnabled } from "@/lib/rbac/guard";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ContractForm } from "../contract-form";
import { AmcForm } from "../amc-form";

export default async function NewContractPage() {
  await requirePagePermission("contract.create");
  await requireModuleEnabled("contracts");
  const [vendors, assets] = await Promise.all([
    prisma.vendor.findMany({ where: { deletedAt: null }, orderBy: { companyName: "asc" } }),
    prisma.asset.findMany({ orderBy: { assetTag: "asc" } }),
  ]);

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div>
        <h1 className="text-xl font-semibold">New Contract</h1>
        <p className="text-sm text-muted-foreground">Add a vendor contract or an AMC</p>
      </div>
      <Tabs defaultValue="contract">
        <TabsList>
          <TabsTrigger value="contract">Contract</TabsTrigger>
          <TabsTrigger value="amc">AMC</TabsTrigger>
        </TabsList>
        <TabsContent value="contract" className="mt-4">
          <ContractForm vendors={vendors} />
        </TabsContent>
        <TabsContent value="amc" className="mt-4">
          <AmcForm vendors={vendors} assets={assets} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

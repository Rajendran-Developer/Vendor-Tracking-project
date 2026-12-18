import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requirePagePermission, requireModuleEnabled } from "@/lib/rbac/guard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StatusBadge } from "@/components/status-badge";
import { formatDate } from "@/lib/format";
import { Plus, Search } from "lucide-react";

export default async function AssetsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requirePagePermission("asset.read");
  await requireModuleEnabled("assets");
  const sp = await searchParams;
  const q = sp.q?.trim();

  const assets = await prisma.asset.findMany({
    where: q
      ? {
          OR: [
            { assetTag: { contains: q, mode: "insensitive" } },
            { serialNumber: { contains: q, mode: "insensitive" } },
            { assetType: { contains: q, mode: "insensitive" } },
          ],
        }
      : undefined,
    include: { department: true, assignments: { where: { returnedDate: null }, include: { assignedTo: true } } },
    orderBy: { createdAt: "desc" },
    take: 200,
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">IT Assets</h1>
          <p className="text-sm text-muted-foreground">Track hardware, warranty and assignment</p>
        </div>
        <Button render={<Link href="/assets/new" />}>
          <Plus className="mr-1.5 h-4 w-4" /> New Asset
        </Button>
      </div>

      <form className="flex items-center gap-2">
        <div className="relative max-w-sm flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input name="q" defaultValue={q} placeholder="Search by tag, serial, type..." className="pl-8" />
        </div>
        <Button type="submit" variant="outline">Search</Button>
      </form>

      <div className="rounded-md border bg-background">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Asset Tag</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Serial No.</TableHead>
              <TableHead>Department</TableHead>
              <TableHead>Assigned To</TableHead>
              <TableHead>Warranty End</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {assets.length === 0 ? (
              <TableRow><TableCell colSpan={7} className="py-10 text-center text-muted-foreground">No assets found.</TableCell></TableRow>
            ) : (
              assets.map((a) => (
                <TableRow key={a.id}>
                  <TableCell><Link href={`/assets/${a.id}`} className="font-medium hover:underline">{a.assetTag}</Link></TableCell>
                  <TableCell>{a.assetType}</TableCell>
                  <TableCell className="font-mono text-xs">{a.serialNumber ?? "--"}</TableCell>
                  <TableCell>{a.department?.name ?? "--"}</TableCell>
                  <TableCell>{a.assignments[0]?.assignedTo.name ?? "--"}</TableCell>
                  <TableCell>{formatDate(a.warrantyEnd)}</TableCell>
                  <TableCell><StatusBadge status={a.status} /></TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

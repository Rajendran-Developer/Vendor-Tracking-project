import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requirePagePermission, requireModuleEnabled } from "@/lib/rbac/guard";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StatusBadge } from "@/components/status-badge";
import { formatINR } from "@/lib/format";
import { Plus } from "lucide-react";

export default async function ProjectsPage() {
  await requirePagePermission("project.read");
  await requireModuleEnabled("projects");

  const projects = await prisma.project.findMany({
    include: { documents: true },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Projects</h1>
          <p className="text-sm text-muted-foreground">
            Drawings, port matrix, BOQ versions and WO/PO tracked per project
          </p>
        </div>
        <Button render={<Link href="/projects/new" />}>
          <Plus className="mr-1.5 h-4 w-4" /> New Project
        </Button>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Project</TableHead>
                <TableHead>Number</TableHead>
                <TableHead>Documents</TableHead>
                <TableHead className="text-right">Estimate</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {projects.length === 0 ? (
                <TableRow><TableCell colSpan={5} className="py-10 text-center text-muted-foreground">No projects yet.</TableCell></TableRow>
              ) : (
                projects.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell><Link href={`/projects/${p.id}`} className="font-medium hover:underline">{p.name}</Link></TableCell>
                    <TableCell className="text-muted-foreground">{p.projectNumber}</TableCell>
                    <TableCell>{p.documents.length}</TableCell>
                    <TableCell className="text-right">{p.estimate ? formatINR(Number(p.estimate)) : "--"}</TableCell>
                    <TableCell><StatusBadge status={p.status} /></TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

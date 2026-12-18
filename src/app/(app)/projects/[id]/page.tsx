import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requirePagePermission, requireModuleEnabled } from "@/lib/rbac/guard";
import { Card, CardContent } from "@/components/ui/card";
import { StatusBadge } from "@/components/status-badge";
import { formatDate, formatINR } from "@/lib/format";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PROJECT_DOC_TYPE_LABELS } from "@/lib/validation/project";
import { AddProjectDocumentDialog } from "./add-document-dialog";
import { Download } from "lucide-react";

export default async function ProjectDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePagePermission("project.read");
  await requireModuleEnabled("projects");
  const { id } = await params;

  const project = await prisma.project.findUnique({
    where: { id },
    include: { documents: { include: { document: true }, orderBy: { date: "desc" } } },
  });
  if (!project) notFound();

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-semibold">{project.name}</h1>
            <StatusBadge status={project.status} />
          </div>
          <p className="text-sm text-muted-foreground">{project.projectNumber}</p>
        </div>
        <AddProjectDocumentDialog projectId={project.id} />
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Project Estimate</p>
            <p className="mt-1 text-lg font-semibold">{project.estimate ? formatINR(Number(project.estimate)) : "--"}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Documents</p>
            <p className="mt-1 text-lg font-semibold">{project.documents.length}</p>
          </CardContent>
        </Card>
      </div>

      {project.description && (
        <Card>
          <CardContent className="p-4 text-sm">
            <p className="font-medium">Description</p>
            <p className="mt-1 text-muted-foreground">{project.description}</p>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Type</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>File</TableHead>
                <TableHead>Notes</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {project.documents.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="py-10 text-center text-muted-foreground">
                    No drawings, port matrix, BOQ or WO/PO added yet.
                  </TableCell>
                </TableRow>
              ) : (
                project.documents.map((doc) => (
                  <TableRow key={doc.id}>
                    <TableCell className="font-medium">{PROJECT_DOC_TYPE_LABELS[doc.docType]}</TableCell>
                    <TableCell>{formatDate(doc.date)}</TableCell>
                    <TableCell>
                      {doc.document ? (
                        <a
                          href={`/api/documents/${doc.document.id}/download`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-primary hover:underline"
                        >
                          <Download className="h-3.5 w-3.5" /> {doc.document.fileName}
                        </a>
                      ) : (
                        <span className="text-muted-foreground">No file attached</span>
                      )}
                    </TableCell>
                    <TableCell className="text-muted-foreground">{doc.notes ?? "--"}</TableCell>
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

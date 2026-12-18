import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission, toApiError } from "@/lib/rbac/guard";
import { projectDocumentSchema } from "@/lib/validation/project";
import { validateUpload, buildStorageKey, uploadDocument } from "@/lib/storage";
import { writeAuditLog } from "@/lib/audit";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requirePermission("project.update");
    const { id } = await params;

    const project = await prisma.project.findUnique({ where: { id } });
    if (!project) return NextResponse.json({ error: "Project not found." }, { status: 404 });

    const form = await request.formData();
    const parsed = projectDocumentSchema.safeParse({
      docType: form.get("docType"),
      date: form.get("date"),
      notes: form.get("notes") || undefined,
    });
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid document data" }, { status: 400 });
    }

    const file = form.get("file");
    let documentId: string | undefined;

    if (file instanceof File) {
      try {
        validateUpload(file.name, file.type, file.size);
      } catch (validationErr) {
        const message = validationErr instanceof Error ? validationErr.message : "This file cannot be uploaded.";
        return NextResponse.json({ error: message }, { status: 400 });
      }
      const buffer = Buffer.from(await file.arrayBuffer());
      const storageKey = buildStorageKey("PROJECT", id, file.name);
      await uploadDocument(storageKey, buffer, file.type);

      const document = await prisma.document.create({
        data: {
          entityType: "PROJECT",
          entityId: id,
          fileName: file.name,
          storageKey,
          mimeType: file.type,
          sizeBytes: file.size,
          uploadedById: session.userId,
        },
      });
      documentId = document.id;
    }

    const projectDocument = await prisma.projectDocument.create({
      data: { projectId: id, ...parsed.data, documentId },
      include: { document: true },
    });

    await writeAuditLog({
      userId: session.userId,
      action: "PROJECT_DOCUMENT_ADDED",
      entityType: "Project",
      entityId: id,
      newValue: { docType: parsed.data.docType, date: parsed.data.date, hasFile: !!documentId },
      request,
    });

    return NextResponse.json({ projectDocument }, { status: 201 });
  } catch (err) {
    const { status, message } = toApiError(err);
    return NextResponse.json({ error: message }, { status });
  }
}

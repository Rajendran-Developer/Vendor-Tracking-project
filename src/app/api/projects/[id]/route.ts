import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission, toApiError } from "@/lib/rbac/guard";
import { projectSchema } from "@/lib/validation/project";
import { writeAuditLog } from "@/lib/audit";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requirePermission("project.read");
    const { id } = await params;
    const project = await prisma.project.findUnique({
      where: { id },
      include: { documents: { include: { document: true }, orderBy: { date: "desc" } } },
    });
    if (!project) return NextResponse.json({ error: "Project not found." }, { status: 404 });
    return NextResponse.json({ project });
  } catch (err) {
    const { status, message } = toApiError(err);
    return NextResponse.json({ error: message }, { status });
  }
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requirePermission("project.update");
    const { id } = await params;
    const existing = await prisma.project.findUnique({ where: { id } });
    if (!existing) return NextResponse.json({ error: "Project not found." }, { status: 404 });

    const parsed = projectSchema.partial().safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid update" }, { status: 400 });
    }

    const project = await prisma.project.update({ where: { id }, data: parsed.data });

    await writeAuditLog({
      userId: session.userId,
      action: "PROJECT_UPDATED",
      entityType: "Project",
      entityId: id,
      oldValue: existing,
      newValue: project,
      request,
    });

    return NextResponse.json({ project });
  } catch (err) {
    const { status, message } = toApiError(err);
    return NextResponse.json({ error: message }, { status });
  }
}

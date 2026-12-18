import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission, toApiError } from "@/lib/rbac/guard";
import { projectSchema } from "@/lib/validation/project";
import { nextNumber, NUMBER_KEYS } from "@/lib/numbering";
import { writeAuditLog } from "@/lib/audit";

export async function GET() {
  try {
    await requirePermission("project.read");
    const projects = await prisma.project.findMany({
      include: { documents: true },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ projects });
  } catch (err) {
    const { status, message } = toApiError(err);
    return NextResponse.json({ error: message }, { status });
  }
}

export async function POST(request: Request) {
  try {
    const session = await requirePermission("project.create");
    const parsed = projectSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid project data" }, { status: 400 });
    }

    const projectNumber = await nextNumber(NUMBER_KEYS.PROJECT.key, NUMBER_KEYS.PROJECT.prefix, false);
    const project = await prisma.project.create({
      data: { ...parsed.data, projectNumber, createdById: session.userId },
    });

    await writeAuditLog({
      userId: session.userId,
      action: "PROJECT_CREATED",
      entityType: "Project",
      entityId: project.id,
      newValue: project,
      request,
    });

    return NextResponse.json({ project }, { status: 201 });
  } catch (err) {
    const { status, message } = toApiError(err);
    return NextResponse.json({ error: message }, { status });
  }
}

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission, toApiError } from "@/lib/rbac/guard";
import { createUserSchema } from "@/lib/validation/user";
import { hashPassword } from "@/lib/auth/password";
import { writeAuditLog } from "@/lib/audit";

export async function GET() {
  try {
    await requirePermission("admin.users");
    const users = await prisma.user.findMany({
      include: { department: true },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ users });
  } catch (err) {
    const { status, message } = toApiError(err);
    return NextResponse.json({ error: message }, { status });
  }
}

export async function POST(request: Request) {
  try {
    const session = await requirePermission("admin.users");
    const body = await request.json();
    const parsed = createUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid user data" }, { status: 400 });
    }

    const existing = await prisma.user.findUnique({ where: { email: parsed.data.email.toLowerCase() } });
    if (existing) {
      return NextResponse.json({ error: "A user with this email already exists." }, { status: 409 });
    }

    const passwordHash = await hashPassword(parsed.data.password);
    const user = await prisma.user.create({
      data: {
        name: parsed.data.name,
        email: parsed.data.email.toLowerCase(),
        passwordHash,
        role: parsed.data.role,
        departmentId: parsed.data.departmentId || null,
      },
    });

    await writeAuditLog({
      userId: session.userId,
      action: "USER_CREATED",
      entityType: "User",
      entityId: user.id,
      newValue: { name: user.name, email: user.email, role: user.role },
      request,
    });

    const { passwordHash: _omit, ...safeUser } = user;
    void _omit;
    return NextResponse.json({ user: safeUser }, { status: 201 });
  } catch (err) {
    const { status, message } = toApiError(err);
    return NextResponse.json({ error: message }, { status });
  }
}

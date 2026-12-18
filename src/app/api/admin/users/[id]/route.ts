import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePermission, requireUser, toApiError } from "@/lib/rbac/guard";
import { updateUserSchema } from "@/lib/validation/user";
import { hashPassword } from "@/lib/auth/password";
import { writeAuditLog } from "@/lib/audit";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requirePermission("admin.users");
    const { id } = await params;
    const body = await request.json();
    const parsed = updateUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid update" }, { status: 400 });
    }

    const existing = await prisma.user.findUnique({ where: { id } });
    if (!existing) return NextResponse.json({ error: "User not found." }, { status: 404 });

    // Prevent a super admin from locking themselves out by deactivating their own account.
    const actingUser = await requireUser();
    if (actingUser.userId === id && parsed.data.active === false) {
      return NextResponse.json({ error: "You cannot deactivate your own account." }, { status: 400 });
    }

    const { password, ...rest } = parsed.data;
    const user = await prisma.user.update({
      where: { id },
      data: {
        ...rest,
        departmentId: rest.departmentId === undefined ? undefined : rest.departmentId || null,
        ...(password ? { passwordHash: await hashPassword(password) } : {}),
      },
    });

    await writeAuditLog({
      userId: session.userId,
      action: "USER_UPDATED",
      entityType: "User",
      entityId: id,
      oldValue: { role: existing.role, active: existing.active },
      newValue: { role: user.role, active: user.active, passwordChanged: !!password },
      request,
    });

    const { passwordHash: _omit, ...safeUser } = user;
    void _omit;
    return NextResponse.json({ user: safeUser });
  } catch (err) {
    const { status, message } = toApiError(err);
    return NextResponse.json({ error: message }, { status });
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requirePermission("admin.users");
    const { id } = await params;

    const existing = await prisma.user.findUnique({ where: { id } });
    if (!existing) return NextResponse.json({ error: "User not found." }, { status: 404 });

    const actingUser = await requireUser();
    if (actingUser.userId === id) {
      return NextResponse.json({ error: "You cannot delete your own account." }, { status: 400 });
    }

    try {
      await prisma.user.delete({ where: { id } });
    } catch {
      // The user created purchase requests, approvals, etc. that reference
      // them by a required foreign key — deleting would break that history.
      // Deactivating preserves the audit trail while still blocking login.
      await prisma.user.update({ where: { id }, data: { active: false } });
      await writeAuditLog({
        userId: session.userId,
        action: "USER_DEACTIVATED_INSTEAD_OF_DELETED",
        entityType: "User",
        entityId: id,
        newValue: { reason: "User has historical records referencing them" },
        request,
      });
      return NextResponse.json({
        ok: true,
        deactivatedInstead: true,
        message: "This user has existing records (requests, approvals, etc.) so they were deactivated instead of deleted, to preserve history.",
      });
    }

    await writeAuditLog({
      userId: session.userId,
      action: "USER_DELETED",
      entityType: "User",
      entityId: id,
      oldValue: { name: existing.name, email: existing.email, role: existing.role },
      request,
    });

    return NextResponse.json({ ok: true, deactivatedInstead: false });
  } catch (err) {
    const { status, message } = toApiError(err);
    return NextResponse.json({ error: message }, { status });
  }
}

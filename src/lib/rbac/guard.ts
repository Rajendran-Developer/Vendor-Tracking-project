import "server-only";
import { notFound, redirect } from "next/navigation";
import { getSession, type SessionPayload } from "@/lib/auth/session";
import { hasPermission, type Permission } from "./permissions";
import { isModuleEnabled } from "@/lib/settings";
import type { ModuleKey } from "@/lib/modules";

export class UnauthorizedError extends Error {
  status = 401;
  constructor(message = "Authentication required") {
    super(message);
  }
}

export class ForbiddenError extends Error {
  status = 403;
  constructor(message = "You do not have permission to perform this action") {
    super(message);
  }
}

/** Server-side guard: throws if no valid session. Use in API routes / server actions. */
export async function requireUser(): Promise<SessionPayload> {
  const session = await getSession();
  if (!session) throw new UnauthorizedError();
  return session;
}

/** Server-side guard: throws if user lacks the permission. Always enforced server-side, never trust the client. */
export async function requirePermission(permission: Permission): Promise<SessionPayload> {
  const session = await requireUser();
  if (!hasPermission(session.role, permission)) {
    throw new ForbiddenError(`Missing permission: ${permission}`);
  }
  return session;
}

/**
 * Page-level guard for Server Component pages: redirects to /login (no
 * session) or /access-denied (wrong role) instead of throwing a raw error
 * that Next would otherwise surface as an uncaught 500. Use this in
 * page.tsx files; keep using requirePermission() in API routes, where the
 * thrown error is caught and turned into a proper JSON 401/403.
 */
export async function requirePagePermission(permission: Permission): Promise<SessionPayload> {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!hasPermission(session.role, permission)) redirect("/access-denied");
  return session;
}

/**
 * Page-level guard: 404s a route whose module has been turned off in
 * Admin > Settings. Call this in page.tsx files for optional modules
 * (Purchase Requests, Quotations, Purchase Orders, GRN, Assets, Contracts)
 * so direct URL access is blocked even though the sidebar link is hidden.
 */
export async function requireModuleEnabled(module: ModuleKey): Promise<void> {
  const enabled = await isModuleEnabled(module);
  if (!enabled) notFound();
}

export function toApiError(err: unknown): { status: number; message: string } {
  if (err instanceof UnauthorizedError || err instanceof ForbiddenError) {
    return { status: err.status, message: err.message };
  }
  return { status: 500, message: "Something went wrong. Please try again." };
}

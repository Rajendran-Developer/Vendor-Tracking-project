import type { Role } from "@/generated/prisma/client";

// Granular permission strings, e.g. "vendor.read", "invoice.approve".
export type Permission =
  | "vendor.read" | "vendor.create" | "vendor.update" | "vendor.delete"
  | "purchase_request.read" | "purchase_request.create" | "purchase_request.update" | "purchase_request.approve" | "purchase_request.delete"
  | "quotation.read" | "quotation.create" | "quotation.update" | "quotation.select"
  | "po.read" | "po.create" | "po.update" | "po.approve" | "po.cancel"
  | "grn.read" | "grn.create"
  | "invoice.read" | "invoice.create" | "invoice.verify" | "invoice.match_override" | "invoice.approve" | "invoice.reject"
  | "payment.read" | "payment.create"
  | "asset.read" | "asset.create" | "asset.update" | "asset.assign"
  | "contract.read" | "contract.create" | "contract.update"
  | "project.read" | "project.create" | "project.update"
  | "reports.read" | "reports.export"
  | "audit.read"
  | "admin.users" | "admin.roles" | "admin.departments" | "admin.categories" | "admin.approval_rules" | "admin.settings";

const ALL: Permission[] = [
  "vendor.read", "vendor.create", "vendor.update", "vendor.delete",
  "purchase_request.read", "purchase_request.create", "purchase_request.update", "purchase_request.approve", "purchase_request.delete",
  "quotation.read", "quotation.create", "quotation.update", "quotation.select",
  "po.read", "po.create", "po.update", "po.approve", "po.cancel",
  "grn.read", "grn.create",
  "invoice.read", "invoice.create", "invoice.verify", "invoice.match_override", "invoice.approve", "invoice.reject",
  "payment.read", "payment.create",
  "asset.read", "asset.create", "asset.update", "asset.assign",
  "contract.read", "contract.create", "contract.update",
  "project.read", "project.create", "project.update",
  "reports.read", "reports.export",
  "audit.read",
  "admin.users", "admin.roles", "admin.departments", "admin.categories", "admin.approval_rules", "admin.settings",
];

const READ_ONLY: Permission[] = [
  "vendor.read", "purchase_request.read", "quotation.read", "po.read", "grn.read",
  "invoice.read", "payment.read", "asset.read", "contract.read", "project.read", "reports.read",
];

export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  SUPER_ADMIN: ALL,
  // IT_ADMIN gets full admin access too — in a small IT department this
  // role is the day-to-day operator, not just Super Admin.
  IT_ADMIN: ALL,
  IT_USER: [
    "vendor.read", "vendor.create", "vendor.update",
    "purchase_request.read", "purchase_request.create", "purchase_request.update",
    "quotation.read", "quotation.create", "quotation.update", "quotation.select",
    "po.read", "po.create", "po.update",
    "grn.read", "grn.create",
    "invoice.read", "invoice.create", "invoice.verify",
    "asset.read", "asset.create", "asset.update", "asset.assign",
    "contract.read", "contract.create", "contract.update",
    "project.read", "project.create", "project.update",
    "reports.read",
  ],
  REQUESTER: [
    "vendor.read",
    "purchase_request.read", "purchase_request.create", "purchase_request.update",
    "asset.read",
  ],
  APPROVER: [
    ...READ_ONLY,
    "purchase_request.approve", "po.approve", "invoice.approve", "invoice.reject",
  ],
  PURCHASE: [
    "vendor.read", "vendor.create", "vendor.update",
    "purchase_request.read",
    "quotation.read", "quotation.create", "quotation.update", "quotation.select",
    "po.read", "po.create", "po.update", "po.cancel",
    "grn.read", "grn.create",
    "invoice.read",
    "project.read", "project.create", "project.update",
    "reports.read",
  ],
  FINANCE: [
    "vendor.read",
    "invoice.read", "invoice.verify", "invoice.match_override", "invoice.approve", "invoice.reject",
    "payment.read", "payment.create",
    "reports.read", "reports.export",
    "po.read", "grn.read",
  ],
  AUDITOR: [...READ_ONLY, "audit.read", "reports.export"],
  VENDOR: [], // vendor portal uses separate scoped queries, not this permission set
};

export function hasPermission(role: Role, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

export function hasAnyPermission(role: Role, permissions: Permission[]): boolean {
  return permissions.some((p) => hasPermission(role, p));
}

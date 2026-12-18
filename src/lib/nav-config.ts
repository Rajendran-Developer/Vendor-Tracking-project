import type { Permission } from "@/lib/rbac/permissions";
import type { ModuleKey } from "@/lib/modules";
import type { LucideIcon } from "lucide-react";
import {
  LayoutDashboard,
  FileText,
  FileSpreadsheet,
  ShoppingCart,
  PackageCheck,
  Receipt,
  Building2,
  Wallet,
  Laptop,
  FileSignature,
  BarChart3,
  Bell,
  ShieldCheck,
  Settings,
  FolderKanban,
} from "lucide-react";

export type NavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  permission?: Permission;
  /** Hidden when this optional module is turned off in Admin > Settings. */
  module?: ModuleKey;
  children?: { label: string; href: string; permission?: Permission }[];
};

export const NAV_SECTIONS: { title?: string; items: NavItem[] }[] = [
  {
    items: [{ label: "Dashboard", href: "/dashboard", icon: LayoutDashboard }],
  },
  {
    title: "Procurement",
    items: [
      {
        label: "Purchase Requests",
        href: "/purchase-requests",
        icon: FileText,
        permission: "purchase_request.read",
        module: "purchaseRequests",
      },
      { label: "Quotations", href: "/quotations", icon: FileSpreadsheet, permission: "quotation.read", module: "quotations" },
      { label: "Purchase Orders", href: "/purchase-orders", icon: ShoppingCart, permission: "po.read", module: "purchaseOrders" },
      { label: "GRN / Goods Received", href: "/grn", icon: PackageCheck, permission: "grn.read", module: "grn" },
    ],
  },
  {
    title: "Finance",
    items: [
      { label: "Invoices", href: "/invoices", icon: Receipt, permission: "invoice.read" },
      { label: "Payments", href: "/payments", icon: Wallet, permission: "payment.read" },
    ],
  },
  {
    items: [
      { label: "Vendors", href: "/vendors", icon: Building2, permission: "vendor.read" },
      { label: "Projects", href: "/projects", icon: FolderKanban, permission: "project.read", module: "projects" },
      { label: "Assets", href: "/assets", icon: Laptop, permission: "asset.read", module: "assets" },
      { label: "Contracts & AMC", href: "/contracts", icon: FileSignature, permission: "contract.read", module: "contracts" },
      { label: "Reports", href: "/reports", icon: BarChart3, permission: "reports.read" },
      { label: "Notifications", href: "/notifications", icon: Bell },
      { label: "Audit Logs", href: "/audit-logs", icon: ShieldCheck, permission: "audit.read" },
    ],
  },
  {
    title: "Administration",
    items: [{ label: "Administration", href: "/admin", icon: Settings, permission: "admin.users" }],
  },
];

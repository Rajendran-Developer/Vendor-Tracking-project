"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { NAV_SECTIONS } from "@/lib/nav-config";
import { hasPermission } from "@/lib/rbac/permissions";
import type { ModuleToggles } from "@/lib/modules";
import type { Role } from "@/generated/prisma/client";
import { Boxes } from "lucide-react";

export function SidebarNav({ role, enabledModules }: { role: Role; enabledModules: ModuleToggles }) {
  const pathname = usePathname();

  return (
    <nav className="flex h-full w-64 shrink-0 flex-col border-r border-white/10 bg-[#0b1220] text-slate-200">
      <div className="flex h-14 items-center gap-2 border-b border-white/10 px-4">
        <div className="flex h-7 w-7 items-center justify-center rounded-md bg-blue-600 text-white">
          <Boxes className="h-4 w-4" />
        </div>
        <span className="text-sm font-semibold text-white">IT Procurement</span>
      </div>
      <div className="flex-1 overflow-y-auto py-3">
        {NAV_SECTIONS.map((section, idx) => {
          const items = section.items.filter(
            (item) =>
              (!item.permission || hasPermission(role, item.permission)) &&
              (!item.module || enabledModules[item.module] !== false)
          );
          if (items.length === 0) return null;
          return (
            <div key={idx} className="mb-3 px-3">
              {section.title && (
                <p className="mb-1 px-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  {section.title}
                </p>
              )}
              <ul className="space-y-0.5">
                {items.map((item) => {
                  const active = pathname === item.href || pathname.startsWith(item.href + "/");
                  const Icon = item.icon;
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        className={cn(
                          "flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-sm transition-colors",
                          active
                            ? "bg-blue-600 text-white font-medium"
                            : "text-slate-300 hover:bg-white/5 hover:text-white"
                        )}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </div>
    </nav>
  );
}

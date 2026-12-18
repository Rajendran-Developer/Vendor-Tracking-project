import Link from "next/link";
import { requirePagePermission } from "@/lib/rbac/guard";
import { Card, CardContent } from "@/components/ui/card";
import { Users, Settings } from "lucide-react";

const SECTIONS = [
  { href: "/admin/users", title: "Users & Roles", description: "Create user accounts and assign RBAC roles", icon: Users },
  { href: "/admin/settings", title: "System Settings", description: "Toggle approval requirements and other workflow behavior", icon: Settings },
];

export default async function AdminPage() {
  await requirePagePermission("admin.users");
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold">Administration</h1>
        <p className="text-sm text-muted-foreground">Manage users, roles, and system configuration</p>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {SECTIONS.map((s) => (
          <Link key={s.href} href={s.href}>
            <Card className="h-full transition-colors hover:border-primary">
              <CardContent className="flex items-start gap-3 p-4">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-blue-500/15 text-blue-600">
                  <s.icon className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-sm font-medium">{s.title}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{s.description}</p>
                </div>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}

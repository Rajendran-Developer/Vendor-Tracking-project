import { prisma } from "@/lib/prisma";
import { requirePagePermission } from "@/lib/rbac/guard";
import { getSession } from "@/lib/auth/session";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StatusBadge } from "@/components/status-badge";
import { formatDate } from "@/lib/format";
import { AddUserDialog } from "./add-user-dialog";
import { UserRowActions } from "./user-row-actions";

export default async function UsersPage() {
  await requirePagePermission("admin.users");
  const session = await getSession();

  const [users, departments] = await Promise.all([
    prisma.user.findMany({ include: { department: true }, orderBy: { createdAt: "desc" } }),
    prisma.department.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
  ]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Users & Roles</h1>
          <p className="text-sm text-muted-foreground">Manage user accounts and their RBAC role</p>
        </div>
        <AddUserDialog departments={departments} />
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Department</TableHead>
                <TableHead>Last Login</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.map((u) => (
                <TableRow key={u.id}>
                  <TableCell className="font-medium">{u.name}</TableCell>
                  <TableCell className="text-muted-foreground">{u.email}</TableCell>
                  <TableCell>{u.role.replace(/_/g, " ")}</TableCell>
                  <TableCell>{u.department?.name ?? "--"}</TableCell>
                  <TableCell>{u.lastLoginAt ? formatDate(u.lastLoginAt) : "Never"}</TableCell>
                  <TableCell><StatusBadge status={u.active ? "ACTIVE" : "INACTIVE"} /></TableCell>
                  <TableCell className="text-right">
                    <UserRowActions
                      user={{ id: u.id, name: u.name, role: u.role, departmentId: u.departmentId, active: u.active }}
                      departments={departments}
                      isSelf={session?.userId === u.id}
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

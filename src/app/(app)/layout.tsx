import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { getModuleToggles } from "@/lib/settings";
import { SidebarNav } from "@/components/layout/sidebar-nav";
import { Topbar } from "@/components/layout/topbar";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }

  const enabledModules = await getModuleToggles();

  return (
    <div className="flex h-screen w-full overflow-hidden">
      <div className="hidden md:block">
        <SidebarNav role={session.role} enabledModules={enabledModules} />
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar name={session.name} role={session.role} enabledModules={enabledModules} />
        <main className="flex-1 overflow-y-auto bg-muted/30 p-4 md:p-6">{children}</main>
      </div>
    </div>
  );
}

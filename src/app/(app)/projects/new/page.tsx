import { requirePagePermission, requireModuleEnabled } from "@/lib/rbac/guard";
import { ProjectForm } from "../project-form";

export default async function NewProjectPage() {
  await requirePagePermission("project.create");
  await requireModuleEnabled("projects");

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div>
        <h1 className="text-xl font-semibold">New Project</h1>
        <p className="text-sm text-muted-foreground">e.g. &quot;New Lab&quot;</p>
      </div>
      <ProjectForm />
    </div>
  );
}

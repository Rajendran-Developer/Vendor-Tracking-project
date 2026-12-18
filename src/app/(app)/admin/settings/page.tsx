import { requirePagePermission } from "@/lib/rbac/guard";
import { getSetting, getModuleToggles, SETTING_KEYS } from "@/lib/settings";
import { SettingsForm } from "./settings-form";

export default async function SettingsPage() {
  await requirePagePermission("admin.settings");
  const [requirePrApproval, moduleToggles] = await Promise.all([
    getSetting<boolean>(SETTING_KEYS.REQUIRE_PR_APPROVAL),
    getModuleToggles(),
  ]);

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div>
        <h1 className="text-xl font-semibold">System Settings</h1>
        <p className="text-sm text-muted-foreground">Configure workflow behavior and which modules are active</p>
      </div>
      <SettingsForm initialRequirePrApproval={requirePrApproval} initialModuleToggles={moduleToggles} />
    </div>
  );
}

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Card, CardContent } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { MODULES, type ModuleKey, type ModuleToggles } from "@/lib/modules";

export function SettingsForm({
  initialRequirePrApproval,
  initialModuleToggles,
}: {
  initialRequirePrApproval: boolean;
  initialModuleToggles: ModuleToggles;
}) {
  const router = useRouter();
  const [requirePrApproval, setRequirePrApproval] = useState(initialRequirePrApproval);
  const [moduleToggles, setModuleToggles] = useState(initialModuleToggles);
  const [savingKey, setSavingKey] = useState<string | null>(null);

  async function patch(body: object, key: string) {
    setSavingKey(key);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Unable to update setting.");
        return false;
      }
      toast.success("Setting updated.");
      router.refresh();
      return true;
    } finally {
      setSavingKey(null);
    }
  }

  async function handleApprovalToggle(checked: boolean) {
    setRequirePrApproval(checked);
    const ok = await patch({ requirePrApproval: checked }, "approval");
    if (!ok) setRequirePrApproval(!checked);
  }

  async function handleModuleToggle(key: ModuleKey, checked: boolean) {
    setModuleToggles((prev) => ({ ...prev, [key]: checked }));
    const ok = await patch({ moduleToggles: { [key]: checked } }, key);
    if (!ok) setModuleToggles((prev) => ({ ...prev, [key]: !checked }));
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="p-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <Label htmlFor="require-pr-approval" className="text-sm font-medium">
                Require approval for Purchase Requests
              </Label>
              <p className="mt-1 text-sm text-muted-foreground">
                When off, new purchase requests are auto-approved on submission — useful if you just need a
                lightweight monthly tracker for recurring vendor bills and quotations rather than a formal
                sign-off chain.
              </p>
            </div>
            <Switch id="require-pr-approval" checked={requirePrApproval} onCheckedChange={handleApprovalToggle} disabled={savingKey === "approval"} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-5">
          <h3 className="text-sm font-medium">Active Modules</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Turn off modules you don&apos;t need. Hidden modules are removed from the sidebar and their pages
            become inaccessible. Vendors, Invoices, Payments and Reports always stay on.
          </p>
          <Separator className="my-4" />
          <div className="space-y-4">
            {(Object.keys(MODULES) as ModuleKey[]).map((key) => (
              <div key={key} className="flex items-center justify-between gap-4">
                <Label htmlFor={`module-${key}`} className="text-sm font-normal">{MODULES[key]}</Label>
                <Switch
                  id={`module-${key}`}
                  checked={moduleToggles[key] !== false}
                  onCheckedChange={(v) => handleModuleToggle(key, v)}
                  disabled={savingKey === key}
                />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

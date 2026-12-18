import { NextResponse } from "next/server";
import { z } from "zod";
import { requirePermission, toApiError } from "@/lib/rbac/guard";
import { getSetting, setSetting, getModuleToggles, SETTING_KEYS } from "@/lib/settings";
import { MODULES, type ModuleKey } from "@/lib/modules";
import { writeAuditLog } from "@/lib/audit";

export async function GET() {
  try {
    await requirePermission("admin.settings");
    const [requirePrApproval, moduleToggles] = await Promise.all([
      getSetting<boolean>(SETTING_KEYS.REQUIRE_PR_APPROVAL),
      getModuleToggles(),
    ]);
    return NextResponse.json({ settings: { requirePrApproval, moduleToggles } });
  } catch (err) {
    const { status, message } = toApiError(err);
    return NextResponse.json({ error: message }, { status });
  }
}

const moduleKeys = Object.keys(MODULES) as ModuleKey[];

// z.record() with an enum key requires every key to be present, which
// breaks a partial toggle update like { quotations: true }. An object with
// each key marked optional accepts a partial patch instead.
const moduleTogglesSchema = z.object(
  Object.fromEntries(moduleKeys.map((key) => [key, z.boolean().optional()])) as Record<ModuleKey, z.ZodOptional<z.ZodBoolean>>
);

const updateSchema = z.object({
  requirePrApproval: z.boolean().optional(),
  moduleToggles: moduleTogglesSchema.optional(),
});

export async function PATCH(request: Request) {
  try {
    const session = await requirePermission("admin.settings");
    const parsed = updateSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "Invalid settings payload." }, { status: 400 });

    if (parsed.data.requirePrApproval !== undefined) {
      await setSetting(SETTING_KEYS.REQUIRE_PR_APPROVAL, parsed.data.requirePrApproval);
    }
    if (parsed.data.moduleToggles) {
      const current = await getModuleToggles();
      await setSetting(SETTING_KEYS.MODULE_TOGGLES, { ...current, ...parsed.data.moduleToggles });
    }

    await writeAuditLog({
      userId: session.userId,
      action: "SETTINGS_UPDATED",
      entityType: "Setting",
      entityId: "system",
      newValue: parsed.data,
      request,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    const { status, message } = toApiError(err);
    return NextResponse.json({ error: message }, { status });
  }
}

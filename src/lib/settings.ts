import "server-only";
import { prisma } from "@/lib/prisma";
import { DEFAULT_MODULE_TOGGLES, type ModuleKey, type ModuleToggles } from "@/lib/modules";

export const SETTING_KEYS = {
  REQUIRE_PR_APPROVAL: "require_pr_approval",
  MODULE_TOGGLES: "module_toggles",
} as const;

const DEFAULTS: Record<string, unknown> = {
  [SETTING_KEYS.REQUIRE_PR_APPROVAL]: true,
  [SETTING_KEYS.MODULE_TOGGLES]: DEFAULT_MODULE_TOGGLES,
};

export async function getSetting<T = unknown>(key: string): Promise<T> {
  const row = await prisma.setting.findUnique({ where: { key } });
  return (row ? row.value : DEFAULTS[key]) as T;
}

export async function setSetting(key: string, value: unknown): Promise<void> {
  await prisma.setting.upsert({
    where: { key },
    update: { value: value as never },
    create: { key, value: value as never },
  });
}

export async function getModuleToggles(): Promise<ModuleToggles> {
  const stored = await getSetting<Partial<ModuleToggles>>(SETTING_KEYS.MODULE_TOGGLES);
  return { ...DEFAULT_MODULE_TOGGLES, ...stored };
}

export async function isModuleEnabled(key: ModuleKey): Promise<boolean> {
  const toggles = await getModuleToggles();
  return toggles[key] !== false;
}

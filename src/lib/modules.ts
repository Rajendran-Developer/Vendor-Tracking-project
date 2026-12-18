// Shared between client and server code — no "server-only" import here.

export const MODULES = {
  purchaseRequests: "Purchase Requests",
  quotations: "Quotations",
  purchaseOrders: "Purchase Orders",
  grn: "GRN / Goods Received",
  assets: "Assets",
  contracts: "Contracts & AMC",
  projects: "Projects",
} as const;

export type ModuleKey = keyof typeof MODULES;
export type ModuleToggles = Record<ModuleKey, boolean>;

export const DEFAULT_MODULE_TOGGLES: ModuleToggles = {
  purchaseRequests: true,
  quotations: true,
  purchaseOrders: true,
  grn: true,
  assets: true,
  contracts: true,
  projects: true,
};

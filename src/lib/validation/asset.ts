import { z } from "zod";

export const assetSchema = z.object({
  assetType: z.string().min(1, "Asset type is required"),
  brand: z.string().optional(),
  model: z.string().optional(),
  serialNumber: z.string().optional(),
  vendorId: z.string().optional().nullable(),
  purchaseOrderId: z.string().optional().nullable(),
  purchaseDate: z.coerce.date().optional().nullable(),
  purchaseCost: z.number().nonnegative().optional(),
  departmentId: z.string().optional().nullable(),
  location: z.string().optional(),
  status: z.enum(["IN_STOCK", "ASSIGNED", "IN_REPAIR", "UNDER_AMC", "DISPOSED", "LOST", "RETIRED"]),
  warrantyStart: z.coerce.date().optional().nullable(),
  warrantyEnd: z.coerce.date().optional().nullable(),
  warrantyProvider: z.string().optional(),
});

export type AssetInput = z.infer<typeof assetSchema>;
export type AssetFormValues = z.input<typeof assetSchema>;

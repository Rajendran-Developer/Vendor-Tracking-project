import { z } from "zod";

export const prItemSchema = z.object({
  itemName: z.string().min(1, "Item name is required"),
  specification: z.string().optional(),
  categoryId: z.string().optional().nullable(),
  quantity: z.number().positive("Quantity must be greater than 0"),
  uom: z.string(),
  estimatedPrice: z.number().nonnegative().optional(),
});

export const purchaseRequestSchema = z.object({
  departmentId: z.string().optional().nullable(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]),
  purpose: z.string().min(5, "Describe the purpose of this request"),
  requiredDate: z.coerce.date().optional().nullable(),
  budget: z.number().nonnegative().optional(),
  items: z.array(prItemSchema).min(1, "Add at least one item"),
});

export type PurchaseRequestInput = z.infer<typeof purchaseRequestSchema>;
export type PurchaseRequestFormValues = z.input<typeof purchaseRequestSchema>;

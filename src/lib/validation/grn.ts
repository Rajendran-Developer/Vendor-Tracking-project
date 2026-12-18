import { z } from "zod";

export const grnItemSchema = z.object({
  purchaseOrderItemId: z.string().min(1),
  receivedQuantity: z.coerce.number().nonnegative(),
  damagedQuantity: z.coerce.number().nonnegative(),
  rejectedQuantity: z.coerce.number().nonnegative(),
  condition: z.enum(["GOOD", "DAMAGED", "REJECTED"]),
});

export const grnSchema = z.object({
  purchaseOrderId: z.string().min(1),
  receivedDate: z.coerce.date(),
  notes: z.string().optional(),
  items: z.array(grnItemSchema).min(1),
});

export type GrnInput = z.infer<typeof grnSchema>;

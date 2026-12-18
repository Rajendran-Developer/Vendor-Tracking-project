import { z } from "zod";

export const quotationItemSchema = z.object({
  itemName: z.string().min(1, "Item name is required"),
  specification: z.string().optional(),
  quantity: z.number().positive(),
  unitPrice: z.number().nonnegative(),
  discount: z.number().nonnegative(),
  taxPercent: z.number().min(0).max(100),
});

export const quotationSchema = z.object({
  purchaseRequestId: z.string().optional().nullable(),
  vendorId: z.string().min(1, "Select a vendor"),
  quotationDate: z.coerce.date(),
  validUntil: z.coerce.date().optional().nullable(),
  deliveryTimeDays: z.number().int().nonnegative().optional(),
  warrantyText: z.string().optional(),
  amcAvailable: z.boolean(),
  paymentTerms: z.string().optional(),
  shippingCharge: z.number().nonnegative(),
  items: z.array(quotationItemSchema).min(1, "Add at least one item"),
});

export type QuotationInput = z.infer<typeof quotationSchema>;
export type QuotationFormValues = z.input<typeof quotationSchema>;

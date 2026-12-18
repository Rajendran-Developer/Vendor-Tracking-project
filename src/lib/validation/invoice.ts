import { z } from "zod";

export const invoiceItemSchema = z.object({
  purchaseOrderItemId: z.string().optional().nullable(),
  itemName: z.string().min(1, "Item name is required"),
  quantity: z.number().positive(),
  unitPrice: z.number().nonnegative(),
  taxPercent: z.number().min(0).max(100),
});

export const invoiceSchema = z.object({
  invoiceNumber: z.string().min(1, "Vendor's invoice number is required"),
  vendorId: z.string().min(1, "Select a vendor"),
  purchaseOrderId: z.string().optional().nullable(),
  invoiceDate: z.coerce.date(),
  dueDate: z.coerce.date().optional().nullable(),
  currency: z.string(),
  cgst: z.number().nonnegative(),
  sgst: z.number().nonnegative(),
  igst: z.number().nonnegative(),
  otherTax: z.number().nonnegative(),
  discount: z.number().nonnegative(),
  items: z.array(invoiceItemSchema).min(1, "Add at least one line item"),
});

export type InvoiceInput = z.infer<typeof invoiceSchema>;
export type InvoiceFormValues = z.input<typeof invoiceSchema>;

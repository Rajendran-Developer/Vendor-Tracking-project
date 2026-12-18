import { z } from "zod";

export const paymentSchema = z.object({
  vendorId: z.string().min(1, "Select a vendor"),
  amount: z.number().positive("Amount must be greater than 0"),
  paymentDate: z.coerce.date(),
  method: z.enum(["BANK_TRANSFER", "CHEQUE", "CASH", "CARD", "UPI", "OTHER"]),
  bankName: z.string().optional(),
  referenceNo: z.string().optional(),
  notes: z.string().optional(),
  allocations: z
    .array(z.object({ invoiceId: z.string(), amount: z.number().positive() }))
    .min(1, "Allocate the payment to at least one invoice"),
});

export type PaymentInput = z.infer<typeof paymentSchema>;

import { z } from "zod";

export const contractSchema = z.object({
  vendorId: z.string().min(1, "Select a vendor"),
  contractType: z.enum(["VENDOR_AGREEMENT", "SOFTWARE_LICENSE", "INTERNET", "SUPPORT", "AMC", "SUBSCRIPTION", "OTHER"]),
  subCategory: z.string().optional(),
  title: z.string().min(2, "Title is required"),
  startDate: z.coerce.date(),
  endDate: z.coerce.date(),
  cost: z.number().nonnegative().optional(),
  paymentFrequency: z.enum(["MONTHLY", "QUARTERLY", "YEARLY", "ONE_TIME"]).optional(),
  autoRenew: z.boolean(),
});

export const amcContractSchema = z.object({
  vendorId: z.string().min(1, "Select a vendor"),
  assetId: z.string().optional().nullable(),
  serviceDescription: z.string().optional(),
  startDate: z.coerce.date(),
  endDate: z.coerce.date(),
  annualValue: z.number().nonnegative(),
  sla: z.string().optional(),
  contactPerson: z.string().optional(),
});

export type ContractInput = z.infer<typeof contractSchema>;
export type ContractFormValues = z.input<typeof contractSchema>;
export type AmcContractInput = z.infer<typeof amcContractSchema>;
export type AmcContractFormValues = z.input<typeof amcContractSchema>;

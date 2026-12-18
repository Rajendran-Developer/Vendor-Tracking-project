import { z } from "zod";

export const vendorSchema = z.object({
  companyName: z.string().min(2, "Company name is required"),
  legalName: z.string().optional(),
  vendorType: z.enum(["COMPANY", "INDIVIDUAL", "DISTRIBUTOR", "OEM", "SERVICE_PROVIDER"]),
  categoryId: z.string().optional().nullable(),
  email: z.string().email().optional().or(z.literal("")),
  phone: z.string().optional(),
  addressLine1: z.string().optional(),
  addressLine2: z.string().optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  country: z.string(),
  pincode: z.string().optional(),
  gstin: z
    .string()
    .regex(/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/, "Enter a valid 15-character GSTIN")
    .optional()
    .or(z.literal("")),
  pan: z
    .string()
    .regex(/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/, "Enter a valid 10-character PAN")
    .optional()
    .or(z.literal("")),
  cin: z.string().optional(),
  msmeStatus: z.enum(["MICRO", "SMALL", "MEDIUM", "NOT_APPLICABLE"]),
  paymentTerms: z.string().optional(),
  currency: z.string(),
  status: z.enum(["ACTIVE", "INACTIVE", "BLACKLISTED", "PENDING_APPROVAL"]),
  notes: z.string().optional(),
});

export type VendorInput = z.infer<typeof vendorSchema>;

import { z } from "zod";

export const ROLES = [
  "SUPER_ADMIN", "IT_ADMIN", "IT_USER", "REQUESTER", "APPROVER", "PURCHASE", "FINANCE", "AUDITOR",
] as const;

export const createUserSchema = z.object({
  name: z.string().min(2, "Name is required"),
  email: z.string().email("Enter a valid email"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  role: z.enum(ROLES),
  departmentId: z.string().optional().nullable(),
});

export const updateUserSchema = z.object({
  name: z.string().min(2).optional(),
  role: z.enum(ROLES).optional(),
  departmentId: z.string().optional().nullable(),
  active: z.boolean().optional(),
  password: z.string().min(8).optional(),
});

export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
export type Role = (typeof ROLES)[number];

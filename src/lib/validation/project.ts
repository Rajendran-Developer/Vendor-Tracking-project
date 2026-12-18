import { z } from "zod";

export const PROJECT_DOC_TYPES = ["DRAWING", "PORT_MATRIX", "BOQ", "MODIFIED_BOQ", "APPROVED_BOQ", "WO_PO"] as const;

export const PROJECT_DOC_TYPE_LABELS: Record<(typeof PROJECT_DOC_TYPES)[number], string> = {
  DRAWING: "Drawings",
  PORT_MATRIX: "Port Matrix",
  BOQ: "BOQ",
  MODIFIED_BOQ: "Modified BOQ",
  APPROVED_BOQ: "Approved BOQ",
  WO_PO: "WO / PO",
};

export const projectSchema = z.object({
  name: z.string().min(2, "Project name is required"),
  description: z.string().optional(),
  estimate: z.number().nonnegative().optional(),
  status: z.enum(["PLANNING", "IN_PROGRESS", "ON_HOLD", "COMPLETED", "CANCELLED"]),
});

export type ProjectInput = z.infer<typeof projectSchema>;

export const projectDocumentSchema = z.object({
  docType: z.enum(PROJECT_DOC_TYPES),
  date: z.coerce.date(),
  notes: z.string().optional(),
});

export type ProjectDocumentInput = z.infer<typeof projectDocumentSchema>;

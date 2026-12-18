export type ExtractedInvoiceLineItem = {
  description: string;
  quantity?: number;
  rate?: number;
  total?: number;
};

export type ExtractedInvoiceData = {
  vendorNameGuess?: string;
  gstin?: string;
  invoiceNumber?: string;
  invoiceDate?: string;
  poNumber?: string;
  totalAmount?: number;
  lineItems: ExtractedInvoiceLineItem[];
  rawText: string;
  /** 0-1 heuristic confidence — always surfaced to the user, never auto-trusted. */
  confidence: number;
};

/**
 * Provider abstraction so OCR can be swapped or upgraded without touching
 * call sites. Ships with a local Tesseract implementation (no cloud AI
 * required); a cloud-vision or paid OCR provider can be added later by
 * implementing this same interface.
 */
export interface OcrProvider {
  name: string;
  extractFromImage(buffer: Buffer, mimeType: string): Promise<ExtractedInvoiceData>;
}

import type { ExtractedInvoiceData } from "./types";

const GSTIN_RE = /\b\d{2}[A-Z]{5}\d{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}\b/;
const INVOICE_NO_RE = /(?:invoice\s*(?:no\.?|number|#)\s*[:\-]?\s*)([A-Z0-9\-\/]{3,25})/i;
const PO_NO_RE = /(?:p\.?o\.?\s*(?:no\.?|number)\s*[:\-]?\s*)([A-Z0-9\-\/]{3,25})/i;
const DATE_RE = /(?:invoice\s*date|date)\s*[:\-]?\s*(\d{1,2}[\/\-.]\d{1,2}[\/\-.]\d{2,4}|\d{4}[\/\-.]\d{1,2}[\/\-.]\d{1,2})/i;
const TOTAL_RE = /(?:grand\s*total|total\s*amount|total)\s*[:\-]?\s*(?:₹|rs\.?|inr)?\s*([\d,]+\.?\d{0,2})/i;

/**
 * Heuristic, regex-based extraction from raw OCR text. Deliberately
 * conservative — every field is optional and the caller must present the
 * result to a human for verification before it is saved (see spec: "Allow
 * user verification before saving").
 */
export function parseInvoiceText(rawText: string): Omit<ExtractedInvoiceData, "rawText"> {
  const lines = rawText.split("\n").map((l) => l.trim()).filter(Boolean);

  const gstin = rawText.match(GSTIN_RE)?.[0];
  const invoiceNumber = rawText.match(INVOICE_NO_RE)?.[1];
  const poNumber = rawText.match(PO_NO_RE)?.[1];
  const dateMatch = rawText.match(DATE_RE)?.[1];
  const totalMatch = rawText.match(TOTAL_RE)?.[1];
  const totalAmount = totalMatch ? Number(totalMatch.replace(/,/g, "")) : undefined;

  // Vendor name guess: first non-empty line that isn't obviously a label/number.
  const vendorNameGuess = lines.find(
    (l) => l.length > 3 && l.length < 60 && !/invoice|gstin|date|total|tax|amount|no\.?\s*:/i.test(l)
  );

  let confidence = 0.2;
  if (gstin) confidence += 0.2;
  if (invoiceNumber) confidence += 0.2;
  if (dateMatch) confidence += 0.15;
  if (totalAmount) confidence += 0.15;
  if (vendorNameGuess) confidence += 0.1;

  return {
    vendorNameGuess,
    gstin,
    invoiceNumber,
    invoiceDate: dateMatch,
    poNumber,
    totalAmount,
    lineItems: [],
    confidence: Math.min(1, confidence),
  };
}

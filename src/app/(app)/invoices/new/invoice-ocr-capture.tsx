"use client";

import { useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Camera, ImageIcon, Loader2, AlertTriangle } from "lucide-react";
import type { ExtractedInvoiceData } from "@/lib/ocr/types";
import { InvoiceManualForm } from "./invoice-manual-form";

type Vendor = { id: string; companyName: string };
type PoItem = { id: string; itemName: string; unitPrice: unknown; taxPercent: unknown };
type PurchaseOrder = { id: string; poNumber: string; vendorId: string; items: PoItem[] };

export function InvoiceOcrCapture({ vendors, purchaseOrders }: { vendors: Vendor[]; purchaseOrders: PurchaseOrder[] }) {
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [extracted, setExtracted] = useState<ExtractedInvoiceData | null>(null);

  async function handleFile(file: File) {
    setLoading(true);
    setExtracted(null);
    setPreviewUrl(URL.createObjectURL(file));
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/invoices/ocr", { method: "POST", body: formData });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "OCR extraction failed.");
        return;
      }
      setExtracted(data.extracted);
      toast.success("Text extracted — please verify every field before saving.");
    } finally {
      setLoading(false);
    }
  }

  if (extracted) {
    return (
      <div className="space-y-4">
        <Card className="border-amber-500/30 bg-amber-500/5">
          <CardContent className="flex items-start gap-3 p-4 text-sm">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <div>
              <p className="font-medium">Verify before saving</p>
              <p className="text-muted-foreground">
                OCR confidence: {Math.round(extracted.confidence * 100)}%. Fields below were extracted automatically and
                may be wrong — check every value, especially vendor, amounts and dates, before submitting.
              </p>
            </div>
          </CardContent>
        </Card>
        {previewUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={previewUrl} alt="Captured invoice" className="max-h-64 rounded-md border object-contain" />
        )}
        <InvoiceManualForm vendors={vendors} purchaseOrders={purchaseOrders} prefill={extracted} />
        <Button variant="outline" onClick={() => { setExtracted(null); setPreviewUrl(null); }}>
          Scan a different invoice
        </Button>
      </div>
    );
  }

  return (
    <Card>
      <CardContent className="space-y-4 p-5">
        <p className="text-sm text-muted-foreground">
          Capture a photo of the invoice (JPG/PNG) or choose one from your gallery. Text is extracted locally using
          Tesseract OCR — nothing is sent to a third-party AI service. PDF invoices should use manual entry or Excel
          import instead.
        </p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-md border-2 border-dashed p-8 text-center hover:bg-muted/50">
            <Camera className="h-6 w-6 text-muted-foreground" />
            <span className="text-sm font-medium">Take a Photo</span>
            <span className="text-xs text-muted-foreground">Opens your device camera</span>
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
              disabled={loading}
            />
          </label>
          <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-md border-2 border-dashed p-8 text-center hover:bg-muted/50">
            <ImageIcon className="h-6 w-6 text-muted-foreground" />
            <span className="text-sm font-medium">Upload from Gallery</span>
            <span className="text-xs text-muted-foreground">JPG or PNG, up to 10MB</span>
            <input
              ref={galleryInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
              disabled={loading}
            />
          </label>
        </div>
        {loading && (
          <div className="flex items-center justify-center gap-2 rounded-md border p-4 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Reading invoice text, this can take a few seconds...
          </div>
        )}
      </CardContent>
    </Card>
  );
}

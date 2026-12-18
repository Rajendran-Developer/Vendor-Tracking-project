"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { CheckCircle2 } from "lucide-react";

export function QuotationSelectAction({ quotationId }: { quotationId: string }) {
  const router = useRouter();
  const [justification, setJustification] = useState("");
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);

  async function handleSelect() {
    setLoading(true);
    try {
      const res = await fetch(`/api/quotations/${quotationId}/select`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ justification }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Unable to select this vendor.");
        return;
      }
      toast.success("Vendor selected and purchase order generated.");
      setOpen(false);
      router.push(`/purchase-orders/${data.purchaseOrder.id}`);
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button />}>
        <CheckCircle2 className="mr-1.5 h-4 w-4" /> Select This Vendor
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Confirm Vendor Selection</DialogTitle>
          <DialogDescription>
            Explain why this vendor was chosen. Price alone is not a sufficient justification — consider warranty,
            delivery time, support and past performance too. This will generate a draft purchase order.
          </DialogDescription>
        </DialogHeader>
        <Textarea
          placeholder="e.g. Best combination of warranty coverage and delivery time despite a higher price than Vendor B..."
          value={justification}
          onChange={(e) => setJustification(e.target.value)}
          rows={4}
        />
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
          <Button onClick={handleSelect} disabled={loading || justification.trim().length < 10}>
            {loading ? "Confirming..." : "Confirm & Generate PO"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

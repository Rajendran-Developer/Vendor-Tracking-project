"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { PackageCheck } from "lucide-react";

type Item = { id: string; itemName: string; pending: number };

export function ReceiveGoodsDialog({ poId, items }: { poId: string; items: Item[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const pendingItems = items.filter((i) => i.pending > 0);
  const [quantities, setQuantities] = useState<Record<string, string>>(
    Object.fromEntries(pendingItems.map((i) => [i.id, String(i.pending)]))
  );

  async function handleSubmit() {
    const entries = pendingItems
      .map((i) => ({ purchaseOrderItemId: i.id, receivedQuantity: Number(quantities[i.id] ?? 0) }))
      .filter((e) => e.receivedQuantity > 0);
    if (entries.length === 0) {
      toast.error("Enter at least one received quantity.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/goods-receipts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          purchaseOrderId: poId,
          receivedDate: new Date(),
          items: entries.map((e) => ({ ...e, damagedQuantity: 0, rejectedQuantity: 0, condition: "GOOD" })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Unable to record GRN.");
        return;
      }
      toast.success("Goods receipt recorded.");
      setOpen(false);
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  if (pendingItems.length === 0) return null;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button size="sm" />}>
        <PackageCheck className="mr-1.5 h-4 w-4" /> Receive Goods
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Record Goods Receipt</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          {pendingItems.map((item) => (
            <div key={item.id} className="flex items-center justify-between gap-3">
              <Label className="flex-1">{item.itemName} <span className="text-muted-foreground">(pending {item.pending})</span></Label>
              <Input
                type="number"
                min={0}
                max={item.pending}
                className="w-24"
                value={quantities[item.id] ?? ""}
                onChange={(e) => setQuantities((q) => ({ ...q, [item.id]: e.target.value }))}
              />
            </div>
          ))}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={loading}>{loading ? "Saving..." : "Record Receipt"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

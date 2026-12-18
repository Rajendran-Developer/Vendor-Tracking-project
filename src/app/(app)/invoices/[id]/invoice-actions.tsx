"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import type { MismatchReason } from "@/lib/matching";
import { ShieldCheck, X } from "lucide-react";

type Permissions = { verify: boolean; approve: boolean; reject: boolean; override: boolean };

export function InvoiceActions({
  invoiceId,
  status,
  permissions,
}: {
  invoiceId: string;
  status: string;
  matchStatus: string;
  permissions: Permissions;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState<string | null>(null);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [matchReasons, setMatchReasons] = useState<MismatchReason[] | null>(null);

  async function verify() {
    setLoading("verify");
    try {
      const res = await fetch(`/api/invoices/${invoiceId}/verify`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Verification failed.");
        return;
      }
      if (data.matchResult.status === "MATCHED") {
        setMatchReasons(null);
        toast.success("3-way match passed.");
      } else {
        setMatchReasons(data.matchResult.reasons);
        toast.error("Mismatch found — see details below. This is informational and does not block payment.");
      }
      router.refresh();
    } finally {
      setLoading(null);
    }
  }

  async function reject() {
    if (reason.trim().length < 3) {
      toast.error("Please provide a reason.");
      return;
    }
    setLoading("reject");
    try {
      const res = await fetch(`/api/invoices/${invoiceId}/reject`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Rejection failed.");
        return;
      }
      toast.success("Invoice rejected.");
      setRejectOpen(false);
      router.refresh();
    } finally {
      setLoading(null);
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {permissions.verify && !["PAID", "REJECTED", "CANCELLED"].includes(status) && (
          <Button size="sm" variant="outline" disabled={!!loading} onClick={verify}>
            <ShieldCheck className="mr-1.5 h-4 w-4" /> {loading === "verify" ? "Verifying..." : "Run 3-Way Match"}
          </Button>
        )}
        {permissions.reject && !["PAID", "REJECTED", "CANCELLED"].includes(status) && (
          <Dialog open={rejectOpen} onOpenChange={setRejectOpen}>
            <DialogTrigger render={<Button size="sm" variant="destructive" />}>
              <X className="mr-1.5 h-4 w-4" /> Reject
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Reject Invoice</DialogTitle>
              </DialogHeader>
              <Textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={3} placeholder="Reason for rejection..." />
              <DialogFooter>
                <Button variant="outline" onClick={() => setRejectOpen(false)}>Cancel</Button>
                <Button variant="destructive" disabled={loading === "reject"} onClick={reject}>
                  {loading === "reject" ? "Rejecting..." : "Confirm Rejection"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        )}
      </div>

      {matchReasons && matchReasons.length > 0 && (
        <div className="rounded-md border border-amber-500/30 bg-amber-500/5 p-3 text-sm">
          <p className="mb-1 font-medium text-amber-700 dark:text-amber-400">Mismatch details (informational)</p>
          <ul className="space-y-1 text-muted-foreground">
            {matchReasons.map((r, i) => (
              <li key={i}>
                <span className="font-medium">{r.itemName}</span> — {r.field === "no_po_link" ? "no matching purchase order line" : `${r.poValue} vs ${r.invoiceValue}`}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

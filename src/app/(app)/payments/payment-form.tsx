"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { formatDate, formatINR } from "@/lib/format";

type Vendor = { id: string; companyName: string };
type OutstandingInvoice = {
  id: string;
  invoiceId: string;
  vendorId: string;
  totalAmount: number;
  remaining: number;
  dueDate: string | Date | null;
};

const METHODS = ["BANK_TRANSFER", "CHEQUE", "CASH", "CARD", "UPI", "OTHER"];

export function PaymentForm({ vendors, invoices }: { vendors: Vendor[]; invoices: OutstandingInvoice[] }) {
  const router = useRouter();
  const [vendorId, setVendorId] = useState("");
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().slice(0, 10));
  const [method, setMethod] = useState("BANK_TRANSFER");
  const [bankName, setBankName] = useState("");
  const [referenceNo, setReferenceNo] = useState("");
  const [notes, setNotes] = useState("");
  const [allocations, setAllocations] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const vendorInvoices = useMemo(() => invoices.filter((i) => i.vendorId === vendorId), [invoices, vendorId]);
  const totalAllocated = Object.values(allocations).reduce((sum, v) => sum + (Number(v) || 0), 0);

  function toggleInvoice(inv: OutstandingInvoice, checked: boolean) {
    setAllocations((prev) => {
      const next = { ...prev };
      if (checked) next[inv.id] = String(inv.remaining);
      else delete next[inv.id];
      return next;
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const allocationEntries = Object.entries(allocations)
      .filter(([, v]) => Number(v) > 0)
      .map(([invoiceId, amount]) => ({ invoiceId, amount: Number(amount) }));

    if (!vendorId) return toast.error("Select a vendor.");
    if (allocationEntries.length === 0) return toast.error("Select at least one invoice to pay.");

    setSubmitting(true);
    try {
      const res = await fetch("/api/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          vendorId,
          amount: totalAllocated,
          paymentDate: new Date(paymentDate),
          method,
          bankName: bankName || undefined,
          referenceNo: referenceNo || undefined,
          notes: notes || undefined,
          allocations: allocationEntries,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Unable to record payment.");
        return;
      }
      toast.success("Payment recorded.");
      router.push(`/payments/${data.payment.id}`);
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <Card>
        <CardContent className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2">
          <div className="space-y-2">
            <Label>Vendor *</Label>
            <Select value={vendorId} onValueChange={(v) => { setVendorId(v ?? ""); setAllocations({}); }}>
              <SelectTrigger className="w-full"><SelectValue placeholder="Select vendor" /></SelectTrigger>
              <SelectContent>
                {vendors.map((v) => <SelectItem key={v.id} value={v.id}>{v.companyName}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Payment Date *</Label>
            <Input type="date" value={paymentDate} onChange={(e) => setPaymentDate(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label>Method</Label>
            <Select value={method} onValueChange={(v) => setMethod(v ?? "BANK_TRANSFER")}>
              <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                {METHODS.map((m) => <SelectItem key={m} value={m}>{m.replace(/_/g, " ")}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Bank Name</Label>
            <Input value={bankName} onChange={(e) => setBankName(e.target.value)} placeholder="e.g. HDFC Bank" />
          </div>
          <div className="space-y-2">
            <Label>Reference / UTR No.</Label>
            <Input value={referenceNo} onChange={(e) => setReferenceNo(e.target.value)} placeholder="Transaction reference" />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label>Notes</Label>
            <Input value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
        </CardContent>
      </Card>

      {vendorId && (
        <Card>
          <CardContent className="space-y-3 p-5">
            <h3 className="text-sm font-semibold">Outstanding Invoices</h3>
            {vendorInvoices.length === 0 ? (
              <p className="text-sm text-muted-foreground">No outstanding invoices for this vendor.</p>
            ) : (
              <div className="space-y-2">
                {vendorInvoices.map((inv) => {
                  const checked = inv.id in allocations;
                  return (
                    <div key={inv.id} className="flex items-center gap-3 rounded-md border p-3">
                      <Checkbox checked={checked} onCheckedChange={(v) => toggleInvoice(inv, !!v)} />
                      <div className="flex-1">
                        <p className="text-sm font-medium">{inv.invoiceId}</p>
                        <p className="text-xs text-muted-foreground">
                          Due {formatDate(inv.dueDate)} · Remaining {formatINR(inv.remaining)} of {formatINR(inv.totalAmount)}
                        </p>
                      </div>
                      {checked && (
                        <Input
                          type="number"
                          min={0}
                          max={inv.remaining}
                          step="0.01"
                          className="w-32"
                          value={allocations[inv.id]}
                          onChange={(e) => setAllocations((prev) => ({ ...prev, [inv.id]: e.target.value }))}
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            )}
            <div className="flex justify-end border-t pt-3 text-sm font-semibold">
              Total Payment: {formatINR(totalAllocated)}
            </div>
          </CardContent>
        </Card>
      )}

      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={() => router.back()}>Cancel</Button>
        <Button type="submit" disabled={submitting || totalAllocated <= 0}>
          {submitting ? "Recording..." : "Record Payment"}
        </Button>
      </div>
    </form>
  );
}

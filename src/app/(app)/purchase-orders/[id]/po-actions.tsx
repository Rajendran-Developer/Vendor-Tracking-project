"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export function PoActions({
  poId,
  status,
  canUpdate,
}: {
  poId: string;
  status: string;
  canUpdate: boolean;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState<string | null>(null);

  async function act(action: "submit" | "approve" | "send" | "cancel") {
    setLoading(action);
    try {
      const res = await fetch(`/api/purchase-orders/${poId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Action failed.");
        return;
      }
      toast.success("Purchase order updated.");
      router.refresh();
    } finally {
      setLoading(null);
    }
  }

  return (
    <div className="flex gap-2">
      {["DRAFT", "SUBMITTED", "APPROVED"].includes(status) && canUpdate && (
        <Button size="sm" disabled={!!loading} onClick={() => act("send")}>
          {loading === "send" ? "Sending..." : "Mark as Sent to Vendor"}
        </Button>
      )}
      {["DRAFT", "SUBMITTED", "APPROVED"].includes(status) && canUpdate && (
        <Button size="sm" variant="destructive" disabled={!!loading} onClick={() => act("cancel")}>
          {loading === "cancel" ? "Cancelling..." : "Cancel"}
        </Button>
      )}
    </div>
  );
}

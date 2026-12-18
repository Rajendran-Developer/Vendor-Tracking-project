"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Check, X } from "lucide-react";

export function PrApprovalActions({ prId }: { prId: string }) {
  const router = useRouter();
  const [comment, setComment] = useState("");
  const [loading, setLoading] = useState<"approve" | "reject" | null>(null);

  async function act(action: "approve" | "reject") {
    if (action === "reject" && comment.trim().length < 3) {
      toast.error("Please provide a reason for rejection.");
      return;
    }
    setLoading(action);
    try {
      const res = await fetch(`/api/purchase-requests/${prId}/${action}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ comment }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Action failed.");
        return;
      }
      toast.success(action === "approve" ? "Purchase request approved." : "Purchase request rejected.");
      router.refresh();
    } finally {
      setLoading(null);
    }
  }

  return (
    <Card className="border-blue-500/30 bg-blue-500/5">
      <CardContent className="space-y-3 p-4">
        <p className="text-sm font-medium">This request is awaiting your approval</p>
        <Textarea
          placeholder="Optional comment (required if rejecting)"
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          rows={2}
        />
        <div className="flex gap-2">
          <Button size="sm" onClick={() => act("approve")} disabled={loading !== null}>
            <Check className="mr-1.5 h-4 w-4" /> {loading === "approve" ? "Approving..." : "Approve"}
          </Button>
          <Button size="sm" variant="destructive" onClick={() => act("reject")} disabled={loading !== null}>
            <X className="mr-1.5 h-4 w-4" /> {loading === "reject" ? "Rejecting..." : "Reject"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

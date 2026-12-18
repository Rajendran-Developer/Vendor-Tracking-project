import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

// Central status-color mapping so every module (PR, PO, Invoice, Payment,
// Asset, Contract) communicates state consistently: green=good, yellow=pending/warning,
// red=bad, blue=informational/in-progress, gray=inactive/draft.
const STATUS_COLOR: Record<string, string> = {
  // green
  APPROVED: "green", ACTIVE: "green", PAID: "green", MATCHED: "green", DELIVERED: "green",
  FULLY_DELIVERED: "green", COMPLETED: "green", IN_STOCK: "green", RENEWED: "green",
  // yellow
  PENDING: "yellow", SUBMITTED: "yellow", PENDING_APPROVAL: "yellow", MANAGER_APPROVAL: "yellow",
  IT_APPROVAL: "yellow", UNDER_VERIFICATION: "yellow", PARTIALLY_PAID: "yellow", PARTIALLY_DELIVERED: "yellow",
  EXPIRING_SOON: "yellow", PENDING_APPROVAL_2: "yellow", ASSIGNED: "yellow", UNDER_AMC: "yellow",
  PAYMENT_PROCESSING: "yellow", PENDING_VERIFICATION: "yellow", ON_HOLD: "yellow",
  // red
  OVERDUE: "red", REJECTED: "red", CANCELLED: "red", MISMATCH: "red", EXPIRED: "red",
  BLACKLISTED: "red", LOST: "red", TERMINATED: "red", DISPOSED: "red", UNPAID: "red",
  // blue
  DRAFT: "blue", SENT: "blue", IN_PROGRESS: "blue", RECEIVED: "blue", PURCHASE_IN_PROGRESS: "blue",
  IN_REPAIR: "blue", UNDER_REVIEW: "blue", SELECTED: "blue", PLANNING: "blue",
  // neutral
  INACTIVE: "gray", CLOSED: "gray", RETIRED: "gray", PENDING_APPROVAL_VENDOR: "gray",
};

const COLOR_CLASSES: Record<string, string> = {
  green: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30",
  yellow: "bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30",
  red: "bg-red-500/15 text-red-700 dark:text-red-400 border-red-500/30",
  blue: "bg-blue-500/15 text-blue-700 dark:text-blue-400 border-blue-500/30",
  gray: "bg-muted text-muted-foreground border-border",
};

export function StatusBadge({ status, label }: { status: string; label?: string }) {
  const color = STATUS_COLOR[status] ?? "gray";
  const text = label ?? status.replace(/_/g, " ");
  return (
    <Badge variant="outline" className={cn("font-medium capitalize", COLOR_CLASSES[color])}>
      {text.toLowerCase()}
    </Badge>
  );
}

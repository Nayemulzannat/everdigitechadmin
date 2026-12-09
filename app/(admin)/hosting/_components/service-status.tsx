import { Wrench } from "lucide-react";
import { StatusPill, type StatusTone } from "@/components/ui";
import { ACTION_LABELS, SERVICE_LABELS, type PendingAction, type ServiceStatus } from "@/lib/api/services";

export const SERVICE_TONES: Record<ServiceStatus, StatusTone> = {
  pending: "warning",
  active: "success",
  suspended: "danger",
  cancelled: "neutral",
  terminated: "neutral",
};

export function ServiceStatusPill({ status }: { status: ServiceStatus }) {
  return <StatusPill tone={SERVICE_TONES[status]}>{SERVICE_LABELS[status]}</StatusPill>;
}

/** The panel step staff must still do by hand. */
export function TodoPill({ action }: { action: PendingAction }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-pill bg-warning-soft px-2 py-0.5 text-[11px] font-bold whitespace-nowrap text-warning">
      <Wrench aria-hidden="true" className="size-3" />
      {ACTION_LABELS[action]}
    </span>
  );
}

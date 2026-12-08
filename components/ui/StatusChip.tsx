import React from "react";

export type StatusChipType =
  | "scheduled"
  | "held"
  | "missed"
  | "notCompleted"
  | "unpaid"
  | "paid"
  | "notApplicable"
  | "onHold"
  | "ready"
  | "pending"
  | "approved"
  | "rejected";

export interface StatusChipProps {
  status: StatusChipType | string;
  label?: string;
  className?: string;
}

interface StatusConfig {
  label: string;
  className: string;
}

const statusConfigs: Record<string, StatusConfig> = {
  held: {
    label: "Held",
    className: "bg-success-bg text-success border-success-border",
  },
  scheduled: {
    label: "Scheduled",
    className: "bg-background text-text-muted border-border",
  },
  missed: {
    label: "Missed",
    className: "bg-danger-bg text-danger border-danger-border",
  },
  notCompleted: {
    label: "Not Completed",
    className: "bg-warning-bg text-warning border-warning-border",
  },
  unpaid: {
    label: "Unpaid",
    className: "bg-danger-bg text-danger border-danger-border",
  },
  paid: {
    label: "Paid",
    className: "bg-success-bg text-success border-success-border",
  },
  notApplicable: {
    label: "Not Applicable",
    className: "bg-background text-text-muted border-border",
  },
  onHold: {
    label: "On Hold",
    className: "bg-warning-bg text-warning border-warning-border",
  },
  ready: {
    label: "Ready to pay",
    className: "bg-success-bg text-success border-success-border",
  },
  pending: {
    label: "Pending",
    className: "bg-warning-bg text-warning border-warning-border",
  },
  approved: {
    label: "Approved",
    className: "bg-success-bg text-success border-success-border",
  },
  rejected: {
    label: "Rejected",
    className: "bg-danger-bg text-danger border-danger-border",
  },
};

export function StatusChip({ status, label, className = "" }: StatusChipProps) {
  const config = statusConfigs[status] || {
    label: status,
    className: "bg-background text-text-muted border-border",
  };

  const displayLabel = label || config.label;

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 text-xs font-medium border rounded-[4px] select-none tabular-nums ${config.className} ${className}`}
    >
      {displayLabel}
    </span>
  );
}

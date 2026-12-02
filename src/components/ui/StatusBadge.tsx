"use client";

import { cn } from "@/lib/utils";

export type StatusTone = "green" | "amber" | "red" | "purple" | "neutral";

const TONE_MAP: Record<StatusTone, string> = {
  green: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
  amber: "bg-amber-500/10 text-amber-400 border-amber-500/20",
  red: "bg-red-500/10 text-red-400 border-red-500/20",
  purple: "bg-purple-500/10 text-purple-300 border-purple-500/20",
  neutral: "bg-white/[0.04] text-zinc-300 border-white/[0.08]",
};

const DOT_MAP: Record<StatusTone, string> = {
  green: "bg-emerald-400",
  amber: "bg-amber-400",
  red: "bg-red-400",
  purple: "bg-purple-400",
  neutral: "bg-zinc-400",
};

export function StatusBadge({
  label,
  tone = "neutral",
  dot = false,
  className,
}: {
  label: string;
  tone?: StatusTone;
  dot?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-[5px] border px-1.5 py-0.5 text-[11px] font-medium capitalize whitespace-nowrap leading-none",
        TONE_MAP[tone],
        className
      )}
    >
      {dot && <span className={cn("h-1.5 w-1.5 rounded-full", DOT_MAP[tone])} />}
      {label}
    </span>
  );
}

export function memberStatusTone(status: string): StatusTone {
  if (status === "active") return "green";
  if (status === "inactive" || status === "alumni") return "amber";
  if (status === "suspended") return "red";
  return "neutral";
}

export function taskStatusTone(status: string): StatusTone {
  if (status === "approved") return "green";
  if (status === "in_progress" || status === "submitted" || status === "revision_required")
    return "amber";
  if (status === "cancelled") return "red";
  return "neutral";
}

export function taskPriorityTone(priority: string): StatusTone {
  if (priority === "critical" || priority === "high") return "red";
  if (priority === "medium") return "amber";
  return "green";
}

export function projectStatusTone(status: string): StatusTone {
  if (status === "active" || status === "completed") return "green";
  if (status === "planning" || status === "on_hold") return "amber";
  if (status === "archived") return "red";
  return "neutral";
}

export function txStatusTone(status: string): StatusTone {
  if (status === "approved") return "green";
  if (status === "pending_approval") return "amber";
  if (status === "rejected") return "red";
  return "neutral";
}

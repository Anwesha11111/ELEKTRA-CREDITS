"use client";

import React from "react";
import { ChevronDown } from "lucide-react";
import { computeMemberPointBreakdown } from "@/lib/insights";
import { formatDate, cn } from "@/lib/utils";
import { useElektraStore } from "@/store/useElektraStore";

interface PointBreakdownProps {
  memberId: string;
  summary?: React.ReactNode;
  className?: string;
  open?: boolean;
}

export function PointBreakdown({
  memberId,
  summary = "Points breakdown",
  className,
  open,
}: PointBreakdownProps) {
  const { transactions, members } = useElektraStore();
  const breakdown = computeMemberPointBreakdown(memberId, transactions, members);

  const body = (
    <div
      className="mt-2.5 space-y-2.5 text-xs"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="ek-pill text-ek-lime">
          {breakdown.awards.count} {breakdown.awards.count === 1 ? "award" : "awards"} · +{breakdown.awards.total} SC
        </span>
        {breakdown.adjustments.count > 0 && (
          <span className="ek-pill text-ek-red">
            {breakdown.adjustments.count}{" "}
            {breakdown.adjustments.count === 1 ? "adjustment" : "adjustments"} · −
            {Math.abs(breakdown.adjustments.total)} SC
          </span>
        )}
      </div>

      {breakdown.rows.length === 0 ? (
        <p className="text-ek-dim py-1">No approved credits yet.</p>
      ) : (
        <div className="divide-y divide-white/5">
          {breakdown.rows.slice(0, 50).map((row) => (
            <div
              key={row.txId}
              className="flex items-start justify-between gap-3 py-2 border-t border-white/5 first:border-t-0"
            >
              <div className="min-w-0 flex-1 space-y-0.5">
                <p className="text-ek-text leading-snug break-words">{row.reason}</p>
                <p className="text-[11px] text-ek-dim">
                  {formatDate(row.date)} · by {row.awardedByName}
                </p>
              </div>
              <span
                className={cn(
                  "font-mono font-semibold tabular-nums whitespace-nowrap",
                  row.amount >= 0 ? "text-ek-lime" : "text-ek-red"
                )}
              >
                {row.amount >= 0 ? `+${row.amount}` : `−${Math.abs(row.amount)}`} SC
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  if (open) {
    return <div className={className}>{body}</div>;
  }

  return (
    <details className={cn("group", className)}>
      <summary className="inline-flex cursor-pointer list-none items-center gap-1 text-xs font-medium text-ek-muted hover:text-ek-text select-none [&::-webkit-details-marker]:hidden">
        <span>{summary}</span>
        <ChevronDown className="h-3.5 w-3.5 transition-transform duration-150 group-open:rotate-180" />
      </summary>
      {body}
    </details>
  );
}

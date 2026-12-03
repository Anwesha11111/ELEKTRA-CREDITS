"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Search, X } from "lucide-react";
import { toast } from "sonner";
import { resolveAwardStatus, toggleVisible } from "@/lib/credits";
import { computeMemberBalance } from "@/lib/ledger";
import { cn, getInitials } from "@/lib/utils";
import { useElektraStore } from "@/store/useElektraStore";

export function BulkAwardPanel() {
  const {
    members,
    transactions,
    currentMemberId,
    settings,
    awardCreditsBulk,
  } = useElektraStore();

  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [amount, setAmount] = useState<number>(10);
  const [reason, setReason] = useState("");
  const selectAllRef = useRef<HTMLInputElement>(null);

  const actor = members.find((m) => m.id === currentMemberId) ?? null;

  const eligible = useMemo(() => {
    return members
      .filter((m) => m.id !== currentMemberId && m.status === "active")
      .sort((a, b) => a.full_name.localeCompare(b.full_name));
  }, [members, currentMemberId]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return eligible;
    return eligible.filter(
      (m) =>
        m.full_name.toLowerCase().includes(q) ||
        m.member_code.toLowerCase().includes(q)
    );
  }, [eligible, query]);

  const visibleIds = useMemo(() => visible.map((m) => m.id), [visible]);
  const visibleSelectedCount = visibleIds.filter((id) => selected.has(id)).length;
  const allVisibleSelected =
    visibleIds.length > 0 && visibleSelectedCount === visibleIds.length;
  const someVisibleSelected =
    visibleSelectedCount > 0 && visibleSelectedCount < visibleIds.length;

  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = someVisibleSelected;
    }
  }, [someVisibleSelected]);

  const selectedMembers = useMemo(
    () => eligible.filter((m) => selected.has(m.id)),
    [eligible, selected]
  );

  const needsFounderApproval =
    actor !== null &&
    resolveAwardStatus(
      Math.round(amount || 0),
      actor.role_level,
      settings.founderApprovalThreshold
    ) === "pending_approval";

  const trimmedReason = reason.trim();
  const canSubmit =
    selected.size > 0 && amount >= 1 && trimmedReason.length >= 5;

  const handleToggleOne = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = awardCreditsBulk({
      memberIds: Array.from(selected),
      amount,
      reason,
    });
    if (!res.ok) {
      toast.error(res.error ?? "Failed to award credits.");
      return;
    }
    if (res.pending) {
      toast.info(`${res.count} awards sent for founder approval`);
    } else {
      toast.success(`Awarded ${Math.round(amount)} SC to ${res.count} members`);
    }
    setSelected(new Set());
    setReason("");
    setAmount(10);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_380px] items-start"
    >
      {/* Left: member checklist */}
      <div className="glass p-5 space-y-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ek-dim" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name or member code"
            className="ek-input w-full py-2.5 pl-10 pr-3 text-sm placeholder:text-ek-dim"
          />
        </div>

        <div className="flex items-center justify-between border-b border-ek-line pb-3 text-xs">
          <label className="inline-flex cursor-pointer items-center gap-2.5 font-medium text-ek-text select-none">
            <input
              ref={selectAllRef}
              type="checkbox"
              className="ek-check"
              checked={allVisibleSelected}
              onChange={(e) =>
                setSelected((prev) =>
                  toggleVisible(prev, visibleIds, e.target.checked)
                )
              }
            />
            <span>Select all shown</span>
          </label>
          <span className="text-ek-muted tabular-nums">
            {selected.size} of {eligible.length} selected
          </span>
        </div>

        <div className="max-h-[60vh] space-y-1.5 overflow-y-auto pr-1">
          {visible.length === 0 ? (
            <p className="py-8 text-center text-sm text-ek-dim">
              No matching active members.
            </p>
          ) : (
            visible.map((m) => {
              const isChecked = selected.has(m.id);
              const bal = computeMemberBalance(m.id, transactions).totalCredits;
              return (
                <label
                  key={m.id}
                  className={cn(
                    "flex cursor-pointer items-center justify-between gap-3 rounded-xl border px-3 py-2.5 transition select-none",
                    isChecked
                      ? "bg-ek-violet/15 border-ek-violet-light/30"
                      : "border-transparent hover:bg-white/[0.04]"
                  )}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <input
                      type="checkbox"
                      className="ek-check"
                      checked={isChecked}
                      onChange={() => handleToggleOne(m.id)}
                    />
                    <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-ek-violet/25 border border-ek-violet-light/30 text-[11px] font-semibold text-ek-violet-light">
                      {getInitials(m.full_name)}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-ek-text">
                        {m.full_name}
                      </p>
                      <p className="font-mono text-[11px] text-ek-dim">
                        {m.member_code}
                      </p>
                    </div>
                  </div>
                  <span className="font-mono text-xs text-ek-muted tabular-nums flex-shrink-0">
                    {bal} SC
                  </span>
                </label>
              );
            })
          )}
        </div>
      </div>

      {/* Right: sticky award panel */}
      <div className="glass-strong p-5 space-y-4 lg:sticky lg:top-6">
        <div>
          <h2 className="font-display text-lg text-ek-text">
            {selected.size} {selected.size === 1 ? "member" : "members"} selected
          </h2>
          {selectedMembers.length > 0 && (
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {selectedMembers.slice(0, 8).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => handleToggleOne(m.id)}
                  className="inline-flex items-center gap-1 rounded-full border border-ek-violet-light/30 bg-ek-violet/20 px-2.5 py-0.5 text-[11px] text-ek-text hover:bg-ek-violet/35 transition"
                >
                  <span>{m.full_name.split(" ")[0]}</span>
                  <X className="h-3 w-3 text-ek-muted" />
                </button>
              ))}
              {selectedMembers.length > 8 && (
                <span className="inline-flex items-center rounded-full border border-ek-line px-2.5 py-0.5 text-[11px] text-ek-muted">
                  +{selectedMembers.length - 8} more
                </span>
              )}
            </div>
          )}
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-ek-muted">
            Points each
          </label>
          <div className="relative">
            <input
              type="number"
              min={1}
              value={Number.isNaN(amount) ? "" : amount}
              onChange={(e) => setAmount(Number(e.target.value))}
              className="ek-input w-full px-3.5 py-2.5 pr-12 font-mono text-sm tabular-nums"
            />
            <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 font-mono text-xs text-ek-dim">
              SC
            </span>
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-ek-muted">
            Reason
          </label>
          <textarea
            rows={5}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Describe the contribution..."
            className="ek-input w-full px-3.5 py-2.5 text-sm placeholder:text-ek-dim resize-none"
          />
          <div className="flex items-center justify-between text-[11px] text-ek-dim">
            <span>Written by you. At least 5 characters.</span>
            <span className="font-mono tabular-nums">
              {trimmedReason.length} chars
            </span>
          </div>
        </div>

        {needsFounderApproval && (
          <p className="rounded-xl border border-ek-amber/30 bg-ek-amber/10 px-3 py-2 text-xs text-ek-amber">
            Awards above {settings.founderApprovalThreshold} SC need founder
            approval. These will be pending.
          </p>
        )}

        <button
          type="submit"
          disabled={!canSubmit}
          className="ek-btn w-full py-2.5 text-sm"
        >
          Award {Math.round(amount || 0)} SC to {selected.size}{" "}
          {selected.size === 1 ? "member" : "members"}
        </button>

        <p className="text-center text-[11px] text-ek-dim">
          Each member gets a separate ledger entry.
        </p>
      </div>
    </form>
  );
}

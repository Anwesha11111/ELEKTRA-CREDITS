"use client";

import { useMemo, useState } from "react";
import {
  AlertCircle,
  Check,
  Coins,
  Link2,
  MinusCircle,
  Plus,
  Scale,
  Settings2,
  ShieldCheck,
  X,
  Zap,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Modal } from "@/components/ui/Modal";
import { StatusBadge, txStatusTone } from "@/components/ui/StatusBadge";
import { useElektraStore } from "@/store/useElektraStore";
import { computeMemberBalance } from "@/lib/ledger";
import { hasPermission, isAdminRole } from "@/lib/rbac";
import { formatDateTime } from "@/lib/utils";
import { CreditTransaction } from "@/types/elektra";
import { toast } from "sonner";

function CreditsLedgerView() {
  const {
    activeViewMode,
    currentMemberId,
    members,
    verticals,
    projects,
    tasks,
    categories,
    transactions,
    disputes,
    permissionOverrides,
    awardCredits,
    adjustCredits,
    reviewPendingTransaction,
    raiseDispute,
    resolveDispute,
    updateCategory,
  } = useElektraStore();

  const currentMember = members.find((m) => m.id === currentMemberId) ?? null;
  const isAdminMode = isAdminRole(currentMember) && activeViewMode === "admin";
  const canAward = isAdminMode && hasPermission(currentMember, "credits.award", permissionOverrides);
  const canAdjust = isAdminMode && hasPermission(currentMember, "credits.adjust", permissionOverrides);
  const canApprove = isAdminMode && hasPermission(currentMember, "credits.approve", permissionOverrides);
  const canViewAll = isAdminMode && hasPermission(currentMember, "credits.view_all", permissionOverrides);

  const [tab, setTab] = useState<"ledger" | "disputes" | "policy">("ledger");
  const [scope, setScope] = useState<"mine" | "all">(canViewAll ? "all" : "mine");
  const effectiveScope = canViewAll ? scope : "mine";
  const [typeFilter, setTypeFilter] = useState<"all" | "award" | "adjustment">("all");

  // Award Modal State
  const [awardOpen, setAwardOpen] = useState(false);
  const eligibleRecipients = members.filter(
    (m) => m.id !== currentMemberId && m.status === "active"
  );
  const [memberSearch, setMemberSearch] = useState("");
  const filteredRecipients = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    if (!q) return eligibleRecipients;
    return eligibleRecipients.filter(
      (m) =>
        m.full_name.toLowerCase().includes(q) ||
        m.member_code.toLowerCase().includes(q)
    );
  }, [eligibleRecipients, memberSearch]);
  const [targetMemberId, setTargetMemberId] = useState(eligibleRecipients[0]?.id ?? "");
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? "");
  const [projectId, setProjectId] = useState("");
  const [taskId, setTaskId] = useState("");
  const [amount, setAmount] = useState<number>(categories[0]?.default_credits ?? 10);
  const [reason, setReason] = useState("");
  const [evidenceUrl, setEvidenceUrl] = useState("");

  // Adjustment Modal State
  const [adjustTargetTx, setAdjustTargetTx] = useState<CreditTransaction | null>(null);
  const [adjustAmount, setAdjustAmount] = useState<number>(5);
  const [adjustReason, setAdjustReason] = useState("");

  // Dispute Modal State
  const [disputeOpen, setDisputeOpen] = useState(false);
  const [disputeTxId, setDisputeTxId] = useState<string>("");
  const [disputeReason, setDisputeReason] = useState("");
  const [disputeEvidence, setDisputeEvidence] = useState("");

  // Resolve Dispute State
  const [resolvingDisputeId, setResolvingDisputeId] = useState<string | null>(null);
  const [resolveNotes, setResolveNotes] = useState("");
  const [restoreAmount, setRestoreAmount] = useState<number>(0);

  const myBalance = currentMember
    ? computeMemberBalance(currentMember.id, transactions)
    : { totalCredits: 0, monthlyCredits: 0, quarterlyCredits: 0, approvedTxCount: 0 };

  const visibleTransactions = useMemo(() => {
    return transactions.filter((tx) => {
      if (effectiveScope === "mine" && tx.member_id !== currentMemberId) return false;
      if (effectiveScope === "all" && !canViewAll && tx.member_id !== currentMemberId) return false;
      if (typeFilter !== "all" && tx.tx_type !== typeFilter) return false;
      return true;
    });
  }, [transactions, effectiveScope, canViewAll, currentMemberId, typeFilter]);

  const visibleDisputes = useMemo(() => {
    if (canAdjust) return disputes;
    return disputes.filter((d) => d.member_id === currentMemberId);
  }, [disputes, canAdjust, currentMemberId]);

  const selectedRecipient = members.find((m) => m.id === targetMemberId);
  const selectedCategory = categories.find((c) => c.id === categoryId);

  const handleCategoryChange = (id: string) => {
    setCategoryId(id);
    const cat = categories.find((c) => c.id === id);
    if (cat) setAmount(cat.default_credits);
  };

  const handleAwardSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const recipient = members.find((m) => m.id === targetMemberId);
    const res = awardCredits({
      memberId: targetMemberId,
      verticalId: recipient?.primary_vertical_id ?? null,
      categoryId: categoryId || null,
      projectId: projectId || null,
      taskId: taskId || null,
      amount,
      reason,
      evidenceUrl: evidenceUrl || null,
    });
    if (!res.ok) {
      toast.error(res.error || "Could not award credits.");
      return;
    }
    toast.success(`Recorded +${amount} SC for ${recipient?.full_name}.`);
    setReason("");
    setEvidenceUrl("");
    setTaskId("");
    setAwardOpen(false);
  };

  const handleAdjustSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustTargetTx) return;
    const res = adjustCredits({
      memberId: adjustTargetTx.member_id,
      amount: adjustAmount,
      reason: adjustReason,
      parentTransactionId: adjustTargetTx.id,
    });
    if (!res.ok) {
      toast.error(res.error || "Adjustment failed.");
      return;
    }
    toast.success("Linked adjustment record appended to immutable ledger.");
    setAdjustTargetTx(null);
    setAdjustReason("");
  };

  const handleDisputeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = raiseDispute({
      transactionId: disputeTxId || null,
      reason: disputeReason,
      evidenceUrl: disputeEvidence || null,
    });
    if (!res.ok) {
      toast.error(res.error || "Failed to raise dispute.");
      return;
    }
    toast.success("Dispute submitted for administrator review.");
    setDisputeOpen(false);
    setDisputeReason("");
    setDisputeEvidence("");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-medium tracking-[-0.02em] text-white">
            {isAdminMode ? "Skill Credits Engine & Ledger" : "My Activity Points & Ledger"}
          </h1>
          <p className="text-sm text-zinc-400">
            {isAdminMode
              ? "Balances are computed dynamically from approved ledger transactions. History is never overwritten."
              : "View your verified Skill Credits, activity history, and raise disputes if anything looks off."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setDisputeOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-md border border-amber-500/40 bg-amber-500/10 px-3.5 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-500/20 transition"
          >
            <Scale className="h-3.5 w-3.5" /> Raise Dispute
          </button>
          {canAward && (
            <button
              type="button"
              onClick={() => {
                if (!targetMemberId && eligibleRecipients[0]) {
                  setTargetMemberId(eligibleRecipients[0].id);
                }
                setAwardOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-md bg-white hover:bg-zinc-200 px-3.5 py-2 text-xs font-medium text-black transition"
            >
              <Plus className="h-3.5 w-3.5" /> Award Skill Credits
            </button>
          )}
        </div>
      </div>

      {/* Personal Ledger Summary */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="elektra-glass rounded-lg p-4">
          <p className="text-xs text-zinc-400">Your Computed Balance</p>
          <p className="mt-1.5 text-xl font-medium tracking-[-0.02em] text-white">
            {myBalance.totalCredits} SC
          </p>
          <p className="mt-1 text-[11px] text-emerald-300">Verified from ledger</p>
        </div>
        <div className="elektra-glass rounded-lg p-4">
          <p className="text-xs text-zinc-400">This Month</p>
          <p className="mt-1.5 text-xl font-medium tracking-[-0.02em] text-white">
            +{myBalance.monthlyCredits} SC
          </p>
          <p className="mt-1 text-[11px] text-zinc-400">Quarter: {myBalance.quarterlyCredits} SC</p>
        </div>
        <div className="elektra-glass rounded-lg p-4">
          <p className="text-xs text-zinc-400">Approved Records</p>
          <p className="mt-1.5 text-xl font-medium tracking-[-0.02em] text-white">
            {myBalance.approvedTxCount}
          </p>
          <p className="mt-1 text-[11px] text-zinc-400">100% traceable</p>
        </div>
        <div className="elektra-glass rounded-lg p-4">
          <p className="text-xs text-zinc-400">Open Disputes</p>
          <p className="mt-1.5 text-xl font-medium tracking-[-0.02em] text-white">
            {visibleDisputes.filter((d) => d.status === "open").length}
          </p>
          <p className="mt-1 text-[11px] text-amber-300">Transparent resolution</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-md border border-[#22222A] bg-[#09090B] p-1">
          {[
            { id: "ledger", label: "Transaction Ledger" },
            { id: "disputes", label: `Disputes (${visibleDisputes.length})` },
            ...(isAdminMode && currentMember && currentMember.role_level <= 2
              ? [{ id: "policy", label: "Credit Policy Config" }]
              : []),
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as typeof tab)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                tab === t.id
                  ? "bg-white text-black"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === "ledger" && (
          <div className="flex items-center gap-2">
            {canViewAll && (
              <select
                value={scope}
                onChange={(e) => setScope(e.target.value as "mine" | "all")}
                className="rounded-md border border-[#2A2A35] bg-[#09090B] px-3 py-1.5 text-xs text-white"
              >
                <option value="all">All Club Transactions</option>
                <option value="mine">My Transactions Only</option>
              </select>
            )}
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as "all" | "award" | "adjustment")}
              className="rounded-md border border-[#2A2A35] bg-[#09090B] px-3 py-1.5 text-xs text-white"
            >
              <option value="all">All Types</option>
              <option value="award">Awards (+)</option>
              <option value="adjustment">Adjustments (-)</option>
            </select>
          </div>
        )}
      </div>

      {/* Tab 1: Immutable Ledger Table */}
      {tab === "ledger" && (
        <div className="elektra-glass rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#22222A] bg-[#0B0B0F] text-[11px] uppercase tracking-wider text-zinc-400">
                <tr>
                  <th className="px-4 py-3.5">Timestamp</th>
                  <th className="px-4 py-3.5">Member</th>
                  <th className="px-4 py-3.5">Category & Justification</th>
                  <th className="px-4 py-3.5">Type</th>
                  <th className="px-4 py-3.5">Amount</th>
                  <th className="px-4 py-3.5">Authorised By</th>
                  <th className="px-4 py-3.5">Status</th>
                  {(canAdjust || canApprove) && <th className="px-4 py-3.5 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E1E26]">
                {visibleTransactions.map((tx) => {
                  const recipient = members.find((m) => m.id === tx.member_id);
                  const grantor = members.find((m) => m.id === tx.awarded_by);
                  const cat = categories.find((c) => c.id === tx.category_id);
                  const vert = verticals.find((v) => v.id === tx.vertical_id);
                  return (
                    <tr key={tx.id} className="hover:bg-white/[0.02]">
                      <td className="px-4 py-3 text-zinc-400 whitespace-nowrap">
                        {formatDateTime(tx.created_at)}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-white">{recipient?.full_name ?? "—"}</p>
                        <p className="text-[11px] text-zinc-400">{recipient?.member_code ?? ""}</p>
                      </td>
                      <td className="px-4 py-3 max-w-md">
                        <p className="font-medium text-white">{tx.reason}</p>
                        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-zinc-400">
                          {cat && <span className="text-purple-300">{cat.name}</span>}
                          {tx.parent_transaction_id && (
                            <span className="inline-flex items-center gap-1 font-mono text-amber-300">
                              <Link2 className="h-3 w-3" /> Linked to {tx.parent_transaction_id}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge
                          label={tx.tx_type}
                          tone={tx.tx_type === "award" ? "purple" : "amber"}
                          dot={false}
                        />
                      </td>
                      <td className="px-4 py-3 font-mono font-bold whitespace-nowrap">
                        <span className={tx.amount >= 0 ? "text-emerald-400" : "text-red-400"}>
                          {tx.amount >= 0 ? `+${tx.amount}` : tx.amount} SC
                        </span>
                      </td>
                      <td className="px-4 py-3 text-zinc-400">{grantor?.full_name ?? "System"}</td>
                      <td className="px-4 py-3">
                        <StatusBadge
                          label={tx.status.replace("_", " ")}
                          tone={txStatusTone(tx.status)}
                        />
                      </td>
                      {(canAdjust || canApprove) && (
                        <td className="px-4 py-3 text-right whitespace-nowrap space-x-1.5">
                          {tx.status === "pending_approval" && canApprove && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  reviewPendingTransaction(tx.id, "approved");
                                  toast.success("Transaction approved.");
                                }}
                                className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/20 border border-emerald-500/40 px-2 py-1 text-[11px] text-emerald-300 hover:bg-emerald-500/30"
                              >
                                <Check className="h-3 w-3" /> Approve
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  reviewPendingTransaction(tx.id, "rejected");
                                  toast.info("Transaction rejected.");
                                }}
                                className="inline-flex items-center gap-1 rounded-lg bg-red-500/20 border border-red-500/40 px-2 py-1 text-[11px] text-red-300 hover:bg-red-500/30"
                              >
                                <X className="h-3 w-3" /> Reject
                              </button>
                            </>
                          )}
                          {tx.tx_type === "award" &&
                            tx.status === "approved" &&
                            canAdjust &&
                            tx.member_id !== currentMemberId && (
                              <button
                                type="button"
                                onClick={() => {
                                  setAdjustTargetTx(tx);
                                  setAdjustAmount(Math.min(10, tx.amount));
                                }}
                                className="inline-flex items-center gap-1 rounded-lg border border-red-500/35 bg-red-500/10 px-2.5 py-1 text-[11px] text-red-300 hover:bg-red-500/20"
                              >
                                <MinusCircle className="h-3 w-3" /> Adjust
                              </button>
                            )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 2: Disputes */}
      {tab === "disputes" && (
        <div className="space-y-3">
          {visibleDisputes.length === 0 ? (
            <div className="elektra-glass rounded-lg p-8 text-center text-xs text-zinc-400">
              No credit disputes found.
            </div>
          ) : (
            visibleDisputes.map((d) => {
              const member = members.find((m) => m.id === d.member_id);
              const linkedTx = transactions.find((t) => t.id === d.transaction_id);
              return (
                <div key={d.id} className="elektra-glass rounded-lg p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-white">
                        {member?.full_name} · Dispute #{d.id}
                      </p>
                      <p className="text-[11px] text-zinc-400">
                        Raised {formatDateTime(d.created_at)}
                        {linkedTx ? ` · Linked Tx: ${linkedTx.amount} SC (${linkedTx.reason})` : ""}
                      </p>
                    </div>
                    <StatusBadge
                      label={d.status.replace("_", " ")}
                      tone={
                        d.status === "resolved_approved"
                          ? "green"
                          : d.status === "resolved_rejected"
                            ? "red"
                            : "amber"
                      }
                    />
                  </div>
                  <p className="text-xs text-zinc-200">{d.reason}</p>
                  {d.resolution_notes && (
                    <div className="rounded-md border border-[#22222A] bg-[#0B0B0F] p-3 text-xs text-zinc-400">
                      <span className="font-semibold text-white">Resolution: </span>
                      {d.resolution_notes}
                    </div>
                  )}
                  {canAdjust && d.status === "open" && (
                    <button
                      type="button"
                      onClick={() => {
                        setResolvingDisputeId(d.id);
                        setResolveNotes("");
                        setRestoreAmount(linkedTx && linkedTx.amount < 0 ? Math.abs(linkedTx.amount) : 10);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-md bg-white hover:bg-zinc-200 px-3 py-1.5 text-xs font-medium text-black"
                    >
                      <ShieldCheck className="h-3.5 w-3.5" /> Review & Resolve
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Tab 3: Credit Categories Policy (Founders / Club Head) */}
      {tab === "policy" && (
        <div className="elektra-glass rounded-lg p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Settings2 className="h-5 w-5 text-purple-400" />
            <div>
              <h2 className="text-sm font-semibold text-white">
                Configurable Credit Allocation Policy
              </h2>
              <p className="text-xs text-zinc-400">
                Update suggested SC amounts and Founder approval gates without touching code.
              </p>
            </div>
          </div>
          <div className="divide-y divide-[#22222A]">
            {categories.map((cat) => (
              <div
                key={cat.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3 text-xs"
              >
                <div>
                  <p className="font-semibold text-white">{cat.name}</p>
                  <p className="text-[11px] text-zinc-400">
                    {cat.requires_evidence ? "Evidence required" : "Evidence optional"} ·{" "}
                    {cat.requires_founder_approval
                      ? "Requires Founder sign-off"
                      : "Instant upon Core/Admin award"}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <input
                    type="number"
                    min={5}
                    max={200}
                    value={cat.default_credits}
                    onChange={(e) =>
                      updateCategory(cat.id, {
                        default_credits: Math.max(1, Number(e.target.value) || 10),
                      })
                    }
                    className="w-20 rounded-lg border border-[#2A2A35] bg-[#09090B] px-2.5 py-1.5 font-mono text-white"
                  />
                  <span className="text-zinc-400">SC</span>
                  <button
                    type="button"
                    onClick={() =>
                      updateCategory(cat.id, {
                        requires_founder_approval: !cat.requires_founder_approval,
                      })
                    }
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium ${
                      cat.requires_founder_approval
                        ? "border-amber-500/40 bg-amber-500/15 text-amber-200"
                        : "border-emerald-500/40 bg-emerald-500/15 text-emerald-200"
                    }`}
                  >
                    {cat.requires_founder_approval ? "Founder Gate ON" : "Direct Award"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Award Credits Modal */}
      <Modal
        open={awardOpen}
        onClose={() => setAwardOpen(false)}
        title="Award Skill Credits"
        subtitle="Creates an immutable ledger record linked to your administrator identity."
      >
        <form onSubmit={handleAwardSubmit} className="space-y-4 text-xs">
          {/* Live Credit Award Preview Card (PRD p.9) */}
          <div className="rounded-md border border-elektra-purple/45 bg-[#14141B] p-4 flex items-center justify-between">
            <div>
              <p className="text-[10px] uppercase tracking-wider text-purple-200">
                Credit Award Preview
              </p>
              <p className="mt-0.5 text-sm font-bold text-white">
                {selectedRecipient?.full_name ?? "Select Member"}
              </p>
              <p className="text-[11px] text-zinc-400">
                {selectedCategory?.name ?? "Contribution"}
              </p>
            </div>
            <div className="text-right">
              <span className="font-display text-2xl font-bold text-emerald-400">
                +{amount || 0} SC
              </span>
              {selectedCategory?.requires_founder_approval &&
                (currentMember?.role_level ?? 5) > 1 && (
                  <p className="text-[10px] text-amber-300">Pending Founder Approval</p>
                )}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-zinc-400 mb-1">Member (Self-award blocked) *</label>
              <input
                type="text"
                value={memberSearch}
                onChange={(e) => {
                  const val = e.target.value;
                  setMemberSearch(val);
                  const q = val.trim().toLowerCase();
                  const first = eligibleRecipients.find(
                    (m) =>
                      !q ||
                      m.full_name.toLowerCase().includes(q) ||
                      m.member_code.toLowerCase().includes(q)
                  );
                  if (first) setTargetMemberId(first.id);
                }}
                placeholder="Search name or ID..."
                className="mb-1.5 w-full rounded-md border border-[#2A2A35] bg-[#09090B] px-3 py-1.5 text-xs text-white placeholder:text-zinc-500 focus:border-elektra-purple-bright focus:outline-none"
              />
              <select
                required
                value={targetMemberId}
                onChange={(e) => setTargetMemberId(e.target.value)}
                className="w-full rounded-md border border-[#2A2A35] bg-[#09090B] px-3 py-2 text-white"
              >
                {filteredRecipients.length === 0 ? (
                  <option value="" disabled>
                    No matching members
                  </option>
                ) : (
                  filteredRecipients.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.full_name} ({m.member_code})
                    </option>
                  ))
                )}
              </select>
            </div>

            <div>
              <label className="block text-zinc-400 mb-1">Contribution Category *</label>
              <select
                value={categoryId}
                onChange={(e) => handleCategoryChange(e.target.value)}
                className="w-full rounded-md border border-[#2A2A35] bg-[#09090B] px-3 py-2 text-white"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.default_credits} SC)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-zinc-400 mb-1">Related Project (Optional)</label>
              <select
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                className="w-full rounded-md border border-[#2A2A35] bg-[#09090B] px-3 py-2 text-white"
              >
                <option value="">None / General Club</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-zinc-400 mb-1">Linked Task (Optional)</label>
              <select
                value={taskId}
                onChange={(e) => setTaskId(e.target.value)}
                className="w-full rounded-md border border-[#2A2A35] bg-[#09090B] px-3 py-2 text-white"
              >
                <option value="">No linked task</option>
                {tasks.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-zinc-400 mb-1">Credit Amount (SC) *</label>
              <input
                type="number"
                min={1}
                max={250}
                required
                value={amount}
                onChange={(e) => setAmount(Number(e.target.value))}
                className="w-full rounded-md border border-[#2A2A35] bg-[#09090B] px-3 py-2 font-mono text-white"
              />
            </div>
            <div>
              <label className="block text-zinc-400 mb-1">Supporting Evidence URL</label>
              <input
                value={evidenceUrl}
                onChange={(e) => setEvidenceUrl(e.target.value)}
                placeholder="PR link, drive URL, or filename"
                className="w-full rounded-md border border-[#2A2A35] bg-[#09090B] px-3 py-2 text-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-zinc-400 mb-1">Contribution Justification *</label>
            <textarea
              required
              minLength={5}
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Explain exact verified engineering or club contribution..."
              className="w-full rounded-md border border-[#2A2A35] bg-[#09090B] px-3 py-2 text-white"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAwardOpen(false)}
              className="rounded-md border border-[#2A2A35] px-4 py-2 text-zinc-400"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-md bg-white hover:bg-zinc-200 px-3.5 py-2 font-medium text-black"
            >
              <Zap className="h-3.5 w-3.5" /> Confirm Award
            </button>
          </div>
        </form>
      </Modal>

      {/* Linked Adjustment Modal */}
      <Modal
        open={Boolean(adjustTargetTx)}
        onClose={() => setAdjustTargetTx(null)}
        title="Append Credit Adjustment (Deduction)"
        subtitle="Original transaction stays preserved; a negative linked entry is appended."
      >
        {adjustTargetTx && (
          <form onSubmit={handleAdjustSubmit} className="space-y-4 text-xs">
            <div className="rounded-md border border-red-500/30 bg-red-500/10 p-3 flex items-start gap-2">
              <AlertCircle className="h-4 w-4 text-red-400 flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-white">
                  Original: +{adjustTargetTx.amount} SC ({adjustTargetTx.id})
                </p>
                <p className="text-zinc-400 mt-0.5">{adjustTargetTx.reason}</p>
              </div>
            </div>
            <div>
              <label className="block text-zinc-400 mb-1">Deduction Magnitude (SC) *</label>
              <input
                type="number"
                min={1}
                max={adjustTargetTx.amount}
                required
                value={adjustAmount}
                onChange={(e) => setAdjustAmount(Number(e.target.value))}
                className="w-full rounded-md border border-[#2A2A35] bg-[#09090B] px-3 py-2 font-mono text-white"
              />
            </div>
            <div>
              <label className="block text-zinc-400 mb-1">Correction Reason *</label>
              <textarea
                required
                minLength={5}
                rows={3}
                value={adjustReason}
                onChange={(e) => setAdjustReason(e.target.value)}
                placeholder="Reason for reversal or deduction (member will be notified)..."
                className="w-full rounded-md border border-[#2A2A35] bg-[#09090B] px-3 py-2 text-white"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAdjustTargetTx(null)}
                className="rounded-md border border-[#2A2A35] px-4 py-2 text-zinc-400"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-md bg-red-600 hover:bg-red-500 px-4 py-2 font-semibold text-white"
              >
                Append -{adjustAmount} SC Adjustment
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Raise Dispute Modal */}
      <Modal
        open={disputeOpen}
        onClose={() => setDisputeOpen(false)}
        title="Raise Credit Ledger Dispute"
        subtitle="Flag missing or incorrect Skill Credits for administrator verification."
      >
        <form onSubmit={handleDisputeSubmit} className="space-y-4 text-xs">
          <div>
            <label className="block text-zinc-400 mb-1">
              Related Transaction (Optional — leave blank for missing credit)
            </label>
            <select
              value={disputeTxId}
              onChange={(e) => setDisputeTxId(e.target.value)}
              className="w-full rounded-md border border-[#2A2A35] bg-[#09090B] px-3 py-2 text-white"
            >
              <option value="">Missing / Unrecorded Contribution</option>
              {transactions
                .filter((t) => t.member_id === currentMemberId)
                .map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.amount >= 0 ? `+${t.amount}` : t.amount} SC · {t.reason.slice(0, 50)}
                  </option>
                ))}
            </select>
          </div>
          <div>
            <label className="block text-zinc-400 mb-1">Dispute Explanation *</label>
            <textarea
              required
              minLength={5}
              rows={3}
              value={disputeReason}
              onChange={(e) => setDisputeReason(e.target.value)}
              className="w-full rounded-md border border-[#2A2A35] bg-[#09090B] px-3 py-2 text-white"
            />
          </div>
          <div>
            <label className="block text-zinc-400 mb-1">Supporting Evidence Link</label>
            <input
              value={disputeEvidence}
              onChange={(e) => setDisputeEvidence(e.target.value)}
              placeholder="GitHub commit, lab log, photo link..."
              className="w-full rounded-md border border-[#2A2A35] bg-[#09090B] px-3 py-2 text-white"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setDisputeOpen(false)}
              className="rounded-md border border-[#2A2A35] px-4 py-2 text-zinc-400"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-md bg-white hover:bg-zinc-200 px-3.5 py-2 font-medium text-black"
            >
              Submit Dispute
            </button>
          </div>
        </form>
      </Modal>

      {/* Resolve Dispute Modal */}
      <Modal
        open={Boolean(resolvingDisputeId)}
        onClose={() => setResolvingDisputeId(null)}
        title="Resolve Credit Dispute"
      >
        {resolvingDisputeId && (
          <div className="space-y-4 text-xs">
            <div>
              <label className="block text-zinc-400 mb-1">
                Credit Restoration Amount (if approving, SC)
              </label>
              <input
                type="number"
                min={0}
                value={restoreAmount}
                onChange={(e) => setRestoreAmount(Number(e.target.value))}
                className="w-full rounded-md border border-[#2A2A35] bg-[#09090B] px-3 py-2 font-mono text-white"
              />
            </div>
            <div>
              <label className="block text-zinc-400 mb-1">Resolution Notes *</label>
              <textarea
                rows={3}
                value={resolveNotes}
                onChange={(e) => setResolveNotes(e.target.value)}
                placeholder="Document findings from evidence verification..."
                className="w-full rounded-md border border-[#2A2A35] bg-[#09090B] px-3 py-2 text-white"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  resolveDispute(
                    resolvingDisputeId,
                    "resolved_rejected",
                    resolveNotes || "Reviewed evidence; original transaction stands."
                  );
                  toast.info("Dispute closed without adjustment.");
                  setResolvingDisputeId(null);
                }}
                className="rounded-md border border-red-500/40 bg-red-500/15 px-4 py-2 font-semibold text-red-200"
              >
                Reject Dispute
              </button>
              <button
                type="button"
                onClick={() => {
                  resolveDispute(
                    resolvingDisputeId,
                    "resolved_approved",
                    resolveNotes || "Dispute verified and credits restored.",
                    restoreAmount
                  );
                  toast.success("Dispute approved and ledger updated.");
                  setResolvingDisputeId(null);
                }}
                className="rounded-md bg-emerald-600 px-4 py-2 font-semibold text-white"
              >
                Approve & Restore +{restoreAmount} SC
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

export default function CreditsPage() {
  return (
    <AppShell>
      <CreditsLedgerView />
    </AppShell>
  );
}



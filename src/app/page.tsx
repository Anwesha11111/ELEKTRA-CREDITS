"use client";

import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  Award,
  CheckCircle2,
  Clock,
  Coins,
  FolderKanban,
  Users,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AppShell } from "@/components/layout/AppShell";
import {
  StatusBadge,
  taskPriorityTone,
  taskStatusTone,
} from "@/components/ui/StatusBadge";
import { useElektraStore } from "@/store/useElektraStore";
import { computeLeaderboard, computeMemberBalance } from "@/lib/ledger";
import { hasPermission, isAdminRole } from "@/lib/rbac";
import { formatDate, formatDateTime, isSameMonth } from "@/lib/utils";
import { toast } from "sonner";

function DashboardContent() {
  const {
    currentMemberId,
    activeViewMode,
    members,
    verticals,
    projects,
    tasks,
    transactions,
    disputes,
    achievements,
    memberAchievements,
    announcements,
    settings,
    permissionOverrides,
    reviewPendingTransaction,
  } = useElektraStore();

  const currentMember = members.find((m) => m.id === currentMemberId);
  if (!currentMember) return null;

  const showAdminDashboard = isAdminRole(currentMember) && activeViewMode === "admin";
  const myBalance = computeMemberBalance(currentMember.id, transactions);
  const leaderboard = computeLeaderboard(members, transactions, { mode: "overall" });
  const myRank = leaderboard.find((e) => e.member.id === currentMember.id)?.rank ?? "—";
  const myVertical = verticals.find((v) => v.id === currentMember.primary_vertical_id);

  const now = new Date();
  const chartData = Array.from({ length: 6 }).map((_, idx) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (5 - idx), 1);
    const label = d.toLocaleDateString("en-IN", { month: "short" });
    const monthTotal = transactions
      .filter((t) => {
        if (t.status !== "approved") return false;
        if (!showAdminDashboard && t.member_id !== currentMember.id) return false;
        const td = new Date(t.created_at);
        return td.getFullYear() === d.getFullYear() && td.getMonth() === d.getMonth();
      })
      .reduce((sum, t) => sum + t.amount, 0);
    return { month: label, credits: monthTotal };
  });

  if (showAdminDashboard) {
    const activeMembers = members.filter((m) => m.status === "active");
    const thresholdMs = settings.inactivityDaysThreshold * 24 * 60 * 60 * 1000;
    const inactiveCheck = members.filter(
      (m) =>
        m.status === "inactive" ||
        (m.status === "active" &&
          now.getTime() - new Date(m.last_active_at).getTime() > thresholdMs)
    );
    const totalApprovedCredits = transactions
      .filter((t) => t.status === "approved")
      .reduce((s, t) => s + t.amount, 0);
    const monthlyCredits = transactions
      .filter((t) => t.status === "approved" && isSameMonth(t.created_at, now))
      .reduce((s, t) => s + t.amount, 0);

    const completedTasks = tasks.filter((t) => t.status === "approved");
    const pendingTasks = tasks.filter((t) =>
      ["not_started", "in_progress", "submitted", "revision_required"].includes(t.status)
    );
    const overdueTasks = pendingTasks.filter(
      (t) => t.deadline && new Date(t.deadline) < now
    );
    const activeProjects = projects.filter((p) => p.status === "active");
    const pendingApprovals = transactions.filter((t) => t.status === "pending_approval");
    const openDisputes = disputes.filter((d) => d.status === "open" || d.status === "under_review");
    const reviewQueue = tasks.filter((t) => t.status === "submitted");

    return (
      <div className="space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-[#1E1E26] pb-4">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-white">
              Admin Overview
            </h1>
            <p className="text-xs text-zinc-400 mt-0.5">
              Club-wide contribution ledger, task pipeline, and approvals.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {hasPermission(currentMember, "credits.award", permissionOverrides) && (
              <Link
                href="/credits"
                className="inline-flex items-center gap-1.5 rounded-md bg-white hover:bg-zinc-200 px-3.5 py-2 text-xs font-medium text-black transition"
              >
                Award Credits
              </Link>
            )}
            {hasPermission(currentMember, "tasks.manage", permissionOverrides) && (
              <Link
                href="/tasks"
                className="inline-flex items-center gap-1.5 rounded-md border border-[#2A2A35] bg-[#111115] hover:bg-[#18181E] px-3.5 py-2 text-xs font-medium text-zinc-200 transition"
              >
                Assign Task
              </Link>
            )}
          </div>
        </div>

        {/* KPI Strip */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          <div className="elektra-glass rounded-lg p-4">
            <div className="flex items-center justify-between text-xs text-zinc-400">
              <span>Members</span>
              <Users className="h-3.5 w-3.5 text-zinc-500" />
            </div>
            <p className="mt-2 text-2xl font-semibold text-white tabular-nums">{members.length}</p>
            <div className="mt-2 flex items-center gap-1.5">
              <StatusBadge label={`${activeMembers.length} active`} tone="green" />
              <StatusBadge label={`${inactiveCheck.length} idle`} tone="amber" />
            </div>
          </div>

          <div className="elektra-glass rounded-lg p-4">
            <div className="flex items-center justify-between text-xs text-zinc-400">
              <span>Net Approved SC</span>
              <Coins className="h-3.5 w-3.5 text-zinc-500" />
            </div>
            <p className="mt-2 text-2xl font-semibold text-white tabular-nums">
              {totalApprovedCredits} <span className="text-xs font-normal text-zinc-400">SC</span>
            </p>
            <p className="mt-2 text-[11px] text-emerald-400 tabular-nums">
              +{monthlyCredits} SC this month
            </p>
          </div>

          <div className="elektra-glass rounded-lg p-4">
            <div className="flex items-center justify-between text-xs text-zinc-400">
              <span>Tasks Completed</span>
              <CheckCircle2 className="h-3.5 w-3.5 text-zinc-500" />
            </div>
            <p className="mt-2 text-2xl font-semibold text-white tabular-nums">
              {completedTasks.length}
              <span className="text-sm font-normal text-zinc-500"> / {tasks.length}</span>
            </p>
            <p className="mt-2 text-[11px] text-zinc-400">{pendingTasks.length} in pipeline</p>
          </div>

          <div className="elektra-glass rounded-lg p-4">
            <div className="flex items-center justify-between text-xs text-zinc-400">
              <span>Overdue Tasks</span>
              <AlertTriangle className="h-3.5 w-3.5 text-zinc-500" />
            </div>
            <p className="mt-2 text-2xl font-semibold text-white tabular-nums">
              {overdueTasks.length}
            </p>
            <div className="mt-2">
              <StatusBadge
                label={overdueTasks.length > 0 ? "Action required" : "On schedule"}
                tone={overdueTasks.length > 0 ? "red" : "green"}
              />
            </div>
          </div>

          <div className="elektra-glass rounded-lg p-4 col-span-2 lg:col-span-1">
            <div className="flex items-center justify-between text-xs text-zinc-400">
              <span>Active Projects</span>
              <FolderKanban className="h-3.5 w-3.5 text-zinc-500" />
            </div>
            <p className="mt-2 text-2xl font-semibold text-white tabular-nums">
              {activeProjects.length}
            </p>
            <p className="mt-2 text-[11px] text-zinc-400">Across {verticals.length} verticals</p>
          </div>
        </div>

        {/* Chart + Action Queue */}
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="elektra-glass rounded-lg p-5 lg:col-span-2">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-sm font-semibold text-white">
                  Monthly Skill Credits Issued
                </h2>
                <p className="text-xs text-zinc-400">Last 6 months across all verticals</p>
              </div>
              <Link
                href="/analytics"
                className="inline-flex items-center gap-1 text-xs text-zinc-300 hover:text-white"
              >
                Analytics <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="elektraPurpleGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#7C3AED" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#7C3AED" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1E1E26" />
                  <XAxis dataKey="month" stroke="#71717A" fontSize={11} tickLine={false} />
                  <YAxis stroke="#71717A" fontSize={11} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#111115",
                      border: "1px solid #2A2A35",
                      borderRadius: "6px",
                      fontSize: "12px",
                      color: "#fff",
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="credits"
                    stroke="#7C3AED"
                    strokeWidth={2}
                    fill="url(#elektraPurpleGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="elektra-glass rounded-lg p-5 space-y-3">
            <h2 className="text-sm font-semibold text-white">Review Queue</h2>

            <Link
              href="/tasks"
              className="flex items-center justify-between rounded-md border border-[#22222A] bg-[#0B0B0F] p-3 hover:border-[#353542] transition"
            >
              <div>
                <p className="text-xs font-medium text-white">Task Submissions</p>
                <p className="text-[11px] text-zinc-500">Awaiting reviewer sign-off</p>
              </div>
              <StatusBadge
                label={`${reviewQueue.length} pending`}
                tone={reviewQueue.length > 0 ? "amber" : "green"}
              />
            </Link>

            <Link
              href="/credits"
              className="flex items-center justify-between rounded-md border border-[#22222A] bg-[#0B0B0F] p-3 hover:border-[#353542] transition"
            >
              <div>
                <p className="text-xs font-medium text-white">Credit Disputes</p>
                <p className="text-[11px] text-zinc-500">Ledger correction requests</p>
              </div>
              <StatusBadge
                label={`${openDisputes.length} open`}
                tone={openDisputes.length > 0 ? "red" : "green"}
              />
            </Link>

            <div className="rounded-md border border-[#22222A] bg-[#0B0B0F] p-3">
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs font-medium text-white">Pending Founder Approvals</p>
                <span className="font-mono text-xs text-zinc-400">{pendingApprovals.length}</span>
              </div>
              {pendingApprovals.length === 0 ? (
                <p className="text-[11px] text-zinc-500">No items awaiting sign-off.</p>
              ) : (
                <div className="space-y-2">
                  {pendingApprovals.slice(0, 3).map((tx) => {
                    const target = members.find((m) => m.id === tx.member_id);
                    return (
                      <div
                        key={tx.id}
                        className="rounded border border-[#22222A] bg-[#14141A] p-2 text-[11px] space-y-1.5"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-medium text-white">
                            {target?.full_name} (+{tx.amount} SC)
                          </span>
                        </div>
                        <p className="text-zinc-400 line-clamp-1">{tx.reason}</p>
                        {hasPermission(currentMember, "credits.approve", permissionOverrides) && (
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                const res = reviewPendingTransaction(tx.id, "approved");
                                if (res.ok) toast.success("Approved.");
                              }}
                              className="rounded bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 text-[10px] font-medium text-emerald-400 hover:bg-emerald-500/25"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const res = reviewPendingTransaction(tx.id, "rejected");
                                if (res.ok) toast.info("Rejected.");
                              }}
                              className="rounded bg-red-500/15 border border-red-500/30 px-2 py-0.5 text-[10px] font-medium text-red-400 hover:bg-red-500/25"
                            >
                              Reject
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Support Check-ins */}
        <div className="elektra-glass rounded-lg p-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-3">
            <div>
              <h2 className="text-sm font-semibold text-white">
                Member Activity Check-in ({settings.inactivityDaysThreshold}+ days idle)
              </h2>
              <p className="text-xs text-zinc-400">
                Advisory flag for coordinator outreach — never auto-penalized.
              </p>
            </div>
            <Link href="/members" className="text-xs text-zinc-300 hover:text-white">
              Directory →
            </Link>
          </div>
          {inactiveCheck.length === 0 ? (
            <p className="text-xs text-emerald-400">
              All active members have activity within {settings.inactivityDaysThreshold} days.
            </p>
          ) : (
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {inactiveCheck.map((m) => {
                const vert = verticals.find((v) => v.id === m.primary_vertical_id);
                return (
                  <div
                    key={m.id}
                    className="flex items-center justify-between rounded-md border border-[#22222A] bg-[#0B0B0F] px-3 py-2.5"
                  >
                    <div>
                      <p className="text-xs font-medium text-white">{m.full_name}</p>
                      <p className="text-[11px] text-zinc-500">
                        {vert?.name} · {formatDate(m.last_active_at)}
                      </p>
                    </div>
                    <StatusBadge label={m.status} tone="amber" />
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }

  // MEMBER PERSONAL VIEW
  const myTasks = tasks.filter((t) => t.assignee_ids.includes(currentMember.id));
  const myCompletedCount = myTasks.filter((t) => t.status === "approved").length;
  const myPendingTasks = myTasks.filter((t) =>
    ["not_started", "in_progress", "submitted", "revision_required"].includes(t.status)
  );
  const myRecentTx = transactions
    .filter((t) => t.member_id === currentMember.id)
    .slice(0, 5);
  const myBadges = memberAchievements.filter((ma) => ma.member_id === currentMember.id);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-[#1E1E26] pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
            <span>{myVertical?.name ?? "Team Elektra"}</span>
            <span>·</span>
            <span>{currentMember.designation}</span>
            <span>·</span>
            <span className="font-mono">{currentMember.member_code}</span>
          </div>
          <h1 className="text-xl font-semibold tracking-tight text-white mt-1">
            {currentMember.full_name}
          </h1>
        </div>
        <div className="flex items-center gap-2.5">
          <Link
            href="/leaderboard"
            className="rounded-md border border-[#262630] bg-[#111115] px-3.5 py-2 text-right hover:border-[#353542] transition"
          >
            <p className="text-[10px] uppercase tracking-wider text-zinc-400">Overall Rank</p>
            <p className="text-base font-semibold text-white tabular-nums">#{myRank}</p>
          </Link>
          <Link
            href="/credits"
            className="rounded-md bg-white hover:bg-zinc-200 px-4 py-2 text-right transition"
          >
            <p className="text-[10px] uppercase tracking-wider text-zinc-600">Total Balance</p>
            <p className="text-base font-semibold text-black tabular-nums">
              {myBalance.totalCredits} SC
            </p>
          </Link>
        </div>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="elektra-glass rounded-lg p-4">
          <p className="text-xs text-zinc-400">Monthly Credits</p>
          <p className="mt-1.5 text-2xl font-semibold text-white tabular-nums">
            +{myBalance.monthlyCredits} SC
          </p>
          <p className="mt-1 text-[11px] text-zinc-500">
            Quarter: {myBalance.quarterlyCredits} SC
          </p>
        </div>

        <div className="elektra-glass rounded-lg p-4">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Completed Tasks</span>
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
          </div>
          <p className="mt-1.5 text-2xl font-semibold text-white tabular-nums">
            {myCompletedCount}
          </p>
          <p className="mt-1 text-[11px] text-zinc-500">Approved submissions</p>
        </div>

        <div className="elektra-glass rounded-lg p-4">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Pending Tasks</span>
            <Clock className="h-3.5 w-3.5 text-amber-400" />
          </div>
          <p className="mt-1.5 text-2xl font-semibold text-white tabular-nums">
            {myPendingTasks.length}
          </p>
          <p className="mt-1 text-[11px] text-zinc-500">Active assignments</p>
        </div>

        <div className="elektra-glass rounded-lg p-4">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Badges</span>
            <Award className="h-3.5 w-3.5 text-purple-400" />
          </div>
          <p className="mt-1.5 text-2xl font-semibold text-white tabular-nums">
            {myBadges.length}
            <span className="text-sm font-normal text-zinc-500"> / {achievements.length}</span>
          </p>
          <Link href="/profile" className="mt-1 inline-block text-[11px] text-zinc-400 hover:text-white">
            View profile →
          </Link>
        </div>
      </div>

      {/* Progress Chart + Notices */}
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="elektra-glass rounded-lg p-5 lg:col-span-2">
          <h2 className="text-sm font-semibold text-white mb-0.5">Contribution Trend</h2>
          <p className="text-xs text-zinc-400 mb-4">Skill Credits earned over the last 6 months</p>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData}>
                <defs>
                  <linearGradient id="memberGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#7C3AED" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#7C3AED" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E1E26" />
                <XAxis dataKey="month" stroke="#71717A" fontSize={11} tickLine={false} />
                <YAxis stroke="#71717A" fontSize={11} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#111115",
                    border: "1px solid #2A2A35",
                    borderRadius: "6px",
                    fontSize: "12px",
                    color: "#fff",
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="credits"
                  stroke="#7C3AED"
                  strokeWidth={2}
                  fill="url(#memberGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="elektra-glass rounded-lg p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">Announcements</h2>
            <Link href="/announcements" className="text-xs text-zinc-400 hover:text-white">
              All
            </Link>
          </div>
          {announcements.slice(0, 3).map((a) => (
            <div
              key={a.id}
              className="rounded-md border border-[#22222A] bg-[#0B0B0F] p-3 space-y-1"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-white line-clamp-1">{a.title}</p>
                <StatusBadge
                  label={a.priority}
                  tone={a.priority === "high" || a.priority === "urgent" ? "red" : "neutral"}
                />
              </div>
              <p className="text-[11px] text-zinc-400 line-clamp-2">{a.description}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Deadlines & Recent Ledger */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="elektra-glass rounded-lg p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-white">Assigned Tasks</h2>
            <Link href="/tasks" className="text-xs text-zinc-400 hover:text-white">
              View all →
            </Link>
          </div>
          {myPendingTasks.length === 0 ? (
            <p className="text-xs text-zinc-500 py-6 text-center">No pending tasks.</p>
          ) : (
            <div className="space-y-2">
              {myPendingTasks.map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between rounded-md border border-[#22222A] bg-[#0B0B0F] px-3 py-2.5"
                >
                  <div className="min-w-0 pr-3">
                    <p className="text-xs font-medium text-white truncate">{t.title}</p>
                    <p className="text-[11px] text-zinc-500">
                      Due {formatDate(t.deadline)} · {t.suggested_credits} SC
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <StatusBadge label={t.priority} tone={taskPriorityTone(t.priority)} />
                    <StatusBadge
                      label={t.status.replace("_", " ")}
                      tone={taskStatusTone(t.status)}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="elektra-glass rounded-lg p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-white">Recent Ledger Activity</h2>
            <Link href="/credits" className="text-xs text-zinc-400 hover:text-white">
              Ledger →
            </Link>
          </div>
          {myRecentTx.length === 0 ? (
            <p className="text-xs text-zinc-500 py-6 text-center">No transactions recorded.</p>
          ) : (
            <div className="space-y-2">
              {myRecentTx.map((tx) => (
                <div
                  key={tx.id}
                  className="flex items-center justify-between rounded-md border border-[#22222A] bg-[#0B0B0F] px-3 py-2.5"
                >
                  <div className="min-w-0 pr-3">
                    <p className="text-xs font-medium text-white truncate">{tx.reason}</p>
                    <p className="text-[11px] text-zinc-500">
                      {formatDateTime(tx.created_at)}
                    </p>
                  </div>
                  <span
                    className={`font-mono text-xs font-semibold tabular-nums whitespace-nowrap ${
                      tx.amount >= 0 ? "text-emerald-400" : "text-red-400"
                    }`}
                  >
                    {tx.amount >= 0 ? `+${tx.amount}` : tx.amount} SC
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function HomePage() {
  return (
    <AppShell>
      <DashboardContent />
    </AppShell>
  );
}

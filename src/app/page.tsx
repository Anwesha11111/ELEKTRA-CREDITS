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
import { AdminOverview } from "@/components/overview/AdminOverview";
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
    return <AdminOverview />;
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
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-ek-line pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-ek-muted">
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
            className="rounded-md border border-ek-line bg-white/[0.05] px-3.5 py-2 text-right hover:border-ek-line-strong transition"
          >
            <p className="text-[10px] uppercase tracking-wider text-ek-muted">Overall Rank</p>
            <p className="text-base font-semibold text-white tabular-nums">#{myRank}</p>
          </Link>
          <Link
            href="/credits"
            className="ek-btn px-4 py-2 text-right transition"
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
          <p className="text-xs text-ek-muted">Monthly Credits</p>
          <p className="mt-1.5 text-2xl font-semibold text-white tabular-nums">
            +{myBalance.monthlyCredits} SC
          </p>
          <p className="mt-1 text-[11px] text-ek-dim">
            Quarter: {myBalance.quarterlyCredits} SC
          </p>
        </div>

        <div className="elektra-glass rounded-lg p-4">
          <div className="flex items-center justify-between text-xs text-ek-muted">
            <span>Completed Tasks</span>
            <CheckCircle2 className="h-3.5 w-3.5 text-ek-lime" />
          </div>
          <p className="mt-1.5 text-2xl font-semibold text-white tabular-nums">
            {myCompletedCount}
          </p>
          <p className="mt-1 text-[11px] text-ek-dim">Approved submissions</p>
        </div>

        <div className="elektra-glass rounded-lg p-4">
          <div className="flex items-center justify-between text-xs text-ek-muted">
            <span>Pending Tasks</span>
            <Clock className="h-3.5 w-3.5 text-amber-400" />
          </div>
          <p className="mt-1.5 text-2xl font-semibold text-white tabular-nums">
            {myPendingTasks.length}
          </p>
          <p className="mt-1 text-[11px] text-ek-dim">Active assignments</p>
        </div>

        <div className="elektra-glass rounded-lg p-4">
          <div className="flex items-center justify-between text-xs text-ek-muted">
            <span>Badges</span>
            <Award className="h-3.5 w-3.5 text-ek-violet-light" />
          </div>
          <p className="mt-1.5 text-2xl font-semibold text-white tabular-nums">
            {myBadges.length}
            <span className="text-sm font-normal text-ek-dim"> / {achievements.length}</span>
          </p>
          <Link href="/profile" className="mt-1 inline-block text-[11px] text-ek-muted hover:text-white">
            View profile →
          </Link>
        </div>
      </div>

      {/* Progress Chart + Notices */}
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="elektra-glass rounded-lg p-5 lg:col-span-2">
          <h2 className="text-sm font-semibold text-white mb-0.5">Contribution Trend</h2>
          <p className="text-xs text-ek-muted mb-4">Skill Credits earned over the last 6 months</p>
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
      </div>

      {/* Recent Ledger */}
      <div className="grid gap-4">

        <div className="elektra-glass rounded-lg p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-white">Recent Ledger Activity</h2>
            <Link href="/credits" className="text-xs text-ek-muted hover:text-white">
              Ledger →
            </Link>
          </div>
          {myRecentTx.length === 0 ? (
            <p className="text-xs text-ek-dim py-6 text-center">No transactions recorded.</p>
          ) : (
            <div className="space-y-2">
              {myRecentTx.map((tx) => (
                <div
                  key={tx.id}
                  className="flex items-center justify-between rounded-md border border-ek-line bg-transparent px-3 py-2.5"
                >
                  <div className="min-w-0 pr-3">
                    <p className="text-xs font-medium text-white truncate">{tx.reason}</p>
                    <p className="text-[11px] text-ek-dim">
                      {formatDateTime(tx.created_at)}
                    </p>
                  </div>
                  <span
                    className={`font-mono text-xs font-semibold tabular-nums whitespace-nowrap ${
                      tx.amount >= 0 ? "text-ek-lime" : "text-red-400"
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

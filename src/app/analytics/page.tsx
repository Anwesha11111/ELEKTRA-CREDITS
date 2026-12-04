"use client";

import { useState } from "react";
import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { BarChart3, Download, FileSpreadsheet, FileText, Info } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AppShell } from "@/components/layout/AppShell";
import { RoleGuard } from "@/components/auth/RoleGuard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useElektraStore } from "@/store/useElektraStore";
import { computeLeaderboard, computeMemberBalance } from "@/lib/ledger";
import { getRoleLabel, hasPermission } from "@/lib/rbac";
import { formatDate } from "@/lib/utils";
import { toast } from "sonner";

type ReportKey =
  | "complete_members"
  | "vertical_members"
  | "overall_credits"
  | "monthly_credits"
  | "individual_contrib"
  | "project_contrib"
  | "task_completion"
  | "inactive_members"
  | "admin_allocation"
  | "historical_leaderboard";

const REPORT_CATALOG: { key: ReportKey; title: string; desc: string }[] = [
  { key: "complete_members", title: "1. Complete Member List", desc: "All registered members, designations, and statuses." },
  { key: "vertical_members", title: "2. Vertical-wise Member List", desc: "Grouped roster by specialist vertical." },
  { key: "overall_credits", title: "3. Overall Credit Report", desc: "Lifetime approved Skill Credits per member." },
  { key: "monthly_credits", title: "4. Monthly Credit Report", desc: "Current month approved Skill Credit ledger totals." },
  { key: "individual_contrib", title: "5. Individual Contribution Report", desc: "Detailed credit transactions per member." },
  { key: "project_contrib", title: "6. Project Contribution Report", desc: "Tasks & credits aggregated by project." },
  { key: "task_completion", title: "7. Task Completion Report", desc: "Task lifecycle statuses, deadlines, and reviewers." },
  { key: "inactive_members", title: "8. Inactive-Member Support Report", desc: "Members flagged for mentorship check-in." },
  { key: "admin_allocation", title: "9. Administrative Credit Allocation", desc: "Credits issued broken down by administrator." },
  { key: "historical_leaderboard", title: "10. Historical Leaderboard Report", desc: "Ranked member standings and deltas." },
];

function AnalyticsView() {
  const {
    currentMemberId,
    members,
    verticals,
    projects,
    tasks,
    transactions,
    settings,
    permissionOverrides,
  } = useElektraStore();

  const currentMember = members.find((m) => m.id === currentMemberId) ?? null;
  const canViewPII = hasPermission(currentMember, "members.view_sensitive", permissionOverrides);
  const canExport = hasPermission(currentMember, "reports.export", permissionOverrides);

  const [selectedVertical, setSelectedVertical] = useState(verticals[0]?.id ?? "");

  // Vertical-wise credits chart
  const verticalChart = verticals.map((v) => {
    const total = transactions
      .filter((t) => t.status === "approved" && t.vertical_id === v.id)
      .reduce((s, t) => s + t.amount, 0);
    return { name: v.name.split(" ")[0], fullName: v.name, credits: total };
  });

  // Task completion distribution
  const taskStatusCounts = [
    { name: "Approved", value: tasks.filter((t) => t.status === "approved").length, color: "#10B981" },
    { name: "In Progress", value: tasks.filter((t) => t.status === "in_progress").length, color: "#F59E0B" },
    { name: "Submitted", value: tasks.filter((t) => t.status === "submitted").length, color: "#8B5CF6" },
    { name: "Not Started", value: tasks.filter((t) => t.status === "not_started").length, color: "#64748B" },
    { name: "Revision / Cancelled", value: tasks.filter((t) => t.status === "revision_required" || t.status === "cancelled").length, color: "#EF4444" },
  ].filter((x) => x.value > 0);

  // Admin allocation breakdown
  const adminAllocation = members
    .filter((m) => m.role_level <= 3)
    .map((admin) => {
      const issued = transactions
        .filter((t) => t.awarded_by === admin.id && t.status === "approved")
        .reduce((s, t) => s + t.amount, 0);
      const count = transactions.filter((t) => t.awarded_by === admin.id).length;
      return { name: admin.full_name, issued, count };
    });

  // Separate Low Credit Volume vs Actual Inactivity (PRD Module 11 fairness rule)
  const now = new Date();
  const thresholdMs = settings.inactivityDaysThreshold * 24 * 60 * 60 * 1000;
  const lowCreditButActive = members.filter((m) => {
    const bal = computeMemberBalance(m.id, transactions);
    const recentlyActive = now.getTime() - new Date(m.last_active_at).getTime() <= thresholdMs;
    return m.status === "active" && recentlyActive && bal.totalCredits < 40;
  });
  const trulyInactive = members.filter(
    (m) =>
      m.status === "inactive" ||
      now.getTime() - new Date(m.last_active_at).getTime() > thresholdMs
  );

  function buildReportRows(key: ReportKey): Record<string, string | number>[] {
    const pii = (m: (typeof members)[0]): Record<string, string> =>
      canViewPII ? { USN: m.usn ?? "", Email: m.email, Phone: m.phone ?? "" } : {};

    switch (key) {
      case "complete_members":
        return members.map((m) => ({
          "Member ID": m.member_code,
          Name: m.full_name,
          ...pii(m),
          Vertical: verticals.find((v) => v.id === m.primary_vertical_id)?.name ?? "",
          Designation: m.designation,
          Role: getRoleLabel(m.role_slug),
          Status: m.status,
          "Total SC": computeMemberBalance(m.id, transactions).totalCredits,
        }));
      case "vertical_members":
        return members
          .filter((m) => m.primary_vertical_id === selectedVertical)
          .map((m) => ({
            "Member ID": m.member_code,
            Name: m.full_name,
            ...pii(m),
            Designation: m.designation,
            Status: m.status,
            "Total SC": computeMemberBalance(m.id, transactions).totalCredits,
          }));
      case "overall_credits":
        return members.map((m) => {
          const b = computeMemberBalance(m.id, transactions);
          return {
            "Member ID": m.member_code,
            Name: m.full_name,
            Vertical: verticals.find((v) => v.id === m.primary_vertical_id)?.name ?? "",
            "Total SC": b.totalCredits,
            "Approved Records": b.approvedTxCount,
          };
        });
      case "monthly_credits":
        return members.map((m) => {
          const b = computeMemberBalance(m.id, transactions);
          return {
            "Member ID": m.member_code,
            Name: m.full_name,
            "Monthly SC": b.monthlyCredits,
            "Quarterly SC": b.quarterlyCredits,
            "Total SC": b.totalCredits,
          };
        });
      case "individual_contrib":
        return transactions.map((t) => ({
          TxID: t.id,
          Date: formatDate(t.created_at),
          Member: members.find((m) => m.id === t.member_id)?.full_name ?? "",
          Type: t.tx_type,
          Amount: t.amount,
          Status: t.status,
          Reason: t.reason,
          "Awarded By": members.find((m) => m.id === t.awarded_by)?.full_name ?? "",
        }));
      case "project_contrib":
        return projects.map((p) => ({
          Project: p.name,
          Status: p.status,
          Contributors: p.member_ids.length,
          Tasks: tasks.filter((t) => t.project_id === p.id).length,
          "Total SC": transactions
            .filter((tx) => tx.project_id === p.id && tx.status === "approved")
            .reduce((s, tx) => s + tx.amount, 0),
        }));
      case "task_completion":
        return tasks.map((t) => ({
          Task: t.title,
          Vertical: verticals.find((v) => v.id === t.vertical_id)?.name ?? "",
          Status: t.status,
          Priority: t.priority,
          Deadline: t.deadline,
          "Suggested SC": t.suggested_credits,
        }));
      case "inactive_members":
        return trulyInactive.map((m) => ({
          "Member ID": m.member_code,
          Name: m.full_name,
          Vertical: verticals.find((v) => v.id === m.primary_vertical_id)?.name ?? "",
          Status: m.status,
          "Last Active": formatDate(m.last_active_at),
          "Total SC": computeMemberBalance(m.id, transactions).totalCredits,
        }));
      case "admin_allocation":
        return adminAllocation.map((a) => ({
          Administrator: a.name,
          "Transactions Issued": a.count,
          "Net SC Issued": a.issued,
        }));
      case "historical_leaderboard":
        return computeLeaderboard(members, transactions, { mode: "overall" }).map((e) => ({
          Rank: e.rank,
          Member: e.member.full_name,
          Vertical: verticals.find((v) => v.id === e.member.primary_vertical_id)?.name ?? "",
          "Total SC": e.totalCredits,
          "Monthly SC": e.monthlyCredits,
          "Rank Movement": e.rankDelta,
        }));
    }
  }

  const exportReport = (key: ReportKey, title: string, format: "csv" | "xlsx" | "pdf") => {
    if (!canExport) {
      toast.error("Permission denied: reports.export required.");
      return;
    }
    const rows = buildReportRows(key);
    const filename = `elektra-${key}`;

    if (format === "csv" || format === "xlsx") {
      const ws = XLSX.utils.json_to_sheet(rows);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Report");
      XLSX.writeFile(wb, `${filename}.${format}`);
      toast.success(`Exported ${title} as .${format.toUpperCase()}`);
      return;
    }

    const doc = new jsPDF({ orientation: "landscape" });
    doc.setFontSize(14);
    doc.text(`ELEKTRA CREDITS — ${title}`, 14, 16);
    doc.setFontSize(9);
    doc.text(`Generated ${new Date().toLocaleString("en-IN")} · Team Elektra, RVCE`, 14, 22);

    const headers = rows[0] ? Object.keys(rows[0]) : ["Info"];
    const body = rows.length ? rows.map((r) => headers.map((h) => String(r[h] ?? ""))) : [["No records"]];
    autoTable(doc, {
      startY: 28,
      head: [headers],
      body,
      styles: { fontSize: 8 },
      headStyles: { fillColor: [109, 40, 217] },
    });
    doc.save(`${filename}.pdf`);
    toast.success(`Exported ${title} as PDF`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-medium tracking-[-0.02em] text-white flex items-center gap-2">
            <BarChart3 className="h-6 w-6 text-ek-violet-light" />
            Founder Analytics & Report Exports
          </h1>
          <p className="text-sm text-ek-muted">
            Vertical performance, admin credit distribution, activity fairness insights, and 10 exportable reports.
          </p>
        </div>
        <StatusBadge
          label={canViewPII ? "Sensitive PII Permitted" : "PII Masked in Exports"}
          tone={canViewPII ? "green" : "amber"}
        />
      </div>

      {/* Charts Grid */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="elektra-glass rounded-lg p-5 lg:col-span-2">
          <h2 className="text-sm font-semibold text-white mb-1">
            Vertical-wise Skill Credits Distribution
          </h2>
          <p className="text-xs text-ek-muted mb-4">
            Total approved Skill Credits accumulated across each specialist vertical
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={verticalChart}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E1E26" />
                <XAxis dataKey="name" stroke="#71717A" fontSize={11} tickLine={false} />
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
                <Bar dataKey="credits" fill="#7C3AED" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="elektra-glass rounded-lg p-5">
          <h2 className="text-sm font-semibold text-white mb-1">
            Task Completion Pipeline
          </h2>
          <p className="text-xs text-ek-muted mb-2">Breakdown across all active tasks</p>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={taskStatusCounts}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={45}
                  outerRadius={75}
                  paddingAngle={4}
                >
                  {taskStatusCounts.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#111115",
                    border: "1px solid #2A2A35",
                    borderRadius: "6px",
                    fontSize: "12px",
                    color: "#fff",
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Fairness Insight: Low Credit Volume vs Actual Inactivity */}
      <div className="elektra-glass rounded-lg p-5 space-y-3">
        <div className="flex items-start gap-2.5">
          <Info className="h-5 w-5 text-ek-violet-light flex-shrink-0 mt-0.5" />
          <div>
            <h2 className="text-sm font-semibold text-white">
              Fairness Insight: Separating Deep Work from Inactivity
            </h2>
            <p className="text-xs text-ek-muted">
              A student tackling difficult hardware/research tasks may have fewer credits than someone completing many small tasks.
            </p>
          </div>
        </div>
        <div className="grid gap-4 md:grid-cols-2 pt-2">
          <div className="rounded-md border border-emerald-500/25 bg-emerald-500/5 p-4 space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-white">
                Active · Lower Credit Volume ({lowCreditButActive.length})
              </p>
              <StatusBadge label="Active Contributor" tone="green" />
            </div>
            <p className="text-[11px] text-ek-muted">
              Recently active in tasks/projects; may be working on long-cycle R&D deliverables.
            </p>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {lowCreditButActive.map((m) => (
                <span key={m.id} className="rounded-lg bg-transparent px-2.5 py-1 text-[11px] text-white">
                  {m.full_name} ({computeMemberBalance(m.id, transactions).totalCredits} SC)
                </span>
              ))}
            </div>
          </div>

          <div className="rounded-md border border-amber-500/25 bg-amber-500/5 p-4 space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-white">
                No Activity ≥ {settings.inactivityDaysThreshold} Days ({trulyInactive.length})
              </p>
              <StatusBadge label="Mentor Check-in" tone="amber" />
            </div>
            <p className="text-[11px] text-ek-muted">
              Recommended for coordinator check-in — never auto-penalised.
            </p>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {trulyInactive.map((m) => (
                <span key={m.id} className="rounded-lg bg-transparent px-2.5 py-1 text-[11px] text-amber-200">
                  {m.full_name} (last {formatDate(m.last_active_at)})
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 10 Exportable Reports */}
      <div className="elektra-glass rounded-lg p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-white">
              Report Generation & Data Export
            </h2>
            <p className="text-xs text-ek-muted">
              Export any of the 10 standard Team Elektra reports as CSV, Excel (XLSX), or PDF.
            </p>
          </div>
          <select
            value={selectedVertical}
            onChange={(e) => setSelectedVertical(e.target.value)}
            className="rounded-md border border-ek-line bg-transparent px-3 py-2 text-xs text-white"
          >
            {verticals.map((v) => (
              <option key={v.id} value={v.id}>
                Vertical Filter: {v.name}
              </option>
            ))}
          </select>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          {REPORT_CATALOG.map((rep) => (
            <div
              key={rep.key}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-md border border-ek-line bg-transparent p-3.5"
            >
              <div>
                <p className="text-xs font-semibold text-white">{rep.title}</p>
                <p className="text-[11px] text-ek-muted">{rep.desc}</p>
              </div>
              <div className="flex items-center gap-1.5 flex-shrink-0">
                <button
                  type="button"
                  onClick={() => exportReport(rep.key, rep.title, "csv")}
                  className="inline-flex items-center gap-1 rounded-lg border border-ek-line bg-white/5 px-2.5 py-1.5 text-[11px] font-medium text-white hover:bg-white/10"
                >
                  <Download className="h-3 w-3" /> CSV
                </button>
                <button
                  type="button"
                  onClick={() => exportReport(rep.key, rep.title, "xlsx")}
                  className="inline-flex items-center gap-1 rounded-lg border border-ek-violet/40 bg-ek-violet/20 px-2.5 py-1.5 text-[11px] font-medium text-ek-violet-light hover:bg-ek-violet/35"
                >
                  <FileSpreadsheet className="h-3 w-3" /> XLSX
                </button>
                <button
                  type="button"
                  onClick={() => exportReport(rep.key, rep.title, "pdf")}
                  className="inline-flex items-center gap-1 rounded-lg border border-ek-line bg-white/5 px-2.5 py-1.5 text-[11px] font-medium text-white hover:bg-white/10"
                >
                  <FileText className="h-3 w-3" /> PDF
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function AnalyticsPage() {
  return (
    <AppShell>
      <RoleGuard maxRoleLevel={3} requiredPermission="reports.export">
        <AnalyticsView />
      </RoleGuard>
    </AppShell>
  );
}



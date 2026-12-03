"use client";

import React, { useMemo, useState } from "react";
import * as XLSX from "xlsx";
import {
  ChevronDown,
  Download,
  FileSpreadsheet,
  Lock,
  Plus,
  Search,
  UserCheck,
  UserX,
  Users,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { RoleGuard } from "@/components/auth/RoleGuard";
import { Modal } from "@/components/ui/Modal";
import { StatusBadge, memberStatusTone } from "@/components/ui/StatusBadge";
import { PointBreakdown } from "@/components/credits/PointBreakdown";
import { useElektraStore } from "@/store/useElektraStore";
import { computeMemberBalance } from "@/lib/ledger";
import { getRoleLabel, hasPermission, ROLES } from "@/lib/rbac";
import { formatDate, getInitials } from "@/lib/utils";
import { Member, MemberStatus, RoleSlug } from "@/types/elektra";
import { toast } from "sonner";

function MembersDirectoryView() {
  const {
    currentMemberId,
    members,
    verticals,
    transactions,
    permissionOverrides,
    addMember,
    bulkImportMembers,
    updateMember,
    setMemberStatus,
  } = useElektraStore();

  const currentMember = members.find((m) => m.id === currentMemberId) ?? null;
  const canManage = hasPermission(currentMember, "members.manage", permissionOverrides);
  const canViewPII = hasPermission(currentMember, "members.view_sensitive", permissionOverrides);

  const [query, setQuery] = useState("");
  const [verticalFilter, setVerticalFilter] = useState("all");
  const [roleFilter, setRoleFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  const [addOpen, setAddOpen] = useState(false);
  const [selectedMember, setSelectedMember] = useState<Member | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const visibleColumnCount = 5 + (canViewPII ? 1 : 0) + (canManage ? 1 : 0);

  // New Member Form
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [usn, setUsn] = useState("");
  const [phone, setPhone] = useState("");
  const [designation, setDesignation] = useState("Member");
  const [roleSlug, setRoleSlug] = useState<RoleSlug>("member");
  const [verticalId, setVerticalId] = useState(verticals[0]?.id ?? "vert-software");
  const [isNewcomer, setIsNewcomer] = useState(true);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return members.filter((m) => {
      if (verticalFilter !== "all" && m.primary_vertical_id !== verticalFilter) return false;
      if (roleFilter !== "all" && m.role_slug !== roleFilter) return false;
      if (statusFilter !== "all" && m.status !== statusFilter) return false;
      if (!q) return true;
      const matchesBasic =
        m.full_name.toLowerCase().includes(q) ||
        m.member_code.toLowerCase().includes(q) ||
        m.designation.toLowerCase().includes(q);
      const matchesSensitive =
        (canViewPII || m.id === currentMember?.id) &&
        ((m.usn?.toLowerCase().includes(q) ?? false) ||
          m.email.toLowerCase().includes(q));
      return matchesBasic || matchesSensitive;
    });
  }, [members, query, verticalFilter, roleFilter, statusFilter, canViewPII, currentMember?.id]);

  const handleAddMember = (e: React.FormEvent) => {
    e.preventDefault();
    const levelMap: Record<RoleSlug, 1 | 2 | 3 | 4 | 5> = {
      founder: 1,
      club_head: 2,
      core_team: 3,
      jr_core: 4,
      member: 5,
    };
    const res = addMember({
      member_code: `ELK-2026-${String(members.length + 1).padStart(3, "0")}`,
      full_name: fullName.trim(),
      usn: usn.trim() || null,
      email: email.trim(),
      phone: phone.trim() || null,
      photo_url: null,
      role_slug: roleSlug,
      role_level: levelMap[roleSlug],
      designation: designation.trim() || "Member",
      primary_vertical_id: verticalId,
      joining_date: new Date().toISOString().slice(0, 10),
      status: "active",
      is_newcomer: isNewcomer,
    });
    if (!res.ok) {
      toast.error(res.error || "Failed to add member.");
      return;
    }
    toast.success(`Invited & added ${fullName}.`);
    setFullName("");
    setEmail("");
    setUsn("");
    setPhone("");
    setAddOpen(false);
  };

  const handleFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf);
      const ws = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json<Record<string, string>>(ws);
      const mapped = rows.map((r) => {
        const vertName = (r.vertical || r.Vertical || "").toLowerCase();
        const vert = verticals.find(
          (v) => v.name.toLowerCase().includes(vertName) || v.slug === vertName
        );
        return {
          full_name: r.full_name || r.Name || r.name || "",
          email: r.email || r.Email || "",
          usn: r.usn || r.USN || undefined,
          phone: r.phone || r.Phone || undefined,
          designation: r.designation || r.Designation || "Member",
          primary_vertical_id: vert?.id ?? verticals[0]?.id,
          member_code: r.member_code || r["Member ID"] || undefined,
        };
      });
      const res = bulkImportMembers(mapped);
      toast.success(`Imported ${res.imported} member(s). Skipped ${res.skipped} duplicate/invalid rows.`);
    } catch {
      toast.error("Could not parse CSV/Excel file. Ensure columns like Name, Email, USN, Vertical.");
    }
    e.target.value = "";
  };

  const handleExportCSV = () => {
    const data = filtered.map((m) => {
      const vert = verticals.find((v) => v.id === m.primary_vertical_id);
      const bal = computeMemberBalance(m.id, transactions);
      return {
        "Member ID": m.member_code,
        Name: m.full_name,
        ...(canViewPII ? { USN: m.usn ?? "", Email: m.email, Phone: m.phone ?? "" } : {}),
        Vertical: vert?.name ?? "",
        Designation: m.designation,
        Role: getRoleLabel(m.role_slug),
        Status: m.status,
        "Skill Credits": bal.totalCredits,
        "Joining Date": m.joining_date,
      };
    });
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Members");
    XLSX.writeFile(wb, "elektra-members.xlsx");
    toast.success("Exported member directory to elektra-members.xlsx");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-medium tracking-[-0.02em] text-white flex items-center gap-2">
            <Users className="h-6 w-6 text-purple-400" />
            Member Database & Directory
          </h1>
          <p className="text-sm text-zinc-400">
            {members.length} registered Team Elektra members.{" "}
            {!canViewPII && "USNs and phone numbers are privacy-masked for standard member views."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#2A2A35] bg-white/5 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/10 transition"
          >
            <Download className="h-3.5 w-3.5" /> Export XLSX
          </button>
          {canManage && (
            <>
              <label className="cursor-pointer inline-flex items-center gap-1.5 rounded-md border border-elektra-purple/40 bg-elektra-purple/15 px-3.5 py-2 text-xs font-semibold text-purple-200 hover:bg-elektra-purple/25 transition">
                <FileSpreadsheet className="h-3.5 w-3.5" /> Import CSV / Excel
                <input
                  type="file"
                  accept=".csv,.xlsx,.xls"
                  onChange={handleFileImport}
                  className="hidden"
                />
              </label>
              <button
                type="button"
                onClick={() => setAddOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-md bg-white hover:bg-zinc-200 px-3.5 py-2 text-xs font-medium text-black transition"
              >
                <Plus className="h-3.5 w-3.5" /> Add Member
              </button>
            </>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="elektra-glass rounded-lg p-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-zinc-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={canViewPII ? "Search name, USN, Member ID..." : "Search name, Member ID..."}
            className="w-full rounded-md border border-[#22222A] bg-[#09090B] pl-9 pr-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:border-elektra-purple-bright focus:outline-none"
          />
        </div>
        <select
          value={verticalFilter}
          onChange={(e) => setVerticalFilter(e.target.value)}
          className="rounded-md border border-[#22222A] bg-[#09090B] px-3 py-2 text-xs text-white focus:border-elektra-purple-bright focus:outline-none"
        >
          <option value="all">All Verticals</option>
          {verticals.map((v) => (
            <option key={v.id} value={v.id}>
              {v.name}
            </option>
          ))}
        </select>
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="rounded-md border border-[#22222A] bg-[#09090B] px-3 py-2 text-xs text-white focus:border-elektra-purple-bright focus:outline-none"
        >
          <option value="all">All Designations / Roles</option>
          {ROLES.map((r) => (
            <option key={r.slug} value={r.slug}>
              {r.name}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-md border border-[#22222A] bg-[#09090B] px-3 py-2 text-xs text-white focus:border-elektra-purple-bright focus:outline-none"
        >
          <option value="all">All Statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
          <option value="alumni">Alumni</option>
          <option value="suspended">Suspended</option>
        </select>
      </div>

      {/* Desktop Data Table */}
      <div className="elektra-glass rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#22222A] bg-[#0B0B0F] text-[11px] uppercase tracking-wider text-zinc-400">
              <tr>
                <th className="px-4 py-3.5">Member</th>
                <th className="px-4 py-3.5">Member ID</th>
                <th className="px-4 py-3.5">Designation</th>
                {canViewPII && <th className="px-4 py-3.5">USN & Contact</th>}
                <th className="px-4 py-3.5">Balance</th>
                <th className="px-4 py-3.5">Status</th>
                {canManage && <th className="px-4 py-3.5 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E1E26]">
              {filtered.map((m) => {
                const vert = verticals.find((v) => v.id === m.primary_vertical_id);
                const bal = computeMemberBalance(m.id, transactions);
                const showPiiRow = canViewPII || m.id === currentMember?.id;
                const isExpanded = expandedId === m.id;
                return (
                  <React.Fragment key={m.id}>
                  <tr
                    onClick={() => setSelectedMember(m)}
                    className="cursor-pointer hover:bg-elektra-purple/10 transition"
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-elektra-purple/30 border border-elektra-purple/40 text-[11px] font-bold text-white">
                          {getInitials(m.full_name)}
                        </div>
                        <div>
                          <p className="font-semibold text-white">{m.full_name}</p>
                          <p className="text-[11px] text-zinc-400">
                            {showPiiRow ? m.email : `Joined ${formatDate(m.joining_date)}`}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-purple-200">{m.member_code}</td>
                    <td className="px-4 py-3 text-zinc-400">{m.designation}</td>
                    {canViewPII && (
                      <td className="px-4 py-3">
                        <p className="font-mono text-white">{m.usn || "—"}</p>
                        <p className="text-[11px] text-zinc-400">{m.phone || "—"}</p>
                      </td>
                    )}
                    <td
                      className="px-4 py-3 font-mono font-bold text-white"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        aria-expanded={isExpanded}
                        onClick={() => setExpandedId(isExpanded ? null : m.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 hover:bg-white/[0.06] transition"
                      >
                        <span>{bal.totalCredits} SC</span>
                        <ChevronDown
                          className={`h-3.5 w-3.5 text-ek-muted transition-transform duration-150 ${
                            isExpanded ? "rotate-180" : ""
                          }`}
                        />
                      </button>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge label={m.status} tone={memberStatusTone(m.status)} />
                    </td>
                    {canManage && (
                      <td
                        className="px-4 py-3 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {m.status === "active" ? (
                          <button
                            type="button"
                            onClick={() => {
                              setMemberStatus(m.id, "inactive");
                              toast.info(`${m.full_name} marked inactive.`);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-amber-500/35 bg-amber-500/10 px-2.5 py-1 text-[11px] text-amber-300 hover:bg-amber-500/20"
                          >
                            <UserX className="h-3 w-3" /> Deactivate
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setMemberStatus(m.id, "active");
                              toast.success(`${m.full_name} reactivated.`);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1 text-[11px] text-emerald-300 hover:bg-emerald-500/20"
                          >
                            <UserCheck className="h-3 w-3" /> Activate
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                  {isExpanded && (
                    <tr>
                      <td colSpan={visibleColumnCount} className="bg-white/[0.03] px-6 py-4">
                        <PointBreakdown memberId={m.id} open />
                      </td>
                    </tr>
                  )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Member Modal */}
      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Invite & Add Club Member"
        subtitle="Creates a member record for invite-only authentication."
      >
        <form onSubmit={handleAddMember} className="space-y-3.5">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs text-zinc-400 mb-1">Full Name *</label>
              <input
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-md border border-[#2A2A35] bg-[#09090B] px-3 py-2 text-xs text-white focus:border-elektra-purple-bright focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs text-zinc-400 mb-1">Registered Email *</label>
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-md border border-[#2A2A35] bg-[#09090B] px-3 py-2 text-xs text-white focus:border-elektra-purple-bright focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs text-zinc-400 mb-1">USN (Private)</label>
              <input
                value={usn}
                onChange={(e) => setUsn(e.target.value)}
                placeholder="1RV24EC001"
                className="w-full rounded-md border border-[#2A2A35] bg-[#09090B] px-3 py-2 text-xs text-white focus:border-elektra-purple-bright focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs text-zinc-400 mb-1">Phone (Optional)</label>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full rounded-md border border-[#2A2A35] bg-[#09090B] px-3 py-2 text-xs text-white focus:border-elektra-purple-bright focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs text-zinc-400 mb-1">Assigned Vertical</label>
              <select
                value={verticalId}
                onChange={(e) => setVerticalId(e.target.value)}
                className="w-full rounded-md border border-[#2A2A35] bg-[#09090B] px-3 py-2 text-xs text-white focus:border-elektra-purple-bright focus:outline-none"
              >
                {verticals.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-zinc-400 mb-1">RBAC Tier</label>
              <select
                value={roleSlug}
                onChange={(e) => setRoleSlug(e.target.value as RoleSlug)}
                className="w-full rounded-md border border-[#2A2A35] bg-[#09090B] px-3 py-2 text-xs text-white focus:border-elektra-purple-bright focus:outline-none"
              >
                {ROLES.map((r) => (
                  <option key={r.slug} value={r.slug}>
                    L0{r.level} · {r.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs text-zinc-400 mb-1">Designation</label>
            <input
              value={designation}
              onChange={(e) => setDesignation(e.target.value)}
              className="w-full rounded-md border border-[#2A2A35] bg-[#09090B] px-3 py-2 text-xs text-white focus:border-elektra-purple-bright focus:outline-none"
            />
          </div>
          <label className="flex items-center gap-2 text-xs text-zinc-400">
            <input
              type="checkbox"
              checked={isNewcomer}
              onChange={(e) => setIsNewcomer(e.target.checked)}
              className="rounded border-white/20 bg-black accent-elektra-purple"
            />
            Tag as Newcomer (eligible for Newcomers Leaderboard)
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAddOpen(false)}
              className="rounded-md border border-[#2A2A35] px-4 py-2 text-xs text-zinc-400 hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-md bg-white hover:bg-zinc-200 px-3.5 py-2 text-xs font-medium text-black"
            >
              Create Member Record
            </button>
          </div>
        </form>
      </Modal>

      {/* Member Detail Drawer/Modal */}
      <Modal
        open={Boolean(selectedMember)}
        onClose={() => setSelectedMember(null)}
        title={selectedMember?.full_name ?? "Member Profile"}
        subtitle={selectedMember?.member_code}
      >
        {selectedMember && (
          <div className="space-y-4 text-xs">
            <div className="flex items-center justify-between rounded-md bg-[#09090B] p-3.5 border border-[#22222A]">
              <div>
                <p className="text-zinc-400">Approved Skill Credit Balance</p>
                <p className="text-xl font-medium tracking-[-0.02em] text-white">
                  {computeMemberBalance(selectedMember.id, transactions).totalCredits} SC
                </p>
              </div>
              <StatusBadge
                label={selectedMember.status}
                tone={memberStatusTone(selectedMember.status)}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-md bg-white/5 p-3">
                <p className="text-zinc-400">Vertical</p>
                <p className="mt-0.5 font-semibold text-white">
                  {verticals.find((v) => v.id === selectedMember.primary_vertical_id)?.name}
                </p>
              </div>
              <div className="rounded-md bg-white/5 p-3">
                <p className="text-zinc-400">Role Tier</p>
                <p className="mt-0.5 font-semibold text-white">
                  {getRoleLabel(selectedMember.role_slug)}
                </p>
              </div>
            </div>

            {canViewPII || selectedMember.id === currentMember?.id ? (
              <div className="rounded-md border border-[#262630] bg-elektra-purple/10 p-3 space-y-1">
                <p className="text-[11px] font-semibold text-purple-200">
                  Private Identity Fields (Authorised View)
                </p>
                <p className="text-white">USN: {selectedMember.usn || "—"}</p>
                <p className="text-white">Email: {selectedMember.email}</p>
                <p className="text-white">Phone: {selectedMember.phone || "—"}</p>
              </div>
            ) : (
              <div className="flex items-center gap-2 rounded-md border border-[#22222A] bg-[#0B0B0F] p-3 text-zinc-400">
                <Lock className="h-4 w-4" />
                <span>USN, email, and phone are masked for member privacy.</span>
              </div>
            )}

            {canManage && (
              <div className="border-t border-[#22222A] pt-3 space-y-2">
                <p className="font-semibold text-white">Admin Quick Updates</p>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={selectedMember.primary_vertical_id}
                    onChange={(e) => {
                      updateMember(selectedMember.id, { primary_vertical_id: e.target.value });
                      setSelectedMember({ ...selectedMember, primary_vertical_id: e.target.value });
                      toast.success("Vertical updated and logged.");
                    }}
                    className="rounded-md border border-[#2A2A35] bg-[#09090B] px-3 py-2 text-xs text-white"
                  >
                    {verticals.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={selectedMember.status}
                    onChange={(e) => {
                      const st = e.target.value as MemberStatus;
                      setMemberStatus(selectedMember.id, st);
                      setSelectedMember({ ...selectedMember, status: st });
                      toast.success(`Status updated to ${st}.`);
                    }}
                    className="rounded-md border border-[#2A2A35] bg-[#09090B] px-3 py-2 text-xs text-white"
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                    <option value="alumni">Alumni</option>
                    <option value="suspended">Suspended</option>
                  </select>
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}

export default function MembersPage() {
  return (
    <AppShell>
      <RoleGuard maxRoleLevel={3} requiredPermission="members.manage">
        <MembersDirectoryView />
      </RoleGuard>
    </AppShell>
  );
}



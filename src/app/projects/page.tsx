"use client";

import { useState } from "react";
import { CheckCircle2, Circle, FolderKanban, Plus, Users } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Modal } from "@/components/ui/Modal";
import { StatusBadge, projectStatusTone } from "@/components/ui/StatusBadge";
import { useElektraStore } from "@/store/useElektraStore";
import { hasPermission, isAdminRole } from "@/lib/rbac";
import { formatDate } from "@/lib/utils";
import { ProjectStatus } from "@/types/elektra";
import { toast } from "sonner";

function ProjectsView() {
  const {
    activeViewMode,
    currentMemberId,
    members,
    verticals,
    projects,
    tasks,
    transactions,
    permissionOverrides,
    createProject,
    updateProjectStatus,
    toggleProjectMilestone,
  } = useElektraStore();

  const currentMember = members.find((m) => m.id === currentMemberId) ?? null;
  const isAdminMode = isAdminRole(currentMember) && activeViewMode === "admin";
  const canManage =
    isAdminMode && hasPermission(currentMember, "projects.manage", permissionOverrides);

  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("Engineering");
  const [selectedVerticalIds, setSelectedVerticalIds] = useState<string[]>([
    verticals[0]?.id ?? "vert-software",
  ]);
  const [leaderId, setLeaderId] = useState(currentMemberId ?? "mem-1");
  const [completionDate, setCompletionDate] = useState(
    new Date(Date.now() + 60 * 86400000).toISOString().slice(0, 10)
  );

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const res = createProject({
      name: name.trim(),
      description: description.trim(),
      category: category.trim(),
      status: "active",
      vertical_ids: selectedVerticalIds.length ? selectedVerticalIds : [verticals[0].id],
      leader_member_id: leaderId,
      member_ids: [leaderId],
      start_date: new Date().toISOString().slice(0, 10),
      expected_completion_date: completionDate,
      milestones: [
        {
          id: `ms-${Date.now()}`,
          title: "Architecture & Kickoff Sign-off",
          completed: false,
          due_date: completionDate,
        },
      ],
      resources: [],
    });
    if (!res.ok) {
      toast.error(res.error || "Could not create project.");
      return;
    }
    toast.success(`Created project: ${name}`);
    setName("");
    setDescription("");
    setCreateOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-medium tracking-[-0.02em] text-white flex items-center gap-2">
            <FolderKanban className="h-6 w-6 text-purple-400" />
            Multi-Vertical Projects
          </h1>
          <p className="text-sm text-zinc-400">
            Cross-vertical collaboration across Software, Embedded, Autonomous, Powertrain, Mech, and Ops.
          </p>
        </div>
        {canManage && (
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-md bg-white hover:bg-zinc-200 px-3.5 py-2 text-xs font-medium text-black transition"
          >
            <Plus className="h-3.5 w-3.5" /> New Project
          </button>
        )}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        {projects.map((p) => {
          const leader = members.find((m) => m.id === p.leader_member_id);
          const projVerts = verticals.filter((v) => p.vertical_ids.includes(v.id));
          const projTasks = tasks.filter((t) => t.project_id === p.id);
          const projCredits = transactions
            .filter((tx) => tx.project_id === p.id && tx.status === "approved")
            .reduce((s, tx) => s + tx.amount, 0);

          return (
            <div key={p.id} className="elektra-glass-hover rounded-lg p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-lg font-bold text-white">{p.name}</h2>
                    <StatusBadge
                      label={p.status.replace("_", " ")}
                      tone={projectStatusTone(p.status)}
                    />
                  </div>
                  <p className="mt-1 text-xs text-zinc-400">{p.description}</p>
                </div>
                {canManage && (
                  <select
                    value={p.status}
                    onChange={(e) => {
                      updateProjectStatus(p.id, e.target.value as ProjectStatus);
                      toast.success("Project status updated.");
                    }}
                    className="rounded-lg border border-[#2A2A35] bg-[#09090B] px-2 py-1 text-[11px] text-white"
                  >
                    <option value="planning">Planning</option>
                    <option value="active">Active</option>
                    <option value="on_hold">On Hold</option>
                    <option value="completed">Completed</option>
                    <option value="archived">Archived</option>
                  </select>
                )}
              </div>

              <div className="flex flex-wrap gap-1.5">
                {projVerts.map((v) => (
                  <StatusBadge key={v.id} label={v.name} tone="purple" dot={false} />
                ))}
              </div>

              <div className="grid grid-cols-3 gap-2 rounded-md border border-[#22222A] bg-[#0B0B0F] p-3 text-xs">
                <div>
                  <p className="text-[10px] text-zinc-400">Lead</p>
                  <p className="font-semibold text-white truncate">{leader?.full_name ?? "—"}</p>
                </div>
                <div>
                  <p className="text-[10px] text-zinc-400">Collaborators</p>
                  <p className="font-semibold text-white flex items-center gap-1">
                    <Users className="h-3.5 w-3.5 text-purple-400" />
                    {p.member_ids.length} · {projTasks.length} tasks
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-zinc-400">Project Credits</p>
                  <p className="font-mono font-bold text-purple-200">{projCredits} SC</p>
                </div>
              </div>

              {/* Milestones */}
              <div className="space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  Milestones (Target {formatDate(p.expected_completion_date)})
                </p>
                {p.milestones.map((ms) => (
                  <button
                    key={ms.id}
                    type="button"
                    disabled={!canManage}
                    onClick={() => toggleProjectMilestone(p.id, ms.id)}
                    className="w-full flex items-center justify-between rounded-md border border-[#22222A] bg-[#0B0B0F] px-3 py-2 text-left text-xs hover:border-elektra-purple/40 disabled:cursor-default"
                  >
                    <span className="flex items-center gap-2 text-white">
                      {ms.completed ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                      ) : (
                        <Circle className="h-4 w-4 text-zinc-400" />
                      )}
                      <span className={ms.completed ? "line-through text-zinc-400" : ""}>
                        {ms.title}
                      </span>
                    </span>
                    <span className="text-[11px] text-zinc-400">{formatDate(ms.due_date)}</span>
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create Project">
        <form onSubmit={handleCreate} className="space-y-3.5 text-xs">
          <div>
            <label className="block text-zinc-400 mb-1">Project Name *</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-md border border-[#2A2A35] bg-[#09090B] px-3 py-2 text-white"
            />
          </div>
          <div>
            <label className="block text-zinc-400 mb-1">Description *</label>
            <textarea
              required
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-md border border-[#2A2A35] bg-[#09090B] px-3 py-2 text-white"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-zinc-400 mb-1">Category</label>
              <input
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-md border border-[#2A2A35] bg-[#09090B] px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="block text-zinc-400 mb-1">Project Lead</label>
              <select
                value={leaderId}
                onChange={(e) => setLeaderId(e.target.value)}
                className="w-full rounded-md border border-[#2A2A35] bg-[#09090B] px-3 py-2 text-white"
              >
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.full_name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-zinc-400 mb-1">Target Completion Date</label>
            <input
              type="date"
              value={completionDate}
              onChange={(e) => setCompletionDate(e.target.value)}
              className="w-full rounded-md border border-[#2A2A35] bg-[#09090B] px-3 py-2 text-white"
            />
          </div>
          <div>
            <label className="block text-zinc-400 mb-1.5">Collaborating Verticals</label>
            <div className="flex flex-wrap gap-2">
              {verticals.map((v) => {
                const active = selectedVerticalIds.includes(v.id);
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() =>
                      setSelectedVerticalIds((prev) =>
                        prev.includes(v.id) ? prev.filter((id) => id !== v.id) : [...prev, v.id]
                      )
                    }
                    className={`rounded-lg border px-2.5 py-1 text-[11px] ${
                      active
                        ? "border-elektra-purple-bright bg-elektra-purple/30 text-white"
                        : "border-[#2A2A35] bg-[#0B0B0F] text-zinc-400"
                    }`}
                  >
                    {v.name}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="rounded-md border border-[#2A2A35] px-4 py-2 text-zinc-400"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-md bg-white hover:bg-zinc-200 px-3.5 py-2 font-medium text-black"
            >
              Create Project
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default function ProjectsPage() {
  return (
    <AppShell>
      <ProjectsView />
    </AppShell>
  );
}



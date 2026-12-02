"use client";

import { useMemo, useState } from "react";
import {
  CheckCircle2,
  CheckSquare,
  FileUp,
  Play,
  Plus,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Modal } from "@/components/ui/Modal";
import {
  StatusBadge,
  taskPriorityTone,
  taskStatusTone,
} from "@/components/ui/StatusBadge";
import { useElektraStore } from "@/store/useElektraStore";
import { hasPermission, isAdminRole } from "@/lib/rbac";
import { formatDate } from "@/lib/utils";
import { Task, TaskPriority } from "@/types/elektra";
import { toast } from "sonner";

function TasksView() {
  const {
    supabaseStatus,
    activeViewMode,
    currentMemberId,
    members,
    verticals,
    projects,
    tasks,
    permissionOverrides,
    createTask,
    startTask,
    submitTaskEvidence,
    reviewTaskSubmission,
  } = useElektraStore();

  const currentMember = members.find((m) => m.id === currentMemberId) ?? null;
  const isAdminMode = isAdminRole(currentMember) && activeViewMode === "admin";
  const canManageTasks =
    isAdminMode && hasPermission(currentMember, "tasks.manage", permissionOverrides);
  const canReviewTasks =
    isAdminMode && hasPermission(currentMember, "tasks.review", permissionOverrides);

  const [statusFilter, setStatusFilter] = useState("all");
  const [scope, setScope] = useState<"all" | "mine" | "review">(
    canManageTasks || canReviewTasks ? "all" : "mine"
  );
  const effectiveScope = canManageTasks || canReviewTasks ? scope : "mine";

  // Create Task Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [projectId, setProjectId] = useState(projects[0]?.id ?? "");
  const [verticalId, setVerticalId] = useState(verticals[0]?.id ?? "");
  const [assigneeId, setAssigneeId] = useState(members.find((m) => m.role_level >= 4)?.id ?? members[0]?.id ?? "");
  const [priority, setPriority] = useState<TaskPriority>("medium");
  const [deadline, setDeadline] = useState(
    new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10)
  );
  const [deliverables, setDeliverables] = useState("");
  const [suggestedCredits, setSuggestedCredits] = useState(20);
  const [reviewerId, setReviewerId] = useState(currentMemberId ?? "mem-1");

  // Submit Evidence Modal
  const [submitTask, setSubmitTask] = useState<Task | null>(null);
  const [subNotes, setSubNotes] = useState("");
  const [subEvidenceUrl, setSubEvidenceUrl] = useState("");
  const [subFileName, setSubFileName] = useState("");
  const [subFile, setSubFile] = useState<File | null>(null);
  const [uploadingFile, setUploadingFile] = useState(false);

  // Review Modal
  const [reviewTask, setReviewTask] = useState<Task | null>(null);
  const [reviewNotes, setReviewNotes] = useState("");
  const [awardAmount, setAwardAmount] = useState(20);

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (statusFilter !== "all" && t.status !== statusFilter) return false;
      if (effectiveScope === "mine" && !t.assignee_ids.includes(currentMemberId ?? ""))
        return false;
      if (effectiveScope === "review" && t.status !== "submitted") return false;
      return true;
    });
  }, [tasks, statusFilter, effectiveScope, currentMemberId]);

  const handleCreateTask = (e: React.FormEvent) => {
    e.preventDefault();
    const res = createTask({
      title,
      description,
      projectId: projectId || null,
      verticalId,
      assigneeIds: [assigneeId],
      priority,
      deadline,
      expectedDeliverables: deliverables,
      suggestedCredits,
      reviewerId,
    });
    if (!res.ok) {
      toast.error(res.error || "Could not create task.");
      return;
    }
    toast.success("Task assigned & member notified.");
    setTitle("");
    setDescription("");
    setDeliverables("");
    setCreateOpen(false);
  };

  const handleSubmitEvidence = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!submitTask) return;

    let uploadedUrl = "";
    if (subFile && supabaseStatus.schemaReady) {
      setUploadingFile(true);
      try {
        const fd = new FormData();
        fd.append("file", subFile);
        const upRes = await fetch("/api/upload", { method: "POST", body: fd });
        const upData = await upRes.json();
        if (!upRes.ok) {
          toast.error(upData.error || "File upload failed.");
          return;
        }
        uploadedUrl = upData.url || upData.path;
      } finally {
        setUploadingFile(false);
      }
    }

    const urls = [subEvidenceUrl.trim(), uploadedUrl || subFileName.trim()].filter(Boolean);
    const res = submitTaskEvidence(submitTask.id, subNotes, urls);
    if (!res.ok) {
      toast.error(res.error || "Submission failed.");
      return;
    }
    toast.success("Evidence submitted! Reviewer notified.");
    setSubmitTask(null);
    setSubNotes("");
    setSubEvidenceUrl("");
    setSubFileName("");
    setSubFile(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-medium tracking-[-0.02em] text-white">
            {isAdminMode ? "Task Assignment & Evidence Reviews" : "My Assigned Tasks"}
          </h1>
          <p className="text-sm text-zinc-400">
            {isAdminMode
              ? "Credits are unlocked strictly after reviewer approval — never by self-marking completion."
              : "View your assigned tasks, deadlines, and submit completion evidence for review."}
          </p>
        </div>
        {canManageTasks && (
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-md bg-white hover:bg-zinc-200 px-3.5 py-2 text-xs font-medium text-black transition"
          >
            <Plus className="h-3.5 w-3.5" /> Assign New Task
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="elektra-glass rounded-lg p-4 flex flex-wrap items-center justify-between gap-3">
        {canManageTasks || canReviewTasks ? (
          <div className="inline-flex rounded-md border border-[#22222A] bg-[#09090B] p-1">
            {[
              { id: "all", label: `All Tasks (${tasks.length})` },
              { id: "mine", label: "Assigned to Me" },
              ...(canReviewTasks
                ? [
                    {
                      id: "review",
                      label: `Needs Review (${tasks.filter((t) => t.status === "submitted").length})`,
                    },
                  ]
                : []),
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setScope(tab.id as typeof scope)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  scope === tab.id
                    ? "bg-white text-black"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        ) : (
          <span className="text-xs font-medium text-zinc-300">
            Showing your assigned tasks ({filteredTasks.length})
          </span>
        )}

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-md border border-[#2A2A35] bg-[#09090B] px-3 py-2 text-xs text-white"
        >
          <option value="all">All Statuses</option>
          <option value="not_started">Not Started</option>
          <option value="in_progress">In Progress</option>
          <option value="submitted">Submitted</option>
          <option value="approved">Approved</option>
          <option value="revision_required">Revision Required</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>

      {/* Task Cards */}
      <div className="grid gap-4">
        {filteredTasks.length === 0 ? (
          <div className="elektra-glass rounded-lg p-8 text-center text-xs text-zinc-400">
            No tasks match the current filter.
          </div>
        ) : (
          filteredTasks.map((task) => {
            const vert = verticals.find((v) => v.id === task.vertical_id);
            const proj = projects.find((p) => p.id === task.project_id);
            const assignees = task.assignee_ids
              .map((id) => members.find((m) => m.id === id)?.full_name)
              .filter(Boolean);
            const reviewer = members.find((m) => m.id === task.reviewer_id);
            const isAssignee = task.assignee_ids.includes(currentMemberId ?? "");
            const latestSub = task.submissions[0];
            const isOverdue =
              task.deadline &&
              new Date(task.deadline) < new Date() &&
              !["approved", "cancelled"].includes(task.status);

            return (
              <div key={task.id} className="elektra-glass-hover rounded-lg p-5 space-y-3">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-semibold text-white">
                        {task.title}
                      </h3>
                      <StatusBadge
                        label={task.priority}
                        tone={taskPriorityTone(task.priority)}
                        dot={false}
                      />
                      <StatusBadge
                        label={task.status.replace("_", " ")}
                        tone={taskStatusTone(task.status)}
                      />
                      {isOverdue && <StatusBadge label="Overdue" tone="red" />}
                    </div>
                    <p className="text-xs text-zinc-400">{task.description}</p>
                  </div>
                  <div className="rounded-md border border-elektra-purple/35 bg-elektra-purple/15 px-3 py-1.5 text-right flex-shrink-0">
                    <p className="text-[10px] uppercase text-purple-200">Suggested</p>
                    <p className="font-mono text-sm font-bold text-white">
                      {task.suggested_credits} SC
                    </p>
                  </div>
                </div>

                <div className="grid gap-2 sm:grid-cols-4 text-[11px] text-zinc-400 border-t border-[#22222A] pt-3">
                  <div>
                    <span className="text-zinc-500">Vertical: </span>
                    <span className="text-white">{vert?.name}</span>
                  </div>
                  <div>
                    <span className="text-zinc-500">Project: </span>
                    <span className="text-white">{proj?.name ?? "Club General"}</span>
                  </div>
                  <div>
                    <span className="text-zinc-500">Assigned: </span>
                    <span className="text-white">{assignees.join(", ") || "Unassigned"}</span>
                  </div>
                  <div>
                    <span className="text-zinc-500">Deadline: </span>
                    <span className={isOverdue ? "text-red-400 font-semibold" : "text-white"}>
                      {formatDate(task.deadline)}
                    </span>
                  </div>
                </div>

                {task.expected_deliverables && (
                  <p className="text-xs text-zinc-300 bg-[#0B0B0F] rounded-md px-3 py-2 border border-[#1E1E26]">
                    <span className="font-semibold text-purple-300">Deliverables: </span>
                    {task.expected_deliverables}
                  </p>
                )}

                {latestSub && (
                  <div className="rounded-md border border-[#262630] bg-elektra-purple/10 p-3 text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-white">
                        Latest Evidence ({latestSub.review_status.replace("_", " ")})
                      </span>
                      <span className="text-[11px] text-zinc-400">
                        Reviewer: {reviewer?.full_name}
                      </span>
                    </div>
                    <p className="text-zinc-200">{latestSub.notes}</p>
                    {latestSub.evidence_urls.length > 0 && (
                      <p className="font-mono text-[11px] text-purple-300">
                        Attachments: {latestSub.evidence_urls.join(", ")}
                      </p>
                    )}
                    {latestSub.review_notes && (
                      <p className="text-[11px] text-amber-300">
                        Review note: {latestSub.review_notes}
                      </p>
                    )}
                  </div>
                )}

                {/* Workflow Actions */}
                <div className="flex flex-wrap gap-2 pt-1">
                  {isAssignee &&
                    (task.status === "not_started" || task.status === "revision_required") && (
                      <button
                        type="button"
                        onClick={() => {
                          startTask(task.id);
                          toast.info("Task moved to In Progress.");
                        }}
                        className="inline-flex items-center gap-1.5 rounded-md border border-[#2A2A35] bg-white/5 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/10"
                      >
                        <Play className="h-3.5 w-3.5 text-amber-400" /> Start Working
                      </button>
                    )}

                  {isAssignee &&
                    ["not_started", "in_progress", "revision_required"].includes(task.status) && (
                      <button
                        type="button"
                        onClick={() => setSubmitTask(task)}
                        className="inline-flex items-center gap-1.5 rounded-md bg-white hover:bg-zinc-200 px-3 py-1.5 text-xs font-medium text-black"
                      >
                        <FileUp className="h-3.5 w-3.5" /> Submit Evidence
                      </button>
                    )}

                  {canReviewTasks && task.status === "submitted" && latestSub && (
                    <button
                      type="button"
                      onClick={() => {
                        setReviewTask(task);
                        setAwardAmount(task.suggested_credits);
                        setReviewNotes("");
                      }}
                      className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 hover:bg-emerald-500 px-3.5 py-1.5 text-xs font-semibold text-white"
                    >
                      <ShieldCheck className="h-3.5 w-3.5" /> Review Submission
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Create Task Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create & Assign Task"
        subtitle="Member receives a notification immediately upon assignment."
      >
        <form onSubmit={handleCreateTask} className="space-y-3.5 text-xs">
          <div>
            <label className="block text-zinc-400 mb-1">Task Title *</label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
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
              <label className="block text-zinc-400 mb-1">Project</label>
              <select
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                className="w-full rounded-md border border-[#2A2A35] bg-[#09090B] px-3 py-2 text-white"
              >
                <option value="">General Club</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-zinc-400 mb-1">Vertical</label>
              <select
                value={verticalId}
                onChange={(e) => setVerticalId(e.target.value)}
                className="w-full rounded-md border border-[#2A2A35] bg-[#09090B] px-3 py-2 text-white"
              >
                {verticals.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-zinc-400 mb-1">Assign Member *</label>
              <select
                value={assigneeId}
                onChange={(e) => setAssigneeId(e.target.value)}
                className="w-full rounded-md border border-[#2A2A35] bg-[#09090B] px-3 py-2 text-white"
              >
                {members
                  .filter((m) => m.status === "active")
                  .map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.full_name} ({m.designation})
                    </option>
                  ))}
              </select>
            </div>
            <div>
              <label className="block text-zinc-400 mb-1">Reviewer *</label>
              <select
                value={reviewerId}
                onChange={(e) => setReviewerId(e.target.value)}
                className="w-full rounded-md border border-[#2A2A35] bg-[#09090B] px-3 py-2 text-white"
              >
                {members
                  .filter((m) => m.role_level <= 4)
                  .map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.full_name}
                    </option>
                  ))}
              </select>
            </div>
            <div>
              <label className="block text-zinc-400 mb-1">Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className="w-full rounded-md border border-[#2A2A35] bg-[#09090B] px-3 py-2 text-white"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="critical">Critical</option>
              </select>
            </div>
            <div>
              <label className="block text-zinc-400 mb-1">Deadline</label>
              <input
                type="date"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                className="w-full rounded-md border border-[#2A2A35] bg-[#09090B] px-3 py-2 text-white"
              />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="block text-zinc-400 mb-1">Expected Deliverables</label>
              <input
                value={deliverables}
                onChange={(e) => setDeliverables(e.target.value)}
                placeholder="PR link, test log, CAD step file..."
                className="w-full rounded-md border border-[#2A2A35] bg-[#09090B] px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="block text-zinc-400 mb-1">Suggested SC</label>
              <input
                type="number"
                min={5}
                max={200}
                value={suggestedCredits}
                onChange={(e) => setSuggestedCredits(Number(e.target.value))}
                className="w-full rounded-md border border-[#2A2A35] bg-[#09090B] px-3 py-2 font-mono text-white"
              />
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
              Create Task
            </button>
          </div>
        </form>
      </Modal>

      {/* Submit Evidence Modal */}
      <Modal
        open={Boolean(submitTask)}
        onClose={() => setSubmitTask(null)}
        title="Submit Task Completion Evidence"
        subtitle={submitTask?.title}
      >
        <form onSubmit={handleSubmitEvidence} className="space-y-4 text-xs">
          <div>
            <label className="block text-zinc-400 mb-1">Completion Notes *</label>
            <textarea
              required
              minLength={5}
              rows={3}
              value={subNotes}
              onChange={(e) => setSubNotes(e.target.value)}
              placeholder="Summarize what you built, tested, or verified..."
              className="w-full rounded-md border border-[#2A2A35] bg-[#09090B] px-3 py-2 text-white"
            />
          </div>
          <div>
            <label className="block text-zinc-400 mb-1">Evidence URL (GitHub / Drive / Doc)</label>
            <input
              value={subEvidenceUrl}
              onChange={(e) => setSubEvidenceUrl(e.target.value)}
              placeholder="https://github.com/team-elektra/..."
              className="w-full rounded-md border border-[#2A2A35] bg-[#09090B] px-3 py-2 text-white"
            />
          </div>
          <div>
            <label className="block text-zinc-400 mb-1">
              Upload Evidence File (PDF / Image / Log)
            </label>
            <input
              type="file"
              onChange={(e) => {
                const f = e.target.files?.[0] ?? null;
                setSubFile(f);
                setSubFileName(f?.name ?? "");
              }}
              className="w-full rounded-md border border-dashed border-elektra-purple/40 bg-[#0B0B0F] px-3 py-2 text-zinc-400"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setSubmitTask(null)}
              className="rounded-md border border-[#2A2A35] px-4 py-2 text-zinc-400"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={uploadingFile}
              className="rounded-md bg-white hover:bg-zinc-200 px-3.5 py-2 font-medium text-black disabled:opacity-60"
            >
              {uploadingFile ? "Uploading..." : "Submit for Review"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Review Submission Modal */}
      <Modal
        open={Boolean(reviewTask)}
        onClose={() => setReviewTask(null)}
        title="Review Task Submission"
        subtitle={reviewTask?.title}
      >
        {reviewTask && reviewTask.submissions[0] && (
          <div className="space-y-4 text-xs">
            <div className="rounded-md border border-[#22222A] bg-[#09090B] p-3 space-y-1">
              <p className="font-semibold text-white">Member Evidence Notes</p>
              <p className="text-zinc-400">{reviewTask.submissions[0].notes}</p>
              {reviewTask.submissions[0].evidence_urls.length > 0 && (
                <p className="font-mono text-purple-300">
                  {reviewTask.submissions[0].evidence_urls.join(", ")}
                </p>
              )}
            </div>

            <div>
              <label className="block text-zinc-400 mb-1">
                Confirmed Skill Credits on Approval (SC)
              </label>
              <input
                type="number"
                min={0}
                max={200}
                value={awardAmount}
                onChange={(e) => setAwardAmount(Number(e.target.value))}
                className="w-full rounded-md border border-[#2A2A35] bg-[#09090B] px-3 py-2 font-mono text-white"
              />
            </div>

            <div>
              <label className="block text-zinc-400 mb-1">Reviewer Feedback</label>
              <textarea
                rows={3}
                value={reviewNotes}
                onChange={(e) => setReviewNotes(e.target.value)}
                placeholder="Approval notes or required revisions..."
                className="w-full rounded-md border border-[#2A2A35] bg-[#09090B] px-3 py-2 text-white"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  reviewTaskSubmission({
                    taskId: reviewTask.id,
                    submissionId: reviewTask.submissions[0].id,
                    decision: "revision_required",
                    reviewNotes: reviewNotes || "Please address deliverable feedback.",
                  });
                  toast.info("Revision requested; member notified.");
                  setReviewTask(null);
                }}
                className="inline-flex items-center gap-1 rounded-md border border-amber-500/40 bg-amber-500/15 px-3.5 py-2 font-semibold text-amber-200"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Request Revision
              </button>
              <button
                type="button"
                onClick={() => {
                  reviewTaskSubmission({
                    taskId: reviewTask.id,
                    submissionId: reviewTask.submissions[0].id,
                    decision: "approved",
                    reviewNotes: reviewNotes || "Verified and approved.",
                    awardCreditsAmount: awardAmount,
                  });
                  toast.success(`Approved & credited +${awardAmount} SC to ledger!`);
                  setReviewTask(null);
                }}
                className="inline-flex items-center gap-1 rounded-md bg-emerald-600 hover:bg-emerald-500 px-3.5 py-2 font-semibold text-white"
              >
                <CheckCircle2 className="h-3.5 w-3.5" /> Approve & Credit
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

export default function TasksPage() {
  return (
    <AppShell>
      <TasksView />
    </AppShell>
  );
}



"use client";

import { useState } from "react";
import { Calendar, Megaphone, Plus } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Modal } from "@/components/ui/Modal";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useElektraStore } from "@/store/useElektraStore";
import { hasPermission, isAdminRole } from "@/lib/rbac";
import { formatDate, formatDateTime } from "@/lib/utils";
import { toast } from "sonner";

function AnnouncementsView() {
  const {
    activeViewMode,
    currentMemberId,
    members,
    verticals,
    announcements,
    permissionOverrides,
    publishAnnouncement,
  } = useElektraStore();

  const currentMember = members.find((m) => m.id === currentMemberId) ?? null;
  const isAdminMode = isAdminRole(currentMember) && activeViewMode === "admin";
  const canPublish =
    isAdminMode &&
    hasPermission(currentMember, "announcements.manage", permissionOverrides);

  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<"low" | "normal" | "high" | "urgent">("normal");
  const [targetScope, setTargetScope] = useState<"all" | "verticals">("all");
  const [targetVerticalId, setTargetVerticalId] = useState(verticals[0]?.id ?? "");
  const [eventAt, setEventAt] = useState("");

  const visibleAnnouncements = announcements.filter((a) => {
    if (a.target_scope === "all") return true;
    if (a.target_scope === "verticals" && currentMember) {
      return a.target_ids.includes(currentMember.primary_vertical_id) || canPublish;
    }
    if (a.target_scope === "members" && currentMember) {
      return a.target_ids.includes(currentMember.id) || canPublish;
    }
    return true;
  });

  const handlePublish = (e: React.FormEvent) => {
    e.preventDefault();
    const res = publishAnnouncement({
      title: title.trim(),
      description: description.trim(),
      priority,
      target_scope: targetScope,
      target_ids: targetScope === "verticals" ? [targetVerticalId] : [],
      event_at: eventAt || null,
      expires_at: null,
    });
    if (!res.ok) {
      toast.error(res.error || "Failed to publish announcement.");
      return;
    }
    toast.success("Announcement published & targeted members notified.");
    setTitle("");
    setDescription("");
    setOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-medium tracking-[-0.02em] text-white flex items-center gap-2">
            <Megaphone className="h-6 w-6 text-purple-400" />
            Club Announcements & Notices
          </h1>
          <p className="text-sm text-zinc-400">
            Official club-wide updates, lab reviews, and vertical-targeted meetings.
          </p>
        </div>
        {canPublish && (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-md bg-white hover:bg-zinc-200 px-3.5 py-2 text-xs font-medium text-black"
          >
            <Plus className="h-3.5 w-3.5" /> Publish Announcement
          </button>
        )}
      </div>

      <div className="space-y-4">
        {visibleAnnouncements.map((a) => {
          const author = members.find((m) => m.id === a.created_by);
          const tone =
            a.priority === "urgent" || a.priority === "high"
              ? "red"
              : a.priority === "normal"
                ? "purple"
                : "neutral";
          return (
            <div key={a.id} className="elektra-glass-hover rounded-lg p-5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-white">{a.title}</h2>
                <div className="flex items-center gap-2">
                  <StatusBadge label={a.priority} tone={tone} />
                  <StatusBadge
                    label={a.target_scope === "all" ? "Entire Club" : "Targeted Vertical"}
                    tone="neutral"
                    dot={false}
                  />
                </div>
              </div>
              <p className="text-sm text-zinc-200 leading-relaxed">{a.description}</p>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#22222A] text-xs text-zinc-400">
                <span>
                  Posted by <span className="text-white">{author?.full_name ?? "Admin"}</span> ·{" "}
                  {formatDateTime(a.created_at)}
                </span>
                {a.event_at && (
                  <span className="inline-flex items-center gap-1 text-purple-200">
                    <Calendar className="h-3.5 w-3.5" /> Scheduled: {formatDate(a.event_at)}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title="Publish Announcement">
        <form onSubmit={handlePublish} className="space-y-4 text-xs">
          <div>
            <label className="block text-zinc-400 mb-1">Title *</label>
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
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-md border border-[#2A2A35] bg-[#09090B] px-3 py-2 text-white"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-zinc-400 mb-1">Priority</label>
              <select
                value={priority}
                onChange={(e) =>
                  setPriority(e.target.value as "low" | "normal" | "high" | "urgent")
                }
                className="w-full rounded-md border border-[#2A2A35] bg-[#09090B] px-3 py-2 text-white"
              >
                <option value="low">Low</option>
                <option value="normal">Normal</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>
            <div>
              <label className="block text-zinc-400 mb-1">Target Audience</label>
              <select
                value={targetScope}
                onChange={(e) => setTargetScope(e.target.value as "all" | "verticals")}
                className="w-full rounded-md border border-[#2A2A35] bg-[#09090B] px-3 py-2 text-white"
              >
                <option value="all">Entire Club</option>
                <option value="verticals">Specific Vertical</option>
              </select>
            </div>
          </div>
          {targetScope === "verticals" && (
            <div>
              <label className="block text-zinc-400 mb-1">Select Vertical</label>
              <select
                value={targetVerticalId}
                onChange={(e) => setTargetVerticalId(e.target.value)}
                className="w-full rounded-md border border-[#2A2A35] bg-[#09090B] px-3 py-2 text-white"
              >
                {verticals.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div>
            <label className="block text-zinc-400 mb-1">Event / Meeting Date (Optional)</label>
            <input
              type="date"
              value={eventAt}
              onChange={(e) => setEventAt(e.target.value)}
              className="w-full rounded-md border border-[#2A2A35] bg-[#09090B] px-3 py-2 text-white"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-md border border-[#2A2A35] px-4 py-2 text-zinc-400"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-md bg-white hover:bg-zinc-200 px-3.5 py-2 font-medium text-black"
            >
              Publish Notice
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default function AnnouncementsPage() {
  return (
    <AppShell>
      <AnnouncementsView />
    </AppShell>
  );
}



export type RoleSlug = "founder" | "club_head" | "core_team" | "jr_core" | "member";

export type MemberStatus = "active" | "inactive" | "alumni" | "suspended";

export type TaskStatus =
  | "not_started"
  | "in_progress"
  | "submitted"
  | "approved"
  | "revision_required"
  | "cancelled";

export type TaskPriority = "low" | "medium" | "high" | "critical";

export type ProjectStatus = "planning" | "active" | "on_hold" | "completed" | "archived";

export type DisputeStatus =
  | "open"
  | "under_review"
  | "resolved_approved"
  | "resolved_rejected";

export type PermissionCode =
  | "members.manage"
  | "members.view_sensitive"
  | "credits.award"
  | "credits.adjust"
  | "credits.approve"
  | "credits.view_all"
  | "tasks.manage"
  | "tasks.review"
  | "projects.manage"
  | "verticals.manage"
  | "announcements.manage"
  | "achievements.award"
  | "reports.export"
  | "audit.view"
  | "settings.manage";

export interface Role {
  id: string;
  slug: RoleSlug;
  name: string;
  level: 1 | 2 | 3 | 4 | 5;
  description: string;
}

export interface Vertical {
  id: string;
  name: string;
  slug: string;
  type: "technical" | "non_technical";
  description: string;
  lead_member_id: string | null;
}

export interface Member {
  id: string;
  member_code: string;
  full_name: string;
  usn: string | null;
  email: string;
  phone: string | null;
  photo_url: string | null;
  role_slug: RoleSlug;
  role_level: 1 | 2 | 3 | 4 | 5;
  designation: string;
  primary_vertical_id: string;
  joining_date: string;
  status: MemberStatus;
  is_newcomer: boolean;
  last_active_at: string;
}

export interface CreditCategory {
  id: string;
  name: string;
  slug: string;
  default_credits: number;
  requires_evidence: boolean;
  requires_founder_approval: boolean;
  is_active: boolean;
}

export interface CreditTransaction {
  id: string;
  member_id: string;
  vertical_id: string | null;
  category_id: string | null;
  project_id: string | null;
  task_id: string | null;
  amount: number;
  tx_type: "award" | "adjustment";
  status: "approved" | "pending_approval" | "rejected";
  reason: string;
  evidence_url: string | null;
  parent_transaction_id: string | null;
  awarded_by: string;
  created_at: string;
}

export interface CreditDispute {
  id: string;
  transaction_id: string | null;
  member_id: string;
  reason: string;
  evidence_url: string | null;
  status: DisputeStatus;
  resolution_notes: string | null;
  resolved_by: string | null;
  created_at: string;
  resolved_at: string | null;
}

export interface Project {
  id: string;
  name: string;
  description: string;
  category: string;
  status: ProjectStatus;
  vertical_ids: string[];
  leader_member_id: string;
  member_ids: string[];
  start_date: string;
  expected_completion_date: string;
  milestones: { id: string; title: string; completed: boolean; due_date: string }[];
  resources: { label: string; url: string }[];
}

export interface TaskSubmission {
  id: string;
  task_id: string;
  submitted_by: string;
  notes: string;
  evidence_urls: string[];
  reviewer_id: string | null;
  review_status: "pending" | "approved" | "revision_required";
  review_notes: string | null;
  submitted_at: string;
  reviewed_at: string | null;
}

export interface Task {
  id: string;
  title: string;
  description: string;
  project_id: string | null;
  vertical_id: string;
  assignee_ids: string[];
  priority: TaskPriority;
  status: TaskStatus;
  start_date: string;
  deadline: string;
  expected_deliverables: string;
  suggested_credits: number;
  assigned_by: string;
  reviewer_id: string;
  submissions: TaskSubmission[];
  created_at: string;
}

export interface Achievement {
  id: string;
  slug: string;
  name: string;
  description: string;
  criteria_type: "tx_count" | "total_credits" | "manual";
  criteria_threshold: number;
  icon: string;
  is_auto: boolean;
  is_active: boolean;
}

export interface MemberAchievement {
  id: string;
  member_id: string;
  achievement_id: string;
  awarded_by: string | null;
  awarded_reason: string;
  awarded_at: string;
}

export interface Announcement {
  id: string;
  title: string;
  description: string;
  priority: "low" | "normal" | "high" | "urgent";
  target_scope: "all" | "verticals" | "members";
  target_ids: string[];
  event_at: string | null;
  expires_at: string | null;
  created_by: string;
  created_at: string;
}

export interface NotificationItem {
  id: string;
  member_id: string;
  event_type: string;
  title: string;
  message: string;
  link: string | null;
  is_read: boolean;
  created_at: string;
}

export interface AuditLog {
  id: string;
  actor_member_id: string;
  action: string;
  entity_type: string;
  entity_id: string;
  details: Record<string, unknown>;
  created_at: string;
}

export interface ClubIdentitySettings {
  name: string;
  productName: string;
  institution: string;
  affiliation: string;
  tagline: string;
  about: string;
  vision: string;
  mission: string;
  facultyAdvisors: { name: string; role: string; department: string }[];
  contactEmail: string;
  socialLinks: { label: string; url: string }[];
  inactivityDaysThreshold: number;
  founderApprovalThreshold: number;
}

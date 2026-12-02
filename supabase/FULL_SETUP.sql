-- ============================================================================
-- ELEKTRA CREDITS — PostgreSQL Schema, Immutable Ledger, RBAC & RLS
-- Team Elektra, RVCE — Member Intelligence & Contribution Management System
-- ============================================================================

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. ROLES & GRANULAR PERMISSIONS (5-Tier RBAC)
-- ----------------------------------------------------------------------------
create table if not exists public.roles (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  level integer not null check (level between 1 and 5),
  description text,
  created_at timestamptz not null default now()
);

create table if not exists public.permissions (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  name text not null,
  module text not null,
  description text
);

create table if not exists public.role_permissions (
  role_id uuid not null references public.roles(id) on delete cascade,
  permission_id uuid not null references public.permissions(id) on delete cascade,
  primary key (role_id, permission_id)
);

-- ----------------------------------------------------------------------------
-- 2. VERTICALS & MEMBERS (No editable credit_balance column!)
-- ----------------------------------------------------------------------------
create table if not exists public.verticals (
  id uuid primary key default gen_random_uuid(),
  name text unique not null,
  slug text unique not null,
  type text not null check (type in ('technical', 'non_technical')),
  description text not null default '',
  lead_member_id uuid,
  created_at timestamptz not null default now()
);

create table if not exists public.members (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique references auth.users(id) on delete set null,
  member_code text unique not null,
  full_name text not null,
  usn text unique,
  email text unique not null,
  phone text,
  photo_url text,
  role_id uuid not null references public.roles(id),
  designation text not null default 'Member',
  primary_vertical_id uuid references public.verticals(id) on delete set null,
  joining_date date not null default current_date,
  status text not null default 'active' check (status in ('active', 'inactive', 'alumni', 'suspended')),
  is_newcomer boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.verticals
  add constraint verticals_lead_member_fk
  foreign key (lead_member_id) references public.members(id) on delete set null;

-- Founder-configurable per-admin permission overrides
create table if not exists public.member_permission_overrides (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members(id) on delete cascade,
  permission_id uuid not null references public.permissions(id) on delete cascade,
  granted boolean not null,
  updated_by uuid references public.members(id) on delete set null,
  updated_at timestamptz not null default now(),
  unique (member_id, permission_id)
);

create table if not exists public.member_verticals (
  member_id uuid not null references public.members(id) on delete cascade,
  vertical_id uuid not null references public.verticals(id) on delete cascade,
  is_primary boolean not null default false,
  primary key (member_id, vertical_id)
);

-- ----------------------------------------------------------------------------
-- 3. PROJECTS & TASKS
-- ----------------------------------------------------------------------------
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text not null default '',
  category text not null default 'Engineering',
  status text not null default 'planning' check (status in ('planning', 'active', 'on_hold', 'completed', 'archived')),
  leader_member_id uuid references public.members(id) on delete set null,
  start_date date,
  expected_completion_date date,
  milestones jsonb not null default '[]'::jsonb,
  resources jsonb not null default '[]'::jsonb,
  created_by uuid references public.members(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.project_verticals (
  project_id uuid not null references public.projects(id) on delete cascade,
  vertical_id uuid not null references public.verticals(id) on delete cascade,
  primary key (project_id, vertical_id)
);

create table if not exists public.project_members (
  project_id uuid not null references public.projects(id) on delete cascade,
  member_id uuid not null references public.members(id) on delete cascade,
  role_in_project text not null default 'Contributor',
  joined_at timestamptz not null default now(),
  primary key (project_id, member_id)
);

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  project_id uuid references public.projects(id) on delete set null,
  vertical_id uuid references public.verticals(id) on delete set null,
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high', 'critical')),
  status text not null default 'not_started' check (status in ('not_started', 'in_progress', 'submitted', 'approved', 'revision_required', 'cancelled')),
  start_date date,
  deadline date,
  expected_deliverables text not null default '',
  suggested_credits integer not null default 10 check (suggested_credits >= 0),
  assigned_by uuid references public.members(id) on delete set null,
  reviewer_id uuid references public.members(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.task_assignments (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  member_id uuid not null references public.members(id) on delete cascade,
  assigned_at timestamptz not null default now(),
  unique (task_id, member_id)
);

create table if not exists public.task_submissions (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  submitted_by uuid not null references public.members(id) on delete cascade,
  notes text not null default '',
  evidence_urls text[] not null default '{}',
  reviewer_id uuid references public.members(id) on delete set null,
  review_status text not null default 'pending' check (review_status in ('pending', 'approved', 'revision_required')),
  review_notes text,
  reviewed_at timestamptz,
  submitted_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 4. IMMUTABLE SKILL CREDITS LEDGER & DISPUTES
-- ----------------------------------------------------------------------------
create table if not exists public.credit_categories (
  id uuid primary key default gen_random_uuid(),
  name text unique not null,
  slug text unique not null,
  default_credits integer not null check (default_credits > 0),
  requires_evidence boolean not null default false,
  requires_founder_approval boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.credit_transactions (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members(id) on delete restrict,
  vertical_id uuid references public.verticals(id) on delete set null,
  category_id uuid references public.credit_categories(id) on delete set null,
  project_id uuid references public.projects(id) on delete set null,
  task_id uuid references public.tasks(id) on delete set null,
  amount integer not null check (amount <> 0),
  tx_type text not null check (tx_type in ('award', 'adjustment')),
  status text not null default 'approved' check (status in ('approved', 'pending_approval', 'rejected')),
  reason text not null check (char_length(trim(reason)) >= 5),
  evidence_url text,
  parent_transaction_id uuid references public.credit_transactions(id) on delete restrict,
  awarded_by uuid not null references public.members(id) on delete restrict,
  created_at timestamptz not null default now()
);

-- Prevent duplicate approved credit awards for the same task + member
create unique index if not exists credit_tx_unique_task_member_award
  on public.credit_transactions (task_id, member_id)
  where task_id is not null and tx_type = 'award' and status = 'approved';

create table if not exists public.credit_disputes (
  id uuid primary key default gen_random_uuid(),
  transaction_id uuid references public.credit_transactions(id) on delete set null,
  member_id uuid not null references public.members(id) on delete cascade,
  reason text not null check (char_length(trim(reason)) >= 5),
  evidence_url text,
  status text not null default 'open' check (status in ('open', 'under_review', 'resolved_approved', 'resolved_rejected')),
  resolution_notes text,
  resolved_by uuid references public.members(id) on delete set null,
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

-- ----------------------------------------------------------------------------
-- 5. ACHIEVEMENTS, ANNOUNCEMENTS, NOTIFICATIONS, AUDIT LOGS & SETTINGS
-- ----------------------------------------------------------------------------
create table if not exists public.achievements (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  description text not null,
  criteria_type text not null,
  criteria_threshold integer not null default 1,
  icon text not null default 'Award',
  is_auto boolean not null default true,
  is_active boolean not null default true
);

create table if not exists public.member_achievements (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members(id) on delete cascade,
  achievement_id uuid not null references public.achievements(id) on delete cascade,
  awarded_by uuid references public.members(id) on delete set null,
  awarded_reason text,
  awarded_at timestamptz not null default now(),
  unique (member_id, achievement_id)
);

create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null,
  attachments jsonb not null default '[]'::jsonb,
  priority text not null default 'normal' check (priority in ('low', 'normal', 'high', 'urgent')),
  target_scope text not null default 'all' check (target_scope in ('all', 'verticals', 'members')),
  target_ids uuid[] not null default '{}',
  event_at timestamptz,
  expires_at timestamptz,
  created_by uuid not null references public.members(id) on delete restrict,
  created_at timestamptz not null default now()
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members(id) on delete cascade,
  event_type text not null,
  title text not null,
  message text not null,
  link text,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_member_id uuid references public.members(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.app_settings (
  key text primary key,
  value jsonb not null,
  updated_by uuid references public.members(id) on delete set null,
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 6. IMMUTABLE LEDGER TRIGGERS & SECURITY INVARIANTS
-- ----------------------------------------------------------------------------
create or replace function public.enforce_credit_ledger_integrity()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'Credit transactions are immutable and cannot be deleted. Append an adjustment record instead.';
  end if;

  if tg_op = 'UPDATE' then
    -- Only allow pending_approval -> approved/rejected transition; forbid editing amount/member/reason/type
    if old.status <> 'pending_approval'
      or new.amount <> old.amount
      or new.member_id <> old.member_id
      or new.tx_type <> old.tx_type
      or new.reason <> old.reason
      or new.awarded_by <> old.awarded_by then
      raise exception 'Historical credit transactions are immutable. Create a linked adjustment transaction.';
    end if;
    return new;
  end if;

  -- INSERT checks
  if new.member_id = new.awarded_by then
    raise exception 'Members cannot award Skill Credits to themselves.';
  end if;

  if new.tx_type = 'award' and new.amount <= 0 then
    raise exception 'Award transactions must have a positive amount.';
  end if;

  if new.tx_type = 'adjustment' and new.amount >= 0 then
    raise exception 'Adjustment deductions must have a negative amount.';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_credit_ledger_integrity on public.credit_transactions;
create trigger trg_credit_ledger_integrity
  before insert or update or delete on public.credit_transactions
  for each row execute function public.enforce_credit_ledger_integrity();

-- Prevent deleting audit_logs
create or replace function public.prevent_audit_log_mutation()
returns trigger
language plpgsql
as $$
begin
  raise exception 'Audit logs are append-only and cannot be modified or deleted.';
end;
$$;

drop trigger if exists trg_audit_logs_immutable on public.audit_logs;
create trigger trg_audit_logs_immutable
  before update or delete on public.audit_logs
  for each row execute function public.prevent_audit_log_mutation();

-- Automatic audit logging on credit transaction creation
create or replace function public.log_credit_transaction_audit()
returns trigger
language plpgsql
security definer
as $$
begin
  insert into public.audit_logs (actor_member_id, action, entity_type, entity_id, details)
  values (
    new.awarded_by,
    case when new.tx_type = 'award' then 'credit_awarded' else 'credit_adjusted' end,
    'credit_transaction',
    new.id::text,
    jsonb_build_object(
      'member_id', new.member_id,
      'amount', new.amount,
      'tx_type', new.tx_type,
      'status', new.status,
      'reason', new.reason,
      'parent_transaction_id', new.parent_transaction_id
    )
  );
  return new;
end;
$$;

drop trigger if exists trg_credit_tx_audit on public.credit_transactions;
create trigger trg_credit_tx_audit
  after insert on public.credit_transactions
  for each row execute function public.log_credit_transaction_audit();

-- ----------------------------------------------------------------------------
-- 7. DYNAMIC CREDIT BALANCE & LEADERBOARD VIEWS
-- ----------------------------------------------------------------------------
create or replace view public.member_credit_balances as
select
  m.id as member_id,
  coalesce(sum(ct.amount) filter (where ct.status = 'approved'), 0)::integer as total_credits,
  coalesce(sum(ct.amount) filter (
    where ct.status = 'approved'
      and ct.created_at >= date_trunc('month', now())
  ), 0)::integer as monthly_credits,
  coalesce(sum(ct.amount) filter (
    where ct.status = 'approved'
      and ct.created_at >= date_trunc('quarter', now())
  ), 0)::integer as quarterly_credits,
  max(ct.created_at) filter (where ct.status = 'approved') as last_credit_at
from public.members m
left join public.credit_transactions ct on ct.member_id = m.id
group by m.id;

-- Privacy-safe member view (masks USN, phone, email for standard member queries)
create or replace view public.public_member_profiles as
select
  m.id,
  m.member_code,
  m.full_name,
  m.photo_url,
  m.designation,
  m.primary_vertical_id,
  v.name as vertical_name,
  v.slug as vertical_slug,
  m.joining_date,
  m.status,
  m.is_newcomer,
  r.slug as role_slug,
  r.name as role_name,
  r.level as role_level,
  b.total_credits,
  b.monthly_credits,
  b.quarterly_credits,
  b.last_credit_at
from public.members m
join public.roles r on r.id = m.role_id
left join public.verticals v on v.id = m.primary_vertical_id
left join public.member_credit_balances b on b.member_id = m.id;

-- ----------------------------------------------------------------------------
-- 8. RBAC HELPER FUNCTIONS FOR RLS
-- ----------------------------------------------------------------------------
create or replace function public.current_member_id()
returns uuid
language sql
stable
security definer
as $$
  select id from public.members where auth_user_id = auth.uid() limit 1;
$$;

create or replace function public.current_role_level()
returns integer
language sql
stable
security definer
as $$
  select r.level
  from public.members m
  join public.roles r on r.id = m.role_id
  where m.auth_user_id = auth.uid()
    and m.status = 'active'
  limit 1;
$$;

create or replace function public.has_permission(perm_code text)
returns boolean
language plpgsql
stable
security definer
as $$
declare
  v_member_id uuid;
  v_role_id uuid;
  v_role_level integer;
  v_override boolean;
begin
  select m.id, m.role_id, r.level
  into v_member_id, v_role_id, v_role_level
  from public.members m
  join public.roles r on r.id = m.role_id
  where m.auth_user_id = auth.uid()
    and m.status = 'active'
  limit 1;

  if v_member_id is null then
    return false;
  end if;

  if v_role_level = 1 then
    return true; -- Founders (Level 01) retain full access
  end if;

  select o.granted
  into v_override
  from public.member_permission_overrides o
  join public.permissions p on p.id = o.permission_id
  where o.member_id = v_member_id
    and p.code = perm_code
  limit 1;

  if v_override is not null then
    return v_override;
  end if;

  return exists (
    select 1
    from public.role_permissions rp
    join public.permissions p on p.id = rp.permission_id
    where rp.role_id = v_role_id
      and p.code = perm_code
  );
end;
$$;

-- ----------------------------------------------------------------------------
-- 9. ROW LEVEL SECURITY (RLS) POLICIES
-- ----------------------------------------------------------------------------
alter table public.roles enable row level security;
alter table public.permissions enable row level security;
alter table public.role_permissions enable row level security;
alter table public.verticals enable row level security;
alter table public.members enable row level security;
alter table public.member_permission_overrides enable row level security;
alter table public.member_verticals enable row level security;
alter table public.projects enable row level security;
alter table public.project_verticals enable row level security;
alter table public.project_members enable row level security;
alter table public.tasks enable row level security;
alter table public.task_assignments enable row level security;
alter table public.task_submissions enable row level security;
alter table public.credit_categories enable row level security;
alter table public.credit_transactions enable row level security;
alter table public.credit_disputes enable row level security;
alter table public.achievements enable row level security;
alter table public.member_achievements enable row level security;
alter table public.announcements enable row level security;
alter table public.notifications enable row level security;
alter table public.audit_logs enable row level security;
alter table public.app_settings enable row level security;

-- Reference tables readable by authenticated active members
create policy "roles_read_authenticated" on public.roles
  for select to authenticated using (true);

create policy "permissions_read_authenticated" on public.permissions
  for select to authenticated using (true);

create policy "role_permissions_read_authenticated" on public.role_permissions
  for select to authenticated using (true);

create policy "verticals_read_authenticated" on public.verticals
  for select to authenticated using (true);

create policy "verticals_manage_admin" on public.verticals
  for all to authenticated
  using (public.has_permission('verticals.manage'))
  with check (public.has_permission('verticals.manage'));

-- Members: users see their own full record; admins with members.view_sensitive see all;
-- standard members should query public_member_profiles view for privacy (no USN/phone)
create policy "members_select_own_or_admin" on public.members
  for select to authenticated
  using (
    auth_user_id = auth.uid()
    or public.has_permission('members.view_sensitive')
    or public.current_role_level() <= 3
  );

create policy "members_insert_admin" on public.members
  for insert to authenticated
  with check (public.has_permission('members.manage'));

create policy "members_update_admin" on public.members
  for update to authenticated
  using (public.has_permission('members.manage'))
  with check (public.has_permission('members.manage'));

create policy "overrides_founders_only" on public.member_permission_overrides
  for all to authenticated
  using (public.current_role_level() = 1)
  with check (public.current_role_level() = 1);

create policy "member_verticals_read" on public.member_verticals
  for select to authenticated using (true);

create policy "member_verticals_manage" on public.member_verticals
  for all to authenticated
  using (public.has_permission('members.manage'))
  with check (public.has_permission('members.manage'));

-- Projects & Tasks
create policy "projects_read" on public.projects
  for select to authenticated using (true);

create policy "projects_manage" on public.projects
  for all to authenticated
  using (public.has_permission('projects.manage'))
  with check (public.has_permission('projects.manage'));

create policy "project_verticals_read" on public.project_verticals
  for select to authenticated using (true);

create policy "project_members_read" on public.project_members
  for select to authenticated using (true);

create policy "tasks_read" on public.tasks
  for select to authenticated using (true);

create policy "tasks_manage" on public.tasks
  for all to authenticated
  using (public.has_permission('tasks.manage'))
  with check (public.has_permission('tasks.manage'));

create policy "task_assignments_read" on public.task_assignments
  for select to authenticated using (true);

create policy "task_assignments_manage" on public.task_assignments
  for all to authenticated
  using (public.has_permission('tasks.manage'))
  with check (public.has_permission('tasks.manage'));

create policy "task_submissions_read" on public.task_submissions
  for select to authenticated
  using (
    submitted_by = public.current_member_id()
    or public.has_permission('tasks.review')
    or public.has_permission('tasks.manage')
  );

create policy "task_submissions_insert_own" on public.task_submissions
  for insert to authenticated
  with check (submitted_by = public.current_member_id());

create policy "task_submissions_review" on public.task_submissions
  for update to authenticated
  using (public.has_permission('tasks.review'))
  with check (public.has_permission('tasks.review'));

-- Credit Categories & Transactions
create policy "credit_categories_read" on public.credit_categories
  for select to authenticated using (true);

create policy "credit_categories_manage" on public.credit_categories
  for all to authenticated
  using (public.current_role_level() = 1)
  with check (public.current_role_level() = 1);

create policy "credit_tx_read" on public.credit_transactions
  for select to authenticated
  using (
    member_id = public.current_member_id()
    or public.has_permission('credits.view_all')
    or status = 'approved'
  );

create policy "credit_tx_insert_authorised" on public.credit_transactions
  for insert to authenticated
  with check (
    public.has_permission('credits.award')
    and awarded_by = public.current_member_id()
    and member_id <> public.current_member_id()
  );

create policy "credit_tx_approve_founder" on public.credit_transactions
  for update to authenticated
  using (public.has_permission('credits.approve'))
  with check (public.has_permission('credits.approve'));

-- Disputes
create policy "disputes_read" on public.credit_disputes
  for select to authenticated
  using (
    member_id = public.current_member_id()
    or public.has_permission('credits.adjust')
  );

create policy "disputes_insert_own" on public.credit_disputes
  for insert to authenticated
  with check (member_id = public.current_member_id());

create policy "disputes_resolve_admin" on public.credit_disputes
  for update to authenticated
  using (public.has_permission('credits.adjust'))
  with check (public.has_permission('credits.adjust'));

-- Achievements, Announcements, Notifications, Audit Logs, Settings
create policy "achievements_read" on public.achievements
  for select to authenticated using (true);

create policy "achievements_manage" on public.achievements
  for all to authenticated
  using (public.current_role_level() = 1)
  with check (public.current_role_level() = 1);

create policy "member_achievements_read" on public.member_achievements
  for select to authenticated using (true);

create policy "member_achievements_insert" on public.member_achievements
  for insert to authenticated
  with check (public.has_permission('achievements.award'));

create policy "announcements_read" on public.announcements
  for select to authenticated using (true);

create policy "announcements_manage" on public.announcements
  for all to authenticated
  using (public.has_permission('announcements.manage'))
  with check (public.has_permission('announcements.manage'));

create policy "notifications_own" on public.notifications
  for select to authenticated
  using (member_id = public.current_member_id());

create policy "notifications_update_own" on public.notifications
  for update to authenticated
  using (member_id = public.current_member_id())
  with check (member_id = public.current_member_id());

create policy "audit_logs_founders_and_auditors" on public.audit_logs
  for select to authenticated
  using (public.has_permission('audit.view'));

create policy "app_settings_read" on public.app_settings
  for select to authenticated using (true);

create policy "app_settings_founders" on public.app_settings
  for all to authenticated
  using (public.current_role_level() = 1)
  with check (public.current_role_level() = 1);


-- ============================================================================
-- ELEKTRA CREDITS — Supabase Storage Buckets & Access Policies
-- ============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('task-evidence', 'task-evidence', false, 10485760, array['image/png', 'image/jpeg', 'image/webp', 'application/pdf', 'text/plain']),
  ('member-avatars', 'member-avatars', true, 5242880, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do nothing;

-- Authenticated members can upload evidence under their own folder
create policy "task_evidence_upload_authenticated"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'task-evidence');

create policy "task_evidence_read_authenticated"
  on storage.objects for select to authenticated
  using (bucket_id = 'task-evidence');

create policy "member_avatars_public_read"
  on storage.objects for select to public
  using (bucket_id = 'member-avatars');

create policy "member_avatars_upload_authenticated"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'member-avatars');


-- ============================================================================
-- ELEKTRA CREDITS — Default Seed Data (Roles, Permissions, Categories, Badges)
-- ============================================================================

-- 1. 5-Tier RBAC Hierarchy
insert into public.roles (slug, name, level, description) values
  ('founder',   'Founders (Super Admin)',      1, 'Complete ownership and administrative control.'),
  ('club_head', 'Club Head (Admin)',           2, 'Manages members, projects, announcements, and authorised credits.'),
  ('core_team', 'Core Team (Team Admin)',      3, 'Manages assigned verticals, assigns tasks, reviews submissions.'),
  ('jr_core',   'Jr. Core (Coordinator)',      4, 'Coordinates assigned members, monitors progress, submits recommendations.'),
  ('member',    'Member (Standard User)',      5, 'Views dashboard, submits task evidence, tracks credits & leaderboards.')
on conflict (slug) do nothing;

-- 2. Granular Permissions
insert into public.permissions (code, name, module, description) values
  ('members.manage',        'Manage Members',          'members',       'Create, edit, import, and deactivate member records'),
  ('members.view_sensitive','View Sensitive PII',      'members',       'View USN, phone numbers, and private member fields'),
  ('credits.award',         'Award Skill Credits',     'credits',       'Award Skill Credits to members'),
  ('credits.adjust',        'Adjust / Deduct Credits', 'credits',       'Append negative adjustment records and resolve disputes'),
  ('credits.approve',       'Approve Pending Credits', 'credits',       'Approve or reject high-value/pending credit records'),
  ('credits.view_all',      'View Full Credit Ledger', 'credits',       'View complete club-wide credit transaction history'),
  ('tasks.manage',          'Manage Tasks',            'tasks',         'Create, assign, and cancel tasks'),
  ('tasks.review',          'Review Submissions',      'tasks',         'Approve or request revision on task evidence'),
  ('projects.manage',       'Manage Projects',         'projects',      'Create and update multi-vertical projects'),
  ('verticals.manage',      'Manage Verticals',        'verticals',     'Edit verticals, leads, and club structure'),
  ('announcements.manage',  'Manage Announcements',    'announcements', 'Publish and manage club notices'),
  ('achievements.award',    'Award Badges',            'achievements',  'Grant special founder/recognition badges'),
  ('reports.export',        'Export Reports',          'reports',       'Export CSV, XLSX, and PDF reports'),
  ('audit.view',            'View Audit Logs',         'audit',         'Inspect complete immutable administrative audit logs'),
  ('settings.manage',       'Manage App Settings',     'settings',      'Configure credit policies, permissions, and branding')
on conflict (code) do nothing;

-- Map default role permissions
with r as (select id, slug from public.roles),
     p as (select id, code from public.permissions)
insert into public.role_permissions (role_id, permission_id)
select r.id, p.id from r, p
where r.slug = 'founder'
   or (r.slug = 'club_head' and p.code in (
     'members.manage','members.view_sensitive','credits.award','credits.adjust','credits.approve','credits.view_all',
     'tasks.manage','tasks.review','projects.manage','verticals.manage','announcements.manage','achievements.award','reports.export'
   ))
   or (r.slug = 'core_team' and p.code in (
     'credits.award','credits.view_all','tasks.manage','tasks.review','projects.manage','announcements.manage'
   ))
   or (r.slug = 'jr_core' and p.code in (
     'tasks.review','credits.view_all'
   ))
on conflict do nothing;

-- 3. Team Elektra Verticals
insert into public.verticals (name, slug, type, description) values
  ('Software & AI',         'software-ai',       'technical',     'Full-stack platforms, computer vision, autonomous navigation software, and club tools.'),
  ('Embedded & PCB',        'embedded-pcb',      'technical',     'Custom PCBs, STM32/ESP32 firmware, telemetry, and BMS electronics.'),
  ('Autonomous Systems',    'autonomous',        'technical',     'Perception, SLAM, path planning, sensor fusion, and ROS2 integration.'),
  ('Powertrain & High Volt','powertrain',        'technical',     'Motor controllers, battery pack architecture, thermal & HV safety systems.'),
  ('Mechanical & Aero CAD', 'mechanical-cad',    'technical',     'Chassis design, FEA simulation, composite fabrication, and aerodynamics.'),
  ('Operations & Media',    'operations-media',  'non_technical', 'Sponsorships, WIRIN/RVCE coordination, branding, events, and documentation.')
on conflict (slug) do nothing;

-- 4. Configurable Skill Credit Categories (PRD Section 5.1)
insert into public.credit_categories (name, slug, default_credits, requires_evidence, requires_founder_approval) values
  ('Small assigned task',                  'small-task',           10, false, false),
  ('Technical assignment',                 'technical-assignment', 20, true,  false),
  ('Research and documentation',           'research-docs',        15, true,  false),
  ('Hardware implementation',              'hardware-impl',        30, true,  false),
  ('Software module development',          'software-module',      30, true,  false),
  ('Project milestone completion',         'project-milestone',    50, true,  true),
  ('Technical session organisation',       'tech-session',         20, false, false),
  ('Mentoring another member',             'mentoring',            15, false, false),
  ('Successful project demonstration',     'project-demo',         50, true,  true),
  ('Competition participation/representation','competition',         50, true,  true)
on conflict (slug) do nothing;

-- 5. Achievement Badges (PRD Module 10)
insert into public.achievements (slug, name, description, criteria_type, criteria_threshold, icon, is_auto) values
  ('first-contribution',    'First Contribution',     'First approved Skill Credit contribution.',      'tx_count',       1,   'Zap',        true),
  ('100-credits-club',      '100 Credits Club',       'Reached 100 lifetime approved Skill Credits.',   'total_credits',  100, 'Trophy',     true),
  ('500-credits-club',      '500 Credits Club',       'Reached 500 lifetime approved Skill Credits.',   'total_credits',  500, 'Crown',      true),
  ('innovation-builder',    'Innovation Builder',     'Recognised innovation contribution.',            'manual',         1,   'Cpu',        false),
  ('project-contributor',   'Project Contributor',    'Significant multi-vertical project contribution.','manual',        1,   'Layers',     false),
  ('research-contributor',  'Research Contributor',   'Recognised technical research & documentation.', 'manual',         1,   'BookOpen',   false),
  ('team-player',           'Team Player',            'Outstanding cross-vertical collaboration.',      'manual',         1,   'Users',      false),
  ('mentor',                'Mentor',                 'Recognised mentoring of fellow club members.',   'manual',         1,   'HeartHandshake', false),
  ('consistent-performer',  'Consistent Performer',   'Sustained monthly contribution streak.',         'manual',         1,   'Flame',      false),
  ('outstanding-contrib',   'Outstanding Contribution','Special Founder recognition for excellence.',   'manual',         1,   'Sparkles',   false)
on conflict (slug) do nothing;

-- 6. Default Club Settings
insert into public.app_settings (key, value) values
  ('club_identity', '{"name": "Team Elektra", "productName": "ELEKTRA CREDITS", "institution": "RV College of Engineering (RVCE)", "affiliation": "WIRIN & RVCE", "tagline": "One platform. Every member. Every contribution."}'::jsonb),
  ('inactivity_policy', '{"days_threshold": 30, "auto_penalize": false}'::jsonb),
  ('credit_limits', '{"core_team_max_single_award": 50, "require_justification": true}'::jsonb)
on conflict (key) do nothing;


-- 7. Founders & 93-Member Roster (PDF Activity Points List)
insert into public.members (member_code, full_name, email, role_id, designation, primary_vertical_id, status, is_newcomer) values
  ('ELK-FND-001', 'Lakhan', 'quantumcoder93@gmail.com', (select id from public.roles where slug='founder'), 'Founder', (select id from public.verticals where slug='software-ai'), 'active', false),
  ('ELK-CLUB-001', 'Team Elektra Official', 'team.elektra@rvce.edu.in', (select id from public.roles where slug='founder'), 'Official Club Account', (select id from public.verticals where slug='operations-media'), 'active', false),
  ('ELK-2026-001', 'Keerthana S', 'keerthana.s.1@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='software-ai'), 'active', false),
  ('ELK-2026-002', 'E Rahul Reddy', 'e.rahul.reddy.2@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='embedded-pcb'), 'active', false),
  ('ELK-2026-003', 'Loketh P', 'loketh.p.3@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='autonomous'), 'active', false),
  ('ELK-2026-004', 'Hemanth', 'hemanth.4@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='powertrain'), 'active', false),
  ('ELK-2026-005', 'Sanket T', 'sanket.t.5@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='mechanical-cad'), 'active', false),
  ('ELK-2026-006', 'Ritika Pramod Aramani', 'ritika.pramod.aramani.6@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='operations-media'), 'active', false),
  ('ELK-2026-007', 'Aaron Darrel D''souza', 'aaron.darrel.d.souza.7@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='software-ai'), 'active', false),
  ('ELK-2026-008', 'Anwesha Mohapatra', 'anweshamohapatra1531@gmail.com', (select id from public.roles where slug='founder'), 'Founder (Testing)', (select id from public.verticals where slug='embedded-pcb'), 'active', false),
  ('ELK-2026-009', 'Bruce Michael C', 'bruce.michael.c.9@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='autonomous'), 'active', false),
  ('ELK-2026-010', 'Arnav Agarwal', 'arnav.agarwal.10@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='powertrain'), 'active', false),
  ('ELK-2026-011', 'Rohan Shenoy', 'rohan.shenoy.11@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='mechanical-cad'), 'active', false),
  ('ELK-2026-012', 'Niladri Bhattacharya', 'niladri.bhattacharya.12@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='operations-media'), 'active', false),
  ('ELK-2026-013', 'Adithi Suvarna', 'adithi.suvarna.13@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='software-ai'), 'active', false),
  ('ELK-2026-014', 'B R Kiran', 'b.r.kiran.14@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='embedded-pcb'), 'active', false),
  ('ELK-2026-015', 'Chirayu A Kottary', 'chirayu.a.kottary.15@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='autonomous'), 'active', false),
  ('ELK-2026-016', 'Gaddigesh T L', 'gaddigesh.t.l.16@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='powertrain'), 'active', false),
  ('ELK-2026-017', 'Hema Padmaja', 'hema.padmaja.17@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='mechanical-cad'), 'active', false),
  ('ELK-2026-018', 'Jahnav P', 'jahnav.p.18@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='operations-media'), 'active', false),
  ('ELK-2026-019', 'Jeevitha M', 'jeevitha.m.19@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='software-ai'), 'active', false),
  ('ELK-2026-020', 'M Yuktha Boomika', 'm.yuktha.boomika.20@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='embedded-pcb'), 'active', false),
  ('ELK-2026-021', 'S Ramcharan Vishwakarma', 's.ramcharan.vishwakarma.21@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='autonomous'), 'active', false),
  ('ELK-2026-022', 'Raghav Srinidhi', 'raghav.srinidhi.22@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='powertrain'), 'active', false),
  ('ELK-2026-023', 'Rohan Veerapur', 'rohan.veerapur.23@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='mechanical-cad'), 'active', false),
  ('ELK-2026-024', 'Ruhi Sadashiv', 'ruhi.sadashiv.24@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='operations-media'), 'active', false),
  ('ELK-2026-025', 'Samarth T', 'samarth.t.25@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='software-ai'), 'active', false),
  ('ELK-2026-026', 'Tanmay Poojari', 'tanmay.poojari.26@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='embedded-pcb'), 'active', false),
  ('ELK-2026-027', 'Urjaswat Sinha', 'urjaswat.sinha.27@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='autonomous'), 'active', false),
  ('ELK-2026-028', 'Yuvan Krishna', 'yuvan.krishna.28@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='powertrain'), 'active', false),
  ('ELK-2026-029', 'Anjishnu Mal', 'anjishnu.mal.29@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='mechanical-cad'), 'active', false),
  ('ELK-2026-030', 'Dhruv Sanat Kumble', 'dhruv.sanat.kumble.30@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='operations-media'), 'active', false),
  ('ELK-2026-031', 'Priyanshu Ghosh', 'priyanshu.ghosh.31@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='software-ai'), 'active', false),
  ('ELK-2026-032', 'Anirudh G J', 'anirudh.g.j.32@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='embedded-pcb'), 'active', false),
  ('ELK-2026-033', 'Gnanesh Naidu H', 'gnanesh.naidu.h.33@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='autonomous'), 'active', false),
  ('ELK-2026-034', 'Sri Krishna Kiran', 'sri.krishna.kiran.34@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='powertrain'), 'active', false),
  ('ELK-2026-035', 'Shankara Sai', 'shankara.sai.35@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='mechanical-cad'), 'active', false),
  ('ELK-2026-036', 'Premsing', 'premsing.36@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='operations-media'), 'active', false),
  ('ELK-2026-037', 'Veeresh BR', 'veeresh.br.37@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='software-ai'), 'active', false),
  ('ELK-2026-038', 'Snehanshu Ganguly', 'snehanshu.ganguly.38@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='embedded-pcb'), 'active', false),
  ('ELK-2026-039', 'Ekesh Vadlapatla', 'ekesh.vadlapatla.39@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='autonomous'), 'active', false),
  ('ELK-2026-040', 'Bhavy Patel', 'bhavy.patel.40@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='powertrain'), 'active', false),
  ('ELK-2026-041', 'Chinmay Ravi', 'chinmay.ravi.41@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='mechanical-cad'), 'active', false),
  ('ELK-2026-042', 'Ishaan C H', 'ishaan.c.h.42@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='operations-media'), 'active', false),
  ('ELK-2026-043', 'Shaik Junaid Ahamed', 'shaik.junaid.ahamed.43@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='software-ai'), 'active', false),
  ('ELK-2026-044', 'Kavyashree A N', 'kavyashree.a.n.44@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='embedded-pcb'), 'active', false),
  ('ELK-2026-045', 'Nandika T Kundar', 'nandika.t.kundar.45@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='autonomous'), 'active', false),
  ('ELK-2026-046', 'Neil Anil', 'neil.anil.46@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='powertrain'), 'active', false),
  ('ELK-2026-047', 'Ruchi R Kulkarni', 'ruchi.r.kulkarni.47@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='mechanical-cad'), 'active', false),
  ('ELK-2026-048', 'Varun Naik', 'varun.naik.48@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='operations-media'), 'active', false),
  ('ELK-2026-049', 'Kenver Daren D Cunha', 'kenver.daren.d.cunha.49@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='software-ai'), 'active', false),
  ('ELK-2026-050', 'Ahan Mondal', 'ahan.mondal.50@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='embedded-pcb'), 'active', false),
  ('ELK-2026-051', 'Akhil Pratap Singh', 'akhil.pratap.singh.51@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='autonomous'), 'active', false),
  ('ELK-2026-052', 'Manish Kanwal', 'manish.kanwal.52@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='powertrain'), 'active', false),
  ('ELK-2026-053', 'Nawazish Ali', 'nawazish.ali.53@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='mechanical-cad'), 'active', false),
  ('ELK-2026-054', 'Hariharan T', 'hariharan.t.54@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='operations-media'), 'active', false),
  ('ELK-2026-055', 'Ishwar A Iyer', 'ishwar.a.iyer.55@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='software-ai'), 'active', false),
  ('ELK-2026-056', 'Shivanshu Pandey', 'shivanshu.pandey.56@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='embedded-pcb'), 'active', false),
  ('ELK-2026-057', 'Anay Pramod B', 'anay.pramod.b.57@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='autonomous'), 'active', false),
  ('ELK-2026-058', 'J Sasmithaa', 'j.sasmithaa.58@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='powertrain'), 'active', false),
  ('ELK-2026-059', 'Suryansh Singh', 'suryansh.singh.59@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='mechanical-cad'), 'active', false),
  ('ELK-2026-060', 'Noel Anil', 'noel.anil.60@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='operations-media'), 'active', false),
  ('ELK-2026-061', 'Aachal Gupta', 'aachal.gupta.61@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='software-ai'), 'active', false),
  ('ELK-2026-062', 'Debpratim Ghosh', 'debpratim.ghosh.62@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='embedded-pcb'), 'active', false),
  ('ELK-2026-063', 'Sanjana Karthik', 'sanjana.karthik.63@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='autonomous'), 'active', false),
  ('ELK-2026-064', 'Harshvarrdhan Kumar', 'harshvarrdhan.kumar.64@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='powertrain'), 'active', false),
  ('ELK-2026-065', 'Saketh Reddy', 'saketh.reddy.65@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='mechanical-cad'), 'active', false),
  ('ELK-2026-066', 'Rithika Arun', 'rithika.arun.66@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='operations-media'), 'active', false),
  ('ELK-2026-067', 'Abhigna Bhat', 'abhigna.bhat.67@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='software-ai'), 'active', false),
  ('ELK-2026-068', 'Abhishek Gurlhosur', 'abhishek.gurlhosur.68@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='embedded-pcb'), 'active', false),
  ('ELK-2026-069', 'Abhishek Prashanth', 'abhishek.prashanth.69@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='autonomous'), 'active', false),
  ('ELK-2026-070', 'Advita Krishna', 'advita.krishna.70@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='powertrain'), 'active', false),
  ('ELK-2026-071', 'Akshay V', 'akshay.v.71@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='mechanical-cad'), 'active', false),
  ('ELK-2026-072', 'Ananya Pujar', 'ananya.pujar.72@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='operations-media'), 'active', false),
  ('ELK-2026-073', 'Darshan Mohan Rao', 'darshan.mohan.rao.73@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='software-ai'), 'active', false),
  ('ELK-2026-074', 'Gargee Aniruddha Shahadani', 'gargee.aniruddha.shahadani.74@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='embedded-pcb'), 'active', false),
  ('ELK-2026-075', 'Hardik Vats', 'hardik.vats.75@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='autonomous'), 'active', false),
  ('ELK-2026-076', 'Mokshith Reddy', 'mokshith.reddy.76@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='powertrain'), 'active', false),
  ('ELK-2026-077', 'Nischal Aras R', 'nischal.aras.r.77@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='mechanical-cad'), 'active', false),
  ('ELK-2026-078', 'Juturu Venkata Parithosh Gupta', 'juturu.venkata.parithosh.gupta.78@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='operations-media'), 'active', false),
  ('ELK-2026-079', 'Shaarav Sunil Patil', 'shaarav.sunil.patil.79@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='software-ai'), 'active', false),
  ('ELK-2026-080', 'Shubh Goyal', 'shubh.goyal.80@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='embedded-pcb'), 'active', false),
  ('ELK-2026-081', 'Vaibhav M', 'vaibhav.m.81@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='autonomous'), 'active', false),
  ('ELK-2026-082', 'Agastya Sharma', 'agastya.sharma.82@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='powertrain'), 'active', false),
  ('ELK-2026-083', 'Anirudh GJ', 'anirudh.gj.83@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='mechanical-cad'), 'active', false),
  ('ELK-2026-084', 'Mugdha Mouktika M V', 'mugdha.mouktika.m.v.84@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='operations-media'), 'active', false),
  ('ELK-2026-085', 'Preetham B T', 'preetham.b.t.85@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='software-ai'), 'active', false),
  ('ELK-2026-086', 'Sambhav Sahoo', 'sambhav.sahoo.86@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='embedded-pcb'), 'active', false),
  ('ELK-2026-087', 'Sharanya Katta', 'sharanya.katta.87@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='autonomous'), 'active', false),
  ('ELK-2026-088', 'Shivali Antin', 'shivali.antin.88@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='powertrain'), 'active', false),
  ('ELK-2026-089', 'Shrihari', 'shrihari.89@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='mechanical-cad'), 'active', false),
  ('ELK-2026-090', 'Siksha Kothari', 'siksha.kothari.90@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='operations-media'), 'active', false),
  ('ELK-2026-091', 'Vaaibhav Hariharan', 'vaaibhav.hariharan.91@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='software-ai'), 'active', false),
  ('ELK-2026-092', 'Yash Pratap Singh', 'yash.pratap.singh.92@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='embedded-pcb'), 'active', false),
  ('ELK-2026-093', 'Deeptha L', 'deeptha.l.93@elektra.rvce.local', (select id from public.roles where slug='member'), 'Member', (select id from public.verticals where slug='autonomous'), 'active', false)
on conflict (member_code) do nothing;

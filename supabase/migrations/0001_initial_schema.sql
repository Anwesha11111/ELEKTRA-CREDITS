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

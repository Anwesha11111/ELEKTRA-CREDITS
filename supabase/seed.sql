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

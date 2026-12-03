import {
  Achievement,
  Announcement,
  AuditLog,
  ClubIdentitySettings,
  CreditCategory,
  CreditDispute,
  CreditTransaction,
  Member,
  MemberAchievement,
  NotificationItem,
  Project,
  Task,
  Vertical,
} from "@/types/elektra";

export const SEED_VERTICALS: Vertical[] = [
  {
    id: "vert-software",
    name: "Software & AI",
    slug: "software-ai",
    type: "technical",
    description:
      "Full-stack internal platforms, computer vision perception pipelines, ROS2 autonomy, and telemetry dashboards.",
    lead_member_id: "mem-founder-lakhan",
  },
  {
    id: "vert-embedded",
    name: "Embedded & PCB",
    slug: "embedded-pcb",
    type: "technical",
    description:
      "Multi-layer PCB architecture, STM32/ESP32 firmware, CAN bus telemetry, and BMS sensing hardware.",
    lead_member_id: null,
  },
  {
    id: "vert-autonomous",
    name: "Autonomous Systems",
    slug: "autonomous",
    type: "technical",
    description:
      "LiDAR/camera sensor fusion, SLAM mapping, path planning, and real-time control loops.",
    lead_member_id: null,
  },
  {
    id: "vert-powertrain",
    name: "Powertrain & High Volt",
    slug: "powertrain",
    type: "technical",
    description:
      "Traction motor integration, battery pack thermal design, HV safety interlocks, and inverter tuning.",
    lead_member_id: null,
  },
  {
    id: "vert-mech",
    name: "Mechanical & Aero CAD",
    slug: "mechanical-cad",
    type: "technical",
    description:
      "Tubular & monocoque chassis design, FEA structural validation, suspension kinematics, and aero composites.",
    lead_member_id: null,
  },
  {
    id: "vert-ops",
    name: "Operations & Media",
    slug: "operations-media",
    type: "non_technical",
    description:
      "Corporate sponsorships, WIRIN/RVCE coordination, competition logistics, media production, and outreach.",
    lead_member_id: null,
  },
];

const PDF_MEMBER_NAMES: string[] = [
  "Keerthana S",
  "E Rahul Reddy",
  "Loketh P",
  "Hemanth",
  "Sanket T",
  "Ritika Pramod Aramani",
  "Aaron Darrel D'souza",
  "Anwesha Mohapatra",
  "Bruce Michael C",
  "Arnav Agarwal",
  "Rohan Shenoy",
  "Niladri Bhattacharya",
  "Adithi Suvarna",
  "B R Kiran",
  "Chirayu A Kottary",
  "Gaddigesh T L",
  "Hema Padmaja",
  "Jahnav P",
  "Jeevitha M",
  "M Yuktha Boomika",
  "S Ramcharan Vishwakarma",
  "Raghav Srinidhi",
  "Rohan Veerapur",
  "Ruhi Sadashiv",
  "Samarth T",
  "Tanmay Poojari",
  "Urjaswat Sinha",
  "Yuvan Krishna",
  "Anjishnu Mal",
  "Dhruv Sanat Kumble",
  "Priyanshu Ghosh",
  "Anirudh G J",
  "Gnanesh Naidu H",
  "Sri Krishna Kiran",
  "Shankara Sai",
  "Premsing",
  "Veeresh BR",
  "Snehanshu Ganguly",
  "Ekesh Vadlapatla",
  "Bhavy Patel",
  "Chinmay Ravi",
  "Ishaan C H",
  "Shaik Junaid Ahamed",
  "Kavyashree A N",
  "Nandika T Kundar",
  "Neil Anil",
  "Ruchi R Kulkarni",
  "Varun Naik",
  "Kenver Daren D Cunha",
  "Ahan Mondal",
  "Akhil Pratap Singh",
  "Manish Kanwal",
  "Nawazish Ali",
  "Hariharan T",
  "Ishwar A Iyer",
  "Shivanshu Pandey",
  "Anay Pramod B",
  "J Sasmithaa",
  "Suryansh Singh",
  "Noel Anil",
  "Aachal Gupta",
  "Debpratim Ghosh",
  "Sanjana Karthik",
  "Harshvarrdhan Kumar",
  "Saketh Reddy",
  "Rithika Arun",
  "Abhigna Bhat",
  "Abhishek Gurlhosur",
  "Abhishek Prashanth",
  "Advita Krishna",
  "Akshay V",
  "Ananya Pujar",
  "Darshan Mohan Rao",
  "Gargee Aniruddha Shahadani",
  "Hardik Vats",
  "Mokshith Reddy",
  "Nischal Aras R",
  "Juturu Venkata Parithosh Gupta",
  "Shaarav Sunil Patil",
  "Shubh Goyal",
  "Vaibhav M",
  "Agastya Sharma",
  "Anirudh GJ",
  "Mugdha Mouktika M V",
  "Preetham B T",
  "Sambhav Sahoo",
  "Sharanya Katta",
  "Shivali Antin",
  "Shrihari",
  "Siksha Kothari",
  "Vaaibhav Hariharan",
  "Yash Pratap Singh",
  "Deeptha L",
];

const nowIso = new Date().toISOString();
const today = nowIso.slice(0, 10);

const slugifyEmailPart = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ".")
    .replace(/^\.+|\.+$/g, "");

export const FOUNDER_MEMBERS: Member[] = [
  {
    id: "mem-founder-lakhan",
    member_code: "ELK-FND-001",
    full_name: "Lakhan",
    usn: null,
    email: "quantumcoder93@gmail.com",
    phone: null,
    photo_url: null,
    role_slug: "founder",
    role_level: 1,
    designation: "Founder",
    primary_vertical_id: "vert-software",
    joining_date: today,
    status: "active",
    is_newcomer: false,
    last_active_at: nowIso,
  },
  {
    id: "mem-founder-club",
    member_code: "ELK-CLUB-001",
    full_name: "Team Elektra Official",
    usn: null,
    email: "team.elektra@rvce.edu.in",
    phone: null,
    photo_url: null,
    role_slug: "founder",
    role_level: 1,
    designation: "Official Club Account",
    primary_vertical_id: "vert-ops",
    joining_date: today,
    status: "active",
    is_newcomer: false,
    last_active_at: nowIso,
  },
];

export const PDF_ROSTER_MEMBERS: Member[] = PDF_MEMBER_NAMES.map((name, index) => {
  const sl = index + 1;
  const code = `ELK-2026-${String(sl).padStart(3, "0")}`;
  const isAnwesha = name.toLowerCase() === "anwesha mohapatra";

  return {
    id: isAnwesha ? "mem-founder-anwesha" : `mem-roster-${String(sl).padStart(3, "0")}`,
    member_code: code,
    full_name: name,
    usn: null,
    email: isAnwesha
      ? "anweshamohapatra1531@gmail.com"
      : `${slugifyEmailPart(name)}.${sl}@elektra.rvce.local`,
    phone: null,
    photo_url: null,
    role_slug: isAnwesha ? "founder" : "member",
    role_level: isAnwesha ? 1 : 5,
    designation: isAnwesha ? "Founder (Testing)" : "Member",
    primary_vertical_id: SEED_VERTICALS[index % SEED_VERTICALS.length].id,
    joining_date: today,
    status: "active",
    is_newcomer: false,
    last_active_at: nowIso,
  };
});

export const SEED_MEMBERS: Member[] = [...FOUNDER_MEMBERS, ...PDF_ROSTER_MEMBERS];

export const SEED_CATEGORIES: CreditCategory[] = [
  { id: "cat-1", name: "Small assigned task", slug: "small-task", default_credits: 10, requires_evidence: false, requires_founder_approval: false, is_active: true },
  { id: "cat-2", name: "Technical assignment", slug: "technical-assignment", default_credits: 20, requires_evidence: true, requires_founder_approval: false, is_active: true },
  { id: "cat-3", name: "Research and documentation", slug: "research-docs", default_credits: 15, requires_evidence: true, requires_founder_approval: false, is_active: true },
  { id: "cat-4", name: "Hardware implementation", slug: "hardware-impl", default_credits: 30, requires_evidence: true, requires_founder_approval: false, is_active: true },
  { id: "cat-5", name: "Software module development", slug: "software-module", default_credits: 30, requires_evidence: true, requires_founder_approval: false, is_active: true },
  { id: "cat-6", name: "Project milestone completion", slug: "project-milestone", default_credits: 50, requires_evidence: true, requires_founder_approval: true, is_active: true },
  { id: "cat-7", name: "Technical session organisation", slug: "tech-session", default_credits: 20, requires_evidence: false, requires_founder_approval: false, is_active: true },
  { id: "cat-8", name: "Mentoring another member", slug: "mentoring", default_credits: 15, requires_evidence: false, requires_founder_approval: false, is_active: true },
  { id: "cat-9", name: "Successful project demonstration", slug: "project-demo", default_credits: 50, requires_evidence: true, requires_founder_approval: true, is_active: true },
  { id: "cat-10", name: "Competition participation or representation", slug: "competition", default_credits: 50, requires_evidence: true, requires_founder_approval: true, is_active: true },
];

export const SEED_PROJECTS: Project[] = [
  {
    id: "proj-1",
    name: "WIRIN Autonomous Rover v3",
    description: "Next-generation autonomous electric rover built in collaboration with WIRIN & RVCE.",
    category: "Flagship Vehicle",
    status: "active",
    vertical_ids: ["vert-autonomous", "vert-software", "vert-embedded", "vert-powertrain", "vert-mech"],
    leader_member_id: "mem-founder-lakhan",
    member_ids: ["mem-founder-lakhan", "mem-founder-anwesha"],
    start_date: today,
    expected_completion_date: "2027-03-15",
    milestones: [
      { id: "ms-1", title: "Architecture & Kickoff", completed: false, due_date: "2027-01-15" },
    ],
    resources: [],
  },
  {
    id: "proj-2",
    name: "ELEKTRA CREDITS Platform",
    description: "Internal Member Intelligence, Skill Credits Ledger, and Task Management web platform.",
    category: "Internal Software",
    status: "active",
    vertical_ids: ["vert-software", "vert-ops"],
    leader_member_id: "mem-founder-anwesha",
    member_ids: ["mem-founder-lakhan", "mem-founder-anwesha", "mem-founder-club"],
    start_date: today,
    expected_completion_date: "2026-12-31",
    milestones: [
      { id: "ms-2", title: "Club-wide Member Rollout", completed: false, due_date: "2026-12-20" },
    ],
    resources: [],
  },
];

export const SEED_TASKS: Task[] = [];
export const SEED_TRANSACTIONS: CreditTransaction[] = [];
export const SEED_DISPUTES: CreditDispute[] = [];

export const SEED_ACHIEVEMENTS: Achievement[] = [
  { id: "ach-1", slug: "first-contribution", name: "First Contribution", description: "First approved Skill Credit contribution.", criteria_type: "tx_count", criteria_threshold: 1, icon: "Zap", is_auto: true, is_active: true },
  { id: "ach-2", slug: "100-credits-club", name: "100 Credits Club", description: "Reached 100 lifetime approved Skill Credits.", criteria_type: "total_credits", criteria_threshold: 100, icon: "Trophy", is_auto: true, is_active: true },
  { id: "ach-3", slug: "500-credits-club", name: "500 Credits Club", description: "Reached 500 lifetime approved Skill Credits.", criteria_type: "total_credits", criteria_threshold: 500, icon: "Crown", is_auto: true, is_active: true },
  { id: "ach-4", slug: "innovation-builder", name: "Innovation Builder", description: "Recognised innovation contribution.", criteria_type: "manual", criteria_threshold: 1, icon: "Cpu", is_auto: false, is_active: true },
  { id: "ach-5", slug: "project-contributor", name: "Project Contributor", description: "Significant multi-vertical project contribution.", criteria_type: "manual", criteria_threshold: 1, icon: "Layers", is_auto: false, is_active: true },
  { id: "ach-6", slug: "research-contributor", name: "Research Contributor", description: "Recognised technical research & documentation.", criteria_type: "manual", criteria_threshold: 1, icon: "BookOpen", is_auto: false, is_active: true },
  { id: "ach-7", slug: "team-player", name: "Team Player", description: "Outstanding cross-vertical collaboration.", criteria_type: "manual", criteria_threshold: 1, icon: "Users", is_auto: false, is_active: true },
  { id: "ach-8", slug: "mentor", name: "Mentor", description: "Recognised mentoring of fellow club members.", criteria_type: "manual", criteria_threshold: 1, icon: "HeartHandshake", is_auto: false, is_active: true },
  { id: "ach-9", slug: "consistent-performer", name: "Consistent Performer", description: "Sustained monthly contribution streak.", criteria_type: "manual", criteria_threshold: 1, icon: "Flame", is_auto: false, is_active: true },
  { id: "ach-10", slug: "outstanding-contrib", name: "Outstanding Contribution", description: "Special Founder recognition for excellence.", criteria_type: "manual", criteria_threshold: 1, icon: "Sparkles", is_auto: false, is_active: true },
];

export const SEED_MEMBER_ACHIEVEMENTS: MemberAchievement[] = [];

export const SEED_ANNOUNCEMENTS: Announcement[] = [
  {
    id: "ann-1",
    title: "ELEKTRA CREDITS Live for Team Elektra",
    description: "All 93 registered members are loaded and ready to earn Skill Credits for verified tasks and project contributions.",
    priority: "normal",
    target_scope: "all",
    target_ids: [],
    event_at: null,
    expires_at: null,
    created_by: "mem-founder-lakhan",
    created_at: nowIso,
  },
];

export const SEED_NOTIFICATIONS: NotificationItem[] = [];
export const SEED_AUDIT_LOGS: AuditLog[] = [];

export const SEED_SETTINGS: ClubIdentitySettings = {
  name: "Team Elektra",
  productName: "ELEKTRA CREDITS",
  institution: "RV College of Engineering (RVCE), Bengaluru",
  affiliation: "WIRIN — Wipro-IISc Research and Innovation Network & RVCE",
  tagline: "One platform. Every member. Every contribution.",
  about:
    "Team Elektra is RVCE's flagship autonomous electric mobility and robotics engineering collective, uniting hardware, embedded systems, AI perception, software, and operations under a merit-first engineering culture.",
  vision:
    "Build reliable, high-performance autonomous electric platforms while creating a transparent, accountable, opportunity-driven student engineering community.",
  mission:
    "Make every technical and non-technical contribution visible, traceable, and fairly rewarded through Skill Credits, structured mentorship, and multi-vertical collaboration.",
  facultyAdvisors: [
    { name: "RVCE Faculty Advisor", role: "Chief Faculty Advisor", department: "RV College of Engineering" },
  ],
  contactEmail: "team.elektra@rvce.edu.in",
  socialLinks: [
    { label: "GitHub", url: "https://github.com/team-elektra" },
    { label: "LinkedIn", url: "https://linkedin.com/company/team-elektra-rvce" },
    { label: "Instagram", url: "https://instagram.com/teamelektrarvce" },
  ],
  inactivityDaysThreshold: 30,
  founderApprovalThreshold: 50,
};

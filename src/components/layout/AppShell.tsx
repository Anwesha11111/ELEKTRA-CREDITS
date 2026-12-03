"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Bell,
  Building2,
  CheckCheck,
  CheckSquare,
  Coins,
  FolderKanban,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  ShieldCheck,
  SlidersHorizontal,
  Trophy,
  UserCircle2,
  Users,
  X,
} from "lucide-react";
import { ElektraLogo } from "@/components/ui/ElektraLogo";
import { Modal } from "@/components/ui/Modal";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { LoginView } from "@/components/auth/LoginView";
import { useElektraStore } from "@/store/useElektraStore";
import { getRoleLabel, hasPermission, isAdminRole } from "@/lib/rbac";
import { cn, formatDateTime, getInitials } from "@/lib/utils";
import { computeMemberBalance } from "@/lib/ledger";
import { toast } from "sonner";

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  section: "core" | "admin";
  visible: boolean;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [pwModalOpen, setPwModalOpen] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);

  const {
    supabaseStatus,
    syncFromSupabase,
    currentMemberId,
    activeViewMode,
    setActiveViewMode,
    members,
    transactions,
    notifications,
    permissionOverrides,
    switchDemoUser,
    logout,
    markNotificationRead,
    markAllNotificationsRead,
  } = useElektraStore();

  useEffect(() => {
    void syncFromSupabase();
  }, [syncFromSupabase]);

  useEffect(() => {
    if (supabaseStatus.schemaReady && supabaseStatus.mustChangePassword) {
      setPwModalOpen(true);
    }
  }, [supabaseStatus.schemaReady, supabaseStatus.mustChangePassword]);

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      toast.error("Password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("Passwords do not match.");
      return;
    }
    setSavingPassword(true);
    try {
      const res = await fetch("/api/auth/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ newPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Could not update password.");
        return;
      }
      setNewPassword("");
      setConfirmPassword("");
      setPwModalOpen(false);
      await syncFromSupabase();
      toast.success("Password updated successfully.");
    } finally {
      setSavingPassword(false);
    }
  };

  const currentMember = members.find((m) => m.id === currentMemberId) ?? null;

  if (!currentMember) {
    return <LoginView />;
  }

  const supabaseLive = supabaseStatus.schemaReady;
  const supabaseNeedsSql = supabaseStatus.configured && !supabaseStatus.schemaReady;
  const canSeeAdmin = isAdminRole(currentMember);
  const myNotifs = notifications.filter((n) => n.member_id === currentMember.id);
  const unreadCount = myNotifs.filter((n) => !n.is_read).length;
  const myBalance = computeMemberBalance(currentMember.id, transactions);

  const isAdminMode = canSeeAdmin && activeViewMode === "admin";

  const navItems: NavItem[] = [
    { href: "/", label: "Overview", icon: LayoutDashboard, section: "core", visible: true },
    {
      href: "/credits",
      label: isAdminMode ? "Skill Credits" : "My Activity Points",
      icon: Coins,
      section: "core",
      visible: true,
    },
    { href: "/leaderboard", label: "Leaderboard", icon: Trophy, section: "core", visible: true },
    { href: "/profile", label: "Profile & Badges", icon: UserCircle2, section: "core", visible: true },
    {
      href: "/members",
      label: "Member Directory",
      icon: Users,
      section: "admin",
      visible:
        isAdminMode &&
        (currentMember.role_level <= 3 ||
          hasPermission(currentMember, "members.manage", permissionOverrides) ||
          hasPermission(currentMember, "members.view_sensitive", permissionOverrides)),
    },
    {
      href: "/analytics",
      label: "Analytics & Exports",
      icon: BarChart3,
      section: "admin",
      visible:
        isAdminMode &&
        (hasPermission(currentMember, "reports.export", permissionOverrides) ||
          currentMember.role_level <= 3),
    },
    {
      href: "/admin/governance",
      label: "Governance & Audit",
      icon: ShieldCheck,
      section: "admin",
      visible:
        isAdminMode &&
        (currentMember.role_level === 1 ||
          hasPermission(currentMember, "audit.view", permissionOverrides) ||
          hasPermission(currentMember, "settings.manage", permissionOverrides)),
    },
  ];

  const coreLinks = navItems.filter((i) => i.section === "core" && i.visible);
  const adminLinks = navItems.filter((i) => i.section === "admin" && i.visible);

  const SidebarContent = (
    <div className="flex h-full flex-col justify-between bg-[#0B0B0F] border-r border-[#1E1E26]">
      <div>
        <div className="flex items-center justify-between px-4 h-14 border-b border-[#1E1E26]">
          <Link href="/" onClick={() => setSidebarOpen(false)}>
            <ElektraLogo size="sm" />
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden rounded-md p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {canSeeAdmin && (
          <div className="px-3 pt-3">
            <div className="grid grid-cols-2 rounded-xl bg-white/[0.05] p-0.5 border border-ek-line">
              <button
                type="button"
                onClick={() => setActiveViewMode("member")}
                className={cn(
                  "rounded-[10px] py-1.5 text-[11px] font-medium transition border",
                  activeViewMode === "member"
                    ? "bg-ek-violet/55 border-ek-violet-light/45 text-ek-text"
                    : "border-transparent text-ek-muted hover:text-ek-text"
                )}
              >
                Member
              </button>
              <button
                type="button"
                onClick={() => setActiveViewMode("admin")}
                className={cn(
                  "rounded-[10px] py-1.5 text-[11px] font-medium transition border",
                  activeViewMode === "admin"
                    ? "bg-ek-violet/55 border-ek-violet-light/45 text-ek-text"
                    : "border-transparent text-ek-muted hover:text-ek-text"
                )}
              >
                Admin
              </button>
            </div>
          </div>
        )}

        <nav className="mt-3 space-y-0.5 px-2.5">
          <p className="px-2.5 pb-1 pt-1 text-[10px] font-medium uppercase tracking-wider text-zinc-500">
            Platform
          </p>
          {coreLinks.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                className={cn(
                  "flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-[13px] font-medium transition border",
                  active
                    ? "bg-ek-violet/30 border-ek-violet-light/35 text-ek-text"
                    : "border-transparent text-ek-muted hover:bg-white/[0.06] hover:text-ek-text"
                )}
              >
                <Icon
                  className={cn(
                    "h-4 w-4 flex-shrink-0",
                    active ? "text-ek-violet-light" : "text-ek-dim"
                  )}
                />
                {active && (
                  <span className="h-1.5 w-1.5 rounded-full bg-ek-lime shadow-[0_0_6px_#D7F15B] flex-shrink-0" />
                )}
                <span>{item.label}</span>
              </Link>
            );
          })}

          {adminLinks.length > 0 && (
            <div className="pt-4">
              <p className="px-2.5 pb-1 text-[10px] font-medium uppercase tracking-wider text-zinc-500">
                Administration
              </p>
              {adminLinks.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setSidebarOpen(false)}
                    className={cn(
                      "flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-[13px] font-medium transition border",
                      active
                        ? "bg-ek-violet/30 border-ek-violet-light/35 text-ek-text"
                        : "border-transparent text-ek-muted hover:bg-white/[0.06] hover:text-ek-text"
                    )}
                  >
                    <Icon
                      className={cn(
                        "h-4 w-4 flex-shrink-0",
                        active ? "text-ek-violet-light" : "text-ek-dim"
                      )}
                    />
                    {active && (
                      <span className="h-1.5 w-1.5 rounded-full bg-ek-lime shadow-[0_0_6px_#D7F15B] flex-shrink-0" />
                    )}
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>
          )}
        </nav>
      </div>

      <div className="border-t border-[#1E1E26] p-3 space-y-2.5">
        {!supabaseLive && (
          <div className="rounded-md border border-[#22222A] bg-[#111116] p-2">
            <div className="flex items-center justify-between text-[10px] font-medium uppercase tracking-wider text-zinc-400 mb-1.5">
              <span className="flex items-center gap-1">
                <SlidersHorizontal className="h-3 w-3 text-purple-400" /> Switch Role
              </span>
              <span className="font-mono">L0{currentMember.role_level}</span>
            </div>
            <select
              value={currentMember.id}
              onChange={(e) => switchDemoUser(e.target.value)}
              className="w-full rounded border border-[#2A2A35] bg-[#09090B] px-2 py-1 text-[11px] text-zinc-200 focus:border-elektra-purple-bright focus:outline-none"
            >
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  L0{m.role_level} · {m.full_name}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="flex items-center justify-between rounded-md px-2 py-1.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-md bg-elektra-purple/20 border border-elektra-purple/40 text-xs font-semibold text-purple-200">
              {getInitials(currentMember.full_name)}
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-white">
                {currentMember.full_name}
              </p>
              <p className="truncate text-[11px] text-zinc-500">
                {getRoleLabel(currentMember.role_slug)}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            {supabaseLive && (
              <button
                type="button"
                onClick={() => setPwModalOpen(true)}
                title="Change password"
                className="rounded-md p-1.5 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-200 transition"
              >
                <KeyRound className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={logout}
              title="Sign out"
              className="rounded-md p-1.5 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-200 transition"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-transparent text-ek-text flex">
      {/* Fixed Desktop Sidebar */}
      <aside className="hidden lg:block lg:w-64 lg:flex-shrink-0 lg:sticky lg:top-4 lg:h-[calc(100vh-2rem)] lg:m-4 glass rounded-3xl overflow-hidden">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/60"
            onClick={() => setSidebarOpen(false)}
          />
          <div className="relative z-10 w-64 max-w-[85vw] h-[calc(100vh-1rem)] m-2 glass rounded-3xl overflow-hidden">
            {SidebarContent}
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-ek-line bg-ek-bg/50 px-4 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-md border border-[#22222A] bg-[#111115] p-1.5 text-zinc-200 hover:bg-zinc-800 lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="hidden sm:flex items-center gap-2.5 text-xs text-zinc-400">
              <StatusBadge
                label={
                  supabaseLive
                    ? "Supabase Live"
                    : supabaseNeedsSql
                      ? "SQL Setup Needed"
                      : "Sandbox"
                }
                tone={supabaseLive ? "green" : supabaseNeedsSql ? "amber" : "neutral"}
                dot
              />
              <span className="text-zinc-600">/</span>
              <span className="font-mono text-[11px] text-zinc-400">
                {currentMember.member_code}
              </span>
              <span className="text-zinc-600">·</span>
              <span className="text-zinc-300">{currentMember.designation}</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href="/credits"
              className="flex items-center gap-2 rounded-md border border-[#262630] bg-[#111115] px-3 py-1.5 text-xs font-medium text-white hover:border-elektra-purple/60 transition tabular-nums"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-elektra-purple-bright" />
              <span className="font-mono font-semibold">{myBalance.totalCredits}</span>
              <span className="text-zinc-400">SC</span>
            </Link>

            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                className="relative rounded-md border border-[#262630] bg-[#111115] p-2 text-zinc-400 hover:text-white hover:border-[#353542] transition"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-elektra-purple-bright px-1 text-[10px] font-semibold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-lg border border-[#2A2A35] bg-[#111115] shadow-2xl z-50 overflow-hidden">
                  <div className="flex items-center justify-between border-b border-[#22222A] px-4 py-2.5">
                    <span className="text-xs font-medium text-white">
                      Notifications ({unreadCount})
                    </span>
                    <button
                      type="button"
                      onClick={() => markAllNotificationsRead()}
                      className="flex items-center gap-1 text-[11px] text-purple-400 hover:text-purple-300"
                    >
                      <CheckCheck className="h-3.5 w-3.5" /> Mark all read
                    </button>
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-[#1E1E26]">
                    {myNotifs.length === 0 ? (
                      <div className="px-4 py-8 text-center text-xs text-zinc-500">
                        No notifications.
                      </div>
                    ) : (
                      myNotifs.slice(0, 12).map((n) => (
                        <div
                          key={n.id}
                          onClick={() => {
                            markNotificationRead(n.id);
                            setNotifOpen(false);
                          }}
                          className={cn(
                            "cursor-pointer px-4 py-3 transition hover:bg-[#16161D]",
                            !n.is_read && "bg-elektra-purple/10"
                          )}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-xs font-medium text-white">{n.title}</p>
                            {!n.is_read && (
                              <span className="mt-1 h-1.5 w-1.5 flex-shrink-0 rounded-full bg-elektra-purple-bright" />
                            )}
                          </div>
                          <p className="mt-1 text-xs text-zinc-400">{n.message}</p>
                          <p className="mt-1 text-[10px] text-zinc-500">
                            {formatDateTime(n.created_at)}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 max-w-[1360px] w-full mx-auto">
          {supabaseNeedsSql && (
            <div className="mb-5 rounded-md border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <span>
                <strong>Database setup pending:</strong> Run{" "}
                <code className="rounded bg-black/50 px-1.5 py-0.5 text-white">
                  supabase/FULL_SETUP.sql
                </code>{" "}
                in your Supabase SQL Editor to enable live persistence.
              </span>
              <span className="text-[11px] text-amber-300/80">
                Using local preview data until tables exist.
              </span>
            </div>
          )}
          {children}
        </main>
      </div>

      <Modal
        open={pwModalOpen}
        onClose={() => {
          if (!supabaseStatus.mustChangePassword) setPwModalOpen(false);
        }}
        title={
          supabaseStatus.mustChangePassword
            ? "Set Your New Password"
            : "Change Password"
        }
        subtitle={
          supabaseStatus.mustChangePassword
            ? "You signed in with a temporary demo password. Please set a personal password before continuing."
            : "Update your Team Elektra account password."
        }
      >
        <form onSubmit={handlePasswordChange} className="space-y-3.5 text-xs">
          <div>
            <label className="block text-zinc-400 mb-1">New Password (min 8 chars)</label>
            <input
              required
              minLength={8}
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full rounded-md border border-[#2A2A35] bg-[#09090B] px-3 py-2 text-white"
            />
          </div>
          <div>
            <label className="block text-zinc-400 mb-1">Confirm New Password</label>
            <input
              required
              minLength={8}
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full rounded-md border border-[#2A2A35] bg-[#09090B] px-3 py-2 text-white"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            {!supabaseStatus.mustChangePassword && (
              <button
                type="button"
                onClick={() => setPwModalOpen(false)}
                className="rounded-md border border-[#2A2A35] px-4 py-2 text-zinc-400"
              >
                Cancel
              </button>
            )}
            <button
              type="submit"
              disabled={savingPassword}
              className="rounded-md bg-elektra-purple hover:bg-elektra-purple-bright px-4 py-2 font-medium text-white disabled:opacity-60"
            >
              {savingPassword ? "Updating..." : "Update Password"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ChevronRight, Lock, Search, Trophy } from "lucide-react";
import { useElektraStore } from "@/store/useElektraStore";
import { getRoleLabel } from "@/lib/rbac";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { toast } from "sonner";

export function LoginView() {
  const {
    supabaseStatus,
    syncFromSupabase,
    members,
    loginWithIdentifier,
    switchDemoUser,
  } = useElektraStore();

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [forgotOpen, setForgotOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [demoPassword, setDemoPassword] = useState("");

  const isLive = supabaseStatus.schemaReady;
  const needsFirstFounder = isLive && supabaseStatus.needsFirstFounder;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!identifier.trim()) {
      toast.error("Enter your registered Team Elektra email or Member ID.");
      return;
    }

    if (isLive) {
      if (!password) {
        toast.error("Enter your password.");
        return;
      }
      setSubmitting(true);
      try {
        const res = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ identifier, password }),
        });
        const data = await res.json();
        if (!res.ok) {
          toast.error(data.error || "Sign in failed.");
          return;
        }
        await syncFromSupabase();
        toast.success("Signed in.");
      } finally {
        setSubmitting(false);
      }
      return;
    }

    const res = loginWithIdentifier(identifier);
    if (!res.ok) {
      toast.error(res.error || "Sign in failed.");
      return;
    }
    toast.success("Signed in.");
  };

  const handleProvisionFoundersAndRoster = async (e: React.FormEvent) => {
    e.preventDefault();
    if (demoPassword.length < 6) {
      toast.error("Temporary demo password must be at least 6 characters.");
      return;
    }
    setSubmitting(true);
    try {
      const provRes = await fetch("/api/auth/provision", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ demoPassword }),
      });
      const provData = await provRes.json();
      if (!provRes.ok) {
        toast.error(provData.error || "Provisioning failed.");
        return;
      }

      await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          identifier: "anweshamohapatra1531@gmail.com",
          password: demoPassword,
        }),
      });
      await syncFromSupabase();
      toast.success(
        `Provisioned 3 Founder logins & ${provData.totalMembersUpserted} roster members.`
      );
    } finally {
      setSubmitting(false);
    }
  };

  const quickPersonas = members.filter((m) =>
    [
      "mem-founder-lakhan",
      "mem-founder-anwesha",
      "mem-founder-club",
      "mem-roster-001",
      "mem-roster-002",
    ].includes(m.id)
  );

  const previewRows = [
    { name: "Lakhan", code: "ELK-FND-001", role: "Founder", vertical: "Software & AI", status: "active" },
    { name: "Team Elektra Official", code: "ELK-CLUB-001", role: "Official Account", vertical: "Operations & Media", status: "active" },
    { name: "Anwesha Mohapatra", code: "ELK-2026-008", role: "Founder (Testing)", vertical: "Embedded & PCB", status: "active" },
    { name: "Keerthana S", code: "ELK-2026-001", role: "Member", vertical: "Software & AI", status: "active" },
    { name: "E Rahul Reddy", code: "ELK-2026-002", role: "Member", vertical: "Embedded & PCB", status: "active" },
  ];

  return (
    <div className="min-h-screen bg-[#08080A] text-[#F4F4F5] flex flex-col">
      {/* Minimal Top Bar */}
      <header className="border-b border-white/[0.07]">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="relative h-7 w-7 overflow-hidden rounded-md border border-white/10 bg-black">
              <Image src="/elektra-logo.jpg" alt="Team Elektra" fill className="object-cover" priority />
            </div>
            <span className="text-[13px] font-semibold tracking-tight text-white">
              Elektra Credits
            </span>
          </div>

          <div className="hidden sm:flex items-center gap-6 text-xs text-zinc-400">
            <Link href="/leaderboard" className="text-zinc-200 hover:text-white transition">
              Leaderboard
            </Link>
            <span>Immutable Ledger</span>
            <span>5-Tier RBAC</span>
            <span>RVCE · WIRIN</span>
          </div>

          <a
            href="#auth-panel"
            className="rounded-md bg-white px-3 py-1.5 text-xs font-medium text-black hover:bg-zinc-200 transition"
          >
            Sign in
          </a>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-12 sm:px-6 lg:py-16">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
          {/* Left Editorial Hero + Product Frame */}
          <div className="lg:col-span-7 space-y-8">
            <div className="space-y-4">
              <h1 className="text-3xl sm:text-5xl font-medium tracking-[-0.03em] text-white leading-[1.08]">
                Contribution intelligence for Team Elektra.
              </h1>
              <p className="max-w-xl text-sm sm:text-base text-zinc-400 leading-relaxed">
                Track tasks, review engineering evidence, and manage an immutable Skill Credits
                ledger across 93+ Team Elektra members.
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <a
                  href="#auth-panel"
                  className="rounded-md bg-white px-4 py-2.5 text-xs font-medium text-black hover:bg-zinc-200 transition"
                >
                  Open workspace
                </a>
                <Link
                  href="/leaderboard"
                  className="inline-flex items-center gap-2 rounded-md border border-white/15 bg-[#121216] px-4 py-2.5 text-xs font-medium text-white hover:border-elektra-purple/60 hover:bg-[#17171D] transition"
                >
                  <Trophy className="h-3.5 w-3.5 text-purple-400" />
                  <span>View Leaderboard (No sign-in)</span>
                  <ChevronRight className="h-3.5 w-3.5 text-zinc-400" />
                </Link>
              </div>
            </div>

            {/* Framer/Linear-style Embedded Table Frame */}
            <div className="rounded-lg border border-white/[0.08] bg-[#0E0E12] overflow-hidden">
              <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-2.5 bg-[#121216]">
                <div className="flex items-center gap-2 text-xs text-zinc-300 font-medium">
                  <span className="h-2 w-2 rounded-full bg-purple-500" />
                  <span>Roster & Ledger</span>
                  <span className="text-zinc-600">/</span>
                  <span className="text-zinc-500 font-mono text-[11px]">95 accounts</span>
                </div>
                <div className="flex items-center gap-1.5 rounded border border-white/[0.08] bg-[#08080A] px-2 py-1 text-[11px] text-zinc-500">
                  <Search className="h-3 w-3" />
                  <span>Filter members...</span>
                </div>
              </div>

              <div className="divide-y divide-white/[0.05] text-xs">
                <div className="grid grid-cols-12 px-4 py-2 text-[11px] text-zinc-500 bg-[#0B0B0E]">
                  <span className="col-span-5">Name</span>
                  <span className="col-span-3">Status</span>
                  <span className="col-span-2">ID</span>
                  <span className="col-span-2 text-right">Credits</span>
                </div>
                {previewRows.map((r, i) => (
                  <div
                    key={r.code}
                    className={`grid grid-cols-12 items-center px-4 py-2.5 ${
                      i === 0 ? "bg-white/[0.03]" : ""
                    }`}
                  >
                    <div className="col-span-5 min-w-0 pr-2">
                      <p className="truncate font-medium text-zinc-200">{r.name}</p>
                      <p className="font-mono text-[10px] text-zinc-500">{r.role}</p>
                    </div>
                    <div className="col-span-3">
                      <StatusBadge label={r.status} tone="green" dot />
                    </div>
                    <div className="col-span-2 truncate font-mono text-[11px] text-zinc-400">
                      {r.code}
                    </div>
                    <div className="col-span-2 text-right font-mono text-zinc-300 tabular-nums">
                      0 SC
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right Auth / Provision Panel */}
          <div id="auth-panel" className="lg:col-span-5">
            <div className="rounded-lg border border-white/[0.08] bg-[#101013] p-6">
              {needsFirstFounder ? (
                <>
                  <div className="mb-4">
                    <h2 className="text-base font-medium text-white">
                      Provision Founders & Roster
                    </h2>
                    <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
                      Set an initial temporary demo password to activate the 3 Founder accounts and
                      load all 93 members. Lakhan & Club Official will be prompted to change it on
                      first login.
                    </p>
                  </div>

                  <div className="mb-4 rounded-md border border-white/[0.07] bg-[#08080A] p-3 text-[11px] text-zinc-300 space-y-1">
                    <p>
                      <span className="text-zinc-500">Founder:</span> quantumcoder93@gmail.com
                    </p>
                    <p>
                      <span className="text-zinc-500">Official:</span> team.elektra@rvce.edu.in
                    </p>
                    <p>
                      <span className="text-zinc-500">Testing:</span> anweshamohapatra1531@gmail.com
                    </p>
                  </div>

                  <form onSubmit={handleProvisionFoundersAndRoster} className="space-y-3.5">
                    <div>
                      <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                        Temporary Demo Password
                      </label>
                      <input
                        required
                        minLength={6}
                        type="password"
                        value={demoPassword}
                        onChange={(e) => setDemoPassword(e.target.value)}
                        placeholder="Min 6 characters"
                        className="w-full rounded-md border border-white/10 bg-[#08080A] px-3 py-2 text-sm text-white placeholder:text-zinc-600 focus:border-purple-500 focus:outline-none"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full rounded-md bg-white hover:bg-zinc-200 px-4 py-2 text-xs font-medium text-black transition disabled:opacity-60"
                    >
                      {submitting ? "Provisioning..." : "Provision Accounts & Enter"}
                    </button>
                  </form>
                </>
              ) : (
                <>
                  <div className="flex items-center justify-between mb-5">
                    <div>
                      <h2 className="text-base font-medium text-white">Sign in to workspace</h2>
                      <p className="text-xs text-zinc-400 mt-0.5">
                        Invite-only member & admin authentication
                      </p>
                    </div>
                    <Lock className="h-4 w-4 text-zinc-500" />
                  </div>

                  <form onSubmit={handleSubmit} className="space-y-3.5">
                    <div>
                      <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                        Email or Member ID
                      </label>
                      <input
                        type="text"
                        value={identifier}
                        onChange={(e) => setIdentifier(e.target.value)}
                        placeholder="quantumcoder93@gmail.com or ELK-2026-001"
                        className="w-full rounded-md border border-white/10 bg-[#08080A] px-3 py-2 text-sm text-white placeholder:text-zinc-600 focus:border-purple-500 focus:outline-none"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="block text-xs font-medium text-zinc-300">Password</label>
                        <button
                          type="button"
                          onClick={() => setForgotOpen((v) => !v)}
                          className="text-[11px] text-zinc-400 hover:text-white"
                        >
                          Forgot password?
                        </button>
                      </div>
                      <input
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••••••"
                        className="w-full rounded-md border border-white/10 bg-[#08080A] px-3 py-2 text-sm text-white placeholder:text-zinc-600 focus:border-purple-500 focus:outline-none"
                      />
                    </div>

                    {forgotOpen && (
                      <div className="rounded-md border border-amber-500/20 bg-amber-500/10 p-2.5 text-xs text-amber-300">
                        Contact a Founder or Club Head to reset your credentials.
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full rounded-md bg-white hover:bg-zinc-200 px-4 py-2 text-xs font-medium text-black transition disabled:opacity-60"
                    >
                      {submitting ? "Signing in..." : "Continue"}
                    </button>
                  </form>

                  {!isLive && (
                    <div className="mt-5 border-t border-white/[0.07] pt-4">
                      <p className="text-[11px] font-medium text-zinc-500 mb-2">
                        Sandbox quick-switch
                      </p>
                      <div className="space-y-1">
                        {quickPersonas.map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => {
                              switchDemoUser(m.id);
                              toast.success(`${m.full_name} (${getRoleLabel(m.role_slug)})`);
                            }}
                            className="w-full flex items-center justify-between rounded-md border border-white/[0.06] bg-[#08080A] px-3 py-2 text-left hover:border-white/15 hover:bg-[#141418] transition"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-medium text-zinc-200 truncate">
                                {m.full_name}
                              </p>
                              <p className="text-[11px] text-zinc-500 truncate">{m.email}</p>
                            </div>
                            <span className="font-mono text-[10px] text-zinc-400">
                              L0{m.role_level}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

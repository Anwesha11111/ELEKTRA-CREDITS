"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, Crown, Medal, Minus, Search, Trophy } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { ElektraLogo } from "@/components/ui/ElektraLogo";
import { Podium } from "@/components/leaderboard/Podium";
import { PointBreakdown } from "@/components/credits/PointBreakdown";
import { useElektraStore } from "@/store/useElektraStore";
import { computeLeaderboard, LeaderboardMode } from "@/lib/ledger";
import { getInitials } from "@/lib/utils";

const MODES: { id: LeaderboardMode; label: string }[] = [
  { id: "overall", label: "Overall (All-Time)" },
  { id: "monthly", label: "Monthly" },
  { id: "quarterly", label: "Quarterly" },
  { id: "project", label: "Project-Wise" },
  { id: "newcomers", label: "Newcomers" },
];

function LeaderboardView() {
  const { currentMemberId, members, verticals, projects, transactions } = useElektraStore();
  const [mode, setMode] = useState<LeaderboardMode>("overall");
  const [verticalId, setVerticalId] = useState(verticals[0]?.id ?? "");
  const [projectId, setProjectId] = useState(projects[0]?.id ?? "");
  const [query, setQuery] = useState("");

  const ranked = useMemo(
    () =>
      computeLeaderboard(members, transactions, {
        mode,
        verticalId,
        projectId,
      }),
    [members, transactions, mode, verticalId, projectId]
  );

  const podium = [0, 1, 2].map((idx) => {
    const candidate = ranked[idx];
    return candidate && candidate.score > 0 ? candidate : null;
  });

  const listEntries = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return ranked.slice(3);
    return ranked.filter((e) => e.member.full_name.toLowerCase().includes(q));
  }, [ranked, query]);

  const myEntry = ranked.find((e) => e.member.id === currentMemberId);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-[34px] leading-tight tracking-[-0.02em] text-ek-text">
            Leaderboard
          </h1>
          <p className="mt-1 text-sm text-ek-muted">
            Ranked by approved Skill Credits only. Titles never add points.
          </p>
        </div>

        {myEntry && (
          <div className="glass-strong px-5 py-3 text-right">
            <p className="text-[10px] uppercase tracking-wider text-ek-muted">Your position</p>
            <p className="font-display text-lg text-ek-text tabular-nums">
              #{myEntry.rank} · <span className="text-ek-lime">{myEntry.score} SC</span>
            </p>
          </div>
        )}
      </div>
      {/* Mode Tabs & Selectors */}
      <div className="elektra-glass rounded-lg p-4 space-y-3">
        <div className="flex flex-wrap gap-1.5">
          {MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setMode(m.id)}
              className={`rounded-md px-3.5 py-2 text-xs font-semibold transition ${
                mode === m.id
                  ? "bg-white text-black"
                  : "border border-[#22222A] bg-[#0B0B0F] text-zinc-400 hover:text-white"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div className="relative">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-zinc-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter member name..."
              className="w-full rounded-md border border-[#22222A] bg-[#09090B] pl-9 pr-3 py-2 text-xs text-white focus:border-elektra-purple-bright focus:outline-none"
            />
          </div>

          {mode === "vertical" && (
            <select
              value={verticalId}
              onChange={(e) => setVerticalId(e.target.value)}
              className="rounded-md border border-[#22222A] bg-[#09090B] px-3 py-2 text-xs text-white"
            >
              {verticals.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                </option>
              ))}
            </select>
          )}

          {mode === "project" && (
            <select
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              className="rounded-md border border-[#22222A] bg-[#09090B] px-3 py-2 text-xs text-white"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      <Podium entries={podium} />

      {/* Rank 4+ Rows */}
      <div className="space-y-2.5">
        {listEntries.map((entry) => {
          const isMe = entry.member.id === currentMemberId;
          return (
            <div
              key={entry.member.id}
              className={`glass rounded-[18px] px-5 py-3.5 flex items-center justify-between gap-4 ${
                isMe ? "border-ek-violet-light/45" : ""
              }`}
            >
              <div className="flex items-center gap-3.5 min-w-0 flex-1">
                <span className="w-8 font-display text-sm text-ek-muted tabular-nums flex-shrink-0">
                  #{entry.rank}
                </span>
                <span className="w-8 text-xs font-mono tabular-nums flex-shrink-0">
                  {entry.rankDelta > 0 ? (
                    <span className="text-ek-lime">+{entry.rankDelta}</span>
                  ) : entry.rankDelta < 0 ? (
                    <span className="text-ek-red">−{Math.abs(entry.rankDelta)}</span>
                  ) : null}
                </span>
                <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-ek-violet/25 border border-ek-violet-light/30 text-xs font-semibold text-ek-violet-light">
                  {getInitials(entry.member.full_name)}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-ek-text">
                    {entry.member.full_name}
                  </p>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ek-dim">
                    <span>Total {entry.totalCredits} SC</span>
                    <PointBreakdown memberId={entry.member.id} />
                  </div>
                </div>
              </div>
              <span className="font-display text-lg text-ek-violet-light tabular-nums flex-shrink-0">
                {entry.score} SC
              </span>
            </div>
          );
        })}
      </div>    </div>
  );
}

export default function LeaderboardPage() {
  const { currentMemberId, members, syncFromSupabase } = useElektraStore();
  const isSignedIn = Boolean(
    currentMemberId && members.some((m) => m.id === currentMemberId)
  );

  useEffect(() => {
    void syncFromSupabase();
  }, [syncFromSupabase]);

  if (isSignedIn) {
    return (
      <AppShell>
        <LeaderboardView />
      </AppShell>
    );
  }

  return (
    <div className="min-h-screen bg-[#08080A] text-[#F4F4F5] flex flex-col">
      <header className="border-b border-white/[0.07]">
        <div className="mx-auto flex h-14 max-w-[1360px] items-center justify-between px-4 sm:px-6">
          <Link href="/">
            <ElektraLogo size="sm" />
          </Link>
          <Link
            href="/"
            className="rounded-md bg-white px-3 py-1.5 text-xs font-medium text-black hover:bg-zinc-200 transition"
          >
            Sign in
          </Link>
        </div>
      </header>
      <main className="mx-auto w-full max-w-[1360px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
        <LeaderboardView />
      </main>
    </div>
  );
}



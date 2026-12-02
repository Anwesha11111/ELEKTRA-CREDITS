"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, Crown, Medal, Minus, Search, Trophy } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { ElektraLogo } from "@/components/ui/ElektraLogo";
import { StatusBadge } from "@/components/ui/StatusBadge";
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

  const entries = useMemo(() => {
    const raw = computeLeaderboard(members, transactions, {
      mode,
      verticalId,
      projectId,
    });
    const q = query.trim().toLowerCase();
    if (!q) return raw;
    return raw.filter((e) => e.member.full_name.toLowerCase().includes(q));
  }, [members, transactions, mode, verticalId, projectId, query]);

  const myEntry = entries.find((e) => e.member.id === currentMemberId);
  const topThree = [0, 1, 2].map((idx) => {
    const candidate = entries[idx];
    return candidate && candidate.score > 0 ? candidate : null;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-medium tracking-[-0.02em] text-white flex items-center gap-2">
            <Trophy className="h-6 w-6 text-purple-400" />
            Live Contribution Leaderboards
          </h1>
          <p className="text-sm text-zinc-400">
            Rankings reflect strictly approved Skill Credits — leadership titles never add points.
          </p>
        </div>

        {myEntry && (
          <div className="rounded-md border border-elektra-purple/45 bg-elektra-purple/20 px-4 py-2 text-right">
            <p className="text-[10px] uppercase tracking-wider text-purple-200">Your Position</p>
            <p className="font-display text-lg font-bold text-white">
              Rank #{myEntry.rank} · {myEntry.score} SC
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

      {/* Top 3 Podium */}
      <div className="grid gap-4 md:grid-cols-3">
        {topThree.map((entry, idx) => {
          const isFirst = idx === 0;
          if (!entry) {
            return (
              <div
                key={`empty-podium-${idx}`}
                className="elektra-glass rounded-lg p-5 border border-dashed border-[#22222A] flex flex-col justify-between min-h-[148px]"
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-zinc-500 tabular-nums">
                    {isFirst ? (
                      <Crown className="h-4 w-4 text-zinc-600" />
                    ) : (
                      <Medal className="h-4 w-4 text-zinc-600" />
                    )}
                    #{idx + 1}
                  </span>
                  <StatusBadge label="Unclaimed" tone="neutral" />
                </div>
                <div className="pt-4">
                  <p className="text-sm font-medium text-zinc-500">—</p>
                  <p className="text-xs text-zinc-600 mt-0.5">No Skill Credits earned yet</p>
                </div>
              </div>
            );
          }

          return (
            <div
              key={entry.member.id}
              className={`rounded-lg p-5 border transition ${
                isFirst ? "bg-[#14141B] border-elektra-purple/60" : "elektra-glass"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-white tabular-nums">
                  {isFirst ? (
                    <Crown className="h-4 w-4 text-amber-400" />
                  ) : (
                    <Medal className="h-4 w-4 text-purple-400" />
                  )}
                  #{entry.rank}
                </span>
                <StatusBadge label={entry.member.designation} tone="neutral" />
              </div>

              <div className="mt-4 flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-md bg-elektra-purple/20 border border-elektra-purple/40 text-xs font-semibold text-purple-200">
                  {getInitials(entry.member.full_name)}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-white">
                    {entry.member.full_name}
                  </p>
                  <p className="truncate text-xs text-zinc-400">{entry.member.designation}</p>
                </div>
              </div>

              <div className="mt-4 flex items-end justify-between border-t border-[#22222A] pt-3">
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-zinc-400">
                    {mode === "overall" ? "Total Credits" : `${mode} Score`}
                  </p>
                  <p className="text-xl font-medium tracking-[-0.02em] text-white tabular-nums">
                    {entry.score} SC
                  </p>
                </div>
                <p className="text-xs text-emerald-400 tabular-nums">
                  +{entry.monthlyCredits} SC / mo
                </p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Full Leaderboard Table */}
      <div className="elektra-glass rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#22222A] bg-[#0B0B0F] text-[11px] uppercase tracking-wider text-zinc-400">
              <tr>
                <th className="px-4 py-3.5">Rank</th>
                <th className="px-4 py-3.5">Movement</th>
                <th className="px-4 py-3.5">Member</th>
                <th className="px-4 py-3.5">Monthly SC</th>
                <th className="px-4 py-3.5 text-right">Leaderboard Score</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E1E26]">
              {entries.map((entry) => {
                const vert = verticals.find((v) => v.id === entry.member.primary_vertical_id);
                const isMe = entry.member.id === currentMemberId;
                return (
                  <tr
                    key={entry.member.id}
                    className={
                      isMe
                        ? "bg-elektra-purple/20 border-l-2 border-elektra-purple-bright"
                        : "hover:bg-white/[0.02]"
                    }
                  >
                    <td className="px-4 py-3 font-display font-bold text-white">#{entry.rank}</td>
                    <td className="px-4 py-3">
                      {entry.rankDelta > 0 ? (
                        <span className="inline-flex items-center gap-0.5 text-emerald-400 font-semibold">
                          <ArrowUp className="h-3.5 w-3.5" /> {entry.rankDelta}
                        </span>
                      ) : entry.rankDelta < 0 ? (
                        <span className="inline-flex items-center gap-0.5 text-red-400 font-semibold">
                          <ArrowDown className="h-3.5 w-3.5" /> {Math.abs(entry.rankDelta)}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-0.5 text-zinc-400">
                          <Minus className="h-3.5 w-3.5" />
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-elektra-purple/30 border border-elektra-purple/40 text-[11px] font-bold">
                          {getInitials(entry.member.full_name)}
                        </div>
                        <div>
                          <p className="font-semibold text-white">
                            {entry.member.full_name} {isMe && "(You)"}
                          </p>
                          <p className="text-[11px] text-zinc-400">
                            Total: {entry.totalCredits} SC
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-emerald-300">
                      +{entry.monthlyCredits} SC
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-bold text-white">
                      {entry.score} SC
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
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



"use client";

import React from "react";
import { Crown } from "lucide-react";
import type { LeaderboardEntry } from "@/lib/ledger";
import { getInitials } from "@/lib/utils";
import { ElektraEmblem } from "@/components/ui/ElektraEmblem";
import { PointBreakdown } from "@/components/credits/PointBreakdown";

interface PodiumProps {
  entries: (LeaderboardEntry | null)[];
}

function PodiumAvatar({
  entry,
  rank,
  sizeClass,
}: {
  entry: LeaderboardEntry | null;
  rank: 1 | 2 | 3;
  sizeClass: string;
}) {
  const isFirst = rank === 1;
  const crownStyle =
    rank === 2
      ? {
          color: "#E2E8F0",
          fill: "rgba(226, 232, 240, 0.22)",
          filter: "drop-shadow(0 2px 6px rgba(0, 0, 0, 0.45))",
        }
      : rank === 3
        ? {
            color: "#E09153",
            fill: "rgba(224, 145, 83, 0.22)",
            filter: "drop-shadow(0 2px 6px rgba(0, 0, 0, 0.45))",
          }
        : null;

  return (
    <div className="relative flex flex-col items-center">
      {crownStyle && (
        <Crown
          aria-hidden="true"
          className="pointer-events-none absolute -top-6 left-1/2 h-5 w-5 -translate-x-1/2"
          style={crownStyle}
        />
      )}
      {isFirst && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-1/2 -z-10 h-[190px] w-[190px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-ek-violet-light/45 blur-[50px]"
        />
      )}
      <div
        className={`relative rounded-full p-[3px] ${sizeClass} ${
          isFirst
            ? "shadow-[0_0_44px_rgba(183,156,255,.75)]"
            : "shadow-[0_0_24px_rgba(139,108,240,.45)]"
        }`}
        style={{
          background: entry
            ? "linear-gradient(135deg, #E9DEFF, #8B6CF0, #F6C9E8)"
            : "rgba(255,255,255,0.12)",
        }}
      >
        <div className="flex h-full w-full items-center justify-center rounded-full bg-[#17132A] font-display text-lg text-ek-text">
          {entry ? getInitials(entry.member.full_name) : "—"}
        </div>
        <span
          className={`absolute -bottom-2.5 left-1/2 flex h-[26px] w-[26px] -translate-x-1/2 items-center justify-center rounded-full border text-xs font-bold ${
            isFirst
              ? "border-ek-lime bg-ek-lime text-[#1A1430] shadow-[0_0_14px_rgba(215,241,91,.65)]"
              : "border-ek-violet-light/60 bg-[#2A1F4D] text-ek-text"
          }`}
        >
          {rank}
        </span>
      </div>
    </div>
  );
}

function StageColumn({
  entry,
  isFirst,
}: {
  entry: LeaderboardEntry | null;
  isFirst?: boolean;
}) {
  if (!entry) {
    return <div className="min-w-0 text-center" />;
  }
  return (
    <div className="min-w-0 flex flex-col items-center text-center">
      <p className="truncate max-w-full text-[14px] font-semibold text-ek-text">
        {entry.member.full_name}
      </p>
      <p
        className={`font-display tabular-nums text-ek-violet-light ${
          isFirst ? "text-[26px] leading-tight" : "text-[20px] leading-tight"
        }`}
      >
        {entry.score} SC
      </p>
      <PointBreakdown
        memberId={entry.member.id}
        summary="Points breakdown"
        className="mt-1"
      />
    </div>
  );
}

export function Podium({ entries }: PodiumProps) {
  const [first, second, third] = entries;

  return (
    <div className="relative mx-auto w-full max-w-[824px] pt-2">
      {/* Eagle emblem + positioned avatars */}
      <div className="relative mx-auto w-full max-w-[620px] aspect-[568/336]">
        <ElektraEmblem
          width={620}
          glow
          className="h-full w-full opacity-90"
        />

        {/* #1 Gold Crown on the eagle's head */}
        <Crown
          aria-hidden="true"
          className="pointer-events-none absolute h-6 w-6 md:h-7 md:w-7 -translate-x-1/2 -translate-y-[88%]"
          style={{
            left: "50.9%",
            top: "22.9%",
            color: "#FACC15",
            fill: "rgba(250, 204, 21, 0.22)",
            filter: "drop-shadow(0 2px 6px rgba(0, 0, 0, 0.5))",
          }}
        />

        {/* #1 on the eagle's chest: 50.2% left, 61.0% top */}
        <div
          className="absolute -translate-x-1/2 -translate-y-1/2"
          style={{ left: "50.2%", top: "61.0%" }}
        >
          <PodiumAvatar
            entry={first}
            rank={1}
            sizeClass="h-[88px] w-[88px] md:h-[124px] md:w-[124px]"
          />
        </div>

        {/* #2 on left wing */}
        <div
          className="absolute -translate-x-1/2 -translate-y-1/2 left-[14%] md:left-[calc(50%-300px)]"
          style={{ top: "calc(61.0% + 48px)" }}
        >
          <PodiumAvatar
            entry={second}
            rank={2}
            sizeClass="h-[64px] w-[64px] md:h-[92px] md:w-[92px]"
          />
        </div>

        {/* #3 on right wing */}
        <div
          className="absolute -translate-x-1/2 -translate-y-1/2 left-[86%] md:left-[calc(50%+300px)]"
          style={{ top: "calc(61.0% + 48px)" }}
        >
          <PodiumAvatar
            entry={third}
            rank={3}
            sizeClass="h-[64px] w-[64px] md:h-[92px] md:w-[92px]"
          />
        </div>
      </div>

      {/* Frosted stage */}
      <div className="glass relative -mt-8 rounded-[28px] px-4 py-5 min-h-[128px] grid grid-cols-3 items-start gap-3">
        <StageColumn entry={second} />
        <StageColumn entry={first} isFirst />
        <StageColumn entry={third} />
      </div>
    </div>
  );
}

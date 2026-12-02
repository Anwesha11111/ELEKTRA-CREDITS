"use client";

import Image from "next/image";
import { cn } from "@/lib/utils";

export function ElektraLogo({
  size = "md",
  showWordmark = true,
  className,
}: {
  size?: "sm" | "md" | "lg";
  showWordmark?: boolean;
  className?: string;
}) {
  const dim = size === "sm" ? 28 : size === "lg" ? 48 : 34;

  return (
    <div className={cn("flex items-center gap-2.5 select-none", className)}>
      <div
        className="relative overflow-hidden rounded-md border border-white/10 bg-black flex-shrink-0"
        style={{ width: dim, height: dim }}
      >
        <Image
          src="/elektra-logo.jpg"
          alt="Team Elektra"
          fill
          className="object-cover object-top scale-110"
          priority
        />
      </div>
      {showWordmark && (
        <div className="leading-tight">
          <div className="flex items-center gap-1.5">
            <span className="text-[13px] font-semibold tracking-tight text-white">
              Elektra
            </span>
            <span className="text-[11px] font-medium text-zinc-500">Credits</span>
          </div>
        </div>
      )}
    </div>
  );
}

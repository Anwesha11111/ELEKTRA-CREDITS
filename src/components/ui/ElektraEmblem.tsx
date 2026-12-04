import React from "react";
import { cn } from "@/lib/utils";

interface ElektraEmblemProps {
  width: number;
  className?: string;
  glow?: boolean;
}

export function ElektraEmblem({ width, className, glow }: ElektraEmblemProps) {
  const height = Math.round((width * 336) / 568);
  return (
    <img
      src="/elektra-emblem.svg"
      alt=""
      aria-hidden="true"
      width={width}
      height={height}
      style={
        glow
          ? {
              filter:
                "drop-shadow(0 0 70px rgba(139,108,240,.6)) drop-shadow(0 10px 8px rgba(42,20,94,.6))",
            }
          : undefined
      }
      className={cn("select-none pointer-events-none", className)}
    />
  );
}

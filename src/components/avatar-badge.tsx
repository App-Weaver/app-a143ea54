"use client";

import {
  Bell,
  CandyCane,
  Coffee,
  Gift,
  Heart,
  Snowflake,
  Sparkles,
  TreePine,
} from "lucide-react";
import type { AvatarId } from "@/lib/hallmark-data";

const AVATAR_STYLES: Record<AvatarId, { bg: string; fg: string; label: string }> = {
  tree: { bg: "bg-emerald-800/90", fg: "text-emerald-200", label: "Evergreen" },
  star: { bg: "bg-amber-600/90", fg: "text-amber-100", label: "Starlight" },
  gift: { bg: "bg-rose-800/90", fg: "text-rose-100", label: "Present" },
  bell: { bg: "bg-yellow-700/90", fg: "text-yellow-100", label: "Sleigh Bell" },
  snowflake: { bg: "bg-sky-800/90", fg: "text-sky-100", label: "Snowflake" },
  cocoa: { bg: "bg-orange-900/90", fg: "text-orange-100", label: "Hot Cocoa" },
  mitten: { bg: "bg-red-800/90", fg: "text-red-100", label: "Cozy Heart" },
  candy: { bg: "bg-pink-800/90", fg: "text-pink-100", label: "Candy Cane" },
};

export function AvatarBadge({
  avatar,
  size = "md",
  className = "",
}: {
  avatar: AvatarId;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const style = AVATAR_STYLES[avatar] ?? AVATAR_STYLES.tree;
  const dims =
    size === "sm"
      ? "h-7 w-7"
      : size === "lg"
        ? "h-12 w-12"
        : "h-9 w-9";
  const iconDims =
    size === "sm"
      ? "h-3.5 w-3.5"
      : size === "lg"
        ? "h-6 w-6"
        : "h-4.5 w-4.5";

  const Icon =
    avatar === "tree"
      ? TreePine
      : avatar === "star"
        ? Sparkles
        : avatar === "gift"
          ? Gift
          : avatar === "bell"
            ? Bell
            : avatar === "snowflake"
              ? Snowflake
              : avatar === "cocoa"
                ? Coffee
                : avatar === "mitten"
                  ? Heart
                  : CandyCane;

  return (
    <span
      title={style.label}
      className={`inline-flex shrink-0 items-center justify-center rounded-full border border-[#E6B85C]/40 shadow-inner ${style.bg} ${style.fg} ${dims} ${className}`}
    >
      <Icon className={iconDims} />
    </span>
  );
}

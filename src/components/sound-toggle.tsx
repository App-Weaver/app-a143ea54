"use client";

import { Volume2, VolumeX } from "lucide-react";
import { useSyncExternalStore } from "react";
import { isSoundMuted, setSoundMuted, sound } from "@/lib/sound";

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot() {
  return isSoundMuted();
}

function getServerSnapshot() {
  return false;
}

export function SoundToggle() {
  const muted = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  function toggle() {
    const next = !muted;
    setSoundMuted(next);
    listeners.forEach((l) => l());
    if (!next) {
      sound.tap();
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={muted ? "Unmute sound effects" : "Mute sound effects"}
      title={muted ? "Unmute sound" : "Mute sound"}
      className="btn-tactile inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#E6B85C]/30 bg-[#143627]/80 text-[#FDF8F0] hover:border-[#E6B85C]/70 hover:bg-[#1B4633]"
    >
      {muted ? <VolumeX className="h-5 w-5 text-[#E6B85C]/70" /> : <Volume2 className="h-5 w-5 text-[#E6B85C]" />}
    </button>
  );
}

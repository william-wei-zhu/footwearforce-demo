"use client";

import Image from "next/image";
import { useSyncExternalStore } from "react";
import { isSpeaking, subscribeSpeaking } from "@/lib/voice";

export type Mood = "wave" | "idle" | "think" | "talk" | "cheer";

/** True while a reply is being read aloud, in either voice. */
export function useSpeaking() {
  return useSyncExternalStore(
    subscribeSpeaking,
    isSpeaking,
    () => false,
  );
}

const DROPS = [-64, -38, -14, 14, 38, 64];

/**
 * Puddles, moving with what the assistant is doing: a wave when the panel opens, a slow bob while
 * idle, a tilt while thinking, a bounce while talking and a hop with a splash when an exchange or
 * an order has just been made. All motion stops for visitors who ask for reduced motion.
 */
export function Puddles({ mood, size = 104 }: { mood: Mood; size?: number }) {
  return (
    <span className="relative inline-flex shrink-0 items-end justify-center" style={{ width: size, height: size }} aria-hidden="true">
      {/* The puddle he stands in. */}
      <span className="absolute bottom-0 h-3 w-4/5 rounded-[50%] bg-rain opacity-35" />
      {mood === "cheer" &&
        DROPS.map((angle, i) => (
          <span key={i} className="puddles-drop absolute bottom-3 left-1/2 h-2.5 w-2 rounded-full bg-rain" style={{ ["--angle" as string]: `${angle}deg`, animationDelay: `${i * 40}ms` }} />
        ))}
      <Image
        src="/images/logo.png"
        alt=""
        width={size * 2}
        height={size * 2}
        priority
        className={`puddles puddles-${mood} relative h-full w-full rounded-full bg-sunk`}
      />
      {mood === "think" && (
        <span className="absolute -right-1 top-1 flex gap-1 rounded-full border-[1.5px] border-line bg-surface px-2 py-1.5">
          {[0, 1, 2].map((i) => (
            <span key={i} className="h-1.5 w-1.5 rounded-full bg-ink" style={{ animation: `dot 1s ${i * 0.15}s infinite` }} />
          ))}
        </span>
      )}
    </span>
  );
}

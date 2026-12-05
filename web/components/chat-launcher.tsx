"use client";

import Image from "next/image";
import copy from "@/content/copy.json";
import { Arrow } from "@/components/icons";
import { actions, useStore } from "@/lib/store";

/**
 * The way into the chat when the panel is closed. The chat is the point of this site, so the
 * button is hard to miss: a bar across the bottom of a phone screen, and a large labelled button
 * in the corner on wider screens, with Puddles waving, a pulsing outline and a passing shine.
 */
export function ChatLauncher() {
  const open = useStore((s) => s.assistantOpen);
  const hydrated = useStore((s) => s.hydrated);
  if (!hydrated || open) return null;
  return (
    <div className="rise fixed inset-x-3 bottom-3 z-30 sm:inset-x-auto sm:bottom-6 sm:right-6">
      <span className="launcher-ring absolute inset-0 rounded-sm bg-sun" />
      <button
        type="button"
        onClick={() => actions.openAssistant()}
        className="group relative flex w-full items-center gap-3 overflow-hidden rounded-sm border-[1.5px] border-line bg-sun py-2 pl-2 pr-4 text-left text-sun-ink shadow-[4px_4px_0_var(--line)] transition-transform hover:-translate-y-0.5 active:translate-y-0.5 sm:w-auto sm:pr-5"
      >
        <span className="launcher-shine absolute inset-y-0 w-16 bg-white/60" />
        <Image src="/images/puddles-wave.png" alt="" width={144} height={144} priority className="launcher-wiggle relative h-16 w-16 shrink-0" />
        <span className="relative min-w-0 flex-1">
          <span className="block whitespace-nowrap text-[1rem] font-bold uppercase leading-tight tracking-[0.04em]">{copy.assistant.launcherTitle}</span>
          <span className="block text-[0.85rem] leading-snug">{copy.assistant.launcherHint}</span>
        </span>
        <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-sun-ink text-sun transition-transform group-hover:translate-x-1">
          <Arrow className="launcher-nudge h-5 w-5" />
        </span>
      </button>
    </div>
  );
}

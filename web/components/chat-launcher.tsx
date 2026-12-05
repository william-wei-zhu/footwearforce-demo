"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import copy from "@/content/copy.json";
import { Close } from "@/components/icons";
import { actions, useStore } from "@/lib/store";

/**
 * The way into the chat when the panel is closed: Puddles in the bottom corner, with a short
 * speech bubble that says what he can do. The bubble shows until the visitor closes it or opens
 * the chat once; the button itself always stays.
 */
export function ChatLauncher() {
  const open = useStore((s) => s.assistantOpen);
  const hydrated = useStore((s) => s.hydrated);
  const [hint, setHint] = useState(false);

  useEffect(() => {
    if (!hydrated || open) return;
    let seen = false;
    try {
      seen = localStorage.getItem("ff-hint") === "seen";
    } catch {
      // Storage is off: show the hint on every visit.
    }
    if (seen) return;
    const timer = setTimeout(() => setHint(true), 1200);
    return () => clearTimeout(timer);
  }, [hydrated, open]);

  const forget = () => {
    setHint(false);
    try {
      localStorage.setItem("ff-hint", "seen");
    } catch {
      // Nothing to remember it in.
    }
  };
  const start = () => {
    forget();
    actions.openAssistant();
  };

  if (!hydrated || open) return null;
  return (
    <div className="fixed bottom-4 right-4 z-30 flex items-end gap-2 sm:bottom-6 sm:right-6">
      {hint && (
        <div className="rise relative mb-3 flex max-w-[15.5rem] items-start rounded-sm border-[1.5px] border-line bg-surface shadow-[4px_4px_0_var(--line)]">
          <button type="button" onClick={start} className="px-3 py-2.5 text-left text-[0.9rem] leading-snug">
            <span className="block font-semibold">{copy.assistant.launcherTitle}</span>
            <span className="block text-ink-soft">{copy.assistant.launcherHint}</span>
          </button>
          <button type="button" onClick={forget} aria-label={copy.assistant.launcherDismiss} className="flex h-9 w-8 shrink-0 items-center justify-center text-ink-soft hover:text-ink">
            <Close className="h-3.5 w-3.5" />
          </button>
          {/* The bubble's tail, pointing at Puddles. */}
          <span className="absolute -right-[7px] bottom-4 h-3 w-3 rotate-45 border-r-[1.5px] border-t-[1.5px] border-line bg-surface" />
        </div>
      )}
      <button type="button" onClick={start} aria-label={copy.assistant.launcherLabel} className="group relative h-[4.5rem] w-[4.5rem] shrink-0 rounded-full">
        <span className="launcher-ring absolute inset-0 rounded-full bg-sun" />
        <span className="absolute inset-0 rounded-full border-[1.5px] border-line bg-sun shadow-[3px_3px_0_var(--line)] transition-transform group-hover:-translate-y-0.5" />
        <Image src="/images/puddles-wave.png" alt="" width={144} height={144} className="launcher-bob relative h-full w-full scale-110" />
      </button>
    </div>
  );
}

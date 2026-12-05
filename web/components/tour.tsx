"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import copy from "@/content/copy.json";
import { Close, Speaker, SpeakerOff } from "@/components/icons";
import { Puddles, useSpeaking, type Mood } from "@/components/puddles";
import { actions, getState, useStore } from "@/lib/store";
import { type Box, canUse, clipId, holeFor, narration, phaseOf, placeCard, stepsFor, type StepWords, targetOf, type TourProduct, wordsFor, wordsKind } from "@/lib/tour";
import recordings from "@/lib/tour-audio.json";
import { playClip, stopSpeech, unlock } from "@/lib/voice";

const t = copy.tour;
const CLIPS: Record<string, { file: string; text: string }> = recordings.clips;
const LOGO: Record<TourProduct, string> = {
  salesforce: "/images/brand/salesforce.svg",
  agentforce: "/images/brand/agentforce.svg",
  data360: "/images/brand/data-cloud.svg",
};

/**
 * The guided tour. A first visit starts it, as does any address ending in `?tour=1` and the "Take
 * the tour" buttons. It dims the page, leaves one thing lit, and explains what Salesforce is doing
 * there. The steps and where the card goes are decided in lib/tour.ts; this file only draws them.
 */
export function Tour() {
  const hydrated = useStore((s) => s.hydrated);
  const active = useStore((s) => s.tour.active);

  useEffect(() => {
    if (!hydrated) return;
    let wanted = false;
    try {
      wanted = new URLSearchParams(window.location.search).get("tour") === "1" || localStorage.getItem("ff-tour") !== "done";
    } catch {
      // Storage is off, so a seen tour could not be remembered: leave it to the "Take the tour" buttons.
    }
    if (!wanted) return;
    // A moment for the page to settle, so the tour does not open over a half-drawn screen.
    const timer = setTimeout(() => actions.startTour(), 700);
    return () => clearTimeout(timer);
  }, [hydrated]);

  return active ? <Running /> : null;
}

type Layout = { hole: Box | null; spot: { left: number; top: number } };

function Running() {
  const { index, compact } = useStore((s) => s.tour);
  const chat = useStore((s) => s.chat);
  const router = useRouter();
  const card = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState<Layout | null>(null);

  const steps = stepsFor(compact);
  const step = steps[index];
  const phase = phaseOf(step.id, chat);
  const target = targetOf(step.id, phase);
  const usable = canUse(step.id, phase);
  const first = index === 0;
  const last = index === steps.length - 1;

  const end = useCallback(() => {
    // The tour may have left the unified profile off. Put it back, the way a visitor would.
    if (!getState().chat.unified) document.querySelector<HTMLElement>('[data-tour="switch"] [role="switch"]')?.click();
    actions.endTour();
  }, []);
  const next = useCallback(() => (last ? end() : actions.moveTour(1)), [last, end]);

  // A step on another page goes there.
  useEffect(() => {
    if (step.path && window.location.pathname !== step.path) router.push(step.path);
  }, [step.path, router]);

  // Follows what is highlighted on every frame, so the light stays on it while the page scrolls,
  // the panel is resized or a page is still arriving.
  useEffect(() => {
    let frame = 0;
    let brought = false;
    const started = performance.now();
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const tick = () => {
      frame = requestAnimationFrame(tick);
      const screen = { width: window.innerWidth, height: window.innerHeight };
      const found = target ? document.querySelector<HTMLElement>(`[data-tour="${target}"]`) : null;
      const el = found && found.getClientRects().length > 0 ? found : null;
      // Still on its way (a page loading, the panel opening): keep the screen as it is for a few seconds.
      if (target && !el && performance.now() - started < 4000) return;
      if (el && !brought) {
        brought = true;
        const panel = el.closest('[data-tour="chat"]');
        if (panel && panel !== el) {
          el.scrollIntoView({ block: "nearest" });
        } else if (!panel) {
          const box = el.getBoundingClientRect();
          const top = compact ? 72 : Math.max(72, (screen.height - box.height) / 2);
          window.scrollBy({ top: box.top - top, behavior: calm ? "auto" : "smooth" });
        }
      }
      const hole = el ? holeFor(el.getBoundingClientRect(), screen) : null;
      const size = { width: card.current?.offsetWidth ?? 0, height: card.current?.offsetHeight ?? 0 };
      const spot = placeCard(hole, size, screen);
      setLayout((old) => {
        const same =
          old &&
          old.spot.left === spot.left &&
          old.spot.top === spot.top &&
          old.hole?.left === hole?.left &&
          old.hole?.top === hole?.top &&
          old.hole?.width === hole?.width &&
          old.hole?.height === hole?.height;
        return same ? old : { hole, spot };
      });
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, compact, index]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        // Escape belongs to the tour while it runs, so it must not also close Puddles' panel.
        e.stopImmediatePropagation();
        return end();
      }
      const typing = e.target instanceof HTMLElement && (e.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName));
      if (typing) return;
      if (e.key === "ArrowRight") next();
      if (e.key === "ArrowLeft") actions.moveTour(-1);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [end, next]);

  // Each new card takes the keyboard, after the panel has finished taking it for its own text box.
  useEffect(() => {
    const timer = setTimeout(() => card.current?.focus({ preventScroll: true }), 60);
    return () => clearTimeout(timer);
  }, [index]);

  const words: StepWords = t.steps[step.id];
  const kind = wordsKind(phase, chat, words);
  const { title, body } = wordsFor(words, kind);

  // Each card is read aloud from a recording made ahead of time (scripts/tour-audio.mjs), while
  // read-aloud is on. A card whose words changed after it was recorded stays silent.
  const voice = useStore((s) => s.voice);
  const speaking = useSpeaking();
  const clip = CLIPS[clipId(step.id, kind)];
  const sound = voice && clip && clip.text === narration({ title, body }) ? `/audio/tour/${clip.file}` : null;
  useEffect(() => {
    if (!sound) return;
    // A short pause, so the card is on screen before its first word.
    const timer = setTimeout(() => playClip(sound), 350);
    return () => {
      clearTimeout(timer);
      stopSpeech();
    };
  }, [sound]);

  const mood: Mood = speaking ? "talk" : first ? "wave" : phase === "waiting" ? "think" : phase === "done" || last ? "cheer" : "idle";

  const hole = layout?.hole ?? null;
  const dim = "fixed z-[60] bg-[#08110c]/65";
  return (
    <>
      {hole ? (
        <>
          <div className={dim} style={{ left: 0, top: 0, right: 0, height: hole.top }} />
          <div className={dim} style={{ left: 0, top: hole.top + hole.height, right: 0, bottom: 0 }} />
          <div className={dim} style={{ left: 0, top: hole.top, width: hole.left, height: hole.height }} />
          <div className={dim} style={{ left: hole.left + hole.width, top: hole.top, right: 0, height: hole.height }} />
          {/* Where the highlight is only there to be looked at, a clear pane keeps clicks off it. */}
          {!usable && <div className="fixed z-[60]" style={hole} />}
          <div className="pointer-events-none fixed z-[61] rounded-sm border-[3px] border-sun shadow-[0_0_0_1.5px_var(--sun-ink)]" style={hole} />
        </>
      ) : (
        <div className={`${dim} inset-0`} />
      )}

      <div
        ref={card}
        role="dialog"
        aria-label={t.dialogLabel}
        tabIndex={-1}
        className={`card fixed z-[62] flex flex-col gap-3 p-4 shadow-[6px_6px_0_var(--line)] ${compact ? "inset-x-3 bottom-3" : "w-[24rem] max-w-[calc(100vw-1.5rem)]"}`}
        // The site-wide focus outline would frame the whole card, which already has a frame.
        style={{ outline: "none", ...(compact ? null : layout ? layout.spot : { left: 0, top: 0, visibility: "hidden" }) }}
      >
        <div className="flex items-start gap-3">
          <Puddles mood={mood} className={compact ? "h-12 w-12" : "h-16 w-16"} />
          <div className="min-w-0 flex-1">
            <p className="kicker flex items-center gap-1.5">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-sm bg-white">
                <Image src={LOGO[step.product]} alt="" width={40} height={40} unoptimized className="h-5 w-5 object-contain" />
              </span>
              {t.products[step.product]}
            </p>
            <h2 className="mt-1 text-xl normal-case font-semibold leading-tight">{title}</h2>
          </div>
          {clip && (
            <button
              type="button"
              onClick={() => {
                if (!voice) unlock();
                actions.setVoice(!voice);
              }}
              aria-pressed={voice}
              aria-label={voice ? t.soundOff : t.soundOn}
              title={voice ? t.soundOff : t.soundOn}
              className={`btn !min-h-9 !w-9 shrink-0 !px-0 ${voice ? "btn-primary" : "btn-secondary"}`}
            >
              {voice ? <Speaker className="h-4 w-4" /> : <SpeakerOff className="h-4 w-4" />}
            </button>
          )}
          <button type="button" onClick={end} aria-label={t.end} title={t.end} className="btn btn-secondary !min-h-9 !w-9 shrink-0 !px-0">
            <Close className="h-4 w-4" />
          </button>
        </div>

        <div aria-live="polite" className="space-y-2">
          <p className={`leading-snug ${compact ? "text-[0.92rem]" : ""}`}>{body}</p>
          {phase === "waiting" && (
            <p role="status" className="text-[0.85rem] font-medium text-ink-soft">
              {t.waiting}
            </p>
          )}
          {chat.problem && (step.id === "ask" || step.id === "switch") && phase !== "done" && <p className="text-[0.85rem] font-medium text-danger">{t.problem}</p>}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!first && (
            <p className={`mr-auto flex flex-wrap items-center justify-between gap-x-4 gap-y-1 ${last ? "basis-full" : ""}`}>
              <span className="kicker">{t.stepOf.replace("{n}", String(index)).replace("{total}", String(steps.length - 1))}</span>
              {last && (
                <a href={copy.about.repoUrl} target="_blank" rel="noreferrer" className="text-[0.85rem] font-medium underline underline-offset-4">
                  {t.repo}
                </a>
              )}
            </p>
          )}
          {first ? (
            <button type="button" onClick={end} className="btn btn-secondary flex-1 !px-3">
              {t.skip}
            </button>
          ) : (
            <button type="button" onClick={() => actions.moveTour(-1)} className="btn btn-secondary !px-4">
              {t.back}
            </button>
          )}
          <button type="button" onClick={next} className={`btn btn-primary ${first || last ? "flex-1 !px-3" : "!px-4"}`}>
            {first ? t.begin : last ? t.finish : t.next}
          </button>
        </div>
      </div>
    </>
  );
}

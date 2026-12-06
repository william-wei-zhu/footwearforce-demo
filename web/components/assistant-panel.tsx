"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import copy from "@/content/copy.json";
import { followUps } from "@/lib/suggest";
import { speakInBrowserVoice, speakReply, stopAllSpeech, unlock } from "@/lib/voice";
import type { Card, Step } from "@/lib/turn";
import { Cards, offersNextStep, Steps } from "@/components/chat-cards";
import { Puddles, useSpeaking, type Mood } from "@/components/puddles";
import Image from "next/image";
import { Close, Database, Mic, Restart, Send, Speaker, SpeakerOff, Stop } from "@/components/icons";
import { ShopperMenu } from "@/components/shopper-menu";
import { shopperByKey, type ShopperKey } from "@/lib/shoppers";
import { actions, getState, SIDE_DEFAULT, useStore } from "@/lib/store";

// A "note" is a line the panel adds itself, such as the unified profile being switched on or off.
type Message = { id: number; from: "shopper" | "assistant" | "note"; text: string; cards?: Card[]; steps?: Step[]; ms?: number; webOnly?: boolean };
type Problem = "error" | "not_connected" | "busy" | null;

// The browser speech API is not in TypeScript's standard types everywhere, so describe the part used here.
type Recognition = {
  lang: string;
  interimResults: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  start(): void;
  stop(): void;
};
const recognitionClass = (): (new () => Recognition) | null => {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
};

export function AssistantPanel() {
  const open = useStore((s) => s.assistantOpen);
  const shopperKey = useStore((s) => s.shopper);
  const epoch = useStore((s) => s.chatEpoch);
  // Keyed by shopper, so switching shopper starts a fresh conversation, as do the guided tour and the
  // new chat button. It
  // stays mounted while closed, so reopening the panel shows the conversation where it was left.
  return <Panel key={`${shopperKey}-${epoch}`} open={open} shopperKey={shopperKey} />;
}

function Panel({ open, shopperKey }: { open: boolean; shopperKey: ShopperKey }) {
  const pending = useStore((s) => s.pendingQuestion);
  const width = useStore((s) => s.sideWidth);
  const shopper = shopperByKey(shopperKey);

  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [waiting, setWaiting] = useState(false);
  const [problem, setProblem] = useState<Problem>(null);
  const [lastQuestion, setLastQuestion] = useState("");
  const [listening, setListening] = useState(false);
  const [micNote, setMicNote] = useState(false);
  const [greeting, setGreeting] = useState(true);
  const [cheering, setCheering] = useState(false);
  // The demo's switch. Off, Puddles' actions read website orders only, as if the stores were a separate system.
  const [unified, setUnified] = useState(true);
  const speak = useStore((s) => s.voice);
  const touring = useStore((s) => s.tour.active);
  const speaking = useSpeaking();

  const nextId = useRef(1);
  const sessionId = useRef<string | null>(null);
  const recognition = useRef<Recognition | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);

  // Replies are read in the generated voice when the server issued a pass for them, and in the
  // browser's own voice when it did not or when the generated voice fails.
  const say = useCallback(
    (text: string, pass?: string) => {
      // During the guided tour its own narration speaks, so the reply is shown without being read over it.
      if (!speak || getState().tour.active) return;
      if (!pass) return speakInBrowserVoice(text);
      void speakReply(text, pass).then((played) => {
        if (!played) speakInBrowserVoice(text);
      });
    },
    [speak],
  );

  const ask = useCallback(
    async (raw: string) => {
      const text = raw.replace(/\s+/g, " ").trim();
      if (!text || waiting) return;
      if (speak) unlock(); // sound may only start from a tap or key press, and asking is one
      setProblem(null);
      setLastQuestion(text);
      setDraft("");
      setMessages((m) => [...m, { id: nextId.current++, from: "shopper", text }]);
      setWaiting(true);
      actions.noteChat({ waiting: true, problem: false });
      let answered = false;
      try {
        const res = await fetch("/api/agent", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ message: text, shopper: shopperKey, sessionId: sessionId.current, profile: unified ? "unified" : "web_only" }),
        });
        const data = (await res.json().catch(() => ({}))) as { reply?: string; sessionId?: string; speech?: string; code?: string; cards?: Card[]; steps?: Step[]; ms?: number };
        if (res.ok && data.reply) {
          sessionId.current = data.sessionId ?? sessionId.current;
          const cards = Array.isArray(data.cards) ? data.cards : [];
          setMessages((m) => [...m, { id: nextId.current++, from: "assistant", text: data.reply!, cards, steps: Array.isArray(data.steps) ? data.steps : undefined, ms: data.ms, webOnly: !unified }]);
          answered = true;
          actions.noteAnswer(!unified);
          // Something was just made in Salesforce: Puddles celebrates.
          if (cards.some((card) => card.kind === "exchange" || card.kind === "placed")) setCheering(true);
          // A new order goes straight onto the account page.
          for (const card of cards) {
            if (card.kind !== "placed") continue;
            const now = new Date();
            const day = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
            actions.addPlacedOrder({
              shopper: shopperKey,
              order_id: card.orderId,
              order_date: day,
              delivered_date: "",
              sku: card.sku,
              product_name: card.name,
              size: card.size,
              unit_price: card.total / card.quantity,
              quantity: card.quantity,
              status: card.status || "Processing",
              channel: "chat",
            });
          }
          say(data.reply, data.speech);
        } else if (data.code === "not_connected") {
          setProblem("not_connected");
        } else if (data.code === "busy") {
          setProblem("busy");
        } else {
          setProblem("error");
        }
      } catch {
        setProblem("error");
      } finally {
        setWaiting(false);
        actions.noteChat({ waiting: false, problem: !answered });
      }
    },
    [say, speak, shopperKey, waiting, unified],
  );

  // Opened from a button that carries a question: send it.
  useEffect(() => {
    if (!open || !pending) return;
    const timer = setTimeout(() => {
      const q = actions.takePendingQuestion();
      if (q) void ask(q);
    }, 0);
    return () => clearTimeout(timer);
  }, [open, pending, ask]);

  useEffect(() => {
    if (!open) {
      recognition.current?.stop();
      stopAllSpeech();
      return;
    }
    input.current?.focus({ preventScroll: true });
    // During the guided tour, Escape ends the tour and leaves the panel as it is.
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !getState().tour.active && actions.closeAssistant();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  // A new answer is shown from its first line, so it can be read from the top with its cards
  // below. Everything else (the shopper's own message, "Thinking", an error) scrolls to the end.
  useEffect(() => {
    const box = scroller.current;
    if (!box) return;
    const newest = messages[messages.length - 1];
    const answer = newest?.from === "assistant" && !waiting && !problem ? box.querySelector<HTMLElement>(`[data-message="${newest.id}"]`) : null;
    if (answer) box.scrollTo({ top: box.scrollTop + answer.getBoundingClientRect().top - box.getBoundingClientRect().top - 12, behavior: "smooth" });
    else box.scrollTo({ top: box.scrollHeight });
  }, [messages, waiting, problem]);

  // Puddles waves when the panel opens, and cheers for a moment after something is made.
  useEffect(() => {
    if (!open) return;
    const start = setTimeout(() => setGreeting(true), 0);
    const end = setTimeout(() => setGreeting(false), 1400);
    return () => {
      clearTimeout(start);
      clearTimeout(end);
    };
  }, [open]);
  useEffect(() => {
    if (!cheering) return;
    const timer = setTimeout(() => setCheering(false), 2000);
    return () => clearTimeout(timer);
  }, [cheering]);
  const mood: Mood = cheering ? "cheer" : waiting ? "think" : speaking ? "talk" : greeting ? "wave" : "idle";

  const toggleMic = () => {
    if (listening) {
      recognition.current?.stop();
      return;
    }
    const Rec = recognitionClass();
    if (!Rec) {
      setMicNote(true);
      return;
    }
    const rec = new Rec();
    rec.lang = "en-US";
    rec.interimResults = false;
    rec.onresult = (e) => {
      const heard = e.results[0]?.[0]?.transcript ?? "";
      if (heard) void ask(heard);
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    recognition.current = rec;
    setListening(true);
    rec.start();
  };

  // Drag or use the arrow keys on the right edge to change the panel's width.
  const onHandleDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const handle = e.currentTarget;
    handle.setPointerCapture(e.pointerId);
    const move = (ev: PointerEvent) => actions.setSideWidth(ev.clientX, false);
    const up = (ev: PointerEvent) => {
      actions.setSideWidth(ev.clientX);
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("pointerup", up);
    };
    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", up);
  };
  const onHandleKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      e.stopPropagation();
      actions.setSideWidth(width + (e.key === "ArrowRight" ? 24 : -24));
    } else if (e.key === "Home") {
      e.preventDefault();
      actions.setSideWidth(SIDE_DEFAULT);
    }
  };

  // Offered under the latest reply only, and not while a new answer is on its way.
  const last = messages[messages.length - 1];
  const suggestions =
    last?.from === "assistant" && !waiting && !problem && !offersNextStep(last.cards)
      ? followUps(
          last.text,
          messages.filter((m) => m.from === "shopper").map((m) => m.text),
        )
      : [];

  // Clears the conversation. The panel is keyed on the store's chat epoch, so raising it starts everything afresh.
  const canRestart = messages.length > 0 && !waiting && !touring;
  const newChat = () => {
    recognition.current?.stop();
    stopAllSpeech();
    actions.newChat();
  };

  const problemText = problem === "not_connected" ? copy.assistant.notConnected : problem === "busy" ? copy.assistant.busy : copy.assistant.error;

  return (
    <aside
      data-tour="chat"
      aria-label={copy.assistant.title}
      hidden={!open}
      className={`fixed inset-0 z-40 flex-col bg-paper lg:right-auto lg:w-[var(--side-open)] lg:border-r lg:border-line ${open ? "flex" : "hidden"}`}
    >
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize the assistant panel"
        tabIndex={0}
        onPointerDown={onHandleDown}
        onKeyDown={onHandleKey}
        onDoubleClick={() => actions.setSideWidth(SIDE_DEFAULT)}
        className="group absolute -right-2 top-0 z-10 hidden h-full w-4 cursor-col-resize touch-none select-none items-center justify-center lg:flex"
      >
        <span className="h-14 w-1.5 rounded-full bg-line group-hover:bg-rain group-focus-visible:bg-rain" />
      </div>

      <div className="flex items-center gap-2 border-b border-line px-3 py-2 sm:gap-3 sm:px-4 sm:py-3">
        <Puddles mood={mood} className="h-[72px] w-[72px] sm:h-[104px] sm:w-[104px]" />
        <div className="min-w-0 flex-1">
          <h2 className="text-xl normal-case font-semibold leading-tight">{copy.assistant.name}</h2>
          <p className="truncate text-[0.85rem] leading-tight text-ink-soft">{copy.assistant.role}</p>
          <div className="mt-1.5 max-w-[23rem]">
            <ShopperMenu variant="panel" />
          </div>
        </div>
        {/* Shown only while a reply is being read: it stops this reply and leaves read-aloud on for the next. */}
        {speaking && !touring && (
          <button
            type="button"
            onClick={() => stopAllSpeech()}
            aria-label={copy.assistant.speakStop}
            title={copy.assistant.speakStop}
            className="btn !min-h-11 !gap-1.5 border-[1.5px] border-line bg-sun !px-2.5 text-sun-ink hover:brightness-95"
          >
            <Stop className="h-5 w-5" />
            <span className="max-sm:hidden">{copy.assistant.speakStopShort}</span>
          </button>
        )}
        {/* On a phone this row has no room for it, so the same button sits under the conversation there. */}
        <button
          type="button"
          onClick={newChat}
          disabled={!canRestart}
          aria-label={copy.assistant.newChat}
          title={copy.assistant.newChat}
          className="btn btn-secondary !min-h-11 !w-11 !px-0 disabled:cursor-default disabled:opacity-45 max-sm:hidden"
        >
          <Restart />
        </button>
        <button
          type="button"
          onClick={() => {
            if (speak) {
              stopAllSpeech();
            } else {
              unlock(); // sound may only start from a tap
            }
            actions.setVoice(!speak);
          }}
          aria-pressed={speak}
          aria-label={speak ? copy.assistant.speakOff : copy.assistant.speakOn}
          title={speak ? copy.assistant.speakOff : copy.assistant.speakOn}
          className={`btn !min-h-11 !w-11 !px-0 ${speak ? "btn-primary" : "btn-secondary"}`}
        >
          {speak ? <Speaker /> : <SpeakerOff />}
        </button>
        <button type="button" onClick={() => actions.closeAssistant()} aria-label={`Close ${copy.assistant.name}`} className="btn btn-secondary !min-h-11 !w-11 !px-0">
          <Close />
        </button>
      </div>

      <div data-tour="switch" className={`flex items-center gap-3 border-b border-line px-4 py-2 ${unified ? "bg-surface" : "bg-sunk"}`}>
        <Database className={`h-5 w-5 shrink-0 ${unified ? "text-pine" : "text-ink-soft"}`} />
        <p className="min-w-0 flex-1 leading-tight">
          <span className="block text-[0.85rem] font-semibold">{copy.assistant.profile.label}</span>
          <span className="block text-[0.78rem] text-ink-soft">{unified ? copy.assistant.profile.on : copy.assistant.profile.off}</span>
        </p>
        <button
          type="button"
          role="switch"
          aria-checked={unified}
          aria-label={copy.assistant.profile.label}
          disabled={waiting}
          onClick={() => {
            // The mode is fixed when a session starts, so flipping it starts a new one. The earlier
            // answers stay on screen so the two can be compared.
            sessionId.current = null;
            stopAllSpeech();
            setProblem(null);
            setMessages((m) => [...m, { id: nextId.current++, from: "note", text: unified ? copy.assistant.profile.switchedOff : copy.assistant.profile.switchedOn }]);
            setUnified(!unified);
            actions.noteChat({ unified: !unified, problem: false });
          }}
          className={`relative h-8 w-14 shrink-0 cursor-pointer rounded-full border-[1.5px] border-line transition-colors disabled:cursor-default disabled:opacity-60 ${unified ? "bg-pine" : "bg-paper"}`}
        >
          <span className={`absolute top-1/2 h-5.5 w-5.5 -translate-y-1/2 rounded-full transition-[left] ${unified ? "left-[1.85rem] bg-pine-contrast" : "left-1 bg-ink-soft"}`} />
        </button>
      </div>

      <div ref={scroller} className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
        <p className="max-w-[88%] rounded-sm bg-sunk px-4 py-3">
          {copy.assistant.intro.replace(/^Hi,/, `Hi ${shopper.first_name},`)}
        </p>

        {messages.map((m) =>
          m.from === "note" ? (
            <p key={m.id} className="rise flex items-center gap-2 text-[0.8rem] font-medium text-ink-soft before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">
              <span className="max-w-[80%] text-center">{m.text}</span>
            </p>
          ) : m.from === "shopper" ? (
            <div key={m.id} className="rise flex items-end justify-end gap-2">
              <p className="max-w-[80%] whitespace-pre-wrap rounded-sm bg-pine px-4 py-3 text-pine-contrast">{m.text}</p>
              <Image src={`/images/shopper-${shopperKey}.jpg`} alt={shopper.first_name} width={72} height={72} className="h-9 w-9 shrink-0 rounded-full object-cover" />
            </div>
          ) : (
            <div key={m.id} data-message={m.id} className="space-y-2">
              <div className="rise flex items-end gap-2">
                <Image src="/images/logo.png" alt={copy.assistant.name} width={72} height={72} className="h-9 w-9 shrink-0 rounded-full bg-sunk" />
                <p className="max-w-[80%] whitespace-pre-wrap rounded-sm bg-sunk px-4 py-3">{m.text}</p>
              </div>
              <div className="space-y-2">
                {m.cards && <Cards cards={m.cards} live={m.id === last?.id && !waiting} onAsk={(text) => void ask(text)} />}
                {m.steps && typeof m.ms === "number" && <Steps steps={m.steps} ms={m.ms} />}
              </div>
            </div>
          ),
        )}

        {/* Starter questions: at the start, and again after the profile switch is flipped, so the same question can be asked both ways. */}
        {(messages.length === 0 || last?.from === "note") && !problem && !waiting && (
          <ul className="space-y-2">
            {copy.assistant.examples.map((q, i) => (
              <li key={q}>
                <button type="button" data-tour={i === 0 ? "starter" : undefined} onClick={() => void ask(q)} className="w-full cursor-pointer rounded-sm border border-line px-4 py-2.5 text-left hover:border-ink">
                  {q}
                </button>
              </li>
            ))}
          </ul>
        )}

        {suggestions.length > 0 && (
          <ul className="flex flex-wrap gap-2 pl-11" aria-label={copy.assistant.followUps}>
            {suggestions.map((q) => (
              <li key={q}>
                <button type="button" onClick={() => void ask(q)} className="cursor-pointer rounded-sm border border-line px-3 py-1.5 text-left text-[0.9rem] hover:border-ink">
                  {q}
                </button>
              </li>
            ))}
          </ul>
        )}

        {waiting && (
          <p role="status" className="flex w-fit items-center gap-2 rounded-sm bg-sunk px-4 py-3">
            <span>{copy.assistant.thinking}</span>
            {[0, 1, 2].map((i) => (
              <span key={i} className="h-2 w-2 rounded-full bg-ink" style={{ animation: `dot 1s ${i * 0.15}s infinite` }} />
            ))}
          </p>
        )}

        {problem && (
          <div role="alert" className="card space-y-3 bg-sunk px-4 py-3">
            <p>{problemText}</p>
            {problem === "error" && (
              <button type="button" onClick={() => void ask(lastQuestion)} className="btn btn-primary">
                {copy.assistant.retry}
              </button>
            )}
          </div>
        )}

        {canRestart && (
          <button type="button" onClick={newChat} className="mx-auto flex min-h-11 cursor-pointer items-center gap-1.5 px-3 text-[0.9rem] font-medium text-ink-soft hover:text-ink sm:hidden">
            <Restart className="h-4 w-4" />
            <span>{copy.assistant.newChat}</span>
          </button>
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void ask(draft);
        }}
        className="border-t border-line px-4 py-3"
      >
        {micNote && <p className="mb-2">{copy.assistant.micUnsupported}</p>}
        <div className="flex items-end gap-2">
          <textarea
            ref={input}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void ask(draft);
              }
            }}
            rows={1}
            maxLength={600}
            placeholder={listening ? "Listening" : copy.assistant.placeholder}
            aria-label={copy.assistant.placeholder}
            className="max-h-32 min-h-11 min-w-0 flex-1 resize-none rounded-sm border border-line bg-surface px-4 py-2 text-ink [field-sizing:content] placeholder:text-ink-soft"
          />
          <button
            type="button"
            onClick={toggleMic}
            aria-pressed={listening}
            aria-label={listening ? copy.assistant.micStop : copy.assistant.micStart}
            title={listening ? copy.assistant.micStop : copy.assistant.micStart}
            // Yellow, so speaking stands out as the easy way to ask; green with a pulse while listening.
            className={`btn relative !min-h-11 !w-11 !px-0 ${listening ? "btn-primary" : "!border-line !bg-sun !text-sun-ink"}`}
          >
            {listening && <span className="mic-ring absolute inset-0 rounded-sm bg-pine" />}
            <Mic className="relative h-5 w-5" />
          </button>
          <button type="submit" disabled={waiting || !draft.trim()} aria-label={copy.assistant.send} className="btn btn-primary !min-h-11 !w-11 !px-0">
            <Send />
          </button>
        </div>
        <Link href="/about" className="mt-2.5 flex items-center justify-center gap-1.5 text-[0.78rem] text-ink-soft hover:text-ink">
          <span>{copy.assistant.poweredBy}</span>
          <Image src="/images/brand/salesforce.svg" alt="Salesforce" width={92} height={64} unoptimized className="h-5 w-auto" />
          <span className="font-semibold text-ink">Salesforce</span>
          <span className="max-[420px]:hidden">· {copy.assistant.poweredByDetail}</span>
        </Link>
      </form>
    </aside>
  );
}

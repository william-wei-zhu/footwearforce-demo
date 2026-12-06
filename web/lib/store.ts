"use client";

import { useSyncExternalStore } from "react";
import { DEFAULT_SHOPPER, isShopperKey, type OnlineOrder, type ShopperKey } from "./shoppers";
import { type ChatSignal, QUIET_CHAT, stepsFor } from "./tour";

// A tiny shared store. The server and the first browser render both use the defaults, and the saved
// values are applied right after, so the page the server sent and the page the browser builds agree.

export type ThemeChoice = "light" | "dark" | "system";

type State = {
  hydrated: boolean;
  shopper: ShopperKey;
  theme: ThemeChoice;
  assistantOpen: boolean;
  pendingQuestion: string | null;
  sideWidth: number;
  /** Read Puddles' replies aloud. On unless the visitor turned it off. */
  voice: boolean;
  /** Orders placed during this visit, in the chat or on a product page, newest first: the account page shows them at once and then reads Salesforce. */
  placed: PlacedOrder[];
  /** The guided tour: whether it is running, which step it is on, and whether it is the short one for small screens. */
  /** `welcome` is the start card shown before the first one, when the tour opened without a click. */
  tour: { active: boolean; index: number; compact: boolean; welcome: boolean };
  /** What the tour needs to know about the conversation, reported by the panel. */
  chat: ChatSignal;
  /** Raised to start the conversation afresh: by the panel's new chat button, and by the tour so its first question is always on screen. */
  chatEpoch: number;
};

/** Where a demo order was placed: with Puddles in the chat, or with the product page's button. */
export type OrderChannel = "chat" | "website";

export type PlacedOrder = OnlineOrder & { shopper: ShopperKey; quantity: number; channel: OrderChannel };

export const SIDE_DEFAULT = 560;
export const SIDE_MIN = 340;
export const SIDE_MAX = 780;

const initial: State = {
  hydrated: false,
  shopper: DEFAULT_SHOPPER,
  theme: "system",
  assistantOpen: false,
  pendingQuestion: null,
  sideWidth: SIDE_DEFAULT,
  voice: true,
  placed: [],
  tour: { active: false, index: 0, compact: false, welcome: false },
  chat: QUIET_CHAT,
  chatEpoch: 0,
};

let state = initial;
const listeners = new Set<() => void>();

function set(patch: Partial<State>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** The current values, for code that reacts to an event and is not drawing anything. */
export const getState = () => state;

export function useStore<T>(selector: (s: State) => T): T {
  return useSyncExternalStore(
    subscribe,
    () => selector(state),
    () => selector(initial),
  );
}

const save = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Private mode or storage disabled: the choice simply lasts for this visit only.
  }
};

export const clampSide = (w: number) => {
  const max = typeof window === "undefined" ? SIDE_MAX : Math.min(SIDE_MAX, Math.round(window.innerWidth * 0.6));
  return Math.max(SIDE_MIN, Math.min(max, Math.round(w)));
};

export function applyTheme(choice: ThemeChoice) {
  const dark = choice === "dark" || (choice === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
}

export const actions = {
  hydrate() {
    if (state.hydrated) return;
    let shopper = state.shopper;
    let theme = state.theme;
    let sideWidth = state.sideWidth;
    // On wide screens the assistant starts open, unless the visitor closed it on an earlier visit.
    let assistantOpen = state.assistantOpen;
    let voice = state.voice;
    try {
      voice = localStorage.getItem("ff-voice-2") !== "off";
      assistantOpen = assistantOpen || (window.innerWidth >= 1024 && localStorage.getItem("ff-assistant") !== "closed");
      const s = localStorage.getItem("ff-shopper");
      if (isShopperKey(s)) shopper = s;
      const t = localStorage.getItem("ff-theme");
      if (t === "light" || t === "dark" || t === "system") theme = t;
      const w = Number(localStorage.getItem("ff-side-2"));
      if (w) sideWidth = clampSide(w);
    } catch {
      // Keep the defaults.
    }
    set({ hydrated: true, shopper, theme, sideWidth, assistantOpen, voice });
  },
  setShopper(shopper: ShopperKey) {
    save("ff-shopper", shopper);
    // The panel starts a new conversation for the new shopper, so what the tour knew about the old one goes too.
    set(shopper === state.shopper ? { shopper } : { shopper, chat: QUIET_CHAT });
  },
  setTheme(theme: ThemeChoice) {
    save("ff-theme", theme);
    applyTheme(theme);
    set({ theme });
  },
  openAssistant(question?: string) {
    save("ff-assistant", "open");
    set({ assistantOpen: true, pendingQuestion: question ?? null });
  },
  closeAssistant() {
    save("ff-assistant", "closed");
    set({ assistantOpen: false, pendingQuestion: null });
  },
  takePendingQuestion() {
    const q = state.pendingQuestion;
    if (q) set({ pendingQuestion: null });
    return q;
  },
  setVoice(voice: boolean) {
    save("ff-voice-2", voice ? "on" : "off");
    set({ voice });
  },
  /** Notes an order just placed, in the chat or on a product page, for this visit only. Salesforce keeps the lasting record. */
  addPlacedOrder(order: PlacedOrder) {
    set({ placed: [order, ...state.placed.filter((o) => o.order_id !== order.order_id)].slice(0, 20) });
  },
  /** The panel reports what happened in the conversation. */
  noteChat(patch: Partial<ChatSignal>) {
    set({ chat: { ...state.chat, ...patch } });
  },
  noteAnswer(webOnly: boolean) {
    set({ chat: { ...state.chat, answers: state.chat.answers + 1, webOnlyAnswers: state.chat.webOnlyAnswers + (webOnly ? 1 : 0) } });
  },
  /** Clears the conversation and starts a new one with the same shopper. Orders already placed stay. */
  newChat() {
    set({ chat: QUIET_CHAT, chatEpoch: state.chatEpoch + 1, pendingQuestion: null });
  },
  /**
   * Starts the tour from its first card. The tour's story is Maya's, so it signs her in, and it
   * begins a new conversation so that her first question is there to be asked. When the tour opens
   * by itself, it starts on a welcome card: browsers only play sound after a click, so the visitor's
   * click on Start is what lets the first card be read aloud.
   */
  startTour(welcome = false) {
    save("ff-shopper", DEFAULT_SHOPPER);
    set({
      shopper: DEFAULT_SHOPPER,
      chat: QUIET_CHAT,
      chatEpoch: state.chatEpoch + 1,
      pendingQuestion: null,
      tour: { active: true, index: 0, compact: window.innerWidth < 1024, welcome },
    });
  },
  /** Leaves the welcome card for the first card, with read-aloud on or off as the visitor chose. */
  beginTour(sound: boolean) {
    if (!state.tour.active) return;
    actions.setVoice(sound);
    set({ tour: { ...state.tour, welcome: false } });
  },
  /** Moves the tour on or back by one card. Past the last card, the tour ends. */
  moveTour(by: 1 | -1) {
    if (!state.tour.active || state.tour.welcome) return;
    const steps = stepsFor(state.tour.compact);
    const index = state.tour.index + by;
    if (index >= steps.length) return actions.endTour();
    if (index < 0) return;
    const chat = steps[index].chat;
    if (chat === "open" && !state.assistantOpen) actions.openAssistant();
    if (chat === "closed" && state.assistantOpen) actions.closeAssistant();
    set({ tour: { ...state.tour, index } });
  },
  /** Ends the tour, finished or not, and remembers that this visitor has had it. */
  endTour() {
    save("ff-tour", "done");
    set({ tour: { ...state.tour, active: false, welcome: false } });
  },
  setSideWidth(w: number, persist = true) {
    const sideWidth = clampSide(w);
    if (persist) save("ff-side-2", String(sideWidth));
    set({ sideWidth });
  },
};

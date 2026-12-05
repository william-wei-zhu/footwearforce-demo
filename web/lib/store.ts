"use client";

import { useSyncExternalStore } from "react";
import { DEFAULT_SHOPPER, isShopperKey, type OnlineOrder, type ShopperKey } from "./shoppers";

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
  /** Orders placed in the chat on this device, newest first, so the account page can show them at once. */
  placed: PlacedOrder[];
};

export type PlacedOrder = OnlineOrder & { shopper: ShopperKey; quantity: number };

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
    let placed = state.placed;
    try {
      const saved: unknown = JSON.parse(localStorage.getItem("ff-orders") ?? "[]");
      if (Array.isArray(saved)) placed = saved.filter((o) => o && typeof o.order_id === "string" && isShopperKey(o.shopper)).slice(0, 20);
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
    set({ hydrated: true, shopper, theme, sideWidth, assistantOpen, voice, placed });
  },
  setShopper(shopper: ShopperKey) {
    save("ff-shopper", shopper);
    set({ shopper });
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
  /** Remembers an order the assistant just placed. The same order number replaces the earlier entry. */
  addPlacedOrder(order: PlacedOrder) {
    const placed = [order, ...state.placed.filter((o) => o.order_id !== order.order_id)].slice(0, 20);
    save("ff-orders", JSON.stringify(placed));
    set({ placed });
  },
  setSideWidth(w: number, persist = true) {
    const sideWidth = clampSide(w);
    if (persist) save("ff-side-2", String(sideWidth));
    set({ sideWidth });
  },
};

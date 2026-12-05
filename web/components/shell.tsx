"use client";

import { useEffect } from "react";
import { actions, applyTheme, SIDE_DEFAULT, useStore } from "@/lib/store";

/**
 * Wraps the page. Loads saved choices once, and on wide screens makes room on the left for the
 * assistant panel. The panel and this padding both read the same --side-open variable, so they
 * can never disagree about the width.
 */
export function Shell({ children }: { children: React.ReactNode }) {
  const open = useStore((s) => s.assistantOpen);
  const width = useStore((s) => s.sideWidth);
  const theme = useStore((s) => s.theme);

  useEffect(() => {
    actions.hydrate();
    const onResize = () => actions.setSideWidth(Number(localStorage.getItem("ff-side-2")) || SIDE_DEFAULT, false);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    if (theme !== "system") return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => applyTheme("system");
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [theme]);

  useEffect(() => {
    document.documentElement.style.setProperty("--side-open", open ? `${width}px` : "0px");
  }, [open, width]);

  return <div className="flex min-h-screen flex-col lg:pl-[var(--side-open)]">{children}</div>;
}

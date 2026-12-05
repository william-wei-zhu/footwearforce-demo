"use client";

import copy from "@/content/copy.json";
import { Play } from "@/components/icons";
import { actions } from "@/lib/store";

/** Starts the guided tour again, from wherever it is placed. */
export function TourButton({ variant = "button" }: { variant?: "header" | "button" | "link" }) {
  if (variant === "link") {
    return (
      <button type="button" onClick={() => actions.startTour()} className="cursor-pointer font-medium underline underline-offset-4">
        {copy.tour.start}
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={() => actions.startTour()}
      aria-label={copy.tour.start}
      title={copy.tour.start}
      className={`btn btn-secondary ${variant === "header" ? "!min-h-11 !gap-1.5 !px-3 max-sm:hidden" : ""}`}
    >
      <Play className={variant === "header" ? "h-4 w-4" : "h-5 w-5"} />
      {variant === "header" ? copy.tour.startShort : copy.tour.start}
    </button>
  );
}

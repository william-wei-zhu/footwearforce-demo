"use client";

import copy from "@/content/copy.json";
import { Play } from "@/components/icons";
import { actions } from "@/lib/store";

/** Starts the guided tour again, from wherever it is placed: the header, the footer or the About page. */
export function TourButton({ variant = "button" }: { variant?: "header" | "button" | "link" }) {
  if (variant === "link") {
    return (
      <button type="button" onClick={() => actions.startTour()} title={copy.tour.startHint} className="cursor-pointer font-medium underline underline-offset-4">
        {copy.tour.start}
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={() => actions.startTour()}
      title={copy.tour.startHint}
      className={`btn btn-secondary ${variant === "header" ? "!min-h-11 !gap-1.5 !px-3" : ""}`}
    >
      <Play className={variant === "header" ? "h-4 w-4" : "h-5 w-5"} />
      {copy.tour.start}
    </button>
  );
}

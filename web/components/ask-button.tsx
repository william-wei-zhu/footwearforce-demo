"use client";

import { Chat } from "@/components/icons";
import { actions } from "@/lib/store";

/** Opens the assistant panel. With a question, it also sends that question straight away. */
export function AskButton({
  label,
  question,
  variant = "primary",
  className = "",
  icon = true,
}: {
  label: string;
  question?: string;
  variant?: "primary" | "secondary";
  className?: string;
  icon?: boolean;
}) {
  return (
    <button type="button" onClick={() => actions.openAssistant(question)} className={`btn btn-${variant} ${className}`}>
      {icon && <Chat />}
      {label}
    </button>
  );
}

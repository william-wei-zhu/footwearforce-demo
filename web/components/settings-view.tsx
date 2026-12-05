"use client";

import copy from "@/content/copy.json";
import { ShopperMenu } from "@/components/shopper-menu";
import { actions, type ThemeChoice, useStore } from "@/lib/store";

export function SettingsView() {
  const theme = useStore((s) => s.theme);
  const options = copy.settings.themeOptions.map((label) => ({ label, value: label.toLowerCase() as ThemeChoice }));

  return (
    <section className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
      <h1 className="text-4xl sm:text-5xl">{copy.settings.heading}</h1>

      <div className="card mt-7 px-5 py-5">
        <h2 className="text-xl">{copy.settings.themeLabel}</h2>
        <div role="radiogroup" aria-label={copy.settings.themeLabel} className="mt-3 flex flex-wrap gap-2">
          {options.map((o) => (
            <button
              key={o.value}
              type="button"
              role="radio"
              aria-checked={theme === o.value}
              onClick={() => actions.setTheme(o.value)}
              className={`btn ${theme === o.value ? "btn-primary" : "btn-secondary"}`}
            >
              {o.label}
            </button>
          ))}
        </div>
      </div>

      <div className="card mt-4 px-5 py-5">
        <h2 className="text-xl">{copy.settings.shopperLabel}</h2>
        <p className="mt-2">{copy.settings.shopperHelp}</p>
        <div className="mt-3">
          <ShopperMenu variant="page" />
        </div>
      </div>
    </section>
  );
}

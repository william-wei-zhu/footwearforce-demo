import type { Metadata } from "next";
import copy from "@/content/copy.json";

export const metadata: Metadata = { title: copy.privacy.heading };

export default function Privacy() {
  return (
    <section className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
      <h1 className="text-4xl sm:text-5xl">{copy.privacy.heading}</h1>
      <div className="mt-7 space-y-4">
        {copy.privacy.sections.map((s) => (
          <div key={s.title} className="card px-5 py-5">
            <h2 className="text-xl">{s.title}</h2>
            <p className="mt-2">{s.body}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

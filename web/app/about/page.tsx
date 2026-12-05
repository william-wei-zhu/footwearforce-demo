import type { Metadata } from "next";
import copy from "@/content/copy.json";
import { Architecture } from "@/components/architecture";
import { AskButton } from "@/components/ask-button";

export const metadata: Metadata = { title: copy.about.heading };

export default function About() {
  const { about } = copy;
  return (
    <section className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
      <h1 className="text-4xl sm:text-5xl">{about.heading}</h1>
      <p className="mt-4 text-lg">{copy.mission}</p>
      <p className="card mt-6 px-5 py-5 text-lg">{about.intro}</p>

      <h2 className="mt-10 text-3xl">{about.howHeading}</h2>
      <ol className="mt-5 space-y-4">
        {about.steps.map((step, i) => (
          <li key={step.title} className="card flex gap-4 px-5 py-5">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-line bg-sun text-xl font-semibold text-sun-ink">{i + 1}</span>
            <div>
              <h3 className="text-xl">{step.title}</h3>
              <p className="mt-1">{step.body}</p>
            </div>
          </li>
        ))}
      </ol>

      <h2 className="mt-12 text-3xl">{about.architecture.heading}</h2>
      <p className="mb-6 mt-3 text-lg">{about.architecture.intro}</p>
      <Architecture />

      <h2 className="mt-12 text-3xl">{about.architecture.stackHeading}</h2>
      <dl className="mt-5 border-t border-line">
        {about.architecture.stack.map((row) => (
          <div key={row.layer} className="grid gap-1 border-b border-line py-3 sm:grid-cols-[11rem_1fr] sm:gap-4">
            <dt className="font-semibold">{row.layer}</dt>
            <dd>{row.tools}</dd>
          </div>
        ))}
      </dl>

      <h2 className="mt-12 text-3xl">{about.architecture.integrationHeading}</h2>
      <ol className="mt-5 list-decimal space-y-3 pl-6">
        {about.architecture.integration.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ol>
      <p className="mt-6">
        <a href={about.architecture.repoUrl} target="_blank" rel="noreferrer" className="font-medium underline underline-offset-4">
          {about.architecture.repoLabel}
        </a>
      </p>

      <p className="card mt-10 bg-sunk px-5 py-4">{about.fictionalNote}</p>
      <AskButton label={copy.home.assistantCta} className="mt-6" />
    </section>
  );
}

import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import copy from "@/content/copy.json";
import { PRODUCTS, usd } from "@/lib/products";

export const metadata: Metadata = { title: copy.shop.heading };

export default function Shop() {
  return (
    <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
      <h1 className="text-4xl sm:text-5xl">{copy.shop.heading}</h1>
      <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {PRODUCTS.map((p) => (
          <li key={p.sku}>
            <Link href={`/shop/${p.slug}`} className="card group block h-full overflow-hidden transition-transform hover:-translate-y-1">
              <Image src={p.image} alt={p.name} width={1168} height={880} sizes="(min-width: 1024px) 360px, (min-width: 640px) 50vw, 100vw" className="aspect-[4/3] w-full border-b-2 border-line object-cover" />
              <div className="px-5 py-4">
                <p className="kicker">{p.line}</p>
                <div className="mt-1 flex items-baseline justify-between gap-3">
                  <h2 className="text-xl">{p.name}</h2>
                  <span className="font-extrabold">{usd(p.price)}</span>
                </div>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AskButton } from "@/components/ask-button";
import { BuyBox } from "@/components/buy-box";
import { Drop } from "@/components/icons";
import { productBySlug, PRODUCTS, usd } from "@/lib/products";

export const generateStaticParams = () => PRODUCTS.map((p) => ({ slug: p.slug }));

export async function generateMetadata({ params }: PageProps<"/shop/[slug]">): Promise<Metadata> {
  const product = productBySlug((await params).slug);
  return product ? { title: product.name, description: product.description } : {};
}

export default async function ProductPage({ params }: PageProps<"/shop/[slug]">) {
  const product = productBySlug((await params).slug);
  if (!product) notFound();

  return (
    <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      <Link href="/shop" className="font-bold underline decoration-2 underline-offset-4">
        Back to the shop
      </Link>
      <div className="mt-5 grid gap-8 lg:grid-cols-[1.1fr_1fr] lg:gap-12">
        <Image
          src={product.image}
          alt={product.name}
          width={1168}
          height={880}
          priority
          sizes="(min-width: 1024px) 600px, 100vw"
          className="card aspect-[4/3] w-full object-cover shadow-[0_6px_0_0_var(--line)]"
        />
        <div>
          <p className="kicker">{product.line}</p>
          <h1 className="mt-2 text-4xl sm:text-5xl">{product.name}</h1>
          <p className="mt-3 text-3xl font-extrabold">{usd(product.price)}</p>
          <p className="mt-4 text-lg">{product.description}</p>
          <ul className="mt-5 flex flex-wrap gap-2">
            {product.features.map((f) => (
              <li key={f} className="rounded-full border-2 border-line bg-sunk px-4 py-1.5 font-bold">
                {f}
              </li>
            ))}
          </ul>
          {product.fitNote && (
            <div className="card mt-6 flex gap-3 bg-sunk px-4 py-4">
              <Drop className="mt-1 h-6 w-6 shrink-0 text-rain" />
              <div>
                <p>{product.fitNote}</p>
                <AskButton label="Ask which size fits me" question={`What size should I get in the ${product.name}?`} variant="secondary" className="mt-3" />
              </div>
            </div>
          )}
          <BuyBox sized={product.sized} />
        </div>
      </div>
    </section>
  );
}

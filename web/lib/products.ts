import copy from "@/content/copy.json";

export type Sku = "FF-RR" | "FF-TT" | "FF-CH" | "FF-SJ" | "FF-MS";

export type Product = {
  sku: Sku;
  slug: string;
  name: string;
  line: string;
  price: number;
  sized: boolean;
  waterproof: boolean;
  image: string;
  description: string;
  features: string[];
  fitNote: string;
};

// Names, lines and prices mirror data/out/products.csv, which is what Salesforce is loaded from.
const base: Omit<Product, "description" | "features" | "fitNote">[] = [
  { sku: "FF-RR", slug: "rainline-road", name: "Rainline Road", line: "Road Running", price: 150, sized: true, waterproof: false, image: "/images/rainline-road.jpg" },
  { sku: "FF-TT", slug: "tidewater-trail", name: "Tidewater Trail", line: "Trail Running", price: 165, sized: true, waterproof: true, image: "/images/tidewater-trail.jpg" },
  { sku: "FF-CH", slug: "cedar-mid-hiker", name: "Cedar Mid Hiker", line: "Hiking", price: 185, sized: true, waterproof: true, image: "/images/cedar-mid-hiker.jpg" },
  { sku: "FF-SJ", slug: "stormshell-run-jacket", name: "Stormshell Run Jacket", line: "Apparel", price: 140, sized: false, waterproof: true, image: "/images/stormshell-jacket.jpg" },
  { sku: "FF-MS", slug: "merino-trail-socks", name: "Merino Trail Socks 3-Pack", line: "Accessories", price: 36, sized: false, waterproof: false, image: "/images/merino-socks.jpg" },
];

export const PRODUCTS: Product[] = base.map((p) => ({ ...p, ...copy.products[p.sku] }));

export const SHOE_SIZES = [6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10, 10.5, 11, 11.5, 12, 13];

export const productBySlug = (slug: string) => PRODUCTS.find((p) => p.slug === slug);
export const productBySku = (sku: string) => PRODUCTS.find((p) => p.sku === sku);
export const usd = (n: number) => `$${n}`;

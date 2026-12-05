import generated from "./shoppers.generated.json";

export type ShopperKey = "maya" | "jordan";

export type OnlineOrder = {
  order_id: string;
  order_date: string;
  delivered_date: string;
  sku: string;
  product_name: string;
  size: number | string;
  unit_price: number;
  status: string;
};

export type Shopper = {
  key: ShopperKey;
  customer_id: string;
  first_name: string;
  last_name: string;
  city: string;
  state: string;
  loyalty_tier: "Bronze" | "Silver" | "Gold";
  loyalty_points: number;
  member_since: string;
  online_orders: OnlineOrder[];
};

export const SHOPPERS = generated.shoppers as Shopper[];
export const DEFAULT_SHOPPER: ShopperKey = "maya";
export const shopperByKey = (key: string) => SHOPPERS.find((s) => s.key === key) ?? SHOPPERS[0];
export const isShopperKey = (v: unknown): v is ShopperKey => v === "maya" || v === "jordan";

// The fictional return policy. Also written in CLAUDE.md and enforced by the Salesforce agent.
export const RETURN_WINDOW_DAYS = { Bronze: 30, Silver: 45, Gold: 90 } as const;

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
// Formats a YYYY-MM-DD string without touching the clock or the time zone, so server and browser agree.
export const formatDate = (iso: string) => {
  if (!iso) return "";
  const [y, m, d] = iso.split("-").map(Number);
  return `${MONTHS[m - 1]} ${d}, ${y}`;
};

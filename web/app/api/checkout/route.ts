import { accessToken } from "@/lib/agentforce";
import { productBySku, SHOE_SIZES } from "@/lib/products";
import { createLimiter, trustedClientIp } from "@/lib/rate-limit";
import { isShopperKey, shopperByKey } from "@/lib/shoppers";

// Places an order from the product page, through the same Salesforce order logic the assistant uses
// in chat. The customer id comes from the server's own list, keyed by the persona, so the browser
// cannot name a customer. No payment is taken: this is a demo store.

const perIp = createLimiter(10, 60_000);

export type CheckoutResult = { orderId: string; sku: string; size: string; quantity: number; total: number; status: string };

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { shopper?: unknown; sku?: unknown; size?: unknown; quantity?: unknown } | null;
  const product = typeof body?.sku === "string" ? productBySku(body.sku) : undefined;
  const size = typeof body?.size === "number" && SHOE_SIZES.includes(body.size) ? String(body.size) : "";
  const quantity = Number.isInteger(body?.quantity) && (body?.quantity as number) >= 1 && (body?.quantity as number) <= 3 ? (body?.quantity as number) : 0;
  if (!isShopperKey(body?.shopper) || !product || (product.sized && !size) || !quantity) return Response.json({ code: "invalid" }, { status: 400 });
  if (!perIp.take(trustedClientIp(request.headers), Date.now())) return Response.json({ code: "slow_down" }, { status: 429 });

  const { SF_INSTANCE_URL, SF_CLIENT_ID, SF_CLIENT_SECRET } = process.env;
  if (!SF_INSTANCE_URL || !SF_CLIENT_ID || !SF_CLIENT_SECRET) return Response.json({ code: "not_connected" }, { status: 503 });
  const config = { instanceUrl: SF_INSTANCE_URL.replace(/\/+$/, ""), clientId: SF_CLIENT_ID, clientSecret: SF_CLIENT_SECRET };

  try {
    for (const fresh of [false, true]) {
      const res = await fetch(`${config.instanceUrl}/services/apexrest/ff/checkout`, {
        method: "POST",
        headers: { "content-type": "application/json", accept: "application/json", authorization: `Bearer ${await accessToken(config, fresh)}` },
        body: JSON.stringify({ customerId: shopperByKey(body.shopper).customer_id, sku: product.sku, size: product.sized ? size : "", quantity: String(quantity) }),
        cache: "no-store",
        signal: AbortSignal.timeout(10_000),
      });
      if (res.status === 401 && !fresh) continue;
      if (res.status === 422) return Response.json({ code: "refused" }, { status: 422 });
      if (!res.ok) throw new Error(`checkout endpoint ${res.status}`);
      const data = (await res.json()) as Record<string, unknown>;
      const orderId = typeof data.orderId === "string" ? data.orderId.slice(0, 20) : "";
      if (data.placed !== true || !/^WEB-\d+$/.test(orderId)) throw new Error("order not placed");
      // Name and price come from the site's own catalog, not from the answer.
      const result: CheckoutResult = { orderId, sku: product.sku, size: product.sized ? size : "", quantity, total: product.price * quantity, status: "Processing" };
      return Response.json(result);
    }
    throw new Error("unauthorized");
  } catch (e) {
    console.error("checkout failed", e instanceof Error ? e.message : e);
    return Response.json({ code: "unavailable" }, { status: 502 });
  }
}

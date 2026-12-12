import { getPaymentQuote } from "../../src/core/consumer.mjs";

export async function onRequestGet(context) {
  const url = new URL(context.request.url);
  try {
    const data = await getPaymentQuote(
      {
        token: url.searchParams.get("token") || "SOL",
        usdAmount: Number(url.searchParams.get("usd") || 25),
        recipient: url.searchParams.get("to") || "vines1vzrYbzLMRdu58ou5XTby4qAqVRLmqo36NKPTg",
        label: url.searchParams.get("label") || "SolPayBlink Checkout",
        message: url.searchParams.get("msg") || "Instant Solana Pay via CoinGecko live rate",
      },
      context.env || {}
    );
    return new Response(JSON.stringify(data), {
      status: 200,
      headers: { "Content-Type": "application/json; charset=utf-8" },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 400,
      headers: { "Content-Type": "application/json; charset=utf-8" },
    });
  }
}

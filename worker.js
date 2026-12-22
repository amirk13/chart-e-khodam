const ALLOWED_ORIGINS = new Set(["https://amirk13.github.io"]);
const ALLOWED_SYMBOLS = new Set(["BTC-USDT","ETH-USDT","BNB-USDT","SOL-USDT","XRP-USDT","DOGE-USDT","ADA-USDT"]);
const ALLOWED_TYPES = new Set(["1min","5min","15min","1hour","4hour","1day","1week"]);

export default {
  async fetch(request) {
    const origin = request.headers.get("Origin") || "";
    const cors = {
      "Access-Control-Allow-Origin": ALLOWED_ORIGINS.has(origin) ? origin : "https://amirk13.github.io",
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Vary": "Origin"
    };

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: cors });
    }
    if (request.method !== "GET") {
      return Response.json({ error: "Method not allowed" }, { status: 405, headers: cors });
    }
    if (origin && !ALLOWED_ORIGINS.has(origin)) {
      return Response.json({ error: "Origin not allowed" }, { status: 403, headers: cors });
    }

    const url = new URL(request.url);
    if (url.pathname !== "/api/kucoin-candles") {
      return Response.json({ error: "Not found" }, { status: 404, headers: cors });
    }

    const symbol = url.searchParams.get("symbol") || "";
    const type = url.searchParams.get("type") || "";
    if (!ALLOWED_SYMBOLS.has(symbol) || !ALLOWED_TYPES.has(type)) {
      return Response.json({ error: "Invalid symbol or timeframe" }, { status: 400, headers: cors });
    }

    try {
      const upstream = new URL("https://api.kucoin.com/api/v1/market/candles");
      upstream.searchParams.set("symbol", symbol);
      upstream.searchParams.set("type", type);
      const response = await fetch(upstream, {
        headers: { "Accept": "application/json" },
        cf: { cacheTtl: 10, cacheEverything: true }
      });
      const body = await response.text();
      return new Response(body, {
        status: response.status,
        headers: {
          ...cors,
          "Content-Type": response.headers.get("Content-Type") || "application/json; charset=utf-8",
          "Cache-Control": "public, max-age=10"
        }
      });
    } catch (error) {
      return Response.json({ error: "KuCoin upstream unavailable" }, { status: 502, headers: cors });
    }
  }
};

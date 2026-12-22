const ALLOWED_ORIGINS = new Set(["https://amirk13.github.io"]);
const ALLOWED_SYMBOLS = new Set(["BTCUSDT","ETHUSDT","BNBUSDT","SOLUSDT","XRPUSDT","DOGEUSDT","ADAUSDT"]);
const ALLOWED_INTERVALS = new Set(["1m","5m","15m","1h","4h","1d","1w"]);

export default {
  async fetch(request) {
    const origin = request.headers.get("Origin") || "";
    const cors = {
      "Access-Control-Allow-Origin": ALLOWED_ORIGINS.has(origin) ? origin : "https://amirk13.github.io",
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Vary": "Origin"
    };

    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    if (request.method !== "GET") return Response.json({ error: "Method not allowed" }, { status: 405, headers: cors });
    if (origin && !ALLOWED_ORIGINS.has(origin)) return Response.json({ error: "Origin not allowed" }, { status: 403, headers: cors });

    const url = new URL(request.url);
    if (url.pathname !== "/api/toobit-candles") return Response.json({ error: "Not found" }, { status: 404, headers: cors });

    const symbol = url.searchParams.get("symbol") || "";
    const interval = url.searchParams.get("interval") || "";
    const startTime = url.searchParams.get("startTime") || "";
    const endTime = url.searchParams.get("endTime") || "";
    if (!ALLOWED_SYMBOLS.has(symbol) || !ALLOWED_INTERVALS.has(interval)) {
      return Response.json({ error: "Invalid symbol or interval" }, { status: 400, headers: cors });
    }

    try {
      const upstream = new URL("https://api.toobit.com/quote/v1/klines");
      upstream.searchParams.set("symbol", symbol);
      upstream.searchParams.set("interval", interval);
      upstream.searchParams.set("limit", "500");
      if (startTime) upstream.searchParams.set("startTime", startTime);
      if (endTime) upstream.searchParams.set("endTime", endTime);
      const response = await fetch(upstream, { headers: { "Accept": "application/json" }, cf: { cacheTtl: 5, cacheEverything: true } });
      const body = await response.text();
      return new Response(body, {
        status: response.status,
        headers: { ...cors, "Content-Type": response.headers.get("Content-Type") || "application/json; charset=utf-8", "Cache-Control": "public, max-age=5" }
      });
    } catch (error) {
      return Response.json({ error: "Toobit upstream unavailable" }, { status: 502, headers: cors });
    }
  }
};
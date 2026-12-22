const ALLOWED_ORIGINS = new Set(["https://amirk13.github.io"]);
const SYMBOLS = new Set(["BTCUSDT","ETHUSDT","BNBUSDT","SOLUSDT","XRPUSDT","DOGEUSDT","ADAUSDT"]);
const INTERVALS = new Set(["1m","5m","15m","1h","4h","1d","1w"]);
const corsFor = origin => ({
 "Access-Control-Allow-Origin": ALLOWED_ORIGINS.has(origin) ? origin : "https://amirk13.github.io",
 "Access-Control-Allow-Methods":"GET, OPTIONS",
 "Access-Control-Allow-Headers":"Content-Type",
 "Vary":"Origin"
});
const json=(data,status,headers)=>new Response(JSON.stringify(data),{status,headers:{...headers,"Content-Type":"application/json; charset=utf-8"}});
export default { async fetch(request) {
 const origin=request.headers.get("Origin")||"",cors=corsFor(origin);
 if(request.method==="OPTIONS") return new Response(null,{status:204,headers:cors});
 if(request.method!=="GET") return json({error:"Method not allowed"},405,cors);
 if(origin&&!ALLOWED_ORIGINS.has(origin)) return json({error:"Origin not allowed"},403,cors);
 const u=new URL(request.url),symbol=u.searchParams.get("symbol")||"",interval=u.searchParams.get("interval")||"";
 if(!SYMBOLS.has(symbol)||!INTERVALS.has(interval)) return json({error:"Invalid symbol or interval"},400,cors);
 try {
  if(u.pathname==="/api/toobit-candles"){
   const upstream=new URL("https://api.toobit.com/quote/v1/klines");
   upstream.searchParams.set("symbol",symbol);upstream.searchParams.set("interval",interval);upstream.searchParams.set("limit","500");
   const r=await fetch(upstream,{headers:{Accept:"application/json"},cf:{cacheTtl:5,cacheEverything:true}});
   const raw=await r.json();
   const rows=Array.isArray(raw)?raw:(raw.data||raw.result||[]);
   const out=rows.map(x=>({time:+x[0]/1000,open:+x[1],high:+x[2],low:+x[3],close:+x[4],volume:+x[5]}));
   return json(out,r.status,cors);
  }
  if(u.pathname==="/api/tabdeal-candles"){
   const upstream=new URL("https://api1.tabdeal.org/r/fapi/v1/klines");
   upstream.searchParams.set("symbol",symbol);upstream.searchParams.set("interval",interval);upstream.searchParams.set("limit","500");
   const r=await fetch(upstream,{headers:{Accept:"application/json"}});
   const rows=await r.json();
   if(!Array.isArray(rows)) return json({error:"Tabdeal response was not candle array",detail:rows},502,cors);
   return json(rows.map(x=>({time:+x[0]/1000,open:+x[1],high:+x[2],low:+x[3],close:+x[4],volume:+x[5]})),r.status,cors);
  }
  if(u.pathname==="/api/nobitex-candles"){
   if(interval==="1w") return json({error:"Nobitex weekly interval is not directly supported"},400,cors);
   const resolutions={"1m":"1","5m":"5","15m":"15","1h":"60","4h":"240","1d":"D"};
   const now=Math.floor(Date.now()/1000),seconds={"1m":60,"5m":300,"15m":900,"1h":3600,"4h":14400,"1d":86400};
   const upstream=new URL("https://apiv2.nobitex.ir/market/udf/history");
   upstream.searchParams.set("symbol",symbol);upstream.searchParams.set("resolution",resolutions[interval]);
   upstream.searchParams.set("from",String(now-500*seconds[interval]));upstream.searchParams.set("to",String(now));
   const r=await fetch(upstream,{headers:{Accept:"application/json"}});
   const data=await r.json();
   if(data.s!=="ok"||!Array.isArray(data.t)) return json({error:"Nobitex returned no candle data",detail:data},502,cors);
   return json(data.t.map((time,i)=>({time,open:+data.o[i],high:+data.h[i],low:+data.l[i],close:+data.c[i],volume:+data.v[i]})),r.status,cors);
  }
  return json({error:"Not found"},404,cors);
 } catch(e){return json({error:"Upstream unavailable",detail:String(e)},502,cors)}
}};

const ALLOWED_ORIGINS=new Set(["https://amirk13.github.io"]);
const SYMBOLS=new Set(["BTCUSDT","ETHUSDT","BNBUSDT","SOLUSDT","XRPUSDT","DOGEUSDT","ADAUSDT"]);
const INTERVALS=new Set(["1m","5m","15m","1h","4h","1d","1w"]);
const corsFor=o=>({"Access-Control-Allow-Origin":ALLOWED_ORIGINS.has(o)?o:"https://amirk13.github.io","Access-Control-Allow-Methods":"GET, OPTIONS","Access-Control-Allow-Headers":"Content-Type","Vary":"Origin"});
const reply=(d,s,c)=>new Response(JSON.stringify(d),{status:s,headers:{...c,"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}});
const norm=(rows,fn)=>rows.map(fn).filter(x=>Number.isFinite(x.time)&&Number.isFinite(x.open)&&Number.isFinite(x.high)&&Number.isFinite(x.low)&&Number.isFinite(x.close)).sort((a,b)=>a.time-b.time);
const candle=(x,scale=1)=>({time:Number(x[0])/scale,open:+x[1],high:+x[2],low:+x[3],close:+x[4],volume:+x[5]||0});
const intervalMap={
 "1m":{bybit:"1",okx:"1m",bitget:"1min",gateio:"1m",mexc:"1m",kraken:1,coinbase:60},
 "5m":{bybit:"5",okx:"5m",bitget:"5min",gateio:"5m",mexc:"5m",kraken:5,coinbase:300},
 "15m":{bybit:"15",okx:"15m",bitget:"15min",gateio:"15m",mexc:"15m",kraken:15,coinbase:900},
 "1h":{bybit:"60",okx:"1H",bitget:"1h",gateio:"1h",mexc:"60m",kraken:60,coinbase:3600},
 "4h":{bybit:"240",okx:"4H",bitget:"4h",gateio:"4h",mexc:"4h",kraken:240},
 "1d":{bybit:"D",okx:"1D",bitget:"1day",gateio:"1d",mexc:"1d",kraken:1440,coinbase:86400},
 "1w":{bybit:"W",okx:"1W",bitget:"1week",gateio:"7d",mexc:"1W",kraken:10080}
};
async function getJson(url){const r=await fetch(url,{headers:{Accept:"application/json"}});const d=await r.json();if(!r.ok)throw Error("Upstream HTTP "+r.status+" "+JSON.stringify(d).slice(0,180));return d}
export default {async fetch(request){
 const origin=request.headers.get("Origin")||"",cors=corsFor(origin);
 if(request.method==="OPTIONS")return new Response(null,{status:204,headers:cors});
 if(request.method!=="GET")return reply({error:"Method not allowed"},405,cors);
 if(origin&&!ALLOWED_ORIGINS.has(origin))return reply({error:"Origin not allowed"},403,cors);
 const u=new URL(request.url),path=u.pathname.split("/").pop(),symbol=u.searchParams.get("symbol")||"",tf=u.searchParams.get("interval")||"";
 if(!SYMBOLS.has(symbol)||!INTERVALS.has(tf))return reply({error:"Invalid symbol or interval"},400,cors);
 const base=symbol.slice(0,-4),iv=intervalMap[tf];
 try{
  let out;
  if(path==="toobit-candles"){
   const q=new URL("https://api.toobit.com/quote/v1/klines");q.searchParams.set("symbol",symbol);q.searchParams.set("interval",tf);q.searchParams.set("limit","500");
   const d=await getJson(q);const rows=Array.isArray(d)?d:(d.data||d.result||[]);out=norm(rows,x=>candle(x,1000));
  }else if(path==="tabdeal-candles"){
   const q=new URL("https://api1.tabdeal.org/r/fapi/v1/klines");q.searchParams.set("symbol",symbol);q.searchParams.set("interval",tf);q.searchParams.set("limit","500");
   const d=await getJson(q);if(!Array.isArray(d))throw Error("Unexpected Tabdeal candle response");out=norm(d,x=>candle(x,1000));
  }else if(path==="nobitex-candles"){
   if(tf==="1w")throw Error("Nobitex weekly candles are not supported by this adapter");
   const map={"1m":"1","5m":"5","15m":"15","1h":"60","4h":"240","1d":"D"},sec={"1m":60,"5m":300,"15m":900,"1h":3600,"4h":14400,"1d":86400},now=Math.floor(Date.now()/1000);
   const q=new URL("https://apiv2.nobitex.ir/market/udf/history");q.searchParams.set("symbol",symbol);q.searchParams.set("resolution",map[tf]);q.searchParams.set("from",String(now-500*sec[tf]));q.searchParams.set("to",String(now));
   const d=await getJson(q);if(d.s!=="ok"||!Array.isArray(d.t))throw Error("Nobitex: "+(d.errmsg||d.s||"No data"));
   out=norm(d.t.map((time,i)=>[time,d.o[i],d.h[i],d.l[i],d.c[i],d.v[i]]),x=>candle(x,1));
  }else if(path==="bybit-candles"){
   const q=new URL("https://api.bybit.com/v5/market/kline");q.searchParams.set("category","spot");q.searchParams.set("symbol",symbol);q.searchParams.set("interval",iv.bybit);q.searchParams.set("limit","500");
   const d=await getJson(q);if(d.retCode!==0)throw Error("Bybit: "+d.retMsg);out=norm(d.result.list||[],x=>candle(x,1000));
  }else if(path==="okx-candles"){
   const q=new URL("https://www.okx.com/api/v5/market/candles");q.searchParams.set("instId",base+"-USDT");q.searchParams.set("bar",iv.okx);q.searchParams.set("limit","300");
   const d=await getJson(q);if(d.code!=="0")throw Error("OKX: "+d.msg);out=norm(d.data||[],x=>candle(x,1000));
  }else if(path==="bitget-candles"){
   const q=new URL("https://api.bitget.com/api/v2/spot/market/candles");q.searchParams.set("symbol",symbol);q.searchParams.set("granularity",iv.bitget);q.searchParams.set("limit","500");
   const d=await getJson(q);if(d.code!=="00000")throw Error("Bitget: "+d.msg);out=norm(d.data||[],x=>candle(x,1000));
  }else if(path==="gateio-candles"){
   const q=new URL("https://api.gateio.ws/api/v4/spot/candlesticks");q.searchParams.set("currency_pair",base+"_USDT");q.searchParams.set("interval",iv.gateio);q.searchParams.set("limit","500");
   const d=await getJson(q);out=norm(d,x=>({time:+x[0],open:+x[5],high:+x[3],low:+x[4],close:+x[2],volume:+x[6]}));
  }else if(path==="mexc-candles"){
   const q=new URL("https://api.mexc.com/api/v3/klines");q.searchParams.set("symbol",symbol);q.searchParams.set("interval",iv.mexc);q.searchParams.set("limit","500");
   const d=await getJson(q);if(!Array.isArray(d))throw Error("MEXC returned no candle array");out=norm(d,x=>candle(x,1000));
  }else if(path==="kraken-candles"){
   const krakenBase=base==="BTC"?"XBT":base, pair=krakenBase+"USDT";
   const q=new URL("https://api.kraken.com/0/public/OHLC");q.searchParams.set("pair",pair);q.searchParams.set("interval",String(iv.kraken));
   const d=await getJson(q);if(d.error&&d.error.length)throw Error("Kraken: "+d.error.join(", "));
   const key=Object.keys(d.result||{}).find(k=>k!=="last");if(!key)throw Error("Kraken pair unavailable: "+pair);
   out=norm(d.result[key]||[],x=>({time:+x[0],open:+x[1],high:+x[2],low:+x[3],close:+x[4],volume:+x[6]}));
  }else if(path==="coinbase-candles"){
   if(!iv.coinbase)throw Error("Coinbase does not provide this timeframe");
   const product=base+"-USDT",now=Math.floor(Date.now()/1000),step=iv.coinbase,q=new URL("https://api.exchange.coinbase.com/products/"+product+"/candles");
   q.searchParams.set("granularity",String(step));q.searchParams.set("start",String(now-300*step));q.searchParams.set("end",String(now));
   const d=await getJson(q);if(!Array.isArray(d))throw Error("Coinbase product unavailable: "+product);
   out=norm(d,x=>({time:+x[0],open:+x[3],high:+x[2],low:+x[1],close:+x[4],volume:+x[5]}));
  }else return reply({error:"Not found"},404,cors);
  if(!out||!out.length)throw Error("No USDT candles available for "+symbol+" on "+path);
  return reply(out,200,cors);
 }catch(e){return reply({error:String(e.message||e)},502,cors)}
}};

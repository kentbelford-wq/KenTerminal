// Free public sources. Unofficial for quotes (personal use, may break): Yahoo Finance (JP/UK), PSX data portal (PK).
import { z } from "zod";
import { FX_PAIRS, INSTRUMENTS, findInstrument, type Instrument } from "@/config/markets";
import type { Loaded } from "./live";
import type { Bar, Timeframe } from "./mock";
import type { Fx, News, Quote } from "./types";

async function get(url: string): Promise<Response> {
  const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (personal terminal)" }, signal: AbortSignal.timeout(10_000), cache: "no-store" });
  if (!res.ok) throw new Error(`${new URL(url).host} HTTP ${res.status}`);
  return res;
}

/** Run a few at a time so free sources do not rate-limit us. */
async function pooled<A, B>(items: readonly A[], fn: (a: A) => Promise<B>, size = 4) {
  const out: PromiseSettledResult<B>[] = [];
  for (let k = 0; k < items.length; k += size) out.push(...(await Promise.allSettled(items.slice(k, k + size).map(fn))));
  return out;
}

// TOPIX has no free source here, so it is listed as missing.
const YAHOO_INDEX: Record<string, string> = { N225: "^N225", FTSE100: "^FTSE", FTSE250: "^FTMC" };
export const psxSymbol = (s: string) => (s === "ENGRO" ? "ENGROH" : s); // Engro Holdings' current PSX code
export const yahooSymbol = (x: Instrument) =>
  x.kind === "index" ? YAHOO_INDEX[x.symbol] : `${x.country === "PK" ? psxSymbol(x.symbol) : x.symbol}.${{ PK: "KA", JP: "T", UK: "L" }[x.country]}`;

const YahooChart = z.object({
  chart: z.object({
    result: z.array(z.object({
      timestamp: z.array(z.number()),
      indicators: z.object({ quote: z.array(z.object({
        open: z.array(z.number().nullable()), high: z.array(z.number().nullable()), low: z.array(z.number().nullable()),
        close: z.array(z.number().nullable()), volume: z.array(z.number().nullable()),
      })).min(1) }),
    })).min(1),
  }),
});

export function parseYahoo(json: unknown): Bar[] {
  const r = YahooChart.parse(json).chart.result[0]!;
  const q = r.indicators.quote[0]!;
  return r.timestamp.flatMap((time, k) => {
    const open = q.open[k], high = q.high[k], low = q.low[k], close = q.close[k];
    return open && high && low && close ? [{ time, open, high, low, close, volume: q.volume[k] ?? 0 }] : [];
  });
}

/** PSX end-of-day rows are [unix time, close, volume, open]. No high/low is published here. */
export function parsePsx(json: unknown): Bar[] {
  const rows = z.object({ data: z.array(z.tuple([z.number(), z.number(), z.number(), z.number()]).rest(z.unknown())) }).parse(json).data;
  return rows
    .map(([time, close, volume, open]) => ({ time, open: open || close, close, volume, high: Math.max(open || close, close), low: Math.min(open || close, close) }))
    .sort((a, b) => a.time - b.time);
}

const psxBars = async (s: string) => parsePsx(await (await get(`https://dps.psx.com.pk/timeseries/eod/${psxSymbol(s)}`)).json());
export const yahooBars = async (x: Instrument, range: string, interval: string) => {
  const y = yahooSymbol(x);
  if (!y) throw new Error("no free source");
  return parseYahoo(await (await get(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(y)}?range=${range}&interval=${interval}`)).json());
};

/** Yahoo sometimes keeps serving a dead series; refuse anything older than 10 days. */
export function fresh(bars: Bar[], now = Date.now()): Bar[] {
  if (now / 1000 - (bars.at(-1)?.time ?? 0) > 10 * 86_400) throw new Error("stale series");
  return bars;
}

/** PK: Yahoo first, the PSX portal when Yahoo has nothing (indices, some tickers). */
async function dailyBars(x: Instrument, range: string, interval: string): Promise<Bar[]> {
  if (x.country !== "PK") return fresh(await yahooBars(x, range, interval));
  try {
    return fresh(await yahooBars(x, range, interval));
  } catch {
    return fresh(await psxBars(x.symbol));
  }
}

export function toQuote(x: Instrument, bars: Bar[]): Quote {
  const [prev, last] = bars.slice(-2);
  if (!prev || !last) throw new Error("not enough data");
  return { symbol: x.symbol, country: x.country, price: last.close, changePct: (last.close / prev.close - 1) * 100, volume: last.volume, marketCap: null };
}

export async function loadQuotes(): Promise<Loaded<Quote>> {
  const results = await pooled(INSTRUMENTS, async (x) => toQuote(x, await dailyBars(x, "1mo", "1d")));
  return {
    data: results.flatMap((r) => (r.status === "fulfilled" ? [r.value] : [])),
    missing: INSTRUMENTS.filter((_, k) => results[k]!.status === "rejected").map((x) => x.symbol),
  };
}

// range, interval: wider than shown so that MA50 has a warm-up.
const RANGE: Record<Timeframe, [string, string]> = {
  "1D": ["5d", "5m"], "1W": ["1mo", "60m"], "1M": ["6mo", "1d"], "3M": ["1y", "1d"], "1Y": ["2y", "1d"], "5Y": ["10y", "1wk"],
};
export async function loadHistory(x: Instrument, tf: Timeframe): Promise<Bar[]> {
  if (x.country !== "PK") return yahooBars(x, ...RANGE[tf]);
  try {
    return fresh(await yahooBars(x, ...RANGE[tf]));
  } catch (e) {
    if (tf === "1D") throw e; // PSX has end-of-day only
    const bars = fresh(await psxBars(x.symbol));
    // PSX is daily: keep every 5th day for the 5-year view.
    return tf === "5Y" ? bars.filter((_, k) => (bars.length - 1 - k) % 5 === 0) : bars;
  }
}

export function fxFrom(now: Record<string, number>, before: Record<string, number>): Fx[] {
  const rate = (r: Record<string, number>, pair: string) => {
    const [base, quote] = pair.split("/") as [string, string];
    const b = r[base.toLowerCase()], q = r[quote.toLowerCase()];
    if (!b || !q) throw new Error(`no rate for ${pair}`);
    return q / b;
  };
  return FX_PAIRS.map((pair) => ({ pair, rate: Number(rate(now, pair).toPrecision(5)), changePct: (rate(now, pair) / rate(before, pair) - 1) * 100 }));
}

export async function loadFx(): Promise<Loaded<Fx>> {
  const Schema = z.object({ date: z.string(), usd: z.record(z.string(), z.number()) });
  const at = async (tag: string) => Schema.parse(await (await get(`https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@${tag}/v1/currencies/usd.json`)).json());
  const latest = await at("latest");
  const previous = await at(new Date(Date.parse(latest.date) - 86_400_000).toISOString().slice(0, 10));
  return { data: fxFrom({ usd: 1, ...latest.usd }, { usd: 1, ...previous.usd }) };
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const decode = (s: string) =>
  s.replace(/^\s*<!\[CDATA\[|\]\]>\s*$/g, "")
    .replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e: string) =>
      e[0] === "#" ? String.fromCodePoint(Number(e[1] === "x" ? "0" + e.slice(1) : e.slice(1))) : (ENTITIES[e] ?? m))
    .trim();

export function parseRss(xml: string, meta: Pick<News, "country" | "symbols" | "lang" | "source">, limit: number): News[] {
  return [...xml.matchAll(/<item[\s>][\s\S]*?<\/item>/g)].slice(0, limit).flatMap(([item]) => {
    const tag = (name: string) => decode(item.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`))?.[1] ?? "");
    const title = tag("title"), link = tag("link").replace(/^http:/, "https:"), // BoJ publishes http links
       time = Date.parse(tag("pubDate") || tag("dc:date"));
    if (!title || !link.startsWith("https://") || Number.isNaN(time)) return [];
    return [{
      ...meta, id: link, link, original: title, translation: null, sentiment: null,
      source: tag("source") || meta.source, topic: meta.symbols.length ? "equity" : "macro", time: new Date(time).toISOString(),
    } satisfies News];
  });
}

const TDNET = "https://www.release.tdnet.info/inbs/";

/** One page of TDnet's daily list; keeps only companies in the allowlist. `day` is YYYYMMDD (JST). */
export function parseTdnet(html: string, day: string): News[] {
  const row = /kjTime"[^>]*>(\d\d:\d\d)<\/td>\s*<td[^>]*kjCode"[^>]*>(\w+)<[\s\S]*?kjTitle"[^>]*><a href="([\w-]+\.pdf)"[^>]*>([^<]*)</g;
  return [...html.matchAll(row)].flatMap(([, time, code, file, title]) => {
    // TDnet codes are the 4-character ticker plus "0" for ordinary shares.
    const x = code!.endsWith("0") ? findInstrument(code!.slice(0, -1)) : undefined;
    if (x?.country !== "JP") return [];
    const link = TDNET + file;
    return [{
      id: link, link, country: "JP", symbols: [x.symbol], topic: "equity", lang: "ja", source: "TDnet", sentiment: null, translation: null,
      original: decode(title!), time: new Date(`${day.slice(0, 4)}-${day.slice(4, 6)}-${day.slice(6)}T${time}:00+09:00`).toISOString(),
    } satisfies News];
  });
}

async function tdnetDay(day: string): Promise<News[]> {
  const out: News[] = [];
  // shortcut: at most 20 pages (2,000 filings) a day, raise if a peak earnings day exceeds it.
  for (let page = 1; page <= 20; page++) {
    const res = await fetch(`${TDNET}I_list_${String(page).padStart(3, "0")}_${day}.html`, { signal: AbortSignal.timeout(10_000), cache: "no-store" });
    if (res.status === 404) break; // past the last page, or a day without filings
    if (!res.ok) throw new Error(`TDnet HTTP ${res.status}`);
    out.push(...parseTdnet(await res.text(), day));
  }
  return out;
}

async function tdnet(): Promise<News[]> {
  const days = Array.from({ length: 14 }, (_, k) => new Date(Date.now() + 9 * 3_600_000 - k * 86_400_000).toISOString().slice(0, 10).replaceAll("-", ""));
  const results = await pooled(days, tdnetDay);
  if (results.some((r) => r.status === "rejected")) throw new Error("TDnet incomplete");
  return results.flatMap((r) => (r.status === "fulfilled" ? r.value : []));
}

const rss = async (url: string, meta: Parameters<typeof parseRss>[1]) => parseRss(await (await get(url)).text(), meta, 5);

// Official sources only: exchange filings and central-bank releases.
export async function loadNews(): Promise<Loaded<News>> {
  const feeds: [string, () => Promise<News[]>][] = [
    ["TDnet", tdnet],
    ["BoJ", () => rss("https://www.boj.or.jp/rss/whatsnew.xml", { country: "JP", symbols: [], lang: "ja", source: "日本銀行" })],
    ["BoE", () => rss("https://www.bankofengland.co.uk/rss/news", { country: "UK", symbols: [], lang: "en", source: "Bank of England" })],
  ];
  const results = await Promise.allSettled(feeds.map(([, f]) => f()));
  return {
    data: results.flatMap((r) => (r.status === "fulfilled" ? r.value : [])).sort((a, b) => b.time.localeCompare(a.time)),
    missing: feeds.filter((_, k) => results[k]!.status === "rejected").map(([name]) => name),
  };
}

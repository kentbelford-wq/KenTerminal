import { findInstrument } from "@/config/markets";
import { allowNews, allowQuotes } from "@/lib/filters";
import { createFeed } from "./live";
import { barsShown, mockFx, mockHistory, mockNews, mockQuotes, WARMUP, type Bar, type Timeframe } from "./mock";
import { loadFx, loadHistory, loadNews, loadQuotes } from "./sources";
import type { Feed } from "./types";

const quotes = createFeed(loadQuotes, mockQuotes);
const fx = createFeed(loadFx, mockFx);
const news = createFeed(loadNews, mockNews);
export const isMock = () => process.env.TERMINAL_MOCK === "1";

export async function getQuotes() {
  const f = await quotes();
  return { ...f, data: allowQuotes(f.data) };
}
export const getFx = fx;
export async function getNews() {
  const f = await news();
  return { ...f, data: allowNews(f.data) };
}

const loaders = new Map<string, () => Promise<Feed<Bar>>>();
export async function getHistory(symbol: string, tf: Timeframe) {
  const x = findInstrument(symbol)!;
  const key = `${x.symbol}:${tf}`;
  let load = loaders.get(key);
  if (!load) {
    const price = mockQuotes().find((q) => q.symbol === x.symbol)!.price;
    load = createFeed(async () => ({ data: await loadHistory(x, tf) }), () => mockHistory(x.symbol, tf, price));
    loaders.set(key, load);
  }
  const f = await load();
  const bars = f.data.slice(-(barsShown(tf) + WARMUP));
  return { status: f.status, bars, warmup: Math.max(0, bars.length - barsShown(tf)), error: f.error };
}

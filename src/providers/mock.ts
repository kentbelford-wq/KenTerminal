// FICTIONAL numbers and headlines for development. Not market data.
import { FX_PAIRS, INSTRUMENTS, findInstrument } from "@/config/markets";
import type { Fx, News, Quote } from "./types";

export const MOCK_AS_OF = "2027-01-08T06:00:00.000Z";

export function seeded(seed: string): () => number {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

const PRICE: Record<string, number> = {
  KSE100: 118000, KSE30: 36500, OGDC: 215, HBL: 168, LUCK: 420, ENGRO: 190, SYS: 540,
  N225: 41500, TOPIX: 2950, "7203": 2900, "6758": 3600, "8058": 2700, "8306": 1900, "1332": 910,
  FTSE100: 8400, FTSE250: 21000, SHEL: 2650, AZN: 11200, HSBA: 780, ULVR: 4600, BARC: 290,
};

export const mockQuotes = (): Quote[] =>
  INSTRUMENTS.map((x) => {
    const r = seeded(x.symbol);
    const price = PRICE[x.symbol] ?? 100;
    const shares = 1e8 + r() * 2e9;
    return {
      symbol: x.symbol,
      country: x.country,
      price,
      changePct: Math.round((r() * 6 - 3) * 100) / 100,
      volume: Math.round(2e5 + r() * 2e7),
      marketCap: x.kind === "index" ? null : (price / (x.currency === "GBp" ? 100 : 1)) * shares,
    };
  });

const RATE = { "USD/PKR": 280, "USD/JPY": 150, "GBP/USD": 1.29, "GBP/JPY": 193.5, "PKR/JPY": 0.5357 };
export const mockFx = (): Fx[] =>
  FX_PAIRS.map((pair) => ({ pair, rate: RATE[pair], changePct: Math.round((seeded(pair)() - 0.5) * 100) / 100 }));

export const POLICY = [
  { country: "PK", bank: "SBP", rate: 11.0 },
  { country: "JP", bank: "BoJ", rate: 0.75 },
  { country: "UK", bank: "BoE", rate: 3.75 },
] as const;

const n = (id: string, country: News["country"], symbols: string[], sentiment: News["sentiment"], source: string, original: string, translation: string): News => ({
  id, country, symbols, sentiment, source, original, translation,
  topic: symbols.length ? "equity" : "macro",
  lang: country === "JP" ? "ja" : "en",
  time: MOCK_AS_OF,
});

export const mockNews = (): News[] => [
  n("1", "PK", [], "neu", "MOCK-SBP", "SBP keeps policy rate unchanged (sample headline)", "パキスタン中銀、政策金利を据え置き（サンプル見出し）"),
  n("2", "PK", ["OGDC"], "pos", "MOCK-PSX", "OGDC reports new gas discovery (sample headline)", "OGDC、新たなガス田を発見（サンプル見出し）"),
  n("3", "PK", ["SYS"], "pos", "MOCK-PSX", "Systems Limited wins export contract (sample headline)", "システムズ社、輸出契約を獲得（サンプル見出し）"),
  n("4", "JP", [], "neu", "MOCK-BoJ", "日銀、金融政策を維持（サンプル見出し）", "BoJ holds policy steady (sample headline)"),
  n("5", "JP", ["7203"], "neg", "MOCK-TDnet", "トヨタ、月間生産が減少（サンプル見出し）", "Toyota monthly output falls (sample headline)"),
  n("6", "JP", ["1332"], "pos", "MOCK-TDnet", "ニッスイ、通期予想を上方修正（サンプル見出し）", "Nissui raises full-year forecast (sample headline)"),
  n("7", "UK", [], "neu", "MOCK-BoE", "BoE signals gradual rate path (sample headline)", "英中銀、緩やかな金利経路を示唆（サンプル見出し）"),
  n("8", "UK", ["SHEL"], "neu", "MOCK-RNS", "Shell announces share buyback update (sample headline)", "シェル、自社株買いの進捗を公表（サンプル見出し）"),
  n("9", "UK", ["BARC"], "neg", "MOCK-RNS", "Barclays flags higher impairment charge (sample headline)", "バークレイズ、減損費用の増加を示す（サンプル見出し）"),
];

export interface CalendarEvent { date: string; country: "PK" | "JP" | "UK"; symbols: string[]; topic: "equity"; type: "earnings" | "filing" }
const e = (date: string, symbol: string, type: CalendarEvent["type"]): CalendarEvent => ({
  date, type, symbols: [symbol], topic: "equity", country: findInstrument(symbol)!.country,
});
export const mockCalendar = (): CalendarEvent[] => [
  e("2027-01-06", "HBL", "filing"), e("2027-01-12", "1332", "filing"), e("2027-01-19", "LUCK", "earnings"),
  e("2027-01-28", "SHEL", "earnings"), e("2027-02-04", "7203", "earnings"), e("2027-02-09", "AZN", "earnings"),
  e("2027-02-18", "OGDC", "earnings"),
];

export type Timeframe = "1D" | "1W" | "1M" | "3M" | "1Y" | "5Y";
export const TIMEFRAMES: Timeframe[] = ["1D", "1W", "1M", "3M", "1Y", "5Y"];
// [bars shown, seconds per bar]
const SHAPE: Record<Timeframe, [number, number]> = {
  "1D": [78, 300], "1W": [35, 3600], "1M": [22, 86400], "3M": [66, 86400], "1Y": [250, 86400], "5Y": [260, 604800],
};
export const WARMUP = 49; // extra bars so MA50 exists from the first visible bar
export const barsShown = (tf: Timeframe) => SHAPE[tf][0];

export interface Bar { time: number; open: number; high: number; low: number; close: number; volume: number }

// shortcut: evenly spaced timestamps (no weekends/holidays), replace when a real history feed is wired.
export function mockHistory(symbol: string, tf: Timeframe, lastClose: number): Bar[] {
  const [count, step] = SHAPE[tf];
  const r = seeded(`${symbol}:${tf}`);
  const end = Date.parse(MOCK_AS_OF) / 1000;
  const bars: Bar[] = [];
  let close = lastClose;
  for (let k = 0; k < count + WARMUP; k++) {
    const open = close / (1 + (r() - 0.49) * 0.03);
    bars.push({
      time: end - k * step, open, close,
      high: Math.max(open, close) * (1 + r() * 0.008),
      low: Math.min(open, close) * (1 - r() * 0.008),
      volume: Math.round(1e4 + r() * 1e6),
    });
    close = open;
  }
  return bars.reverse();
}

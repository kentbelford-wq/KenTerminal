import { describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/terminal/route";
import { parseCommand } from "@/lib/command";
import { allowNews, allowQuotes } from "@/lib/filters";
import { convert, type Rates } from "@/lib/money";
import { rebase, sma } from "@/lib/series";
import { createFeed } from "@/providers/live";
import { companyInstrument, counts, searchCompanies } from "@/providers/companies";
import { parseFundamentals } from "@/providers/fundamentals";
import { fxFrom, parsePsx, parseRss, parseTdnet, parseYahoo, toQuote, fresh } from "@/providers/sources";
import { findInstrument } from "@/config/markets";

const news = (country: string, symbols: string[], topic = "equity") => ({ country, symbols, topic });

describe("allowlist", () => {
  it("rejects non PK/JP/UK tickers and spoofed countries", () => {
    const rows = [{ symbol: "AAPL", country: "US" }, { symbol: "AAPL", country: "UK" }, { symbol: "0700", country: "HK" }, { symbol: "OGDC", country: "JP" }, { symbol: "OGDC", country: "PK" }];
    expect(allowQuotes(rows)).toEqual([{ symbol: "OGDC", country: "PK" }]);
  });
  it("rejects foreign, mixed and unattached news", () => {
    const ok = [news("JP", ["7203"]), news("UK", [], "macro")];
    expect(allowNews([...ok, news("US", [], "macro"), news("UK", ["SHEL", "AAPL"]), news("PK", []), news("JP", ["SHEL"])])).toEqual(ok);
  });
  it("API refuses a foreign symbol and country", async () => {
    expect((await GET(new Request("http://x/api/terminal?symbol=AAPL"))).status).toBe(400);
    expect((await GET(new Request("http://x/api/terminal?country=US"))).status).toBe(400);
  });
  it("API scopes by country", async () => {
    const body = await (await GET(new Request("http://x/api/terminal?country=JP"))).json();
    for (const rows of [body.quotes.data, body.news.data, body.calendar]) {
      expect(rows.length).toBeGreaterThan(0);
      expect(rows.every((r: { country: string }) => r.country === "JP")).toBe(true);
    }
  });
});

describe("feeds", () => {
  const live = { isMock: () => false, ttlMs: 100, retryMs: 100 };
  it("caches, then serves stale (not silently) when the source fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    let t = 0;
    const load = vi.fn().mockResolvedValueOnce({ data: [1] }).mockRejectedValue(new Error("down"));
    const feed = createFeed<number>(load, () => [0], { ...live, now: () => t });
    expect((await feed()).status).toBe("live");
    await feed();
    expect(load).toHaveBeenCalledTimes(1);
    t = 200;
    expect(await feed()).toMatchObject({ status: "stale", data: [1], error: "down" });
  });
  it("never substitutes mock numbers for a failed live source", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const feed = createFeed<number>(() => Promise.reject(new Error("down")), () => [0], live);
    expect(await feed()).toMatchObject({ status: "unavailable", data: [] });
  });
});

describe("source parsers", () => {
  it("reads Yahoo bars and skips holes", () => {
    const q = { open: [1, null, 2], high: [2, null, 3], low: [1, null, 2], close: [2, null, 3], volume: [5, null, null] };
    const bars = parseYahoo({ chart: { result: [{ timestamp: [1, 2, 3], indicators: { quote: [q] } }] } });
    expect(bars.map((b) => [b.close, b.volume])).toEqual([[2, 5], [3, 0]]);
  });
  it("reads PSX rows newest-first and computes the change", () => {
    const bars = parsePsx({ status: 1, data: [[200, 110, 7, 100], [100, 100, 5, 0]] });
    expect(toQuote(findInstrument("OGDC")!, bars)).toMatchObject({ price: 110, volume: 7, marketCap: null });
    expect(toQuote(findInstrument("OGDC")!, bars).changePct).toBeCloseTo(10);
  });
  it("rejects a series that stopped updating", () => {
    const bar = { time: 0, open: 1, high: 1, low: 1, close: 1, volume: 0 };
    expect(() => fresh([bar], 30 * 86_400_000)).toThrow("stale");
  });
  it("reads the PSX sheet: quoted numbers, latest cap, newest reported year", () => {
    const csv = [
      "EXCHANGE TICKER,YEAR,MARKETCAP,TOTAL REVENUE,NET INCOME,TOTAL EQUITY,PRICE/BOOK VALUE",
      'OGDC,2025,"1,000.50","2,000","300","900",1.2',
      'OGDC,2026,"1,500",N/A,N/A,N/A,N/A',
      "ZZZ,2026,1,1,1,1,1",
    ].join("\r\n");
    expect(parseFundamentals(csv)).toEqual({ OGDC: { year: "2025", marketCap: 1500, revenue: 2000, netIncome: 300, equity: 900, pb: 1.2 } });
  });
  it("builds cross rates", () => {
    const fx = fxFrom({ usd: 1, pkr: 280, jpy: 150, gbp: 0.8 }, { usd: 1, pkr: 280, jpy: 148.5, gbp: 0.8 });
    expect(fx.find((f) => f.pair === "GBP/JPY")!.rate).toBeCloseTo(187.5);
    expect(fx.find((f) => f.pair === "USD/JPY")!.changePct).toBeCloseTo(1.0101, 3);
  });
  it("keeps only allowlisted companies from TDnet", () => {
    const row = (code: string) => `<tr><td class="x kjTime" noWrap>18:00</td>\n<td class="x kjCode" noWrap>${code}</td>\n<td class="x kjName">n</td>\n<td class="x kjTitle" align="left"><a href="1401.pdf" target="_blank">決算短信</a></td></tr>`;
    const out = parseTdnet(row("30930") + row("72030"), "20261229");
    expect(out.map((n) => [n.symbols[0], n.time])).toEqual([["7203", "2026-12-29T09:00:00.000Z"]]);
  });
  it("reads RSS, decodes entities and drops unsafe links", () => {
    const item = (link: string) => `<item><title><![CDATA[A &amp; B]]></title><link>${link}</link><pubDate>Fri, 08 Jan 2027 06:00:00 GMT</pubDate></item>`;
    const out = parseRss(item("https://x.test/1") + item("javascript:alert(1)"), { country: "UK", symbols: ["SHEL"], lang: "en", source: "s" }, 5);
    expect(out.map((n) => n.original)).toEqual(["A & B"]);
  });
});

describe("helpers", () => {
  const r: Rates = { "USD/PKR": 280, "USD/JPY": 150, "GBP/USD": 1.29, "GBP/JPY": 193.5, "PKR/JPY": 0.5357 };
  it("converts pence correctly", () => {
    expect(convert(100, "GBp", "JPY", r).value).toBeCloseTo(193.5);
    expect(convert(280, "PKR", "USD", r).value).toBeCloseTo(1);
  });
  it("parses commands", () => {
    expect(parseCommand("compare ogdc 7203")).toEqual({ type: "compare", a: "OGDC", b: "7203" });
    expect(parseCommand("lang en")).toEqual({ type: "lang", lang: "en" });
    expect(parseCommand("トヨタ")).toEqual({ type: "chart", symbol: "7203" });
    expect(parseCommand("shell")).toEqual({ type: "chart", symbol: "SHEL" });
    expect(parseCommand("AAPL")).toMatchObject({ type: "error" });
    expect(parseCommand("COMPARE OGDC AAPL")).toMatchObject({ code: "unknownSymbol", arg: "AAPL" });
  });
  it("sma and rebase", () => {
    expect(sma([1, 2, 3, 4], 2)).toEqual([null, 1.5, 2.5, 3.5]);
    expect(rebase([50, 100], 0)).toEqual([100, 200]);
  });
});

describe("company directory", () => {
  it("holds the three markets and finds companies by name or code", () => {
    expect(counts.PK).toBeGreaterThan(400);
    expect(counts.JP).toBeGreaterThan(3000);
    expect(counts.UK).toBeGreaterThan(1000);
    expect(searchCompanies("JP", "日立製作所", 0).rows[0]!.symbol).toBe("6501");
    expect(searchCompanies("PK", "786", 0).rows[0]!.symbol).toBe("786");
    expect(searchCompanies("ALL", "", 1).rows).toHaveLength(20);
    expect(companyInstrument("JP:6501")?.currency).toBe("JPY");
    expect(companyInstrument("US:AAPL")).toBeUndefined();
  });
});

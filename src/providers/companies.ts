// Every listed company in PK/JP/UK (names and tickers only); prices are fetched per page, on demand.
import { COUNTRIES, type Country, type Instrument, type Scope } from "@/config/markets";
import list from "@/data/companies.json";
import { createFeed } from "./live";
import { isMock } from "./index";
import { fresh, toQuote, yahooBars } from "./sources";

export const PAGE_SIZE = 20;
const fold = (s: string) => s.normalize("NFKC").toLowerCase();

const all: Instrument[] = (["JP", "UK", "PK"] as const).flatMap((country) =>
  (list[country] as string[][]).map(([symbol, name, currency]) => ({
    symbol: symbol!, country, name: { en: name!, ja: name! }, kind: "equity" as const,
    currency: country === "PK" ? "PKR" : country === "JP" ? "JPY" : currency === "GBP" ? "GBP" : "GBp",
  })),
);
const byKey = new Map(all.map((x) => [`${x.country}:${x.symbol}`, x]));
export const counts = Object.fromEntries(COUNTRIES.map((c) => [c, list[c].length])) as Record<Country, number>;

/** "JP:6501" -> instrument; codes alone collide across the three markets. */
export const companyInstrument = (key: string) => byKey.get(key.toUpperCase());

export function searchCompanies(scope: Scope, q: string, page: number) {
  const needle = fold(q.trim());
  const found = all.filter((x) => (scope === "ALL" || x.country === scope) && (!needle || fold(x.symbol).startsWith(needle) || fold(x.name.en).includes(needle)));
  // exact code first: "786" must not be buried under names that merely contain it
  if (needle) found.sort((a, b) => Number(fold(b.symbol) === needle) - Number(fold(a.symbol) === needle));
  return { total: found.length, rows: found.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE) };
}

const loaders = new Map<string, ReturnType<typeof createFeed<ReturnType<typeof toQuote>>>>();
/** null = no recent price for this company; never a made-up one. */
export async function companyQuote(x: Instrument) {
  if (isMock()) return null;
  const key = `${x.country}:${x.symbol}`;
  let load = loaders.get(key);
  if (!load) {
    load = createFeed(async () => ({ data: [toQuote(x, fresh(await yahooBars(x, "1mo", "1d")))] }), () => []);
    loaders.set(key, load);
  }
  return (await load()).data[0] ?? null;
}

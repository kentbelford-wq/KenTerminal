// PSX company data from a CSV the user exports from their own sheet into data/psx.csv (never shipped with the app).
import { readFile } from "node:fs/promises";
import { INSTRUMENTS } from "@/config/markets";
import { psxSymbol } from "./sources";

export interface Fundamentals { year: string; marketCap: number | null; revenue: number | null; netIncome: number | null; equity: number | null; pb: number | null }

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [[]];
  // field (quoted or plain) followed by its delimiter
  for (const [, quoted, plain, end] of text.matchAll(/(?:"((?:[^"]|"")*)"|([^,\r\n]*))(,|\r?\n|$)/g)) {
    rows.at(-1)!.push(quoted !== undefined ? quoted.replaceAll('""', '"') : plain!);
    if (end !== ",") rows.push([]);
  }
  return rows.filter((r) => r.length > 1);
}

const num = (s: string | undefined) => {
  const v = Number((s ?? "").replaceAll(",", ""));
  return s?.trim() && Number.isFinite(v) ? v : null;
};

/** Latest market cap, plus the newest year that reports net income, for each allowlisted PK ticker. */
export function parseFundamentals(csv: string): Record<string, Fundamentals> {
  const [head = [], ...rows] = parseCsv(csv.replace(/^\uFEFF/, ""));
  const col = (name: string) => {
    const k = head.indexOf(name);
    if (k < 0) throw new Error(`data/psx.csv: column "${name}" missing`);
    return k;
  };
  const [ticker, year, cap, revenue, income, equity, pb] = ["EXCHANGE TICKER", "YEAR", "MARKETCAP", "TOTAL REVENUE", "NET INCOME", "TOTAL EQUITY", "PRICE/BOOK VALUE"].map(col) as [number, number, number, number, number, number, number];
  const out: Record<string, Fundamentals> = {};
  for (const x of INSTRUMENTS.filter((i) => i.country === "PK" && i.kind === "equity")) {
    const mine = rows.filter((r) => r[ticker] === psxSymbol(x.symbol)).sort((a, b) => b[year]!.localeCompare(a[year]!));
    const reported = mine.find((r) => num(r[income]) !== null) ?? mine[0];
    if (!reported) continue;
    out[x.symbol] = {
      year: reported[year]!, marketCap: num(mine[0]![cap]), revenue: num(reported[revenue]),
      netIncome: num(reported[income]), equity: num(reported[equity]), pb: num(reported[pb]),
    };
  }
  return out;
}

export async function getFundamentals(): Promise<Record<string, Fundamentals>> {
  try {
    return parseFundamentals(await readFile("data/psx.csv", "utf8"));
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "ENOENT") console.error(e instanceof Error ? e.message : e);
    return {};
  }
}

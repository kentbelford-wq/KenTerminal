import { findInstrument, isCountry, type Country, type Scope } from "@/config/markets";

/** A row passes only if the symbol is registered AND its claimed country matches the registry. */
export function allowQuotes<T extends { symbol: string; country: string }>(rows: T[]): T[] {
  return rows.filter((r) => findInstrument(r.symbol)?.country === r.country);
}

/** News/events: PK/JP/UK only; every attached ticker must be a registered one from that country. */
export function allowNews<T extends { country: string; symbols: string[]; topic: string }>(items: T[]): T[] {
  return items.filter(
    (n) =>
      isCountry(n.country) &&
      n.symbols.every((s) => findInstrument(s)?.country === n.country) &&
      (n.symbols.length > 0 || n.topic === "macro"),
  );
}

export const inScope = <T extends { country: Country }>(rows: T[], scope: Scope): T[] =>
  scope === "ALL" ? rows : rows.filter((r) => r.country === scope);

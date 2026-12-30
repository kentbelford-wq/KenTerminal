import type { Currency, FxPair } from "@/config/markets";

export type Base = "LOCAL" | "USD" | "JPY" | "GBP" | "PKR";
export type Rates = Record<FxPair, number>;

/** Convert via USD. GBp (pence) is divided by 100 first. */
export function convert(value: number, from: Currency, to: Base, r: Rates): { value: number; currency: Currency } {
  if (to === "LOCAL") return { value, currency: from };
  const usdPer = { USD: 1, PKR: 1 / r["USD/PKR"], JPY: 1 / r["USD/JPY"], GBP: r["GBP/USD"], GBp: r["GBP/USD"] / 100 };
  return { value: (value * usdPer[from]) / usdPer[to], currency: to };
}

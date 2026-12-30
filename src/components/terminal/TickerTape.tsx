"use client";
import { findInstrument } from "@/config/markets";
import { useI18n } from "@/i18n";
import type { Fx, Quote } from "@/providers/types";
import { pct, tone } from "./ui";

export function TickerTape({ quotes, fx }: { quotes: Quote[]; fx: Fx[] }) {
  const { t, lang } = useI18n();
  const rows = [
    ...quotes.filter((q) => findInstrument(q.symbol)?.kind === "index").map((q) => ({ k: findInstrument(q.symbol)!.name[lang], v: q.price, c: q.changePct })),
    ...fx.map((f) => ({ k: t[f.pair as "USD/PKR"], v: f.rate, c: f.changePct })),
  ];
  return (
    <div className="flex gap-4 overflow-x-auto whitespace-nowrap border-y border-line bg-panel px-3 py-1.5">
      {rows.map((r) => (
        <span key={r.k}>
          <b className="text-cyan">{r.k}</b> {r.v.toLocaleString("en-US", { maximumFractionDigits: 4 })} <span className={tone(r.c)}>{pct(r.c)}</span>
        </span>
      ))}
    </div>
  );
}

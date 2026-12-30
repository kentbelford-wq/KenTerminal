"use client";
import { useRef } from "react";
import { useI18n } from "@/i18n";
import type { Quote } from "@/providers/types";
import { pct, tone } from "./ui";

const HEADLINE = [["JP", "N225"], ["UK", "FTSE100"], ["PK", "KSE100"]] as const;

/** Three plain-language cards: is each market up or down? */
export function Summary({ quotes, onSelect }: { quotes: Quote[]; onSelect: (symbol: string) => void }) {
  const { t, lang } = useI18n();
  return (
    <section aria-label={t.today} className="grid gap-3 px-3 sm:grid-cols-3">
      {HEADLINE.map(([country, symbol]) => {
        const q = quotes.find((x) => x.symbol === symbol);
        const word = !q ? t.noData : q.changePct > 0 ? `▲ ${t.up}` : q.changePct < 0 ? `▼ ${t.down}` : t.flat;
        return (
          <button key={symbol} disabled={!q} onClick={() => onSelect(symbol)} className="rounded-xl border border-line bg-panel/90 px-4 py-3 text-left hover:border-amber disabled:cursor-default">
            <span className="text-dim">{t[country]} · {symbol === "N225" ? (lang === "ja" ? "日経平均" : "Nikkei 225") : symbol === "FTSE100" ? "FTSE 100" : "KSE-100"}</span>
            <span className="block text-2xl font-bold">{q ? q.price.toLocaleString("en-US", { maximumFractionDigits: 0 }) : "—"}</span>
            <span className={q ? tone(q.changePct) : "text-dim"}>{word} {q && pct(q.changePct)}</span>
          </button>
        );
      })}
    </section>
  );
}

export function HelpButton() {
  const { t } = useI18n();
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button onClick={() => ref.current?.showModal()} className="rounded-full border border-amber px-4 py-1 text-amber">？ {t.help}</button>
      <dialog ref={ref} aria-label={t.help} className="m-auto max-w-lg rounded-xl border border-line bg-panel p-5 text-ink backdrop:bg-black/70">
        <h2 className="mb-3 text-lg font-bold text-amber">{t.help}</h2>
        <ul className="list-disc space-y-2 pl-5">
          {([1, 2, 3, 4, 5, 6, 7] as const).map((n) => <li key={n}>{t[`help${n}`]}</li>)}
        </ul>
        <button onClick={() => ref.current?.close()} className="mt-4 rounded-full bg-amber px-5 py-1 font-bold text-term">{t.close}</button>
      </dialog>
    </>
  );
}

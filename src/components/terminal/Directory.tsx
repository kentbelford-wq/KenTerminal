"use client";
import { useEffect, useState } from "react";
import type { Scope } from "@/config/markets";
import { useI18n } from "@/i18n";
import { Panel, pct, tone } from "./ui";

export interface Company { key: string; symbol: string; country: "PK" | "JP" | "UK"; name: string; currency: "PKR" | "JPY" | "GBP" | "GBp"; price: number | null; changePct: number | null; volume: number | null }
interface Result { total: number; pageSize: number; counts: Record<"PK" | "JP" | "UK", number>; rows: Company[] }

export function Directory({ scope, q, onQuery, onSelect }: { scope: Scope; q: string; onQuery: (q: string) => void; onSelect: (c: Company) => void }) {
  const { t, lang } = useI18n();
  const filter = `${scope} ${q}`;
  const [at, setAt] = useState({ filter, page: 0 });
  const page = at.filter === filter ? at.page : 0; // a new search starts at page 1
  const url = `/api/companies?country=${scope}&q=${encodeURIComponent(q)}&page=${page}`;
  const [got, setGot] = useState<{ url: string; data?: Result; error?: string }>();

  useEffect(() => {
    const abort = new AbortController();
    const wait = setTimeout(async () => {
      try {
        const res = await fetch(url, { signal: abort.signal });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        setGot({ url, data: (await res.json()) as Result });
      } catch (e) {
        if (!abort.signal.aborted) setGot({ url, error: e instanceof Error ? e.message : String(e) });
      }
    }, 300);
    return () => {
      clearTimeout(wait);
      abort.abort();
    };
  }, [url]);

  const data = got?.data;
  const busy = got?.url !== url;
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;
  const n = (v: number) => v.toLocaleString(lang === "ja" ? "ja-JP" : "en-GB", { maximumFractionDigits: 2 });
  const go = (p: number) => setAt({ filter, page: p });
  const button = "rounded-full border border-line px-3 disabled:opacity-30";

  return (
    <Panel
      id="directory"
      title={`${t.directory}${data ? `（${t.PK} ${n(data.counts.PK)} / ${t.JP} ${n(data.counts.JP)} / ${t.UK} ${n(data.counts.UK)}）` : ""}`}
      extra={<input type="search" value={q} onChange={(e) => onQuery(e.target.value)} aria-label={t.directorySearch} placeholder={t.directorySearch} className="w-64 max-w-full" />}
    >
      {got?.error && !busy && <p role="alert" className="px-3 py-2 text-down">{t.loadError}: {got.error}</p>}
      <p role="status" className="px-3 py-1 text-dim">{busy ? t.loading : data && `${n(data.total)} ${t.hits}`}</p>
      <div className={`overflow-x-auto ${busy ? "opacity-50" : ""}`}>
        <table className="w-full whitespace-nowrap text-left">
          <thead className="text-dim"><tr>{[t.name, t.symbol, t.price, t.currency, t.change, t.volume].map((h) => <th key={h} className="px-3 py-1">{h}</th>)}</tr></thead>
          <tbody>
            {data?.rows.map((c) => (
              <tr key={c.key} tabIndex={0} onClick={() => onSelect(c)} onKeyDown={(e) => e.key === "Enter" && onSelect(c)} className="cursor-pointer border-t border-line hover:bg-line/60">
                <td className="max-w-72 truncate px-3 py-1.5">{c.name}</td>
                <td className="px-3"><b className="text-cyan">{c.symbol}</b> <span className="text-dim">{t[c.country]}</span></td>
                <td className="px-3">{c.price === null ? "—" : n(c.price)}</td>
                <td className="px-3">{t[c.currency]}</td>
                <td className={`px-3 ${c.changePct === null ? "text-dim" : tone(c.changePct)}`}>{c.changePct === null ? "—" : pct(c.changePct)}</td>
                <td className="px-3">{c.volume ? n(c.volume) : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <nav className="flex items-center justify-center gap-3 px-3 py-2">
        <button className={button} disabled={page === 0} onClick={() => go(page - 1)}>← {t.prev}</button>
        <span className="text-dim">{n(page + 1)} / {n(pages)}</span>
        <button className={button} disabled={page + 1 >= pages} onClick={() => go(page + 1)}>{t.next} →</button>
      </nav>
    </Panel>
  );
}

"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { FX_PAIRS, type Scope } from "@/config/markets";
import { useI18n } from "@/i18n";
import type { Command } from "@/lib/command";
import type { Rates } from "@/lib/money";
import type { Fundamentals } from "@/providers/fundamentals";
import type { CalendarEvent, POLICY } from "@/providers/mock";
import type { Feed, Fx, News, Quote } from "@/providers/types";
import { ChartPane } from "./ChartPane";
import { CommandBar } from "./CommandBar";
import { CountryTabs } from "./CountryTabs";
import { Directory } from "./Directory";
import { HelpButton, Summary } from "./Beginner";
import { NewsWire } from "./NewsWire";
import { CalendarPanel, FxPanel } from "./SidePanels";
import { TickerTape } from "./TickerTape";
import { Badge } from "./ui";
import { WatchlistGrid } from "./WatchlistGrid";

interface Data { quotes: Feed<Quote>; allQuotes: Quote[]; fx: Feed<Fx>; news: Feed<News>; calendar: CalendarEvent[]; fundamentals: Record<string, Fundamentals>; policy: typeof POLICY }

export function Terminal() {
  const { t, lang, setLang } = useI18n();
  const [scope, setScope] = useState<Scope>("ALL");
  const [symbols, setSymbols] = useState(["N225"]);
  const [query, setQuery] = useState("");
  const [names, setNames] = useState<Record<string, string>>({});
  const [data, setData] = useState<Data>();
  const [error, setError] = useState("");

  const load = useCallback(async (signal?: AbortSignal) => {
    try {
      const res = await fetch(`/api/terminal?country=${scope}`, { signal });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setData((await res.json()) as Data);
      setError("");
    } catch (e) {
      if (!signal?.aborted) setError(e instanceof Error ? e.message : String(e));
    }
  }, [scope]);

  useEffect(() => {
    const abort = new AbortController();
    const first = setTimeout(() => load(abort.signal), 0);
    const timer = setInterval(() => load(abort.signal), 30_000);
    return () => {
      abort.abort();
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [load]);

  const show = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });

  const onCommand = (c: Command) => {
    if (c.type === "scope") setScope(c.scope);
    if (c.type === "lang") setLang(c.lang);
    if (c.type === "chart") setSymbols([c.symbol]);
    if (c.type === "compare") setSymbols([c.a, c.b]);
    if (c.type === "focus") {
      const el = document.getElementById(c.panel);
      el?.focus();
      el?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  };

  const fxData = data?.fx.data;
  const rates = useMemo(() => Object.fromEntries(FX_PAIRS.map((p) => [p, fxData?.find((f) => f.pair === p)?.rate ?? NaN])) as Rates, [fxData]);

  return (
    <main className="mx-auto flex min-h-screen max-w-[1600px] flex-col gap-2">
      <header className="flex flex-wrap items-center justify-between gap-2 px-3 py-3">
        <h1 className="text-xl font-black tracking-widest text-amber">KEN<span className="text-ink">TERMINAL</span></h1>
        <CountryTabs scope={scope} onChange={setScope} />
        <div className="flex items-center gap-2"><HelpButton /><label><span className="sr-only">{t.language}</span><select value={lang} onChange={(e) => setLang(e.target.value as "ja" | "en")}><option value="ja">日本語</option><option value="en">English</option></select></label></div>
      </header>
      {data && <TickerTape quotes={data.allQuotes} fx={data.fx.data} />}
      <CommandBar onCommand={onCommand} onSearch={(q) => { setScope("ALL"); setQuery(q); show("directory"); }} />
      {data && <Summary quotes={data.allQuotes} onSelect={(s) => setSymbols([s])} />}
      {error && <p role="alert" className="px-2 text-down">{t.loadError}: {error} {data && <Badge status="stale" />} <button className="underline" onClick={() => load()}>{t.retry}</button></p>}
      {!data ? <p className="p-4 text-dim">{t.loading}</p> : (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-3 px-3 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
          <ChartPane symbols={symbols} names={names} info={data.fundamentals[symbols[0]!]} onCloseCompare={() => setSymbols([symbols[0]!])} />
          <WatchlistGrid quotes={data.quotes.data} rates={rates} status={data.quotes.status} selected={symbols[0]!} onSelect={(s) => setSymbols([s])} />
          <div className="min-w-0 lg:col-span-2">
            <Directory scope={scope} q={query} onQuery={setQuery} onSelect={(c) => { setNames((v) => ({ ...v, [c.key]: c.name })); setSymbols([c.key]); show("chart"); }} />
          </div>
          <NewsWire items={data.news.data} status={data.news.status} />
          <div className="flex flex-col gap-3">
            <FxPanel fx={data.fx.data} status={data.fx.status} policy={data.policy} />
            {data.calendar.length > 0 && <CalendarPanel events={data.calendar} />}
          </div>
        </div>
      )}
      <footer className="px-3 py-4 text-xs text-dim">
        {data && <>{t.quotes} {t.asOf} {new Date(data.quotes.asOf).toLocaleString(lang === "ja" ? "ja-JP" : "en-GB", { timeZone: "Asia/Tokyo" })} JST · </>}
        {data?.quotes.status === "mock" ? t.mockWarning : t.liveNote}
        {data && [data.quotes, data.fx, data.news].some((f) => f.error) && <p className="text-down">{t.missing}: {[data.quotes, data.fx, data.news].flatMap((f) => f.error ?? []).join(" / ")}</p>}
      </footer>
    </main>
  );
}

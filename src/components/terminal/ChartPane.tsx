"use client";
import { CandlestickSeries, createChart, HistogramSeries, LineSeries, type UTCTimestamp } from "lightweight-charts";
import { useEffect, useRef, useState } from "react";
import { findInstrument } from "@/config/markets";
import { useI18n } from "@/i18n";
import { rebase, sma } from "@/lib/series";
import { TIMEFRAMES, type Bar, type Timeframe } from "@/providers/mock";
import type { Status } from "@/providers/types";
import type { Fundamentals } from "@/providers/fundamentals";
import { Badge, Panel } from "./ui";

const compact = (v: number | null) => (v === null ? "—" : v.toLocaleString("en-US", { notation: "compact", maximumFractionDigits: 1 }));

export function ChartPane({ symbols, names, info, onCloseCompare }: { symbols: string[]; names: Record<string, string>; info?: Fundamentals; onCloseCompare: () => void }) {
  const { t, lang } = useI18n();
  const el = useRef<HTMLDivElement>(null);
  const [tf, setTf] = useState<Timeframe>("3M");
  const [kind, setKind] = useState<"candle" | "line">("candle");
  const [error, setError] = useState("");
  const [status, setStatus] = useState<Status>();
  const key = symbols.join(",");
  const comparing = symbols.length > 1;

  useEffect(() => {
    const node = el.current;
    if (!node) return;
    const chart = createChart(node, {
      autoSize: true,
      layout: { background: { color: "#0c1016" }, textColor: "#7d8a9c" },
      grid: { vertLines: { color: "#1d2633" }, horzLines: { color: "#1d2633" } },
      timeScale: { timeVisible: tf === "1D" || tf === "1W" },
      localization: { locale: lang === "ja" ? "ja-JP" : "en-GB" },
    });
    const abort = new AbortController();
    Promise.all(
      key.split(",").map(async (s) => {
        const res = await fetch(`/api/terminal?symbol=${s}&tf=${tf}`, { signal: abort.signal });
        if (!res.ok) throw new Error(`${s}: HTTP ${res.status}`);
        const body = (await res.json()) as { bars: Bar[]; warmup: number; status: Status; error?: string };
        if (!body.bars.length) throw new Error(`${s}: ${body.error ?? "no data"}`);
        return body;
      }),
    )
      .then((sets) => {
        setError("");
        setStatus(sets[0]!.status);
        const at = (b: Bar) => b.time as UTCTimestamp;
        const line = (bars: Bar[], from: number, values: (number | null)[], color: string, width: 1 | 2) =>
          chart.addSeries(LineSeries, { color, lineWidth: width, priceLineVisible: false })
            .setData(bars.flatMap((b, k) => (k < from || values[k] == null ? [] : [{ time: at(b), value: values[k] as number }])));
        if (sets.length > 1) {
          sets.forEach(({ bars, warmup }, n) => line(bars, warmup, rebase(bars.map((b) => b.close), warmup), n ? "#22d3ee" : "#ffb000", 2));
        } else {
          const { bars, warmup } = sets[0]!;
          const closes = bars.map((b) => b.close);
          if (kind === "candle") {
            chart.addSeries(CandlestickSeries, { upColor: "#10d98a", downColor: "#ff4d5e", wickUpColor: "#10d98a", wickDownColor: "#ff4d5e", borderVisible: false })
              .setData(bars.slice(warmup).map((b) => ({ ...b, time: at(b) })));
          } else line(bars, warmup, closes, "#d7dee8", 2);
          line(bars, warmup, sma(closes, 20), "#ffb000", 1);
          line(bars, warmup, sma(closes, 50), "#22d3ee", 1);
          const vol = chart.addSeries(HistogramSeries, { priceScaleId: "v", color: "#33415580", priceFormat: { type: "volume" }, lastValueVisible: false, priceLineVisible: false });
          chart.priceScale("v").applyOptions({ scaleMargins: { top: 0.8, bottom: 0 } });
          vol.setData(bars.slice(warmup).map((b) => ({ time: at(b), value: b.volume })));
        }
        chart.timeScale().fitContent();
      })
      .catch((e: Error) => {
        if (abort.signal.aborted) return;
        setError(e.message);
        setStatus("unavailable");
      });
    return () => {
      abort.abort();
      chart.remove();
    };
  }, [key, tf, kind, lang]);

  const title = symbols.map((s) => `${s.split(":").at(-1)} ${findInstrument(s)?.name[lang] ?? names[s] ?? ""}`).join("  vs  ");
  return (
    <Panel
      id="chart"
      className="h-[30rem]"
      title={`${t.chart}: ${title}`}
      extra={<>
        <span className="text-dim">{t.history}</span>{status && <Badge status={status} />}
        {TIMEFRAMES.map((x) => <button key={x} aria-pressed={tf === x} onClick={() => setTf(x)} className={tf === x ? "text-amber underline" : "text-dim"}>{t[`tf${x}`]}</button>)}
        {comparing
          ? <button onClick={onCloseCompare} className="border border-line px-1">{t.closeCompare}</button>
          : <button onClick={() => setKind(kind === "candle" ? "line" : "candle")} className="border border-line px-1">{kind === "candle" ? t.line : t.candle}</button>}
      </>}
    >
      <div className="flex h-full min-h-72 flex-col">
        <p className="px-2 text-dim">{comparing ? t.compare : <><span className="text-amber">━ {lang === "ja" ? "20本平均" : "MA20"}</span> <span className="text-cyan">━ {lang === "ja" ? "50本平均" : "MA50"}</span></>}</p>
        {!comparing && info && (
          <p className="px-2 text-dim">
            PSX {info.year} (PKR) · {t.revenue} {compact(info.revenue)} · {t.netIncome} {compact(info.netIncome)} · {t.equity} {compact(info.equity)} · {t.pbr} {info.pb ?? "—"}
          </p>
        )}
        {error && <p role="alert" className="px-2 text-down">{t.loadError}: {error}</p>}
        <div className="relative min-h-0 flex-1">
          {/* absolute: the canvas must never size its own container (resize loop froze the page) */}
          <div ref={el} className="absolute inset-0" />
        </div>
      </div>
    </Panel>
  );
}

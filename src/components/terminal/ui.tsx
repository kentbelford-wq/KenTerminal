"use client";
import { useI18n } from "@/i18n";
import type { Status } from "@/providers/types";

export function Badge({ status }: { status: Status }) {
  const { t } = useI18n();
  const label = { mock: t.statusMock, live: t.statusLive, stale: t.statusStale, unavailable: t.statusUnavailable }[status];
  const color = status === "live" ? "text-up border-up" : status === "mock" ? "text-amber border-amber" : "text-down border-down";
  return <span className={`border px-1 text-[10px] ${color}`}>{label}</span>;
}

export function Panel({ title, extra, id, className = "", children }: { title: string; extra?: React.ReactNode; id?: string; className?: string; children: React.ReactNode }) {
  return (
    <section id={id} tabIndex={-1} aria-label={title} className={`flex min-h-0 min-w-0 flex-col overflow-hidden rounded-xl border border-line bg-panel/90 shadow-lg shadow-black/40 ${className}`}>
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-3 py-2">
        <h2 className="text-sm font-bold text-amber">{title}</h2>
        <div className="flex flex-wrap items-center gap-2">{extra}</div>
      </header>
      <div className="min-h-0 flex-1 overflow-auto">{children}</div>
    </section>
  );
}

export const pct = (v: number) => `${v > 0 ? "+" : ""}${v.toFixed(2)}%`;
export const tone = (v: number) => (v > 0 ? "text-up" : v < 0 ? "text-down" : "text-dim");

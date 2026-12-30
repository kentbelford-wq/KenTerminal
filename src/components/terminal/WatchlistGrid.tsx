"use client";
import { createColumnHelper, flexRender, getCoreRowModel, getFilteredRowModel, getSortedRowModel, useReactTable, type SortingState } from "@tanstack/react-table";
import { useMemo, useState } from "react";
import { findInstrument, type Currency } from "@/config/markets";
import { useI18n } from "@/i18n";
import { convert, type Base, type Rates } from "@/lib/money";
import type { Quote, Status } from "@/providers/types";
import { Badge, Panel, pct, tone } from "./ui";

interface Row { symbol: string; country: string; name: string; price: number; changePct: number; volume: number; marketCap: number | null; currency: Currency; capCurrency: Currency }
const col = createColumnHelper<Row>();

export function WatchlistGrid({ quotes, rates, status, selected, onSelect }: { quotes: Quote[]; rates: Rates; status: Status; selected: string; onSelect: (s: string) => void }) {
  const { t, lang } = useI18n();
  const [base, setBase] = useState<Base>("LOCAL");
  const [filter, setFilter] = useState("");
  const [sorting, setSorting] = useState<SortingState>([]);

  // data and columns must keep their identity between renders, or TanStack Table re-renders forever.
  const data: Row[] = useMemo(() => quotes.flatMap((q) => {
    const x = findInstrument(q.symbol);
    if (!x) return [];
    // Index levels are points, not money: never converted.
    const p = x.kind === "index" ? { value: q.price, currency: x.currency } : convert(q.price, x.currency, base, rates);
    const cap = q.marketCap === null ? null : convert(q.marketCap, x.currency === "GBp" ? "GBP" : x.currency, base, rates);
    return [{ ...q, name: x.name[lang], price: p.value, currency: p.currency, marketCap: cap?.value ?? null, capCurrency: cap?.currency ?? x.currency }];
  }), [quotes, rates, base, lang]);

  const columns = useMemo(() => {
    const locale = lang === "ja" ? "ja-JP" : "en-GB";
    const num = (v: number, d = 2) => v.toLocaleString(locale, { maximumFractionDigits: d });
    const compact = (v: number) => v.toLocaleString(locale, { notation: "compact", maximumFractionDigits: 1 });
    return [
      col.accessor("name", { header: t.name }),
      col.accessor("symbol", { header: t.symbol, cell: (c) => <><b className="text-cyan">{c.getValue()}</b> <span className="text-dim">{t[c.row.original.country as "PK"]}</span></> }),
      col.accessor("price", { header: t.price, cell: (c) => (Number.isFinite(c.getValue()) ? num(c.getValue()) : "—") }),
      col.accessor("currency", { header: t.currency, cell: (c) => t[c.getValue()] }),
      col.accessor("changePct", { header: t.change, cell: (c) => <span className={tone(c.getValue())}>{pct(c.getValue())}</span> }),
      col.accessor("volume", { header: t.volume, cell: (c) => (c.getValue() ? compact(c.getValue()) : "—") }),
      col.accessor("marketCap", { header: t.marketCap, cell: (c) => { const v = c.getValue(); return v === null ? "—" : `${compact(v)} ${t[c.row.original.capCurrency]}`; } }),
    ];
  }, [t, lang]);

  // eslint-disable-next-line react-hooks/incompatible-library -- no memoised children take the table's functions.
  const table = useReactTable({
    data,
    columns,
    state: { sorting, globalFilter: filter },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
  });

  return (
    <Panel
      className="h-[30rem]"
      title={t.watchlist}
      extra={<>
        <Badge status={status} />
        <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder={t.filter} aria-label={t.filter} className="w-28" />
        <label>{t.base} <select value={base} onChange={(e) => setBase(e.target.value as Base)}>
          {(["LOCAL", "USD", "JPY", "GBP", "PKR"] as const).map((b) => <option key={b} value={b}>{b === "LOCAL" ? t.local : b}</option>)}
        </select></label>
      </>}
    >
      <table className="w-full whitespace-nowrap">
        <thead className="sticky top-0 bg-panel text-dim">
          {table.getHeaderGroups().map((g) => (
            <tr key={g.id}>{g.headers.map((h) => (
              <th key={h.id} className="px-2 text-left" aria-sort={h.column.getIsSorted() === "asc" ? "ascending" : h.column.getIsSorted() === "desc" ? "descending" : "none"}>
                <button onClick={h.column.getToggleSortingHandler()}>{flexRender(h.column.columnDef.header, h.getContext())}{{ asc: " ▲", desc: " ▼" }[h.column.getIsSorted() as string] ?? ""}</button>
              </th>
            ))}</tr>
          ))}
        </thead>
        <tbody>
          {table.getRowModel().rows.map((r) => (
            <tr key={r.id} tabIndex={0} onClick={() => onSelect(r.original.symbol)} onKeyDown={(e) => e.key === "Enter" && onSelect(r.original.symbol)}
              className={`cursor-pointer border-t border-line hover:bg-line ${selected === r.original.symbol ? "bg-line" : ""}`}>
              {r.getVisibleCells().map((c) => <td key={c.id} className="px-2 py-1.5">{flexRender(c.column.columnDef.cell, c.getContext())}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </Panel>
  );
}

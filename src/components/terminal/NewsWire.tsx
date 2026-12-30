"use client";
import { useState } from "react";
import { useI18n } from "@/i18n";
import type { News, Status } from "@/providers/types";
import { Badge, Panel } from "./ui";

type Mode = "original" | "ja" | "en" | "both";

export function NewsWire({ items, status }: { items: News[]; status: Status }) {
  const { t, lang } = useI18n();
  const [mode, setMode] = useState<Mode>("both");
  const line = (text: string | null, l: "ja" | "en", isOriginal: boolean) => (
    <p lang={l} className={isOriginal ? "" : "text-cyan"}>
      <span className="mr-1 text-[10px] text-dim">[{isOriginal ? t.orig : status === "live" || status === "stale" ? t.translated : t.translatedMock} {l.toUpperCase()}]</span>
      {text}
    </p>
  );
  return (
    <Panel
      id="news"
      className="max-h-[32rem]"
      title={t.news}
      extra={<>
        <Badge status={status} />
        <label>{t.newsMode} <select value={mode} onChange={(e) => setMode(e.target.value as Mode)}>
          <option value="original">{t.original}</option><option value="ja">JA</option><option value="en">EN</option><option value="both">{t.sideBySide}</option>
        </select></label>
      </>}
    >
      {!items.length && <p className="p-2 text-dim">{t.empty}</p>}
      <ul>
        {items.map((n) => {
          const other = n.lang === "ja" ? "en" : "ja";
          // Without a translation, keep showing the original rather than an empty row.
          const showOriginal = mode === "original" || mode === "both" || mode === n.lang || !n.translation;
          const showOther = !!n.translation && (mode === "both" || mode === other);
          return (
            <li key={n.id} className="border-b border-line px-2 py-1">
              <p className="text-dim">
                <span className="border border-amber px-1 text-amber">{t[n.country as "PK"]}</span> {n.source} · {n.symbols.join(" ") || t.macro} ·{" "}
                {n.sentiment && <><span className={n.sentiment === "pos" ? "text-up" : n.sentiment === "neg" ? "text-down" : ""}>{t[n.sentiment]}</span> · </>}
                {new Date(n.time).toLocaleDateString(lang === "ja" ? "ja-JP" : "en-GB", { timeZone: "Asia/Tokyo" })}
                {n.link && <> · <a href={n.link} target="_blank" rel="noreferrer" className="underline">↗</a></>}
              </p>
              <div className={showOriginal && showOther ? "grid gap-x-3 md:grid-cols-2" : ""}>
                {showOriginal && line(n.original, n.lang, true)}
                {showOther && line(n.translation, other, false)}
              </div>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

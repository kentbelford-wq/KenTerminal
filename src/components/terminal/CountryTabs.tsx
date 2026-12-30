"use client";
import { COUNTRIES, type Scope } from "@/config/markets";
import { useI18n } from "@/i18n";

export function CountryTabs({ scope, onChange }: { scope: Scope; onChange: (s: Scope) => void }) {
  const { t } = useI18n();
  return (
    <div className="flex gap-1">
      {(["ALL", ...COUNTRIES] as const).map((c) => (
        <button key={c} aria-pressed={scope === c} onClick={() => onChange(c)} className={`rounded-full border border-line px-4 py-1 ${scope === c ? "bg-amber font-bold text-term" : "text-dim"}`}>
          {c === "ALL" ? t.all : t[c]}
        </button>
      ))}
    </div>
  );
}

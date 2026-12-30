"use client";
import { findInstrument } from "@/config/markets";
import { useI18n } from "@/i18n";
import { MOCK_AS_OF, type CalendarEvent, type POLICY } from "@/providers/mock";
import type { Fx, Status } from "@/providers/types";
import { Badge, Panel, pct, tone } from "./ui";

export function FxPanel({ fx, status, policy }: { fx: Fx[]; status: Status; policy: typeof POLICY }) {
  const { t } = useI18n();
  return (
    <Panel id="fx" title={t.fx} extra={<Badge status={status} />}>
      <table className="w-full"><tbody>
        {fx.map((f) => <tr key={f.pair} className="border-b border-line"><th className="px-2 text-left text-cyan">{t[f.pair as "USD/PKR"]}</th><td>{f.rate}</td><td className={tone(f.changePct)}>{pct(f.changePct)}</td></tr>)}
        {policy.map((p) => <tr key={p.bank} className="border-b border-line"><th className="px-2 text-left text-amber">{t[p.country]} {p.bank}</th><td>{p.rate.toFixed(2)}%</td><td className="text-dim">{t.policyRate} <Badge status="mock" /></td></tr>)}
      </tbody></table>
    </Panel>
  );
}

export function CalendarPanel({ events }: { events: CalendarEvent[] }) {
  const { t, lang } = useI18n();
  return (
    <Panel title={t.calendar} extra={events.length > 0 && <Badge status="mock" />}>
      {!events.length && <p className="p-2 text-dim">{t.empty}</p>}
      <table className="w-full"><tbody>
        {events.map((e) => (
          <tr key={e.date + e.symbols[0]} className="border-b border-line">
            <td className="px-2">{e.date}</td>
            <td><span className="text-amber">{e.country}</span> <b className="text-cyan">{e.symbols[0]}</b> {findInstrument(e.symbols[0]!)?.name[lang]}</td>
            <td>{t[e.type]}</td>
            <td className="text-dim">{e.date < MOCK_AS_OF.slice(0, 10) ? t.recent : t.upcoming}</td>
          </tr>
        ))}
      </tbody></table>
    </Panel>
  );
}

"use client";
import { useEffect, useRef, useState } from "react";
import { useI18n } from "@/i18n";
import { parseCommand, type Command } from "@/lib/command";

export function CommandBar({ onCommand, onSearch }: { onCommand: (c: Command) => void; onSearch: (q: string) => void }) {
  const { t } = useI18n();
  const ref = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState("");
  const [error, setError] = useState<Extract<Command, { type: "error" }>>();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement;
      if (((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") || (e.key === "/" && !typing)) {
        e.preventDefault();
        ref.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <form
      className="px-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!value.trim()) return;
        const c = parseCommand(value);
        // anything that is not a command is a company search across the full list
        if (c.type === "error" && c.code === "unknownCommand") {
          setError(undefined);
          onSearch(value.trim());
          ref.current?.blur();
          return;
        }
        setError(c.type === "error" ? c : undefined);
        if (c.type !== "error") {
          onCommand(c);
          setValue("");
          ref.current?.blur();
        }
      }}
    >
      <input ref={ref} value={value} onChange={(e) => setValue(e.target.value)} aria-label={t.commandHelp} placeholder={t.commandPlaceholder} className="w-full rounded-lg! border-amber/60! px-4! py-2! text-base" />
      <p role="status" className="text-down">{error && `${t[error.code]} ${error.arg}`}</p>
    </form>
  );
}

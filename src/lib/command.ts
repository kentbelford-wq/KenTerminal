import { findInstrument, INSTRUMENTS, type Scope } from "@/config/markets";

export type Command =
  | { type: "scope"; scope: Scope }
  | { type: "focus"; panel: "news" | "fx" }
  | { type: "compare"; a: string; b: string }
  | { type: "chart"; symbol: string }
  | { type: "lang"; lang: "ja" | "en" }
  | { type: "error"; code: "unknownCommand" | "unknownSymbol" | "compareUsage" | "langUsage"; arg: string };

export function parseCommand(input: string): Command {
  const [head = "", ...args] = input.trim().toUpperCase().split(/\s+/);
  if (head === "PK" || head === "JP" || head === "UK" || head === "ALL") return { type: "scope", scope: head };
  if (head === "NEWS") return { type: "focus", panel: "news" };
  if (head === "FX") return { type: "focus", panel: "fx" };
  if (head === "LANG") {
    const l = args[0];
    return l === "JA" || l === "EN" ? { type: "lang", lang: l === "JA" ? "ja" : "en" } : { type: "error", code: "langUsage", arg: l ?? "" };
  }
  if (head === "COMPARE") {
    const [a, b] = args;
    if (!a || !b) return { type: "error", code: "compareUsage", arg: "" };
    const bad = [a, b].find((s) => !findInstrument(s));
    return bad ? { type: "error", code: "unknownSymbol", arg: bad } : { type: "compare", a, b };
  }
  if (findInstrument(head)) return { type: "chart", symbol: head };
  // Beginners type names, not codes: "トヨタ", "shell".
  const q = input.trim().toLowerCase();
  const named = q.length > 1 && INSTRUMENTS.find((x) => x.name.ja.toLowerCase().includes(q) || x.name.en.toLowerCase().includes(q));
  if (named) return { type: "chart", symbol: named.symbol };
  return { type: "error", code: "unknownCommand", arg: head };
}

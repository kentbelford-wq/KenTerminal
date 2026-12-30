"use client";
import { createContext, useContext, useEffect, useSyncExternalStore } from "react";
import { en, type Dict } from "./en";
import { ja } from "./ja";

export type Lang = "ja" | "en";
const Ctx = createContext<{ lang: Lang; t: Dict; setLang: (l: Lang) => void }>({ lang: "ja", t: ja, setLang: () => {} });

const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => (listeners.add(fn), () => void listeners.delete(fn));
const read = (): Lang => (localStorage.getItem("lang") === "en" ? "en" : "ja");
const setLang = (l: Lang) => {
  localStorage.setItem("lang", l);
  listeners.forEach((fn) => fn());
};

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const lang = useSyncExternalStore(subscribe, read, (): Lang => "ja");
  useEffect(() => void (document.documentElement.lang = lang), [lang]);
  return <Ctx.Provider value={{ lang, setLang, t: lang === "ja" ? ja : en }}>{children}</Ctx.Provider>;
}
export const useI18n = () => useContext(Ctx);

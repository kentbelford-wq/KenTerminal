import { z } from "zod";

export const QuoteSchema = z.object({
  symbol: z.string(),
  country: z.string(),
  price: z.number().positive(),
  changePct: z.number(),
  volume: z.number().nonnegative(),
  marketCap: z.number().nonnegative().nullable(), // major units of the local currency
});
export const FxSchema = z.object({ pair: z.string(), rate: z.number().positive(), changePct: z.number() });
export const NewsSchema = z.object({
  id: z.string(),
  country: z.string(),
  topic: z.enum(["equity", "macro"]),
  symbols: z.array(z.string()),
  source: z.string(),
  time: z.string(),
  sentiment: z.enum(["pos", "neu", "neg"]).nullable(), // null: the source gives none
  link: z.string().optional(),
  lang: z.enum(["ja", "en"]),
  original: z.string(),
  translation: z.string().nullable(), // machine translation / summary into the other language
});

export type Quote = z.infer<typeof QuoteSchema>;
export type Fx = z.infer<typeof FxSchema>;
export type News = z.infer<typeof NewsSchema>;
export type Status = "mock" | "live" | "stale" | "unavailable";
export interface Feed<T> { data: T[]; status: Status; asOf: string; error?: string }

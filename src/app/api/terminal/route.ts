import { z } from "zod";
import { COUNTRIES, findInstrument } from "@/config/markets";
import { allowNews, inScope } from "@/lib/filters";
import { companyInstrument } from "@/providers/companies";
import { getFundamentals } from "@/providers/fundamentals";
import { getFx, getHistory, getNews, getQuotes, isMock } from "@/providers";
import { POLICY, TIMEFRAMES, mockCalendar, type Timeframe } from "@/providers/mock";

export const dynamic = "force-dynamic";

const Query = z.object({
  country: z.enum(["ALL", ...COUNTRIES]).default("ALL"),
  symbol: z.string().refine((s) => !!(findInstrument(s) ?? companyInstrument(s)), "symbol not in PK/JP/UK allowlist").optional(),
  tf: z.enum(TIMEFRAMES as [string, ...string[]]).default("3M"),
});

export async function GET(req: Request) {
  const parsed = Query.safeParse(Object.fromEntries(new URL(req.url).searchParams));
  if (!parsed.success) return Response.json({ error: parsed.error.issues }, { status: 400 });
  const { country, symbol, tf } = parsed.data;

  if (symbol) {
    const x = (findInstrument(symbol) ?? companyInstrument(symbol))!;
    return Response.json({ symbol: x.symbol, ...(await getHistory(x, tf as Timeframe)) });
  }

  const [raw, fx, news, fundamentals] = await Promise.all([getQuotes(), getFx(), getNews(), getFundamentals()]);
  const quotes = { ...raw, data: raw.data.map((q) => ({ ...q, marketCap: q.marketCap ?? fundamentals[q.symbol]?.marketCap ?? null })) };
  const scoped = <T extends { country: string }>(rows: T[]) => inScope(rows as (T & { country: (typeof COUNTRIES)[number] })[], country);
  return Response.json({
    quotes: { ...quotes, data: scoped(quotes.data) },
    allQuotes: quotes.data, // ticker tape always shows the three markets
    fx,
    fundamentals,
    news: { ...news, data: scoped(news.data) },
    // No free source for these two: shown in mock mode only, so live screens never mix in fiction.
    calendar: isMock() ? scoped(allowNews(mockCalendar())) : [],
    policy: isMock() ? POLICY : [],
  });
}

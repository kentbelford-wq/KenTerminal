import { z } from "zod";
import { COUNTRIES } from "@/config/markets";
import { PAGE_SIZE, companyQuote, counts, searchCompanies } from "@/providers/companies";

export const dynamic = "force-dynamic";

const Query = z.object({
  country: z.enum(["ALL", ...COUNTRIES]).default("ALL"),
  q: z.string().max(60).default(""),
  page: z.coerce.number().int().min(0).max(1000).default(0),
});

export async function GET(req: Request) {
  const parsed = Query.safeParse(Object.fromEntries(new URL(req.url).searchParams));
  if (!parsed.success) return Response.json({ error: parsed.error.issues }, { status: 400 });
  const { country, q, page } = parsed.data;
  const { total, rows } = searchCompanies(country, q, page);
  const out = [];
  // four at a time, to stay under the free source's rate limit
  for (let k = 0; k < rows.length; k += 4) {
    out.push(...(await Promise.all(rows.slice(k, k + 4).map(async (x) => {
      const quote = await companyQuote(x);
      return { key: `${x.country}:${x.symbol}`, symbol: x.symbol, country: x.country, name: x.name.en, currency: x.currency,
        price: quote?.price ?? null, changePct: quote?.changePct ?? null, volume: quote?.volume ?? null };
    }))));
  }
  return Response.json({ total, page, pageSize: PAGE_SIZE, counts, rows: out });
}

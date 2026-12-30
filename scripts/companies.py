#!/usr/bin/env python3
"""Regenerate src/data/companies.json: PSX from psx.com.pk, TSE and LSE from the Yahoo screener."""
import html, http.cookiejar, json, pathlib, re, sys, time, urllib.parse, urllib.request

OUT = pathlib.Path(__file__).resolve().parent.parent / "src/data/companies.json"
jar = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
jar.addheaders = [("User-Agent", "Mozilla/5.0")]

def get(url, data=None, tries=3):
    req = urllib.request.Request(url, data, {"content-type": "application/json"} if data else {"x-requested-with": "XMLHttpRequest", "accept": "*/*"})
    for n in range(tries):
        try:
            return jar.open(req, timeout=40).read().decode()
        except Exception:
            if n == tries - 1: raise
            time.sleep(3)

def psx():
    base = "https://www.psx.com.pk/psx"
    page = get(f"{base}/resources-and-tools/listings/listed-companies")
    # sectors 0801-0839 are companies; 0806 closed-end funds and 0837 ETFs are not
    sectors = [(c, s) for c, s in re.findall(r'<option value="(08\d\d)">([^<\r\n]+)', page) if c not in ("0806", "0837")]
    out = {}
    for code, sector in sectors:
        body = get(f"{base}/custom-templates/companiesSearch-sector?" + urllib.parse.urlencode({"sector": code, "XID": ""}))
        for row in json.loads(body) if body.strip() else []:
            out[row["symbol_code"].strip()] = html.unescape(row["company_name"]).strip()
    return [[s, n] for s, n in sorted(out.items())]

def yahoo(exchange, lang="", region=""):
    try: get("https://fc.yahoo.com", tries=1)
    except Exception: pass  # 404, but it sets the cookie
    crumb = get("https://query1.finance.yahoo.com/v1/test/getcrumb")
    url = "https://query1.finance.yahoo.com/v1/finance/screener?" + urllib.parse.urlencode({"crumb": crumb, "lang": lang, "region": region})
    out, off, total = [], 0, 1
    while off < total:
        body = {"size": 250, "offset": off, "sortField": "intradaymarketcap", "sortType": "DESC", "quoteType": "EQUITY",
                "query": {"operator": "AND", "operands": [{"operator": "eq", "operands": ["exchange", exchange]}]}}
        res = json.loads(get(url, json.dumps(body).encode()))["finance"]["result"][0]
        total, off = res["total"], off + 250
        out += res["quotes"]
    return out

def row(q, suffix):
    out = [q["symbol"].removesuffix(suffix), (q.get("longName") or q.get("shortName") or q["symbol"]).strip()]
    return out + ["GBP"] if q.get("currency") == "GBP" else out  # quoted in pounds, not pence

data = {
    "PK": psx(),
    "JP": [row(q, ".T") for q in yahoo("JPX", "ja-JP", "JP") if "@" not in q["symbol"]],  # @F = Fukuoka lines
    # London also quotes foreign companies; sterling-quoted lines are the UK market
    "UK": [row(q, ".L") for q in yahoo("LSE") if q.get("currency") in ("GBp", "GBP")
           and not re.search(r"\bET[CFN]s?\b", q.get("longName") or "")],
}
for k, v in data.items():
    data[k] = list({r[0]: r for r in v}.values())  # screener pages can overlap
    print(k, len(data[k]), file=sys.stderr)
assert len(data["PK"]) > 400 and len(data["JP"]) > 3000 and len(data["UK"]) > 1000, "a source returned too little; keeping the old file"
OUT.parent.mkdir(exist_ok=True)
OUT.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

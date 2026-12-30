// The only place that decides what may enter the terminal.
export const COUNTRIES = ["PK", "JP", "UK"] as const;
export type Country = (typeof COUNTRIES)[number];
export type Scope = Country | "ALL";
export type Currency = "PKR" | "JPY" | "GBP" | "GBp" | "USD";

export interface Instrument {
  symbol: string;
  country: Country;
  name: { en: string; ja: string };
  currency: Currency; // GBp = pence, how LSE quotes shares
  kind: "equity" | "index";
}

const i = (symbol: string, country: Country, en: string, ja: string, kind: Instrument["kind"] = "equity"): Instrument => ({
  symbol, country, name: { en, ja }, kind,
  currency: country === "PK" ? "PKR" : country === "JP" ? "JPY" : kind === "index" ? "GBP" : "GBp",
});

export const INSTRUMENTS: readonly Instrument[] = [
  i("KSE100", "PK", "KSE-100", "KSE-100指数", "index"),
  i("KSE30", "PK", "KSE-30", "KSE-30指数", "index"),
  i("OGDC", "PK", "Oil & Gas Development", "パキスタン石油ガス開発"),
  i("HBL", "PK", "Habib Bank", "ハビブ銀行"),
  i("LUCK", "PK", "Lucky Cement", "ラッキー・セメント"),
  i("ENGRO", "PK", "Engro Holdings", "エングロ"),
  i("SYS", "PK", "Systems Limited", "システムズ"),
  i("N225", "JP", "Nikkei 225", "日経平均株価", "index"),
  i("TOPIX", "JP", "TOPIX", "東証株価指数", "index"),
  i("7203", "JP", "Toyota Motor", "トヨタ自動車"),
  i("6758", "JP", "Sony Group", "ソニーグループ"),
  i("8058", "JP", "Mitsubishi Corp", "三菱商事"),
  i("8306", "JP", "Mitsubishi UFJ FG", "三菱UFJ"),
  i("1332", "JP", "Nissui", "ニッスイ"),
  i("FTSE100", "UK", "FTSE 100", "FTSE100指数", "index"),
  i("FTSE250", "UK", "FTSE 250", "FTSE250指数", "index"),
  i("SHEL", "UK", "Shell", "シェル"),
  i("AZN", "UK", "AstraZeneca", "アストラゼネカ"),
  i("HSBA", "UK", "HSBC Holdings", "HSBC"),
  i("ULVR", "UK", "Unilever", "ユニリーバ"),
  i("BARC", "UK", "Barclays", "バークレイズ"),
];

const bySymbol = new Map(INSTRUMENTS.map((x) => [x.symbol, x]));
export const findInstrument = (symbol: string) => bySymbol.get(symbol.toUpperCase());
export const isCountry = (v: unknown): v is Country => (COUNTRIES as readonly unknown[]).includes(v);

export const FX_PAIRS = ["USD/PKR", "USD/JPY", "GBP/USD", "GBP/JPY", "PKR/JPY"] as const;
export type FxPair = (typeof FX_PAIRS)[number];

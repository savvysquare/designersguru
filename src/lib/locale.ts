import { useSyncExternalStore } from "react";

/* ---------------- Countries & phone numbers ---------------- */

export type Country = { iso: string; name: string; dial: string; flag: string; currency: string };

// Nigeria first, then the markets we most often serve, then the rest A–Z.
export const COUNTRIES: Country[] = [
  { iso: "NG", name: "Nigeria", dial: "234", flag: "🇳🇬", currency: "NGN" },
  { iso: "GH", name: "Ghana", dial: "233", flag: "🇬🇭", currency: "GHS" },
  { iso: "US", name: "United States", dial: "1", flag: "🇺🇸", currency: "USD" },
  { iso: "CA", name: "Canada", dial: "1", flag: "🇨🇦", currency: "CAD" },
  { iso: "GB", name: "United Kingdom", dial: "44", flag: "🇬🇧", currency: "GBP" },
  { iso: "KE", name: "Kenya", dial: "254", flag: "🇰🇪", currency: "KES" },
  { iso: "ZA", name: "South Africa", dial: "27", flag: "🇿🇦", currency: "ZAR" },
  { iso: "AE", name: "United Arab Emirates", dial: "971", flag: "🇦🇪", currency: "AED" },
  { iso: "AU", name: "Australia", dial: "61", flag: "🇦🇺", currency: "AUD" },
  { iso: "BJ", name: "Benin", dial: "229", flag: "🇧🇯", currency: "XOF" },
  { iso: "CM", name: "Cameroon", dial: "237", flag: "🇨🇲", currency: "XAF" },
  { iso: "CI", name: "Côte d'Ivoire", dial: "225", flag: "🇨🇮", currency: "XOF" },
  { iso: "EG", name: "Egypt", dial: "20", flag: "🇪🇬", currency: "EGP" },
  { iso: "FR", name: "France", dial: "33", flag: "🇫🇷", currency: "EUR" },
  { iso: "DE", name: "Germany", dial: "49", flag: "🇩🇪", currency: "EUR" },
  { iso: "IN", name: "India", dial: "91", flag: "🇮🇳", currency: "INR" },
  { iso: "IE", name: "Ireland", dial: "353", flag: "🇮🇪", currency: "EUR" },
  { iso: "IT", name: "Italy", dial: "39", flag: "🇮🇹", currency: "EUR" },
  { iso: "NL", name: "Netherlands", dial: "31", flag: "🇳🇱", currency: "EUR" },
  { iso: "RW", name: "Rwanda", dial: "250", flag: "🇷🇼", currency: "RWF" },
  { iso: "SA", name: "Saudi Arabia", dial: "966", flag: "🇸🇦", currency: "SAR" },
  { iso: "SN", name: "Senegal", dial: "221", flag: "🇸🇳", currency: "XOF" },
  { iso: "ES", name: "Spain", dial: "34", flag: "🇪🇸", currency: "EUR" },
  { iso: "TZ", name: "Tanzania", dial: "255", flag: "🇹🇿", currency: "TZS" },
  { iso: "TG", name: "Togo", dial: "228", flag: "🇹🇬", currency: "XOF" },
  { iso: "UG", name: "Uganda", dial: "256", flag: "🇺🇬", currency: "UGX" },
];

const TZ_COUNTRY: Record<string, string> = {
  "Africa/Lagos": "NG", "Africa/Accra": "GH", "Africa/Nairobi": "KE", "Africa/Johannesburg": "ZA", "Europe/London": "GB",
  "Asia/Dubai": "AE", "Africa/Cairo": "EG", "Africa/Kigali": "RW", "Africa/Kampala": "UG", "Africa/Dar_es_Salaam": "TZ",
  "Africa/Douala": "CM", "Africa/Porto-Novo": "BJ", "Africa/Dakar": "SN", "Africa/Abidjan": "CI", "Africa/Lome": "TG", "Europe/Dublin": "IE",
};

const GEO_KEY = "guru-geo-country";

export function detectCountry(): Country {
  try {
    const geo = localStorage.getItem(GEO_KEY);
    if (geo) { const c = COUNTRIES.find((x) => x.iso === geo); if (c) return c; }
  } catch { /* ignore */ }
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const byTz = TZ_COUNTRY[tz];
    if (byTz) return COUNTRIES.find((c) => c.iso === byTz)!;
    if (tz?.startsWith("America/")) {
      const region = (navigator.language.split("-")[1] || "").toUpperCase();
      return COUNTRIES.find((c) => c.iso === (region === "CA" ? "CA" : "US"))!;
    }
    const region = (navigator.language.split("-")[1] || "").toUpperCase();
    return COUNTRIES.find((c) => c.iso === region) || COUNTRIES[0];
  } catch {
    return COUNTRIES[0];
  }
}

/** Builds international digits (no "+"), e.g. ("234", "0814 189 4696") → "2348141894696". */
export function toInternational(dial: string, local: string) {
  let digits = local.replace(/\D/g, "");
  if (digits.startsWith(dial) && digits.length > dial.length + 6) return digits; // already includes the code
  digits = digits.replace(/^0+/, ""); // drop the local trunk "0"
  return `${dial}${digits}`;
}

/* ---------------- Currency display ---------------- */
// All prices are stored and charged in naira. Other currencies are shown as live estimates.

const RATE_KEY = "guru-fx-rates-v1";
const CUR_KEY = "guru-currency";
// Fallback: units of each currency per ₦1 (used until live rates load).
const FALLBACK: Record<string, number> = {
  NGN: 1, USD: 1 / 1450, CAD: 1 / 1050, GBP: 1 / 1900, EUR: 1 / 1650, GHS: 1 / 120, KES: 1 / 11.2, ZAR: 1 / 80,
  AED: 1 / 395, AUD: 1 / 950, XOF: 1 / 2.55, XAF: 1 / 2.55, EGP: 1 / 29, INR: 1 / 17, RWF: 1 / 1.05, SAR: 1 / 385, TZS: 1 / 0.56, UGX: 1 / 0.39,
};
export const CURRENCIES = ["NGN", "USD", "GBP", "EUR", "CAD", "GHS", "KES", "ZAR", "AED", "AUD", "XOF", "XAF", "EGP", "INR", "RWF", "SAR", "TZS", "UGX"];

type State = { currency: string; rates: Record<string, number>; live: boolean; geo?: string };
const listeners = new Set<() => void>();
function readStored<T>(key: string, fallback: T): T { try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch { return fallback; } }

const storedRates = readStored<{ at: number; rates: Record<string, number> } | null>(RATE_KEY, null);
let state: State = {
  currency: readStored<string | null>(CUR_KEY, null) || detectCountry().currency,
  rates: { ...FALLBACK, ...(storedRates?.rates || {}) },
  live: !!storedRates,
};
if (!CURRENCIES.includes(state.currency)) state.currency = "USD";

const emit = () => listeners.forEach((l) => l());
export function setCurrency(currency: string) {
  state = { ...state, currency };
  try { localStorage.setItem(CUR_KEY, JSON.stringify(currency)); } catch { /* ignore */ }
  emit();
}

let fetching = false;
function refreshRates() {
  if (fetching || typeof window === "undefined") return;
  if (storedRates && Date.now() - storedRates.at < 12 * 3600 * 1000) return;
  fetching = true;
  fetch("https://open.er-api.com/v6/latest/NGN")
    .then((r) => r.json())
    .then((j) => {
      if (j?.result !== "success" || !j.rates) return;
      state = { ...state, rates: { ...state.rates, ...j.rates }, live: true };
      try { localStorage.setItem(RATE_KEY, JSON.stringify({ at: Date.now(), rates: j.rates })); } catch { /* ignore */ }
      emit();
    })
    .catch(() => undefined);
}

// Where the visitor actually is (by internet connection). Runs once; never overrides a choice they made.
let geoAsked = false;
function refreshGeo() {
  if (geoAsked || typeof window === "undefined") return;
  geoAsked = true;
  try { if (localStorage.getItem(GEO_KEY)) return; } catch { /* ignore */ }
  fetch("https://ipapi.co/json/").then((r) => r.json()).then((j) => {
    const iso = String(j?.country_code || "").toUpperCase();
    const country = COUNTRIES.find((c) => c.iso === iso);
    if (!country) return;
    try { localStorage.setItem(GEO_KEY, iso); } catch { /* ignore */ }
    let chosen: string | null = null;
    try { chosen = localStorage.getItem(CUR_KEY); } catch { /* ignore */ }
    state = { ...state, geo: iso, ...(chosen ? {} : { currency: CURRENCIES.includes(country.currency) ? country.currency : "USD" }) };
    emit();
  }).catch(() => undefined);
}

/** Subscribe a component to currency changes. Call once near the top of any page that shows prices. */
export function useCurrency() {
  const snap = useSyncExternalStore((l) => { listeners.add(l); refreshRates(); refreshGeo(); return () => listeners.delete(l); }, () => state, () => state);
  return { currency: snap.currency, setCurrency, isNaira: snap.currency === "NGN", geo: snap.geo };
}

const ngn = (kobo: number) => `₦${(Math.round(Number(kobo)) / 100).toLocaleString("en-NG", { maximumFractionDigits: 2 })}`;

/** Formats a naira amount (in kobo) in the visitor's currency. Non-naira values are marked "≈". */
export function money(kobo: number, opts: { forceNaira?: boolean } = {}) {
  const cur = opts.forceNaira ? "NGN" : state.currency;
  if (cur === "NGN") return ngn(kobo);
  const value = (Number(kobo) / 100) * (state.rates[cur] ?? FALLBACK[cur] ?? FALLBACK.USD);
  const abs = Math.abs(value);
  const digits = abs === 0 ? 0 : abs < 1 ? 3 : abs < 100 ? 2 : 0;
  try {
    return `≈${new Intl.NumberFormat(undefined, { style: "currency", currency: cur, minimumFractionDigits: digits, maximumFractionDigits: digits }).format(value)}`;
  } catch {
    return `≈${cur} ${value.toFixed(digits)}`;
  }
}

/** Naira first, with the visitor's currency in brackets when different — for balances and totals. */
export function moneyBoth(kobo: number) {
  return state.currency === "NGN" ? ngn(kobo) : `${ngn(kobo)} (${money(kobo)})`;
}

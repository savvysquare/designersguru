import { useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";
import { COUNTRIES, CURRENCIES, detectCountry, toInternational, useCurrency } from "@/lib/locale";
// Same look as the shared form fields (kept local to avoid a circular import with CardUI).
const inputClass = "w-full rounded-2xl border border-border bg-card px-4 py-3.5 text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/10";

/** Small currency picker for page headers. Prices are charged in naira; others are live estimates. */
export function CurrencySwitcher({ className = "" }: { className?: string }) {
  const { currency, setCurrency } = useCurrency();
  return (
    <label className={`relative inline-flex h-9 shrink-0 items-center rounded-full border border-border bg-card pl-3 pr-7 text-xs font-bold text-foreground transition-colors hover:border-primary ${className}`}>
      <span aria-hidden>{currency === "NGN" ? <><span className="hidden sm:inline">₦ </span>NGN</> : currency}</span>
      <ChevronDown aria-hidden className="pointer-events-none absolute right-2.5 h-3.5 w-3.5 text-muted-foreground" />
      <select aria-label="Currency" value={currency} onChange={(e) => setCurrency(e.target.value)} className="absolute inset-0 h-full w-full cursor-pointer appearance-none opacity-0">
        {CURRENCIES.map((c) => <option key={c} value={c}>{c === "NGN" ? "₦ NGN" : c}</option>)}
      </select>
    </label>
  );
}

/** Phone number with country code. `onChange` receives international digits, e.g. "2348141894696". */
export function PhoneInput({ onChange, placeholder = "Phone number", required = true }: { onChange: (intl: string) => void; placeholder?: string; required?: boolean }) {
  const { geo } = useCurrency();
  const [iso, setIso] = useState(() => detectCountry().iso);
  const [touched, setTouched] = useState(false);
  const [local, setLocal] = useState("");
  useEffect(() => { if (geo && !touched) setIso(geo); }, [geo, touched]);
  const country = COUNTRIES.find((c) => c.iso === iso) || COUNTRIES[0];
  useEffect(() => { onChange(local.trim() ? toInternational(country.dial, local) : ""); }, [iso, local]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="flex w-full min-w-0 gap-2">
      <select aria-label="Country code" value={iso} onChange={(e) => { setTouched(true); setIso(e.target.value); }} className="w-[112px] flex-none rounded-2xl border border-border bg-card px-2.5 py-3.5 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/10">
        {COUNTRIES.map((c) => <option key={c.iso} value={c.iso}>{c.flag} +{c.dial}</option>)}
      </select>
      <input required={required} type="tel" inputMode="tel" autoComplete="tel-national" value={local} onChange={(e) => setLocal(e.target.value)} className={`${inputClass} min-w-0 flex-1`} placeholder={placeholder} />
    </div>
  );
}

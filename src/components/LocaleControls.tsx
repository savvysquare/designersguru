import { useEffect, useState } from "react";
import { COUNTRIES, CURRENCIES, detectCountry, toInternational, useCurrency } from "@/lib/locale";
import { inputClass } from "@/components/card/CardUI";

/** Small currency picker for page headers. Prices are charged in naira; others are live estimates. */
export function CurrencySwitcher({ className = "" }: { className?: string }) {
  const { currency, setCurrency } = useCurrency();
  return (
    <select aria-label="Currency" value={currency} onChange={(e) => setCurrency(e.target.value)}
      className={`rounded-full border border-border bg-card px-3 py-2 text-xs font-bold outline-none ${className}`}>
      {CURRENCIES.map((c) => <option key={c} value={c}>{c === "NGN" ? "₦ NGN" : c}</option>)}
    </select>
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
    <div className="flex gap-2">
      <select aria-label="Country code" value={iso} onChange={(e) => { setTouched(true); setIso(e.target.value); }} className={`${inputClass} w-[118px] shrink-0 px-3`}>
        {COUNTRIES.map((c) => <option key={c.iso} value={c.iso}>{c.flag} +{c.dial}</option>)}
      </select>
      <input required={required} type="tel" inputMode="tel" autoComplete="tel-national" value={local} onChange={(e) => setLocal(e.target.value)} className={inputClass} placeholder={placeholder} />
    </div>
  );
}

import { useEffect, useMemo, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Loader2, MapPin } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { inputClass } from "@/components/card/CardUI";
import { money, useCurrency } from "@/lib/locale";
import {
  ACTION_LABEL, NIGERIA_STATES, PLATFORM_LABEL, SCOPE_LABEL, boostPublic, platformMultiplier, priceCampaign, scopeMultiplier,
  type BoostAction, type BoostSettings, type Platform, type PricingRow, type Scope,
} from "@/lib/boost";

const db = supabase as unknown as SupabaseClient;

export type CalculatorValue = {
  targets: Partial<Record<BoostAction, number>>;
  scope: Scope; state: string; city: string;
  quote: ReturnType<typeof priceCampaign>;
};

export function usePricing() {
  const [pricing, setPricing] = useState<PricingRow[] | null>(null);
  const [settings, setSettings] = useState<BoostSettings | null>(null);
  const [error, setError] = useState("");
  const load = async () => {
    const [p, s] = await Promise.all([
      db.from("boost_pricing").select("*").order("sort"),
      db.from("boost_settings").select("*").eq("id", true).maybeSingle(),
    ]);
    if (p.error || s.error) setError((p.error || s.error)!.message);
    setPricing((p.data || []) as PricingRow[]);
    setSettings(s.data as BoostSettings);
  };
  useEffect(() => { load(); }, []);
  return { pricing, settings, error, reload: load };
}

/** Live price calculator shared by the client page and the admin campaign builder. */
type Capacity = { eligible: number; building: boolean; perAction: Record<string, { max: number; perDay: number }> };

/** Promoters available in an area, per action. Returns null until known (or if the service is unreachable). */
function useCapacity(scope: Scope, state: string, city: string) {
  const [cap, setCap] = useState<Capacity | null>(null);
  useEffect(() => {
    if (scope === "city" && city.trim().length < 2) { setCap(null); return; }
    let live = true;
    const t = setTimeout(() => {
      boostPublic<Capacity>("capacity", { scope, state, city }).then((c) => { if (live && c?.perAction) setCap(c); }).catch(() => { if (live) setCap(null); });
    }, 350);
    return () => { live = false; clearTimeout(t); };
  }, [scope, state, city]);
  return cap;
}

const fmtTime = (days: number) => days <= 0 ? "—" : days < 1 ? `~${Math.max(1, Math.ceil(days * 24))}h` : `~${Math.ceil(days)} day${Math.ceil(days) > 1 ? "s" : ""}`;

const PLATFORMS: Platform[] = ["instagram", "tiktok", "facebook", "x", "youtube", "other"];

export function BoostCalculator({ onChange, showSplit = false, initial, enforceCapacity = true, platform, onPlatform }: {
  onChange?: (v: CalculatorValue) => void; showSplit?: boolean; initial?: Partial<Record<BoostAction, number>>; enforceCapacity?: boolean;
  /** The platform being priced. Pass onPlatform to show the platform picker inside the calculator. */
  platform?: Platform; onPlatform?: (p: Platform) => void;
}) {
  const { pricing, settings, error } = usePricing();
  const { isNaira } = useCurrency();
  const [targets, setTargets] = useState<Partial<Record<BoostAction, number>>>(initial || { like: 200, comment: 30, share: 20 });
  const [scope, setScope] = useState<Scope>("general");
  const [state, setState] = useState("Osun");
  const [city, setCity] = useState("");

  const cap = useCapacity(scope, state, city);
  // Keep orders within what real promoters in the area can deliver.
  useEffect(() => {
    if (!cap || !enforceCapacity) return;
    setTargets((t) => {
      const next = { ...t }; let changed = false;
      for (const a of Object.keys(next) as BoostAction[]) { const max = cap.perAction[a]?.max; if (max !== undefined && (next[a] || 0) > max) { next[a] = max; changed = true; } }
      return changed ? next : t;
    });
  }, [cap, enforceCapacity]);
  const quote = useMemo(() => (pricing && settings ? priceCampaign(targets, scope, pricing, settings, platform) : null), [targets, scope, pricing, settings, platform]);
  useEffect(() => { if (quote) onChange?.({ targets, scope, state, city, quote }); }, [quote, state, city]); // eslint-disable-line react-hooks/exhaustive-deps

  if (error) return <p className="rounded-2xl bg-destructive/10 p-4 text-sm text-destructive">Pricing couldn't load: {error}</p>;
  if (!pricing || !settings || !quote) return <div className="flex justify-center py-10"><Loader2 className="h-5 w-5 animate-spin text-primary" /></div>;
  const mult = scopeMultiplier(scope, settings) * platformMultiplier(platform, settings);

  return (
    <div className="space-y-5">
      {onPlatform && <div>
        <p className="mb-2 text-xs font-bold">Which platform?</p>
        <div className="grid grid-cols-3 gap-2">{PLATFORMS.map((p) => { const m = platformMultiplier(p, settings); return (
          <button type="button" key={p} onClick={() => onPlatform(p)} className={`rounded-2xl border px-2 py-2.5 text-center text-xs font-bold ${platform === p ? "border-primary bg-pastel-orange text-foreground" : "border-border bg-card text-muted-foreground"}`}>
            {PLATFORM_LABEL[p].replace(" (Twitter)", "")}
            {m !== 1 && <span className="mt-0.5 block font-mono text-[10px] font-semibold text-primary">×{m}</span>}
          </button>); })}</div>
      </div>}
      <div>
        <p className="mb-2 flex items-center gap-2 text-xs font-bold"><MapPin className="h-4 w-4 text-primary" /> Who should engage?</p>
        <div className="grid grid-cols-3 gap-2">
          {(["general", "state", "city"] as Scope[]).map((s) => (
            <button type="button" key={s} onClick={() => setScope(s)} className={`rounded-2xl border px-2 py-3 text-center text-xs font-bold ${scope === s ? "border-primary bg-pastel-orange text-foreground" : "border-border bg-card text-muted-foreground"}`}>
              {SCOPE_LABEL[s]}
              <span className="mt-1 block font-mono text-[10px] font-semibold text-primary">{s === "general" ? "Standard price" : `×${scopeMultiplier(s, settings)}`}</span>
            </button>
          ))}
        </div>
        {scope !== "general" && (
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <select value={state} onChange={(e) => setState(e.target.value)} className={inputClass}>{NIGERIA_STATES.map((s) => <option key={s}>{s}</option>)}</select>
            {scope === "city" && <input value={city} onChange={(e) => setCity(e.target.value)} className={inputClass} placeholder="City / town, e.g. Osogbo" />}
          </div>
        )}
      </div>

      <div className="overflow-hidden rounded-[22px] border border-border bg-card">
        {pricing.filter((p) => p.active).map((p) => {
          const each = Math.round(p.client_price * mult);
          const qty = targets[p.action] || 0;
          const c = cap?.perAction[p.action];
          const over = !!c && qty > c.max;
          return (
            <div key={p.action} className="flex items-center justify-between gap-3 border-b border-border p-4 last:border-0">
              <div className="min-w-0">
                <p className="text-sm font-bold">{p.label}</p>
                <p className="font-mono text-xs text-muted-foreground">{money(each)} each</p>
                {c && <p className={`mt-0.5 text-[11px] ${over ? "font-bold text-destructive" : "text-muted-foreground"}`}>Up to {c.max.toLocaleString()} available{qty > 0 && !over ? ` · ${fmtTime(qty / c.perDay)}` : ""}{over ? " — above what real promoters here can deliver" : ""}</p>}
              </div>
              <input type="number" min={0} step={10} inputMode="numeric" value={qty || ""} placeholder="0" max={enforceCapacity && c ? c.max : undefined}
                onChange={(e) => { const v = Math.max(0, Math.min(100000, Number(e.target.value) || 0)); setTargets((t) => ({ ...t, [p.action]: enforceCapacity && c ? Math.min(v, c.max) : v })); }}
                className={`w-24 shrink-0 rounded-xl border bg-background px-3 py-2 text-right font-mono text-sm outline-none focus:border-primary ${over ? "border-destructive" : "border-border"}`} aria-label={`${p.label} quantity`} />
            </div>
          );
        })}
      </div>

      {cap && <div className="flex items-start gap-2 rounded-2xl bg-secondary p-3 text-xs leading-relaxed text-secondary-foreground">
        <span className="mt-0.5 h-2 w-2 shrink-0 rounded-full bg-primary" />
        <span>{cap.building ? `We're still building our promoter network ${scope === "general" ? "nationwide" : "in this area"}, so order sizes are limited for now and delivery can take a little longer.` : `${cap.eligible.toLocaleString()} verified promoters ${scope === "general" ? "across Nigeria" : "in this area"}. Each person can engage once per post, so limits keep every action real.`}{(() => { const days = Math.max(0, ...Object.entries(targets).map(([a, n]) => (n || 0) / (cap.perAction[a]?.perDay || Infinity))); return days > 0 ? ` Estimated full delivery: ${fmtTime(days)}.` : ""; })()}</span>
      </div>}

      <div className="rounded-[22px] bg-foreground p-5 text-background">
        <div className="space-y-1.5 text-sm">
          {Object.entries(quote.actions).map(([a, v]) => <div key={a} className="flex justify-between text-background/70"><span>{v!.target.toLocaleString()} × {ACTION_LABEL[a as BoostAction]}</span><span className="font-mono">{money(v!.client * v!.target)}</span></div>)}
          {quote.managementFee > 0 && <div className="flex justify-between text-background/70"><span>Setup & management (we post the links, pick comments, verify every action)</span><span className="shrink-0 pl-3 font-mono">{money(quote.managementFee)}</span></div>}
        </div>
        <div className="mt-4 flex items-end justify-between border-t border-background/15 pt-4"><span className="text-sm font-bold">Total</span><span className="font-mono text-3xl font-semibold tracking-tight">{money(quote.total)}</span></div>
        {!isNaira && <p className="mt-1 text-right text-[11px] text-background/55">Billed in naira: {money(quote.total, { forceNaira: true })}</p>}
        {showSplit && quote.total > 0 && <div className="mt-3 grid grid-cols-2 gap-2 text-xs"><div className="rounded-xl bg-background/10 p-2.5">Promoters earn<br /><span className="font-mono text-sm font-semibold">{money(quote.promoterTotal)}</span></div><div className="rounded-xl bg-background/10 p-2.5">Guru keeps<br /><span className="font-mono text-sm font-semibold">{money(quote.guruTotal)}</span> ({Math.round((quote.guruTotal / quote.total) * 100)}%)</div></div>}
      </div>
    </div>
  );
}

import { normalisePhone, service, sha256 } from "./card.ts";
export { normalisePhone };


export async function promoterFromSession(token: string) {
  const db = service();
  const tokenHash = await sha256(token);
  const { data, error } = await db.rpc("boost_session_promoter", { p_token_hash: tokenHash });
  if (error || !data) throw new Error("Your session has expired. Sign in again.");
  return { db, promoterId: data as string, tokenHash };
}

const PROOF_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export type ProofUpload = { name: string; type: string; data: string };

export async function uploadProof(promoterId: string, proof: ProofUpload | undefined) {
  if (!proof) return null;
  if (!PROOF_TYPES.includes(proof.type as typeof PROOF_TYPES[number])) throw new Error("Screenshots must be JPG, PNG or WEBP.");
  if (proof.data.length > 7_000_000) throw new Error("Screenshot must be below 5 MB.");
  const bytes = Uint8Array.from(atob(proof.data), (c) => c.charCodeAt(0));
  const path = `${promoterId}/${crypto.randomUUID()}.${proof.type.split("/")[1]}`;
  const { error } = await service().storage.from("boost-proofs").upload(path, bytes, { contentType: proof.type });
  if (error) throw new Error("Screenshot upload failed. Please try again.");
  return path;
}

// ---- Growth rules (Guru absorbs these costs) ----
export const WELCOME_BONUS_KOBO = 10_000;      // ₦100 after the first 5 approved tasks
export const WELCOME_AFTER = 5;
export const TRUSTED_MIN_APPROVED = 20;        // auto-approve after 20 approved tasks…
export const TRUSTED_MAX_REJECT_RATE = 0.05;   // …with at most 5% rejected

type Db = ReturnType<typeof service>;

async function counts(db: Db, promoterId: string) {
  const { data } = await db.from("boost_submissions").select("status").eq("promoter_id", promoterId).in("status", ["approved", "rejected"]);
  const approved = (data || []).filter((r) => r.status === "approved").length;
  const rejected = (data || []).length - approved;
  return { approved, rejected };
}

export async function isTrusted(db: Db, promoterId: string) {
  const { approved, rejected } = await counts(db, promoterId);
  return approved >= TRUSTED_MIN_APPROVED && rejected / Math.max(1, approved + rejected) <= TRUSTED_MAX_REJECT_RATE;
}

/** Pays the one-time welcome bonus once a promoter reaches 5 approved tasks. Safe to call repeatedly. */
export async function maybeWelcomeBonus(db: Db, promoterId: string) {
  const { approved } = await counts(db, promoterId);
  if (approved < WELCOME_AFTER) return false;
  const { data: existing } = await db.from("boost_ledger").select("id").eq("promoter_id", promoterId).eq("reference", "WELCOME-BONUS").maybeSingle();
  if (existing) return false;
  const { error } = await db.from("boost_ledger").insert({ promoter_id: promoterId, type: "adjustment", amount: WELCOME_BONUS_KOBO, reference: "WELCOME-BONUS", note: "Welcome bonus from Guru Designers" });
  return !error;
}

// ---- Loyalty: regulars get preference ----
export const REGULAR_MIN_APPROVED_30D = 10;   // approved tasks in the last 30 days
export const REGULAR_MAX_REJECT_RATE = 0.10;
export const RESERVED_FOR_REGULARS = 0.30;    // share of each action's slots kept for regular promoters
export const REGULAR_CLIENT_MIN_PAID = 2;     // paid campaigns that make a client "regular"

export async function promoterStanding(db: Db, promoterId: string) {
  const since = new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString();
  const { data } = await db.from("boost_submissions").select("status").eq("promoter_id", promoterId).in("status", ["approved", "rejected"]).gte("created_at", since);
  const approved = (data || []).filter((r) => r.status === "approved").length;
  const rejected = (data || []).length - approved;
  const { data: me } = await db.from("boost_promoters").select("*").eq("id", promoterId).maybeSingle();
  const megaEligible = isMegaEligible(me);
  const regular = megaEligible || (approved >= REGULAR_MIN_APPROVED_30D && rejected / Math.max(1, approved + rejected) <= REGULAR_MAX_REJECT_RATE);
  return { regular, approved30: approved, needed: REGULAR_MIN_APPROVED_30D, megaEligible, tier: (me?.influence_tier as string) || "standard", influenceStatus: (me?.influence_status as string) || "none" };
}

/** How many slots of an action a promoter may compete for. Non-regulars can't take the reserved share. */
export const slotLimit = (target: number, regular: boolean) => regular ? target : Math.floor(target * (1 - RESERVED_FOR_REGULARS));

/** Client keys (card member id or phone) with enough paid campaigns to count as regular. */
export async function regularClientKeys(db: Db) {
  const { data } = await db.from("boost_campaigns").select("client_member_id,client_phone,payment_status").neq("payment_status", "unpaid");
  const counts = new Map<string, number>();
  for (const c of data || []) { const k = c.client_member_id || c.client_phone; if (k) counts.set(k, (counts.get(k) || 0) + 1); }
  return new Set([...counts].filter(([, n]) => n >= REGULAR_CLIENT_MIN_PAID).map(([k]) => k));
}

// ---- Capacity: how many of each action an area can honestly deliver ----
// Each promoter can do each action once per post, and not everyone takes every action.
export const PARTICIPATION: Record<string, number> = { like: 0.8, follow: 0.6, comment: 0.5, share: 0.35, mega_share: 0.6 };
const MEGA_LAUNCH_FLOOR: Record<string, number> = { general: 10, state: 4, city: 2 };
export const DAILY_ACTIVE_SHARE = 0.4;
// While an area's network is still small, allow modest orders so Guru can recruit to fill them.
export const LAUNCH_FLOOR: Record<string, number> = { general: 200, state: 80, city: 40 };

export async function areaCapacity(db: Db, scope: string, state?: string | null, city?: string | null) {
  let q = db.from("boost_promoters").select("id", { count: "exact", head: true }).eq("status", "active");
  if (scope !== "general" && state) q = q.eq("state", state);
  if (scope === "city" && city) q = q.ilike("city", city.trim());
  const { count, error } = await q;
  if (error) throw error;
  const eligible = count || 0;
  const floor = LAUNCH_FLOOR[scope] ?? 40;
  // Mega shares can only come from verified Mega/Star promoters.
  let mega = 0;
  try {
    let mq = db.from("boost_promoters").select("id", { count: "exact", head: true }).eq("status", "active").eq("influence_status", "verified").in("influence_tier", ["mega", "star"]);
    if (scope !== "general" && state) mq = mq.eq("state", state);
    if (scope === "city" && city) mq = mq.ilike("city", city.trim());
    const { count: m, error: mErr } = await mq;
    if (!mErr) mega = m || 0;
  } catch { /* influence columns not added yet */ }
  const perAction: Record<string, { max: number; perDay: number }> = {};
  for (const [action, share] of Object.entries(PARTICIPATION)) {
    if (action === "mega_share") {
      perAction[action] = { max: Math.max(Math.floor(mega * share), MEGA_LAUNCH_FLOOR[scope] ?? 2), perDay: Math.max(1, Math.round(mega * DAILY_ACTIVE_SHARE * share)) };
      continue;
    }
    const real = Math.floor(eligible * share);
    perAction[action] = { max: Math.max(real, Math.round(floor * share)), perDay: Math.max(1, Math.round(eligible * DAILY_ACTIVE_SHARE * share)) };
  }
  return { eligible, mega, perAction, building: eligible < 25 };
}

// ---- Influence tiers ----
export const isMegaEligible = (p: Record<string, unknown> | null | undefined) => !!p && p.influence_status === "verified" && (p.influence_tier === "mega" || p.influence_tier === "star");
export function tierFromFollowers(followers: Record<string, number>) {
  const top = Math.max(0, ...Object.values(followers).map((n) => Number(n) || 0));
  return top >= 100_000 ? "star" : top >= 10_000 ? "mega" : top >= 1_000 ? "rising" : "standard";
}

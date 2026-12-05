import { service, sha256 } from "./card.ts";

/** Normalises Nigerian phone numbers to 234XXXXXXXXXX so the same person can't register twice. */
export function normalisePhone(raw: string) {
  let digits = raw.replace(/\D/g, "");
  if (digits.startsWith("0") && digits.length === 11) digits = `234${digits.slice(1)}`;
  if (digits.length === 10 && !digits.startsWith("234")) digits = `234${digits}`;
  return digits;
}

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

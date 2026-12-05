import { z } from "npm:zod@3.25.76";
import bcrypt from "npm:bcryptjs@2.4.3";
import { corsHeaders, json, memberFromSession, normalisePhone, randomSessionToken, service, sha256 } from "../_shared/card.ts";
import { areaCapacity } from "../_shared/boost.ts";

const UnlockSchema = z.object({ code: z.string().trim().min(4).max(30).optional(), phone: z.string().trim().min(7).max(25).optional(), pin: z.string().regex(/^\d{4,6}$/) }).refine((v) => v.code || v.phone);
const SessionSchema = z.object({ session: z.string().min(20).max(200) });
const FundSchema = SessionSchema.extend({
  amountKobo: z.number().int().min(10000).max(100000000000),
  transferReference: z.string().trim().min(3).max(120),
  proof: z.object({ name: z.string().max(160), type: z.enum(["image/jpeg", "image/png", "image/webp", "application/pdf"]), data: z.string().max(7000000) }).optional(),
});
const PurchaseSchema = SessionSchema.extend({
  items: z.array(z.object({ productId: z.string().uuid(), quantity: z.number().int().min(1).max(20) })).min(1).max(20),
  notes: z.string().trim().max(1000).optional(),
});
const ChangePinSchema = SessionSchema.extend({ currentPin: z.string().regex(/^\d{4,6}$/), newPin: z.string().regex(/^\d{4,6}$/) });
const BoostSchema = SessionSchema.extend({
  title: z.string().trim().max(120).optional(),
  platform: z.enum(["facebook", "instagram", "tiktok", "x", "youtube", "other"]),
  postUrl: z.string().trim().url().max(500),
  scope: z.enum(["general", "state", "city"]),
  state: z.string().trim().max(40).optional(),
  city: z.string().trim().max(60).optional(),
  targets: z.record(z.enum(["like", "follow", "comment", "share", "mega_share"]), z.number().int().min(0).max(100000)),
  notes: z.string().trim().max(500).optional(),
});
const CounterSchema = SessionSchema.extend({ amountKobo: z.number().int().min(100).max(100000000000), note: z.string().trim().max(300).optional() });

async function unlock(body: unknown) {
  const parsed = UnlockSchema.safeParse(body);
  if (!parsed.success) return json({ error: "Enter your phone number (or card code) and your 4–6 digit PIN." }, 400);
  const { code, phone, pin } = parsed.data;
  const db = service();
  type Row = { id: string; pin_hash: string; status: string; failed_pin_attempts: number; pin_locked_until: string | null; card_code: string | null };
  let member: Row | null = null;
  if (code) {
    const cleanCode = code.toUpperCase().replace(/\s+/g, "");
    const { data, error } = await db.from("card_members").select("id, pin_hash, status, failed_pin_attempts, pin_locked_until, card_code").eq("card_code", cleanCode).maybeSingle();
    if (error) return json({ error: `We couldn't check this card right now (${error.message}). Please try again.` }, 500);
    if (!data) return json({ error: `No card found with code ${cleanCode}. Check the code on your card.` }, 404);
    member = data as Row;
  } else {
    const intl = normalisePhone(phone!);
    const { data, error } = await db.from("card_members").select("id, pin_hash, status, failed_pin_attempts, pin_locked_until, card_code").eq("phone", intl).neq("status", "rejected").order("created_at", { ascending: false });
    if (error) return json({ error: `We couldn't check this card right now (${error.message}). Please try again.` }, 500);
    const rows = (data || []) as Row[];
    if (!rows.length) return json({ error: "No Guru Card is registered to this phone number. Check the country code, or apply for a card." }, 404);
    // If one phone holds several cards, unlock the one whose PIN matches.
    const active = rows.filter((r) => r.status === "active");
    if (!active.length) member = rows[0];
    else {
      for (const r of active) { if (await bcrypt.compare(pin, r.pin_hash)) { member = r; break; } }
      member ||= active[0];
    }
  }
  if (member.status !== "active") return json({ error: member.status === "frozen" ? "This card is frozen. Contact Guru Designers." : "This card is not active yet." }, 403);
  if (member.pin_locked_until && new Date(member.pin_locked_until) > new Date()) {
    return json({ error: "Too many incorrect attempts. Try again in 15 minutes.", lockedUntil: member.pin_locked_until }, 429);
  }
  const valid = await bcrypt.compare(pin, member.pin_hash);
  if (!valid) {
    const attempts = member.failed_pin_attempts + 1;
    const locked = attempts >= 5;
    await db.from("card_members").update({
      failed_pin_attempts: locked ? 0 : attempts,
      pin_locked_until: locked ? new Date(Date.now() + 15 * 60 * 1000).toISOString() : null,
    }).eq("id", member.id);
    return json({ error: locked ? "Too many incorrect attempts. Your card is locked for 15 minutes." : `Incorrect PIN. ${5 - attempts} attempts remaining.`, attemptsLeft: Math.max(0, 5 - attempts) }, locked ? 429 : 401);
  }
  await db.from("card_members").update({ failed_pin_attempts: 0, pin_locked_until: null }).eq("id", member.id);
  const session = randomSessionToken();
  const { error } = await db.from("card_sessions").insert({ member_id: member.id, token_hash: await sha256(session), expires_at: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString() });
  if (error) throw error;
  return json({ session, expiresIn: 7200, code: member.card_code });
}

async function dashboard(body: unknown) {
  const parsed = SessionSchema.safeParse(body);
  if (!parsed.success) return json({ error: "A valid card session is required." }, 400);
  const { db, memberId } = await memberFromSession(parsed.data.session);
  const [member, ledger, orders, topups, settings, products] = await Promise.all([
    db.from("card_members").select("id,business_name,contact_name,phone,email,card_code,tier,status,total_topups,created_at").eq("id", memberId).single(),
    db.from("card_ledger").select("id,type,amount,reference,note,created_at").eq("member_id", memberId).order("created_at", { ascending: false }),
    db.from("card_orders").select("id,quantity,regular_total,member_total,discount_amount,status,notes,created_at,product:card_products(name,category)").eq("member_id", memberId).order("created_at", { ascending: false }),
    db.from("topup_requests").select("id,amount,transfer_reference,status,created_at,reviewed_at").eq("member_id", memberId).order("created_at", { ascending: false }),
    db.from("card_settings").select("bank_name,account_name,account_number,bronze_discount,silver_discount,gold_discount,silver_threshold,gold_threshold").eq("id", true).single(),
    db.from("card_products").select("id,name,description,category,regular_price,image_url,active").eq("active", true).order("created_at", { ascending: true }),
    ]);
  const { data: boostCampaigns } = await db.from("boost_campaigns").select("id,title,platform,status,client_total,created_at").eq("client_member_id", memberId).order("created_at", { ascending: false }).limit(50);
  if (member.error) throw member.error;
  const balance = (ledger.data || []).reduce((sum, row) => sum + Number(row.amount), 0);
  return json({ member: member.data, balance, ledger: ledger.data || [], orders: orders.data || [], topups: topups.data || [], settings: settings.data, products: products.data || [], boostCampaigns: boostCampaigns || [] });
}

async function fund(body: unknown) {
  const parsed = FundSchema.safeParse(body);
  if (!parsed.success) return json({ error: "Enter a valid amount and transfer reference. Proof files must be below 5 MB." }, 400);
  const input = parsed.data;
  const { db, memberId } = await memberFromSession(input.session);
  let proofPath: string | null = null;
  if (input.proof) {
    const bytes = Uint8Array.from(atob(input.proof.data), (char) => char.charCodeAt(0));
    const extension = input.proof.type === "application/pdf" ? "pdf" : input.proof.type.split("/")[1];
    proofPath = `${memberId}/${crypto.randomUUID()}.${extension}`;
    const { error } = await db.storage.from("card-proofs").upload(proofPath, bytes, { contentType: input.proof.type });
    if (error) throw new Error("The proof upload failed. Please try again.");
  }
  const { data, error } = await db.from("topup_requests").insert({ member_id: memberId, amount: input.amountKobo, transfer_reference: input.transferReference, proof_url: proofPath }).select("id,status").single();
  if (error) {
    if (proofPath) await db.storage.from("card-proofs").remove([proofPath]);
    throw error;
  }
  return json({ request: data, message: "Top-up submitted. It will appear after approval." }, 201);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const { action, ...body } = await req.json();
    if (action === "unlock") return await unlock(body);
    if (action === "dashboard") return await dashboard(body);
    if (action === "fund") return await fund(body);
    if (action === "purchase") {
      const parsed = PurchaseSchema.safeParse(body);
      if (!parsed.success) return json({ error: "Your cart is invalid." }, 400);
      const { tokenHash } = await memberFromSession(parsed.data.session);
      const { data, error } = await service().rpc("card_purchase", { p_token_hash: tokenHash, p_items: parsed.data.items, p_notes: parsed.data.notes || null });
      if (error) return json({ error: error.message.includes("Insufficient") ? "Insufficient card balance. Fund your card to continue." : "Purchase failed. Please refresh and try again." }, 400);
      return json(data, 201);
    }
    if (action === "change-pin") {
      const parsed = ChangePinSchema.safeParse(body);
      if (!parsed.success) return json({ error: "PINs must be 4–6 digits." }, 400);
      const { db, memberId, tokenHash } = await memberFromSession(parsed.data.session);
      const { data: member } = await db.from("card_members").select("pin_hash").eq("id", memberId).single();
      if (!member || !(await bcrypt.compare(parsed.data.currentPin, member.pin_hash))) return json({ error: "Your current PIN is incorrect." }, 401);
      if (parsed.data.currentPin === parsed.data.newPin) return json({ error: "Choose a PIN different from your current one." }, 400);
      const { error } = await db.from("card_members").update({ pin_hash: await bcrypt.hash(parsed.data.newPin, 10) }).eq("id", memberId);
      if (error) throw error;
      await db.from("card_sessions").delete().eq("member_id", memberId).neq("token_hash", tokenHash);
      return json({ success: true });
    }
    if (action === "buy-boost") {
      const parsed = BoostSchema.safeParse(body);
      if (!parsed.success) return json({ error: "Check your post link and quantities." }, 400);
      const i = parsed.data;
      const { tokenHash } = await memberFromSession(i.session);
      const cap = await areaCapacity(service(), i.scope, i.state, i.city);
      for (const [a, n] of Object.entries(i.targets)) {
        const max = cap.perAction[a]?.max ?? 0;
        if (n > max) return json({ error: `Only about ${max.toLocaleString()} ${a}s are available from real promoters in that area right now. Lower the number or widen the area.` }, 400);
      }
      const { data, error } = await service().rpc("card_buy_boost", {
        p_token_hash: tokenHash, p_title: i.title || "", p_platform: i.platform, p_post_url: i.postUrl, p_scope: i.scope,
        p_state: i.state || null, p_city: i.city || null, p_targets: i.targets, p_notes: i.notes || null,
      });
      if (error) return json({ error: error.message.includes("Insufficient") ? "Your card balance is too low for this campaign. Top up or reduce the numbers." : error.message }, 400);
      return json(data, 201);
    }
    if (action === "counter-charge") {
      const parsed = CounterSchema.safeParse(body);
      if (!parsed.success) return json({ error: "Enter a valid charge amount." }, 400);
      const { tokenHash } = await memberFromSession(parsed.data.session);
      const { data, error } = await service().rpc("card_counter_charge", { p_token_hash: tokenHash, p_amount: parsed.data.amountKobo, p_note: parsed.data.note || "Counter purchase" });
      if (error) return json({ error: error.message }, 400);
      return json({ balance: data });
    }
    return json({ error: "Unknown action" }, 400);
  } catch (error) {
    console.error("card-member", error instanceof Error ? error.message : "unknown");
    return json({ error: error instanceof Error ? error.message : "Something went wrong. Please try again." }, 400);
  }
});

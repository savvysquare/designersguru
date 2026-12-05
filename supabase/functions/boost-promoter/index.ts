import { z } from "npm:zod@3.25.76";
import bcrypt from "npm:bcryptjs@2.4.3";
import { corsHeaders, json, randomCardCode, randomSessionToken, service, sha256 } from "../_shared/card.ts";
import { isTrusted, maybeWelcomeBonus, normalisePhone, promoterFromSession, promoterStanding, regularClientKeys, slotLimit, tierFromFollowers, uploadProof } from "../_shared/boost.ts";

const Pin = z.string().regex(/^\d{4,6}$/);
const Handle = z.string().trim().max(80).optional().nullable();
const JoinSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(7).max(20),
  email: z.string().trim().email().max(255).optional().or(z.literal("")),
  state: z.string().trim().min(2).max(40),
  city: z.string().trim().min(2).max(60),
  facebook: Handle, instagram: Handle, tiktok: Handle, xHandle: Handle,
  pin: Pin,
});
const LoginSchema = z.object({ phone: z.string().trim().min(7).max(20), pin: Pin });
const SessionSchema = z.object({ session: z.string().min(20).max(200) });
const ProofSchema = z.object({ name: z.string().max(160), type: z.string().max(40), data: z.string().max(7_100_000) }).optional();
const SubmitSchema = SessionSchema.extend({
  campaignId: z.string().uuid(),
  action: z.enum(["like", "follow", "comment", "share", "mega_share"]),
  handle: z.string().trim().min(2).max(80),
  comment: z.string().trim().max(500).optional(),
  proof: ProofSchema,
});
const ProfileSchema = SessionSchema.extend({
  city: z.string().trim().min(2).max(60).optional(),
  state: z.string().trim().min(2).max(40).optional(),
  facebook: Handle, instagram: Handle, tiktok: Handle, xHandle: Handle, youtube: Handle,
  bankName: z.string().trim().min(2).max(80).optional(),
  accountNumber: z.string().trim().regex(/^\d{10}$/, "Account number must be 10 digits").optional(),
  accountName: z.string().trim().min(2).max(120).optional(),
});
const WithdrawSchema = SessionSchema.extend({ amountKobo: z.number().int().min(1).max(100_000_000_000) });

const PROMOTER_COLUMNS = "id,full_name,phone,email,state,city,facebook,instagram,tiktok,x_handle,bank_name,account_number,account_name,status,created_at";

async function startSession(promoterId: string) {
  const token = randomSessionToken();
  const { error } = await service().from("boost_sessions").insert({ promoter_id: promoterId, token_hash: await sha256(token), expires_at: new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString() });
  if (error) throw error;
  return token;
}

async function join(body: unknown) {
  const parsed = JoinSchema.safeParse(body);
  if (!parsed.success) return json({ error: "Check your details. Your PIN must be 4–6 digits and you need a state and city." }, 400);
  const i = parsed.data;
  if (![i.facebook, i.instagram, i.tiktok, i.xHandle].some((h) => h && h.trim())) return json({ error: "Add at least one social media account." }, 400);
  const phone = normalisePhone(i.phone);
  const { data, error } = await service().from("boost_promoters").insert({
    full_name: i.fullName, phone, email: i.email ? i.email.toLowerCase() : null, state: i.state, city: i.city,
    facebook: i.facebook || null, instagram: i.instagram || null, tiktok: i.tiktok || null, x_handle: i.xHandle || null,
    pin_hash: await bcrypt.hash(i.pin, 10),
  }).select("id").single();
  if (error) {
    if (error.code === "23505") return json({ error: "This phone number is already registered. Sign in instead." }, 409);
    throw error;
  }
  return json({ session: await startSession(data.id) }, 201);
}

async function login(body: unknown) {
  const parsed = LoginSchema.safeParse(body);
  if (!parsed.success) return json({ error: "Enter your phone number and 4–6 digit PIN." }, 400);
  const db = service();
  const { data: p, error } = await db.from("boost_promoters").select("id,pin_hash,status,failed_pin_attempts,pin_locked_until").eq("phone", normalisePhone(parsed.data.phone)).maybeSingle();
  if (error) throw error;
  if (!p) return json({ error: "No promoter account with this phone number. Join first." }, 404);
  if (p.status !== "active") return json({ error: "This account is suspended. Contact Guru Designers." }, 403);
  if (p.pin_locked_until && new Date(p.pin_locked_until) > new Date()) return json({ error: "Too many wrong PINs. Try again in 15 minutes." }, 429);
  if (!(await bcrypt.compare(parsed.data.pin, p.pin_hash))) {
    const attempts = p.failed_pin_attempts + 1; const locked = attempts >= 5;
    await db.from("boost_promoters").update({ failed_pin_attempts: locked ? 0 : attempts, pin_locked_until: locked ? new Date(Date.now() + 15 * 60000).toISOString() : null }).eq("id", p.id);
    return json({ error: locked ? "Too many wrong PINs. Locked for 15 minutes." : `Incorrect PIN. ${5 - attempts} attempts left.` }, 401);
  }
  await db.from("boost_promoters").update({ failed_pin_attempts: 0, pin_locked_until: null }).eq("id", p.id);
  return json({ session: await startSession(p.id) });
}

async function dashboard(body: unknown) {
  const parsed = SessionSchema.safeParse(body);
  if (!parsed.success) return json({ error: "Your session has expired. Sign in again." }, 401);
  const { db, promoterId } = await promoterFromSession(parsed.data.session);
  const [promoter, ledger, subs, withdrawals, campaigns, settings] = await Promise.all([
    db.from("boost_promoters").select("*").eq("id", promoterId).single(),
    db.from("boost_ledger").select("id,type,amount,reference,note,created_at").eq("promoter_id", promoterId).order("created_at", { ascending: false }).limit(200),
    db.from("boost_submissions").select("id,campaign_id,promoter_id,action,handle_used,comment_text,proof_path,payout,status,review_note,created_at,campaign:boost_campaigns(title)").eq("promoter_id", promoterId).order("created_at", { ascending: false }).limit(200),
    db.from("boost_withdrawals").select("*").eq("promoter_id", promoterId).order("created_at", { ascending: false }).limit(50),
    db.from("boost_campaigns").select("id,title,platform,post_url,instructions,suggested_comments,scope,target_state,target_city,actions,ends_at,client_member_id,client_phone,created_at").eq("status", "active").order("created_at", { ascending: false }).limit(100),
    db.from("boost_settings").select("state_multiplier,city_multiplier,management_fee,transfer_fee,daily_task_cap,card_transfer_bonus").eq("id", true).single(),
  ]);
  for (const r of [promoter, ledger, subs, withdrawals, campaigns, settings]) if (r.error) throw r.error;
  const { pin_hash: _ph, failed_pin_attempts: _fa, pin_locked_until: _pl, ...me } = promoter.data as Record<string, any>;
  const eligible = (campaigns.data || []).filter((c) => {
    if (c.ends_at && new Date(c.ends_at) < new Date()) return false;
    if (c.scope === "general") return true;
    if (c.target_state !== me.state) return false;
    return c.scope === "state" || (c.target_city || "").trim().toLowerCase() === me.city.trim().toLowerCase();
  });
  // Count used slots per campaign/action in one query.
  const ids = eligible.map((c) => c.id);
  const used: Record<string, number> = {};
  if (ids.length) {
    const { data: counts, error } = await db.from("boost_submissions").select("campaign_id,action").in("campaign_id", ids).in("status", ["pending", "approved"]);
    if (error) throw error;
    for (const row of counts || []) used[`${row.campaign_id}:${row.action}`] = (used[`${row.campaign_id}:${row.action}`] || 0) + 1;
  }
  const mine = new Map((subs.data || []).map((s) => [`${s.campaign_id}:${s.action}`, s.status]));
  const standing = await promoterStanding(db, promoterId);
  const regularClients = await regularClientKeys(db);
  const tasks = eligible.map((c) => ({
    priority: regularClients.has(c.client_member_id || "") || regularClients.has(c.client_phone || ""),
    id: c.id, title: c.title, platform: c.platform, post_url: c.post_url, instructions: c.instructions, suggested_comments: c.suggested_comments || [],
    scope: c.scope, target_state: c.target_state, target_city: c.target_city, ends_at: c.ends_at,
    slots: Object.entries(c.actions as Record<string, { target: number; pay: number }>).filter(([action]) => action !== "mega_share" || standing.megaEligible).map(([action, a]) => ({
      action, pay: a.pay, remaining: Math.max(0, slotLimit(a.target, standing.regular) - (used[`${c.id}:${action}`] || 0)),
      reservedLeft: Math.max(0, a.target - Math.max(used[`${c.id}:${action}`] || 0, slotLimit(a.target, false))),
      done: mine.has(`${c.id}:${action}`), status: mine.get(`${c.id}:${action}`),
    })),
  })).filter((t) => t.slots.some((s) => s.remaining > 0 || s.done || s.reservedLeft > 0))
    .sort((a, b) => Number(b.priority) - Number(a.priority));
  const balance = (ledger.data || []).reduce((sum, r) => sum + Number(r.amount), 0);
  const pending = (subs.data || []).filter((s) => s.status === "pending").reduce((sum, s) => sum + Number(s.payout), 0);
  const lifetime = (ledger.data || []).filter((r) => r.type === "earning").reduce((sum, r) => sum + Number(r.amount), 0);
  const { data: card } = await db.from("card_members").select("id,card_code,tier,status").eq("phone", me.phone).eq("status", "active").order("created_at", { ascending: true }).limit(1).maybeSingle();
  return json({
    promoter: me, balance, pending, lifetime, tasks, settings: settings.data, card: card || null, standing, ledger: ledger.data, withdrawals: withdrawals.data,
    submissions: (subs.data || []).map(({ campaign, ...s }) => ({ ...s, campaign_title: (campaign as { title?: string } | null)?.title || "Task" })),
  });
}

async function submit(body: unknown) {
  const parsed = SubmitSchema.safeParse(body);
  if (!parsed.success) return json({ error: "Add the account you used and a screenshot." }, 400);
  const i = parsed.data;
  const { db, promoterId, tokenHash } = await promoterFromSession(i.session);
  if (!i.proof) return json({ error: "Upload a screenshot showing you completed the action." }, 400);
  // Verification: tasks on Instagram, Facebook, TikTok and X must come from the account the promoter registered.
  const { data: camp0 } = await db.from("boost_campaigns").select("platform").eq("id", i.campaignId).maybeSingle();
  const column: Record<string, string> = { instagram: "instagram", facebook: "facebook", tiktok: "tiktok", x: "x_handle" };
  if (camp0 && column[camp0.platform]) {
    const { data: me } = await db.from("boost_promoters").select(column[camp0.platform]).eq("id", promoterId).single();
    const registered = String((me as Record<string, string | null> | null)?.[column[camp0.platform]] || "").trim().replace(/^@+/, "");
    if (!registered) return json({ error: "Add this platform's account to your profile first. Tasks must come from your registered account." }, 400);
    i.handle = registered;
  }
  // Reserved slots: only regular promoters can take the last share of each action.
  const standing = await promoterStanding(db, promoterId);
  if (!standing.regular) {
    const { data: camp } = await db.from("boost_campaigns").select("actions").eq("id", i.campaignId).maybeSingle();
    const target = Number((camp?.actions as Record<string, { target: number }> | undefined)?.[i.action]?.target || 0);
    const { count } = await db.from("boost_submissions").select("id", { count: "exact", head: true }).eq("campaign_id", i.campaignId).eq("action", i.action).in("status", ["pending", "approved"]);
    if (target && (count || 0) >= slotLimit(target, false)) return json({ error: `The remaining slots are reserved for Regular promoters. Get ${standing.needed - standing.approved30} more approved tasks this month to unlock them.` }, 400);
  }
  const proofPath = await uploadProof(promoterId, i.proof);
  const { data, error } = await db.rpc("boost_submit", { p_token_hash: tokenHash, p_campaign_id: i.campaignId, p_action: i.action, p_handle: i.handle, p_comment: i.comment || null, p_proof_path: proofPath });
  if (error) {
    if (proofPath) await db.storage.from("boost-proofs").remove([proofPath]);
    return json({ error: error.message }, 400);
  }
  // Trusted promoters are paid instantly; Guru spot-checks afterwards.
  if (await isTrusted(db, promoterId)) {
    const { error: approveError } = await db.rpc("boost_review_submission", { p_id: data, p_approve: true, p_admin_id: null, p_note: "Auto-approved (trusted promoter)" });
    if (!approveError) {
      await maybeWelcomeBonus(db, promoterId);
      return json({ id: data, message: "Approved instantly — money added to your wallet." }, 201);
    }
  }
  return json({ id: data, message: "Submitted. You'll be paid once it's checked." }, 201);
}

async function updateProfile(body: unknown) {
  const parsed = ProfileSchema.safeParse(body);
  if (!parsed.success) return json({ error: parsed.error.issues[0]?.message || "Check your details." }, 400);
  const { session, bankName, accountNumber, accountName, xHandle, ...rest } = parsed.data;
  const { db, promoterId } = await promoterFromSession(session);
  const update: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(rest)) if (v !== undefined) update[k] = v || null;
  if (xHandle !== undefined) update.x_handle = xHandle || null;
  if (bankName) update.bank_name = bankName;
  if (accountNumber) update.account_number = accountNumber;
  if (accountName) update.account_name = accountName;
  const { error } = await db.from("boost_promoters").update(update).eq("id", promoterId);
  if (error) throw error;
  return json({ success: true });
}

const MoveSchema = SessionSchema.extend({ amountKobo: z.number().int().min(1).max(100_000_000_000) });

/** Moves earnings to the promoter's Guru Card. Creates a free card (same phone and PIN) if they don't have one. */
async function moveToCard(body: unknown) {
  const parsed = MoveSchema.safeParse(body);
  if (!parsed.success) return json({ error: "Enter a valid amount." }, 400);
  const { db, promoterId, tokenHash } = await promoterFromSession(parsed.data.session);
  const { data: p, error: pErr } = await db.from("boost_promoters").select("full_name,phone,email,pin_hash").eq("id", promoterId).single();
  if (pErr) throw pErr;
  let { data: card } = await db.from("card_members").select("id,card_code").eq("phone", p.phone).eq("status", "active").order("created_at", { ascending: true }).limit(1).maybeSingle();
  let created = false;
  if (!card) {
    for (let attempt = 0; attempt < 5 && !card; attempt++) {
      const { data, error } = await db.from("card_members").insert({
        business_name: p.full_name, contact_name: p.full_name, phone: p.phone, email: p.email || `${p.phone}@earn.designers.guru`,
        pin_hash: p.pin_hash, status: "active", card_code: randomCardCode(),
      }).select("id,card_code").single();
      if (!error) { card = data; created = true; }
      else if (error.code !== "23505") throw error;
    }
    if (!card) throw new Error("Could not create your Guru Card. Please try again.");
  }
  const { data, error } = await db.rpc("boost_move_to_card", { p_token_hash: tokenHash, p_amount: parsed.data.amountKobo, p_member_id: card.id });
  if (error) return json({ error: error.message }, 400);
  return json({ ...data, created, card_code: card.card_code }, 201);
}

const InfluenceSchema = SessionSchema.extend({
  followers: z.record(z.enum(["instagram", "facebook", "tiktok", "x", "youtube"]), z.number().int().min(0).max(500_000_000)),
  proofs: z.array(z.object({ name: z.string().max(160), type: z.string().max(40), data: z.string().max(7_100_000) })).min(1).max(3),
});

/** Promoter declares follower counts with profile screenshots; Guru verifies and sets the tier. */
async function requestInfluence(body: unknown) {
  const parsed = InfluenceSchema.safeParse(body);
  if (!parsed.success) return json({ error: "Add your follower numbers and at least one profile screenshot." }, 400);
  const { db, promoterId } = await promoterFromSession(parsed.data.session);
  const paths: string[] = [];
  for (const proof of parsed.data.proofs) { const path = await uploadProof(promoterId, proof); if (path) paths.push(path); }
  const suggested = tierFromFollowers(parsed.data.followers);
  const { error } = await db.from("boost_promoters").update({ followers: parsed.data.followers, influence_proofs: paths, influence_status: "pending", influence_note: `Suggested tier: ${suggested}` }).eq("id", promoterId);
  if (error) throw error;
  return json({ success: true, suggested, message: "Sent for verification. We usually check within 24 hours." }, 201);
}

async function withdraw(body: unknown) {
  const parsed = WithdrawSchema.safeParse(body);
  if (!parsed.success) return json({ error: "Enter a valid amount." }, 400);
  const { db, tokenHash } = await promoterFromSession(parsed.data.session);
  const { data, error } = await db.rpc("boost_request_withdrawal", { p_token_hash: tokenHash, p_amount: parsed.data.amountKobo });
  if (error) return json({ error: error.message }, 400);
  return json({ id: data, message: "Withdrawal requested. It will be sent to your bank shortly." }, 201);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const { action, ...body } = await req.json();
    if (action === "join") return await join(body);
    if (action === "login") return await login(body);
    if (action === "dashboard") return await dashboard(body);
    if (action === "submit") return await submit(body);
    if (action === "update-profile") return await updateProfile(body);
    if (action === "withdraw") return await withdraw(body);
    if (action === "move-to-card") return await moveToCard(body);
    if (action === "request-influence") return await requestInfluence(body);
    if (action === "logout") {
      const parsed = SessionSchema.safeParse(body);
      if (parsed.success) await service().from("boost_sessions").delete().eq("token_hash", await sha256(parsed.data.session));
      return json({ success: true });
    }
    return json({ error: "Unknown action" }, 400);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Something went wrong.";
    console.error("boost-promoter", message);
    return json({ error: message }, /session/i.test(message) ? 401 : 400);
  }
});

import { supabase } from "@/integrations/supabase/client";

export type BoostAction = "like" | "follow" | "comment" | "share" | "mega_share";
export type Scope = "general" | "state" | "city";
export type Platform = "facebook" | "instagram" | "tiktok" | "x" | "youtube" | "other";

export type PricingRow = { action: BoostAction; label: string; client_price: number; promoter_pay: number; sort: number; active: boolean };
export type BoostSettings = { state_multiplier: number; city_multiplier: number; management_fee: number; transfer_fee: number; daily_task_cap: number; card_transfer_bonus?: number; platform_multipliers?: Partial<Record<Platform, number>> };
export type CampaignActions = Partial<Record<BoostAction, { target: number; client: number; pay: number }>>;

export type Campaign = {
  id: string; client_name: string; client_phone: string | null; client_member_id: string | null; title: string; platform: Platform;
  post_url: string; instructions: string | null; suggested_comments: string[]; scope: Scope; target_state: string | null; target_city: string | null;
  actions: CampaignActions; multiplier: number; management_fee: number; client_total: number;
  payment_status: "unpaid" | "paid" | "card"; status: "draft" | "active" | "paused" | "completed"; ends_at: string | null; created_at: string;
};

export type Promoter = {
  id: string; full_name: string; phone: string; email: string | null; state: string; city: string;
  facebook: string | null; instagram: string | null; tiktok: string | null; x_handle: string | null;
  bank_name: string | null; account_number: string | null; account_name: string | null; status: "active" | "suspended"; created_at: string;
  youtube?: string | null; followers?: Partial<Record<string, number>>; influence_status?: "none" | "pending" | "verified" | "rejected";
  influence_tier?: Tier; influence_note?: string | null;
};
export type Tier = "standard" | "rising" | "mega" | "star";
export const TIER_LABEL: Record<Tier, string> = { standard: "Standard", rising: "Rising", mega: "Mega", star: "Star" };
export const TIER_RANGE: Record<Tier, string> = { standard: "under 1k followers", rising: "1k–10k followers", mega: "10k–100k followers", star: "100k+ followers" };
export function tierFromFollowers(followers: Partial<Record<string, number>>): Tier {
  const top = Math.max(0, ...Object.values(followers).map((n) => Number(n) || 0));
  return top >= 100_000 ? "star" : top >= 10_000 ? "mega" : top >= 1_000 ? "rising" : "standard";
}

export type Submission = {
  id: string; campaign_id: string; promoter_id: string; action: BoostAction; handle_used: string; comment_text: string | null;
  proof_path: string | null; payout: number; status: "pending" | "approved" | "rejected"; review_note: string | null; created_at: string;
};

export type Withdrawal = {
  id: string; promoter_id: string; amount: number; fee: number; bank_name: string; account_number: string; account_name: string;
  status: "pending" | "paid" | "rejected"; transfer_reference: string | null; created_at: string; processed_at: string | null;
};

export type LedgerRow = { id: string; type: string; amount: number; reference: string | null; note: string | null; created_at: string };

export type TaskSlot = { action: BoostAction; pay: number; remaining: number; reservedLeft?: number; done: boolean; status?: Submission["status"] };
export type Task = {
  id: string; priority?: boolean; title: string; platform: Platform; post_url: string; instructions: string | null; suggested_comments: string[];
  scope: Scope; target_state: string | null; target_city: string | null; ends_at: string | null; slots: TaskSlot[];
};

export type PromoterDashboard = {
  promoter: Promoter; balance: number; pending: number; lifetime: number; tasks: Task[];
  submissions: (Submission & { campaign_title: string })[]; ledger: LedgerRow[]; withdrawals: Withdrawal[]; settings: BoostSettings;
  card: { id: string; card_code: string | null; tier: string; status: string } | null;
  standing?: { regular: boolean; approved30: number; needed: number; megaEligible?: boolean; tier?: Tier; influenceStatus?: string };
};

/** Guru Earn WhatsApp channel. Paste the channel's invite link here (WhatsApp → Updates → your channel → Share link). */
export const WHATSAPP_CHANNEL_URL = "";
/** Used until the channel link is set: promoters message Guru to be added to task alerts. */
export const WHATSAPP_ALERTS_FALLBACK = "https://wa.me/2349061989669?text=" + encodeURIComponent("Hello Guru Designers, please add me to Guru Earn task alerts.");
export const whatsappAlertsUrl = () => WHATSAPP_CHANNEL_URL || WHATSAPP_ALERTS_FALLBACK;

/** Short, easy-to-read task code shown in WhatsApp posts and on task cards, e.g. "#A1B2". */
export const taskCode = (id: string) => `#${id.replace(/-/g, "").slice(0, 4).toUpperCase()}`;
/** Opens Guru Earn straight on one task, ready for the screenshot upload. */
export const proofLink = (id: string, origin = window.location.origin) => `${origin}/earn?task=${id}`;

/** Platforms where promoters register an account (and must use it for tasks). */
export const VERIFIED_PLATFORMS = ["instagram", "facebook", "tiktok", "x", "youtube"] as const;
export const cleanHandle = (h: string | null | undefined) => String(h || "").trim().replace(/^@+/, "").replace(/^https?:\/\/(www\.)?[^/]+\//i, "").replace(/\/+$/, "");
export function registeredHandle(p: Pick<Promoter, "instagram" | "facebook" | "tiktok" | "x_handle" | "youtube">, platform: Platform) {
  const v = platform === "instagram" ? p.instagram : platform === "facebook" ? p.facebook : platform === "tiktok" ? p.tiktok : platform === "x" ? p.x_handle : platform === "youtube" ? p.youtube : null;
  return cleanHandle(v);
}
export function profileUrl(platform: Platform, handle: string) {
  const h = encodeURIComponent(cleanHandle(handle));
  if (!h) return null;
  return platform === "instagram" ? `https://instagram.com/${h}` : platform === "tiktok" ? `https://www.tiktok.com/@${h}` : platform === "x" ? `https://x.com/${h}` : platform === "youtube" ? `https://www.youtube.com/@${h}`
    : platform === "facebook" ? `https://www.facebook.com/search/top?q=${h}` : null;
}

export const ACTIONS: BoostAction[] = ["like", "follow", "comment", "share"];
export const ACTION_LABEL: Record<BoostAction, string> = { like: "Like", follow: "Follow", comment: "Comment", share: "Share", mega_share: "Mega share" };
export const PLATFORM_LABEL: Record<Platform, string> = { facebook: "Facebook", instagram: "Instagram", tiktok: "TikTok", x: "X (Twitter)", youtube: "YouTube", other: "Other" };
export const SCOPE_LABEL: Record<Scope, string> = { general: "All of Nigeria", state: "One state", city: "One city / town" };

export const NIGERIA_STATES = [
  "Abia", "Adamawa", "Akwa Ibom", "Anambra", "Bauchi", "Bayelsa", "Benue", "Borno", "Cross River", "Delta", "Ebonyi", "Edo", "Ekiti", "Enugu",
  "FCT Abuja", "Gombe", "Imo", "Jigawa", "Kaduna", "Kano", "Katsina", "Kebbi", "Kogi", "Kwara", "Lagos", "Nasarawa", "Niger", "Ogun", "Ondo",
  "Osun", "Oyo", "Plateau", "Rivers", "Sokoto", "Taraba", "Yobe", "Zamfara",
];

export const naira = (kobo: number) => `₦${(Math.round(Number(kobo)) / 100).toLocaleString("en-NG", { maximumFractionDigits: 2 })}`;

export function scopeMultiplier(scope: Scope, settings: Pick<BoostSettings, "state_multiplier" | "city_multiplier">) {
  return scope === "city" ? Number(settings.city_multiplier) : scope === "state" ? Number(settings.state_multiplier) : 1;
}

/** Per-platform price factor (set in admin → Pricing). Defaults to 1 until configured. */
export function platformMultiplier(platform: Platform | undefined, settings: Pick<BoostSettings, "platform_multipliers">) {
  return Number((platform && settings.platform_multipliers?.[platform]) ?? 1) || 1;
}

/** Prices one campaign. Narrower targeting costs more for the client and pays more to promoters. */
export function priceCampaign(
  targets: Partial<Record<BoostAction, number>>,
  scope: Scope,
  pricing: PricingRow[],
  settings: Pick<BoostSettings, "state_multiplier" | "city_multiplier" | "management_fee" | "platform_multipliers">,
  platform?: Platform,
) {
  const multiplier = scopeMultiplier(scope, settings) * platformMultiplier(platform, settings);
  const actions: CampaignActions = {};
  let engagement = 0; let promoterTotal = 0;
  for (const row of pricing) {
    const target = Math.max(0, Math.floor(Number(targets[row.action] || 0)));
    if (!target || !row.active) continue;
    const client = Math.round(row.client_price * multiplier);
    const pay = Math.round(row.promoter_pay * multiplier);
    actions[row.action] = { target, client, pay };
    engagement += client * target;
    promoterTotal += pay * target;
  }
  const managementFee = engagement > 0 ? Number(settings.management_fee) : 0;
  const total = engagement + managementFee;
  return { actions, multiplier, engagement, managementFee, total, promoterTotal, guruTotal: total - promoterTotal };
}

async function invoke<T>(fn: string, body: Record<string, unknown>, withAuth = false): Promise<T> {
  let headers: Record<string, string> | undefined;
  if (withAuth) {
    const { data: { session } } = await supabase.auth.getSession();
    if (session?.access_token) headers = { Authorization: `Bearer ${session.access_token}` };
  }
  const { data, error } = await supabase.functions.invoke(fn, { body, headers });
  if (error) {
    const parsed = await error.context?.json?.().catch(() => null);
    throw new Error(parsed?.error || error.message);
  }
  if (data?.error) throw new Error(data.error);
  return data as T;
}

export const promoterAction = <T>(action: string, payload: Record<string, unknown> = {}) => invoke<T>("boost-promoter", { action, ...payload });
export const boostAdminAction = <T>(action: string, payload: Record<string, unknown> = {}) => invoke<T>("boost-admin", { action, ...payload }, true);
export const boostPublic = <T>(action: string, payload: Record<string, unknown> = {}) => invoke<T>("boost-public", { action, ...payload });

/** Shrinks a screenshot to ~100–250 KB before upload, so tasks cost promoters almost no data. */
export async function compressScreenshot(file: File, maxSide = 1080, quality = 0.7) {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale); canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL("image/jpeg", quality);
    return { name: file.name.replace(/\.\w+$/, "") + ".jpg", type: "image/jpeg", data: dataUrl.split(",")[1] };
  } catch {
    return fileToPayload(file);
  }
}

export const fileToPayload = (file: File) => new Promise<{ name: string; type: string; data: string }>((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve({ name: file.name, type: file.type, data: String(reader.result).split(",")[1] });
  reader.onerror = reject;
  reader.readAsDataURL(file);
});

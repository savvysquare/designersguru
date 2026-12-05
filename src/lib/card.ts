import { supabase } from "@/integrations/supabase/client";

export type Tier = "bronze" | "silver" | "gold";
export type CardMember = {
  id: string;
  business_name: string;
  contact_name: string;
  phone: string;
  email: string;
  card_code: string | null;
  tier: Tier;
  status: "pending" | "active" | "frozen" | "rejected";
  total_topups: number;
  created_at: string;
};
export type CardSettings = {
  bank_name: string;
  account_name: string;
  account_number: string;
  bronze_discount: number;
  silver_discount: number;
  gold_discount: number;
  silver_threshold: number;
  gold_threshold: number;
  bronze_bonus?: number;
  silver_bonus?: number;
  gold_bonus?: number;
};
export type CardProduct = {
  id: string;
  name: string;
  description: string | null;
  category: string;
  regular_price: number;
  image_url: string | null;
  active: boolean;
};
export type LedgerEntry = {
  id: string;
  member_id?: string;
  type: "topup" | "bonus" | "purchase" | "refund" | "adjustment";
  amount: number;
  reference: string | null;
  note: string | null;
  created_at: string;
};
export type CardOrder = {
  id: string;
  member_id?: string;
  product_id?: string;
  quantity: number;
  regular_total: number;
  member_total: number;
  discount_amount: number;
  status: "placed" | "in_progress" | "delivered" | "cancelled";
  notes: string | null;
  created_at: string;
  product?: { name: string; category: string } | null;
  member?: { business_name: string; card_code: string | null } | null;
};
export type TopupRequest = {
  id: string;
  member_id: string;
  amount: number;
  transfer_reference: string;
  proof_url?: string | null;
  status: "pending" | "approved" | "rejected";
  created_at: string;
  reviewed_at: string | null;
  member?: { business_name: string; card_code: string | null } | null;
};
export type DashboardData = {
  member: CardMember;
  balance: number;
  ledger: LedgerEntry[];
  orders: CardOrder[];
  topups: TopupRequest[];
  settings: CardSettings;
  products: CardProduct[];
  boostCampaigns?: { id: string; title: string; platform: string; status: string; client_total: number; created_at: string }[];
};

export const formatNaira = (kobo: number) => `₦${Math.round(Number(kobo) / 100).toLocaleString("en-NG")}`;
export const tierDiscount = (tier: Tier, settings: CardSettings) => Number(settings[`${tier}_discount` as keyof CardSettings]);
export const memberPrice = (regularPrice: number, tier: Tier, settings: CardSettings) =>
  Math.floor(regularPrice * (100 - tierDiscount(tier, settings)) / 100);
export function tierForTopups(totalTopups: number, settings: Pick<CardSettings, "silver_threshold" | "gold_threshold">): Tier {
  if (totalTopups >= settings.gold_threshold) return "gold";
  if (totalTopups >= settings.silver_threshold) return "silver";
  return "bronze";
}
export function ledgerWithRunningBalance(entries: LedgerEntry[], currentBalance: number) {
  const ascending = [...entries].reverse();
  let running = currentBalance - ascending.reduce((sum, entry) => sum + Number(entry.amount), 0);
  const computed = ascending.map((entry) => {
    running += Number(entry.amount);
    return { ...entry, runningBalance: running };
  });
  return computed.reverse();
}

export async function memberAction<T>(action: string, payload: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await supabase.functions.invoke("card-member", { body: { action, ...payload } });
  if (error) {
    const body = await error.context?.json?.().catch(() => null);
    throw new Error(body?.error || error.message);
  }
  if (data?.error) throw new Error(data.error);
  return data as T;
}

export async function adminAction<T>(action: string, payload: Record<string, unknown> = {}): Promise<T> {
  const { data: { session } } = await supabase.auth.getSession();
  const { data, error } = await supabase.functions.invoke("card-admin", {
    body: { action, ...payload },
    headers: session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : undefined,
  });
  if (error) {
    const body = await error.context?.json?.().catch(() => null);
    throw new Error(body?.error || error.message);
    }
  if (data?.error) throw new Error(data.error);
  return data as T;
}

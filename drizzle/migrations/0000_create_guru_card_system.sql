CREATE TABLE public.card_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_name text NOT NULL,
  contact_name text NOT NULL,
  phone text NOT NULL,
  email text NOT NULL,
  card_code text UNIQUE,
  pin_hash text NOT NULL,
  tier text NOT NULL DEFAULT 'bronze' CHECK (tier IN ('bronze','silver','gold')),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','active','frozen','rejected')),
  total_topups bigint NOT NULL DEFAULT 0,
  failed_pin_attempts integer NOT NULL DEFAULT 0,
  pin_locked_until timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.card_members TO authenticated;
GRANT ALL ON public.card_members TO service_role;
ALTER TABLE public.card_members ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage card members" ON public.card_members FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE TABLE public.card_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id uuid NOT NULL REFERENCES public.card_members(id) ON DELETE RESTRICT,
  type text NOT NULL CHECK (type IN ('topup','bonus','purchase','refund','adjustment')),
  amount bigint NOT NULL,
  reference text,
  note text,
  created_by text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.card_ledger TO authenticated;
GRANT ALL ON public.card_ledger TO service_role;
ALTER TABLE public.card_ledger ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read card ledger" ON public.card_ledger FOR SELECT TO authenticated USING (public.is_admin());
CREATE INDEX card_ledger_member_created_idx ON public.card_ledger(member_id, created_at DESC);

CREATE TABLE public.topup_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id uuid NOT NULL REFERENCES public.card_members(id) ON DELETE RESTRICT,
  amount bigint NOT NULL CHECK (amount > 0),
  transfer_reference text NOT NULL,
  proof_url text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  created_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz,
  reviewed_by uuid
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.topup_requests TO authenticated;
GRANT ALL ON public.topup_requests TO service_role;
ALTER TABLE public.topup_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage topup requests" ON public.topup_requests FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE INDEX topup_requests_member_created_idx ON public.topup_requests(member_id, created_at DESC);
CREATE INDEX topup_requests_status_created_idx ON public.topup_requests(status, created_at DESC);

CREATE TABLE public.card_products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
  category text NOT NULL,
  regular_price bigint NOT NULL CHECK (regular_price >= 0),
  image_url text,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.card_products TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.card_products TO authenticated;
GRANT ALL ON public.card_products TO service_role;
ALTER TABLE public.card_products ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can browse active card services" ON public.card_products FOR SELECT TO anon, authenticated USING (active = true OR public.is_admin());
CREATE POLICY "Admins manage card products" ON public.card_products FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE TABLE public.card_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id uuid NOT NULL REFERENCES public.card_members(id) ON DELETE RESTRICT,
  product_id uuid NOT NULL REFERENCES public.card_products(id) ON DELETE RESTRICT,
  quantity integer NOT NULL CHECK (quantity > 0),
  regular_total bigint NOT NULL,
  member_total bigint NOT NULL,
  discount_amount bigint NOT NULL,
  status text NOT NULL DEFAULT 'placed' CHECK (status IN ('placed','in_progress','delivered','cancelled')),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.card_orders TO authenticated;
GRANT ALL ON public.card_orders TO service_role;
ALTER TABLE public.card_orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage card orders" ON public.card_orders FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE INDEX card_orders_member_created_idx ON public.card_orders(member_id, created_at DESC);
CREATE INDEX card_orders_product_idx ON public.card_orders(product_id);

CREATE TABLE public.card_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id = true),
  bank_name text NOT NULL,
  account_name text NOT NULL,
  account_number text NOT NULL,
  bronze_discount numeric NOT NULL DEFAULT 5 CHECK (bronze_discount BETWEEN 0 AND 100),
  silver_discount numeric NOT NULL DEFAULT 8 CHECK (silver_discount BETWEEN 0 AND 100),
  gold_discount numeric NOT NULL DEFAULT 12 CHECK (gold_discount BETWEEN 0 AND 100),
  silver_threshold bigint NOT NULL DEFAULT 25000000,
  gold_threshold bigint NOT NULL DEFAULT 100000000,
  bronze_bonus numeric NOT NULL DEFAULT 0 CHECK (bronze_bonus BETWEEN 0 AND 100),
  silver_bonus numeric NOT NULL DEFAULT 3 CHECK (silver_bonus BETWEEN 0 AND 100),
  gold_bonus numeric NOT NULL DEFAULT 5 CHECK (gold_bonus BETWEEN 0 AND 100),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.card_settings TO authenticated;
GRANT ALL ON public.card_settings TO service_role;
ALTER TABLE public.card_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage card settings" ON public.card_settings FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE TABLE public.card_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id uuid NOT NULL REFERENCES public.card_members(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.card_sessions TO service_role;
ALTER TABLE public.card_sessions ENABLE ROW LEVEL SECURITY;
CREATE INDEX card_sessions_member_idx ON public.card_sessions(member_id);

INSERT INTO public.card_products (name, description, category, regular_price) VALUES
  ('Brand Identity', 'A distinctive identity system with logo, colour, typography and brand guidelines.', 'Brand', 45000000),
  ('Website', 'A conversion-focused business website designed, written and built for your goals.', 'Digital', 85000000),
  ('Graphic Design', 'Campaign, social, print and marketing design that keeps your brand consistent.', 'Design', 15000000),
  ('Motion Graphics', 'Attention-grabbing animated brand stories, explainers and social content.', 'Design', 30000000),
  ('Apps', 'Purpose-built web and mobile product experiences for your customers or team.', 'Digital', 150000000),
  ('AI Systems', 'Practical AI assistants and automations that remove repetitive business work.', 'AI', 50000000),
  ('Marketing', 'Strategy and creative campaigns that turn attention into qualified demand.', 'Growth', 35000000);

INSERT INTO public.card_settings (bank_name, account_name, account_number) VALUES
  ('Moniepoint MFB', 'Olayemi Awoyemi', '9061989669');

CREATE TRIGGER update_card_settings_updated_at BEFORE UPDATE ON public.card_settings FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE OR REPLACE FUNCTION public.prevent_card_ledger_mutation()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  RAISE EXCEPTION 'Card ledger entries are permanent; add an adjustment instead';
END;
$$;
CREATE TRIGGER card_ledger_no_update BEFORE UPDATE OR DELETE ON public.card_ledger FOR EACH ROW EXECUTE FUNCTION public.prevent_card_ledger_mutation();

CREATE OR REPLACE FUNCTION public.card_session_member(p_token_hash text)
RETURNS uuid LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_member_id uuid;
BEGIN
  SELECT s.member_id INTO v_member_id
  FROM public.card_sessions s
  JOIN public.card_members m ON m.id = s.member_id
  WHERE s.token_hash = p_token_hash AND s.expires_at > now() AND m.status = 'active';
  RETURN v_member_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.card_purchase(p_token_hash text, p_items jsonb, p_notes text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_member public.card_members%ROWTYPE;
  v_settings public.card_settings%ROWTYPE;
  v_product public.card_products%ROWTYPE;
  v_item jsonb;
  v_quantity integer;
  v_discount numeric;
  v_regular bigint;
  v_discount_amount bigint;
  v_member_total bigint;
  v_grand_total bigint := 0;
  v_balance bigint;
  v_order_id uuid;
  v_orders jsonb := '[]'::jsonb;
BEGIN
  SELECT * INTO v_member FROM public.card_members WHERE id = public.card_session_member(p_token_hash) FOR UPDATE;
  IF NOT FOUND OR v_member.status <> 'active' THEN RAISE EXCEPTION 'Your card session is invalid or inactive'; END IF;
  IF jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 OR jsonb_array_length(p_items) > 20 THEN RAISE EXCEPTION 'Your cart is empty or too large'; END IF;
  SELECT * INTO v_settings FROM public.card_settings WHERE id = true;
  v_discount := CASE v_member.tier WHEN 'gold' THEN v_settings.gold_discount WHEN 'silver' THEN v_settings.silver_discount ELSE v_settings.bronze_discount END;
  SELECT COALESCE(sum(amount), 0) INTO v_balance FROM public.card_ledger WHERE member_id = v_member.id;

  FOR v_item IN SELECT value FROM jsonb_array_elements(p_items) LOOP
    v_quantity := COALESCE((v_item->>'quantity')::integer, 0);
    IF v_quantity < 1 OR v_quantity > 20 THEN RAISE EXCEPTION 'Invalid service quantity'; END IF;
    SELECT * INTO v_product FROM public.card_products WHERE id = (v_item->>'productId')::uuid AND active = true;
    IF NOT FOUND THEN RAISE EXCEPTION 'A selected service is unavailable'; END IF;
    v_regular := v_product.regular_price * v_quantity;
    v_discount_amount := floor(v_regular * v_discount / 100);
    v_member_total := v_regular - v_discount_amount;
    v_grand_total := v_grand_total + v_member_total;
  END LOOP;
  IF v_balance < v_grand_total THEN RAISE EXCEPTION 'Insufficient card balance'; END IF;

  FOR v_item IN SELECT value FROM jsonb_array_elements(p_items) LOOP
    v_quantity := (v_item->>'quantity')::integer;
    SELECT * INTO v_product FROM public.card_products WHERE id = (v_item->>'productId')::uuid AND active = true;
    v_regular := v_product.regular_price * v_quantity;
    v_discount_amount := floor(v_regular * v_discount / 100);
    v_member_total := v_regular - v_discount_amount;
    INSERT INTO public.card_orders (member_id, product_id, quantity, regular_total, member_total, discount_amount, notes)
    VALUES (v_member.id, v_product.id, v_quantity, v_regular, v_member_total, v_discount_amount, p_notes)
    RETURNING id INTO v_order_id;
    INSERT INTO public.card_ledger (member_id, type, amount, reference, note, created_by)
    VALUES (v_member.id, 'purchase', -v_member_total, v_order_id::text, v_product.name || ' × ' || v_quantity, 'member');
    v_orders := v_orders || jsonb_build_array(v_order_id);
  END LOOP;
  RETURN jsonb_build_object('orderIds', v_orders, 'total', v_grand_total, 'balance', v_balance - v_grand_total);
END;
$$;

CREATE OR REPLACE FUNCTION public.card_approve_topup(p_request_id uuid, p_admin_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_request public.topup_requests%ROWTYPE;
  v_member public.card_members%ROWTYPE;
  v_settings public.card_settings%ROWTYPE;
  v_tier text;
  v_bonus_pct numeric;
  v_bonus bigint;
BEGIN
  SELECT * INTO v_request FROM public.topup_requests WHERE id = p_request_id FOR UPDATE;
  IF NOT FOUND OR v_request.status <> 'pending' THEN RAISE EXCEPTION 'This top-up has already been reviewed'; END IF;
  SELECT * INTO v_member FROM public.card_members WHERE id = v_request.member_id FOR UPDATE;
  IF v_member.status <> 'active' THEN RAISE EXCEPTION 'Only active members can receive top-ups'; END IF;
  SELECT * INTO v_settings FROM public.card_settings WHERE id = true;
  INSERT INTO public.card_ledger (member_id, type, amount, reference, note, created_by)
  VALUES (v_member.id, 'topup', v_request.amount, v_request.transfer_reference, 'Bank transfer top-up', p_admin_id::text);
  UPDATE public.card_members SET total_topups = total_topups + v_request.amount WHERE id = v_member.id RETURNING * INTO v_member;
  v_tier := CASE WHEN v_member.total_topups >= v_settings.gold_threshold THEN 'gold' WHEN v_member.total_topups >= v_settings.silver_threshold THEN 'silver' ELSE 'bronze' END;
  v_bonus_pct := CASE v_tier WHEN 'gold' THEN v_settings.gold_bonus WHEN 'silver' THEN v_settings.silver_bonus ELSE v_settings.bronze_bonus END;
  v_bonus := floor(v_request.amount * v_bonus_pct / 100);
  IF v_bonus > 0 THEN
    INSERT INTO public.card_ledger (member_id, type, amount, reference, note, created_by)
    VALUES (v_member.id, 'bonus', v_bonus, v_request.id::text, v_bonus_pct || '% ' || initcap(v_tier) || ' top-up bonus', p_admin_id::text);
  END IF;
  UPDATE public.card_members SET tier = v_tier WHERE id = v_member.id;
  UPDATE public.topup_requests SET status = 'approved', reviewed_at = now(), reviewed_by = p_admin_id WHERE id = p_request_id;
  RETURN jsonb_build_object('tier', v_tier, 'bonus', v_bonus);
END;
$$;

CREATE OR REPLACE FUNCTION public.card_adjust_member(p_member_id uuid, p_amount bigint, p_note text, p_admin_id uuid)
RETURNS bigint LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_balance bigint;
BEGIN
  IF p_amount = 0 THEN RAISE EXCEPTION 'Adjustment amount cannot be zero'; END IF;
  IF p_note IS NULL OR length(trim(p_note)) < 3 THEN RAISE EXCEPTION 'A clear adjustment note is required'; END IF;
  PERFORM id FROM public.card_members WHERE id = p_member_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Member not found'; END IF;
  SELECT COALESCE(sum(amount), 0) INTO v_balance FROM public.card_ledger WHERE member_id = p_member_id;
  IF v_balance + p_amount < 0 THEN RAISE EXCEPTION 'Adjustment would make the balance negative'; END IF;
  INSERT INTO public.card_ledger (member_id, type, amount, reference, note, created_by)
  VALUES (p_member_id, 'adjustment', p_amount, 'MANUAL-' || gen_random_uuid()::text, trim(p_note), p_admin_id::text);
  RETURN v_balance + p_amount;
END;
$$;

CREATE OR REPLACE FUNCTION public.card_counter_charge(p_token_hash text, p_amount bigint, p_note text)
RETURNS bigint LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_member_id uuid; v_balance bigint;
BEGIN
  IF p_amount <= 0 THEN RAISE EXCEPTION 'Charge amount must be greater than zero'; END IF;
  SELECT id INTO v_member_id FROM public.card_members WHERE id = public.card_session_member(p_token_hash) FOR UPDATE;
  IF v_member_id IS NULL THEN RAISE EXCEPTION 'Your card session is invalid or inactive'; END IF;
  SELECT COALESCE(sum(amount), 0) INTO v_balance FROM public.card_ledger WHERE member_id = v_member_id;
  IF v_balance < p_amount THEN RAISE EXCEPTION 'Insufficient card balance'; END IF;
  INSERT INTO public.card_ledger (member_id, type, amount, reference, note, created_by)
  VALUES (v_member_id, 'purchase', -p_amount, 'COUNTER-' || gen_random_uuid()::text, COALESCE(NULLIF(trim(p_note), ''), 'Counter purchase'), 'counter');
  RETURN v_balance - p_amount;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.prevent_card_ledger_mutation() FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.card_session_member(text) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.card_purchase(text, jsonb, text) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.card_approve_topup(uuid, uuid) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.card_adjust_member(uuid, bigint, text, uuid) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.card_counter_charge(text, bigint, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.card_session_member(text) TO service_role;
GRANT EXECUTE ON FUNCTION public.card_purchase(text, jsonb, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.card_approve_topup(uuid, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.card_adjust_member(uuid, bigint, text, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.card_counter_charge(text, bigint, text) TO service_role;

COMMENT ON TABLE public.card_ledger IS 'Append-only Guru Card store-credit ledger. Never update or delete entries; post an adjustment instead.';
COMMENT ON TABLE public.card_settings IS 'PAYSTACK FUTURE: add dedicated virtual-account fields here and let a verified webhook approve matching top-up requests. Manual bank transfer review is the only active funding flow.';

-- Guru Boost: paid social engagement campaigns run by Guru Designers for clients,
-- fulfilled by registered promoters who earn per approved action.
-- All money is stored in kobo. Ledger tables are append-only.

CREATE TABLE public.boost_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id = true),
  state_multiplier numeric NOT NULL DEFAULT 1.25 CHECK (state_multiplier >= 1),
  city_multiplier numeric NOT NULL DEFAULT 1.6 CHECK (city_multiplier >= 1),
  management_fee bigint NOT NULL DEFAULT 300000 CHECK (management_fee >= 0),
  transfer_fee bigint NOT NULL DEFAULT 1000 CHECK (transfer_fee >= 0),
  daily_task_cap integer NOT NULL DEFAULT 40 CHECK (daily_task_cap > 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO public.boost_settings (id) VALUES (true);

CREATE TABLE public.boost_pricing (
  action text PRIMARY KEY CHECK (action IN ('like','follow','comment','share')),
  label text NOT NULL,
  client_price bigint NOT NULL CHECK (client_price >= 0),
  promoter_pay bigint NOT NULL CHECK (promoter_pay >= 0),
  sort integer NOT NULL DEFAULT 0,
  active boolean NOT NULL DEFAULT true,
  CHECK (promoter_pay <= client_price)
);
INSERT INTO public.boost_pricing (action, label, client_price, promoter_pay, sort) VALUES
  ('like',    'Like / react',      2500,  1200, 1),
  ('follow',  'Follow the page',   4000,  2000, 2),
  ('comment', 'Comment',           6000,  3500, 3),
  ('share',   'Share / repost',   10000,  6000, 4);

CREATE TABLE public.boost_promoters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name text NOT NULL,
  phone text NOT NULL UNIQUE,
  email text,
  state text NOT NULL,
  city text NOT NULL,
  facebook text, instagram text, tiktok text, x_handle text,
  bank_name text, account_number text, account_name text,
  pin_hash text NOT NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','suspended')),
  failed_pin_attempts integer NOT NULL DEFAULT 0,
  pin_locked_until timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX boost_promoters_location_idx ON public.boost_promoters (state, lower(city));

CREATE TABLE public.boost_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  promoter_id uuid NOT NULL REFERENCES public.boost_promoters(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.boost_campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_name text NOT NULL,
  client_phone text,
  client_member_id uuid REFERENCES public.card_members(id) ON DELETE SET NULL,
  title text NOT NULL,
  platform text NOT NULL CHECK (platform IN ('facebook','instagram','tiktok','x','youtube','other')),
  post_url text NOT NULL,
  instructions text,
  suggested_comments text[] NOT NULL DEFAULT '{}',
  scope text NOT NULL DEFAULT 'general' CHECK (scope IN ('general','state','city')),
  target_state text,
  target_city text,
  -- {"like": {"target": 200, "client": 2500, "pay": 1200}, ...} prices snapshotted at creation
  actions jsonb NOT NULL,
  multiplier numeric NOT NULL DEFAULT 1,
  management_fee bigint NOT NULL DEFAULT 0,
  client_total bigint NOT NULL,
  payment_status text NOT NULL DEFAULT 'unpaid' CHECK (payment_status IN ('unpaid','paid','card')),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','active','paused','completed')),
  ends_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (scope = 'general' OR target_state IS NOT NULL),
  CHECK (scope <> 'city' OR target_city IS NOT NULL)
);
CREATE INDEX boost_campaigns_status_idx ON public.boost_campaigns (status, created_at DESC);

CREATE TABLE public.boost_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id uuid NOT NULL REFERENCES public.boost_campaigns(id) ON DELETE RESTRICT,
  promoter_id uuid NOT NULL REFERENCES public.boost_promoters(id) ON DELETE RESTRICT,
  action text NOT NULL CHECK (action IN ('like','follow','comment','share')),
  handle_used text NOT NULL,
  comment_text text,
  proof_path text,
  payout bigint NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  review_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz,
  reviewed_by uuid,
  UNIQUE (campaign_id, promoter_id, action)
);
CREATE INDEX boost_submissions_status_idx ON public.boost_submissions (status, created_at);
CREATE INDEX boost_submissions_promoter_idx ON public.boost_submissions (promoter_id, created_at DESC);

CREATE TABLE public.boost_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  promoter_id uuid NOT NULL REFERENCES public.boost_promoters(id) ON DELETE RESTRICT,
  type text NOT NULL CHECK (type IN ('earning','withdrawal','refund','adjustment')),
  amount bigint NOT NULL,
  reference text,
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX boost_ledger_promoter_idx ON public.boost_ledger (promoter_id, created_at DESC);
CREATE TRIGGER boost_ledger_no_update BEFORE UPDATE OR DELETE ON public.boost_ledger FOR EACH ROW EXECUTE FUNCTION public.prevent_card_ledger_mutation();

CREATE TABLE public.boost_withdrawals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  promoter_id uuid NOT NULL REFERENCES public.boost_promoters(id) ON DELETE RESTRICT,
  amount bigint NOT NULL CHECK (amount > 0),
  fee bigint NOT NULL DEFAULT 0,
  bank_name text NOT NULL, account_number text NOT NULL, account_name text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','paid','rejected')),
  transfer_reference text,
  created_at timestamptz NOT NULL DEFAULT now(),
  processed_at timestamptz,
  processed_by uuid
);
CREATE INDEX boost_withdrawals_status_idx ON public.boost_withdrawals (status, created_at);

-- Access: admins via RLS; promoters and the public only through edge functions (service role).
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['boost_settings','boost_pricing','boost_promoters','boost_sessions','boost_campaigns','boost_submissions','boost_ledger','boost_withdrawals'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', t);
    IF t <> 'boost_sessions' THEN
      EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO authenticated', t);
      EXECUTE format('CREATE POLICY "Admins manage %s" ON public.%I FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin())', t, t);
    END IF;
  END LOOP;
END $$;
-- Pricing is public so the client price calculator works without signing in.
GRANT SELECT ON public.boost_pricing, public.boost_settings TO anon;
CREATE POLICY "Anyone reads boost pricing" ON public.boost_pricing FOR SELECT TO anon, authenticated USING (active = true);
CREATE POLICY "Anyone reads boost settings" ON public.boost_settings FOR SELECT TO anon, authenticated USING (true);

INSERT INTO storage.buckets (id, name, public) VALUES ('boost-proofs', 'boost-proofs', false) ON CONFLICT (id) DO NOTHING;
CREATE POLICY "Admins read boost proofs" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'boost-proofs' AND public.is_admin());

-- ---------- Functions (service role only) ----------

CREATE OR REPLACE FUNCTION public.boost_session_promoter(p_token_hash text)
RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT s.promoter_id FROM public.boost_sessions s JOIN public.boost_promoters p ON p.id = s.promoter_id
  WHERE s.token_hash = p_token_hash AND s.expires_at > now() AND p.status = 'active';
$$;

CREATE OR REPLACE FUNCTION public.boost_eligible(p_campaign public.boost_campaigns, p_promoter public.boost_promoters)
RETURNS boolean LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE p_campaign.scope
    WHEN 'general' THEN true
    WHEN 'state' THEN p_promoter.state = p_campaign.target_state
    ELSE p_promoter.state = p_campaign.target_state AND lower(trim(p_promoter.city)) = lower(trim(p_campaign.target_city))
  END;
$$;

CREATE OR REPLACE FUNCTION public.boost_submit(p_token_hash text, p_campaign_id uuid, p_action text, p_handle text, p_comment text, p_proof_path text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_promoter public.boost_promoters%ROWTYPE;
  v_campaign public.boost_campaigns%ROWTYPE;
  v_target integer; v_pay bigint; v_used integer; v_today integer; v_cap integer; v_id uuid;
BEGIN
  SELECT * INTO v_promoter FROM public.boost_promoters WHERE id = public.boost_session_promoter(p_token_hash);
  IF NOT FOUND THEN RAISE EXCEPTION 'Your session has expired. Sign in again.'; END IF;
  SELECT * INTO v_campaign FROM public.boost_campaigns WHERE id = p_campaign_id FOR UPDATE;
  IF NOT FOUND OR v_campaign.status <> 'active' THEN RAISE EXCEPTION 'This task is no longer available.'; END IF;
  IF v_campaign.ends_at IS NOT NULL AND v_campaign.ends_at < now() THEN RAISE EXCEPTION 'This task has ended.'; END IF;
  IF NOT public.boost_eligible(v_campaign, v_promoter) THEN RAISE EXCEPTION 'This task is for promoters in another location.'; END IF;
  IF NOT (v_campaign.actions ? p_action) THEN RAISE EXCEPTION 'That action is not part of this task.'; END IF;
  v_target := (v_campaign.actions -> p_action ->> 'target')::integer;
  v_pay := (v_campaign.actions -> p_action ->> 'pay')::bigint;
  SELECT count(*) INTO v_used FROM public.boost_submissions WHERE campaign_id = p_campaign_id AND action = p_action AND status IN ('pending','approved');
  IF v_used >= v_target THEN RAISE EXCEPTION 'All slots for this action are taken.'; END IF;
  SELECT daily_task_cap INTO v_cap FROM public.boost_settings WHERE id = true;
  SELECT count(*) INTO v_today FROM public.boost_submissions WHERE promoter_id = v_promoter.id AND created_at > now() - interval '24 hours';
  IF v_today >= v_cap THEN RAISE EXCEPTION 'You have reached today''s task limit. Come back tomorrow.'; END IF;
  IF p_action = 'comment' AND (p_comment IS NULL OR length(trim(p_comment)) < 3) THEN RAISE EXCEPTION 'Paste the comment you posted.'; END IF;
  INSERT INTO public.boost_submissions (campaign_id, promoter_id, action, handle_used, comment_text, proof_path, payout)
  VALUES (p_campaign_id, v_promoter.id, p_action, trim(p_handle), NULLIF(trim(coalesce(p_comment, '')), ''), p_proof_path, v_pay)
  RETURNING id INTO v_id;
  RETURN v_id;
EXCEPTION WHEN unique_violation THEN
  RAISE EXCEPTION 'You have already submitted this action for this task.';
END;
$$;

CREATE OR REPLACE FUNCTION public.boost_review_submission(p_id uuid, p_approve boolean, p_admin_id uuid, p_note text DEFAULT NULL)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_sub public.boost_submissions%ROWTYPE; v_title text;
BEGIN
  SELECT * INTO v_sub FROM public.boost_submissions WHERE id = p_id FOR UPDATE;
  IF NOT FOUND OR v_sub.status <> 'pending' THEN RAISE EXCEPTION 'Already reviewed'; END IF;
  UPDATE public.boost_submissions SET status = CASE WHEN p_approve THEN 'approved' ELSE 'rejected' END,
    reviewed_at = now(), reviewed_by = p_admin_id, review_note = p_note WHERE id = p_id;
  IF p_approve THEN
    SELECT title INTO v_title FROM public.boost_campaigns WHERE id = v_sub.campaign_id;
    INSERT INTO public.boost_ledger (promoter_id, type, amount, reference, note)
    VALUES (v_sub.promoter_id, 'earning', v_sub.payout, v_sub.id::text, initcap(v_sub.action) || ' · ' || coalesce(v_title, 'Task'));
  END IF;
  RETURN CASE WHEN p_approve THEN 'approved' ELSE 'rejected' END;
END;
$$;

CREATE OR REPLACE FUNCTION public.boost_request_withdrawal(p_token_hash text, p_amount bigint)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_p public.boost_promoters%ROWTYPE; v_balance bigint; v_fee bigint; v_id uuid;
BEGIN
  SELECT * INTO v_p FROM public.boost_promoters WHERE id = public.boost_session_promoter(p_token_hash) FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Your session has expired. Sign in again.'; END IF;
  IF v_p.account_number IS NULL OR v_p.bank_name IS NULL OR v_p.account_name IS NULL THEN RAISE EXCEPTION 'Add your bank details first.'; END IF;
  SELECT transfer_fee INTO v_fee FROM public.boost_settings WHERE id = true;
  IF p_amount <= v_fee THEN RAISE EXCEPTION 'Amount must be more than the transfer fee.'; END IF;
  SELECT coalesce(sum(amount), 0) INTO v_balance FROM public.boost_ledger WHERE promoter_id = v_p.id;
  IF p_amount > v_balance THEN RAISE EXCEPTION 'Amount is more than your available balance.'; END IF;
  INSERT INTO public.boost_withdrawals (promoter_id, amount, fee, bank_name, account_number, account_name)
  VALUES (v_p.id, p_amount, v_fee, v_p.bank_name, v_p.account_number, v_p.account_name) RETURNING id INTO v_id;
  INSERT INTO public.boost_ledger (promoter_id, type, amount, reference, note)
  VALUES (v_p.id, 'withdrawal', -p_amount, v_id::text, 'Withdrawal to ' || v_p.bank_name);
  RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.boost_process_withdrawal(p_id uuid, p_paid boolean, p_admin_id uuid, p_reference text DEFAULT NULL)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_w public.boost_withdrawals%ROWTYPE;
BEGIN
  SELECT * INTO v_w FROM public.boost_withdrawals WHERE id = p_id FOR UPDATE;
  IF NOT FOUND OR v_w.status <> 'pending' THEN RAISE EXCEPTION 'Already processed'; END IF;
  UPDATE public.boost_withdrawals SET status = CASE WHEN p_paid THEN 'paid' ELSE 'rejected' END,
    transfer_reference = p_reference, processed_at = now(), processed_by = p_admin_id WHERE id = p_id;
  IF NOT p_paid THEN
    INSERT INTO public.boost_ledger (promoter_id, type, amount, reference, note)
    VALUES (v_w.promoter_id, 'refund', v_w.amount, v_w.id::text, 'Withdrawal returned to balance');
  END IF;
  RETURN CASE WHEN p_paid THEN 'paid' ELSE 'rejected' END;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.boost_session_promoter(text) FROM public, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.boost_submit(text, uuid, text, text, text, text) FROM public, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.boost_review_submission(uuid, boolean, uuid, text) FROM public, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.boost_request_withdrawal(text, bigint) FROM public, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.boost_process_withdrawal(uuid, boolean, uuid, text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.boost_session_promoter(text) TO service_role;
GRANT EXECUTE ON FUNCTION public.boost_submit(text, uuid, text, text, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.boost_review_submission(uuid, boolean, uuid, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.boost_request_withdrawal(text, bigint) TO service_role;
GRANT EXECUTE ON FUNCTION public.boost_process_withdrawal(uuid, boolean, uuid, text) TO service_role;

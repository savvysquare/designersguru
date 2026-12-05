-- Link Guru Earn and Guru Boost with the Guru Card.
-- 1) Promoters can move earnings to their own Guru Card (same phone number) with a bonus.
-- 2) Card members can buy Boost campaigns from their card balance (priced server-side).

ALTER TABLE public.boost_settings ADD COLUMN IF NOT EXISTS card_transfer_bonus numeric NOT NULL DEFAULT 5 CHECK (card_transfer_bonus BETWEEN 0 AND 100);
CREATE INDEX IF NOT EXISTS card_members_phone_idx ON public.card_members (phone);

CREATE OR REPLACE FUNCTION public.boost_move_to_card(p_token_hash text, p_amount bigint, p_member_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_p public.boost_promoters%ROWTYPE; v_m public.card_members%ROWTYPE; v_s public.card_settings%ROWTYPE;
  v_balance bigint; v_bonus_pct numeric; v_bonus bigint; v_ref text; v_tier text;
BEGIN
  SELECT * INTO v_p FROM public.boost_promoters WHERE id = public.boost_session_promoter(p_token_hash) FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Your session has expired. Sign in again.'; END IF;
  SELECT * INTO v_m FROM public.card_members WHERE id = p_member_id FOR UPDATE;
  IF NOT FOUND OR v_m.phone <> v_p.phone THEN RAISE EXCEPTION 'That Guru Card is not registered to your phone number.'; END IF;
  IF v_m.status <> 'active' THEN RAISE EXCEPTION 'Your Guru Card is not active.'; END IF;
  IF p_amount <= 0 THEN RAISE EXCEPTION 'Enter an amount to move.'; END IF;
  SELECT coalesce(sum(amount), 0) INTO v_balance FROM public.boost_ledger WHERE promoter_id = v_p.id;
  IF p_amount > v_balance THEN RAISE EXCEPTION 'Amount is more than your available earnings.'; END IF;
  SELECT card_transfer_bonus INTO v_bonus_pct FROM public.boost_settings WHERE id = true;
  v_bonus := floor(p_amount * coalesce(v_bonus_pct, 0) / 100);
  v_ref := 'EARN-' || gen_random_uuid()::text;
  INSERT INTO public.boost_ledger (promoter_id, type, amount, reference, note)
  VALUES (v_p.id, 'withdrawal', -p_amount, v_ref, 'Moved to Guru Card ' || coalesce(v_m.card_code, ''));
  INSERT INTO public.card_ledger (member_id, type, amount, reference, note, created_by)
  VALUES (v_m.id, 'topup', p_amount, v_ref, 'From Guru Earn earnings', 'guru-earn');
  IF v_bonus > 0 THEN
    INSERT INTO public.card_ledger (member_id, type, amount, reference, note, created_by)
    VALUES (v_m.id, 'bonus', v_bonus, v_ref, v_bonus_pct || '% Guru Earn transfer bonus', 'guru-earn');
  END IF;
  UPDATE public.card_members SET total_topups = total_topups + p_amount WHERE id = v_m.id RETURNING * INTO v_m;
  SELECT * INTO v_s FROM public.card_settings WHERE id = true;
  v_tier := CASE WHEN v_m.total_topups >= v_s.gold_threshold THEN 'gold' WHEN v_m.total_topups >= v_s.silver_threshold THEN 'silver' ELSE 'bronze' END;
  UPDATE public.card_members SET tier = v_tier WHERE id = v_m.id;
  RETURN jsonb_build_object('moved', p_amount, 'bonus', v_bonus, 'tier', v_tier, 'card_code', v_m.card_code);
END;
$$;

CREATE OR REPLACE FUNCTION public.card_buy_boost(
  p_token_hash text, p_title text, p_platform text, p_post_url text, p_scope text,
  p_state text, p_city text, p_targets jsonb, p_notes text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_m public.card_members%ROWTYPE; v_s public.boost_settings%ROWTYPE; v_row public.boost_pricing%ROWTYPE;
  v_mult numeric; v_actions jsonb := '{}'::jsonb; v_target integer; v_client bigint; v_pay bigint;
  v_engagement bigint := 0; v_fee bigint; v_total bigint; v_balance bigint; v_id uuid;
BEGIN
  SELECT * INTO v_m FROM public.card_members WHERE id = public.card_session_member(p_token_hash) FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Your card session has expired. Enter your PIN again.'; END IF;
  IF p_platform NOT IN ('facebook','instagram','tiktok','x','youtube','other') THEN RAISE EXCEPTION 'Choose a platform.'; END IF;
  IF p_post_url !~* '^https?://' THEN RAISE EXCEPTION 'Paste the full post link (starting with https://).'; END IF;
  IF p_scope NOT IN ('general','state','city') THEN RAISE EXCEPTION 'Choose who should engage.'; END IF;
  IF p_scope <> 'general' AND coalesce(trim(p_state), '') = '' THEN RAISE EXCEPTION 'Choose a state.'; END IF;
  IF p_scope = 'city' AND coalesce(trim(p_city), '') = '' THEN RAISE EXCEPTION 'Enter a city.'; END IF;
  SELECT * INTO v_s FROM public.boost_settings WHERE id = true;
  v_mult := CASE p_scope WHEN 'city' THEN v_s.city_multiplier WHEN 'state' THEN v_s.state_multiplier ELSE 1 END;
  FOR v_row IN SELECT * FROM public.boost_pricing WHERE active = true LOOP
    v_target := coalesce((p_targets ->> v_row.action)::integer, 0);
    IF v_target < 0 OR v_target > 100000 THEN RAISE EXCEPTION 'Invalid quantity.'; END IF;
    CONTINUE WHEN v_target = 0;
    v_client := round(v_row.client_price * v_mult); v_pay := round(v_row.promoter_pay * v_mult);
    v_actions := v_actions || jsonb_build_object(v_row.action, jsonb_build_object('target', v_target, 'client', v_client, 'pay', v_pay));
    v_engagement := v_engagement + v_client * v_target;
  END LOOP;
  IF v_engagement = 0 THEN RAISE EXCEPTION 'Add at least one like, follow, comment or share.'; END IF;
  v_fee := v_s.management_fee; v_total := v_engagement + v_fee;
  SELECT coalesce(sum(amount), 0) INTO v_balance FROM public.card_ledger WHERE member_id = v_m.id;
  IF v_balance < v_total THEN RAISE EXCEPTION 'Insufficient card balance'; END IF;
  INSERT INTO public.boost_campaigns (client_name, client_phone, client_member_id, title, platform, post_url, instructions, scope, target_state, target_city, actions, multiplier, management_fee, client_total, payment_status, status)
  VALUES (v_m.business_name, v_m.phone, v_m.id, left(coalesce(nullif(trim(p_title), ''), v_m.business_name || ' post'), 120), p_platform, p_post_url, nullif(trim(coalesce(p_notes, '')), ''),
          p_scope, CASE WHEN p_scope = 'general' THEN NULL ELSE trim(p_state) END, CASE WHEN p_scope = 'city' THEN trim(p_city) ELSE NULL END,
          v_actions, v_mult, v_fee, v_total, 'card', 'draft')
  RETURNING id INTO v_id;
  INSERT INTO public.card_ledger (member_id, type, amount, reference, note, created_by)
  VALUES (v_m.id, 'purchase', -v_total, v_id::text, 'Guru Boost: ' || left(coalesce(nullif(trim(p_title), ''), 'campaign'), 60), 'member');
  RETURN jsonb_build_object('campaignId', v_id, 'total', v_total, 'balance', v_balance - v_total);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.boost_move_to_card(text, bigint, uuid) FROM public, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.card_buy_boost(text, text, text, text, text, text, text, jsonb, text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.boost_move_to_card(text, bigint, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.card_buy_boost(text, text, text, text, text, text, text, jsonb, text) TO service_role;

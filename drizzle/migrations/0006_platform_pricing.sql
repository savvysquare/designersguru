-- Platform-based pricing: each social platform has its own multiplier on both the
-- client price and the promoter's pay (effort and promoter supply differ by platform).
ALTER TABLE public.boost_settings ADD COLUMN IF NOT EXISTS platform_multipliers jsonb NOT NULL
  DEFAULT '{"facebook": 1, "tiktok": 1, "instagram": 1.1, "x": 1.25, "other": 1.3, "youtube": 1.5}'::jsonb;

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
  v_mult := v_mult * coalesce((v_s.platform_multipliers ->> p_platform)::numeric, 1);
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


REVOKE EXECUTE ON FUNCTION public.card_buy_boost(text, text, text, text, text, text, text, jsonb, text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.card_buy_boost(text, text, text, text, text, text, text, jsonb, text) TO service_role;

-- Mega promoters: verified influence tiers and a premium "mega_share" action.
ALTER TABLE public.boost_promoters
  ADD COLUMN IF NOT EXISTS followers jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS influence_status text NOT NULL DEFAULT 'none',
  ADD COLUMN IF NOT EXISTS influence_tier text NOT NULL DEFAULT 'standard',
  ADD COLUMN IF NOT EXISTS influence_proofs text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS influence_note text,
  ADD COLUMN IF NOT EXISTS youtube text;
ALTER TABLE public.boost_promoters DROP CONSTRAINT IF EXISTS boost_promoters_influence_status_check;
ALTER TABLE public.boost_promoters ADD CONSTRAINT boost_promoters_influence_status_check CHECK (influence_status IN ('none','pending','verified','rejected'));
ALTER TABLE public.boost_promoters DROP CONSTRAINT IF EXISTS boost_promoters_influence_tier_check;
ALTER TABLE public.boost_promoters ADD CONSTRAINT boost_promoters_influence_tier_check CHECK (influence_tier IN ('standard','rising','mega','star'));
CREATE INDEX IF NOT EXISTS boost_promoters_influence_idx ON public.boost_promoters (influence_status, influence_tier);

ALTER TABLE public.boost_pricing DROP CONSTRAINT IF EXISTS boost_pricing_action_check;
ALTER TABLE public.boost_pricing ADD CONSTRAINT boost_pricing_action_check CHECK (action IN ('like','follow','comment','share','mega_share'));
ALTER TABLE public.boost_submissions DROP CONSTRAINT IF EXISTS boost_submissions_action_check;
ALTER TABLE public.boost_submissions ADD CONSTRAINT boost_submissions_action_check CHECK (action IN ('like','follow','comment','share','mega_share'));

INSERT INTO public.boost_pricing (action, label, client_price, promoter_pay, sort)
VALUES ('mega_share', 'Mega share (10k+ followers)', 500000, 400000, 5)
ON CONFLICT (action) DO NOTHING;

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
  IF p_action = 'mega_share' AND NOT (v_promoter.influence_status = 'verified' AND v_promoter.influence_tier IN ('mega','star')) THEN
    RAISE EXCEPTION 'Mega shares are for verified Mega and Star promoters (10,000+ followers).';
  END IF;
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


REVOKE EXECUTE ON FUNCTION public.boost_submit(text, uuid, text, text, text, text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.boost_submit(text, uuid, text, text, text, text) TO service_role;

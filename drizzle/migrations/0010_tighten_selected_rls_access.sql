DROP POLICY IF EXISTS "Anyone can insert a client record" ON public.clients;
DROP POLICY IF EXISTS "Anyone can insert orders" ON public.orders;
DROP POLICY IF EXISTS "Clients can read own orders" ON public.orders;
DROP POLICY IF EXISTS "Anyone can insert payments" ON public.payments;
DROP POLICY IF EXISTS "Anyone can insert chat messages" ON public.chat_messages;
DROP POLICY IF EXISTS "Session owner can read own messages" ON public.chat_messages;

DROP POLICY IF EXISTS "Admins can view leads" ON public.leads;
DROP POLICY IF EXISTS "Anyone can submit a lead" ON public.leads;
CREATE POLICY "Validated public lead submissions"
ON public.leads FOR INSERT TO anon, authenticated
WITH CHECK (
  char_length(btrim(name)) BETWEEN 2 AND 160
  AND char_length(btrim(email)) BETWEEN 3 AND 320
  AND btrim(email) ~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$'
  AND (company IS NULL OR char_length(company) <= 200)
  AND (website IS NULL OR char_length(website) <= 500)
  AND (need IS NULL OR need IN ('Brand identity', 'Website / platform', 'AI follow-up system', 'Not sure yet'))
  AND (notes IS NULL OR char_length(notes) <= 5000)
);

DROP POLICY IF EXISTS "Admins can manage briefs" ON public.briefs;
DROP POLICY IF EXISTS "Anyone can submit a brief" ON public.briefs;
CREATE POLICY "Admins can read briefs"
ON public.briefs FOR SELECT TO authenticated
USING ((SELECT public.is_admin()));
CREATE POLICY "Admins can update briefs"
ON public.briefs FOR UPDATE TO authenticated
USING ((SELECT public.is_admin()))
WITH CHECK ((SELECT public.is_admin()));
CREATE POLICY "Admins can delete briefs"
ON public.briefs FOR DELETE TO authenticated
USING ((SELECT public.is_admin()));
CREATE POLICY "Public can submit valid briefs"
ON public.briefs FOR INSERT TO anon, authenticated
WITH CHECK (
  (SELECT public.is_admin())
  OR (
    char_length(btrim(client_name)) BETWEEN 2 AND 200
    AND char_length(btrim(client_email)) BETWEEN 3 AND 320
    AND btrim(client_email) ~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$'
    AND project_type IN (
      'Website Design & Development',
      'Brand Identity / Logo',
      'Mobile App Design',
      'AI Agent / Chatbot',
      'E-commerce Store',
      'UI/UX Redesign',
      'Marketing Site / Landing Page',
      'Other'
    )
    AND char_length(btrim(project_title)) BETWEEN 1 AND 300
    AND status = 'new'
    AND admin_notes IS NULL
    AND (project_description IS NULL OR char_length(project_description) <= 10000)
    AND (target_audience IS NULL OR char_length(target_audience) <= 5000)
    AND (goals IS NULL OR char_length(goals) <= 5000)
    AND (inspiration IS NULL OR char_length(inspiration) <= 5000)
    AND (brand_colors IS NULL OR char_length(brand_colors) <= 1000)
    AND (brand_fonts IS NULL OR char_length(brand_fonts) <= 1000)
    AND (brand_notes IS NULL OR char_length(brand_notes) <= 5000)
    AND (additional_notes IS NULL OR char_length(additional_notes) <= 10000)
    AND (logo_urls IS NULL OR jsonb_typeof(logo_urls) = 'array')
    AND (image_urls IS NULL OR jsonb_typeof(image_urls) = 'array')
    AND (document_urls IS NULL OR jsonb_typeof(document_urls) = 'array')
  )
);

DROP POLICY IF EXISTS "Admins can manage services" ON public.services;
DROP POLICY IF EXISTS "Services are publicly readable" ON public.services;
CREATE POLICY "Active services are publicly readable"
ON public.services FOR SELECT TO anon, authenticated
USING (is_active IS TRUE OR (SELECT public.is_admin()));
CREATE POLICY "Admins can insert services"
ON public.services FOR INSERT TO authenticated
WITH CHECK ((SELECT public.is_admin()));
CREATE POLICY "Admins can update services"
ON public.services FOR UPDATE TO authenticated
USING ((SELECT public.is_admin()))
WITH CHECK ((SELECT public.is_admin()));
CREATE POLICY "Admins can delete services"
ON public.services FOR DELETE TO authenticated
USING ((SELECT public.is_admin()));

DO $$
DECLARE
  v_tautologies integer;
  v_spoofable integer;
BEGIN
  SELECT count(*) INTO v_tautologies
  FROM pg_policies
  WHERE schemaname = 'public'
    AND tablename IN ('clients', 'orders', 'payments', 'chat_messages', 'leads', 'briefs', 'services')
    AND cmd IN ('INSERT', 'SELECT')
    AND (coalesce(qual, '') = 'true' OR coalesce(with_check, '') = 'true');
  IF v_tautologies <> 0 THEN
    RAISE EXCEPTION 'Selected public-table tautology policies remain: %', v_tautologies;
  END IF;

  SELECT count(*) INTO v_spoofable
  FROM pg_policies
  WHERE schemaname = 'public'
    AND tablename IN ('orders', 'chat_messages')
    AND coalesce(qual, '') ILIKE '%request.headers%';
  IF v_spoofable <> 0 THEN
    RAISE EXCEPTION 'Selected request-header policies remain: %', v_spoofable;
  END IF;
END;
$$;
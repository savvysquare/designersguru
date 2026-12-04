CREATE POLICY "Admins read card transfer proofs" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'card-proofs' AND public.is_admin());

DROP POLICY "Anyone can browse active card services" ON public.card_products;
DROP POLICY "Admins manage card products" ON public.card_products;
CREATE POLICY "Browse active or admin card services" ON public.card_products FOR SELECT TO anon, authenticated USING (active = true OR public.is_admin());
CREATE POLICY "Admins insert card products" ON public.card_products FOR INSERT TO authenticated WITH CHECK (public.is_admin());
CREATE POLICY "Admins update card products" ON public.card_products FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admins delete card products" ON public.card_products FOR DELETE TO authenticated USING (public.is_admin());

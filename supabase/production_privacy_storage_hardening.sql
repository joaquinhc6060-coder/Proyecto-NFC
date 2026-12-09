-- Public rescue pages use /api/vigio-scan; account reads/writes use verified RPCs.
-- Never expose the full profile directory through the anonymous Data API.
BEGIN;
ALTER TABLE public.perfiles_vigio ENABLE ROW LEVEL SECURITY;
DO $$ DECLARE policy record; BEGIN
  FOR policy IN SELECT policyname FROM pg_policies
    WHERE schemaname='public' AND tablename='perfiles_vigio'
  LOOP
    EXECUTE format('DROP POLICY %I ON public.perfiles_vigio', policy.policyname);
  END LOOP;
END $$;
REVOKE ALL ON public.perfiles_vigio FROM anon, authenticated;
GRANT SELECT ON public.perfiles_vigio TO authenticated;
CREATE POLICY vigio_profile_select_owner ON public.perfiles_vigio
  FOR SELECT TO authenticated USING (owner_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS vigio_voice_delete_own ON storage.objects;
CREATE POLICY vigio_voice_delete_own ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'vigio-audios' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);

-- These empty legacy buckets still need upload restrictions if reused later.
UPDATE storage.buckets SET file_size_limit=2097152,
  allowed_mime_types=ARRAY['image/jpeg','image/png','image/webp']
  WHERE id='pet-photos' AND file_size_limit IS NULL;
NOTIFY pgrst, 'reload schema';
COMMIT;

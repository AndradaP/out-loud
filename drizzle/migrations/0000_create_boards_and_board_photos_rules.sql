CREATE TABLE public.boards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL DEFAULT 'Vision board',
  content jsonb NOT NULL,
  revision integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT boards_name_length CHECK (char_length(name) BETWEEN 1 AND 100),
  CONSTRAINT boards_content_is_object CHECK (jsonb_typeof(content) = 'object'),
  CONSTRAINT boards_content_max_1mb CHECK (octet_length(content::text) <= 1048576)
);

CREATE INDEX boards_owner_id_updated_at_idx ON public.boards (owner_id, updated_at DESC);

CREATE FUNCTION public.boards_before_insert()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.revision := 1;
  NEW.created_at := now();
  NEW.updated_at := NEW.created_at;
  RETURN NEW;
END;
$$;

CREATE FUNCTION public.boards_before_update()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.owner_id IS DISTINCT FROM OLD.owner_id THEN
    RAISE EXCEPTION 'A board''s owner cannot be changed' USING ERRCODE = '42501';
  END IF;
  IF NEW.id IS DISTINCT FROM OLD.id THEN
    RAISE EXCEPTION 'A board''s id cannot be changed' USING ERRCODE = '42501';
  END IF;
  NEW.revision := OLD.revision + 1;
  NEW.created_at := OLD.created_at;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.boards_before_insert() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.boards_before_update() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER boards_before_insert BEFORE INSERT ON public.boards
  FOR EACH ROW EXECUTE FUNCTION public.boards_before_insert();
CREATE TRIGGER boards_before_update BEFORE UPDATE ON public.boards
  FOR EACH ROW EXECUTE FUNCTION public.boards_before_update();

GRANT SELECT, INSERT, UPDATE, DELETE ON public.boards TO authenticated;
GRANT ALL ON public.boards TO service_role;

ALTER TABLE public.boards ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owners can see their boards" ON public.boards
  FOR SELECT TO authenticated
  USING (owner_id = (select auth.uid()));
CREATE POLICY "Owners can create their boards" ON public.boards
  FOR INSERT TO authenticated
  WITH CHECK (owner_id = (select auth.uid()));
CREATE POLICY "Owners can change their boards" ON public.boards
  FOR UPDATE TO authenticated
  USING (owner_id = (select auth.uid()))
  WITH CHECK (owner_id = (select auth.uid()));
CREATE POLICY "Owners can delete their boards" ON public.boards
  FOR DELETE TO authenticated
  USING (owner_id = (select auth.uid()));

CREATE POLICY "Owners can view their board photos" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'board-photos' AND (storage.foldername(name))[1] = (select auth.uid())::text);
CREATE POLICY "Owners can upload their board photos" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'board-photos'
    AND (storage.foldername(name))[1] = (select auth.uid())::text
    AND array_length(storage.foldername(name), 1) = 2
  );
CREATE POLICY "Owners can delete their board photos" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'board-photos' AND (storage.foldername(name))[1] = (select auth.uid())::text);
-- 1. Sharing settings on boards ------------------------------------------------
ALTER TABLE public.boards
  ADD COLUMN visibility text NOT NULL DEFAULT 'private',
  ADD COLUMN link_on boolean NOT NULL DEFAULT false,
  ADD COLUMN maker_name text,
  ADD COLUMN published_at timestamptz,
  ADD COLUMN preview_file text,
  ADD COLUMN copied boolean NOT NULL DEFAULT false,
  ADD COLUMN inspired_by text,
  ADD COLUMN version_number integer NOT NULL DEFAULT 1,
  ADD CONSTRAINT boards_visibility CHECK (visibility IN ('private', 'public')),
  ADD CONSTRAINT boards_maker_name_length CHECK (char_length(maker_name) BETWEEN 1 AND 60),
  ADD CONSTRAINT boards_inspired_by_length CHECK (char_length(inspired_by) BETWEEN 1 AND 60),
  ADD CONSTRAINT boards_preview_file CHECK (preview_file ~ '^preview-[0-9a-f-]{36}\.jpg$');

CREATE INDEX boards_gallery_idx ON public.boards (published_at DESC, id DESC)
  WHERE visibility = 'public';

CREATE OR REPLACE FUNCTION public.boards_before_insert()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  NEW.revision := 1;
  NEW.version_number := 1;
  NEW.created_at := now();
  NEW.updated_at := NEW.created_at;
  NEW.published_at := CASE WHEN NEW.visibility = 'public' THEN now() END;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.boards_before_update()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF NEW.owner_id IS DISTINCT FROM OLD.owner_id THEN
    RAISE EXCEPTION 'A board''s owner cannot be changed' USING ERRCODE = '42501';
  END IF;
  IF NEW.id IS DISTINCT FROM OLD.id THEN
    RAISE EXCEPTION 'A board''s id cannot be changed' USING ERRCODE = '42501';
  END IF;
  NEW.created_at := OLD.created_at;
  -- Only start_new_version, which runs as the database owner, can move the number on.
  IF current_user IN ('anon', 'authenticated') THEN
    NEW.version_number := OLD.version_number;
  END IF;
  IF NEW.version_number = OLD.version_number THEN
    NEW.revision := OLD.revision + 1;
    NEW.updated_at := now();
  ELSE
    -- The board itself hasn't changed, so a save on its way isn't out of date.
    NEW.revision := OLD.revision;
    NEW.updated_at := OLD.updated_at;
  END IF;
  NEW.published_at := CASE
    WHEN NEW.visibility <> 'public' THEN NULL
    WHEN OLD.visibility = 'public' THEN OLD.published_at
    ELSE now()
  END;
  RETURN NEW;
END;
$$;

-- 2. Notes, versions, reports and boards taken down ----------------------------
-- None of these link to the accounts table. Deleting an account deletes its boards, and
-- deleting a board deletes everything below that belongs to it.
CREATE TABLE public.board_notes (
  board_id uuid NOT NULL REFERENCES public.boards(id) ON DELETE CASCADE,
  photo_id text NOT NULL CHECK (char_length(photo_id) BETWEEN 1 AND 100),
  owner_id uuid NOT NULL DEFAULT auth.uid(),
  body text NOT NULL CHECK (char_length(body) <= 500),
  shown boolean NOT NULL DEFAULT false,
  PRIMARY KEY (board_id, photo_id)
);

CREATE TABLE public.board_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  board_id uuid NOT NULL REFERENCES public.boards(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL,
  number integer NOT NULL,
  name text NOT NULL,
  content jsonb NOT NULL,
  notes jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (board_id, number)
);

CREATE TABLE public.board_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  board_id uuid NOT NULL REFERENCES public.boards(id) ON DELETE CASCADE,
  reporter_id uuid,
  reason text CHECK (char_length(reason) <= 500),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX board_reports_board_idx ON public.board_reports (board_id);

CREATE TABLE public.hidden_boards (
  board_id uuid PRIMARY KEY REFERENCES public.boards(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.board_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.board_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.board_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hidden_boards ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.board_notes, public.board_versions, public.board_reports,
  public.hidden_boards FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.board_notes TO authenticated;
GRANT SELECT, DELETE ON public.board_versions TO authenticated;
GRANT SELECT ON public.hidden_boards TO authenticated;
GRANT ALL ON public.board_notes, public.board_versions, public.board_reports,
  public.hidden_boards TO service_role;

CREATE POLICY "Owners can see their notes" ON public.board_notes
  FOR SELECT TO authenticated USING (owner_id = (SELECT auth.uid()));
CREATE POLICY "Owners can add notes to their boards" ON public.board_notes
  FOR INSERT TO authenticated WITH CHECK (
    owner_id = (SELECT auth.uid())
    AND EXISTS (SELECT 1 FROM public.boards b
      WHERE b.id = board_id AND b.owner_id = (SELECT auth.uid()))
  );
CREATE POLICY "Owners can change their notes" ON public.board_notes
  FOR UPDATE TO authenticated USING (owner_id = (SELECT auth.uid())) WITH CHECK (
    owner_id = (SELECT auth.uid())
    AND EXISTS (SELECT 1 FROM public.boards b
      WHERE b.id = board_id AND b.owner_id = (SELECT auth.uid()))
  );
CREATE POLICY "Owners can delete their notes" ON public.board_notes
  FOR DELETE TO authenticated USING (owner_id = (SELECT auth.uid()));

CREATE POLICY "Owners can see their versions" ON public.board_versions
  FOR SELECT TO authenticated USING (owner_id = (SELECT auth.uid()));
CREATE POLICY "Owners can delete their versions" ON public.board_versions
  FOR DELETE TO authenticated USING (owner_id = (SELECT auth.uid()));

CREATE POLICY "Owners can see when their board was taken down" ON public.hidden_boards
  FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.boards b
    WHERE b.id = board_id AND b.owner_id = (SELECT auth.uid())));

-- 3. Admin role ----------------------------------------------------------------
-- People can read their own role. Nobody can add, change or remove one from the app.
CREATE TYPE public.app_role AS ENUM ('admin');

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  role public.app_role NOT NULL,
  UNIQUE (user_id, role)
);
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.user_roles FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
CREATE POLICY "People can see their own role" ON public.user_roles
  FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));

-- 4. Private helpers, not reachable from the app -------------------------------
CREATE SCHEMA app_private;
REVOKE ALL ON SCHEMA app_private FROM PUBLIC, anon, authenticated;

CREATE FUNCTION app_private.shared(b public.boards) RETURNS boolean
LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT b.visibility = 'public' OR b.link_on;
$$;

CREATE FUNCTION app_private.hidden(p_board uuid) RETURNS boolean
LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.hidden_boards h WHERE h.board_id = p_board);
$$;

REVOKE ALL ON ALL FUNCTIONS IN SCHEMA app_private FROM PUBLIC, anon, authenticated;

-- 5. The only ways other people can reach a board ------------------------------
CREATE FUNCTION public.is_admin() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles r
    WHERE r.user_id = auth.uid() AND r.role = 'admin');
$$;

-- Public boards, newest first. Never returns who owns them.
CREATE FUNCTION public.gallery_boards(
  p_limit integer DEFAULT 24,
  p_before timestamptz DEFAULT NULL,
  p_before_id uuid DEFAULT NULL
) RETURNS TABLE (
  id uuid, name text, maker_name text, preview_file text,
  inspiration boolean, published_at timestamptz
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT b.id, b.name, b.maker_name, b.preview_file,
    false,
    b.published_at
  FROM public.boards b
  WHERE b.visibility = 'public'
    AND b.preview_file IS NOT NULL
    AND NOT app_private.hidden(b.id)
    AND (p_before IS NULL OR (b.published_at, b.id)
      < (p_before, coalesce(p_before_id, '00000000-0000-0000-0000-000000000000'::uuid)))
  ORDER BY b.published_at DESC, b.id DESC
  LIMIT least(greatest(coalesce(p_limit, 24), 1), 48);
$$;

-- One public or link-shared board. Only notes marked "Show to others" are included.
CREATE FUNCTION public.shared_board(p_board uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT jsonb_build_object(
    'id', b.id,
    'name', b.name,
    'maker_name', b.maker_name,
    'is_public', b.visibility = 'public',
    'hidden', app_private.hidden(b.id),
    'mine', b.owner_id IS NOT DISTINCT FROM auth.uid(),
    'copied', b.copied,
    'inspired_by', b.inspired_by,
    'preview_file', b.preview_file,
    'content', b.content - 'savedBy',
    'notes', coalesce((
      SELECT jsonb_object_agg(n.photo_id, n.body)
      FROM public.board_notes n
      WHERE n.board_id = b.id AND n.shown AND n.body <> ''
        AND b.content @> jsonb_build_object('elements', jsonb_build_array(
          jsonb_build_object('type', 'photo', 'id', n.photo_id)))
    ), '{}'::jsonb)
  )
  FROM public.boards b
  WHERE b.id = p_board
    AND app_private.shared(b)
    AND (NOT app_private.hidden(b.id) OR public.is_admin());
$$;

-- Where a shared board's photo or preview is stored, if others may see it.
-- For the app's own server only.
CREATE FUNCTION public.shared_file_path(
  p_board uuid, p_file text, p_include_hidden boolean DEFAULT false
) RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT b.owner_id || '/' || b.id || '/' || p_file
  FROM public.boards b
  WHERE b.id = p_board
    AND app_private.shared(b)
    AND (p_include_hidden OR NOT app_private.hidden(b.id))
    AND p_file ~ '^[A-Za-z0-9_-]+\.[a-z]+$'
    AND (
      b.preview_file = p_file
      OR b.content @> jsonb_build_object('elements', jsonb_build_array(
        jsonb_build_object('type', 'photo', 'src', 'upload:' || p_file)))
    );
$$;

CREATE FUNCTION public.report_board(p_board uuid, p_reason text DEFAULT NULL) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.boards b
    WHERE b.id = p_board AND app_private.shared(b) AND NOT app_private.hidden(b.id)) THEN
    RETURN;
  END IF;
  -- Enough to act on; more would only let someone flood the list.
  IF (SELECT count(*) FROM public.board_reports r WHERE r.board_id = p_board) >= 25 THEN
    RETURN;
  END IF;
  IF auth.uid() IS NOT NULL AND EXISTS (SELECT 1 FROM public.board_reports r
    WHERE r.board_id = p_board AND r.reporter_id = auth.uid()) THEN
    RETURN;
  END IF;
  INSERT INTO public.board_reports (board_id, reporter_id, reason)
  VALUES (p_board, auth.uid(), nullif(left(btrim(p_reason), 500), ''));
END;
$$;

-- 6. Keeping a version ---------------------------------------------------------
-- Keeps the board as it is under its current number and moves the board on to the next.
-- Returns the board's new number. Numbers are never reused, even after a version is deleted.
CREATE FUNCTION public.start_new_version(p_board uuid) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_number integer;
BEGIN
  UPDATE public.boards b SET version_number = b.version_number + 1
  WHERE b.id = p_board AND b.owner_id = auth.uid()
  RETURNING b.version_number INTO v_number;
  IF v_number IS NULL THEN
    RAISE EXCEPTION 'Board not found' USING ERRCODE = 'P0002';
  END IF;
  IF (SELECT count(*) FROM public.board_versions v WHERE v.board_id = p_board) >= 100 THEN
    RAISE EXCEPTION 'This board has too many versions' USING ERRCODE = '54000';
  END IF;
  INSERT INTO public.board_versions (board_id, owner_id, number, name, content, notes)
  SELECT b.id, b.owner_id, v_number - 1, b.name, b.content - 'savedBy', coalesce((
    SELECT jsonb_object_agg(n.photo_id, jsonb_build_object('body', n.body, 'shown', n.shown))
    FROM public.board_notes n WHERE n.board_id = b.id
  ), '{}'::jsonb)
  FROM public.boards b WHERE b.id = p_board;
  RETURN v_number;
END;
$$;

-- 7. For the admin only --------------------------------------------------------
CREATE FUNCTION public.admin_boards() RETURNS TABLE (
  id uuid, name text, maker_name text, preview_file text, hidden boolean,
  reports bigint, reasons text[], last_report timestamptz
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  SELECT b.id, b.name, b.maker_name, b.preview_file, app_private.hidden(b.id),
    count(r.id), array_remove(array_agg(r.reason), NULL), max(r.created_at)
  FROM public.boards b
  LEFT JOIN public.board_reports r ON r.board_id = b.id
  WHERE app_private.shared(b)
    AND (r.id IS NOT NULL OR app_private.hidden(b.id))
  GROUP BY b.id
  ORDER BY app_private.hidden(b.id), max(r.created_at) DESC NULLS LAST;
END;
$$;

-- Takes a board down for everyone but its owner, or puts it back.
CREATE FUNCTION public.admin_hide_board(p_board uuid, p_hidden boolean) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501';
  END IF;
  IF p_hidden THEN
    INSERT INTO public.hidden_boards (board_id) VALUES (p_board) ON CONFLICT DO NOTHING;
  ELSE
    DELETE FROM public.hidden_boards h WHERE h.board_id = p_board;
  END IF;
END;
$$;

CREATE FUNCTION public.admin_clear_reports(p_board uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501';
  END IF;
  DELETE FROM public.board_reports r WHERE r.board_id = p_board;
END;
$$;

REVOKE ALL ON FUNCTION
  public.is_admin(), public.gallery_boards(integer, timestamptz, uuid),
  public.shared_board(uuid), public.shared_file_path(uuid, text, boolean),
  public.report_board(uuid, text), public.start_new_version(uuid),
  public.admin_boards(), public.admin_hide_board(uuid, boolean),
  public.admin_clear_reports(uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION
  public.gallery_boards(integer, timestamptz, uuid), public.shared_board(uuid),
  public.report_board(uuid, text)
  TO anon, authenticated;
GRANT EXECUTE ON FUNCTION
  public.is_admin(), public.start_new_version(uuid), public.admin_boards(),
  public.admin_hide_board(uuid, boolean), public.admin_clear_reports(uuid)
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.shared_file_path(uuid, text, boolean) TO service_role;

-- Required owner-policy indexes; no access rules are changed.
CREATE INDEX board_notes_owner_idx ON public.board_notes (owner_id);
CREATE INDEX board_versions_owner_idx ON public.board_versions (owner_id);

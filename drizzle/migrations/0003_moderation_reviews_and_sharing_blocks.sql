-- 1. What a takedown remembers. Owners can already read this row for their own boards.
ALTER TABLE public.hidden_boards
  -- Whether someone had reported the board, never who or what they wrote.
  ADD COLUMN reported boolean NOT NULL DEFAULT false,
  -- Written by the admin for the owner. Optional.
  ADD COLUMN reason text CHECK (char_length(reason) <= 500),
  -- The owner is waiting for another look, with an optional message.
  ADD COLUMN asked_at timestamptz,
  ADD COLUMN message text CHECK (char_length(message) <= 500),
  -- The admin looked again and left it down.
  ADD COLUMN kept_down_at timestamptz;

UPDATE public.hidden_boards h SET reported = true
  WHERE EXISTS (SELECT 1 FROM public.board_reports r WHERE r.board_id = h.board_id);

-- 2. People who can't share for now. Kept by account, so deleting a board doesn't undo it.
CREATE TABLE public.sharing_blocks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE,
  -- Which board it was about, so the admin can recognise it later.
  board_name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.sharing_blocks ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.sharing_blocks FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.sharing_blocks TO authenticated;
GRANT ALL ON public.sharing_blocks TO service_role;
CREATE POLICY "People can see that their own sharing is off" ON public.sharing_blocks
  FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));

-- 3. Private helpers, not reachable from the app
CREATE FUNCTION app_private.blocked(p_user uuid) RETURNS boolean
LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.sharing_blocks s WHERE s.user_id = p_user);
$$;
REVOKE ALL ON FUNCTION app_private.blocked(uuid) FROM PUBLIC, anon, authenticated;

-- Everything other people can reach already asks this. It now also covers every board
-- of someone who can't share.
CREATE OR REPLACE FUNCTION app_private.hidden(p_board uuid) RETURNS boolean
LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.hidden_boards h WHERE h.board_id = p_board)
    OR EXISTS (SELECT 1 FROM public.boards b
      WHERE b.id = p_board AND app_private.blocked(b.owner_id));
$$;

-- 4. The owner asks for another look. Does nothing unless their own board is down and
-- they aren't already waiting.
CREATE FUNCTION public.ask_for_another_look(p_board uuid, p_message text DEFAULT NULL)
RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
  UPDATE public.hidden_boards h
  SET asked_at = now(), message = nullif(left(btrim(p_message), 500), ''), kept_down_at = NULL
  WHERE h.board_id = p_board AND h.asked_at IS NULL
    AND EXISTS (SELECT 1 FROM public.boards b
      WHERE b.id = h.board_id AND b.owner_id = auth.uid());
$$;

-- 5. For the admin only
DROP FUNCTION public.admin_boards();
CREATE FUNCTION public.admin_boards() RETURNS TABLE (
  id uuid, name text, maker_name text, preview_file text, hidden boolean,
  reports bigint, reasons text[], last_report timestamptz,
  takedown_reason text, asked boolean, message text, blocked boolean, can_block boolean
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  SELECT b.id, b.name, b.maker_name, b.preview_file, h.board_id IS NOT NULL,
    count(r.id), array_remove(array_agg(r.reason), NULL), max(r.created_at),
    h.reason, h.asked_at IS NOT NULL, h.message, app_private.blocked(b.owner_id),
    NOT EXISTS (SELECT 1 FROM public.user_roles a
      WHERE a.user_id = b.owner_id AND a.role = 'admin')
  FROM public.boards b
  LEFT JOIN public.hidden_boards h ON h.board_id = b.id
  LEFT JOIN public.board_reports r ON r.board_id = b.id
  WHERE app_private.shared(b)
    AND (r.id IS NOT NULL OR h.board_id IS NOT NULL)
  GROUP BY b.id, h.board_id
  ORDER BY h.board_id IS NOT NULL AND h.asked_at IS NULL,
    greatest(max(r.created_at), h.asked_at) DESC NULLS LAST;
END;
$$;

-- Takes a board down for everyone but its owner, or puts it back. Putting it back means
-- it is fine, so its reports are cleared too.
DROP FUNCTION public.admin_hide_board(uuid, boolean);
CREATE FUNCTION public.admin_hide_board(
  p_board uuid, p_hidden boolean, p_reason text DEFAULT NULL
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501';
  END IF;
  IF p_hidden THEN
    INSERT INTO public.hidden_boards (board_id, reported, reason) VALUES (
      p_board,
      EXISTS (SELECT 1 FROM public.board_reports r WHERE r.board_id = p_board),
      nullif(left(btrim(p_reason), 500), '')
    ) ON CONFLICT DO NOTHING;
  ELSE
    DELETE FROM public.hidden_boards h WHERE h.board_id = p_board;
    DELETE FROM public.board_reports r WHERE r.board_id = p_board;
  END IF;
END;
$$;

-- Answers "Ask for another look" with no.
CREATE FUNCTION public.admin_keep_down(p_board uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501';
  END IF;
  UPDATE public.hidden_boards h SET asked_at = NULL, message = NULL, kept_down_at = now()
  WHERE h.board_id = p_board AND h.asked_at IS NOT NULL;
END;
$$;

-- Stops the person who made this board from sharing any board. An admin can't be stopped.
CREATE FUNCTION public.admin_block_sharing(p_board uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501';
  END IF;
  INSERT INTO public.sharing_blocks (user_id, board_name)
  SELECT b.owner_id, b.name FROM public.boards b
  WHERE b.id = p_board AND app_private.shared(b)
    AND NOT EXISTS (SELECT 1 FROM public.user_roles a
      WHERE a.user_id = b.owner_id AND a.role = 'admin')
  ON CONFLICT DO NOTHING;
END;
$$;

-- Who can't share, without saying who they are.
CREATE FUNCTION public.admin_sharing_blocks()
RETURNS TABLE (id uuid, board_name text, created_at timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY SELECT s.id, s.board_name, s.created_at
  FROM public.sharing_blocks s ORDER BY s.created_at DESC;
END;
$$;

CREATE FUNCTION public.admin_unblock_sharing(p_block uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501';
  END IF;
  DELETE FROM public.sharing_blocks s WHERE s.id = p_block;
END;
$$;

REVOKE ALL ON FUNCTION
  public.ask_for_another_look(uuid, text), public.admin_boards(),
  public.admin_hide_board(uuid, boolean, text), public.admin_keep_down(uuid),
  public.admin_block_sharing(uuid), public.admin_sharing_blocks(),
  public.admin_unblock_sharing(uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION
  public.ask_for_another_look(uuid, text), public.admin_boards(),
  public.admin_hide_board(uuid, boolean, text), public.admin_keep_down(uuid),
  public.admin_block_sharing(uuid), public.admin_sharing_blocks(),
  public.admin_unblock_sharing(uuid)
  TO authenticated;
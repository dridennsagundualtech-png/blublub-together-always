-- "Open when…" letters and the weekly check-in (added 2027-01-01, owner's request).
-- Safe to run again: everything is created only if it is missing.

-- ── Letters ─────────────────────────────────────────────────────────────────
-- The envelope (who it is for, its title, when it may be opened) is visible to both partners.
-- The words live in letter_bodies, which the database only hands to the reader once the letter
-- may be opened: on its date, or any time for an "open when…" letter. The writer always can.
CREATE TABLE IF NOT EXISTS public.letters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  couple_id uuid NOT NULL REFERENCES public.couples(id) ON DELETE CASCADE,
  created_by uuid NOT NULL DEFAULT auth.uid(),
  recipient_id uuid NOT NULL,
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 120),
  unlock_kind text NOT NULL CHECK (unlock_kind IN ('date', 'moment')),
  unlock_on date,
  opened_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (unlock_kind = 'moment' OR unlock_on IS NOT NULL)
);

CREATE TABLE IF NOT EXISTS public.letter_bodies (
  letter_id uuid PRIMARY KEY REFERENCES public.letters(id) ON DELETE CASCADE,
  couple_id uuid NOT NULL REFERENCES public.couples(id) ON DELETE CASCADE,
  body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 20000)
);

CREATE INDEX IF NOT EXISTS letters_couple_idx ON public.letters (couple_id, created_at DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.letters TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.letter_bodies TO authenticated;
GRANT ALL ON public.letters TO service_role;
GRANT ALL ON public.letter_bodies TO service_role;
ALTER TABLE public.letters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.letter_bodies ENABLE ROW LEVEL SECURITY;

-- May this letter be read by the person asking? (The date is judged generously, so that a
-- letter for "the 14th" opens at midnight on the 14th wherever on Earth the couple is; the app
-- itself waits for the reader's own midnight.)
CREATE OR REPLACE FUNCTION public.letter_is_open(_letter_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.letters l
    WHERE l.id = _letter_id
      AND l.couple_id = public.current_couple_id()
      AND (
        l.created_by = auth.uid()
        OR l.unlock_kind = 'moment'
        OR l.unlock_on <= (now() + interval '14 hours')::date
      )
  )
$$;

-- The reader marks a letter opened (the writer sees "opened"); nothing else can be changed by
-- the reader.
CREATE OR REPLACE FUNCTION public.open_letter(_letter_id uuid)
RETURNS void LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = public AS $$
  UPDATE public.letters
  SET opened_at = COALESCE(opened_at, now())
  WHERE id = _letter_id
    AND recipient_id = auth.uid()
    AND public.letter_is_open(_letter_id)
$$;
GRANT EXECUTE ON FUNCTION public.letter_is_open(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.open_letter(uuid) TO authenticated;

DO $$ BEGIN
  CREATE POLICY "couple sees letters" ON public.letters FOR SELECT TO authenticated
    USING (couple_id = public.current_couple_id());
  CREATE POLICY "writer adds letters" ON public.letters FOR INSERT TO authenticated
    WITH CHECK (couple_id = public.current_couple_id() AND created_by = auth.uid());
  CREATE POLICY "writer changes letters" ON public.letters FOR UPDATE TO authenticated
    USING (couple_id = public.current_couple_id() AND created_by = auth.uid())
    WITH CHECK (couple_id = public.current_couple_id() AND created_by = auth.uid());
  CREATE POLICY "writer removes letters" ON public.letters FOR DELETE TO authenticated
    USING (couple_id = public.current_couple_id() AND created_by = auth.uid());

  CREATE POLICY "read when open" ON public.letter_bodies FOR SELECT TO authenticated
    USING (couple_id = public.current_couple_id() AND public.letter_is_open(letter_id));
  CREATE POLICY "writer adds words" ON public.letter_bodies FOR INSERT TO authenticated
    WITH CHECK (
      couple_id = public.current_couple_id()
      AND EXISTS (SELECT 1 FROM public.letters l WHERE l.id = letter_id AND l.created_by = auth.uid())
    );
  CREATE POLICY "writer changes words" ON public.letter_bodies FOR UPDATE TO authenticated
    USING (EXISTS (SELECT 1 FROM public.letters l WHERE l.id = letter_id AND l.created_by = auth.uid()))
    WITH CHECK (couple_id = public.current_couple_id());
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DROP TRIGGER IF EXISTS set_updated_at ON public.letters;
CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.letters
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ── Weekly check-in ─────────────────────────────────────────────────────────
-- One answer per person per week (the Monday it starts on).
CREATE TABLE IF NOT EXISTS public.checkins (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  couple_id uuid NOT NULL REFERENCES public.couples(id) ON DELETE CASCADE,
  created_by uuid NOT NULL DEFAULT auth.uid(),
  week_start date NOT NULL,
  closeness smallint NOT NULL CHECK (closeness BETWEEN 1 AND 5),
  went_well text NOT NULL DEFAULT '' CHECK (char_length(went_well) <= 1000),
  need text NOT NULL DEFAULT '' CHECK (char_length(need) <= 1000),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (couple_id, created_by, week_start)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.checkins TO authenticated;
GRANT ALL ON public.checkins TO service_role;
ALTER TABLE public.checkins ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  CREATE POLICY "couple sees check-ins" ON public.checkins FOR SELECT TO authenticated
    USING (couple_id = public.current_couple_id());
  CREATE POLICY "own check-in" ON public.checkins FOR INSERT TO authenticated
    WITH CHECK (couple_id = public.current_couple_id() AND created_by = auth.uid());
  CREATE POLICY "own check-in changes" ON public.checkins FOR UPDATE TO authenticated
    USING (couple_id = public.current_couple_id() AND created_by = auth.uid())
    WITH CHECK (couple_id = public.current_couple_id() AND created_by = auth.uid());
  CREATE POLICY "own check-in removal" ON public.checkins FOR DELETE TO authenticated
    USING (couple_id = public.current_couple_id() AND created_by = auth.uid());
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DROP TRIGGER IF EXISTS set_updated_at ON public.checkins;
CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.checkins
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

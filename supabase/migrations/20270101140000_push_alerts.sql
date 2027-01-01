-- Message alerts when the app is closed (added 2027-01-01, owner's request).
-- Phones register their Firebase address in device_tokens (through register_device). When a
-- message (taps included) or a letter arrives, a trigger asks the "push" Edge Function to send
-- the alert, but only when the person it's for has a phone registered, so nothing runs until
-- Firebase is set up. The request is queued by pg_net: sending never slows down or blocks
-- saving the message, and any failure there is ignored. The function sends at most one alert
-- per message or letter (push_log). Safe to run again.

CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;

CREATE TABLE IF NOT EXISTS public.device_tokens (
  token text PRIMARY KEY CHECK (char_length(token) BETWEEN 20 AND 4096),
  user_id uuid NOT NULL,
  couple_id uuid REFERENCES public.couples(id) ON DELETE CASCADE,
  platform text NOT NULL DEFAULT 'android',
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS device_tokens_user_idx ON public.device_tokens (user_id);
CREATE INDEX IF NOT EXISTS device_tokens_couple_idx ON public.device_tokens (couple_id);
ALTER TABLE public.device_tokens ENABLE ROW LEVEL SECURITY;
GRANT SELECT, DELETE ON public.device_tokens TO authenticated;
GRANT ALL ON public.device_tokens TO service_role;
DO $$ BEGIN
  CREATE POLICY "own devices" ON public.device_tokens FOR SELECT TO authenticated
    USING (user_id = auth.uid());
  CREATE POLICY "remove own devices" ON public.device_tokens FOR DELETE TO authenticated
    USING (user_id = auth.uid());
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- A phone registers (or re-registers) its address; a phone that changed hands moves to the
-- person now signed in on it.
CREATE OR REPLACE FUNCTION public.register_device(_token text, _platform text DEFAULT 'android')
RETURNS void LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL THEN RETURN; END IF;
  INSERT INTO public.device_tokens (token, user_id, couple_id, platform, updated_at)
  VALUES (_token, auth.uid(), public.current_couple_id(), left(_platform, 20), now())
  ON CONFLICT (token) DO UPDATE
    SET user_id = EXCLUDED.user_id, couple_id = EXCLUDED.couple_id,
        platform = EXCLUDED.platform, updated_at = now();
END $$;
GRANT EXECUTE ON FUNCTION public.register_device(text, text) TO authenticated;

-- Which messages and letters already had their alert (only the Edge Function uses it).
CREATE TABLE IF NOT EXISTS public.push_log (
  kind text NOT NULL,
  ref uuid NOT NULL,
  sent_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (kind, ref)
);
ALTER TABLE public.push_log ENABLE ROW LEVEL SECURITY;
GRANT ALL ON public.push_log TO service_role;

CREATE OR REPLACE FUNCTION public.notify_push()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions AS $$
DECLARE wanted boolean := false;
BEGIN
  BEGIN
    IF TG_TABLE_NAME = 'messages' THEN
      SELECT EXISTS (
        SELECT 1 FROM public.device_tokens d
        WHERE d.couple_id = NEW.couple_id AND d.user_id <> NEW.created_by
      ) INTO wanted;
    ELSIF TG_TABLE_NAME = 'letters' THEN
      SELECT EXISTS (SELECT 1 FROM public.device_tokens d WHERE d.user_id = NEW.recipient_id)
        INTO wanted;
    END IF;
    IF wanted THEN
      PERFORM net.http_post(
        url := 'https://gwanqnpeuzruzuwksfsp.supabase.co/functions/v1/push',
        body := jsonb_build_object('table', TG_TABLE_NAME, 'id', NEW.id),
        headers := '{"Content-Type": "application/json"}'::jsonb,
        timeout_milliseconds := 8000
      );
    END IF;
  EXCEPTION WHEN OTHERS THEN
    NULL; -- an alert must never stop a message from being saved
  END;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS push_on_message ON public.messages;
CREATE TRIGGER push_on_message AFTER INSERT ON public.messages
  FOR EACH ROW EXECUTE FUNCTION public.notify_push();
DROP TRIGGER IF EXISTS push_on_letter ON public.letters;
CREATE TRIGGER push_on_letter AFTER INSERT ON public.letters
  FOR EACH ROW EXECUTE FUNCTION public.notify_push();

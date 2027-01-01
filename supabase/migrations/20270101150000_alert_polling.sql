-- Message alerts without Firebase (added 2027-01-01, owner's choice: "build the supabase only
-- version"). Each phone keeps a random alert key; about every 15 minutes Android lets the app
-- ask pending_alerts(key, since) for partner messages, taps and letters that arrived since then
-- and are still unread, and shows them itself. The key is stored here only as a SHA-256
-- fingerprint, works for nothing else, and is removed when the phone signs out.
-- Safe to run again.

CREATE TABLE IF NOT EXISTS public.alert_devices (
  key_hash text PRIMARY KEY,
  user_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_check timestamptz
);
CREATE INDEX IF NOT EXISTS alert_devices_user_idx ON public.alert_devices (user_id);
ALTER TABLE public.alert_devices ENABLE ROW LEVEL SECURITY; -- no policies: only the functions below
GRANT ALL ON public.alert_devices TO service_role;

-- The signed-in person registers this phone's key (a phone that changed hands moves to them).
-- At most five phones per person: the oldest drop off.
CREATE OR REPLACE FUNCTION public.register_alert_device(_key text)
RETURNS void LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public, extensions AS $$
DECLARE h text;
BEGIN
  IF auth.uid() IS NULL OR _key IS NULL OR char_length(_key) < 32 THEN RETURN; END IF;
  h := encode(extensions.digest(_key, 'sha256'), 'hex');
  INSERT INTO public.alert_devices (key_hash, user_id) VALUES (h, auth.uid())
  ON CONFLICT (key_hash) DO UPDATE SET user_id = EXCLUDED.user_id;
  DELETE FROM public.alert_devices
  WHERE user_id = auth.uid()
    AND key_hash NOT IN (
      SELECT key_hash FROM public.alert_devices WHERE user_id = auth.uid()
      ORDER BY created_at DESC LIMIT 5
    );
END $$;

-- Signing out forgets the phone (needs only the key, so it also works after the session ended).
CREATE OR REPLACE FUNCTION public.unregister_alert_device(_key text)
RETURNS void LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = public, extensions AS $$
  DELETE FROM public.alert_devices WHERE key_hash = encode(extensions.digest(_key, 'sha256'), 'hex')
$$;

-- What the phone may show: the partner's unread messages (taps included) and new letters for
-- this person, newer than `_since` and at most two days old, oldest first, at most 20.
CREATE OR REPLACE FUNCTION public.pending_alerts(_key text, _since timestamptz)
RETURNS TABLE (kind text, ref uuid, sender text, body text, route text, at timestamptz)
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public, extensions AS $$
DECLARE h text; uid uuid; cid uuid; since timestamptz;
BEGIN
  IF _key IS NULL OR char_length(_key) < 32 THEN RETURN; END IF;
  h := encode(extensions.digest(_key, 'sha256'), 'hex');
  SELECT a.user_id INTO uid FROM public.alert_devices a WHERE a.key_hash = h;
  IF uid IS NULL THEN RETURN; END IF;
  UPDATE public.alert_devices SET last_check = now() WHERE key_hash = h;
  SELECT p.couple_id INTO cid FROM public.profiles p WHERE p.id = uid;
  IF cid IS NULL THEN RETURN; END IF;
  since := greatest(coalesce(_since, now()), now() - interval '2 days');
  RETURN QUERY
  SELECT * FROM (
    SELECT 'message'::text, m.id, coalesce(p.display_name, 'Your partner'),
           CASE WHEN m.audio_path IS NOT NULL THEN 'Sent you a voice note'
                ELSE left(regexp_replace(coalesce(m.body, ''), '^\[tap:[a-z]+\]\s*', ''), 180) END,
           '/chat'::text, m.created_at
    FROM public.messages m LEFT JOIN public.profiles p ON p.id = m.created_by
    WHERE m.couple_id = cid AND m.created_by <> uid AND m.read_at IS NULL AND m.created_at > since
    UNION ALL
    SELECT 'letter'::text, l.id, coalesce(p.display_name, 'Your partner'), l.title,
           '/letters'::text, l.created_at
    FROM public.letters l LEFT JOIN public.profiles p ON p.id = l.created_by
    WHERE l.recipient_id = uid AND l.couple_id = cid AND l.created_at > since
  ) x
  ORDER BY 6
  LIMIT 20;
END $$;

REVOKE ALL ON FUNCTION public.register_alert_device(text) FROM public;
REVOKE ALL ON FUNCTION public.unregister_alert_device(text) FROM public;
REVOKE ALL ON FUNCTION public.pending_alerts(text, timestamptz) FROM public;
GRANT EXECUTE ON FUNCTION public.register_alert_device(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.unregister_alert_device(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pending_alerts(text, timestamptz) TO anon, authenticated;

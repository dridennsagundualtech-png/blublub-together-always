/**
 * "Thinking of you" taps: one tap sends your partner a cat sticker with a few words. A tap is a
 * chat message whose text starts with a marker ("[tap:miss] Miss you"), so it needs no table of
 * its own, shows up in the chat, the alerts and the widgets, and older app versions still show
 * the words. Everywhere the text is shown, `messageText()` removes the marker.
 */
import { useEffect, useRef } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter, useRouterState } from "@tanstack/react-router";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { FEELING_BY_KEY } from "@/lib/feelings";
import { useAuthUser, useCoupleId, usePartner } from "@/lib/session";

export type Tap = { key: string; label: string; feeling: string };

export const TAPS: Tap[] = [
  { key: "thinking", label: "Thinking of you", feeling: "in-love" },
  { key: "miss", label: "Miss you", feeling: "missing-you" },
  { key: "hug", label: "Sending a hug", feeling: "need-a-hug" },
  { key: "proud", label: "Proud of you", feeling: "proud" },
  { key: "thanks", label: "Thank you", feeling: "grateful" },
  { key: "night", label: "Sleep well", feeling: "sleepy" },
];

const TAP_BY_KEY = new Map(TAPS.map((t) => [t.key, t]));
const MARK = /^\[tap:([a-z]+)\]\s*/;

/** The message text for a tap. */
export const tapBody = (t: Tap) => `[tap:${t.key}] ${t.label}`;

/** The tap a message is, if it is one. */
export function parseTap(body: string | null | undefined): Tap | null {
  const m = MARK.exec(body ?? "");
  return m ? (TAP_BY_KEY.get(m[1]!) ?? null) : null;
}

/** A message's words as people should read them (a tap's marker removed). */
export function messageText(body: string | null | undefined): string {
  return (body ?? "").replace(MARK, "");
}

/** The cat sticker picture of a tap. */
export const tapPicture = (t: Tap) => FEELING_BY_KEY.get(t.feeling)?.url ?? "";

/** Sends a tap to your partner as a chat message. */
export function useSendTap() {
  const coupleId = useCoupleId();
  const { data: user } = useAuthUser();
  const partner = usePartner();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (t: Tap) => {
      if (!coupleId || !user) throw new Error("Sign in first");
      const { error } = await supabase.from("messages").insert({
        couple_id: coupleId,
        created_by: user.id,
        body: tapBody(t),
      });
      if (error) throw error;
      return t;
    },
    onSuccess: (t) => {
      toast.success(`Sent “${t.label}” to ${partner?.display_name ?? "your partner"}`);
      void qc.invalidateQueries({ queryKey: ["messages", coupleId] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

/**
 * The home-screen widget's buttons open the app at an address ending in "?tap=miss": this sends
 * that tap once, then removes it from the address so going back doesn't send it again.
 */
export function useTapFromLink() {
  const router = useRouter();
  const searchStr = useRouterState({ select: (s) => s.location.searchStr });
  const coupleId = useCoupleId();
  const { data: user } = useAuthUser();
  const send = useSendTap();
  const done = useRef<string | null>(null);
  useEffect(() => {
    const key = new URLSearchParams(searchStr).get("tap");
    if (!key || !coupleId || !user) return;
    const tap = TAP_BY_KEY.get(key);
    const stamp = `${key}@${searchStr}`;
    if (done.current === stamp) return;
    done.current = stamp;
    if (tap) send.mutate(tap);
    const loc = router.state.location;
    const { tap: _drop, ...rest } = (loc.search ?? {}) as Record<string, unknown>;
    void router.navigate({ to: loc.pathname, search: rest as never, replace: true });
  }, [searchStr, coupleId, user, send, router]);
}

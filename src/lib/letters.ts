/**
 * "Open when…" letters: a letter sealed until a date ("open on our anniversary") or until the
 * right moment ("open when you miss me"). The envelopes are in `letters`; the words in
 * `letter_bodies`, which the database only gives the reader once the letter may be opened.
 */
import { useQuery } from "@tanstack/react-query";
import { todayISO } from "@/lib/badges";
import { extra, type LetterRow } from "@/lib/extra-db";
import { useAuthUser, useCoupleId } from "@/lib/session";

/** Ready-made "open when…" moments (the writer can also write their own). */
export const MOMENTS = [
  "you miss me",
  "you can't sleep",
  "you feel down",
  "we've had a fight",
  "you need a laugh",
  "you're proud of yourself",
  "you're far away from me",
  "it's a really bad day",
];

export function useLetters() {
  const coupleId = useCoupleId();
  return useQuery({
    queryKey: ["letters", coupleId],
    enabled: !!coupleId,
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await extra
        .from("letters")
        .select("*")
        .eq("couple_id", coupleId!)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as LetterRow[];
    },
  });
}

/** May the reader open it now? (By the reader's own date: it opens at their midnight.) */
export function isOpenable(l: LetterRow, today = todayISO()) {
  return l.unlock_kind === "moment" || (!!l.unlock_on && l.unlock_on <= today);
}

/** Letters for me that can be opened and haven't been yet (Home and the menu show them). */
export function useReadyLetters() {
  const { data: user } = useAuthUser();
  const { data } = useLetters();
  return (data ?? []).filter(
    (l) => l.recipient_id === user?.id && !l.opened_at && l.unlock_kind === "date" && isOpenable(l),
  );
}

export function daysUntil(date: string, today = todayISO()) {
  return Math.round(
    (Date.parse(`${date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000,
  );
}

export const longDate = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

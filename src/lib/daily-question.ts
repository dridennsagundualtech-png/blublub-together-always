/**
 * Which question is "today's question" — shared by the Questions screen and the phone app's
 * reminders and home-screen widget, so they always agree.
 */
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type QuestionRow = {
  id: string;
  prompt: string;
  day_index?: number | null;
  occasion?: string | null;
};

/** Who the day is special for — anniversary / birthdays. */
export type OccasionCtx = {
  anniversary?: string | null;
  myBirthday?: string | null;
  partnerBirthday?: string | null;
};

function dayNumberFor(date: string) {
  return Math.floor(Date.parse(`${date}T00:00:00Z`) / 86_400_000);
}

const mmdd = (iso?: string | null) => (iso ? iso.slice(5, 10) : null);

/** All questions. `staleTime`: how long a fetched copy is used before asking again. */
export function useQuestionBank(options: { staleTime?: number; enabled?: boolean } = {}) {
  return useQuery({
    queryKey: ["question-bank"],
    staleTime: options.staleTime ?? 0,
    enabled: options.enabled ?? true,
    queryFn: async () => {
      const { data, error } = await supabase.from("questions").select("*").order("day_index");
      if (error) throw error;
      return (data ?? []) as QuestionRow[];
    },
  });
}

/** Keys of the special buckets that apply to this date, most specific first. */
function occasionKeysFor(date: string, ctx?: OccasionCtx) {
  const keys: string[] = [];
  const d = mmdd(date);
  if (ctx?.myBirthday && mmdd(ctx.myBirthday) === d) keys.push("birthday");
  if (ctx?.partnerBirthday && mmdd(ctx.partnerBirthday) === d) keys.push("partner-birthday");
  if (ctx?.anniversary && mmdd(ctx.anniversary) === d) keys.push("anniversary");
  if (d) keys.push(d);
  return keys;
}

/** The question for a day ("YYYY-MM-DD"): a special one on birthdays and anniversaries. */
export function questionFor(bank: QuestionRow[] | undefined, date: string, ctx?: OccasionCtx) {
  if (!bank || bank.length === 0) return null;
  const n = dayNumberFor(date);
  for (const key of occasionKeysFor(date, ctx)) {
    const pool = bank.filter((q) => q.occasion === key);
    if (pool.length > 0) return pool[Math.abs(Math.floor(n / 365)) % pool.length]!;
  }
  const general = bank.filter((q) => !q.occasion);
  const pool = general.length > 0 ? general : bank;
  return pool[((n % pool.length) + pool.length) % pool.length]!;
}

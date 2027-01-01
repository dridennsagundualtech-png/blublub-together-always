/**
 * "On this day": photos taken on today's date in earlier years, on Home and at the top of the
 * Memories feed. One small request (the same day in each of the last 15 years), one batched
 * request for the photo links, cached for an hour; shows nothing when there is nothing.
 */
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { CalendarHeart } from "@/components/icons";
import { supabase } from "@/integrations/supabase/client";
import { todayISO } from "@/lib/badges";
import { useCoupleId } from "@/lib/session";
import { signedUrls } from "@/lib/signed-urls";

type PastPhoto = {
  id: string;
  caption: string | null;
  taken_on: string;
  url: string | null;
  yearsAgo: number;
};

function useOnThisDay() {
  const coupleId = useCoupleId();
  const today = todayISO();
  return useQuery({
    queryKey: ["on-this-day", coupleId, today],
    enabled: !!coupleId,
    staleTime: 60 * 60 * 1000,
    queryFn: async (): Promise<PastPhoto[]> => {
      const year = Number(today.slice(0, 4));
      const monthDay = today.slice(4); // "-MM-DD"
      const days = Array.from({ length: 15 }, (_, i) => `${year - 1 - i}${monthDay}`).filter(
        // 29 February only exists in leap years (elsewhere it would roll over to 1 March)
        (d) => new Date(`${d}T00:00:00Z`).toISOString().slice(0, 10) === d,
      );
      const { data, error } = await supabase
        .from("photos")
        .select("id, caption, taken_on, storage_path")
        .eq("couple_id", coupleId!)
        .in("taken_on", days)
        .not("storage_path", "is", null)
        .order("taken_on", { ascending: false })
        .limit(6);
      if (error) throw error;
      const rows = data ?? [];
      const urls = await signedUrls(
        "photos",
        rows.map((r) => r.storage_path!),
      );
      return rows.map((r) => ({
        id: r.id,
        caption: r.caption,
        taken_on: r.taken_on,
        url: urls.get(r.storage_path!) ?? null,
        yearsAgo: year - Number(r.taken_on.slice(0, 4)),
      }));
    },
  });
}

const ago = (n: number) => (n === 1 ? "1 year ago" : `${n} years ago`);

/** The card: a heading that says how long ago, and a row of the photos. */
export function OnThisDay({
  className = "",
  asListItem = false,
}: {
  className?: string;
  /** Inside a list (the feed): wrapped in an <li>, and nothing at all when empty. */
  asListItem?: boolean;
}) {
  const { data } = useOnThisDay();
  if (!data?.length) return null;
  const years = [...new Set(data.map((p) => p.yearsAgo))].sort((a, b) => a - b);
  const heading =
    years.length === 1 ? `${ago(years[0]!)} today` : `${years.length} years of this day`;
  const card = (
    <section className={`card-soft overflow-hidden p-4 ${className}`} aria-label="On this day">
      <div className="mb-3 flex items-center gap-2">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary/12 text-primary">
          <CalendarHeart className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-muted-foreground">On this day</p>
          <p className="truncate font-display text-base font-bold leading-tight">{heading}</p>
        </div>
      </div>
      <div className="-mx-4 flex gap-2.5 overflow-x-auto px-4 pb-1" data-no-page-swipe>
        {data.map((p) => (
          <Link
            key={p.id}
            to="/photos"
            search={{ view: "feed" }}
            className="press w-[7.5rem] shrink-0"
          >
            {p.url ? (
              <img
                src={p.url}
                alt={p.caption || `A memory from ${ago(p.yearsAgo)}`}
                loading="lazy"
                className="aspect-square w-full rounded-2xl bg-muted object-cover"
              />
            ) : (
              <span className="block aspect-square w-full rounded-2xl bg-muted" />
            )}
            <span className="mt-1.5 block truncate text-xs font-semibold">
              {p.caption || "A memory"}
            </span>
            <span className="block text-[11px] text-muted-foreground">{ago(p.yearsAgo)}</span>
          </Link>
        ))}
      </div>
    </section>
  );
  return asListItem ? <li>{card}</li> : card;
}

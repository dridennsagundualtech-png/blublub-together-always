/**
 * Home, laid out for the Modern style: the day's question itself up front, both feelings as
 * short rows (with the cat stickers), what's next as one list, a row of recent memories and the
 * two shortcuts. The data comes from Home (routes/_authenticated/index.tsx); only the question's
 * text and the extra memories are read here, and only while this layout is on screen.
 */
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import {
  CalendarDays,
  ChevronRight,
  Heart,
  ImagePlus,
  ListChecks,
  MapPin,
  Plus,
  Sparkles,
  UtensilsCrossed,
} from "@/components/icons";
import { supabase } from "@/integrations/supabase/client";
import { NotificationBell } from "@/components/NotificationBell";
import { NotificationPrompt } from "@/components/NotificationPrompt";
import type { FeelingRow } from "@/components/FeelingTile";
import { FEELING_BY_KEY, decodeFeeling } from "@/lib/feelings";
import { timeAgo } from "@/lib/location";
import { questionFor, useQuestionBank, type OccasionCtx } from "@/lib/daily-question";
import { signedUrls } from "@/lib/signed-urls";
import { OnThisDay } from "@/components/OnThisDay";
import { TapRow } from "@/components/TapRow";
import { LetterReady } from "@/components/LetterReady";

export type UpNext = {
  key: string;
  date: string;
  time?: string | null | undefined;
  title: string;
  who?: string | undefined;
};

export type ModernHomeProps = {
  coupleId: string | null | undefined;
  today: string;
  greeting: string;
  name: string | null | undefined;
  partnerName: string;
  hasPartner: boolean;
  days: number | null;
  untilAnniversary: number | null;
  occasion: OccasionCtx;
  iAnswered: boolean;
  partnerAnswered: boolean;
  questionBadge: boolean;
  theirFeel: FeelingRow;
  myFeel: FeelingRow;
  upNext: UpNext[];
  todoDone: number;
  todoTotal: number;
  bucketDone: number;
  bucketTotal: number;
};

export function ModernHome(p: ModernHomeProps) {
  const { data: bank } = useQuestionBank({ staleTime: 60 * 60 * 1000 });
  const question = questionFor(bank, p.today, p.occasion);

  const { data: photos } = useQuery({
    queryKey: ["home-recent-photos", p.coupleId],
    enabled: !!p.coupleId,
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("photos")
        .select("id, caption, taken_on, storage_path")
        .eq("couple_id", p.coupleId!)
        .not("storage_path", "is", null)
        .order("taken_on", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(3);
      if (error) throw error;
      const rows = data ?? [];
      // One request for all three links (and none while they are remembered)
      const urls = await signedUrls(
        "photos",
        rows.map((r) => r.storage_path!),
      );
      return rows.map((r) => ({ ...r, url: urls.get(r.storage_path!) ?? null }));
    },
  });

  const both = p.iAnswered && p.partnerAnswered;
  const status = both
    ? "You both answered"
    : p.iAnswered
      ? `Waiting for ${p.partnerName}`
      : p.partnerAnswered
        ? `${p.partnerName} answered`
        : "Answer together today";
  const hint = both
    ? "See what you both wrote"
    : p.iAnswered
      ? `You'll see ${p.partnerName}'s answer when it's in`
      : p.partnerAnswered
        ? `Answer to see what ${p.partnerName} wrote`
        : `${p.partnerName} sees yours once they answer too`;
  const cta = both ? "Open" : p.iAnswered ? "View" : "Answer";

  const together = [
    p.days !== null ? `Day ${p.days} together` : null,
    p.untilAnniversary === null
      ? null
      : p.untilAnniversary === 0
        ? "your anniversary is today"
        : `${p.untilAnniversary} ${p.untilAnniversary === 1 ? "day" : "days"} to your anniversary`,
  ].filter(Boolean);

  const todoLeft = p.todoTotal - p.todoDone;

  return (
    <div className="pb-4">
      {/* Greeting */}
      <div className="flex items-start justify-between gap-3 pt-2">
        <div className="min-w-0">
          <h2 className="font-display text-[2rem] leading-[1.08] text-foreground">
            {p.greeting}
            {p.name ? `, ${p.name}` : ""}
          </h2>
          {together.length ? (
            <p className="mt-2 text-[0.95rem] text-muted-foreground first-letter:uppercase">
              {together.join(" · ")}
            </p>
          ) : null}
        </div>
        <NotificationBell className="mt-1 shrink-0" />
      </div>

      <NotificationPrompt />

      <LetterReady className="mt-5" />

      {/* Today's question: the question itself, and one clear action */}
      <Link
        to="/questions"
        className="card-raised press relative mt-6 block p-5"
        data-theme-box="home-question"
      >
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.8rem] font-semibold text-muted-foreground">
          Today&apos;s question
          <span className="inline-flex items-center gap-1.5 text-primary">
            <span className="size-1.5 rounded-full bg-primary" aria-hidden="true" />
            {status}
          </span>
        </span>
        <span className="mt-3 block font-display text-[1.32rem] leading-snug text-foreground">
          {question?.prompt ?? "Today's question is on its way"}
        </span>
        <span className="mt-4 flex items-center justify-between gap-4">
          <span className="text-sm text-muted-foreground">{hint}</span>
          <span className="inline-flex h-11 shrink-0 items-center rounded-xl bg-primary px-5 text-[0.95rem] font-semibold text-primary-foreground">
            {cta}
          </span>
        </span>
        {p.questionBadge ? (
          <span className="absolute right-4 top-4 size-2.5 rounded-full bg-primary" />
        ) : null}
      </Link>

      {/* Feelings: one line each, with the cat stickers */}
      <Section title="Feelings" link={{ to: "/cooldown", label: "Share yours" }}>
        <FeelingLine
          row={p.theirFeel}
          title={(f) => `${p.partnerName} feels ${f}`}
          empty={{
            title: "Nothing shared yet",
            detail: `When ${p.partnerName} shares, it shows here`,
          }}
        />
        <FeelingLine
          row={p.myFeel}
          mine
          title={(f) => `You feel ${f}`}
          empty={{ title: "How are you feeling?", detail: `${p.partnerName} sees it right away` }}
        />
      </Section>

      {/* One-tap cats */}
      {p.hasPartner ? (
        <section className="mt-8">
          <h3
            className="mb-2 text-[0.8rem] font-semibold text-muted-foreground"
            style={{ fontFamily: "var(--font-sans)", letterSpacing: "0.01em" }}
          >
            Send {p.partnerName} a little something
          </h3>
          <TapRow />
        </section>
      ) : null}

      {/* Up next: plans, then the shared lists */}
      <Section title="Up next" link={{ to: "/calendar", label: "Calendar" }}>
        {p.upNext.length ? (
          p.upNext.map((e) => (
            <Row
              key={e.key}
              to="/calendar"
              lead={<When date={e.date} time={e.time} today={p.today} />}
              title={e.title}
              detail={e.who}
            />
          ))
        ) : (
          <Row
            to="/calendar"
            lead={<Square icon={<CalendarDays className="size-5" />} />}
            title="Nothing planned yet"
            detail="Add a date night, a trip or a reminder"
          />
        )}
        <Row
          to="/todos"
          lead={<Square icon={<ListChecks className="size-5" />} />}
          title={
            p.todoTotal === 0
              ? "No to-dos yet"
              : todoLeft === 0
                ? "All to-dos done"
                : `${todoLeft} ${todoLeft === 1 ? "to-do" : "to-dos"} left`
          }
          detail={p.todoTotal ? `${p.todoDone} of ${p.todoTotal} done` : "Your shared list"}
        />
        <Row
          to="/bucket"
          lead={<Square icon={<Sparkles className="size-5" />} />}
          title="Bucket list"
          detail={
            p.bucketTotal
              ? `${p.bucketDone} of ${p.bucketTotal} done`
              : "Dream something up together"
          }
        />
      </Section>

      <OnThisDay className="mt-8" />

      {/* Memories */}
      <Section title="Memories" link={{ to: "/photos", label: "All", search: { view: "feed" } }}>
        {photos?.length ? (
          <div className="-mr-5 flex gap-2.5 overflow-x-auto pb-1 pr-5 pt-1" data-no-page-swipe>
            {photos.map((ph) => (
              <Link
                key={ph.id}
                to="/photos"
                search={{ view: "feed" }}
                className="press w-[8.25rem] shrink-0"
              >
                <img
                  src={ph.url ?? undefined}
                  alt={ph.caption || "A memory"}
                  className="aspect-[4/5] w-full rounded-2xl bg-muted object-cover"
                  loading="lazy"
                />
                <span className="mt-2 block truncate text-sm font-semibold text-foreground">
                  {ph.caption || "A memory"}
                </span>
                <span className="block text-xs text-muted-foreground">
                  {new Date(`${ph.taken_on}T00:00:00`).toLocaleDateString(undefined, {
                    day: "numeric",
                    month: "short",
                  })}
                </span>
              </Link>
            ))}
          </div>
        ) : (
          <Row
            to="/photos"
            lead={<Square icon={<ImagePlus className="size-5" />} />}
            title="Add your first memory"
            detail="Photos you both add show up here"
          />
        )}
      </Section>

      {/* For you both */}
      <Section title="For you both">
        <Row
          to="/food"
          lead={<Square icon={<UtensilsCrossed className="size-5" />} />}
          title="Food roulette"
          detail="Can't decide what to eat? Spin for it"
        />
        <Row
          to="/map"
          lead={<Square icon={<MapPin className="size-5" />} />}
          title="Where we are"
          detail="Shared location"
        />
      </Section>

      {!p.hasPartner ? (
        <Link
          to="/profile"
          className="press mt-6 flex h-12 items-center justify-center gap-2 rounded-xl bg-primary text-[0.95rem] font-semibold text-primary-foreground"
        >
          <Heart className="size-4" />
          Pair with partner
        </Link>
      ) : null}
    </div>
  );
}

function Section({
  title,
  link,
  children,
}: {
  title: string;
  link?: { to: string; label: string; search?: Record<string, string> };
  children: ReactNode;
}) {
  return (
    <section className="mt-8">
      <div className="mb-1 flex items-baseline justify-between">
        <h3
          className="text-[0.8rem] font-semibold text-muted-foreground"
          style={{ fontFamily: "var(--font-sans)", letterSpacing: "0.01em" }}
        >
          {title}
        </h3>
        {link ? (
          <Link
            to={link.to}
            {...(link.search ? { search: link.search as never } : {})}
            className="press -mr-2 px-2 py-2 text-sm font-semibold text-primary"
          >
            {link.label}
          </Link>
        ) : null}
      </div>
      <div className="divide-y divide-border">{children}</div>
    </section>
  );
}

function Row({
  to,
  lead,
  title,
  detail,
}: {
  to: string;
  lead: ReactNode;
  title: string;
  detail?: string | undefined;
}) {
  return (
    <Link to={to} className="press flex min-h-[4.25rem] items-center gap-3.5 py-3">
      {lead}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[0.98rem] font-semibold text-foreground">{title}</span>
        {detail ? (
          <span className="block truncate text-[0.85rem] text-muted-foreground">{detail}</span>
        ) : null}
      </span>
      <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
    </Link>
  );
}

function Square({ icon }: { icon: ReactNode }) {
  return (
    <span className="grid size-11 shrink-0 place-items-center rounded-[0.85rem] bg-muted text-primary">
      {icon}
    </span>
  );
}

/** "8:00 / tonight", "Fri / Jan 2": the time column of the Up next list. */
function When({
  date,
  time,
  today,
}: {
  date: string;
  time?: string | null | undefined;
  today: string;
}) {
  const d = new Date(`${date}T00:00:00`);
  const t = new Date(`${today}T00:00:00`);
  const diff = Math.round((d.getTime() - t.getTime()) / 86_400_000);
  const clock = time
    ? new Date(`${date}T${time}`).toLocaleTimeString(undefined, {
        hour: "numeric",
        minute: "2-digit",
      })
    : null;
  const top =
    diff === 0
      ? (clock ?? "Today")
      : diff === 1
        ? "Tmrw"
        : d.toLocaleDateString(undefined, { weekday: "short" });
  const bottom =
    diff === 0
      ? clock
        ? Number(time!.slice(0, 2)) >= 17
          ? "tonight"
          : "today"
        : ""
      : diff === 1
        ? (clock ?? "")
        : d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  return (
    <span className="w-[4.1rem] shrink-0 tabular-nums">
      <span className="block whitespace-nowrap text-[0.92rem] font-bold leading-tight text-foreground">
        {top}
      </span>
      {bottom ? (
        <span className="block text-xs leading-tight text-muted-foreground">{bottom}</span>
      ) : null}
    </span>
  );
}

function FeelingLine({
  row,
  mine,
  title,
  empty,
}: {
  row: FeelingRow;
  mine?: boolean;
  title: (feeling: string) => string;
  empty: { title: string; detail: string };
}) {
  const decoded = row ? decodeFeeling(row.feeling ?? "") : null;
  const picks = (decoded?.keys ?? [])
    .map((k) => FEELING_BY_KEY.get(k))
    .filter(Boolean)
    .slice(0, 2);
  const label = picks.length
    ? picks.map((f) => f!.label.toLowerCase()).join(" and ")
    : decoded?.text
      ? "something"
      : null;
  const note = decoded?.text?.trim();
  return (
    <Link to="/cooldown" className="press flex min-h-[4.5rem] items-center gap-3.5 py-3">
      <span className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-[0.95rem] bg-muted">
        {picks[0] ? (
          <img
            src={picks[0].url}
            alt={picks[0].label}
            className="size-10 object-contain"
            style={{ imageRendering: "pixelated" }}
          />
        ) : mine ? (
          <Plus className="size-5 text-primary" />
        ) : (
          <Heart className="size-5 text-muted-foreground" />
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[0.98rem] font-semibold text-foreground">
          {row && label ? title(label) : empty.title}
        </span>
        <span className="block truncate text-[0.85rem] text-muted-foreground">
          {row
            ? [note ? `“${note.slice(0, 48)}”` : null, timeAgo(row.created_at)]
                .filter(Boolean)
                .join(" · ")
            : empty.detail}
        </span>
      </span>
      <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
    </Link>
  );
}

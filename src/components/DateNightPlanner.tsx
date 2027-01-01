/**
 * Date night planner: a wishlist of date ideas (yours, or picked from ready-made ones), "Plan it"
 * to put one on a day and time, and afterwards "How was it?" with a photo or a tick.
 *
 * Planning makes an ordinary calendar plan (public.events), so the phone rings the usual
 * reminder an hour before and the countdown widget can show it; the idea remembers that plan
 * (date_ideas.event_id). Deleting the plan from the calendar puts the idea back on the wishlist.
 * Ideas planned the old way (a day only, date_ideas.planned_for) still show.
 */
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { CalendarPlus, Check, ImagePlus, Lock, Plus, Trash2 } from "@/components/icons";
import { Field, PrimaryButton, TextArea, TextInput } from "@/components/ui-kit";
import { supabase } from "@/integrations/supabase/client";
import { todayISO } from "@/lib/badges";
import { extra } from "@/lib/extra-db";
import { useAuthUser, useCoupleId } from "@/lib/session";
import { cn } from "@/lib/utils";

/** Ready-made ideas, one tap to add to the wishlist. */
const INSPIRATION = [
  "Picnic and a sunset walk",
  "Cook a new recipe together",
  "Movie night with a blanket fort",
  "Stargazing",
  "Try a new café",
  "Board games and takeout",
  "A day trip somewhere new",
  "Breakfast in bed",
  "Karaoke night",
  "Paint or draw each other",
  "Museum or gallery",
  "Bike ride",
  "Bake something together",
  "Dance in the living room",
  "Write each other letters",
  "Watch the sunrise",
];

type Idea = {
  id: string;
  title: string;
  notes: string | null;
  planned_for: string | null;
  done: boolean;
  is_private_note: boolean;
  created_by: string;
  event_id: string | null;
};

type Plan = { id: string; event_date: string; event_time: string | null };

const prettyDay = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
const prettyTime = (t: string | null) =>
  t
    ? new Date(`2000-01-01T${t}`).toLocaleTimeString(undefined, {
        hour: "numeric",
        minute: "2-digit",
      })
    : null;

export function DateNightPlanner({ defaultDate }: { defaultDate?: string | undefined }) {
  const coupleId = useCoupleId();
  const { data: user } = useAuthUser();
  const qc = useQueryClient();
  const today = todayISO();
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [intimate, setIntimate] = useState(false);
  const [planning, setPlanning] = useState<string | null>(null);
  const [planDay, setPlanDay] = useState(defaultDate ?? today);
  const [planTime, setPlanTime] = useState("19:00");
  const [showIdeas, setShowIdeas] = useState(false);

  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["date-ideas"] });
    void qc.invalidateQueries({ queryKey: ["derived-dates"] });
    void qc.invalidateQueries({ queryKey: ["events"] });
    void qc.invalidateQueries({ queryKey: ["upcoming-events"] });
  };

  const { data: ideas } = useQuery({
    queryKey: ["date-ideas", coupleId],
    enabled: !!coupleId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("date_ideas")
        .select("*")
        .eq("couple_id", coupleId!)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as Idea[];
    },
  });

  // The calendar plans the ideas became (one small request, only when there are any)
  const planIds = (ideas ?? []).map((i) => i.event_id).filter((x): x is string => !!x);
  const { data: plans } = useQuery({
    queryKey: ["date-idea-plans", coupleId, planIds.join(",")],
    enabled: planIds.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("events")
        .select("id, event_date, event_time")
        .in("id", planIds);
      if (error) throw error;
      return new Map((data ?? []).map((e) => [e.id, e as Plan]));
    },
  });

  const add = useMutation({
    mutationFn: async (idea: { title: string; notes?: string; intimate?: boolean }) => {
      const { error } = await supabase.from("date_ideas").insert({
        couple_id: coupleId!,
        created_by: user!.id,
        title: idea.title.trim(),
        notes: idea.notes?.trim() || null,
        is_private_note: !!idea.intimate,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setTitle("");
      setNotes("");
      refresh();
      toast.success("Added to your date ideas");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const plan = useMutation({
    mutationFn: async (idea: Idea) => {
      if (!planDay) throw new Error("Pick a day");
      const { data, error } = await supabase
        .from("events")
        .insert({
          couple_id: coupleId!,
          created_by: user!.id,
          title: `Date night: ${idea.title}`,
          event_date: planDay,
          event_time: planTime || null,
          kind: "date",
          notes: idea.notes,
        })
        .select("id")
        .single();
      if (error) throw error;
      const { error: linkErr } = await extra
        .from("date_ideas")
        .update({ event_id: data.id, planned_for: null, done: false })
        .eq("id", idea.id);
      if (linkErr) throw linkErr;
    },
    onSuccess: () => {
      setPlanning(null);
      refresh();
      toast.success("Planned. It's on your calendar, with a reminder an hour before.");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const markDone = useMutation({
    mutationFn: async (d: { id: string; done: boolean }) => {
      const { error } = await supabase.from("date_ideas").update({ done: d.done }).eq("id", d.id);
      if (error) throw error;
    },
    onSuccess: refresh,
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("date_ideas").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: refresh,
  });

  const list = ideas ?? [];
  const dayOf = (i: Idea) => (i.event_id ? plans?.get(i.event_id)?.event_date : i.planned_for);
  const timeOf = (i: Idea) => (i.event_id ? (plans?.get(i.event_id)?.event_time ?? null) : null);
  const open = list.filter((d) => !d.done && !d.is_private_note);
  const planned = open
    .filter((d) => (dayOf(d) ?? "") >= today)
    .sort((a, b) => (dayOf(a) ?? "").localeCompare(dayOf(b) ?? ""));
  const happened = open.filter((d) => !!dayOf(d) && dayOf(d)! < today);
  const wishlist = open.filter((d) => !dayOf(d) && !(d.event_id && plans === undefined));
  const privateNotes = list.filter((d) => d.is_private_note);
  const taken = new Set(list.map((d) => d.title.toLowerCase()));

  return (
    <div className="space-y-5 pb-4">
      {/* After the date */}
      {happened.length ? (
        <section>
          <p className="mb-2 text-sm font-extrabold">How was it?</p>
          <ul className="space-y-2">
            {happened.map((d) => (
              <li key={d.id} className="card-soft p-4">
                <p className="text-sm font-bold">{d.title}</p>
                <p className="text-xs text-muted-foreground">{prettyDay(dayOf(d)!)}</p>
                <div className="mt-3 flex gap-2">
                  <Link
                    to="/photos"
                    search={{ view: "feed" }}
                    className="press inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-full bg-primary px-3 text-xs font-bold text-primary-foreground"
                  >
                    <ImagePlus className="size-4" />
                    Add a photo
                  </Link>
                  <button
                    type="button"
                    onClick={() => markDone.mutate({ id: d.id, done: true })}
                    className="press inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-full border border-border px-3 text-xs font-bold"
                  >
                    <Check className="size-4" />
                    Done, it was lovely
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {/* Coming up */}
      <section>
        <p className="mb-2 text-sm font-extrabold">Planned date nights</p>
        {planned.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            Nothing planned yet. Pick an idea below and tap Plan it.
          </p>
        ) : (
          <ul className="space-y-2">
            {planned.map((d) => (
              <li key={d.id} className="card-soft flex items-center gap-3 p-4">
                <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-primary/12 text-center leading-none text-primary">
                  <span className="text-[10px] font-bold uppercase">
                    {new Date(`${dayOf(d)}T00:00:00`).toLocaleDateString(undefined, {
                      month: "short",
                    })}
                  </span>
                  <span className="text-base font-extrabold tabular-nums">
                    {dayOf(d)!.slice(8, 10).replace(/^0/, "")}
                  </span>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-bold">{d.title}</span>
                  <span className="block text-xs text-muted-foreground">
                    {prettyDay(dayOf(d)!)}
                    {timeOf(d) ? ` · ${prettyTime(timeOf(d))}` : ""}
                    {d.event_id ? " · reminder on" : ""}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Wishlist */}
      <section>
        <div className="mb-2 flex items-center justify-between">
          <p className="text-sm font-extrabold">Idea wishlist</p>
          <button
            type="button"
            onClick={() => setShowIdeas((v) => !v)}
            aria-expanded={showIdeas}
            className="press min-h-9 px-1 text-xs font-bold text-primary"
          >
            {showIdeas ? "Hide ideas" : "Need ideas?"}
          </button>
        </div>
        {showIdeas ? (
          <div className="mb-3 flex flex-wrap gap-1.5">
            {INSPIRATION.filter((t) => !taken.has(t.toLowerCase())).map((t) => (
              <button
                key={t}
                type="button"
                disabled={add.isPending}
                onClick={() => add.mutate({ title: t })}
                className="press inline-flex items-center gap-1 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-semibold"
              >
                <Plus className="size-3.5 text-primary" />
                {t}
              </button>
            ))}
          </div>
        ) : null}
        {wishlist.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            No ideas yet. Add your own below, or tap Need ideas.
          </p>
        ) : (
          <ul className="space-y-2">
            {wishlist.map((d) => (
              <li key={d.id} className="card-soft p-4">
                <div className="flex items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold">{d.title}</p>
                    {d.notes ? (
                      <p className="mt-1 whitespace-pre-wrap text-xs text-muted-foreground">
                        {d.notes}
                      </p>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setPlanning(planning === d.id ? null : d.id);
                      setPlanDay(defaultDate && defaultDate >= today ? defaultDate : today);
                    }}
                    aria-expanded={planning === d.id}
                    className="press inline-flex min-h-9 shrink-0 items-center gap-1 rounded-full bg-primary px-3 text-xs font-bold text-primary-foreground"
                  >
                    <CalendarPlus className="size-3.5" />
                    Plan it
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete “${d.title}”`}
                    onClick={() => remove.mutate(d.id)}
                    className="press grid size-9 shrink-0 place-items-center rounded-full text-muted-foreground"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
                {planning === d.id ? (
                  <div className="mt-3 grid grid-cols-2 gap-2 border-t border-border pt-3">
                    <Field label="Day">
                      <TextInput
                        type="date"
                        value={planDay}
                        min={today}
                        onChange={(e) => setPlanDay(e.target.value)}
                      />
                    </Field>
                    <Field label="Time">
                      <TextInput
                        type="time"
                        value={planTime}
                        onChange={(e) => setPlanTime(e.target.value)}
                      />
                    </Field>
                    <PrimaryButton
                      className="col-span-2"
                      disabled={plan.isPending || !planDay}
                      onClick={() => plan.mutate(d)}
                    >
                      {plan.isPending
                        ? "Planning…"
                        : `Plan for ${planDay ? prettyDay(planDay) : "…"}`}
                    </PrimaryButton>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Add your own */}
      <section className="card-soft space-y-3 p-4">
        <p className="text-sm font-extrabold">Add your own idea</p>
        <Field label="Idea">
          <TextInput
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={140}
            placeholder="Picnic and a sunset walk"
          />
        </Field>
        <Field label="Notes">
          <TextArea value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={1000} />
        </Field>
        <label className="flex items-center gap-2 text-sm font-semibold">
          <input
            type="checkbox"
            checked={intimate}
            onChange={(e) => setIntimate(e.target.checked)}
            className="size-4 accent-primary"
          />
          Save under private intimacy notes
        </label>
        <PrimaryButton
          disabled={!title.trim() || add.isPending}
          onClick={() => add.mutate({ title, notes, intimate })}
        >
          Add date idea
        </PrimaryButton>
      </section>

      <section>
        <p className="mb-2 inline-flex items-center gap-2 text-sm font-extrabold">
          <Lock className="size-4" /> Private notes
        </p>
        {privateNotes.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            Just for the two of you: planning, moods, things you&apos;d like to try together.
          </p>
        ) : (
          <ul className="space-y-2">
            {privateNotes.map((d) => (
              <li key={d.id} className="card-soft p-4">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-bold">{d.title}</p>
                  <button
                    type="button"
                    aria-label="Delete note"
                    onClick={() => remove.mutate(d.id)}
                    className="press grid size-9 place-items-center rounded-full text-muted-foreground"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
                {d.notes ? <p className="mt-1 whitespace-pre-wrap text-sm">{d.notes}</p> : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      {list.some((d) => d.done) ? (
        <p className={cn("text-xs text-muted-foreground")}>
          {list.filter((d) => d.done).length} date night
          {list.filter((d) => d.done).length === 1 ? "" : "s"} done together so far.
        </p>
      ) : null}
    </div>
  );
}

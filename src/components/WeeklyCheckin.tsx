/**
 * The weekly check-in (Care): three short questions once a week, how close you felt, what went
 * well and what you need. Your partner's answers show once you've both checked in that week, and
 * a small chart follows how close you both felt over the last weeks. One request for everything
 * (up to a year of weeks, a few hundred bytes each).
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { HeartPulse, Pencil } from "@/components/icons";
import { extra, type CheckinRow } from "@/lib/extra-db";
import { useAuthUser, useCoupleId, usePartner } from "@/lib/session";
import { cn } from "@/lib/utils";

const CLOSENESS = ["Far apart", "A bit distant", "Okay", "Close", "Very close"];

/** The Monday of the week a date falls in, as YYYY-MM-DD (local time). */
function mondayOf(d = new Date()) {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  const p = (n: number) => String(n).padStart(2, "0");
  return `${x.getFullYear()}-${p(x.getMonth() + 1)}-${p(x.getDate())}`;
}

/**
 * Line colours, checked with the colour validator (lightness, colourfulness, colour-blind
 * separation, contrast): yours is the deep shade of your main colour, your partner's a blue, or
 * an orange when your own colour is blue itself.
 */
function lineColours() {
  const deep =
    (typeof document !== "undefined" &&
      getComputedStyle(document.documentElement).getPropertyValue("--primary-deep").trim()) ||
    "#bc2f62";
  const m = /^#([0-9a-f]{6})$/i.exec(deep);
  let hue = 340;
  if (m) {
    const n = parseInt(m[1]!, 16);
    const [rr, gg, bb] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    const max = Math.max(rr, gg, bb);
    const min = Math.min(rr, gg, bb);
    if (max !== min) {
      const d = max - min;
      hue =
        max === rr
          ? ((gg - bb) / d) * 60
          : max === gg
            ? ((bb - rr) / d + 2) * 60
            : ((rr - gg) / d + 4) * 60;
      if (hue < 0) hue += 360;
    }
  }
  return { you: deep, partner: hue >= 180 && hue <= 260 ? "#f47230" : "#257de0" };
}

const shortDay = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short" });

export function WeeklyCheckin({ className = "" }: { className?: string }) {
  const coupleId = useCoupleId();
  const { data: user } = useAuthUser();
  const partner = usePartner();
  const qc = useQueryClient();
  const week = mondayOf();
  const partnerName = partner?.display_name ?? "Your partner";

  const { data: rows } = useQuery({
    queryKey: ["checkins", coupleId],
    enabled: !!coupleId,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await extra
        .from("checkins")
        .select("*")
        .eq("couple_id", coupleId!)
        .order("week_start", { ascending: false })
        .limit(110);
      if (error) throw error;
      return (data ?? []) as CheckinRow[];
    },
  });

  const mine = rows?.find((r) => r.week_start === week && r.created_by === user?.id);
  const theirs = rows?.find((r) => r.week_start === week && r.created_by !== user?.id);
  const [editing, setEditing] = useState(false);
  const [closeness, setCloseness] = useState<number | null>(null);
  const [wentWell, setWentWell] = useState("");
  const [need, setNeed] = useState("");

  const startEdit = () => {
    setCloseness(mine?.closeness ?? null);
    setWentWell(mine?.went_well ?? "");
    setNeed(mine?.need ?? "");
    setEditing(true);
  };

  const save = useMutation({
    mutationFn: async () => {
      if (!closeness) throw new Error("Pick how close you felt first");
      const row = {
        couple_id: coupleId!,
        created_by: user!.id,
        week_start: week,
        closeness,
        went_well: wentWell.trim(),
        need: need.trim(),
      };
      const { error } = mine
        ? await extra.from("checkins").update(row).eq("id", mine.id)
        : await extra.from("checkins").insert(row);
      if (error) throw error;
    },
    onSuccess: () => {
      setEditing(false);
      toast.success(theirs ? "Checked in. Here's how you both did." : "Checked in for this week");
      void qc.invalidateQueries({ queryKey: ["checkins", coupleId] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (!partner) return null;
  const showForm = editing || (rows !== undefined && !mine);

  return (
    <section className={cn("card-soft p-4", className)} aria-label="Weekly check-in">
      <div className="mb-3 flex items-center gap-2.5">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary/12 text-primary">
          <HeartPulse className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-display text-base font-bold leading-tight">Weekly check-in</p>
          <p className="text-xs text-muted-foreground">Week of {shortDay(week)}</p>
        </div>
        {mine && !editing ? (
          <button
            type="button"
            onClick={startEdit}
            className="press inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-xs font-bold text-primary"
          >
            <Pencil className="size-3.5" />
            Change
          </button>
        ) : null}
      </div>

      {rows === undefined ? (
        <div className="h-24 animate-pulse rounded-2xl bg-muted" />
      ) : showForm ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate();
          }}
          className="space-y-3"
        >
          <fieldset>
            <legend className="mb-2 text-sm font-bold">How close did you feel this week?</legend>
            <div className="grid grid-cols-5 gap-1.5">
              {CLOSENESS.map((label, i) => (
                <button
                  key={label}
                  type="button"
                  aria-pressed={closeness === i + 1}
                  onClick={() => setCloseness(i + 1)}
                  className={cn(
                    "press flex min-h-16 flex-col items-center justify-center gap-1 rounded-2xl border px-1 text-center",
                    closeness === i + 1
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-card",
                  )}
                >
                  <span className="text-base font-bold tabular-nums">{i + 1}</span>
                  <span className="text-[10px] font-semibold leading-tight">{label}</span>
                </button>
              ))}
            </div>
          </fieldset>
          <label className="block">
            <span className="mb-1 block text-sm font-bold">What went well?</span>
            <textarea
              value={wentWell}
              onChange={(e) => setWentWell(e.target.value)}
              maxLength={1000}
              rows={2}
              placeholder="A moment, a habit, something they did"
              className="w-full rounded-2xl border border-border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-bold">What do you need next week?</span>
            <textarea
              value={need}
              onChange={(e) => setNeed(e.target.value)}
              maxLength={1000}
              rows={2}
              placeholder="More time together, a quiet evening, a hug"
              className="w-full rounded-2xl border border-border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
            />
          </label>
          <p className="text-xs text-muted-foreground">
            {partnerName} sees your answers once they&apos;ve checked in too.
          </p>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={!closeness || save.isPending}
              className="press min-h-11 flex-1 rounded-full bg-primary text-sm font-bold text-primary-foreground disabled:opacity-50"
            >
              {save.isPending ? "Saving…" : mine ? "Save changes" : "Check in"}
            </button>
            {editing ? (
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="press min-h-11 rounded-full border border-border px-4 text-sm font-bold"
              >
                Cancel
              </button>
            ) : null}
          </div>
        </form>
      ) : theirs && mine ? (
        <div className="grid grid-cols-2 gap-2">
          <Answer who="You" row={mine} />
          <Answer who={partnerName} row={theirs} />
        </div>
      ) : (
        <p className="rounded-2xl bg-muted px-3 py-3 text-sm">
          Done for this week. {partnerName}&apos;s answers appear here once they&apos;ve checked in
          too.
        </p>
      )}

      {rows && rows.length > 0 ? (
        <CheckinChart rows={rows} me={user?.id} partnerName={partnerName} week={week} />
      ) : null}
    </section>
  );
}

function Answer({ who, row }: { who: string; row: CheckinRow }) {
  return (
    <div className="rounded-2xl bg-muted px-3 py-2.5">
      <p className="text-xs font-bold text-muted-foreground">{who}</p>
      <p className="mt-0.5 text-sm font-bold">
        {row.closeness}/5 · {CLOSENESS[row.closeness - 1]}
      </p>
      {row.went_well ? (
        <p className="mt-1.5 text-xs">
          <span className="font-semibold text-muted-foreground">Went well: </span>
          {row.went_well}
        </p>
      ) : null}
      {row.need ? (
        <p className="mt-1 text-xs">
          <span className="font-semibold text-muted-foreground">Needs: </span>
          {row.need}
        </p>
      ) : null}
    </div>
  );
}

/**
 * How close you both felt, week by week (the last 12 weeks with an answer). Your line is solid,
 * your partner's dashed, each named at its end (in text colour), so it doesn't rely on colour; the numbers are
 * also listed below the chart. This week's partner answer is left out until you've answered.
 */
function CheckinChart({
  rows,
  me,
  partnerName,
  week,
}: {
  rows: CheckinRow[];
  me: string | undefined;
  partnerName: string;
  week: string;
}) {
  const [hover, setHover] = useState<string | null>(null);
  const answeredThisWeek = rows.some((r) => r.week_start === week && r.created_by === me);
  const visible = rows.filter((r) => r.week_start !== week || answeredThisWeek);
  const weeks = [...new Set(visible.map((r) => r.week_start))].sort().slice(-12);
  if (weeks.length < 2) return null;
  const at = (w: string, mineRow: boolean) =>
    visible.find((r) => r.week_start === w && (r.created_by === me) === mineRow)?.closeness;

  const W = 320;
  const H = 120;
  const L = 22;
  const R = 56;
  const T = 10;
  const B = 22;
  const x = (i: number) => L + (i * (W - L - R)) / (weeks.length - 1);
  const y = (v: number) => T + ((5 - v) * (H - T - B)) / 4;
  const line = (mineRow: boolean) => {
    let d = "";
    let pen = false;
    weeks.forEach((w, i) => {
      const v = at(w, mineRow);
      if (v === undefined) {
        pen = false;
        return;
      }
      d += `${pen ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)} `;
      pen = true;
    });
    return d.trim();
  };
  const last = (mineRow: boolean) => {
    for (let i = weeks.length - 1; i >= 0; i--) {
      const v = at(weeks[i]!, mineRow);
      if (v !== undefined) return { i, v };
    }
    return null;
  };
  const endMe = last(true);
  const endThem = last(false);
  // Keep the two end names apart when both lines end at the same height
  let yMe = endMe ? y(endMe.v) : 0;
  let yThem = endThem ? y(endThem.v) : 0;
  if (endMe && endThem && Math.abs(yMe - yThem) < 12) {
    yMe -= 6;
    yThem += 6;
  }
  const hovered = hover ? weeks.indexOf(hover) : -1;
  const colour = lineColours();

  return (
    <div className="mt-4 border-t border-border pt-3">
      <p className="text-xs font-bold text-muted-foreground">How close you felt, week by week</p>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="mt-1 w-full overflow-visible"
        role="img"
        aria-label="How close you both felt over the last weeks, from 1 (far apart) to 5 (very close)"
        onPointerLeave={() => setHover(null)}
      >
        {[1, 3, 5].map((v) => (
          <g key={v}>
            <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} className="stroke-border" strokeWidth="1" />
            <text
              x={L - 8}
              y={y(v) + 3.5}
              textAnchor="end"
              className="fill-muted-foreground text-[10px]"
            >
              {v}
            </text>
          </g>
        ))}
        {hovered >= 0 ? (
          <line
            x1={x(hovered)}
            x2={x(hovered)}
            y1={T}
            y2={H - B}
            className="stroke-muted-foreground"
            strokeWidth="1"
          />
        ) : null}
        <path
          d={line(false)}
          fill="none"
          style={{ stroke: colour.partner }}
          strokeWidth="2"
          strokeDasharray="5 4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d={line(true)}
          fill="none"
          style={{ stroke: colour.you }}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {weeks.map((w, i) => (
          <g key={w}>
            {at(w, false) !== undefined ? (
              <circle
                cx={x(i)}
                cy={y(at(w, false)!)}
                r="4"
                className="fill-card"
                style={{ stroke: colour.partner }}
                strokeWidth="2"
              />
            ) : null}
            {at(w, true) !== undefined ? (
              <circle
                cx={x(i)}
                cy={y(at(w, true)!)}
                r="4"
                className="stroke-card"
                style={{ fill: colour.you }}
                strokeWidth="2"
              />
            ) : null}
            {/* A wide invisible column per week for pointing at */}
            <rect
              x={x(i) - (W - L - R) / Math.max(1, weeks.length - 1) / 2}
              y={0}
              width={(W - L - R) / Math.max(1, weeks.length - 1)}
              height={H}
              fill="transparent"
              onPointerEnter={() => setHover(w)}
              onPointerDown={() => setHover(w)}
            />
          </g>
        ))}
        {endMe ? (
          <text x={x(endMe.i) + 8} y={yMe + 3.5} className="fill-foreground text-[10px] font-bold">
            You
          </text>
        ) : null}
        {endThem ? (
          <text x={x(endThem.i) + 8} y={yThem + 3.5} className="fill-foreground text-[10px]">
            {partnerName.length > 8 ? `${partnerName.slice(0, 7)}…` : partnerName}
          </text>
        ) : null}
        <text x={L} y={H - 6} className="fill-muted-foreground text-[10px]">
          {shortDay(weeks[0]!)}
        </text>
        <text x={W - R} y={H - 6} textAnchor="end" className="fill-muted-foreground text-[10px]">
          {shortDay(weeks[weeks.length - 1]!)}
        </text>
      </svg>
      {hovered >= 0 ? (
        <p className="mt-1 text-xs" aria-live="polite">
          <span className="font-bold">Week of {shortDay(weeks[hovered]!)}</span> · You{" "}
          {at(weeks[hovered]!, true) ?? "–"} · {partnerName} {at(weeks[hovered]!, false) ?? "–"}
        </p>
      ) : null}
      <details className="mt-2 text-xs">
        <summary className="cursor-pointer font-semibold text-muted-foreground">
          See as a list
        </summary>
        <table className="mt-2 w-full text-left tabular-nums">
          <thead>
            <tr className="text-muted-foreground">
              <th className="py-1 font-semibold">Week of</th>
              <th className="py-1 font-semibold">You</th>
              <th className="py-1 font-semibold">{partnerName}</th>
            </tr>
          </thead>
          <tbody>
            {[...weeks].reverse().map((w) => (
              <tr key={w} className="border-t border-border">
                <td className="py-1">{shortDay(w)}</td>
                <td className="py-1">{at(w, true) ?? "–"}</td>
                <td className="py-1">{at(w, false) ?? "–"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}

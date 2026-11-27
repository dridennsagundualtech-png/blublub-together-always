/**
 * Works out which reminders the phone should ring over the coming days. A plain function of
 * its inputs (no screen, no database), so it can be tested on its own (tests/phone/).
 *
 * The phone app re-plans whenever the app is opened or the data changes (src/spa/phone.ts):
 * planned reminders then ring even when the app is closed.
 */
import type { NotifySettings } from "@/lib/notify-settings";
import type { PlannedNotification } from "@/lib/notify-types";

/** Daily reminders are planned this many days ahead (the plan is renewed whenever the app opens). */
export const PLAN_DAYS = 7;
/** Plans, bills and special days are looked at this far ahead. */
export const LOOKAHEAD_DAYS = 31;
/** Anniversary countdown: days before the day (0 = the day itself). Same as the web app. */
export const ANNIVERSARY_MILESTONES = [30, 7, 3, 1, 0];

export type PlanInput = {
  now: Date;
  settings: NotifySettings;
  me: { name: string; birthday: string | null } | null;
  partner: { name: string; birthday: string | null } | null;
  /** "YYYY-MM-DD", the day you got together. */
  anniversary: string | null;
  question: { iAnswered: boolean; partnerAnswered: boolean } | null;
  /** Your own active commitments; `dueDays` = coming days ("YYYY-MM-DD") it is due and not done. */
  commitments: { id: string; title: string; reminderTime: string; dueDays: string[] }[];
  events: { id: string; title: string; date: string; time: string | null }[];
  bills: {
    id: string;
    title: string;
    amount: number;
    nextDue: string | null;
    dueDay: number;
    lastPaidOn: string | null;
  }[];
};

const DAY = 86_400_000;

/** "YYYY-MM-DD" of a date, in the phone's own time zone. */
export function localISO(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function parseISO(iso: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
}

/** A moment on a given day at "HH:MM" (or "HH:MM:SS"), phone time. */
export function at(iso: string, time: string): Date | null {
  const day = parseISO(iso);
  const t = /^(\d{1,2}):(\d{2})/.exec(time);
  if (!day || !t) return null;
  day.setHours(Number(t[1]), Number(t[2]), 0, 0);
  return day;
}

function addDays(iso: string, n: number): string {
  const d = parseISO(iso)!;
  d.setDate(d.getDate() + n);
  return localISO(d);
}

/** The next time a yearly date (birthday, anniversary) comes round, from `today` on. */
export function nextYearly(iso: string, today: string): { date: string; years: number } | null {
  const base = parseISO(iso);
  const now = parseISO(today);
  if (!base || !now) return null;
  let year = now.getFullYear();
  let next = new Date(year, base.getMonth(), base.getDate());
  if (next < now) next = new Date((year += 1), base.getMonth(), base.getDate());
  return { date: localISO(next), years: year - base.getFullYear() };
}

function prettyTime(time: string): string {
  const [h = "0", m = "00"] = time.split(":");
  const hour = Number(h);
  return `${hour % 12 === 0 ? 12 : hour % 12}:${m.slice(0, 2)} ${hour >= 12 ? "pm" : "am"}`;
}

function money(amount: number): string {
  return new Intl.NumberFormat(undefined, { style: "currency", currency: "USD" }).format(amount);
}

/** Next due date of a bill: its saved one, else the next time its day of the month comes round. */
function billDue(bill: PlanInput["bills"][number], today: string): string {
  if (bill.nextDue) return bill.nextDue;
  const day = Math.min(28, Math.max(1, bill.dueDay));
  const now = parseISO(today)!;
  const due = new Date(now.getFullYear(), now.getMonth(), day);
  if (due < now) due.setMonth(due.getMonth() + 1);
  return localISO(due);
}

const ordinal = (n: number) => {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] ?? s[v] ?? s[0]}`;
};

export function buildReminderPlan(input: PlanInput): PlannedNotification[] {
  const { now, settings } = input;
  const today = localISO(now);
  const until = now.getTime() + LOOKAHEAD_DAYS * DAY;
  const partnerName = input.partner?.name ?? "Your partner";
  const plan: PlannedNotification[] = [];
  const add = (p: Omit<PlannedNotification, "at"> & { at: Date | null }) => {
    if (!p.at || p.at.getTime() <= now.getTime() || p.at.getTime() > until) return;
    plan.push({ ...p, at: p.at });
  };

  // —— Today's question: every evening, unless already answered ——
  if (settings.question && input.question) {
    for (let d = 0; d < PLAN_DAYS; d += 1) {
      if (d === 0 && input.question.iAnswered) continue;
      const day = addDays(today, d);
      add({
        key: `question:${day}`,
        at: at(day, settings.questionTime),
        kind: "question",
        route: "/questions",
        title: "Today's question 💭",
        body:
          d === 0 && input.question.partnerAnswered
            ? `${partnerName} already answered — your turn!`
            : "A new question is waiting. Your answers show once you've both replied.",
      });
    }
  }

  // —— Your commitments, at their reminder times ——
  if (settings.commitments) {
    for (const c of input.commitments) {
      for (const day of c.dueDays) {
        add({
          key: `commitment:${c.id}:${day}`,
          at: at(day, c.reminderTime),
          kind: "reminder",
          route: "/commitments",
          title: "Gentle reminder 🩷",
          body: `Time for “${c.title}”.`,
        });
      }
    }
  }

  // —— Calendar plans: an hour before, or that morning for all-day plans ——
  if (settings.plans) {
    for (const e of input.events) {
      if (e.time) {
        const start = at(e.date, e.time);
        add({
          key: `event:${e.id}:${e.date}:${e.time}`,
          at: start && new Date(start.getTime() - 60 * 60_000),
          kind: "reminder",
          route: "/calendar",
          title: `${e.title} in an hour 📅`,
          body: `At ${prettyTime(e.time)} · on your shared calendar.`,
        });
      } else {
        add({
          key: `event:${e.id}:${e.date}`,
          at: at(e.date, "09:00"),
          kind: "reminder",
          route: "/calendar",
          title: `Today: ${e.title} 📅`,
          body: "On your shared calendar.",
        });
      }
    }
  }

  // —— Bills: the morning they're due, unless already paid ——
  if (settings.bills) {
    for (const b of input.bills) {
      const due = billDue(b, today);
      if (b.lastPaidOn && b.lastPaidOn >= due) continue;
      add({
        key: `bill:${b.id}:${due}`,
        at: at(due, "09:00"),
        kind: "reminder",
        route: "/budget",
        title: `${b.title} is due today 💸`,
        body: `${money(b.amount)} · from your shared budget.`,
      });
    }
  }

  // —— Special days: the anniversary countdown and birthdays ——
  if (settings.specialDays) {
    if (input.anniversary) {
      const next = nextYearly(input.anniversary, today);
      const start = parseISO(input.anniversary);
      if (next && start) {
        for (const before of ANNIVERSARY_MILESTONES) {
          const day = addDays(next.date, -before);
          const together = Math.round((parseISO(next.date)!.getTime() - start.getTime()) / DAY);
          add({
            key: `anniversary:${next.date}:${before}`,
            at: at(day, "09:00"),
            kind: "special",
            route: "/",
            title:
              before === 0
                ? next.years > 0
                  ? `Happy ${ordinal(next.years)} anniversary! 🩷`
                  : "Happy anniversary! 🩷"
                : "Anniversary coming up 🩷",
            body:
              before === 0
                ? `${together.toLocaleString()} days together today.`
                : `Only ${before} day${before === 1 ? "" : "s"} to go — plan something sweet.`,
          });
        }
      }
    }
    if (input.partner?.birthday) {
      const next = nextYearly(input.partner.birthday, today);
      if (next) {
        add({
          key: `birthday:partner:${next.date}:eve`,
          at: at(addDays(next.date, -1), "09:00"),
          kind: "special",
          route: "/",
          title: `${partnerName}'s birthday is tomorrow 🎂`,
          body: "Time to plan a little surprise.",
        });
        add({
          key: `birthday:partner:${next.date}`,
          at: at(next.date, "08:00"),
          kind: "special",
          route: "/chat",
          title: `It's ${partnerName}'s birthday! 🎂`,
          body: "Send some love — the chat is one tap away.",
        });
      }
    }
    if (input.me?.birthday) {
      const next = nextYearly(input.me.birthday, today);
      if (next) {
        add({
          key: `birthday:me:${next.date}`,
          at: at(next.date, "08:00"),
          kind: "special",
          route: "/",
          title: `Happy birthday, ${input.me.name}! 🎂`,
          body: "Lots of love from your BLUBLUB critters.",
        });
      }
    }
  }

  return plan.sort((a, b) => a.at.getTime() - b.at.getTime());
}

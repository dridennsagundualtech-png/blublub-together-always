/**
 * What the phone's home-screen widgets show, worked out by the app and handed to Android
 * (src/spa/phone.ts → BlublubNativePlugin.java → BlublubWidgets.java).
 *
 * The widgets keep working while the app is closed, so this carries what they need to stay right
 * by themselves: the day you got together (they count the days), the questions for the next two
 * weeks and the special days coming up (they pick the next one as days pass). Nothing here is
 * "live" (like unread messages), because a widget can't fetch it without the app.
 *
 * A plain function of its inputs, tested in tests/phone/widget-data.test.ts.
 */
import { nextYearly } from "@/lib/reminder-plan";

export type WidgetSpecialKind = "anniversary" | "birthday" | "plan";

export type WidgetSpecial = {
  /** "YYYY-MM-DD", phone time. */
  date: string;
  /** "HH:MM", or null for all-day. */
  time: string | null;
  title: string;
  kind: WidgetSpecialKind;
};

/**
 * The app style and colours on screen, so the widgets are drawn to match (WidgetTheme.java).
 * Colours are "#AARRGGBB"; `radius` is the card corner in dp.
 */
export type WidgetTheme = {
  skin: string;
  background: string;
  card: string;
  ink: string;
  muted: string;
  primary: string;
  onPrimary: string;
  soft: string;
  accent: string;
  sky: string;
  border: string;
  radius: number;
  shadows: boolean;
  shadowStrength: number;
  /** Colours some styles bring along (Scrapbook, Steampunk, Nature, Cyberpunk). */
  paper: string;
  scrapInk: string;
  brass: string;
  brassDark: string;
  brassLight: string;
  leaf: string;
  neonBlue: string;
  neonPurple: string;
};

/** A shared feeling: its name, their note, when (ms), and its picture as a small PNG (base64). */
export type WidgetFeeling = {
  label: string;
  note: string | null;
  at: number;
  art: string | null;
};

export type WidgetData = {
  v: 1;
  signedIn: boolean;
  paired: boolean;
  me: string;
  partner: string | null;
  /** "YYYY-MM-DD", the day you got together. */
  together: string | null;
  /** Today's question and the next ones, by the app's question day (see todayISO in badges.ts). */
  questions: { day: string; text: string }[];
  /** Who has answered, on question day `day`. */
  answered: { day: string; me: boolean; partner: boolean } | null;
  /** Coming up, soonest first. */
  specials: WidgetSpecial[];
  /** The style and colours to draw them in (null: the default look). */
  theme: WidgetTheme | null;
  /** The partner's latest shared feeling (null: nothing shared yet). */
  feeling: WidgetFeeling | null;
  /** When this was made (ms since 1970). */
  updated: number;
};

export type WidgetInput = {
  now: Date;
  signedIn: boolean;
  me: { name: string; birthday: string | null } | null;
  partner: { name: string; birthday: string | null } | null;
  anniversary: string | null;
  /** The app's "today" for the daily question ("YYYY-MM-DD"). */
  questionDay: string;
  /** `questionFor(day)` for the coming question days. */
  questionFor: (day: string) => string | null;
  answered: { me: boolean; partner: boolean } | null;
  events: { title: string; date: string; time: string | null }[];
  theme?: WidgetTheme | null;
  feeling?: WidgetFeeling | null;
};

/** Days of questions handed over: the widget keeps showing the right one for two weeks. */
export const QUESTION_DAYS = 14;
/** How far ahead calendar plans are handed over. */
export const PLAN_LOOKAHEAD_DAYS = 60;
const MAX_SPECIALS = 24;

function localISO(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function addDays(iso: string, n: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  return localISO(new Date(y!, m! - 1, d! + n));
}

/** Adds days to a question day, which counts in UTC like `todayISO()`. */
function addUtcDays(iso: string, n: number): string {
  return new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
}

const ordinal = (n: number) => {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] ?? s[v] ?? s[0]}`;
};

export function buildWidgetData(input: WidgetInput): WidgetData {
  const { now } = input;
  const base: WidgetData = {
    v: 1,
    signedIn: input.signedIn,
    paired: !!input.partner,
    me: input.me?.name ?? "",
    partner: input.partner?.name ?? null,
    together: input.anniversary,
    questions: [],
    answered: null,
    specials: [],
    theme: input.theme ?? null,
    feeling: null,
    updated: now.getTime(),
  };
  if (!input.signedIn) return base;

  base.feeling = input.feeling ?? null;
  for (let i = 0; i < QUESTION_DAYS; i += 1) {
    const day = addUtcDays(input.questionDay, i);
    const text = input.questionFor(day);
    if (text) base.questions.push({ day, text });
  }
  if (input.answered) base.answered = { day: input.questionDay, ...input.answered };

  const today = localISO(now);
  const until = addDays(today, PLAN_LOOKAHEAD_DAYS);
  const specials: WidgetSpecial[] = [];
  // Yearly days: this year's and next year's, so the widget moves on by itself.
  const yearly = (
    iso: string | null,
    make: (years: number) => { title: string; kind: WidgetSpecialKind },
  ) => {
    if (!iso) return;
    let from = today;
    for (let i = 0; i < 2; i += 1) {
      const next = nextYearly(iso, from);
      if (!next) return;
      specials.push({ date: next.date, time: null, ...make(next.years) });
      from = addDays(next.date, 1);
    }
  };
  yearly(input.anniversary, (years) => ({
    kind: "anniversary",
    title: years > 0 ? `Our ${ordinal(years)} anniversary` : "Our anniversary",
  }));
  if (input.partner) {
    const name = input.partner.name;
    yearly(input.partner.birthday, () => ({ kind: "birthday", title: `${name}'s birthday` }));
  }
  yearly(input.me?.birthday ?? null, () => ({ kind: "birthday", title: "Your birthday" }));
  for (const e of input.events) {
    if (e.date < today || e.date > until) continue;
    specials.push({
      date: e.date,
      time: e.time ? e.time.slice(0, 5) : null,
      title: e.title,
      kind: "plan",
    });
  }
  base.specials = specials
    .sort((a, b) => a.date.localeCompare(b.date) || (a.time ?? "").localeCompare(b.time ?? ""))
    .slice(0, MAX_SPECIALS);
  return base;
}

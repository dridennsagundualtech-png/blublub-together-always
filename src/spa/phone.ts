/**
 * PHONE BUILD ONLY — stands in for `src/lib/phone.ts` (see vite.config.spa.ts).
 *
 * Runs quietly in the background of the app (rendered once, draws nothing):
 *  - plans the reminders that ring even when the app is closed (src/lib/reminder-plan.ts):
 *    today's question, your commitments, calendar plans, bills, the anniversary countdown and
 *    birthdays — renewed whenever something they depend on changes, and cleared on sign-out;
 *  - hands the home-screen widgets what they show (src/lib/widget-data.ts);
 *  - opens the right screen when a notification or a widget is tapped.
 *
 * Uses data the app loads anyway, plus three small reads of its own (coming plans, bills and the
 * question list), each reused for a while instead of asked again.
 */
import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { todayISO, useBadges } from "@/lib/badges";
import {
  addDaysISO,
  doneDates,
  isDueOn,
  useCommitmentLogs,
  useCommitments,
  weekDatesISO,
  weekTarget,
  type Commitment,
  type CommitmentLog,
} from "@/lib/commitments";
import { questionFor, useQuestionBank } from "@/lib/daily-question";
import { onNotificationTap, planNotifications, setNotificationLook } from "@/lib/notify";
import { useNotifySettings } from "@/lib/notify-settings";
import { buildReminderPlan, localISO, PLAN_DAYS, type PlanInput } from "@/lib/reminder-plan";
import { useAuthUser, useCoupleId, useMembers, usePartner, useProfile } from "@/lib/session";
import { useNotificationPermission } from "@/lib/use-notify-permission";
import { buildWidgetData, PLAN_LOOKAHEAD_DAYS, type WidgetTheme } from "@/lib/widget-data";
import { BlublubNative } from "@/spa/native";

const MINUTE = 60_000;
/** Plans, bills and questions fetched here are reused this long before asking again. */
const REUSE = 15 * MINUTE;

export function PhoneSync(): null {
  useOpenTappedScreens();
  const signedIn = useSignedIn();
  const { today, questionDay } = useDays();

  const { data: user } = useAuthUser();
  const { data: profile } = useProfile();
  const { data: members } = useMembers();
  const partner = usePartner();
  const coupleId = useCoupleId();
  const { data: badges } = useBadges();
  const { data: commitments } = useCommitments();
  const { data: logs } = useCommitmentLogs();
  const [settings] = useNotifySettings();
  const { permission } = useNotificationPermission();
  const theme = useThemeSnapshot();

  // Notifications follow the app style in use (accent colour, picture set). Set before planning.
  useEffect(() => {
    setNotificationLook({ accent: theme.primary, skin: theme.skin });
  }, [theme.primary, theme.skin]);

  // Calendar plans from today on ("events" first, so adding or removing one refreshes this too).
  const until = addDaysISO(today, PLAN_LOOKAHEAD_DAYS);
  const { data: events } = useQuery({
    queryKey: ["events", coupleId, "coming-up", today],
    enabled: !!coupleId,
    staleTime: REUSE,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("events")
        .select("id, title, event_date, event_time")
        .eq("couple_id", coupleId!)
        .gte("event_date", today)
        .lte("event_date", until)
        .order("event_date")
        .limit(200);
      if (error) throw error;
      return data ?? [];
    },
  });
  const { data: bills } = useQuery({
    queryKey: ["bills", coupleId, "reminders"],
    enabled: !!coupleId,
    staleTime: REUSE,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("bills")
        .select("id, title, amount, due_day, next_due_on, last_paid_on")
        .eq("couple_id", coupleId!);
      if (error) throw error;
      return data ?? [];
    },
  });
  const { data: bank } = useQuestionBank({ staleTime: 12 * 60 * MINUTE, enabled: !!coupleId });

  const anniversary =
    members
      ?.map((m) => m.anniversary_date)
      .filter((d): d is string => !!d)
      .sort()[0] ??
    profile?.anniversary_date ??
    null;
  const me = profile ? { name: profile.display_name, birthday: profile.birthday } : null;
  const them = partner
    ? { name: partner.display_name || "Your partner", birthday: partner.birthday }
    : null;
  const question =
    badges && typeof badges.iAnswered === "boolean"
      ? { iAnswered: badges.iAnswered, partnerAnswered: badges.partnerAnswered }
      : null;

  // —— Reminders planned ahead ——
  const mine = commitments?.filter((c) => c.active && c.user_id === user?.id);
  const planKey = JSON.stringify([
    signedIn,
    permission,
    settings,
    theme.primary,
    theme.skin,
    today,
    me,
    them,
    anniversary,
    question,
    mine?.map((c) => [c.id, c.title, c.reminder_time, dueDays(c, logs ?? [], today)]),
    events,
    bills,
  ]);
  useEffect(() => {
    if (permission !== "granted" || signedIn === null) return;
    if (!signedIn) {
      void planNotifications([]); // signed out: nothing personal rings on this phone
      return;
    }
    // Wait for what the reminders are about; until then the earlier plan stays.
    if (!profile || (coupleId && (!members || !commitments || !logs || !events || !bills))) return;
    const input: PlanInput = {
      now: new Date(),
      settings,
      me,
      partner: them,
      anniversary,
      question,
      commitments: (mine ?? []).map((c) => ({
        id: c.id,
        title: c.title,
        reminderTime: c.reminder_time,
        dueDays: dueDays(c, logs ?? [], today),
      })),
      events: (events ?? []).map((e) => ({
        id: e.id,
        title: e.title,
        date: e.event_date,
        time: e.event_time,
      })),
      bills: (bills ?? []).map((b) => ({
        id: b.id,
        title: b.title,
        amount: Number(b.amount),
        nextDue: b.next_due_on,
        dueDay: b.due_day,
        lastPaidOn: b.last_paid_on,
      })),
    };
    const t = window.setTimeout(() => void planNotifications(buildReminderPlan(input)), 1500);
    return () => window.clearTimeout(t);
    // planKey stands for everything the plan is made from.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [planKey]);

  // —— Home-screen widgets ——
  const widgetKey = JSON.stringify([
    signedIn,
    today,
    questionDay,
    me,
    them,
    anniversary,
    question,
    events,
    bank?.length,
    theme,
  ]);
  const lastWidgets = useRef("");
  useEffect(() => {
    if (signedIn === null) return;
    if (signedIn && (!profile || (coupleId && (!members || !events || !bank)))) return;
    const ctx = {
      anniversary,
      myBirthday: me?.birthday ?? null,
      partnerBirthday: them?.birthday ?? null,
    };
    const data = buildWidgetData({
      now: new Date(),
      signedIn,
      me,
      partner: them,
      anniversary,
      questionDay,
      questionFor: (day) => questionFor(bank, day, ctx)?.prompt ?? null,
      answered: question ? { me: question.iAnswered, partner: question.partnerAnswered } : null,
      events: (events ?? []).map((e) => ({
        title: e.title,
        date: e.event_date,
        time: e.event_time,
      })),
      theme,
    });
    const json = JSON.stringify(data);
    const same = JSON.stringify({ ...data, updated: 0 });
    if (same === lastWidgets.current) return;
    const t = window.setTimeout(() => {
      lastWidgets.current = same;
      void BlublubNative.updateWidgets({ data: json }).catch(() => {});
    }, 800);
    return () => window.clearTimeout(t);
    // widgetKey stands for everything the widgets show.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [widgetKey]);

  return null;
}

/** Days in the coming week a commitment still needs doing (today only if not done yet). */
function dueDays(c: Commitment, logs: CommitmentLog[], today: string): string[] {
  const done = doneDates(logs, c.id);
  const days: string[] = [];
  for (let i = 0; i < PLAN_DAYS; i += 1) {
    const day = addDaysISO(today, i);
    if (!isDueOn(c, day)) continue;
    // "Done today" as the Commitments screen counts it.
    if (i === 0 && done.has(todayISO())) continue;
    if (c.schedule_type === "weekly_count") {
      const thisWeek = weekDatesISO(day).filter((d) => done.has(d)).length;
      if (thisWeek >= weekTarget(c)) continue;
    }
    days.push(day);
  }
  return days;
}

/**
 * Signed in or not, from the sign-in saved on this phone (no internet needed): `null` until known.
 * Being offline must not count as signed out — that would clear the reminders and widgets.
 */
function useSignedIn(): boolean | null {
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setSignedIn(!!session));
    return () => data.subscription.unsubscribe();
  }, []);
  return signedIn;
}

/** Today on this phone, and the daily question's day; both move on by themselves. */
function useDays() {
  const read = () => ({ today: localISO(new Date()), questionDay: todayISO() });
  const [days, setDays] = useState(read);
  useEffect(() => {
    const check = () =>
      setDays((was) => {
        const now = read();
        return now.today === was.today && now.questionDay === was.questionDay ? was : now;
      });
    const id = window.setInterval(check, MINUTE);
    document.addEventListener("visibilitychange", check);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", check);
    };
  }, []);
  return days;
}

/** Tapping a notification or a widget opens its screen (also when that started the app). */
function useOpenTappedScreens() {
  const router = useRouter();
  useEffect(() => {
    const open = (route: string) => {
      if (route.startsWith("/") && !route.startsWith("//")) router.history.push(route);
    };
    const stopNotifications = onNotificationTap(open);
    // (Only the phone app has this bridge; in a desktop browser it simply isn't there.)
    const widgetTaps = BlublubNative.addListener("openRoute", (event) => {
      if (typeof event.route === "string") open(event.route);
    }).catch(() => null);
    return () => {
      stopNotifications();
      void widgetTaps.then((h) => h?.remove());
    };
  }, [router]);
}

/**
 * The app style and colours on screen right now (the couple's theme, or a style's own colours,
 * like Cyberpunk's neon), kept up to date when they change. The colours are read from the page
 * itself, so the widgets and notifications match exactly what the app shows.
 */
function useThemeSnapshot(): WidgetTheme {
  const [theme, setTheme] = useState<WidgetTheme>(readTheme);
  useEffect(() => {
    let timer = 0;
    const check = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        const next = readTheme();
        setTheme((was) => (JSON.stringify(was) === JSON.stringify(next) ? was : next));
      }, 250);
    };
    // The theme is applied to <html>: its inline colours, data-skin and classes.
    const watcher = new MutationObserver(check);
    watcher.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["style", "class", "data-skin"],
    });
    check();
    return () => {
      watcher.disconnect();
      window.clearTimeout(timer);
    };
  }, []);
  return theme;
}

/** Reads the theme's colours as Android likes them ("#AARRGGBB"), whatever CSS form they're in. */
function readTheme(): WidgetTheme {
  const root = document.documentElement;
  const css = getComputedStyle(root);
  const probe = document.createElement("i");
  probe.style.display = "none";
  document.body.appendChild(probe);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const pen = canvas.getContext("2d", { willReadFrequently: true });
  const color = (name: string, fallback: string) => {
    if (!pen || css.getPropertyValue(name).trim() === "") return fallback;
    probe.style.color = "";
    probe.style.color = `var(${name})`;
    // Painting one pixel turns any colour notation (hex, rgb, oklab, color-mix…) into plain RGBA.
    pen.clearRect(0, 0, 1, 1);
    pen.fillStyle = "#000000";
    pen.fillStyle = getComputedStyle(probe).color;
    pen.fillRect(0, 0, 1, 1);
    const [r = 0, g = 0, b = 0, a = 255] = pen.getImageData(0, 0, 1, 1).data;
    const hex = (n: number) => n.toString(16).padStart(2, "0");
    return `#${hex(a)}${hex(r)}${hex(g)}${hex(b)}`.toUpperCase();
  };
  probe.style.borderRadius = "var(--card-radius)";
  const radius = parseFloat(getComputedStyle(probe).borderTopLeftRadius);
  const theme: WidgetTheme = {
    skin: root.dataset["skin"] || "classic",
    background: color("--background", "#FFFFF7FB"),
    card: color("--card", "#FFFFFFFF"),
    ink: color("--foreground", "#FF3F2A3A"),
    muted: color("--muted-foreground", "#FF8A6B7A"),
    primary: color("--primary", "#FFFFAFCC"),
    onPrimary: color("--primary-foreground", "#FF3F2A3A"),
    soft: color("--secondary", "#FFFFC8DD"),
    accent: color("--accent", "#FFCDB4DB"),
    sky: color("--sky", "#FFA2D2FF"),
    border: color("--border", "#FFF5D6E4"),
    radius: Number.isFinite(radius) && radius > 0 ? radius : 20,
    shadows: !root.classList.contains("shadows-off"),
    shadowStrength: parseFloat(css.getPropertyValue("--shadow-strength")) || 0.32,
    paper: color("--paper", "#FFF8EFDF"),
    scrapInk: color("--ink", "#FF3B2A1A"),
    brass: color("--brass", "#FFB08D57"),
    brassDark: color("--brass-dark", "#FF7A5A2B"),
    brassLight: color("--brass-light", "#FFE9D29A"),
    leaf: color("--leaf", "#FF6F9A6A"),
    neonBlue: color("--neon-blue", "#FF6EE8FF"),
    neonPurple: color("--neon-purple", "#FFC59CFF"),
  };
  probe.remove();
  return theme;
}

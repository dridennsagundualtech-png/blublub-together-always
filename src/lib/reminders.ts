import { useEffect } from "react";
import { isNotifyAllowed, notifyNow } from "@/lib/notify";
import { loadNotifySettings } from "@/lib/notify-settings";
import { PHONE_APP } from "@/lib/platform";
import { daysTogether, useMembers, useProfile } from "@/lib/session";

const KEY = "blublub:anniversary-notified";

/** Days until the next yearly recurrence of the anniversary. */
export function daysUntilAnniversary(anniversary: string | null | undefined): number | null {
  if (!anniversary) return null;
  const base = new Date(`${anniversary}T00:00:00`);
  if (Number.isNaN(base.getTime())) return null;
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const next = new Date(now.getFullYear(), base.getMonth(), base.getDate());
  if (next < now) next.setFullYear(next.getFullYear() + 1);
  return Math.round((next.getTime() - now.getTime()) / 86_400_000);
}

/**
 * Nudges the couple as the anniversary approaches. Fires at most once per day
 * per milestone while the app is open. (The phone app plans these ahead instead, so they ring
 * even when it's closed — see src/lib/reminder-plan.ts.)
 */
export function useAnniversaryReminder() {
  const { data: profile } = useProfile();
  const { data: members } = useMembers();

  const anniversary =
    members
      ?.map((m) => m.anniversary_date)
      .filter(Boolean)
      .sort()[0] ??
    profile?.anniversary_date ??
    null;

  useEffect(() => {
    if (PHONE_APP || !anniversary || !isNotifyAllowed()) return;
    if (!loadNotifySettings().specialDays) return;
    const left = daysUntilAnniversary(anniversary);
    if (left === null) return;
    const milestone = [0, 1, 3, 7, 30].find((d) => d === left);
    if (milestone === undefined) return;
    const stamp = `${new Date().toDateString()}:${milestone}`;
    if (window.localStorage.getItem(KEY) === stamp) return;
    window.localStorage.setItem(KEY, stamp);
    notifyNow({
      kind: "special",
      route: "/",
      title: milestone === 0 ? "Happy anniversary!" : "Anniversary coming up",
      body:
        milestone === 0
          ? `${daysTogether(anniversary) ?? 0} days together today.`
          : `Only ${milestone} day${milestone === 1 ? "" : "s"} to go — plan something sweet.`,
    });
  }, [anniversary]);
}

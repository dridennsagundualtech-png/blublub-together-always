/**
 * PHONE BUILD ONLY — stands in for `src/lib/notify.ts` (see vite.config.spa.ts).
 *
 * Real Android notifications through Capacitor's Local Notifications plugin: shown right away for
 * things happening now, and planned ahead for reminders, which then ring even when the app is
 * closed. Three channels, which people can tune in Android's settings: Messages (with the BLUBLUB
 * chirp), Special days and Reminders. Art in android/app/src/main/res: ic_stat_blublub (status bar),
 * notif_<style>_<kind> (the mascot inside each notification, one set per app style),
 * raw/blublub_chirp.wav — made by scripts/phone/make-notification-art.py.
 */
import { LocalNotifications, type LocalNotificationSchema } from "@capacitor/local-notifications";
import type {
  NotifyKind,
  NotifyMessage,
  NotifyPermission,
  PlannedNotification,
} from "@/lib/notify-types";
import { BlublubNative } from "@/spa/native";

/** App styles with their own notification pictures (scripts/phone/make-notification-art.py). */
const STYLES = new Set([
  "classic",
  "pixel",
  "jelly",
  "glass",
  "scrapbook",
  "cyberpunk",
  "steampunk",
  "nature",
]);
let look = { accent: "#E8708F", skin: "classic" };

/**
 * Notifications follow the app style in use: the accent colour (Android tints the small icon and
 * app name with it, darkening it if needed to stay readable) and the mascot picture set.
 */
export function setNotificationLook(next: { accent: string; skin: string }): void {
  const hex = /^#([0-9a-f]{2})?([0-9a-f]{6})$/i.exec(next.accent.trim());
  look = {
    accent: hex ? `#${hex[2]!.toUpperCase()}` : look.accent,
    skin: STYLES.has(next.skin) ? next.skin : "classic",
  };
}

const CHANNEL: Record<NotifyKind, string> = {
  message: "messages",
  cheer: "messages",
  question: "reminders",
  reminder: "reminders",
  special: "special",
};
/** A week of reminders is plenty: the plan is renewed every time the app opens. */
const MAX_PLANNED = 60;
const PLANNED = "blublub:planned-notifications";

let channels: Promise<void> | null = null;
function setUpChannels() {
  // Android keeps a channel's sound and importance once made; to change them, use a new id.
  channels ??= Promise.all([
    LocalNotifications.createChannel({
      id: "messages",
      name: "Messages",
      description: "When your partner writes or cheers you on",
      importance: 4,
      visibility: 0,
      sound: "blublub_chirp.wav",
      vibration: true,
      lights: true,
      lightColor: "#FFAFCC",
    }),
    LocalNotifications.createChannel({
      id: "special",
      name: "Special days",
      description: "Your anniversary countdown and birthdays",
      importance: 4,
      visibility: 1,
      vibration: true,
    }),
    LocalNotifications.createChannel({
      id: "reminders",
      name: "Reminders",
      description: "Today's question, your commitments, plans and bills",
      importance: 3,
      visibility: 0,
      vibration: true,
    }),
  ])
    .then(() => undefined)
    .catch(() => undefined);
  return channels;
}

let allowed = false;
function remember(display: string): NotifyPermission {
  allowed = display === "granted";
  return display === "granted" ? "granted" : display === "denied" ? "denied" : "prompt";
}

export async function getNotificationPermission(): Promise<NotifyPermission> {
  try {
    return remember((await LocalNotifications.checkPermissions()).display);
  } catch {
    return "unsupported";
  }
}

export async function askNotificationPermission(): Promise<NotifyPermission> {
  await setUpChannels();
  try {
    return remember((await LocalNotifications.requestPermissions()).display);
  } catch {
    return "unsupported";
  }
}

/** Whether a notification shown now would appear (as last checked). */
export function isNotifyAllowed(): boolean {
  return allowed;
}

function toNative(id: number, message: NotifyMessage, at?: Date): LocalNotificationSchema {
  return {
    id,
    title: message.title,
    body: message.body,
    largeBody: message.body,
    channelId: CHANNEL[message.kind],
    smallIcon: "ic_stat_blublub",
    largeIcon: `notif_${look.skin}_${message.kind}`,
    iconColor: look.accent,
    autoCancel: true,
    // Not "exact": exact alarms need a special Android permission, and asking for it opens the
    // "Alarms & reminders" settings screen. A reminder may ring a few minutes late instead.
    isExactNotification: false,
    extra: { route: message.route ?? "/" },
    ...(at ? { schedule: { at, allowWhileIdle: true } } : {}),
  };
}

let lastId = Math.floor(Math.random() * 900_000);

/** Shows a notification now, if allowed. */
export function notifyNow(message: NotifyMessage): void {
  void (async () => {
    if ((await getNotificationPermission()) !== "granted") return;
    await setUpChannels();
    lastId = (lastId % 999_999) + 1; // ids below a million; planned ones use the range above
    await LocalNotifications.schedule({ notifications: [toNative(lastId, message)] });
  })().catch(() => {});
}

/** Same name → same id, so a reminder planned again replaces itself. */
function idFor(key: string): number {
  let h = 0;
  for (let i = 0; i < key.length; i += 1) h = (Math.imul(h, 31) + key.charCodeAt(i)) | 0;
  return 1_000_000 + (Math.abs(h) % 1_000_000_000);
}

/** Replaces the reminders planned ahead with `planned` (nothing happens without permission). */
export async function planNotifications(planned: PlannedNotification[]): Promise<void> {
  if ((await getNotificationPermission()) !== "granted") return;
  const soon = Date.now() + 60_000;
  const next = planned
    .filter((p) => p.at.getTime() > soon)
    .sort((a, b) => a.at.getTime() - b.at.getTime())
    .slice(0, MAX_PLANNED);
  const signature = JSON.stringify([
    look,
    next.map((p) => [p.key, p.at.getTime(), p.title, p.body]),
  ]);

  let before: { ids: number[]; signature: string } = { ids: [], signature: "" };
  try {
    before = JSON.parse(window.localStorage.getItem(PLANNED) ?? "") as typeof before;
  } catch {
    /* nothing planned yet */
  }
  if (before.signature === signature) return; // already planned exactly this

  await setUpChannels();
  if (before.ids.length) {
    await LocalNotifications.cancel({ notifications: before.ids.map((id) => ({ id })) });
  }
  const used = new Set<number>();
  const notifications = next.map((p) => {
    let id = idFor(p.key);
    while (used.has(id)) id += 1;
    used.add(id);
    return toNative(id, p, p.at);
  });
  if (notifications.length) await LocalNotifications.schedule({ notifications });
  try {
    window.localStorage.setItem(
      PLANNED,
      JSON.stringify({ ids: notifications.map((n) => n.id), signature }),
    );
  } catch {
    /* storage blocked: the next start plans again */
  }
}

/** `open(route)` runs when a notification is tapped (also one that started the app). */
export function onNotificationTap(open: (route: string) => void): () => void {
  const handle = LocalNotifications.addListener("localNotificationActionPerformed", (action) => {
    const route: unknown = action.notification.extra?.route;
    if (typeof route === "string" && route.startsWith("/")) open(route);
  });
  return () => {
    void handle.then((h) => h.remove());
  };
}

/** Opens Android's notification settings for BLUBLUB. */
export async function openNotificationSettings(): Promise<void> {
  await BlublubNative.openNotificationSettings().catch(() => {});
}

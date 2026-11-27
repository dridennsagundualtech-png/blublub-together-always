/**
 * Notifications — the web version: the browser's own notifications, shown while the site is open.
 *
 * The phone build swaps in src/spa/notify.ts instead (see vite.config.spa.ts): real Android
 * notifications, including reminders planned ahead that ring even when the app is closed.
 * Both files export the same functions; the phone-only ones do nothing here.
 */
import type { NotifyMessage, NotifyPermission, PlannedNotification } from "@/lib/notify-types";

const supported = () => typeof window !== "undefined" && "Notification" in window;

const asPermission = (p: NotificationPermission): NotifyPermission =>
  p === "default" ? "prompt" : p;

export async function getNotificationPermission(): Promise<NotifyPermission> {
  return supported() ? asPermission(Notification.permission) : "unsupported";
}

export async function askNotificationPermission(): Promise<NotifyPermission> {
  return supported() ? asPermission(await Notification.requestPermission()) : "unsupported";
}

/** Whether a notification shown now would appear (answered without waiting). */
export function isNotifyAllowed(): boolean {
  return supported() && Notification.permission === "granted";
}

/** Shows a notification now, if allowed. */
export function notifyNow(message: NotifyMessage): void {
  if (!isNotifyAllowed()) return;
  new Notification(message.title, { body: message.body, icon: "/favicon.ico" });
}

/** Phone app only: the notifications' accent colour and picture set follow the app style. */
export function setNotificationLook(_look: { accent: string; skin: string }): void {}

/** Phone app only: replaces the reminders planned ahead. */
export async function planNotifications(_planned: PlannedNotification[]): Promise<void> {}

/** Phone app only: `open(route)` runs when a notification is tapped. Returns a stop function. */
export function onNotificationTap(_open: (route: string) => void): () => void {
  return () => {};
}

/** Phone app only: opens Android's notification settings for BLUBLUB. */
export async function openNotificationSettings(): Promise<void> {}

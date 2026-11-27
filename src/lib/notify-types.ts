/** Shapes shared by the web and phone versions of lib/notify (see src/lib/notify.ts). */

/** Decides the channel, the picture and the sound of a notification on the phone. */
export type NotifyKind = "message" | "question" | "special" | "reminder" | "cheer";

export type NotifyPermission = "granted" | "denied" | "prompt" | "unsupported";

export type NotifyMessage = {
  title: string;
  body: string;
  kind: NotifyKind;
  /** The screen a tap opens in the phone app, e.g. "/chat". */
  route?: string;
};

/** A reminder planned ahead: the phone rings it at `at`, even when the app is closed. */
export type PlannedNotification = NotifyMessage & {
  /** Stable name of this reminder, e.g. "question:2026-11-27". */
  key: string;
  at: Date;
};

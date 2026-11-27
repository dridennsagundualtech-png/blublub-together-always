import { useCallback, useEffect, useState } from "react";

/** Which notifications this phone shows. Kept on this device (each partner chooses their own). */
export type NotifySettings = {
  messages: boolean;
  question: boolean;
  /** "HH:MM" — when today's question reminder rings. */
  questionTime: string;
  commitments: boolean;
  plans: boolean;
  bills: boolean;
  specialDays: boolean;
};

export const NOTIFY_DEFAULTS: NotifySettings = {
  messages: true,
  question: true,
  questionTime: "20:00",
  commitments: true,
  plans: true,
  bills: true,
  specialDays: true,
};

const KEY = "blublub:notify";
const CHANGED = "blublub:notify-settings";

export function loadNotifySettings(): NotifySettings {
  try {
    const saved = JSON.parse(window.localStorage.getItem(KEY) ?? "{}") as Partial<NotifySettings>;
    return { ...NOTIFY_DEFAULTS, ...saved };
  } catch {
    return NOTIFY_DEFAULTS;
  }
}

/** The settings, kept in step across every screen that uses them. */
export function useNotifySettings() {
  const [settings, setSettings] = useState<NotifySettings>(loadNotifySettings);
  useEffect(() => {
    const reload = () => setSettings(loadNotifySettings());
    window.addEventListener(CHANGED, reload);
    return () => window.removeEventListener(CHANGED, reload);
  }, []);
  const update = useCallback((patch: Partial<NotifySettings>) => {
    const next = { ...loadNotifySettings(), ...patch };
    try {
      window.localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      /* storage blocked: the choice lasts until the app is closed */
    }
    setSettings(next);
    window.dispatchEvent(new Event(CHANGED));
  }, []);
  return [settings, update] as const;
}

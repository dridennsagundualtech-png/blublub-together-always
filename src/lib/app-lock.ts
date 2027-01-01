/**
 * The app lock. Each phone (or browser) sets its own: nothing about it is stored online.
 *   mode "app":     BLUBLUB asks for the PIN when it opens, and after a minute in the background
 *   mode "private": only Diary, Letters and the 18+ corner ask
 * The PIN is kept as a salted SHA-256 hash; a fingerprint or face can unlock instead on phones
 * that have one. It is a privacy screen for a shared or borrowed phone, not encryption: the
 * data itself is protected by the account sign-in. Forgot the PIN? Signing out removes the lock
 * (everything shared is kept online).
 */
import { useSyncExternalStore } from "react";

export type LockMode = "off" | "app" | "private";
export type LockSettings = {
  mode: LockMode;
  salt: string;
  hash: string;
  biometric: boolean;
  /** How many digits the PIN has (so a wrong PIN is caught as soon as it's typed). */
  length: number;
};

const KEY = "blublub:app-lock";
const AWAY_MS = 60_000;
export const PRIVATE_ROUTES = ["/diary", "/letters", "/spicy"];

const OFF: LockSettings = { mode: "off", salt: "", hash: "", biometric: false, length: 4 };

function readSettings(): LockSettings {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return OFF;
    const v = JSON.parse(raw) as Partial<LockSettings>;
    if ((v.mode === "app" || v.mode === "private") && v.salt && v.hash) {
      const length = v.length && v.length >= 4 && v.length <= 6 ? v.length : 4;
      return { mode: v.mode, salt: v.salt, hash: v.hash, biometric: !!v.biometric, length };
    }
  } catch {
    // unreadable: no lock
  }
  return OFF;
}

let settings: LockSettings = typeof window === "undefined" ? OFF : readSettings();
// Locked from the start when a lock is set (the app was just opened)
let unlocked = settings.mode === "off";
let hiddenAt: number | null = null;
const listeners = new Set<() => void>();
let snapshot = { settings, unlocked };
const emit = () => {
  snapshot = { settings, unlocked };
  for (const l of listeners) l();
};

if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") hiddenAt = Date.now();
    else if (hiddenAt !== null) {
      if (settings.mode !== "off" && Date.now() - hiddenAt > AWAY_MS) {
        unlocked = false;
        emit();
      }
      hiddenAt = null;
    }
  });
}

export function useAppLock() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => snapshot,
    () => snapshot,
  );
}

async function sha256(text: string) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function save(next: LockSettings) {
  settings = next;
  try {
    if (next.mode === "off") localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // storage blocked: the lock only lasts until the app closes
  }
  emit();
}

/** Turns the lock on (or changes the PIN / mode). */
export async function setLock(mode: Exclude<LockMode, "off">, pin: string, biometric: boolean) {
  const salt = crypto.getRandomValues(new Uint32Array(4)).join("-");
  save({ mode, salt, hash: await sha256(`${salt}:${pin}`), biometric, length: pin.length });
  unlocked = true;
  emit();
}

/** Changes the mode or the fingerprint choice, keeping the PIN. */
export function updateLock(patch: Partial<Pick<LockSettings, "mode" | "biometric">>) {
  if (settings.mode === "off") return;
  save({ ...settings, ...patch });
}

export function removeLock() {
  save(OFF);
  unlocked = true;
  emit();
}

export async function tryPin(pin: string) {
  if (settings.mode === "off") return true;
  const ok = (await sha256(`${settings.salt}:${pin}`)) === settings.hash;
  if (ok) {
    unlocked = true;
    emit();
  }
  return ok;
}

export function unlockNow() {
  unlocked = true;
  emit();
}

export function lockNow() {
  if (settings.mode === "off") return;
  unlocked = false;
  emit();
}

/** Does this screen need the PIN right now? */
export function needsUnlock(s: typeof snapshot, pathname: string) {
  if (s.settings.mode === "off" || s.unlocked) return false;
  if (s.settings.mode === "app") return true;
  return PRIVATE_ROUTES.some((r) => pathname === r || pathname.startsWith(`${r}/`));
}

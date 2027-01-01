/**
 * PHONE BUILD ONLY — stands in for src/lib/alerts.ts: message alerts while BLUBLUB is closed,
 * without Firebase. The phone keeps a random alert key (32 bytes), registers it for the person
 * signed in (register_alert_device), and the app's Android code asks Supabase about every
 * 15 minutes whether the partner sent something (AlertCheckService, pending_alerts).
 * Migration: supabase/migrations/20270101150000_alert_polling.sql.
 */
import { supabase } from "@/integrations/supabase/client";
import { extra } from "@/lib/extra-db";
import { BlublubNative } from "@/spa/native";

const KEY = "blublub:alert-key";
const REGISTERED = "blublub:alert-registered";

function alertKey() {
  let key = localStorage.getItem(KEY);
  if (!key || key.length < 64) {
    key = [...crypto.getRandomValues(new Uint8Array(32))]
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
    localStorage.setItem(KEY, key);
  }
  return key;
}

/** The project's address and public key, as the app's Supabase client has them. */
function project() {
  const c = supabase as unknown as { supabaseUrl: string; supabaseKey: string };
  return { url: c.supabaseUrl, anonKey: c.supabaseKey };
}

/** Registers this phone for the person signed in (once a day) and starts the checks. */
export async function startAlerts(userId: string, today: string): Promise<void> {
  const key = alertKey();
  const stamp = `${userId}:${today}`;
  if (localStorage.getItem(REGISTERED) !== stamp) {
    const { error } = await extra.rpc("register_alert_device", { _key: key });
    if (error) return;
    localStorage.setItem(REGISTERED, stamp);
  }
  const { url, anonKey } = project();
  await BlublubNative.alertsStart({ url, anonKey, key });
}

/** Stops the checks and forgets this phone (signing out, or message alerts turned off). */
export async function stopAlerts(): Promise<void> {
  const key = localStorage.getItem(KEY);
  await BlublubNative.alertsStop().catch(() => undefined);
  if (key)
    await extra.rpc("unregister_alert_device", { _key: key }).then(
      () => undefined,
      () => undefined,
    );
  localStorage.removeItem(KEY);
  localStorage.removeItem(REGISTERED);
}

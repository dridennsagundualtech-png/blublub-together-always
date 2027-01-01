// BLUBLUB message alerts (supabase/migrations/20270101140000_push_alerts.sql).
//
// Called by the database when a message (taps included) or a letter is saved, with only
// { table, id }. It reads the row itself (so a caller can't make it say anything), only for rows
// from the last 10 minutes, at most once per row (push_log), and sends a Firebase Cloud Messaging
// alert to the partner's phones. Does nothing until the FCM_SERVICE_ACCOUNT secret (the Firebase
// service account JSON) is set. Phones that Firebase says are gone are forgotten.
import { createClient } from "jsr:@supabase/supabase-js@2";

type ServiceAccount = { project_id: string; client_email: string; private_key: string };

const RECENT_MS = 10 * 60 * 1000;
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

function b64url(data: ArrayBuffer | Uint8Array | string) {
  const bytes =
    typeof data === "string"
      ? new TextEncoder().encode(data)
      : data instanceof Uint8Array
        ? data
        : new Uint8Array(data);
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** A short-lived Google access token for sending, signed with the service account key. */
async function accessToken(sa: ServiceAccount) {
  const now = Math.floor(Date.now() / 1000);
  const head = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claims = b64url(
    JSON.stringify({
      iss: sa.client_email,
      scope: "https://www.googleapis.com/auth/firebase.messaging",
      aud: "https://oauth2.googleapis.com/token",
      iat: now,
      exp: now + 3600,
    }),
  );
  const pem = sa.private_key.replace(/-----[^-]+-----/g, "").replace(/\s+/g, "");
  const der = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey(
    "pkcs8",
    der,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    key,
    new TextEncoder().encode(`${head}.${claims}`),
  );
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: `${head}.${claims}.${b64url(sig)}`,
    }),
  });
  if (!res.ok) throw new Error(`Google sign-in failed: ${res.status}`);
  return ((await res.json()) as { access_token: string }).access_token;
}

// Taps are messages like "[tap:miss] Miss you": the alert shows the words only.
const words = (body: string | null) => (body ?? "").replace(/^\[tap:[a-z]+\]\s*/, "");

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  const raw = Deno.env.get("FCM_SERVICE_ACCOUNT");
  if (!raw) return json({ skipped: "Firebase is not set up yet" });
  let input: { table?: string; id?: string };
  try {
    input = await req.json();
  } catch {
    return json({ error: "bad request" }, 400);
  }
  const { table, id } = input;
  if ((table !== "messages" && table !== "letters") || !id || !/^[0-9a-f-]{36}$/i.test(id)) {
    return json({ error: "bad request" }, 400);
  }

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });

  // The row itself, fresh rows only
  const { data: row } = await db.from(table).select("*").eq("id", id).maybeSingle();
  if (!row) return json({ skipped: "not found" });
  if (Date.now() - new Date(row.created_at).getTime() > RECENT_MS) return json({ skipped: "old" });

  // Once per row
  const { error: dup } = await db.from("push_log").insert({ kind: table, ref: id });
  if (dup) return json({ skipped: "already sent" });

  const { data: sender } = await db
    .from("profiles")
    .select("display_name")
    .eq("id", row.created_by)
    .maybeSingle();
  const from = sender?.display_name || "Your partner";

  let recipients: string[];
  let title: string;
  let body: string;
  let route: string;
  if (table === "messages") {
    const { data: members } = await db.from("profiles").select("id").eq("couple_id", row.couple_id);
    recipients = (members ?? []).map((m) => m.id).filter((m) => m !== row.created_by);
    title = from;
    body = row.audio_path ? "Sent you a voice note" : words(row.body).slice(0, 180) || "Sent you a message";
    route = "/chat";
  } else {
    recipients = [row.recipient_id];
    title = `${from} wrote you a letter`;
    body = row.title;
    route = "/letters";
  }
  if (!recipients.length) return json({ skipped: "no one to tell" });
  const { data: devices } = await db.from("device_tokens").select("token").in("user_id", recipients);
  if (!devices?.length) return json({ skipped: "no phones" });

  const sa = JSON.parse(raw) as ServiceAccount;
  const token = await accessToken(sa);
  let sent = 0;
  for (const d of devices) {
    const res = await fetch(`https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        message: {
          token: d.token,
          // Data only: the app shows it (and skips it while BLUBLUB is open on screen)
          data: { title, body, route, kind: table === "messages" ? "message" : "letter" },
          android: { priority: "high", ttl: "86400s" },
        },
      }),
    });
    if (res.ok) sent += 1;
    else if (res.status === 404 || res.status === 400) {
      // The phone is gone (app removed, signed out): forget it
      const text = await res.text();
      if (/UNREGISTERED|INVALID_ARGUMENT|NOT_FOUND/.test(text)) {
        await db.from("device_tokens").delete().eq("token", d.token);
      }
    }
  }
  return json({ sent });
});

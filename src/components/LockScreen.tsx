/**
 * The app lock's screen (lib/app-lock.ts): a PIN pad, and the fingerprint / face prompt on
 * phones that have one (it opens by itself once). Covers everything, the chat bubble and side
 * menu included.
 */
import { useEffect, useRef, useState } from "react";
import { Lock } from "@/components/icons";
import { removeLock, tryPin, unlockNow, useAppLock } from "@/lib/app-lock";
import { supabase } from "@/integrations/supabase/client";
import { forgetAllSignedUrls } from "@/lib/signed-urls";
import { stopAlerts } from "@/lib/alerts";
import { biometricAvailable, biometricUnlock } from "@/lib/biometric";
import { cn } from "@/lib/utils";

export function LockScreen({ reason }: { reason: "app" | "private" }) {
  const { settings } = useAppLock();
  const [pin, setPin] = useState("");
  const [wrong, setWrong] = useState(false);
  const [bio, setBio] = useState(false);
  const asked = useRef(false);

  useEffect(() => {
    if (!settings.biometric) return;
    void biometricAvailable().then((ok) => {
      setBio(ok);
      if (ok && !asked.current) {
        asked.current = true;
        void biometricUnlock("Unlock BLUBLUB").then((yes) => yes && unlockNow());
      }
    });
  }, [settings.biometric]);

  const press = (d: string) => {
    if (pin.length >= settings.length) return;
    const next = pin + d;
    setWrong(false);
    setPin(next);
    if (next.length === settings.length) {
      void tryPin(next).then((ok) => {
        if (ok) return;
        setWrong(true);
        setPin("");
      });
    }
  };

  // Keyboard: digits, Backspace
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (/^[0-9]$/.test(e.key)) press(e.key);
      else if (e.key === "Backspace") setPin((p) => p.slice(0, -1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];
  return (
    <div
      className="fixed inset-0 z-[90] flex flex-col items-center justify-center gap-6 bg-background px-6"
      role="dialog"
      aria-modal="true"
      aria-label="BLUBLUB is locked"
    >
      <span className="grid size-16 place-items-center rounded-full bg-primary/12 text-primary">
        <Lock className="size-7" autoplay />
      </span>
      <div className="text-center">
        <p className="font-display text-2xl font-bold">
          {reason === "app" ? "BLUBLUB is locked" : "This part is private"}
        </p>
        <p
          className={cn(
            "mt-1 text-sm",
            wrong ? "font-bold text-destructive" : "text-muted-foreground",
          )}
        >
          {wrong ? "That's not the PIN. Try again." : "Enter your PIN"}
        </p>
      </div>
      <div className="flex gap-3" aria-hidden="true">
        {Array.from({ length: settings.length }, (_, i) => (
          <span
            key={i}
            className={cn(
              "size-3.5 rounded-full border-2 border-primary",
              i < pin.length && "bg-primary",
            )}
          />
        ))}
      </div>
      <div className="grid grid-cols-3 gap-3">
        {keys.map((k) => (
          <PadKey key={k} onClick={() => press(k)} label={k} />
        ))}
        {bio ? (
          <button
            type="button"
            onClick={() => void biometricUnlock("Unlock BLUBLUB").then((yes) => yes && unlockNow())}
            className="press grid size-[4.5rem] place-items-center rounded-full text-xs font-bold text-primary"
          >
            Fingerprint
          </button>
        ) : (
          <span />
        )}
        <PadKey onClick={() => press("0")} label="0" />
        <button
          type="button"
          aria-label="Delete"
          onClick={() => setPin((p) => p.slice(0, -1))}
          className="press grid size-[4.5rem] place-items-center rounded-full text-sm font-bold text-muted-foreground"
        >
          Delete
        </button>
      </div>
      <button
        type="button"
        onClick={() => {
          if (
            !window.confirm(
              "Sign out to remove the lock? You'll need your email and password to sign back in. Everything you share stays safe.",
            )
          )
            return;
          void stopAlerts()
            .catch(() => undefined)
            .then(() => supabase.auth.signOut())
            .finally(() => {
              forgetAllSignedUrls();
              removeLock();
              window.location.assign("/");
            });
        }}
        className="press min-h-10 px-3 text-xs font-semibold text-muted-foreground underline"
      >
        Forgot your PIN? Sign out
      </button>
    </div>
  );
}

function PadKey({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="press grid size-[4.5rem] place-items-center rounded-full bg-muted font-display text-2xl font-bold tabular-nums"
    >
      {label}
    </button>
  );
}

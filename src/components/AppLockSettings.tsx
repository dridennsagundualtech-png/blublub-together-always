/** Profile & Settings: turn the app lock on or off, choose what it covers, set the PIN. */
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { removeLock, setLock, updateLock, useAppLock, type LockMode } from "@/lib/app-lock";
import { biometricAvailable } from "@/lib/biometric";
import { cn } from "@/lib/utils";

const MODES: { id: Exclude<LockMode, "off">; label: string; detail: string }[] = [
  { id: "app", label: "The whole app", detail: "Asks when BLUBLUB opens, and after a minute away" },
  { id: "private", label: "Private parts only", detail: "Diary, Letters and the 18+ corner" },
];

export function AppLockSettings() {
  const { settings } = useAppLock();
  const [bioOk, setBioOk] = useState(false);
  const [setting, setSetting] = useState<Exclude<LockMode, "off"> | null>(null);
  const [pin, setPin] = useState("");
  const [again, setAgain] = useState("");
  useEffect(() => {
    void biometricAvailable().then(setBioOk);
  }, []);

  const on = settings.mode !== "off";
  const valid = /^[0-9]{4,6}$/.test(pin) && pin === again;

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        A PIN for this {bioOk ? "phone" : "device"} only, for when someone else holds it. Your
        partner sets their own.
      </p>
      <div className="space-y-2" role="radiogroup" aria-label="What the lock covers">
        {MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            role="radio"
            aria-checked={settings.mode === m.id}
            onClick={() => {
              if (on) {
                updateLock({ mode: m.id });
                toast.success(`The lock now covers ${m.label.toLowerCase()}`);
              } else setSetting(m.id);
            }}
            className={cn(
              "press block w-full rounded-2xl border px-4 py-3 text-left",
              settings.mode === m.id || setting === m.id
                ? "border-primary bg-primary/10"
                : "border-border",
            )}
          >
            <span className="block text-sm font-bold">{m.label}</span>
            <span className="block text-xs text-muted-foreground">{m.detail}</span>
          </button>
        ))}
      </div>

      {setting && !on ? (
        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!valid) return;
            void setLock(setting, pin, bioOk).then(() => {
              toast.success("App lock is on");
              setSetting(null);
              setPin("");
              setAgain("");
            });
          }}
        >
          <label className="block text-sm font-bold">
            Choose a PIN (4 to 6 digits)
            <input
              inputMode="numeric"
              autoComplete="new-password"
              type="password"
              maxLength={6}
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
              className="mt-1 w-full rounded-2xl border border-border bg-background px-4 py-2.5 text-lg tracking-[0.4em] outline-none focus:ring-2 focus:ring-ring"
            />
          </label>
          <label className="block text-sm font-bold">
            Once more
            <input
              inputMode="numeric"
              autoComplete="new-password"
              type="password"
              maxLength={6}
              value={again}
              onChange={(e) => setAgain(e.target.value.replace(/\D/g, ""))}
              className="mt-1 w-full rounded-2xl border border-border bg-background px-4 py-2.5 text-lg tracking-[0.4em] outline-none focus:ring-2 focus:ring-ring"
            />
          </label>
          {again.length >= 4 && pin !== again ? (
            <p className="text-xs font-bold text-destructive">The two PINs don&apos;t match.</p>
          ) : null}
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={!valid}
              className="press min-h-11 flex-1 rounded-full bg-primary text-sm font-bold text-primary-foreground disabled:opacity-50"
            >
              Turn on the lock
            </button>
            <button
              type="button"
              onClick={() => setSetting(null)}
              className="press min-h-11 rounded-full border border-border px-4 text-sm font-bold"
            >
              Cancel
            </button>
          </div>
        </form>
      ) : null}

      {on ? (
        <div className="space-y-2">
          {bioOk ? (
            <label className="flex min-h-11 items-center justify-between gap-3 text-sm font-semibold">
              Unlock with fingerprint or face
              <input
                type="checkbox"
                role="switch"
                checked={settings.biometric}
                onChange={(e) => updateLock({ biometric: e.target.checked })}
                className="size-5 accent-primary"
              />
            </label>
          ) : null}
          <button
            type="button"
            onClick={() => {
              if (window.confirm("Turn the app lock off on this device?")) {
                removeLock();
                toast("App lock is off");
              }
            }}
            className="press min-h-11 w-full rounded-full border border-border text-sm font-bold"
          >
            Turn off the lock
          </button>
        </div>
      ) : null}
    </div>
  );
}

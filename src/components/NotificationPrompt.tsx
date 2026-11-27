import { useState } from "react";
import { toast } from "sonner";
import { Doodle } from "@/components/Doodles";
import { playChirp } from "@/hooks/use-sound";
import { PHONE_APP } from "@/lib/platform";
import { usePartner } from "@/lib/session";
import { useNotificationPermission } from "@/lib/use-notify-permission";

const DISMISSED = "blublub:notify-prompt-dismissed";

function wasDismissed() {
  try {
    return window.localStorage.getItem(DISMISSED) === "1";
  } catch {
    return false;
  }
}

/**
 * Home (phone app only): a friendly ask to turn notifications on, until it's answered either way.
 * Profile → Notifications has the same switch later.
 */
export function NotificationPrompt() {
  const { permission, ask } = useNotificationPermission();
  const partner = usePartner();
  const [dismissed, setDismissed] = useState(wasDismissed);
  if (!PHONE_APP || permission !== "prompt" || dismissed) return null;
  const name = partner?.display_name || "your partner";

  function close() {
    try {
      window.localStorage.setItem(DISMISSED, "1");
    } catch {
      /* it just shows again next time */
    }
    setDismissed(true);
  }

  return (
    <div className="card-soft mb-4 flex items-center gap-3 p-4">
      <Doodle critter="penguin" pose="wave" size={52} className="shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="font-display text-base font-bold leading-tight">Stay in the loop?</p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          A little chirp when {name} messages you, plus gentle reminders for your question, plans
          and special days.
        </p>
        <div className="mt-2.5 flex gap-2">
          <button
            type="button"
            onClick={() => {
              playChirp("tap");
              void ask().then((result) => {
                if (result === "granted") toast.success("Notifications on 🩷");
                if (result !== "prompt") close();
              });
            }}
            className="press rounded-full bg-primary px-4 py-2 text-xs font-bold text-primary-foreground"
          >
            Turn on
          </button>
          <button
            type="button"
            onClick={() => {
              playChirp("pop");
              close();
            }}
            className="press rounded-full px-3 py-2 text-xs font-bold text-muted-foreground"
          >
            Not now
          </button>
        </div>
      </div>
    </div>
  );
}

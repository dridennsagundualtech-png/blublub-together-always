import type { ReactNode } from "react";
import { toast } from "sonner";
import {
  Cake,
  CalendarDays,
  ListChecks,
  MessageCircleHeart,
  MessageCircleQuestionMark,
  Receipt,
} from "lucide-react";
import { Card } from "@/components/ui-kit";
import { Doodle } from "@/components/Doodles";
import { playChirp } from "@/hooks/use-sound";
import { openNotificationSettings } from "@/lib/notify";
import { useNotifySettings, type NotifySettings } from "@/lib/notify-settings";
import { usePartner } from "@/lib/session";
import { useNotificationPermission } from "@/lib/use-notify-permission";

/**
 * Profile → Notifications (phone app): turn notifications on, and choose what rings. The choices
 * are kept on this phone, so each of you picks your own.
 */
export function NotificationSettings() {
  const { permission, ask } = useNotificationPermission();
  const [settings, update] = useNotifySettings();
  const partner = usePartner();
  const name = partner?.display_name || "your partner";
  const on = permission === "granted";

  const status =
    permission === null
      ? "Checking…"
      : on
        ? "On — pick what rings below."
        : permission === "denied"
          ? "Turned off for BLUBLUB in your phone's settings."
          : permission === "unsupported"
            ? "This phone can't show notifications."
            : `A chirp when ${name} messages you, and gentle reminders.`;

  function turnOn() {
    playChirp("tap");
    void ask().then((result) => {
      if (result === "granted") toast.success("Notifications on 🩷");
      else if (result === "denied") toast.message("Notifications are off in your phone's settings");
    });
  }

  const set = (patch: Partial<NotifySettings>) => {
    playChirp("pop");
    update(patch);
  };

  return (
    <Card className="mt-3">
      <div className="flex items-center gap-3">
        <Doodle critter="penguin" pose={on ? "cheer" : "wave"} size={44} className="shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">Notifications</p>
          <p className="text-xs text-muted-foreground">{status}</p>
        </div>
        {permission === "prompt" ? (
          <button
            type="button"
            onClick={turnOn}
            className="press shrink-0 rounded-full bg-primary px-3 py-2 text-xs font-bold text-primary-foreground"
          >
            Turn on
          </button>
        ) : permission === "denied" ? (
          <button
            type="button"
            onClick={() => void openNotificationSettings()}
            className="press shrink-0 rounded-full bg-accent px-3 py-2 text-xs font-bold text-accent-foreground"
          >
            Open settings
          </button>
        ) : null}
      </div>

      {on ? (
        <>
          <ul className="mt-3 divide-y divide-border/60 border-t border-border/60">
            <Row
              icon={<MessageCircleHeart className="size-4" />}
              title="Messages"
              text={`When ${name} writes or cheers you on`}
              checked={settings.messages}
              onChange={(v) => set({ messages: v })}
            />
            <Row
              icon={<MessageCircleQuestionMark className="size-4" />}
              title="Today's question"
              text="If you haven't answered yet, at"
              checked={settings.question}
              onChange={(v) => set({ question: v })}
              extra={
                <input
                  type="time"
                  aria-label="Question reminder time"
                  value={settings.questionTime}
                  disabled={!settings.question}
                  onChange={(e) => e.target.value && update({ questionTime: e.target.value })}
                  className="ml-1 rounded-lg border border-border bg-background px-1.5 py-0.5 text-xs font-bold text-foreground disabled:opacity-50"
                />
              }
            />
            <Row
              icon={<ListChecks className="size-4" />}
              title="Commitments"
              text="At each one's reminder time, until it's done"
              checked={settings.commitments}
              onChange={(v) => set({ commitments: v })}
            />
            <Row
              icon={<CalendarDays className="size-4" />}
              title="Plans"
              text="An hour before, or that morning if all-day"
              checked={settings.plans}
              onChange={(v) => set({ plans: v })}
            />
            <Row
              icon={<Receipt className="size-4" />}
              title="Bills"
              text="The morning a bill is due, unless it's paid"
              checked={settings.bills}
              onChange={(v) => set({ bills: v })}
            />
            <Row
              icon={<Cake className="size-4" />}
              title="Special days"
              text="Anniversary countdown and birthdays"
              checked={settings.specialDays}
              onChange={(v) => set({ specialDays: v })}
            />
          </ul>
          <p className="mt-3 text-[11px] leading-snug text-muted-foreground">
            Reminders ring even when BLUBLUB is closed. Messages arrive while the app is open or was
            used recently.{" "}
            <button
              type="button"
              onClick={() => void openNotificationSettings()}
              className="press font-bold text-primary"
            >
              Sounds &amp; more
            </button>
          </p>
        </>
      ) : null}
    </Card>
  );
}

function Row({
  icon,
  title,
  text,
  checked,
  onChange,
  extra,
}: {
  icon: ReactNode;
  title: string;
  text: string;
  checked: boolean;
  onChange: (value: boolean) => void;
  extra?: ReactNode;
}) {
  return (
    <li className="flex items-center gap-3 py-2.5">
      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-secondary text-primary">
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold">{title}</span>
        <span className="block text-xs text-muted-foreground">
          {text}
          {extra}
        </span>
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={title}
        onClick={() => onChange(!checked)}
        className={`press h-7 w-12 shrink-0 rounded-full transition-colors ${
          checked ? "bg-primary" : "bg-muted"
        }`}
      >
        <span
          className={`block size-6 rounded-full bg-card shadow-soft transition-transform ${
            checked ? "translate-x-5" : "translate-x-0.5"
          }`}
        />
      </button>
    </li>
  );
}

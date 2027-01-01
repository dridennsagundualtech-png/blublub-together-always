/**
 * A row of "thinking of you" taps: one tap sends that cat sticker to your partner (lib/taps.ts).
 * Used on Home and above the chat's message bar.
 */
import { useState } from "react";
import { TAPS, tapPicture, useSendTap, type Tap } from "@/lib/taps";
import { cn } from "@/lib/utils";

export function TapRow({
  className = "",
  onSent,
}: {
  className?: string;
  onSent?: (t: Tap) => void;
}) {
  const send = useSendTap();
  const [popped, setPopped] = useState<string | null>(null);
  return (
    <div
      className={cn("-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1", className)}
      data-no-page-swipe
      role="group"
      aria-label="Send a little something"
    >
      {TAPS.map((t) => (
        <button
          key={t.key}
          type="button"
          disabled={send.isPending}
          onClick={() => {
            setPopped(t.key);
            window.setTimeout(() => setPopped(null), 450);
            send.mutate(t, { onSuccess: () => onSent?.(t) });
          }}
          className="press flex w-[4.6rem] shrink-0 flex-col items-center gap-1 rounded-2xl py-1.5 disabled:opacity-60"
          aria-label={`Send “${t.label}”`}
        >
          <span
            className={cn(
              "grid size-14 place-items-center rounded-2xl bg-muted transition-transform duration-300",
              popped === t.key && "scale-110",
            )}
          >
            <img
              src={tapPicture(t)}
              alt=""
              className="size-12 object-contain"
              style={{ imageRendering: "pixelated" }}
            />
          </span>
          <span className="line-clamp-2 text-center text-[11px] font-semibold leading-tight">
            {t.label}
          </span>
        </button>
      ))}
    </div>
  );
}

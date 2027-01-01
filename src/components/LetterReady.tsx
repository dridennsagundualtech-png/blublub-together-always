/** On Home: "A letter from Angel is ready to open", when a dated letter has reached its day. */
import { Link } from "@tanstack/react-router";
import { ChevronRight, Mail } from "@/components/icons";
import { useReadyLetters } from "@/lib/letters";
import { usePartner } from "@/lib/session";

export function LetterReady({ className = "" }: { className?: string }) {
  const ready = useReadyLetters();
  const partner = usePartner();
  if (!ready.length) return null;
  const from = partner?.display_name ?? "your partner";
  return (
    <Link to="/letters" className={`card-soft press flex items-center gap-3 p-3 pr-4 ${className}`}>
      <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-primary text-primary-foreground">
        <Mail className="size-5" autoplay />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold">
          {ready.length === 1
            ? `A letter from ${from} is ready to open`
            : `${ready.length} letters from ${from} are ready to open`}
        </span>
        <span className="block truncate text-xs text-muted-foreground">{ready[0]!.title}</span>
      </span>
      <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
    </Link>
  );
}

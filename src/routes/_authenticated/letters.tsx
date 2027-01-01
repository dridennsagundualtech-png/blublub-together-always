import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Lock, Mail, Plus, Trash2, X } from "@/components/icons";
import { AppLayout } from "@/components/AppLayout";
import { Field, PrimaryButton, TextArea, TextInput } from "@/components/ui-kit";
import { todayISO } from "@/lib/badges";
import { extra, type LetterBodyRow, type LetterRow } from "@/lib/extra-db";
import { MOMENTS, daysUntil, isOpenable, longDate, useLetters } from "@/lib/letters";
import { useAuthUser, useCoupleId, useMembers, usePartner } from "@/lib/session";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/letters")({
  head: () => ({
    meta: [
      { title: "Letters — BLUBLUB" },
      {
        name: "description",
        content: "Letters for each other, sealed until a date or the right moment.",
      },
    ],
  }),
  component: LettersPage,
});

type Tab = "mine" | "sent";

function LettersPage() {
  const { data: user } = useAuthUser();
  const partner = usePartner();
  const { data: letters } = useLetters();
  const [tab, setTab] = useState<Tab>("mine");
  const [writing, setWriting] = useState(false);
  const [reading, setReading] = useState<LetterRow | null>(null);
  const today = todayISO();

  const forMe = (letters ?? []).filter((l) => l.recipient_id === user?.id);
  const fromMe = (letters ?? []).filter((l) => l.created_by === user?.id);
  const shown = tab === "mine" ? forMe : fromMe;
  // For me: ready ones first, then the soonest to open, then the ones already read
  const order = (l: LetterRow) => (!isOpenable(l, today) ? 1 : l.opened_at ? 2 : 0);
  const sorted = [...shown].sort(
    (a, b) => order(a) - order(b) || (a.unlock_on ?? "").localeCompare(b.unlock_on ?? "") || 0,
  );
  const partnerName = partner?.display_name ?? "your partner";

  return (
    <AppLayout title="Letters" subtitle="Sealed until the right moment">
      <div className="mb-4 flex items-center gap-2">
        <div className="flex flex-1 gap-1 rounded-full bg-muted p-1" role="tablist">
          {(
            [
              ["mine", `For you${forMe.length ? ` · ${forMe.length}` : ""}`],
              ["sent", `From you${fromMe.length ? ` · ${fromMe.length}` : ""}`],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={cn(
                "press min-h-10 flex-1 rounded-full text-xs font-bold",
                tab === id ? "bg-card shadow-soft" : "text-muted-foreground",
              )}
            >
              {label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setWriting(true)}
          disabled={!partner}
          className="press inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full bg-primary px-4 text-sm font-bold text-primary-foreground shadow-soft disabled:opacity-50"
        >
          <Plus className="size-4" />
          Write
        </button>
      </div>

      {letters === undefined ? (
        <div className="space-y-3" aria-label="Loading letters">
          {[0, 1].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-3xl bg-muted" />
          ))}
        </div>
      ) : sorted.length === 0 ? (
        <div className="card-soft flex flex-col items-center gap-3 px-6 py-10 text-center">
          <Envelope sealed size={72} />
          <p className="font-display text-lg font-bold">
            {tab === "mine" ? "No letters for you yet" : "Write your first letter"}
          </p>
          <p className="max-w-[18rem] text-sm text-muted-foreground">
            {tab === "mine"
              ? `When ${partnerName} writes you one, it arrives here sealed.`
              : `Seal a letter for ${partnerName} until your anniversary, or for a moment like "open when you miss me".`}
          </p>
          {tab === "sent" && partner ? (
            <PrimaryButton onClick={() => setWriting(true)}>Write a letter</PrimaryButton>
          ) : null}
        </div>
      ) : (
        <ul className="space-y-3">
          {sorted.map((l) => (
            <LetterItem
              key={l.id}
              letter={l}
              mine={tab === "sent"}
              today={today}
              partnerName={partnerName}
              onOpen={() => setReading(l)}
            />
          ))}
        </ul>
      )}

      {writing && partner ? (
        <WriteSheet
          partnerId={partner.id}
          partnerName={partnerName}
          onClose={() => setWriting(false)}
          onSent={() => {
            setWriting(false);
            setTab("sent");
          }}
        />
      ) : null}
      {reading ? <ReadSheet letter={reading} onClose={() => setReading(null)} /> : null}
    </AppLayout>
  );
}

/** A small drawn envelope: sealed with a heart, or open. */
function Envelope({ sealed, size = 52 }: { sealed: boolean; size?: number }) {
  return (
    <svg
      viewBox="0 0 64 48"
      width={size}
      height={(size * 48) / 64}
      aria-hidden="true"
      className="shrink-0"
    >
      <rect
        x="3"
        y="8"
        width="58"
        height="37"
        rx="6"
        className="fill-card stroke-primary"
        strokeWidth="2.5"
      />
      {sealed ? (
        <>
          <path
            d="M4 11 32 30 60 11"
            className="fill-none stroke-primary"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <path
            d="M32 35c-5-3.6-8-6.4-8-9.4a4 4 0 0 1 8-1.2 4 4 0 0 1 8 1.2c0 3-3 5.8-8 9.4Z"
            className="fill-primary"
          />
        </>
      ) : (
        <>
          <path
            d="M4 10 32 -8 60 10"
            className="fill-none stroke-primary"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <rect x="12" y="14" width="40" height="3" rx="1.5" className="fill-muted-foreground/40" />
          <rect x="12" y="21" width="30" height="3" rx="1.5" className="fill-muted-foreground/40" />
        </>
      )}
    </svg>
  );
}

function LetterItem({
  letter: l,
  mine,
  today,
  partnerName,
  onOpen,
}: {
  letter: LetterRow;
  mine: boolean;
  today: string;
  partnerName: string;
  onOpen: () => void;
}) {
  const qc = useQueryClient();
  const open = isOpenable(l, today);
  const wait = l.unlock_on ? daysUntil(l.unlock_on, today) : 0;
  const waitText = wait === 1 ? "tomorrow" : `in ${wait} days`;
  let status: string;
  if (mine) {
    status = l.opened_at
      ? `Opened ${new Date(l.opened_at).toLocaleDateString(undefined, { day: "numeric", month: "short" })}`
      : l.unlock_kind === "moment"
        ? `Waiting for the moment`
        : open
          ? `Ready for ${partnerName} to open`
          : `Sealed until ${longDate(l.unlock_on!)}`;
  } else {
    status = l.opened_at
      ? "Opened · tap to read again"
      : !open
        ? `Opens ${waitText} · ${longDate(l.unlock_on!)}`
        : l.unlock_kind === "moment"
          ? "Open it when the moment comes"
          : "Ready to open";
  }
  const remove = useMutation({
    mutationFn: async () => {
      const { error } = await extra.from("letters").delete().eq("id", l.id);
      if (error) throw error;
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["letters"] }),
    onError: (e: Error) => toast.error(e.message),
  });
  const canOpen = mine || open;
  return (
    <li className="card-soft flex items-center gap-3 p-3 pr-2">
      <button
        type="button"
        disabled={!canOpen}
        onClick={onOpen}
        className="press flex min-w-0 flex-1 items-center gap-3 text-left disabled:cursor-default"
      >
        <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-muted">
          <Envelope sealed={!l.opened_at} size={40} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-display text-base font-bold leading-snug">{l.title}</span>
          <span
            className={cn(
              "mt-0.5 flex items-center gap-1 text-xs",
              !mine && open && !l.opened_at ? "font-bold text-primary" : "text-muted-foreground",
            )}
          >
            {!open && !mine ? <Lock className="size-3.5 shrink-0" /> : null}
            {status}
          </span>
        </span>
      </button>
      {mine ? (
        <button
          type="button"
          aria-label={`Delete “${l.title}”`}
          disabled={remove.isPending}
          onClick={() => {
            if (window.confirm(`Delete “${l.title}”? ${partnerName} won't get it.`))
              remove.mutate();
          }}
          className="press grid size-10 shrink-0 place-items-center rounded-full text-muted-foreground"
        >
          <Trash2 className="size-4" />
        </button>
      ) : null}
    </li>
  );
}

function WriteSheet({
  partnerId,
  partnerName,
  onClose,
  onSent,
}: {
  partnerId: string;
  partnerName: string;
  onClose: () => void;
  onSent: () => void;
}) {
  const coupleId = useCoupleId();
  const { data: user } = useAuthUser();
  const qc = useQueryClient();
  const tomorrow = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
  const [kind, setKind] = useState<"moment" | "date">("moment");
  const [moment, setMoment] = useState(MOMENTS[0]!);
  const [ownMoment, setOwnMoment] = useState("");
  const [date, setDate] = useState(tomorrow);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");

  const autoTitle =
    kind === "moment"
      ? `Open when ${(ownMoment.trim() || moment).replace(/^open when\s+/i, "")}`
      : `Open on ${longDate(date)}`;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const send = useMutation({
    mutationFn: async () => {
      if (!body.trim()) throw new Error("Write your letter first");
      if (kind === "date" && date < tomorrow) throw new Error("Pick a day from tomorrow on");
      const { data, error } = await extra
        .from("letters")
        .insert({
          couple_id: coupleId!,
          created_by: user!.id,
          recipient_id: partnerId,
          title: (title.trim() || autoTitle).slice(0, 120),
          unlock_kind: kind,
          unlock_on: kind === "date" ? date : null,
        })
        .select("id")
        .single();
      if (error) throw error;
      const id = (data as { id: string }).id;
      const { error: bodyErr } = await extra
        .from("letter_bodies")
        .insert({ letter_id: id, couple_id: coupleId!, body: body.trim() });
      if (bodyErr) {
        await extra.from("letters").delete().eq("id", id);
        throw bodyErr;
      }
    },
    onSuccess: () => {
      toast.success(`Sealed and sent to ${partnerName}`);
      void qc.invalidateQueries({ queryKey: ["letters"] });
      onSent();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="fixed inset-0 z-[70] flex items-end" role="dialog" aria-label="Write a letter">
      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className="absolute inset-0 bg-foreground/30"
      />
      <div className="relative max-h-[92dvh] w-full overflow-y-auto rounded-t-3xl bg-card p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-float">
        <div className="mb-3 flex items-center justify-between">
          <p className="font-display text-lg font-bold">A letter for {partnerName}</p>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="press grid size-10 place-items-center rounded-full bg-muted"
          >
            <X className="size-4" />
          </button>
        </div>

        <p className="mb-2 text-xs font-bold text-muted-foreground">When can it be opened?</p>
        <div className="mb-3 grid grid-cols-2 gap-2">
          {(
            [
              ["moment", "Open when…", "A moment, any time"],
              ["date", "On a day", "Sealed until then"],
            ] as const
          ).map(([id, label, detail]) => (
            <button
              key={id}
              type="button"
              aria-pressed={kind === id}
              onClick={() => setKind(id)}
              className={cn(
                "press rounded-2xl border px-3 py-2.5 text-left",
                kind === id ? "border-primary bg-primary/10" : "border-border",
              )}
            >
              <span className="block text-sm font-bold">{label}</span>
              <span className="block text-xs text-muted-foreground">{detail}</span>
            </button>
          ))}
        </div>

        {kind === "moment" ? (
          <div className="mb-3">
            <div className="flex flex-wrap gap-1.5">
              {MOMENTS.map((m) => (
                <button
                  key={m}
                  type="button"
                  aria-pressed={!ownMoment && moment === m}
                  onClick={() => {
                    setMoment(m);
                    setOwnMoment("");
                  }}
                  className={cn(
                    "press rounded-full border px-3 py-1.5 text-xs font-semibold",
                    !ownMoment && moment === m
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border",
                  )}
                >
                  …{m}
                </button>
              ))}
            </div>
            <div className="mt-2">
              <Field label="Or your own moment">
                <TextInput
                  value={ownMoment}
                  onChange={(e) => setOwnMoment(e.target.value)}
                  placeholder="e.g. you're nervous before the big day"
                  maxLength={90}
                />
              </Field>
            </div>
          </div>
        ) : (
          <div className="mb-3">
            <Field label="Opens on">
              <TextInput
                type="date"
                value={date}
                min={tomorrow}
                onChange={(e) => setDate(e.target.value)}
              />
            </Field>
          </div>
        )}

        <Field label="Title on the envelope (optional)">
          <TextInput
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={autoTitle}
            maxLength={120}
          />
        </Field>
        <div className="mt-3">
          <Field label="Your letter">
            <TextArea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              rows={8}
              maxLength={20000}
              placeholder={`Dear ${partnerName},`}
            />
          </Field>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          {kind === "date"
            ? `${partnerName} sees the sealed envelope now and can open it from ${longDate(date)}.`
            : `${partnerName} can open it whenever the moment comes.`}{" "}
          The words stay locked in the database until then.
        </p>
        <PrimaryButton
          onClick={() => send.mutate()}
          disabled={send.isPending || !body.trim()}
          className="mt-3 w-full"
        >
          {send.isPending ? "Sealing…" : "Seal and send"}
        </PrimaryButton>
      </div>
    </div>
  );
}

function ReadSheet({ letter, onClose }: { letter: LetterRow; onClose: () => void }) {
  const { data: user } = useAuthUser();
  const { data: members } = useMembers();
  const qc = useQueryClient();
  const mine = letter.created_by === user?.id;
  const { data: body, isLoading } = useQuery({
    queryKey: ["letter-body", letter.id],
    queryFn: async () => {
      if (!mine && !letter.opened_at) {
        await extra.rpc("open_letter", { _letter_id: letter.id });
        void qc.invalidateQueries({ queryKey: ["letters"] });
      }
      const { data, error } = await extra
        .from("letter_bodies")
        .select("*")
        .eq("letter_id", letter.id)
        .maybeSingle();
      if (error) throw error;
      return (data as LetterBodyRow | null)?.body ?? null;
    },
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  const from = mine
    ? "You"
    : (members?.find((m) => m.id === letter.created_by)?.display_name ?? "Your partner");
  return (
    <div className="fixed inset-0 z-[70] flex items-end" role="dialog" aria-label={letter.title}>
      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className="absolute inset-0 bg-foreground/40"
      />
      <article className="rise-in relative max-h-[90dvh] w-full overflow-y-auto rounded-t-3xl bg-card px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-5 shadow-float">
        <div className="mb-4 flex items-start gap-3">
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-muted">
            <Mail className="size-6 text-primary" autoplay />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-xl font-bold leading-snug">{letter.title}</h2>
            <p className="text-xs text-muted-foreground">
              From {from} · written{" "}
              {new Date(letter.created_at).toLocaleDateString(undefined, {
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
            </p>
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="press grid size-10 shrink-0 place-items-center rounded-full bg-muted"
          >
            <X className="size-4" />
          </button>
        </div>
        {isLoading ? (
          <div className="space-y-2">
            <div className="h-4 w-full animate-pulse rounded-full bg-muted" />
            <div className="h-4 w-5/6 animate-pulse rounded-full bg-muted" />
            <div className="h-4 w-2/3 animate-pulse rounded-full bg-muted" />
          </div>
        ) : body ? (
          <p className="whitespace-pre-wrap break-words font-display text-[1.05rem] leading-relaxed">
            {body}
          </p>
        ) : (
          <p className="text-sm text-muted-foreground">
            This letter is still sealed. Come back when it opens.
          </p>
        )}
      </article>
    </div>
  );
}

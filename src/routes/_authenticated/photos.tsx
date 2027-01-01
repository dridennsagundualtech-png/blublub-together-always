import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import useEmblaCarousel from "embla-carousel-react";
import { toast } from "sonner";
import {
  ArrowDownAZ,
  ArrowUpDown,
  CalendarDays,
  ChevronLeft,
  ImagePlus,
  Images,
  MapPin,
  MessageCircle,
  MoreHorizontal,
  Pencil,
  Pin,
  Plus,
  Rows3,
  Send,
  Sparkles,
  Trash2,
  X,
} from "@/components/icons";
import { supabase } from "@/integrations/supabase/client";
import { usePremiumAccess } from "@/lib/admin";
import { AppLayout } from "@/components/AppLayout";
import { Card, Field, PrimaryButton, TextArea, TextInput } from "@/components/ui-kit";
import { todayISO } from "@/lib/badges";
import { compressImage } from "@/lib/image";
import { signedUrls } from "@/lib/signed-urls";
import { cn } from "@/lib/utils";
import { ReactionGlyph, StyleIcon } from "@/components/pixel-art";
import { useAuthUser, useCoupleId, useMemberAvatars, useMembers } from "@/lib/session";
import { OnThisDay } from "@/components/OnThisDay";

const FREE_BATCH = 1;
const PREMIUM_EXTRA = 5;
const UNSORTED = "Unsorted";

export const Route = createFileRoute("/_authenticated/photos")({
  head: () => ({
    meta: [
      { title: "Memories — BLUBLUB" },
      { name: "description", content: "A shared gallery of your favourite moments together." },
      { property: "og:title", content: "Memories — BLUBLUB" },
      {
        property: "og:description",
        content: "A shared gallery of your favourite moments together.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  validateSearch: (search: Record<string, unknown>): { view?: "feed" } =>
    search["view"] === "feed" ? { view: "feed" } : {},
  component: PhotosPage,
});

type PhotoWithUrl = {
  id: string;
  caption: string | null;
  body: string | null;
  location: string | null;
  album: string | null;
  storage_path: string | null;
  is_pinned: boolean;
  taken_on: string;
  created_by: string;
  /** When it was posted (the feed's "Recently added" order and the New marker use it). */
  created_at: string;
  url: string | null;
};

/** Feed and album order: when it was posted, or when it was taken. */
type SortOrder = "recent" | "newest" | "oldest";

const SORTS: { id: SortOrder; label: string; detail: string }[] = [
  { id: "recent", label: "Recently added", detail: "What either of you posted last comes first" },
  { id: "newest", label: "Newest taken", detail: "By the date the photo was taken" },
  { id: "oldest", label: "Oldest taken", detail: "From the very beginning" },
];

/** Compares two photos in the chosen order. */
function byOrder(order: SortOrder) {
  return (a: PhotoWithUrl, b: PhotoWithUrl) =>
    order === "recent"
      ? b.created_at.localeCompare(a.created_at)
      : (order === "newest" ? -1 : 1) * a.taken_on.localeCompare(b.taken_on) ||
        b.created_at.localeCompare(a.created_at);
}

/** The date a group of photos is ordered by: its latest post, or its first photo's date taken. */
function orderKey(list: PhotoWithUrl[], order: SortOrder) {
  if (order === "recent") return list.reduce((m, p) => (p.created_at > m ? p.created_at : m), "");
  return list[0]?.taken_on ?? "";
}

function PhotosPage() {
  const coupleId = useCoupleId();
  const { data: user } = useAuthUser();
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [caption, setCaption] = useState("");
  const [place, setPlace] = useState("");
  const [album, setAlbum] = useState("");
  const [takenOn, setTakenOn] = useState(todayISO());
  const [open, setOpen] = useState<PhotoWithUrl | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [addKind, setAddKind] = useState<"photo" | "text">("photo");
  const [postBody, setPostBody] = useState("");
  const { view } = Route.useSearch();
  const [tab, setTab] = useState<"albums" | "feed">(view === "feed" ? "feed" : "albums");
  const [openAlbum, setOpenAlbum] = useState<string | null>(null);
  const [sortOrder, setSortOrder] = useState<SortOrder>("recent");
  const [dateFilter, setDateFilter] = useState("");
  const [sortOpen, setSortOpen] = useState(false);

  const isPremium = usePremiumAccess();
  const { data: members } = useMembers();
  const { data: avatars } = useMemberAvatars();
  const who: Who = {
    name: (id) =>
      id === user?.id ? "You" : (members?.find((m) => m.id === id)?.display_name ?? "Your partner"),
    avatar: (id) => avatars?.[id],
  };
  const lastSeen = useFeedLastSeen(coupleId, tab === "feed");
  const maxBatch = isPremium ? FREE_BATCH + PREMIUM_EXTRA : FREE_BATCH;

  const { data: photos } = useQuery({
    queryKey: ["photos", coupleId],
    enabled: !!coupleId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("photos")
        .select("*")
        .eq("couple_id", coupleId!)
        .order("taken_on", { ascending: false })
        .order("created_at", { ascending: false });
      if (error) throw error;
      const paths = (data ?? []).map((p) => p.storage_path).filter((x): x is string => !!x);
      const urlByPath = await signedUrls("photos", paths);
      return (data ?? []).map((p) => ({
        ...p,
        url: p.storage_path ? (urlByPath.get(p.storage_path) ?? null) : null,
      })) as PhotoWithUrl[];
    },
  });

  const upload = useMutation({
    mutationFn: async () => {
      if (files.length === 0) throw new Error("Pick a photo first");
      for (const file of files.slice(0, maxBatch)) {
        const blob = await compressImage(file);
        const path = `${coupleId}/${crypto.randomUUID()}.jpg`;
        const { error: upErr } = await supabase.storage
          .from("photos")
          .upload(path, blob, { contentType: "image/jpeg", cacheControl: "31536000" });
        if (upErr) throw upErr;
        const { error } = await supabase.from("photos").insert({
          couple_id: coupleId!,
          created_by: user!.id,
          storage_path: path,
          caption: caption.trim() || null,
          location: place.trim() || null,
          album: album.trim() || null,
          taken_on: takenOn,
        });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      setFiles([]);
      setCaption("");
      setPlace("");
      if (fileRef.current) fileRef.current.value = "";
      void qc.invalidateQueries({ queryKey: ["photos"] });
      setUploadOpen(false);
      toast.success("Added to your memories");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const pin = useMutation({
    mutationFn: async (post: PhotoWithUrl) => {
      if (!post.is_pinned) {
        const { error: clearErr } = await supabase
          .from("photos")
          .update({ is_pinned: false })
          .eq("couple_id", coupleId!)
          .eq("is_pinned", true);
        if (clearErr) throw clearErr;
      }
      const { error } = await supabase
        .from("photos")
        .update({ is_pinned: !post.is_pinned })
        .eq("id", post.id);
      if (error) throw error;
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["photos"] }),
    onError: (e: Error) => toast.error(e.message),
  });

  const removePost = useMutation({
    mutationFn: async (post: PhotoWithUrl) => {
      await supabase.from("photo_comments").delete().eq("photo_id", post.id);
      await supabase.from("photo_reactions").delete().eq("photo_id", post.id);
      const { error } = await supabase.from("photos").delete().eq("id", post.id);
      if (error) throw error;
      if (post.storage_path) await supabase.storage.from("photos").remove([post.storage_path]);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["photos"] });
      toast.success("Post deleted");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const addTextPost = useMutation({
    mutationFn: async () => {
      const text = postBody.trim();
      if (!text) throw new Error("Write something first");
      const { error } = await supabase.from("photos").insert({
        couple_id: coupleId!,
        created_by: user!.id,
        storage_path: null,
        body: text,
        caption: caption.trim() || null,
        location: place.trim() || null,
        taken_on: takenOn,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setPostBody("");
      setCaption("");
      setPlace("");
      void qc.invalidateQueries({ queryKey: ["photos"] });
      setUploadOpen(false);
      toast.success("Posted to your feed");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const allRaw = photos ?? [];
  const all = dateFilter ? allRaw.filter((p) => p.taken_on === dateFilter) : allRaw;

  const sortByDate = byOrder(sortOrder);

  const albums = all
    .filter((p) => p.storage_path)
    .reduce<Record<string, PhotoWithUrl[]>>((acc, p) => {
      (acc[p.album?.trim() || UNSORTED] ??= []).push(p);
      return acc;
    }, {});

  // keep each album's photos sorted
  for (const name of Object.keys(albums)) {
    albums[name]?.sort(sortByDate);
  }

  const albumNames = Object.keys(albums).sort((a, b) => {
    if (a === UNSORTED) return 1;
    if (b === UNSORTED) return -1;
    // by the album's latest post, or its newest/oldest photo, depending on the order
    const cmp = orderKey(albums[a] ?? [], sortOrder).localeCompare(
      orderKey(albums[b] ?? [], sortOrder),
    );
    return sortOrder === "oldest" ? cmp : -cmp;
  });

  const shown = openAlbum ? (albums[openAlbum] ?? []) : [...all].sort(sortByDate);

  return (
    <AppLayout title="Memories" subtitle="Your shared gallery" critter="seal">
      <div className="mb-3 flex items-center gap-2">
        <div
          className="flex flex-1 gap-1 rounded-full bg-muted p-1"
          role="tablist"
          aria-label="Memories view"
        >
          {(["albums", "feed"] as const).map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={tab === t}
              onClick={() => {
                setTab(t);
                setOpenAlbum(null);
              }}
              className={cn(
                "press flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-full text-xs font-bold capitalize",
                tab === t ? "bg-card shadow-soft" : "text-muted-foreground",
              )}
            >
              {t === "albums" ? (
                <StyleIcon pixel="album" icon={Images} className="size-4" />
              ) : (
                <StyleIcon pixel="images" icon={Rows3} className="size-4" />
              )}
              {t}
            </button>
          ))}
        </div>
        <button
          type="button"
          aria-label="Sort and filter"
          onClick={() => setSortOpen(true)}
          className={cn(
            "press grid size-11 shrink-0 place-items-center rounded-full border border-border bg-card shadow-soft",
            (sortOrder !== "recent" || dateFilter) && "border-primary text-primary",
          )}
        >
          <StyleIcon pixel="sort" icon={ArrowUpDown} />
        </button>
        <button
          type="button"
          aria-label="Add photos"
          onClick={() => setUploadOpen(true)}
          className="press grid size-11 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground shadow-float"
        >
          <StyleIcon pixel="plus" icon={Plus} />
        </button>
      </div>

      {/* Active filter chip */}
      {dateFilter ? (
        <div className="mb-3 flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1.5 text-xs font-bold text-primary">
            <CalendarDays className="size-3.5" />
            {dateFilter}
          </span>
          <button
            type="button"
            onClick={() => setDateFilter("")}
            className="press text-xs font-bold text-muted-foreground underline"
          >
            Clear date
          </button>
        </div>
      ) : null}

      {photos === undefined ? (
        <ul className="space-y-5" aria-label="Loading memories">
          {[0, 1].map((i) => (
            <li key={i} className="card-soft overflow-hidden p-0">
              <div className="flex items-center gap-3 px-3 py-2.5">
                <span className="size-9 animate-pulse rounded-full bg-muted" />
                <span className="h-4 w-1/2 animate-pulse rounded-full bg-muted" />
              </div>
              <div className="aspect-[4/5] w-full animate-pulse bg-muted" />
            </li>
          ))}
        </ul>
      ) : all.length === 0 ? (
        <Card className="flex flex-col items-center gap-3 px-6 py-10 text-center">
          <span className="grid size-16 place-items-center rounded-full bg-primary/10 text-primary">
            <Images className="size-7" />
          </span>
          <div>
            <p className="font-display text-lg font-extrabold">
              {dateFilter ? "Nothing on this day" : "No memories yet"}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {dateFilter
                ? "Try another date, or clear the filter."
                : "Tap + to add a photo or write something sweet together."}
            </p>
          </div>
          {dateFilter ? (
            <button
              type="button"
              onClick={() => setDateFilter("")}
              className="press text-sm font-bold text-primary underline"
            >
              Clear date filter
            </button>
          ) : (
            <PrimaryButton onClick={() => setUploadOpen(true)}>Add your first memory</PrimaryButton>
          )}
        </Card>
      ) : tab === "feed" ? (
        <ul className="space-y-5">
          {(() => {
            const fresh = lastSeen
              ? allRaw.filter((p) => p.created_at > lastSeen && p.created_by !== user?.id)
              : [];
            if (!fresh.length) return null;
            const names = [...new Set(fresh.map((p) => who.name(p.created_by)))].join(" & ");
            return (
              <li className="flex items-center gap-2 rounded-2xl bg-primary/10 px-4 py-3 text-sm font-semibold text-primary">
                <span className="size-2 shrink-0 rounded-full bg-primary" aria-hidden="true" />
                {names} added {fresh.length} new {fresh.length === 1 ? "memory" : "memories"} since
                you last looked
              </li>
            );
          })()}
          {dateFilter ? null : <OnThisDay asListItem />}
          {buildFeedPosts(all, sortOrder).map((post) => (
            <FeedPostCard
              key={post.key}
              post={post}
              who={who}
              me={user?.id}
              lastSeen={lastSeen}
              onOpen={setOpen}
              onPin={(photo) => pin.mutate(photo)}
              onDelete={(photo) => removePost.mutate(photo)}
              deleting={removePost.isPending}
            />
          ))}
        </ul>
      ) : openAlbum ? (
        <>
          <div className="mb-3 flex items-center gap-2">
            <button
              type="button"
              onClick={() => setOpenAlbum(null)}
              className="press grid size-9 place-items-center rounded-full bg-card shadow-soft"
              aria-label="Back to albums"
            >
              <ChevronLeft className="size-4" />
            </button>
            <div className="min-w-0 flex-1">
              <p className="truncate font-display text-lg font-extrabold leading-tight">
                {openAlbum}
              </p>
              <p className="text-xs text-muted-foreground">
                {shown.length} photo{shown.length === 1 ? "" : "s"}
                {` · ${SORTS.find((o) => o.id === sortOrder)!.label.toLowerCase()}`}
              </p>
            </div>
          </div>
          <PhotoGrid photos={shown} onOpen={setOpen} />
        </>
      ) : (
        <ul className="grid grid-cols-2 gap-3">
          {albumNames.map((name) => {
            const list = albums[name] ?? [];
            const cover = list[0];
            const second = list[1];
            const count = list.length;
            return (
              <li key={name}>
                <button
                  type="button"
                  onClick={() => setOpenAlbum(name)}
                  className="press card-soft w-full overflow-hidden p-0 text-left"
                >
                  <span className="relative block aspect-square bg-muted">
                    {cover?.url ? (
                      <img
                        src={cover.url}
                        alt={name}
                        loading="lazy"
                        className="size-full object-cover"
                      />
                    ) : null}
                    {/* subtle second-photo peek like stacked album covers */}
                    {second?.url ? (
                      <span className="pointer-events-none absolute inset-y-2 right-0 w-1/4 overflow-hidden rounded-l-xl opacity-90 shadow-soft">
                        <img src={second.url} alt="" className="size-full object-cover" />
                      </span>
                    ) : null}
                    {count > 1 ? (
                      <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur-sm">
                        <Images className="size-3" />
                        {count}
                      </span>
                    ) : null}
                  </span>
                  <span className="block px-3 py-2.5">
                    <span className="block truncate text-sm font-bold">{name}</span>
                    <span className="block text-xs text-muted-foreground">
                      {count} memory{count === 1 ? "" : "ies"}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {/* Sort & date filter sheet */}
      {sortOpen ? (
        <div
          className="fixed inset-0 z-[70] flex items-end"
          role="dialog"
          aria-label="Sort and filter"
        >
          <button
            type="button"
            aria-label="Close sort"
            onClick={() => setSortOpen(false)}
            className="absolute inset-0 bg-foreground/30 backdrop-blur-[2px]"
          />
          <div className="relative w-full rounded-t-3xl bg-card p-4 shadow-float">
            <div className="mb-3 flex items-center justify-between">
              <p className="font-display text-lg font-extrabold">Sort &amp; find</p>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setSortOpen(false)}
                className="press grid size-9 place-items-center rounded-full bg-muted"
              >
                <X className="size-4" />
              </button>
            </div>

            <p className="mb-2 text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
              Order
            </p>
            <div className="mb-4 space-y-2" role="radiogroup" aria-label="Order">
              {SORTS.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  role="radio"
                  aria-checked={sortOrder === o.id}
                  onClick={() => {
                    setSortOrder(o.id);
                    setSortOpen(false);
                  }}
                  className={cn(
                    "press flex w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left",
                    sortOrder === o.id ? "border-primary bg-primary/10" : "border-border",
                  )}
                >
                  {o.id === "oldest" ? (
                    <ArrowDownAZ className="size-4 shrink-0 text-primary" />
                  ) : (
                    <ArrowUpDown className="size-4 shrink-0 text-primary" />
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-bold">{o.label}</span>
                    <span className="block text-xs text-muted-foreground">{o.detail}</span>
                  </span>
                </button>
              ))}
            </div>

            <p className="mb-2 text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
              Jump to a date
            </p>
            <Field label="Date">
              <TextInput
                type="date"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
              />
            </Field>
            <div className="mt-3 flex gap-2">
              <PrimaryButton onClick={() => setSortOpen(false)} className="flex-1">
                {dateFilter ? `Show ${dateFilter}` : "Done"}
              </PrimaryButton>
              {dateFilter ? (
                <button
                  type="button"
                  onClick={() => {
                    setDateFilter("");
                    setSortOpen(false);
                  }}
                  className="press rounded-2xl border border-border px-4 text-sm font-bold"
                >
                  Clear
                </button>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      {/* Upload sheet */}
      {uploadOpen ? (
        <div className="fixed inset-0 z-[70] flex items-end" role="dialog" aria-label="Add photos">
          <button
            type="button"
            aria-label="Close upload"
            onClick={() => setUploadOpen(false)}
            className="absolute inset-0 bg-foreground/30 backdrop-blur-[2px]"
          />
          <div className="relative max-h-[85vh] w-full overflow-y-auto rounded-t-3xl bg-card p-4 shadow-float">
            <div className="mb-3 flex items-center justify-between">
              <p className="font-display text-lg font-extrabold">Add memories</p>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setUploadOpen(false)}
                className="press grid size-9 place-items-center rounded-full bg-muted"
              >
                <X className="size-4" />
              </button>
            </div>
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2 rounded-2xl bg-muted p-1">
                {(["photo", "text"] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setAddKind(k)}
                    className={cn(
                      "press rounded-xl py-2 text-xs font-bold",
                      addKind === k ? "bg-card shadow-soft" : "text-muted-foreground",
                    )}
                  >
                    {k === "photo" ? "Photo" : "Text post"}
                  </button>
                ))}
              </div>
              {addKind === "text" ? (
                <Field label="What's on your mind?">
                  <TextArea
                    value={postBody}
                    onChange={(e) => setPostBody(e.target.value)}
                    maxLength={2000}
                    placeholder="Just thinking about you today…"
                  />
                </Field>
              ) : null}
              <button
                type="button"
                hidden={addKind === "text"}
                onClick={() => fileRef.current?.click()}
                className="press flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-border bg-background py-6 text-sm font-bold text-muted-foreground"
              >
                <ImagePlus className="size-5" />
                {files.length === 0
                  ? maxBatch > 1
                    ? `Choose up to ${maxBatch} photos`
                    : "Choose a photo"
                  : `${files.length} photo${files.length > 1 ? "s" : ""} selected`}
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                multiple={maxBatch > 1}
                className="hidden"
                onChange={(e) => {
                  const picked = Array.from(e.target.files ?? []);
                  if (picked.length > maxBatch) {
                    toast.error(
                      isPremium
                        ? `You can upload ${maxBatch} at a time.`
                        : `Free spaces upload ${FREE_BATCH} at a time — Premium adds ${PREMIUM_EXTRA} more.`,
                    );
                  }
                  setFiles(picked.slice(0, maxBatch));
                }}
              />
              <Field label="Caption">
                <TextInput
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  maxLength={200}
                  placeholder="That perfect afternoon"
                />
              </Field>
              <Field label="Where was this?">
                <TextInput
                  value={place}
                  onChange={(e) => setPlace(e.target.value)}
                  maxLength={120}
                  placeholder="Kyoto, the little ramen place"
                />
              </Field>
              {addKind === "text" ? null : (
                <Field label="Album (optional)">
                  <TextInput
                    value={album}
                    onChange={(e) => setAlbum(e.target.value)}
                    maxLength={60}
                    list="album-names"
                    placeholder="Japan trip"
                  />
                  <datalist id="album-names">
                    {albumNames
                      .filter((n) => n !== UNSORTED)
                      .map((n) => (
                        <option key={n} value={n} />
                      ))}
                  </datalist>
                </Field>
              )}
              <Field label="Date">
                <TextInput
                  type="date"
                  value={takenOn}
                  onChange={(e) => setTakenOn(e.target.value)}
                />
              </Field>
              {addKind === "text" ? (
                <PrimaryButton
                  disabled={!postBody.trim() || addTextPost.isPending}
                  onClick={() => addTextPost.mutate()}
                >
                  {addTextPost.isPending ? "Posting…" : "Post to feed"}
                </PrimaryButton>
              ) : (
                <PrimaryButton
                  disabled={files.length === 0 || upload.isPending}
                  onClick={() => upload.mutate()}
                >
                  {upload.isPending ? "Uploading…" : "Add to memories"}
                </PrimaryButton>
              )}
              {!isPremium ? (
                <p className="flex items-center justify-center gap-1.5 text-center text-xs text-muted-foreground">
                  <Sparkles className="size-3.5" />
                  Premium unlocks {PREMIUM_EXTRA} extra photos per upload.
                </p>
              ) : null}
              <p className="text-center text-xs text-muted-foreground">
                Photos are resized before upload to keep things light.
              </p>
            </div>
          </div>
        </div>
      ) : null}

      {open ? (
        <PhotoDetail
          photo={open}
          albumNames={albumNames.filter((n) => n !== UNSORTED)}
          onClose={() => setOpen(null)}
        />
      ) : null}
    </AppLayout>
  );
}

type FeedPost =
  | { kind: "single"; key: string; photo: PhotoWithUrl }
  | { kind: "carousel"; key: string; albumName: string; photos: PhotoWithUrl[] };

/** Group photos that share an album into one Instagram-style carousel post. */
function buildFeedPosts(photos: PhotoWithUrl[], sortOrder: SortOrder = "recent"): FeedPost[] {
  const byAlbum = new Map<string, PhotoWithUrl[]>();
  const singles: PhotoWithUrl[] = [];

  for (const p of photos) {
    const name = p.album?.trim();
    if (p.storage_path && name) {
      const list = byAlbum.get(name) ?? [];
      list.push(p);
      byAlbum.set(name, list);
    } else {
      singles.push(p);
    }
  }

  const posts: FeedPost[] = [];
  const order = byOrder(sortOrder);

  for (const [albumName, list] of byAlbum) {
    list.sort((a, b) => order(a, b) || Number(b.is_pinned) - Number(a.is_pinned));
    const only = list[0];
    if (list.length === 1 && only) {
      posts.push({ kind: "single", key: only.id, photo: only });
    } else {
      posts.push({ kind: "carousel", key: `album:${albumName}`, albumName, photos: list });
    }
  }

  for (const p of singles) {
    posts.push({ kind: "single", key: p.id, photo: p });
  }

  const photosOf = (post: FeedPost) => (post.kind === "carousel" ? post.photos : [post.photo]);
  posts.sort((a, b) => {
    const aPin = a.kind === "single" && a.photo.is_pinned ? 1 : 0;
    const bPin = b.kind === "single" && b.photo.is_pinned ? 1 : 0;
    if (bPin !== aPin) return bPin - aPin;
    const cmp = orderKey(photosOf(a), sortOrder).localeCompare(orderKey(photosOf(b), sortOrder));
    return sortOrder === "oldest" ? cmp : -cmp;
  });

  return posts;
}

const shortDate = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

/** "just now", "5 min ago", "3 h ago", "2 d ago", then the date. */
function postedAgo(iso: string) {
  const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  if (mins < 24 * 60) return `${Math.floor(mins / 60)} h ago`;
  if (mins < 7 * 24 * 60) return `${Math.floor(mins / (24 * 60))} d ago`;
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    ...(d.getFullYear() === new Date().getFullYear() ? {} : { year: "numeric" }),
  });
}

/** When this phone last opened the feed (kept on the phone only), for the New marker. */
function useFeedLastSeen(coupleId: string | null | undefined, active: boolean) {
  const key = coupleId ? `blublub:feed-seen:${coupleId}` : null;
  const [lastSeen, setLastSeen] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    if (!key || !active) return;
    let before: string | null = null;
    try {
      before = localStorage.getItem(key);
      localStorage.setItem(key, new Date().toISOString());
    } catch {
      /* storage blocked: nothing is marked new */
    }
    // The first visit ever marks nothing as new (everything would be)
    setLastSeen((seen) => (seen === undefined ? before : seen));
  }, [key, active]);
  return lastSeen ?? null;
}

type Who = { name: (id: string) => string; avatar: (id: string) => string | undefined };

function PosterAvatar({ id, who }: { id: string; who: Who }) {
  const url = who.avatar(id);
  return url ? (
    <img src={url} alt="" className="size-9 shrink-0 rounded-full object-cover" />
  ) : (
    <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary/15 text-sm font-extrabold text-primary">
      {who.name(id).trim().charAt(0).toUpperCase() || "?"}
    </span>
  );
}

/** One feed post: who posted it and when, the picture(s), reactions and comments. Pin, edit and
 *  delete sit in the ⋯ menu. In an album post, reactions, comments and the menu belong to the
 *  picture you've swiped to, so every picture has its own. */
function FeedPostCard({
  post,
  who,
  me,
  lastSeen,
  onOpen,
  onPin,
  onDelete,
  deleting,
}: {
  post: FeedPost;
  who: Who;
  me: string | undefined;
  lastSeen: string | null;
  onOpen: (p: PhotoWithUrl) => void;
  onPin: (p: PhotoWithUrl) => void;
  onDelete: (p: PhotoWithUrl) => void;
  deleting: boolean;
}) {
  const photos = post.kind === "carousel" ? post.photos : [post.photo];
  const [index, setIndex] = useState(0);
  const active = photos[Math.min(index, photos.length - 1)]!;
  const title =
    post.kind === "carousel"
      ? post.albumName
      : post.photo.caption || (post.photo.body ? "Note" : "Memory");
  const many = photos.length > 1;

  // Who posted: the latest poster leads; an album both added to names you both
  const latest = photos.reduce((m, p) => (p.created_at > m.created_at ? p : m), photos[0]!);
  const posters = [...new Set(photos.map((p) => p.created_by))];
  const byLine =
    posters.length > 1
      ? `${who.name(latest.created_by)} & ${who.name(posters.find((id) => id !== latest.created_by)!)}`
      : who.name(latest.created_by);
  const fresh = lastSeen
    ? photos.filter((p) => p.created_at > lastSeen && p.created_by !== me).length
    : 0;

  return (
    <li className="card-soft overflow-hidden p-0">
      <div className="flex items-center gap-3 px-3 py-2.5">
        <PosterAvatar id={latest.created_by} who={who} />
        <div className="min-w-0 flex-1">
          <p className="flex min-w-0 items-center gap-1.5 text-sm leading-tight">
            <span className="truncate font-bold">{byLine}</span>
            <span className="shrink-0 text-xs text-muted-foreground">
              · {postedAgo(latest.created_at)}
            </span>
            {fresh ? (
              <span className="shrink-0 rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold text-primary-foreground">
                {many && fresh > 1 ? `${fresh} new` : "New"}
              </span>
            ) : null}
          </p>
          <p className="truncate text-[11px] text-muted-foreground">
            {title} · {shortDate(active.taken_on)}
            {many ? ` · ${photos.length} photos` : ""}
          </p>
        </div>
        {active.is_pinned ? (
          <span className="text-primary" aria-label="Pinned">
            <StyleIcon pixel="bookmark" icon={Pin} className="size-4" />
          </span>
        ) : null}
        <PostMenu
          photo={active}
          many={many}
          deleting={deleting}
          onPin={() => onPin(active)}
          onEdit={() => onOpen(active)}
          onDelete={() => onDelete(active)}
        />
      </div>

      {post.kind === "carousel" ? (
        <AlbumCarousel photos={post.photos} onOpen={onOpen} onIndexChange={setIndex} />
      ) : post.photo.url ? (
        <button type="button" className="block w-full" onClick={() => onOpen(post.photo)}>
          <img
            src={post.photo.url}
            alt={post.photo.caption ?? "Shared memory"}
            loading="lazy"
            className="aspect-[4/5] w-full object-cover"
          />
        </button>
      ) : post.photo.body ? (
        <div className="tile-peach px-5 py-10">
          <p className="whitespace-pre-wrap break-words text-center text-base font-medium leading-relaxed">
            {post.photo.body}
          </p>
        </div>
      ) : null}

      <div className="p-3">
        {active.caption && active.url && post.kind === "carousel" ? (
          <p className="text-sm">{active.caption}</p>
        ) : null}
        {active.body && active.url ? (
          <p className="mt-1 whitespace-pre-wrap break-words text-sm">{active.body}</p>
        ) : null}
        {active.location ? (
          <p className="mt-1 flex items-center gap-1 text-xs font-semibold text-primary">
            <StyleIcon pixel="mapPin" icon={MapPin} className="size-3.5" />
            {active.location}
          </p>
        ) : null}

        <div className="mt-3">
          <ReactionBar key={`r-${active.id}`} postId={active.id} />
        </div>

        <PhotoComments
          key={`c-${active.id}`}
          photoId={active.id}
          compact
          label={many ? `Photo ${index + 1} of ${photos.length}` : undefined}
        />
      </div>
    </li>
  );
}

/** The ⋯ menu of a post: pin, edit, and delete (which asks first, right there). */
function PostMenu({
  photo,
  many,
  deleting,
  onPin,
  onEdit,
  onDelete,
}: {
  photo: PhotoWithUrl;
  many: boolean;
  deleting: boolean;
  onPin: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const close = () => {
    setOpen(false);
    setConfirm(false);
  };
  const thing = photo.storage_path ? (many ? "this photo" : "this picture") : "this note";
  const item =
    "press flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-semibold hover:bg-muted";
  return (
    <div className="relative shrink-0">
      <button
        type="button"
        aria-label="More"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => (open ? close() : setOpen(true))}
        className="press -mr-1 grid size-10 place-items-center rounded-full text-muted-foreground"
      >
        <MoreHorizontal className="size-5" />
      </button>
      {open ? (
        <>
          <button
            type="button"
            aria-label="Close menu"
            tabIndex={-1}
            className="fixed inset-0 z-20 cursor-default"
            onClick={close}
          />
          <div
            role="menu"
            className="card-raised absolute right-0 top-11 z-30 w-60 p-1.5"
            onKeyDown={(e) => {
              if (e.key === "Escape") close();
            }}
          >
            {confirm ? (
              <div className="p-2">
                <p className="text-sm font-bold">Delete {thing}?</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  It&apos;s removed for both of you, with its reactions and comments. This
                  can&apos;t be undone.
                </p>
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    onClick={close}
                    className="press min-h-10 flex-1 rounded-xl border border-border text-sm font-bold"
                  >
                    Keep it
                  </button>
                  <button
                    type="button"
                    disabled={deleting}
                    autoFocus
                    onClick={() => {
                      onDelete();
                      close();
                    }}
                    className="press min-h-10 flex-1 rounded-xl bg-destructive text-sm font-bold text-destructive-foreground disabled:opacity-50"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ) : (
              <>
                <button
                  type="button"
                  role="menuitem"
                  autoFocus
                  className={item}
                  onClick={() => {
                    onPin();
                    close();
                  }}
                >
                  <StyleIcon pixel="bookmark" icon={Pin} className="size-4 text-muted-foreground" />
                  {photo.is_pinned
                    ? "Unpin"
                    : many
                      ? "Pin this photo to the top"
                      : "Pin to the top"}
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className={item}
                  onClick={() => {
                    onEdit();
                    close();
                  }}
                >
                  <StyleIcon
                    pixel="pencil"
                    icon={Pencil}
                    className="size-4 text-muted-foreground"
                  />
                  Edit
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className={cn(item, "text-destructive")}
                  onClick={() => setConfirm(true)}
                >
                  <StyleIcon pixel="trash" icon={Trash2} className="size-4" />
                  Delete…
                </button>
              </>
            )}
          </div>
        </>
      ) : null}
    </div>
  );
}

function AlbumCarousel({
  photos,
  onOpen,
  onIndexChange,
}: {
  photos: PhotoWithUrl[];
  onOpen: (p: PhotoWithUrl) => void;
  onIndexChange?: (i: number) => void;
}) {
  const [emblaRef, emblaApi] = useEmblaCarousel({ loop: false, dragFree: false });
  const [index, setIndex] = useState(0);

  const onSelect = useCallback(() => {
    if (!emblaApi) return;
    const i = emblaApi.selectedScrollSnap();
    setIndex(i);
    onIndexChange?.(i);
  }, [emblaApi, onIndexChange]);

  useEffect(() => {
    if (!emblaApi) return;
    onSelect();
    emblaApi.on("select", onSelect);
    emblaApi.on("reInit", onSelect);
    return () => {
      emblaApi.off("select", onSelect);
      emblaApi.off("reInit", onSelect);
    };
  }, [emblaApi, onSelect]);

  return (
    <div className="relative">
      <div className="overflow-hidden" ref={emblaRef}>
        <div className="flex touch-pan-y">
          {photos.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onOpen(p)}
              className="min-w-0 shrink-0 grow-0 basis-full"
            >
              {p.url ? (
                <img
                  src={p.url}
                  alt={p.caption ?? "Shared memory"}
                  loading="lazy"
                  className="aspect-[4/5] w-full object-cover"
                />
              ) : (
                <div className="aspect-[4/5] w-full bg-muted" />
              )}
            </button>
          ))}
        </div>
      </div>

      {photos.length > 1 ? (
        <div className="absolute bottom-3 left-0 right-0 flex justify-center gap-1">
          {photos.map((_, i) => (
            <span
              key={i}
              className={cn(
                "h-1.5 rounded-full transition-all duration-200",
                i === index ? "w-4 bg-white shadow-sm" : "w-1.5 bg-white/55",
              )}
            />
          ))}
        </div>
      ) : null}

      {photos.length > 1 ? (
        <span className="absolute right-3 top-3 rounded-full bg-black/45 px-2 py-0.5 text-[10px] font-bold tabular-nums text-white">
          {index + 1}/{photos.length}
        </span>
      ) : null}
    </div>
  );
}

function PhotoGrid({
  photos,
  onOpen,
}: {
  photos: PhotoWithUrl[];
  onOpen: (p: PhotoWithUrl) => void;
}) {
  return (
    <div className="grid grid-cols-3 gap-1.5">
      {photos.map((p) => (
        <button
          key={p.id}
          type="button"
          onClick={() => onOpen(p)}
          className="press relative aspect-square overflow-hidden rounded-2xl bg-muted"
        >
          {p.url ? (
            <img
              src={p.url}
              alt={p.caption ?? "Shared memory"}
              loading="lazy"
              className="size-full object-cover"
            />
          ) : null}
          {p.location ? (
            <span className="absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-black/60 to-transparent px-1.5 pb-1 pt-4 text-left text-[10px] font-bold text-white">
              {p.location}
            </span>
          ) : null}
        </button>
      ))}
    </div>
  );
}

function PhotoDetail({
  photo,
  albumNames,
  onClose,
}: {
  photo: PhotoWithUrl;
  albumNames: string[];
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [caption, setCaption] = useState(photo.caption ?? "");
  const [text, setText] = useState(photo.body ?? "");
  const [place, setPlace] = useState(photo.location ?? "");
  const [album, setAlbum] = useState(photo.album ?? "");
  const [takenOn, setTakenOn] = useState(photo.taken_on);

  const save = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from("photos")
        .update({
          body: text.trim() || null,
          caption: caption.trim() || null,
          location: place.trim() || null,
          album: album.trim() || null,
          taken_on: takenOn,
        })
        .eq("id", photo.id);
      if (error) throw error;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["photos"] });
      setEditing(false);
      toast.success("Memory updated");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: async () => {
      await supabase.from("photo_comments").delete().eq("photo_id", photo.id);
      const { error } = await supabase.from("photos").delete().eq("id", photo.id);
      if (error) throw error;
      if (photo.storage_path) await supabase.storage.from("photos").remove([photo.storage_path]);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["photos"] });
      toast.success("Memory deleted");
      onClose();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-background/95 backdrop-blur-sm">
      <div className="mx-auto max-w-lg px-4 py-4">
        <div className="flex justify-end gap-2">
          <button
            type="button"
            aria-label="Edit memory"
            onClick={() => setEditing((v) => !v)}
            className="press grid size-10 place-items-center rounded-full bg-card shadow-soft"
          >
            <Pencil className="size-4" />
          </button>
          <button
            type="button"
            aria-label="Delete memory"
            onClick={() => {
              if (window.confirm("Delete this memory for both of you?")) remove.mutate();
            }}
            className="press grid size-10 place-items-center rounded-full bg-destructive/15 text-destructive shadow-soft"
          >
            <Trash2 className="size-4" />
          </button>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="press grid size-10 place-items-center rounded-full bg-card shadow-soft"
          >
            <X className="size-5" />
          </button>
        </div>
        <div className="card-soft mt-2 overflow-hidden p-0">
          {photo.url ? (
            <img
              src={photo.url}
              alt={photo.caption ?? "Shared memory"}
              className="w-full object-cover"
            />
          ) : null}
          <div className="p-4">
            {editing ? (
              <div className="space-y-3">
                <Field label="Caption">
                  <TextInput
                    value={caption}
                    onChange={(e) => setCaption(e.target.value)}
                    maxLength={200}
                  />
                </Field>
                <Field label="Text">
                  <TextArea
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    rows={4}
                    maxLength={2000}
                  />
                </Field>
                <Field label="Where was this?">
                  <TextInput
                    value={place}
                    onChange={(e) => setPlace(e.target.value)}
                    maxLength={120}
                  />
                </Field>
                <Field label="Album">
                  <TextInput
                    value={album}
                    onChange={(e) => setAlbum(e.target.value)}
                    maxLength={60}
                    list="album-names-edit"
                  />
                  <datalist id="album-names-edit">
                    {albumNames.map((n) => (
                      <option key={n} value={n} />
                    ))}
                  </datalist>
                </Field>
                <Field label="Date">
                  <TextInput
                    type="date"
                    value={takenOn}
                    onChange={(e) => setTakenOn(e.target.value)}
                  />
                </Field>
                <PrimaryButton disabled={save.isPending} onClick={() => save.mutate()}>
                  {save.isPending ? "Saving…" : "Save changes"}
                </PrimaryButton>
              </div>
            ) : (
              <>
                <p className="text-sm font-bold">
                  {photo.caption ?? (photo.body ? "" : "Untitled")}
                </p>
                {photo.body ? (
                  <p className="whitespace-pre-wrap break-words text-sm">{photo.body}</p>
                ) : null}
                <p className="text-xs text-muted-foreground">{photo.taken_on}</p>
                {photo.album ? (
                  <p className="mt-1 text-xs font-semibold text-muted-foreground">
                    Album · {photo.album}
                  </p>
                ) : null}
                {photo.location ? (
                  <p className="mt-1 flex items-center gap-1 text-xs font-semibold text-primary">
                    <MapPin className="size-3.5" />
                    {photo.location}
                  </p>
                ) : null}
              </>
            )}
            <PhotoComments photoId={photo.id} />
          </div>
        </div>
      </div>
    </div>
  );
}

/** Every comment of the couple in one request (not one per photo), shared by all the posts. */
function useCoupleComments() {
  const coupleId = useCoupleId();
  return useQuery({
    queryKey: ["photo-comments-all", coupleId],
    enabled: !!coupleId,
    staleTime: 30_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("photo_comments")
        .select("*")
        .eq("couple_id", coupleId!)
        .order("created_at");
      if (error) throw error;
      return data ?? [];
    },
  });
}

/** Every reaction of the couple in one request, shared by all the posts. */
function useCoupleReactions() {
  const coupleId = useCoupleId();
  return useQuery({
    queryKey: ["photo-reactions-all", coupleId],
    enabled: !!coupleId,
    staleTime: 30_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("photo_reactions")
        .select("*")
        .eq("couple_id", coupleId!);
      if (error) throw error;
      return data ?? [];
    },
  });
}

/**
 * A photo's comments. `compact` (the feed): folded to the count and the latest comment until
 * tapped; the photo's own page shows them all with the box to write one.
 */
function PhotoComments({
  photoId,
  label,
  compact = false,
}: {
  photoId: string;
  label?: string | undefined;
  compact?: boolean;
}) {
  const coupleId = useCoupleId();
  const { data: user } = useAuthUser();
  const { data: members } = useMembers();
  const qc = useQueryClient();
  const [body, setBody] = useState("");
  const [expanded, setExpanded] = useState(!compact);
  const inputRef = useRef<HTMLInputElement>(null);

  const { data: all } = useCoupleComments();
  const comments = (all ?? []).filter((c) => c.photo_id === photoId);
  const refresh = () => void qc.invalidateQueries({ queryKey: ["photo-comments-all"] });

  const add = useMutation({
    mutationFn: async () => {
      const text = body.trim();
      if (!text) throw new Error("Write something first");
      const { error } = await supabase.from("photo_comments").insert({
        photo_id: photoId,
        couple_id: coupleId!,
        created_by: user!.id,
        body: text,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setBody("");
      refresh();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("photo_comments").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: refresh,
    onError: (e: Error) => toast.error(e.message),
  });

  const nameOf = (id: string) =>
    id === user?.id ? "You" : (members?.find((m) => m.id === id)?.display_name ?? "Partner");

  if (!expanded) {
    const last = comments[comments.length - 1];
    const open = (focus: boolean) => {
      setExpanded(true);
      if (focus) window.setTimeout(() => inputRef.current?.focus(), 0);
    };
    return (
      <div className="mt-3 space-y-1">
        {comments.length ? (
          <button
            type="button"
            onClick={() => open(false)}
            className="press block w-full text-left text-sm"
          >
            {comments.length > 1 ? (
              <span className="block text-xs font-semibold text-muted-foreground">
                View all {comments.length} comments
              </span>
            ) : null}
            <span className="line-clamp-1 break-words">
              <span className="font-bold">{nameOf(last!.created_by)}</span> {last!.body}
            </span>
          </button>
        ) : null}
        <button
          type="button"
          onClick={() => open(true)}
          className="press flex min-h-10 w-full items-center gap-2 text-left text-sm text-muted-foreground"
        >
          <StyleIcon pixel="comment" icon={MessageCircle} className="size-4" />
          Add a comment…
        </button>
      </div>
    );
  }

  return (
    <div className="mt-4 border-t border-border pt-3">
      <p className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground">
        <StyleIcon pixel="comment" icon={MessageCircle} className="size-4" />
        {comments.length
          ? `${comments.length} comment${comments.length > 1 ? "s" : ""}`
          : "Comments"}
        {label ? <span className="ml-auto text-xs">{label}</span> : null}
      </p>

      {comments.length > 0 ? (
        <ul className="mt-2 space-y-2">
          {comments.map((c) => (
            <li key={c.id} className="flex items-start gap-2 rounded-2xl bg-muted/60 px-3 py-2">
              <span className="min-w-0 flex-1">
                <span className="block text-xs font-bold text-primary">{nameOf(c.created_by)}</span>
                <span className="block whitespace-pre-wrap break-words text-sm">{c.body}</span>
              </span>
              {c.created_by === user?.id ? (
                <button
                  type="button"
                  aria-label="Delete comment"
                  onClick={() => remove.mutate(c.id)}
                  className="press -m-2 grid size-9 shrink-0 place-items-center text-muted-foreground"
                >
                  <StyleIcon pixel="trash" icon={Trash2} className="size-3.5" />
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}

      <form
        className="mt-3 flex items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          add.mutate();
        }}
      >
        <input
          ref={inputRef}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          maxLength={300}
          placeholder="Say something sweet…"
          aria-label="Write a comment"
          className="min-w-0 flex-1 rounded-full border border-border bg-background px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-ring"
        />
        <button
          type="submit"
          disabled={!body.trim() || add.isPending}
          aria-label="Post comment"
          className="press grid size-11 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground disabled:opacity-50"
        >
          <StyleIcon pixel="send" icon={Send} className="size-4" />
        </button>
      </form>
    </div>
  );
}

const REACTIONS = [
  { kind: "heart", label: "Heart" },
  { kind: "laugh", label: "Laugh" },
  { kind: "hug", label: "Hug" },
] as const;

function ReactionBar({ postId }: { postId: string }) {
  const coupleId = useCoupleId();
  const { data: user } = useAuthUser();
  const qc = useQueryClient();

  const { data: all } = useCoupleReactions();
  const rows = (all ?? []).filter((r) => r.photo_id === postId);

  const toggle = useMutation({
    mutationFn: async (kind: string) => {
      const mine = rows.find((r) => r.user_id === user?.id && r.kind === kind);
      if (mine) {
        const { error } = await supabase.from("photo_reactions").delete().eq("id", mine.id);
        if (error) throw error;
        return;
      }
      const { error } = await supabase.from("photo_reactions").insert({
        photo_id: postId,
        couple_id: coupleId!,
        user_id: user!.id,
        kind,
      });
      if (error) throw error;
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["photo-reactions-all"] }),
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="flex flex-wrap gap-2">
      {REACTIONS.map((r) => {
        const list = rows.filter((x) => x.kind === r.kind);
        const mine = list.some((x) => x.user_id === user?.id);
        return (
          <button
            key={r.kind}
            type="button"
            aria-label={`${r.label}${list.length ? ` (${list.length})` : ""}`}
            aria-pressed={mine}
            onClick={() => toggle.mutate(r.kind)}
            className={cn(
              "press flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-sm",
              mine
                ? "border-primary bg-primary/10 font-bold text-primary"
                : "border-border bg-card",
            )}
          >
            <ReactionGlyph key={mine ? "on" : "off"} kind={r.kind} popped={mine} />
            {list.length > 0 ? <span className="text-xs">{list.length}</span> : null}
          </button>
        );
      })}
    </div>
  );
}

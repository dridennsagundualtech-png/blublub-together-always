/**
 * Profile & Settings: "Download everything" (lib/export-all.ts). Says what will be saved and
 * roughly how big it is (one request: the sizes of the photo files), then saves one zip to
 * Downloads, with progress and a way to stop.
 */
import { useQuery } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { exportEverything, type ExportProgress } from "@/lib/export-all";
import { useAuthUser, useCoupleId, useMembers } from "@/lib/session";

const mb = (bytes: number) =>
  bytes < 1024 * 1024 ? "under 1 MB" : `about ${Math.max(1, Math.round(bytes / 1024 / 1024))} MB`;

export function DownloadEverything() {
  const coupleId = useCoupleId();
  const { data: user } = useAuthUser();
  const { data: members } = useMembers();
  const [progress, setProgress] = useState<ExportProgress | null>(null);
  const [where, setWhere] = useState<string | null>(null);
  const abort = useRef<AbortController | null>(null);

  const { data: size } = useQuery({
    queryKey: ["photo-storage-size", coupleId],
    enabled: !!coupleId,
    staleTime: 10 * 60_000,
    queryFn: async () => {
      let bytes = 0;
      let count = 0;
      for (let offset = 0; offset < 20_000; offset += 1000) {
        const { data, error } = await supabase.storage
          .from("photos")
          .list(coupleId!, { limit: 1000, offset });
        if (error) throw error;
        const files = Array.isArray(data) ? data : [];
        for (const f of files) {
          const s = Number((f.metadata as { size?: number } | null)?.size ?? 0);
          if (s > 0) {
            bytes += s;
            count += 1;
          }
        }
        if (files.length < 1000) break;
      }
      return { bytes, count };
    },
  });

  const start = async () => {
    if (!coupleId || !user) return;
    setWhere(null);
    const ctrl = new AbortController();
    abort.current = ctrl;
    try {
      const saved = await exportEverything({
        coupleId,
        members: members ?? [],
        me: user.id,
        onProgress: setProgress,
        signal: ctrl.signal,
      });
      setWhere(saved);
      toast.success("Everything is saved");
    } catch (e) {
      if ((e as Error).name === "AbortError") toast("Stopped. Nothing was saved.");
      else toast.error(`Couldn't save everything: ${(e as Error).message}`);
    } finally {
      abort.current = null;
      setProgress(null);
    }
  };

  const busy = progress !== null;
  const pct = progress && progress.total ? Math.round((progress.done / progress.total) * 100) : 0;
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        One zip file with all your photos, the diary, letters, daily questions, chat, lists and
        check-ins, plus a page that shows it all in any browser. Voice notes are left out.
      </p>
      {size ? (
        <p className="text-xs text-muted-foreground">
          {size.count} photo{size.count === 1 ? "" : "s"}, {mb(size.bytes)} in all.
        </p>
      ) : null}
      {busy ? (
        <div className="space-y-2" aria-live="polite">
          <p className="text-sm font-semibold">
            {progress.step}
            {progress.total > 1 ? ` · ${progress.done} of ${progress.total}` : "…"}
          </p>
          <div className="h-2 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-primary transition-[width] duration-300"
              style={{ width: `${progress.total > 1 ? pct : 15}%` }}
            />
          </div>
          <button
            type="button"
            onClick={() => abort.current?.abort()}
            className="press min-h-10 rounded-full border border-border px-4 text-sm font-bold"
          >
            Stop
          </button>
        </div>
      ) : (
        <button
          type="button"
          disabled={!coupleId}
          onClick={() => void start()}
          className="press min-h-11 w-full rounded-full bg-primary text-sm font-bold text-primary-foreground disabled:opacity-50"
        >
          Download everything
        </button>
      )}
      {where ? (
        <p className="rounded-2xl bg-muted px-3 py-2 text-sm">
          Saved to <b>{where}</b>. Open <b>index.html</b> inside the zip to browse it.
        </p>
      ) : null}
    </div>
  );
}

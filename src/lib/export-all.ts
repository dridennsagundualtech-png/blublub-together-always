/**
 * "Download everything": one zip with all your photos and everything you've written, so your
 * memories never depend on any service. Inside:
 *   index.html   everything, readable in any browser (photos shown from the photos folder)
 *   photos/      every photo, named by date and caption
 *   chat.txt, diary.txt, letters.txt, questions.txt, lists.txt  the words, as plain text
 *   data.json    all of it in a form other apps can read
 * Voice notes are left out. The text is a handful of small requests; the photos are downloaded
 * one after another (three at a time), which is the only part that counts noticeably towards
 * the Supabase download allowance, once.
 */
import { supabase } from "@/integrations/supabase/client";
import { extra, type CheckinRow, type LetterBodyRow, type LetterRow } from "@/lib/extra-db";
import { openFileSink } from "@/lib/save-file";
import { signedUrls } from "@/lib/signed-urls";
import { moodLabel } from "@/lib/moods";
import { messageText } from "@/lib/taps";
import { ZipWriter } from "@/lib/zip";

export type ExportProgress = { step: string; done: number; total: number };

type Member = { id: string; display_name: string | null };

const esc = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!,
  );

/** A safe file name: no slashes or odd characters, not too long. */
const fileSafe = (s: string) =>
  [...s]
    .filter((c) => c.charCodeAt(0) >= 32)
    .join("")
    .replace(/[\\/:*?"<>|]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 60);

async function all<T>(query: PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]> {
  const { data, error } = await query;
  if (error)
    throw error instanceof Error
      ? error
      : new Error(String((error as { message?: string }).message ?? error));
  return data ?? [];
}

export async function exportEverything({
  coupleId,
  members,
  me,
  onProgress,
  signal,
}: {
  coupleId: string;
  members: Member[];
  me: string;
  onProgress: (p: ExportProgress) => void;
  signal: AbortSignal;
}): Promise<string> {
  const name = (id: string) =>
    id === me ? "You" : (members.find((m) => m.id === id)?.display_name ?? "Partner");
  const who = (id: string) => members.find((m) => m.id === id)?.display_name ?? "Someone";

  onProgress({ step: "Gathering your words", done: 0, total: 1 });
  const [
    photos,
    diary,
    messages,
    answers,
    todos,
    bucket,
    ideas,
    events,
    letters,
    bodies,
    checkins,
  ] = await Promise.all([
    all(
      supabase
        .from("photos")
        .select(
          "id, caption, body, location, album, storage_path, taken_on, created_by, created_at",
        )
        .eq("couple_id", coupleId)
        .order("taken_on"),
    ),
    all(supabase.from("diary_entries").select("*").eq("couple_id", coupleId).order("entry_date")),
    all(
      supabase
        .from("messages")
        .select("created_by, body, audio_path, created_at")
        .eq("couple_id", coupleId)
        .order("created_at"),
    ),
    all(
      supabase
        .from("question_answers")
        .select("question_id, created_by, body, answer_date")
        .eq("couple_id", coupleId)
        .order("answer_date"),
    ),
    all(supabase.from("todos").select("title, done, due_date").eq("couple_id", coupleId)),
    all(
      supabase
        .from("bucket_list")
        .select("title, notes, done, done_on, target_date")
        .eq("couple_id", coupleId),
    ),
    all(
      supabase
        .from("date_ideas")
        .select("title, notes, done, planned_for, is_private_note")
        .eq("couple_id", coupleId),
    ),
    all(
      supabase
        .from("events")
        .select("title, event_date, event_time, notes")
        .eq("couple_id", coupleId)
        .order("event_date"),
    ),
    all<LetterRow>(extra.from("letters").select("*").eq("couple_id", coupleId).order("created_at")),
    // Only the letters you may read come back (the database keeps sealed ones sealed)
    all<LetterBodyRow>(extra.from("letter_bodies").select("*").eq("couple_id", coupleId)),
    all<CheckinRow>(
      extra.from("checkins").select("*").eq("couple_id", coupleId).order("week_start"),
    ),
  ]);
  const questionIds = [...new Set(answers.map((a) => a.question_id))];
  const prompts = new Map<string, string>();
  if (questionIds.length) {
    for (const q of await all(
      supabase.from("questions").select("id, prompt").in("id", questionIds),
    )) {
      prompts.set(q.id, q.prompt);
    }
  }
  if (signal.aborted) throw new DOMException("Cancelled", "AbortError");

  const today = new Date().toISOString().slice(0, 10);
  const sink = await openFileSink(`BLUBLUB-memories-${today}.zip`, "application/zip");
  try {
    const zip = new ZipWriter((c) => sink.write(c));

    // —— Photos, three at a time ——
    const withFile = photos.filter((p) => p.storage_path);
    const urls = new Map<string, string>();
    for (let i = 0; i < withFile.length; i += 100) {
      const batch = await signedUrls(
        "photos",
        withFile.slice(i, i + 100).map((p) => p.storage_path!),
      );
      for (const [k, v] of batch) urls.set(k, v);
    }
    const saved = new Map<string, string>(); // photo id → path in the zip
    let done = 0;
    onProgress({ step: "Saving photos", done, total: withFile.length });
    for (let i = 0; i < withFile.length; i += 3) {
      if (signal.aborted) throw new DOMException("Cancelled", "AbortError");
      const group = withFile.slice(i, i + 3);
      const files = await Promise.all(
        group.map(async (p) => {
          const url = urls.get(p.storage_path!);
          if (!url) return null;
          const res = await fetch(url, { signal });
          if (!res.ok) return null;
          return new Uint8Array(await res.arrayBuffer());
        }),
      );
      for (let j = 0; j < group.length; j++) {
        const p = group[j]!;
        const bytes = files[j];
        if (bytes) {
          const label = fileSafe(p.caption || p.album || "memory") || "memory";
          const path = zip.uniqueName(`photos/${p.taken_on} ${label}.jpg`);
          await zip.add(path, bytes, new Date(p.created_at), true);
          saved.set(p.id, path);
        }
        done += 1;
      }
      onProgress({ step: "Saving photos", done, total: withFile.length });
    }

    // —— The words ——
    onProgress({ step: "Writing the pages", done: 0, total: 1 });
    const readable = new Map(bodies.map((b) => [b.letter_id, b.body]));
    const chat = messages
      .map((m) => {
        const text = m.audio_path ? "[voice note]" : messageText(m.body);
        return `${m.created_at.slice(0, 16).replace("T", " ")}  ${who(m.created_by)}: ${text}`;
      })
      .join("\n");
    const diaryText = diary
      .map(
        (d) =>
          `${d.entry_date}  ${who(d.created_by)}${moodLabel(d.mood) ? ` (${moodLabel(d.mood).toLowerCase()})` : ""}\n${d.title ? `${d.title}\n` : ""}${d.body}\n`,
      )
      .join("\n");
    const letterText = letters
      .map(
        (l) =>
          `${l.title}\nFrom ${who(l.created_by)} to ${who(l.recipient_id)}, written ${l.created_at.slice(0, 10)}\n${
            readable.get(l.id) ?? "(still sealed)"
          }\n`,
      )
      .join("\n");
    const byDay = new Map<string, typeof answers>();
    for (const a of answers) byDay.set(a.answer_date, [...(byDay.get(a.answer_date) ?? []), a]);
    const questionText = [...byDay.entries()]
      .map(
        ([day, list]) =>
          `${day}  ${prompts.get(list[0]!.question_id) ?? "Question"}\n${list
            .map((a) => `  ${who(a.created_by)}: ${a.body}`)
            .join("\n")}\n`,
      )
      .join("\n");
    const tick = (b: boolean) => (b ? "[x]" : "[ ]");
    const listText = [
      "To-dos",
      ...todos.map((t) => `${tick(t.done)} ${t.title}${t.due_date ? ` (by ${t.due_date})` : ""}`),
      "",
      "Bucket list",
      ...bucket.map((b) => `${tick(b.done)} ${b.title}${b.notes ? ` - ${b.notes}` : ""}`),
      "",
      "Date ideas",
      ...ideas
        .filter((i) => !i.is_private_note)
        .map((i) => `${tick(i.done)} ${i.title}${i.planned_for ? ` (${i.planned_for})` : ""}`),
      "",
      "Calendar",
      ...events.map(
        (e) => `${e.event_date}${e.event_time ? ` ${e.event_time.slice(0, 5)}` : ""}  ${e.title}`,
      ),
      "",
      "Weekly check-ins (how close, 1 to 5)",
      ...checkins.map(
        (c) =>
          `${c.week_start}  ${who(c.created_by)}: ${c.closeness}${c.went_well ? ` · went well: ${c.went_well}` : ""}${c.need ? ` · needs: ${c.need}` : ""}`,
      ),
    ].join("\n");

    const section = (title: string, body: string) =>
      body.trim() ? `<h2>${esc(title)}</h2>${body}` : "";
    const photoHtml = photos
      .map((p) => {
        const path = saved.get(p.id);
        const caption = [p.caption, p.location].filter(Boolean).join(" · ");
        return `<figure>${
          path
            ? `<img src="${esc(encodeURI(path))}" alt="${esc(p.caption ?? "A memory")}" loading="lazy">`
            : `<p class="note">${esc(p.body ?? "")}</p>`
        }<figcaption><b>${esc(p.taken_on)}</b> ${esc(caption)}${p.body && path ? `<br>${esc(p.body)}` : ""}<br><small>${esc(name(p.created_by))}</small></figcaption></figure>`;
      })
      .join("");
    const pre = (s: string) => (s.trim() ? `<pre>${esc(s)}</pre>` : "");
    const names = members
      .map((m) => m.display_name ?? "")
      .filter(Boolean)
      .join(" & ");
    const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(names || "BLUBLUB")} · memories</title><style>
body{font:16px/1.5 system-ui,sans-serif;margin:0 auto;max-width:920px;padding:24px 16px;color:#2a2126;background:#fbf7f2}
h1{font-size:2rem;margin:0}h2{margin-top:2.5rem;border-bottom:1px solid #e8ddd4;padding-bottom:.3rem}
.sub{color:#6f5f66}.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:14px}
figure{margin:0;background:#fff;border-radius:14px;overflow:hidden;box-shadow:0 1px 2px rgb(74 40 52/.08)}
img{display:block;width:100%;aspect-ratio:4/5;object-fit:cover}figcaption{padding:8px 10px;font-size:.85rem}
.note{padding:20px;margin:0;white-space:pre-wrap}pre{white-space:pre-wrap;font:inherit;background:#fff;padding:16px;border-radius:14px}
</style></head><body><h1>${esc(names || "Our memories")}</h1><p class="sub">Saved from BLUBLUB on ${esc(today)}: ${withFile.length} photos, ${diary.length} diary entries, ${letters.length} letters, ${messages.length} messages.</p>
${section("Memories", `<div class="grid">${photoHtml}</div>`)}
${section("Diary", pre(diaryText))}
${section("Letters", pre(letterText))}
${section("Daily questions", pre(questionText))}
${section("Lists, plans and check-ins", pre(listText))}
${section("Chat", pre(chat))}
</body></html>`;

    await zip.add("index.html", html);
    if (chat) await zip.add("chat.txt", chat);
    if (diaryText) await zip.add("diary.txt", diaryText);
    if (letterText) await zip.add("letters.txt", letterText);
    if (questionText) await zip.add("questions.txt", questionText);
    await zip.add("lists.txt", listText);
    await zip.add(
      "data.json",
      JSON.stringify(
        {
          saved_on: today,
          photos: photos.map((p) => ({ ...p, file: saved.get(p.id) ?? null })),
          diary,
          messages,
          question_answers: answers.map((a) => ({ ...a, question: prompts.get(a.question_id) })),
          todos,
          bucket_list: bucket,
          date_ideas: ideas,
          events,
          letters: letters.map((l) => ({ ...l, body: readable.get(l.id) ?? null })),
          checkins,
        },
        null,
        2,
      ),
    );
    await zip.finish();
    return await sink.close();
  } catch (e) {
    await sink.cancel();
    throw e;
  }
}

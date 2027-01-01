/**
 * PHONE BUILD ONLY — stands in for src/lib/save-file.ts: writes the file into the phone's
 * Downloads/BLUBLUB folder through the app's own Android code (BlublubNative.saveStart/…),
 * about half a megabyte at a time, so a large export never has to fit in memory.
 */
import { BlublubNative } from "@/spa/native";
import type { FileSink } from "@/lib/save-file";

export type { FileSink };

const PIECE = 512 * 1024;

function base64(bytes: Uint8Array) {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(s);
}

export async function openFileSink(name: string, mime: string): Promise<FileSink> {
  const { id } = await BlublubNative.saveStart({ name, mime });
  let buffered: Uint8Array[] = [];
  let size = 0;
  const flush = async () => {
    if (!size) return;
    const all = new Uint8Array(size);
    let at = 0;
    for (const b of buffered) {
      all.set(b, at);
      at += b.length;
    }
    buffered = [];
    size = 0;
    await BlublubNative.saveChunk({ id, base64: base64(all) });
  };
  return {
    async write(chunk) {
      buffered.push(chunk);
      size += chunk.length;
      if (size >= PIECE) await flush();
    },
    async close() {
      await flush();
      const { where } = await BlublubNative.saveFinish({ id });
      return where;
    },
    async cancel() {
      buffered = [];
      size = 0;
      await BlublubNative.saveFinish({ id, cancel: true }).catch(() => undefined);
    },
  };
}

/**
 * Saving a large file made piece by piece ("Download everything"). On the web the pieces are
 * collected and handed to the browser as one download; the phone app swaps this file for
 * src/spa/save-file.ts, which writes them straight into Downloads/BLUBLUB.
 */
export type FileSink = {
  write(chunk: Uint8Array): Promise<void>;
  /** Finishes the file and says where it went. */
  close(): Promise<string>;
  cancel(): Promise<void>;
};

export async function openFileSink(name: string, mime: string): Promise<FileSink> {
  const parts: BlobPart[] = [];
  return {
    async write(chunk) {
      parts.push(chunk.slice().buffer);
    },
    async close() {
      const url = URL.createObjectURL(new Blob(parts, { type: mime }));
      const a = Object.assign(document.createElement("a"), { href: url, download: name });
      document.body.append(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
      return "your browser's downloads";
    },
    async cancel() {
      parts.length = 0;
    },
  };
}

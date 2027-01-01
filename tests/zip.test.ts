import { describe, expect, test } from "bun:test";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { crc32, ZipWriter } from "../src/lib/zip";

describe("zip writer (Download everything)", () => {
  test("crc32 matches the standard check value", () => {
    expect(crc32(new TextEncoder().encode("123456789"))).toBe(0xcbf43926);
  });

  // Checked with the standard unzip tool, where the computer has it
  test.skipIf(!Bun.which("unzip"))(
    "makes a zip unzip accepts, UTF-8 names, unique paths",
    async () => {
      const parts: Uint8Array[] = [];
      const zip = new ZipWriter(async (c) => {
        parts.push(c.slice());
      });
      await zip.add("index.html", "<h1>Hello</h1>");
      await zip.add("photos/beach day.jpg", new Uint8Array([1, 2, 3, 4, 5]));
      await zip.add("photos/beach day.jpg", new Uint8Array([6, 7]));
      await zip.add("diary/café ☕.txt", "déjà vu");
      await zip.finish();
      const dir = mkdtempSync(path.join(tmpdir(), "zip-test-"));
      const file = path.join(dir, "out.zip");
      writeFileSync(file, Buffer.concat(parts));
      const test = Bun.spawnSync(["unzip", "-t", file]);
      expect(test.exitCode).toBe(0);
      const list = Bun.spawnSync(["unzip", "-Z1", file]).stdout.toString().trim().split("\n");
      expect(list).toEqual([
        "index.html",
        "photos/beach day.jpg",
        "photos/beach day (2).jpg",
        "diary/café ☕.txt",
      ]);
      expect(Bun.spawnSync(["unzip", "-p", file, "diary/café ☕.txt"]).stdout.toString()).toBe(
        "déjà vu",
      );
    },
  );
});

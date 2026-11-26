// Downloads the pictures that live on Lovable's servers (Our Room furniture and backgrounds,
// the seeds, the food roulette and part of the feelings pack) so the phone app can carry them
// and work offline. Run by `npm run phone:sync` before every phone build.
//
// The code refers to them as "/__l5e/assets-v1/<id>/<file>". They are saved under
// .phone-cache/hosted/ with that same path (git-ignored: the repository is public and these are
// the owner's uploaded art packs), and the phone build copies them into the app, where those
// addresses then point at the copy inside the app. Pictures already downloaded are kept.
import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  statSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";

/** The published web app. The pictures are fetched from here. */
const WEB_APP_ORIGIN = "https://blublub-together-always.lovable.app";
const PARALLEL = 6;
const TRIES = 4;

// Behind a proxy (cloud workspaces), Node's fetch only uses it when asked at start-up.
if ((process.env.HTTPS_PROXY || process.env.https_proxy) && !process.env.NODE_USE_ENV_PROXY) {
  const again = spawnSync(process.execPath, process.argv.slice(1), {
    stdio: "inherit",
    env: { ...process.env, NODE_USE_ENV_PROXY: "1", NODE_NO_WARNINGS: "1" },
  });
  process.exit(again.status ?? 1);
}

const root = path.resolve(import.meta.dirname, "../..");
const cache = path.join(root, ".phone-cache/hosted");
const PATTERN = /\/__l5e\/assets-v1\/[0-9a-f-]{36}\/[A-Za-z0-9._-]+/g;

/** Every hosted picture the app's code refers to. */
export function hostedPictures() {
  const found = new Set();
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const full = path.join(dir, name);
      if (statSync(full).isDirectory()) walk(full);
      else if (/\.(tsx?|json)$/.test(name)) {
        for (const m of readFileSync(full, "utf8").matchAll(PATTERN)) found.add(m[0]);
      }
    }
  };
  walk(path.join(root, "src"));
  return [...found].sort();
}

async function download(picture) {
  const target = path.join(cache, picture);
  let lastError = "";
  for (let attempt = 1; attempt <= TRIES; attempt += 1) {
    try {
      const res = await fetch(WEB_APP_ORIGIN + picture);
      const type = res.headers.get("content-type") ?? "";
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      if (!type.startsWith("image/")) throw new Error(`not a picture (${type || "no type"})`);
      const bytes = Buffer.from(await res.arrayBuffer());
      if (bytes.length === 0) throw new Error("empty file");
      mkdirSync(path.dirname(target), { recursive: true });
      writeFileSync(`${target}.part`, bytes);
      renameSync(`${target}.part`, target); // never leave a half-written picture behind
      return bytes.length;
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
      await new Promise((r) => setTimeout(r, attempt * 1500));
    }
  }
  throw new Error(`${picture}: ${lastError}`);
}

const all = hostedPictures();
const missing = all.filter((p) => !existsSync(path.join(cache, p)));
let downloadedBytes = 0;
const failures = [];
let next = 0;
await Promise.all(
  Array.from({ length: PARALLEL }, async () => {
    while (next < missing.length) {
      const picture = missing[next++];
      try {
        const bytes = await download(picture); // not `+= await`: that would lose parallel updates
        downloadedBytes += bytes;
      } catch (error) {
        failures.push(error.message);
      }
    }
  }),
);

const total = all.reduce((sum, p) => {
  const file = path.join(cache, p);
  return sum + (existsSync(file) ? statSync(file).size : 0);
}, 0);
console.log(
  `Hosted pictures: ${all.length - failures.length} of ${all.length} ready (${(total / 1e6).toFixed(1)} MB); ` +
    `${missing.length - failures.length} downloaded now (${(downloadedBytes / 1e6).toFixed(1)} MB).`,
);
if (failures.length) {
  console.error(`\nCould not download ${failures.length} picture(s) from ${WEB_APP_ORIGIN}:`);
  for (const f of failures.slice(0, 10)) console.error(`  ${f}`);
  console.error("\nThe phone app would show these as broken pictures, so the build stops here.");
  process.exit(1);
}

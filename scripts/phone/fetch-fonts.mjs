// Copies the app's fonts from Google Fonts into src/spa/fonts/ so the phone app works offline.
// The web app keeps loading them from Google; the phone build uses these copies instead
// (src/spa/fonts.css, imported by src/main.spa.tsx). The font list is read from the Google Fonts
// link in src/routes/__root.tsx, so run this again after changing that link.
//
//   node scripts/phone/fetch-fonts.mjs
//
// Only the Latin and Latin Extended character sets are kept (all of the app's text, plus
// accented letters). Characters outside them fall back to the phone's own fonts.
// The fonts are under the SIL Open Font License, which allows bundling; its text is saved too.
import { spawnSync } from "node:child_process";
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

if ((process.env.HTTPS_PROXY || process.env.https_proxy) && !process.env.NODE_USE_ENV_PROXY) {
  const again = spawnSync(process.execPath, process.argv.slice(1), {
    stdio: "inherit",
    env: { ...process.env, NODE_USE_ENV_PROXY: "1", NODE_NO_WARNINGS: "1" },
  });
  process.exit(again.status ?? 1);
}

const root = path.resolve(import.meta.dirname, "../..");
const out = path.join(root, "src/spa/fonts");
const KEEP = new Set(["latin", "latin-ext"]);
// A current Chrome on Android, so Google answers with the same files a phone would get.
const UA =
  "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36";

const rootSource = readFileSync(path.join(root, "src/routes/__root.tsx"), "utf8");
const cssUrl = /https:\/\/fonts\.googleapis\.com\/css2\?[^"]+/.exec(rootSource)?.[0];
if (!cssUrl) throw new Error("No Google Fonts link found in src/routes/__root.tsx");

const get = async (url, kind) => {
  const res = await fetch(url, { headers: { "user-agent": UA } });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return kind === "text" ? res.text() : Buffer.from(await res.arrayBuffer());
};

const css = await get(cssUrl, "text");
const blocks = [...css.matchAll(/\/\*\s*([\w-]+)\s*\*\/\s*@font-face\s*{([^}]*)}/g)];
const prop = (body, name) => new RegExp(`${name}:\\s*([^;]+);`).exec(body)?.[1].trim();

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const files = new Map(); // Google's file address -> our file name
const rules = [];
for (const [, subset, body] of blocks) {
  if (!KEEP.has(subset)) continue;
  const family = prop(body, "font-family").replace(/['"]/g, "");
  const url = /url\(([^)]+)\)/.exec(prop(body, "src"))[1];
  if (!files.has(url)) {
    const slug = family.toLowerCase().replace(/\s+/g, "-");
    const name = `${slug}-${subset}-${files.size}.woff2`;
    writeFileSync(path.join(out, name), await get(url, "binary"));
    files.set(url, name);
  }
  rules.push(
    `/* ${family}, ${subset} */\n@font-face {\n` +
      `  font-family: "${family}";\n` +
      `  font-style: ${prop(body, "font-style")};\n` +
      `  font-weight: ${prop(body, "font-weight")};\n` +
      `  font-display: swap;\n` +
      `  src: url("./fonts/${files.get(url)}") format("woff2");\n` +
      `  unicode-range: ${prop(body, "unicode-range")};\n}`,
  );
}

// The licence of each family, from Google's own font repository.
const families = [
  ...new Set([...cssUrl.matchAll(/family=([^:&]+)/g)].map((m) => m[1].replace(/\+/g, " "))),
];
for (const family of families) {
  const dir = family.toLowerCase().replace(/\s+/g, "");
  const text = await get(
    `https://raw.githubusercontent.com/google/fonts/main/ofl/${dir}/OFL.txt`,
    "text",
  );
  writeFileSync(path.join(out, `OFL-${dir}.txt`), text);
}

writeFileSync(
  path.join(root, "src/spa/fonts.css"),
  "/*\n * PHONE BUILD ONLY — made by scripts/phone/fetch-fonts.mjs, don't edit by hand.\n" +
    " * The app's fonts, carried inside the phone app so it needs no internet for them\n" +
    " * (the web app loads the same fonts from Google). Licences: src/spa/fonts/OFL-*.txt\n */\n\n" +
    rules.join("\n\n") +
    "\n",
);
const size = readdirSync(out)
  .filter((f) => f.endsWith(".woff2"))
  .reduce((sum, f) => sum + readFileSync(path.join(out, f)).length, 0);
console.log(
  `${families.length} font families, ${rules.length} font rules, ${files.size} files (${(size / 1e6).toFixed(2)} MB)`,
);

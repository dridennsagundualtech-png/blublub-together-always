// Checks that the PHONE build works with no internet except the database. Build and serve it:
//   node scripts/phone/fetch-hosted-pictures.mjs && npm run build:spa
//   npx vite preview --config vite.config.spa.ts --port 4173 --host 127.0.0.1 &
//   SPICY=1 BASE=http://127.0.0.1:4173 node scripts/visual/offline-check.mjs /tmp/shots/offline
// Every request outside the app's own files and the (pretend) database is refused and reported.
// The only allowed exception is map imagery on the Map page (the world map can't be carried).
import { readdirSync, statSync } from "node:fs";
import path from "node:path";
import { launch, openPhone, BASE, settle } from "./harness.mjs";

const [, , out = "/tmp/offline"] = process.argv;
const MAP_IMAGERY = /openstreetmap\.org|openfreemap\.org|maps\.eox\.at|arcgis\.com|mapillary\.com/;
let failed = 0;
const check = (label, ok, detail = "") => {
  if (!ok) failed += 1;
  console.log(`${ok ? "PASS" : "FAIL"}: ${label}${detail ? ` (${detail})` : ""}`);
};

const browser = await launch();
const { page, errors, outside } = await openPhone(browser, {
  signedIn: true,
  offline: true,
  skin: "pixel",
});
const go = async (to) => {
  await page.evaluate((p) => {
    window.history.pushState(null, "", p);
    window.dispatchEvent(new PopStateEvent("popstate"));
  }, to);
  await settle(page, 1600);
};
const brokenPictures = () =>
  page.evaluate(() =>
    [...document.images]
      .filter((img) => img.currentSrc && !img.currentSrc.startsWith("data:"))
      .filter((img) => !(img.complete && img.naturalWidth > 0))
      .map((img) => img.currentSrc),
  );

await page.goto(`${BASE}/`, { waitUntil: "domcontentloaded" });
await settle(page, 2500);
const pages = [
  "/",
  "/games",
  "/games/arcade",
  "/games/play/hop",
  "/food",
  "/cooldown",
  "/questions",
  "/nest",
  "/calendar",
  "/spicy",
  "/appearance",
  "/map",
];
for (const to of pages) {
  const before = outside.length;
  if (to !== "/") await go(to);
  // Our Room: open the decorations, so furniture pictures load too.
  if (to === "/games") {
    const tools = page.getByRole("button", { name: "Room tools" });
    if (await tools.count()) {
      await tools.click();
      await page
        .getByRole("menuitem", { name: /decorations/i })
        .click()
        .catch(() => {});
      await settle(page, 1200);
    }
    await page.screenshot({ path: `${out}-our-room.png` });
  }
  if (to === "/food" || to === "/cooldown")
    await page.screenshot({ path: `${out}${to.replace("/", "-")}.png` });
  const broken = await brokenPictures();
  const went = outside.slice(before).filter((u) => !(to === "/map" && MAP_IMAGERY.test(u)));
  check(
    `${to}: no broken pictures, nothing fetched from the internet`,
    broken.length === 0 && went.length === 0,
    [...broken.slice(0, 2), ...went.slice(0, 3)].join(" | "),
  );
  if (to === "/map") {
    const leaflet = await page.evaluate(() => typeof window.L === "object" && !!window.L.map);
    check("Map: the map library came from inside the app", leaflet);
    const tiles = outside.slice(before).filter((u) => MAP_IMAGERY.test(u)).length;
    console.log(`      (map imagery requests refused as expected offline: ${tiles})`);
    await page.screenshot({ path: `${out}-map.png` });
  }
}

// Every hosted picture the app refers to opens from inside the app.
const root = path.resolve(import.meta.dirname, "../..");
const cache = path.join(root, ".phone-cache/hosted");
const pictures = [];
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) walk(full);
    else pictures.push("/" + path.relative(cache, full).split(path.sep).join("/"));
  }
};
walk(cache);
const unopened = await page.evaluate(
  (list) =>
    Promise.all(
      list.map(
        (src) =>
          new Promise((resolve) => {
            const img = new Image();
            img.onload = () => resolve(img.naturalWidth > 0 ? null : src);
            img.onerror = () => resolve(src);
            img.src = src;
          }),
      ),
    ).then((r) => r.filter(Boolean)),
  pictures,
);
check(
  `all ${pictures.length} Our Room / food / feeling pictures open from inside the app`,
  unopened.length === 0,
  unopened.slice(0, 3).join(" | "),
);

// Fonts: each of the app's 12 font families is available without Google.
const families = [
  "Baloo 2",
  "Nunito",
  "Pixelify Sans",
  "Fredoka",
  "Caveat",
  "Orbitron",
  "Rajdhani",
  "Cinzel",
  "Lora",
  "Fraunces",
  "Bangers",
  "Figtree",
];
const fonts = await page.evaluate(async (list) => {
  // The browser's download log holds only so many entries and the picture check filled it.
  performance.clearResourceTimings();
  performance.setResourceTimingBufferSize(1000);
  const missing = [];
  for (const family of list) {
    const faces = await document.fonts.load(`600 20px "${family}"`, "Hello");
    if (!faces.length || faces.some((f) => f.status !== "loaded")) missing.push(family);
  }
  const files = performance
    .getEntriesByType("resource")
    .map((e) => e.name)
    .filter((n) => n.endsWith(".woff2"));
  return {
    missing,
    local: files.filter((f) => f.startsWith(location.origin)).length,
    total: files.length,
  };
}, families);
check(
  "all 12 fonts load from inside the app",
  // (Fonts already shown on earlier screens don't download again, so the count can be below 11.)
  fonts.missing.length === 0 && fonts.local === fonts.total,
  fonts.missing.length
    ? `missing: ${fonts.missing.join(", ")}`
    : `${fonts.local} font files downloaded, all from inside the app`,
);

// Manga style: its effects library (Sakuga VFX) is inside the app and draws on a tap.
await page.evaluate(() => {
  document.documentElement.dataset["skin"] = "manga";
});
const manga = await page.evaluate(async () => {
  for (let i = 0; i < 40 && !window.SakugaFX; i++) await new Promise((r) => setTimeout(r, 100));
  const button = [...document.querySelectorAll("button")].find(
    (b) => !b.disabled && b.getBoundingClientRect().width > 0,
  );
  button?.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
  await new Promise((r) => setTimeout(r, 150));
  const layer = document.querySelector("canvas.sakuga-fx");
  return {
    loaded: !!window.SakugaFX,
    canvas: !!layer,
    credit: /MIT License.*Justin Finkelman/.test(layer?.getAttribute("data-credit") ?? ""),
  };
});
check(
  "Manga style: its effects load from inside the app and draw on a tap",
  manga.loaded && manga.canvas && manga.credit,
  JSON.stringify(manga),
);
// Typing: カタカタ pops over the box. Wait for the tap's effects to end, then look for ink.
const typing = await page.evaluate(async () => {
  await new Promise((r) => setTimeout(r, 1800));
  const box = document.createElement("input");
  box.type = "text";
  box.style.cssText = "position:fixed;left:20px;top:300px;width:300px;height:44px";
  document.body.append(box);
  box.focus();
  box.value = "h";
  box.dispatchEvent(new InputEvent("input", { bubbles: true, data: "h" }));
  await new Promise((r) => setTimeout(r, 120));
  const layer = document.querySelector("canvas.sakuga-fx");
  const g = layer.getContext("2d");
  const k = layer.width / innerWidth;
  const px = g.getImageData(0, 200 * k, layer.width, 100 * k).data;
  let inked = 0;
  for (let i = 3; i < px.length; i += 4) if (px[i] > 200) inked += 1;
  box.remove();
  return inked;
});
check(
  "Manga style: typing pops カタカタ over the text box",
  typing > 400,
  `${typing} inked pixels`,
);

const fontRequests = outside.filter((u) => /fonts\.(googleapis|gstatic)\.com/.test(u));
const cdn = outside.filter((u) => /unpkg\.com|jsdelivr|cdnjs/.test(u));
check("nothing asked from Google Fonts", fontRequests.length === 0, fontRequests[0] ?? "");
check("no code fetched from public code servers", cdn.length === 0, cdn[0] ?? "");
const other = [...new Set(outside.filter((u) => !MAP_IMAGERY.test(u)).map((u) => new URL(u).host))];
check("the only internet use left is map imagery", other.length === 0, other.join(", "));
const real = [
  ...new Set(
    errors.filter(
      (e) =>
        !/WebSocket|_nonReactive|loadRouteMatch|ERR_INTERNET_DISCONNECTED|Failed to load resource/.test(
          e,
        ),
    ),
  ),
];
check("no page errors", real.length === 0, real.slice(0, 2).join(" | ").slice(0, 300));
console.log(failed === 0 ? "ALL PASSED" : `${failed} FAILED`);
await browser.close();
process.exit(failed === 0 ? 0 : 1);

/**
 * The Manga style's anime effects. While <html data-skin="manga"> is on, pressing things in the
 * app reacts like an anime impact frame, drawn with Sakuga VFX (src/vendor/sakuga, MIT, by
 * Justin Finkelman):
 *
 * - Main buttons (filled with the couple's colour, or "submit"): wedges while held; on the click
 *   the button flashes to ink and squashes, a spiky burst goes off behind it with crystal chips
 *   and smoke, and ドン! (big buttons) or ポン! (small ones) lands next to it.
 * - Main links (they open another screen, so the effect must not land on it): a quick swoosh.
 * - Switches and checkboxes: カチッ! with wedges and a glint when turned on, a puff when off.
 * - Tabs and the tab bar: speed lines.
 * - Every other button or link: three little wedges at its corner.
 * - Typing in a text box or the chat: each key gives the box a little press and flicks wedges off
 *   its end, and カタカタ pops above it (at most once every ¾ s), like Sakuga's prompt composer.
 *
 * Effects only decorate: what the tap does happens anyway. The library is downloaded with the
 * app but only started in this style, and it draws nothing when the phone asks for reduced motion.
 */
import { useEffect } from "react";

type Opts = Record<string, unknown>;
type SakugaFX = {
  P: { fill: string; shade: string; line: string; accent: string; ink: string; sfx: string[] };
  calm: boolean;
  g: CanvasRenderingContext2D | null;
  TAU: number;
  rnd: (a?: number, b?: number) => number;
  later: (ms: number, f: () => void) => void;
  persist: (draw: () => void) => { dead?: boolean };
  puff: (x: number, y: number, o?: Opts) => void;
  burst: (x: number, y: number, o?: Opts) => void;
  shards: (x: number, y: number, o?: Opts) => void;
  lines: (x: number, y: number, o?: Opts) => void;
  ticks: (x: number, y: number, o?: Opts) => void;
  donut: (x: number, y: number, o?: Opts) => void;
  wob: (x: number, y: number, o?: Opts) => void;
  kira: (x: number, y: number, o?: Opts) => void;
  sfx: (
    word: "don" | "pon" | "kachi" | "shu" | "zuza" | "gogo" | "katakata",
    x: number,
    y: number,
    o?: Opts,
  ) => void;
  hollow: () => Opts;
};

declare global {
  interface Window {
    SakugaFX?: SakugaFX;
  }
}

const INK = "#1d1a4a";
/** The library's MIT notice. The build drops comments, so it ships as text on the effects layer. */
const CREDIT =
  "Sakuga VFX | MIT License | Copyright (c) 2026 Justin Finkelman | https://github.com/finktheartist/sakuga-vfx";
const TARGETS =
  'button, a[href], [role="button"], [role="switch"], [role="tab"], [role="checkbox"], [role="radio"], input[type="checkbox"], input[type="radio"], summary';

let fx: SakugaFX | null = null;
let loading: Promise<SakugaFX | null> | null = null;

function load(): Promise<SakugaFX | null> {
  loading ??= import("@/vendor/sakuga/core.js")
    .then(() => {
      fx = window.SakugaFX ?? null;
      credit();
      paletteFromTheme();
      return fx;
    })
    .catch(() => {
      loading = null; // try again next time the style is turned on
      return null;
    });
  return loading;
}

/** Makes the effects layer up front (the library picks it up), carrying the licence notice. */
function credit() {
  let layer = document.querySelector("canvas.sakuga-fx");
  if (!layer) {
    layer = Object.assign(document.createElement("canvas"), { className: "sakuga-fx" });
    layer.setAttribute("aria-hidden", "true");
    document.body.append(layer);
  }
  layer.setAttribute("data-credit", CREDIT);
}

/** The effects take the couple's colours: their main colour for wedges, lavender for shading. */
function paletteFromTheme() {
  if (!fx) return;
  const css = getComputedStyle(document.documentElement);
  const read = (name: string, fallback: string) => css.getPropertyValue(name).trim() || fallback;
  Object.assign(fx.P, {
    fill: "#ffffff",
    shade: read("--lavender", "#b8b3ff"),
    line: INK,
    ink: INK,
    accent: read("--primary", "#ff5fa8"),
    sfx: [INK, "#ffffff"],
  });
}

const reducedMotion = () =>
  typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Where an element is, in page coordinates (the effects layer scrolls with the page). */
function place(el: Element) {
  const r = el.getBoundingClientRect();
  return {
    r,
    x: r.left + scrollX + r.width / 2,
    y: r.top + scrollY + r.height / 2,
    w: r.width,
    h: r.height,
  };
}

type Kind = "main" | "go" | "toggle" | "tab" | "other";

function kindOf(el: HTMLElement): Kind {
  const role = el.getAttribute("role");
  if (
    role === "switch" ||
    role === "checkbox" ||
    role === "radio" ||
    (el instanceof HTMLInputElement && (el.type === "checkbox" || el.type === "radio"))
  ) {
    return "toggle";
  }
  if (role === "tab" || el.closest("nav.fixed")) return "tab";
  const cls = typeof el.className === "string" ? el.className : "";
  if (
    /(^|\s)(bg-primary|featured-gradient)(\s|$)|bg-gradient/.test(cls) ||
    (el instanceof HTMLButtonElement && el.type === "submit")
  ) {
    return el instanceof HTMLAnchorElement ? "go" : "main";
  }
  return "other";
}

function isOn(el: HTMLElement): boolean {
  if (el instanceof HTMLInputElement) return el.checked;
  const state = el.getAttribute("aria-checked") ?? el.getAttribute("aria-pressed");
  if (state) return state === "true";
  return el.getAttribute("data-state") === "checked" || el.getAttribute("data-state") === "on";
}

/** Squash and stretch, keeping volume (Sakuga's rule), with an overshoot. */
function squash(el: HTMLElement, amount: number) {
  if (reducedMotion() || typeof el.animate !== "function") return;
  const a = amount;
  el.animate(
    [
      { transform: `scale(${1 + 0.18 * a}, ${1 - 0.26 * a})` },
      { transform: `scale(${1 - 0.06 * a}, ${1 + 0.12 * a})`, offset: 0.45 },
      { transform: `scale(${1 + 0.02 * a}, ${1 - 0.02 * a})`, offset: 0.75 },
      { transform: "none" },
    ],
    { duration: 460, easing: "ease-out" },
  );
}

/** Keeps the effects off the button itself, so the burst looks like it is behind it. */
function cutOut(f: SakugaFX, el: HTMLElement, r: DOMRect, ms: number) {
  const radius = Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, r.height / 2);
  const x = r.left + scrollX;
  const y = r.top + scrollY;
  const handle = f.persist(() => {
    const g = f.g;
    if (!g) return;
    g.globalCompositeOperation = "destination-out";
    g.beginPath();
    g.roundRect(x - 1, y - 1, r.width + 2, r.height + 2, radius);
    g.fill();
  });
  f.later(ms, () => {
    handle.dead = true;
  });
}

/** The word goes above the thing, or below it when there is no room above. */
function wordSpot(p: ReturnType<typeof place>, size: number, gap: number) {
  const half = size * 0.62 + 6; // the lettering is drawn a little wider than its size
  const x = Math.min(Math.max(p.x + 10, scrollX + half), scrollX + innerWidth - half);
  const above = p.r.top > gap + size * 0.4;
  return { x, y: above ? p.y - gap : p.y + gap };
}

function impact(f: SakugaFX, el: HTMLElement) {
  const p = place(el);
  if (!p.w || !p.h) return;
  const k = Math.min(1, Math.max(0.45, p.w / 230)); // small buttons get a smaller hit
  el.classList.add("mg-hit");
  window.setTimeout(() => el.classList.remove("mg-hit"), 170);
  squash(el, 0.55 + 0.45 * k);
  f.burst(p.x, p.y, { r: 56 * k + Math.min(p.h, 56) * 0.6, spikes: k > 0.7 ? 17 : 13, life: 0.46 });
  f.shards(p.x, p.y, {
    n: Math.round(6 + 5 * k),
    speed: 140 + 120 * k,
    size: 4 + 5 * k,
    life: 0.9,
    arc: f.TAU,
    grav: 300,
  });
  for (const [dx, dy] of [
    [-1, -0.5],
    [1, -1],
    [-1, 0.9],
    [1, 1],
  ] as const) {
    f.puff(p.x + dx * (p.w / 2 + 6), p.y + dy * (10 + 16 * k), {
      size: f.rnd(8, 11) + 5 * k,
      n: 5,
      vx: dx * 46 * k,
      vy: dy * 30 * k - 6,
      life: f.rnd(0.7, 1),
    });
  }
  cutOut(f, el, p.r, 520);
  const big = k > 0.72;
  const size = big ? 150 : 96;
  const spot = wordSpot(p, size, p.h / 2 + size * 0.38);
  f.sfx(big ? "don" : "pon", spot.x, spot.y, { size, rot: -0.12, life: 1 });
  f.later(200, () => {
    f.wob(p.x - p.w / 2 - 8, p.y, { dir: -1 });
    f.wob(p.x + p.w / 2 + 8, p.y, { dir: 1 });
    f.donut(p.x + 6, p.y - p.h / 2 - 14, { r: 12 + 14 * k, vx: 22, vy: -52, life: 1.1 });
  });
}

function toggled(f: SakugaFX, el: HTMLElement) {
  const p = place(el);
  if (!p.w || !p.h) return;
  squash(el, 0.5);
  if (isOn(el)) {
    f.ticks(p.x + p.w / 2 + 2, p.y - p.h / 2, { dir: -0.8, n: 3, r: 4, len: 12, life: 0.45 });
    f.kira(p.x + p.w / 2 - 4, p.y - p.h / 2 + 2, { r: 9, life: 0.7 });
    const spot = wordSpot(p, 70, p.h / 2 + 26);
    f.sfx("kachi", spot.x, spot.y, { size: 70, rot: -0.1, life: 0.8 });
  } else {
    f.wob(p.x - p.w / 2 - 6, p.y, { dir: -1, r: 9, life: 0.35 });
    f.puff(p.x - p.w / 2 + 6, p.y + p.h / 2, { size: 7, n: 4, vx: -18, vy: -10, life: 0.6 });
  }
}

/** A main link: speed lines off both sides and wedges, all gone before the next screen settles. */
function swoosh(f: SakugaFX, el: HTMLElement) {
  const p = place(el);
  if (!p.w || !p.h) return;
  const spread = Math.min(18, p.h * 0.3);
  f.lines(p.x - p.w / 2, p.y, { n: 5, dir: Math.PI, len: 30, spread, life: 0.26 });
  f.lines(p.x + p.w / 2, p.y, { n: 5, dir: 0, len: 30, spread, life: 0.26 });
  f.ticks(p.x + p.w / 2 - 8, p.y - p.h / 2 - 4, {
    dir: -1.05,
    n: 3,
    r: 5,
    len: 16,
    fan: 0.36,
    life: 0.3,
  });
}

function tabbed(f: SakugaFX, el: HTMLElement) {
  const p = place(el);
  if (!p.w || !p.h) return;
  const spread = Math.max(6, p.h * 0.3);
  f.lines(p.x - p.w / 2 + 4, p.y, { n: 4, dir: Math.PI, len: 22, spread, life: 0.3 });
  f.lines(p.x + p.w / 2 - 4, p.y, { n: 4, dir: 0, len: 22, spread, life: 0.3 });
  f.ticks(p.x, p.y - p.h / 2, { dir: -Math.PI / 2, n: 3, r: 4, len: 10, fan: 0.5, life: 0.4 });
}

function nudged(f: SakugaFX, el: HTMLElement) {
  const p = place(el);
  if (!p.w || !p.h) return;
  const small = p.w < 60;
  f.ticks(p.x + p.w / 2 - (small ? 2 : 8), p.y - p.h / 2 - (small ? 2 : 4), {
    dir: -1.05,
    n: 3,
    r: small ? 3 : 5,
    len: small ? 11 : 15,
    fan: 0.36,
    life: 0.45,
  });
}

/** Text boxes typing counts in (not sliders, colour pickers and the like). */
const TYPED = new Set(["text", "search", "email", "url", "tel", "password", "number", ""]);

function typedBox(e: Event): HTMLElement | null {
  const el = e.target instanceof HTMLElement ? e.target : null;
  if (!el || el.closest("[data-no-fx]")) return null;
  if (el instanceof HTMLTextAreaElement) return el;
  if (el instanceof HTMLInputElement) return TYPED.has(el.type) ? el : null;
  return el.isContentEditable ? el : null;
}

let lastWord = 0;

/** A key typed: the box gets pressed a little, wedges flick off its end, and now and then カタカタ. */
function typed(f: SakugaFX, el: HTMLElement) {
  const p = place(el);
  if (!p.w || !p.h) return;
  if (!reducedMotion() && typeof el.animate === "function") {
    el.animate([{ transform: "scale(1.012, 0.94)" }, { transform: "none" }], {
      duration: 180,
      easing: "ease-out",
    });
  }
  const end = p.x + p.w / 2 - Math.min(14, p.w * 0.1);
  const lip = Math.min(p.h / 2, 22);
  const col = f.P.shade;
  f.ticks(end, p.y - lip, { dir: -0.65, n: 2, r: 5, len: 11, fan: 0.5, life: 0.24, col });
  f.ticks(end, p.y + lip, { dir: 0.75, n: 2, r: 5, len: 11, fan: 0.5, life: 0.24, col });
  const now = performance.now();
  if (now - lastWord > 750) {
    lastWord = now;
    const size = 80;
    // Over the start of the box, where the writing is, and inside the screen
    const spot = wordSpot(
      { ...p, x: Math.min(p.x, p.r.left + scrollX + 70) },
      size,
      Math.min(p.h / 2, 26) + 38,
    );
    f.sfx("katakata", spot.x, spot.y, { size, rot: -0.07, life: 0.5 });
  }
}

function onInput(e: Event) {
  const f = fx;
  if (!f) return;
  const box = typedBox(e);
  if (box) typed(f, box);
}

function targetOf(e: Event): HTMLElement | null {
  const start = e.target instanceof Element ? e.target : null;
  const el = start?.closest<HTMLElement>(TARGETS) ?? null;
  if (!el || el.closest("[data-no-fx]")) return null;
  if ((el as HTMLButtonElement).disabled || el.getAttribute("aria-disabled") === "true")
    return null;
  return el;
}

function onPointerDown(e: PointerEvent) {
  const f = fx;
  if (!f || e.button > 0) return;
  const el = targetOf(e);
  if (!el || (kindOf(el) !== "main" && kindOf(el) !== "go")) return;
  // Anticipation: wedges over it and wobble marks beside it while it is held
  const p = place(el);
  f.ticks(p.x, p.y - p.h / 2 - 6, { dir: -Math.PI / 2, n: 3, r: 4, len: 12, fan: 0.5 });
  f.wob(p.x - p.w / 2 - 6, p.y, { dir: -1, r: 9, life: 0.3 });
  f.wob(p.x + p.w / 2 + 6, p.y, { dir: 1, r: 9, life: 0.3 });
}

function onClick(e: MouseEvent) {
  const f = fx;
  if (!f) return;
  const el = targetOf(e);
  if (!el) return;
  const kind = kindOf(el);
  if (kind === "main") impact(f, el);
  else if (kind === "go") swoosh(f, el);
  else if (kind === "tab") tabbed(f, el);
  else if (kind === "other") nudged(f, el);
  // After the app has handled the tap, so the switch shows its new state
  else window.setTimeout(() => el.isConnected && toggled(f, el), 0);
}

/** Turns the effects on; returns how to turn them off. */
function start(): () => void {
  void load();
  document.addEventListener("pointerdown", onPointerDown, true);
  document.addEventListener("click", onClick, true);
  document.addEventListener("input", onInput, true);
  return () => {
    document.removeEventListener("input", onInput, true);
    document.removeEventListener("pointerdown", onPointerDown, true);
    document.removeEventListener("click", onClick, true);
  };
}

/** Mounted once at the root: follows the style (and its colours) as they change. */
export function useMangaEffects() {
  useEffect(() => {
    const root = document.documentElement;
    let stop: (() => void) | null = null;
    const follow = () => {
      const on = root.dataset["skin"] === "manga";
      if (on && !stop) stop = start();
      else if (!on && stop) {
        stop();
        stop = null;
      }
      if (on) paletteFromTheme();
    };
    follow();
    const watch = new MutationObserver(follow);
    watch.observe(root, { attributes: true, attributeFilter: ["data-skin", "style"] });
    return () => {
      watch.disconnect();
      stop?.();
    };
  }, []);
}

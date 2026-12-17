# Sakuga VFX core (vendored)

`core.js` is the shared core of [Sakuga VFX](https://github.com/finktheartist/sakuga-vfx)
(https://sakuga-vfx.vercel.app) by Justin Finkelman, MIT licence (`LICENSE` next to it).
Copied from commit `7528b254aad27dbb60273ad37961457139da6680` (core v2, Dec 2026), unchanged except for
the one-line licence notice added at the top (kept in the built app).

BLUBLUB loads it only while the Manga style is on (`src/lib/manga-fx.ts`), and uses its effects
(impact bursts, smoke, wedges, speed lines, glints and sound-effect words such as ドン, ポン,
カチッ and the カタカタ typing word) on the app's
own buttons, switches and tabs. Checked before adding: it makes no network requests and stores
nothing; it only draws on one canvas over the page.

To update: copy a newer `core.js` over this one (don't edit it), put the licence line back at
the top, and keep `LICENSE`.

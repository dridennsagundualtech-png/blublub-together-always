# TASK_TRACKER

> Update this file at the start and end of every milestone. One milestone = one or more
> commits that leave the app working.

## Owner's request (2026-11-10)

1. Improve the visuals and animations of the existing games.
2. Add a platform game where higher platforms give a higher score.
3. Add a flappy-style game.
4. Improve the visuals of the whole app where possible, especially the themes.
5. All games in consistent pixel-art graphics, like Our Room.
6. Use Supabase as little as possible.

## Milestones

| # | Milestone | Status |
| --- | --- | --- |
| 0 | Assessment, project memory files, baseline checkpoint | ✅ done |
| 1 | Arcade engine + **Hop Up** (platformer) + route + entry in Game corner | ✅ done |
| 2 | **Wing It** (flap game) on the same engine | ✅ done |
| 3 | Pixel makeover of the 5 two-player games (shared pixel kit, motion, result screen) | ✅ done |
| 4 | Game corner hub redesign (pixel game cards, solo + two-player sections) | ✅ done |
| 5 | App-wide visual polish, theme (skin) audit and fixes | ✅ done |
| 6 | Final regression pass, docs, hand-over report | ✅ done |
| 7 | Daily-question archive: answered days never expire; merged to `main` | ✅ done |
| 8 | Phone build (`npm run build:spa`) builds and runs again | ✅ done |
| 9 | Capacitor set up: Android project, one-command sync, icon, guide (`PHONE_APP.md`) | ✅ done |
| 10 | 18+ dice replaced by a pixel slot machine | ✅ done |
| 11 | Slot machine: tap what was chosen for a "Wild" | ✅ done |
| 12 | The APK: `BLUBLUB-1.0.apk` built, checked and handed over (key kept out of git) | ✅ done |
| 13 | Phone app works offline (pictures, fonts, map code inside the app) | ✅ done |
| 14 | Notifications + home-screen widgets, in the user's style; `BLUBLUB-1.1.apk` | ✅ done |
| 15 | Widgets redesigned + Feelings widget; mascots removed app-wide; `BLUBLUB-1.2.apk` | ✅ done |
| 16 | All icons replaced by useAnimations animated icons; `BLUBLUB-1.3.apk` | ✅ done |
| 17 | Manga style (Sakuga VFX effects) + 31 drawn animated icons; `BLUBLUB-1.4.apk` | ✅ done |
| 18 | Manga typing effect (カタカタ), Sakuga VFX core v2; `BLUBLUB-1.5.apk` (new key) | ✅ done |
| 19 | Modern app style (calm paper, serif headings, one deep accent, own Home layout); `BLUBLUB-1.6.apk` | ✅ done |
| 20 | Memories feed: who posted, Recently added order, New marker, ⋯ menu, folded comments, batched loading; `BLUBLUB-1.7.apk` | ✅ done |
| 21 | On this day, thinking-of-you taps (+ widget), letters, date nights, weekly check-in, app lock, download everything, no emojis; `BLUBLUB-1.8.apk` | ✅ done |
| 22 | Message alerts while closed, Supabase only (checks about every 15 min); `BLUBLUB-1.9.apk` | ✅ done |

## Owner's requests (2026-11-26)

7. Everything works offline; only shared data and syncing use the internet (milestone 13).
8. Widgets "on what is necessary" and notifications, looking good (milestone 14).
9. Notifications and widgets match the theme the user is using (milestone 14).

## Current task

None. Milestones 13–22 are merged into `main`; `BLUBLUB-1.9.apk` was handed over
(2027-01-01). `BLUBLUB-1.8.apk` was handed
over (2027-01-01). `BLUBLUB-1.7.apk` was handed over
(2027-01-01). `BLUBLUB-1.6.apk` was handed over
(2026-12-31). `BLUBLUB-1.5.apk` was handed over
(2026-12-17) with a **new** `blublub.keystore` (the old one was lost with a replaced cloud
machine): 1.5 needs 1.4 uninstalled first; later versions install over 1.5 if built with the
new key. The owner does not want the
cat/seal/penguin mascots anywhere — don't bring them back.

## If work resumes — recommended order

1. **Owner installs 1.1 on both phones** and reports anything off: turn notifications on (Home
   asks), add the three widgets, try a few app styles (TESTING_GUIDE §6 lists what only a real
   phone can confirm).
2. If the owner wants message alerts while the app is fully closed: push notifications
   (Firebase + a Supabase function) — **needs the owner's setup and approval**.
3. Tune the arcade games from real-phone feel (constants at the top of each `logic.ts`).
4. A new APK: raise `versionCode`, get `blublub.keystore` from the owner, `npm run phone:apk`,
   `scripts/phone/check-apk.sh` (PHONE_APP.md, "In a cloud session").
5. Optional ideas below.

## Pending ideas (not started, need owner's OK where marked)

- A "Build APK" button on GitHub (a GitHub Actions workflow that compiles the APK in the cloud,
  so no Android Studio is needed) — **ask owner**; it would also prove the Android project
  compiles.
- Push notifications for messages when the app is closed (Firebase Cloud Messaging + a
  Supabase database trigger/function) — **ask owner** (account setup, Supabase change).
- More widgets if wanted (e.g. partner's mood) — they would need live data, so push first.
- Pixel icons for the remaining Lucide glyphs inside game areas (flag, pause, arrows, fork).
- Hop Up ideas: pick your mascot, moving hazards in the night zones, tilt-to-steer.
- Share arcade best scores with the partner (needs a database column or table → **ask owner**).
- Arcade games earning Love Points for Our Room (writes to `rooms` → **ask owner**).
- Clean the lint baseline with one formatting-only commit (large diff → **ask owner**).
- Break up the very large page files (`photos.tsx`, `games.index.tsx`).
- Update `README.md` (still the original brief, older Supabase project id).

## Blocked / needs the owner

- Real-phone checks of the APK and of the games (TESTING_GUIDE §6). The agent's workspace has
  no Android emulator (no hardware virtualisation).
- Keeping `blublub.keystore` safe — only the owner has it (it is not in the public repository).

## Completed

- 2026-11-10 — Milestone 0 (Claude).
- 2026-11-10 — Milestone 1 (Claude): arcade engine, Hop Up, pixel zone styles, first tests.
- 2026-11-10 — Milestone 2 (Claude): Wing It; fixed the pixel font's fi/fl ligature bug.
- 2026-11-10 — Milestone 3 (Claude): pixel makeover of the 5 two-player games; two-tap give up;
  per-phone round wording; final-board recap.
- 2026-11-10 — Milestone 4 (Claude): Game corner redesign; pixel banner on the Our Room page.
- 2026-11-10 — Milestone 5 (Claude): theme audit; readable panel + accent text; Jelly tile fix;
  chat button position fix; keyboard focus ring.
- 2026-11-10 — Milestone 5b (Claude): Food Roulette + dice page in the pixel look; `/spicy`
  reload fix.
- 2026-11-10 — Milestone 6 (Claude): final regression pass, hand-over notes.
- 2026-11-10 — Milestone 7 (Claude): daily-question answers never expire; merged to `main`.
- 2026-11-10 — Milestone 8 (Claude): phone build fixed (server-only modules swapped out for the
  phone build; app mounted on the whole document).
- 2026-11-11 — Milestone 9 (Claude): Capacitor set up (Android project, commands, icon, guide).
- 2026-11-11 — Milestone 10 (Claude): 18+ dice replaced by a pixel slot machine; merged to `main`.
- 2026-11-11 — Milestone 11 (Claude): wild picker on the slot machine; merged to `main`.
- 2026-11-26 — Milestone 12 (Claude): APK built, checked and handed over; merged to `main`.
- 2026-11-26 — Milestone 13 (Claude): phone app works offline.
- 2027-01-01 — Milestone 22 (Claude): message alerts without Firebase (`AlertCheckService`,
  `pending_alerts`); `BLUBLUB-1.9.apk`; merged to `main`.
- 2027-01-01 — Milestone 21 (Claude): nine additions (see DEVELOPMENT_LOG); new tables and the
  push Edge Function applied through the Supabase connector; `BLUBLUB-1.8.apk`; merged to `main`.
- 2027-01-01 — Milestone 20 (Claude): Memories feed improvements (`routes/_authenticated/photos.tsx`);
  `BLUBLUB-1.7.apk`; merged to `main`.
- 2026-12-31 — Milestone 19 (Claude): Modern app style (`skins.css`, `components/ModernHome.tsx`,
  `lib/use-skin.ts`, `deepAccent` in `lib/theme.ts`); `BLUBLUB-1.6.apk`; merged to `main`.
- 2026-12-17 — Milestone 18 (Claude): Manga typing effect (カタカタ) in `lib/manga-fx.ts`,
  Sakuga VFX core updated to v2; `BLUBLUB-1.5.apk` with a new key; merged to `main`.
- 2026-12-05 — Milestone 17 (Claude): Manga style with Sakuga VFX effects (`skins.css`,
  `lib/manga-fx.ts`, `vendor/sakuga/`), drawn animated icons (`components/drawn-icons.tsx`,
  `icons.css`); `BLUBLUB-1.4.apk`; merged to `main`.
- 2026-12-04 — Milestone 16 (Claude): icons → useAnimations (`components/icons.tsx`);
  `BLUBLUB-1.3.apk`; merged to `main`.
- 2026-11-30 — Milestone 15 (Claude): widgets rebuilt from real layouts, Feelings widget,
  mascots retired everywhere; `BLUBLUB-1.2.apk`; merged to `main`.
- 2026-11-27 — Milestone 14 (Claude): notifications (planned reminders + live alerts, settings),
  three home-screen widgets, both following the user's style; `BLUBLUB-1.1.apk`; merged to
  `main`.

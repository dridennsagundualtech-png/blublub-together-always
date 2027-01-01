# DEVELOPMENT_LOG

> Newest entry first. One entry per milestone: what changed, why, what was learned.
> Keep entries factual — "verified" only means it was actually run and seen working.

---

## 2027-01-01 — Milestone 22: message alerts without Firebase (Claude)

**Owner**: "why is firebase needed is supabase not enough?" → told that only Google's service
can wake a closed app instantly; a Supabase-only version must poll (Android allows every ~15
min) → "build the supabase only version". (The database step was first declined on the
permission card, then "Apply it".)

- Database (migration 20270101150000, applied): `alert_devices` (SHA-256 of each phone's random
  key → person; no policies), `register_alert_device(key)` (signed in; keeps 5 phones per
  person), `unregister_alert_device(key)`, `pending_alerts(key, since)` (anon: the partner's
  unread messages and the person's new letters since then, at most 2 days old, 20 rows:
  sender name, preview with tap markers removed, route). Rolled-back SQL test: registered, raw
  key not stored, 1 alert ("Miss you", read and own messages left out), wrong key 0, nothing
  newer 0, keys table refused to anon, forgotten on sign-out.
- Phone: `AlertCheckService` (JobScheduler, periodic 15 min, any network, survives restarts,
  no new library): skips while BLUBLUB is on screen, otherwise one notification per sender
  ("3 new messages · …") and one per letter, opening Chat or Letters; remembers where it got to.
  `spa/alerts.ts` (web: `lib/alerts.ts`, no-op) makes the key, registers it once a day and
  starts the checks; stops them and forgets the phone when signed out or when "Messages" alerts
  are off (Profile and the lock screen's sign-out call it first).
- Removed from the app: Firebase messaging (dependency, `BlublubMessagingService`,
  `pushToken`). The Firebase-ready server parts (device_tokens, push_log, triggers, the push
  Edge Function) stay, unused: the triggers fire only for registered Firebase phones, and none
  register now.

**Verified (run here)**: `tsc`, eslint/prettier, Android compile + widget tests, build, APK
check. **Not tried on a real phone** (timing depends on the phone's battery rules).

## 2027-01-01 — Milestone 21: nine additions (Claude)

**Owner's request**: "please do all those suggestions" (message alerts, thinking-of-you taps,
open-when letters, on this day, date night planner, app lock, weekly check-in, download
everything, and removing the emojis), then "I approve everything you ask for permission for
supabase as long as it doesn't reach the egress limit and you don't break my app", "I will be
afk so please do it by yourself".

**Database** (through the Supabase connector, each also in `supabase/migrations/`, additive and
safe to re-run): `letters` + `letter_bodies` + `checkins` (20270101120000), `date_ideas.event_id`
(20270101130000), `device_tokens` + `register_device()` + `push_log` + pg_net + triggers on
`messages`/`letters` (20270101140000). Edge Function `push` deployed (`supabase/functions/push`).
New tables are reached through `lib/extra-db.ts` (the generated types don't know them).

1. **On this day** (`components/OnThisDay.tsx`): photos taken on today's date in earlier years, on
   Home (both layouts) and at the top of the feed; one request (`taken_on in (15 dates)`), one
   batched link request, cached an hour.
2. **Taps** (`lib/taps.ts`, `components/TapRow.tsx`): six cat stickers (thinking of you, miss you,
   a hug, proud of you, thank you, sleep well) sent as chat messages `[tap:key] words`; big
   sticker in chat, words elsewhere (`messageText()` in previews, alerts, the notification list).
   On Home, behind a cat button in the chat bar, and a new **fifth widget** "Send a little
   something" with three buttons (opens `/?tap=key`; `useTapFromLink` sends once and clears it).
3. **Letters** (`/letters`): sealed until a date or "open when…"; the words are only returned by
   the database once the letter may be opened (`letter_is_open`), the reader can only mark it
   opened (`open_letter`). Home shows "A letter from Angel is ready to open". Verified with a
   rolled-back SQL test (results in TESTING_GUIDE). New drawn envelope icon (`Mail`).
4. **Date nights** (`/dates`, also the calendar's sheet): ready-made ideas, Plan it (day + time)
   creates an ordinary `events` row (phone reminder an hour before, countdown widget) linked from
   the idea; after the day, "How was it?" (add a photo / done).
5. **Weekly check-in** (Care): closeness 1-5, went well, need; partner's answers after both; a
   12-week chart (your line solid in `--primary-deep`, partner dashed in blue, or orange when the
   couple's colour is blue: pairs checked with the dataviz colour validator; names at line ends,
   a list view, tap/hover readout).
6. **App lock** (Profile): per device, whole app or private parts (Diary, Letters, 18+), PIN
   4-6 digits as a salted SHA-256 hash, fingerprint/face on phones (Android's BiometricPrompt via
   BlublubNative, `USE_BIOMETRIC`), re-locks after a minute in the background; "Forgot your PIN?
   Sign out" on the lock screen. Browser test: 9/9 checks (see TESTING_GUIDE).
7. **Download everything** (Profile): one zip (photos by date and caption, index.html, text files,
   data.json; voice notes left out). Own stored-ZIP writer (`lib/zip.ts`, tested with `unzip`),
   streamed: web download, or Downloads/BLUBLUB on the phone (BlublubNative.saveStart/Chunk/
   Finish, MediaStore). Shows the photo count and size first. Tested end to end in the browser.
8. **No emojis** in the app's own text (reactions kept): diary moods show cat stickers (stored
   values unchanged), Appearance colour names show only swatches, Our Room's placeholder is the
   sprout icon, Look Back draws its hearts, reminder titles are plain. Tests updated.
9. **Message alerts while closed**: Firebase Cloud Messaging (firebase-messaging 25.0.1),
   `BlublubMessagingService` (shows partner messages, taps and letters when BLUBLUB isn't on
   screen, opens the right screen), registration once a day. **Waits for the owner's Firebase
   project** (google-services.json in android/app, FCM_SERVICE_ACCOUNT secret in Supabase); until
   then the triggers don't fire (no registered phones) and the function answers "not set up yet"
   (checked through pg_net).

Also: the test harness understands `in.(…)` filters; a pre-existing empty `catch {}` in
ThemeEditor got a comment (lint error).

**Verified (run here)**: `tsc`; `bun test` 42/42; eslint/prettier on changed files; `vite build`;
`build:spa`; spa-smoke ALL PASSED; offline-check ALL PASSED; widget tests BUILD SUCCESSFUL (the
new widget in every style looked at); screenshots of Home, Letters (list, read, write), Care
check-in, Date nights (and Plan it, ideas), Chat taps, in Classic and Modern; the export zip
checked with `unzip -t` and its page opened; app lock browser test; letters rules SQL test; push
function reachable. **Not tried on a real phone**; alerts can't be tried until Firebase exists.

## 2027-01-01 — Milestone 20: Memories feed (Claude)

**Owner's request**: after a review of the feed (who posted is invisible, new posts get buried,
cluttered cards, too many database requests, photo edges): "Lets do 2 to 6 emojis for reaction
is fine" (reactions stay as they are).

All in `src/routes/_authenticated/photos.tsx`, no database change:
- **Who posted**: each post shows the poster's photo (or initial) and name ("You", "Angel", or
  "Angel & You" for an album you both added to), and when it was posted ("1 h ago", then the
  date). Before, the circle showed the first letter of the post's title.
- **Order**: a new default, **Recently added** (by `created_at`), so photos added today come
  first even if they were taken long ago; an album post is ordered by its latest addition and
  shows its newest photo first. "Newest taken" and "Oldest taken" remain in the sort sheet
  (now a list of three with a line of explanation each); albums follow the same order.
- **New marker**: the phone remembers when it last opened the feed
  (`localStorage blublub:feed-seen:<couple>`, nothing stored in the database); posts with
  photos your partner added since then get a **New** chip (or "2 new" in an album), and a line
  at the top says "Angel added 3 new memories since you last looked". The very first visit
  marks nothing.
- **Tidier cards**: pin, edit and delete moved into a ⋯ menu (Escape closes it); delete asks
  right there ("Delete this photo? … Keep it / Delete") instead of the browser's confirm box.
  Comments are folded in the feed: "View all 3 comments", the latest comment, and "Add a
  comment…" (opens the thread and the box). The photo's own page still shows everything.
- **Fewer requests**: reactions and comments are loaded once for the whole couple
  (`photo-reactions-all`, `photo-comments-all`, the same queries Look Back already uses)
  instead of one request each per photo: the test feed made 1 request for each, where it used
  to make 2 per post (and again per album photo swiped to).
- **Photo edges** (item 6 of the review): not an app bug. Measured in the browser, photos fill
  the card edge to edge with square corners; the rounded corners and dark strip were in the
  sample pictures used for the screenshots (cut from the concept mock-up).

**Verified (run here)**: `tsc`; `bun test` 40/40; prettier/eslint; `vite build`; `build:spa`;
spa-smoke ALL PASSED; offline-check ALL PASSED; screenshots of the feed in Classic and Modern
with sample posts, comments, reactions and a partner post newer than the last visit (New chip
and the top line shown), the ⋯ menu and its delete step; request count per table logged.

## 2026-12-31 — Milestone 19: Modern app style (Claude)

**Owner's request**: after seeing a redesign concept (made with the UI/UX, Impeccable and
redesign guidelines): "Not replace but something in settings where it says 'modern style ui'
or something, also i want to remain the chat to be a bubble, and the pictures of feelings, i
hate emojis so i need the cats reaction to stay the rest is up to you", and "I want it to be a
toggleable style so i can go back to the style it has right now".

**What it is**: a new app style, Appearance → App style → **Modern** (premium like the other
styles). Switching back to Classic (or any style) restores that look; nothing about the other
styles changed.
- Colours: warm paper background (#fbf7f2), white cards with a soft warm shadow, warm ink
  text. One action colour: `deepAccent()` in `lib/theme.ts` turns the couple's main colour into
  a deep, slightly calmer shade with contrast ≥ 5.5:1 against white (default pink → #bc2f62),
  written as `--primary-deep` on every theme change (and by `__root.tsx` before first paint).
  Modern sets `--primary` / `--color-primary` etc. to it **on body** (the root's own
  `--primary` is written inline by `applyColors`). Every coloured tile becomes quiet paper, so
  colour marks only what can be pressed or what is selected.
- Type: Fraunces (headings, one weight: no faux bold) and Figtree (text), both from Google
  Fonts (OFL), bundled for the phone by `fetch-fonts.mjs` (12 families now).
- Home has its own layout (`components/ModernHome.tsx`, chosen with `useSkin()` from
  `lib/use-skin.ts`): greeting with days together and the anniversary countdown in one line;
  today's question with its actual text, the partner's status and one action; both feelings as
  one-line rows **with the cat stickers**; "Up next" (the next three plans, then to-dos and the
  bucket list) as a list; the latest three memories as a swipeable row; the two shortcuts. The
  question text comes from the shared question bank (cached an hour) and the three photo links
  from one batched request, both only while Modern is on.
- Chat keeps its floating bubble (restyled in the accent); messages are clean bubbles.
- Tab bar: paper with a hairline, no pill; labels larger (11px) and "Cal" written "Calendar".
- The Calendar screen paints with fixed colours rather than the theme's; Modern maps those
  colours onto its own (CSS attribute selectors). Classic keeps them as they were.
- Look Back (slides, video, book) draws Modern's paper, white cards and soft-shadowed photos;
  widgets use the serif numbers and the deep accent; notifications follow the accent.
- Fixed for every style: the closed side menu's shadow peeked in as a coloured strip at the
  right edge of every screen; the shadow is now only on while the menu is open.

**Not done (asked the owner)**: the app's own text still has 74 emojis in 24 files (e.g.
"All square 💗", colour names in Appearance); removing them would change every style.

**Verified (run here)**: `tsc` exit 0; `bun test` 40/40; eslint/prettier on changed files;
`vite build` OK; `build:spa` OK; offline-check ALL PASSED (all 12 fonts inside the app); widget
tests BUILD SUCCESSFUL, Modern widget pictures looked at; screenshots of 13 screens in Modern
with sample data (Home, Calendar, Chat, Care, Play, Nest, Cool-down, Daily question, To-dos,
Appearance, Memories, Budget, Profile) and 4 in Classic (unchanged apart from the side-menu
strip being gone). Look Back in Modern was type-checked, not watched.

## 2026-12-17 — Milestone 18: Manga typing effect (Claude)

**Owner's report**: "you havent added the type animation". The Sakuga VFX gallery's prompt
composer reacts to typing (カタカタ); it came with the library's v2, published after the
version vendored in milestone 17.

- `src/vendor/sakuga/core.js` updated to core v2 (commit `7528b25`, unchanged + the licence
  line). v2 is a backwards-compatible superset (same `window.SakugaFX`, same effects, more
  words: 38 brushed katakana including カタカタ). Re-checked: no network calls, no storage. The
  lazy chunk grows from 31 KB to 228 KB (89 KB gzipped); it still loads only in Manga.
- `src/lib/manga-fx.ts`: a capture-phase `input` listener on text boxes, text areas and
  editable areas (not sliders, pickers, checkboxes; `[data-no-fx]` opts out). Each key gives
  the box a small squash and flicks two pairs of lavender wedges off its end; カタカタ pops
  above the start of the box at most every 0.75 s (below it when there is no room above).
- Licence: the build drops comments, including the `/*!` notice (it was already dropped in
  1.4). The notice now ships as text: `manga-fx.ts` creates the effects canvas up front with a
  `data-credit` attribute holding it (the library reuses that canvas). The full licence stays in
  `src/vendor/sakuga/LICENSE` and the APK's `assets/licenses/MIT-sakuga-vfx.txt`.
- `offline-check.mjs`: the Manga check also requires the credit, plus a new check that typing
  inks カタカタ on the effects canvas.

**Verified (run here)**: `tsc` exit 0; `bun test` 40/40; eslint/prettier on changed files;
`vite build` OK; `build:spa` OK; spa-smoke ALL PASSED; offline-check ALL PASSED (21 checks,
including "typing pops カタカタ over the text box"); screenshots of typing in Chat (カタカタ over
the box, wedges at its end) and of the send burst (ポン! in v2 lettering).

**APK 1.5 with a new key** (owner's choice: "Use a new key"). The cloud machine was replaced
and the old `blublub.keystore` (never in git) went with it. A new one was made the same way
(PKCS12, RSA 2048, alias `blublub`, passwords as in `build.gradle`, 100-year validity,
`CN=BLUBLUB, O=BLUBLUB`; certificate SHA-256
`45649fdb34bc2317f0a19223c032a62922d2dc3fae0b14ae1abc162950e82c3e`) and sent to the owner in
the chat. Phones on 1.4 or older must uninstall before installing 1.5 (signs them out there;
shared data stays). `versionCode 6` / `versionName "1.5"`. SDK installed with
`install-android-sdk.sh`; `npm run phone:apk -- --max-workers=1 --init-script <Google Maven
mirror>` BUILD SUCCESSFUL; `check-apk.sh`: APK CHECK PASSED (signed with the new key, app
identical to `dist/` (720 files), all 579 pictures, 4 widgets). `BLUBLUB-1.5.apk` 50 MB,
SHA-256 `d9b76e77637033b3a2c70df9834baa3faf82dd60cc9cbd908bfa9ba397ee8bcc`. Not tried on a
real phone.

## 2026-12-05 — Milestone 17: Manga style (Sakuga VFX) and drawn animated icons (Claude)

**Owner's request**: "add manga theme that uses https://sakuga-vfx.vercel.app/gallery/, and if
you see other icons that are not here can you make one with animation and all?"

**Manga style** (Appearance → App style → Manga; premium like the other styles):
- The site is blocked from the cloud environment, so the library came from its source,
  github.com/finktheartist/sakuga-vfx (MIT, © 2026 Justin Finkelman). Checked first: no network
  calls, no storage, no eval; it only draws on one canvas over the page (ignores taps). Its
  shared core is vendored unchanged in `src/vendor/sakuga/core.js` (+ a licence line on top so
  the notice survives the build; `LICENSE`, `README.md` with the commit). It is a 31 KB chunk
  loaded only while the Manga style is on.
- Look (`src/skins.css`, "Manga"): white paper with screentone dots fading down from the top,
  cards as panels in thick indigo-black ink with a hard shadow in the couple's lavender, Bangers
  comic lettering for titles, bold-italic main buttons with a hard ink shadow that they get
  knocked into when pressed, focus lines on the big coloured panels, inked inputs/switches/
  pop-ups, ink rules on the header and tab bar, chat bubbles as speech balloons with tails
  (`chat-bubble` classes added in `ChatThread.tsx`). Buttons, tiles and accents keep the
  couple's colours.
- Effects (`src/lib/manga-fx.ts`, mounted in `__root.tsx`), in the couple's colours: main
  buttons flash to ink, squash, and a spiky burst goes off behind them with crystals and smoke
  and ドン! (big) or ポン! (small); switches say カチッ! with a glint when turned on; tabs and the
  tab bar get speed lines; main *links* get a short swoosh (a burst would land on the next
  screen); other buttons get three little wedges. Effects only decorate; reduced motion turns
  them off.
- Also in Manga: the style picker preview, Look Back slides/video/book (`style-paint.ts`: paper,
  screentone, breathing focus lines, inked panels and photos), widgets (thick ink rim, Bangers
  numbers — `res/font/bangers_regular.ttf`, `drawable/wg_ink_frame.xml`, `wg_big_comic`),
  notifications (theme colour as before).
- Fonts: Bangers and Nunito ExtraBold Italic added to the Google Fonts link; phone copies
  remade with `fetch-fonts.mjs` (OFL licences included).

**Drawn animated icons**: the 31 icons useAnimations doesn't have (previously shown as the
closest match: Cake, Egg, Flame, Gamepad, Sparkles, Sprout, Palette, Wallet, Receipt, Pin,
ListChecks, HeartPulse, BookHeart, CalendarHeart/Plus, Clapperboard, Utensils… full list at the
end of `icons.tsx`) are now drawn in `src/components/drawn-icons.tsx` (Lucide's shapes, ISC,
split into parts) with their own motion in `src/icons.css` — candles light one by one, the egg
wobbles and cracks, the flame flickers, a coin pops out of the wallet, the gear turns, the
pulse line redraws… Same size and line weight as the useAnimations icons, same behaviour (hover
/ tap / autoplay in the tab bar), nothing loops, reduced motion turns it off.

**Verified**: every new icon rendered at rest and at three moments of its animation; Manga
screenshots of Home, Chat (balloons), Profile, Appearance, Nest, Calendar and the tap effects
frame by frame (main button impact, chat send ポン!, switch); `tsc`, `bun test` 40/40, eslint
on changed files, web build, `spa-smoke` ALL PASSED, `offline-check` ALL PASSED (now 11 fonts
and a Manga check: effects load from inside the app and draw), widget tests BUILD SUCCESSFUL
with Manga pictures looked at, `BLUBLUB-1.4.apk` (versionCode 5) APK CHECK PASSED. Not tried
on a real phone.

---

## 2026-12-04 — Milestone 16: animated icons from useAnimations (Claude)

**Owner's request**: replace all the app's icons with the ones from https://useanimations.com.

**What changed**: new dependency `react-useanimations` 3.1.1 (the site's official package: MIT,
no dependencies, its own small SVG player, 300 icons; the website itself is blocked from the
cloud environment, the npm package is the same icon set). `src/components/icons.tsx` exports
the 88 icons the app used under their old Lucide names, so every page only changed its import
line (`lucide-react` → `@/components/icons`). 32 have a same-name counterpart; the rest use the
closest one (listed in the file: e.g. Bell → notification, Cake → gift, Egg → archive,
Gamepad → play, Utensils → coffee, Sparkles → star, X → plus-to-X). Two-state icons show their
state (Play/Pause — `playPause` starts as pause —, Plus/X, Search, Volume/VolumeX, Heart).
Icons animate on hover with a mouse and on tap on phones; nothing loops on its own. The tab
bar plays the icon of the tab you open. Default size 24px (`.ua-icon` in `styles.css`), size
classes still work. Not changed: `src/components/ui/*` (generated shadcn files, not used by any
page) still import Lucide, so `lucide-react` stays installed.

**Verified**: both states of every two-state icon rendered and looked at; screenshots of Home,
side menu, Nest, Profile, Calendar, Chat (every icon draws; no page errors); `tsc`, `bun test`
40/40, web build, `spa-smoke` ALL PASSED, `offline-check` ALL PASSED (icons are bundled, no
internet); `BLUBLUB-1.3.apk` (versionCode 4) APK CHECK PASSED. `bun.lock` gained only the two
lines for the new package (Lovable's mirror entries untouched; frozen install checked).

---

## 2026-11-30 — Milestone 15: widgets redesigned, Feelings widget, mascots retired (Claude)

**Owner's feedback** (with phone screenshots): the widgets looked squeezed and overlapping and
had "no sense of UI/UX"; wanted a design of my own, the feelings in a widget, and "I don't want
any of [the mascots] to be shown in the app anymore".

**Why the widgets looked wrong**: each widget was one picture drawn for the size the launcher
reported; the owner's Xiaomi launcher gave a different shape and stretched it (`fitXY`).

**Widgets, rebuilt** (`res/layout/wg_*.xml` + `widgets/WidgetViews.java`; `WidgetPainter` gone):
real TextViews/ImageViews laid out by the launcher, so nothing stretches. One design for all:
a card in the theme's card colour with a soft corner splash of the theme colour (a vector
already cut to the corner, so it never spills), a small coloured label, one big thing
(auto-sized to the space left), one quiet line. Style touches: Pixel square corners + pixel
outline + Pixelify numbers; rims for Cyberpunk/Steampunk/Nature/Glass; Glass see-through;
serif numbers for Steampunk/Nature/Scrapbook. Android 12+ uses the launcher's widget corner.
Small sizes drop the least important line instead of cutting it.

**New Feelings widget** ("How Angel feels", 2×2 and a wide layout with the note and "Share
yours"): the app sends the partner's latest shared feeling (same query as Home) with its
sticker shrunk to ≤100 px without smoothing and trimmed (`useFeelingArt` in `src/spa/phone.ts`).

**Mascots retired everywhere**: page header (now a plain menu button), gates, sign-in, empty
states, Our Room (rendering + the "Mascots" menu), games (new `components/PixelToken.tsx`:
heart/star seats, Memory faces, War backs, Rock Paper Scissors shows rock/paper/scissors — the
stored keys stay "cat/seal/penguin" so old games read), Hop Up (a 24×24 pixel heart, same
size so the physics are unchanged), Wing It (a winged heart catching stars), Look Back slides
(nothing drawn where they stood), notifications (no picture; status icon is a heart), app
icon and splash (a pixel heart). `Doodles.tsx` / `pixel-critters.ts` remain only as types and
data, unused on screen; no mascot image is in the phone build. The feeling stickers stay.

**Verified**: widget layouts rendered by Robolectric exactly as a launcher applies them, at the
owner's Xiaomi-like sizes and smaller ones, in every style (`widget-tests/run.sh`, 6 tests
pass); screenshots of Home, Game corner, Rock Paper Scissors and Hop Up; `bun test` 40/40,
`tsc`, web build, `spa-smoke` ALL PASSED, `offline-check` ALL PASSED; `BLUBLUB-1.2.apk`
(versionCode 3) APK CHECK PASSED (4 widgets, no mascot pictures). Not verified: the real
launcher on the owner's phone.

---

## 2026-11-27 — Milestone 14: notifications, home-screen widgets, all in the user's style (Claude)

**Owner's requests**: "I also want widgets on what is necessary and notifications to be made
since it's now an APK file, please do your best to make it look good in design too", then "make
all those notifications and widgets match the themes of whatever the user is using".

**Notifications** (phone app; new dependency `@capacitor/local-notifications` 8.3.1 — the
official Capacitor plugin, needed for real Android notifications)

- `src/lib/notify.ts` (web: browser notifications, as before) / `src/spa/notify.ts` (phone,
  swapped in by `vite.config.spa.ts`). Three Android channels: Messages (importance high, the
  BLUBLUB chirp `res/raw/blublub_chirp.wav`, content hidden on a locked screen), Special days,
  Reminders. Status-bar icon `ic_stat_blublub` (pixel cat, all densities).
- Reminders planned ahead (ring when the app is closed): `src/lib/reminder-plan.ts`, a pure
  function (11 tests): today's question each evening (at the chosen time, skipped once answered,
  "Angel already answered — your turn!" when the partner did), own commitments on the days still
  due, calendar plans an hour before (all-day: 09:00), bills on the due morning unless paid,
  anniversary 30/7/3/1/0 days, partner's birthday eve + day, own birthday. 7 days of daily
  reminders, 31 days of the rest, at most 60 planned. Re-planned whenever any input changes
  (only rescheduled when the plan actually differs), cleared on sign-out. Not "exact" alarms:
  the plugin's default would open Android's "Alarms & reminders" screen, and
  `SCHEDULE_EXACT_ALARM` is removed from the manifest.
- Live alerts: new messages (ChatHead, only when the app is in the background), partner cheers
  and nudges (commitments). On the phone, the old once-a-minute own-commitment and anniversary
  checks are off (planned instead, no duplicates). Tapping a notification opens its screen.
- Profile → Notifications (phone): turn on / open Android settings, a switch per kind, the
  question time. Home: "Stay in the loop?" until answered. Commitments' "turn on" card now works
  in the phone app too. Choices are per phone (`src/lib/notify-settings.ts`).
- Today's-question logic moved to `src/lib/daily-question.ts` (shared, unchanged behaviour).
  `useBadges` also returns `iAnswered` / `partnerAnswered`.

**Home-screen widgets** (`android/app/src/main/java/com/blublub/app/widgets/`)

- Days together (2×2), Countdown (2×2: next anniversary, birthday or plan), Today's question
  (4×2, with Answer and Chat tap areas). Each is one picture drawn by `WidgetPainter` at the
  exact size the launcher gives it (Android 12+: one per size, e.g. portrait and landscape).
- The app hands over what they show (`src/lib/widget-data.ts`, 8 tests): the day you got
  together, 14 days of questions, the special days ahead. So the widgets move on by themselves
  at midnight (and at the UTC midnight when the question changes) via a gentle alarm that never
  wakes the phone (`WidgetClock`), plus Android's 6-hourly update. Nothing "live" (unread
  counts) is shown, because a widget can't fetch it with the app closed.
- Bridge: `BlublubNativePlugin` (`updateWidgets`, `openNotificationSettings`, the "openRoute"
  event for widget taps, kept until the app listens, ignored when reopened from recents, only
  "/…" screens). Registered in `MainActivity`.

**Matching the user's style** (both features)

- The app reads its own theme from the page — the couple's colours and the style's colours
  (Cyberpunk's neon, Scrapbook's paper, Steampunk's brass, Nature's leaf) — by resolving each CSS
  variable through a 1-pixel canvas, so any notation (hex, color-mix, oklab) becomes "#AARRGGBB".
  It watches `<html>` for changes, so a theme change updates widgets and notifications at once.
- Widgets: a frame per style mirroring `src/skins.css` (classic soft card, Pixel notched frame
  with drop, Jelly gloss, Glass frosted over the couple's colours, Scrapbook paper with striped
  photo corners, Cyberpunk neon glow + grid, Steampunk brass + rivets + gear, Nature river stone
  with a grass tuft), the style's fonts (11 TTFs trimmed to Latin with fonttools, 0.7 MB, OFL
  licences in `assets/licenses/`), Pixel critters in the Pixel style and the smooth drawings
  otherwise (`scripts/phone/make-widget-art.py`). Text colours are nudged until they read well
  on the card (contrast ≥ 4.5 / 3).
- Notifications: accent colour = the theme's main colour (Android keeps it readable); 40 mascot
  pictures, one set per style (`notif_<style>_<kind>`), whose frames only use the style's own
  materials so they never clash with a couple's colours. Re-planned when the style changes.

**Verified**

- Widgets rendered with Android's real drawing code (Robolectric 4.16, native graphics, Android
  15) — 64 pictures, every style × widget × state, looked at; plus the widget-picker previews
  (`res/drawable-nodpi/widget_preview_*.png`) come from the same renderer. Flow tests: the JSON
  the app's own code produces is read correctly (incl. colours with transparency), widgets
  inflate with their picture, description and tap areas, a tap opens its screen once, "//…" is
  refused, saving with no widgets is safe (4/4). Now one command:
  `scripts/phone/widget-tests/run.sh` (adds the test setup for the run only).
- Theme reading checked in Chromium on the phone build for all 8 styles and a custom colour.
- Screenshots: Home prompt and Profile → Notifications (off / denied / on) in Classic, Pixel,
  Cyberpunk; notification pictures on light and dark backgrounds.
- `bun test` 39/39, `tsc`, lint on changed files (only older formatting notes remain in
  `commitments.tsx`), web build (no phone-only code in it), `offline-check.mjs` ALL PASSED,
  `spa-smoke.mjs` ALL PASSED (two checks updated: fonts and Our Room pictures now come from
  inside the app since milestone 13).
- `BLUBLUB-1.1.apk` (versionCode 2, 51 MB): `check-apk.sh` APK CHECK PASSED (signed with the
  owner's key, identical to the tested build, all 579 pictures inside, nothing from Google
  Fonts/code servers, 3 widgets, 40 notification pictures, no exact-alarm permission). The check
  now also covers those; its `grep -q` checks were made safe with `pipefail`.

**Not verified (no phone or emulator here)**: notifications actually appearing and ringing on a
device, the widgets on a real launcher, widget taps opening the app. All of that is ordinary
Android API use, but the first real test is on the owner's phone.

**Learned**: Maven Central rate-limits cloud machines (429); Google's mirror
`maven-central.storage-download.googleapis.com` works. Robolectric's own download of Android
can be pointed at a local file (`robolectric.offline`). PIL blurs see-through pixels toward
black (use a transparent *white* layer for white glows), and `ImageDraw` on an RGBA image
replaces pixels instead of blending (draw on a separate layer).

---

## 2026-11-26 — Milestone 13: the phone app works offline (Claude)

**Owner's request**: "I want everything to work offline normally, and the only thing used online
is the data that will be sent to Supabase or anything that needs syncing to my partner."

**What was online before, and what changed (phone build only; the web app is unchanged)**

| Fetched from the internet | Now |
| --- | --- |
| 579 pictures stored by Lovable (451 furniture, 46 backgrounds, seeds, food roulette, 19 feelings, room cover, layer icons), 43 MB | Downloaded by `scripts/phone/fetch-hosted-pictures.mjs` into `.phone-cache/hosted/` (git-ignored — public repo, owner's art packs) and copied into the phone build at their original `/__l5e/assets-v1/…` paths, so the addresses in the code point at the copy inside the app. `phone:sync` runs it first and stops if any picture can't be downloaded. The earlier rewrite to the live site was removed. |
| The 10 fonts, from Google Fonts | Copied into `src/spa/fonts/` (latin + latin-ext, 23 files, 0.5 MB, with each family's OFL licence) by `scripts/phone/fetch-fonts.mjs`; `src/spa/fonts.css` is imported by the phone entry. `__root.tsx` leaves out the Google Fonts links when `PHONE_APP`. |
| The mini map's Leaflet library, from unpkg.com | Leaflet 1.9.4 (same version, from the npm registry, integrity-checked, BSD-2 licence) in `spa/static/vendor/leaflet-1.9.4/`, copied into the phone build; `MiniMap.tsx` loads it from there when `PHONE_APP`. |
| Map imagery (streets, satellite) | **Still online** — the world map can't be carried in an app, and the map only shows the partners' live locations, which need the internet anyway. |
| Shared data (Supabase: data, photos, chat, realtime) | Online, as requested. |

New: `src/lib/platform.ts` (`PHONE_APP = false`), swapped for `src/spa/platform.ts` (`true`) by
the phone build, like the other stand-ins. The phone build grows to 53 MB (pictures 43 MB).

**Verified**: `scripts/visual/offline-check.mjs` opens the phone build with every request
refused except the app's own files and the (pretend) database: 12 screens with no broken
pictures and nothing fetched; all 579 pictures open from inside the app; all 10 fonts load from
inside the app; nothing asked from Google Fonts or code servers; no page errors (19 checks).
The web app still links Google Fonts and loads Leaflet from unpkg (checked in the dev server's
page and the web build). `tsc`, `bun test`, web build pass.

**Needs the live site at build time**: the `blublub` environment now also allows
`blublub-together-always.lovable.app` (approved by the owner on 2026-11-26).

---

## 2026-11-26 — Milestone 12: the APK (Claude)

**Owner's request**: "make this as an apk file, I think this project is now done".

**Result**: `BLUBLUB-1.0.apk` (7.6 MB, debug build, versionCode 1 / versionName 1.0,
SHA-256 `b5ffaa5c11b7fce99904c60746aaeb977408f6fcb8b49794f239a8fc9b691a35`), sent to the owner
in the chat together with its signing key file. Neither file is in git.

**What was needed**

- **Network**: Google's Android download server `dl.google.com` was blocked by this cloud
  environment (proxy answered 403). With the owner's approval it was added to the allowed hosts
  of the personal `blublub` environment. (`maven.google.com` was reachable but only redirects
  there.) The same approval added a setup script that installs the project's packages with the
  lockfile workaround from TESTING_GUIDE §1 — tested from the parent folder with a bare
  environment here, but it only runs when a fresh session starts, so it is unproven until then.
- **Android SDK without Android Studio**: `scripts/phone/install-android-sdk.sh` downloads
  Google's command-line tools 23.0 (SHA-1 checked), accepts the SDK licences and installs
  `platforms;android-36` and `build-tools;36.0.0` into `~/android-sdk` (about 470 MB, 30 s).
- **One-command build**: `npm run phone:apk` = phone build + copy into the Android project
  (`phone:sync`) + `scripts/phone/build-apk.mjs`, which finds the SDK (env, `local.properties`,
  the usual Android Studio folders, `~/android-sdk`) and Java 21 (JAVA_HOME, else Android
  Studio's own, else `java`), runs the Gradle wrapper and copies the result to
  `apk/BLUBLUB-<versionName>.apk` (git-ignored). Options after `--` go to Gradle.
- **Maven Central rate limit**: the first two attempts failed with "429 Too Many Requests"
  from `repo.maven.apache.org` (not from the workspace proxy) because Gradle downloads in
  parallel. `-- --max-workers=1` plus a plain re-run fixed it; downloaded files are kept between
  runs.

**Signing — why the key is not in the repository**

The GitHub repository is **public**. An APK only installs as an update over an older one if
both are signed with the same key, and whoever holds that key can sign such updates. So:

- A new key was made for the owner (`blublub.keystore`: PKCS12, RSA 2048, alias `blublub`,
  CN=BLUBLUB, valid ~27 years, SHA-256 of the certificate
  `ce66422d0834f2d5260d97008fe09d29db481c360950ae96d4d929f294ed8aff`). It was sent to the owner
  with the APK, with instructions to keep it private and hand it to whoever builds the next
  version.
- `android/app/build.gradle` signs every build with it **only if the file is present** at
  `android/app/blublub.keystore`; otherwise the usual per-computer debug key is used (and
  `build-apk.mjs` warns that such an APK won't install over the owner's).
- `*.keystore` / `*.jks` are now git-ignored in `android/.gitignore`. The passwords in
  `build.gradle` are not secrets; the file is.

**Verified (actually run)**

| Check | Result |
| --- | --- |
| `npm run phone:apk` | BUILD SUCCESSFUL, `apk/BLUBLUB-1.0.apk` |
| `scripts/phone/check-apk.sh` (new) | APK CHECK PASSED: package `com.blublub.app`, version 1 / 1.0, min SDK 24, target 36, label BLUBLUB, launcher activity present, permissions = internet, location, microphone, vibration (+ AndroidX's own receiver permission); signature verifies (v2) and is the owner's key; the 139 app files inside are byte-identical to `dist/`; no relative picture addresses; no server-only code |
| `zipalign -c -P 16 4` | aligned |
| Phone-build smoke test on exactly those files | 15 / 15 |
| Build without the key file | succeeds, signed "CN=Android Debug", prints the warning; key put back afterwards and the APK rebuilt with it |
| `tsc`, `bun test`, web build | pass |

**Not verified**: the APK has **not been installed on a phone or an emulator** — this machine
has no hardware virtualisation (`/dev/kvm`), so an Android emulator can't run here. First real
test is the owner's phones: install, sign in, Our Room pictures, voice note permission prompt,
location prompt, back button, icon and splash.

---

## 2026-11-11 — Milestone 11: choosing for a "Wild" on the slot machine (Claude)

**Owner's request**: "whenever the wild pick appears, make a button where I can tap one of the
choices so I know which one is the wild."

**What was done** (`src/components/games/SlotMachine.tsx`, styles in `src/pixel.css`)

- An option counts as wild when its text starts with the word "Wild" (`isWild`). Each reel has
  exactly one today ("Wild — you pick" / "Wild — partner's choice").
- When a reel lands on its wild, that line of the result ticket shows every *other* option of
  the same reel as a button, under "Tap what you chose:" (or "…what your partner chose:" for
  the partner's-choice wild).
- Tapping one writes it on the ticket with a **WILD** tag in front, so it stays clear that
  this line was the wild and what was picked for it. A small "change" link reopens the buttons.
- The lamp under a reel keeps blinking while its wild is still waiting for a choice.
- The choice is cleared by the next spin. Nothing is saved anywhere — it lives on the screen
  only, like the rest of the result.
- The reel itself still shows "Wild…" on its result row; only the ticket carries the choice.

**Verified** — `SPICY=1 node scripts/visual/slot-machine.mjs`, now 31 checks, all pass in the
Classic and Cyberpunk styles. The test forces every reel onto its wild (it hands the machine
the random numbers for one spin), then checks: a picker per wild; each picker lists the 7 other
options of its own reel and never the wild itself; a tap writes the choice with the WILD tag
and closes only that picker; "change" reopens it and another choice can be made; lamps blink
only while waiting; a following spin without a wild shows no picker and no tag. The earlier 20
checks still pass. `tsc`, `bun test` (20), web build and phone build pass.

**Not verified**: on a real phone.

---

## 2026-11-11 — Milestone 10: the dice became a pixel slot machine (Claude)

**Owner's request**: "replace the dice with a pixel slot machine, because the design is quite
sad and annoying."

**What was done**

- New `src/components/games/SlotMachine.tsx` replaces `DiceRoller.tsx` on the 18+ page
  (`routes/_authenticated/spicy.tsx`). Same job as before — pick one option at random from each
  list — shown as a slot machine instead of three tumbling dice:
  - a cabinet in the couple's main colour with a lit "LUCKY SPIN" sign and chasing lamps
    (they speed up during a spin);
  - one reel per list; symbols run downwards and the reels stop one after another with a
    small bounce; the middle row is the result, glowing, with a pointer on each side;
  - a lamp under each reel that lights when that reel has locked in;
  - a lever to pull (or the big Spin button);
  - the result written out on a ticket, one line per reel, with a sparkle;
  - before the first spin the result row is covered with "?" so nothing reads as a result.
- The round timer was redrawn in the same look: large digits, a bar of blocks that go out one
  by one, the last five seconds blink, and it buzzes when time is up.
- The option lists themselves and the two modes are unchanged. Wording that said "dice" or
  "roll" now says "slots" / "spin" (page title, Game corner entry, buttons, hints).
- Premium and age checks are untouched.
- Removed: `DiceRoller.tsx` and its 103 lines of 3D-dice styles in `styles.css` (nothing else
  used them).
- With "reduce motion" on there is no spinning: the result simply appears.

**Files changed**: added `src/components/games/SlotMachine.tsx`,
`scripts/visual/slot-machine.mjs`; edited `src/pixel.css` (slot machine styles),
`src/routes/_authenticated/spicy.tsx`, `src/routes/_authenticated/games.arcade.tsx` (label),
`src/styles.css` (dice styles removed); deleted `src/components/games/DiceRoller.tsx`.

**Verified** — `SPICY=1 node scripts/visual/slot-machine.mjs`, 20 checks, all pass, in the
Classic and Cyberpunk styles:

| Check | Result |
| --- | --- |
| Result row covered before the first spin; no result shown yet | pass |
| Five spins (one by the lever): the text on each reel's middle row is exactly the text on the result ticket, and each symbol sits exactly on the row (within 1 px) | pass |
| Results vary between spins; button locked while spinning | pass |
| Timer: starts at 01:00, counts down, pause holds, preset and reset work | pass |
| Second mode has its own machine; reels and result agree | pass |
| "Reduce motion": result appears at once and matches | pass |
| No page errors; `tsc`, `bun test` (20), web build, phone build | pass |

**Not verified**: sounds and the vibration (no audio or motor in the sandbox); feel on a phone.

---

## 2026-11-11 — Milestone 9: Capacitor set up in the repository (Claude)

**Owner's request**: add the Capacitor setup so that turning the phone build into an Android
project is one command (new packages approved by the owner).

**What was done**

- Added `@capacitor/core`, `@capacitor/android` (dependencies) and `@capacitor/cli`
  (dev dependency), all pinned to 8.6.0. `bun.lock` only gained entries; the 31 entries that
  point at Lovable's package mirror are untouched (two shared helper packages, `semver` and
  `yallist`, were re-arranged by bun — same versions for the packages that already used them).
- `capacitor.config.ts` (app id `com.blublub.app`, name BLUBLUB, web folder `dist`) and the
  generated Android project in `android/` (53 files, about 300 KB; build outputs and the copied
  web files are git-ignored by Capacitor's own `.gitignore`).
- Commands in `package.json`: `phone:sync` (phone build + copy into the Android project),
  `phone:open` (open Android Studio), `phone:run` (build, install and start on a plugged-in
  phone).
- Android permissions for features the app already has: location (sharing, map), microphone
  (voice notes), vibration. Marked as not required hardware.
- App icon and start-up screen drawn from the app's own pixel cat instead of Capacitor's
  placeholder logo (`scripts/phone/make-android-art.py`).
- **Our Room pictures in the phone app**: the 720 picture addresses of the form
  `"/__l5e/assets-v1/…"` are relative to the web site, so inside a phone app they would point at
  nothing. The phone build now rewrites them to full addresses on the live web app
  (`WEB_APP_ORIGIN` in `vite.config.spa.ts`). The web build is not affected.
- `android` added to the lint and formatter ignore lists.
- New guide for the owner: `PHONE_APP.md`.

**Verified (actually run)**

| Check | Result |
| --- | --- |
| `npm run phone:sync` | builds and copies; the copy in `android/` is identical to `dist/` |
| `npx cap doctor` | "Android looking great!" |
| Phone-build smoke test (`spa-smoke.mjs`) | 15 / 15, including "Our Room pictures are requested from the live web site" |
| Hosted-picture addresses in the phone bundle | 0 relative, 720 on the live site |
| `tsc`, `bun test` (20), normal `vite build` | pass |
| `AndroidManifest.xml` | parses as valid XML with the expected permissions |

**NOT verified — could not be done in this workspace**

- **Compiling the APK.** Android's build tools download from Google's servers
  (`dl.google.com`), which this workspace is not allowed to reach, so Gradle was never run.
  The Android project is Capacitor's stock template plus permissions and artwork, but it has
  not been compiled here. The first real build happens on the owner's computer.
- Whether the live site actually serves the hosted pictures to a phone app (the host is not
  reachable from here either). The addresses are exactly what a browser on the live site
  requests, so it should — but it is unconfirmed.
- Everything on a real phone: permissions prompts, back button, splash screen, icon.

**Known limits of the phone app** (also in `PHONE_APP.md`): Member access is web-only; system
notifications do not appear (the Android WebView has no web Notification API; the code already
skips them safely); the APK is a debug build signed per computer.

---

## 2026-11-10 — Milestone 8: the phone build works again (Claude)

**Owner's request**: "please fix the phone app build".

`npm run build:spa` is the static build that Capacitor wraps into the phone app. It had two
separate problems; fixing the first one exposed the second.

**Problem 1 — it did not build.** `Missing "#tanstack-start-entry" specifier in
"@tanstack/start-server-core"`. The owner-only "Member access" page
(`routes/_authenticated/admin-users.tsx`) calls *server functions* (`lib/admin.functions.ts`),
which belong to the web app's server and use the secret admin key. A phone app has no server,
and the phone build was trying to bundle that server framework.

*Fix* — phone build only, in `vite.config.spa.ts`: two exact module swaps.

| The web app uses | The phone build gets instead | What it does there |
| --- | --- | --- |
| `@/lib/admin.functions` | `src/spa/admin.functions.ts` | Same three function names; each one answers "Member access is managed in the web app, not in the phone app." The page shows that as its message. |
| `@tanstack/react-start` | `src/spa/react-start.ts` | Only `useServerFn`, which hands the function straight back. |

Why not make the admin tools work on the phone: they need the secret admin key, and a key
packed into a phone app can be extracted by anyone who downloads it. Web-only is the safe
answer. Verified: none of `SERVICE_ROLE`, `service_role`, `supabaseAdmin`, `createServerFn`,
`requireSupabaseAuth` appear anywhere in the built phone bundle.

**Problem 2 — it built, but froze on start.** Nothing was drawn and the page stopped
responding about a second after loading. A debugger pause showed React stuck in an endless
loop (`getParentHydrationBoundary`). Cause: the app's outer frame (`RootShell` in
`routes/__root.tsx`) draws `<html>`, `<head>` and `<body>` itself, as the web version needs,
but the phone entry mounted the app inside a `<div id="root">` *within* that same body, so
React owned the body from inside the body.

*Fix* — `src/main.spa.tsx` now mounts on the whole document (`createRoot(document)`), which is
how the web version runs, and the unused mount box was removed from `spa/index.html`.

**The web app is untouched**: no file used by the normal build changed. `routes/__root.tsx`,
`admin-users.tsx` and `admin.functions.ts` are exactly as before; the web build still contains
its server functions.

**Files changed**: `vite.config.spa.ts`, `src/main.spa.tsx`, `spa/index.html`; added
`src/spa/admin.functions.ts`, `src/spa/react-start.ts`, `scripts/visual/spa-smoke.mjs`;
`scripts/visual/harness.mjs` (`ADMIN=1` makes the pretend user the owner).

**Verified (actually run)**

| Check | Result |
| --- | --- |
| `npm run build:spa` | builds (139 files, 7 MB) |
| The built app, served and opened in a phone-sized browser: `scripts/visual/spa-smoke.mjs` | 14 / 14 pass — home, Pixel style and its font requested, Play tab, Game corner, Hop Up starts and draws, Tic-Tac-Toe, Daily question, Nest, Member access note, no page errors |
| Secret/server code in the phone bundle | none found |
| `tsc`, `bun test` (20), normal `vite build` | pass; web build still has its server functions |
| Milestone 5's font fix for the phone build | now confirmed: the style fonts are requested |

**Not verified — needs a real phone / Capacitor**

- Wrapping `dist/` with Capacitor and running it on Android (there is no Capacitor config in
  this repository, so that step happens elsewhere).
- **Our Room art in the phone app.** Furniture, backgrounds and part of the feelings pack are
  addressed as `/__l5e/assets-v1/...`, i.e. relative to whichever site serves the app. On
  Lovable hosting that works. Inside a phone app the "site" is the app itself, so these
  pictures may not load. If they don't, the phone build needs those addresses pointed at the
  live site — a small change in `vite.config.spa.ts`, not done here because it cannot be
  tested from the sandbox.
- Opening the phone build at a deep address (e.g. reloading on `/games/arcade`) does not work,
  because it is built with relative file paths. That is by design for Capacitor, which always
  starts the app at its front page.

---

## 2026-11-10 — Milestone 7: daily-question answers never expire (Claude)

**Owner's request**: "I want no expiration on daily questions answered, I want to review it
whenever I want."

**What was wrong**: nothing was ever deleted. The Archive on the Daily question page simply
walked back a fixed 30 days (`ARCHIVE_DAYS = 30`) and showed only those days, so an answer
older than a month stopped being displayed. A second, slower limit was hiding behind it: the
database hands over at most 1,000 rows per request, so after roughly 500 days of both partners
answering, the oldest answers would have been cut off as well.

**What changed** (`src/routes/_authenticated/questions.tsx`, the `QuestionArchive` part only)

- **Answered** now lists every past day you answered, newest first, with no time limit. It
  shows 30 days at first and a "Show older answers (N more)" button; the end of the list says
  "answers are kept forever".
- The archive loads the whole history page by page instead of the first 1,000 rows.
- **Not answered** still covers the last 30 days for catching up, and additionally keeps any
  older day your partner answered and you did not — otherwise that answer could never be
  revealed. Their text stays hidden until you answer, as before.
- When answering late on a day your partner already answered, the question shown and saved is
  the one they answered (taken from their saved answer), not recomputed from today's question
  list, so the two answers always belong to the same question.

No database change: same table, same columns, read-only query plus the existing insert.

**Verified** (`scripts/visual/questions-archive.mjs`, 12 checks, all pass) with a pretend history
of 1,214 answers going back 1,000 days: 606 answered days listed; answers from 45 and 400 days
ago visible; the 1,000-day-old answer reachable; history fetched in two pages; a 60-day-old
day only the partner answered is still answerable, stays hidden until answered, saves against
the partner's question, and then appears under Answered. `tsc`, `bun test` (20), `vite build`
pass; lint error count of `questions.tsx` unchanged.

**Not verified**: against the real database (the test uses the in-memory stand-in).

**Published**: after this milestone the branch was merged into `main` at the owner's request
(fast-forward, no history rewritten).

---

## 2026-11-10 — Milestone 6: final regression pass and hand-over (Claude)

**Regression run on the final code** (two simulated phones, in-memory database)

| Scenario | Result |
| --- | --- |
| Tic-Tac-Toe, Connect Four, Memory, RPS, War: full game to a win | 5 / 5 pass |
| Tic-Tac-Toe draw; give up (two taps) | pass |
| Hop Up and Wing It: title demo, start, play, pause, resume, game over | pass, no page errors |
| Food Roulette spin; dice page with and without access | pass |
| Main pages in all 8 skins after the theme fixes | pass (screenshots reviewed) |
| `tsc --noEmit` · `bun test` (20) · `vite build` | pass |

**A console message you may see while testing (not a bug in this work)**

`TypeError: Cannot read properties of undefined (reading '_nonReactive')` from
`RouterCore.preloadRoute`. The app preloads the five tab pages 1.5 s after it opens
(`_authenticated/route.tsx`); if a test navigates away at that moment the router logs this and
carries on (the call is already wrapped in `.catch`). It appeared in 3 of ~14 runs right after
a dev-server restart and in 0 of 3 repeat runs. It existed before this work.

**State at hand-over**

- Branch `claude/hopeful-meitner-01bzra`, 8 commits on top of `main` (`bea9ae3`). Not merged:
  merging to `main` is what publishes to Lovable, and that is the owner's call.
- No database change, no new dependency, `bun.lock` untouched, no generated file edited
  (`routeTree.gen.ts` was regenerated by the router plugin for the one new route).

**What the next agent should know first**

1. Read `PROJECT_CONTEXT.md` → "Games — two kinds" and "How to make something pixel".
2. A new arcade game = a folder in `src/arcade/games/` (rules, drawing, sprites) + one line in
   `src/arcade/registry.ts` + a test file. Nothing else in the app changes.
3. A new two-player game = a component using `pixel-kit.tsx`, an entry in
   `components/games/registry.ts` and in `GAME_META` (`lib/games.ts`), a `Preview` case in
   `games.arcade.tsx`. It saves into the existing `games` table (`kind` + `state` JSON), so it
   needs no database change either.
4. Tuning the feel of the arcade games is changing constants at the top of each `logic.ts`;
   the tests will tell you if a change makes a game unfair or impossible.

---

## 2026-11-10 — Milestone 5b: Food Roulette and the dice in the pixel look (Claude)

**What was done**

- New, general tool: **any page built from the app's ordinary cards, buttons and inputs turns
  pixel when it sits in a `.pixel-zone`** ("Shared app pieces inside a pixel zone" in
  `src/pixel.css`). The zone squares the corners, draws the chunky outline and hard shadow, and
  switches off each skin's own decorations (ribbons, rivets, grass, frosted glass) inside it.
- `AppLayout` got an optional `pixel` prop (default off) that puts the page body in a pixel
  zone. `food.tsx` and `spicy.tsx` use it — two lines each instead of rewriting those pages.
- Food wheel: hard pixel edges and ink outlines between the slices.
- **Bug fix:** reloading `/spicy` (or opening it by link) always bounced to the games list,
  because the access check ran before the sign-in check had finished. It now waits for it.
  People without access are still sent away (verified).

**Files changed**: `src/pixel.css`, `src/components/AppLayout.tsx` (one optional prop),
`src/routes/_authenticated/food.tsx`, `src/routes/_authenticated/spicy.tsx`,
`scripts/visual/harness.mjs` (`SPICY=1` lets the pretend users open the dice page).

**Verified**: Food Roulette in Classic, Jelly and Glass (identical pixel look); a spin lands and
moves to stage 2; "Your own list" tab; dice page with access (`SPICY=1`) and the redirect
without access; `tsc`, `bun test`, `vite build`; lint counts of the three old files unchanged.

**Not verified**: the dice roll and round-timer animations were not exercised, only rendered.

---

## 2026-11-10 — Milestone 5: app-wide polish and theme audit (Claude)

**Method**: screenshots of Home, Nest, Care, Calendar, Appearance and the Game corner in all
8 skins (48 screens), plus 12 further pages in Classic. Every skin renders; nothing was broken
outright. The problems found were shared ones, so they were fixed once at the source rather
than page by page.

| # | Problem found | Cause | Fix |
| --- | --- | --- | --- |
| 1 | "Nest tools" / "Care tools" titles and subtitles nearly invisible (white on a pale gradient) in every skin | `.panel-dark` always used white text, but the theme paints the panel with the couple's light gradient | `applyColors()` now sets `--panel-foreground` (dark or white, whichever reads better on the gradient — `readableOn()` in `lib/theme.ts`); `.panel-dark` uses it; new helpers `panel-soft-text`, `panel-chip` replace hard-coded `text-white/70`, `bg-white/10`. Cyberpunk gets dark text on its neon panel. |
| 2 | Pink link / accent text and icons very faint on the pale page (about 1.6:1 contrast) | `text-primary` used the pastel fill colour as text colour | New `--primary-ink` (the same hue, deeper) used by `.text-primary` and `.chip`. Fills (`bg-primary`) keep the pure colour. Scrapbook keeps its own darker ink. |
| 3 | Jelly: big tile buttons (e.g. the style picker) squeezed into ovals, text clipped | Jelly gave every filled button `border-radius: 999px` | Radius is now `1.9rem` (same as Jelly cards): normal buttons are still pills, tall tiles stay rounded boxes. |
| 4 | Chat button 17 px off the right edge in the Pixel skin (2 px off elsewhere) | The page slide-in animation briefly overflows sideways; on phones that widens `window.innerWidth`, which the button read at that moment | The page container clips sideways overflow (`overflow-x-clip` in `_authenticated/route.tsx`), and `ChatHead` measures `documentElement.clientWidth`. Measured afterwards: identical position in Classic, Pixel and Jelly; width stays 390 during a tab change; sticky header and tab bar unaffected. |
| 5 | No visible keyboard focus | none defined | Global `:focus-visible` outline (keyboard only; taps and clicks don't show it). |
| 6 | Phone build's HTML shell loaded 2 of the 10 fonts the skins use | `spa/index.html` was never updated when skins were added | Font list copied from `routes/__root.tsx`. **Unverified** — see below. |

**Files changed**: `src/styles.css`, `src/skins.css`, `src/lib/theme.ts`,
`src/components/ChatHead.tsx`, `src/routes/_authenticated/{route,nest,wellbeing}.tsx`,
`spa/index.html`.

**Verified**: before/after screenshots in Classic, Cyberpunk, Jelly, Pixel, Glass, Scrapbook,
Steampunk, Nature; chat-button position measured; sideways overflow measured during a page
change; `tsc`, `bun test`, `vite build` pass; lint error counts of the touched old files are
unchanged.

**⚠ Known issue found (not caused by this work, not fixed)**

`npm run build:spa` — the static build wrapped by Capacitor for the phone app — **fails**:
`Missing "#tanstack-start-entry" specifier in "@tanstack/start-server-core"`. It fails the
same way on the original commit `bea9ae3`. Cause: client-reachable files import TanStack Start
server features (`admin-users.tsx` → `useServerFn`, `lib/admin.functions.ts` →
`createServerFn` + auth middleware), which a plain client build cannot bundle. Fixing it needs
a decision about what the admin server functions should do in an app with no server, so it
was reported to the owner as a suggested follow-up task instead of being changed here.
Consequence: fix 6 above could not be tested, and a new phone app cannot be built until this
is resolved. The web app (Lovable hosting, `npm run build`) is unaffected.

**Left alone on purpose**

- The look of each skin (shapes, materials, fonts) — they are distinct and working.
- Old formatting-only lint noise.

---

## 2026-11-10 — Milestone 4: Game corner redesign (Claude)

**What was done**

- `routes/_authenticated/games.arcade.tsx` rebuilt in the pixel look:
  - **Scoreboard** with both mascots; whoever leads cheers and hops.
  - **Play together**: a card per two-player game with a small still of the real board
    (built from the same `px-*` pieces, so previews can't drift from the games). A blinking
    "!" replaces the red dot when a game needs you; "IN PLAY" marks a game in progress.
  - **Solo arcade**: animated sprite cards with the best score.
  - **Also here** (Food Roulette, 18+ Dice) and **Game history** in the same frames; a history
    row shows the winner's mascot and names the partner instead of the word "partner".
- Our Room page: the plain "Game corner" row became a pixel banner with two mascots and
  "7 pixel games — play together or solo". Same position, same red-dot logic.

**Files changed**: `src/routes/_authenticated/games.arcade.tsx` (rewritten, same data hooks),
`src/routes/_authenticated/games.index.tsx` (one block replaced, one unused import removed),
`scripts/visual/play-two-player.mjs`.

**Verified**: hub with an empty history and with finished games (scoreboard, history rows);
banner on the Our Room page; `tsc`, `bun test`, `vite build` pass; lint error count of
`games.index.tsx` unchanged (45 before, 45 after — all old formatting).

**Note for the next agent**: Lucide line icons are still used for Food Roulette / 18+ Dice and
for small UI glyphs (arrows, flag, pause). Replacing them with pixel icons is listed in
TASK_TRACKER as an idea, not done.

---

## 2026-11-10 — Milestone 3: pixel makeover of the two-player games (Claude)

**What was done** (looks and motion only — rules, saved data and realtime are unchanged)

- New shared pieces in `components/games/pixel-kit.tsx`: `PixelStage`, `PixelBoard`, `Versus`
  (both players, score, whose turn — the mover's plate lights up and an arrow hops above it),
  `Pips`, `Burst` (sparkle of pixel squares), `Waiting`, `Caption`. Styles in `src/pixel.css`.
- Every game is now pixel art in every app style (pixel mascots, pixel frames, pixel font,
  stepped "sprite frame" animations):
  - **Tic-Tac-Toe** — tile board, pieces pop in, empty squares blink when it is your turn.
  - **Connect Four** — board with pixel-round holes, critter coins (blue = penguin, pink =
    seal) that fall and bounce, arrows that hop over the columns you can use.
  - **Memory Match** — patterned card backs with a pixel heart, stepped flip, a matched pair
    turns mint and sparkles; scores sit in the player bar.
  - **Rock Paper Scissors** — big throw tiles with idle bobbing critters, your pick shakes and
    locks in, score shown as pips, the last round replays as a clash with the winner cheering.
  - **War** — pixel playing cards, 13-pip round tracker, winning card lifts and sparkles.
- Start screen: the two mascots squaring up, game name, pixel input and button; Enter starts.
- Result screen: winner cheering / loser asleep, a **recap of how it ended** (final board for
  Tic-Tac-Toe and Connect Four, final score for the others — `components/games/Recap.tsx`),
  the task on a dashed "ticket".
- **Give up now takes two taps** (first tap shows "Give up?" for 3.5 s). One stray tap used to
  forfeit the game and the task.

**Bugs fixed on the way**

- RPS "X won the round" and War "X takes the round" were saved as text by whichever phone made
  the move, using "You" for itself — so the partner could read "You won" when they had lost.
  The text is now worked out on each phone from the saved picks/cards. The saved fields are
  still written exactly as before (no data shape change).
- Memory: the flip card was an inline `<span>`, which ignores width/height, so the card faces
  had no size. It is now `display: block`. (Not confirmed whether production showed this.)

**Files changed**

- Added: `src/components/games/pixel-kit.tsx`, `src/components/games/Recap.tsx`,
  `scripts/visual/play-two-player.mjs`.
- Edited: `src/components/games/{GameShell,TaskBar,TicTacToe,ConnectFour,Memory,Rps,War}.tsx`,
  `src/pixel.css`. `DiceRoller.tsx` and `registry.ts` were not touched.

**Verified (actually run)** — two simulated phones on a shared in-memory database

| Scenario | Result |
| --- | --- |
| Start disabled until a task is typed; task shown on both phones | pass |
| Tic-Tac-Toe: full game to a win; out-of-turn taps ignored | pass |
| Tic-Tac-Toe: full board, no line → draw | pass |
| Connect Four: vertical four wins; coins animate | pass |
| Memory: mismatch flips back and passes the turn; all 6 pairs found; winner by pairs | pass |
| RPS: best of 3 ends at 2 wins; per-phone wording correct | pass |
| War: 13 rounds, then winner by rounds won | pass |
| Give up: one tap does nothing final, second tap gives the partner the win | pass |
| Result card + recap on both phones; scoreboard and history on the hub | pass |
| Skins: classic, cyberpunk, scrapbook | readable, pixel look kept |
| `tsc`, `bun test` (20), `vite build`, eslint on changed files | pass |

A diff check confirmed that no line of the rules code (`play`, `drop`, `flip`, `pick`, `next`,
the state written to the database) changed apart from quote formatting.

**Not verified here**

- Real realtime between two real accounts (the mock refetches instead of receiving a push).
- A game that was already in progress before this update: the state shape is unchanged, so it
  should simply open in the new look.

---

## 2026-11-10 — Milestone 2: Wing It (Claude)

**What was done**

- Second arcade game **Wing It** (`src/arcade/games/wing/`): the penguin mascot, drawn from
  the side with a three-pose flapping wing, flies between ice pillars over an arctic sea.
  Tap = one flap. +1 per pillar passed, +3 per fish caught. Touching ice or the sea ends the
  run. The sky changes every 10 points (day → golden hour → dusk → polar night with northern
  lights). An original game in the "tap to flap" genre: own name, character, art and scenery.
- Registered in `arcade/registry.ts`, so it appears in the Game corner and at
  `/games/play/wing` with no other app change.
- **Bug fix found on the way:** the pixel font (Pixelify Sans) draws the "fi"/"fl" ligatures
  like a capital A — "fish" read "Ash", and in the existing Pixel skin "five games" read
  "Ave games". Ligatures are now off in the Pixel skin (`skins.css`) and in every pixel zone
  (`pixel.css`).

**Files changed**

- Added: `src/arcade/games/wing/{logic,render,sprites,index}.ts`, `tests/arcade/wing.test.ts`.
- Edited: `src/arcade/registry.ts` (one line), `src/pixel.css` + `src/skins.css` (ligatures).

**Verified (actually run)**

| Check | Result |
| --- | --- |
| `tsc --noEmit` | pass |
| `bun test` | 20 tests pass (11 Hop Up, 9 Wing It) |
| `vite build` | pass |
| `eslint` on all new files | clean |
| Browser: title demo, start, flap, pause/resume, crash into sea, game-over card | works, no page errors |
| Browser: night sky zone via the demo (50 s) | renders (aurora, moon, stars) |
| Pixel skin Game corner: "five games" text | now correct |

**Implemented but not fully tested**

- Sounds, and the feel of tapping on a real phone. Tuning constants are at the top of
  `games/wing/logic.ts` (`GRAVITY`, `FLAP_SPEED`, `SPACING`, `gapAt`, `speedAt`, `MAX_STEP`).

**Discoveries**

- Fairness is proven by a test: a demo player limited to human tapping speed (one flap per
  7 ticks at most) scores 150–200 in 90 s on 11 of 12 seeds. The first tuning (stronger flap,
  bigger height steps between gaps) made the same player die within a dozen pillars — one flap
  lifted the penguin almost half the smallest gap. A flap now lifts ~21 px; the gap never goes
  below 52 px; consecutive gaps differ by at most 46 px.
- A flap sets the upward speed rather than adding to it, so "fly along the bottom of the safe
  band and flap when you sink to it" is the stable way to play — the demo player does exactly
  that.

---

## 2026-11-10 — Milestone 1: arcade engine + Hop Up (Claude)

**What was done**

- New self-contained module `src/arcade/`: a small canvas engine (`engine/`: fixed 60-tick
  loop, text-authored pixel sprites, 3×5 bitmap font, seeded random numbers, touch/mouse/
  keyboard input), a host component (`ArcadeCabinet.tsx`: title, pause, game over, best score),
  device-only best scores (`scores.ts`) and a game list (`registry.ts`).
- First game **Hop Up** (`games/hop/`): the cat mascot bounces up cloud platforms. Every
  platform that is a new height record pays points, and platforms pay more per zone
  (+1 in the Meadow, +2 in Cotton Sky, +3 at Sunset…). Drifting clouds, one-jump biscuits,
  spring pads, hearts (+5), six sky zones from day to stars.
- Title screen plays a silent self-playing demo ("attract mode") behind the game's name.
- New page `/games/play/$game`; "Solo arcade" card added to the Game corner.
- New `src/pixel.css`: the shared **pixel zone** look (`.pixel-zone`, `px-frame`, `px-btn`,
  `px-chip`, stepped sprite animations) used by the arcade now and by the two-player games in
  milestone 3. Imported from `styles.css` after `skins.css`.
- Eight short arcade sound cues added to `use-sound.ts` (additive; the sound switch applies).
- Floating chat button hides only while a run is being played (class `chat-head` +
  `<html data-arcade-playing>`), so it cannot cover the game or swallow taps.
- First automated tests: `tests/arcade/hop.test.ts`, run with `bun test`.

**Files changed**

- Added: `src/arcade/**`, `src/pixel.css`, `src/routes/_authenticated/games.play.$game.tsx`,
  `tests/arcade/hop.test.ts`, `scripts/visual/arcade.mjs`, `scripts/visual/demo.mjs`.
- Edited (small, additive): `src/styles.css` (one import), `src/hooks/use-sound.ts` (new cues),
  `src/components/ChatHead.tsx` (one class name), `src/routes/_authenticated/games.arcade.tsx`
  (Solo arcade section), `src/routeTree.gen.ts` (regenerated by the router plugin).

**Verified (actually run)**

| Check | Result |
| --- | --- |
| `tsc --noEmit` | pass |
| `bun test` | 11 tests pass |
| `vite build` | pass |
| `eslint` on all new files | clean |
| Browser, classic skin: title demo → tap to start → steer → pause → resume → game over → best saved to localStorage | works, no page errors |
| Browser, cyberpunk + nature skins: cabinet, pause and game-over menus | readable, pixel look kept |
| Game corner, Home, Our Room pages still render | yes |

**Implemented but not fully tested**

- Sound cues (the sandbox has no audio output).
- Feel on a real touch screen: steering is "hold the left or right half". Tuning values
  (gravity, jump, speeds, gaps) are constants at the top of `games/hop/logic.ts`.
- Keyboard control was exercised only through the code path, not by hand.

**Discoveries**

- A test "demo player" (`hopDemo`) climbs ~6,000 px in 90 s on almost every seed, which proves
  generated worlds are always climbable. A test also checks every gap is below one jump.
- Skins restyle shared classes and `[class*="bg-primary"]` buttons; using only `px-*` classes
  inside `.pixel-zone` keeps game UI out of their reach. Press effects are generic
  (`button:active`), so `pixel.css` overrides them inside a zone.
- `mix()` must return `#rrggbb` (not `rgb()`), because sky colours are mixed twice.
- The remote had no write access at first (push refused with 403); the owner reconnected
  GitHub and pushes work now.
- Remote branches `design/step-1…4` (20 Oct) hold an older design direction that was never
  merged; `main` moved on afterwards. They were left untouched.

---

## 2026-11-10 — Milestone 0: assessment + project memory (Claude)

**What was done**

- Read the whole project structure, the game code, the room code and the theme system.
- Installed dependencies locally and recorded a baseline (see below).
- Created the five memory files: `PROJECT_CONTEXT.md`, `FEATURE_MAP.md`, `DEVELOPMENT_LOG.md`,
  `TASK_TRACKER.md`, `TESTING_GUIDE.md`. No app code changed in this milestone.

**Baseline before any change (commit `bea9ae3`)**

| Check | Result |
| --- | --- |
| `tsc --noEmit` | passes, 0 errors |
| `vite build` (server build) | passes |
| `eslint .` | 2,725 problems, of which 2,701 are formatting-only (prettier) in existing files; 3 real errors (`no-empty`, `prefer-const`, `no-explicit-any`) and 21 warnings, all pre-existing |
| App in a browser (local, mocked data) | Home, Our Room, Game corner, Tic-Tac-Toe start screen all render, no page errors |

**Assessment**

*Working well*
- Clear structure: one route file per page, one `lib/` file per feature, shared UI kit.
- A real theme system: colours and "skins" are separate layers driven by CSS variables.
- Five two-player games with a shared flow (`GameShell`) and realtime sync.
- Pixel mascot sprites already exist as data (`pixel-critters.ts`) — reusable for games.

*Needs improvement*
- The five games use plain app cards and Lucide line icons; outside the Pixel skin they show
  soft PNG mascots, so they do not match the pixel-art look of Our Room.
- Game motion is limited to a pop/drop/flip; no idle life, no turn feedback, no celebration
  beyond a small confetti burst.
- The Game corner list is a plain list; nothing shows what each game looks like.
- There are no single-player games.

*Unfinished / technical debt*
- No automated tests and no test framework.
- Large page files (`photos.tsx` 1,361 lines, `games.index.tsx` 962) are hard to change safely.
- The lint baseline is noisy (formatting), which hides real warnings.
- `README.md` describes the original brief and an older Supabase project id.

*What could break*
- Shared classes in `styles.css` / `skins.css` are used by every page: a careless edit shows
  up everywhere. Screenshot several pages in several skins after touching them.
- The saved `state` JSON of two-player games: changing its shape breaks games in progress.
- `bun.lock` (Lovable's package mirror) and the generated files listed in PROJECT_CONTEXT.

*Opportunities*
- A shared "pixel kit" for games gives one consistent look and makes future games cheap.
- A small canvas engine in its own folder allows arcade games without new dependencies.
- The phone build (`spa/index.html`) only loads 2 of the 10 fonts the skins use — skins may
  fall back to default fonts in the phone app. To be confirmed and fixed in the theme milestone.

**Decisions**

- *Game technology:* plain `<canvas>` with a small in-house engine instead of a game library
  (Phaser, Kaboom…). Why: the two games are simple; a library would add 300 KB–1 MB to the app
  and a new dependency in `bun.lock`; our own code gives exact control of the pixel look.
  Trade-off: we write the loop, input and collision ourselves (small, and unit-tested).
- *Scores:* best scores live in the phone's `localStorage`. Why: the owner asked to use
  Supabase as little as possible. Trade-off: scores are per device and are not shared with the
  partner; clearing browser data clears them.
- *Pixel look in every skin:* game areas are wrapped in a `.pixel-zone` so they are pixel art
  regardless of the chosen app style, like Our Room. Colours still follow the couple's theme.
- *Two-player games:* visual changes only. Rules, saved data and realtime sync are untouched.

**Environment notes for the next agent**

- `bun install` fails in a sandbox because `bun.lock` points 31 packages at Lovable's private
  mirror. Workaround without changing the repo is in `TESTING_GUIDE.md`.
- Supabase and Lovable's asset store are not reachable from the sandbox; the testing guide
  explains the in-browser mock used instead. Never point tests at the real project.

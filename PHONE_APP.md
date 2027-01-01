# PHONE_APP — the Android app (APK)

> How BLUBLUB becomes an installable Android app. Written for someone who is not a programmer.

## Installing the app on a phone

The latest version is **`BLUBLUB-1.9.apk`** (built 1 Jan 2027, sent in the chat: message
alerts while the app is closed, without Firebase). It installs over 1.5 to 1.8 (same key).
Earlier: 1.8 (1 Jan 2027, letters, taps, date nights, check-ins, app lock, download
everything), 1.7 (1 Jan 2027, better feed), 1.6 (31 Dec 2026, Modern
style). Coming from 1.4 or older: uninstall first, then
install and sign in again (1.5 changed the key, see "Keep the key file" below). Earlier: 1.5
(17 Dec 2026, Manga typing effect, new key), 1.4 (5 Dec 2026, Manga style),
1.3 (4 Dec 2026, animated icons), 1.2 (30 Nov
2026), 1.1 (27 Nov 2026), 1.0.

1. Get the file onto the phone (download it from the chat, Google Drive, email to yourself, a
   cable…).
2. Tap it. Android asks to allow installing apps from that source (your browser, Files or
   Drive): allow it, go back, tap **Install** (or **Update** if 1.0 is already on the phone).
3. Google Play Protect may say it doesn't recognise the app (it isn't from the Play Store).
   Choose **More details → Install anyway**.
4. Open BLUBLUB and sign in with the same email and password as on the website. Everything
   you share is the same as in the web app.

Do the same on your partner's phone with the same file. From 1.5 on, each version installs
**over** the previous one (same key): you stay signed in and keep everything.

## What's new in 1.9

- **Message alerts while BLUBLUB is closed**, without Firebase: your partner's messages, taps
  and letters, checked about every 15 minutes (see "Message alerts while BLUBLUB is closed").

## What's new in 1.8

- **Letters** (side menu): write a letter sealed until a date, or "open when you miss me"
  (and other moments). The words stay locked in the database until it may be opened.
- **Send a little something**: one tap sends a cat (thinking of you, miss you, a hug…). On
  Home, behind the cat button in chat, and as a new home-screen widget with three buttons.
- **Date nights** (side menu, or Calendar): ideas, Plan it with a day and time (the phone
  reminds you an hour before), and afterwards "How was it?".
- **Weekly check-in** (Care): three short questions, both answers after you've both checked in,
  and a chart of how close you felt.
- **On this day**: photos from this date in earlier years, on Home and the feed.
- **App lock** (Profile): a PIN for the whole app or only Diary, Letters and 18+, with
  fingerprint or face.
- **Download everything** (Profile): one zip with all photos and words, saved to
  Downloads/BLUBLUB.
- **No more emojis** in the app's own text (reactions stay); diary moods are cat stickers.
- Message alerts while closed: prepared for Firebase (replaced in 1.9 by the Supabase-only
  version).

## What's new in 1.7

- **Memories feed**: each post shows who posted it and when; newly added photos come first
  (switch to "date taken" in the sort button); posts your partner added since you last looked
  say **New**; pin, edit and delete are in the ⋯ menu, and delete asks first; comments are
  folded into one line until you tap. The feed also loads with far fewer requests.

## What's new in 1.6

- **New app style: Modern** (Appearance → App style; switch back any time). Calm warm paper,
  white cards, a soft serif for headings and one strong colour: a deeper shade of your own
  main colour, so buttons read clearly. Home gets its own layout: today's question written out,
  both feelings in one line each with the cat stickers, what's next as a list and your latest
  memories in a row. Chat stays the floating bubble. Widgets in Modern get serif numbers.
- The thin coloured strip at the right edge of every screen (the closed side menu's shadow)
  is gone.

## What's new in 1.5

- **Typing in the Manga style**: as you type in any text box, カタカタ pops above it, the box
  gets a tiny press on each key and little wedges flick off its end.
- ドン, ポン and カチッ use the effects library's newer brushed lettering.

## What's new in 1.4

- **New app style: Manga** (Appearance → App style). White paper with screentone dots, panels
  inked in thick lines, comic titles, chat messages in speech balloons. Pressing a main button
  sets off an anime impact (a burst, smoke and ドン! or ポン!), switches say カチッ!, tabs get
  speed lines. Effects by Sakuga VFX (MIT); they are inside the app and switch off if the phone
  is set to reduce motion. Widgets in Manga get a thick ink rim and comic numbers.
- **More animated icons**: the icons that had no animated version (cake, egg, flame, gamepad,
  sparkles, wallet, receipt…) were drawn and animated for BLUBLUB.

## What's new in 1.2

- **Widgets redesigned** with real Android text and layouts (no more stretched pictures): a calm
  card in your theme's colours, one small coloured label, one big thing, one quiet line. They
  adapt to their size (small ones drop a line rather than cut it).
- **New "How they feel" widget**: your partner's latest shared feeling — its sticker, the
  feeling, their note, when — with a "Share yours" button on the wide size.
- **No mascots anywhere** (owner's wish): the cat, seal and penguin are gone from every page,
  Our Room (and its "Mascots" menu), the games (pieces are now pixel hearts, stars, moons…;
  Rock Paper Scissors uses rock/paper/scissors), Hop Up (you play a pixel heart), Wing It (a
  winged heart catching stars), Look Back, notifications, and the app icon (a pixel heart).
  The feeling stickers stay.

## What's in 1.1

- **Works offline.** All pictures (Our Room furniture and backgrounds, food, feelings…), the
  fonts and the map's code are inside the app. The internet is only used for what has to be
  shared or saved: your data in the database (messages, answers, plans…), syncing with your
  partner, and the map's street imagery.
- **Notifications** (they ask permission once; Home shows a friendly "Stay in the loop?").
  - Reminders that ring **even when the app is closed**: today's question (in the evening, at a
    time you choose, unless you've answered), your commitments at their reminder times, calendar
    plans (an hour before, or that morning if all-day), bills on the morning they're due, the
    anniversary countdown (30, 7, 3, 1 days and the day itself) and birthdays.
  - **New messages** and partner cheers while the app is open or was used recently (see the
    limit below).
  - **Profile → Notifications**: switch each kind on or off, pick the question time, and a
    shortcut to Android's own notification settings (sounds, etc.). Three groups appear in
    Android's settings: Messages (with the BLUBLUB chirp), Special days, Reminders.
  - Tapping a notification opens the right screen.
- **Home-screen widgets** (long-press the home screen → Widgets → BLUBLUB):
  - **Days together** — how many days you've been together.
  - **Countdown** — days until the next anniversary, birthday or calendar plan.
  - **Today's question** — the question itself, with **Answer** and **Chat** buttons.
  - **How they feel** (1.2) — your partner's latest shared feeling.
  They keep counting by themselves (they move on at midnight even if the app stays closed) and
  update whenever the app is used.
- **Everything follows your style.** Widgets use your theme's colours and the style's touch
  (Pixel: square corners, pixel outline and numbers; Cyberpunk/Steampunk/Nature/Glass: their
  rim; serif numbers for Steampunk/Nature/Scrapbook; Manga: thick ink rim and comic numbers) and change as soon as you change the
  theme. Notifications use your theme's colour.

### Limits worth knowing

- **Message notifications need the app to be alive.** When the app was used recently, a new
  message pops up straight away. Once Android has fully closed the app, messages wait until you
  open it again (the planned reminders still ring). Getting message alerts on a closed app
  needs "push" notifications: a free Google Firebase project plus a small addition on the
  Supabase side — ask for it if you want it (it needs your setup and approval).
- Reminders may ring a few minutes late: exact-to-the-second alarms need a special Android
  permission that opens a settings screen, so BLUBLUB doesn't ask for it.
- Widgets show what the app knew the last time it was used (the question, the plans). New plans
  your partner adds appear after you open the app.

## Keep the key file: `blublub.keystore`

Android only installs a new version over the old app if both were **signed with the same
key**. The key that signs BLUBLUB is a small file called **`blublub.keystore`**. The current
one was made and sent in the chat with version 1.5 (17 Dec 2026; certificate SHA-256
`45649fdb…0e82c3e`). The first key (sent with 1.0) was replaced because the cloud machine that
held a copy was reset, so 1.4 and older can't be updated to 1.5 in place.

- **Keep it somewhere safe and private** (e.g. your own Google Drive). Don't post it publicly:
  whoever has it can make files that install as updates of your app.
- **When you want a new version**, give that file to whoever builds it (for an AI agent: attach
  it in the chat). It goes in the project at `android/app/blublub.keystore`; it is never put on
  GitHub (the repository is public, and the file is git-ignored).
- **If it's lost**, nothing breaks: uninstall the old app first, then install the new one. That
  only signs you out on that phone and resets what is kept on the phone itself (arcade best
  scores, the food roulette's own list, notification choices). Everything you share stays.

## Making a new APK

### On your own computer (once: install the tools)

1. Install **Node.js 22 or newer** (nodejs.org) and **Android Studio** (developer.android.com/studio).
   Open Android Studio once and let it finish its first-run downloads.
2. Download the project from GitHub and open a terminal in its folder.
3. Put `blublub.keystore` in `android/app/` (see above).
4. Install the project's packages:

```bash
npm install
```

### Every time

Before a new version, raise the version number in `android/app/build.gradle`: `versionCode`
goes up by one (3, 4, …) and `versionName` is what people see ("1.2"). Android won't install
a lower `versionCode` over a higher one.

```bash
npm run phone:apk
```

That downloads the app's pictures (only new ones; they're kept in `.phone-cache/`), rebuilds
the app and makes the APK in one go: it ends with `Done: apk/BLUBLUB-<version>.apk` and says
whether it was signed with your key. It finds Android Studio's tools by itself. The first run
needs the internet (pictures come from the published web app).

**Or with Android Studio's menus:** `npm run phone:sync`, then `npm run phone:open`, wait until
the loading bar at the bottom is finished, then **Build → Generate App Bundles or APKs →
Generate APKs**. The file is `android/app/build/outputs/apk/debug/app-debug.apk`.

**With the phone plugged in** (USB debugging on in the phone's Developer options), this builds,
installs and starts it in one go:

```bash
npm run phone:run
```

### In a cloud session (AI agents)

The `blublub` cloud environment allows `dl.google.com` (Android downloads) and
`blublub-together-always.lovable.app` (the pictures), and has a setup script that installs the
project's packages. Then:

```bash
bash scripts/phone/install-android-sdk.sh          # Android SDK into ~/android-sdk (2 minutes)
ANDROID_HOME=~/android-sdk npm run phone:apk -- --max-workers=1
ANDROID_HOME=~/android-sdk bash scripts/phone/check-apk.sh apk/BLUBLUB-<version>.apk
```

Maven Central often answers "429 Too Many Requests" to cloud machines. `--max-workers=1`
helps; if a file still fails, add Google's copy of Maven Central for that run with
`--init-script` (an init script containing
`allprojects { repositories { maven { url "https://maven-central.storage-download.googleapis.com/maven2/" } } }`).
Ask the owner for `blublub.keystore` first (put it in `android/app/`), or the APK won't
install over theirs. `check-apk.sh` must end with `APK CHECK PASSED` before the APK is handed
out: it checks the version, the signature, that the app inside is the tested build, that every
picture is inside, that nothing loads from Google Fonts or code servers, the 5 widgets and the
no leftover mascot pictures.

## Message alerts while BLUBLUB is closed

Built without Firebase (the owner's choice): about every 15 minutes, Android lets BLUBLUB ask
Supabase whether your partner sent an unread message, a tap or a letter, and shows an alert that
opens the right screen. So alerts arrive **up to 15 minutes late, sometimes later** when the
phone is asleep or in battery saving; while BLUBLUB is open you see things straight away as
before. It uses a handful of tiny requests (about 100 a day per phone).

- It follows "Messages" in the notification settings; turning that off stops the checks.
- Each phone has its own random alert key, which only lets it ask about new messages for the
  person signed in; signing out forgets the phone.
- Some phones (Xiaomi, Huawei, Oppo…) stop background work for apps they don't know: if alerts
  never come, set BLUBLUB's battery setting to "No restrictions" / allow autostart.

(An instant version through Firebase was built first and is still possible: the `push` Edge
Function and its tables are in Supabase, unused. It would need a Firebase project.)

## Good to know

- **The app's identity is `com.blublub.app`** (in `capacitor.config.ts`). Never change it:
  Android would treat it as a different app.
- **Pictures that live on Lovable's servers** (furniture, backgrounds, food, some feeling icons)
  are downloaded at build time by `scripts/phone/fetch-hosted-pictures.mjs` into
  `.phone-cache/hosted/` and copied into the app at the same addresses, so the app's code finds
  them inside the phone. The fonts are in `src/spa/fonts/` (`scripts/phone/fetch-fonts.mjs`
  remakes them), the map library in `spa/static/vendor/`.
- **Permissions it asks for**: notifications (Android 13+), location (location sharing and the
  map) and microphone (voice notes) — each the first time it's needed. The app works without
  them.

## What is different from the web app

- **Member access** (the owner's page for premium and 18+ switches) only works in the web app.
  In the phone app it says so.
- Notifications, widgets and offline pictures are phone-only. The web app keeps its browser
  notifications while the site is open.
- It is a **debug** build: fine for the two of you. Publishing on Google Play needs a release
  build and a developer account — not set up.

## Changing the art

- **App icon and start-up screen**: `scripts/phone/make-android-art.py` (the command to run is
  at the top of that file; it needs Python with Pillow).
- **Notification art** (the pixel-heart status-bar icon, the chirp sound):
  `scripts/phone/make-notification-art.py`.
- **Widgets**: layouts `android/app/src/main/res/layout/wg_*.xml`, filled in (texts, theme
  colours, feeling sticker) by `android/app/src/main/java/com/blublub/app/widgets/WidgetViews.java`.

After any change, make a new APK.

## For developers and AI agents

| Piece | File |
| --- | --- |
| Capacitor settings (app id, name, web folder, notification icon) | `capacitor.config.ts` |
| Android project (commit it; build outputs and the copied web files are git-ignored) | `android/` |
| Permissions, widgets, the widget clock | `android/app/src/main/AndroidManifest.xml` |
| Version number, signing with the owner's key (only if the key file is present) | `android/app/build.gradle` |
| Phone build config: server stand-ins, phone-only modules, offline files | `vite.config.spa.ts`, `src/spa/` |
| Phone entry point | `src/main.spa.tsx`, `spa/index.html` |
| Notifications: web version / phone version | `src/lib/notify.ts` / `src/spa/notify.ts` |
| Which reminders to plan (tested) | `src/lib/reminder-plan.ts`, `tests/phone/` |
| Notification choices (kept on each phone) | `src/lib/notify-settings.ts`, `src/components/NotificationSettings.tsx` |
| Background upkeep: planning reminders, widget data, live theme, opening tapped screens | `src/spa/phone.ts` (web: `src/lib/phone.ts` does nothing) |
| What the widgets show (tested) | `src/lib/widget-data.ts` |
| The app's own Android bridge (widgets, notification settings, widget taps) | `src/spa/native.ts`, `android/app/src/main/java/com/blublub/app/BlublubNativePlugin.java` |
| Widgets: data, layouts in the theme, updates, midnight refresh | `android/app/src/main/java/com/blublub/app/widgets/`, `res/layout/wg_*.xml` |
| Widget fonts (OFL, licences in `assets/licenses/`) | `android/app/src/main/res/font/` |
| Commands | `phone:sync`, `phone:open`, `phone:run`, `phone:apk` in `package.json` |
| APK build (finds the SDK and Java, runs Gradle, copies the APK to `apk/`) | `scripts/phone/build-apk.mjs` |
| Android SDK without Android Studio | `scripts/phone/install-android-sdk.sh` |
| Check an APK before handing it out | `scripts/phone/check-apk.sh` |
| Check the widgets without a phone (pictures of every style + tests) | `scripts/phone/widget-tests/run.sh` |
| Check that the built app runs / works offline | `scripts/visual/spa-smoke.mjs`, `scripts/visual/offline-check.mjs` (see TESTING_GUIDE) |

Capacitor 8 needs Node 22+, JDK 21 and Android SDK 36 (Android Studio provides the last two).
The `@capacitor/core`, `android` and `cli` packages must always be the same version
(`@capacitor/local-notifications` has its own 8.x version). Never commit `*.keystore` / `*.jks`
files (they are git-ignored in `android/.gitignore`).

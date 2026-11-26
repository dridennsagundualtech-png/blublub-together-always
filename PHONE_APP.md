# PHONE_APP — the Android app (APK)

> How BLUBLUB becomes an installable Android app. Written for someone who is not a programmer.

## Installing the app on a phone

The first version, **`BLUBLUB-1.0.apk`**, was built on 26 Nov 2026 and sent in the chat.

1. Get the file `BLUBLUB-1.0.apk` onto the phone (download it from the chat, Google Drive,
   email to yourself, a cable…).
2. Tap it. Android asks to allow installing apps from that source (your browser, Files or
   Drive): allow it, go back, tap **Install**.
3. Google Play Protect may say it doesn't recognise the app (it isn't from the Play Store).
   Choose **More details → Install anyway**.
4. Open BLUBLUB and sign in with the same email and password as on the website. Everything
   you share is the same as in the web app.

Do the same on your partner's phone with the same file.

## Keep the key file: `blublub.keystore`

Android only installs a new version over the old app if both were **signed with the same
key**. The key that signed `BLUBLUB-1.0.apk` is a small file called **`blublub.keystore`**
(it was sent in the chat together with the APK).

- **Keep it somewhere safe and private** (e.g. your own Google Drive). Don't post it publicly:
  whoever has it can make files that install as updates of your app.
- **When you want a new version**, give that file to whoever builds it (for an AI agent: attach
  it in the chat). It goes in the project at `android/app/blublub.keystore`; it is never put on
  GitHub (the repository is public, and the file is git-ignored).
- **If it's lost**, nothing breaks: uninstall the old app first, then install the new one. That
  only signs you out on that phone and resets what is kept on the phone itself (arcade best
  scores, the food roulette's own list). Everything you share stays.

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
goes up by one (2, 3, …) and `versionName` is what people see ("1.1"). Android won't install
a lower `versionCode` over a higher one.

```bash
npm run phone:apk
```

That rebuilds the app and makes the APK in one go: it ends with `Done: apk/BLUBLUB-<version>.apk`
and says whether it was signed with your key. It finds Android Studio's tools by itself.

**Or with Android Studio's menus:** `npm run phone:sync`, then `npm run phone:open`, wait until
the loading bar at the bottom is finished, then **Build → Generate App Bundles or APKs →
Generate APKs**. The file is `android/app/build/outputs/apk/debug/app-debug.apk`.

**With the phone plugged in** (USB debugging on in the phone's Developer options), this builds,
installs and starts it in one go:

```bash
npm run phone:run
```

### In a cloud session (AI agents)

The `blublub` cloud environment allows `dl.google.com` (Google's Android downloads) and has a
setup script that installs the project's packages (added 26 Nov 2026; it runs when a fresh
session starts). Then:

```bash
bash scripts/phone/install-android-sdk.sh          # Android SDK into ~/android-sdk (2 minutes)
ANDROID_HOME=~/android-sdk npm run phone:apk -- --max-workers=1
ANDROID_HOME=~/android-sdk bash scripts/phone/check-apk.sh apk/BLUBLUB-<version>.apk
```

`--max-workers=1` makes Gradle download one file at a time: Maven Central answers "429 Too Many
Requests" to many parallel downloads from cloud machines. If it still says 429 for a file, run
the same command again: everything already downloaded is kept. Ask the owner for
`blublub.keystore` first (put it in `android/app/`), or the APK won't install over theirs.
`check-apk.sh` must end with `APK CHECK PASSED` before the APK is handed out.

## Good to know

- **The app's identity is `com.blublub.app`** (in `capacitor.config.ts`). Never change it:
  Android would treat it as a different app. If you already have a BLUBLUB app made some other
  way, this one installs next to it as a second app.
- **It needs the internet**, like the web app: your data lives in the same place.
- **Our Room pictures come from the live web app.** Furniture, backgrounds and some feeling
  icons are stored by Lovable, so the phone app fetches them from
  `https://blublub-together-always.lovable.app`. Keep the web app published. If it ever moves
  to another address, change `WEB_APP_ORIGIN` in `vite.config.spa.ts`.
- **Permissions it asks for**: location (location sharing and the map) and microphone (voice
  notes). Both are asked the first time you use the feature and the app works without them.

## What is different from the web app

- **Member access** (the owner's page for premium and 18+ switches) only works in the web app.
  In the phone app it says so.
- **System notifications do not appear.** Android's in-app browser has no web notifications,
  so reminders and "new message" banners only show while the app is open. Fixing that needs a
  native notifications plugin — not done.
- It is a **debug** build: fine for the two of you. Publishing on Google Play needs a release
  build and a developer account — not set up.

## Changing the icon

The icon and the start-up screen are drawn from the app's own pixel cat by
`scripts/phone/make-android-art.py` (the command to run is at the top of that file; it needs
Python with Pillow). To use another mascot or colour, edit the command or the two colours at
the top of the script and run it again, then make a new APK.

## For developers and AI agents

| Piece | File |
| --- | --- |
| Capacitor settings (app id, name, web folder) | `capacitor.config.ts` |
| Android project (commit it; build outputs and the copied web files are git-ignored) | `android/` |
| Permissions | `android/app/src/main/AndroidManifest.xml` |
| Version number, signing with the owner's key (only if the key file is present) | `android/app/build.gradle` |
| Phone build config: server stand-ins, hosted-picture addresses | `vite.config.spa.ts`, `src/spa/` |
| Phone entry point | `src/main.spa.tsx`, `spa/index.html` |
| Commands | `phone:sync`, `phone:open`, `phone:run`, `phone:apk` in `package.json` |
| APK build (finds the SDK and Java, runs Gradle, copies the APK to `apk/`) | `scripts/phone/build-apk.mjs` |
| Android SDK without Android Studio | `scripts/phone/install-android-sdk.sh` |
| Check an APK before handing it out | `scripts/phone/check-apk.sh` |
| Check that the built app runs | `scripts/visual/spa-smoke.mjs` (see TESTING_GUIDE) |

Capacitor 8 needs Node 22+, JDK 21 and Android SDK 36 (Android Studio provides the last two).
The three `@capacitor/*` packages must always be the same version. Never commit
`*.keystore` / `*.jks` files (they are git-ignored in `android/.gitignore`).

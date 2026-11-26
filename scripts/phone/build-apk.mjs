// Builds the installable Android app (APK) and puts it in apk/BLUBLUB-<version>.apk.
// Run it with `npm run phone:apk`, which first copies the latest app into the Android project.
// Needs the Android SDK and Java 21. Android Studio provides both; on a server, run
// scripts/phone/install-android-sdk.sh first. See PHONE_APP.md.
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "../..");
const android = path.join(root, "android");
const home = homedir();
const windows = process.platform === "win32";

function fail(message) {
  console.error(`\n${message}\n`);
  process.exit(1);
}

// —— Android SDK: wherever Gradle is already told to look, else the usual install places ——
const localProperties = path.join(android, "local.properties");
const sdkInFile = existsSync(localProperties)
  ? /^sdk\.dir=(.*)$/m.exec(readFileSync(localProperties, "utf8"))?.[1]?.replace(/\\(.)/g, "$1")
  : undefined;
const sdk = [
  sdkInFile,
  process.env.ANDROID_HOME,
  process.env.ANDROID_SDK_ROOT,
  path.join(home, "Library/Android/sdk"), // macOS, Android Studio
  process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, "Android/Sdk"), // Windows
  path.join(home, "Android/Sdk"), // Linux, Android Studio
  path.join(home, "android-sdk"), // scripts/phone/install-android-sdk.sh
].find((dir) => dir && existsSync(path.join(dir, "platforms")));
if (!sdk) {
  fail(
    "Couldn't find the Android SDK. Install Android Studio and open the project once\n" +
      "(npm run phone:open), or set ANDROID_HOME. See PHONE_APP.md.",
  );
}
if (!sdkInFile) {
  // local.properties is git-ignored; this is how Gradle finds the SDK.
  writeFileSync(localProperties, `sdk.dir=${sdk.replace(/\\/g, "\\\\").replace(/:/g, "\\:")}\n`);
}

// —— Java 21: one set up on purpose (JAVA_HOME), else Android Studio's own, else `java` ——
const env = { ...process.env };
if (!env.JAVA_HOME) {
  const studioJava = [
    "/Applications/Android Studio.app/Contents/jbr/Contents/Home",
    "C:\\Program Files\\Android\\Android Studio\\jbr",
    "/opt/android-studio/jbr",
    path.join(home, "android-studio/jbr"),
  ].find((dir) => existsSync(dir));
  if (studioJava) env.JAVA_HOME = studioJava;
  else if (spawnSync(windows ? "where" : "which", ["java"]).status !== 0) {
    fail("Couldn't find Java. Install Android Studio (it includes Java), or set JAVA_HOME.");
  }
}

// —— Build ——
const run = windows
  ? spawnSync("gradlew.bat", ["assembleDebug"], {
      cwd: android,
      env,
      stdio: "inherit",
      shell: true,
    })
  : spawnSync("sh", ["gradlew", "assembleDebug"], { cwd: android, env, stdio: "inherit" });
if (run.status !== 0) fail("The Android build failed — the messages above say why.");

const version =
  /versionName\s+"([^"]+)"/.exec(
    readFileSync(path.join(android, "app/build.gradle"), "utf8"),
  )?.[1] ?? "dev";
mkdirSync(path.join(root, "apk"), { recursive: true });
const out = path.join(root, "apk", `BLUBLUB-${version}.apk`);
copyFileSync(path.join(android, "app/build/outputs/apk/debug/app-debug.apk"), out);

const ownerKey = existsSync(path.join(android, "app/blublub.keystore"));
console.log(`\nDone: ${path.relative(root, out)}`);
console.log(
  ownerKey
    ? "Signed with the owner's key: it installs as an update over earlier versions.\n"
    : "Signed with this computer's own key (no blublub.keystore found). It will NOT install\n" +
        "over a version signed with the owner's key: uninstall that one first. See PHONE_APP.md.\n",
);

#!/usr/bin/env bash
# Checks the home-screen widgets without a phone: lays out every widget in every app style the
# way a launcher does and saves pictures you can look at, and tests the Android side (reading what the app sends, tap areas,
# opening the right screen). Uses Robolectric, which runs Android's real drawing code on a computer.
#
#   ANDROID_HOME=~/android-sdk bash scripts/phone/widget-tests/run.sh
#
# Pictures land in android/app/build/widget-previews/ (preview-*.png are the widget-picker
# pictures; copy them to android/app/src/main/res/drawable-nodpi/widget_preview_*.png if the
# widgets' look changes). Nothing here goes into the app: the test setup is added for the run
# and taken out again afterwards, so the app's build stays as it is.
#
# Needs: the Android SDK, Java 21, bun, and internet the first time (Robolectric and its copy of
# Android, ~200 MB, are kept in .phone-cache/robolectric/ for later runs).
set -euo pipefail
cd "$(dirname "$0")/../../.."
ROOT="$PWD"
HERE="$ROOT/scripts/phone/widget-tests"
TEST_DIR="$ROOT/android/app/src/test/java/com/blublub/app/widgets"
RES_DIR="$ROOT/android/app/src/test/resources"
GRADLE_FILE="$ROOT/android/app/build.gradle"
CACHE="$ROOT/.phone-cache/robolectric"
ANDROID_ALL="android-all-instrumented-15-robolectric-13954326-i7"
ANDROID_ALL_SHA1="d684f4e55d30465793a4a9e783f50266097b84df"
# Google's copy of Maven Central: Maven Central itself often answers "too many requests".
MIRROR="https://maven-central.storage-download.googleapis.com/maven2"

cp "$GRADLE_FILE" "$GRADLE_FILE.widget-tests-backup"
cleanup() {
  mv "$GRADLE_FILE.widget-tests-backup" "$GRADLE_FILE"
  rm -rf "$TEST_DIR" "$RES_DIR"
}
trap cleanup EXIT

mkdir -p "$CACHE"
if [ ! -f "$CACHE/$ANDROID_ALL.jar" ]; then
  echo "Downloading Robolectric's copy of Android (once, ~200 MB)…"
  curl -sSfL -o "$CACHE/$ANDROID_ALL.jar.part" \
    "$MIRROR/org/robolectric/android-all-instrumented/${ANDROID_ALL#android-all-instrumented-}/$ANDROID_ALL.jar"
  echo "$ANDROID_ALL_SHA1  $CACHE/$ANDROID_ALL.jar.part" | sha1sum -c --quiet
  mv "$CACHE/$ANDROID_ALL.jar.part" "$CACHE/$ANDROID_ALL.jar"
fi

mkdir -p "$TEST_DIR" "$RES_DIR"
cp "$HERE"/*.java "$TEST_DIR/"
bun "$HERE/sample-widget-data.ts" > "$RES_DIR/widget.json"
cp "$HERE/feeling-sample.b64" "$RES_DIR/feeling.b64"

cat >> "$GRADLE_FILE" <<EOF

// Added by scripts/phone/widget-tests/run.sh for this run only.
android { testOptions { unitTests { includeAndroidResources = true; all { systemProperty 'robolectric.offline', 'true'; systemProperty 'robolectric.dependency.dir', '$CACHE'; maxHeapSize = '2g' } } } }
dependencies { testImplementation "org.robolectric:robolectric:4.16" }
EOF

INIT="$(mktemp)"
cat > "$INIT" <<EOF
allprojects { repositories { maven { url "$MIRROR/" } } }
EOF

cd android
sh gradlew --init-script "$INIT" :app:testDebugUnitTest \
  --tests 'com.blublub.app.widgets.*' --max-workers=1 --console=plain "$@"
rm -f "$INIT"
echo
echo "Widget pictures: android/app/build/widget-previews/"
echo "Test report:     android/app/build/reports/tests/testDebugUnitTest/index.html"

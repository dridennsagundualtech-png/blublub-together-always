#!/usr/bin/env bash
# Checks a built APK before it is handed out: what Android will read from it (name, version,
# permissions), who signed it, and that the app inside is exactly the tested phone build.
#
#   ANDROID_HOME=~/android-sdk bash scripts/phone/check-apk.sh apk/BLUBLUB-1.1.apk
#
# Run it right after `npm run phone:apk` (it compares the APK with dist/, which that rebuilds).
set -uo pipefail

APK="${1:?usage: check-apk.sh path/to/app.apk}"
SDK="${ANDROID_HOME:-$HOME/android-sdk}"
BT="$(ls -d "$SDK"/build-tools/* 2>/dev/null | sort -V | tail -1)"
[ -x "$BT/aapt2" ] || { echo "No Android build-tools in $SDK (set ANDROID_HOME)"; exit 1; }
cd "$(dirname "$0")/../.."
problems=0
note() { echo "PROBLEM: $*"; problems=$((problems + 1)); }

echo "== File"
ls -l "$APK" | awk '{printf "%.1f MB  %s\n", $5 / 1048576, $9}'
sha256sum "$APK" | cut -c1-64

echo "== What Android reads from it"
badging="$("$BT/aapt2" dump badging "$APK")"
echo "$badging" | grep -E "^package:|^(min)?[sS]dkVersion|^targetSdkVersion|^application-label:|^launchable-activity|^uses-permission" | cut -c1-150
grep -q "^package: name='com.blublub.app'" <<< "$badging" || note "package name is not com.blublub.app"
grep -q "^launchable-activity" <<< "$badging" || note "no launcher entry"

echo "== Signature"
certs="$("$BT/apksigner" verify --verbose --print-certs "$APK" 2>&1)"
echo "$certs" | grep -E "^Verifies|Verified using v2|certificate DN|certificate SHA-256" | cut -c1-120
grep -q "^Verifies" <<< "$certs" || note "signature does not verify"
if [ -f android/app/blublub.keystore ]; then
  owner="$(keytool -list -v -keystore android/app/blublub.keystore -storepass android -alias blublub 2>/dev/null | grep -m1 'SHA256:' | sed 's/.*SHA256: //; s/://g' | tr 'A-F' 'a-f')"
  signer="$(echo "$certs" | grep -m1 'certificate SHA-256' | awk '{print $NF}')"
  if [ "$owner" = "$signer" ]; then echo "signed with the owner's key (blublub.keystore)"; else note "NOT signed with blublub.keystore"; fi
else
  echo "(no android/app/blublub.keystore here, so the signer can't be compared with the owner's key)"
fi

echo "== The app inside"
X="$(mktemp -d)"
unzip -q "$APK" -d "$X"
if [ -d dist ]; then
  diffs="$(diff -rq dist "$X/assets/public" | grep -vi cordova)"
  if [ -z "$diffs" ]; then echo "assets/public is identical to dist/ ($(find dist -type f | wc -l) files)"; else note "assets differ from dist/"; echo "$diffs" | head -5; fi
fi
echo "capacitor.config.json: $(tr -d '\n ' < "$X/assets/capacitor.config.json")"
# Works offline: every picture the app's code points at is inside the APK (see PHONE_APP.md).
missing=0
for pic in $(grep -rhoE '/__l5e/assets-v1/[0-9a-f-]{36}/[A-Za-z0-9._-]+' "$X/assets/public" --include='*.js' --include='*.css' | sort -u); do
  [ -f "$X/assets/public$pic" ] || missing=$((missing + 1))
done
pictures="$(find "$X/assets/public/__l5e" -type f 2>/dev/null | wc -l)"
if [ "$missing" -eq 0 ] && [ "$pictures" -gt 0 ]; then echo "all $pictures app pictures are inside (no internet needed)"; else note "$missing pictures the app uses are missing (run npm run phone:sync)"; fi
online="$(grep -rlE 'fonts\.googleapis\.com|fonts\.gstatic\.com|unpkg\.com' "$X/assets/public" | wc -l)"
[ "$online" -eq 0 ] || note "$online files still load fonts or code from the internet"
leaked="$(grep -rlE 'SERVICE_ROLE|service_role|supabaseAdmin|createServerFn' "$X/assets/public" | wc -l)"
[ "$leaked" -eq 0 ] || note "server-only code found in the app ($leaked files)"
licences="$(ls "$X/assets/licenses" 2>/dev/null | wc -l)"
[ "$licences" -ge 10 ] || note "font licences missing from assets/licenses ($licences found)"
rm -rf "$X"

echo "== Widgets and notifications"
manifest="$("$BT/aapt2" dump xmltree --file AndroidManifest.xml "$APK")"
widgets="$(echo "$manifest" | grep -c 'android.appwidget.provider')"
echo "home-screen widgets: $widgets"
[ "$widgets" -eq 3 ] || note "expected 3 home-screen widgets, found $widgets"
grep -q 'SCHEDULE_EXACT_ALARM' <<< "$manifest" && note "asks for exact alarms (should be removed)"
resources="$("$BT/aapt2" dump resources "$APK")"
pictures="$(echo "$resources" | grep -cE 'resource 0x[0-9a-f]+ drawable/notif_(classic|pixel|jelly|glass|scrapbook|cyberpunk|steampunk|nature)_(message|question|special|reminder|cheer)$')"
echo "notification pictures: $pictures (8 styles x 5 kinds)"
[ "$pictures" -eq 40 ] || note "expected 40 notification pictures, found $pictures"
for r in drawable/ic_stat_blublub raw/blublub_chirp font/pixelify_sans_bold font/orbitron_bold layout/widget_question; do
  grep -qE "resource 0x[0-9a-f]+ $r\$" <<< "$resources" || note "missing resource $r"
done

echo
if [ "$problems" -eq 0 ]; then echo "APK CHECK PASSED"; else echo "APK CHECK FOUND $problems PROBLEM(S)"; exit 1; fi

#!/usr/bin/env bash
# Checks a built APK before it is handed out: what Android will read from it (name, version,
# permissions), who signed it, and that the app inside is exactly the tested phone build.
#
#   ANDROID_HOME=~/android-sdk bash scripts/phone/check-apk.sh apk/BLUBLUB-1.0.apk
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
echo "$badging" | grep -q "^package: name='com.blublub.app'" || note "package name is not com.blublub.app"
echo "$badging" | grep -q "^launchable-activity" || note "no launcher entry"

echo "== Signature"
certs="$("$BT/apksigner" verify --verbose --print-certs "$APK" 2>&1)"
echo "$certs" | grep -E "^Verifies|Verified using v2|certificate DN|certificate SHA-256" | cut -c1-120
echo "$certs" | grep -q "^Verifies" || note "signature does not verify"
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
relative="$(grep -rho '"/__l5e/assets-v1/' "$X/assets/public" | wc -l)"
[ "$relative" -eq 0 ] || note "$relative picture addresses still point at the phone itself, not the web app"
leaked="$(grep -rlE 'SERVICE_ROLE|service_role|supabaseAdmin|createServerFn' "$X/assets/public" | wc -l)"
[ "$leaked" -eq 0 ] || note "server-only code found in the app ($leaked files)"
rm -rf "$X"

echo
if [ "$problems" -eq 0 ]; then echo "APK CHECK PASSED"; else echo "APK CHECK FOUND $problems PROBLEM(S)"; exit 1; fi

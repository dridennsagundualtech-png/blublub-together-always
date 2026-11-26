#!/usr/bin/env bash
# Installs the parts of Google's Android SDK needed to build the APK without Android Studio
# (for build servers and AI agents' cloud workspaces). With Android Studio you don't need this.
#
#   bash scripts/phone/install-android-sdk.sh                  # installs into ~/android-sdk
#   ANDROID_HOME=/somewhere/else bash scripts/phone/install-android-sdk.sh
#
# Then build the APK with:   ANDROID_HOME=~/android-sdk npm run phone:apk
# Needs Java 21, unzip, and network access to dl.google.com. Safe to run again.
# It accepts Google's Android SDK licences, which installing these packages requires.
set -euo pipefail

ANDROID_HOME="${ANDROID_HOME:-$HOME/android-sdk}"
# Google's command-line tools 23.0, as listed in
# https://dl.google.com/android/repository/repository2-3.xml (file name and SHA-1 from there).
TOOLS_ZIP="commandlinetools-linux-16111833_latest.zip"
TOOLS_SHA1="e025545c62a8e64c7559119566a569fb1dec5f60"
PACKAGES=("platforms;android-36" "build-tools;36.0.0")

sdkmanager="$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager"
if [ ! -x "$sdkmanager" ]; then
  work="$(mktemp -d)"
  curl -fsSL -o "$work/tools.zip" "https://dl.google.com/android/repository/$TOOLS_ZIP"
  echo "$TOOLS_SHA1  $work/tools.zip" | sha1sum -c -
  unzip -q "$work/tools.zip" -d "$work"
  mkdir -p "$ANDROID_HOME/cmdline-tools"
  rm -rf "$ANDROID_HOME/cmdline-tools/latest"
  mv "$work/cmdline-tools" "$ANDROID_HOME/cmdline-tools/latest"
  rm -rf "$work"
fi

(yes || true) | "$sdkmanager" --sdk_root="$ANDROID_HOME" --licenses > /dev/null
"$sdkmanager" --sdk_root="$ANDROID_HOME" "${PACKAGES[@]}"
echo "Android SDK ready in $ANDROID_HOME"

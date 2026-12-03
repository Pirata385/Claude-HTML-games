#!/usr/bin/env bash
# Builds wildmire.apk without Gradle. Needs JDK 17+ and an Android SDK (platform 34 + build-tools 35.0.0).
# Usage: ANDROID_HOME=/path/to/sdk ./build.sh [out-dir]
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"; game="$here/.."
out="${1:-$here/build}"; BT="$ANDROID_HOME/build-tools/35.0.0"; JAR="$ANDROID_HOME/platforms/android-34/android.jar"
rm -rf "$out"; mkdir -p "$out/classes" "$out/assets/www" "$out/gen"
cp -r "$game/index.html" "$game/js" "$game/audio" "$out/assets/www/"
"$BT/aapt2" compile --dir "$here/res" -o "$out/res.zip"
"$BT/aapt2" link -o "$out/base.apk" -I "$JAR" --manifest "$here/AndroidManifest.xml" -R "$out/res.zip" -A "$out/assets" \
  --java "$out/gen" --min-sdk-version 24 --target-sdk-version 34
javac -nowarn -g:none --release 8 -classpath "$JAR" -d "$out/classes" $(find "$here/src" "$out/gen" -name '*.java') 2>&1 | grep -v 'warning\|^Picked' || true
"$BT/d8" --release --min-api 24 --lib "$JAR" --output "$out" $(find "$out/classes" -name '*.class')
cp "$out/base.apk" "$out/unsigned.apk"; (cd "$out" && zip -q -j unsigned.apk classes.dex)
"$BT/zipalign" -f -p 4 "$out/unsigned.apk" "$out/aligned.apk"
ks="$out/debug.keystore"
keytool -genkeypair -keystore "$ks" -storepass android -keypass android -alias key -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Wildmire" 2>/dev/null
"$BT/apksigner" sign --ks "$ks" --ks-pass pass:android --out "$out/wildmire.apk" "$out/aligned.apk"
"$BT/apksigner" verify "$out/wildmire.apk" && echo "OK: $out/wildmire.apk"

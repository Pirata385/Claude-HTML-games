#!/usr/bin/env bash
# Builds android/build/my-boxed-universe.apk from the built game in dist/ (run `npm run build` first after changing src/).
# Needs a JDK, zip, and two parts of the Android SDK:
#   BUILD_TOOLS=<dir of build-tools 35> PLATFORM_JAR=<platform 35 android.jar> android/build.sh
# KEYSTORE / KEYSTORE_PASS choose the signing key. Updates install over the old app only with the same key.
set -euo pipefail
cd "$(dirname "$0")"
: "${BUILD_TOOLS:?set BUILD_TOOLS}" "${PLATFORM_JAR:?set PLATFORM_JAR}"
KEYSTORE=${KEYSTORE:-release.keystore} KEYSTORE_PASS=${KEYSTORE_PASS:-boxeduniverse}
version=$(sed -n 's/.*"version": *"\([^"]*\)".*/\1/p' ../package.json)
IFS=. read -r major minor patch <<<"$version"
# The last digits count app builds of the same game version: raise APP_BUILD when releasing one again.
APP_BUILD=2
code=$(((major * 10000 + minor * 100 + patch) * 10 + APP_BUILD))

rm -rf build && mkdir -p build/assets/dist build/classes build/dex
cp ../dist/game.js ../dist/game.css build/assets/dist/
cp shell/shell.js shell/shell.css build/assets/
cp -r ../licenses build/assets/
sed -e 's#<link rel="stylesheet" href="dist/game.css">#&\n<link rel="stylesheet" href="shell.css">#' \
    -e 's#<script src="dist/game.js"></script>#<script src="shell.js"></script>\n&#' ../index.html > build/assets/index.html
grep -q 'shell.js' build/assets/index.html && grep -q 'shell.css' build/assets/index.html

"$BUILD_TOOLS/aapt2" compile --dir res -o build/res.zip
"$BUILD_TOOLS/aapt2" link -o build/unaligned.apk -I "$PLATFORM_JAR" --manifest AndroidManifest.xml -A build/assets \
    --min-sdk-version 24 --target-sdk-version 35 --version-code "$code" --version-name "$version" build/res.zip
javac -nowarn --release 8 -classpath "$PLATFORM_JAR" -d build/classes $(find src -name '*.java')
"$BUILD_TOOLS/d8" --release --min-api 24 --lib "$PLATFORM_JAR" --output build/dex $(find build/classes -name '*.class')
(cd build/dex && zip -q ../unaligned.apk classes.dex)
"$BUILD_TOOLS/zipalign" -f -p 4 build/unaligned.apk build/aligned.apk
[ -f "$KEYSTORE" ] || keytool -genkeypair -keystore "$KEYSTORE" -storepass "$KEYSTORE_PASS" -keypass "$KEYSTORE_PASS" \
    -alias game -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=My Boxed Universe"
"$BUILD_TOOLS/apksigner" sign --ks "$KEYSTORE" --ks-pass "pass:$KEYSTORE_PASS" --out build/my-boxed-universe.apk build/aligned.apk
"$BUILD_TOOLS/apksigner" verify build/my-boxed-universe.apk
echo "build/my-boxed-universe.apk (version $version)"

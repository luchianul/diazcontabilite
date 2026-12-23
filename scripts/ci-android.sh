#!/usr/bin/env bash
# Builds the Android apk in GitHub Actions. Lives outside the workflow file so it
# can be changed with a normal push. Errors are printed as GitHub annotations.
set -uo pipefail

LOG=/tmp/ci-step.log
step() {
  local name="$1"; shift
  echo "== $name"
  if ! "$@" > "$LOG" 2>&1; then
    cat "$LOG"
    local msg
    msg=$(grep -E "What went wrong|error|Error|ERROR|FAILED|Exception|> " "$LOG" | grep -v "^\s*at " | head -20 | tr '\n' ' ' | cut -c1-1500)
    [ -z "$msg" ] && msg=$(tail -15 "$LOG" | tr '\n' ' ' | cut -c1-1500)
    echo "::error title=$name::$msg"
    exit 1
  fi
  tail -3 "$LOG"
}

# --- Android SDK: use the runner's one, or install command-line tools ---
SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-/usr/local/lib/android/sdk}}"
SM=$(ls "$SDK"/cmdline-tools/*/bin/sdkmanager 2>/dev/null | sort | tail -1 || true)
if [ -z "$SM" ] || [ ! -w "$SDK" ]; then
  SDK="$HOME/android-sdk"
  install_tools() {
    mkdir -p "$SDK/cmdline-tools" &&
    curl -fsSL -o /tmp/clt.zip https://dl.google.com/android/repository/commandlinetools-linux-13114758_latest.zip &&
    unzip -q /tmp/clt.zip -d "$SDK/cmdline-tools" && mv "$SDK/cmdline-tools/cmdline-tools" "$SDK/cmdline-tools/latest"
  }
  step "Install Android command-line tools" install_tools
  SM="$SDK/cmdline-tools/latest/bin/sdkmanager"
fi
export ANDROID_HOME="$SDK" ANDROID_SDK_ROOT="$SDK"
echo "::notice title=Android SDK::$SDK"
(yes | "$SM" --licenses > /dev/null 2>&1) || true

# --- fixed signing key, so a new APK installs over the old one ---
# (Gradle ignored ~/.android/debug.keystore on the runner and made a new key every build,
#  so the key is now given to Gradle explicitly and the APK is checked after the build)
if [ -n "${ANDROID_DEBUG_KEYSTORE:-}" ]; then
  export AC_KEYSTORE="$PWD/ac-signing.keystore"
  echo "$ANDROID_DEBUG_KEYSTORE" | base64 -d > "$AC_KEYSTORE"
  AC_ALIAS=$(keytool -list -keystore "$AC_KEYSTORE" -storepass android 2>/dev/null | grep -iE "PrivateKeyEntry" | head -1 | cut -d, -f1)
  if [ -z "$AC_ALIAS" ]; then echo "::error title=Signing::the key in ANDROID_DEBUG_KEYSTORE can't be opened with the debug password"; exit 1; fi
  export AC_ALIAS
  AC_CERT=$(keytool -list -v -keystore "$AC_KEYSTORE" -storepass android -alias "$AC_ALIAS" | grep -m1 "SHA256:" | sed 's/.*SHA256: *//' | tr -d ':' | tr 'A-F' 'a-f')
  export AC_CERT
  echo "::notice title=Signing::fixed key '$AC_ALIAS', certificate ${AC_CERT:0:16}…"
else
  echo "::warning title=Signing::Secret ANDROID_DEBUG_KEYSTORE missing - this APK will not install over a previous one"
fi

# --- test the Samba code against a real Samba server on this runner ---
smb_test() {
  set -e
  sudo rm -f /etc/apt/sources.list.d/microsoft*; sudo apt-get update -qq > /dev/null 2>&1 || true
  sudo apt-get install -y -qq samba > /dev/null
  sudo mkdir -p /srv/acshare && sudo chmod 777 /srv/acshare
  printf '[acshare]\n path = /srv/acshare\n read only = no\n guest ok = no\n' | sudo tee -a /etc/samba/smb.conf > /dev/null
  sudo useradd -M actest 2>/dev/null || true
  printf 'pw123\npw123\n' | sudo smbpasswd -a -s actest
  sudo systemctl restart smbd 2>/dev/null || sudo service smbd restart
  mkdir -p /tmp/nas && cd /tmp/nas
  for u in eu/agno3/jcifs/jcifs-ng/2.1.10/jcifs-ng-2.1.10.jar org/bouncycastle/bcprov-jdk15on/1.70/bcprov-jdk15on-1.70.jar org/slf4j/slf4j-api/1.7.30/slf4j-api-1.7.30.jar; do curl -fsSLO --retry 5 --retry-delay 15 --retry-all-errors "https://repo1.maven.org/maven2/$u"; done
  mkdir -p src/be/diazcomptabilite/app && cp "$REPO_DIR/native/android/NasCore.java" src/be/diazcomptabilite/app/ && cp "$REPO_DIR/native/android/test/NasTest.java" src/ && ls -R src
  javac -d out -cp "*" src/be/diazcomptabilite/app/NasCore.java src/NasTest.java
  java -cp "out:*" NasTest 127.0.0.1 acshare actest pw123
}
export REPO_DIR="$PWD"
bash -c "$(declare -f smb_test); smb_test" || echo "::warning title=Samba test::could not run (download or server problem) - build continues"

# --- web app + Capacitor project ---
step "npm ci" npm ci
step "Tests" npm test
step "Copy offline files" npm run vendor
step "Create Android project" npx cap add android
step "Sync Android project" npx cap sync android

COMPILE=$(grep -oE "compileSdkVersion *= *[0-9.]+" android/variables.gradle | grep -oE "[0-9.]+$" || echo 37)
PKG=$("$SM" --list 2>/dev/null | grep -oE "platforms;android-${COMPILE}(\.[0-9]+)?" | head -1 || true)
echo "::notice title=Android platform::compileSdk $COMPILE, package ${PKG:-not listed (Gradle will download it)}"
if [ -n "$PKG" ]; then step "Install $PKG" "$SM" "$PKG" "platform-tools"; fi

# Wi-Fi sync talks to the PC over plain http on the home network:
#  - allow cleartext traffic, and
#  - stay on target SDK 36 so Android 17 keeps allowing local-network access without a runtime prompt
sed -i 's/<application\([ >]\|$\)/<application android:usesCleartextTraffic="true"\1/' android/app/src/main/AndroidManifest.xml
sed -i -E 's/targetSdkVersion *= *[0-9]+/targetSdkVersion = 36/' android/variables.gradle
grep -q usesCleartextTraffic android/app/src/main/AndroidManifest.xml || { echo "::error title=Manifest::cleartext flag not set"; exit 1; }
# Google's document scanner (ML Kit) needs Android 8 or newer
sed -i -E 's/minSdkVersion *= *[0-9]+/minSdkVersion = 26/' android/variables.gradle
echo "::notice title=Android target::$(grep -E 'targetSdkVersion' android/variables.gradle | tr -s ' ')"

# native code of our own: Samba (SMB) access to the network drive
JAVA_DIR=$(dirname "$(find android/app/src/main/java -name MainActivity.java | head -1)")
cp native/android/NasCore.java native/android/NasPlugin.java native/android/MainActivity.java "$JAVA_DIR/"
cat >> android/app/build.gradle <<'GRADLE'

// Diaz Comptabilité: Samba client for the network drive
android {
    packaging {
        resources {
            excludes += ['META-INF/versions/9/OSGI-INF/MANIFEST.MF', 'META-INF/DEPENDENCIES', 'META-INF/INDEX.LIST', 'META-INF/*.kotlin_module']
        }
    }
}
dependencies {
    implementation('eu.agno3.jcifs:jcifs-ng:2.1.10') { exclude group: 'org.bouncycastle' }
    implementation 'org.bouncycastle:bcprov-jdk15on:1.70'
}
GRADLE
echo "::notice title=Native::NasPlugin added in $JAVA_DIR"
if [ -n "${AC_KEYSTORE:-}" ]; then cat >> android/app/build.gradle <<'GRADLE'

// Diaz Comptabilité: always sign with the app's own fixed key, so a new APK installs over the old one
android {
    signingConfigs {
        debug {
            storeFile file(System.getenv("AC_KEYSTORE"))
            storePassword "android"
            keyAlias System.getenv("AC_ALIAS")
            keyPassword "android"
        }
    }
    buildTypes { debug { signingConfig signingConfigs.debug } }
}
GRADLE
fi

pip install --quiet pillow > /dev/null 2>&1 || true
step "App icons" python3 scripts/icons.py --android

VERSION=$(node -p "require('./package.json').version")
NATIVE=$(node -p "require('./package.json').nativeLevel || 1")
# versionName ends in -n<level>: the app compares it with the web update's level
sed -i "s/versionCode [0-9]*/versionCode ${GITHUB_RUN_NUMBER:-1}/; s/versionName \"[^\"]*\"/versionName \"$VERSION-n$NATIVE\"/" android/app/build.gradle
chmod +x android/gradlew
step "Gradle build" bash -c "cd android && ./gradlew assembleDebug --no-daemon --stacktrace"

mkdir -p dist/release
cp android/app/build/outputs/apk/debug/app-debug.apk "dist/release/DiazComptabilite-$VERSION.apk"
if [ -n "${AC_CERT:-}" ]; then
  AS=$(ls -d "$SDK"/build-tools/*/ | sort -V | tail -1)apksigner
  GOT=$("$AS" verify --print-certs "dist/release/DiazComptabilite-$VERSION.apk" | grep -m1 "SHA-256 digest" | sed 's/.*digest: *//')
  if [ "$GOT" != "$AC_CERT" ]; then echo "::error title=Signing::APK certificate $GOT is not the app's key $AC_CERT"; exit 1; fi
  echo "::notice title=Signing::APK checked: signed with the app's fixed key"
fi
# live-update bundle: the whole web app, index.html at the root of the zip
step "Web update bundle" bash -c "cd www && zip -qr ../dist/release/diazcomptabilite-web-$VERSION-n$NATIVE.zip ."
ls -la dist/release

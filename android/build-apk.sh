#!/usr/bin/env bash
# Gera o APK do app Treino (WebView) sem Gradle.
#
# Uso:  android/build-apk.sh [versao]        ex.: android/build-apk.sh 1.2.0
#
# Ferramentas (no PATH ou via variáveis):
#   aapt2, zipalign, apksigner        (Android build-tools)
#   d8  ou  dx/dalvik-exchange        (compilador de dex)
#   javac, keytool                    (JDK 17+)
#   ANDROID_JAR=/caminho/android-34.jar  (padrão: $ANDROID_HOME/platforms/android-34/android.jar)
#
# Assinatura (mesma chave sempre, senão o Android não aceita atualizar o app):
#   KEYSTORE=android/keystore/treino.jks  KEYSTORE_PASS=...  KEY_ALIAS=treino  KEY_PASS=...
#   Se o keystore não existir, um novo é criado (guarde-o!).
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/.." && pwd)"
APP="$HERE/app"
OUT="$HERE/build"

VERSION_NAME="${1:-${VERSION_NAME:-1.0.0}}"
VERSION_NAME="${VERSION_NAME#v}"
IFS=. read -r MA MI PA _REST <<<"${VERSION_NAME%%-*}.0.0"
VERSION_CODE="${VERSION_CODE:-$(( ${MA:-1} * 10000 + ${MI:-0} * 100 + ${PA:-0} ))}"

ANDROID_JAR="${ANDROID_JAR:-${ANDROID_HOME:-/opt/android-sdk}/platforms/android-34/android.jar}"
KEYSTORE="${KEYSTORE:-$HERE/keystore/treino.jks}"
KEYSTORE_PASS="${KEYSTORE_PASS:-}"
KEY_ALIAS="${KEY_ALIAS:-treino}"
KEY_PASS="${KEY_PASS:-$KEYSTORE_PASS}"
MIN_SDK=26
TARGET_SDK=34

[ -f "$ANDROID_JAR" ] || { echo "android.jar não encontrado: $ANDROID_JAR (defina ANDROID_JAR)"; exit 1; }
for t in aapt2 zipalign apksigner javac; do command -v "$t" >/dev/null || { echo "Falta a ferramenta: $t"; exit 1; }; done

echo "==> Treino v$VERSION_NAME (code $VERSION_CODE)"
rm -rf "$OUT"
mkdir -p "$OUT"/{gen,classes,dex,assets/www}

# 1) app web -> assets/www
echo "==> Copiando app web"
cp "$ROOT/index.html" "$ROOT/icon.svg" "$ROOT/manifest.webmanifest" "$OUT/assets/www/"
cp -r "$ROOT/css" "$ROOT/js" "$ROOT/icons" "$OUT/assets/www/"

# 2) recursos + manifest
echo "==> Recursos (aapt2)"
aapt2 compile --dir "$APP/res" -o "$OUT/res.zip"
aapt2 link -o "$OUT/unsigned.apk" \
  -I "$ANDROID_JAR" \
  --manifest "$APP/AndroidManifest.xml" \
  --java "$OUT/gen" \
  -A "$OUT/assets" \
  --min-sdk-version "$MIN_SDK" --target-sdk-version "$TARGET_SDK" \
  --version-code "$VERSION_CODE" --version-name "$VERSION_NAME" \
  "$OUT/res.zip"

# 3) Java -> .class -> classes.dex
echo "==> Compilando Java"
find "$APP/java" "$OUT/gen" -name '*.java' > "$OUT/sources.txt"
javac -nowarn -Xlint:-options -source 8 -target 8 -encoding UTF-8 \
  -bootclasspath "$ANDROID_JAR" -classpath "$ANDROID_JAR" \
  -d "$OUT/classes" @"$OUT/sources.txt"

echo "==> Gerando dex"
if command -v d8 >/dev/null; then
  d8 --release --min-api "$MIN_SDK" --lib "$ANDROID_JAR" --output "$OUT/dex" $(find "$OUT/classes" -name '*.class')
else
  DX="$(command -v dx || command -v dalvik-exchange)"
  "$DX" --dex --min-sdk-version="$MIN_SDK" --output="$OUT/dex/classes.dex" "$OUT/classes"
fi
if command -v zip >/dev/null; then
  (cd "$OUT/dex" && zip -q -u "$OUT/unsigned.apk" classes.dex)
else
  (cd "$OUT/dex" && aapt add "$OUT/unsigned.apk" classes.dex >/dev/null)
fi

# 4) alinhar + assinar
echo "==> Alinhando e assinando"
zipalign -f -p 4 "$OUT/unsigned.apk" "$OUT/aligned.apk"

if [ ! -f "$KEYSTORE" ]; then
  [ -n "$KEYSTORE_PASS" ] || KEYSTORE_PASS="$(head -c 18 /dev/urandom | base64 | tr -dc 'A-Za-z0-9' | head -c 20)"
  KEY_PASS="$KEYSTORE_PASS"
  mkdir -p "$(dirname "$KEYSTORE")"
  keytool -genkeypair -keystore "$KEYSTORE" -storepass "$KEYSTORE_PASS" -keypass "$KEY_PASS" \
    -alias "$KEY_ALIAS" -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Treino, O=Treino, C=BR" >/dev/null 2>&1
  printf 'KEYSTORE_PASS=%s\nKEY_ALIAS=%s\nKEY_PASS=%s\n' "$KEYSTORE_PASS" "$KEY_ALIAS" "$KEY_PASS" > "$(dirname "$KEYSTORE")/keystore.properties"
  echo "   Novo keystore criado em $KEYSTORE (senha em keystore.properties). GUARDE ESSES ARQUIVOS."
fi
if [ -z "$KEYSTORE_PASS" ] && [ -f "$(dirname "$KEYSTORE")/keystore.properties" ]; then
  # shellcheck disable=SC1091
  . "$(dirname "$KEYSTORE")/keystore.properties"
fi
[ -n "$KEY_PASS" ] || KEY_PASS="$KEYSTORE_PASS"

export KS_PASS="$KEYSTORE_PASS" K_PASS="$KEY_PASS"
APK="$OUT/Treino-v$VERSION_NAME.apk"
apksigner sign --ks "$KEYSTORE" --ks-pass env:KS_PASS --ks-key-alias "$KEY_ALIAS" --key-pass env:K_PASS \
  --min-sdk-version "$MIN_SDK" --out "$APK" "$OUT/aligned.apk"
apksigner verify "$APK"
rm -f "$OUT/unsigned.apk" "$OUT/aligned.apk" "$APK.idsig"

echo "==> Pronto: $APK ($(du -h "$APK" | cut -f1))"

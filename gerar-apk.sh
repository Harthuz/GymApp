#!/usr/bin/env bash
# Gera o APK assinado com um comando só: acha o Android SDK e o JDK e chama android/build-apk.sh.
#
# Uso:  ./gerar-apk.sh [versao]        ex.: ./gerar-apk.sh 1.2.0
#
# Sem versão: usa a última do CHANGELOG, ou a próxima (1.1.0 -> 1.2.0) se houver itens em "Não lançado".
# Para forçar os caminhos: ANDROID_HOME=... JAVA_HOME=... ./gerar-apk.sh
set -euo pipefail

ROOT="$(cd "$(dirname "$0")" && pwd)"
erro() { echo "ERRO: $*" >&2; exit 1; }

# versão
VERSAO="${1:-}"
VERSAO="${VERSAO#v}"
if [ -z "$VERSAO" ]; then
  VERSAO="$(sed -nE 's/^## \[([0-9]+\.[0-9]+\.[0-9]+)\].*/\1/p' "$ROOT/CHANGELOG.md" | sed -n 1p)"
  [ -n "$VERSAO" ] || erro "nenhuma versão no CHANGELOG.md. Informe uma: ./gerar-apk.sh 1.2.0"
  if awk '/^## \[Não lançado\]/{f=1; next} /^## /{f=0} f && /^- /{n=1} END{exit !n}' "$ROOT/CHANGELOG.md"; then
    IFS=. read -r MA MI _ <<<"$VERSAO"
    VERSAO="$MA.$((MI + 1)).0"
  fi
fi
[[ "$VERSAO" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || erro "versão inválida: $VERSAO (use o formato 1.2.0)"

# Android SDK
SDK="${ANDROID_HOME:-$HOME/Android/Sdk}"
TOOLS="$(ls -d "$SDK"/build-tools/*/ 2>/dev/null | sort -V | tail -1 || true)"
[ -n "$TOOLS" ] || erro "build-tools não encontrado em $SDK (defina ANDROID_HOME)"
if [ -z "${ANDROID_JAR:-}" ]; then
  ANDROID_JAR="$(ls "$SDK"/platforms/android-*/android.jar 2>/dev/null | sort -V | tail -1 || true)"
  [ -n "$ANDROID_JAR" ] || erro "nenhuma plataforma Android em $SDK/platforms"
fi

# JDK 17+: JAVA_HOME, PATH, ou os que o Gradle e o Android Studio baixam
JDK=""
for d in "${JAVA_HOME:-}" "$(dirname "$(dirname "$(readlink -f "$(command -v javac || true)")")")" \
         "$HOME"/.gradle/jdks/* "$HOME"/android-studio/jbr /opt/android-studio/jbr /usr/lib/jvm/*; do
  [ -n "$d" ] && [ -x "$d/bin/javac" ] && [ -x "$d/bin/keytool" ] || continue
  v="$("$d/bin/javac" -version 2>&1 | sed -nE 's/^javac ([0-9]+).*/\1/p')"
  if [ "${v:-0}" -ge 17 ]; then JDK="$d"; break; fi
done
[ -n "$JDK" ] || erro "JDK 17+ não encontrado. Instale com: sudo apt install openjdk-17-jdk"

# Sem a chave original o APK não atualiza o app já instalado, então não deixa criar outra sem querer.
KEYSTORE="${KEYSTORE:-$ROOT/android/keystore/treino.jks}"
[ -f "$KEYSTORE" ] || [ "${NOVA_CHAVE:-}" = 1 ] || \
  erro "chave de assinatura não encontrada: $KEYSTORE. Recupere o backup dela ou, para criar outra, use NOVA_CHAVE=1"

export ANDROID_HOME="$SDK" ANDROID_JAR JAVA_HOME="$JDK" KEYSTORE
export PATH="$JDK/bin:${TOOLS%/}:$PATH"
bash "$ROOT/android/build-apk.sh" "$VERSAO"

echo
echo "Para instalar pelo cabo USB (mantém os dados do app):"
echo "  \"$SDK/platform-tools/adb\" install -r \"$ROOT/android/build/Treino-v$VERSAO.apk\""

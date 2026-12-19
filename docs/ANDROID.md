# App Android (APK)

O APK é uma casca nativa leve (~150 KB) com uma **WebView** que roda o mesmo app web, embutido no próprio APK. Ele funciona offline e não depende de servidor nem de HTTPS.

## Instalar

1. Baixe o `Treino-vX.Y.Z.apk` mais recente em **[Releases](../../../releases/latest)**, direto pelo celular.
2. Abra o arquivo. Se o Android pedir, permita **"Instalar apps desconhecidos"** para o navegador ou o gerenciador de arquivos.
3. Na primeira abertura, permita as **notificações**. É por elas que o alarme do descanso aparece com a tela bloqueada.

Requisito: **Android 8.0 ou mais novo** (API 26).

**A v1.1.0 usa outra assinatura em relação à v1.0.5.** Exporte e confira o backup antes de desinstalar a versão antiga. Instale o novo APK e restaure o JSON pelo Histórico.

Para atualizar entre versões com a mesma assinatura, basta instalar o APK novo por cima do antigo. Os seus dados são mantidos, desde que o APK novo tenha sido assinado com a **mesma chave** (veja [Assinatura](#assinatura)).

## O que muda em relação ao PWA

| Recurso | PWA (navegador) | APK |
|---|---|---|
| Alarme com a tela bloqueada | ❌ o navegador pausa o timer | ✅ `AlarmManager` + notificação com som de alarme |
| Precisa de HTTPS para instalar e notificar | sim | não |
| Botão voltar | fecha o app | fecha o editor ou o treino → volta para Treinos → sai |
| Tela acesa durante o treino | Wake Lock (quando suportado) | sempre |
| Exportar backup | download do navegador | salvo em **Downloads/** |
| Colar da área de transferência | depende do navegador | ✅ |
| Atualizações | automáticas | instalar o novo APK |

> Os dados do APK e os do PWA/navegador ficam **separados**. Para levar o histórico de um para o outro, use **Histórico → Exportar tudo** e depois **Restaurar**.

## Chat com a IA local no APK

O APK permite chamadas `http://` (tráfego sem criptografia liberado), então dá para usar `http://IP-DO-PC:11434/v1` pela VPN.
O servidor da IA ainda precisa aceitar **CORS**, porque a página roda na origem `https://appassets.androidplatform.net`:
- **Ollama:** `OLLAMA_ORIGINS=*` e `OLLAMA_HOST=0.0.0.0`.
- **LM Studio:** ative **CORS** e **Serve on local network**.

## Como funciona

```
android/
├── app/
│   ├── AndroidManifest.xml
│   ├── java/com/hernandes/treino/
│   │   ├── MainActivity.java     WebView + ponte JS (window.AndroidBridge)
│   │   └── AlarmReceiver.java    notificação do fim do descanso
│   └── res/                      ícones (adaptativo + legado) e tema
└── build-apk.sh                  build sem Gradle (aapt2 → javac → d8 → zipalign → apksigner)
```

- Os arquivos web são copiados para `assets/www/` e servidos em `https://appassets.androidplatform.net/`. Assim a página roda num contexto seguro e o `localStorage` é persistente.
- A ponte `AndroidBridge` expõe:
  - `scheduleAlarm(ms, título, texto)` e `cancelAlarm()`;
  - `keepScreenOn(bool)`;
  - `saveFile(nome, conteúdo)`;
  - `copyText(texto)` e `readClipboard()`;
  - `version()`.
- O app web detecta a ponte (`if (window.AndroidBridge)`) e usa os recursos nativos. No navegador, tudo continua funcionando como PWA.
- O alarme nativo só notifica se o app **não** estiver na tela. Com o app aberto, quem toca é o próprio app web (os bipes).

## Gerar o APK localmente

Requer o JDK 17+ e as Android build-tools (`aapt2`, `d8`, `zipalign`, `apksigner`) no PATH.

```bash
# Linux / macOS / WSL / Git Bash
export ANDROID_JAR="$ANDROID_HOME/platforms/android-34/android.jar"
export PATH="$ANDROID_HOME/build-tools/34.0.0:$PATH"
bash android/build-apk.sh 1.0.1
# -> android/build/Treino-v1.0.1.apk
```

No Ubuntu/Debian também dá para usar os pacotes `aapt apksigner zipalign dalvik-exchange`, sem instalar o Android Studio. Nesse caso o script usa `dx` no lugar do `d8`.

## Publicar uma nova versão (Release)

Siga os [comandos de publicação com gh](../README.md#releases) depois de gerar o APK. O modelo de workflow em `Claude outputs/` está fora da pasta de workflows ativos.

O `versionCode` é calculado da versão: `1.2.3 → 10203`.

## Assinatura

O Android só aceita atualizar um app se o APK novo for assinado com a **mesma chave**. A chave usada nos APKs fica em `android/keystore/`:
- `treino.jks` é o keystore;
- `keystore.properties` guarda as senhas.

Essa pasta está no `.gitignore`: **nunca a envie para o repositório e guarde uma cópia em local seguro**. Se você perder a chave, terá que desinstalar o app (perdendo os dados locais) para instalar um APK assinado com outra.

Para o GitHub Actions usar a mesma chave, cadastre em **Settings → Secrets and variables → Actions**:

| Secret | Valor |
|---|---|
| `KEYSTORE_BASE64` | conteúdo do `treino.jks` em base64 |
| `KEYSTORE_PASS` | `KEYSTORE_PASS` do `keystore.properties` |
| `KEY_PASS` | `KEY_PASS` do `keystore.properties` |

Para gerar o base64:

```powershell
# Windows (PowerShell)
[Convert]::ToBase64String([IO.File]::ReadAllBytes("android\keystore\treino.jks")) | Set-Clipboard
```
```bash
# Linux / macOS
base64 -w0 android/keystore/treino.jks
```

Sem esses secrets, o workflow assina com uma chave temporária (e avisa no log). Esse APK instala, mas não atualiza uma instalação anterior.

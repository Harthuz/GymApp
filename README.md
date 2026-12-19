<p align="center">
  <img src="docs/hero.png" alt="Treino — telas do treino em slides" width="100%" />
</p>

<h1 align="center">Treino</h1>

<p align="center">
  App de academia <b>mobile-first</b> com o treino em slides verticais estilo TikTok, um timer de descanso com alarme, a evolução de carga em gráfico e um chat com a IA que roda no seu computador.
  <br />
  Use como <b>PWA</b> no navegador ou instale o <b>APK Android</b>. HTML, CSS e JavaScript puros, sem dependências.
</p>

<p align="center">
  <a href="../../releases/latest"><img alt="Baixar APK" src="https://img.shields.io/badge/Android-baixar%20APK-c6f432?style=for-the-badge&logo=android&logoColor=11140a&labelColor=c6f432" /></a>
</p>

<p align="center">
  <a href="../../releases"><img alt="Release" src="https://img.shields.io/github/v/release/Harthuz/GymApp?style=flat-square&color=c6f432&labelColor=171a20&label=versão" /></a>
  <img alt="PWA" src="https://img.shields.io/badge/PWA-instalável-c6f432?style=flat-square&labelColor=171a20" />
  <img alt="Offline" src="https://img.shields.io/badge/offline-sim-c6f432?style=flat-square&labelColor=171a20" />
  <img alt="Dependências" src="https://img.shields.io/badge/dependências-0-c6f432?style=flat-square&labelColor=171a20" />
  <img alt="IA local" src="https://img.shields.io/badge/IA-Ollama%20%7C%20LM%20Studio-c6f432?style=flat-square&labelColor=171a20" />
</p>

---

## Sumário

- [Funcionalidades](#funcionalidades)
- [Telas](#telas)
- [Instalar](#instalar)
  - [Android (APK)](#android-apk)
  - [PWA no navegador](#pwa-no-navegador)
- [Rodar localmente](#rodar-localmente)
- [Sincronizar com PostgreSQL pela VPN](sync/README.md)
- [Chat com IA local](#chat-com-ia-local)
- [Importar treino por JSON](#importar-treino-por-json)
- [Releases](#releases)
- [Estrutura do projeto](#estrutura-do-projeto)
- [Roadmap](#roadmap)

## Funcionalidades

- **Página inicial com o seu progresso.** Mostra a sequência de dias treinados, a sugestão do próximo treino (o que você fez há mais tempo) e as estatísticas da semana e do mês, com gráfico de volume e calendário.
- **Treino em slides verticais.** Você arrasta e passa por visão geral → exercício → descanso → … → resumo. Você rola livremente entre os exercícios. O descanso vem depois de cada série: quando ele acaba, você volta para o mesmo exercício se faltar série, ou segue para o próximo se todas estiverem marcadas. A navegação é inspirada no [wger](https://wger.de).
- **Registro rápido de séries.** Os campos já vêm preenchidos com os valores da última vez. Se você repetiu, basta tocar em ✓.
- **Evolução por exercício.** Cada exercício mostra a carga máxima de cada treino em gráfico, o seu recorde e o que você fez na última vez.
- **Timer de descanso entre séries.** Começa sozinho no slide de descanso e tem −15s, pausa, +15s e pular. No zero, toca bipes como um despertador, vibra e notifica. No APK, toca **mesmo com a tela bloqueada**.
- **Finalizar quando quiser.** O botão **Finalizar**, no topo, encerra o treino a qualquer momento e salva só as séries feitas.
- **Resumo do treino.** Mostra duração, séries, volume, comparação com o último treino e o histórico de cada exercício, com ▲/▼.
- **Três jeitos de criar treinos:** pelo editor, pedindo ao chat com a IA local, ou importando o JSON que o ChatGPT (ou outra IA) gerar a partir do prompt pronto.
- **PWA e APK:** instala no celular e no PC, funciona offline e tem atalhos no ícone.
- **Seus dados, no seu aparelho.** Tudo fica salvo localmente. Há backup e restauração em JSON.

## Telas

<table>
  <tr>
    <td align="center"><img src="docs/screenshots/01-treinos.png" width="230" alt="Página inicial" /><br /><sub><b>Início</b><br />sequência, sugestão e semana</sub></td>
    <td align="center"><img src="docs/screenshots/09-estatisticas.png" width="230" alt="Estatísticas do mês" /><br /><sub><b>Estatísticas</b><br />mês com calendário de treinos</sub></td>
    <td align="center"><img src="docs/screenshots/02-visao-geral.png" width="230" alt="Visão geral do treino" /><br /><sub><b>1º slide</b><br />o treino completo e a duração</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/03-exercicio.png" width="230" alt="Slide de exercício" /><br /><sub><b>Exercício</b><br />última vez, gráfico e séries</sub></td>
    <td align="center"><img src="docs/screenshots/04-descanso.png" width="230" alt="Descanso entre séries" /><br /><sub><b>Descanso</b><br />entre séries, volta para a próxima</sub></td>
    <td align="center"><img src="docs/screenshots/05-resumo.png" width="230" alt="Resumo do treino" /><br /><sub><b>Resumo</b><br />hoje comparado aos treinos anteriores</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/06-historico.png" width="230" alt="Histórico por exercício" /><br /><sub><b>Histórico</b><br />evolução de cada exercício</sub></td>
    <td align="center"><img src="docs/screenshots/07-chat.png" width="230" alt="Chat com IA local" /><br /><sub><b>Chat</b><br />IA local cria o treino na hora</sub></td>
    <td align="center"><img src="docs/screenshots/08-importar.png" width="230" alt="Importar JSON" /><br /><sub><b>Importar</b><br />prompt pronto e colar o JSON</sub></td>
  </tr>
</table>

### Fluxo do treino

```
Treinos ──▶ Iniciar ──▶ Visão geral
                            │
                            ▼
        ┌──────────────────────────────────────────┐
        │  Exercício: preencha reps/peso e marque ✓ │◀───┐
        └──────────────────────────────────────────┘    │ série pendente:
                            │ arraste                    │ "Resetar e voltar
                            ▼                            │  para a série N"
                    ┌───────────────┐                    │
                    │  Descanso ⏰  │────────────────────┘
                    └───────────────┘
                            │ todas as séries marcadas (ou role à vontade)
                            ▼
                    Próximo exercício … ──▶ Resumo ──▶ Salvar
```

- O descanso vem depois de **cada série**. Ele começa sozinho quando você marca uma série (✓) e arrasta para baixo.
- Quando o timer acaba, o botão decide o caminho: se falta série, **Resetar e voltar para a série N**; se todas estão marcadas, **Parar e ir para o próximo exercício**.
- A rolagem é livre: dá para espiar os outros exercícios a qualquer momento. Passar por um descanso só olhando não dispara o timer (use ▶ para iniciar na mão).
- **Editar** durante o treino altera a sessão e preserva o modelo. Cada série tem uma anotação própria. Use kg, lb, quantidade de placas ou número da placa. O app converte lb em kg para o volume e desconsidera placas de massa desconhecida.
- Toque no gráfico para comparar cargas ou a média de repetições por série concluída. O menu permite escolher o período.
- **Finalizar** abre o resumo. Só as séries marcadas contam nas estatísticas. Toque na semana da tela inicial, escolha o dia e use **Editar** para corrigir sem somar tempo ou **Retomar treino** para concluir pendências. Para sessões anteriores à v1.1.0, o app estima as pendências pelo modelo disponível.
- Ao fechar os slides, toque no relógio flutuante para voltar ao treino ou ao descanso.
- Se você fechar o app no meio do treino, nada se perde: aparece **Continuar** na aba Treinos.

## Instalar

> **Migração do APK v1.0.5 para v1.1.0** — A assinatura mudou. Exporte e confira o backup em JSON antes de desinstalar. Instale o APK novo e restaure o arquivo pelo Histórico.

### Android (APK)

1. Baixe o **`Treino-vX.Y.Z.apk`** em **[Releases → última versão](../../releases/latest)**, direto pelo celular.
2. Abra o arquivo. Se o Android pedir, permita **"Instalar apps desconhecidos"**.
3. Permita as **notificações**. É por elas que o alarme do descanso aparece com a tela bloqueada.

Requisito: Android 8.0 ou mais novo. Detalhes, recursos nativos, build e assinatura estão em **[docs/ANDROID.md](docs/ANDROID.md)**.

### PWA no navegador

O navegador só instala PWA em **HTTPS** ou em **`localhost`**.

| Onde | Como |
|---|---|
| **PC** (Chrome/Edge) | Abra `http://localhost:8080` → botão **⬇ Instalar** |
| **Celular via Tailscale** | No PC: `tailscale serve --bg 8080` → abra o `https://seu-pc.xxxx.ts.net` no celular |
| **Celular via outra VPN** | Gere um certificado com o [mkcert](https://github.com/FiloSottile/mkcert) (veja abaixo) → `https://IP-DO-PC:8443` |
| **iPhone** | Safari → Compartilhar → **Adicionar à Tela de Início** (notificações no iOS 16.4+) |

<details>
<summary><b>HTTPS com mkcert</b></summary>

```bash
mkcert -install
mkdir certs
mkcert -cert-file certs/cert.pem -key-file certs/key.pem 192.168.0.10 localhost   # use o IP do seu PC
node server.js    # sobe HTTP em :8080 e HTTPS em :8443
```

Depois instale no celular a CA do mkcert. O comando `mkcert -CAROOT` mostra onde fica o `rootCA.pem`.
- **Android:** Configurações → Segurança → Instalar certificado CA.
- **iPhone:** instale o perfil e ative em Ajustes → Geral → Sobre → Confiança de Certificados.

A pasta `certs/` está no `.gitignore` e o servidor nunca a serve.
</details>

## Rodar localmente

Você precisa de **Node.js** *ou* **Python**, só para servir os arquivos.

```bash
git clone https://github.com/Harthuz/GymApp.git
cd GymApp
node server.js            # ou: python -m http.server 8080 --bind 0.0.0.0
```

No Windows, basta dar dois cliques em **`iniciar.bat`**.

Abra `http://localhost:8080`. O servidor mostra também os IPs da máquina, para você abrir no celular pela mesma rede ou pela VPN.

Ao publicar alterações no PWA, aumente `VERSION` no [`sw.js`](sw.js). O app mostra **"Nova versão disponível → Atualizar"**.

## Chat com IA local

Em **Chat → Conexão com a IA local**, informe a URL e o modelo. O botão **Testar conexão** lista os modelos disponíveis. Funciona com qualquer servidor compatível com a API da OpenAI (`/v1/chat/completions`, com streaming):

| Servidor | URL base | Observação |
|---|---|---|
| [Ollama](https://ollama.com) | `http://IP:11434/v1` | inicie com `OLLAMA_HOST=0.0.0.0` e `OLLAMA_ORIGINS=*` |
| [LM Studio](https://lmstudio.ai) | `http://IP:1234/v1` | ative *CORS* e *Serve on local network* |
| llama.cpp `server` | `http://IP:8080/v1` | |
| vLLM / LocalAI | `http://IP:PORTA/v1` | |

A IA recebe como contexto os seus treinos e as últimas sessões, então pode montar o treino do dia com base no seu histórico. Quando ela responde com um bloco JSON de treino, aparecem os botões **💾 Salvar** e **▶ Salvar e iniciar**.

> **PWA em HTTPS:** o servidor da IA também precisa estar em HTTPS (o navegador bloqueia conteúdo misto). O **APK** não tem essa restrição e aceita `http://` direto.

O código está em [`js/chat.js`](js/chat.js): o contexto é montado em `systemPrompt()` e a chamada à IA fica em `send()`.

## Importar treino por JSON

O app tem **um formato padrão** para importar treinos e histórico. Use a aba **Importar** para colar o texto ou abrir um arquivo `.json`.

- **Junta, não substitui.** Um treino com o mesmo nome de um existente é atualizado. Um treino já registrado no mesmo dia é ignorado, então dá para importar o mesmo arquivo de novo sem duplicar nada.
- **Tudo é opcional.** Pode vir só `treinos`, só `historico` ou os dois.
- **Pode vir de uma IA.** Toque em **Copiar prompt**, cole no ChatGPT e cole a resposta de volta. O app aceita a resposta com ou sem ` ```json ` e mostra uma prévia antes de importar.

```json
{
  "treinos": [
    {
      "nome": "Perna",
      "descricao": "Hipertrofia",
      "exercicios": [
        {
          "nome": "Agachamento livre",
          "series": 4,
          "repeticoes": "8-12",
          "descanso_segundos": 120,
          "peso_sugerido_kg": 80,
          "observacoes": ""
        }
      ]
    }
  ],
  "historico": [
    {
      "data": "2026-11-09",
      "treino": "Perna",
      "exercicios": [
        {
          "nome": "Agachamento livre",
          "series": [
            { "reps": 8, "peso_kg": 80 },
            { "reps": 9, "peso_kg": 60 }
          ]
        }
      ]
    }
  ]
}
```

**`treinos[]`**

| Campo | Tipo | Padrão |
|---|---|---|
| `nome` | texto | obrigatório |
| `descricao` | texto | `""` |
| `exercicios[].nome` | texto | obrigatório |
| `exercicios[].series` | inteiro | 3 |
| `exercicios[].repeticoes` | texto (`"10"`, `"8-12"`) | `"10"` |
| `exercicios[].descanso_segundos` | inteiro | 90 |
| `exercicios[].peso_sugerido_kg` | número ou `null` | `null` |
| `exercicios[].observacoes` | texto | `""` |

**`historico[]`**: treinos já feitos, que alimentam os gráficos e o "última vez".

| Campo | Tipo | Observação |
|---|---|---|
| `data` | `"AAAA-MM-DD"` ou `"DD/MM/AAAA"` | obrigatório |
| `hora` | `"19:00"` | opcional |
| `treino` | texto | nome do treino feito |
| `modelo` | texto | opcional; nome do treino-modelo a que ele pertence (padrão: o próprio `treino`). Serve para a sugestão do próximo treino |
| `duracao_min` | número | opcional; sem ele, o app estima |
| `exercicios[].nome` | texto | obrigatório |
| `exercicios[].series[]` | `{ "reps": 8, "peso_kg": 80 }` | também aceita `"8x80"`, `"8"` (sem peso) ou `"x80"` (sem reps) |

Também são aceitas as chaves em inglês: `workouts`, `history`, `exercises`, `sets`, `reps`, `rest`, `weight`, `notes`, `date`.

Para outras unidades, use `"peso": 5, "unidade": "plates"` no exercício ou série. As opções são `kg`, `lb`, `plates` (quantidade) e `pin` (número da placa). Em séries, use `"anotacao"` para o texto livre.

> A evolução de cada exercício é acompanhada pelo **nome** (sem diferenciar maiúsculas e acentos). Mantenha os nomes iguais entre os treinos e o histórico.

**Backup completo:** em Histórico → Exportar tudo / Restaurar há um formato próprio, que guarda os treinos, sessões e configurações de IA. Conversas e destino de sincronização ficam fora do arquivo. **Restaurar substitui todos os dados.** Para juntar dados, use a importação acima.

## Releases

Cada versão é publicada em **[Releases](../../releases)** com o APK anexado e as notas tiradas do [CHANGELOG](CHANGELOG.md).

Com a versão registrada no changelog, o APK assinado localmente e o commit enviado para `main`, publique pelo GitHub CLI na raiz do projeto.

```bash
git tag v1.1.0
git push origin v1.1.0
awk '/^## \[1.1.0\]/{show=1; next} /^## /{show=0} show' CHANGELOG.md > android/build/release.md
gh release create v1.1.0 android/build/Treino-v1.1.0.apk --verify-tag --title "Treino v1.1.0" --notes-file android/build/release.md
```

Guarde a pasta `android/keystore/` fora do Git para assinar as próximas versões. Veja [Assinatura](docs/ANDROID.md#assinatura).

## Estrutura do projeto

```
├── index.html             telas (abas, player, editor)
├── css/style.css          tema escuro, mobile-first
├── js/
│   ├── util.js            helpers ($, formatação, clipboard)
│   ├── icons.js           ícones Lucide (sprite SVG embutido)
│   ├── store.js           dados em localStorage + consultas de histórico
│   ├── format.js          formato padrão de importação, prompt externo, validação
│   ├── charts.js          gráfico de linha em SVG
│   ├── alarm.js           bipe (WebAudio), vibração, notificação, alarme nativo
│   ├── pwa.js             instalação, atualização, armazenamento persistente
│   ├── home.js            página inicial: sequência, sugestão e estatísticas
│   ├── workouts.js        lista e editor de treinos
│   ├── player.js          slides, registro de séries, timer, resumo
│   ├── history.js         histórico + backup
│   ├── chat.js            cliente OpenAI-compatível (streaming)
│   ├── import.js          aba Importar
│   └── app.js             inicialização, navegação, botão voltar
├── sw.js                  service worker (offline + notificação)
├── manifest.webmanifest   nome, ícones, atalhos
├── icons/                 ícones PNG (any, maskable, apple-touch)
├── android/               app Android (WebView) + build-apk.sh
├── .github/workflows/     release automático do APK
├── server.js              servidor estático (HTTP + HTTPS opcional)
├── iniciar.bat            atalho para Windows
├── CHANGELOG.md
└── docs/                  imagens e documentação do Android
```

## Créditos

- Ícones: [Lucide](https://lucide.dev) (licença ISC). Ficam embutidos em `js/icons.js`, então o app funciona offline.

## Roadmap

- [x] Enviar os treinos do celular ao PostgreSQL pela VPN
- [x] Timer também entre as séries
- [ ] Ferramentas para a IA ler e alterar treinos diretamente
- [ ] Gráfico de volume semanal e estimativa de 1RM
- [ ] Biblioteca de exercícios com vídeo/GIF

<p align="center">
  <img src="docs/hero.png" alt="Treino — telas do treino em slides" width="100%" />
</p>

<h1 align="center">Treino</h1>

<p align="center">
  App de academia <b>mobile-first</b> com o treino em slides verticais estilo TikTok, um timer de descanso com alarme, a evolução de carga em gráfico e um chat com a IA que roda no seu computador.
  <br />
  Use como <b>PWA</b> no navegador ou instale o <b>APK Android</b>. O app usa HTML, CSS e JavaScript puros. A sincronização opcional usa Node.js e PostgreSQL.
</p>

<p align="center">
  <a href="../../releases/latest"><img alt="Baixar APK" src="https://img.shields.io/badge/Android-baixar%20APK-c6f432?style=for-the-badge&logo=android&logoColor=11140a&labelColor=c6f432" /></a>
</p>

<p align="center">
  <a href="../../releases"><img alt="Release" src="https://img.shields.io/github/v/release/Harthuz/GymApp?style=flat-square&color=c6f432&labelColor=171a20&label=versão" /></a>
  <img alt="PWA" src="https://img.shields.io/badge/PWA-instalável-c6f432?style=flat-square&labelColor=171a20" />
  <img alt="Offline" src="https://img.shields.io/badge/offline-sim-c6f432?style=flat-square&labelColor=171a20" />
  <img alt="Banco opcional" src="https://img.shields.io/badge/PostgreSQL-opcional-c6f432?style=flat-square&labelColor=171a20" />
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
- [Catálogo de exercícios](#catálogo-de-exercícios)
- [Sincronizar com PostgreSQL pela VPN](#sincronizar-com-postgresql-pela-vpn)
  - [Por que usar uma VPN](#por-que-usar-uma-vpn)
  - [Conectar o banco](#conectar-o-banco)
  - [Esquema do banco](#esquema-do-banco)
  - [Consultar o banco no Docker](#consultar-o-banco-no-docker)
  - [Diagnosticar falhas de envio](#diagnosticar-falhas-de-envio)
- [Chat com IA local](#chat-com-ia-local)
- [Importar treino por JSON](#importar-treino-por-json)
- [Releases](#releases)
- [Estrutura do projeto](#estrutura-do-projeto)
- [Roadmap](#roadmap)

## Funcionalidades

- **Página inicial com o seu progresso.** Mostra a sequência de dias treinados, a sugestão do próximo treino (o que você fez há mais tempo) e as estatísticas da semana e do mês, com gráfico de volume e calendário.
- **Treino em slides verticais.** Você arrasta e passa por visão geral → exercício → descanso → … → resumo. Você rola livremente entre os exercícios. O descanso vem depois de cada série: quando ele acaba, você volta para o mesmo exercício se faltar série, ou segue para o próximo se todas estiverem marcadas. A navegação é inspirada no [wger](https://wger.de).
- **Catálogo de exercícios sem duplicatas.** Ao montar um treino, você escolhe um exercício já cadastrado ou cria um novo. O app reconhece variações de escrita e avisa quando já existe um parecido.
- **Registro rápido de séries.** Os campos já vêm preenchidos com os valores da última vez. Se você repetiu, basta tocar em ✓: o app vai para o descanso e o timer começa.
- **Evolução por exercício.** Cada exercício mostra a carga máxima de cada treino em gráfico, o seu recorde e o que você fez na última vez.
- **Timer de descanso entre séries.** Começa sozinho no slide de descanso e tem −15s, pausa, +15s e pular. No zero, toca bipes como um despertador, vibra e notifica. No APK, toca **mesmo com a tela bloqueada**.
- **Corrida e caminhada com GPS.** A aba Aeróbico mede distância, tempo e pace e desenha o percurso no mapa. No APK, grava **mesmo com a tela bloqueada** e, com sinal fraco, estima a distância pelos passos. Também há o modo **esteira**, sem GPS, que aprende o tamanho da sua passada quando você informa a distância do painel. O mapa precisa de internet; a gravação, não. Ao abrir o mapa, a região exibida é pedida aos servidores do [OpenStreetMap](https://www.openstreetmap.org).
- **Finalizar quando quiser.** O botão **Finalizar** abre o resumo. Ao salvar, o app preserva as séries pendentes para você retomar pelo calendário.
- **Resumo do treino.** Mostra duração, séries, volume, comparação com o último treino e o histórico de cada exercício, com ▲/▼.
- **Três jeitos de criar treinos:** pelo editor, pedindo ao chat com a IA local, ou importando o JSON que o ChatGPT (ou outra IA) gerar a partir do prompt pronto.
- **PWA e APK:** instala no celular e no PC, funciona offline e tem atalhos no ícone.
- **Seus dados, no seu aparelho.** Tudo fica salvo localmente. Há backup e restauração em JSON. Você também pode enviar uma cópia ao PostgreSQL pela VPN.

## Telas

As prints usam dados fictícios.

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
    <td align="center"><img src="docs/screenshots/15-aerobico.png" width="230" alt="Corrida em andamento com distância, pace e mapa" /><br /><sub><b>Aeróbico</b><br />distância, tempo e pace ao vivo</sub></td>
    <td align="center"><img src="docs/screenshots/16-percurso.png" width="230" alt="Percurso finalizado no mapa com o pace por km" /><br /><sub><b>Percurso</b><br />rota no mapa e pace por km</sub></td>
    <td align="center"><img src="docs/screenshots/17-percursos.png" width="230" alt="Início da corrida e lista de percursos" /><br /><sub><b>Percursos</b><br />GPS pronto e corridas salvas</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/06-historico.png" width="230" alt="Histórico por exercício" /><br /><sub><b>Histórico</b><br />evolução de cada exercício</sub></td>
    <td align="center"><img src="docs/screenshots/07-chat.png" width="230" alt="Chat com IA local" /><br /><sub><b>Chat</b><br />IA local cria o treino na hora</sub></td>
    <td align="center"><img src="docs/screenshots/08-importar.png" width="230" alt="Importar JSON" /><br /><sub><b>Importar</b><br />prompt pronto e colar o JSON</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/10-escolher-exercicio.png" width="230" alt="Lista de exercícios cadastrados" /><br /><sub><b>Escolher exercício</b><br />lista do que já foi cadastrado</sub></td>
    <td align="center"><img src="docs/screenshots/11-criar-exercicio.png" width="230" alt="Criação de exercício com aviso de parecidos" /><br /><sub><b>Criar exercício</b><br />mostra os parecidos antes</sub></td>
    <td align="center"><img src="docs/screenshots/14-editor.png" width="230" alt="Editor de treino" /><br /><sub><b>Editor</b><br />toque no nome para trocar</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/12-catalogo.png" width="230" alt="Exercício no histórico com opções de renomear e juntar" /><br /><sub><b>Catálogo</b><br />renomear e juntar exercícios</sub></td>
    <td align="center"><img src="docs/screenshots/13-sincronizacao.png" width="230" alt="Painel de sincronização" /><br /><sub><b>Sincronização</b><br />envio ao PostgreSQL pela VPN</sub></td>
    <td></td>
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
                            │ automático                 │ "Resetar e voltar
                            ▼                            │  para a série N"
                    ┌───────────────┐                    │
                    │  Descanso ⏰  │────────────────────┘
                    └───────────────┘
                            │ todas as séries marcadas (ou role à vontade)
                            ▼
                    Próximo exercício … ──▶ Resumo ──▶ Salvar
```

- O descanso vem depois de **cada série**. Ao marcar uma série (✓), o app vai até ele e o timer começa sozinho.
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

Use o servidor incluído com **Node.js** para servir apenas os arquivos públicos do app.

```bash
git clone https://github.com/Harthuz/GymApp.git
cd GymApp
node server.js
```

No Windows, basta dar dois cliques em **`iniciar.bat`**.

Abra `http://localhost:8080`. O servidor mostra também os IPs da máquina, para você abrir no celular pela mesma rede ou pela VPN.

Ao publicar alterações no PWA, aumente `VERSION` no [`sw.js`](sw.js). O app mostra **"Nova versão disponível → Atualizar"**.

## Catálogo de exercícios

Cada exercício existe uma única vez. Treinos e sessões apontam para ele, então a evolução fica em um só gráfico.

- **Adicionar exercício** no editor abre a lista com busca. Escolha um existente ou toque em **Criar**. Se houver um parecido, o app pergunta antes de criar.
- **Filtro e ordem.** Filtre a lista por grupo muscular e ordene por **A–Z**, **Mais recentes** ou **Menos feitos**. O grupo é deduzido do nome; se vier errado, corrija em **Histórico → Exercícios**.
- **Variações de escrita são o mesmo exercício.** Maiúsculas, acentos, pontuação, plural e palavras como "na" e "com" não contam: `Crucifixo polia alta` e `Crucifixo na polia alta` são iguais.
- **Histórico → Exercícios** permite **Renomear**, **Juntar com outro** e **Excluir** os que nunca foram usados. O nome antigo vira apelido e continua reconhecido nas importações.
- **Importação e IA** usam o mesmo catálogo. O prompt leva os nomes cadastrados para a IA reaproveitá-los.

Dados e backups de versões anteriores são convertidos ao abrir ou restaurar. Exercícios que diferem em mais do que a escrita continuam separados, e você decide se quer juntar.

## Sincronizar com PostgreSQL pela VPN

O app funciona offline. A sincronização é opcional, manual e segue em uma direção **do celular para o PostgreSQL**. A senha do banco fica no computador.

```text
Celular → VPN → serviço GymApp no computador → PostgreSQL no Docker
                 porta 8787                    127.0.0.1:5434 → dev_postgres:5432
```

### Por que usar uma VPN

Sugiro deixar o serviço acessível **somente por uma VPN**, como [Tailscale](https://tailscale.com) ou [WireGuard](https://www.wireguard.com). É o meu costume em aplicações pessoais: não abro portas no roteador, os dados trafegam criptografados e só os meus aparelhos alcançam o serviço, de qualquer lugar.

Isso importa aqui porque o serviço não tem login. Ele confia no IP do celular na VPN, e o APK envia por HTTP dentro do túnel. Não exponha as portas 8787 e 5434 à internet.

### Conectar o banco

Você precisa de Node.js, Docker e uma VPN ativa no computador e no celular. Execute os comandos na raiz do projeto. Se já tem um PostgreSQL, pule o passo 1 e ajuste o nome do contêiner, o administrador e a porta.

**1. Crie o PostgreSQL**, publicado apenas no próprio computador:

```bash
read -rsp 'Senha do administrador: ' POSTGRES_PASSWORD; export POSTGRES_PASSWORD
docker run -d --name dev_postgres --restart unless-stopped \
  -e POSTGRES_USER=admin -e POSTGRES_PASSWORD \
  -p 127.0.0.1:5434:5432 -v gymapp_pg:/var/lib/postgresql/data postgres:17
```

**2. Crie o banco, o usuário de escrita e o esquema.** O `createuser` pede a senha que o serviço vai usar:

```bash
docker exec -it dev_postgres createuser -U admin --pwprompt gymapp_writer
docker exec dev_postgres createdb -U admin gymapp
docker exec -i dev_postgres psql -v ON_ERROR_STOP=1 -U admin -d gymapp < sync/schema.sql
docker exec dev_postgres psql -U admin -d gymapp \
  -c 'GRANT INSERT, UPDATE, SELECT (id) ON gymapp_snapshot TO gymapp_writer'
```

**3. Descubra os IPs da VPN.** No Tailscale, `tailscale ip -4` mostra o do computador, e o app do celular mostra o dele.

**4. Inicie o serviço** com os seus IPs:

```bash
cd sync && npm ci
export VPN_IP=10.8.0.1 PHONE_IP=10.8.0.2 SYNC_PORT=8787
export PGUSER=gymapp_writer PGDATABASE=gymapp PGPORT=5434
read -rsp 'Senha do gymapp_writer: ' PGPASSWORD; export PGPASSWORD
npm start
```

**5. Envie pelo celular.** Com a VPN ligada, toque em **Sincronizar**, informe o IP do computador e a porta `8787` e toque em **Sincronizar agora**. Se aparecer **Pendente** após uma alteração, envie novamente.

O [guia do serviço](sync/README.md) explica como iniciar com o computador (systemd), usar com o PWA em HTTPS e atualizar um banco existente.

### Esquema do banco

O arquivo completo é [`sync/schema.sql`](sync/schema.sql). Há **uma tabela**, com a cópia enviada pelo celular em JSONB:

```sql
CREATE TABLE gymapp_snapshot (
  id integer PRIMARY KEY CHECK (id = 1),       -- sempre uma única linha
  payload jsonb NOT NULL,                      -- { version, exercises, workouts, sessions, active }
  synced_at timestamptz NOT NULL DEFAULT now() -- último envio
);
```

E **quatro visões** que leem esse JSON como tabelas:

| Visão | Uma linha por | Colunas |
|---|---|---|
| `gymapp_exercises` | exercício do catálogo | `exercise_id`, `name`, `aliases` |
| `gymapp_workout_exercises` | exercício de um treino-modelo | `workout_id`, `workout`, `position`, `exercise_id`, `exercise`, `sets`, `reps`, `rest_seconds`, `weight`, `unit`, `notes` |
| `gymapp_sessions` | treino feito | `session_id`, `workout_id`, `workout`, `started_at`, `finished_at` |
| `gymapp_sets` | série concluída | `session_id`, `workout`, `started_at`, `exercise_position`, `exercise_id`, `exercise`, `set_number`, `reps`, `weight`, `unit`, `note` |

```mermaid
erDiagram
  gymapp_exercises ||--o{ gymapp_workout_exercises : exercise_id
  gymapp_exercises ||--o{ gymapp_sets : exercise_id
  gymapp_sessions ||--o{ gymapp_sets : session_id
```

Conversas e configurações ficam fora do envio.

> **Cada envio substitui a cópia anterior**, inclusive após exclusões locais. Use um banco por aparelho. Para restaurar dados no celular, guarde um arquivo de **Histórico → Exportar tudo**. O app não baixa dados do banco.

### Consultar o banco no Docker

```bash
docker exec -it dev_postgres psql -U admin -d gymapp
```

Use `\q` para sair. A conta `gymapp_writer` só grava, sem permissão para ler os treinos.

```sql
-- Último envio
SELECT synced_at AT TIME ZONE 'America/Sao_Paulo' AS ultimo_envio FROM gymapp_snapshot;

-- Evolução da carga máxima por exercício
SELECT exercise, (started_at AT TIME ZONE 'America/Sao_Paulo')::date AS dia,
       max(weight) AS carga_maxima, unit
FROM gymapp_sets
GROUP BY exercise_id, exercise, dia, unit
ORDER BY exercise, dia;

-- Todas as séries, da mais recente para a mais antiga
SELECT started_at AT TIME ZONE 'America/Sao_Paulo' AS inicio,
       workout, exercise, set_number, reps, weight, unit, note
FROM gymapp_sets
ORDER BY started_at DESC, exercise_position, set_number;

-- Treino em andamento e JSON completo
SELECT jsonb_pretty(payload->'active') FROM gymapp_snapshot;
SELECT jsonb_pretty(payload) FROM gymapp_snapshot;
```

### Diagnosticar falhas de envio

No navegador do celular autorizado, abra `http://IP-DA-VPN-DO-PC:8787/gymapp/status` com o IP do computador. A mensagem de conexão confirma que o celular alcançou o serviço. Para confirmar a gravação, confira o horário do último envio no banco.

Se o serviço estiver instalado como unidade de usuário do systemd, execute no computador e tente sincronizar novamente.

```bash
docker port dev_postgres 5432
systemctl --user status gymapp-sync
journalctl --user -u gymapp-sync -n 20 -f
```

| Resultado | O que verificar |
|---|---|
| Sem requisições no log | VPN, IP do computador, porta e firewall |
| `403` | Confira o IPv4 autorizado em `PHONE_IP` e, para o PWA, a origem em `APP_ORIGIN` |
| `OPTIONS 204` | O serviço aceitou a verificação inicial do navegador. Procure o `POST` seguinte |
| `POST 503` | Confira o contêiner, a porta `PGPORT`, a tabela e as permissões de escrita |
| `POST 204` | O PostgreSQL confirmou a gravação |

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

> Os nomes passam pelo [catálogo](#catálogo-de-exercícios): variações de escrita usam o exercício existente e só o que falta é criado. A prévia mostra os exercícios novos antes de importar.

**Backup completo:** em Histórico → Exportar tudo / Restaurar há um formato próprio, que guarda os exercícios, treinos, sessões e configurações de IA. Conversas e destino de sincronização ficam fora do arquivo. **Restaurar substitui todos os dados.** Para juntar dados, use a importação acima.

## Releases

Cada versão é publicada em **[Releases](../../releases)** com o APK anexado e as notas tiradas do [CHANGELOG](CHANGELOG.md).

Para gerar o APK assinado, rode na raiz do projeto (o script encontra o Android SDK e o JDK 17+):

```bash
./gerar-apk.sh          # versão tirada do CHANGELOG
./gerar-apk.sh 1.2.0    # versão escolhida
```

O arquivo sai em `android/build/`. A pasta é recriada a cada geração.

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
│   ├── exercises.js       catálogo de exercícios e seletor
│   ├── format.js          formato padrão de importação, prompt externo, validação
│   ├── charts.js          gráfico de linha em SVG
│   ├── alarm.js           bipe (WebAudio), vibração, notificação, alarme nativo
│   ├── pwa.js             instalação, atualização, armazenamento persistente
│   ├── home.js            página inicial: sequência, sugestão e estatísticas
│   ├── workouts.js        lista e editor de treinos
│   ├── player.js          slides, registro de séries, timer, resumo
│   ├── runs.js            corrida: GPS, pace, percurso no mapa
│   ├── leaflet.js         mapa (Leaflet 1.9.4)
│   ├── sessions.js        edição e retomada de sessões
│   ├── panel.js           calendário e painéis de detalhes
│   ├── sync.js            envio manual e status da sincronização
│   ├── history.js         histórico + backup
│   ├── chat.js            cliente OpenAI-compatível (streaming)
│   ├── import.js          aba Importar
│   └── app.js             inicialização, navegação, botão voltar
├── sw.js                  service worker (offline + notificação)
├── manifest.webmanifest   nome, ícones, atalhos
├── icons/                 ícones PNG (any, maskable, apple-touch)
├── android/               app Android (WebView) + build-apk.sh
├── sync/                  serviço de sincronização, esquema SQL e instalação
├── tests/                 testes de sessões, exercícios, unidades e dados enviados
├── server.js              servidor estático (HTTP + HTTPS opcional)
├── iniciar.bat            atalho para Windows
├── CHANGELOG.md
└── docs/                  imagens e documentação do Android
```

## Créditos

- Ícones: [Lucide](https://lucide.dev) (licença ISC). Ficam embutidos em `js/icons.js`, então o app funciona offline.

- Mapa: [Leaflet](https://leafletjs.com) (licença BSD-2-Clause), com dados © [colaboradores do OpenStreetMap](https://www.openstreetmap.org/copyright).

## Roadmap

- [x] Enviar os treinos do celular ao PostgreSQL pela VPN
- [x] Timer também entre as séries
- [ ] Ferramentas para a IA ler e alterar treinos diretamente
- [ ] Gráfico de volume semanal e estimativa de 1RM
- [ ] Biblioteca de exercícios com vídeo/GIF

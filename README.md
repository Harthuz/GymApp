# Treino — app de academia (v1)

Web app mobile-first, HTML/CSS/JS puro, sem build e sem dependências. Os dados ficam no `localStorage` do navegador.

## Rodar

- **Windows:** dê dois cliques em `iniciar.bat` (usa Node.js ou, se não houver, Python) e abra `http://localhost:8080`.
- Manual: `node server.js 8080` ou `python -m http.server 8080 --bind 0.0.0.0`.
- O servidor imprime os IPs da máquina. No celular (mesma rede ou VPN) abra `http://IP-DO-PC:8080`.
- Também abre com dois cliques no `index.html`, mas sem service worker/notificação.

> **Notificações e instalação exigem HTTPS** (ou `localhost`). Pelo IP em HTTP o app abre e o alarme sonoro/vibração funcionam,
> mas não instala nem notifica. Veja "Instalar como app".

## Instalar como app (PWA)

O navegador só instala PWA em **HTTPS** ou em `localhost`.

- **No PC:** abra `http://localhost:8080` no Chrome/Edge e toque em **⬇ Instalar** (canto superior direito) ou no ícone de instalar da barra de endereço.
- **No celular, via Tailscale (mais fácil):** no PC rode `tailscale serve --bg 8080`. Ele mostra um endereço `https://seu-pc.xxxx.ts.net` com certificado válido. Abra no celular e instale.
- **No celular, via outra VPN/rede (mkcert):**
  1. Instale o [mkcert](https://github.com/FiloSottile/mkcert) no PC e rode `mkcert -install`.
  2. Na pasta do app: `mkdir certs` e `mkcert -cert-file certs/cert.pem -key-file certs/key.pem IP-DO-PC localhost`.
  3. Instale no celular a CA do mkcert (`mkcert -CAROOT` mostra onde está o `rootCA.pem`). No Android: Configurações → Segurança → Instalar certificado CA. No iPhone: instale o perfil e ative em Ajustes → Geral → Sobre → Confiança de Certificados.
  4. Rode `iniciar.bat` — o servidor sobe também em `https://IP-DO-PC:8443`.
- **Android (Chrome):** botão **⬇ Instalar** no app.
- **iPhone:** Safari → Compartilhar → **Adicionar à Tela de Início**. Notificações no iOS só funcionam com o app aberto pelo ícone (iOS 16.4+).

O que o PWA faz:
- Abre em tela cheia, sem barra do navegador, com ícone próprio e atalhos (Treinos, Chat, Importar) ao segurar o ícone.
- Funciona **offline** (o app inteiro fica em cache; só o chat precisa da VPN).
- Quando houver arquivos novos, aparece **"Nova versão disponível → Atualizar"**. Ao publicar mudanças, aumente `VERSION` no `sw.js`.
- Pede ao navegador para não apagar os dados salvos (armazenamento persistente).

## Fluxo

1. **Treinos** → escolha um treino → **Iniciar**.
2. Slides verticais (arraste para cima):
   - Visão geral: exercícios, séries e duração média (real, se já fez; estimada, se não).
   - Exercício: última vez que fez, gráfico de evolução da carga, campos de reps/peso por série (✓ conclui; se o campo estiver vazio usa o valor da última vez).
   - Descanso: timer que começa sozinho; no zero toca bipes estilo despertador, vibra e notifica. −15s / pausa / +15s / pular.
   - … repete …
   - Resumo: duração, séries, volume, comparação com o último treino e o histórico de cada exercício. **Finalizar e salvar**.
3. Fechar (✕) no meio do treino não perde nada — aparece "Continuar" na aba Treinos.

## Chat (IA local)

Aba **Chat → Conexão com a IA local**. Qualquer servidor com API compatível com OpenAI (`/v1/chat/completions`):

| Servidor | URL base |
|---|---|
| Ollama | `http://IP:11434/v1` (inicie com `OLLAMA_ORIGINS=*` e `OLLAMA_HOST=0.0.0.0`) |
| LM Studio | `http://IP:1234/v1` (ative CORS e "serve on local network") |
| llama.cpp server | `http://IP:8080/v1` |

O app envia como contexto seus treinos e as últimas sessões. Quando a IA responde com um bloco JSON de treino, aparecem os botões **Salvar** e **Salvar e iniciar**.
O código fica em `js/chat.js` (`systemPrompt()` e `send()`).

## Importar JSON

Aba **Importar**: descreva o que quer, toque em **Copiar prompt**, cole no ChatGPT e cole a resposta de volta. O app aceita a resposta com ou sem ```json.

```json
{
  "treinos": [
    {
      "nome": "Treino A - Peito e Tríceps",
      "descricao": "Hipertrofia",
      "exercicios": [
        { "nome": "Supino reto com barra", "series": 4, "repeticoes": "8-10",
          "descanso_segundos": 90, "peso_sugerido_kg": 40, "observacoes": "" }
      ]
    }
  ]
}
```

A evolução é acompanhada pelo **nome do exercício** (sem diferenciar maiúsculas e acentos), então mantenha os nomes consistentes.

## Estrutura

```
index.html            telas
css/style.css         visual (tema escuro, mobile-first)
js/store.js           dados + consultas de histórico
js/format.js          formato JSON, prompt, validação
js/player.js          slides, registro de séries, timer, resumo
js/alarm.js           bipe, vibração, notificação
js/chat.js            cliente da IA local
js/workouts.js        lista e editor de treinos
js/history.js         histórico + backup
js/import.js          aba Importar
js/pwa.js             instalação, atualização, armazenamento persistente
sw.js                 offline + clique na notificação
manifest.webmanifest  nome, ícones, atalhos do PWA
icons/                ícones PNG (Android, iPhone, maskable)
server.js             servidor estático (HTTP + HTTPS se houver certs/)
```

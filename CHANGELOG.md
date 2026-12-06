# Changelog

Todas as mudanças relevantes do projeto. Formato baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/) e [SemVer](https://semver.org/lang/pt-BR/).
A seção da versão é usada automaticamente como nota do Release no GitHub.

## [Não lançado]

## [1.0.0] - 2026-12-06

### Adicionado
- **Treino em slides verticais** (estilo TikTok/wger): visão geral → exercício → descanso → … → resumo.
- **Registro de séries** (reps e peso) preenchido com os valores da última vez; ✓ conclui a série.
- **Gráfico de evolução** da carga máxima e o recorde de cada exercício.
- **Timer de descanso** com −15s, pausa, +15s e pular; no zero toca bipes estilo despertador, vibra e notifica.
- **Resumo do treino**: duração, séries, volume, comparação com o último treino e o histórico por exercício.
- **Editor de treinos** e treino em andamento salvo automaticamente (botão "Continuar").
- **Histórico** por sessão e por exercício, além de backup e restauração em JSON.
- **Chat com IA local** compatível com a API da OpenAI (Ollama, LM Studio, llama.cpp), com streaming. As respostas com treino podem ser salvas ou iniciadas direto do chat.
- **Importar treino por JSON**, com um prompt pronto para copiar e colar no ChatGPT.
- **PWA**: instalável, funciona offline, tem atalhos no ícone e aviso de nova versão.
- **APK Android (WebView)** com recursos nativos:
  - alarme do timer pelo sistema, que toca mesmo com a tela bloqueada;
  - notificação;
  - botão voltar;
  - tela sempre acesa durante o treino;
  - backup salvo em Downloads.
- **Release automático** do APK no GitHub a cada tag `v*`.

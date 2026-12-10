# Changelog

Todas as mudanças relevantes do projeto. Formato baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/) e [SemVer](https://semver.org/lang/pt-BR/).
A seção da versão é usada automaticamente como nota do Release no GitHub.

## [Não lançado]

## [1.0.2] - 2026-12-10

### Alterado
- **Descanso entre séries.** Depois de marcar a série (✓), arraste para o descanso. Quando o timer acaba, **Resetar e voltar para a série N** leva de volta ao mesmo exercício.
- **Próximo exercício só com todas as séries marcadas.** Até lá, os slides seguintes ficam bloqueados e o descanso mostra qual é a próxima série. Para pular uma série, use **− Série**.
- O último exercício também tem descanso entre as séries, e o resumo é liberado ao terminar.
- O alarme e a notificação dizem o que vem depois: a próxima série ou o próximo exercício.

## [1.0.1] - 2026-12-06

### Adicionado
- **Formato padrão de importação** com `treinos` e `historico` no mesmo JSON. A importação junta com os dados atuais:
  - um treino com o mesmo nome é atualizado;
  - um treino já registrado no mesmo dia é ignorado;
  - séries aceitas como `{"reps": 8, "peso_kg": 80}` ou `"8x80"`.
- A prévia da importação mostra quais treinos serão atualizados e o resumo do histórico.

### Alterado
- **Ícones:** os emojis foram trocados por ícones [Lucide](https://lucide.dev), embutidos no app (funcionam offline).
- O card de treino tem ações mais compactas: Iniciar, Editar, copiar JSON e apagar.
- O histórico mostra "peso corporal" em exercícios sem carga.

### Corrigido
- Os treinos importados mantêm a ordem do arquivo.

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

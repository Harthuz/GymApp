# Changelog

Todas as mudanças relevantes do projeto. Formato baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/) e [SemVer](https://semver.org/lang/pt-BR/).
A seção da versão é usada automaticamente como nota do Release no GitHub.

## [1.4.0] - 2027-01-01

### Adicionado
- **Corrida e caminhada na esteira.** Sem GPS nem mapa: o tempo e a distância vêm dos passos, também com a tela bloqueada. Ao pausar, corrija com a distância do painel da esteira; o app ajusta a sua passada para as próximas estimativas.

### Corrigido
- **Aba Aeróbico parada em "Procurando o sinal do GPS".** O app dependia só dos satélites. Agora usa também a posição por Wi-Fi e antenas enquanto eles não respondem.
- O botão **Iniciar** não fica mais bloqueado com sinal fraco.
- Com sinal fraco ou sem sinal, a distância e o pace são **estimados pelos passos** (ou pela posição aproximada, se o celular não tiver o sensor). Quando o sinal volta, o GPS reassume sem contar o trecho duas vezes. O app pede a permissão de atividade física e marca a distância como "aprox.".
- O mapa abre na última posição conhecida, e a busca mostra quantos satélites estão visíveis.

## [1.3.0] - 2027-01-01

### Adicionado
- **Aba Aeróbico.** Grave corridas e caminhadas pelo GPS: distância, tempo, pace médio e pace atual, com o percurso desenhado no mapa.
- No APK, a gravação continua com a tela bloqueada e com o app em segundo plano. Uma notificação fica visível enquanto isso.
- Ao finalizar, veja o mapa do percurso e o pace de cada quilômetro. Os percursos contam na sequência de dias e aparecem no calendário, no backup e na sincronização.
- O banco ganhou a visão `gymapp_runs` em `sync/schema.sql`.

### Alterado
- Marcar uma série leva direto ao descanso, e o timer começa sozinho.
- A sincronização envia também os percursos, com a localização. Atualize e reinicie o serviço no computador para gravá-los.

## [1.2.0] - 2026-12-24

### Adicionado
- **Catálogo de exercícios.** Ao criar ou editar um treino, escolha um exercício já cadastrado ou crie um novo. O app avisa quando existe um parecido.
- Na lista de exercícios, filtre por **grupo muscular** e ordene por **A–Z**, **Mais recentes** ou **Menos feitos**. O grupo é deduzido do nome e pode ser corrigido em **Histórico → Exercícios**.
- Renomeie, junte ou exclua exercícios em **Histórico → Exercícios**. O nome antigo vira apelido e continua reconhecido nas importações.
- O prompt externo e o chat informam à IA os exercícios já cadastrados.
- O banco ganhou visões de exercícios, treinos, sessões e séries em `sync/schema.sql`.

### Alterado
- Dados e backups anteriores são convertidos ao abrir: variações de escrita do mesmo exercício são unidas, com o histórico.
- A sincronização envia também o catálogo. Atualize e reinicie o serviço no computador para gravá-lo.

## [1.1.0] - 2026-12-19

**Aviso de instalação para quem usa a v1.0.5** — A assinatura do APK mudou. Antes de desinstalar, abra **Histórico → Exportar tudo** e confira o arquivo JSON em Downloads. Depois de instalar a nova versão, use **Histórico → Restaurar**. Guarde o backup em local seguro, pois ele inclui configurações de IA.

### Adicionado
- Edite a sessão em andamento sem alterar o modelo. Anote cada série e registre a carga em kg, lb, quantidade de placas ou número da placa.
- Compare a média de repetições e a carga por exercício. Toque no gráfico para escolher a medida e o período.
- Toque na semana para abrir o calendário, navegar entre meses, editar uma sessão ou retomar as séries pendentes no dia original.
- Acompanhe o descanso no contador flutuante ao sair do treino.
- Envie os treinos do celular para PostgreSQL pela VPN com o [serviço opcional de sincronização](https://github.com/Harthuz/GymApp/blob/v1.1.0/sync/README.md). O app mostra o status do envio e mantém os dados locais.

## [1.0.5] - 2026-12-11

### Alterado
- **Rolagem livre entre os exercícios.** Nada fica bloqueado: dá para ver qualquer exercício a qualquer momento.
- O botão do cronômetro continua decidindo o caminho: **Resetar e voltar para a série N** se falta série, ou **Parar e ir para o próximo exercício** se todas estão marcadas.
- O descanso só começa sozinho ao chegar nele vindo do próprio exercício depois de marcar uma série nova. Só passando por ele, o timer não dispara; o ▶ inicia na mão.
- Espiar outro exercício durante o descanso não interrompe o timer, que continua no contador do topo.
- **Voltar ao treino**, no resumo, leva ao primeiro exercício com série pendente.

## [1.0.4] - 2026-12-11

### Adicionado
- **Finalizar o treino a qualquer momento.** O botão **Finalizar**, no topo do treino, leva direto ao resumo mesmo com exercícios pendentes. O resumo mostra quantas séries faltaram, e **Finalizar e salvar** guarda só as séries marcadas. **Voltar ao treino** desfaz.

## [1.0.3] - 2026-12-10

### Adicionado
- **Página inicial nova**:
  - **Sequência** de dias treinados seguidos, com o recorde e os dias da semana marcados.
  - **Próximo treino sugerido**: o treino feito há mais tempo (os nunca feitos vêm primeiro), com botão para iniciar.
  - **Estatísticas da semana e do mês**: treinos, séries, volume e tempo, comparados com o mesmo período anterior, mais o gráfico de volume por dia e o calendário do mês.
  - A lista de treinos fica recolhida no botão **Ver todos os treinos**.
- Campo opcional `modelo` no histórico importado, que liga o treino feito ao treino-modelo. Reimportar um arquivo corrige os vínculos antigos.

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

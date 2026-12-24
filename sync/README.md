# PostgreSQL pela VPN

O botão **Sincronizar agora** envia uma cópia dos modelos, histórico e sessão ativa. O serviço substitui a linha única de `gymapp_snapshot` em uma gravação atômica. O envio retorna HTTP 204 sem conteúdo. O serviço não oferece consulta ou restauração dos treinos. Exclusões locais também aparecem na próxima cópia. Use um banco por aparelho. Para preservar versões anteriores, exporte backups JSON.

Para consultar uma instalação existente, veja as [consultas SQL no Docker](../README.md#consultar-o-banco-no-docker) e o [diagnóstico de falhas](../README.md#diagnosticar-falhas-de-envio).

## Computador

Use Node.js e PostgreSQL na mesma máquina. Mantenha o PostgreSQL em `127.0.0.1`. O serviço HTTP escuta no IPv4 da VPN. Defina `SYNC_PORT=8787` para receber os envios do celular. A variável `PGPORT` indica a porta local do banco. No Docker, use a porta publicada no computador, como `5434` no exemplo do [README principal](../README.md#sincronizar-com-postgresql-pela-vpn).

Configure a VPN e o firewall para que somente o celular alcance o serviço. O acesso depende da autenticação da VPN e de um IP fixo e exclusivo por dispositivo. O serviço verifica o IP de origem da conexão e a origem do app. Evite redes com NAT compartilhado e mantenha a porta fechada para a internet. O APK usa HTTP dentro do túnel da VPN.

Exemplo em Bash para um banco novo, com um usuário administrador local autorizado a criar banco e papel. Substitua os IPs pelos da VPN. A senha solicitada por `createuser` será usada no computador.

```bash
cd sync
npm ci
createuser --pwprompt gymapp_writer
createdb gymapp
psql -v ON_ERROR_STOP=1 -d gymapp -f schema.sql
psql -d gymapp -c 'GRANT INSERT, UPDATE, SELECT (id) ON gymapp_snapshot TO gymapp_writer'
export VPN_IP=10.8.0.1 PHONE_IP=10.8.0.2 SYNC_PORT=8787
export PGUSER=gymapp_writer PGDATABASE=gymapp PGPORT=5432
read -rsp 'Senha do PostgreSQL ' PGPASSWORD
export PGPASSWORD
npm start
```

Para reiniciar, repita somente as variáveis, a leitura da senha e `npm start`. Mantenha o serviço em execução. Não coloque senhas no repositório.

## Celular

Conecte a VPN, toque em **Sincronizar** e informe o IPv4 do computador e a porta do serviço. No exemplo são `10.8.0.1` e `8787`. Toque em **Sincronizar agora**. O app mostra o horário do último envio confirmado. Após alterações ou falhas, toque novamente para reenviar. **Desconectar** remove o destino local e mantém a cópia já enviada.

Para o PWA, defina também `APP_ORIGIN` com a origem exata da página, incluindo protocolo e porta, sem barra final. Em HTTPS, configure `TLS_CERT` e `TLS_KEY` com caminhos de arquivos PEM de um certificado confiável para o IP do serviço. Use uma instância separada para atender o APK por HTTP e o PWA por HTTPS simultaneamente.

## Atualizar um banco existente

`schema.sql` pode ser executado de novo: cria o que falta e preserva os dados. Use o dono da tabela, porque `gymapp_writer` não pode criar visões.

```bash
docker exec -i dev_postgres psql -v ON_ERROR_STOP=1 -U admin -d gymapp < sync/schema.sql
systemctl --user restart gymapp-sync
```

Reinicie o serviço para ele gravar o catálogo de exercícios e depois sincronize pelo celular. O serviço continua aceitando versões antigas do app, sem o catálogo.

## Iniciar com o computador

Guarde as variáveis fora do repositório, em `~/.config/gymapp/sync.env`, com permissão `600`:

```ini
VPN_IP=10.8.0.1
PHONE_IP=10.8.0.2
SYNC_PORT=8787
PGUSER=gymapp_writer
PGDATABASE=gymapp
PGPORT=5434
PGPASSWORD=sua-senha
```

Crie `~/.config/systemd/user/gymapp-sync.service`, ajustando os caminhos do projeto e do Node (`command -v node`):

```ini
[Unit]
Description=GymApp - sincronização pela VPN
StartLimitIntervalSec=0

[Service]
WorkingDirectory=%h/GymApp/sync
EnvironmentFile=%h/.config/gymapp/sync.env
ExecStart=/usr/bin/node server.js
Restart=on-failure
RestartSec=15

[Install]
WantedBy=default.target
```

```bash
systemctl --user daemon-reload
systemctl --user enable --now gymapp-sync
```

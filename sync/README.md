# PostgreSQL pela VPN

O botão **Sincronizar agora** envia uma cópia dos modelos, histórico e sessão ativa. O serviço substitui a linha única de `gymapp_snapshot` em uma gravação atômica. Ele responde sem dados e não oferece consulta ou restauração. Exclusões locais também aparecem na próxima cópia. Use um banco por aparelho. Para preservar versões anteriores, exporte backups JSON.

## Computador

Use Node.js e PostgreSQL na mesma máquina. Mantenha o PostgreSQL em `127.0.0.1`. O serviço HTTP escuta no IPv4 da VPN e pode usar o mesmo número de porta, pois os endereços são diferentes. Se o PostgreSQL escutar em todas as interfaces, restrinja-o ao loopback antes de iniciar. Defina `SYNC_PORT` para escolher outra porta do serviço.

Configure a VPN e o firewall para que somente o celular alcance o serviço. O acesso depende da autenticação da VPN e de um IP fixo e exclusivo por dispositivo. O serviço verifica o IP de origem da conexão e a origem do app. Evite redes com NAT compartilhado e mantenha a porta fechada para a internet. O APK usa HTTP dentro do túnel da VPN.

Exemplo em Bash para um banco novo, com um usuário administrador local autorizado a criar banco e papel. Substitua os IPs pelos da VPN. A senha solicitada por `createuser` será usada no computador.

```bash
cd sync
npm ci
createuser --pwprompt gymapp_writer
createdb gymapp
psql -v ON_ERROR_STOP=1 -d gymapp -f schema.sql
psql -d gymapp -c 'GRANT INSERT, UPDATE, SELECT (id) ON gymapp_snapshot TO gymapp_writer'
export VPN_IP=10.8.0.1 PHONE_IP=10.8.0.2
export PGUSER=gymapp_writer PGDATABASE=gymapp PGPORT=5432
read -rsp 'Senha do PostgreSQL ' PGPASSWORD
export PGPASSWORD
npm start
```

Para reiniciar, repita somente as variáveis, a leitura da senha e `npm start`. Mantenha o serviço em execução. Não coloque senhas no repositório.

## Celular

Conecte a VPN, toque em **Sincronizar** e informe o IPv4 do computador e a porta do serviço. No exemplo são `10.8.0.1` e `5432`. Toque em **Sincronizar agora**. O app mostra o horário do último envio confirmado. Após alterações ou falhas, toque novamente para reenviar. **Desconectar** remove o destino local e mantém a cópia já enviada.

Para o PWA, defina também `APP_ORIGIN` com a origem exata da página, incluindo protocolo e porta, sem barra final. Em HTTPS, configure `TLS_CERT` e `TLS_KEY` com caminhos de arquivos PEM de um certificado confiável para o IP do serviço. Use uma instância separada para atender o APK por HTTP e o PWA por HTTPS simultaneamente.

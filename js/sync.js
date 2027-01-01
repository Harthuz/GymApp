// Só envia uma cópia explícita dos dados de treino. Configuração local fora dos backups.
const Sync = {
  key: STORE_KEY + '.sync',
  busy: false,

  init() {
    this.config = JSON.parse(localStorage.getItem(this.key) || '{}');
    this.previous = this.payload();
    if (Store.migrated && this.config.ip) this.config.pending = true;
    $('#syncBtn').onclick = () => this.open();
    this.update();
  },

  payload() {
    const { version, exercises, workouts, sessions, active, runs } = Store.state;
    return JSON.stringify({ version, exercises, workouts, sessions, active, runs });
  },

  changed() {
    if (!this.config?.ip) return;
    const next = this.payload();
    if (this.previous === next) return;
    this.previous = next;
    this.config.pending = true;
    this.save();
  },

  save() {
    try { localStorage.setItem(this.key, JSON.stringify(this.config)); }
    catch { toast('Sem espaço para guardar o status da sincronização.'); }
    this.update();
  },

  update() {
    const c = this.config;
    const status = this.busy ? 'Enviando…' : !c.ip ? 'Sincronizar' : c.error ? 'Falha' : c.pending ? 'Pendente' : 'Sincronizado';
    $('#syncBtn').innerHTML = ic('refresh-cw') + ' ' + status;
    if (!$('#syncStatus')) return;
    $('#syncStatus').textContent = (!c.ip ? 'Desativada' : status + ' · ' + c.ip + ':' + c.port) +
      (c.at ? '\nÚltimo envio em ' + new Date(c.at).toLocaleString('pt-BR') : '') +
      (c.error ? '\n' + c.error : '');
    $('#disconnect').classList.toggle("hidden", !c.ip);
    $$('#syncForm input, #syncForm button').forEach(b => b.disabled = this.busy);
  },

  open() {
    Panel.show('Sincronização', `<p class="muted small">Opcional · celular → PostgreSQL. Cada envio substitui a cópia remota dos exercícios, treinos, sessões, treino em andamento e percursos de corrida (com a localização). Conversas e configurações ficam neste aparelho.</p>
      <p id="syncStatus" role="status"></p>
      <form id="syncForm">
        <label>IPv4 do computador na VPN<input id="syncIp" placeholder="10.8.0.1" required value="${esc(this.config.ip)}"></label>
        <label>Porta do serviço de sincronização<input id="syncPort" type="number" min="1" max="65535" required value="${this.config.port || 8787}"></label>
        <p class="muted small">Requer o serviço GymApp no computador. Use apenas dentro da VPN.</p>
        <button class="btn primary block">Sincronizar agora</button>
        <button type="button" class="btn ghost block" id="disconnect">Desconectar</button>
      </form>`);
    $('#syncForm').onsubmit = e => {
      e.preventDefault();
      const ip = $('#syncIp').value.trim(), port = +$('#syncPort').value;
      if (ip.split('.').length !== 4 || ip.split('.').some(x => !/^(0|[1-9]\d{0,2})$/.test(x) || +x > 255)) return toast('IPv4 inválido');
      this.send(ip, port);
    };
    $('#disconnect').onclick = () => {
      this.config = {};
      this.save();
      Panel.close();
    };
    this.update();
  },

  async send(ip, port) {
    if (this.busy) return;
    this.busy = true;
    if (this.config.ip !== ip || this.config.port !== port) this.config = { ip, port };
    Object.assign(this.config, { pending: true, error: '' });
    const body = this.previous = this.payload();
    this.save();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      const protocol = window.AndroidBridge ? 'http:' : location.protocol;
      const res = await fetch(`${protocol}//${ip}:${port}/gymapp/sync`, {
        method: 'POST', redirect: 'error', credentials: 'omit', signal: controller.signal,
        headers: { 'Content-Type': 'application/json' }, body,
      });
      if (res.status !== 204) throw new Error();
      this.config.at = Date.now();
      this.config.pending = this.payload() !== body;
    } catch {
      this.config.error = 'Envio falhou. Verifique a VPN, o serviço e o banco. Os dados locais foram mantidos.';
    } finally {
      clearTimeout(timeout);
      this.busy = false;
      this.save();
    }
  },
};

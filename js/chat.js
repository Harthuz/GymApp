// Aba Chat: cliente para modelos locais com API compatível com OpenAI
// (Ollama, LM Studio, llama.cpp server, vLLM, LocalAI…)
const Chat = {
  busy: false,
  abort: null,

  chips: [
    'Crie um treino de peito e tríceps de 50 min',
    'Monte meu treino de hoje com base no histórico',
    'Treino de pernas sem agachamento livre',
    'Como está minha evolução no supino?',
  ],

  baseUrl() {
    let u = (Store.state.settings.aiUrl || '').trim().replace(/\/+$/, '');
    if (!u) return '';
    if (!/^https?:\/\//i.test(u)) u = 'http://' + u;
    try { if (new URL(u).pathname === '/') u += '/v1'; } catch (e) { /* deixa como está */ }
    return u;
  },

  headers() {
    const h = { 'Content-Type': 'application/json' };
    if (Store.state.settings.aiKey) h.Authorization = 'Bearer ' + Store.state.settings.aiKey;
    return h;
  },

  systemPrompt() {
    const s = Store.state;
    const workouts = s.workouts.map(w => `- ${w.name}: ${w.exercises.map(e => `${e.name} ${e.sets}x${e.reps}`).join(', ')}`).join('\n') || '(nenhum)';
    const recent = [...s.sessions].sort((a, b) => b.startedAt - a.startedAt).slice(0, 8).map(x =>
      `- ${fmtDate(x.startedAt, true)} ${x.workoutName}: ` + x.exercises.filter(e => e.sets.length).map(e => `${e.name} ${e.sets.map(z => `${z.weight ?? 0}kg×${z.reps ?? 0}`).join('/')}`).join('; ')
    ).join('\n') || '(nenhum)';
    return `Você é o assistente de treino de musculação do app do usuário. Responda em português do Brasil, de forma direta.
Data de hoje: ${new Date().toLocaleDateString('pt-BR')}.

Treinos cadastrados:
${workouts}

Últimas sessões (peso×reps por série):
${recent}

Quando o usuário pedir para criar, montar ou ajustar um treino, inclua na resposta UM bloco \`\`\`json com o treino no formato abaixo (o app detecta o bloco e oferece um botão para salvar). Fora do bloco, no máximo 2 frases curtas.
${FORMAT_RULES.replace('- Responda SOMENTE com um bloco JSON válido, sem texto antes ou depois.\n', '')}
Exemplo:
\`\`\`json
${JSON.stringify(FORMAT_EXAMPLE)}
\`\`\``;
  },

  render() {
    const log = $('#chatLog');
    const msgs = Store.state.chat;
    if (!msgs.length) {
      log.innerHTML = `<div class="empty">${ic('message-circle', 'ic-xl')}<br>Converse com a IA do seu computador.<br><span class="small">Peça um treino na hora, ajustes ou análise da sua evolução.</span></div>`;
    } else {
      log.innerHTML = msgs.map((m, i) => this.renderMsg(m, i)).join('');
    }
    $('#chatChips').innerHTML = this.chips.map(c => `<button class="chip">${esc(c)}</button>`).join('');
    this.updateStatus();
    this.scroll();
  },

  renderMsg(m, i) {
    if (m.role === 'error') return `<div class="msg error">${esc(m.content)}</div>`;
    let html = esc(m.content).replace(/```(?:json)?\s*([\s\S]*?)```/g, (_, code) => `<pre>${code}</pre>`);
    let actions = '';
    if (m.role === 'assistant' && !m.streaming) {
      const data = extractJSON(m.content);
      const { workouts } = data ? normalizeWorkouts(data) : { workouts: [] };
      if (workouts.length) {
        actions = `<div class="row-actions">
          <button class="btn primary sm" data-save="${i}">${ic('save')} Salvar ${workouts.length > 1 ? workouts.length + ' treinos' : 'treino'}</button>
          ${workouts.length === 1 ? `<button class="btn sm" data-savestart="${i}">${ic('play')} Salvar e iniciar</button>` : ''}
        </div>`;
      }
    }
    return `<div class="msg ${m.role}" data-i="${i}">${html || (m.streaming ? '…' : '')}${actions}</div>`;
  },

  scroll() { requestAnimationFrame(() => window.scrollTo(0, document.body.scrollHeight)); },

  updateStatus() {
    const st = Store.state.settings;
    const el = $('#aiStatus');
    if (st.aiUrl && st.aiModel) { el.textContent = st.aiModel; el.className = 'pill ok'; }
    else { el.textContent = 'não configurado'; el.className = 'pill'; }
  },

  async send(text) {
    text = text.trim();
    if (!text || this.busy) return;
    const st = Store.state.settings;
    const msgs = Store.state.chat;
    msgs.push({ role: 'user', content: text });
    if (!st.aiUrl || !st.aiModel) {
      msgs.push({ role: 'error', content: 'Configure a URL e o modelo da sua IA local em "Conexão com a IA local" (acima).' });
      $('#aiSettings').open = true;
      Store.save();
      return this.render();
    }
    const reply = { role: 'assistant', content: '', streaming: true };
    msgs.push(reply);
    this.render();
    this.setBusy(true);

    const history = msgs.filter(m => (m.role === 'user' || m.role === 'assistant') && m !== reply).slice(-16)
      .map(m => ({ role: m.role, content: m.content }));
    const body = { model: st.aiModel, messages: [{ role: 'system', content: this.systemPrompt() }, ...history], stream: true, temperature: 0.6 };

    this.abort = new AbortController();
    try {
      const res = await fetch(this.baseUrl() + '/chat/completions', { method: 'POST', headers: this.headers(), body: JSON.stringify(body), signal: this.abort.signal });
      if (!res.ok) throw new Error(`HTTP ${res.status} — ${(await res.text()).slice(0, 300)}`);
      const ct = res.headers.get('content-type') || '';
      if (res.body && ct.includes('event-stream')) {
        const reader = res.body.getReader();
        const dec = new TextDecoder();
        let buf = '';
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          buf += dec.decode(value, { stream: true });
          const lines = buf.split('\n');
          buf = lines.pop();
          for (const line of lines) {
            const l = line.trim();
            if (!l.startsWith('data:')) continue;
            const payload = l.slice(5).trim();
            if (payload === '[DONE]') continue;
            try {
              const j = JSON.parse(payload);
              const d = j.choices?.[0]?.delta?.content ?? j.choices?.[0]?.message?.content ?? '';
              if (d) { reply.content += d; this.updateLast(reply); }
            } catch (e) { /* linha parcial */ }
          }
        }
      } else {
        const j = await res.json();
        reply.content = j.choices?.[0]?.message?.content ?? j.message?.content ?? JSON.stringify(j);
      }
    } catch (err) {
      if (err.name !== 'AbortError') {
        msgs.push({ role: 'error', content: `Não consegui falar com a IA (${err.message}). Confira a URL, se a VPN está conectada e se o servidor permite CORS.` });
      }
    }
    reply.content = reply.content.replace(/<think>[\s\S]*?<\/think>\s*/g, ''); // remove raciocínio de modelos tipo deepseek/qwen
    delete reply.streaming;
    if (!reply.content) msgs.splice(msgs.indexOf(reply), 1);
    Store.save();
    this.setBusy(false);
    this.render();
  },

  updateLast(reply) {
    const i = Store.state.chat.indexOf(reply);
    const el = $(`#chatLog .msg[data-i="${i}"]`);
    if (el) el.outerHTML = this.renderMsg(reply, i);
    this.scroll();
  },

  setBusy(b) {
    this.busy = b;
    $('#chatSend').textContent = b ? 'Parar' : 'Enviar';
    $('#chatSend').classList.toggle('primary', !b);
  },

  saveFrom(i, start) {
    const data = extractJSON(Store.state.chat[i].content);
    const parsed = normalizeImport(data);
    Importer.run(parsed);
    Workouts.render();
    const first = parsed.workouts[0] && Store.state.workouts.find(w => normName(w.name) === normName(parsed.workouts[0].name));
    if (start && first) { App.go('treinos'); Player.start(first.id); }
  },

  bind() {
    const st = Store.state.settings;
    $('#aiUrl').value = st.aiUrl || '';
    $('#aiModel').value = st.aiModel || '';
    $('#aiKey').value = st.aiKey || '';
    if (!st.aiUrl) $('#aiSettings').open = true;

    $('#btnAiSave').onclick = () => {
      st.aiUrl = $('#aiUrl').value.trim();
      st.aiModel = $('#aiModel').value.trim();
      st.aiKey = $('#aiKey').value.trim();
      Store.save();
      this.updateStatus();
      toast('Configuração salva');
      $('#aiSettings').open = false;
    };
    $('#btnAiTest').onclick = async () => {
      st.aiUrl = $('#aiUrl').value.trim(); st.aiKey = $('#aiKey').value.trim();
      if (!st.aiUrl) return toast('Informe a URL');
      try {
        const res = await fetch(this.baseUrl() + '/models', { headers: this.headers() });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const j = await res.json();
        const models = (j.data || j.models || []).map(m => m.id || m.name).filter(Boolean);
        toast(models.length ? `Conectado! ${models.length} modelo(s)` : 'Conectado!', 3000);
        if (models.length && !$('#aiModel').value) $('#aiModel').value = models[0];
        if (models.length) $('#aiModel').setAttribute('list', 'modelList');
        let dl = $('#modelList');
        if (!dl) { dl = document.createElement('datalist'); dl.id = 'modelList'; document.body.appendChild(dl); }
        dl.innerHTML = models.map(m => `<option value="${esc(m)}">`).join('');
      } catch (err) {
        toast('Falhou: ' + err.message + ' (CORS/VPN?)', 3500);
      }
    };
    $('#btnChatClear').onclick = () => { Store.state.chat = []; Store.save(); this.render(); };

    $('#chatForm').onsubmit = e => {
      e.preventDefault();
      if (this.busy) { this.abort?.abort(); return; }
      const v = $('#chatInput').value;
      $('#chatInput').value = '';
      $('#chatInput').style.height = '';
      this.send(v);
    };
    $('#chatInput').addEventListener('keydown', e => {
      if (e.key === 'Enter' && !e.shiftKey && window.matchMedia('(pointer:fine)').matches) { e.preventDefault(); $('#chatForm').requestSubmit(); }
    });
    $('#chatInput').addEventListener('input', e => { e.target.style.height = 'auto'; e.target.style.height = Math.min(e.target.scrollHeight, 140) + 'px'; });
    $('#chatChips').onclick = e => { const c = e.target.closest('.chip'); if (c) this.send(c.textContent); };
    $('#chatLog').onclick = e => {
      const s = e.target.closest('[data-save]'), ss = e.target.closest('[data-savestart]');
      if (s) this.saveFrom(+s.dataset.save, false);
      if (ss) this.saveFrom(+ss.dataset.savestart, true);
    };
  },
};

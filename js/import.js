// Aba Importar: prompt copiável + importação de JSON no formato padrão
// { "treinos": [...], "historico": [...] } — os dois opcionais; junta com os dados atuais.
const Importer = {
  pending: null, // { workouts, sessions }

  render() {
    $('#promptPreview').textContent = buildExternalPrompt($('#promptGoal').value);
  },

  validate() {
    const text = $('#importText').value;
    const out = $('#importPreview');
    this.pending = null;
    $('#btnImport').disabled = true;
    if (!text.trim()) { out.innerHTML = ''; return; }
    const data = extractJSON(text);
    if (!data) { out.innerHTML = `<div class="import-err">${ic('x')} Não encontrei um JSON válido no texto colado.</div>`; return; }
    const { workouts, sessions, errors } = normalizeImport(data);
    this.pending = { workouts, sessions };

    const exists = n => Store.state.workouts.some(w => normName(w.name) === normName(n));
    let html = workouts.map(w => `<div class="import-ok"><b>${esc(w.name)}</b>${exists(w.name) ? ' <span class="pill">atualiza</span>' : ''}
      <div class="muted small">${w.exercises.map(e => `${esc(e.name)} ${e.sets}×${esc(e.reps)}`).join(' · ')}</div></div>`).join('');
    if (sessions.length) {
      const sorted = [...sessions].sort((a, b) => a.startedAt - b.startedAt);
      const nSets = sessions.reduce((a, s) => a + s.exercises.reduce((b, e) => b + e.sets.length, 0), 0);
      html += `<div class="import-ok"><b>${ic('chart-line')} Histórico: ${sessions.length} treino(s), ${nSets} séries</b>
        <div class="muted small">${fmtDate(sorted[0].startedAt, true)} a ${fmtDate(sorted[sorted.length - 1].startedAt, true)} · treinos do mesmo dia já registrados são ignorados</div></div>`;
    }
    const names = new Map([...workouts, ...sessions].flatMap(w => w.exercises).map(e => [exerciseKey(e.name), e.name]));
    const fresh = [...names.values()].filter(n => !Exercises.find(n));
    if (fresh.length) {
      html += `<div class="import-ok"><b>${ic('plus')} ${fresh.length} exercício(s) novo(s) no catálogo</b>
        <div class="muted small">${fresh.map(n => { const s = Exercises.similar(n)[0]; return esc(n) + (s ? ` (parecido com ${esc(s.name)})` : ''); }).join(' · ')}</div></div>`;
    }
    html += errors.map(e => `<div class="import-err">${esc(e)}</div>`).join('');
    out.innerHTML = html;

    const parts = [];
    if (workouts.length) parts.push(workouts.length > 1 ? `${workouts.length} treinos` : '1 treino');
    if (sessions.length) parts.push('histórico');
    $('#btnImport').disabled = !parts.length;
    $('#btnImport').innerHTML = `${ic('download')} Importar ${parts.join(' + ') || ''}`;
  },

  run(data) {
    const r = Store.importData(data);
    const msg = [];
    if (r.added) msg.push(`${r.added} treino(s) novo(s)`);
    if (r.updated) msg.push(`${r.updated} atualizado(s)`);
    if (r.sessionsAdded) msg.push(`${r.sessionsAdded} sessão(ões) no histórico`);
    if (r.sessionsSkipped) msg.push(`${r.sessionsSkipped} já existia(m)`);
    toast(msg.join(' · ') || 'Nada para importar', 3500);
    return r;
  },

  bind() {
    $('#promptGoal').addEventListener('input', () => this.render());
    $('#btnCopyPrompt').onclick = async () => {
      const ok = await copyText(buildExternalPrompt($('#promptGoal').value));
      toast(ok ? 'Prompt copiado! Cole no ChatGPT' : 'Não consegui copiar — selecione o texto manualmente');
    };
    $('#importText').addEventListener('input', () => this.validate());
    $('#btnPaste').onclick = async () => {
      try {
        $('#importText').value = window.AndroidBridge ? AndroidBridge.readClipboard() : await navigator.clipboard.readText();
        this.validate();
      } catch (e) {
        toast('Sem acesso à área de transferência — cole manualmente');
        $('#importText').focus();
      }
    };
    $('#fileImport').onchange = async e => {
      const f = e.target.files[0];
      if (!f) return;
      $('#importText').value = await f.text();
      this.validate();
      e.target.value = '';
    };
    $('#btnImport').onclick = () => {
      if (!this.pending) return;
      this.run(this.pending);
      this.pending = null;
      $('#importText').value = '';
      $('#importPreview').innerHTML = '';
      $('#btnImport').disabled = true;
      App.go('treinos');
    };
  },
};

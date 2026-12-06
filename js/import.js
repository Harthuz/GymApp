// Aba Importar: prompt copiável + importação de JSON
const Importer = {
  pending: [],

  render() {
    $('#promptPreview').textContent = buildExternalPrompt($('#promptGoal').value);
  },

  validate() {
    const text = $('#importText').value;
    const out = $('#importPreview');
    this.pending = [];
    $('#btnImport').disabled = true;
    if (!text.trim()) { out.innerHTML = ''; return; }
    const data = extractJSON(text);
    if (!data) { out.innerHTML = `<div class="import-err">Não encontrei um JSON válido no texto colado.</div>`; return; }
    const { workouts, errors } = normalizeWorkouts(data);
    this.pending = workouts;
    out.innerHTML =
      workouts.map(w => `<div class="import-ok"><b>${esc(w.name)}</b><div class="muted small">${w.exercises.map(e => `${esc(e.name)} ${e.sets}×${esc(e.reps)}`).join(' · ')}</div></div>`).join('') +
      errors.map(e => `<div class="import-err">⚠ ${esc(e)}</div>`).join('');
    $('#btnImport').disabled = !workouts.length;
    $('#btnImport').textContent = workouts.length > 1 ? `Importar ${workouts.length} treinos` : 'Importar treino';
  },

  bind() {
    $('#promptGoal').addEventListener('input', () => this.render());
    $('#btnCopyPrompt').onclick = async () => {
      const ok = await copyText(buildExternalPrompt($('#promptGoal').value));
      toast(ok ? 'Prompt copiado! Cole no ChatGPT 👍' : 'Não consegui copiar — selecione o texto manualmente');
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
      if (!this.pending.length) return;
      this.pending.forEach(w => Store.upsertWorkout(w));
      toast(`${this.pending.length} treino(s) importado(s)`);
      this.pending = [];
      $('#importText').value = '';
      $('#importPreview').innerHTML = '';
      $('#btnImport').disabled = true;
      App.go('treinos');
    };
  },
};

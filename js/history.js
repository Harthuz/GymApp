// Aba Histórico
const History = {
  mode: 'sessoes',

  sessionCard(s, expanded = false) {
    const stats = Home.sessionStats([s]);
    return `<details class="card hist-item" ${expanded ? 'open' : ''} data-id="${esc(s.id)}">
      <summary><div><b>${esc(s.workoutName)}</b><div class="muted small">${fmtDateLong(s.startedAt)} · ${fmtMin(stats.secs)} · ${stats.sets} séries · ${fmtVol(stats.volume)}</div></div>${ic('chevron-down', 'chev')}</summary>
      <div style="margin-top:10px">
        ${s.exercises.map(e => `<div><b class="small">${esc(e.name)}</b>
          <div class="sets">${e.sets.map(x => fmtSet(x) + (x.note ? ' · ' + esc(x.note) : '')).join('<br>')}
          ${e.pending?.length ? '<br>' + e.pending.length + ' pendente(s)' : ''}</div></div>`).join('')}
        <div class="row-actions"><button class="btn sm" data-session="edit">Editar</button>
        <button class="btn sm primary" data-session="resume">Retomar treino</button>
        ${expanded ? '' : '<button class="btn sm danger" data-del>Apagar sessão</button>'}</div>
      </div></details>`;
  },

  render() {
    $$('[data-hist]').forEach(b => b.classList.toggle('active', b.dataset.hist === this.mode));
    const el = $('#histContent');
    const sessions = [...Store.state.sessions].sort((a, b) => b.startedAt - a.startedAt);
    if (!sessions.length) {
      el.innerHTML = `<div class="empty">Nenhum treino finalizado ainda.</div>`;
      return;
    }
    if (this.mode === 'sessoes') {
      const week = sessions.filter(s => s.startedAt > Date.now() - 7 * 864e5).length;
      const totalVol = sessions.reduce((a, s) => a + s.exercises.reduce((b, e) => b + setStats(e.sets).volume, 0), 0);
      el.innerHTML = `<div class="kpis">
          <div class="kpi"><b>${sessions.length}</b><span>treinos</span></div>
          <div class="kpi"><b>${week}</b><span>últimos 7 dias</span></div>
          <div class="kpi"><b>${(totalVol / 1000).toFixed(1).replace('.', ',')}t</b><span>volume total</span></div>
        </div>` + sessions.map(s => this.sessionCard(s)).join('');
    } else {
      // agrupa por exercício
      const names = new Map();
      for (const s of sessions) for (const e of s.exercises) if (e.sets.length) {
        const k = normName(e.name);
        if (!names.has(k)) names.set(k, e.name);
      }
      el.innerHTML = [...names.values()].sort((a, b) => a.localeCompare(b, 'pt-BR')).map(n => {
        const recent = Store.exerciseHistory(n).at(-1);
        const unit = unitOf(recent.sets.at(-1));
        const h = Store.exerciseHistory(n, Infinity, unit);
        const last = h[h.length - 1];
        const ws = h.map(x => x.max).filter(v => v != null);
        const pr = ws.length ? `recorde ${fmtKg(Math.max(...ws))} ${UNITS[unit]}` : 'sem carga';
        return `<details class="card hist-item"><summary><div><b>${esc(n)}</b><div class="muted small">${h.length} ${h.length === 1 ? 'registro' : 'registros'} · ${pr} · último ${fmtDate(last.ts)}</div></div>${ic('chevron-down', 'chev')}</summary>
          <div style="margin-top:10px"><button class="chart-wrap progress-chart" data-name="${esc(n)}" data-unit="${unit}">${Progress.graph(h, 'max', unit, 120, 20)}Ver progressão detalhada ›</button>
          <div class="hist-rows">${h.slice(-6).reverse().map(x => `<div><span>${fmtDate(x.ts)}</span><span>${x.sets.map(fmtSet).join(' · ')}</span></div>`).join('')}</div></div></details>`;
      }).join('');
    }
  },

  bind() {
    $$('[data-hist]').forEach(b => b.onclick = () => { this.mode = b.dataset.hist; this.render(); });
    document.addEventListener('click', e => {
      const action = e.target.closest('[data-session]');
      if (action) Sessions.reopen(action.closest('[data-id]').dataset.id, action.dataset.session === 'edit');
      const chart = e.target.closest('[data-name][data-unit]');
      if (chart) Progress.open(chart.dataset.name, chart.dataset.unit);
    });
    $('#histContent').onclick = e => {
      const del = e.target.closest('[data-del]');
      const id = del?.closest('[data-id]').dataset.id;
      if (id && Store.state.active?.id === id) return toast('Esta sessão está em andamento.');
      if (del && confirm('Apagar esta sessão do histórico?')) {
        Store.state.sessions = Store.state.sessions.filter(s => s.id !== id);
        Store.save();
        this.render();
      }
    };
    $('#btnExport').onclick = () => {
      const data = { ...Store.state, chat: undefined, exportedAt: new Date().toISOString() };
      download(`treino-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(data, null, 2));
    };
    $('#fileRestore').onchange = async e => {
      const f = e.target.files[0];
      if (!f) return;
      try {
        const data = JSON.parse(await f.text());
        if (!Array.isArray(data.workouts) || !Array.isArray(data.sessions)) throw new Error('Arquivo não é um backup deste app');
        if (!confirm(`Restaurar backup com ${data.workouts.length} treinos e ${data.sessions.length} sessões? Isso substitui os dados atuais.`)) return;
        Player.stopTimer();
        Store.state = Object.assign(Store.defaults(), data, { chat: Store.state.chat, settings: data.settings || Store.state.settings });
        Store.save();
        Player.restoreTimer();
        App.refresh();
        toast('Backup restaurado');
      } catch (err) {
        toast('Erro: ' + err.message);
      }
      e.target.value = '';
    };
  },
};

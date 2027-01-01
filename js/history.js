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
    if (!sessions.length && (this.mode === 'sessoes' || !Exercises.list.length)) {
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
      el.innerHTML = [...Exercises.list].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')).map(x => {
        const { id, name: n, aliases } = x, group = Exercises.groupOf(x);
        const recent = Store.exerciseHistory(n).at(-1);
        const manage = `${aliases.length ? `<p class="muted small">Também conhecido como: ${esc(aliases.join(', '))}</p>` : ''}
          <label class="small">Grupo muscular<select data-exgroup="${esc(id)}">${EX_GROUPS.map(g => `<option${g === group ? ' selected' : ''}>${g}</option>`).join('')}</select></label>
          <div class="row-actions" data-exercise="${esc(id)}"><button class="btn sm" data-exact="rename">Renomear</button>
          <button class="btn sm" data-exact="merge">Juntar com outro</button>
          ${Exercises.usage(id).any ? '' : '<button class="btn sm danger" data-exact="remove">Excluir</button>'}</div>`;
        if (!recent) {
          return `<details class="card hist-item"><summary><div><b>${esc(n)}</b><div class="muted small">sem registros</div></div>${ic('chevron-down', 'chev')}</summary>${manage}</details>`;
        }
        const unit = unitOf(recent.sets.at(-1));
        const h = Store.exerciseHistory(n, Infinity, unit);
        const last = h[h.length - 1];
        const ws = h.map(x => x.max).filter(v => v != null);
        const pr = ws.length ? `recorde ${fmtKg(Math.max(...ws))} ${UNITS[unit]}` : 'sem carga';
        return `<details class="card hist-item"><summary><div><b>${esc(n)}</b><div class="muted small">${h.length} ${h.length === 1 ? 'registro' : 'registros'} · ${pr} · último ${fmtDate(last.ts)}</div></div>${ic('chevron-down', 'chev')}</summary>
          <div style="margin-top:10px"><button class="chart-wrap progress-chart" data-name="${esc(n)}" data-unit="${unit}">${Progress.graph(h, 'max', unit, 120, 20)}Ver progressão detalhada ›</button>
          <div class="hist-rows">${h.slice(-6).reverse().map(x => `<div><span>${fmtDate(x.ts)}</span><span>${x.sets.map(fmtSet).join(' · ')}</span></div>`).join('')}</div>${manage}</div></details>`;
      }).join('');
    }
  },

  manage(action, id) {
    const x = Exercises.get(id);
    const done = msg => { Store.save(); this.render(); toast(msg); };
    if (action === 'rename') {
      const name = prompt('Novo nome (muda também nos treinos e no histórico)', x.name);
      if (name && Exercises.rename(id, name)) done('Exercício renomeado');
    }
    if (action === 'remove' && confirm(`Excluir "${x.name}" do catálogo?`) && Exercises.remove(id)) done('Exercício excluído');
    if (action === 'merge') {
      Exercises.pick({ title: `Juntar "${x.name}" com…`, allowCreate: false, exclude: id, onPick: to => {
        if (!confirm(`Passar os treinos e o histórico de "${x.name}" para "${to.name}"? Não dá para desfazer.`)) return;
        if (Exercises.merge(id, to.id)) done('Exercícios unidos');
      } });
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
      const act = e.target.closest('[data-exact]');
      if (act) return this.manage(act.dataset.exact, act.closest('[data-exercise]').dataset.exercise);
      const del = e.target.closest('[data-del]');
      const id = del?.closest('[data-id]').dataset.id;
      if (id && Store.state.active?.id === id) return toast('Esta sessão está em andamento.');
      if (del && confirm('Apagar esta sessão do histórico?')) {
        Store.state.sessions = Store.state.sessions.filter(s => s.id !== id);
        Store.save();
        this.render();
      }
    };
    $('#histContent').onchange = e => {
      const id = e.target.dataset.exgroup;
      if (!id) return;
      Exercises.get(id).group = e.target.value;
      Store.save();
      toast('Grupo muscular alterado');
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
        if (!confirm(`Restaurar backup com ${data.workouts.length} treinos e ${data.sessions.length} sessões${data.runs ? ` e ${data.runs.length} percursos` : ''}? Isso substitui os dados atuais.`)) return;
        Player.stopTimer();
        Store.state = Object.assign(Store.defaults(), { runs: Store.state.runs }, data, { chat: Store.state.chat, settings: data.settings || Store.state.settings });
        Exercises.migrate(Store.state);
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

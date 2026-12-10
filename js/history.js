// Aba Histórico
const History = {
  mode: 'sessoes',

  render() {
    $$('.seg-btn').forEach(b => b.classList.toggle('active', b.dataset.hist === this.mode));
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
        </div>` + sessions.map(s => {
        const vol = s.exercises.reduce((a, e) => a + setStats(e.sets).volume, 0);
        const sets = s.exercises.reduce((a, e) => a + e.sets.length, 0);
        return `<details class="card hist-item" data-id="${s.id}">
          <summary><div><b>${esc(s.workoutName)}</b><div class="muted small">${fmtDateLong(s.startedAt)} · ${fmtMin((s.finishedAt - s.startedAt) / 1000)} · ${sets} séries · ${Math.round(vol)}kg</div></div>${ic('chevron-down', 'chev')}</summary>
          <div style="margin-top:10px">
            ${s.exercises.filter(e => e.sets.length).map(e => `<div><b class="small">${esc(e.name)}</b><div class="sets">${e.sets.map(x => `${fmtKg(x.weight)}kg×${x.reps ?? '–'}`).join(' · ')}</div></div>`).join('')}
            <button class="btn sm danger" data-del="${s.id}">${ic('trash-2')} Apagar sessão</button>
          </div></details>`;
      }).join('');
    } else {
      // agrupa por exercício
      const names = new Map();
      for (const s of sessions) for (const e of s.exercises) if (e.sets.length) {
        const k = normName(e.name);
        if (!names.has(k)) names.set(k, e.name);
      }
      el.innerHTML = [...names.values()].sort((a, b) => a.localeCompare(b, 'pt-BR')).map(n => {
        const h = Store.exerciseHistory(n);
        const last = h[h.length - 1];
        const ws = h.map(x => x.max).filter(v => v != null);
        const pr = ws.length ? `recorde ${fmtKg(Math.max(...ws))}kg` : 'peso corporal';
        return `<details class="card hist-item"><summary><div><b>${esc(n)}</b><div class="muted small">${h.length} ${h.length === 1 ? 'registro' : 'registros'} · ${pr} · último ${fmtDate(last.ts)}</div></div>${ic('chevron-down', 'chev')}</summary>
          <div style="margin-top:10px">${lineChart(h.map(x => ({ label: fmtDate(x.ts), value: x.max })), { unit: 'kg', height: 120, max: 20 })}
          <div class="hist-rows">${h.slice(-6).reverse().map(x => `<div><span>${fmtDate(x.ts)}</span><span>${x.sets.map(s => `${fmtKg(s.weight)}×${s.reps ?? '–'}`).join(' · ')}</span></div>`).join('')}</div></div></details>`;
      }).join('');
    }
  },

  bind() {
    $$('.seg-btn').forEach(b => b.onclick = () => { this.mode = b.dataset.hist; this.render(); });
    $('#histContent').onclick = e => {
      const del = e.target.closest('[data-del]');
      if (del && confirm('Apagar esta sessão do histórico?')) {
        Store.state.sessions = Store.state.sessions.filter(s => s.id !== del.dataset.del);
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
        Store.state = Object.assign(Store.defaults(), data, { chat: Store.state.chat, settings: data.settings || Store.state.settings });
        Store.save();
        App.refresh();
        toast('Backup restaurado');
      } catch (err) {
        toast('Erro: ' + err.message);
      }
      e.target.value = '';
    };
  },
};

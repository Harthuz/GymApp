// Aba Treinos: lista + editor
const Workouts = {
  editing: null,

  render() {
    const s = Store.state;
    const banner = $('#activeBanner');
    if (s.active) {
      const done = s.active.logs.flat().filter(x => x.done).length;
      banner.innerHTML = `<div class="banner">
        <div><b>${esc(s.active.workoutName)}</b><div class="muted small">Em andamento · ${done} séries feitas · ${fmtClock(Sessions.elapsed(s.active) / 1000)}</div></div>
        <button class="btn primary sm" data-act="resume">${ic('play')} Continuar</button></div>`;
    } else banner.innerHTML = '';

    Home.render();
    const list = $('#workoutList'), tog = $('#btnToggleList');
    const open = !!s.settings.listOpen || !s.workouts.length;
    list.classList.toggle('hidden', !open);
    tog.classList.toggle('hidden', !s.workouts.length);
    tog.setAttribute('aria-expanded', open);
    tog.innerHTML = `${ic('list')} ${open ? 'Ocultar treinos' : `Ver todos os treinos (${s.workouts.length})`} ${ic(open ? 'chevron-up' : 'chevron-down')}`;
    if (!s.workouts.length) {
      list.innerHTML = `<div class="empty">Nenhum treino ainda.<br>Crie um, peça para a IA ou importe um JSON.</div>`;
      return;
    }
    list.innerHTML = s.workouts.map(w => {
      const avg = Store.avgDuration(w.id);
      const dur = avg ? `~${fmtMin(avg)} (média real)` : `~${fmtMin(estimateDuration(w))} (estimado)`;
      const last = Store.lastSessionOf(w.id);
      const sets = w.exercises.reduce((a, e) => a + (e.sets || 0), 0);
      return `<div class="card wcard" data-id="${w.id}">
        <h3>${esc(w.name)}</h3>
        <div class="meta">${w.exercises.length} exercícios · ${sets} séries · ${dur}${last ? ` · último: ${fmtDate(last.startedAt)}` : ''}</div>
        ${w.description ? `<p class="muted small" style="margin:-4px 0 8px">${esc(w.description)}</p>` : ''}
        <ul>${w.exercises.slice(0, 6).map(e => `<li>${esc(e.name)} <span class="muted">${e.sets}×${esc(e.reps)}</span></li>`).join('')}${w.exercises.length > 6 ? `<li class="muted">+${w.exercises.length - 6}…</li>` : ''}</ul>
        <div class="row-actions">
          <button class="btn primary" data-act="start">${ic('play')} Iniciar</button>
          <button class="btn" data-act="edit">${ic('pencil')} Editar</button>
          <button class="btn" data-act="json" aria-label="Copiar JSON" title="Copiar JSON">${ic('braces')}</button>
          <button class="btn danger" data-act="del" aria-label="Apagar">${ic('trash-2')}</button>
        </div></div>`;
    }).join('');
  },

  bind() {
    $('#btnNewWorkout').onclick = () => this.openEditor(null);
    $('#btnToggleList').onclick = () => {
      Store.state.settings.listOpen = !Store.state.settings.listOpen;
      Store.save();
      this.render();
    };
    $('#btnAiWorkout').onclick = () => {
      App.go('chat');
      $('#chatInput').value = 'Crie um treino para hoje de ';
      $('#chatInput').focus();
    };
    $('#activeBanner').onclick = e => { if (e.target.closest('[data-act="resume"]')) Player.resume(); };
    $('#workoutList').onclick = async e => {
      const btn = e.target.closest('[data-act]');
      if (!btn) return;
      const id = btn.closest('[data-id]').dataset.id;
      const w = Store.workout(id);
      switch (btn.dataset.act) {
        case 'start': Player.start(id); break;
        case 'edit': this.openEditor(w); break;
        case 'json':
          await copyText(JSON.stringify({ treinos: [workoutToJSON(w)] }, null, 2));
          toast('JSON do treino copiado');
          break;
        case 'del':
          if (confirm(`Apagar "${w.name}"? O histórico das sessões continua salvo.`)) { Store.deleteWorkout(id); this.render(); }
          break;
      }
    };

    $('#btnEditorClose').onclick = () => this.closeEditor();
    $('#editor').onclick = e => { if (e.target.id === 'editor') this.closeEditor(); };
    $('#btnAddEx').onclick = () => {
      this.collect();
      Exercises.pick({ title: 'Adicionar exercício', onPick: x => {
        this.editing.exercises.push({ exerciseId: x.id, name: x.name, unit: Exercises.lastUnit(x.id), sets: 3, reps: '10', rest: 90, weight: null, notes: '' });
        this.renderEditorExercises();
        $('#edExercises').lastElementChild.scrollIntoView({ block: 'nearest' });
      } });
    };
    $('#edExercises').onclick = e => {
      const btn = e.target.closest('[data-ex]');
      if (!btn) return;
      this.collect();
      const i = +btn.closest('.ex-edit').dataset.i;
      const arr = this.editing.exercises;
      if (btn.dataset.ex === 'swap') {
        return Exercises.pick({ title: 'Trocar exercício', onPick: x => {
          Object.assign(arr[i], { exerciseId: x.id, name: x.name });
          this.renderEditorExercises();
        } });
      }
      if (btn.dataset.ex === 'up' && i > 0) [arr[i - 1], arr[i]] = [arr[i], arr[i - 1]];
      if (btn.dataset.ex === 'down' && i < arr.length - 1) [arr[i + 1], arr[i]] = [arr[i], arr[i + 1]];
      if (btn.dataset.ex === 'rm') arr.splice(i, 1);
      this.renderEditorExercises();
    };
    $('#btnEditorSave').onclick = () => {
      this.collect();
      const w = this.editing;
      const valid = w.exercises;
      if (!w.name.trim()) return toast('Dê um nome ao treino');
      if (!valid.length) return toast('Adicione pelo menos um exercício');
      if (this.session) return Sessions.apply({ ...w, exercises: valid });
      w.exercises = valid;
      Store.upsertWorkout(w);
      this.closeEditor();
      this.render();
      toast('Treino salvo');
    };
  },

  openEditor(w, session = false) {
    this.session = session;
    $('#btnEditorSave').textContent = session ? 'Aplicar só nesta sessão' : 'Salvar treino';
    this.editing = w ? JSON.parse(JSON.stringify(w)) : { id: uid(), name: '', description: '', createdAt: Date.now(), exercises: [] };
    $('#editorTitle').textContent = session ? 'Editar sessão' : w ? 'Editar treino' : 'Novo treino';
    $('#edName').value = this.editing.name;
    $('#edDesc').value = this.editing.description || '';
    this.renderEditorExercises();
    $('#editor').classList.remove('hidden');
  },

  closeEditor() { $('#editor').classList.add('hidden'); this.editing = null; },

  renderEditorExercises() {
    if (!this.editing.exercises.length) {
      $('#edExercises').innerHTML = '<p class="muted small">Escolha exercícios já cadastrados ou crie novos.</p>';
      return;
    }
    $('#edExercises').innerHTML = this.editing.exercises.map((e, i) => `
      <div class="ex-edit" data-i="${i}">
        <div class="head">
          <button class="ex-pick" data-ex="swap" title="Trocar exercício"><span>${esc(e.name)}</span>${ic('chevron-down')}</button>
          <button class="icon-btn" data-ex="up" title="Subir">${ic('arrow-up')}</button>
          <button class="icon-btn" data-ex="down" title="Descer">${ic('arrow-down')}</button>
          <button class="icon-btn" data-ex="rm" title="Remover">${ic('x')}</button>
        </div>
        <div class="grid">
          <label>Séries<input class="ex-sets" inputmode="numeric" value="${e.sets}" /></label>
          <label>Reps<input class="ex-reps" value="${esc(e.reps)}" /></label>
          <label>Desc. (s)<input class="ex-rest" inputmode="numeric" value="${e.rest}" /></label>
          <label>Carga<input class="ex-weight" inputmode="decimal" value="${e.weight ?? ''}" /></label>
        </div>
        <label>Unidade<select class="ex-unit">${unitOptions(e)}</select></label>
        <label>Observações<input class="ex-notes" value="${esc(e.notes || '')}" /></label>
      </div>`).join('');
  },

  collect() {
    const w = this.editing;
    w.name = $('#edName').value.trim();
    w.description = $('#edDesc').value.trim();
    w.exercises = $$('#edExercises .ex-edit').map(el => ({
      source: w.exercises[+el.dataset.i]?.source,
      unit: $('.ex-unit', el).value,
      exerciseId: w.exercises[+el.dataset.i].exerciseId,
      name: w.exercises[+el.dataset.i].name,
      sets: Math.min(100, Math.max(1, parseInt($('.ex-sets', el).value, 10) || 3)),
      reps: $('.ex-reps', el).value.trim() || '10',
      rest: Math.max(0, parseInt($('.ex-rest', el).value, 10) || 90),
      weight: num($('.ex-weight', el).value),
      notes: $('.ex-notes', el).value.trim(),
    }));
  },
};

// A sessão guarda a prescrição usada no dia. Apenas as séries feitas entram nas estatísticas.
const Sessions = {
  blank(e) { return { reps: null, weight: null, unit: unitOf(e), done: false, note: '' }; },

  elapsed(a) {
    return (a.elapsedMs || 0) + (a.editOnly ? 0 : Math.max(0, Date.now() - (a.resumedAt ?? a.startedAt)));
  },

  snapshot(a) {
    return {
      id: a.id, workoutId: a.workoutId, workoutName: a.workoutName, description: a.description,
      startedAt: a.startedAt, finishedAt: a.startedAt + this.elapsed(a),
      exercises: a.exercises.map((e, i) => {
        const rows = a.logs[i].map((s, index) => ({ ...s, index }));
        return { ...e, targetSets: rows.length, sets: rows.filter(s => s.done), pending: rows.filter(s => !s.done) };
      }),
    };
  },

  reopen(id, editOnly) {
    const state = Store.state, session = state.sessions.find(s => s.id === id);
    if (!session) return;
    if (state.active && state.active.id !== id) return toast('Finalize ou descarte o treino em andamento primeiro.');
    Panel.close();
    if (state.active) {
      if (!editOnly && state.active.editOnly) {
        state.active.editOnly = false;
        state.active.resumedAt = Date.now();
        Store.save();
      }
      return Player.resume();
    }
    const template = Store.workout(session.workoutId);
    const exercises = [], logs = [];
    for (const { sets, pending = [], targetSets, ...plan } of session.exercises) {
      // Sessões antigas só guardavam nome e séries concluídas.
      const old = !targetSets && template?.exercises.find(e => normName(e.name) === normName(plan.name));
      const e = { reps: '10', rest: 90, ...old, ...plan,
        unit: unitOf(plan.unit ? plan : sets[0] || old),
        sets: targetSets || Math.max(sets.length, old?.sets || 1) };
      const log = Array.from({ length: e.sets }, () => this.blank(e));
      sets.forEach((s, k) => { log[s.index ?? k] = { ...s, done: true }; });
      pending.forEach(s => { log[s.index] = { ...s, done: false }; });
      logs.push(log);
      exercises.push(e);
    }
    state.active = { id, workoutId: session.workoutId, workoutName: session.workoutName,
      startedAt: session.startedAt, description: session.description || '', exercises, logs,
      elapsedMs: Math.max(0, session.finishedAt - session.startedAt), resumedAt: Date.now(), editOnly };
    state.active.slide = editOnly ? 1 : 1 + 2 * Player.firstOpenEx();
    Store.save();
    Player.resume();
  },

  edit() {
    const a = Store.state.active;
    Workouts.openEditor({ name: a.workoutName, description: a.description,
      exercises: a.exercises.map((e, source) => ({ ...e, source, sets: a.logs[source].length })) }, true);
  },

  apply(w) {
    const a = Store.state.active;
    const order = w.exercises.map(e => e.source);
    const lost = a.logs.some((log, i) => log.slice(w.exercises[order.indexOf(i)]?.sets || 0)
      .some(s => s.done || s.note || s.weight != null || s.reps != null));
    if (lost && !confirm('Esta alteração remove séries com dados. Continuar?')) return;
    const logs = w.exercises.map(e => Array.from({ length: e.sets }, (_, k) => {
      const s = a.logs[e.source]?.[k];
      if (!s) return this.blank(e);
      // Uma troca de unidade no plano só afeta campos ainda vazios.
      return !s.done && s.weight == null ? { ...s, unit: unitOf(e) } : s;
    }));
    a.restDone = order.map((source, i) => Math.min(a.restDone?.[source] || 0, logs[i].filter(s => s.done).length));
    const timer = Player.timer;
    if (timer) {
      const i = order.indexOf(Player.slides[timer.slide].i);
      if (i < 0) Player.stopTimer();
      else timer.slide = 2 * i + 2;
    }
    const sl = Player.slides[Player.current], i = order.indexOf(sl.i);
    a.slide = sl.type === 'summary' ? 2 * logs.length + 1 : sl.i == null || i < 0 ? 0 : 2 * i + (sl.type === 'rest' ? 2 : 1);
    Object.assign(a, { workoutName: w.name, description: w.description, logs,
      exercises: w.exercises.map(({ source, ...e }) => e) });
    Store.save();
    Workouts.closeEditor();
    Player.open();
    Player.scheduleNative();
    toast('Sessão atualizada. Modelo preservado.');
  },
};

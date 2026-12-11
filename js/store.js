// Persistência local (localStorage) e consultas de histórico
const STORE_KEY = 'gymapp.v1';

const Store = {
  state: null,

  defaults() {
    return {
      version: 1,
      workouts: [],
      sessions: [],   // treinos finalizados
      active: null,   // treino em andamento
      chat: [],       // histórico do chat
      settings: { aiUrl: '', aiModel: '', aiKey: '' },
    };
  },

  load() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      this.state = raw ? Object.assign(this.defaults(), JSON.parse(raw)) : this.defaults();
    } catch (e) {
      console.error('Falha ao ler dados', e);
      this.state = this.defaults();
    }
    if (!this.state.workouts.length && !this.state.sessions.length && !localStorage.getItem(STORE_KEY + '.seeded')) {
      this.state.workouts.push(SEED_WORKOUT());
      localStorage.setItem(STORE_KEY + '.seeded', '1');
      this.save();
    }
    return this.state;
  },

  save() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(this.state));
    } catch (e) {
      toast('Não foi possível salvar (armazenamento cheio?)');
    }
  },

  workout(id) { return this.state.workouts.find(w => w.id === id); },

  upsertWorkout(w) {
    const i = this.state.workouts.findIndex(x => x.id === w.id);
    if (i >= 0) this.state.workouts[i] = w; else this.state.workouts.unshift(w);
    this.save();
  },

  deleteWorkout(id) {
    this.state.workouts = this.state.workouts.filter(w => w.id !== id);
    this.save();
  },

  // Junta treinos e histórico importados sem apagar nada.
  // Treino com o mesmo nome é atualizado; sessão do mesmo treino no mesmo dia é ignorada.
  importData({ workouts = [], sessions = [] }) {
    const st = this.state, r = { added: 0, updated: 0, sessionsAdded: 0, sessionsSkipped: 0 };
    [...workouts].reverse().forEach(w => {
      const old = st.workouts.find(x => normName(x.name) === normName(w.name));
      if (old) { Object.assign(old, { description: w.description, exercises: w.exercises }); r.updated++; }
      else { st.workouts.unshift(w); r.added++; }
    });
    const day = t => new Date(t).toDateString();
    const seen = new Set(st.sessions.map(s => normName(s.workoutName) + '|' + day(s.startedAt)));
    for (const s of sessions) {
      const key = normName(s.workoutName) + '|' + day(s.startedAt);
      // liga ao treino-modelo pelo campo "modelo" ou pelo nome
      const w = st.workouts.find(x => normName(x.name) === normName(s.template || s.workoutName));
      if (seen.has(key)) {
        // já importada: só corrige o vínculo com o modelo, se antes não tinha
        const old = st.sessions.find(x => normName(x.workoutName) + '|' + day(x.startedAt) === key);
        if (old && w && String(old.workoutId).startsWith('hist-')) old.workoutId = w.id;
        r.sessionsSkipped++; continue;
      }
      seen.add(key);
      const { template, ...rest } = s;
      st.sessions.push({ ...rest, workoutId: s.workoutId || (w ? w.id : 'hist-' + normName(s.workoutName)) });
      r.sessionsAdded++;
    }
    st.sessions.sort((a, b) => a.startedAt - b.startedAt);
    this.save();
    return r;
  },

  // Histórico de um exercício (sessões finalizadas, ordem cronológica)
  exerciseHistory(name, beforeTs = Infinity) {
    const key = normName(name);
    const out = [];
    for (const s of this.state.sessions) {
      if (s.startedAt >= beforeTs) continue;
      const ex = s.exercises.find(e => normName(e.name) === key);
      if (!ex || !ex.sets.length) continue;
      out.push({ ts: s.startedAt, sessionId: s.id, sets: ex.sets, ...setStats(ex.sets) });
    }
    return out.sort((a, b) => a.ts - b.ts);
  },

  // Média de duração real deste treino (segundos), se houver
  avgDuration(workoutId) {
    const ds = this.state.sessions
      .filter(s => s.workoutId === workoutId && s.finishedAt)
      .map(s => (s.finishedAt - s.startedAt) / 1000)
      .filter(d => d > 120);
    if (!ds.length) return null;
    return ds.reduce((a, b) => a + b, 0) / ds.length;
  },

  lastSessionOf(workoutId) {
    return this.state.sessions.filter(s => s.workoutId === workoutId).sort((a, b) => b.startedAt - a.startedAt)[0];
  },
};

function setStats(sets) {
  let max = null, volume = 0, best1rm = null, reps = 0;
  for (const s of sets) {
    const w = s.weight ?? 0, r = s.reps ?? 0;
    reps += r;
    volume += w * r;
    if (s.weight != null && (max == null || s.weight > max)) max = s.weight;
    if (s.weight != null && r > 0) {
      const e = s.weight * (1 + r / 30); // Epley
      if (best1rm == null || e > best1rm) best1rm = e;
    }
  }
  return { max, volume, best1rm, reps };
}

// Estimativa de duração (segundos) a partir da estrutura do treino
function estimateDuration(w) {
  let t = 0;
  w.exercises.forEach((e, i) => {
    const sets = e.sets || 3;
    const rest = e.rest || 90;
    t += sets * 45 + (sets - 1) * rest;
    if (i < w.exercises.length - 1) t += rest;
  });
  return t;
}

function SEED_WORKOUT() {
  return {
    id: uid(),
    name: 'Exemplo · Peito e Tríceps',
    description: 'Treino de exemplo — edite ou apague à vontade.',
    createdAt: Date.now(),
    exercises: [
      { name: 'Supino reto com barra', sets: 4, reps: '8-10', rest: 90, weight: null, notes: '' },
      { name: 'Supino inclinado com halteres', sets: 3, reps: '10-12', rest: 75, weight: null, notes: '' },
      { name: 'Crucifixo na máquina', sets: 3, reps: '12-15', rest: 60, weight: null, notes: 'Segure 1s na contração' },
      { name: 'Tríceps na polia (corda)', sets: 3, reps: '10-12', rest: 60, weight: null, notes: '' },
      { name: 'Tríceps francês', sets: 3, reps: '10-12', rest: 60, weight: null, notes: '' },
    ],
  };
}

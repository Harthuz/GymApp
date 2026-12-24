const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function app() {
  const context = vm.createContext({
    Panel: { close() {} }, Player: { resume() {}, firstOpenEx: () => 0 },
    localStorage: { setItem() {} },
  });
  for (const file of ['util', 'store', 'exercises', 'format', 'sessions', 'sync']) {
    vm.runInContext(fs.readFileSync(__dirname + '/../js/' + file + '.js', 'utf8'), context);
  }
  return vm.runInContext('Store.state = Store.defaults(); ({Store, Sessions, setStats, Sync, Exercises, normalizeImport, workoutToJSON})', context);
}

test('cargas compatíveis, médias e volume sem placas', () => {
  const { setStats } = app();
  const sets = [{ weight: 2, reps: 10 }, { weight: 10, unit: 'lb', reps: 5 },
    { weight: 8, unit: 'plates', reps: 9 }, { weight: 99, unit: 'pin', reps: null }];
  assert.equal(setStats(sets).avgReps, 8);
  assert.equal(setStats(sets).max, 10 * 0.45359237);
  assert.equal(setStats(sets, 'plates').max, 8);
  assert.equal(setStats(sets, 'pin').max, 99);
  assert.equal(setStats(sets, 'lb').max, 10);
  assert.ok(Math.abs(setStats(sets).volume - 42.6796185) < 1e-6);
});

test('edição mantém data, duração, posição de pendências e anotações, sem editar o modelo', () => {
  const { Store, Sessions } = app();
  const plan = { name: 'Remada', sets: 2, unit: 'plates', rest: 60 };
  Store.state.workouts.push({ id: 'w', exercises: [plan] });
  const a = { id: 's', workoutId: 'w', startedAt: 123, elapsedMs: 12345, editOnly: true,
    exercises: [plan], logs: [[{ ...Sessions.blank(plan), note: 'pendente' },
      { done: true, weight: 4, unit: 'plates', reps: 8, note: 'teste' }]] };
  const saved = Sessions.snapshot(a);
  Store.state.sessions.push(saved);
  assert.equal(saved.exercises[0].sets.length, 1);
  Sessions.reopen('s', true);
  const active = Store.state.active;
  assert.equal(active.logs[0][0].note, 'pendente');
  assert.equal(active.logs[0][1].note, 'teste');
  assert.equal(Sessions.snapshot(active).finishedAt, 12468);
  active.logs[0][1].weight = 5;
  active.exercises[0].name = 'Outro';
  assert.equal(plan.name, 'Remada');
  assert.equal(saved.exercises[0].sets[0].weight, 4);
});

test('sessões antigas usam o modelo disponível para reconstruir séries pendentes', () => {
  const { Store, Sessions } = app();
  Store.state.workouts.push({ id: 'w', exercises: [{ name: 'Supino', sets: 4, rest: 90 }] });
  Store.state.sessions.push({ id: 's', workoutId: 'w', startedAt: 1, finishedAt: 10,
    exercises: [{ name: 'Supino', sets: [{ reps: 10, weight: 50 }] }] });
  Sessions.reopen('s', false);
  const [log] = Store.state.active.logs;
  assert.equal(log.length, 4);
  assert.equal(log[0].done, true);
  assert.equal(log[1].done, false);
  assert.equal(log[1].unit, 'kg');
});

test('JSON preserva unidades e sincronização exclui conversas e configurações', () => {
  const { Sync, Store, normalizeImport, workoutToJSON } = app();
  const exported = workoutToJSON({ name: 'A', exercises: [{ name: 'B', unit: 'pin', weight: 6 }] });
  Store.state.workouts = normalizeImport({ treinos: [exported] }).workouts;
  Store.state.settings.aiKey = 'privado';
  Store.state.chat.push('privado');
  const body = JSON.parse(Sync.payload());
  assert.equal(body.workouts[0].exercises[0].unit, 'pin');
  assert.equal(body.settings, undefined);
  assert.equal(body.chat, undefined);
});

const ex = (name, sets) => ({ name, sets });
const feito = (weight, reps = 10) => ({ weight, reps, done: true });

test('dados antigos: variações de escrita viram um exercício só, com o histórico junto', () => {
  const { Store, Exercises } = app();
  Object.assign(Store.state, {
    exercises: undefined,
    workouts: [{ id: 'w', name: 'Peito', exercises: [{ name: 'Crucifixo na polia alta', sets: 3 }] }],
    sessions: [{ id: 'a', startedAt: 1, exercises: [ex('Crucifixo na polia alta', [feito(15)])] },
      { id: 'b', startedAt: 2, exercises: [ex('crucifixo  Polia Alta', [feito(20)]), ex('Crucifixo polia baixa', [feito(9)])] }],
  });
  Exercises.migrate(Store.state);
  assert.deepEqual(Exercises.list.map(x => x.name).join('|'), 'Crucifixo na polia alta|Crucifixo polia baixa');
  assert.equal(Store.state.sessions[1].exercises[0].name, 'Crucifixo na polia alta');
  assert.equal(Store.exerciseHistory('Crucifixo polia alta').map(h => h.max).join(), '15,20');
  const once = JSON.stringify(Store.state);
  Exercises.migrate(Store.state);
  assert.equal(JSON.stringify(Store.state), once);
});

test('juntar e renomear atualizam treinos e histórico, e o nome antigo vira apelido', () => {
  const { Store, Exercises } = app();
  Store.state.workouts = [{ id: 'w', exercises: [{ name: 'Tríceps polia', sets: 3 }] }];
  Store.state.sessions = [{ id: 's', startedAt: 1, exercises: [ex('Tríceps polia', [feito(50, 9)]), ex('Tríceps na polia (corda)', [feito(55, 8)])] }];
  Exercises.migrate(Store.state);
  const from = Exercises.find('Tríceps polia').id, to = Exercises.find('Tríceps polia corda').id;
  assert.notEqual(from, to);
  assert.equal(Exercises.similar('Tríceps polia').length, 2);
  assert.equal(Exercises.remove(from), false);
  assert.equal(Exercises.merge(from, to), true);
  assert.equal(Store.state.workouts[0].exercises[0].exerciseId, to);
  // As duas entradas da mesma sessão contam no histórico.
  assert.equal(Store.exerciseHistory('Tríceps na polia (corda)')[0].sets.length, 2);
  assert.equal(Exercises.rename(to, 'Tríceps corda'), true);
  assert.equal(Store.state.sessions[0].exercises[0].name, 'Tríceps corda');
  assert.equal(Exercises.ensure('triceps POLIA').id, to);
  assert.equal(Exercises.list.length, 1);
});

test('importação reaproveita o catálogo e cria só o que falta', () => {
  const { Store, Exercises, Sync, normalizeImport } = app();
  const { id } = Exercises.ensure('Supino reto com barra');
  Store.importData(normalizeImport({
    treinos: [{ nome: 'A', exercicios: [{ nome: 'supino reto barra' }, { nome: 'Agachamento' }] }],
    historico: [{ data: '2026-11-09', treino: 'A', exercicios: [{ nome: 'Supino Reto', series: ['8x80'] }, { nome: 'Agachamento', series: ['8x90'] }] }],
  }));
  assert.equal(Store.state.workouts[0].exercises[0].exerciseId, id);
  assert.equal(Store.state.workouts[0].exercises[0].name, 'Supino reto com barra');
  assert.equal(Exercises.list.map(x => x.name).join('|'), 'Supino reto com barra|Agachamento|Supino Reto');
  assert.equal(JSON.parse(Sync.payload()).exercises.length, 3);
});

test('grupo muscular é deduzido do nome e a escolha do usuário prevalece', () => {
  const { Exercises } = app();
  const casos = {
    'Supino reto com barra': 'Peito', 'Crucifixo na polia alta': 'Peito', 'Crucifixo inverso': 'Ombros',
    'Remada curvada': 'Costas', 'Remada alta': 'Ombros', 'Puxada alta': 'Costas', 'Rosca direta': 'Bíceps',
    'Rosca de punho': 'Antebraço', 'Tríceps na polia (corda)': 'Tríceps', 'Leg press': 'Pernas',
    'Panturrilha no leg press': 'Panturrilhas', 'Cadeira abdutora': 'Glúteos', 'Cadeira adutora': 'Pernas',
    'Elevação lateral com halteres': 'Ombros', 'Elevação de pernas': 'Abdômen', 'Levantamento terra': 'Costas',
    'Terra romeno': 'Pernas', 'Esteira': 'Cardio', 'Exercício X': 'Outros',
  };
  for (const [nome, grupo] of Object.entries(casos)) assert.equal(Exercises.guessGroup(nome), grupo, nome);
  const x = Exercises.ensure('Supino reto');
  x.group = 'Tríceps';
  assert.equal(Exercises.groupOf(x), 'Tríceps');
});

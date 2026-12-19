const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function app() {
  const context = vm.createContext({
    Panel: { close() {} }, Player: { resume() {}, firstOpenEx: () => 0 },
    localStorage: { setItem() {} },
  });
  for (const file of ['util', 'store', 'format', 'sessions', 'sync']) {
    vm.runInContext(fs.readFileSync(__dirname + '/../js/' + file + '.js', 'utf8'), context);
  }
  return vm.runInContext('Store.state = Store.defaults(); ({Store, Sessions, setStats, Sync, normalizeImport, workoutToJSON})', context);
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

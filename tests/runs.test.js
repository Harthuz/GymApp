const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const context = vm.createContext({ window: {}, STORE_KEY: 'x' });
vm.runInContext(fs.readFileSync(__dirname + '/../js/runs.js', 'utf8'), context);
const { Track, fmtPace } = vm.runInContext('({ Track, fmtPace })', context);

const T0 = 1_000_000, M = 1 / 111194.93; // 1 metro em graus de latitude
const start = () => ({ startedAt: T0, pauses: [], points: [], distance: 0, splits: [] });
const at = (s, m, acc = 5) => [T0 + s * 1000, -23 + m * M, -46, acc];

test('distância, pace e parciais em ritmo constante de 5:00/km', () => {
  const run = start();
  for (let s = 0; s <= 750; s++) Track.add(run, at(s, s / 0.3));
  assert.ok(Math.abs(run.distance - 2500) < 5);
  assert.equal(run.splits.length, 2);
  run.splits.forEach(s => assert.ok(Math.abs(s - 300) < 1.5));
  assert.equal(fmtPace(Track.pace(750, 2500)), '5:00');
  assert.ok(Math.abs(Track.current(run, 750) - 300) < 2);
});

test('parado, sinal ruim e saltos do GPS não somam distância', () => {
  const run = start();
  Track.add(run, at(0, 0));
  for (let s = 1; s < 60; s++) Track.add(run, at(s, s % 2 ? 2 : -0.5));
  assert.equal(Track.add(run, at(60, 40, 80)), false);
  assert.equal(Track.add(run, at(61, 900)), false);
  assert.equal(run.distance, 0);
});

test('pausa não conta tempo nem deslocamento', () => {
  const run = start();
  for (let s = 0; s <= 30; s++) Track.add(run, at(s, s * 3));
  run.pauses.push([T0 + 30500, null]);
  assert.equal(Track.paused(run), true);
  assert.equal(Track.add(run, at(60, 400)), false);
  run.pauses[0][1] = T0 + 90500;
  for (let s = 91; s <= 101; s++) Track.add(run, at(s, 500 + (s - 91) * 3));
  assert.ok(Math.abs(run.distance - 120) < 1);
  assert.equal(Track.secs(run, T0 + 101000), 41);
  assert.equal(Track.route(run.points).length, 2);
});

test('percurso guardado mantém as curvas e descarta pontos em linha reta', () => {
  const pts = [];
  for (let i = 0; i <= 100; i++) pts.push([-23 + i * 5 * M, -46, i, 0, 0]);
  for (let i = 1; i <= 100; i++) pts.push([-23 + 500 * M, -46 + i * 5 * M, 100 + i, 0, 0]);
  assert.equal(Track.route(pts)[0].length, 3);
});

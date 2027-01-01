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

test('posição por Wi-Fi oscilando em lugar fechado não soma distância', () => {
  const run = start();
  for (let s = 0; s < 120; s++) Track.add(run, at(s, s % 3 * 8, 20));
  assert.equal(run.distance, 0);
});

const steps = (s, n) => [T0 + s * 1000, n, 0, -1];

test('sinal fraco com sensor: distância e pace vêm dos passos', () => {
  const run = start();
  for (let s = 0; s <= 400; s += 2) {
    Track.add(run, at(s, s % 90, 100));
    Track.add(run, steps(s, 5000 + s * 2.6)); // correndo
  }
  const expected = 400 * 2.6 * Track.STRIDE.run;
  assert.ok(Math.abs(run.distance - expected) < 1);
  assert.equal(run.approx, run.distance);
  assert.equal(run.splits.length, 1);
  assert.ok(Math.abs(Track.current(run, 400) - 1000 / (2.6 * 1.05)) < 2);
});

test('sinal fraco sem sensor: conta o deslocamento maior que o erro', () => {
  const run = start();
  for (let s = 0; s <= 600; s++) Track.add(run, at(s, s * 1.5 + (s % 2 ? 20 : -20), 100));
  assert.ok(run.distance > 700 && run.distance < 1000, String(run.distance));
  assert.ok(Track.current(run, 600) > 400);
  const still = start();
  for (let s = 0; s <= 600; s++) Track.add(still, at(s, s % 5 * 15, 100));
  assert.equal(still.distance, 0);
});

test('o sinal volta: o trecho estimado pelos passos não conta duas vezes', () => {
  const run = start();
  for (let s = 0; s <= 300; s++) {
    if (s < 100 || s > 200) Track.add(run, at(s, s * 3));
    if (s % 2 === 0) Track.add(run, steps(s, s * 2.6));
  }
  assert.ok(Math.abs(run.distance - 900) < 12, String(run.distance));
  assert.ok(run.approx > 200);
  // ida e volta sem sinal: vale o que os passos mediram, e o GPS continua somando depois
  const loop = start();
  Track.add(loop, at(0, 0));
  for (let s = 0; s <= 200; s += 2) Track.add(loop, steps(s, s * 1.5));
  const walked = loop.distance;
  assert.ok(walked > 150);
  for (let s = 201; s <= 231; s++) Track.add(loop, at(s, (s - 201) * 2));
  assert.ok(Math.abs(loop.distance - walked - 60) < 5, String(loop.distance - walked));
});

test('pausa não soma os passos dados parado', () => {
  const run = start();
  Track.add(run, steps(0, 0));
  Track.add(run, steps(20, 30));
  run.pauses.push([T0 + 21000, T0 + 100000]);
  const before = run.distance;
  Track.add(run, steps(101, 500));
  assert.equal(run.distance, before);
  Track.add(run, steps(111, 515));
  assert.ok(Math.abs(run.distance - before - 15 * 0.72) < 1e-6);
});

test('esteira: passada calibrada e parciais refeitas com a distância do painel', () => {
  const run = { ...start(), indoor: true, stride: 1.1 };
  for (let s = 0; s <= 1000; s += 2) Track.add(run, steps(s, s * 2.5));
  assert.ok(Math.abs(run.distance - 2500 * 1.05 * 1.1) < 1);
  const factor = 3000 / run.distance, splits = Track.splits(run.recent, factor);
  assert.equal(splits.length, 3);
  splits.forEach(s => assert.ok(Math.abs(s - 1000 / 3) < 3, String(s)));
});

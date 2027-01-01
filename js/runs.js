// Aba Aeróbico: grava corrida/caminhada pelo GPS e desenha o percurso no mapa.

// ---------- cálculo (sem tela, testado em tests/runs.test.js) ----------
// run: { startedAt, pauses: [[início, fim|null]], points: [[lat, lng, segundos, trecho, metros]], distance, splits }
//
// Com sinal bom, a distância vem do GPS. Com sinal fraco ou sem sinal, é estimada pelos passos
// ou, sem o sensor, pela posição aproximada; o total estimado fica em run.approx.
const Track = {
  MAX_ACC: 30,      // metros: até aqui o sinal é bom
  MAX_WEAK: 200,    // metros: acima disso a posição não serve nem para estimar
  MAX_SPEED: 10,    // m/s: salto mais rápido que isso é erro do GPS
  WEAK_AFTER: 10,   // segundos sem sinal bom até começar a estimar
  STRIDE: { walk: 0.72, run: 1.05, cadence: 2.3 }, // metros por passo; acima de 2,3 passos/s é corrida

  meters(aLat, aLng, bLat, bLng) {
    const rad = Math.PI / 180, dLat = (bLat - aLat) * rad, dLng = (bLng - aLng) * rad;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(aLat * rad) * Math.cos(bLat * rad) * Math.sin(dLng / 2) ** 2;
    return 2 * 6371000 * Math.asin(Math.sqrt(h));
  },

  // segundos em movimento até o instante t, sem as pausas
  secs(run, t = Date.now()) {
    let ms = t - run.startedAt;
    for (const [a, b] of run.pauses) if (a < t) ms -= Math.min(b ?? t, t) - a;
    return Math.max(0, ms / 1000);
  },

  paused(run) { return run.pauses.length > 0 && run.pauses.at(-1)[1] == null; },

  // Acrescenta uma leitura: posição [hora, lat, lng, precisão] ou passos [hora, total, 0, -1].
  // Retorna true se ela mudou o percurso.
  add(run, [t, lat, lng, acc]) {
    if (t < run.startedAt || acc > this.MAX_WEAK) return false;
    if (run.pauses.some(([a, b]) => t >= a && (b == null || t < b))) return false;
    const secs = this.secs(run, t);
    // depois de uma pausa começa outro trecho: o deslocamento parado não conta
    const part = run.pauses.filter(p => p[1] != null && p[1] <= t).length;
    if (acc < 0) return this.addSteps(run, lat, secs, part);
    return acc <= this.MAX_ACC ? this.addGood(run, [lat, lng, secs, part, acc]) : this.addWeak(run, [lat, lng, secs, part, acc]);
  },

  addGood(run, p) {
    const g = run.good, secs = p[2];
    if (!g || g[3] !== p[3]) return this.anchor(run, p, 0);
    const d = this.meters(g[0], g[1], p[0], p[1]), dt = secs - g[2];
    if (dt <= 0 || d / dt > this.MAX_SPEED) return false;
    run.seen = secs;
    // o sinal voltou: soma só o que a estimativa não tinha contado
    if (run.gap) return this.anchor(run, p, Math.max(0, d - run.gap));
    // parado, a posição oscila; com menos satélites, oscila mais
    if (d < (p[4] <= 10 ? Math.max(3, p[4] / 2) : p[4])) return false;
    return this.anchor(run, p, d);
  },

  anchor(run, p, d) {
    this.grow(run, d, run.good?.[2] ?? p[2], p[2]);
    run.good = p;
    run.seen = p[2];
    run.gap = 0;
    run.weak = null;
    run.points.push([p[0], p[1], p[2], p[3], run.distance]);
    return true;
  },

  lostSignal(run, secs) { return run.seen == null || secs - run.seen >= this.WEAK_AFTER; },

  addWeak(run, p) {
    if (run.steps || !this.lostSignal(run, p[2])) return false; // os passos medem melhor
    const w = run.weak || run.good;
    if (w && w[3] === p[3]) {
      const d = this.meters(w[0], w[1], p[0], p[1]), dt = p[2] - w[2];
      // só conta quando o deslocamento é maior que o próprio erro da posição
      if (dt <= 0 || d / dt > this.MAX_SPEED || d < Math.max(p[4], w[4])) return false;
      this.estimate(run, d, w[2], p[2]);
    }
    run.weak = p;
    run.points.push([p[0], p[1], p[2], p[3], run.distance]);
    return true;
  },

  addSteps(run, total, secs, part) {
    const last = run.steps;
    run.steps = [total, secs, part];
    if (!last || last[2] !== part || total <= last[0] || !this.lostSignal(run, secs)) return false;
    const n = total - last[0], { walk, run: fast, cadence } = this.STRIDE;
    this.estimate(run, n * (n / (secs - last[1]) > cadence ? fast : walk) * (run.stride || 1), last[1], secs);
    return true;
  },

  estimate(run, d, from, to) {
    this.grow(run, d, from, to);
    run.gap = (run.gap || 0) + d;
    run.approx = (run.approx || 0) + d;
  },

  // soma metros percorridos entre dois instantes e fecha as parciais de km
  grow(run, d, from, to) {
    const recent = run.recent ||= [], before = run.distance;
    from = Math.min(to, Math.max(from, recent.at(-1)?.[0] ?? 0));
    run.distance += d;
    while (run.distance >= (run.splits.length + 1) * 1000) {
      const f = ((run.splits.length + 1) * 1000 - before) / d;
      run.splits.push(from + (to - from) * f - run.splits.reduce((a, b) => a + b, 0));
    }
    recent.push([to, run.distance]);
    // na esteira guarda tudo, para refazer as parciais quando a distância for corrigida
    if (!run.indoor) while (recent[0][0] < to - 180) recent.shift();
  },

  // parciais de km com a distância corrigida por um fator (esteira)
  splits(recent, factor) {
    const out = [];
    let from = [0, 0], sum = 0;
    for (const p of recent) {
      const to = [p[0], p[1] * factor];
      while (to[1] >= (out.length + 1) * 1000) {
        const at = from[0] + (to[0] - from[0]) * ((out.length + 1) * 1000 - from[1]) / (to[1] - from[1]);
        out.push(at - sum);
        sum = at;
      }
      from = to;
    }
    return out;
  },

  // segundos por km
  pace(secs, meters) { return meters >= 50 ? secs / (meters / 1000) : null; },

  // pace dos últimos 30 segundos; só pela posição aproximada, precisa de 3 minutos
  current(run, now = this.secs(run)) {
    const rough = run.weak && !run.steps, last = run.recent?.at(-1);
    if (!last || now - last[0] > (rough ? 120 : 12)) return null;
    const first = run.recent.find(p => p[0] >= now - (rough ? 180 : 30));
    const m = last[1] - first[1];
    return m >= 15 ? (last[0] - first[0]) / (m / 1000) : null;
  },

  // Percurso para guardar: trechos [[lat, lng], …] sem os pontos que não mudam o desenho.
  route(points, tolerance = 2) {
    const parts = [];
    for (const p of points) (parts[p[3]] ||= []).push(p);
    const r5 = v => Math.round(v * 1e5) / 1e5;
    return parts.filter(Boolean).map(part => this.simplify(part, tolerance).map(p => [r5(p[0]), r5(p[1])]));
  },

  // Douglas-Peucker, sem recursão
  simplify(pts, tolerance) {
    if (pts.length < 3) return pts;
    const keep = new Set([0, pts.length - 1]), stack = [[0, pts.length - 1]];
    const k = Math.cos(pts[0][0] * Math.PI / 180), xy = p => [p[1] * k * 111320, p[0] * 111320];
    while (stack.length) {
      const [a, b] = stack.pop(), [ax, ay] = xy(pts[a]), [bx, by] = xy(pts[b]);
      const len2 = (bx - ax) ** 2 + (by - ay) ** 2;
      let far = -1, max = tolerance;
      for (let i = a + 1; i < b; i++) {
        const [x, y] = xy(pts[i]);
        const f = len2 ? Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / len2)) : 0;
        const d = Math.hypot(x - ax - f * (bx - ax), y - ay - f * (by - ay));
        if (d > max) { max = d; far = i; }
      }
      if (far > 0) { keep.add(far); stack.push([a, far], [far, b]); }
    }
    return pts.filter((_, i) => keep.has(i));
  },
};

const fmtKm = m => (m / 1000).toFixed(2).replace('.', ',');
function fmtPace(s) {
  if (s == null || !Number.isFinite(s) || s >= 3600) return '–:––';
  s = Math.round(s);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

// ---------- tela ----------
const Runs = {
  key: STORE_KEY + '.run', // percurso em andamento, separado para não regravar todos os treinos a cada ponto
  types: { corrida: 'Corrida', caminhada: 'Caminhada' },
  type: 'corrida',
  indoor: false,  // esteira: sem GPS nem mapa
  run: null,
  fix: null,      // última posição [hora, lat, lng, precisão]
  error: '',      // 'perm' | 'off' | 'https' | ''
  asked: false,
  sats: null,     // satélites [visíveis, em uso], só no APK
  steps: 'none',  // sensor de passos no APK: 'ok' | 'ask' (falta permissão) | 'none'
  visible: false,
  maps: {},
  watch: null,
  native: !!window.AndroidBridge?.runStart,

  between(a, b) { return Store.state.runs.filter(r => r.startedAt >= a && r.startedAt < b); },

  // ---------- ciclo de vida ----------
  bind() {
    try { this.run = JSON.parse(localStorage.getItem(this.key)); } catch { this.run = null; }
    if (this.run) {
      this.type = this.run.type;
      this.indoor = !!this.run.indoor;
      if (this.native) this.drain(); // pontos gravados com o app fechado
      this.record();
    }
    this.markTab();
    setInterval(() => this.tick(), 1000);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') this.persist();
      else { this.tick(); if (this.run && !Track.paused(this.run)) this.record(); }
    });
    document.addEventListener('click', e => {
      const card = e.target.closest('[data-run]');
      if (card) this.detail(card.dataset.run);
    });
    $('#view-aerobico').addEventListener('click', e => {
      const b = e.target.closest('[data-runact]');
      if (b) this.act(b.dataset.runact, b.dataset.type);
    });
  },

  persist() {
    if (!this.run) return localStorage.removeItem(this.key);
    try { localStorage.setItem(this.key, JSON.stringify(this.run)); } catch { /* no APK os pontos também ficam em arquivo */ }
  },

  // a aba abriu ou fechou
  show(on) {
    this.visible = on;
    if (on) { this.render(); this.renderList(); }
    else this.closeMap('live');
    this.listen();
    this.tick();
  },

  // liga o GPS enquanto a aba está aberta ou há um percurso em andamento
  listen() {
    if (this.native) return AndroidBridge.gpsPreview(this.visible && !this.run && !this.indoor);
    const need = !this.indoor && ((this.visible && this.asked) || (this.run && !Track.paused(this.run)));
    if (!need) {
      if (this.watch != null) navigator.geolocation.clearWatch(this.watch);
      this.watch = null;
      return;
    }
    if (this.watch != null) return;
    if (!window.isSecureContext || !navigator.geolocation) { this.error = 'https'; return; }
    this.watch = navigator.geolocation.watchPosition(p => {
      this.error = '';
      this.fix = [Date.now(), p.coords.latitude, p.coords.longitude, p.coords.accuracy];
      if (this.run) this.feed([this.fix]);
      this.update();
    }, err => {
      if (err.code === 1) { this.error = 'perm'; this.watch = null; }
      else if (!this.fix) this.error = 'off';
      this.update();
    }, { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
  },

  // (re)liga a gravação do percurso em andamento
  record(fresh = false) {
    const run = this.run;
    if (this.native) {
      // esteira sem sensor de passos: só o tempo, que não depende do serviço
      if (run.indoor && this.status().steps !== 'ok') return true;
      if (Track.paused(run)) return AndroidBridge.runPause(!!run.indoor);
      return AndroidBridge.runStart(fresh, Date.now() - Track.secs(run) * 1000, !!run.indoor);
    }
    this.listen();
    if (!Track.paused(run)) navigator.wakeLock?.request('screen').then(w => { this.wake?.release(); this.wake = w; }, () => {});
    return true;
  },

  status() { return JSON.parse(AndroidBridge.gpsStatus()); },

  drain() {
    const list = JSON.parse(AndroidBridge.runPoints(this.run.cursor));
    this.run.cursor += list.length;
    this.fix = list.findLast(p => p[3] >= 0) || this.fix;
    if (list.length) this.feed(list);
  },

  feed(list) {
    const run = this.run, km = run.splits.length;
    const added = list.filter(p => Track.add(run, p)).length;
    if (added) this.persist();
    if (run.splits.length > km) {
      navigator.vibrate?.([200, 100, 200]);
      toast(`${run.splits.length} km · último em ${fmtPace(run.splits.at(-1))}`, 5000);
    }
  },

  tick() {
    if (this.native && (this.visible || this.run)) {
      const st = this.status();
      this.error = !st.perm ? 'perm' : !st.on ? 'off' : '';
      this.sats = st.sats;
      this.steps = st.steps;
      if (this.run) this.drain();
      else if (st.fix) this.fix = st.fix;
    }
    if (this.visible) this.update();
  },

  // ---------- ações ----------
  act(name, type) {
    if (name === 'type') { this.type = type; return this.render(); }
    if (name === 'place') { this.indoor = type === 'esteira'; this.render(); return this.listen(); }
    if (name === 'steps') { this.askedSteps = true; return AndroidBridge.askSteps(); }
    if (name === 'locate') return this.locate();
    if (name === 'start') return this.start();
    if (name === 'pause') {
      if (this.native) this.drain();
      this.run.pauses.push([Date.now(), null]);
      this.record();
      this.wake?.release(); this.wake = null;
    }
    if (name === 'resume') {
      this.run.pauses.at(-1)[1] = Date.now();
      if (!this.record()) { this.run.pauses.at(-1)[1] = null; return toast('Não foi possível ligar o GPS.'); }
    }
    if (name === 'finish') return this.finish();
    if (name === 'discard') {
      if (!confirm('Descartar este percurso?')) return;
      return this.end();
    }
    this.persist();
    this.render();
  },

  locate() {
    if (this.native) {
      if (this.error === 'off') return AndroidBridge.openLocationSettings(false);
      // depois de negada, o Android pode não perguntar de novo: abre as configurações do app
      if (this.asked) return AndroidBridge.openLocationSettings(true);
      this.asked = true;
      return AndroidBridge.askLocation();
    }
    this.asked = true;
    this.error = '';
    this.listen();
    this.update();
  },

  start() {
    const now = Date.now();
    if (this.native && this.steps === 'ask' && !this.askedSteps) { this.askedSteps = true; AndroidBridge.askSteps(); }
    this.run = { id: uid(), type: this.type, indoor: this.indoor, stride: this.stride(this.type), startedAt: now, pauses: [], points: [], distance: 0, splits: [], cursor: 0 };
    if (!this.record(true)) { this.run = null; return toast('Libere a localização para iniciar.'); }
    if (!this.native && !this.indoor && this.fix && now - this.fix[0] < 5000) this.feed([[now, ...this.fix.slice(1)]]);
    this.persist();
    this.listen();
    this.markTab();
    this.render();
    window.scrollTo(0, 0);
  },

  finish() {
    const run = this.run;
    if (run.indoor && !this.correct(run)) return;
    if (run.distance < 50 && !confirm('O percurso tem menos de 50 metros. Salvar mesmo assim?')) return;
    const saved = {
      id: run.id, type: run.type, indoor: !!run.indoor, startedAt: run.startedAt, finishedAt: run.pauses.at(-1)[0],
      secs: Math.round(Track.secs(run)), distance: Math.round(run.distance),
      approx: Math.round(run.approx || 0), splits: run.splits.map(Math.round), route: Track.route(run.points),
    };
    Store.state.runs.push(saved);
    if (!Store.save()) { Store.state.runs.pop(); return; } // sem espaço: o percurso continua aberto
    this.end();
    this.detail(saved.id);
  },

  // fator da passada, ajustado pela distância informada na esteira
  stride(type, value) {
    let all = {};
    try { all = JSON.parse(localStorage.getItem(STORE_KEY + '.stride')) || {}; } catch { /* usa o padrão */ }
    if (value) localStorage.setItem(STORE_KEY + '.stride', JSON.stringify({ ...all, [type]: value }));
    return all[type] || 1;
  },

  // usa a distância do painel da esteira no lugar da estimada
  correct(run) {
    const input = $('#beltKm'), km = num(input.value);
    if (km == null || km < 0 || km > 100) { input.focus(); toast('Informe a distância em km'); return false; }
    const meters = km * 1000;
    if (Math.abs(meters - run.distance) < 10) return true; // manteve a estimativa
    const factor = run.distance ? meters / run.distance : 0;
    // calibra só com distância suficiente e diferença plausível
    if (run.distance >= 300 && factor > .5 && factor < 2) this.stride(run.type, (run.stride || 1) * factor);
    run.splits = factor ? Track.splits(run.recent || [], factor) : [];
    run.distance = meters;
    run.approx = 0;
    return true;
  },

  end() {
    this.run = null;
    this.persist();
    if (this.native) AndroidBridge.runStop();
    this.listen();
    this.markTab();
    this.render();
    this.renderList();
  },

  title(r) { return (this.types[r.type] || 'Percurso') + (r.indoor ? ' na esteira' : ''); },

  // avisa quando boa parte da distância é estimada
  unit(r) { return r.approx > r.distance * .05 ? 'km aprox.' : 'km'; },

  markTab() { $('.tab[data-view="aerobico"]').classList.toggle('live', !!this.run); },

  // ---------- desenho ----------
  render() {
    const run = this.run, paused = run && Track.paused(run);
    this.closeMap('live');
    $('#runLive').innerHTML = `
      ${run ? `<div class="run-dist"><b id="runKm"></b><span id="runUnit">km</span></div>
        <div class="run-nums"><div><b id="runTime"></b><span>tempo</span></div><div><b id="runPace"></b><span>pace médio /km</span></div><div><b id="runNow"></b><span>pace atual /km</span></div></div>`
      : `<div class="seg">${Object.entries(this.types).map(([k, v]) => `<button class="seg-btn ${k === this.type ? 'active' : ''}" data-runact="type" data-type="${k}">${v}</button>`).join('')}</div>
        <div class="seg">${[['rua', 'Na rua'], ['esteira', 'Na esteira']].map(([k, v]) => `<button class="seg-btn ${(k === 'esteira') === this.indoor ? 'active' : ''}" data-runact="place" data-type="${k}">${v}</button>`).join('')}</div>`}
      ${this.indoor ? '' : '<div class="run-map" id="runMap"></div>'}
      <p class="gps" id="gpsText" role="status"></p>
      ${paused && run.indoor ? `<label>Distância no painel da esteira (km)<input id="beltKm" inputmode="decimal" value="${fmtKm(run.distance)}"></label>` : ''}
      <div class="run-btns">${!run ? `<button class="btn primary" id="runGo"></button>`
        : paused ? `<button class="btn primary" data-runact="resume">${ic('play')} Retomar</button><button class="btn" data-runact="finish">${ic('circle-check')} Finalizar</button>`
        : `<button class="btn primary" data-runact="pause">${ic('pause')} Pausar</button>`}</div>
      ${paused ? `<button class="btn ghost danger block" data-runact="discard" style="margin:-12px 0 20px">${ic('trash-2')} Descartar percurso</button>` : ''}`;
    if (!this.indoor) this.openMap('live', $('#runMap'));
    this.update();
  },

  // textos e mapa, a cada segundo
  update() {
    const run = this.run, text = $('#gpsText');
    if (!this.visible || !text) return;
    const fresh = this.fix && Date.now() - this.fix[0] < 15000, acc = fresh ? Math.round(this.fix[3]) : null;
    const paused = run && Track.paused(run);
    const how = this.steps === 'ok' ? 'pelos passos' : 'pela posição aproximada';
    const later = run ? `Distância estimada ${how}.` : `Pode iniciar: a distância será estimada ${how} até o sinal melhorar.`;
    const [cls, msg] = this.indoor ? (paused ? ['', 'Pausado. Confira a distância com a da esteira antes de finalizar.']
        : this.steps === 'ok' ? ['ok', 'Distância pelos passos. Deixe o celular no bolso ou no braço, não na esteira.']
        : ['wait', this.steps === 'ask' ? 'Libere a contagem de passos para medir a distância.' : 'Este aparelho não conta passos. O tempo é gravado, e você informa a distância ao pausar.'])
      : this.error === 'https' ? ['bad', 'No navegador, a localização só funciona em HTTPS.']
      : this.error === 'perm' ? ['bad', this.native || this.asked ? 'O app não tem acesso à localização precisa.' : 'Libere a localização para gravar o percurso.']
      : this.error === 'off' ? ['bad', 'A localização está desligada ou sem sinal.']
      : paused ? ['', 'Pausado. O deslocamento agora não conta.']
      : !this.native && !this.asked && !run ? ['', 'Libere a localização para gravar o percurso.']
      : !fresh ? ['wait', `Procurando o sinal do GPS${this.sats?.[0] ? ` (${this.sats[0]} satélites visíveis)` : ''}. ${later}`]
      : acc > Track.MAX_ACC ? ['wait', `Sinal fraco, precisão de ${acc} m. ${later}`]
      : ['ok', `GPS pronto, precisão de ${acc} m.` + (run && !this.native ? ' Mantenha a tela ligada.' : '')];
    text.className = 'gps ' + cls;
    if (text.textContent !== msg) text.textContent = msg;

    const go = $('#runGo');
    if (go) {
      const steps = this.indoor && this.steps === 'ask' && !this.askedSteps;
      const blocked = !this.indoor && (['perm', 'off'].includes(this.error) || (!this.native && !this.asked));
      const label = steps ? `${ic('footprints')} Liberar contagem de passos` : !blocked ? `${ic('play')} Iniciar ${this.types[this.type].toLowerCase()}`
        : `${ic('map-pin')} ${this.error === 'off' ? 'Ligar localização' : this.native && this.asked ? 'Abrir permissões' : 'Liberar localização'}`;
      go.dataset.runact = steps ? 'steps' : blocked ? 'locate' : 'start';
      go.disabled = !this.indoor && this.error === 'https';
      if (go._label !== label) { go.innerHTML = label; go._label = label; }
    }
    if (run) {
      const secs = Track.secs(run);
      $('#runKm').textContent = fmtKm(run.distance);
      $('#runUnit').textContent = this.unit(run);
      $('#runTime').textContent = fmtClock(Math.floor(secs));
      $('#runPace').textContent = fmtPace(Track.pace(secs, run.distance));
      $('#runNow').textContent = paused ? '–:––' : fmtPace(Track.current(run));
    }
    this.drawLive();
  },

  openMap(name, el) {
    this.closeMap(name);
    const map = L.map(el, { zoomControl: false, attributionControl: true, fadeAnimation: false }).setView([-15.8, -47.9], 3);
    map.attributionControl.setPrefix(false);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19,
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(map);
    const m = this.maps[name] = { map, follow: true };
    map.on('dragstart', () => { m.follow = false; clearTimeout(m.back); m.back = setTimeout(() => { m.follow = true; }, 10000); });
    return m;
  },

  closeMap(name) {
    const m = this.maps[name];
    if (!m) return;
    clearTimeout(m.back);
    m.map.remove();
    delete this.maps[name];
  },

  line(latlngs) {
    return [L.polyline(latlngs, { color: '#0d0f12', weight: 9, opacity: .7 }), L.polyline(latlngs, { color: '#c6f432', weight: 5 })];
  },
  dot(at, color) { return L.circleMarker(at, { radius: 7, color: '#fff', weight: 2, fillColor: color, fillOpacity: 1 }); },

  drawLive() {
    const m = this.maps.live;
    if (!m) return;
    const parts = [];
    for (const p of this.run?.points || []) (parts[p[3]] ||= []).push([p[0], p[1]]);
    const last = this.run?.points.at(-1);
    const at = this.fix && this.fix[3] <= 200 ? [this.fix[1], this.fix[2]] : last && [last[0], last[1]];
    if (!at) return;
    const lines = parts.filter(Boolean);
    if (!m.lines) { m.lines = this.line(lines); m.lines.forEach(l => l.addTo(m.map)); m.me = this.dot(at, '#3b82f6').addTo(m.map); m.map.setView(at, 17); }
    m.lines.forEach(l => l.setLatLngs(lines));
    m.me.setLatLng(at);
    if (m.follow) m.map.panTo(at);
  },

  // miniatura do percurso, sem mapa
  thumb(route) {
    const all = route.flat();
    if (all.length < 2) return ic('footprints', 'route');
    const k = Math.cos(all[0][0] * Math.PI / 180), xs = all.map(p => p[1] * k), ys = all.map(p => -p[0]);
    const x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0, s = 44 / (Math.max(w, h) || 1);
    const pt = p => `${(8 + (44 - w * s) / 2 + (p[1] * k - x0) * s).toFixed(1)},${(8 + (44 - h * s) / 2 + (-p[0] - y0) * s).toFixed(1)}`;
    return `<svg class="route" viewBox="0 0 60 60" aria-hidden="true">${route.map(r => `<polyline points="${r.map(pt).join(' ')}" fill="none" stroke="#c6f432" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>`).join('')}</svg>`;
  },

  card(r) {
    return `<button class="card run-card" data-run="${esc(r.id)}">${this.thumb(r.route)}<div><b>${fmtKm(r.distance)} ${this.unit(r)}</b>
      <div class="small">${fmtClock(r.secs)} · ${fmtPace(Track.pace(r.secs, r.distance))} /km</div>
      <div class="muted small">${this.title(r)} · ${fmtDateLong(r.startedAt)}</div></div></button>`;
  },

  renderList() {
    const list = [...Store.state.runs].sort((a, b) => b.startedAt - a.startedAt);
    $('#runList').innerHTML = `<h3>Percursos</h3>` + (list.map(r => this.card(r)).join('') ||
      `<p class="muted small">Seus percursos aparecem aqui depois que você finalizar o primeiro.</p>`);
  },

  detail(id) {
    const r = Store.state.runs.find(x => x.id === id);
    if (!r) return;
    const rest = r.distance - r.splits.length * 1000, restSecs = r.secs - r.splits.reduce((a, b) => a + b, 0);
    const rows = r.splits.map((s, i) => [`${i + 1} km`, s]);
    if (rest >= 50) rows.push([fmtKm(rest), restSecs / (rest / 1000)]);
    const pts = r.route.flat();
    const fastest = Math.min(...rows.map(x => x[1]));
    Panel.show(this.title(r), `<p class="muted">${fmtDateLong(r.startedAt)}, ${new Date(r.startedAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</p>
      ${pts.length > 1 ? '<div class="run-map" id="detailMap" style="height:46dvh"></div>' : r.indoor ? '' : '<p class="muted small">Sem sinal do GPS suficiente para desenhar o percurso.</p>'}
      <div class="run-nums"><div><b>${fmtKm(r.distance)}</b><span>${this.unit(r)}</span></div><div><b>${fmtClock(r.secs)}</b><span>tempo</span></div><div><b>${fmtPace(Track.pace(r.secs, r.distance))}</b><span>pace médio /km</span></div></div>
      ${r.approx ? `<p class="muted small">${fmtKm(r.approx)} km foram estimados, ${r.indoor ? 'pelos passos' : 'com o sinal do GPS fraco'}.</p>` : ''}
      ${rows.length ? `<h3>Pace por km</h3>${rows.map(([n, s]) => `<div class="split"><span>${n}</span><i style="width:${Math.round(fastest / s * 100)}%"></i><span>${fmtPace(s)}</span></div>`).join('')}<p class="muted small">Barra maior = km mais rápido.</p>` : ''}
      <button class="btn ghost danger block" id="runDelete">${ic('trash-2')} Apagar percurso</button>`, true);
    if (pts.length > 1) {
      const { map } = this.openMap('detail', $('#detailMap'));
      this.line(r.route).forEach(l => l.addTo(map));
      this.dot(pts[0], '#4ade80').addTo(map);
      this.dot(pts.at(-1), '#ff5d5d').addTo(map);
      map.fitBounds(L.latLngBounds(pts), { padding: [28, 28], maxZoom: 17, animate: false });
    }
    $('#runDelete').onclick = () => {
      if (!confirm('Apagar este percurso?')) return;
      Store.state.runs = Store.state.runs.filter(x => x.id !== id);
      Store.save();
      Panel.close();
      App.refresh();
    };
  },
};

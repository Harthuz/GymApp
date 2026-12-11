// Player do treino: slides verticais estilo TikTok
const Player = {
  slides: [],     // [{type:'overview'|'ex'|'rest'|'summary', i}]
  restDone: {},   // séries feitas quando o último descanso de cada exercício começou
  current: 0,
  observer: null,
  clockInt: null,
  timer: null,    // {slide, endAt, remaining, paused, fired, total}
  timerInt: null,
  lastTickSec: null,

  get A() { return Store.state.active; },

  // ---------- ciclo de vida ----------
  start(workoutId) {
    const s = Store.state;
    if (s.active) {
      if (s.active.workoutId === workoutId) return this.resume();
      if (!confirm(`Há um treino em andamento (${s.active.workoutName}). Descartar e começar este?`)) return;
    }
    const w = Store.workout(workoutId);
    if (!w) return;
    s.active = {
      id: uid(),
      workoutId: w.id,
      workoutName: w.name,
      description: w.description || '',
      startedAt: Date.now(),
      exercises: JSON.parse(JSON.stringify(w.exercises)),
      logs: w.exercises.map(e => Array.from({ length: e.sets || 3 }, () => ({ reps: null, weight: null, done: false }))),
      slide: 0,
    };
    Store.save();
    Alarm.unlock();
    Alarm.askPermission();
    this.open();
  },

  resume() {
    if (!this.A) return;
    Alarm.unlock();
    this.open();
  },

  open() {
    this.restDone = {};
    this.buildSlides();
    this.renderAll();
    this.updateLocks();
    $('#player').classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    const target = Math.min(this.A.slide || 0, this.maxAllowed());
    requestAnimationFrame(() => this.goTo(target, false));
    this.observe();
    this.clockInt = setInterval(() => this.updateClock(), 1000);
    this.updateClock();
    this.wakeLock();
  },

  close() {
    $('#player').classList.add('hidden');
    document.body.style.overflow = '';
    clearInterval(this.clockInt);
    this.stopTimer();
    if (this.observer) this.observer.disconnect();
    this.releaseWake();
    Workouts.render();
  },

  async wakeLock() {
    if (window.AndroidBridge) { try { AndroidBridge.keepScreenOn(true); } catch (e) { /* ignora */ } return; }
    try { if ('wakeLock' in navigator) this._wl = await navigator.wakeLock.request('screen'); } catch (e) { /* ignora */ }
  },
  releaseWake() { if (window.AndroidBridge) try { AndroidBridge.keepScreenOn(false); } catch (e) { /* ignora */ } try { this._wl && this._wl.release(); } catch (e) { /* ignora */ } this._wl = null; },

  // ---------- slides ----------
  buildSlides() {
    const ex = this.A.exercises;
    this.slides = [{ type: 'overview' }];
    // descanso depois de cada exercício: entre as séries ele volta para o mesmo exercício
    ex.forEach((e, i) => this.slides.push({ type: 'ex', i }, { type: 'rest', i }));
    this.slides.push({ type: 'summary' });
  },

  // ---------- regras do fluxo ----------
  exDone(i) { return this.A.logs[i].every(s => s.done); },
  nextSet(i) { return this.A.logs[i].findIndex(s => !s.done); },
  exIdx(i) { return this.slides.findIndex(s => s.type === 'ex' && s.i === i); },
  restIdx(i) { return this.slides.findIndex(s => s.type === 'rest' && s.i === i); },

  // a navegação é livre: dá para rolar e ver qualquer exercício
  maxAllowed() { return this.slides.length - 1; },
  updateLocks() {},

  // primeiro exercício com série pendente (ou o último, se tudo feito)
  firstOpenEx() {
    const j = this.A.exercises.findIndex((e, i) => !this.exDone(i));
    return j < 0 ? this.A.exercises.length - 1 : j;
  },

  // o que vem depois do descanso do exercício i
  afterRestInfo(i) {
    const e = this.A.exercises[i], log = this.A.logs[i];
    if (!this.exDone(i)) {
      const k = this.nextSet(i);
      return { back: true, k, title: `Série ${k + 1} de ${log.length}`, sub: e.name, notify: `Série ${k + 1} de ${e.name}` };
    }
    const next = this.A.exercises[i + 1];
    if (next) return { back: false, title: next.name, sub: `${next.sets}×${next.reps}`, notify: `Próximo: ${next.name}` };
    return { back: false, last: true, title: 'Resumo do treino', sub: 'Todas as séries feitas', notify: 'Treino concluído!' };
  },

  // ao parar/pular o descanso: volta para a série se faltar alguma, senão segue
  afterRest(restIdx) {
    Alarm.stop();
    this.stopTimer();
    const i = this.slides[restIdx].i;
    if (!this.exDone(i)) this.goTo(this.exIdx(i));
    else this.goTo(restIdx + 1);
  },

  renderAll() {
    $('#slides').innerHTML = this.slides.map((sl, idx) => `<section class="slide ${sl.type}" data-idx="${idx}">${this.renderSlide(sl, idx)}</section>`).join('');
  },

  rerender(idx) {
    const el = $(`#slides .slide[data-idx="${idx}"]`);
    if (el) el.innerHTML = this.renderSlide(this.slides[idx], idx);
  },

  renderSlide(sl, idx) {
    if (sl.type === 'overview') return this.renderOverview();
    if (sl.type === 'ex') return this.renderExercise(sl.i);
    if (sl.type === 'rest') return this.renderRest(sl.i, idx);
    return this.renderSummary();
  },

  hint(text = 'Arraste para cima') {
    return `<button class="swipe-hint" data-nav="next">${ic('chevrons-up')} ${text}</button>`;
  },

  renderOverview() {
    const A = this.A;
    const w = Store.workout(A.workoutId) || { exercises: A.exercises };
    const avg = Store.avgDuration(A.workoutId);
    const est = avg || estimateDuration(w);
    const totalSets = A.exercises.reduce((a, e) => a + (e.sets || 0), 0);
    const last = Store.lastSessionOf(A.workoutId);
    return `<div class="slide-body">
      <div class="eyebrow">Treino de hoje</div>
      <h2>${esc(A.workoutName)}</h2>
      ${A.description ? `<div class="target">${esc(A.description)}</div>` : ''}
      <div class="ov-stats">
        <div><b>${fmtMin(est)}</b><span>${avg ? 'duração média' : 'duração estimada'}</span></div>
        <div><b>${A.exercises.length}</b><span>exercícios</span></div>
        <div><b>${totalSets}</b><span>séries</span></div>
      </div>
      ${last ? `<p class="muted small">Última vez: ${fmtDateLong(last.startedAt)} · ${fmtMin((last.finishedAt - last.startedAt) / 1000)}</p>` : ''}
      <ul class="ov-list">
        ${A.exercises.map(e => {
          const h = Store.exerciseHistory(e.name);
          const l = h[h.length - 1];
          return `<li><span>${esc(e.name)}</span><span>${e.sets}×${esc(e.reps)}${l && l.max != null ? ` · ${fmtKg(l.max)}kg` : ''}</span></li>`;
        }).join('')}
      </ul>
    </div>${this.hint('Arraste para começar')}`;
  },

  renderExercise(i) {
    const A = this.A, e = A.exercises[i], log = A.logs[i];
    const hist = Store.exerciseHistory(e.name, A.startedAt);
    const last = hist[hist.length - 1];
    const repsTarget = parseInt(String(e.reps).match(/\d+/)?.[0] || '', 10) || null;
    const pr = hist.reduce((m, h) => (h.max != null && (m == null || h.max > m) ? h.max : m), null);

    const todayStats = setStats(log.filter(s => s.done));
    const points = hist.map(h => ({ label: fmtDate(h.ts), value: h.max }));
    if (todayStats.max != null) points.push({ label: 'hoje', value: todayStats.max, today: true });

    const rows = log.map((s, k) => {
      const ph = last?.sets[k] || last?.sets[last.sets.length - 1];
      const phReps = ph?.reps ?? repsTarget ?? '';
      const phW = ph?.weight ?? e.weight ?? '';
      return `<div class="set-row ${s.done ? 'done' : ''}" data-ex="${i}" data-set="${k}">
        <span class="lbl">Série ${k + 1}</span>
        <input class="in-reps" inputmode="numeric" placeholder="${esc(phReps)}" value="${s.reps ?? ''}" aria-label="Repetições" />
        <input class="in-w" inputmode="decimal" placeholder="${esc(phW === '' ? 'kg' : fmtKg(phW))}" value="${s.weight != null ? fmtKg(s.weight) : ''}" aria-label="Peso kg" />
        <button class="chk" data-act="done" aria-label="Concluir série">${ic('check')}</button>
      </div>`;
    }).join('');

    return `<div class="slide-body">
      <div class="eyebrow">Exercício ${i + 1} de ${A.exercises.length}</div>
      <h2>${esc(e.name)}</h2>
      <div class="target">${e.sets} séries × ${esc(e.reps)} reps · descanso ${e.rest}s${e.weight != null ? ` · sugerido ${fmtKg(e.weight)}kg` : ''}</div>
      ${e.notes ? `<div class="note">${ic('lightbulb')} ${esc(e.notes)}</div>` : ''}
      <div class="last">${last
        ? `Última vez (${fmtDate(last.ts)}): <b>${last.sets.map(s => `${fmtKg(s.weight)}kg×${s.reps ?? '–'}`).join(' · ')}</b>`
        : 'Primeira vez registrando este exercício.'}</div>
      <div class="chart-wrap">
        <div class="chart-title"><span>Evolução da carga (máx. por treino)</span><span>${pr != null ? `recorde ${fmtKg(pr)}kg` : ''}</span></div>
        ${lineChart(points, { unit: 'kg', height: 110 })}
      </div>
      <div class="set-head"><span></span><span>Reps</span><span>Peso (kg)</span><span></span></div>
      <div class="sets-table">${rows}</div>
      <div class="row-actions">
        <button class="btn sm" data-act="addset" data-ex="${i}">${ic('plus')} Série</button>
        <button class="btn sm ghost" data-act="rmset" data-ex="${i}">${ic('minus')} Série</button>
      </div>
    </div>${this.hint('Marque a série e arraste para o descanso')}`;
  },

  renderRest(i, idx) {
    const e = this.A.exercises[i], info = this.afterRestInfo(i);
    const t = this.timer && this.timer.slide === idx ? this.timer : null;
    const total = t ? t.total : e.rest;
    const rem = t ? this.remaining() : e.rest;
    const go = info.back ? `Resetar e voltar para a série ${info.k + 1}` : info.last ? 'Parar e ver o resumo' : 'Parar e ir para o próximo exercício';
    const skip = info.back ? `Pular e voltar para a série ${info.k + 1}` : info.last ? 'Pular e ver o resumo' : 'Pular para o próximo exercício';
    return `<div class="rest-wrap">
      <div class="eyebrow">Descanso</div>
      <div class="ring ${t && t.fired ? 'firing' : ''}" data-ring="${idx}">
        ${this.ringSvg(rem, total)}
        <div class="t">${fmtClock(rem)}</div>
      </div>
      <div class="rest-ctrls">
        <button class="btn" data-act="t-minus">−15s</button>
        <button class="btn primary" data-act="t-toggle">${ic(t && !t.paused ? 'pause' : 'play')}</button>
        <button class="btn" data-act="t-plus">+15s</button>
      </div>
      <button class="btn ${t && t.fired ? 'primary' : 'ghost'}" data-act="t-skip">${t && t.fired ? ic(info.back ? 'refresh-cw' : 'bell-off') + ' ' + go : ic('skip-forward') + ' ' + skip}</button>
      <div class="next-up">${info.back ? 'Próxima série' : info.last ? 'Fim' : 'Próximo exercício'}<b>${esc(info.title)}</b>${esc(info.sub)}</div>
    </div>${this.hint(info.last ? 'Arraste para ver o resumo' : 'Arraste para o próximo exercício')}`;
  },

  ringSvg(rem, total) {
    const r = 54, c = 2 * Math.PI * r;
    const f = total > 0 ? Math.max(0, Math.min(1, rem / total)) : 0;
    return `<svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="${r}" fill="none" stroke="#ffffff14" stroke-width="8"/>
      <circle cx="60" cy="60" r="${r}" fill="none" stroke="#c6f432" stroke-width="8" stroke-linecap="round"
        stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${(c * (1 - f)).toFixed(1)}" style="transition:stroke-dashoffset .25s linear"/></svg>`;
  },

  renderSummary() {
    const A = this.A;
    const elapsed = (Date.now() - A.startedAt) / 1000;
    let sets = 0, volume = 0;
    A.logs.forEach(l => l.filter(s => s.done).forEach(s => { sets++; volume += (s.weight || 0) * (s.reps || 0); }));
    const prev = Store.lastSessionOf(A.workoutId);
    let prevVol = null;
    if (prev) prevVol = prev.exercises.reduce((a, e) => a + setStats(e.sets).volume, 0);
    const volDelta = prevVol ? ((volume - prevVol) / prevVol) * 100 : null;

    const cards = A.exercises.map((e, i) => {
      const done = A.logs[i].filter(s => s.done);
      const today = setStats(done);
      const hist = Store.exerciseHistory(e.name, A.startedAt);
      const last = hist[hist.length - 1];
      let delta = '';
      if (today.max != null && last && last.max != null) {
        const d = today.max - last.max;
        delta = d > 0 ? `<span class="delta up">▲ +${fmtKg(d)}kg</span>` : d < 0 ? `<span class="delta down">▼ ${fmtKg(d)}kg</span>` : `<span class="delta eq">= carga</span>`;
        if (d === 0 && last.reps != null && today.reps !== last.reps) {
          const dr = today.reps - last.reps;
          delta = `<span class="delta ${dr > 0 ? 'up' : 'down'}">${dr > 0 ? '▲ +' : '▼ '}${dr} reps</span>`;
        }
      } else if (today.max != null && !last) delta = `<span class="delta eq">1º registro</span>`;
      else if (!done.length) delta = `<span class="delta eq">não feito</span>`;

      const points = hist.map(h => ({ label: fmtDate(h.ts), value: h.max }));
      if (today.max != null) points.push({ label: 'hoje', value: today.max, today: true });
      const rows = [
        ...(done.length ? [`<div class="today"><span>hoje</span><span>${done.map(s => `${fmtKg(s.weight)}×${s.reps ?? '–'}`).join(' · ')}</span></div>`] : []),
        ...hist.slice(-4).reverse().map(h => `<div><span>${fmtDate(h.ts)}</span><span>${h.sets.map(s => `${fmtKg(s.weight)}×${s.reps ?? '–'}`).join(' · ')}</span></div>`),
      ].join('');
      return `<div class="sum-ex"><h4><span>${esc(e.name)}</span>${delta}</h4>
        ${points.length > 1 ? lineChart(points, { unit: 'kg', height: 80 }) : ''}
        <div class="hist-rows">${rows || '<div>Sem séries registradas</div>'}</div></div>`;
    }).join('');

    const total = A.logs.reduce((n, l) => n + l.length, 0);
    const missingEx = A.exercises.filter((e, i) => !A.logs[i].every(s => s.done)).length;
    const early = sets < total ? `<div class="early-note">${ic('lightbulb')}<div>Faltaram <b>${total - sets} ${total - sets === 1 ? 'série' : 'séries'}</b> em ${missingEx} ${missingEx === 1 ? 'exercício' : 'exercícios'}. Só as séries marcadas (${sets}) serão salvas.
        <button class="btn sm" data-act="resume-workout">${ic('play')} Voltar ao treino</button></div></div>` : '';
    return `<div class="slide-body">
      <div class="eyebrow">Resumo</div>
      <h2>${esc(A.workoutName)}</h2>
      <div class="ov-stats">
        <div><b>${fmtMin(elapsed)}</b><span>duração</span></div>
        <div><b>${sets}</b><span>séries feitas</span></div>
        <div><b>${volume >= 1000 ? (volume / 1000).toFixed(1).replace('.', ',') + 't' : Math.round(volume)}</b><span>volume (kg)</span></div>
      </div>
      ${volDelta != null ? `<p class="small" style="margin-top:-6px">Volume vs. último (${fmtDate(prev.startedAt)}): <span class="delta ${volDelta >= 0 ? 'up' : 'down'}">${volDelta >= 0 ? '▲ +' : '▼ '}${volDelta.toFixed(0)}%</span></p>` : ''}
      ${early}
      ${cards}
      <button class="btn primary block" data-act="finish">${ic('circle-check')} Finalizar e salvar treino</button>
      <button class="btn ghost block danger" data-act="discard">${ic('trash-2')} Descartar este treino</button>
    </div>`;
  },

  // ---------- navegação ----------
  observe() {
    if (this.observer) this.observer.disconnect();
    this.observer = new IntersectionObserver(entries => {
      entries.forEach(en => { if (en.isIntersecting) this.onEnter(+en.target.dataset.idx); });
    }, { root: $('#slides'), threshold: 0.6 });
    $$('#slides .slide').forEach(el => this.observer.observe(el));
  },

  goTo(idx, smooth = true) {
    idx = Math.max(0, Math.min(idx, this.slides.length - 1));
    const el = $(`#slides .slide[data-idx="${idx}"]`);
    if (el) el.scrollIntoView({ behavior: smooth ? 'smooth' : 'instant', block: 'start' });
  },

  onEnter(idx) {
    if (this.current === idx && this._entered) return;
    const from = this._entered ? this.current : -1;
    this._entered = true;
    this.current = idx;
    this.A.slide = idx;
    Store.save();
    $('#progressBar').style.width = `${(idx / (this.slides.length - 1)) * 100}%`;
    const sl = this.slides[idx];

    // encerra o timer se o alarme já tocou e você saiu do descanso,
    // ou se você seguiu para a frente com todas as séries daquele exercício feitas
    if (this.timer && sl.type !== 'rest') {
      const ti = this.slides[this.timer.slide].i;
      if (this.timer.fired || (idx > this.timer.slide && this.exDone(ti))) { Alarm.stop(); this.stopTimer(); }
    }

    if (sl.type === 'rest') {
      const done = this.A.logs[sl.i].filter(s => s.done).length;
      const fromOwnEx = from === this.exIdx(sl.i);
      const last = this.restDone[sl.i] || 0;
      // novo descanso só ao chegar do próprio exercício com uma série nova marcada;
      // só passando por aqui (navegando), o timer não dispara
      if (fromOwnEx && done > last && !(this.timer && this.timer.slide === idx && this.timer.doneAt === done)) {
        this.startTimer(idx, this.A.exercises[sl.i].rest);
      }
    }
    if (sl.type === 'summary') this.rerender(idx);
    $('#btnFinishNow').classList.toggle('hidden', sl.type === 'summary');
    if (sl.type === 'ex') this.rerender(idx); // atualiza gráfico/placeholder
    this.updatePill();
  },

  updateClock() {
    if (!this.A) return;
    $('#playerClock').textContent = fmtClock((Date.now() - this.A.startedAt) / 1000);
  },

  // ---------- timer ----------
  startTimer(slideIdx, seconds) {
    this.stopTimer();
    const done = this.A.logs[this.slides[slideIdx].i].filter(s => s.done).length;
    this.timer = { slide: slideIdx, total: seconds, endAt: Date.now() + seconds * 1000, remaining: seconds, paused: false, fired: false, doneAt: done };
    this.restDone[this.slides[slideIdx].i] = done;
    this.lastTickSec = null;
    this.timerInt = setInterval(() => this.onTimerTick(), 250);
    this.scheduleNative();
    this.rerender(slideIdx);
  },

  stopTimer() {
    clearInterval(this.timerInt);
    this.timerInt = null;
    const old = this.timer;
    this.timer = null;
    Alarm.stop();
    Alarm.cancelScheduled();
    if (old) this.rerender(old.slide);
    this.updatePill();
  },

  // agenda/cancela o alarme do sistema (APK Android) conforme o timer
  scheduleNative() {
    const t = this.timer;
    if (!t || t.paused || t.fired) return Alarm.cancelScheduled();
    Alarm.schedule(this.remaining(), 'Descanso acabou!', this.afterRestInfo(this.slides[t.slide].i).notify);
  },

  remaining() {
    const t = this.timer;
    if (!t) return 0;
    return t.paused ? t.remaining : Math.max(0, (t.endAt - Date.now()) / 1000);
  },

  onTimerTick() {
    const t = this.timer;
    if (!t) return;
    const rem = this.remaining();
    const sec = Math.ceil(rem);
    if (!t.paused && !t.fired && sec <= 3 && sec > 0 && sec !== this.lastTickSec) { this.lastTickSec = sec; Alarm.tick(); }
    if (!t.fired && rem <= 0) {
      t.fired = true;
      Alarm.start('Descanso acabou!', this.afterRestInfo(this.slides[t.slide].i).notify);
      this.rerender(t.slide);
    }
    const ring = $(`[data-ring="${t.slide}"]`);
    if (ring) {
      ring.querySelector('.t').textContent = fmtClock(rem);
      ring.querySelector('svg').outerHTML = this.ringSvg(rem, t.total);
    }
    this.updatePill();
  },

  updatePill() {
    const pill = $('#restPill');
    const t = this.timer;
    if (t && this.current !== t.slide) {
      pill.classList.remove('hidden');
      pill.innerHTML = t.fired ? `${ic('alarm-clock')} 00:00` : `${ic('timer')} ${fmtClock(this.remaining())}`;
    } else pill.classList.add('hidden');
  },

  timerAction(act) {
    const t = this.timer;
    const restIdx = this.current;
    if (!t && act !== 't-skip') {
      // timer já parado: reinicia
      const sl = this.slides[restIdx];
      if (sl.type === 'rest') this.startTimer(restIdx, this.A.exercises[sl.i].rest);
      return;
    }
    if (act === 't-skip') return this.afterRest(restIdx);
    if (t.fired) { Alarm.stop(); }
    if (act === 't-toggle') {
      if (t.paused) { t.endAt = Date.now() + t.remaining * 1000; t.paused = false; }
      else { t.remaining = this.remaining(); t.paused = true; }
    }
    if (act === 't-plus' || act === 't-minus') {
      const d = act === 't-plus' ? 15 : -15;
      if (t.fired) { t.fired = false; t.endAt = Date.now(); t.total = 0; }
      if (t.paused) t.remaining = Math.max(0, t.remaining + d);
      else t.endAt = Math.max(Date.now(), t.endAt + d * 1000);
      t.total = Math.max(t.total + d, this.remaining(), 1);
    }
    this.scheduleNative();
    this.rerender(t.slide);
  },

  // ---------- registro de séries ----------
  updateSetFromRow(row) {
    const i = +row.dataset.ex, k = +row.dataset.set;
    const s = this.A.logs[i][k];
    s.reps = num($('.in-reps', row).value);
    s.weight = num($('.in-w', row).value);
    Store.save();
  },

  toggleDone(row) {
    const i = +row.dataset.ex, k = +row.dataset.set;
    const s = this.A.logs[i][k];
    const rIn = $('.in-reps', row), wIn = $('.in-w', row);
    if (!s.done) {
      // usa o placeholder (última vez / sugerido) se o campo estiver vazio
      if (!rIn.value && rIn.placeholder && /\d/.test(rIn.placeholder)) rIn.value = rIn.placeholder;
      if (!wIn.value && wIn.placeholder && /\d/.test(wIn.placeholder)) wIn.value = wIn.placeholder;
      this.updateSetFromRow(row);
      if (s.reps == null) { rIn.focus(); return toast('Coloque as repetições'); }
      s.done = true;
      // copia o peso para a próxima série se estiver vazia
      const next = this.A.logs[i][k + 1];
      if (next && !next.done && next.weight == null && s.weight != null) {
        const nRow = row.nextElementSibling;
        if (nRow) $('.in-w', nRow).placeholder = fmtKg(s.weight);
      }
      if (navigator.vibrate) navigator.vibrate(30);
    } else s.done = false;
    row.classList.toggle('done', s.done);
    Store.save();
    this.afterSetsChange(i);
    if (s.done) toast(this.exDone(i) ? 'Exercício concluído! Arraste para o descanso' : `Série ${k + 1} feita. Arraste para o descanso`);
  },

  afterSetsChange(i) {
    this.updateLocks();
    const r = this.restIdx(i);
    if (r >= 0) this.rerender(r);
  },

  // finalizar antes de terminar tudo: libera o resumo (salva só as séries marcadas)
  finishNow() {
    this.A.finishing = true;
    Store.save();
    Alarm.stop();
    this.stopTimer();
    this.updateLocks();
    const last = this.slides.length - 1;
    this.rerender(last);
    this.goTo(last);
  },

  resumeWorkout() {
    this.A.finishing = false;
    Store.save();
    this.goTo(this.exIdx(this.firstOpenEx()));
  },

  finish() {
    const A = this.A;
    const exercises = A.exercises.map((e, i) => ({
      name: e.name,
      sets: A.logs[i].filter(s => s.done).map(s => ({ reps: s.reps, weight: s.weight })),
    }));
    const total = exercises.reduce((a, e) => a + e.sets.length, 0);
    if (!total && !confirm('Nenhuma série marcada como feita. Salvar mesmo assim?')) return;
    Store.state.sessions.push({
      id: A.id, workoutId: A.workoutId, workoutName: A.workoutName,
      startedAt: A.startedAt, finishedAt: Date.now(), exercises,
    });
    Store.state.active = null;
    Store.save();
    this.close();
    toast('Treino salvo!');
  },

  discard() {
    if (!confirm('Descartar este treino? As séries registradas hoje serão perdidas.')) return;
    Store.state.active = null;
    Store.save();
    this.close();
  },

  bind() {
    const root = $('#slides');
    $('#btnPlayerClose').onclick = () => this.close();
    $('#btnFinishNow').onclick = () => this.finishNow();
    $('#restPill').onclick = () => this.timer && this.goTo(this.timer.slide);

    root.addEventListener('click', e => {
      const nav = e.target.closest('[data-nav="next"]');
      if (nav) return this.goTo(this.current + 1);
      const btn = e.target.closest('[data-act]');
      if (!btn) {
        // tocar em qualquer lugar do descanso silencia o alarme
        if (Alarm.ringing && e.target.closest('.slide.rest')) Alarm.stop();
        return;
      }
      const act = btn.dataset.act;
      if (act === 'done') return this.toggleDone(btn.closest('.set-row'));
      if (act.startsWith('t-')) return this.timerAction(act);
      if (act === 'addset' || act === 'rmset') {
        const i = +btn.dataset.ex, log = this.A.logs[i];
        if (act === 'addset') log.push({ reps: null, weight: null, done: false });
        else if (log.length > 1) log.pop();
        Store.save();
        this.rerender(this.exIdx(i));
        this.afterSetsChange(i);
        return;
      }
      if (act === 'finish') return this.finish();
      if (act === 'resume-workout') return this.resumeWorkout();
      if (act === 'discard') return this.discard();
    });

    root.addEventListener('change', e => {
      const row = e.target.closest('.set-row');
      if (row) this.updateSetFromRow(row);
    });

    // Enter no campo de reps pula para o peso; no peso, conclui a série
    root.addEventListener('keydown', e => {
      if (e.key !== 'Enter') return;
      const row = e.target.closest('.set-row');
      if (!row) return;
      e.preventDefault();
      if (e.target.classList.contains('in-reps')) $('.in-w', row).focus();
      else { e.target.blur(); this.toggleDone(row); }
    });

    document.addEventListener('keydown', e => {
      if ($('#player').classList.contains('hidden')) return;
      if (['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return;
      if (['ArrowDown', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); this.goTo(this.current + 1); }
      if (['ArrowUp', 'PageUp'].includes(e.key)) { e.preventDefault(); this.goTo(this.current - 1); }
      if (e.key === 'Escape') this.close();
    });

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && !$('#player').classList.contains('hidden')) {
        this.wakeLock();
        this.onTimerTick();
      }
    });
  },
};

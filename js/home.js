// Página inicial: sequência de dias, sugestão do próximo treino e estatísticas da semana/mês
const DAY = 864e5;
const WEEKDAYS = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D']; // segunda a domingo

function dayKey(ts) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function startOfDay(ts) { const d = new Date(ts); d.setHours(0, 0, 0, 0); return d.getTime(); }
function startOfWeek(ts) { // segunda-feira 00:00
  const d = new Date(startOfDay(ts));
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d.getTime();
}
function startOfMonth(ts) { const d = new Date(ts); return new Date(d.getFullYear(), d.getMonth(), 1).getTime(); }
function addDays(ts, n) { const d = new Date(ts); d.setDate(d.getDate() + n); return d.getTime(); }
function addMonths(ts, n) { const d = new Date(ts); return new Date(d.getFullYear(), d.getMonth() + n, 1).getTime(); }
function daysBetween(a, b) { return Math.round((startOfDay(b) - startOfDay(a)) / DAY); }

function fmtVol(kg) {
  if (kg >= 1000) return (kg / 1000).toFixed(1).replace('.', ',') + 't';
  return Math.round(kg) + 'kg';
}

const Home = {
  period: 'semana',

  sessionStats(list) {
    let sets = 0, volume = 0, secs = 0;
    for (const s of list) {
      for (const e of s.exercises) { sets += e.sets.length; volume += setStats(e.sets).volume; }
      secs += Math.max(0, (s.finishedAt - s.startedAt) / 1000);
    }
    return { count: list.length, sets, volume, secs };
  },

  between(a, b) { return Store.state.sessions.filter(s => s.startedAt >= a && s.startedAt < b); },

  // ---------- sequência ----------
  streak() {
    const days = new Set([...Store.state.sessions, ...Store.state.runs].map(s => dayKey(s.startedAt)));
    const today = startOfDay(Date.now());
    const trainedToday = days.has(dayKey(today));
    // a sequência continua viva até o fim de hoje: conta a partir de hoje ou de ontem
    let cur = 0, d = trainedToday ? today : addDays(today, -1);
    while (days.has(dayKey(d))) { cur++; d = addDays(d, -1); }
    let best = 0, run = 0, prev = null;
    [...days].sort().forEach(k => {
      const t = new Date(k + 'T12:00').getTime();
      run = prev != null && daysBetween(prev, t) === 1 ? run + 1 : 1;
      best = Math.max(best, run);
      prev = t;
    });
    return { cur, best: Math.max(best, cur), trainedToday, days };
  },

  streakCard() {
    const { cur, best, trainedToday, days } = this.streak();
    const week = startOfWeek(Date.now()), today = startOfDay(Date.now());
    const dots = WEEKDAYS.map((w, i) => {
      const d = addDays(week, i);
      const cls = [days.has(dayKey(d)) ? 'on' : '', d === today ? 'today' : '', d > today ? 'future' : ''].join(' ');
      return `<button class="wd ${cls}" data-day="${d}" aria-label="Calendário · ${fmtDate(d)}"><i>${days.has(dayKey(d)) ? ic('check') : ''}</i><span>${w}</span></button>`;
    }).join('');
    const msg = trainedToday ? 'Treino de hoje feito' : cur ? 'Treine hoje para manter a sequência' : 'Treine hoje para começar uma sequência';
    return `<div class="card home-streak ${cur ? 'hot' : ''}">
      <div class="streak-top">
        <div class="streak-main">${ic('flame', 'streak-ic')}<div><b>${cur}</b><span>${cur === 1 ? 'dia seguido' : 'dias seguidos'}</span></div></div>
        <div class="streak-best"><b>${best}</b><span>melhor</span></div>
      </div>
      <div class="week-dots">${dots}</div>
      <div class="muted small">${msg}</div>
    </div>`;
  },

  // ---------- sugestão: o treino feito há mais tempo (nunca feito vem primeiro) ----------
  suggestion() {
    const s = Store.state;
    let pick = null, pickLast = Infinity;
    for (const w of s.workouts) {
      const done = s.sessions.filter(x => x.workoutId === w.id || normName(x.workoutName) === normName(w.name));
      const last = done.length ? Math.max(...done.map(x => x.startedAt)) : -Infinity;
      if (last < pickLast) { pick = w; pickLast = last; }
    }
    return pick && { w: pick, last: pickLast === -Infinity ? null : pickLast };
  },

  suggestionCard() {
    const sg = this.suggestion();
    if (!sg) return '';
    const { w, last } = sg;
    let when = 'Ainda não feito';
    if (last) {
      const n = daysBetween(last, Date.now());
      when = n === 0 ? 'Feito hoje' : n === 1 ? 'Último: ontem' : `Último: há ${n} dias (${fmtDate(last)})`;
    }
    const avg = Store.avgDuration(w.id);
    return `<div class="card home-next">
      <div class="eyebrow-sm">${ic('history')} Próximo treino sugerido</div>
      <h3>${esc(w.name)}</h3>
      <div class="muted small">${when} · ${w.exercises.length} exercícios · ~${fmtMin(avg || estimateDuration(w))}</div>
      <div class="next-ex">${w.exercises.slice(0, 4).map(e => esc(e.name)).join(' · ')}${w.exercises.length > 4 ? ` · +${w.exercises.length - 4}` : ''}</div>
      <button class="btn primary block" data-start="${w.id}">${ic('play')} Iniciar ${esc(w.name)}</button>
    </div>`;
  },

  // ---------- estatísticas ----------
  statsCard() {
    if (!Store.state.sessions.length) return '';
    const now = Date.now(), isWeek = this.period === 'semana';
    const a = isWeek ? startOfWeek(now) : startOfMonth(now);
    const b = isWeek ? addDays(a, 7) : addMonths(a, 1);
    const pa = isWeek ? addDays(a, -7) : addMonths(a, -1);
    // compara com o mesmo período da semana/mês anterior (até o mesmo dia e hora)
    const prevEnd = Math.min(a, isWeek ? pa + (now - a) : addDays(pa, daysBetween(a, now)) + (now - startOfDay(now)));
    const cur = this.sessionStats(this.between(a, b)), prev = this.sessionStats(this.between(pa, prevEnd + 1));
    const vs = isWeek ? 'sem. passada' : 'mês passado';
    const delta = (c, p, fmt) => {
      const d = c - p;
      if (!p && !c) return `<em>—</em>`;
      if (Math.abs(d) < 1e-9) return `<em>= ${vs}</em>`;
      return `<em class="${d > 0 ? 'up' : 'down'}">${d > 0 ? '▲' : '▼'} ${fmt(Math.abs(d))} vs. ${vs}</em>`;
    };
    const kpi = (icon, val, label, dl) => `<div class="kpi">${ic(icon)}<b>${val}</b><span>${label}</span>${dl}</div>`;
    const kpis = [
      kpi('dumbbell', cur.count, cur.count === 1 ? 'treino' : 'treinos', delta(cur.count, prev.count, v => v)),
      kpi('layers', cur.sets, 'séries', delta(cur.sets, prev.sets, v => v)),
      kpi('weight', fmtVol(cur.volume), 'volume', delta(cur.volume, prev.volume, fmtVol)),
      kpi('clock', fmtMin(cur.secs), 'tempo', delta(cur.secs, prev.secs, fmtMin)),
    ].join('');
    return `<div class="card home-stats">
      <div class="stats-head">
        <h3>${isWeek ? 'Esta semana' : new Date(now).toLocaleDateString('pt-BR', { month: 'long' }).replace(/^./, c => c.toUpperCase())}</h3>
        <div class="seg seg-sm">
          <button class="seg-btn ${isWeek ? 'active' : ''}" data-period="semana">Semana</button>
          <button class="seg-btn ${!isWeek ? 'active' : ''}" data-period="mes">Mês</button>
        </div>
      </div>
      <div class="kpis kpis4">${kpis}</div>
      <p class="cmp-note">Volume em kg, incluindo lb convertidas e excluindo placas. Comparado com o mesmo período ${isWeek ? 'da semana passada' : 'do mês passado'}.</p>
      ${isWeek ? this.weekChart(a) : this.monthCalendar(a, b)}
    </div>`;
  },

  weekChart(a) {
    const today = startOfDay(Date.now());
    const vals = WEEKDAYS.map((_, i) => {
      const d = addDays(a, i);
      return this.sessionStats(this.between(d, addDays(d, 1))).volume;
    });
    const todayIdx = Math.round((today - a) / DAY);
    if (!vals.some(v => v > 0)) return `<div class="chart-wrap"><div class="chart-empty">Sem volume em kg nesta semana.</div></div>`;
    return `<div class="chart-wrap"><div class="chart-title"><span>Volume por dia (kg)</span><span>${fmtVol(vals.reduce((x, y) => x + y, 0))} na semana</span></div>
      ${barChart(vals, WEEKDAYS, { highlight: todayIdx, fmt: v => fmtVol(v).replace('kg', '') })}</div>`;
  },

  monthCalendar(a, b) {
    const today = startOfDay(Date.now());
    const nDays = daysBetween(a, b), offset = (new Date(a).getDay() + 6) % 7;
    const vols = [];
    for (let i = 0; i < nDays; i++) {
      const d = addDays(a, i);
      const end = addDays(d, 1), list = this.between(d, end);
      vols.push(this.sessionStats(list).volume + (list.length || Runs.between(d, end).length ? 0.001 : 0));
    }
    const max = Math.max(...vols, 1);
    const trained = vols.filter(v => v > 0).length;
    const cells = Array.from({ length: offset }, () => '<div class="cal-d cal-pad"></div>').join('') + vols.map((v, i) => {
      const d = addDays(a, i);
      const lvl = v <= 0 ? 0 : Math.max(1, Math.ceil((v / max) * 4));
      return `<button data-day="${d}" class="cal-d l${lvl} ${d === today ? 'today' : ''} ${d > today ? 'future' : ''}" title="${fmtDate(d)}${v > 0 ? ' · ' + fmtVol(v) : ''}">${i + 1}</button>`;
    }).join('');
    return `<div class="chart-wrap"><div class="chart-title"><span>Dias treinados</span><span>${trained} de ${nDays} dias</span></div>
      <div class="cal">${WEEKDAYS.map(w => `<div class="cal-h">${w}</div>`).join('')}${cells}</div>
      <div class="cal-legend"><span>menos</span><i class="l1"></i><i class="l2"></i><i class="l3"></i><i class="l4"></i><span>mais volume</span></div></div>`;
  },

  render() {
    const el = $('#home');
    const s = Store.state;
    if (!s.workouts.length && !s.sessions.length) { el.innerHTML = ''; return; }
    el.innerHTML = this.streakCard() + this.suggestionCard() + this.statsCard();
  },

  bind() {
    $('#home').onclick = e => {
      const day = e.target.closest('[data-day]');
      if (day) return Calendar.open(+day.dataset.day);
      if (e.target.closest('.week-dots, .home-stats .chart-wrap svg')) return Calendar.open();
      const st = e.target.closest('[data-start]');
      if (st) return Player.start(st.dataset.start);
      const p = e.target.closest('[data-period]');
      if (p) { this.period = p.dataset.period; this.render(); }
    };
  },
};

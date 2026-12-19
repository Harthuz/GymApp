// Gráfico de linha em SVG puro (sem dependências)
function lineChart(points, opts = {}) {
  const pts = points.filter(p => p.value != null).slice(-(opts.max || 12));
  if (pts.length === 0) return `<div class="chart-empty">${opts.empty || 'Sem registros ainda — este será o primeiro!'}</div>`;
  const W = 320, H = opts.height || 120, pl = 30, pr = 10, pt = 14, pb = 20;
  const vals = pts.map(p => p.value);
  let min = Math.min(...vals), max = Math.max(...vals);
  if (min === max) { min -= 5; max += 5; }
  const pad = (max - min) * 0.15; min = Math.max(0, min - pad); max += pad;
  const x = i => pts.length === 1 ? (pl + (W - pl - pr) / 2) : pl + (i * (W - pl - pr)) / (pts.length - 1);
  const y = v => pt + (1 - (v - min) / (max - min)) * (H - pt - pb);
  const line = pts.map((p, i) => `${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(' ');
  const area = `${x(0)},${H - pb} ${line} ${x(pts.length - 1)},${H - pb}`;
  const gid = 'g' + Math.random().toString(36).slice(2, 7);
  const accent = '#c6f432';
  const grid = [0, 0.5, 1].map(f => {
    const v = min + (max - min) * f;
    return `<line x1="${pl}" x2="${W - pr}" y1="${y(v)}" y2="${y(v)}" stroke="#ffffff14"/>` +
      `<text x="${pl - 5}" y="${y(v) + 3}" fill="#8b93a1" font-size="9" text-anchor="end">${Math.round(v)}</text>`;
  }).join('');
  const step = Math.ceil(pts.length / 6);
  const labels = pts.map((p, i) => (i % step === 0 || i === pts.length - 1)
    ? `<text x="${x(i)}" y="${H - 5}" fill="${p.today ? accent : '#8b93a1'}" font-size="9" text-anchor="middle">${esc(p.label)}</text>` : '').join('');
  const dots = pts.map((p, i) => `<circle cx="${x(i)}" cy="${y(p.value)}" r="${p.today ? 5 : 3}" fill="${p.today ? accent : '#0d0f12'}" stroke="${accent}" stroke-width="2"/>`).join('');
  const lastV = pts[pts.length - 1];
  const lastLbl = `<text x="${Math.min(x(pts.length - 1), W - pr - 2)}" y="${y(lastV.value) - 9}" fill="#f2f4f7" font-size="10" font-weight="700" text-anchor="end">${fmtKg(lastV.value)}${opts.unit || ''}</text>`;
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" preserveAspectRatio="none" style="display:block;height:${H}px">
    <defs><linearGradient id="${gid}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${accent}" stop-opacity=".28"/><stop offset="1" stop-color="${accent}" stop-opacity="0"/></linearGradient></defs>
    ${grid}
    ${pts.length > 1 ? `<polygon points="${area}" fill="url(#${gid})"/><polyline points="${line}" fill="none" stroke="${accent}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>` : ''}
    ${dots}${labels}${lastLbl}
  </svg>`;
}

// Gráfico de barras em SVG (ex.: volume por dia da semana)
function barChart(values, labels, opts = {}) {
  const W = 320, H = opts.height || 130, pt = 18, pb = 20, gap = 10;
  const n = values.length, bw = (W - gap * (n + 1)) / n;
  const max = Math.max(...values, 0);
  const y = v => max > 0 ? (H - pb) - (v / max) * (H - pb - pt) : H - pb;
  const fmt = opts.fmt || (v => Math.round(v));
  const bars = values.map((v, i) => {
    const x = gap + i * (bw + gap), top = v > 0 ? Math.min(y(v), H - pb - 4) : H - pb - 3;
    const hi = i === opts.highlight;
    const fill = v > 0 ? (hi ? '#c6f432' : 'rgba(198,244,50,.45)') : '#ffffff14';
    return `<rect x="${x.toFixed(1)}" y="${top.toFixed(1)}" width="${bw.toFixed(1)}" height="${(H - pb - top).toFixed(1)}" rx="5" fill="${fill}"/>` +
      (v > 0 ? `<text x="${(x + bw / 2).toFixed(1)}" y="${(top - 5).toFixed(1)}" fill="#f2f4f7" font-size="9" font-weight="600" text-anchor="middle">${esc(fmt(v))}</text>` : '') +
      `<text x="${(x + bw / 2).toFixed(1)}" y="${H - 5}" fill="${hi ? '#c6f432' : '#8b93a1'}" font-size="10" font-weight="${hi ? 700 : 400}" text-anchor="middle">${esc(labels[i])}</text>`;
  }).join('');
  return `<svg viewBox="0 0 ${W} ${H}" style="display:block;width:100%;height:auto">${bars}</svg>`;
}

// Menu de progressão compartilhado pelos slides e pelo histórico.
const Progress = {
  records(name, unit, log) {
    const a = Store.state.active;
    const hist = Store.exerciseHistory(name, log ? a.startedAt : Infinity, unit);
    if (log) {
      const sets = log.filter(s => s.done);
      hist.push({ ts: a.startedAt, today: true, sets, ...setStats(sets, unit) });
    }
    return hist;
  },

  graph(records, field, unit, height, max = 12) {
    return lineChart(records.map(r => ({ label: r.today ? 'atual' : fmtDate(r.ts),
      value: r[field], today: r.today })), { height, max, unit: field === 'avgReps' ? '' : ' ' + UNITS[unit],
      empty: 'Sem registros nesta medida' });
  },

  preview(i) {
    const a = Store.state.active, e = a.exercises[i], unit = unitOf(e);
    const records = this.records(e.name, unit, a.logs[i]);
    const avg = records.at(-1).avgReps, prev = records.at(-2)?.avgReps;
    const values = records.map(r => r.max).filter(v => v != null);
    return `<button class="chart-wrap progress-chart" data-progress="${i}">
      <span class="chart-title">Carga máxima (${UNITS[unit]}) <b>${values.length ? 'Recorde ' + fmtKg(Math.max(...values)) : ''}</b></span>
      ${this.graph(records, 'max', unit, 92)}
      <span class="chart-title">Reps por série · média <b>${fmtKg(avg)} atual · ${fmtKg(prev)} anterior</b></span>
      ${this.graph(records, 'avgReps', unit, 80)}
      <span class="small">Ver progressão detalhada ›</span></button>`;
  },

  open(name, unit, log) {
    Panel.show('Progressão · ' + name, `<label>Medida<select id="metric">
      <option value="avgReps">Média de repetições por série</option>
      ${Object.entries(UNITS).map(([k,v]) => `<option value="${k}">Carga máxima · ${v}</option>`).join('')}
      </select></label><label>Período<select id="range"><option value="12">Últimos 12 treinos</option>
      <option value="6">Últimos 6 treinos</option><option value="all">Todo o histórico</option></select></label>
      <div id="progressData"></div>`);
    const draw = () => {
      const metric = $('#metric').value, avg = metric === 'avgReps';
      const records = this.records(name, avg ? unit : metric, log).slice(-Number($('#range').value) || 0);
      const field = avg ? 'avgReps' : 'max';
      $('#progressData').innerHTML = this.graph(records, field, metric, 190, records.length) +
        records.reverse().map(r => `<div class="card"><b>${r.today ? 'Atual · ' : ''}${fmtDate(r.ts, true)} · ${fmtKg(r[field])} ${avg ? 'reps/série' : UNITS[metric]}</b>
        <div class="small muted">${r.sets.map(s => fmtSet(s) + (s.note ? ' · ' + esc(s.note) : '')).join('<br>') || 'Nenhuma série concluída'}</div></div>`).join('');
    };
    $('#metric').onchange = $('#range').onchange = draw;
    draw();
  },
};

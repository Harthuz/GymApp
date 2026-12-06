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

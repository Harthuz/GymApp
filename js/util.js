// Utilidades gerais
const $ = (sel, el = document) => el.querySelector(sel);
const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// Nome normalizado para casar histórico de exercícios (sem acento, minúsculo)
function normName(s) {
  return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

function num(v) {
  if (v === '' || v == null) return null;
  const n = parseFloat(String(v).replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}

function fmtKg(n) {
  if (n == null) return '–';
  return (Math.round(n * 10) / 10).toString().replace('.', ',');
}

function fmtClock(sec) {
  sec = Math.max(0, Math.round(sec));
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  const mm = String(m).padStart(2, '0'), ss = String(s).padStart(2, '0');
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

function fmtMin(sec) {
  const m = Math.round(sec / 60);
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}`;
}

function fmtDate(ts, withYear = false) {
  const d = new Date(ts);
  const o = { day: '2-digit', month: '2-digit' };
  if (withYear) o.year = '2-digit';
  return d.toLocaleDateString('pt-BR', o);
}

function fmtDateLong(ts) {
  return new Date(ts).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: 'short' });
}

function toast(msg, ms = 2200) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.classList.remove('show'), ms);
}

async function copyText(text) {
  if (window.AndroidBridge) { try { AndroidBridge.copyText(text); return true; } catch (e) { /* fallback */ } }
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch (e) { /* cai no fallback */ }
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed'; ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  ta.setSelectionRange(0, text.length);
  let ok = false;
  try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
  ta.remove();
  return ok;
}

function download(filename, text) {
  if (window.AndroidBridge) {
    try { AndroidBridge.saveFile(filename, text); return; } catch (e) { /* fallback */ }
  }
  const blob = new Blob([text], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}

const UNITS = { kg: 'kg', lb: 'lb', plates: 'placas', pin: 'nº da placa' };
function unitOf(item) {
  return Object.hasOwn(UNITS, item?.unit) ? item.unit : 'kg';
}
function unitOptions(item) {
  return Object.entries(UNITS).map(([key, label]) =>
    `<option value="${key}" ${unitOf(item) === key ? 'selected' : ''}>${label}</option>`).join('');
}
function loadIn(set, unit = 'kg') {
  if (set?.weight == null) return null;
  const from = unitOf(set);
  if (from === unit) return set.weight;
  if (from === 'lb' && unit === 'kg') return set.weight * 0.45359237;
  if (from === 'kg' && unit === 'lb') return set.weight / 0.45359237;
  return null;
}
function fmtLoad(item) {
  if (item.weight == null) return '–';
  return unitOf(item) === 'pin' ? 'nº ' + fmtKg(item.weight) : fmtKg(item.weight) + ' ' + UNITS[unitOf(item)];
}
function fmtSet(s) {
  return `${fmtLoad(s)} × ${s.reps ?? '–'}`;
}

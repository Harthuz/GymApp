// Formato JSON de treino que o app lê + prompt para IAs externas

const FORMAT_EXAMPLE = {
  treinos: [
    {
      nome: 'Treino A - Peito e Tríceps',
      descricao: 'Hipertrofia, ~55 min',
      exercicios: [
        { nome: 'Supino reto com barra', series: 4, repeticoes: '8-10', descanso_segundos: 90, peso_sugerido_kg: 40, observacoes: 'Desça controlando' },
        { nome: 'Tríceps na polia (corda)', series: 3, repeticoes: '12', descanso_segundos: 60, peso_sugerido_kg: null, observacoes: '' },
      ],
    },
  ],
};

const FORMAT_RULES = `Regras do formato:
- Responda SOMENTE com um bloco JSON válido, sem texto antes ou depois.
- Raiz: objeto com a chave "treinos" (lista). Cada treino tem "nome", "descricao" e "exercicios".
- Cada exercício: "nome" (texto, nome usual em português), "series" (inteiro), "repeticoes" (texto, ex.: "10" ou "8-12"), "descanso_segundos" (inteiro), "peso_sugerido_kg" (número ou null), "observacoes" (texto curto, pode ser "").
- Use sempre o mesmo nome para o mesmo exercício (o app usa o nome para acompanhar a evolução).
- Não use comentários nem vírgula sobrando no JSON.
- Opcional: "historico" (lista) com treinos já feitos: {"data": "AAAA-MM-DD", "treino": "nome", "modelo": "nome do treino-modelo (opcional)", "exercicios": [{"nome": "...", "series": [{"reps": 8, "peso_kg": 80}]}]}.`;

// Nomes já cadastrados, para a IA reaproveitar em vez de criar variações.
function exerciseNamesRule() {
  const names = Exercises.list.map(x => x.name).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  return names.length ? `\nExercícios já cadastrados no app. Quando o exercício for um destes, copie o nome exatamente. Só crie um nome novo se não houver equivalente:\n${names.map(n => '- ' + n).join('\n')}\n` : '';
}

function buildExternalPrompt(goal) {
  const g = (goal || '').trim() || '[DESCREVA AQUI O TREINO QUE VOCÊ QUER: objetivo, divisão, tempo disponível, equipamentos, limitações]';
  return `Você é um personal trainer. Monte o(s) treino(s) de academia pedido(s) abaixo e devolva no formato JSON exato que meu aplicativo importa.

Pedido: ${g}

${FORMAT_RULES}
${exerciseNamesRule()}
Exemplo do formato:
${JSON.stringify(FORMAT_EXAMPLE, null, 2)}`;
}

// Extrai o primeiro JSON de um texto (aceita ```json ... ```)
function extractJSON(text) {
  if (!text) return null;
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidates = [];
  if (fence) candidates.push(fence[1]);
  candidates.push(text);
  for (const c of candidates) {
    const t = c.trim();
    const iObj = t.indexOf('{'), iArr = t.indexOf('[');
    let start = -1;
    if (iObj >= 0 && (iArr < 0 || iObj < iArr)) start = iObj; else start = iArr;
    if (start < 0) continue;
    const endChar = t[start] === '{' ? '}' : ']';
    const end = t.lastIndexOf(endChar);
    if (end <= start) continue;
    const slice = t.slice(start, end + 1);
    try { return JSON.parse(slice); } catch (e) {
      // tenta remover vírgulas sobrando
      try { return JSON.parse(slice.replace(/,\s*([}\]])/g, '$1')); } catch (e2) { /* segue */ }
    }
  }
  return null;
}

const pick = (o, ...keys) => { for (const k of keys) if (o && o[k] != null && o[k] !== '') return o[k]; return undefined; };

// Converte qualquer variação aceitável em lista de treinos internos
function normalizeWorkouts(data) {
  const errors = [];
  let list;
  if (Array.isArray(data)) list = data;
  else if (data && (data.treinos || data.workouts)) list = data.treinos || data.workouts;
  else if (data && (data.treino || data.workout)) list = [data.treino || data.workout];
  else if (data && (data.exercicios || data.exercises)) list = [data];
  else return { workouts: [], errors: ['Não encontrei a chave "treinos" nem "exercicios" no JSON.'] };

  const workouts = [];
  list.forEach((w, wi) => {
    const name = pick(w, 'nome', 'name', 'titulo', 'title') || `Treino importado ${wi + 1}`;
    const exs = pick(w, 'exercicios', 'exercises') || [];
    if (!Array.isArray(exs) || !exs.length) { errors.push(`"${name}": sem exercícios.`); return; }
    const exercises = [];
    exs.forEach((e, ei) => {
      const en = pick(e, 'nome', 'name', 'exercicio', 'exercise');
      if (!en) { errors.push(`"${name}" exercício ${ei + 1}: sem nome (ignorado).`); return; }
      const sets = parseInt(pick(e, 'series', 'séries', 'sets') ?? 3, 10) || 3;
      exercises.push({
        name: String(en).trim(),
        sets: Math.min(Math.max(sets, 1), 12),
        reps: String(pick(e, 'repeticoes', 'repetições', 'reps', 'repetitions') ?? '10'),
        rest: parseInt(pick(e, 'descanso_segundos', 'descanso', 'rest', 'rest_seconds') ?? 90, 10) || 90,
        unit: unitOf({ unit: e.unidade || e.unit }),
        weight: num(pick(e, 'peso_sugerido_kg', 'peso_kg', 'peso', 'weight', 'weight_kg')),
        notes: String(pick(e, 'observacoes', 'observações', 'obs', 'notes') ?? ''),
      });
    });
    if (exercises.length) {
      workouts.push({
        id: uid(),
        name: String(name).trim(),
        description: String(pick(w, 'descricao', 'descrição', 'description') ?? ''),
        createdAt: Date.now(),
        exercises,
      });
    }
  });
  if (!workouts.length && !errors.length) errors.push('Nenhum treino válido encontrado.');
  return { workouts, errors };
}

// ---------- Histórico (sessões já feitas) no formato padrão ----------
// "historico": [{ "data": "2026-11-09", "hora": "19:00", "treino": "Perna", "duracao_min": 50,
//   "exercicios": [{ "nome": "Agachamento livre", "series": [{ "reps": 8, "peso_kg": 80 }, "8x80", "10"] }] }]
function parseSetEntry(x) {
  if (x == null) return null;
  if (typeof x === 'number') return { reps: x, weight: null };
  if (typeof x === 'string') {
    // "8x80", "8 x 80kg", "8", "x52.5", "@52,5"
    const m = x.trim().match(/^(\d+)?\s*(?:[x×@]\s*([\d.,]+))?/i);
    if (!m || (m[1] == null && m[2] == null)) return null;
    return { reps: m[1] != null ? parseInt(m[1], 10) : null, weight: m[2] != null ? num(m[2]) : null };
  }
  const reps = pick(x, 'reps', 'repeticoes', 'repetições');
  const weight = pick(x, 'peso_kg', 'peso', 'weight', 'weight_kg', 'kg');
  if (reps == null && weight == null) return null;
  return { unit: unitOf({ unit: x.unidade || x.unit }), note: String(x.anotacao || x.note || ''), reps: reps != null ? parseInt(reps, 10) : null, weight: weight != null ? num(weight) : null };
}

function parseDate(d, hora) {
  if (typeof d === 'number') return d;
  const s = String(d || '').trim();
  let y, mo, da, h = 19, mi = 0, m;
  if ((m = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/))) { [, y, mo, da] = m; if (m[4]) { h = +m[4]; mi = +m[5]; } }
  else if ((m = s.match(/^(\d{2})\/(\d{2})\/(\d{4})/))) { [, da, mo, y] = m; }
  else return null;
  if (hora && (m = String(hora).match(/(\d{1,2}):(\d{2})/))) { h = +m[1]; mi = +m[2]; }
  const t = new Date(+y, +mo - 1, +da, h, mi).getTime();
  return Number.isFinite(t) ? t : null;
}

function normalizeHistory(list) {
  const sessions = [], errors = [];
  (Array.isArray(list) ? list : []).forEach((h, hi) => {
    const startedAt = parseDate(pick(h, 'data', 'date', 'dia'), pick(h, 'hora', 'time'));
    const name = String(pick(h, 'treino', 'nome', 'workout', 'name') || 'Treino');
    if (!startedAt) { errors.push(`Histórico ${hi + 1} ("${name}"): data inválida (use "AAAA-MM-DD").`); return; }
    let est = 0;
    const exercises = (pick(h, 'exercicios', 'exercises') || []).map(e => {
      const sets = (pick(e, 'series', 'séries', 'sets') || []).map(parseSetEntry).filter(Boolean);
      est += sets.length * 45 + Math.max(0, sets.length - 1) * 75 + 90;
      return { name: String(pick(e, 'nome', 'name') || '').trim(), sets };
    }).filter(e => e.name && e.sets.length);
    if (!exercises.length) { errors.push(`Histórico ${hi + 1} ("${name}"): sem séries registradas.`); return; }
    const dur = num(pick(h, 'duracao_min', 'duração_min', 'duration_min'));
    const modelo = pick(h, 'modelo', 'template');
    sessions.push({ id: uid(), workoutId: null, workoutName: name, template: modelo ? String(modelo) : undefined, startedAt, finishedAt: startedAt + (dur ? dur * 60 : est) * 1000, exercises });
  });
  return { sessions, errors };
}

// Entrada única do formato padrão: { "treinos": [...], "historico": [...] } (os dois opcionais)
function normalizeImport(data) {
  const hasHist = data && !Array.isArray(data) && (data.historico || data.histórico || data.history || data.sessoes);
  const hasTreinos = data && (Array.isArray(data) || data.treinos || data.workouts || data.treino || data.workout || data.exercicios || data.exercises);
  let workouts = [], sessions = [], errors = [];
  if (hasTreinos) ({ workouts, errors } = normalizeWorkouts(data));
  if (hasHist) {
    const r = normalizeHistory(data.historico || data.histórico || data.history || data.sessoes);
    sessions = r.sessions; errors = errors.concat(r.errors);
  }
  if (!hasTreinos && !hasHist) errors.push('Não encontrei "treinos" nem "historico" no JSON.');
  return { workouts, sessions, errors };
}

function workoutToJSON(w) {
  return {
    nome: w.name,
    descricao: w.description || '',
    exercicios: w.exercises.map(e => ({
      nome: e.name, series: e.sets, repeticoes: e.reps, descanso_segundos: e.rest,
      ...(unitOf(e) === 'kg' ? { peso_sugerido_kg: e.weight ?? null } : { peso: e.weight ?? null, unidade: e.unit }),
      observacoes: e.notes || '',
    })),
  };
}

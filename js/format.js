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
- Não use comentários nem vírgula sobrando no JSON.`;

function buildExternalPrompt(goal) {
  const g = (goal || '').trim() || '[DESCREVA AQUI O TREINO QUE VOCÊ QUER: objetivo, divisão, tempo disponível, equipamentos, limitações]';
  return `Você é um personal trainer. Monte o(s) treino(s) de academia pedido(s) abaixo e devolva no formato JSON exato que meu aplicativo importa.

Pedido: ${g}

${FORMAT_RULES}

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

function workoutToJSON(w) {
  return {
    nome: w.name,
    descricao: w.description || '',
    exercicios: w.exercises.map(e => ({
      nome: e.name, series: e.sets, repeticoes: e.reps, descanso_segundos: e.rest,
      peso_sugerido_kg: e.weight ?? null, observacoes: e.notes || '',
    })),
  };
}

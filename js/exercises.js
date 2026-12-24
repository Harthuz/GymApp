// Catálogo de exercícios: cada exercício existe uma única vez.
// Treinos e sessões guardam { exerciseId, name }. O nome é sempre o do catálogo.
// "aliases" são nomes antigos ou alternativos que levam ao mesmo exercício.
const EX_STOPWORDS = new Set(['a', 'o', 'as', 'os', 'na', 'no', 'nas', 'nos', 'de', 'da', 'do', 'das', 'dos', 'com', 'em', 'e', 'ao']);

// "Crucifixo polia alta" e "Crucifixo na polia alta" geram as mesmas palavras.
function exerciseWords(name) {
  const words = normName(name).replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean);
  const main = words.filter(w => !EX_STOPWORDS.has(w));
  return (main.length ? main : words).map(w => (w.length > 3 ? w.replace(/s$/, '') : w));
}
const exerciseKey = name => exerciseWords(name).join(' ') || normName(name);

// Grupo muscular deduzido do nome. A primeira regra que casar vale, então a ordem importa.
const EX_GROUPS = ['Peito', 'Costas', 'Ombros', 'Bíceps', 'Tríceps', 'Antebraço', 'Pernas', 'Glúteos', 'Panturrilhas', 'Abdômen', 'Cardio', 'Outros'];
const EX_GROUP_RULES = [
  ['Panturrilhas', /panturrilha|gemeos|soleo|plantar/],
  ['Abdômen', /abdom|obliquo|prancha|crunch|infra\b|elevacao de (pernas?|joelhos?)/],
  ['Antebraço', /antebraco|punho/],
  ['Pernas', /femoral|posterior(es)? de coxa|quadriceps|flexao de (pernas?|joelhos?)/],
  ['Tríceps', /triceps|frances|testa\b|supino fechado|mergulho|paralelas?\b/],
  ['Glúteos', /gluteo|pelvica|hip thrust|abdutora|abducao/],
  ['Ombros', /ombro|deltoide|desenvolvimento|elevacao (lateral|frontal)|remada alta|face ?pull|(crucifixo|voador|peck ?deck|fly) (invers|revers)|arnold/],
  ['Bíceps', /biceps|rosca|scott/],
  ['Pernas', /agach|leg ?press|hack|afundo|passada|avanco|bulgaro|extensora|flexora|adutora|aducao|stiff|romeno|sumo|coxa|pernas?\b/],
  ['Peito', /peito|peitoral|supino|crucifixo|cross ?over|voador|peck|\bfly\b|flexao|flexoes/],
  ['Costas', /costas|dorsal|puxad|puxador|remada|pull ?down|pull ?over|barra fixa|serrote|terra\b|lombar|encolhimento|trapezio/],
  ['Cardio', /cardio|esteira|bicicleta|\bbike\b|eliptico|corrida|caminhada|escada|pular corda/],
];

const EX_SORTS = {
  az: ['A–Z', () => 0],
  recent: ['Mais recentes', (a, b) => (b.last || 0) - (a.last || 0) || a.sessions - b.sessions],
  rare: ['Menos feitos', (a, b) => a.sessions - b.sessions || (b.last || 0) - (a.last || 0)],
};

const Exercises = {
  get list() { return Store.state.exercises; },

  get(id) { return this.list.find(x => x.id === id); },

  find(name) {
    const key = exerciseKey(name);
    return this.list.find(x => exerciseKey(x.name) === key) ||
      this.list.find(x => x.aliases.some(a => exerciseKey(a) === key));
  },

  // "group" só existe quando o usuário escolheu; senão vale o deduzido do nome.
  guessGroup(name) {
    const n = normName(name);
    return EX_GROUP_RULES.find(([, re]) => re.test(n))?.[0] || 'Outros';
  },
  groupOf(x) { return EX_GROUPS.includes(x.group) ? x.group : this.guessGroup(x.name); },

  // Retorna o exercício existente ou cria um novo.
  ensure(name) {
    const clean = String(name || '').replace(/\s+/g, ' ').trim();
    let x = this.find(clean);
    if (!x) {
      x = { id: uid(), name: clean, aliases: [], createdAt: Date.now() };
      this.list.push(x);
    }
    return x;
  },

  // Exercícios com palavras em comum, do mais parecido para o menos.
  similar(name) {
    const a = new Set(exerciseWords(name));
    return this.list.map(x => {
      const b = new Set(exerciseWords(x.name));
      const common = [...a].filter(w => b.has(w)).length;
      return { x, score: common / Math.min(a.size, b.size), common };
    }).filter(r => r.score >= 0.6 && (r.common > 1 || a.size === 1 || r.score === 1))
      .sort((p, q) => q.score - p.score || q.common - p.common).map(r => r.x);
  },

  // Todos os lugares que citam exercícios.
  entries(state = Store.state) {
    return [...state.workouts, ...state.sessions, state.active].filter(Boolean).flatMap(w => w.exercises);
  },

  link(entries) {
    for (const e of entries) {
      const x = (e.exerciseId && this.get(e.exerciseId)) || this.ensure(e.name);
      e.exerciseId = x.id;
      e.name = x.name;
    }
  },

  // Dados de versões antigas não têm catálogo: monta a partir dos treinos e do histórico.
  migrate(state) {
    state.exercises = (Array.isArray(state.exercises) ? state.exercises : [])
      .filter(x => x?.id && x.name).map(x => ({ ...x, aliases: Array.isArray(x.aliases) ? x.aliases : [] }));
    this.link(this.entries(state));
  },

  usage(id) {
    const has = w => w.exercises.some(e => e.exerciseId === id);
    const { workouts, sessions, active } = Store.state;
    const done = sessions.filter(s => s.exercises.some(e => e.exerciseId === id && e.sets.length));
    return {
      workouts: workouts.filter(has).length, sessions: done.length,
      last: done.length ? Math.max(...done.map(s => s.startedAt)) : null,
      any: workouts.some(has) || sessions.some(has) || !!(active && has(active)),
    };
  },

  lastUnit(id) {
    const s = [...Store.state.sessions].sort((a, b) => b.startedAt - a.startedAt)
      .find(w => w.exercises.some(e => e.exerciseId === id && e.sets.length));
    return unitOf(s?.exercises.find(e => e.exerciseId === id && e.sets.length).sets.at(-1));
  },

  rename(id, name) {
    const x = this.get(id), clean = String(name || '').replace(/\s+/g, ' ').trim();
    if (!x || !clean || clean === x.name) return false;
    const other = this.find(clean);
    if (other && other !== x) { toast(`Já existe "${other.name}". Use Juntar.`, 3500); return false; }
    if (!x.aliases.includes(x.name)) x.aliases.push(x.name);
    x.name = clean;
    x.aliases = x.aliases.filter(a => a !== clean);
    this.entries().forEach(e => { if (e.exerciseId === id) e.name = clean; });
    return true;
  },

  // Passa tudo de "from" para "to". O nome antigo vira apelido.
  merge(fromId, toId) {
    const from = this.get(fromId), to = this.get(toId);
    if (!from || !to || from === to) return false;
    to.aliases = [...new Set([...to.aliases, from.name, ...from.aliases])].filter(a => a !== to.name);
    if (!to.group && from.group) to.group = from.group;
    this.entries().forEach(e => { if (e.exerciseId === fromId) { e.exerciseId = toId; e.name = to.name; } });
    Store.state.exercises = this.list.filter(x => x !== from);
    return true;
  },

  remove(id) {
    if (this.usage(id).any) return false;
    Store.state.exercises = this.list.filter(x => x.id !== id);
    return true;
  },

  // ---------- seletor ----------
  sort: 'az',

  // allowCreate: mostra "Criar novo". exclude: id que não pode ser escolhido.
  pick({ title = 'Escolher exercício', allowCreate = true, exclude = null, onPick }) {
    Panel.show(title, `<input id="exSearch" type="search" placeholder="Buscar${allowCreate ? ' ou digitar um novo nome' : ' exercício'}" autocomplete="off" aria-label="Buscar exercício" />
      <div id="exGroups" class="chips" role="group" aria-label="Filtrar por grupo muscular"></div>
      <div id="exSort" class="seg seg-sm" role="group" aria-label="Ordenar"></div>
      <div id="exCreate"></div><div id="exOptions" class="ex-options"></div>`);
    const choose = x => { Panel.close(); onPick(x); };
    const usage = new Map(this.list.map(x => [x.id, this.usage(x.id)]));
    const groups = EX_GROUPS.filter(g => this.list.some(x => x.id !== exclude && this.groupOf(x) === g));
    let group = '';
    const option = x => {
      const u = usage.get(x.id);
      const info = u.sessions ? `feito ${u.sessions}× · último ${fmtDate(u.last)}` : u.workouts ? 'em treino, ainda não feito' : 'ainda não usado';
      return `<button class="ex-option" data-id="${esc(x.id)}"><b>${esc(x.name)}</b><span class="muted small">${this.groupOf(x)} · ${info}</span></button>`;
    };
    const draw = () => {
      const q = $('#exSearch').value.trim(), words = exerciseWords(q);
      $('#exGroups').innerHTML = groups.length < 2 ? '' : ['', ...groups].map(g =>
        `<button class="chip${g === group ? ' active' : ''}" data-group="${g}" aria-pressed="${g === group}">${g || 'Todos'}</button>`).join('');
      $('#exSort').innerHTML = Object.entries(EX_SORTS).map(([k, [label]]) =>
        `<button class="seg-btn${k === this.sort ? ' active' : ''}" data-sort="${k}" aria-pressed="${k === this.sort}">${label}</button>`).join('');
      const all = this.list.filter(x => x.id !== exclude && (!group || this.groupOf(x) === group))
        .sort((a, b) => EX_SORTS[this.sort][1](usage.get(a.id), usage.get(b.id)) || a.name.localeCompare(b.name, 'pt-BR'));
      const hits = q ? all.filter(x => { const t = [x.name, ...x.aliases].map(normName).join(' '); return words.every(w => t.includes(w)); }) : all;
      const near = q ? this.similar(q).filter(x => x.id !== exclude && !hits.includes(x)) : [];
      const same = q && this.find(q);
      $('#exCreate').innerHTML = !allowCreate ? '' : !q
        ? `<button class="btn block" data-new>${ic('plus')} Criar novo exercício</button>`
        : same ? `<p class="muted small">Já cadastrado como <b>${esc(same.name)}</b>.</p>`
          : `<button class="btn block" data-new>${ic('plus')} Criar “${esc(q)}”</button>`;
      if (same && same.id !== exclude && !hits.includes(same)) hits.unshift(same);
      const rest = near.filter(x => x !== same);
      $('#exOptions').innerHTML = hits.map(option).join('') +
        (rest.length ? `<p class="muted small">Parecidos</p>${rest.map(option).join('')}` : '') ||
        `<p class="muted small">${q ? 'Nenhum exercício encontrado.' : 'Nenhum exercício cadastrado ainda.'}</p>`;
    };
    $('#exSearch').oninput = draw;
    $('#exGroups').onclick = e => {
      const b = e.target.closest('[data-group]');
      if (!b) return;
      group = b.dataset.group;
      const left = $('#exGroups').scrollLeft;
      draw();
      $('#exGroups').scrollLeft = left;
    };
    $('#exSort').onclick = e => {
      const b = e.target.closest('[data-sort]');
      if (b) { this.sort = b.dataset.sort; draw(); }
    };
    $('#exCreate').onclick = e => {
      if (!e.target.closest('[data-new]')) return;
      const name = $('#exSearch').value.trim() || (prompt('Nome do novo exercício') || '').trim();
      if (!name) return;
      const same = this.find(name);
      if (same) {
        if (same.id === exclude) return;
        toast(`"${same.name}" já existe e foi usado`, 3000);
        return choose(same);
      }
      const near = this.similar(name);
      if (near.length && !confirm(`Já existe parecido: ${near.slice(0, 3).map(x => x.name).join(', ')}.\n\nCriar "${name}" mesmo assim?`)) {
        $('#exSearch').value = name;
        return draw();
      }
      const x = this.ensure(name);
      // Nome que não diz o grupo: usa o do filtro aberto.
      if (group && this.groupOf(x) === 'Outros') x.group = group;
      Store.save();
      choose(x);
    };
    $('#exOptions').onclick = e => {
      const b = e.target.closest('[data-id]');
      if (b) choose(this.get(b.dataset.id));
    };
    draw();
  },
};

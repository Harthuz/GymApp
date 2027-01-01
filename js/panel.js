const Panel = {
  show(title, content, full = false) {
    const panel = $('#panel');
    panel.classList.toggle('full', full);
    panel.innerHTML = `<div class="sheet-inner"><div class="sheet-head"><h2>${esc(title)}</h2>
      <button class="icon-btn" id="panelClose" aria-label="Fechar">${ic('x')}</button></div>${content}</div>`;
    panel.classList.remove('hidden');
    $('#panelClose').onclick = () => this.close();
    panel.onclick = e => { if (e.target === panel) this.close(); };
  },
  close() {
    Runs.closeMap('detail');
    $('#panel').classList.add('hidden');
    $('#panel').replaceChildren();
  },
};

const Calendar = {
  open(day = startOfDay(Date.now())) {
    const first = startOfMonth(day), next = addMonths(first, 1);
    const title = new Date(day).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
    const list = Home.between(day, addDays(day, 1)), runs = Runs.between(day, addDays(day, 1));
    Panel.show('Calendário', `<div class="sheet-head">
      <button class="btn" id="prevMonth" aria-label="Mês anterior">‹</button>
      <b>${title}</b><button class="btn" id="nextMonth" aria-label="Próximo mês">›</button></div>
      ${Home.monthCalendar(first, next)}
      <div class="sheet-head"><h3>${fmtDateLong(day)}</h3><button class="btn sm" id="today">Hoje</button></div>
      ${list.map(s => History.sessionCard(s, true)).join('') + runs.map(r => Runs.card(r)).join('') || '<p class="muted">Nenhum treino registrado neste dia.</p>'}`, true);
    $('#prevMonth').onclick = () => this.open(addMonths(first, -1));
    $('#nextMonth').onclick = () => this.open(next);
    $('#today').onclick = () => this.open();
    $$('#panel [data-day]').forEach(btn => {
      btn.classList.toggle('selected', +btn.dataset.day === day);
      btn.onclick = () => this.open(+btn.dataset.day);
    });
  },
};

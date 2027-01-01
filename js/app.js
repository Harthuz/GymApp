// Inicialização e navegação entre abas
const App = {
  titles: { treinos: 'Treinos', aerobico: 'Aeróbico', historico: 'Histórico', chat: 'Chat', importar: 'Importar treino' },
  view: 'treinos',

  go(view) {
    this.view = view;
    $$('.view').forEach(v => v.classList.toggle('active', v.id === 'view-' + view));
    $$('.tab').forEach(t => t.classList.toggle('active', t.dataset.view === view));
    $('#topTitle').textContent = this.titles[view];
    if (view === 'treinos') Workouts.render();
    Runs.show(view === 'aerobico');
    if (view === 'historico') History.render();
    if (view === 'chat') Chat.render();
    if (view === 'importar') Importer.render();
    if (view !== 'chat') window.scrollTo(0, 0);
    if (location.hash !== '#' + view) history.replaceState(null, '', '#' + view);
  },

  refresh() { this.go(this.view); },

  // Botão voltar do Android: retorna true se tratou (senão o app fecha)
  onBack() {
    if (!$('#panel').classList.contains('hidden')) { Panel.close(); return true; }
    const sheet = $('#pwaSheet');
    if (sheet) { sheet.remove(); return true; }
    if (!$('#editor').classList.contains('hidden')) { Workouts.closeEditor(); return true; }
    if (!$('#player').classList.contains('hidden')) {
      if (Alarm.ringing) { Alarm.stop(); return true; }
      Player.close(); return true;
    }
    if (this.view !== 'treinos') { this.go('treinos'); return true; }
    return false;
  },

  init() {
    Store.load();
    $$('.tab').forEach(t => t.onclick = () => this.go(t.dataset.view));
    Sync.init();
    Home.bind();
    Workouts.bind();
    Player.bind();
    History.bind();
    Runs.bind();
    Chat.bind();
    Importer.bind();
    const start = location.hash.slice(1);
    this.go(this.titles[start] ? start : 'treinos');
    PWA.init();
  },
};

document.addEventListener('DOMContentLoaded', () => App.init());

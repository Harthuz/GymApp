// PWA: instalação, atualização do service worker, armazenamento persistente
const PWA = {
  deferred: null,

  get standalone() {
    return window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  },
  get isIOS() {
    return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  },

  init() {
    // dentro do APK Android: arquivos já são locais, não há instalação nem service worker
    if (window.AndroidBridge) { this.persist(); return; }
    // Android / Chrome / Edge: guarda o evento para mostrar nosso botão
    window.addEventListener('beforeinstallprompt', e => {
      e.preventDefault();
      this.deferred = e;
      this.renderButton();
    });
    window.addEventListener('appinstalled', () => {
      this.deferred = null;
      this.renderButton();
      toast('App instalado!');
    });
    this.renderButton();
    this.registerSW();
    this.persist();
  },

  renderButton() {
    const box = $('#topActions');
    const show = !this.standalone && (this.deferred || this.isIOS);
    box.innerHTML = show ? `<button class="btn primary sm" id="btnInstall">${ic('smartphone')} Instalar</button>` : '';
    if (show) $('#btnInstall').onclick = () => this.install();
  },

  async install() {
    if (this.deferred) {
      this.deferred.prompt();
      const { outcome } = await this.deferred.userChoice;
      if (outcome === 'accepted') this.deferred = null;
      this.renderButton();
      return;
    }
    if (this.isIOS) {
      this.showSheet(`<h2>Instalar no iPhone</h2>
        <ol class="steps">
          <li>Abra este endereço no <b>Safari</b>.</li>
          <li>Toque em <b>Compartilhar</b> <span class="kbd">${ic('share')}</span> na barra de baixo.</li>
          <li>Escolha <b>Adicionar à Tela de Início</b>.</li>
          <li>Abra o app pelo ícone <b>Treino</b> (no iOS 16.4+ as notificações só funcionam assim).</li>
        </ol>`);
    }
  },

  showSheet(html) {
    let el = $('#pwaSheet');
    if (!el) {
      el = document.createElement('div');
      el.id = 'pwaSheet';
      el.className = 'sheet';
      document.body.appendChild(el);
      el.onclick = e => { if (e.target === el || e.target.closest('[data-close]')) el.remove(); };
    }
    el.innerHTML = `<div class="sheet-inner">${html}<button class="btn primary block" data-close>Entendi</button></div>`;
  },

  registerSW() {
    if (!('serviceWorker' in navigator) || !location.protocol.startsWith('http')) return;
    if (!window.isSecureContext) {
      console.info('PWA: sem HTTPS — service worker/instalação indisponíveis neste endereço.');
      return;
    }
    navigator.serviceWorker.register('sw.js').then(reg => {
      const onWaiting = w => this.offerUpdate(w);
      if (reg.waiting && navigator.serviceWorker.controller) onWaiting(reg.waiting);
      reg.addEventListener('updatefound', () => {
        const nw = reg.installing;
        nw && nw.addEventListener('statechange', () => {
          if (nw.state === 'installed' && navigator.serviceWorker.controller) onWaiting(nw);
        });
      });
      // procura atualização ao voltar para o app
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
    }).catch(err => console.warn('SW falhou', err));

    // recarrega só quando o usuário pediu a atualização (não na 1ª instalação)
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!this.updateRequested || this.reloading) return;
      this.reloading = true;
      location.reload();
    });
  },

  offerUpdate(worker) {
    if ($('.update-bar')) return;
    const bar = document.createElement('div');
    bar.className = 'update-bar';
    bar.innerHTML = `<span>${ic('refresh-cw')} Nova versão disponível</span><button class="btn primary sm">Atualizar</button>`;
    bar.querySelector('button').onclick = () => { this.updateRequested = true; worker.postMessage('SKIP_WAITING'); bar.remove(); };
    document.body.appendChild(bar);
  },

  async persist() {
    // pede ao navegador para não apagar os dados (histórico) por falta de espaço
    try {
      if (navigator.storage && navigator.storage.persist && !(await navigator.storage.persisted())) {
        await navigator.storage.persist();
      }
    } catch (e) { /* ignora */ }
  },
};

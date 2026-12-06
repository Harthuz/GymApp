// Alarme sonoro (WebAudio), vibração e notificação
const Alarm = {
  ctx: null,
  loop: null,
  stopAt: 0,

  // Precisa ser chamado num toque do usuário (desbloqueia o áudio no celular)
  unlock() {
    try {
      if (!this.ctx) this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      if (this.ctx.state === 'suspended') this.ctx.resume();
      // som mudo para desbloquear iOS
      const o = this.ctx.createOscillator(), g = this.ctx.createGain();
      g.gain.value = 0; o.connect(g); g.connect(this.ctx.destination); o.start(); o.stop(this.ctx.currentTime + 0.01);
    } catch (e) { /* sem áudio */ }
  },

  async askPermission() {
    if (window.AndroidBridge) return; // o app Android pede a permissão nativa
    if (!('Notification' in window)) return;
    if (Notification.permission === 'default') {
      try { await Notification.requestPermission(); } catch (e) { /* ignora */ }
    }
  },

  beepBurst() {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime;
    // padrão "bip-bip-bip-bip" estilo despertador
    for (let i = 0; i < 4; i++) {
      const o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = 'square';
      o.frequency.value = 1760;
      const s = t0 + i * 0.16;
      g.gain.setValueAtTime(0.0001, s);
      g.gain.exponentialRampToValueAtTime(0.35, s + 0.01);
      g.gain.setValueAtTime(0.35, s + 0.09);
      g.gain.exponentialRampToValueAtTime(0.0001, s + 0.11);
      o.connect(g); g.connect(this.ctx.destination);
      o.start(s); o.stop(s + 0.12);
    }
  },

  tick() {
    // bip curto para os 3 últimos segundos
    if (!this.ctx) return;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain(), t = this.ctx.currentTime;
    o.frequency.value = 880; o.type = 'sine';
    g.gain.setValueAtTime(0.2, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    o.connect(g); g.connect(this.ctx.destination); o.start(t); o.stop(t + 0.13);
  },

  start(title = 'Descanso acabou!', body = 'Bora pra próxima série 💪') {
    this.stop();
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    this.stopAt = Date.now() + 30000; // toca por até 30s
    const ring = () => {
      if (Date.now() > this.stopAt) return this.stop();
      this.beepBurst();
      if (navigator.vibrate) navigator.vibrate([200, 100, 200, 100, 200]);
    };
    ring();
    this.loop = setInterval(ring, 1100);
    this.notify(title, body);
  },

  stop() {
    clearInterval(this.loop);
    this.loop = null;
    if (navigator.vibrate) navigator.vibrate(0);
  },

  get ringing() { return !!this.loop; },

  // No APK Android o sistema agenda o alarme (toca mesmo com a tela bloqueada)
  schedule(seconds, title, body) {
    if (window.AndroidBridge) try { AndroidBridge.scheduleAlarm(Math.max(0, Math.round(seconds * 1000)), title, body); } catch (e) { /* ignora */ }
  },
  cancelScheduled() {
    if (window.AndroidBridge) try { AndroidBridge.cancelAlarm(); } catch (e) { /* ignora */ }
  },

  async notify(title, body) {
    if (window.AndroidBridge) return; // notificação nativa já agendada
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    const opts = { body, icon: 'icons/icon-192.png', badge: 'icons/badge-96.png', tag: 'rest-timer', renotify: true, requireInteraction: true, vibrate: [200, 100, 200] };
    try {
      const reg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration();
      if (reg) return reg.showNotification(title, opts);
      new Notification(title, opts);
    } catch (e) {
      try { new Notification(title, opts); } catch (e2) { /* ignora */ }
    }
  },
};

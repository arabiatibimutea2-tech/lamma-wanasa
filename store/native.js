// الجسر بين اللعبة وأندرويد: رمز QR محلي، حفظ النسخة الاحتياطية، وزر الرجوع.
const NATIVE = {
  get on() { return !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()); },
  plugin(n) { return (window.Capacitor && window.Capacitor.Plugins || {})[n]; },
  qr(text) {
    const q = qrcode(0, 'M'); q.addData(text); q.make();
    return q.createDataURL(6, 12);
  },
  async save(blob, name) {
    try {
      const data = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.onerror = no; r.readAsDataURL(blob); });
      const f = await this.plugin('Filesystem').writeFile({ path: name, data, directory: 'CACHE' });
      await this.plugin('Share').share({ title: name, files: [f.uri] });
    } catch (e) { if (!/cancel/i.test(String(e && e.message))) toast('تعذّر حفظ الملف'); }
  },
  back(handler) {
    const app = this.plugin('App'); if (!this.on || !app) return;
    app.addListener('backButton', () => { if (!handler()) app.minimizeApp(); });
  }
};

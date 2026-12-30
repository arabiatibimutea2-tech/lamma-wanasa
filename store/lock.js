// قفل الألعاب والشراء لمرة واحدة عبر جوجل بلاي. يعمل في نسخة الأندرويد فقط.
const LOCK = {
  FREE: ['diff', 'nodots'],
  PRODUCT: 'full_unlock',
  KEY: 'lamma.full',
  TEST: __TEST__, // نسخة التجربة فقط: زر يفتح الألعاب دون دفع
  // رمز مراجعي جوجل بلاي: تُحفظ بصمته فقط هنا، والرمز نفسه في Play Console
  REVIEW_KEY: 'lamma.review',
  REVIEW_HASH: 'f893051b0cf5216520a5df22472dc1ce9de74398de9e671294e3f0df87669593',
  price: '', busy: false,
  // نسخة المختبرين فقط: كل الألعاب مفتوحة هذا العدد من الأيام من أول فتح، ثم يعود القفل وحده. نسخة النشر للجميع = 0
  TRIAL_DAYS: __TRIAL__,
  // الوقت لا يرجع للخلف، فلا يفيد تأخير تاريخ الجهاز
  get daysLeft() {
    if (!this.TRIAL_DAYS) return 0;
    try {
      const now = Math.max(Date.now(), +localStorage.getItem('lamma.seen') || 0);
      let from = +localStorage.getItem('lamma.trial');
      if (!from) localStorage.setItem('lamma.trial', from = now);
      if (now - (+localStorage.getItem('lamma.seen') || 0) > 6e4) localStorage.setItem('lamma.seen', now);
      return Math.max(0, Math.ceil((from + this.TRIAL_DAYS * 864e5 - now) / 864e5));
    } catch (e) { return 0; }
  },
  get owned() { try { return localStorage.getItem(this.KEY) === '1' || localStorage.getItem(this.REVIEW_KEY) === '1'; } catch (e) { return false; } },
  set owned(v) { try { v ? localStorage.setItem(this.KEY, '1') : localStorage.removeItem(this.KEY); } catch (e) {} this.paint(); },
  ok(id) { return this.FREE.includes(id) || this.owned || this.daysLeft > 0; },
  get store() { return NATIVE.plugin('NativePurchases'); },
  mine(list) { return (list || []).some(p => p.productIdentifier === this.PRODUCT && String(p.purchaseState) === '1'); },

  // يسأل جوجل بلاي عن الشراء. عند انقطاع الإنترنت يبقى آخر وضع معروف.
  async refresh() {
    if (!NATIVE.on || !this.store) return null;
    try {
      const has = this.mine((await this.store.getPurchases({ productType: 'inapp' })).purchases);
      if (!this.TEST || has) this.owned = has;
      return has;
    } catch (e) { return null; }
  },
  async loadPrice() {
    if (this.price || !this.store) return;
    try { this.price = (await this.store.getProduct({ productIdentifier: this.PRODUCT, productType: 'inapp' })).product.priceString || ''; } catch (e) {}
    const el = document.getElementById('lkPrice'); if (el) el.textContent = this.priceText();
  },
  priceText() { return this.price || (this.TEST ? '5 ريالات عُمانية (سعر تجريبي)' : 'السعر يظهر عند الاتصال بالمتجر'); },

  async buy() {
    if (this.busy) return; this.busy = true;
    const b = document.getElementById('lkBuy'); if (b) { b.disabled = true; b.textContent = '⏳ جاري فتح المتجر…'; }
    try {
      if (!this.store) throw new Error('no store');
      const t = await this.store.purchaseProduct({ productIdentifier: this.PRODUCT, productType: 'inapp', quantity: 1 });
      if (this.mine([t]) || await this.refresh()) this.thanks(); else toast('لم يكتمل الشراء بعد');
    } catch (e) {
      const m = String((e && e.code) || '') + ' ' + String((e && e.message) || '');
      if (/cancel/i.test(m)) toast('أُلغيت عملية الشراء');
      else if (/pending/i.test(m)) toast('الدفع قيد المعالجة، وتُفتح الألعاب بعد اكتماله');
      else if (await this.refresh()) this.thanks();
      else toast('تعذّر الوصول إلى المتجر. تأكد من الإنترنت وحاول مرة أخرى');
    }
    this.busy = false;
    if (b && b.isConnected) { b.disabled = false; b.textContent = '🔓 افتح كل الألعاب'; }
  },
  async restore() {
    toast('⏳ جاري البحث عن مشترياتك…');
    const r = await this.refresh();
    if (r) this.thanks(); else toast(r === false ? 'لا يوجد شراء سابق على حساب جوجل هذا' : 'تعذّر الوصول إلى المتجر. تأكد من الإنترنت');
  },
  // يبقى مفتوحاً بعد إعادة التشغيل ودون إنترنت، ولا يمر بالشراء
  review() {
    modal(`<div class="lk"><h2>Reviewer access</h2><p dir="ltr">For Google Play reviewers only. Enter the access code.</p>
      <input id="lkCode" type="text" dir="ltr" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="Access code" placeholder="Access code" style="width:100%;text-align:center;font-size:1.2rem;padding:.6rem;border:2px solid var(--line);border-radius:12px">
      <p class="note" id="lkCodeMsg" dir="ltr" role="status"></p>
      <button class="btn xl block" id="lkCodeOk" type="button">Unlock</button>
      <div class="row center"><button class="btn ghost sm" data-close type="button">Close</button></div></div>`);
    const i = document.getElementById('lkCode'), send = async () => {
      if (await this.checkCode(i.value)) { try { localStorage.setItem(this.REVIEW_KEY, '1'); } catch (e) {} closeModal(); toast('All games unlocked'); go('home'); this.paint(); }
      else document.getElementById('lkCodeMsg').textContent = 'Incorrect code';
    };
    document.getElementById('lkCodeOk').onclick = send;
    i.onkeydown = e => { if (e.key === 'Enter') send(); };
  },
  async checkCode(v) {
    try {
      const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(v).trim().toUpperCase()));
      return [...new Uint8Array(d)].map(x => x.toString(16).padStart(2, '0')).join('') === this.REVIEW_HASH;
    } catch (e) { return false; }
  },
  thanks() { this.owned = true; closeModal(); Snd.win(); toast('🎉 شكراً لك! كل الألعاب مفتوحة الآن للأبد'); if (screen === 'home' || screen === 'settings') go(screen); },

  paywall(id) {
    if (this.owned) return;
    const locked = GAMES.filter(g => !this.FREE.includes(g.id)), g = id && G[id];
    modal(`<div class="lk"><img src="icons/icon-192.png" alt="" class="lk-ic"><h2>${g ? `«${g.name}» في النسخة الكاملة` : 'افتح النسخة الكاملة'}</h2>
      <p>${fmt(locked.length)} لعبة إضافية لكل جمعاتكم ومناسباتكم</p>
      <div class="lk-list">${locked.map(x => `<span>${x.icon} ${x.name}</span>`).join('')}</div>
      <div class="lk-price" id="lkPrice">${esc(this.priceText())}</div>
      <p class="note">دفعة واحدة فقط، وتبقى لك للأبد. بدون اشتراك شهري أو سنوي.</p>
      <button class="btn xl block" id="lkBuy" type="button">🔓 افتح كل الألعاب</button>
      <div class="row center"><button class="btn ghost sm" id="lkRes" type="button">استعادة الشراء</button><button class="btn ghost sm" data-close type="button">ليس الآن</button></div>
      <button class="btn ghost sm" id="lkReview" type="button" style="font-size:.72rem;opacity:.7">Reviewer access</button>
      ${this.TEST ? '<button class="btn gold sm" id="lkTest" type="button">🧪 افتحها للتجربة فقط (لا يظهر في نسخة المتجر)</button>' : ''}</div>`);
    document.getElementById('lkBuy').onclick = () => { Snd.click(); this.buy(); };
    document.getElementById('lkRes').onclick = () => { Snd.click(); this.restore(); };
    document.getElementById('lkReview').onclick = () => this.review();
    const t = document.getElementById('lkTest'); if (t) t.onclick = () => this.thanks();
    this.loadPrice();
  },

  // علامات القفل على البطاقات والقوائم
  paint() {
    document.querySelectorAll('[data-playgame],[data-j]').forEach(b => {
      const lk = !this.ok(b.dataset.playgame || b.dataset.j), box = b.closest('.tile') || b;
      box.classList.toggle('lk-on', lk);
      if (b.dataset.playgame) { const t = lk ? '🔒 افتح اللعبة' : '▶ العب الآن'; if (b.textContent !== t) b.textContent = t; }
    });
    document.querySelectorAll('.games-pick input').forEach(i => { const lk = !this.ok(i.value); i.closest('label').classList.toggle('lk-on', lk); if (lk && i.checked) i.checked = false; });
    document.querySelectorAll('#gsel option').forEach(o => { const t = o.textContent.replace(/^🔒 /, ''), n = (this.ok(o.value) ? '' : '🔒 ') + t; if (o.textContent !== n) o.textContent = n; });
    const gs = document.getElementById('gsel'); if (gs && !gs.dataset.lk) { gs.dataset.lk = 1; if (!this.ok(gs.value)) gs.value = this.FREE[0]; }
    this.note();
    const menu = document.querySelector('.setmenu');
    if (menu && !document.getElementById('lkPrivacy')) menu.insertAdjacentHTML('afterend', '<p class="center" style="text-align:center;margin:1rem 0"><a id="lkPrivacy" href="https://arabiatibimutea2-tech.github.io/lamma-wanasa/privacy.html" target="_blank" rel="noopener" style="color:var(--wine)">سياسة الخصوصية</a></p>');
    if (menu && !document.getElementById('lkMenu')) {
      menu.insertAdjacentHTML('beforeend', `<button class="btn xl block gold" id="lkMenu" type="button">${this.owned ? '✅ النسخة الكاملة مفتوحة' : '🔓 افتح النسخة الكاملة'}</button>${this.TEST && this.owned ? '<button class="btn ghost sm" id="lkReset" type="button">🧪 أعد القفل للتجربة</button>' : ''}`);
      document.getElementById('lkMenu').onclick = () => this.owned ? toast('كل الألعاب مفتوحة لك للأبد') : this.paywall();
      const r = document.getElementById('lkReset'); if (r) r.onclick = () => { this.owned = false; go('settings'); };
    }
  },
  // شريط نسخة المختبرين في الشاشة الرئيسية
  note() {
    if (!this.TRIAL_DAYS || screen !== 'home') return;
    const n = this.daysLeft, home = document.querySelector('.home'); if (!home) return;
    const txt = this.owned ? '🧪 نسخة تجريبية' : n ? `🧪 نسخة تجريبية: كل الألعاب مفتوحة لك، باقي ${n === 1 ? 'يوم واحد' : n === 2 ? 'يومان' : fmt(n) + (n <= 10 ? ' أيام' : ' يوماً')}` : '🧪 انتهت فترة الفتح المؤقت. شكراً لتجربتك!';
    let b = document.getElementById('lkTrial');
    if (!b) {
      home.insertAdjacentHTML('beforebegin', '<div id="lkTrial" style="display:flex;flex-wrap:wrap;gap:.5rem;align-items:center;justify-content:center;text-align:center;background:#f6ecd6;color:#3f0f21;border-radius:14px;padding:.6rem .8rem;margin:0 0 .8rem;font-weight:700"><span></span><a class="btn sm" href="mailto:arabiati.bimutea2@gmail.com?subject=' + encodeURIComponent('رأيي في لمّة وناسة') + '" style="text-decoration:none">💬 أرسل رأيك</a></div>');
      b = document.getElementById('lkTrial');
    }
    const s = b.firstElementChild; if (s.textContent !== txt) s.textContent = txt;
  },
  init() {
    // يعترض الضغط قبل أن تصل اللعبة المقفلة إلى التشغيل
    document.addEventListener('click', e => {
      if (this.owned) return; const t = e.target;
      const stop = id => { e.preventDefault(); e.stopImmediatePropagation(); this.paywall(id); };
      const b = t.closest('[data-playgame],[data-j]'); if (b) { const id = b.dataset.playgame || b.dataset.j; if (!this.ok(id)) stop(id); return; }
      const l = t.closest('.games-pick label'); if (l) { const i = l.querySelector('input'); if (i && !this.ok(i.value)) stop(i.value); return; }
      if (t.closest('#start')) { const gs = document.getElementById('gsel'); if (gs && !this.ok(gs.value)) stop(gs.value); }
    }, true);
    let q = 0; new MutationObserver(() => { if (!q) q = requestAnimationFrame(() => { q = 0; this.paint(); }); }).observe(document.body, { childList: true, subtree: true });
    this.paint(); this.refresh(); this.loadPrice();
    document.addEventListener('visibilitychange', () => { if (!document.hidden && !this.busy) this.refresh(); });
  }
};

// يبني مجلد www الخاص بنسخة الأندرويد من index.html نفسه، دون تعديل نسخة الموقع.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, '..'), out = path.join(here, 'www');
// صفحة الموقع التي تفتحها جوالات اللاعبين عند مسح الرمز
const JOIN_BASE = process.env.JOIN_BASE || 'https://arabiatibimutea2-tech.github.io/lamma-wanasa/';

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(path.join(out, 'vendor'), { recursive: true });
for (const d of ['images', 'icons']) fs.cpSync(path.join(root, d), path.join(out, d), { recursive: true });
const nm = p => path.join(here, 'node_modules', p);
fs.copyFileSync(nm('peerjs/dist/peerjs.min.js'), path.join(out, 'vendor/peerjs.min.js'));
fs.copyFileSync(nm('qrcode-generator/qrcode.js'), path.join(out, 'vendor/qrcode.js'));
fs.copyFileSync(path.join(here, 'native.js'), path.join(out, 'native.js'));
// TEST_BUILD=1 لنسخة التجربة فقط، ونسخة المتجر تُبنى دونه
fs.writeFileSync(path.join(out, 'lock.js'), fs.readFileSync(path.join(here, 'lock.js'), 'utf8').replace('__TEST__', process.env.TEST_BUILD === '1' ? 'true' : 'false').replace('__TRIAL__', String(parseInt(process.env.TRIAL_DAYS || '0', 10))));

let h = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
// كل تعديل يجب أن يجد موضعه مرة واحدة فقط، وإلا يتوقف البناء بدل إخراج نسخة ناقصة
const swap = (a, b) => {
  const n = h.split(a).length - 1;
  if (n !== 1) throw new Error(`expected 1 match, found ${n}: ${a.slice(0, 70)}`);
  h = h.replace(a, () => b);
};
swap("joinURL(){return location.origin+location.pathname+'?join='", `joinURL(){return ${JSON.stringify(JOIN_BASE)}+'?join='`);
swap("for(const u of['https://unpkg.com/", "for(const u of['vendor/peerjs.min.js','https://unpkg.com/");
swap('src="https://api.qrserver.com/v1/create-qr-code/?size=180x180&margin=6&data=${encodeURIComponent(this.joinURL())}"', 'src="${NATIVE.qr(this.joinURL())}"');
swap("if('serviceWorker'in navigator&&web)", "if(false)");
swap('function download(blob,name){', 'function download(blob,name){if(NATIVE.on)return NATIVE.save(blob,name);');
// الجولات لا تختار لعبة مقفلة، والجلسة المحفوظة على لعبة مقفلة تنتقل إلى لعبة مجانية
swap("let gid=ss.mode==='single'?ss.game:null;", "let gid=ss.mode==='single'&&LOCK.ok(ss.game)?ss.game:null;");
swap('GAMES.map(g=>g.id)).filter(x=>G[x]);', 'GAMES.map(g=>g.id)).filter(x=>G[x]&&LOCK.ok(x));if(!pool.length)pool.push(...LOCK.FREE);');
swap('if(!gid&&rotate&&ss.cur&&G[ss.cur.game]&&', 'if(!gid&&rotate&&ss.cur&&G[ss.cur.game]&&LOCK.ok(ss.cur.game)&&');
swap('if(!ss.cur||!G[ss.cur.game])newRound(false);', 'if(!ss.cur||!G[ss.cur.game]||!LOCK.ok(ss.cur.game)){ss.cur=null;newRound(false)}');
swap('</head>', '<script src="vendor/qrcode.js"></script>\n<script src="native.js"></script>\n<script src="lock.js"></script>\n<style>.lk{text-align:center}.lk h2{color:var(--wine);margin:.3rem 0}.lk p{margin:.3rem 0}.lk-ic{width:5.5rem;height:5.5rem;border-radius:22%;box-shadow:0 6px 18px rgba(63,15,33,.3)}.lk-list{display:flex;flex-wrap:wrap;gap:.35rem;justify-content:center;margin:.7rem 0}.lk-list span{background:#f6ecd6;border-radius:999px;padding:.15rem .7rem;font-size:.85rem}.lk-price{font-size:1.7rem;font-weight:800;color:var(--wine);margin:.5rem 0 0}.lk .row{margin:.7rem 0}.tile.lk-on .ban{filter:saturate(.45) brightness(.82)}.tile.lk-on .btn{background:linear-gradient(180deg,#d9b46a,#b98a3a);color:#3f0f21}.jgrid .lk-on,.games-pick .lk-on{opacity:.55}.jgrid .lk-on::after,.games-pick .lk-on::after{content:" 🔒"}</style>\n<style>body{padding-top:var(--safe-area-inset-top,env(safe-area-inset-top));padding-bottom:var(--safe-area-inset-bottom,env(safe-area-inset-bottom))}</style>\n</head>');
swap('</body>', "<script>NATIVE.back(()=>{if($('#modal').classList.contains('show')){closeModal();return true}if(new URLSearchParams(location.search).get('join')){location.href=location.pathname;return true}if(screen!=='home'){go('home');return true}return false});LOCK.init()</script>\n</body>");
fs.writeFileSync(path.join(out, 'index.html'), h);
console.log('www ready');

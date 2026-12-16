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
swap('</head>', '<script src="vendor/qrcode.js"></script>\n<script src="native.js"></script>\n<style>body{padding-top:var(--safe-area-inset-top,env(safe-area-inset-top));padding-bottom:var(--safe-area-inset-bottom,env(safe-area-inset-bottom))}</style>\n</head>');
swap('</body>', "<script>NATIVE.back(()=>{if($('#modal').classList.contains('show')){closeModal();return true}if(new URLSearchParams(location.search).get('join')){location.href=location.pathname;return true}if(screen!=='home'){go('home');return true}return false})</script>\n</body>");
fs.writeFileSync(path.join(out, 'index.html'), h);
console.log('www ready');

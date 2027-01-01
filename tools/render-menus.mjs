// מחולל תפריטים להדפסה: קורא את המחירים מהדפים עצמם ומייצר menus/*.png + menus/*.pdf
// הרצה: node tools/render-menus.mjs   (רץ אוטומטית ב-GitHub Actions אחרי כל עדכון)
import { chromium } from 'playwright';
import QRCode from 'qrcode';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const OUT = path.join(ROOT, 'menus');
const SITE = 'https://yadledelivery-prog.github.io/KOLTUV/';
fs.mkdirSync(OUT, { recursive: true });

// שרת מקומי קטן לקבצי המאגר
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg', '.pdf': 'application/pdf' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0].split('#')[0]);
  if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
}).listen(0);
const BASE = 'http://127.0.0.1:' + server.address().port + '/';

const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const today = new Intl.DateTimeFormat('he-IL', { timeZone: 'Asia/Jerusalem', day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date());

const browser = await chromium.launch();
const ctx = await browser.newContext();
await ctx.route('**/*', r => r.request().url().startsWith(BASE) ? r.continue() : r.abort());
const page = await ctx.newPage();

async function grab(url, fn) { await page.goto(BASE + url, { waitUntil: 'load' }); await page.waitForTimeout(300); return page.evaluate(fn); }

/* ---------- איסוף נתונים מהדפים ---------- */
const SH = await grab('shabbat/', () => ({
  FIRST_COURSE, SIDES, MAINS, CHOLENT_ADDONS, THIRD_MEAL_MAIN, SALADS, ALC_FIRST, ALC_SIDES, ALC_MAINS, ALC_CHOLENT, ALC_THIRD,
  ALC_SALADS, small: [...SMALL_SALADS_140], s270: SALAD_SIZE_270_PRICE, s140: SALAD_SIZE_140_PRICE, herring: HERRING_NAME, herringP: HERRING_PRICE_140,
  tiers: [[4, 7], [8, 25], [26, 70]].map(([a, b]) => [a, b, tierPrice(a)]), firstFee: FIRST_COURSE_EXTRA_FEE, mainFee: MAIN_EXTRA_FEE,
  img: (typeof PHOTOS !== 'undefined' && (PHOTOS.t043 || PHOTOS.spread)) || '',
  deliveryFee: DELIVERY_FEE, cutDay: ORDER_CUTOFF_DAY, cutHour: ORDER_CUTOFF_HOUR, saladExtra: SALAD_EXTRA_PRICE
}));
const EV = await grab('', () => ({ CFG, FISH_ALL, MEAT_ALL, UPGRADES, FIRST2, FIRST2_UP, MAIN2, MAIN2_UP, logo: (document.querySelector('header img') || {}).src || '', img: (IMG.fish_grill || IMG.schnitzel || '') }));
const TH = await grab('thursday/?preview=1', () => ({ CHOLENT, ADDS, DRINKS, DEAL, KUGELS, CONF, img: getComputedStyle(document.querySelector('.top')).getPropertyValue('--hero').replace(/^\s*url\(["']?|["']?\)\s*$/g, '') }));
const LOGO = EV.logo;

/* ---------- תבנית ---------- */
const CSS = `
@page{size:A4;margin:0}
*{box-sizing:border-box}
body{margin:0;font-family:"Noto Sans Hebrew","DejaVu Sans",Arial,sans-serif;color:#2B1810;background:#F6F1EC;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.sheet{width:210mm;min-height:297mm;padding:0 0 10mm;background:#FFFCF6;display:flex;flex-direction:column}
.hd{position:relative;height:58mm;background:linear-gradient(180deg,rgba(59,15,22,.35),rgba(59,15,22,.92)),var(--img) center/cover;color:#fff;display:flex;align-items:flex-end;padding:0 12mm 6mm}
.hd img{position:absolute;top:6mm;right:10mm;width:26mm;height:26mm;border-radius:4mm;box-shadow:0 2mm 5mm rgba(0,0,0,.4)}
.hd h1{margin:0;font-size:30pt;font-weight:900;color:#E8C474;line-height:1.1}
.hd p{margin:1mm 0 0;font-size:12pt}
.hd .d{position:absolute;top:7mm;left:10mm;font-size:9pt;opacity:.85}
.bd{padding:6mm 10mm 0;flex:1;columns:2;column-gap:8mm}
.sec{break-inside:avoid;margin:0 0 5mm;border:0.3mm solid #E7DBD6;border-radius:3mm;padding:3mm 4mm;background:#fff}
.sec.wide{column-span:all}
.sec h2{margin:0 0 2mm;font-size:14pt;color:#7A1F2B;border-bottom:0.5mm solid #B8892E;padding-bottom:1mm}
.sec h3{margin:2mm 0 1mm;font-size:10.5pt;color:#7A1F2B}
.r{display:flex;gap:2mm;align-items:baseline;font-size:10pt;padding:0.6mm 0;border-bottom:0.2mm dotted #e3d7cc}
.r:last-child{border-bottom:0}
.r .n{flex:1}
.r .n small{color:#6b5a48;font-size:8pt}
.r .p{font-weight:800;color:#7A1F2B;white-space:nowrap}
.r .p s{color:#999;font-weight:400;margin-left:1mm}
.lst{font-size:9.5pt;line-height:1.45;margin:0}
.big{font-size:22pt;font-weight:900;color:#7A1F2B}
.ft{margin:4mm 10mm 0;display:flex;gap:5mm;align-items:center;border-top:0.5mm solid #B8892E;padding-top:3mm;font-size:9pt;color:#6b5a48}
.ft .t{flex:1;line-height:1.5}
.ft b{color:#2B1810}
.ft img{width:24mm;height:24mm}
.note{font-size:8.5pt;color:#6b5a48;margin:1mm 0 0}
`;
async function sheet({ title, sub, img, body, url, extra = '' }) {
  const qr = await QRCode.toDataURL(url, { margin: 0, width: 300, color: { dark: '#3B0F16', light: '#FFFCF6' } });
  return `<!DOCTYPE html><html lang="he" dir="rtl"><head><meta charset="utf-8"><style>${CSS}</style></head><body><div class="sheet">
  <div class="hd" style="--img:url('${img}')"><img src="${LOGO}" alt=""><div class="d">עודכן ${today}</div><div><h1>${esc(title)}</h1><p>${esc(sub)}</p></div></div>
  <div class="bd">${body}</div>
  <div class="ft"><div class="t"><b>מעדניית כָּל טוּב</b> · בן זכאי 3, טבריה (מול קבר הרמב"ם) · ☎ / וואטסאפ <b>052-5716969</b><br>
  בשר – רב מחפוד · עוף וירקות – מהדרין · כל המוצרים בד"ץ<br>${extra}הזמנה אונליין: <bdi dir="ltr">${esc(url.replace('https://', ''))}</bdi></div><img src="${qr}" alt=""></div>
  </div></body></html>`;
}
const row = (n, p, note) => `<div class="r"><span class="n">${esc(n)}${note ? ` <small>${esc(note)}</small>` : ''}</span><span class="p">${p}</span></div>`;
const nis = n => n + ' ₪';

/* ---------- שבת ---------- */
function shabbatBody() {
  const S = SH, alcP = it => {
    if (it.fixed) return [it.fixed.map(o => nis(o.price)).join(' / '), it.fixed.map(o => o.label).join(' / ')];
    if (it.price500) return [nis(it.price500), 'כלי 500 מ"ל'];
    if (it.price100) return [nis(it.price100) + ' / 100 גר\'', it.weights ? 'מגשים ' + it.weights.join('/') + ' גר\'' : ''];
    if (it.unitType === 'g100') return [nis(it.price) + ' / 100 גר\'', ''];
    return [(it.oldPrice ? `<s>${it.oldPrice}</s>` : '') + nis(it.price), [it.unitLabel && it.unitLabel !== 'מנה' ? it.unitLabel : '', it.grams ? 'כ-' + it.grams + ' גר\'' : ''].filter(Boolean).join(' · ')];
  };
  const alc = (h, arr) => `<div class="sec"><h2>${h}</h2>${arr.map(it => { const [p, n] = alcP(it); return row(it.name + (it.variants ? ' (' + it.variants.join(' / ') + ')' : ''), p, n); }).join('')}</div>`;
  const names = (arr, fee) => arr.map(x => esc(x.name) + (x.extraPerPortion ? ` <small>(+${x.extraPerPortion} ₪ למנה)</small>` : '') + (x.variants ? ` <small>(${x.variants.join(' / ')})</small>` : '')).join(' · ');
  const tiers = S.tiers.map(([a, b, p]) => row(`${a}–${b} סועדים`, nis(p) + ' לסועד')).join('');
  const salP = n => n === S.herring ? nis(S.herringP) + ' (140 מ"ל)' : S.small.includes(n) ? nis(S.s140) + ' (140 מ"ל)' : nis(S.s270) + ' (270 מ"ל)';
  return `
  <div class="sec wide"><h2>🕯️ שבת קומפלט – הכל כלול, מחיר לסועד</h2>
    <div style="display:flex;gap:6mm"><div style="flex:1">${tiers}<p class="note">מינימום 4 סועדים</p></div>
    <div style="flex:2" class="lst"><b>מנה ראשונה:</b> ${names(S.FIRST_COURSE)}<br><b>תוספות:</b> ${names(S.SIDES)}<br>
    <b>מנה עיקרית:</b> ${names(S.MAINS)}<br><b>צ'ולנט:</b> ${names(S.CHOLENT_ADDONS)}<br><b>סעודה שלישית:</b> ${names(S.THIRD_MEAL_MAIN)}<br>
    <b>סלטים:</b> 2 לסועד לסעודות + סלטים לסעודה שלישית</div></div></div>
  ${alc('🐟 מנה ראשונה – בחירה חופשית', S.ALC_FIRST)}
  ${alc('🍗 מנה עיקרית', S.ALC_MAINS)}
  ${alc('🍚 תוספות', S.ALC_SIDES)}
  ${alc('🍲 צ\'ולנט', S.ALC_CHOLENT.filter(x=>!x.hidden))}
  ${alc('🌙 סעודה שלישית ומאפים', S.ALC_THIRD)}
  <div class="sec"><h2>🥗 סלטים</h2>
    ${row('קופסה 270 מ"ל', nis(S.s270))}<div class="lst">${S.ALC_SALADS.filter(n => n !== S.herring && !S.small.includes(n)).map(esc).join(' · ')}</div>
    <div style="height:2mm"></div>${row('קופסה 140 מ"ל', nis(S.s140))}<div class="lst">${S.ALC_SALADS.filter(n => S.small.includes(n)).map(esc).join(' · ')}</div>
    <div style="height:2mm"></div>${row(S.herring + ' (140 מ"ל)', nis(S.herringP))}</div>`;
}
/* ---------- אירועים ---------- */
function eventsBody() {
  const C = EV.CFG, W = C.two, B = C.basic27, L0 = C.legacyPackages[0], n = a => a.map(f => esc(f[0])).join(' · ');
  const tr = W.tracks.map(t => row(t.name, nis(t.price) + ' לסועד')).join('');
  return `<div class="sec wide"><h2>🍽️ תפריט אירועים מלא – שתי מנות</h2>
    <div style="display:flex;gap:6mm"><div style="flex:1">${tr}${row('שתייה (בקבוקים גדולים)', nis(W.drinks) + ' לסועד')}
      <p class="note">מ-${W.from} סועדים · פחות מ-${W.from}: הצעת מחיר אישית · המחירים כוללים מע״מ</p></div>
    <div style="flex:2" class="lst"><b>פותחים שולחן:</b> חומוס וטחינה · חציל על האש עם טחינה · ועוד 6 סלטים לבחירה<br>
      <b>מנה ראשונה (דג או פרווה):</b> ${n(EV.FIRST2)}<br><b>מנה שנייה (בשרית, למרכז השולחן):</b> ${n(EV.MAIN2)}<br>
      <b>תוספות:</b> דואט פירה תפו"א ובטטה · אורז · קוסקוס עם מרק ירקות · ירקות מוקפצים<br>
      <b>שדרוגים (בהצעת מחיר):</b> ${n(EV.FIRST2_UP)} · ${n(EV.MAIN2_UP)}</div></div></div>
  <div class="sec"><h2>🐟 תפריט בסיסי</h2>
    ${row('עד 31.12.2026 – מנת דג, 6 סלטים, 3 תוספות', nis(L0.price) + ' למנה')}<p class="note">מ-${C.fullFrom} מנות; פחות מ-${C.fullFrom}: תוספת ${C.smallPct}%</p>
    ${row('מ-1.1.2027 – מושט בחריימה (מנה ראשונה בסיסית בלבד)', nis(B.price) + ' למנה')}<p class="note">מ-${B.min} מנות</p></div>
  <div class="sec"><h2>📌 תנאים</h2><ul class="lst">
    <li>הזמנה לפחות ${C.leadDays} ימים מראש · אין אספקה בשבת · מקדמה ${C.depositPct}% אחרי אישור</li>
    <li>לחמניות, שדרוגים והובלה – בהצעת מחיר</li></ul></div>`;
}
/* ---------- ליל שישי ---------- */
function thursdayBody() {
  const T = TH, C = T.CONF;
  return `<div class="sec"><h2>🍲 צ'ולנט</h2>${T.CHOLENT.map(i => row(i.n, nis(i.p))).join('')}</div>
  <div class="sec" style="border:0.6mm solid #B8892E"><h2>🤝 ${esc(T.DEAL.n)}</h2><div class="big">${nis(T.DEAL.p)}</div>
    <ul class="lst"><li>3 קילו צ'ולנט</li><li>חצי קילו בשר</li><li>${T.DEAL.kug} מנות קוגל לבחירה (${T.KUGELS.map(k => k[1].replace('קוגל ', '')).join(' / ')})</li><li>4 לחמניות או חלה</li><li>טחינה וסחוג</li><li>${T.DEAL.sal} סלטים לבחירה</li><li>בקבוק שתייה גדול</li></ul></div>
  <div class="sec"><h2>🥔 תוספות</h2>${T.ADDS.map(i => row(i.n, nis(i.p), i.d)).join('')}</div>
  <div class="sec"><h2>🥤 שתייה</h2>${T.DRINKS.map(i => row(i.n, nis(i.p))).join('')}</div>
  <div class="sec"><h2>🚚 משלוח ואיסוף</h2>${row('איסוף עצמי', 'חינם')}${row('טבריה (רדיוס קרוב)', nis(C.near))}${row('טבריה עילית', nis(C.illit))}${row('חופים קרובים, מגדל וכדומה', 'בטלפון')}
    <p class="note">חמישי · משלוחים ואיסוף ${C.orderFrom}–${C.until}</p></div>`;
}

const MENUS = [
  { key: 'shabbat', title: 'תפריט לשבת', sub: 'שבת קומפלט או בחירה חופשית · טבריה', img: SH.img, body: shabbatBody(), url: SITE + 'shabbat/', extra: 'מזמינים עד יום חמישי בשעה 12:00 · ' },
  { key: 'events', title: 'תפריט אירועים ואזכרות', sub: 'אזכרות · בריתות · קידושים · שבע ברכות', img: EV.img, body: eventsBody(), url: SITE },
  { key: 'thursday', title: 'תפריט ליל שישי', sub: 'צ\'ולנט חם, קוגלים ודיל חברים · משלוחים', img: TH.img, body: thursdayBody(), url: SITE + 'thursday/', extra: `חמישי ${TH.CONF.orderFrom}–${TH.CONF.until} · ` }
];

const pctx = await browser.newContext({ deviceScaleFactor: 1.5 });
const pr = await pctx.newPage();
for (const m of MENUS) {
  const html = await sheet(m);
  fs.writeFileSync(path.join(OUT, m.key + '.html'), html);
  await pr.setViewportSize({ width: 794, height: 1123 });
  await pr.setContent(html, { waitUntil: 'load' });
  await pr.pdf({ path: path.join(OUT, m.key + '.pdf'), format: 'A4', printBackground: true, margin: { top: 0, bottom: 0, left: 0, right: 0 } });
  await pr.screenshot({ path: path.join(OUT, m.key + '.png'), fullPage: true, scale: 'device' });
  console.log('✓', m.key);
}
// בסיס ידע לסוכן (טקסט) – נבנה מאותם נתונים, כדי שהסוכן יצטט מחירים זהים לאתר
function kb() {
  const S = SH, C = EV.CFG, T = TH, L = [];
  const p = it => it.fixed ? it.fixed.map(o => o.label + ' ' + o.price + ' ₪').join(' · ') : it.price500 ? it.price500 + ' ₪ (כלי 500 מ"ל)' : it.price100 ? it.price100 + ' ₪ ל-100 גרם' + (it.weights ? ' (מגשים ' + it.weights.join('/') + ' גרם)' : '') : it.unitType === 'g100' ? it.price + ' ₪ ל-100 גרם' : it.price + ' ₪' + (it.oldPrice ? ' (במקום ' + it.oldPrice + ')' : '') + (it.unitLabel && it.unitLabel !== 'מנה' ? ' ל' + it.unitLabel : '') + (it.grams ? ', כ-' + it.grams + ' גרם' : '');
  const nm = it => it.name + (it.variants ? ' (' + it.variants.join(' / ') + ')' : '');
  const days = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
  L.push('# בסיס ידע – מעדניית כל טוב (נוצר אוטומטית מהאתר ב-' + today + ')');
  L.push('עסק: מעדניית כל טוב, בן זכאי 3, טבריה (מול קבר הרמב"ם). טלפון/וואטסאפ 052-5716969.');
  L.push('ספקים (לשאלות כשרות – לצטט רק זאת): בשר – רב מחפוד · עוף וירקות – מהדרין · כל המוצרים בד"ץ.');
  L.push('הזמנה נכנסת לתוקף רק אחרי אישור טלפוני ותשלום.');
  L.push('');
  L.push('## מסלול 1 – שבת (קישור: ' + SITE + 'shabbat/)');
  L.push('סגירת הזמנות: עד יום ' + days[S.cutDay] + ' בשעה ' + S.cutHour + ':00 לשבת הקרובה.');
  L.push('איסוף: כל חמישי 10:00–01:00 (מאושר). בטופס מופיעה גם אפשרות שישי בבוקר 08:00–15:00 – לאשר בטלפון לפני שמבטיחים.');
  L.push('משלוח לשבת: תוספת ' + S.deliveryFee + ' ₪, בטבריה והסביבה הקרובה עד מרחק וולט. מעבר לכך – רק בתיאום מראש בטלפון.');
  L.push('שבת קומפלט – מחיר לסועד: ' + S.tiers.map(([a, b, x]) => a + '–' + b + ' סועדים ' + x + ' ₪').join(' · ') + '. מינימום 4 סועדים. מעל 70 – רק בטלפון.');
  L.push('בקומפלט: מנה ראשונה, מנה עיקרית, תוספות, סלטים (2 לסועד בסעודה העיקרית, 0.75 לסועד בסעודה שלישית), צ\'ולנט עם תוספות, סעודה שלישית. סלט נוסף: ' + S.saladExtra + ' ₪.');
  L.push('קומפלט – מנה ראשונה לבחירה: ' + S.FIRST_COURSE.map(x => nm(x) + (x.extraPerPortion ? ' (+' + x.extraPerPortion + ' ₪ למנה)' : '')).join(', ') + '. מנה ראשונה נוספת: ' + S.firstFee + ' ₪ למנה.');
  L.push('קומפלט – מנה עיקרית: ' + S.MAINS.map(x => nm(x) + (x.extraPerPortion ? ' (+' + x.extraPerPortion + ' ₪ למנה)' : '')).join(', ') + '. מנה עיקרית נוספת: ' + S.mainFee + ' ₪.');
  L.push('קומפלט – תוספות: ' + S.SIDES.map(nm).join(', ') + '. צ\'ולנט – תוספות: ' + S.CHOLENT_ADDONS.map(nm).join(', ') + '. סעודה שלישית: ' + S.THIRD_MEAL_MAIN.map(nm).join(', ') + '.');
  [['בחירה חופשית – מנה ראשונה', S.ALC_FIRST], ['בחירה חופשית – מנה עיקרית', S.ALC_MAINS], ['בחירה חופשית – תוספות', S.ALC_SIDES], ['בחירה חופשית – צ\'ולנט ותוספות', S.ALC_CHOLENT], ['בחירה חופשית – סעודה שלישית ומאפים', S.ALC_THIRD]]
    .forEach(([h, a]) => L.push(h + ': ' + a.filter(x => !x.hidden && (x.price || x.price100 || x.price500 || x.fixed)).map(x => nm(x) + ' ' + p(x)).join(' · ')));
  L.push('סלטים (בחירה חופשית): כלי 270 מ"ל ' + S.s270 + ' ₪ – ' + S.ALC_SALADS.filter(n => n !== S.herring && !S.small.includes(n)).join(', ') + '. כלי 140 מ"ל ' + S.s140 + ' ₪ – ' + S.ALC_SALADS.filter(n => S.small.includes(n)).join(', ') + '. ' + S.herring + ' 140 מ"ל ' + S.herringP + ' ₪.');
  L.push('');
  L.push('## מסלול 2 – אירועים: אזכרה, ברית, קידוש, שבת חתן (קישור: ' + SITE + ')');
  const W = C.two, B = C.basic27, L0 = C.legacyPackages[0];
  L.push('תפריט אירועים מלא – שתי מנות: ' + W.tracks.map(t => t.name + ' ' + t.price + ' ₪ לסועד').join(' · ') + '. מ-' + W.from + ' סועדים. שתייה (בקבוקים גדולים) ' + W.drinks + ' ₪ לסועד, בנוסף. פחות מ-' + W.from + ' סועדים: הצעת מחיר אישית בלבד – לא לצטט מחיר לסועד. המחירים כוללים מע"מ.');
  L.push('מה כלול: פותחים שולחן (חומוס וטחינה, חציל על האש עם טחינה) + בדיוק 6 סלטים לבחירה; מנה ראשונה – דג או פרווה: ' + EV.FIRST2.map(f => f[0]).join(', ') + '; מנה שנייה – בשרית, למרכז השולחן: ' + EV.MAIN2.map(f => f[0]).join(', ') + '. דג ובשר לא מוגשים יחד. תוספות קבועות: דואט פירה תפו"א ובטטה, אורז, קוסקוס עם מרק ירקות, ירקות מוקפצים. שירות מלא כולל מלצרים, כלים ופירוק; עם קינוח – מוס שוקולד או מלבי קוקוס.');
  L.push('שדרוגים (בתוספת תשלום – רק בהצעת מחיר, לא לצטט סכום): ' + EV.FIRST2_UP.concat(EV.MAIN2_UP).map(f => f[0]).join(', ') + '. לחמניות והובלה – גם בהצעת מחיר.');
  L.push('תפריט בסיסי: עד 31.12.2026 – מנת דג ' + L0.price + ' ₪ למנה מ-' + C.fullFrom + ' מנות (פחות מ-' + C.fullFrom + ': תוספת ' + C.smallPct + '%), כולל 6 סלטים ו-3 תוספות. מ-1.1.2027 – מושט בחריימה (מנה ראשונה בסיסית בלבד) ' + B.price + ' ₪ למנה, מ-' + B.min + ' מנות. איזה מהם בתוקף היום – לפי "מחירי אירועים" בהגדרות העדכניות למטה.');
  L.push('הזמנה לפחות ' + C.leadDays + ' ימים מראש. אין אספקה בשבת. אספקה ' + C.openHour + '–' + C.closeHour + ', בשישי עד ' + C.fridayLast + '. מקדמה ' + C.depositPct + '% (ביט 052-5716969) אחרי אישור, יתרה באספקה. הובלה: טבריה והסביבה הקרובה עד מרחק וולט; מעבר לכך בתיאום. איסוף עצמי מבן זכאי 3.');
  L.push('סלטים לבחירה: ' + C.salads.join(', ') + '.');
  L.push('');
  L.push('## מסלול 3 – ליל שישי, צ\'ולנט וקוגלים בחמישי בערב (קישור: ' + SITE + 'thursday/)');
  L.push('צ\'ולנט: ' + T.CHOLENT.map(i => i.n + ' ' + i.p + ' ₪').join(' · ') + '.');
  L.push(T.DEAL.n + ': ' + T.DEAL.p + ' ₪ – 3 ק"ג צ\'ולנט, חצי ק"ג בשר, ' + T.DEAL.kug + ' מנות קוגל לבחירה (' + T.KUGELS.map(k => k[1]).join(' / ') + '), 4 לחמניות או חלה, טחינה וסחוג, ' + T.DEAL.sal + ' סלטים לבחירה, בקבוק שתייה גדול.');
  L.push('תוספות: ' + T.ADDS.map(i => i.n + (i.d ? ' (' + i.d + ')' : '') + ' ' + i.p + ' ₪').join(' · ') + '.');
  L.push('שתייה: ' + T.DRINKS.map(i => i.n + ' ' + i.p + ' ₪').join(' · ') + '.');
  L.push('ליל שישי – משלוח מעבר לטווח וולט: רק בתיאום מראש. (שעות הפעילות ומחירי המשלוח – בהגדרות העדכניות למטה.)');
  return L.join('\n');
}
fs.writeFileSync(path.join(OUT, 'kb.txt'), kb());
console.log('✓ kb.txt');

// דף אינדקס קטן
fs.writeFileSync(path.join(OUT, 'index.html'), `<!DOCTYPE html><html lang="he" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>תפריטים להורדה · כָּל טוּב</title>
<style>body{font-family:Arial,sans-serif;background:#F6F1EC;margin:0;padding:16px;color:#2B1810}h1{color:#7A1F2B}a{display:block;margin:8px 0;padding:14px;background:#fff;border:1px solid #E7DBD6;border-radius:12px;color:#7A1F2B;font-weight:700;text-decoration:none}</style></head><body>
<h1>תפריטים להורדה</h1><p>עודכן ${today}</p>${MENUS.map(m => `<a href="${m.key}.png">🖼️ ${m.title} – תמונה</a><a href="${m.key}.pdf">📄 ${m.title} – PDF להדפסה</a>`).join('')}</body></html>`);
await browser.close(); server.close();

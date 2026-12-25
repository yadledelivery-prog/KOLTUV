/**
 * כל טוב – מערכת הזמנות (Google Apps Script)
 * ---------------------------------------------
 * התקנה (פעם אחת):
 * 1. צרו גיליון גוגל חדש בחשבון של העסק, בשם "הזמנות כל טוב".
 * 2. בגיליון: תוספים (Extensions) ← Apps Script. מחקו את מה שיש והדביקו את כל הקובץ הזה.
 * 3. שנו את ADMIN_KEY למטה לקוד סודי משלכם (מספרים בלבד, לפחות 6 ספרות).
 * 4. שמרו, בחרו בפונקציה setup ולחצו "הפעלה" (Run). אשרו את ההרשאות.
 * 5. פריסה (Deploy) ← פריסה חדשה ← סוג: אפליקציית אינטרנט (Web app)
 *      הפעלה בתור: אני  ·  למי יש גישה: כל אחד (Anyone)
 *    העתיקו את כתובת ה-Web App ושלחו אותה.
 */

const ADMIN_KEY   = 'CHANGE-ME';            // קוד מנהל גיבוי. הקוד הראשי: לשונית "הגדרות" ← שורה "קוד מנהל"
const NOTIFY_EMAIL = 'kt0525716969@gmail.com'; // לאן נשלחות התראות על הזמנות
const SITE        = 'https://yadledelivery-prog.github.io/KOLTUV/';
const SHEET_NAME  = 'הזמנות';
const STATUSES    = ['ממתין', 'אושר', 'שולם חלקית', 'שולם', 'נאסף', 'בוטל'];
const PAYVIA      = ['ביט', 'פייבוקס', 'העברה בנקאית', 'אשראי', 'מזומן', 'אחר'];

const COLS = ['מס׳ הזמנה', 'התקבלה', 'סוג', 'שם', 'טלפון', 'מועד', 'סה"כ באתר', 'סה"כ מאומת',
              'סטטוס', 'אושר', 'שולם', 'הודפס', 'הערות מנהל', 'קישור אימות', 'פרטי ההזמנה', 'קוד', 'payload', 'מדפסת', 'סכום ששולם', 'תשלומים'];
const PRINTERS    = ['קופה', 'A4'];
const C = Object.fromEntries(COLS.map((c, i) => [c, i + 1]));

function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) sh = ss.insertSheet(SHEET_NAME, 0);
  sh.getRange(1, 1, 1, COLS.length).setValues([COLS]).setFontWeight('bold').setBackground('#6b1a22').setFontColor('#fff');
  sh.setFrozenRows(1);
  sh.setRightToLeft(true);
  const rule = SpreadsheetApp.newDataValidation().requireValueInList(STATUSES, true).build();
  sh.getRange(2, C['סטטוס'], 1000, 1).setDataValidation(rule);
  sh.getRange(2, C['מדפסת'], 1000, 1).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(PRINTERS, true).build());
  sh.setColumnWidth(C['פרטי ההזמנה'], 320);
  sh.hideColumns(C['קוד'], 2);
  // צביעה לפי סטטוס
  const r = sh.getRange(2, 1, 1000, COLS.length);
  const col = String.fromCharCode(64 + C['סטטוס']);
  const mk = (txt, color) => SpreadsheetApp.newConditionalFormatRule()
      .whenFormulaSatisfied(`=$${col}2="${txt}"`).setBackground(color).setRanges([r]).build();
  sh.setConditionalFormatRules([mk('ממתין', '#fff4d6'), mk('אושר', '#e3f2fd'), mk('שולם', '#e6f4ea'), mk('שולם חלקית', '#fff0e0'),
                                mk('נאסף', '#eeeeee'), mk('בוטל', '#fde7e9')]);
  MailApp.getRemainingDailyQuota(); // מבקש הרשאת מייל כבר עכשיו
  Logger.log('מוכן. עכשיו: פריסה ← אפליקציית אינטרנט');
}

/* קוד מנהל: מלשונית "הגדרות" (שורה "קוד מנהל"); אם ריק – ADMIN_KEY מהקוד */
function isAdmin_(k) {
  k = String(k == null ? '' : k).trim();
  if (!k) return false;
  let fromSheet = '';
  try { kta_loadSettings_(); fromSheet = String(KTA_CFG.ADMIN_KEY || '').trim(); } catch (e) { }
  if (fromSheet && k === fromSheet) return true;
  return ADMIN_KEY !== 'CHANGE-ME' && k === String(ADMIN_KEY).trim();
}

function sheet_() { return SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAME); }
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function now_() { return Utilities.formatDate(new Date(), 'Asia/Jerusalem', 'dd.MM.yyyy HH:mm'); }
function clip_(v, n) { return String(v == null ? '' : v).slice(0, n); }
function findRow_(sh, id) {
  const ids = sh.getRange(2, 1, Math.max(sh.getLastRow() - 1, 1), 1).getValues();
  for (let i = 0; i < ids.length; i++) if (String(ids[i][0]) === String(id)) return i + 2;
  return 0;
}
function link_(type, payload, id) {
  return SITE + (type === 'event' ? '' : type === 'thursday' ? 'thursday/' : 'shabbat/') + '#bon=' + payload + '&oid=' + encodeURIComponent(id);
}

function doGet() { return out_({ ok: true, service: 'koltuv-orders' }); }

function doPost(e) {
  const kta = kta_handle(e); if (kta) return kta;   // סוכן הצ'אט (קובץ agent.gs)
  let o;
  try { o = JSON.parse(e.postData.contents); } catch (err) { return out_({ ok: false, error: 'bad json' }); }
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    if (o.action === 'new') return out_(newOrder_(o));
    if (!isAdmin_(o.key)) return out_({ ok: false, error: 'קוד מנהל שגוי' });
    const sh = sheet_();
    if (o.action === 'pending') return out_(pending_(sh, o));
    const row = findRow_(sh, o.id);
    if (!row) return out_({ ok: false, error: 'הזמנה לא נמצאה' });
    if (o.action === 'status') {
      if (STATUSES.indexOf(o.status) < 0) return out_({ ok: false, error: 'סטטוס לא חוקי' });
      sh.getRange(row, C['סטטוס']).setValue(o.status);
      if (o.status === 'אושר' && !sh.getRange(row, C['אושר']).getValue()) sh.getRange(row, C['אושר']).setValue(now_());
      if (o.status === 'שולם') sh.getRange(row, C['שולם']).setValue(now_());
      if (o.verified != null && o.verified !== '') sh.getRange(row, C['סה"כ מאומת']).setValue(Number(o.verified));
      // בחירת מדפסת = שליחה להדפסה (גם הדפסה חוזרת)
      if (PRINTERS.indexOf(o.printer) >= 0) { sh.getRange(row, C['מדפסת']).setValue(o.printer); sh.getRange(row, C['הודפס']).setValue(''); }
    }
    if (o.action === 'pay') {
      const amt = Math.round(Number(o.amount) * 100) / 100;
      if (!(amt > 0)) return out_({ ok: false, error: 'סכום לא תקין' });
      const via = PAYVIA.indexOf(o.via) >= 0 ? o.via : 'אחר';
      const paid = Number(sh.getRange(row, C['סכום ששולם']).getValue() || 0) + amt;
      sh.getRange(row, C['סכום ששולם']).setValue(paid);
      const log = String(sh.getRange(row, C['תשלומים']).getValue() || '');
      sh.getRange(row, C['תשלומים']).setValue((log ? log + '\n' : '') + now_() + ' · ' + amt + ' ₪ · ' + via + (o.note ? ' · ' + clip_(o.note, 80) : ''));
      if (o.verified != null && o.verified !== '') sh.getRange(row, C['סה"כ מאומת']).setValue(Number(o.verified));
      const total = Number(sh.getRange(row, C['סה"כ מאומת']).getValue() || sh.getRange(row, C['סה"כ באתר']).getValue() || 0);
      const cur = sh.getRange(row, C['סטטוס']).getValue();
      if (cur !== 'נאסף' && cur !== 'בוטל') {
        const st = total && paid >= total ? 'שולם' : 'שולם חלקית';
        sh.getRange(row, C['סטטוס']).setValue(st);
        if (st === 'שולם') sh.getRange(row, C['שולם']).setValue(now_());
        if (!sh.getRange(row, C['אושר']).getValue()) sh.getRange(row, C['אושר']).setValue(now_());
      }
    }
    if (o.action === 'printed') sh.getRange(row, C['הודפס']).setValue(now_());
    const v = sh.getRange(row, 1, 1, COLS.length).getValues()[0];
    return out_({ ok: true, id: v[0], status: v[C['סטטוס'] - 1], printed: v[C['הודפס'] - 1] ? String(v[C['הודפס'] - 1]) : '',
                  printer: String(v[C['מדפסת'] - 1] || ''), paid: Number(v[C['סכום ששולם'] - 1] || 0),
                  total: Number(v[C['סה"כ מאומת'] - 1] || v[C['סה"כ באתר'] - 1] || 0), payments: String(v[C['תשלומים'] - 1] || '') });
  } finally { lock.releaseLock(); }
}

function newOrder_(o) {
  // הגנה בסיסית מהצפה: עד 60 הזמנות בשעה
  const cache = CacheService.getScriptCache();
  const cnt = Number(cache.get('cnt') || 0);
  if (cnt > 60) return { ok: false, error: 'busy' };
  cache.put('cnt', String(cnt + 1), 3600);
  const payload = clip_(o.payload, 20000);
  if (!/^[A-Za-z0-9_-]+$/.test(payload)) return { ok: false, error: 'bad payload' };
  const type = o.type === 'event' ? 'event' : o.type === 'thursday' ? 'thursday' : 'shabbat';
  if (type === 'thursday' && !kta_thuOpen()) return { ok: false, error: 'closed' };   // תפריט ליל שישי – רק בשעות הפעילות (לשונית הגדרות)
  if (type === 'shabbat' && typeof kta_shabbatGate_ === 'function') { const g = kta_shabbatGate_(payload); if (g) return g; }   // שבת קומפלט לשבת הקרובה נסגרת בחמישי 16:00 (שעון ישראל)
  const sh = sheet_();
  let id = clip_(o.id, 30).replace(/[^A-Za-z0-9-]/g, '') || ('K' + Date.now());
  if (findRow_(sh, id)) { let n = 2; while (findRow_(sh, id + '-' + n)) n++; id = id + '-' + n; }
  const link = link_(type, payload, id);
  const row = {
    'מס׳ הזמנה': id, 'התקבלה': now_(), 'סוג': clip_(o.kind, 60), 'שם': clip_(o.name, 80), 'טלפון': "'" + clip_(o.phone, 20),
    'מועד': clip_(o.when, 120), 'סה"כ באתר': o.claimed === '' || o.claimed == null ? '' : Number(o.claimed),
    'סטטוס': 'ממתין', 'קישור אימות': link, 'פרטי ההזמנה': clip_(o.text, 6000), 'קוד': clip_(o.code, 10), 'payload': payload
  };
  sh.appendRow(COLS.map(c => row[c] != null ? row[c] : ''));
  try { notify_(id, row, link); } catch (err) { Logger.log(err); }
  try { if (typeof kta_preNotice_ === 'function') kta_preNotice_(id); } catch (err) { Logger.log(err); }   // פתק מקדים בקופה (agent.gs)
  return { ok: true, id: id };
}

function notify_(id, row, link) {
  const to = NOTIFY_EMAIL || Session.getEffectiveUser().getEmail();
  const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const html = `<div dir="rtl" style="font-family:Arial;font-size:15px">
    <h2 style="color:#6b1a22;margin:0 0 6px">הזמנה חדשה · ${esc(id)}</h2>
    <div>${esc(row['סוג'])} · ${esc(row['שם'])} · ${esc(String(row['טלפון']).replace(/^'/, ''))}</div>
    <div>מועד: ${esc(row['מועד'])}</div>
    <p><a href="${link}" style="background:#6b1a22;color:#fff;padding:12px 18px;border-radius:8px;text-decoration:none;font-weight:bold;display:inline-block">פתיחת ההזמנה לבדיקה ואישור</a></p>
    <pre style="white-space:pre-wrap;font-family:Arial;background:#f7f3ea;padding:10px;border-radius:8px">${esc(row['פרטי ההזמנה'])}</pre>
    <div style="color:#888;font-size:12px">המחיר המחייב הוא זה שמופיע בדף האישור (מחושב מחדש מהמחירון).</div></div>`;
  MailApp.sendEmail({ to: to, subject: `🧾 הזמנה חדשה ${id} · ${row['שם']} · ${row['מועד']}`, htmlBody: html, name: 'כל טוב – הזמנות' });
}

/* הזמנות שמחכות להדפסה במחשב הקופה */
function pending_(sh, o) {
  const last = sh.getLastRow();
  if (last < 2) return { ok: true, orders: [] };
  const when = o.when === 'paid' ? ['שולם'] : ['אושר', 'שולם חלקית', 'שולם'];
  const vals = sh.getRange(2, 1, last - 1, COLS.length).getValues();
  const orders = [];
  vals.forEach(v => {
    const pr = String(v[C['מדפסת'] - 1] || 'קופה');          // ברירת מחדל: קופה
    const mine = o.target === 'a4' ? pr === 'A4' : pr !== 'A4';
    if (mine && when.indexOf(v[C['סטטוס'] - 1]) >= 0 && !v[C['הודפס'] - 1] && v[C['payload'] - 1]) {
      const lk = String(v[C['קישור אימות'] - 1]);
      const type = lk.indexOf('/shabbat/') > 0 ? 'shabbat' : lk.indexOf('/thursday/') > 0 ? 'thursday' : 'event';
      orders.push({ id: String(v[0]), type: type, payload: String(v[C['payload'] - 1]), status: v[C['סטטוס'] - 1],
                    note: String(v[C['הערות מנהל'] - 1] || '') });
    }
  });
  return { ok: true, orders: orders.slice(0, 10) };
}

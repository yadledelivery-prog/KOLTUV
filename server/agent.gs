/* =====================================================================
   agent.gs – סוכן מעדניית כָּל טוּב: צ'אט באתר + מענה אוטומטי ב-Gmail
   קובץ שני בפרויקט שרת ההזמנות. doPost ב-Code.gs מעביר לכאן רק פעולות agentAsk/agentMenu/agentStatus.
   כל השמות מתחילים ב-kta_ / KTA_ כדי לא להתנגש בקוד ההזמנות.
   הגדרות (שעות חורף/קיץ, משלוחים, מחירים): בלשונית "הגדרות" בגיליון.
   ===================================================================== */

const KTA_CFG = {
  NAME: 'מעדניית כָּל טוּב',
  PHONE: '052-5716969',
  WA: '972525716969',
  ADDRESS: 'בן זכאי 3, טבריה (מול קבר הרמב"ם)',
  WAZE: 'https://waze.com/ul/hsvc689hx7',
  SHABBAT_URL: 'https://yadledelivery-prog.github.io/KOLTUV/shabbat/',
  EVENT_URL: 'https://yadledelivery-prog.github.io/KOLTUV/',
  THU_URL: 'https://yadledelivery-prog.github.io/KOLTUV/thursday/',
  FILES_URL: 'https://yadledelivery-prog.github.io/KOLTUV/menus/',   // תפריטים כתמונה + PDF (מתעדכנים עם האתר)
  THU: { mode: 'אוטומטי', day: 4, showFrom: '08:00', orderFrom: '18:00', until: '01:00', near: 25, illit: 35 },
  SUPPLIERS: 'בשר – רב מחפוד · עוף וירקות – מהדרין · כל המוצרים בד"ץ',

  // ערכי ברירת מחדל. הערכים בפועל נקראים מלשונית "הגדרות" בגיליון (ראו KTA_SETTINGS).
  HOURS: '',
  SHABBAT_DEADLINE: 'הזמנות לשבת עד יום חמישי בשעה 12:00',
  DELIVERY: '',

  SHABBAT_PRICES: 'שבת קומפלט – החל מ-169 ₪ לסועד, מ-4 סועדים ומעלה; המחיר לסועד לפי מספר הסועדים (המחיר מתעדכן אוטומטית בטופס). בחירה חופשית – סלטים 13–15 ₪, תוספות בכלי 500 מ"ל מ-15 ₪.',
  EVENT_PRICES: 'ארוחה – מנת דג: 35 ₪ למנה · ארוחה מלאה – דג + מנה בשרית: 65 ₪ למנה · פחות מ-60 מנות: תוספת 25% · לחמניות 1.70 ₪ ליחידה.',

  SHEET_NAME: 'הזמנות כל טוב',
  ORDERS_TAB: 'הזמנות',
  SETTINGS_TAB: 'הגדרות',
  LOG_TAB: 'סוכן – יומן',

  // קבצי PDF של תפריט ב-Drive (רשות): מזהה הקובץ מתוך הקישור
  MENU_PDF_SHABBAT: '',
  MENU_PDF_EVENT: '',

  LABEL_DONE: 'סוכן-נענה',
  LABEL_REVIEW: 'סוכן-לבדיקה',
  MARK_READ: false,          // false = המייל נשאר לא-נקרא כדי שתראה אותו
  EMAIL_DAILY_CAP: 60,       // מקסימום מיילים יוצאים ביום מהסוכן
  AI_MODEL_SET: 'אוטומטי',
  AI_IN_EMAIL: false,        // true = גם במייל שלא זוהה, Gemini עונה (מומלץ להשאיר false)
  AI_DAILY_CAP: 400
};

/* ------------------------- לשונית "הגדרות" -------------------------
   עמודה A = שם ההגדרה, עמודה B = ערך. שורה ריקה = ברירת המחדל מלמעלה.
   שעות: חורף/קיץ מתחלפות אוטומטית לפי שעון קיץ בישראל. */
const KTA_SETTINGS = [
  ['קוד מנהל', '', 'ADMIN_KEY', 'סודי! לאישור הזמנות, מדפסת המטבח ופקודות לסוכן (מספרים, 6+ ספרות)'],
  ['שעות פעילות – חורף', '', 'HOURS_W', 'לדוגמה: א׳–ה׳ 8:00–20:00 · שישי 7:00 עד שעתיים לפני כניסת שבת'],
  ['שעות פעילות – קיץ', '', 'HOURS_S', 'מתחלף אוטומטית עם שעון קיץ'],
  ['מועד אחרון להזמנה לשבת', 'הזמנות לשבת עד יום חמישי בשעה 12:00', 'SHABBAT_DEADLINE', ''],
  ['משלוחים', '', 'DELIVERY', 'לדוגמה: איסוף עצמי; משלוחים בטבריה בתיאום'],
  ['מחירי שבת', KTA_CFG.SHABBAT_PRICES, 'SHABBAT_PRICES', 'מה שהסוכן אומר כששואלים מחיר'],
  ['מחירי אירועים', KTA_CFG.EVENT_PRICES, 'EVENT_PRICES', ''],
  ['כתובת', KTA_CFG.ADDRESS, 'ADDRESS', ''],
  ['קישור Waze', KTA_CFG.WAZE, 'WAZE', 'ניווט למעדנייה'],
  ['מודל Gemini', 'אוטומטי', 'AI_MODEL_SET', 'אוטומטי = הסוכן בוחר דגם זמין. אפשר לכתוב שם דגם, למשל gemini-3.8-flash'],
  ['צבע מנהל ביומן', '#FFD54F', 'OWNER_COLOR', 'הצבע של הפעולות שלך בלשונית "סוכן – יומן" (קוד צבע)'],
  ['גיליון ייצור (קישור)', '', 'PROD_URL', 'קישור לתוכנית ניהול הייצור – משם הסוכן קורא מתכונים לחישובי הכנות'],
  ['לשונית מתכונים בגיליון הייצור', 'אוטומטי', 'PROD_TAB', 'אוטומטי = כל לשונית ששמה מכיל "מתכונ". אפשר לכתוב שם מדויק'],
  ['מפתח Gemini (בינה מלאכותית)', '', 'GEMINI_KEY', 'חינם: aistudio.google.com ← Get API key. מפעיל הבנת משפטים חופשיים'],
  ['טלפון', KTA_CFG.PHONE, 'PHONE', ''],
  ['PDF תפריט שבת (מזהה ב-Drive)', '', 'MENU_PDF_SHABBAT', 'רשות: מצורף למייל התפריט'],
  ['PDF תפריט אירועים (מזהה ב-Drive)', '', 'MENU_PDF_EVENT', 'רשות'],
  ['מענה אוטומטי במייל', 'כן', 'EMAIL_ON', 'כן / לא'],
  ['מכסת מיילים ביום', '60', 'EMAIL_DAILY_CAP', ''],
  ['ליל שישי – מצב', 'אוטומטי', 'THU_MODE', 'אוטומטי / פתוח / סגור (פתוח/סגור = עקיפה ידנית)'],
  ['ליל שישי – יום', 'חמישי', 'THU_DAY', 'היום שבו התפריט פעיל'],
  ['ליל שישי – מוצג משעה', '08:00', 'THU_SHOW', 'מאיזו שעה הקישור פעיל ואפשר להזמין'],
  ['ליל שישי – הזמנות מטופלות משעה', '18:00', 'THU_FROM', 'תחילת משלוחים/איסוף'],
  ['ליל שישי – עד שעה', '01:00', 'THU_UNTIL', 'אחרי חצות = הלילה שבין חמישי לשישי'],
  ['ליל שישי – משלוח טבריה (רדיוס קרוב)', '25', 'THU_NEAR', '₪'],
  ['ליל שישי – משלוח טבריה עילית', '35', 'THU_ILLIT', '₪ · חופים, מגדל וכו׳ – מחיר בטלפון']
];

function kta_loadSettings_() {
  let map = null;
  const c = CacheService.getScriptCache(), cached = c.get('kta_settings');
  if (cached) map = JSON.parse(cached);
  else {
    map = {};
    try {
      const sh = kta_ss_().getSheetByName(KTA_CFG.SETTINGS_TAB);
      if (sh && sh.getLastRow() > 0) sh.getRange(1, 1, sh.getLastRow(), 2).getDisplayValues()
        .forEach(r => { const d = KTA_SETTINGS.find(x => x[0] === String(r[0]).trim()); if (d && String(r[1]).trim()) map[d[2]] = String(r[1]).trim(); });
    } catch (e) { }
    c.put('kta_settings', JSON.stringify(map), 300);   // שינוי בגיליון נקלט תוך 5 דקות
  }
  const summer = Utilities.formatDate(new Date(), 'Asia/Jerusalem', 'Z') === '+0300';
  KTA_CFG.HOURS = (summer ? map.HOURS_S || map.HOURS_W : map.HOURS_W || map.HOURS_S) || '';
  ['SHABBAT_DEADLINE', 'DELIVERY', 'SHABBAT_PRICES', 'EVENT_PRICES', 'ADDRESS', 'PHONE', 'WAZE', 'MENU_PDF_SHABBAT', 'MENU_PDF_EVENT'].forEach(k => { if (map[k]) KTA_CFG[k] = map[k]; });
  if (map.EMAIL_DAILY_CAP) KTA_CFG.EMAIL_DAILY_CAP = Number(map.EMAIL_DAILY_CAP) || KTA_CFG.EMAIL_DAILY_CAP;
  KTA_CFG.EMAIL_ON = !/^(לא|no|false|0)$/i.test(map.EMAIL_ON || 'כן');
  KTA_CFG.ADMIN_KEY = map.ADMIN_KEY || '';
  KTA_CFG.GEMINI_KEY = map.GEMINI_KEY || '';
  KTA_CFG.AI_MODEL_SET = map.AI_MODEL_SET || 'אוטומטי';
  KTA_CFG.PROD_URL = map.PROD_URL || '';
  KTA_CFG.PROD_TAB = map.PROD_TAB || 'אוטומטי';
  KTA_CFG.OWNER_COLOR = /^#[0-9a-f]{6}$/i.test(map.OWNER_COLOR || '') ? map.OWNER_COLOR : '#FFD54F';
  const T = KTA_CFG.THU, days = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
  if (map.THU_MODE) T.mode = map.THU_MODE;
  if (map.THU_DAY) { const d = days.indexOf(String(map.THU_DAY).replace(/^יום\s*/, '')); if (d > -1) T.day = d; }
  const hm = v => /^\d{1,2}:\d{2}$/.test(String(v || '').trim()) ? String(v).trim().padStart(5, '0') : null;
  if (hm(map.THU_SHOW)) T.showFrom = hm(map.THU_SHOW);
  if (hm(map.THU_FROM)) T.orderFrom = hm(map.THU_FROM);
  if (hm(map.THU_UNTIL)) T.until = hm(map.THU_UNTIL);
  if (Number(map.THU_NEAR)) T.near = Number(map.THU_NEAR);
  if (Number(map.THU_ILLIT)) T.illit = Number(map.THU_ILLIT);
}

/* האם תפריט ליל שישי פתוח עכשיו (שעון ישראל) */
function kta_thuOpen() {
  kta_loadSettings_();
  const T = KTA_CFG.THU, m = String(T.mode || '').trim();
  if (/^(פתוח|open)$/i.test(m)) return true;
  if (/^(סגור|closed)$/i.test(m)) return false;
  const d = new Date(), wd = Number(Utilities.formatDate(d, 'Asia/Jerusalem', 'u')) % 7;   // u: 1=שני … 7=ראשון
  const min = Number(Utilities.formatDate(d, 'Asia/Jerusalem', 'H')) * 60 + Number(Utilities.formatDate(d, 'Asia/Jerusalem', 'm'));
  const toM = s => { const p = String(s).split(':'); return Number(p[0]) * 60 + Number(p[1]); };
  const from = toM(T.showFrom), until = toM(T.until);
  if (wd === T.day && min >= from) return true;
  if (until < from && wd === (T.day + 1) % 7 && min < until) return true;
  return false;
}

function kta_ss_() {
  const id = PropertiesService.getScriptProperties().getProperty('KTA_SHEET_ID');
  return id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet();
}

function kta_ensureSettingsTab_() {
  const ss = kta_ss_();
  let sh = ss.getSheetByName(KTA_CFG.SETTINGS_TAB);
  if (!sh) { sh = ss.insertSheet(KTA_CFG.SETTINGS_TAB); sh.setRightToLeft(true); }
  const have = sh.getLastRow() ? sh.getRange(1, 1, sh.getLastRow(), 1).getDisplayValues().map(r => String(r[0]).trim()) : [];
  if (!have.length) { sh.appendRow(['הגדרה', 'ערך', 'הסבר']); sh.getRange(1, 1, 1, 3).setFontWeight('bold').setBackground('#7A1F2B').setFontColor('#ffffff'); sh.setFrozenRows(1); }
  KTA_SETTINGS.forEach(d => { if (have.indexOf(d[0]) < 0) sh.appendRow([d[0], d[2] === 'ADMIN_KEY' && typeof ADMIN_KEY !== 'undefined' && ADMIN_KEY !== 'CHANGE-ME' ? "'" + ADMIN_KEY : d[1], d[3]]); });
  sh.setColumnWidth(1, 230); sh.setColumnWidth(2, 420); sh.setColumnWidth(3, 320);
  sh.getRange(1, 2, sh.getLastRow(), 1).setWrap(true);
  const names = sh.getRange(1, 1, sh.getLastRow(), 2).getDisplayValues();
  names.forEach((r, i) => { if (r[0] === 'צבע מנהל ביומן' && /^#[0-9a-f]{6}$/i.test(r[1])) sh.getRange(i + 1, 2).setBackground(r[1]); });
  CacheService.getScriptCache().remove('kta_settings');
}

/* ---- מתכונים: נקראים מתוכנית ניהול הייצור (גיליון נפרד בדרייב) ---- */
function kta_recipesText_(withInfo) {
  const url = String(KTA_CFG.PROD_URL || '').trim();
  if (!url) return withInfo ? { text: '', info: 'לא הוגדר קישור לגיליון הייצור (שורה "גיליון ייצור (קישור)" בהגדרות).' } : '';
  const c = CacheService.getScriptCache(), ck = 'kta_rec_' + Utilities.base64Encode(url + '|' + KTA_CFG.PROD_TAB).slice(0, 40);
  const hit = c.get(ck);
  if (hit && !withInfo) return hit;
  try {
    const ss = /^https?:/.test(url) ? SpreadsheetApp.openByUrl(url) : SpreadsheetApp.openById(url);
    const want = String(KTA_CFG.PROD_TAB || 'אוטומטי').trim();
    const sheets = ss.getSheets();
    const tabs = /אוטומטי|auto/i.test(want) ? sheets.filter(sh => /מתכונ|recipe/i.test(sh.getName())) : sheets.filter(sh => sh.getName() === want);
    if (!tabs.length) { const info = 'בגיליון "' + ss.getName() + '" לא נמצאה לשונית מתכונים' + (/אוטומטי/.test(want) ? ' (שם שמכיל "מתכונ")' : ' בשם "' + want + '"') + '. לשוניות: ' + sheets.map(x => x.getName()).join(', '); return withInfo ? { text: '', info } : ''; }
    let txt = '';
    tabs.forEach(sh => {
      txt += '### ' + sh.getName() + '\n';
      sh.getDataRange().getDisplayValues().forEach(r => { const cells = r.map(x => String(x).trim()).filter(Boolean); if (cells.length) txt += cells.join(' | ') + '\n'; });
    });
    txt = txt.slice(0, 20000);
    c.put(ck, txt.slice(0, 90000), 600);
    return withInfo ? { text: txt, info: '🟢 נקרא מ"' + ss.getName() + '" · לשוניות: ' + tabs.map(x => x.getName()).join(', ') + ' · ' + txt.split('\n').length + ' שורות' } : txt;
  } catch (e) { const info = '🔴 לא הצלחתי לפתוח את גיליון הייצור: ' + e.message; return withInfo ? { text: '', info } : ''; }
}

/* ------------------------- התקנה ------------------------- */
function kta_setupAgent() {
  const P = PropertiesService.getScriptProperties();
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (ss) P.setProperty('KTA_SHEET_ID', ss.getId());
  else if (!P.getProperty('KTA_SHEET_ID')) {
    const it = DriveApp.getFilesByName(KTA_CFG.SHEET_NAME);
    if (!it.hasNext()) throw new Error('לא נמצא גיליון בשם "' + KTA_CFG.SHEET_NAME + '"');
    P.setProperty('KTA_SHEET_ID', it.next().getId());
  }
  kta_ensureSettingsTab_();
  try { UrlFetchApp.fetch('https://yadledelivery-prog.github.io/KOLTUV/menus/', { muteHttpExceptions: true }); } catch (e) { }   // מבקש הרשאת גישה חיצונית
  [KTA_CFG.LABEL_DONE, KTA_CFG.LABEL_REVIEW].forEach(n => GmailApp.getUserLabelByName(n) || GmailApp.createLabel(n));
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'kta_processInbox').forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('kta_processInbox').timeBased().everyMinutes(5).create();
  kta_logRow_('setup', '', 'התקנה', '', 'OK');
  Logger.log('מוכן. גיליון: ' + P.getProperty('KTA_SHEET_ID'));
}

/* הרצה אחת מהעורך: פותחת את חלון ההרשאות של גוגל (גישה לשרתים חיצוניים – Gemini וקבצי התפריט) */
function kta_authorize() {
  UrlFetchApp.fetch('https://yadledelivery-prog.github.io/KOLTUV/menus/', { muteHttpExceptions: true });
  GmailApp.getUserLabelByName(KTA_CFG.LABEL_DONE);
  SpreadsheetApp.getActiveSpreadsheet();
  Logger.log('✅ ההרשאות אושרו. עכשיו: פריסה ← ניהול פריסות ← ✏️ ← גרסה חדשה ← פריסה');
}

function kta_stopEmailAgent() {
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'kta_processInbox').forEach(t => ScriptApp.deleteTrigger(t));
}

/* ------------------------- חיבור לשרת ההזמנות -------------------------
   בפונקציה doPost הקיימת, הוסיפו שורה אחת כשורה הראשונה בתוכה:
       var kta = kta_handle(e); if (kta) return kta;
   פעולות הסוכן: agentAsk / agentMenu / agentStatus. כל השאר ממשיך לשרת כרגיל. */
function kta_handle(e) {
  let o;
  try { o = JSON.parse((e && e.postData && e.postData.contents) || '{}'); } catch (x) { return null; }
  if (!o || !/^agent(Ask|Menu|Status|Config|Cmd)$/.test(o.action || '')) return null;
  kta_loadSettings_();
  KTA_WHO = o.action === 'agentCmd' ? 'מנהל' : 'אתר:' + String(o.vid || '').replace(/[^a-z0-9]/gi, '').slice(0, 8);
  if (o.action === 'agentConfig') return kta_json_({ ok: true, thu: KTA_CFG.THU, thuOpen: kta_thuOpen() });
  if (!kta_rate_('web', 150)) return kta_json_({ ok: false, err: 'busy', text: 'עומס רגעי. אפשר לכתוב לנו בוואטסאפ: ' + KTA_CFG.PHONE });
  try {
    const lang = o.lang === 'he' || !o.lang ? 'he' : 'en';
    if (o.action === 'agentAsk') return kta_json_(kta_askWeb_(String(o.q || '').slice(0, 600), lang, o.page));
    if (o.action === 'agentMenu') return kta_json_(kta_sendMenuWeb_(o.email, o.name, o.page));
    if (o.action === 'agentCmd') {
      const c = CacheService.getScriptCache(), bad = Number(c.get('kta_badkey') || 0);
      if (bad > 10) return kta_json_({ ok: false, text: 'נחסם זמנית (יותר מדי ניסיונות).' });
      if (!kta_isOwnerKey_(o.key)) { c.put('kta_badkey', String(bad + 1), 900); return kta_json_({ ok: false, auth: false, text: 'קוד מנהל שגוי.' }); }
      const r = kta_ownerCmd_(String(o.q || '').slice(0, 500), 'web');
      delete r.attachments;
      return kta_json_(r);
    }
    return kta_json_(kta_statusWeb_(o.oid, o.phone));
  } catch (err) {
    kta_logRow_('web', '', String(o.action), String(o.q || ''), 'ERR ' + err);
    return kta_json_({ ok: false, err: String(err), text: 'משהו השתבש. אפשר לכתוב לנו בוואטסאפ: ' + KTA_CFG.PHONE });
  }
}

function kta_askWeb_(q, lang, page) {
  const it = kta_detect_(q);
  let res;
  if (it.status) {
    const f = kta_findOidPhone_(q);
    res = (f.oid && f.phone) ? kta_statusWeb_(f.oid, f.phone) : { ok: true, need: 'status', text: lang === 'he' ? 'בשמחה. מה מספר ההזמנה והטלפון שהוזן בהזמנה?' : 'Sure — what is your order number and the phone used in the order?' };
  } else if ((it.menu || it.file) && it.email) {
    const m = q.match(kta_EMAIL_RE_);
    res = m ? kta_sendMenuWeb_(m[0], '', kta_pageOf_(it) || page) : { ok: true, need: 'email', text: lang === 'he' ? 'לאיזו כתובת מייל לשלוח את התפריט?' : 'Which email address should I send the menu to?' };
  } else if (it.any) {
    res = kta_compose_(it, lang, page);
  } else {
    const ai = kta_askAI_(q, lang);
    res = ai ? { ok: true, text: ai, links: kta_baseLinks_(lang), ai: true } : kta_compose_({ fallback: true }, lang, page);
  }
  kta_logRow_('צ\'אט', '', Object.keys(it).filter(k => it[k] === true).join(','), q, res.text);
  return res;
}

function kta_sendMenuWeb_(email, name, page) {
  email = String(email || '').trim();
  if (!kta_EMAIL_RE_.test(email) || email.length > 120) return { ok: false, need: 'email', text: 'כתובת המייל לא נראית תקינה. נסו שוב.' };
  const c = CacheService.getScriptCache(), k = 'kta_m_' + email.toLowerCase();
  if (c.get(k)) return { ok: true, text: 'כבר שלחנו תפריט לכתובת הזו לאחרונה ✓ (בדקו גם בתיבת ספאם/קידומי מכירות)' };
  if (!kta_emailQuota_()) return { ok: false, text: 'לא ניתן לשלוח מייל כרגע. הנה הקישורים ישירות:', links: kta_baseLinks_('he') };
  const mail = kta_menuEmail_(name, page);
  GmailApp.sendEmail(email, mail.subject, mail.text, { htmlBody: mail.html, name: KTA_CFG.NAME, attachments: kta_menuPdfs_(page) });
  c.put(k, '1', 6 * 3600);
  kta_logRow_('צ\'אט', email, 'menu_email', '', 'נשלח');
  return { ok: true, text: 'שלחנו את התפריט ל-' + email + ' ✓ (מצורף גם כתמונה וכ-PDF)\nלא הגיע תוך כמה דקות? בדקו בתיבת ספאם.', links: kta_baseLinks_('he') };
}

function kta_statusWeb_(oid, phone) {
  oid = String(oid || '').trim(); phone = kta_digits_(phone);
  if (!oid || phone.length < 9) return { ok: true, need: 'status', text: 'צריך מספר הזמנה וטלפון (10 ספרות) כפי שהוזן בהזמנה.' };
  const c = CacheService.getScriptCache(), k = 'kta_st_' + phone;
  const tries = Number(c.get(k) || 0);
  if (tries > 8) return { ok: true, text: 'יותר מדי ניסיונות. לבירור: ' + KTA_CFG.PHONE };
  const r = kta_findOrder_(oid, phone);
  if (!r) { c.put(k, String(tries + 1), 1800); return { ok: true, text: 'לא מצאנו הזמנה עם המספר והטלפון האלה. בדקו את מספר ההזמנה (מופיע בסוף ההזמנה) או כתבו לנו: ' + KTA_CFG.PHONE, links: [kta_waLink_('שלום, אני רוצה לברר על הזמנה ' + oid)] }; }
  kta_logRow_('צ\'אט', phone, 'status', oid, r.status);
  return { ok: true, text: kta_statusText_(r) };
}

/* ------------------------- Gmail ------------------------- */
function kta_processInbox() {
  kta_loadSettings_();
  if (!KTA_CFG.EMAIL_ON) return;
  // מנעול נפרד (לא נוגע במנעול של שרת ההזמנות, כדי לא לעכב הזמנות)
  const mc = CacheService.getScriptCache();
  if (mc.get('kta_inbox_run')) return;
  mc.put('kta_inbox_run', '1', 240);
  try {
    const me = Session.getEffectiveUser().getEmail().toLowerCase();
    const done = GmailApp.getUserLabelByName(KTA_CFG.LABEL_DONE) || GmailApp.createLabel(KTA_CFG.LABEL_DONE);
    const review = GmailApp.getUserLabelByName(KTA_CFG.LABEL_REVIEW) || GmailApp.createLabel(KTA_CFG.LABEL_REVIEW);
    // פקודות מנהל: מייל שהחשבון שולח לעצמו, שהנושא שלו מתחיל ב"סוכן"
    GmailApp.search('in:inbox is:unread from:me to:me subject:סוכן newer_than:2d', 0, 10).forEach(th => {
      const m = th.getMessages().pop();
      if (!/^\s*(re:\s*)?סוכן/i.test(m.getSubject())) return;
      const cmd = (m.getSubject().replace(/^\s*(re:\s*)?סוכן\s*[:\-–]?\s*/i, '') + ' ' + kta_stripQuoted_(m.getPlainBody() || '')).trim().slice(0, 500);
      KTA_WHO = 'מנהל';
      const r = kta_ownerCmd_(cmd, 'email');
      const w = kta_emailWrap_('', r.text, r.links || [], false);
      th.reply(w.text, { htmlBody: w.html, name: 'סוכן כָּל טוּב', attachments: r.attachments || [] });
      th.markRead(); th.addLabel(done);
    });
    const q = 'in:inbox is:unread newer_than:3d -from:me -category:promotions -category:social -category:updates -category:forums';
    const threads = GmailApp.search(q, 0, 20);
    threads.forEach(th => {
      const names = th.getLabels().map(l => l.getName());
      if (names.indexOf(KTA_CFG.LABEL_DONE) > -1 || names.indexOf(KTA_CFG.LABEL_REVIEW) > -1) return;
      const msgs = th.getMessages(), m = msgs[msgs.length - 1];
      const from = m.getFrom(), addr = (from.match(kta_EMAIL_RE_) || [''])[0].toLowerCase();
      KTA_WHO = 'מייל:' + addr;
      if (!addr || addr === me || kta_isAutomated_(m, addr)) { th.addLabel(review); return; }
      const body = kta_stripQuoted_(m.getPlainBody() || '').slice(0, 3000);
      const text = m.getSubject() + '\n' + body;
      const it = kta_detect_(text);
      const c = CacheService.getScriptCache(), ck = 'kta_g_' + addr;
      if (c.get(ck)) { th.addLabel(review); return; }      // כבר ענינו לשולח הזה ב-6 שעות האחרונות
      let reply = null;
      if (it.status) {
        const f = kta_findOidPhone_(text);
        const r = f.oid && f.phone ? kta_findOrder_(f.oid, f.phone) : null;
        reply = kta_emailWrap_(kta_firstName_(from), r ? kta_statusText_(r) : 'כדי לבדוק סטטוס, השיבו למייל הזה עם מספר ההזמנה והטלפון שהוזן בהזמנה.', [], false);
      } else if (it.any) {
        const a = kta_compose_(it, 'he', kta_pageOf_(it));
        reply = kta_emailWrap_(kta_firstName_(from), a.text + (it.menu || it.file ? '\n📎 התפריט מצורף כתמונה וכקובץ PDF.' : ''), a.links, it.menu || it.link);
      } else if (KTA_CFG.AI_IN_EMAIL) {
        const ai = kta_askAI_(text.slice(0, 1500), 'he');
        if (ai) reply = kta_emailWrap_(kta_firstName_(from), ai, kta_baseLinks_('he'), false);
      }
      if (!reply || !kta_emailQuota_()) { th.addLabel(review); kta_logRow_('Gmail', addr, 'לבדיקה', m.getSubject(), ''); return; }
      th.reply(reply.text, { htmlBody: reply.html, name: KTA_CFG.NAME, attachments: (it.menu || it.file ? kta_menuPdfs_(kta_pageOf_(it)) : []) });
      th.addLabel(done);
      if (KTA_CFG.MARK_READ) th.markRead();
      c.put(ck, '1', 6 * 3600);
      kta_logRow_('Gmail', addr, Object.keys(it).filter(k => it[k] === true).join(','), m.getSubject(), 'נענה');
    });
  } finally { mc.remove('kta_inbox_run'); }
}

function kta_isAutomated_(m, addr) {
  if (/no-?reply|mailer-daemon|postmaster|notification|bounce|newsletter|support@|billing|invoice/i.test(addr)) return true;
  const h = n => { try { return m.getHeader(n) || ''; } catch (e) { return ''; } };
  if (h('List-Unsubscribe') || /bulk|list|junk/i.test(h('Precedence'))) return true;
  const as = h('Auto-Submitted'); if (as && as.toLowerCase() !== 'no') return true;
  return false;
}

function kta_stripQuoted_(t) {
  const out = [];
  for (const line of t.split(/\r?\n/)) {
    if (/^\s*>/.test(line)) continue;
    if (/^(On .+wrote:|בתאריך .+ מאת|ב-.+ כתב|-----Original Message|נשלח מה)/.test(line.trim())) break;
    out.push(line);
  }
  return out.join('\n');
}

/* ------------------------- זיהוי כוונה ------------------------- */
const kta_EMAIL_RE_ = /[A-Z0-9][A-Z0-9._%+-]*@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const kta_INTENTS_ = {
  menu: /תפריט|מחירון|מה יש לכם|מה אתם מוכרים|מה מוכרים|מנות|menu|price ?list|меню/i,
  email: /מייל|אימייל|אי-מייל|e-?mail|לשלוח לי|תשלח|תשלחו|שלחו לי|שלח לי|почт/i,
  link: /קישור|לינק|להזמין|הזמנה|אתר|link|order|website|заказ|ссылк/i,
  thursday: /ליל שישי|חמישי בלילה|חמישי בערב|דיל חברים|יאפצ|קישקע|thursday/i,
  shabbat: /שבת|קומפלט|צ['׳]?ולנט|חמין|קוגל|סעודה שלישית|shabbat|cholent|шабат/i,
  event: /אירוע|אזכר|ברית|בר.?מצו|בת.?מצו|קידוש|שבע ברכות|חינה|קייטרינג|הילולה|event|catering|azkara/i,
  hours: /שעות|פתוחים|פתוח|סגורים|מתי אפשר|עד מתי|hours|open|когда/i,
  address: /כתובת|איפה אתם|איפה זה|איך מגיעים|מיקום|וויז|waze|address|location|где/i,
  kashrut: /כשר|כשרות|השגחה|מהדרין|בד"?ץ|רבנות|חלק|kosher|кошер/i,
  delivery: /משלוח|שליח|מביאים|עד הבית|delivery|deliver|достав/i,
  status: /סטטוס|מה עם ההזמנה|ההזמנה שלי|מצב ההזמנה|ההזמנה מוכנה|אושרה|status|my order/i,
  file: /מכשיר מוגן|טלפון כשר|מכשיר כשר|פלאפון כשר|לא נפתח|לא נפתחת|לא נפתחים|לא עובד לי הקישור|חסום|נטפרי|רימון|סינון|תמונה|צילום|pdf|פי.?די.?אף|להדפסה|להדפיס|קובץ|image|picture|photo|print/i,
  price: /מחיר|כמה עולה|כמה זה|עלות|תשלום|price|cost|how much|цена/i,
  human: /נציג|לדבר עם|בן אדם|מישהו|טלפון|להתקשר|call|human|agent/i
};
function kta_detect_(t) {
  const r = {}; let any = false;
  Object.keys(kta_INTENTS_).forEach(k => { r[k] = kta_INTENTS_[k].test(t); if (r[k] && k !== 'email') any = true; });
  if (r.status && !/סטטוס|status|מה עם|מצב|מוכנה|אושרה/i.test(t)) r.status = false;   // "ההזמנה שלי" לבד ≠ סטטוס
  if (r.kashrut && /(טלפון|מכשיר|פלאפון)\s*כשר/.test(t) && !/כשרות|השגחה|בד"?ץ|מהדרין/.test(t)) r.kashrut = false;   // "טלפון כשר" ≠ שאלת כשרות
  if (r.file) { r.link = false; r.menu = false; if (!/נציג|לדבר עם|בן אדם|להתקשר/.test(t)) r.human = false; }
  r.any = any || r.email;
  return r;
}

/* ------------------------- בניית תשובה ------------------------- */
function kta_compose_(it, lang, page) {
  const L = [], links = [];
  const ev = it.event && !it.shabbat, sh = it.shabbat && !it.event;
  const thuL = () => { const o = kta_thuOpen(), T = KTA_CFG.THU; return { t: o ? '🌙 תפריט ליל שישי – פתוח עכשיו' : '🌙 תפריט ליל שישי (חמישי ' + T.orderFrom + '–' + T.until + ')', u: KTA_CFG.THU_URL }; };
  if (it.menu || it.link || it.price || it.fallback) {
    if (!ev && !sh && kta_thuOpen()) links.push(thuL());
    if (!ev) links.push({ t: lang === 'he' ? '🍲 תפריט והזמנה לשבת' : '🍲 Shabbat menu & order', u: KTA_CFG.SHABBAT_URL });
    if (!sh) links.push({ t: lang === 'he' ? '🎉 תפריט לאירועים ואזכרות' : '🎉 Events & memorials menu', u: KTA_CFG.EVENT_URL });
  }
  if ((it.menu || it.link || it.fallback) && !ev && !sh && !kta_thuOpen()) links.push(thuL());
  if (it.menu || it.link) L.push(lang === 'he' ? 'התפריט המלא עם התמונות, המחירים וההזמנה נמצא בקישור' + (links.length > 1 ? 'ים' : '') + ' כאן:' : 'Full menu, photos, prices and ordering:');
  if (it.price && lang === 'he') { if (!ev) L.push(KTA_CFG.SHABBAT_PRICES); if (!sh) L.push('אירועים: ' + KTA_CFG.EVENT_PRICES); }
  if ((it.link || it.shabbat) && KTA_CFG.SHABBAT_DEADLINE && !ev) L.push('⏰ ' + KTA_CFG.SHABBAT_DEADLINE);
  if (it.link) L.push(lang === 'he' ? 'ההזמנה נכנסת בתוקף לאחר אישור טלפוני ותשלום.' : 'Orders are confirmed after a phone call and payment.');
  if (it.event && !it.menu && !it.link && !it.price) { L.push('אירועים ואזכרות: ' + KTA_CFG.EVENT_PRICES); links.push({ t: '🎉 תפריט לאירועים', u: KTA_CFG.EVENT_URL }); }
  if (it.shabbat && !it.menu && !it.link && !it.price) { L.push('שבת קומפלט או בחירה חופשית – הכל בטופס ההזמנה:'); if (!links.length) links.push({ t: '🍲 תפריט והזמנה לשבת', u: KTA_CFG.SHABBAT_URL }); }
  if (it.thursday) {
    const T = KTA_CFG.THU, open = kta_thuOpen(), dn = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'][T.day];
    L.push(open ? '🌙 תפריט ליל שישי פתוח עכשיו – צ\'ולנט, קוגלים ודיל חברים, משלוחים ואיסוף ' + T.orderFrom + '–' + T.until + ':'
                : '🌙 תפריט ליל שישי פעיל בימי ' + dn + ' מ-' + T.showFrom + ' (משלוחים ואיסוף ' + T.orderFrom + '–' + T.until + ').');
    links.unshift(thuL());
  }
  if (it.file) {
    L.unshift(lang === 'he' ? '📄 הנה התפריט כתמונה וכקובץ PDF להדפסה – נפתח בכל מכשיר. אפשר גם לבקש שנשלח אותו במייל או בוואטסאפ ' + KTA_CFG.PHONE + '.' : '📄 Here is the menu as an image and a printable PDF.');
    kta_fileLinks_(kta_keysOf_(it)).reverse().forEach(l => links.unshift(l));
  }
  if (it.kashrut) L.push(lang === 'he' ? 'הספקים שלנו: ' + KTA_CFG.SUPPLIERS + '.' : 'Our suppliers: meat – Rav Machpud · poultry & vegetables – Mehadrin · all products Badatz.');
  if (it.address) { L.push('📍 ' + KTA_CFG.ADDRESS); links.push({ t: '🧭 ניווט ב-Waze', u: KTA_CFG.WAZE }); }
  if (it.hours) L.push(KTA_CFG.HOURS ? '🕒 ' + KTA_CFG.HOURS : (lang === 'he' ? 'לשעות פתיחה מעודכנות: ' : 'Opening hours: ') + KTA_CFG.PHONE);
  if (it.delivery) L.push(KTA_CFG.DELIVERY ? '🚚 ' + KTA_CFG.DELIVERY : (lang === 'he' ? 'לגבי משלוחים – נשמח לתאם בטלפון ' : 'Delivery – please call ') + KTA_CFG.PHONE);
  if (it.human) { L.push((lang === 'he' ? 'אפשר לדבר איתנו: ' : 'Call or WhatsApp: ') + KTA_CFG.PHONE); links.push(kta_waLink_('שלום, אשמח לדבר עם נציג')); }
  if (it.fallback || !L.length) { L.unshift(lang === 'he' ? 'לא בטוח שהבנתי 🙂 אפשר לבחור מהכפתורים, או לשאול אותנו ישירות בוואטסאפ ' + KTA_CFG.PHONE + '.' : "Not sure I got that 🙂 Pick an option or WhatsApp us at " + KTA_CFG.PHONE); links.push(kta_waLink_('שלום')); }
  return { ok: true, text: L.join('\n'), links: kta_dedupe_(links) };
}

function kta_baseLinks_(lang) {
  const T = KTA_CFG.THU;
  return [{ t: lang === 'he' ? '🍲 תפריט והזמנה לשבת' : '🍲 Shabbat menu', u: KTA_CFG.SHABBAT_URL },
          { t: lang === 'he' ? '🎉 תפריט לאירועים' : '🎉 Events menu', u: KTA_CFG.EVENT_URL },
          { t: lang === 'he' ? '🌙 תפריט ליל שישי (חמישי ' + T.orderFrom + '–' + T.until + ')' : '🌙 Thursday night menu', u: KTA_CFG.THU_URL }];
}
function kta_waLink_(msg) { return { t: '💬 וואטסאפ ' + KTA_CFG.PHONE, u: 'https://wa.me/' + KTA_CFG.WA + '?text=' + encodeURIComponent(msg) }; }
function kta_dedupe_(a) { const s = {}; return a.filter(x => !s[x.u] && (s[x.u] = 1)); }

/* ------------------------- מיילים ------------------------- */
function kta_menuEmail_(name, page) {
  const B = kta_baseLinks_('he'), links = page === 'event' ? [B[1], B[0], B[2]] : B;
  const body = 'כאן התפריט המלא עם תמונות, מחירים והזמנה אונליין:\n' +
    'שבת: ' + KTA_CFG.SHABBAT_PRICES + '\nאירועים ואזכרות: ' + KTA_CFG.EVENT_PRICES +
    (KTA_CFG.SHABBAT_DEADLINE ? '\n⏰ ' + KTA_CFG.SHABBAT_DEADLINE : '') +
    '\nההזמנה נכנסת בתוקף לאחר אישור טלפוני ותשלום.';
  const w = kta_emailWrap_(name, body, links, true);
  return { subject: 'התפריט של ' + KTA_CFG.NAME + ' 🍲', text: w.text, html: w.html };
}

function kta_emailWrap_(name, text, links, showSuppliers) {
  const hi = name ? 'שלום ' + name + ',' : 'שלום,';
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const btns = (links || []).map(l => '<a href="' + esc(l.u) + '" style="display:inline-block;margin:6px 4px;padding:12px 18px;background:#7A1F2B;color:#fff;text-decoration:none;border-radius:10px;font-weight:bold">' + esc(l.t) + '</a>').join('');
  const html =
    '<div dir="rtl" style="font-family:Arial,sans-serif;max-width:560px;margin:auto;border:1px solid #e7dbd6;border-radius:14px;overflow:hidden">' +
    '<div style="background:#7A1F2B;color:#E8C474;padding:18px;text-align:center;font-size:22px;font-weight:bold">' + KTA_CFG.NAME + '</div>' +
    '<div style="padding:18px;color:#2B1810;font-size:15px;line-height:1.7">' + esc(hi) + '<br><br>' + esc(text).replace(/\n/g, '<br>') +
    (btns ? '<div style="text-align:center;margin:16px 0">' + btns + '</div>' : '') +
    (showSuppliers ? '<div style="font-size:13px;color:#6b5a48;border-top:1px solid #eee;padding-top:10px">' + esc(KTA_CFG.SUPPLIERS) + '</div>' : '') +
    '</div><div style="background:#F6F1EC;padding:12px;text-align:center;font-size:13px;color:#6b5a48">📍 ' + esc(KTA_CFG.ADDRESS) + ' · ☎️ ' + KTA_CFG.PHONE +
    ' · <a href="https://wa.me/' + KTA_CFG.WA + '" style="color:#7A1F2B">וואטסאפ</a></div></div>';
  const plain = hi + '\n\n' + text + '\n\n' + (links || []).map(l => l.t + ': ' + l.u).join('\n') +
    (showSuppliers ? '\n\n' + KTA_CFG.SUPPLIERS : '') + '\n\n' + KTA_CFG.NAME + ' · ' + KTA_CFG.ADDRESS + ' · ' + KTA_CFG.PHONE;
  return { text: plain, html: html };
}

/* ---- תפריטים כקבצים (תמונה + PDF) ---- */
const KTA_MENU_NAMES = { shabbat: 'תפריט לשבת', events: 'תפריט אירועים ואזכרות', thursday: 'תפריט ליל שישי' };
function kta_pageOf_(it) { return it.thursday && !it.shabbat && !it.event ? 'thursday' : it.event && !it.shabbat ? 'event' : it.shabbat && !it.event ? 'shabbat' : ''; }
function kta_keysOf_(it) { const p = kta_pageOf_(it); return p === 'event' ? ['events'] : p ? [p] : ['shabbat', 'events', 'thursday']; }
function kta_fileLinks_(keys) {
  const L = [];
  keys.forEach(k => { L.push({ t: '🖼️ ' + KTA_MENU_NAMES[k] + ' – תמונה', u: KTA_CFG.FILES_URL + k + '.png' }); L.push({ t: '📄 ' + KTA_MENU_NAMES[k] + ' – PDF להדפסה', u: KTA_CFG.FILES_URL + k + '.pdf' }); });
  return L;
}
function kta_menuPdfs_(page, withImages) {
  const keys = page === 'event' ? ['events'] : page === 'shabbat' ? ['shabbat'] : page === 'thursday' ? ['thursday'] : ['shabbat', 'events', 'thursday'];
  const out = [];
  keys.forEach(k => {
    const drive = k === 'shabbat' ? KTA_CFG.MENU_PDF_SHABBAT : k === 'events' ? KTA_CFG.MENU_PDF_EVENT : '';
    if (drive) { try { out.push(DriveApp.getFileById(drive).getBlob()); return; } catch (e) { } }
    ['pdf', 'png'].forEach(ext => {
      if (ext === 'png' && withImages === false) return;
      try {
        const r = UrlFetchApp.fetch(KTA_CFG.FILES_URL + k + '.' + ext + '?v=' + Date.now(), { muteHttpExceptions: true });
        if (r.getResponseCode() === 200) out.push(r.getBlob().setName(KTA_MENU_NAMES[k] + ' – כל טוב.' + ext));
      } catch (e) { }
    });
  });
  return out;
}

/* ------------------------- פקודות מנהל ------------------------- */
function kta_isOwnerKey_(k) { return isAdmin_(k); }
const KTA_HELP = [
  '🛠 פקודות לסוכן:',
  '• תפריט שבת / אירועים / ליל שישי – קבצי תמונה + PDF',
  '• שלח תפריט שבת ל-name@gmail.com – שליחה ללקוח במייל (עם קבצים)',
  '• שלח תפריט ליל שישי ל-0521234567 – קישור וואטסאפ מוכן לשליחה',
  '• הזמנות ממתינות / הזמנות היום',
  '• הזמנה W123456 – פרטי הזמנה',
  '• ההזמנה של כהן / הזמנות של 0521234567 – חיפוש לפי שם או טלפון',
  '• פתח ליל שישי / סגור ליל שישי / ליל שישי אוטומטי',
  '• הגדרות – מה מוגדר עכשיו',
  '• בדיקת gemini – האם הבינה המלאכותית מחוברת',
  '• הכנות לשישי / הכנות למחר – מה לבשל לפי ההזמנות שאושרו',
  '• נתח הזמנה W123456 – מה לבשל וכמה חומר גלם להזמנה',
  '• כמה אורז צריך ל-1 ק"ג מבושל? – שאלות מטבח (לפי המתכונים בגיליון הייצור)',
  '• בדיקת מתכונים – מאיפה הסוכן קורא מתכונים',
  '• עדכן שעות חורף: א׳–ה׳ 8:00–20:00 · או שלח קישור Waze חדש',
  '💡 עם "מפתח Gemini" בלשונית הגדרות – אפשר לכתוב גם במשפטים חופשיים'
].join('\n');

function kta_ownerCmd_(q, ch, depth) {
  kta_loadSettings_();
  const t = String(q || '').trim(), it = kta_detect_(t), keys = kta_keysOf_(it), page = kta_pageOf_(it);
  let r;
  const setM = kta_matchSetting_(t);
  if (!t || /^(עזרה|פקודות|help|\?)/i.test(t)) r = { ok: true, text: KTA_HELP };
  else if (/בדיק|בדוק|מחובר|עובד/.test(t) && /gemini|ג'?מיני|גמיני|בינה|מודל/i.test(t)) r = kta_aiTest_();
  else if (setM) r = kta_applySetting_(setM.name, setM.value);
  else if (/(פתח|תפתח|סגור|תסגור|אוטומטי).{0,12}ליל שישי|ליל שישי.{0,12}(פתוח|סגור|אוטומטי)/.test(t)) {
    const mode = /אוטומטי/.test(t) ? 'אוטומטי' : /סגור|תסגור/.test(t) ? 'סגור' : 'פתוח';
    kta_setSetting_('ליל שישי – מצב', mode);
    r = { ok: true, text: '🌙 תפריט ליל שישי: ' + mode + (mode === 'אוטומטי' ? ' (נפתח לבד בחמישי ' + KTA_CFG.THU.showFrom + ')' : '') + '\nעודכן בלשונית "הגדרות".', links: [{ t: '🌙 לדף ליל שישי', u: KTA_CFG.THU_URL }] };
  }
  else if (/^הגדרות/.test(t)) {
    const T = KTA_CFG.THU;
    r = { ok: true, text: ['⚙️ הגדרות נוכחיות:', 'שעות: ' + (KTA_CFG.HOURS || '— לא הוגדר'), 'משלוחים: ' + (KTA_CFG.DELIVERY || '— לא הוגדר'), 'מועד אחרון לשבת: ' + KTA_CFG.SHABBAT_DEADLINE,
      'ליל שישי: ' + T.mode + ' · ' + T.showFrom + ' · ' + T.orderFrom + '–' + T.until + ' · משלוח ' + T.near + '/' + T.illit + ' ₪ · עכשיו ' + (kta_thuOpen() ? 'פתוח' : 'סגור'),
      'מענה מייל: ' + (KTA_CFG.EMAIL_ON ? 'פעיל' : 'כבוי')].join('\n') };
  }
  else if (/שלח|תשלח|שלחי/.test(t) && kta_EMAIL_RE_.test(t)) {
    const to = t.match(kta_EMAIL_RE_)[0];
    if (!kta_emailQuota_()) r = { ok: false, text: 'הגעת למכסת המיילים היומית.' };
    else {
      const mail = kta_menuEmail_('', page);
      GmailApp.sendEmail(to, mail.subject, mail.text, { htmlBody: mail.html, name: KTA_CFG.NAME, attachments: kta_menuPdfs_(page) });
      r = { ok: true, text: '✅ נשלח ל-' + to + ': ' + keys.map(k => KTA_MENU_NAMES[k]).join(', ') + ' (תמונה + PDF + קישורים להזמנה).' };
    }
  }
  else if (/שלח|תשלח|שלחי/.test(t) && /(?:\+?972|0)5\d[-\s]?\d{3}[-\s]?\d{4}/.test(t.replace(/-/g, ''))) {
    const ph = kta_digits_(t.replace(/[-\s]/g, '').match(/(?:\+?972|0)5\d{8}/)[0]).replace(/^0/, '972');
    const msg = 'שלום מ' + KTA_CFG.NAME + ' 🙂\n' + keys.map(k => KTA_MENU_NAMES[k] + ':\n🖼️ ' + KTA_CFG.FILES_URL + k + '.png\n📄 ' + KTA_CFG.FILES_URL + k + '.pdf').join('\n\n') +
      '\n\nלהזמנה אונליין: ' + (page === 'event' ? KTA_CFG.EVENT_URL : page === 'thursday' ? KTA_CFG.THU_URL : KTA_CFG.SHABBAT_URL);
    r = { ok: true, text: 'לחץ כדי לפתוח וואטסאפ עם ההודעה מוכנה:', links: [{ t: '💬 שליחה ל-' + ph.replace(/^972/, '0'), u: 'https://wa.me/' + ph + '?text=' + encodeURIComponent(msg) }] };
  }
  else if (/^(נתח|ניתוח|מה לבשל ל|מה צריך ל)\s*(ה)?הזמנה\s+[A-Za-z]{0,3}-?\d{3,}/.test(t)) r = kta_analyzeOrder_(t.match(/הזמנה\s+([A-Za-z]{0,3}-?\d{3,}(?:-\d+)?)/)[1]);
  else if (/^(בדיקת|בדוק)\s+מתכונים/.test(t)) r = { ok: true, text: kta_recipesText_(true).info };
  else if (/^(הכנות|רשימת הכנות|מה לבשל|מה מבשלים|תכנון בישול)/.test(t)) r = kta_prepList_(t);
  else if (/^מטבח\s+/.test(t) || /כמה\s+(אורז|שמן|מלח|מים|קמח|ביצים|בשר|עוף|תפו|סוכר)|^כמה\s+.{2,40}(צריך|דרוש|ל-?\s*\d)|חומר(י)? גלם|לקנות לשבת|מה (צריך|לקנות)|מתכון|מתכונים של/.test(t)) r = kta_kitchenAI_(t.replace(/^מטבח\s+/, ''));
  else if (kta_searchTerm_(t)) r = kta_searchOrders_(kta_searchTerm_(t));
  else if (/הזמנה\s+[A-Za-z]{0,3}-?\d{3,}/.test(t)) {
    const id = t.match(/הזמנה\s+([A-Za-z]{0,3}-?\d{3,}(?:-\d+)?)/)[1];
    const o = kta_orders_().find(x => String(x['מס׳ הזמנה']).toLowerCase() === id.toLowerCase());
    r = o ? { ok: true, text: kta_orderLine_(o, true), links: o['קישור אימות'] ? [{ t: '🧾 פתיחת ההזמנה לאישור', u: o['קישור אימות'] }] : [] } : { ok: true, text: 'לא נמצאה הזמנה ' + id };
  }
  else if (/הזמנות|ממתינ/.test(t)) {
    const all = kta_orders_(), today = Utilities.formatDate(new Date(), 'Asia/Jerusalem', 'dd.MM.yyyy');
    const list = /היום/.test(t) ? all.filter(o => String(o['התקבלה']).indexOf(today) === 0) : all.filter(o => o['סטטוס'] === 'ממתין' || (/אושר/.test(t) && o['סטטוס'] === 'אושר'));
    const top = list.slice(-15).reverse();
    r = { ok: true, text: (/היום/.test(t) ? '📅 הזמנות היום: ' : '⏳ ממתינות לאישור: ') + list.length + (top.length ? '\n\n' + top.map(o => kta_orderLine_(o)).join('\n') : ''),
          links: top.slice(0, 6).filter(o => o['קישור אימות']).map(o => ({ t: '🧾 ' + o['מס׳ הזמנה'] + ' · ' + o['שם'], u: o['קישור אימות'] })) };
  }
  else if (it.menu || it.file) {
    r = { ok: true, text: '📄 ' + keys.map(k => KTA_MENU_NAMES[k]).join(', ') + ' – מעודכן:', links: kta_fileLinks_(keys) };
    if (ch === 'email') r.attachments = kta_menuPdfs_(page);
  }
  else if (!depth && kta_aiKey_()) r = kta_ownerAI_(t, ch);
  else r = { ok: true, text: 'לא הבנתי את הפקודה. כתוב "עזרה" לרשימת הפקודות.' + (kta_aiKey_() ? '' : '\n💡 כדי שאבין משפטים חופשיים: מלא "מפתח Gemini" בלשונית "הגדרות".') };
  kta_logRow_('מנהל/' + ch, '', 'פקודה', t, r.text);
  return r;
}

/* ---- עדכון הגדרות מהצ'אט ---- */
const KTA_SET_ALIASES = [
  [/waze|וויז|ווייז|ניווט|מיקום/i, 'קישור Waze'], [/שעות.*חורף|חורף.*שעות/, 'שעות פעילות – חורף'], [/שעות.*קיץ|קיץ.*שעות/, 'שעות פעילות – קיץ'],
  [/משלוח.*עילית|עילית/, 'ליל שישי – משלוח טבריה עילית'], [/משלוח.*(קרוב|רדיוס)/, 'ליל שישי – משלוח טבריה (רדיוס קרוב)'],
  [/משלוחים|מדיניות משלוח/, 'משלוחים'], [/מועד אחרון|עד מתי מזמינים|דדליין/, 'מועד אחרון להזמנה לשבת'],
  [/מחיר.*שבת/, 'מחירי שבת'], [/מחיר.*אירוע/, 'מחירי אירועים'], [/כתובת/, 'כתובת'], [/טלפון/, 'טלפון'],
  [/ליל שישי.*(מוצג|נפתח)/, 'ליל שישי – מוצג משעה'], [/ליל שישי.*(מטופל|משלוחים מ)/, 'ליל שישי – הזמנות מטופלות משעה'], [/ליל שישי.*עד/, 'ליל שישי – עד שעה']
];
const KTA_SET_LOCKED = ['קוד מנהל', 'מפתח Gemini (בינה מלאכותית)'];   // לא מתעדכנים מהצ'אט – רק בגיליון
function kta_matchSetting_(t) {
  const waze = t.match(/https?:\/\/(?:www\.)?waze\.com\/\S+/i);
  if (waze) return { name: 'קישור Waze', value: waze[0] };
  const m = t.match(/^(?:עדכן|תעדכן|שנה|תשנה|קבע|תקבע)\s+(?:את\s+)?(.+?)\s*(?::|=|\s-\s|\sל-?(?=\S))\s*(.+)$/);
  if (!m) return null;
  const a = KTA_SET_ALIASES.find(x => x[0].test(m[1])) || null;
  const name = a ? a[1] : (KTA_SETTINGS.find(d => m[1].indexOf(d[0]) > -1) || [])[0];
  return name ? { name: name, value: m[2].trim() } : null;
}
function kta_applySetting_(name, value) {
  if (KTA_SET_LOCKED.indexOf(name) > -1) return { ok: true, text: '🔒 את "' + name + '" משנים רק בגיליון, בלשונית "הגדרות".' };
  if (!KTA_SETTINGS.some(d => d[0] === name)) return { ok: true, text: 'לא מצאתי הגדרה בשם "' + name + '".' };
  value = String(value || '').trim().slice(0, 300);
  if (!value) return { ok: true, text: 'חסר ערך חדש.' };
  kta_setSetting_(name, value);
  return { ok: true, text: '✅ עודכן: ' + name + '\n' + value + '\n(בלשונית "הגדרות")' };
}

/* ---- הבנה חופשית (Gemini) למצב מנהל ---- */
function kta_ownerAI_(t, ch) {
  const names = KTA_SETTINGS.map(d => d[0]).filter(n => KTA_SET_LOCKED.indexOf(n) < 0);
  const sys = [
    'אתה הסוכן התפעולי של מעדניית כל טוב. המנהל (דב) כותב לך הודעה חופשית. תרגם אותה לפעולה אחת.',
    'החזר JSON בלבד: {"cmd": string|null, "set": {"name": string, "value": string}|null, "reply": string}',
    'cmd – אחת מהפקודות האלה בדיוק (מלא את החלקים בסוגריים): "עזרה", "הגדרות", "הזמנות ממתינות", "הזמנות היום", "הזמנה <מספר>", "חפש הזמנה <שם או טלפון>", "נתח הזמנה <מספר>", "הכנות <היום|מחר|חמישי|שישי|תאריך>", "מטבח <השאלה המקורית>", "פתח ליל שישי", "סגור ליל שישי", "ליל שישי אוטומטי", "תפריט <שבת|אירועים|ליל שישי>", "שלח תפריט <שבת|אירועים|ליל שישי> ל-<מייל או טלפון>".',
    'set – לעדכון הגדרה. name חייב להיות בדיוק אחד מאלה: ' + names.join(' | ') + '.',
    'שאלה על הזמנה של אדם מסוים (לפי שם או טלפון) → cmd "חפש הזמנה <השם או הטלפון>".',
    'שאלת בישול/כמויות/חומרי גלם ("כמה אורז ל-1 ק\"ג", "מה צריך לקנות") → cmd "מטבח <השאלה>". מה לבשל ליום מסוים → "הכנות <יום>".',
    'reply – משפט קצר בעברית למנהל. אם לא ברור מה הוא רוצה – cmd ו-set הם null, ו-reply שואל שאלת הבהרה קצרה.',
    'ערכים נוכחיים: שעות חורף=' + (KTA_CFG.HOURS || '') + '; משלוחים=' + (KTA_CFG.DELIVERY || '') + '; Waze=' + KTA_CFG.WAZE
  ].join('\n');
  const t0 = Date.now(), raw = kta_gemini_(sys, t, true);
  if (Date.now() - t0 > 15000) KTA_AI_ERR = (KTA_AI_ERR ? KTA_AI_ERR + ' · ' : '') + 'איטי: ' + Math.round((Date.now() - t0) / 1000) + ' שנ׳';
  let j = null; try { j = JSON.parse(raw); } catch (e) { }
  if (!j) return { ok: true, text: raw === null ? '⚠️ Gemini לא ענה: ' + KTA_AI_ERR + '\nכתוב "בדיקת gemini" לבדיקה.' : 'לא הבנתי. כתוב "עזרה" לרשימת הפקודות.' };
  if (j.set && j.set.name) { const r = kta_applySetting_(j.set.name, j.set.value); return r; }
  if (j.cmd) { const r = kta_ownerCmd_(j.cmd, ch, 1); r.text = (j.reply ? j.reply + '\n' : '') + r.text; return r; }
  return { ok: true, text: j.reply || 'לא הבנתי. כתוב "עזרה".' };
}

/* ---- חיפוש הזמנות לפי שם / טלפון ---- */
function kta_searchTerm_(t) {
  const ph = t.replace(/[-\s]/g, '').match(/(?:\+?972|0)5\d{8}/);
  if (ph && /הזמנ|הזמין|הזמינה|לקוח|מה עם|חפש/.test(t)) return ph[0];
  if (/(הזה|הזאת|ההוא|ההיא|שהזמין|שהזמינה)/.test(t)) return null;   // ניסוח עמום – ל-Gemini
  const m = t.match(/(?:חפש(?:\s+הזמנה)?|(?:ה)?הזמנ(?:ה|ות)\s+(?:של|ל|עבור)|מה\s+(?:הזמין|הזמינה|הזמינו)|מה\s+עם\s+(?:ה)?הזמנה\s+של)\s+(.{2,40}?)\s*[?.!]*$/);
  return m && !/^(ממתינ|היום|אושר)/.test(m[1]) ? m[1].replace(/^(ה|את\s+)/, '').trim() : null;
}
function kta_searchOrders_(term) {
  const all = kta_orders_(), dig = kta_digits_(term), words = term.split(/\s+/).filter(w => w.length > 1);
  const hit = all.filter(o => {
    if (dig.length >= 9) return kta_digits_(o['טלפון']).slice(-9) === dig.slice(-9);
    const n = String(o['שם'] || '');
    return words.every(w => n.indexOf(w) > -1);
  }).reverse();
  if (!hit.length) return { ok: true, text: '🔍 לא נמצאה הזמנה עבור "' + term + '".' };
  if (hit.length === 1) { const o = hit[0]; return { ok: true, text: kta_orderLine_(o, true), links: o['קישור אימות'] ? [{ t: '🧾 פתיחת ההזמנה', u: o['קישור אימות'] }] : [] }; }
  const top = hit.slice(0, 8);
  return { ok: true, text: '🔍 ' + hit.length + ' הזמנות עבור "' + term + '" (החדשות קודם):\n' + top.map(o => kta_orderLine_(o)).join('\n') + '\n\nלפרטים מלאים: "הזמנה <מספר>"',
           links: top.slice(0, 5).filter(o => o['קישור אימות']).map(o => ({ t: '🧾 ' + o['מס׳ הזמנה'] + ' · ' + o['מועד'], u: o['קישור אימות'] })) };
}

/* ---- ניתוח מטבח (Gemini + מתכונים מתוכנית ניהול הייצור) ---- */
const KTA_KITCHEN_SYS = [
  'אתה מנהל המטבח של מעדניית כל טוב בטבריה (אוכל לשבת ולאירועים). ענה בעברית, קצר, ברשימות ברורות לטבח.',
  'כשיש מתכון בגיליון הייצור – חשב לפיו בדיוק (הכפלה יחסית; שים לב לאחוזים, גודל קופסה ואחוז פחת אם מופיעים). כשאין – תן הערכה מקצועית מקובלת וסמן אותה במפורש "(הערכה – לא מהמתכונים שלך)".',
  'עגל למספרים נוחים למטבח. אל תמציא הזמנות. הוסף בסוף שורה: "⚠️ חסר במתכונים: …" אם חסרים נתונים חשובים.'
].join('\n');
function kta_kitchenAI_(q, ordersText) {
  if (!kta_aiKey_()) return { ok: true, text: 'לניתוח מטבח צריך את Gemini מחובר (שורה "מפתח Gemini" בהגדרות).' };
  kta_loadSettings_();
  const rec = kta_recipesText_();
  const ctx = 'מתכונים (מתוכנית ניהול הייצור):\n' + (rec || '— אין עדיין מתכונים בגיליון הייצור —') + (ordersText ? '\n\nהזמנות:\n' + ordersText : '');
  const a = kta_gemini_(KTA_KITCHEN_SYS, ctx + '\n\nהשאלה: ' + q, false, 2048);
  return { ok: true, text: a ? '👨‍🍳 ' + a.slice(0, 3000) : '⚠️ Gemini לא ענה: ' + KTA_AI_ERR };
}
function kta_analyzeOrder_(id) {
  const o = kta_orders_().find(x => String(x['מס׳ הזמנה']).toLowerCase() === String(id).toLowerCase());
  if (!o) return { ok: true, text: 'לא נמצאה הזמנה ' + id };
  const r = kta_kitchenAI_('פרק את ההזמנה לרשימת בישול: כמה מכל מנה מוכנה, ואז כמה חומרי גלם צריך לכל מנה ובסה"כ.', kta_orderLine_(o, true));
  r.text = kta_orderLine_(o) + '\n\n' + r.text;
  return r;
}
function kta_prepList_(t) {
  const all = kta_orders_().filter(o => ['אושר', 'שולם חלקית', 'שולם', 'ממתין'].indexOf(o['סטטוס']) > -1);
  const days = { 'ראשון': 0, 'שני': 1, 'שלישי': 2, 'רביעי': 3, 'חמישי': 4, 'שישי': 5, 'שבת': 6 };
  const now = new Date(), wd = Number(Utilities.formatDate(now, 'Asia/Jerusalem', 'u')) % 7;
  let target = Object.keys(days).find(d => t.indexOf(d) > -1);
  if (/מחר/.test(t)) target = Object.keys(days)[(wd + 1) % 7]; else if (/היום/.test(t) || !target) target = target || Object.keys(days)[wd];
  const pick = all.filter(o => String(o['מועד']).indexOf(target) > -1 || (target === 'שישי' && /שבת/.test(o['סוג']) && !/חמישי/.test(o['מועד'])));
  if (!pick.length) return { ok: true, text: '📋 אין הזמנות פעילות ליום ' + target + '.' };
  const ok = pick.filter(o => o['סטטוס'] !== 'ממתין'), wait = pick.length - ok.length;
  const txt = pick.map(o => kta_orderLine_(o, true)).join('\n---\n').slice(0, 12000);
  const r = kta_kitchenAI_('רשימת הכנות ליום ' + target + ': סכם את כל המנות מכל ההזמנות (סה"כ לכל מנה), ואז חומרי גלם מצטברים. הזמנות בסטטוס "ממתין" – הצג בנפרד בסוף.', txt);
  r.text = '📋 הכנות ליום ' + target + ': ' + pick.length + ' הזמנות (' + ok.length + ' מאושרות' + (wait ? ', ' + wait + ' ממתינות' : '') + ')\n\n' + r.text;
  return r;
}

function kta_orders_() {
  const sh = kta_ss_().getSheetByName(KTA_CFG.ORDERS_TAB);
  if (!sh || sh.getLastRow() < 2) return [];
  const v = sh.getDataRange().getDisplayValues(), H = v[0];
  return v.slice(1).filter(r => r[0]).map(r => { const o = {}; H.forEach((h, i) => o[String(h).trim()] = r[i]); return o; });
}
function kta_orderLine_(o, full) {
  const tot = o['סה"כ מאומת'] || o['סה"כ באתר'];
  let s = '• ' + o['מס׳ הזמנה'] + ' · ' + o['סוג'] + ' · ' + o['שם'] + ' · ' + String(o['טלפון']).replace(/^'/, '') + ' · ' + o['מועד'] + (tot ? ' · ' + tot + ' ₪' : '') + ' · ' + o['סטטוס'];
  if (full) s += '\nהתקבלה: ' + o['התקבלה'] + (o['הערות מנהל'] ? '\nהערות: ' + o['הערות מנהל'] : '') + '\n\n' + String(o['פרטי ההזמנה'] || '').slice(0, 1500);
  return s;
}
function kta_setSetting_(name, value) {
  kta_ensureSettingsTab_();
  const sh = kta_ss_().getSheetByName(KTA_CFG.SETTINGS_TAB), v = sh.getRange(1, 1, sh.getLastRow(), 1).getDisplayValues();
  const i = v.findIndex(r => String(r[0]).trim() === name);
  if (i > -1) sh.getRange(i + 1, 2).setValue(value);
  CacheService.getScriptCache().remove('kta_settings');
  kta_loadSettings_();
}

function kta_emailQuota_() {
  const P = PropertiesService.getScriptProperties(), d = Utilities.formatDate(new Date(), 'Asia/Jerusalem', 'yyyyMMdd');
  const v = (P.getProperty('KTA_MAILQ') || '').split(':');
  const n = v[0] === d ? Number(v[1]) : 0;
  if (n >= KTA_CFG.EMAIL_DAILY_CAP || MailApp.getRemainingDailyQuota() < 5) return false;
  P.setProperty('KTA_MAILQ', d + ':' + (n + 1));
  return true;
}

function kta_firstName_(from) { const m = String(from).match(/^"?([^"<@]+?)"?\s*</); return m ? m[1].trim().split(/\s+/)[0] : ''; }

/* ------------------------- סטטוס הזמנה ------------------------- */
function kta_digits_(p) { return String(p || '').replace(/\D/g, '').replace(/^972/, '0'); }
function kta_findOidPhone_(t) {
  const ph = (String(t).replace(/[-\s]/g, '').match(/(?:\+?972|0)5\d{8}/) || [''])[0];
  const rest = String(t).replace(/[-\s]/g, ' ');
  const oid = (rest.match(/\b[A-Za-z]{1,4}-?\d{3,}\b/) || rest.replace(ph, '').match(/\b\d{4,8}\b/) || [''])[0];
  return { oid: oid, phone: kta_digits_(ph) };
}

function kta_findOrder_(oid, phone) {
  const sh = kta_ss_().getSheetByName(KTA_CFG.ORDERS_TAB);
  if (!sh) return null;
  const v = sh.getDataRange().getDisplayValues(), H = v[0].map(h => String(h).trim());
  const col = re => H.findIndex(h => re.test(h));
  const cId = col(/^מס.?\s*הזמנה/), cPh = col(/^טלפון/), cSt = col(/^סטטוס/), cWhen = col(/^מועד/), cType = col(/^סוג/);
  if (cId < 0 || cPh < 0 || cSt < 0) return null;
  const want = String(oid).replace(/[\s-]/g, '').toLowerCase(), p9 = kta_digits_(phone).slice(-9);
  for (let i = v.length - 1; i > 0; i--) {
    if (String(v[i][cId]).replace(/[\s-]/g, '').toLowerCase() !== want) continue;
    if (kta_digits_(v[i][cPh]).slice(-9) !== p9) return null;
    return { id: v[i][cId], status: v[i][cSt], when: cWhen > -1 ? v[i][cWhen] : '', type: cType > -1 ? v[i][cType] : '' };
  }
  return null;
}

function kta_statusText_(r) {
  const M = {
    'ממתין': 'התקבלה וממתינה לאישור טלפוני שלנו. נחזור אליכם בהקדם.',
    'אושר': 'אושרה ✓ אם טרם שילמתם – ההזמנה תיכנס להכנה לאחר התשלום.',
    'שולם חלקית': 'אושרה ✓ התקבלה מקדמה, ההזמנה בהכנה. היתרה תשולם באיסוף.',
    'שולם': 'שולמה ונמצאת בהכנה ✓',
    'נאסף': 'נאספה. בתאבון! 🍲',
    'בוטל': 'בוטלה. לבירור: ' + KTA_CFG.PHONE
  };
  return 'הזמנה ' + r.id + (r.type ? ' (' + r.type + ')' : '') + ': ' + (M[r.status] || r.status || 'בטיפול') + (r.when ? '\nמועד: ' + r.when : '');
}

/* ------------------------- Gemini (רשות) ------------------------- */
function kta_aiKey_() { return String(KTA_CFG.GEMINI_KEY || PropertiesService.getScriptProperties().getProperty('GEMINI_KEY') || '').replace(/\s+/g, ''); }   // AIza… או AQ.… (הפורמט החדש)
let KTA_AI_ERR = '';
// קודם הדגמים המהירים (Lite) – לצ'אט ולפקודות זה מספיק ומהיר בהרבה
const KTA_AI_PREF = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-3.6-flash', 'gemini-3.8-flash', 'gemini-3.7-flash', 'gemini-3.5-flash', 'gemini-2.5-flash-lite', 'gemini-2.5-flash', 'gemini-flash-lite-latest', 'gemini-flash-latest'];
/* בחירת מודל: מההגדרות, או אוטומטית – הדגם הזמין הראשון מרשימת ההעדפה (נשמר ל-6 שעות) */
function kta_aiModel_(key, skip) {
  const set = String(KTA_CFG.AI_MODEL_SET || '').trim();
  if (set && !/אוטומטי|auto/i.test(set) && !skip) return set;
  const c = CacheService.getScriptCache();
  if (!skip && c.get('kta_aimodel')) return c.get('kta_aimodel');
  let names = [];
  try {
    const r = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', { muteHttpExceptions: true, headers: { 'x-goog-api-key': key } });
    const j = JSON.parse(r.getContentText());
    if (j.error) { KTA_AI_ERR = j.error.message || String(r.getResponseCode()); return null; }
    names = (j.models || []).filter(m => (m.supportedGenerationMethods || []).indexOf('generateContent') > -1).map(m => String(m.name).replace(/^models\//, ''));
  } catch (e) { KTA_AI_ERR = String(e); return null; }
  const ok = n => !/tts|image|live|transcrib|embed|robotic|omni|audio|vision|preview|exp/i.test(n) && /flash/i.test(n);
  let m = KTA_AI_PREF.find(x => names.indexOf(x) > -1 && x !== skip) || names.find(n => ok(n) && n !== skip);
  if (!m) { KTA_AI_ERR = 'לא נמצא מודל Flash זמין למפתח הזה'; return null; }
  c.put('kta_aimodel', m, 6 * 3600);
  return m;
}
function kta_gemini_(sys, q, json, maxTok) {
  const key = kta_aiKey_();
  KTA_AI_ERR = '';
  if (!key) { KTA_AI_ERR = 'אין מפתח'; return null; }
  if (!kta_rate_('ai_day', KTA_CFG.AI_DAILY_CAP, 86400)) { KTA_AI_ERR = 'הגעת למכסה היומית של הסוכן'; return null; }
  let model = kta_aiModel_(key);
  for (let attempt = 0; attempt < 2 && model; attempt++) {
    try {
      const cfg = { maxOutputTokens: maxTok || 1024 };
      if (json) cfg.responseMimeType = 'application/json';
      const noThink = CacheService.getScriptCache().get('kta_nothink_' + model);
      if (!noThink) cfg.thinkingConfig = { thinkingLevel: 'low' };   // תשובה מהירה; אם הדגם לא תומך – נשלח שוב בלי
      const r = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent', {
        method: 'post', contentType: 'application/json', muteHttpExceptions: true, headers: { 'x-goog-api-key': key },
        payload: JSON.stringify({ systemInstruction: { parts: [{ text: sys }] }, contents: [{ role: 'user', parts: [{ text: q }] }], generationConfig: cfg })
      });
      const j = JSON.parse(r.getContentText());
      if (j.error && cfg.thinkingConfig && /thinking/i.test(j.error.message || '')) {
        CacheService.getScriptCache().put('kta_nothink_' + model, '1', 21600); attempt--; continue;
      }
      if (j.error) {
        KTA_AI_ERR = model + ': ' + (j.error.message || r.getResponseCode());
        if (r.getResponseCode() === 404 || /not found|not supported|deprecat/i.test(j.error.message || '')) { CacheService.getScriptCache().remove('kta_aimodel'); model = kta_aiModel_(key, model); continue; }
        return null;
      }
      const out = (((j.candidates || [])[0] || {}).content || {}).parts;
      const txt = out ? out.filter(p => !p.thought).map(p => p.text || '').join('').trim() : '';
      if (!txt) KTA_AI_ERR = model + ': תשובה ריקה';
      return txt || null;
    } catch (e) { KTA_AI_ERR = String(e); return null; }
  }
  return null;
}
function kta_aiTest_() {
  const key = kta_aiKey_();
  if (!key) return { ok: true, text: '🔴 אין מפתח Gemini. מלא את השורה "מפתח Gemini (בינה מלאכותית)" בלשונית "הגדרות" (נקלט תוך 5 דקות).' };
  CacheService.getScriptCache().remove('kta_aimodel');
  const model = kta_aiModel_(key);
  if (!model && /script\.external_request|UrlFetchApp/.test(KTA_AI_ERR)) return { ok: true, text: '🔴 חסרה הרשאה לגישה חיצונית (לא בעיה במפתח).\nבעורך Apps Script: בחר kta_authorize ← הפעלה ← אשר הרשאות ← ואז פריסה חדשה (גרסה חדשה).' };
  if (!model) return { ok: true, text: '🔴 המפתח (' + key.slice(0, 4) + '…' + key.slice(-4) + ') לא עובד:\n' + KTA_AI_ERR + (/401|UNAUTHENTICATED|credential/i.test(KTA_AI_ERR) ? '\n💡 ב-AI Studio: מחק את המפתח, צור חדש (Create API key) והדבק שוב.' : '') };
  const t = kta_gemini_('ענה במילה אחת בעברית.', 'מה ההפך מלילה?', false);
  return { ok: true, text: t ? '🟢 Gemini מחובר!\nמודל: ' + (CacheService.getScriptCache().get('kta_aimodel') || model) + '\nתשובת בדיקה: ' + t.slice(0, 60) : '🔴 המודל ' + model + ' לא ענה:\n' + KTA_AI_ERR };
}

function kta_askAI_(q, lang) {
  if (!kta_aiKey_() || !q) return null;
  const sys = [
    'אתה העוזר של ' + KTA_CFG.NAME + ' בטבריה – מעדניית אוכל לשבת ולאירועים. ענה קצר (עד 4 שורות), חם וענייני, ' + (lang === 'he' ? 'בעברית.' : 'in the customer\'s language.'),
    'עובדות בלבד: כתובת ' + KTA_CFG.ADDRESS + '. טלפון/וואטסאפ ' + KTA_CFG.PHONE + '. הזמנה לשבת: ' + KTA_CFG.SHABBAT_URL + '. אירועים ואזכרות: ' + KTA_CFG.EVENT_URL + '.',
    'מחירי שבת: ' + KTA_CFG.SHABBAT_PRICES + ' מחירי אירועים: ' + KTA_CFG.EVENT_PRICES,
    'ספקים: ' + KTA_CFG.SUPPLIERS + '. הזמנה בתוקף רק לאחר אישור טלפוני ותשלום.',
    KTA_CFG.HOURS ? 'שעות: ' + KTA_CFG.HOURS : 'שעות פתיחה לא ידועות לך – הפנה לטלפון.',
    KTA_CFG.DELIVERY ? 'משלוחים: ' + KTA_CFG.DELIVERY : 'מדיניות משלוחים לא ידועה לך – הפנה לטלפון.',
    'אסור בשום אופן לכתוב את המילה "כשר" או לטעון שהעסק כשר. בשאלת כשרות – ציין רק את הספקים.',
    'אל תמציא מחירים, מנות, שעות או מבצעים. מה שלא ידוע – הפנה לטלפון. אל תבטיח זמינות.'
  ].join('\n');
  const txt = kta_gemini_(sys, q, false);
  if (!txt || /כשר|kosher|кошер/i.test(txt)) return null;
  return txt.slice(0, 900);
}

/* ------------------------- עזר ------------------------- */
function kta_json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function kta_rate_(k, max, ttl) {
  const c = CacheService.getScriptCache(), key = 'kta_r_' + k + '_' + Math.floor(Date.now() / 1000 / (ttl || 60));
  const n = Number(c.get(key) || 0); if (n >= max) return false;
  c.put(key, String(n + 1), ttl || 60); return true;
}
/* יומן: כל פונה מקבל צבע קבוע לפי המזהה שלו (דפדפן / כתובת מייל); למנהל צבע משלו מההגדרות */
let KTA_WHO = '';   // מזהה הפונה בבקשה הנוכחית
const KTA_PALETTE = ['#E3F2FD', '#E8F5E9', '#FCE4EC', '#F3E5F5', '#E0F7FA', '#FFF3E0', '#F1F8E9', '#EDE7F6', '#E0F2F1', '#FBE9E7', '#E8EAF6', '#F9FBE7', '#FFEBEE', '#E1F5FE', '#FFFDE7', '#EFEBE9'];
function kta_colorOf_(id) {
  if (id === 'מנהל') return KTA_CFG.OWNER_COLOR || '#FFD54F';
  let h = 0; for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return KTA_PALETTE[h % KTA_PALETTE.length];
}
function kta_logRow_(ch, who, intent, q, ans) {
  try {
    const ss = kta_ss_(), id = KTA_WHO || (who ? 'מייל:' + who : 'לא מזוהה');
    let sh = ss.getSheetByName(KTA_CFG.LOG_TAB);
    if (!sh) { sh = ss.insertSheet(KTA_CFG.LOG_TAB); sh.setRightToLeft(true); }
    kta_logHeader_(sh);
    sh.appendRow([new Date(), ch, id, who, intent, String(q).slice(0, 300), String(ans).slice(0, 300)]);
    const row = sh.getLastRow(), first = KTA_SEEN_(id);
    sh.getRange(row, 1, 1, 7).setBackground(kta_colorOf_(id));
    if (id === 'מנהל') sh.getRange(row, 3).setFontWeight('bold');
    if (first) sh.getRange(row, 3).setNote('פנייה ראשונה');
  } catch (e) { }
}
/* שורת כותרות ביומן – משלים/מתקן תמיד (גם אם נמחקה) */
const KTA_LOG_COLS = ['זמן', 'ערוץ', 'מזהה', 'מי', 'כוונה', 'שאלה', 'תשובה'];
function kta_logHeader_(sh) {
  const h = sh.getLastRow() ? sh.getRange(1, 1, 1, 7).getDisplayValues()[0] : [];
  if (h.join('|') === KTA_LOG_COLS.join('|')) return;
  if (h[0] === 'זמן' && h[2] === 'מי') sh.insertColumnAfter(2);                 // יומן ישן (6 עמודות) – מוסיף עמודת מזהה
  else if (h[0] && h[0] !== 'זמן' && h[0] !== '' && !/^[א-ת]/.test(h[0])) sh.insertRowBefore(1);   // השורה הראשונה היא נתונים – מוסיף שורת כותרות מעליה
  sh.getRange(1, 1, 1, 7).setValues([KTA_LOG_COLS]).setFontWeight('bold').setBackground('#075E54').setFontColor('#ffffff');
  sh.setFrozenRows(1);
  sh.setColumnWidth(1, 130); sh.setColumnWidth(3, 120); sh.setColumnWidth(6, 260); sh.setColumnWidth(7, 380);
}
function kta_fixLog() { kta_logHeader_(kta_ss_().getSheetByName(KTA_CFG.LOG_TAB)); }   // להרצה ידנית מהעורך, אם צריך

function KTA_SEEN_(id) {   // true = פונה חדש
  const P = PropertiesService.getScriptProperties(), k = 'kta_seen';
  const v = (P.getProperty(k) || '').split('|');
  if (v.indexOf(id) > -1) return false;
  v.push(id); P.setProperty(k, v.slice(-300).join('|'));
  return true;
}

/* בדיקה מהירה מהעורך: בחרו kta_testAgent ← הפעלה ← יומן ביצוע */
function kta_testAgent() {
  kta_loadSettings_();
  ['שלחו לי תפריט למייל', 'אפשר קישור להזמנה לשבת?', 'זה כשר?', 'כמה עולה אזכרה ל-80 איש', 'מה הכתובת', 'מה הסטטוס של ההזמנה W123456 0521234567']
    .forEach(q => Logger.log(q + '\n→ ' + JSON.stringify(kta_askWeb_(q, 'he', ''))));
}

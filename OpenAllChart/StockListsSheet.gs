/**
 * Stock lists for OpenAllChartInk.html
 *
 * Paste this into a Google Sheet's Apps Script editor
 * (Extensions > Apps Script), then Deploy > New deployment > Web app,
 * Execute as: Me, Who has access: Anyone.
 *
 * Keep the web app URL private: anyone who has it can read and change the lists.
 *
 * The lists are kept in a sheet tab named "Lists" with the columns
 *   Symbol | Stage | Added | Stage since | Market cap (Cr) | Market cap date
 * You can view or edit it by hand too. Market caps are saved only for stocks in
 * the lists (by the fundamentals page and by "Update market caps").
 *
 * US stocks (OpenAllChartUS.html) go in their own tab, "US Lists", with the columns
 *   Symbol | Stage | Added | Stage since | Market cap ($B)
 * The market cap there is a GOOGLEFINANCE formula, so Google keeps it up to date.
 * The US page also asks for the market caps of a whole 52-week-highs list (action=mcaps).
 * Those come from GOOGLEFINANCE formulas kept in a third tab, "US Market caps", which
 * works as a cache: a symbol not asked for in 60 days is removed from it.
 * The US page sends market=us with every call; without it you get the India lists.
 *
 * After changing this code: Deploy > Manage deployments > edit (pencil) >
 * Version: New version > Deploy. The web app URL stays the same.
 */

var SHEET_NAME = 'Lists';
var US_SHEET_NAME = 'US Lists';
var US_HEADERS = ['Symbol', 'Stage', 'Added', 'Stage since', 'Market cap ($B)'];
var US_MCAP_FORMULA = '=IFERROR(GOOGLEFINANCE(RC1,"marketcap")/1E9,"")';
var STAGES = ['initial', 'consolidation', 'ready'];
var TIME_ZONE = 'Asia/Kolkata';
var HEADERS = ['Symbol', 'Stage', 'Added', 'Stage since', 'Market cap (Cr)', 'Market cap date'];
var COLS = HEADERS.length;

function doGet(e) {
  var p = (e && e.parameter) || {};
  var out;
  try {
    if (p.market === 'us') return json_(doUs_(p));
    switch (p.action) {
      case 'list':
        out = { ok: true, items: readAll_() };
        break;
      case 'add':      // add a stock, or move it if it is already in a list (optionally with its market cap)
        out = withLock_(function () { return upsert_(p.symbol, p.stage, p.mcap, p.mcapAt); });
        break;
      case 'remove':
        out = withLock_(function () { return remove_(p.symbol); });
        break;
      case 'setmcaps': // market caps for several stocks: data = [[symbol, crore, ISO time], ...]
        out = withLock_(function () { return setMcaps_(JSON.parse(p.data || '[]')); });
        break;
      default:
        out = { ok: false, error: 'Unknown action' };
    }
  } catch (err) {
    out = { ok: false, error: String(err && err.message || err) };
  }
  return json_(out);
}

function json_(out) {
  return ContentService.createTextOutput(JSON.stringify(out))
    .setMimeType(ContentService.MimeType.JSON);
}

// ---- US lists ----
// Every US answer carries market: 'us', so the US page can tell it is talking to this version
function doUs_(p) {
  var r = doUsAction_(p);
  r.market = 'us';
  return r;
}

function doUsAction_(p) {
  try {
    switch (p.action) {
      case 'list':
        return { ok: true, items: usReadAll_() };
      case 'add':
        return withLock_(function () { return usUpsert_(p.symbol, p.stage); });
      case 'remove':
        return withLock_(function () { return usRemove_(p.symbol); });
      case 'mcaps':   // symbols = comma-separated list; answers { mcaps: { SYM: billions or null } }
        return withLock_(function () { return usMcaps_(String(p.symbols || '').split(',')); });
      default:
        return { ok: false, error: 'Unknown action' };
    }
  } catch (err) {
    return { ok: false, error: String(err && err.message || err) };
  }
}

function usSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(US_SHEET_NAME);
  if (!sh) {
    sh = ss.insertSheet(US_SHEET_NAME);
    sh.setFrozenRows(1);
    sh.getRange('A:D').setNumberFormat('@'); // plain text
    sh.getRange('E:E').setNumberFormat('0.00');
    sh.getRange(1, 1, 1, US_HEADERS.length).setValues([US_HEADERS]).setFontWeight('bold');
  }
  return sh;
}

function usReadAll_() {
  var sh = usSheet_();
  var n = sh.getLastRow() - 1;
  if (n < 1) return [];
  return sh.getRange(2, 1, n, US_HEADERS.length).getValues()
    .filter(function (r) { return r[0]; })
    .map(function (r) {
      var b = Number(r[4]);
      return { symbol: String(r[0]), stage: String(r[1]), added: String(r[2]), stageSince: String(r[3]),
               mcapB: (r[4] === '' || !isFinite(b) || b <= 0) ? null : Math.round(b * 1000) / 1000 };
    });
}

function usUpsert_(symbol, stage) {
  symbol = cleanSymbol_(symbol);
  stage = String(stage || '').toLowerCase();
  if (STAGES.indexOf(stage) < 0) throw new Error('Invalid stage: ' + stage);
  var sh = usSheet_();
  var row = findRow_(sh, symbol);
  var t = now_();
  if (row < 0) {
    sh.appendRow([symbol, stage, t, t]);
    sh.getRange(sh.getLastRow(), 5).setFormulaR1C1(US_MCAP_FORMULA);
    return { ok: true, result: 'added', symbol: symbol, stage: stage };
  }
  if (!sh.getRange(row, 5).getFormula()) sh.getRange(row, 5).setFormulaR1C1(US_MCAP_FORMULA);
  var old = sh.getRange(row, 2).getDisplayValue();
  if (old === stage) return { ok: true, result: 'unchanged', symbol: symbol, stage: stage };
  sh.getRange(row, 2).setValue(stage);
  sh.getRange(row, 4).setValue(t);
  return { ok: true, result: 'moved', symbol: symbol, stage: stage, from: old };
}

function usRemove_(symbol) {
  symbol = cleanSymbol_(symbol);
  var sh = usSheet_();
  var row = findRow_(sh, symbol);
  if (row < 0) return { ok: true, result: 'not-found', symbol: symbol };
  sh.deleteRow(row);
  return { ok: true, result: 'removed', symbol: symbol };
}

function sheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) {
    sh = ss.insertSheet(SHEET_NAME);
    sh.setFrozenRows(1);
    sh.getRange('A:F').setNumberFormat('@'); // keep everything as plain text
  }
  // Add the market cap headings to sheets made by the older version
  var head = sh.getRange(1, 1, 1, COLS).getDisplayValues()[0];
  if (head.join('|') !== HEADERS.join('|')) {
    sh.getRange(1, 1, 1, COLS).setValues([HEADERS]).setFontWeight('bold');
    sh.getRange('E:F').setNumberFormat('@');
  }
  return sh;
}

function readAll_() {
  var sh = sheet_();
  var n = sh.getLastRow() - 1;
  if (n < 1) return [];
  return sh.getRange(2, 1, n, COLS).getDisplayValues()
    .filter(function (r) { return r[0]; })
    .map(function (r) {
      return { symbol: r[0], stage: r[1], added: r[2], stageSince: r[3],
               mcap: r[4] === '' ? null : Number(r[4]), mcapDate: r[5] || null };
    });
}

function cleanSymbol_(s) {
  s = String(s || '').trim().toUpperCase();
  if (!/^[A-Z0-9&._-]{1,30}$/.test(s)) throw new Error('Invalid symbol: ' + s);
  return s;
}

function now_() {
  return Utilities.formatDate(new Date(), TIME_ZONE, 'yyyy-MM-dd HH:mm');
}

// A market cap value and its time as they are stored, or null if not usable
function cleanMcap_(mcap, at) {
  var v = Number(mcap);
  if (mcap === undefined || mcap === null || mcap === '' || !isFinite(v) || v <= 0) return null;
  var d = at ? new Date(at) : new Date();
  if (isNaN(d.getTime())) d = new Date();
  return [String(Math.round(v * 100) / 100), Utilities.formatDate(d, TIME_ZONE, 'yyyy-MM-dd HH:mm')];
}

function findRow_(sh, symbol) {
  var n = sh.getLastRow() - 1;
  if (n < 1) return -1;
  var syms = sh.getRange(2, 1, n, 1).getDisplayValues();
  for (var i = 0; i < syms.length; i++) {
    if (String(syms[i][0]).toUpperCase() === symbol) return i + 2;
  }
  return -1;
}

function upsert_(symbol, stage, mcap, mcapAt) {
  symbol = cleanSymbol_(symbol);
  stage = String(stage || '').toLowerCase();
  if (STAGES.indexOf(stage) < 0) throw new Error('Invalid stage: ' + stage);
  var sh = sheet_();
  var row = findRow_(sh, symbol);
  var t = now_();
  var m = cleanMcap_(mcap, mcapAt);
  if (row < 0) {
    sh.appendRow([symbol, stage, t, t, m ? m[0] : '', m ? m[1] : '']);
    return { ok: true, result: 'added', symbol: symbol, stage: stage };
  }
  if (m) sh.getRange(row, 5, 1, 2).setValues([m]);
  var old = sh.getRange(row, 2).getDisplayValue();
  if (old === stage) return { ok: true, result: 'unchanged', symbol: symbol, stage: stage };
  sh.getRange(row, 2).setValue(stage);
  sh.getRange(row, 4).setValue(t);
  return { ok: true, result: 'moved', symbol: symbol, stage: stage, from: old };
}

function remove_(symbol) {
  symbol = cleanSymbol_(symbol);
  var sh = sheet_();
  var row = findRow_(sh, symbol);
  if (row < 0) return { ok: true, result: 'not-found', symbol: symbol };
  sh.deleteRow(row);
  return { ok: true, result: 'removed', symbol: symbol };
}

// Saves market caps only for stocks that are in the lists; others are ignored
function setMcaps_(rows) {
  if (!Array.isArray(rows)) throw new Error('Invalid market cap data');
  var sh = sheet_();
  var saved = [], skipped = [];
  rows.forEach(function (r) {
    var symbol;
    try { symbol = cleanSymbol_(r[0]); } catch (e) { return; }
    var m = cleanMcap_(r[1], r[2]);
    var row = m ? findRow_(sh, symbol) : -1;
    if (row < 0) { skipped.push(symbol); return; }
    sh.getRange(row, 5, 1, 2).setValues([m]);
    saved.push(symbol);
  });
  return { ok: true, saved: saved, skipped: skipped };
}

function withLock_(fn) {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try { return fn(); } finally { lock.releaseLock(); }
}

// ---- Market caps for any list of US symbols (the 52-week-highs table) ----
var US_MCAP_SHEET = 'US Market caps';
var US_MCAP_HEADERS = ['Symbol', 'Market cap ($B)', 'Last asked'];
var US_MCAP_KEEP_DAYS = 60;

function usMcapSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(US_MCAP_SHEET);
  if (!sh) {
    sh = ss.insertSheet(US_MCAP_SHEET);
    sh.setFrozenRows(1);
    sh.getRange('A:A').setNumberFormat('@');
    sh.getRange('C:C').setNumberFormat('@');
    sh.getRange(1, 1, 1, 3).setValues([US_MCAP_HEADERS]).setFontWeight('bold');
  }
  return sh;
}

function usMcaps_(symbols) {
  var syms = [];
  symbols.forEach(function (x) {
    try { var c = cleanSymbol_(x); if (syms.indexOf(c) < 0) syms.push(c); } catch (e) {}
  });
  if (syms.length > 400) throw new Error('Too many symbols (at most 400)');
  var sh = usMcapSheet_();
  var today = Utilities.formatDate(new Date(), TIME_ZONE, 'yyyy-MM-dd');

  // Remove symbols nobody asked for in a while, so the tab stays small
  var n = sh.getLastRow() - 1;
  if (n > 0) {
    var cutoff = Utilities.formatDate(new Date(Date.now() - US_MCAP_KEEP_DAYS * 86400000), TIME_ZONE, 'yyyy-MM-dd');
    var asked = sh.getRange(2, 3, n, 1).getDisplayValues();
    for (var i = asked.length - 1; i >= 0; i--) if (asked[i][0] && asked[i][0] < cutoff) sh.deleteRow(i + 2);
  }

  // Find or add a row (with its formula) for each symbol
  n = sh.getLastRow() - 1;
  var col = n > 0 ? sh.getRange(2, 1, n, 1).getDisplayValues().map(function (r) { return r[0]; }) : [];
  var rowOf = {};
  col.forEach(function (s, i) { rowOf[s] = i + 2; });
  var added = syms.filter(function (s) { return !rowOf[s]; });
  if (added.length) {
    var first = sh.getLastRow() + 1;
    sh.getRange(first, 1, added.length, 1).setValues(added.map(function (s) { return [s]; }));
    sh.getRange(first, 2, added.length, 1).setFormulaR1C1(US_MCAP_FORMULA);
    added.forEach(function (s, i) { rowOf[s] = first + i; });
  }
  syms.forEach(function (s) { sh.getRange(rowOf[s], 3).setValue(today); });
  SpreadsheetApp.flush();

  // New formulas take a moment: wait (up to ~20 s) until Google has filled them in
  var last = sh.getLastRow();
  var vals = [];
  for (var t = 0; t < 14; t++) {
    vals = sh.getRange(1, 2, last, 1).getValues();
    var pending = syms.some(function (s) { var v = vals[rowOf[s] - 1][0]; return typeof v === 'string' && v !== ''; });
    if (!pending) break;
    Utilities.sleep(1500);
  }
  var out = {};
  syms.forEach(function (s) {
    var v = vals[rowOf[s] - 1][0];
    out[s] = (typeof v === 'number' && isFinite(v) && v > 0) ? Math.round(v * 1000) / 1000 : null;
  });
  return { ok: true, mcaps: out };
}

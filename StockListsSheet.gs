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
 *   Symbol | Stage | Added | Stage since
 * You can view or edit it by hand too.
 *
 * Business Standard IDs you add by hand (for stocks missing from
 * bs_company_ids.json) are kept in a tab named "BS IDs".
 *
 * After changing this code: Deploy > Manage deployments > edit (pencil) >
 * Version: New version > Deploy. The web app URL stays the same.
 */

var SHEET_NAME = 'Lists';
var STAGES = ['initial', 'consolidation', 'ready'];
var TIME_ZONE = 'Asia/Kolkata';

function doGet(e) {
  var p = (e && e.parameter) || {};
  var out;
  try {
    switch (p.action) {
      case 'list':
        out = { ok: true, items: readAll_() };
        break;
      case 'add':      // add a stock, or move it if it is already in a list
        out = withLock_(function () { return upsert_(p.symbol, p.stage); });
        break;
      case 'remove':
        out = withLock_(function () { return remove_(p.symbol); });
        break;
      case 'getid':          // a Business Standard ID added by hand
        out = { ok: true, symbol: cleanSymbol_(p.symbol), id: getManualId_(p.symbol) };
        break;
      case 'setid':
        out = withLock_(function () { return setManualId_(p.symbol, p.id); });
        break;
      default:
        out = { ok: false, error: 'Unknown action' };
    }
  } catch (err) {
    out = { ok: false, error: String(err && err.message || err) };
  }
  return ContentService.createTextOutput(JSON.stringify(out))
    .setMimeType(ContentService.MimeType.JSON);
}

function sheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) {
    sh = ss.insertSheet(SHEET_NAME);
    sh.getRange(1, 1, 1, 4).setValues([['Symbol', 'Stage', 'Added', 'Stage since']]).setFontWeight('bold');
    sh.setFrozenRows(1);
    sh.getRange('A:D').setNumberFormat('@'); // keep everything as plain text
  }
  return sh;
}

function readAll_() {
  var sh = sheet_();
  var n = sh.getLastRow() - 1;
  if (n < 1) return [];
  return sh.getRange(2, 1, n, 4).getDisplayValues()
    .filter(function (r) { return r[0]; })
    .map(function (r) { return { symbol: r[0], stage: r[1], added: r[2], stageSince: r[3] }; });
}

function cleanSymbol_(s) {
  s = String(s || '').trim().toUpperCase();
  if (!/^[A-Z0-9&._-]{1,30}$/.test(s)) throw new Error('Invalid symbol: ' + s);
  return s;
}

function now_() {
  return Utilities.formatDate(new Date(), TIME_ZONE, 'yyyy-MM-dd HH:mm');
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

function upsert_(symbol, stage) {
  symbol = cleanSymbol_(symbol);
  stage = String(stage || '').toLowerCase();
  if (STAGES.indexOf(stage) < 0) throw new Error('Invalid stage: ' + stage);
  var sh = sheet_();
  var row = findRow_(sh, symbol);
  var t = now_();
  if (row < 0) {
    sh.appendRow([symbol, stage, t, t]);
    return { ok: true, result: 'added', symbol: symbol, stage: stage };
  }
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

function withLock_(fn) {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try { return fn(); } finally { lock.releaseLock(); }
}


// ---- Business Standard IDs added by hand (for fundamentals) ----

var IDS_SHEET = 'BS IDs';

function cleanId_(id) {
  id = String(id || '').trim();
  if (!/^[0-9]{1,9}$/.test(id)) throw new Error('Invalid Business Standard ID: ' + id);
  return id;
}

function idsSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(IDS_SHEET);
  if (!sh) {
    sh = ss.insertSheet(IDS_SHEET);
    sh.getRange(1, 1, 1, 3).setValues([['Symbol', 'BS ID', 'Added']]).setFontWeight('bold');
    sh.setFrozenRows(1);
    sh.getRange('A:C').setNumberFormat('@');
  }
  return sh;
}

function getManualId_(symbol) {
  symbol = cleanSymbol_(symbol);
  var sh = idsSheet_();
  var n = sh.getLastRow() - 1;
  if (n < 1) return null;
  var rows = sh.getRange(2, 1, n, 2).getDisplayValues();
  for (var i = 0; i < rows.length; i++) if (String(rows[i][0]).toUpperCase() === symbol) return rows[i][1];
  return null;
}

function setManualId_(symbol, id) {
  symbol = cleanSymbol_(symbol);
  id = cleanId_(id);
  var sh = idsSheet_();
  var n = sh.getLastRow() - 1;
  var rows = n > 0 ? sh.getRange(2, 1, n, 1).getDisplayValues() : [];
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i][0]).toUpperCase() === symbol) {
      sh.getRange(i + 2, 2, 1, 2).setValues([[id, now_()]]);
      return { ok: true, symbol: symbol, id: id };
    }
  }
  sh.appendRow([symbol, id, now_()]);
  return { ok: true, symbol: symbol, id: id };
}

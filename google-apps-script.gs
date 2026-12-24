// Sheet > Extensions > Apps Script.
// Project Settings > Script properties: add SHEET_SECRET (same as the site)
// and SITE_URL (like https://your-site.com).
const SHEET_NAME = 'Students';
const HEADERS = ['Updated At', 'Student Name', 'Email', 'Status', 'Video Link', 'Phone', 'Mailed Status'];

function getSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_NAME) || ss.insertSheet(SHEET_NAME);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function json_(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
}

// Stops typed text from running as a formula
function clean_(value) {
  const text = String(value || '').trim();
  return /^[=+\-@]/.test(text) ? "'" + text : text;
}

function upsert_(action, rows) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const sheet = getSheet_();
    const emails = sheet.getDataRange().getValues().map(function (r) { return String(r[2]).toLowerCase(); });
    rows.forEach(function (s) {
      const email = clean_(s.email).toLowerCase();
      const index = emails.indexOf(email);
      if (index > 0 && action === 'signin') return;
      const values = [new Date(), clean_(s.name), email, clean_(s.status), clean_(s.videoLink), clean_(s.phone)];
      if (index > 0) {
        sheet.getRange(index + 1, 1, 1, values.length).setValues([values]);
      } else {
        sheet.appendRow(values);
        emails.push(email);
      }
    });
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }
}

function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents);
    const secret = PropertiesService.getScriptProperties().getProperty('SHEET_SECRET');
    if (!secret || body.secret !== secret) return json_({ ok: false, error: 'Unauthorized' });
    upsert_(body.action, body.rows);
    return json_({ ok: true });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  }
}

// Pulls every student from the website, so missed updates get filled in
function refreshFromSite() {
  const props = PropertiesService.getScriptProperties();
  const url = props.getProperty('SITE_URL').replace(/\/+$/, '') + '/api/sheet';
  const response = UrlFetchApp.fetch(url, {
    headers: { Authorization: 'Bearer ' + props.getProperty('SHEET_SECRET') },
  });
  upsert_('sync', JSON.parse(response.getContentText()).rows);
}

function turnOnAutoRefresh() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'refreshFromSite') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('refreshFromSite').timeBased().everyMinutes(5).create();
}

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Student Mailer')
    .addItem('Send emails to students', 'sendStudentEmails')
    .addItem('Refresh from website', 'refreshFromSite')
    .addItem('Turn on auto refresh', 'turnOnAutoRefresh')
    .addToUi();
}

// One email per student. Skips anyone already mailed for their current status.
function sendStudentEmails() {
  const ui = SpreadsheetApp.getUi();
  const sheet = getSheet_();
  const rows = sheet.getDataRange().getValues();
  const pending = [];
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (r[2] && r[3] && r[3] !== r[6]) pending.push({ row: i + 1, name: r[1] || 'Student', email: r[2], status: r[3] });
  }
  if (!pending.length) return ui.alert('No students need an email.');
  const count = Math.min(pending.length, MailApp.getRemainingDailyQuota());
  if (ui.alert('Send ' + count + ' of ' + pending.length + ' pending emails?', ui.ButtonSet.YES_NO) !== ui.Button.YES) return;
  let sent = 0;
  const failed = [];
  pending.slice(0, count).forEach(function (s) {
    try {
      const status = String(s.status).replace(/_/g, ' ').toLowerCase();
      MailApp.sendEmail(s.email, 'Your contest status: ' + status,
        'Hi ' + s.name + ',\n\nYour current status is: ' + status + '.\n\nThank you.');
      sheet.getRange(s.row, 7).setValue(s.status);
      sent++;
    } catch (err) {
      failed.push(s.email);
    }
  });
  ui.alert('Sent: ' + sent + (failed.length ? '\nFailed: ' + failed.join(', ') : ''));
}

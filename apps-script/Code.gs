/**
 * Create the Cut 2027 - sign-up form backend.
 * Bound to a Google Sheet; the website POSTs each submission here.
 * Instructor submissions are official nominations ("Instructor Nominations" tab);
 * student submissions are interest only and need follow-up ("Student Interest" tab).
 * Setup steps: see apps-script/README.md.
 */
var NOTIFY_EMAIL = 'admin@harrisclips.com';   // gets an email per submission. Blank = off.
var SEND_CONFIRMATION = true;                  // emails the submitter a short confirmation

var EVENT_LINE = 'Create the Cut 2027 (Sunday, March 14, 2027, Don Umerley Civic Center, Rocky River)';
var SIGNATURE = 'The Great Clips franchisees of Cleveland-Akron-Canton';
var SENDER_NAME = 'Create the Cut - Great Clips Franchisees of Cleveland-Akron-Canton';

var TABS = {
  instructor: {
    name: 'Instructor Nominations',
    fields: ['first_name', 'last_name', 'email', 'phone', 'school', 'program_type',
      'student1_first', 'student1_last', 'student1_email', 'student1_graduation', 'student1_adult',
      'student2_first', 'student2_last', 'student2_email', 'student2_graduation', 'student2_adult',
      'city', 'heard_about', 'notes', 'consent', 'submitted_from']
  },
  student: {
    name: 'Student Interest',
    fields: ['first_name', 'last_name', 'email', 'phone', 'school', 'program_type',
      'expected_graduation', 'adult_on_event_day', 'instructor_name', 'instructor_contact',
      'city', 'heard_about', 'notes', 'consent', 'submitted_from']
  }
};

function doPost(e) {
  var p = (e && e.parameter) || {};
  if (p.website) return ok_();                       // honeypot hit: silently drop
  if (!p.email || !p.first_name) return ok_();
  var role = p.role === 'instructor' ? 'instructor' : 'student';
  var tab = TABS[role];

  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var sh = sheet_(role);
    sh.appendRow([new Date()].concat(tab.fields.map(function (f) { return String(p[f] || '').slice(0, 2000); })));
  } finally {
    lock.releaseLock();
  }

  var name = (p.first_name + ' ' + (p.last_name || '')).trim();
  var students = nominees_(p);
  if (NOTIFY_EMAIL) {
    var subject = role === 'instructor'
      ? 'Create the Cut NOMINATION: ' + (p.school || name) + ' (' + students.length + ' student' + (students.length === 1 ? '' : 's') + ')'
      : 'Create the Cut student interest: ' + name;
    MailApp.sendEmail(NOTIFY_EMAIL, subject,
      tab.fields.map(function (f) { return f + ': ' + (p[f] || ''); }).join('\n'));
  }
  if (SEND_CONFIRMATION) {
    var body = role === 'instructor'
      ? 'Hi ' + p.first_name + ',\n\nThank you for nominating ' + joinNames_(students) + ' for ' + EVENT_LINE + '. ' +
        'Your nomination has been received, and a Great Clips representative will reach out to confirm your ' +
        (students.length > 1 ? 'nominations' : 'nomination') + '. ' +
        'We will also share the start time and event-day details once the schedule is final.\n\n' + SIGNATURE
      : 'Hi ' + p.first_name + ',\n\nThanks for your interest in ' + EVENT_LINE + '! ' +
        'Please note: this interest form is not an entry. All competitors must be nominated by their cosmetology school instructor, ' +
        'so be sure to let your instructor know you want to compete.\n\n' + SIGNATURE;
    MailApp.sendEmail({
      to: p.email,
      name: SENDER_NAME,
      subject: role === 'instructor' ? 'Create the Cut 2027 nomination received' : 'Thanks for your interest in Create the Cut 2027',
      body: body
    });
  }
  return ok_();
}

function doGet() { return ok_(); }

function nominees_(p) {
  return [1, 2].map(function (n) { return ((p['student' + n + '_first'] || '') + ' ' + (p['student' + n + '_last'] || '')).trim(); })
    .filter(function (s) { return s; });
}

function joinNames_(a) {
  if (!a.length) return 'your students';
  return a.length === 1 ? a[0] : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
}

function sheet_(role) {
  var tab = TABS[role];
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(tab.name);
  if (!sh) {
    sh = ss.insertSheet(tab.name);
    sh.appendRow(['timestamp'].concat(tab.fields));
    sh.setFrozenRows(1);
    copyOld_(ss, sh, role, tab.fields);
  }
  return sh;
}

// One-time: copy rows from the original single "Sign-ups" tab into the new tab for this role.
// The old tab is left untouched.
function copyOld_(ss, sh, role, fields) {
  var old = ss.getSheetByName('Sign-ups');
  if (!old || old.getLastRow() < 2) return;
  var data = old.getDataRange().getValues();
  var head = data[0];
  var rows = data.slice(1).filter(function (r) { return String(r[head.indexOf('role')]) === role; })
    .map(function (r) {
      return [r[0]].concat(fields.map(function (f) { var i = head.indexOf(f); return i > -1 ? r[i] : ''; }));
    });
  if (rows.length) sh.getRange(2, 1, rows.length, rows[0].length).setValues(rows);
}

function ok_() {
  return ContentService.createTextOutput(JSON.stringify({ ok: true })).setMimeType(ContentService.MimeType.JSON);
}

function setup() { sheet_('instructor'); sheet_('student'); }

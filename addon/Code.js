/**
 * Grade Pusher — Google Workspace Add-on for Sheets.
 *
 * A guided wizard that walks teachers through pushing a column of grades
 * from the active spreadsheet to a Google Classroom assignment.
 *
 * Entry point: onHomepage (configured in appsscript.json).
 * Flow: Welcome → Course → Assignment → Data → Review → Result.
 *
 * State is persisted per user via PropertiesService so the wizard resumes
 * where they left off if they close and reopen the sidebar.
 */

// =============================================================================
//  Entry points
// =============================================================================

function onHomepage(e) {
  const st = getState_();
  // Pick up where the user left off.
  if (!st.step || st.step === 'welcome')    return buildWelcomeCard_();
  if (st.step === 'course')                 return buildCourseCard_();
  if (st.step === 'assignment')             return buildAssignmentCard_();
  if (st.step === 'data')                   return buildDataCard_();
  if (st.step === 'review')                 return buildReviewCard_();
  if (st.step === 'result')                 return buildResultCard_();
  return buildWelcomeCard_();
}

function universalResetAction(e) {
  resetState_();
  return CardService.newActionResponseBuilder()
    .setNavigation(CardService.newNavigation().popToRoot().updateCard(buildWelcomeCard_()))
    .setNotification(CardService.newNotification().setText('Starting over.'))
    .build();
}

// =============================================================================
//  State management
// =============================================================================

const STATE_KEY = 'wizard_state_v1';

function getState_() {
  const raw = PropertiesService.getUserProperties().getProperty(STATE_KEY);
  return raw ? JSON.parse(raw) : { step: 'welcome' };
}

function updateState_(patch) {
  const s = getState_();
  Object.assign(s, patch);
  PropertiesService.getUserProperties().setProperty(STATE_KEY, JSON.stringify(s));
  return s;
}

function resetState_() {
  PropertiesService.getUserProperties().deleteProperty(STATE_KEY);
}

// =============================================================================
//  Card: Welcome
// =============================================================================

function buildWelcomeCard_() {
  updateState_({ step: 'welcome' });

  const header = CardService.newCardHeader()
    .setTitle('Grade Pusher')
    .setSubtitle('Push grades to Google Classroom');

  const intro = CardService.newCardSection()
    .addWidget(CardService.newTextParagraph().setText(
      'This add-on guides you through pushing a column of grades from this ' +
      'spreadsheet to a Google Classroom assignment.'))
    .addWidget(CardService.newTextParagraph().setText(
      '<b>Before you start:</b><br>' +
      '• Open the Google Sheet with your grades<br>' +
      '• Have your Classroom course URL ready<br>' +
      '• Decide if grades should be draft (only you see) or published (students see)'));

  const action = CardService.newCardSection()
    .addWidget(CardService.newTextButton()
      .setText('Get started')
      .setTextButtonStyle(CardService.TextButtonStyle.FILLED)
      .setOnClickAction(CardService.newAction().setFunctionName('goToCourse_')));

  return CardService.newCardBuilder()
    .setHeader(header)
    .addSection(intro)
    .addSection(action)
    .build();
}

function goToCourse_(e) {
  updateState_({ step: 'course' });
  return navPush_(buildCourseCard_());
}

// =============================================================================
//  Card: Course (Step 1 of 4)
// =============================================================================

function buildCourseCard_() {
  const st = getState_();

  const body = CardService.newCardSection()
    .setHeader('Step 1 of 4')
    .addWidget(CardService.newTextParagraph().setText(
      '<b>Connect your course</b><br>' +
      'Paste the URL of your Google Classroom course. We\'ll decode the ID automatically.'))
    .addWidget(CardService.newTextInput()
      .setFieldName('courseUrl')
      .setTitle('Classroom course URL or ID')
      .setHint('classroom.google.com/c/XXXXXXXXX')
      .setValue(st.courseUrl || ''));

  if (st.courseIdDecoded) {
    body.addWidget(CardService.newTextParagraph().setText(
      '<font color="#1e8e3e">✓ Decoded course ID: <b>' + escapeHtml_(st.courseIdDecoded) + '</b></font>'));
  }
  if (st.courseError) {
    body.addWidget(CardService.newTextParagraph().setText(
      '<font color="#c5221f">' + escapeHtml_(st.courseError) + '</font>'));
  }

  const actions = CardService.newCardSection()
    .addWidget(CardService.newButtonSet()
      .addButton(CardService.newTextButton()
        .setText('Back')
        .setOnClickAction(CardService.newAction().setFunctionName('goToWelcome_')))
      .addButton(CardService.newTextButton()
        .setText('Next')
        .setTextButtonStyle(CardService.TextButtonStyle.FILLED)
        .setOnClickAction(CardService.newAction().setFunctionName('submitCourse_'))));

  return CardService.newCardBuilder()
    .setHeader(headerWithProgress_(1))
    .addSection(body)
    .addSection(actions)
    .build();
}

function submitCourse_(e) {
  const input = (e && e.formInput && e.formInput.courseUrl || '').trim();
  if (!input) {
    updateState_({ courseUrl: '', courseError: 'Enter a Classroom URL or ID.' });
    return navUpdate_(buildCourseCard_());
  }
  const decoded = decodeClassroomId_(input);
  if (!decoded || !/^\d+$/.test(decoded)) {
    updateState_({ courseUrl: input, courseError: 'Could not decode a numeric course ID from that input.' });
    return navUpdate_(buildCourseCard_());
  }
  updateState_({
    courseUrl: input,
    courseIdDecoded: decoded,
    courseError: null,
    step: 'assignment',
  });
  return navPush_(buildAssignmentCard_());
}

function goToWelcome_(e) {
  updateState_({ step: 'welcome' });
  return navPop_();
}

// =============================================================================
//  Card: Assignment (Step 2 of 4)
// =============================================================================

function buildAssignmentCard_() {
  const st = getState_();

  const body = CardService.newCardSection()
    .setHeader('Step 2 of 4')
    .addWidget(CardService.newTextParagraph().setText(
      '<b>Set up the assignment</b><br>' +
      'We\'ll create a new assignment in Classroom. The add-on needs to create it ' +
      'itself (Classroom\'s rules); you cannot push to one created by hand.'))
    .addWidget(CardService.newTextInput()
      .setFieldName('title')
      .setTitle('Assignment title')
      .setHint('e.g. Lab 2 – Programming Exam')
      .setValue(st.title || ''))
    .addWidget(CardService.newTextInput()
      .setFieldName('description')
      .setTitle('Description (optional)')
      .setMultiline(true)
      .setValue(st.description || ''))
    .addWidget(CardService.newTextInput()
      .setFieldName('maxPoints')
      .setTitle('Max points')
      .setValue(st.maxPoints || '30'));

  if (st.courseWorkId) {
    body.addWidget(CardService.newTextParagraph().setText(
      '<font color="#1e8e3e">✓ Assignment created: <b>' + escapeHtml_(st.title) + '</b> ' +
      '(id ' + escapeHtml_(st.courseWorkId) + ')</font>'));
  }
  if (st.assignmentError) {
    body.addWidget(CardService.newTextParagraph().setText(
      '<font color="#c5221f">' + escapeHtml_(st.assignmentError) + '</font>'));
  }

  const actions = CardService.newCardSection();
  if (st.courseWorkId) {
    actions.addWidget(CardService.newButtonSet()
      .addButton(CardService.newTextButton()
        .setText('Back')
        .setOnClickAction(CardService.newAction().setFunctionName('backToCourse_')))
      .addButton(CardService.newTextButton()
        .setText('Continue')
        .setTextButtonStyle(CardService.TextButtonStyle.FILLED)
        .setOnClickAction(CardService.newAction().setFunctionName('goToData_'))));
  } else {
    actions.addWidget(CardService.newButtonSet()
      .addButton(CardService.newTextButton()
        .setText('Back')
        .setOnClickAction(CardService.newAction().setFunctionName('backToCourse_')))
      .addButton(CardService.newTextButton()
        .setText('Create assignment')
        .setTextButtonStyle(CardService.TextButtonStyle.FILLED)
        .setOnClickAction(CardService.newAction().setFunctionName('submitAssignment_'))));
  }

  return CardService.newCardBuilder()
    .setHeader(headerWithProgress_(2))
    .addSection(body)
    .addSection(actions)
    .build();
}

function submitAssignment_(e) {
  const input = (e && e.formInput) || {};
  const title = String(input.title || '').trim();
  const description = String(input.description || '').trim();
  const maxPoints = Number(input.maxPoints);
  const st = getState_();

  if (!title) {
    updateState_({ title, description, maxPoints: input.maxPoints, assignmentError: 'Title is required.' });
    return navUpdate_(buildAssignmentCard_());
  }
  if (!maxPoints || maxPoints <= 0) {
    updateState_({ title, description, maxPoints: input.maxPoints, assignmentError: 'Max points must be a positive number.' });
    return navUpdate_(buildAssignmentCard_());
  }

  try {
    const cw = Classroom.Courses.CourseWork.create({
      title,
      description,
      maxPoints,
      workType: 'ASSIGNMENT',
      state: 'PUBLISHED',
      assigneeMode: 'ALL_STUDENTS',
    }, st.courseIdDecoded);
    updateState_({
      title, description, maxPoints,
      courseWorkId: cw.id,
      assignmentError: null,
    });
    return navUpdate_(buildAssignmentCard_());
  } catch (err) {
    updateState_({ title, description, maxPoints, assignmentError: 'Classroom: ' + err.message });
    return navUpdate_(buildAssignmentCard_());
  }
}

function backToCourse_(e) {
  updateState_({ step: 'course' });
  return navPop_();
}

function goToData_(e) {
  updateState_({ step: 'data' });
  return navPush_(buildDataCard_());
}

// =============================================================================
//  Card: Data (Step 3 of 4)
// =============================================================================

function buildDataCard_() {
  const st = getState_();
  const tabs = SpreadsheetApp.getActive().getSheets().map(s => s.getName());

  const sheetName = st.sheetName && tabs.indexOf(st.sheetName) >= 0
    ? st.sheetName
    : (tabs[0] || '');
  if (sheetName && sheetName !== st.sheetName) {
    updateState_({ sheetName });
  }

  // Tab dropdown
  const tabSelect = CardService.newSelectionInput()
    .setFieldName('sheetName')
    .setTitle('Sheet tab')
    .setType(CardService.SelectionInputType.DROPDOWN)
    .setOnChangeAction(CardService.newAction().setFunctionName('onTabChange_'));
  tabs.forEach(t => tabSelect.addItem(t, t, t === sheetName));

  // Column dropdowns (based on current sheet)
  const headerInfo = sheetName ? readHeaders_(sheetName) : { headers: [] };
  const headers = headerInfo.headers;

  const guessed = guessColumns_(headers);
  const rollColSel = buildColumnSelect_('rollCol', 'Roll-number column (optional)', headers, st.rollCol || guessed.rollCol, true);
  const emailColSel = buildColumnSelect_('emailCol', 'Email column (optional)', headers, st.emailCol || guessed.emailCol, true);
  const gradeColSel = buildColumnSelect_('gradeCol', 'Grade column *', headers, st.gradeCol || guessed.gradeCol, false);

  const body = CardService.newCardSection()
    .setHeader('Step 3 of 4')
    .addWidget(CardService.newTextParagraph().setText(
      '<b>Pick your data</b><br>' +
      'Choose which tab and columns hold the grades. Need at least a roll or email column for matching.'))
    .addWidget(tabSelect)
    .addWidget(rollColSel)
    .addWidget(emailColSel)
    .addWidget(gradeColSel)
    .addWidget(CardService.newTextInput()
      .setFieldName('startRow')
      .setTitle('Data starts at row')
      .setValue(String(st.startRow || 2)))
    .addWidget(CardService.newSelectionInput()
      .setFieldName('skipZero')
      .setTitle('Skip zero grades?')
      .setType(CardService.SelectionInputType.RADIO_BUTTON)
      .addItem('No — push all rows', 'false', !st.skipZero)
      .addItem('Yes — only non-zero', 'true', !!st.skipZero));

  if (st.dataError) {
    body.addWidget(CardService.newTextParagraph().setText(
      '<font color="#c5221f">' + escapeHtml_(st.dataError) + '</font>'));
  }

  const actions = CardService.newCardSection()
    .addWidget(CardService.newButtonSet()
      .addButton(CardService.newTextButton()
        .setText('Back')
        .setOnClickAction(CardService.newAction().setFunctionName('backToAssignment_')))
      .addButton(CardService.newTextButton()
        .setText('Review')
        .setTextButtonStyle(CardService.TextButtonStyle.FILLED)
        .setOnClickAction(CardService.newAction().setFunctionName('submitData_'))));

  return CardService.newCardBuilder()
    .setHeader(headerWithProgress_(3))
    .addSection(body)
    .addSection(actions)
    .build();
}

function buildColumnSelect_(field, title, headers, selected, allowBlank) {
  const sel = CardService.newSelectionInput()
    .setFieldName(field)
    .setTitle(title)
    .setType(CardService.SelectionInputType.DROPDOWN);
  if (allowBlank) sel.addItem('— none —', '', !selected);
  headers.forEach(h => {
    const label = h.letter + '  —  ' + (h.header || '(blank)') +
                  (h.sample ? '  ·  ' + h.sample : '');
    sel.addItem(label, String(h.index), String(selected) === String(h.index));
  });
  return sel;
}

function onTabChange_(e) {
  const input = (e && e.formInput) || {};
  updateState_({
    sheetName: input.sheetName || '',
    // clear column picks since headers may be different in new tab
    rollCol: null, emailCol: null, gradeCol: null,
  });
  return navUpdate_(buildDataCard_());
}

function submitData_(e) {
  const input = (e && e.formInput) || {};
  const rollCol  = input.rollCol  ? Number(input.rollCol)  : null;
  const emailCol = input.emailCol ? Number(input.emailCol) : null;
  const gradeCol = input.gradeCol ? Number(input.gradeCol) : null;
  const startRow = Math.max(2, Number(input.startRow) || 2);
  const skipZero = input.skipZero === 'true';

  if (!gradeCol) {
    updateState_({ dataError: 'Pick the grade column.', sheetName: input.sheetName });
    return navUpdate_(buildDataCard_());
  }
  if (!rollCol && !emailCol) {
    updateState_({ dataError: 'Pick at least a roll or email column for matching.', sheetName: input.sheetName });
    return navUpdate_(buildDataCard_());
  }

  updateState_({
    sheetName: input.sheetName,
    rollCol, emailCol, gradeCol, startRow, skipZero,
    dataError: null, step: 'review',
  });
  return navPush_(buildReviewCard_());
}

function backToAssignment_(e) {
  updateState_({ step: 'assignment' });
  return navPop_();
}

// =============================================================================
//  Card: Review (Step 4 of 4)
// =============================================================================

function buildReviewCard_() {
  const st = getState_();

  // Preview how many rows will be pushed
  const preview = previewPush_(st);

  const summary = CardService.newCardSection()
    .setHeader('Step 4 of 4')
    .addWidget(CardService.newTextParagraph().setText(
      '<b>Review and push</b>'))
    .addWidget(CardService.newDecoratedText()
      .setTopLabel('Course')
      .setText(escapeHtml_(st.courseIdDecoded || '')))
    .addWidget(CardService.newDecoratedText()
      .setTopLabel('Assignment')
      .setText(escapeHtml_(st.title + ' (/' + st.maxPoints + ')'))
      .setBottomLabel(st.courseWorkId))
    .addWidget(CardService.newDecoratedText()
      .setTopLabel('Sheet tab')
      .setText(escapeHtml_(st.sheetName)))
    .addWidget(CardService.newDecoratedText()
      .setTopLabel('Grade column')
      .setText('column ' + colLetter_(st.gradeCol)))
    .addWidget(CardService.newDecoratedText()
      .setTopLabel('Rows to push')
      .setText(String(preview.rowsToPush) +
               (st.skipZero ? ' (zero-grades skipped: ' + preview.skippedZero + ')' : '')));

  if (st.pushError) {
    summary.addWidget(CardService.newTextParagraph().setText(
      '<font color="#c5221f">' + escapeHtml_(st.pushError) + '</font>'));
  }

  const actions = CardService.newCardSection()
    .addWidget(CardService.newButtonSet()
      .addButton(CardService.newTextButton()
        .setText('Back')
        .setOnClickAction(CardService.newAction().setFunctionName('backToData_')))
      .addButton(CardService.newTextButton()
        .setText('Push as draft')
        .setOnClickAction(CardService.newAction().setFunctionName('doPushDraft_')))
      .addButton(CardService.newTextButton()
        .setText('Publish to students')
        .setTextButtonStyle(CardService.TextButtonStyle.FILLED)
        .setOnClickAction(CardService.newAction().setFunctionName('doPublish_'))));

  return CardService.newCardBuilder()
    .setHeader(headerWithProgress_(4))
    .addSection(summary)
    .addSection(actions)
    .build();
}

function backToData_(e) {
  updateState_({ step: 'data' });
  return navPop_();
}

function doPushDraft_(e)  { return doPush_(false); }
function doPublish_(e)    { return doPush_(true); }

function doPush_(publish) {
  const st = getState_();
  try {
    const res = pushGrades_(st, publish);
    updateState_({ step: 'result', result: res, publish });
    return navPush_(buildResultCard_());
  } catch (err) {
    updateState_({ pushError: err.message });
    return navUpdate_(buildReviewCard_());
  }
}

// =============================================================================
//  Card: Result
// =============================================================================

function buildResultCard_() {
  const st = getState_();
  const res = st.result || { ok: 0, missing: [], errors: [] };

  const header = CardService.newCardHeader()
    .setTitle(st.publish ? 'Grades published' : 'Draft grades pushed')
    .setSubtitle('✓ ' + res.ok + ' succeeded • ' + res.missing.length + ' missing • ' + res.errors.length + ' errors');

  const summary = CardService.newCardSection()
    .addWidget(CardService.newDecoratedText()
      .setTopLabel('Succeeded')
      .setText(String(res.ok))
      .setIconUrl('https://www.gstatic.com/images/icons/material/system_gm/1x/check_circle_gm_blue_24dp.png'))
    .addWidget(CardService.newDecoratedText()
      .setTopLabel('Missing (no Classroom match)')
      .setText(String(res.missing.length)))
    .addWidget(CardService.newDecoratedText()
      .setTopLabel('Errors')
      .setText(String(res.errors.length)));

  const sections = [summary];

  if (res.missing && res.missing.length) {
    const missSec = CardService.newCardSection()
      .setHeader('Missing — check these rows')
      .setCollapsible(true)
      .setNumUncollapsibleWidgets(3);
    res.missing.slice(0, 100).forEach(m => {
      missSec.addWidget(CardService.newTextParagraph().setText('• ' + escapeHtml_(m)));
    });
    sections.push(missSec);
  }

  if (res.errors && res.errors.length) {
    const errSec = CardService.newCardSection()
      .setHeader('Errors')
      .setCollapsible(true)
      .setNumUncollapsibleWidgets(3);
    res.errors.slice(0, 100).forEach(m => {
      errSec.addWidget(CardService.newTextParagraph().setText('• ' + escapeHtml_(m)));
    });
    sections.push(errSec);
  }

  const nextActions = CardService.newCardSection();
  if (!st.publish) {
    nextActions.addWidget(CardService.newTextButton()
      .setText('Publish now')
      .setTextButtonStyle(CardService.TextButtonStyle.FILLED)
      .setOnClickAction(CardService.newAction().setFunctionName('publishFromResult_')));
  }
  nextActions.addWidget(CardService.newTextButton()
    .setText('Grade another column')
    .setOnClickAction(CardService.newAction().setFunctionName('gradeAnotherColumn_')));
  nextActions.addWidget(CardService.newTextButton()
    .setText('Start over')
    .setOnClickAction(CardService.newAction().setFunctionName('universalResetAction')));
  sections.push(nextActions);

  const builder = CardService.newCardBuilder().setHeader(header);
  sections.forEach(sec => builder.addSection(sec));
  return builder.build();
}

function publishFromResult_(e) {
  return doPush_(true);
}

function gradeAnotherColumn_(e) {
  // Keep course + reset only assignment/data
  updateState_({
    step: 'assignment',
    title: '', description: '', maxPoints: '', courseWorkId: null, assignmentError: null,
    sheetName: null, rollCol: null, emailCol: null, gradeCol: null,
    result: null, pushError: null, publish: null,
  });
  return CardService.newActionResponseBuilder()
    .setNavigation(CardService.newNavigation().popToRoot().updateCard(buildAssignmentCard_()))
    .build();
}

// =============================================================================
//  Classroom/Sheet helpers
// =============================================================================

function decodeClassroomId_(s) {
  if (!s) return '';
  const str = String(s).trim();
  // Extract the /c/XXX or /a/XXX segment if it's a full URL
  const m = str.match(/\/(?:c|a)\/([A-Za-z0-9_\-]+)/);
  const token = m ? m[1] : str;
  if (/^\d+$/.test(token)) return token;
  try {
    const bytes = Utilities.base64DecodeWebSafe(token);
    const out = Utilities.newBlob(bytes).getDataAsString();
    return /^\d+$/.test(out) ? out : '';
  } catch (err) {
    return '';
  }
}

function readHeaders_(sheetName) {
  const sheet = SpreadsheetApp.getActive().getSheetByName(sheetName);
  if (!sheet) return { headers: [] };
  const lastCol = sheet.getLastColumn();
  if (!lastCol) return { headers: [] };
  const header = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
  const sample = sheet.getLastRow() >= 2
    ? sheet.getRange(2, 1, 1, lastCol).getValues()[0]
    : new Array(lastCol).fill('');
  return {
    headers: header.map((h, i) => ({
      index: i + 1,
      letter: colLetter_(i + 1),
      header: String(h || '').trim(),
      sample: String(sample[i] || '').trim().slice(0, 30),
    })),
  };
}

function guessColumns_(headers) {
  const find = re => {
    const h = headers.find(h => re.test(h.header.toLowerCase()));
    return h ? h.index : null;
  };
  return {
    rollCol:  find(/^roll|pf\s*no/),
    emailCol: find(/email|e-mail/),
    gradeCol: find(/\/\s*\d+|grade|score|total|marks|bonus/) ||
              (headers.length ? headers[headers.length - 1].index : null),
  };
}

function previewPush_(st) {
  const sheet = SpreadsheetApp.getActive().getSheetByName(st.sheetName);
  if (!sheet) return { rowsToPush: 0, skippedZero: 0 };
  const data = sheet.getDataRange().getValues();
  let rowsToPush = 0, skippedZero = 0;
  for (let i = Math.max(1, st.startRow - 1); i < data.length; i++) {
    const row = data[i];
    const grade = Number(row[st.gradeCol - 1]);
    if (isNaN(grade)) continue;
    if (st.skipZero && grade === 0) { skippedZero++; continue; }
    rowsToPush++;
  }
  return { rowsToPush, skippedZero };
}

function pushGrades_(st, publish) {
  const sheet = SpreadsheetApp.getActive().getSheetByName(st.sheetName);
  if (!sheet) throw new Error('Tab "' + st.sheetName + '" not found.');
  const data = sheet.getDataRange().getValues();
  const { byEmail, byRoll } = buildMaps_(st.courseIdDecoded, st.courseWorkId);

  const out = { ok: 0, missing: [], errors: [] };
  const startIdx = Math.max(1, st.startRow - 1);
  for (let i = startIdx; i < data.length; i++) {
    const row = data[i];
    const email = st.emailCol ? String(row[st.emailCol - 1] || '').toLowerCase().trim() : '';
    const roll  = st.rollCol  ? String(row[st.rollCol  - 1] || '').toLowerCase().trim() : '';
    const grade = Number(row[st.gradeCol - 1]);
    if (isNaN(grade)) continue;
    if (st.skipZero && grade === 0) continue;

    const label = roll || email || ('row ' + (i + 1));
    const subId = (email && byEmail[email]) || (roll && byRoll[roll]);
    if (!subId) { out.missing.push(label); continue; }
    try {
      const body = publish ? { assignedGrade: grade, draftGrade: grade } : { draftGrade: grade };
      const mask = publish ? 'assignedGrade,draftGrade' : 'draftGrade';
      Classroom.Courses.CourseWork.StudentSubmissions.patch(
        body, st.courseIdDecoded, st.courseWorkId, subId, { updateMask: mask });
      out.ok++;
    } catch (err) {
      out.errors.push(label + ': ' + err.message);
    }
  }
  return out;
}

function buildMaps_(courseId, courseWorkId) {
  const byEmail = {}, byRoll = {};
  let tok;
  do {
    const r = Classroom.Courses.CourseWork.StudentSubmissions.list(
      courseId, courseWorkId, { pageToken: tok, pageSize: 100 });
    (r.studentSubmissions || []).forEach(s => {
      try {
        const p = Classroom.UserProfiles.get(s.userId);
        const email = (p.emailAddress || '').toLowerCase();
        if (email) {
          byEmail[email] = s.id;
          const prefix = email.split('@')[0];
          if (prefix) byRoll[prefix] = s.id;
        }
      } catch (e) { /* skip */ }
    });
    tok = r.nextPageToken;
  } while (tok);
  return { byEmail, byRoll };
}

// =============================================================================
//  Nav + UI helpers
// =============================================================================

function navPush_(card) {
  return CardService.newActionResponseBuilder()
    .setNavigation(CardService.newNavigation().pushCard(card))
    .build();
}

function navUpdate_(card) {
  return CardService.newActionResponseBuilder()
    .setNavigation(CardService.newNavigation().updateCard(card))
    .build();
}

function navPop_() {
  return CardService.newActionResponseBuilder()
    .setNavigation(CardService.newNavigation().popCard())
    .build();
}

function headerWithProgress_(stepIdx) {
  const labels = ['Course', 'Assignment', 'Data', 'Review'];
  const dots = labels.map((_, i) => i + 1 <= stepIdx ? '●' : '○').join(' ');
  return CardService.newCardHeader()
    .setTitle('Grade Pusher')
    .setSubtitle(dots + '  ·  ' + labels[stepIdx - 1]);
}

function colLetter_(n) {
  let s = '';
  while (n > 0) {
    const r = (n - 1) % 26;
    s = String.fromCharCode(65 + r) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

function escapeHtml_(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

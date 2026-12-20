/* The public plan contains exercise names and schedule structure only. */
(() => {
'use strict';

const days = [
  { title: 'Lower A · المؤخرة والفخذ الخلفي', limit: 'اختاري حركة أو حركتين حسب اعتماد المختص. اختاري واحدًا فقط من ثني الركبة وثبات الكعب.', moves: ['glute', 'curl', 'hip', 'heel'], deferred: ['جسر الورك', 'دفع الورك'] },
  { title: 'Upper A · الصدر والدفع', limit: 'الأولوية لمراجعة الرقبة والكتف والرسغ قبل حركات الدفع.', moves: ['scapula', 'reach', 'elbowExtend'], deferred: ['ضغط الصدر', 'ضغط الساعدين دون إشراف'] },
  { title: 'Lower B · الفخذ الأمامي والحركة الوظيفية', limit: 'تجنّبي اختبار الدرج أو التوازن ذاتيًا. اختاري واحدة من النهوض ومد الركبة.', moves: ['chair', 'knee', 'pillow'], deferred: ['رفع الركبة جالسة', 'اختبار الدرج والتوازن'] },
  { title: 'Upper B · الظهر ولوح الكتف', limit: 'السحب ينتظر تقييم القبضة والرسغ والرقبة والكتف.', moves: ['scapula', 'elbowFlex', 'reach', 'elbowExtend'], deferred: ['الصف والسحب بالمقاومة'] },
  { title: 'Lower C · القدم والكاحل', limit: 'يوم خفيف. الجزء الرئيسي اختياري ومخصص للقدم والكاحل بعد الإذن.', moves: ['ankle', 'toes', 'foot'], deferred: ['فتح الركبة الجانبي حتى فحص الورك والانتقال للأرض', 'تحميل السمانة المباشر'] },
  { title: 'Upper C · الكتف والجذع', limit: 'يوم خفيف. الجزء الرئيسي بعد مراجعة الرقبة والكتف.', moves: ['seated', 'elbowExtend', 'scapula'], deferred: ['ضغط الكتف', 'بلانك وارتكاز الكفين', 'رفع الذراع بزاوية مائلة'] },
  { title: 'راحة وتعافٍ', limit: 'اختاري الراحة أو المشي الخفيف إذا كان ضمن توجيهات مختصك.', moves: [], deferred: [] }
];

const movements = {
  glute: 'عصر عضلات المؤخرة جالسة',
  curl: 'ثني الركبة جالسة دون مقاومة',
  hip: 'مد الورك واقفة دون حمل مع دعم',
  heel: 'ثبات الكعب جالسة',
  scapula: 'تثبيت لوح الكتف جالسة',
  reach: 'مد الذراع أمامًا دون حمل',
  elbowExtend: 'مد المرفق دون حمل',
  chair: 'النهوض من كرسي مرتفع',
  knee: 'مد الركبة جالسة دون حمل',
  pillow: 'ضغط وسادة خفيف بين الركبتين جالسة',
  elbowFlex: 'ثني المرفق دون حمل',
  ankle: 'تحريك الكاحل لأعلى وأسفل جالسة',
  toes: 'رفع أصابع القدم جالسة',
  foot: 'وعي القدم وتوزيع الضغط جالسة',
  seated: 'جلوس منتصب مدعوم مع تنفس طبيعي',
  walk: 'مشي خفيف'
};

const stages = [
  'تعرّفي على روتين الأيام الستة بأقل حجم مناسب.',
  'كرري التأسيس وسجّلي استجابة جسمك.',
  'راجعي مع المختص أي حركة أو حمل جديد.',
  'ثبّتي ما تمت الموافقة عليه وراجعي التعافي.',
  'راجعي تغيير عنصر واحد فقط إذا تحققت شروط التقدّم.',
  'ثبّتي الجرعة التي ناسبتك.',
  'راجعي مجموعات حركة واحدة مصرح بها مع المختص.',
  'راجعي أول ثمانية أسابيع وثبّتي الروتين.',
  'استمري على الحركات المعتمدة.',
  'ثبّتي ما نجح في الأسبوع السابق.',
  'راجعي تغيير متغير واحد إذا سمح المختص.',
  'راجعي تجربة الشهور الثلاثة الأولى.',
  'حافظي على انتظام الحركات المعتمدة.',
  'اتركي وقتًا للتكيف مع أي تغيير معتمد.',
  'راجعي خطوة صغيرة إذا كان الأداء مستقرًا.',
  'راجعي نهاية الشهر الرابع.',
  'حسّني انتظام الروتين.',
  'ثبّتي الوتيرة التي تقدرين على الالتزام بها.',
  'راجعي تغيير متغير واحد إن احتجتِ.',
  'راجعي نهاية الشهر الخامس.',
  'حددي ما تقدرين على الحفاظ عليه أسبوعيًا.',
  'ثبّتي الروتين الذي ناسَبك.',
  'جرّبي روتين الاستدامة خلال أسبوع عادي.',
  'راجعي الستة أشهر وخطوتك القادمة مع المختص.'
];

const modes = { full: 'كاملة', short: 'قصيرة', recovery: 'تعافٍ' };
const programDefaults = () => ({ week: 1, anchor: null, approvals: {}, sessions: {}, reviewedAt: null, reminder: '', badges: false });
const isObject = value => value && typeof value === 'object' && !Array.isArray(value);
const numberOrNull = (value, min, max) => (
  typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max ? value : null
);
const validTime = time => typeof time === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(time);
const dayNumber = date => Date.parse(date + 'T00:00:00Z') / 86400000;
const cycle = index => ((index % 7) + 7) % 7;

function restoreProgram(raw, validDate) {
  const result = programDefaults();
  if (!isObject(raw)) return result;
  if (Number.isInteger(raw.week) && raw.week >= 1 && raw.week <= stages.length) result.week = raw.week;
  if (validDate(raw.anchor?.date) && Number.isInteger(raw.anchor.index) && days[raw.anchor.index]) result.anchor = raw.anchor;
  if (validTime(raw.reminder)) result.reminder = raw.reminder;
  result.reviewedAt = numberOrNull(raw.reviewedAt, 1, Number.MAX_SAFE_INTEGER);
  result.badges = raw.badges === true;
  for (const id of Object.keys(movements)) {
    const note = raw.approvals?.[id];
    if (typeof note === 'string' && note.trim()) result.approvals[id] = note.trim().slice(0, 240);
  }
  for (const [date, entry] of Object.entries(raw.sessions || {})) {
    if (!validDate(date) || !isObject(entry) || !Number.isInteger(entry.day) || !days[entry.day] || !Object.hasOwn(modes, entry.mode)) continue;
    if (entry.activity !== 'walk' && entry.activity !== 'rest' && entry.activity !== 'moves') continue;
    if (entry.activity === 'moves' && entry.mode === 'recovery') continue;
    result.sessions[date] = {
      day: entry.day, mode: entry.mode, activity: entry.activity,
      week: Number.isInteger(entry.week) && entry.week >= 1 && entry.week <= stages.length ? entry.week : 1,
      changedAt: numberOrNull(entry.changedAt, 1, Number.MAX_SAFE_INTEGER),
      selected: Array.isArray(entry.selected) ? entry.selected.filter(id => days[entry.day].moves.includes(id)) : [],
      currentMove: Number.isInteger(entry.currentMove) && entry.currentMove >= 0 && entry.currentMove < (Array.isArray(entry.selected) ? entry.selected.filter(id => days[entry.day].moves.includes(id)).length : 0) ? entry.currentMove : 0,
      restUntil: numberOrNull(entry.restUntil, 1, Number.MAX_SAFE_INTEGER),
      startedAt: numberOrNull(entry.startedAt, 1, Number.MAX_SAFE_INTEGER),
      until: numberOrNull(entry.until, 1, Number.MAX_SAFE_INTEGER),
      done: entry.done === true,
      minutes: numberOrNull(entry.minutes, 0, 300),
      effort: numberOrNull(entry.effort, 1, 10),
      before: numberOrNull(entry.before, 0, 10),
      after: numberOrNull(entry.after, 0, 10),
      next: numberOrNull(entry.next, 0, 10),
      symptoms: entry.symptoms === true,
      nextSymptoms: entry.nextSymptoms === true
    };
  }
  return result;
}

function createRoutines({ getState, today, dayOffset, prettyDate, validDate, validNumber, fmt, esc, pageHeader, save, render, navigate, toast, openModal, closeModal }) {
  const get = () => getState().program;
  let mode = 'full';
  let lastReminder = '';

  function planDay(date = today()) {
    const state = getState();
    const anchor = get().anchor || { date: state.settings.startDate, index: 0 };
    return date < anchor.date ? 0 : cycle(anchor.index + dayNumber(date) - dayNumber(anchor.date));
  }

  function changeProgram(update, message) {
    const state = getState();
    const previous = state.program;
    state.program = { ...previous, ...update };
    if (!save()) {
      state.program = previous;
      return false;
    }
    closeModal();
    render(true);
    if (message) toast(message);
    return true;
  }

  function sessionEntries() {
    return Object.entries(get().sessions).sort(([a], [b]) => b.localeCompare(a));
  }

  function worsened(entry) {
    return entry.symptoms || entry.nextSymptoms ||
      (entry.before !== null && [entry.after, entry.next].some(pain => pain !== null && pain > entry.before));
  }

  function needsReview() {
    return sessionEntries().some(([, entry]) => worsened(entry) &&
      (entry.changedAt || entry.startedAt || 1) > (get().reviewedAt || 0));
  }

  function canAdvance() {
    const latest = sessionEntries().find(([, entry]) => entry.activity === 'moves');
    return latest && latest[1].week === get().week && latest[1].done && latest[1].before !== null &&
      latest[1].after !== null && latest[1].next !== null && !worsened(latest[1]) && !needsReview();
  }

  function approvedFor(day, variant) {
    if (variant === 'recovery' || needsReview()) return [];
    return days[day].moves.filter(id => get().approvals[id]);
  }

  function exerciseCards(ids) {
    const catalog = window.FitExerciseCatalog || {};
    return ids.map(id => {
      const item = catalog[id];
      if (!item) return '';
      const prescription = get().approvals[id];
      return `<details class="card feature-section"><summary><strong>${esc(movements[id])}</strong> <span class="subtle">${prescription ? 'إذن مسجّل' : 'تحتاج مراجعة'}</span></summary>
        <p lang="en" dir="ltr">${esc(item.en)}</p><p><strong>الأدوات:</strong> ${esc(item.equipment)}</p>
        <p><strong>البداية:</strong> ${esc(item.start)}</p><p><strong>الخطوات:</strong> ${esc(item.steps)}</p>
        <p><strong>إشارات الأداء:</strong> ${esc(item.cues)}</p><p><strong>أخطاء شائعة:</strong> ${esc(item.mistakes)}</p>
        <p><strong>الجولات والعدّات والراحة:</strong> ${prescription ? esc(prescription) : 'يحددها المختص؛ لم تُعتمد بعد.'}</p>
        <p><strong>المقطع:</strong> مقطع مطابق غير متحقق منه بعد.</p></details>`;
    }).join('');
  }

  function sessionPlayer(session) {
    if (!session || session.activity !== 'moves' || session.done || !session.selected.length) return '';
    const index = Math.min(session.currentMove || 0, session.selected.length - 1);
    const id = session.selected[index];
    const eligible = !!get().approvals[id] && !needsReview();
    return `<div class="feature-section"><h3>الحركة ${fmt(index + 1)} من ${fmt(session.selected.length)}</h3>
      ${eligible ? exerciseCards([id]).replace('<details ', '<details open ') : `<div class="alert warn">إذن هذه الحركة غير مسجّل حاليًا أو تحتاجين مراجعة الأعراض. لا تتابعيها قبل المراجعة.</div>`}
      <div class="actions-row"><button class="btn outline small" data-action="fit-move-prev" ${index === 0 ? 'disabled' : ''}>السابقة</button>
      <button class="btn secondary small" data-action="fit-move-next" ${index === session.selected.length - 1 ? 'disabled' : ''}>التالية</button></div>
      <p class="subtle">التنقل بين البطاقات لا يسجل الحركة كمكتملة. يُحفظ موضعك على هذا الجهاز.</p>
      <form id="fitRestForm"><label class="field">مدة الراحة بالثواني حسب توجيه المختص<input name="seconds" type="number" inputmode="numeric" min="1" max="600" required></label>
      <button class="btn outline small" type="submit">ابدئي مؤقت الراحة</button>
      <button class="btn-plain" type="button" data-action="fit-rest-stop">إيقاف المؤقت</button></form>
      <output id="restClock" role="status" aria-live="polite"></output></div>`;
  }

  function homeCard() {
    const entry = get().sessions[today()];
    const day = entry?.day ?? planDay();
    return `<section class="card plan-hero feature-section" aria-labelledby="homePlan"><div class="card-header">
      <div><h2 id="homePlan">تمرين اليوم</h2><span class="card-sub">اليوم ${fmt(day + 1)} · الأسبوع ${fmt(get().week)} من ٢٤</span></div>
      ${entry ? '<span class="tag good">سجّلتِ خطوة اليوم</span>' : ''}</div>
      <h3>${days[day].title}</h3>
      <div class="actions-row"><button class="btn primary" data-action="fit-quick">${day === 6 ? 'خيارات التعافي' : 'ابدئي الحصة'}</button>
      <button class="btn outline" data-action="fit-open">عرض خطة اليوم</button></div></section>`;
  }

  function workoutView() {
    const date = today();
    const session = get().sessions[date];
    const index = session?.day ?? planDay();
    const day = days[index];
    const variant = session?.mode || (index === 6 ? 'recovery' : mode);
    const unlocked = approvedFor(index, variant);
    const walkReady = Boolean(get().approvals.walk && !needsReview());
    const previous = get().sessions[dayOffset(date, -1)];
    const count = variant === 'short' ? 3 : 5;
    const showNotes = session && session.activity === 'moves';
    return `${pageHeader('تماريني', 'ستة أيام بتقسيم ثابت ويوم تعافٍ، مع مساحة لتعديل مناسب لطاقتك.')}
    ${previous?.done && previous.activity !== 'rest' && previous.next === null && !previous.nextSymptoms ? `<div class="alert feature-section">
      <div>كيف كان جسمك اليوم بعد حصة أمس؟</div><button class="btn secondary small" data-action="fit-next" data-date="${dayOffset(date, -1)}">سجّلي استجابة اليوم التالي</button></div>` : ''}
    ${needsReview() ? '<div class="alert warn feature-section"><div>سجّلتِ زيادة في الألم أو أعراضًا جديدة. اختاري الراحة وراجعي مختصك قبل استئناف الحركة.</div><button class="btn secondary small" data-action="fit-review-hold">سجّلي نتيجة المراجعة</button></div>' : ''}
    <div class="grid two feature-grid">
      <section class="card"><div class="card-header"><div><h2>${day.title}</h2><span class="card-sub">اليوم ${fmt(index + 1)} من ٧</span></div></div>
      ${index < 6 && !session ? `<div class="pills variant-options">${Object.entries(modes).map(([key, label]) =>
        `<button class="pill ${variant === key ? 'active' : ''}" data-action="fit-mode" data-id="${key}" aria-pressed="${variant === key}">${label}</button>`).join('')}</div>` : ''}
      <p>${day.limit}</p>
      ${session ? `<p class="subtle">${modes[variant]} · ${session.done ? 'سُجّلت' : 'بدأتِ الحصة'}${session.minutes === null ? '' : ' · ' + fmt(session.minutes) + ' دقيقة'}</p>
        ${!session.done && session.until ? '<output class="timer-num num" id="starterClock" aria-label="الوقت المتبقي"></output>' : ''}
        ${showNotes ? sessionPlayer(session) : ''}
        ${session.activity !== 'rest' ? `<button class="btn primary" data-action="fit-log">${session.done ? 'تعديل التسجيل' : 'إنهاء وتسجيل الحصة'}</button>` : ''}` :
        `<p class="subtle">${variant === 'full' ? 'استهدفي مدة جدولك ضمن ما وافق عليه المختص. الأيام ٥ و٦ أخف.' : variant === 'short' ? 'النسخة القصيرة حتى ثلاث حركات مصرّح بها، وفق ما يناسبك.' : 'تقدرين تختارين الراحة أو مشيًا خفيفًا إذا كان مسموحًا لك.'}</p>
        <form id="fitStartForm">
          ${unlocked.length ? `<fieldset class="fit-fieldset"><legend>اختاري حتى ${fmt(count)} من الحركات المصرّح بها</legend>
            ${unlocked.map(id => `<label class="fit-check"><input type="checkbox" name="move-${id}">${movements[id]}</label>`).join('')}</fieldset>
            <button class="btn primary" type="submit" name="activity" value="moves">ابدئي بالحركات المختارة</button>` : ''}
          ${walkReady ? '<button class="btn secondary" type="submit" name="activity" value="walk">ابدئي مشيًا خفيفًا</button>' : ''}
        </form>`}
      </section>
      <section class="card"><div class="card-header"><div><h2>خطة الستة أشهر</h2><span class="card-sub">الأسبوع ${fmt(get().week)} من ٢٤</span></div></div>
        <p>${stages[get().week - 1]}</p><p class="subtle">${get().week <= 2 ? 'الأسبوعان الأولان بوزن الجسم فقط، بدون أوزان أو أشرطة.' : 'الحمل للحركة التي أجازها المختص تحديدًا. التطبيق ما يرفع الحمل أو الجرعة تلقائيًا.'}</p>
        <details><summary>أهداف الأسابيع الـ٢٤</summary><ol class="plan-stages">${stages.map((stage, i) => `<li ${i + 1 === get().week ? 'aria-current="step"' : ''}>${stage}</li>`).join('')}</ol></details>
        <div class="actions-row feature-section">${get().week > 1 ? '<button class="btn outline small" data-action="fit-week" data-id="-1">ارجعي أسبوعًا</button>' : ''}
        ${get().week < stages.length ? `<button class="btn secondary small" data-action="fit-week" data-id="1" ${canAdvance() ? '' : 'disabled'}>الأسبوع التالي</button>` : ''}</div>
        ${get().week < stages.length && !canAdvance() ? '<p class="subtle">لتسجيل الانتقال، يلزم تسجيل آخر حصة حركة مقرّة واستجابة الألم قبلها وبعدها واليوم التالي، مع استقرار الأعراض.</p>' : ''}
      </section>
      <section class="card"><h2>تفاصيل الحركات</h2><p class="subtle">الأسماء والشرح من ملف الخطة؛ الحركات مسودة حتى يراجع المختص ملاءمتها ويحدد الجرعة. الفيديو غير المعتمد لا يُعرض.</p>${exerciseCards(session?.activity === 'moves' ? session.selected : day.moves)}</section>
      <section class="card"><h2>أيام الأسبوع</h2><ol class="plan-days">${days.map((item, i) =>
        `<li ${i === index ? 'aria-current="step"' : ''}>${item.title} ${i === index ? '<span class="tag">اليوم</span>' : ''}</li>`).join('')}</ol>
        <details><summary>فاتك يوم؟ عدّلي الجدول</summary><p class="subtle">تقدرين تكمّلين اليوم بجدوله الحالي أو تبدئين من أي يوم في التقسيم. سجلّك يبقى محفوظ.</p>
        <form id="fitScheduleForm"><label class="field">ابدئي من<select name="day">${days.map((item, i) => `<option value="${i}">${item.title}</option>`).join('')}</select></label>
          <button class="btn secondary small" type="submit">حفظ ترتيب الأسبوع</button></form></details>
      </section>
      <section class="card"><h2>حالة الحركات</h2><p class="subtle">سجّلي الحركة فقط بعد موافقة المختص تحديدًا، مع وضعيتها ومدى الحركة والجرعة التي حددها. الأوزان والأشرطة خارج اقتراحات التطبيق.</p>
        <ul class="status-list">${[...day.moves, 'walk'].map(id => `<li class="entry"><div class="entry-main"><strong>${movements[id]}</strong>
          <span>${get().approvals[id] ? 'مسموحة بحسب الإذن الذي سجّلتِه' : 'تحتاج مراجعة'}</span></div>
          <button class="btn-plain" data-action="fit-approval" data-id="${id}">${get().approvals[id] ? 'تعديل الإذن' : 'تسجيل إذن المختص'}</button></li>`).join('')}
        ${day.deferred.map(name => `<li class="entry"><div class="entry-main"><strong>${name}</strong><span>مؤجلة</span></div></li>`).join('')}</ul>
      </section>
    </div>`;
  }

  function startSession(data) {
    if (get().sessions[today()]) return;
    const index = planDay();
    const variant = index === 6 ? 'recovery' : mode;
    const activity = data.activity;
    if (!['moves', 'walk', 'rest'].includes(activity)) return;
    const selected = approvedFor(index, variant).filter(id => data['move-' + id] === 'on');
    if (activity === 'moves' && (!selected.length || selected.length > (variant === 'short' ? 3 : 5) ||
      ['curl', 'heel'].every(id => selected.includes(id)) || ['chair', 'knee'].every(id => selected.includes(id)))) {
      return toast('اختاري عدد الحركات المسموح، وواحدة فقط من الحركات البديلة.');
    }
    if (activity === 'walk' && (!get().approvals.walk || needsReview())) return;
    const startActivity = before => {
      const now = Date.now();
      const entry = { day: index, week: get().week, changedAt: now, mode: activity === 'rest' ? 'recovery' : variant, activity,
        selected: activity === 'moves' ? selected : [], currentMove: 0, restUntil: null, startedAt: now,
        until: null,
        done: activity === 'rest', minutes: activity === 'rest' ? 0 : null,
        effort: null, before, after: null, next: null, symptoms: false, nextSymptoms: false };
      const saved = changeProgram({ sessions: { ...get().sessions, [today()]: entry } },
        activity === 'rest' ? 'انحفظ يوم التعافي ♡' : 'انحفظت بدايتك ♡');
      if (saved) tick();
    };
    if (activity === 'rest') return startActivity(null);
    const date = today();
    openModal('قبل البداية', `<form id="fitBeforeForm">
      ${painField('الألم الآن', 'before', null, true)}
      <label class="fit-check"><input type="checkbox" name="symptoms"> عندي أعراض جديدة أو زاد الألم اليوم</label>
      <button class="btn primary" type="submit">سجّلي وابدئي</button></form>`);
    pendingStart = { date, startActivity };
  }

  let pendingStart = null;
  function painField(label, name, value, required = false) {
    return `<label class="field">${label} (٠–١٠)<input type="number" inputmode="numeric" name="${name}" min="0" max="10" step="1" value="${value ?? ''}" ${required ? 'required' : ''}></label>`;
  }

  function logSession() {
    const entry = get().sessions[today()];
    if (!entry || entry.activity === 'rest') return;
    openModal('سجّلي حصتك', `<form id="fitLogForm"><div class="form-grid">
      <label class="field">دقائق الحركة الفعلية<input type="number" name="minutes" min="0" max="300" required value="${entry.minutes ?? ''}" inputmode="numeric"></label>
      <label class="field">الجهد (١–١٠)<input type="number" name="effort" min="1" max="10" value="${entry.effort ?? ''}" inputmode="numeric"></label>
      ${painField('الألم بعد الحصة', 'after', entry.after)}</div>
      <label class="fit-check"><input name="symptoms" type="checkbox" ${entry.symptoms ? 'checked' : ''}> لاحظت أعراضًا جديدة أثناء الحصة أو بعدها</label>
      <button class="btn primary block" type="submit">احفظي اللي سويتيه</button></form>`);
  }

  function followUp(date) {
    const entry = get().sessions[date];
    if (!entry?.done || entry.activity === 'rest' || today() < dayOffset(date, 1)) return;
    openModal('استجابة اليوم التالي', `<form id="fitNextForm">
      <input type="hidden" name="date" value="${esc(date)}">${painField('الألم في اليوم التالي', 'next', entry.next, true)}
      <label class="fit-check"><input name="symptoms" type="checkbox" ${entry.nextSymptoms ? 'checked' : ''}> ظهرت أعراض جديدة</label>
      <button class="btn primary block" type="submit">حفظ الاستجابة</button></form>`);
  }

  function action(name, button) {
    const id = button.dataset.id;
    if (name === 'fit-open' || name === 'fit-quick') {
      mode = name === 'fit-quick' ? 'short' : 'full';
      navigate('workout');
      tick();
    } else if (name === 'fit-mode' && Object.hasOwn(modes, id)) {
      mode = id;
      render(true);
    } else if (name === 'fit-move-prev' || name === 'fit-move-next') {
      const entry = get().sessions[today()];
      if (!entry || entry.done || entry.activity !== 'moves' || !entry.selected.length) return;
      const next = Math.max(0, Math.min(entry.selected.length - 1, (entry.currentMove || 0) + (name === 'fit-move-next' ? 1 : -1)));
      changeProgram({ sessions: { ...get().sessions, [today()]: { ...entry, currentMove: next, restUntil: null } } });
    } else if (name === 'fit-rest-stop') {
      const entry = get().sessions[today()];
      if (entry && !entry.done && entry.activity === 'moves') changeProgram({ sessions: { ...get().sessions, [today()]: { ...entry, restUntil: null } } });
    } else if (name === 'fit-log') logSession();
    else if (name === 'fit-next' && validDate(button.dataset.date)) followUp(button.dataset.date);
    else if (name === 'fit-approval' && Object.hasOwn(movements, id)) {
      openModal(movements[id], `<form id="fitApprovalForm"><input type="hidden" name="id" value="${id}">
        <label class="field">توجيه المختص لهذه الحركة <textarea name="note" maxlength="240" required>${esc(get().approvals[id] || '')}</textarea></label>
        <label class="fit-check"><input type="checkbox" name="confirmed" required> المختص وافق على هذه الحركة وحدد طريقتها</label>
        <button class="btn primary" type="submit">حفظ الإذن</button>
        ${get().approvals[id] ? `<button class="btn outline" type="button" data-action="fit-revoke" data-id="${id}">إزالة الإذن</button>` : ''}</form>`);
    } else if (name === 'fit-revoke' && Object.hasOwn(movements, id)) {
      const approvals = { ...get().approvals };
      delete approvals[id];
      changeProgram({ approvals }, 'أُزيل الإذن من الخطة.');
    } else if (name === 'fit-week') {
      const step = Number(id);
      if (step === -1 && get().week > 1) changeProgram({ week: get().week - 1 }, 'تم تعديل الأسبوع.');
      if (step === 1 && get().week < stages.length && canAdvance()) {
        openModal('مراجعة التدرّج', `<form id="fitWeekForm"><label class="fit-check"><input type="checkbox" name="confirmed" required> راجعتُ التدرّج مع المختص، والحركة مستقرة والتعافي مناسب</label>
          <button class="btn primary" type="submit">انتقلي للأسبوع التالي</button></form>`);
      }
    } else if (name === 'fit-review-hold' && needsReview()) {
      openModal('مراجعة الأعراض', `<form id="fitHoldForm">
        <label class="fit-check"><input type="checkbox" name="confirmed" required> راجعتُ الأعراض مع مختصي وأكد أني أقدر أرجع للحركة ضمن التعليمات المسجّلة</label>
        <button class="btn primary" type="submit">حفظ المراجعة</button></form>`);
    } else if (name === 'fit-calendar') downloadCalendar();
  }

  const formIds = ['fitStartForm', 'fitBeforeForm', 'fitLogForm', 'fitNextForm', 'fitApprovalForm', 'fitScheduleForm', 'fitReminderForm', 'fitWeekForm', 'fitHoldForm', 'fitRestForm'];

  function submit(id, data) {
    if (!formIds.includes(id)) return false;
    const date = today();
    const sessions = get().sessions;
    const updateEntry = (date, patch, message) => changeProgram({ sessions: { ...sessions, [date]: { ...sessions[date], ...patch, changedAt: Date.now() } } }, message);
    if (id === 'fitRestForm') {
      const entry = sessions[date];
      if (entry && !entry.done && entry.activity === 'moves' && validNumber(data.seconds, 1, 600) && Number.isInteger(Number(data.seconds))) {
        updateEntry(date, { restUntil: Date.now() + Number(data.seconds) * 1000 }, 'بدأ مؤقت الراحة.');
        tick();
      } else toast('اختاري وقتًا من ثانية إلى ٦٠٠ ثانية.');
    }
    if (id === 'fitStartForm') startSession(data);
    if (id === 'fitBeforeForm' && pendingStart?.date === date && !sessions[date] && !needsReview() && validNumber(data.before, 0, 10)) {
      const { startActivity } = pendingStart;
      pendingStart = null;
      if (data.symptoms === 'on') {
        changeProgram({ sessions: { ...sessions, [date]: { day: planDay(), week: get().week, changedAt: Date.now(), mode: 'recovery', activity: 'rest',
          selected: [], startedAt: Date.now(), done: true, until: null, minutes: 0, effort: null,
          before: Number(data.before), after: null, next: null, symptoms: true, nextSymptoms: false } } },
          'سُجّلت الأعراض. اختاري الراحة وراجعي مختصك.');
      } else startActivity(Number(data.before));
    }
    if (id === 'fitLogForm' && sessions[date] && validNumber(data.minutes, 0, 300) &&
      (data.effort === '' || validNumber(data.effort, 1, 10)) && (data.after === '' || validNumber(data.after, 0, 10))) {
      updateEntry(date, { done: true, until: null, restUntil: null, minutes: Number(data.minutes), effort: data.effort === '' ? null : Number(data.effort),
        after: data.after === '' ? null : Number(data.after), symptoms: data.symptoms === 'on' }, 'انحفظت حصتك ♡');
    }
    if (id === 'fitNextForm' && validDate(data.date) && sessions[data.date]?.done && date >= dayOffset(data.date, 1) && validNumber(data.next, 0, 10)) {
      updateEntry(data.date, { next: Number(data.next), nextSymptoms: data.symptoms === 'on' }, 'انحفظت استجابتك.');
    }
    if (id === 'fitHoldForm' && needsReview() && data.confirmed === 'on') changeProgram({ reviewedAt: Date.now() }, 'انحفظت مراجعة المختص.');
    if (id === 'fitWeekForm' && get().week < stages.length && canAdvance() && data.confirmed === 'on') changeProgram({ week: get().week + 1 }, 'انحفظ الانتقال للأسبوع التالي.');
    if (id === 'fitApprovalForm' && Object.hasOwn(movements, data.id) && data.confirmed === 'on' && data.note?.trim()) {
      changeProgram({ approvals: { ...get().approvals, [data.id]: data.note.trim().slice(0, 240) } }, 'انحفظ توجيه المختص على جهازك.');
    }
    if (id === 'fitScheduleForm' && validNumber(data.day, 0, 6) && Number.isInteger(Number(data.day))) {
      const index = Number(data.day);
      changeProgram({ anchor: { date: sessions[date] ? dayOffset(date, 1) : date, index } },
        sessions[date] ? 'يبدأ الترتيب الجديد غدًا.' : 'يبدأ الترتيب الجديد اليوم.');
    }
    if (id === 'fitReminderForm' && (data.time === '' || validTime(data.time))) {
      changeProgram({ reminder: data.time, badges: data.badges === 'on' }, 'انحفظت تفضيلاتك.');
    }
    return true;
  }

  function preferences() {
    return `<section class="card feature-section"><h2>التذكير والمكافآت</h2>
      <form id="fitReminderForm" class="feature-form">
        <label class="field">وقت التذكير في أيام التمرين<input type="time" name="time" value="${get().reminder}"></label>
        <label class="fit-check"><input type="checkbox" name="badges" ${get().badges ? 'checked' : ''}> أظهري شاراتي الشخصية</label>
        <button class="btn primary small" type="submit">حفظ التفضيلات</button>
      </form>
      ${get().reminder ? '<p class="subtle">يظهر التنبيه داخل التطبيق وهو مفتوح. للتنبيه وهو مغلق، استوردي المواعيد إلى تطبيق تقويم يدعم التنبيهات. إذا عدّلتِ وقتك أو أيامك لاحقًا، احذفي المواعيد القديمة من التقويم قبل استيراد الجديدة.</p><button class="btn outline small" data-action="fit-calendar">تنزيل مواعيد التقويم</button>' : ''}
    </section>`;
  }

  function calendar() {
    if (!get().reminder) return '';
    const now = new Date();
    const nowStamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
    const anchor = get().anchor?.date || getState().settings.startDate;
    let date = anchor > today() ? anchor : today();
    if (date === today() && now.toTimeString().slice(0, 5) >= get().reminder) date = dayOffset(date, 1);
    const clock = get().reminder.replace(':', '') + '00';
    const events = [];
    for (let i = 0; i < 7; i++) {
      const eventDate = dayOffset(date, i);
      if (planDay(eventDate) === 6) continue;
      const compact = eventDate.replace(/-/g, '');
      events.push('BEGIN:VEVENT', 'UID:wejdan-fit-' + compact + '@wejdan-fit', 'DTSTAMP:' + nowStamp,
        'DTSTART:' + compact + 'T' + clock, 'DURATION:PT5M', 'RRULE:FREQ=WEEKLY',
        'SUMMARY:WEJDAN FIT', 'BEGIN:VALARM', 'TRIGGER:PT0M', 'ACTION:DISPLAY',
        'DESCRIPTION:WEJDAN FIT', 'END:VALARM', 'END:VEVENT');
    }
    return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//WEJDAN FIT//Workout Reminders//AR',
      ...events, 'END:VCALENDAR', ''].join('\r\n');
  }

  function downloadCalendar() {
    const contents = calendar();
    if (!contents) return;
    const url = URL.createObjectURL(new Blob([contents], { type: 'text/calendar;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'WEJDAN-FIT-reminders.ics';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
  }

  function tick() {
    const date = today();
    const timer = document.getElementById('starterClock');
    const entry = get().sessions[date];
    if (timer && entry?.until) {
      const left = Math.max(0, Math.ceil((entry.until - Date.now()) / 1000));
      timer.textContent = left ? Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0') :
        'انتهت الخمس دقائق. سجّلي ما سويتيه.';
    }
    const rest = document.getElementById('restClock');
    if (rest) {
      const remaining = entry?.restUntil ? Math.max(0, Math.ceil((entry.restUntil - Date.now()) / 1000)) : null;
      rest.textContent = remaining === null ? '' : remaining ? 'الراحة المتبقية: ' + Math.floor(remaining / 60) + ':' + String(remaining % 60).padStart(2, '0') : 'انتهى وقت الراحة.';
    }
    if (get().reminder && !entry && planDay() !== 6 && lastReminder !== date &&
      new Date().toTimeString().slice(0, 5) === get().reminder) {
      lastReminder = date;
      toast('موعدك مع الحركة. حتى خمس دقائق تكفي للبداية.');
    }
  }

  function progress() {
    const entries = sessionEntries();
    const from = dayOffset(today(), -6);
    const thisWeek = entries.filter(([date]) => date >= from && date <= today());
    const minutes = thisWeek.reduce((sum, [, e]) => sum + (e.minutes || 0), 0);
    const starts = thisWeek.filter(([, e]) => e.activity !== 'rest').length;
    const rests = thisWeek.filter(([, e]) => e.activity === 'rest').length;
    const movementDates = entries.filter(([, e]) => e.activity !== 'rest');
    const returned = movementDates.some(([date], i) => movementDates[i + 1] && dayNumber(date) - dayNumber(movementDates[i + 1][0]) >= 3);
    return `<section class="card feature-section"><h2>حركتك في آخر ٧ أيام</h2>
      <div class="grid three fit-stats"><div><strong>${fmt(starts)}</strong><span>بدايات حركة</span></div><div><strong>${fmt(minutes)}</strong><span>دقيقة حركة</span></div><div><strong>${fmt(rests)}</strong><span>أيام تعافٍ</span></div></div>
      ${get().badges ? `<div class="pills feature-section">${starts ? '<span class="tag good">أخذتِ خطوة هذا الأسبوع</span>' : ''}
        ${returned ? '<span class="tag good">رجعتِ بعد انقطاع</span>' : ''}</div>` : ''}
      <details class="feature-section"><summary>سجل الحركة والألم والجهد</summary>
      ${entries.length ? `<ul class="status-list">${entries.slice(0, 14).map(([date, entry]) => `<li class="entry"><div class="entry-main">
        <strong>${esc(prettyDate(date))} · ${days[entry.day].title}</strong>
        <span>${modes[entry.mode]} · ${entry.done ? 'مسجّلة' : 'بداية مسجّلة'} ${entry.minutes === null ? '' : '· ' + fmt(entry.minutes) + ' دقيقة'}</span>
        ${entry.activity === 'rest' ? '' : `<span>الجهد ${entry.effort ?? '—'} · الألم قبل ${entry.before ?? '—'} · بعد ${entry.after ?? '—'} · اليوم التالي ${entry.next ?? '—'}</span>`}
        ${worsened(entry) ? '<span>سُجّلت زيادة في الألم أو أعراض جديدة.</span>' : ''}</div>
        ${entry.done && entry.activity !== 'rest' && date < today() ? `<button class="btn-plain" data-action="fit-next" data-date="${esc(date)}">استجابة اليوم التالي</button>` : ''}</li>`).join('')}</ul>` : '<p class="subtle">تظهر هنا بداياتك وحصصك بعد تسجيلها.</p>'}</details>
    </section>`;
  }

  return { homeCard, workoutView, preferences, progress, action, submit, tick, calendar, canAdvance, planDay, needsReview };
}

window.FitRoutines = { createRoutines, restoreProgram, programDefaults };
})();

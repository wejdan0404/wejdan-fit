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

const toolsByMovement = {
  glute: 'كرسي ثابت', curl: 'كرسي ثابت', hip: 'دعم ثابت حسب التوجيه', heel: 'كرسي ثابت',
  scapula: 'كرسي ثابت', chair: 'الكرسي المرتفع المعتمد', knee: 'كرسي ثابت', pillow: 'وسادة وكرسي',
  ankle: 'كرسي ثابت', toes: 'كرسي ثابت', foot: 'كرسي ثابت', seated: 'كرسي بدعم'
};
// Public movement labels only. Personal workbook data and approvals stay off the repository.
const englishNames = {
  glute:'Seated glute squeeze', curl:'Seated hamstring curl (unresisted)',
  hip:'Supported standing hip extension, no load', heel:'Seated heel-dig isometric',
  scapula:'Seated scapula setting', reach:'Unloaded forward arm reach', elbowExtend:'Unweighted elbow extension',
  chair:'High-chair sit-to-stand', knee:'Seated knee extension, unresisted', pillow:'Seated pillow adduction isometric',
  elbowFlex:'Unweighted elbow flexion', ankle:'Seated ankle pumps', toes:'Seated toe raise / dorsiflexion',
  foot:'Seated foot awareness / tripod', seated:'Supported seated upright hold', walk:'Easy treadmill walk'
};
const hasMovement = id => Object.hasOwn(movements, id);
const voiceType = /^audio\/(?:webm|ogg|mp4|mpeg|wav|x-wav|aac|x-m4a|3gpp)$/;
const voiceData = value => typeof value === 'string' && value.length <= 165000 &&
  /^data:audio\/(?:webm|ogg|mp4|mpeg|wav|x-wav|aac|x-m4a|3gpp);base64,[A-Za-z0-9+/]+=*$/.test(value) ? value : '';
const modes = { full: 'كاملة', short: 'قصيرة', recovery: 'تعافٍ' };
const programDefaults = () => ({ week: 1, anchor: null, approvals: {}, sessions: {}, reviewedAt: null, reminder: '', badges: false, alternatives: {}, hints: {}, stageDecision: null });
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
  for (const [key, target] of Object.entries(raw.alternatives || {})) {
    const [day, from] = key.split(':');
    if (key === day + ':' + from && /^\d$/.test(day) && from !== target &&
        days[day]?.moves.includes(from) && days[day].moves.includes(target)) result.alternatives[key] = target;
  }
  for (const [id, entry] of Object.entries(raw.hints || {})) {
    if (!hasMovement(id) || !isObject(entry)) continue;
    const note = typeof entry.note === 'string' ? entry.note.trim().slice(0, 160) : '';
    const audio = voiceData(entry.audio);
    if (note || audio) result.hints[id] = { note, audio };
  }
  const decision = raw.stageDecision;
  if (validDate(decision?.date) && ['repeat', 'advance'].includes(decision.choice) &&
      Number.isInteger(decision.week) && stages[decision.week - 1]) result.stageDecision = decision;
  for (const [date, entry] of Object.entries(raw.sessions || {})) {
    if (!validDate(date) || !isObject(entry) || !Number.isInteger(entry.day) || !days[entry.day] || !Object.hasOwn(modes, entry.mode)) continue;
    if (entry.activity !== 'walk' && entry.activity !== 'rest' && entry.activity !== 'moves') continue;
    if (entry.activity === 'moves' && entry.mode === 'recovery') continue;
    const selected = Array.isArray(entry.selected) ? [...new Set(entry.selected.filter(id => days[entry.day].moves.includes(id)))] : [];
    const performance = Object.fromEntries(selected.flatMap(id => {
      const note = entry.performance?.[id];
      return typeof note === 'string' && note.trim() ? [[id, note.trim().slice(0, 180)]] : [];
    }));
    result.sessions[date] = {
      day: entry.day, mode: entry.mode, activity: entry.activity,
      week: Number.isInteger(entry.week) && entry.week >= 1 && entry.week <= stages.length ? entry.week : 1,
      changedAt: numberOrNull(entry.changedAt, 1, Number.MAX_SAFE_INTEGER),
      selected, performance,
      cursor: Number.isInteger(entry.cursor) && entry.cursor >= 0 && entry.cursor <= selected.length ? entry.cursor : 0,
      pausedAt: entry.done ? null : numberOrNull(entry.pausedAt, 1, Number.MAX_SAFE_INTEGER),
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
  const planAnchor = () => get().anchor || { date: getState().settings.startDate, index: 0 };
  let mode = 'full';
  let lastReminder = '';
  let voiceDraft = '';
  let recording = null;
  let voiceRequest = 0;
  let readingVoice = false;

  function planDay(date = today()) {
    const anchor = planAnchor();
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
    const date = today();
    const latest = sessionEntries().find(([sessionDate, entry]) =>
      sessionDate <= date && entry.activity === 'moves' && (!entry.done || entry.minutes !== 0));
    if (!latest || latest[0] === date) return false;
    const [, entry] = latest;
    return entry.week === get().week && entry.done && entry.minutes > 0 &&
      entry.before !== null && entry.after !== null && entry.next !== null && !worsened(entry) && !needsReview();
  }

  function approvedFor(day, variant) {
    if (variant === 'recovery' || needsReview()) return [];
    return days[day].moves.filter(id => get().approvals[id]);
  }

  function prepDetails(index, variant) {
    const available = approvedFor(index, variant);
    const matching = sessionEntries().filter(([, entry]) =>
      entry.day === index && entry.mode === variant && entry.activity !== 'rest' && entry.done && entry.minutes > 0)
      .slice(0, 5).map(([, entry]) => entry.minutes);
    const estimate = matching.length ? fmt(Math.round(matching.reduce((sum, minutes) => sum + minutes, 0) / matching.length)) +
      ' دقيقة حركة في المتوسط (' + fmt(matching.length) + ' من حصصك)' :
      variant === 'short' ? '٥ دقائق كبداية اختيارية' :
      variant === 'recovery' ? 'اختاري مدة التعافي المناسبة لك' : 'ما فيه مدة ثابتة: تُسجّل المدة الفعلية حسب الحركات والراحة والإحماء والاستطالة';
    const equipment = [...new Set(available.map(id => toolsByMovement[id]).filter(Boolean))];
    return `<div class="feature-section"><h3>قبل ما تبدين</h3><p>${estimate}</p>
      <p class="subtle">${equipment.length ? 'جهّزي حسب الحركات المعتمدة: ' + equipment.join('، ') :
        available.length ? 'راجعي توجيه المختص للحركات المختارة.' : 'تظهر الأدوات بعد اعتماد حركات هذه الحصة.'}</p></div>`;
  }

  function workoutOutline(index, variant) {
    if (index === 6 || variant === 'recovery') return '';
    const day = days[index];
    const slots = variant === 'short' ? day.moves : [...day.moves, ...day.deferred].slice(0, 5);
    return `<section class="feature-section workout-outline" aria-label="ترتيب حصة اليوم">
      <h3>ترتيب حصة اليوم</h3>
      <p class="subtle">إحماء ← التمارين ← استطالة. عناوين التجهيز ليست تعليمات للبدء؛ نعرض ما هو متاح ونميّز المؤجل.</p>
      <ol class="status-list">${slots.map((id, i) => {
        if (!hasMovement(id)) return `<li class="entry"><div class="entry-main"><strong>${fmt(i + 1)}. ${esc(id)}</strong><span>مؤجل · ليس ضمن الحركات المتاحة للبدء</span></div></li>`;
        return `<li><details class="movement-option"><summary><strong>${fmt(i + 1)}. ${esc(movements[id])}</strong>
          <span class="subtle"> · ${get().approvals[id] && !needsReview() ? 'إذن محفوظ' : 'تحتاج مراجعة'}</span></summary>
          <p lang="en" dir="ltr">${esc(englishNames[id])}</p>
          <p>الأدوات: ${esc(toolsByMovement[id] || 'تحدَّد مع طريقة الأداء المعتمدة')}</p>
          <p class="subtle">${get().approvals[id] ? 'الطريقة والجرعة المعتمدة: ' + esc(get().approvals[id]) : 'الشرح التطبيقي، الجولات، العدّات والراحة: ما تُعرض كجرعة شخصية قبل المراجعة.'}</p>
          <p class="subtle">ما فيه فيديو مطابق متحقق منه في نسخة المعاينة الحالية.</p>
          <button class="btn-plain" data-action="fit-approval" data-id="${id}" type="button">${get().approvals[id] ? 'تعديل الإذن' : 'تسجيل إذن المختص'}</button>
        </details></li>`;
      }).join('')}</ol>
      ${variant === 'full' && slots.length < 5 ? '<p class="subtle">باقي خانات الحصة غير مكتملة في المصدر؛ ما أضفنا حركات غير موثقة.</p>' : ''}
    </section>`;
  }

  function hintLine(id) {
    const hint = get().hints[id];
    if (!hint) return '';
    return `${hint.note ? `<p class="subtle">${esc(hint.note)}</p>` : ''}
      ${hint.audio ? `<audio class="movement-audio" controls preload="none" src="${esc(hint.audio)}" aria-label="تذكير صوتي"></audio>`
      : hint.note ? `<button class="btn-plain" type="button" data-action="fit-speak" data-id="${id}">اسمعي التذكير</button>` : ''}`;
  }

  function hintForm(id) {
    const hint = get().hints[id];
    voiceDraft = hint?.audio || '';
    openModal('تذكير الحركة', `<form id="fitHintForm" class="feature-form">
      <input name="id" value="${id}" type="hidden">
      <label class="field">ملاحظتك لـ «${movements[id]}»<textarea name="note" maxlength="160">${esc(hint?.note || '')}</textarea></label>
      <div class="actions-row"><button class="btn secondary small" type="button" data-action="fit-record">سجّلي بصوتك</button>
        <button class="btn outline small" type="button" data-action="fit-record-stop">أنهي التسجيل</button>
        <button class="btn-plain" type="button" data-action="fit-record-remove">احذفي المقطع</button></div>
      <p class="subtle" id="fitVoiceStatus" role="status">${hint?.audio ? 'فيه تذكير صوتي محفوظ.' : 'تسجيل قصير حتى ٨ ثوانٍ.'}</p>
      <button class="btn primary" type="submit">حفظ التذكير</button></form>`);
  }

  function voiceStatus(message) {
    const node = document.getElementById('fitVoiceStatus');
    if (node) node.textContent = message;
  }

  async function recordHint() {
    if (recording || readingVoice) return;
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder !== 'function') {
      return voiceStatus('التسجيل الصوتي غير متاح في هذا المتصفح. تقدرين تحفظين تذكيرًا مكتوبًا.');
    }
    const form = document.getElementById('fitHintForm');
    const request = ++voiceRequest;
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!form?.isConnected || request !== voiceRequest) {
        stream.getTracks().forEach(track => track.stop());
        return;
      }
      const format = ['audio/webm', 'audio/mp4', 'audio/ogg'].find(type => MediaRecorder.isTypeSupported(type));
      const recorder = new MediaRecorder(stream, { audioBitsPerSecond: 32000, ...(format ? { mimeType: format } : {}) });
      recording = recorder;
      const chunks = [];
      recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
      const started = Date.now();
      let timer;
      const cleanUp = () => {
        clearInterval(timer);
        stream.getTracks().forEach(track => track.stop());
        if (recording === recorder) recording = null;
      };
      recorder.onstop = () => {
        cleanUp();
        if (!form.isConnected || request !== voiceRequest) return;
        const type = (recorder.mimeType || chunks[0]?.type || '').split(';')[0];
        const clip = new Blob(chunks, { type });
        if (!voiceType.test(type) || !clip.size || clip.size > 120000) return voiceStatus('ما قدرنا نحفظ المقطع. جرّبي تسجيلًا أقصر.');
        const reader = new FileReader();
        readingVoice = true;
        reader.onloadend = () => { readingVoice = false; };
        reader.onload = () => {
          if (form.isConnected && request === voiceRequest) {
            voiceDraft = voiceData(reader.result);
            voiceStatus('المقطع جاهز للحفظ مع تذكيرك.');
          }
        };
        reader.onerror = () => voiceStatus('تعذّرت قراءة المقطع.');
        reader.readAsDataURL(clip);
      };
      recorder.onerror = () => {
        cleanUp();
        voiceStatus('تعذّر التسجيل الصوتي.');
      };
      recorder.start();
      timer = setInterval(() => {
        if ((!form.isConnected || request !== voiceRequest || Date.now() - started >= 8000) && recorder.state === 'recording') {
          recorder.stop();
        }
      }, 200);
      voiceStatus('نسجّل الآن… تقدرين توقفينه أو تنتظرين ٨ ثوانٍ.');
    } catch (_) {
      stream?.getTracks().forEach(track => track.stop());
      recording = null;
      if (form?.isConnected && request === voiceRequest) voiceStatus('تعذّر استخدام الميكروفون. تقدرين تحفظين تذكيرًا مكتوبًا.');
    }
  }

  function activeMoves(session) {
    const id = session.selected[session.cursor || 0];
    if (!id) return '<p class="subtle">وصلتِ لنهاية الحركات المحددة. سجّلي اللي سويتيه.</p>';
    if (needsReview() || !session.selected.every(move => get().approvals[move])) {
      return '<p class="subtle">تقدرين تحفظين اللي سويتيه من التسجيل. متابعة الحركات تحتاج مراجعة الموافقات.</p>';
    }
    return `<div class="feature-section"><p class="subtle">الحركة ${fmt((session.cursor || 0) + 1)} من ${fmt(session.selected.length)}</p>
      <h3>${movements[id]}</h3><p>${esc(get().approvals[id])}</p>${hintLine(id)}
      ${session.pausedAt ? '' : '<button type="button" class="btn secondary small" data-action="fit-check-movement">تمت الحركة، تابعي</button>'}</div>`;
  }

  function progressByMovement() {
    const history = new Map();
    for (const [date, entry] of sessionEntries()) {
      if (!entry.done || !(entry.minutes > 0)) continue;
      for (const [id, note] of Object.entries(entry.performance || {})) {
        if (!history.has(id)) history.set(id, []);
        history.get(id).push([date, note]);
      }
    }
    return `<details class="feature-section"><summary>وش تطوّر في أدائي؟</summary>${history.size ?
      `<ul class="status-list">${[...history].map(([id, notes]) => {
        const [[latestDate, latest]] = notes;
        const [firstDate, first] = notes.at(-1);
        return `<li class="meal-list-item"><strong>${movements[id]}</strong>
          <p>آخر ملاحظة · ${esc(prettyDate(latestDate))} · ${esc(latest)}</p>
          ${notes.length > 1 ? `<p class="subtle">أول ملاحظة · ${esc(prettyDate(firstDate))} · ${esc(first)}</p>` : ''}</li>`;
      }).join('')}</ul>` : '<p class="subtle">ضيفي ملاحظة عن التحكم أو الثقة في الحركة وقت تسجيل الحصة.</p>'}</details>`;
  }

  function hasSessionApproval(activity, selected) {
    const approvals = get().approvals;
    if (activity === 'walk') return Boolean(approvals.walk);
    return selected.length > 0 && selected.every(id => Boolean(approvals[id]));
  }

  function homeCard() {
    const entry = get().sessions[today()];
    const day = entry?.day ?? planDay();
    return `<section class="card plan-hero feature-section" aria-labelledby="homePlan"><div class="card-header">
      <div><h2 id="homePlan">تمرين اليوم</h2><span class="card-sub">اليوم ${fmt(day + 1)} · الأسبوع ${fmt(get().week)} من ٢٤</span></div>
      ${entry ? '<span class="tag good">سجّلتِ خطوة اليوم</span>' : ''}</div>
      <h3>${days[day].title}</h3>
      <div class="actions-row"><button class="btn primary" data-action="fit-quick">${entry && !entry.done ? 'ارجعي لحصتك' : day === 6 ? 'خيارات التعافي' : 'ابدئي بخمس دقائق'}</button>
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
    const yesterday = dayOffset(date, -1);
    const previous = get().sessions[yesterday];
    const count = variant === 'short' ? 1 : 2;
    const sessionBlocked = session && !session.done && session.activity !== 'rest' &&
      (needsReview() || !hasSessionApproval(session.activity, session.selected));
    const showNotes = session && !session.done && session.activity === 'moves' && !sessionBlocked;
    const pending = !session && sessionEntries().find(([date, item]) => date < today() && !item.done && item.activity !== 'rest');
    return `${pageHeader('تماريني', 'ستة أيام بتقسيم ثابت ويوم تعافٍ، مع مساحة لتعديل مناسب لطاقتك.')}
    ${canLog(yesterday) ? `<div class="alert feature-section">
      <div>بداية حصة أمس محفوظة. تقدرين تسجّلين اللي سويتيه.</div><button class="btn secondary small" data-action="fit-log" data-date="${yesterday}">أكملي تسجيل حصة أمس</button></div>` : ''}
    ${previous?.done && previous.activity !== 'rest' && previous.next === null && !previous.nextSymptoms ? `<div class="alert feature-section">
      <div>كيف كان جسمك اليوم بعد حصة أمس؟</div><button class="btn secondary small" data-action="fit-next" data-date="${yesterday}">سجّلي استجابة اليوم التالي</button></div>` : ''}
    ${needsReview() ? '<div class="alert warn feature-section"><div>سجّلتِ زيادة في الألم أو أعراضًا جديدة. اختاري الراحة وراجعي مختصك قبل استئناف الحركة.</div><button class="btn secondary small" data-action="fit-review-hold">سجّلي نتيجة المراجعة</button></div>' : ''}
    ${pending ? `<div class="alert feature-section"><div>فيه حصة سابقة بدأتيها بدون تسجيل نهائي.</div>
      <button class="btn secondary small" data-action="fit-log" data-date="${pending[0]}">كمّلي تسجيلها</button></div>` : ''}
    <div class="grid two feature-grid">
      <section class="card"><div class="card-header"><div><h2>${day.title}</h2><span class="card-sub">اليوم ${fmt(index + 1)} من ٧</span></div></div>
      ${index < 6 && !session ? `<div class="pills variant-options">${Object.entries(modes).map(([key, label]) =>
        `<button class="pill ${variant === key ? 'active' : ''}" data-action="fit-mode" data-id="${key}" aria-pressed="${variant === key}">${label}</button>`).join('')}</div>` : ''}
      <p>${day.limit}</p>
      ${index < 6 && variant !== 'recovery' && !session ? `<p class="subtle">${get().week <= 2 ? 'هذه المرحلة بوزن الجسم فقط، بدون أوزان أو أشرطة.' : 'الحمل لا يتغير تلقائيًا. راجعي أي تغيير قبل اعتماده.'}</p>
        ${canAdvance() && get().week < stages.length ? '<div class="actions-row"><button class="btn outline small" data-action="fit-repeat-stage">خلّي حصة الأسبوع مثل ما هي</button><button class="btn secondary small" data-action="fit-week" data-id="1">راجعي التعديل المقترح للحصص الجاية</button></div>' : ''}` : ''}
      ${sessionBlocked ? '<p class="alert warn">الحصة موقوفة بسبب الإذن الحالي أو مراجعة الأعراض. تقدرين تسجّلين اللي سويتيه.</p>' : ''}
      ${session ? `<p class="subtle">${modes[variant]} · ${session.done ? 'سُجّلت' : 'بدأتِ الحصة'}${session.minutes === null ? '' : ' · ' + fmt(session.minutes) + ' دقيقة'}</p>
        ${!session.done && session.until && !sessionBlocked ? '<output class="timer-num num" id="starterClock" aria-label="الوقت المتبقي"></output>' : ''}
        ${showNotes ? activeMoves(session) : ''}
        <div class="actions-row">${!session.done && !sessionBlocked ? `<button class="btn secondary" data-action="${session.pausedAt ? 'fit-resume' : 'fit-pause'}">
          ${session.pausedAt ? 'كمّلي من مكانك' : 'وقّفي مؤقتًا'}</button>` : ''}
        ${session.activity !== 'rest' ? `<button class="btn primary" data-action="fit-log" data-date="${date}">${session.done ? 'تعديل التسجيل' : 'إنهاء وتسجيل الحصة'}</button>` : ''}</div>` :
        `<p class="subtle">${variant === 'full' ? 'استهدفي مدة جدولك ضمن ما وافق عليه المختص. الأيام ٥ و٦ أخف.' : variant === 'short' ? 'خمس دقائق كبداية اختيارية. تقدرين توقفين قبلها وتسجّلين اللي سويتيه.' : 'تقدرين تختارين الراحة أو مشيًا خفيفًا إذا كان مسموحًا لك.'}</p>
        ${prepDetails(index, variant)}
        ${workoutOutline(index, variant)}
        <form id="fitStartForm">
          ${unlocked.length ? `<fieldset class="fit-fieldset"><legend>اختاري حتى ${fmt(count)} من الحركات المصرّح بها</legend>
            ${unlocked.map(id => {
              const alternative = get().alternatives[index + ':' + id];
              return `<div class="movement-option"><label class="fit-check"><input type="checkbox" name="move-${id}">${movements[id]}</label>
                ${hintLine(id)}${unlocked.includes(alternative) ? `<button class="btn-plain" type="button" data-action="fit-apply-alternative"
                  data-id="${id}">اختاري بدلها «${movements[alternative]}»</button>` : ''}</div>`;
            }).join('')}</fieldset>
            <button class="btn primary" type="submit" name="activity" value="moves">ابدئي بالحركات المختارة</button>` : ''}
          ${walkReady ? '<button class="btn secondary" type="submit" name="activity" value="walk">ابدئي مشيًا خفيفًا</button>' : ''}
          ${index < 6 && variant !== 'recovery' && !unlocked.length ? '<button class="btn primary" type="button" data-action="fit-start-info">ابدئي الحصة</button>' : ''}
        </form>`}
      </section>
      <section class="card"><h2>أيام الأسبوع</h2><ol class="plan-days">${days.map((item, i) =>
        `<li ${i === index ? 'aria-current="step"' : ''}>${item.title} ${i === index ? '<span class="tag">اليوم</span>' : ''}</li>`).join('')}</ol>
        <details><summary>فاتك يوم؟ عدّلي الجدول</summary><p class="subtle">تقدرين تكمّلين اليوم بجدوله الحالي أو تبدئين من أي يوم في التقسيم. سجلّك يبقى محفوظ.</p>
        <form id="fitScheduleForm"><label class="field">ابدئي من<select name="day">${days.map((item, i) => `<option value="${i}">${item.title}</option>`).join('')}</select></label>
          <button class="btn secondary small" type="submit">حفظ ترتيب الأسبوع</button></form></details>
      </section>
      <section class="card"><h2>حالة الحركات</h2><p class="subtle">سجّلي الحركة فقط بعد موافقة المختص تحديدًا، مع وضعيتها ومدى الحركة والجرعة التي حددها. الأوزان والأشرطة خارج اقتراحات التطبيق.</p>
        <ul class="status-list">${[...day.moves, 'walk'].map(id => `<li class="entry"><div class="entry-main"><strong>${movements[id]}</strong>
          <span>${get().approvals[id] ? 'مسموحة بحسب الإذن الذي سجّلتِه' : 'تحتاج مراجعة'}</span></div>
          <div class="actions-row"><button class="btn-plain" data-action="fit-approval" data-id="${id}">${get().approvals[id] ? 'تعديل الإذن' : 'تسجيل إذن المختص'}</button>
          ${get().approvals[id] ? `<button class="btn-plain" data-action="fit-hint" data-id="${id}">تذكير الحركة</button>` : ''}
          ${approvedFor(index, 'full').includes(id) && approvedFor(index, 'full').length > 1 ? `<button class="btn-plain" data-action="fit-alternative" data-id="${id}">حددي بديلًا</button>` : ''}</div></li>`).join('')}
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
    if (activity === 'moves' && (!selected.length || selected.length > (variant === 'short' ? 1 : 2) ||
      ['curl', 'heel'].every(id => selected.includes(id)) || ['chair', 'knee'].every(id => selected.includes(id)))) {
      return toast('اختاري عدد الحركات المسموح، وواحدة فقط من الحركات البديلة.');
    }
    if (activity === 'walk' && (!get().approvals.walk || needsReview())) return;
    const startActivity = before => {
      if (activity === 'moves' && !selected.every(id => approvedFor(index, variant).includes(id))) return toast('راجعي اعتماد الحركات أولًا.');
      if (activity === 'walk' && (!get().approvals.walk || needsReview())) return toast('راجعي اعتماد المشي أولًا.');
      if (index !== planDay()) return toast('تغيّر ترتيب التمرين، اختاري الحصة مرة ثانية.');
      const now = Date.now();
      const entry = { cursor: 0, pausedAt: null, performance: {}, day: index, week: get().week, changedAt: now, mode: activity === 'rest' ? 'recovery' : variant, activity,
        selected: activity === 'moves' ? selected : [], startedAt: now,
        until: variant === 'short' && activity !== 'rest' ? now + 300000 : null,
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
    pendingStart = { date, activity, selected, startActivity };
  }

  let pendingStart = null;
  function painField(label, name, value, required = false) {
    return `<label class="field">${label} (٠–١٠)<input type="number" inputmode="numeric" name="${name}" min="0" max="10" step="1" value="${value ?? ''}" ${required ? 'required' : ''}></label>`;
  }

  function canLog(date) {
    if (!validDate(date) || date > today()) return false;
    const entry = get().sessions[date];
    return Boolean(entry && entry.activity !== 'rest' && (!entry.done || date === today()));
  }

  function logSession(date) {
    if (!canLog(date)) return;
    const entry = get().sessions[date];
    openModal('سجّلي حصتك', `<form id="fitLogForm" class="feature-form">
      <input type="hidden" name="date" value="${esc(date)}">
      <p class="subtle">${esc(prettyDate(date))}</p><div class="form-grid">
      <label class="field">دقائق الحركة الفعلية<input type="number" name="minutes" min="0" max="300" required value="${entry.minutes ?? ''}" inputmode="numeric"></label>
      <label class="field">الجهد (١–١٠)<input type="number" name="effort" min="1" max="10" value="${entry.effort ?? ''}" inputmode="numeric"></label>
      ${painField('الألم بعد الحصة', 'after', entry.after)}</div>
      ${entry.selected.map(id => `<label class="field">ملاحظة أدائك · ${movements[id]}
        <textarea name="note-${id}" maxlength="180" placeholder="كيف كان التحكم أو ثقتك في الحركة؟">${esc(entry.performance?.[id] || '')}</textarea></label>`).join('')}
      <label class="fit-check"><input name="symptoms" type="checkbox" ${entry.symptoms ? 'checked' : ''}> لاحظت أعراضًا جديدة أثناء الحصة أو بعدها</label>
      <button class="btn primary block" type="submit">احفظي اللي سويتيه</button></form>`);
  }

  function followUp(date) {
    const entry = get().sessions[date];
    const followUpDate = dayOffset(date, 1);
    if (!entry?.done || entry.activity === 'rest' || today() < followUpDate) return;
    openModal('استجابة اليوم التالي', `<form id="fitNextForm">
      <input type="hidden" name="date" value="${esc(date)}">
      <p class="subtle">الحصة <time datetime="${esc(date)}">${esc(prettyDate(date))}</time> · المتابعة عن يوم <time datetime="${esc(followUpDate)}">${esc(prettyDate(followUpDate))}</time></p>
      ${painField('الألم في اليوم التالي', 'next', entry.next, true)}
      <label class="fit-check"><input name="symptoms" type="checkbox" ${entry.nextSymptoms ? 'checked' : ''}> ظهرت أعراض جديدة</label>
      <button class="btn primary block" type="submit">حفظ الاستجابة</button></form>`);
  }

  function action(name, button) {
    const id = button.dataset.id;
    if (name === 'fit-open' || name === 'fit-quick') {
      mode = name === 'fit-quick' ? 'short' : 'full';
      navigate('workout');
      tick();
    } else if (name === 'fit-start-info') {
      openModal('قبل ما تبدين', '<p>تقدرين تتصفحين تفاصيل التمارين الآن. بدء الحركات يحتاج تسجيل الإذن للحركة نفسها ومراجعة أي أعراض مسجلة، بدون تغيير جدولك.</p><button class="btn primary" type="button" data-action="close-modal">ارجعي للتمارين</button>');
    } else if (name === 'fit-mode' && Object.hasOwn(modes, id)) {
      mode = id;
      render(true);
    } else if (name === 'fit-log') logSession(validDate(button.dataset.date) ? button.dataset.date : today());
    else if (['fit-pause', 'fit-resume', 'fit-check-movement'].includes(name)) {
      const entry = get().sessions[today()];
      if (!entry || entry.done || needsReview() || !hasSessionApproval(entry.activity, entry.selected)) return;
      const next = { ...entry };
      if (name === 'fit-pause' && !entry.pausedAt) next.pausedAt = Date.now();
      else if (name === 'fit-resume' && entry.pausedAt) {
        next.pausedAt = null;
        if (entry.until) next.until = entry.until + (Date.now() - entry.pausedAt);
      } else if (name === 'fit-check-movement' && !entry.pausedAt && (entry.cursor || 0) < entry.selected.length) {
        next.cursor = (entry.cursor || 0) + 1;
      } else return;
      changeProgram({ sessions: { ...get().sessions, [today()]: next } });
    } else if (name === 'fit-prep' || name === 'fit-warmup') {
      const session = get().sessions[today()];
      const day = session?.day ?? planDay();
      const variant = session?.mode || (day === 6 ? 'recovery' : mode);
      const available = approvedFor(day, variant);
      openModal(name === 'fit-prep' ? 'جهّزي لحصتك' : 'حركات البداية المعتمدة', `${prepDetails(day, variant)}
        ${name === 'fit-warmup' && available.length ? `<ul class="status-list">${available.map(move =>
          `<li class="meal-list-item"><strong>${movements[move]}</strong><p>${esc(get().approvals[move])}</p></li>`).join('')}</ul>` : ''}
        <button class="btn primary" data-action="close-modal" type="button">الرجوع للحصة</button>`);
    } else if (name === 'fit-hint' && hasMovement(id) && get().approvals[id]) hintForm(id);
    else if (name === 'fit-record') recordHint();
    else if (name === 'fit-record-stop' && recording?.state === 'recording') recording.stop();
    else if (name === 'fit-record-remove') {
      voiceRequest += 1;
      if (recording?.state === 'recording') recording.stop();
      voiceDraft = '';
      voiceStatus('حُذف المقطع من التذكير الحالي.');
    } else if (name === 'fit-speak' && get().approvals[id] && get().hints[id]?.note) {
      if (!window.speechSynthesis || typeof SpeechSynthesisUtterance !== 'function') return toast('القراءة الصوتية غير متاحة على هذا الجهاز.');
      const voice = window.speechSynthesis.getVoices().find(item => item.localService && /^ar(?:-|_)/i.test(item.lang));
      if (!voice) return toast('ما فيه صوت عربي محلي متاح. تقدرين تسجلين الملاحظة بصوتك.');
      const utterance = new SpeechSynthesisUtterance(get().hints[id].note);
      utterance.lang = voice.lang;
      utterance.voice = voice;
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(utterance);
    } else if (name === 'fit-alternative' && hasMovement(id)) {
      const index = get().sessions[today()]?.day ?? planDay();
      const allowed = approvedFor(index, 'full');
      if (!allowed.includes(id)) return;
      const current = get().alternatives[index + ':' + id];
      openModal('بديل معتمد لليوم نفسه', `<form id="fitAlternativeForm" class="feature-form">
        <input type="hidden" name="id" value="${id}">
        <label class="field">إذا ما قدرتِ على «${movements[id]}»<select name="target">
          <option value="">بدون بديل</option>${allowed.filter(move => move !== id).map(move =>
            `<option value="${move}" ${move === current ? 'selected' : ''}>${movements[move]}</option>`).join('')}</select></label>
        <button class="btn primary" type="submit">حفظ البديل</button></form>`);
    } else if (name === 'fit-apply-alternative' && !get().sessions[today()]) {
      const allowed = approvedFor(planDay(), mode);
      const swap = get().alternatives[planDay() + ':' + id];
      if (!allowed.includes(id) || !allowed.includes(swap)) return;
      const form = document.getElementById('fitStartForm');
      const from = form?.elements.namedItem('move-' + id);
      const to = form?.elements.namedItem('move-' + swap);
      if (from && to) {
        from.checked = false;
        to.checked = true;
        if (mode === 'short') allowed.filter(move => move !== swap).forEach(move => {
          form.elements.namedItem('move-' + move).checked = false;
        });
        for (const pair of [['curl', 'heel'], ['chair', 'knee']]) {
          if (pair.includes(swap)) {
            const incompatible = form.elements.namedItem('move-' + pair.find(move => move !== swap));
            if (incompatible) incompatible.checked = false;
          }
        }
        to.focus();
        toast('اختير البديل المعتمد.');
      }
    } else if (name === 'fit-repeat-stage') {
      changeProgram({ stageDecision: { choice: 'repeat', week: get().week, date: today() } }, 'انحفظ قرار تكرار الأسبوع.');
    } else if (name === 'fit-next' && validDate(button.dataset.date)) followUp(button.dataset.date);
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
      if (step === 1 && get().week < stages.length) {
        const ready = canAdvance();
        openModal('مراجعة قبل المرحلة الجاية', `<form id="fitWeekForm" class="feature-form">
          <p><strong>الأسبوع الحالي · ${fmt(get().week)}</strong> · ${stages[get().week - 1]}</p>
          <p><strong>الأسبوع التالي · ${fmt(get().week + 1)}</strong> · ${stages[get().week]}</p>
          ${get().week === 2 ? '<p class="subtle">أي حمل جديد يحتاج اعتماد المختص للحركة بالتحديد.</p>' : ''}
          ${ready ? '<label class="fit-check"><input type="checkbox" name="confirmed" required> راجعتُ التدرّج مع المختص، والحركة مستقرة والتعافي مناسب</label><button class="btn primary" type="submit">ابدئي الأسبوع التالي</button>' :
            '<p class="subtle">يُفتح الانتقال بعد تسجيل الحركة ومراجعة الاستجابة قبلها وبعدها وفي اليوم التالي.</p>'}
          <button class="btn outline" data-action="fit-repeat-stage" type="button">كرري هذا الأسبوع</button></form>`);
      }
    } else if (name === 'fit-review-hold' && needsReview()) {
      openModal('مراجعة الأعراض', `<form id="fitHoldForm">
        <label class="fit-check"><input type="checkbox" name="confirmed" required> راجعتُ الأعراض مع مختصي وأكد أني أقدر أرجع للحركة ضمن التعليمات المسجّلة</label>
        <button class="btn primary" type="submit">حفظ المراجعة</button></form>`);
    } else if (name === 'fit-calendar') downloadCalendar();
  }

  const formIds = ['fitStartForm', 'fitBeforeForm', 'fitLogForm', 'fitNextForm', 'fitApprovalForm', 'fitScheduleForm', 'fitReminderForm', 'fitWeekForm', 'fitHoldForm', 'fitHintForm', 'fitAlternativeForm'];

  function submit(id, data) {
    if (!formIds.includes(id)) return false;
    const date = today();
    const sessions = get().sessions;
    const updateEntry = (date, patch, message) => {
      const previous = sessions[date];
      const entry = { ...previous, ...patch };
      if (['before', 'after', 'next', 'symptoms', 'nextSymptoms'].some(key => entry[key] !== previous[key])) {
        entry.changedAt = Date.now();
      }
      changeProgram({ sessions: { ...sessions, [date]: entry } }, message);
    };
    if (id === 'fitStartForm') startSession(data);
    if (id === 'fitBeforeForm' && pendingStart?.date === date && !sessions[date] && !needsReview() && validNumber(data.before, 0, 10)) {
      const { activity, selected, startActivity } = pendingStart;
      pendingStart = null;
      if (data.symptoms === 'on') {
        changeProgram({ sessions: { ...sessions, [date]: { day: planDay(), week: get().week, changedAt: Date.now(), mode: 'recovery', activity: 'rest',
          selected: [], startedAt: Date.now(), done: true, until: null, minutes: 0, effort: null,
          before: Number(data.before), after: null, next: null, symptoms: true, nextSymptoms: false } } },
          'سُجّلت الأعراض. اختاري الراحة وراجعي مختصك.');
      } else if (hasSessionApproval(activity, selected)) {
        startActivity(Number(data.before));
      } else {
        closeModal();
        toast('تغيّر إذن هذه الحصة. راجعي خيارات الحركة المتاحة.');
      }
    }
    if (id === 'fitLogForm') {
      const logDate = data.date === undefined ? date : data.date;
      const entry = validDate(logDate) && logDate <= date && sessions[logDate];
      if (entry && canLog(logDate) && validNumber(data.minutes, 0, 300) &&
          (data.effort === '' || validNumber(data.effort, 1, 10)) && (data.after === '' || validNumber(data.after, 0, 10))) {
        const performance = Object.fromEntries(entry.selected.flatMap(move => {
          const note = String(data['note-' + move] || '').trim().slice(0, 180);
          return note ? [[move, note]] : [];
        }));
        updateEntry(logDate, { done: true, until: null, pausedAt: null, performance, minutes: Number(data.minutes),
          effort: data.effort === '' ? null : Number(data.effort), after: data.after === '' ? null : Number(data.after),
          symptoms: data.symptoms === 'on' }, 'انحفظت حصتك ♡');
      }
    }
    if (id === 'fitHintForm' && hasMovement(data.id) && get().approvals[data.id]) {
      if (recording || readingVoice) { toast('انتظري انتهاء التسجيل الصوتي.'); return true; }
      const note = String(data.note || '').trim().slice(0, 160);
      const hints = { ...get().hints };
      if (note || voiceDraft) hints[data.id] = { note, audio: voiceDraft };
      else delete hints[data.id];
      changeProgram({ hints }, 'انحفظ تذكير الحركة.');
    }
    if (id === 'fitAlternativeForm') {
      const index = sessions[date]?.day ?? planDay();
      const allowed = approvedFor(index, 'full');
      if (allowed.includes(data.id) && (data.target === '' || (allowed.includes(data.target) && data.target !== data.id))) {
        const key = index + ':' + data.id;
        const alternatives = { ...get().alternatives };
        if (data.target) alternatives[key] = data.target;
        else delete alternatives[key];
        changeProgram({ alternatives }, 'انحفظ اختيار البديل.');
      }
    }
    if (id === 'fitNextForm' && validDate(data.date) && sessions[data.date]?.done && date >= dayOffset(data.date, 1) && validNumber(data.next, 0, 10)) {
      updateEntry(data.date, { next: Number(data.next), nextSymptoms: data.symptoms === 'on' }, 'انحفظت استجابتك.');
    }
    if (id === 'fitHoldForm' && needsReview() && data.confirmed === 'on') changeProgram({ reviewedAt: Date.now() }, 'انحفظت مراجعة المختص.');
    if (id === 'fitWeekForm' && get().week < stages.length && canAdvance() && data.confirmed === 'on') {
      const week = get().week + 1;
      changeProgram({ week, stageDecision: { week, choice: 'advance', date } }, 'انحفظ الانتقال للأسبوع التالي.');
    }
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
      ${get().reminder ? '<p class="subtle">يظهر التذكير وأنتِ على شاشة التطبيق في أول ٣٠ دقيقة من الموعد. للتنبيه وهو مغلق، استوردي المواعيد إلى تطبيق تقويم يدعم التنبيهات. إذا عدّلتِ وقتك أو أيامك لاحقًا، احذفي المواعيد القديمة من التقويم قبل استيراد الجديدة.</p><button class="btn outline small" data-action="fit-calendar">تنزيل مواعيد التقويم</button>' : ''}
    </section>`;
  }

  function calendar() {
    if (!get().reminder) return '';
    const now = new Date();
    const nowStamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
    const { date: anchor } = planAnchor();
    let date = anchor > today() ? anchor : today();
    if (date === today() && now.toTimeString().slice(0, 5) >= get().reminder) date = dayOffset(date, 1);
    const clock = get().reminder.replace(':', '') + '00';
    const events = [];
    for (let i = 0; i < 7; i++) {
      const eventDate = dayOffset(date, i);
      if (planDay(eventDate) === 6) continue;
      const compact = eventDate.replace(/-/g, '');
      events.push('BEGIN:VEVENT', 'UID:fit-review-20261209-' + compact + '@wejdan-fit', 'DTSTAMP:' + nowStamp,
        'DTSTART:' + compact + 'T' + clock, 'DURATION:PT5M', 'RRULE:FREQ=WEEKLY',
        'SUMMARY:WEJDAN FIT - معاينة', 'BEGIN:VALARM', 'TRIGGER:PT0M', 'ACTION:DISPLAY',
        'DESCRIPTION:WEJDAN FIT - موعد تجريبي', 'END:VALARM', 'END:VEVENT');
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
    link.download = 'WEJDAN-FIT-demo-reminders.ics';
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
      const left = Math.max(0, Math.ceil((entry.until - (entry.pausedAt || Date.now())) / 1000));
      timer.textContent = left ? Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0') :
        'انتهت الخمس دقائق. سجّلي ما سويتيه.';
    }
    const reminder = get().reminder;
    if (!reminder || entry || document.visibilityState === 'hidden') return;

    const [hour, minute] = reminder.split(':').map(Number);
    const now = new Date();
    const elapsed = (now.getHours() - hour) * 60 + now.getMinutes() - minute;
    const afterMidnight = elapsed < 0;
    if (elapsed + (afterMidnight ? 24 * 60 : 0) >= 30) return;
    const scheduledDate = afterMidnight ? dayOffset(date, -1) : date;
    if (scheduledDate === lastReminder || scheduledDate < planAnchor().date || planDay(scheduledDate) === 6 ||
        get().sessions[scheduledDate] || needsReview()) return;

    lastReminder = scheduledDate;
    toast(afterMidnight ? 'موعد تذكير التمرين كان قبل منتصف الليل. افتحي خطتك وشوفي الخيارات المتاحة.' :
      'موعد تذكير التمرين. افتحي خطة اليوم وشوفي الخيارات المتاحة.');
  }

  function progress() {
    const entries = sessionEntries();
    const to = today();
    const recentEntries = entries.slice(0, 14);
    const olderUnfinished = entries.slice(recentEntries.length).filter(([date]) => date < to && canLog(date));
    const from = dayOffset(to, -6);
    const thisWeek = entries.filter(([date]) => date >= from && date <= to);
    const minutes = thisWeek.reduce((sum, [, e]) => sum + (e.minutes || 0), 0);
    const starts = thisWeek.filter(([, e]) => e.activity !== 'rest').length;
    const rests = thisWeek.filter(([, e]) => e.activity === 'rest').length;
    const movementDates = entries.filter(([date, entry]) =>
      date <= to && entry.activity !== 'rest' && entry.done && entry.minutes > 0).map(([date]) => date);
    const returned = movementDates.some((date, i) => date >= from && movementDates[i + 1] &&
      dayNumber(date) - dayNumber(movementDates[i + 1]) >= 3);
    return `<section class="card feature-section"><h2>حركتك في آخر ٧ أيام</h2>
      <div class="grid three fit-stats"><div><strong>${fmt(starts)}</strong><span>بدايات حركة</span></div><div><strong>${fmt(minutes)}</strong><span>دقيقة حركة</span></div><div><strong>${fmt(rests)}</strong><span>أيام تعافٍ</span></div></div>
      ${get().badges && (starts || returned) ? `<div class="pills feature-section">${starts ? '<span class="tag good">أخذتِ خطوة هذا الأسبوع</span>' : ''}
        ${returned ? '<span class="tag good">رجعتِ بعد انقطاع</span>' : ''}</div>` : ''}
      <details class="feature-section"><summary>سجل الحركة والألم والجهد</summary>
      ${recentEntries.length ? `<ul class="status-list">${recentEntries.map(([date, entry]) => `<li class="entry"><div class="entry-main">
        <strong>${esc(prettyDate(date))} · ${days[entry.day].title}</strong>
        <span>${modes[entry.mode]} · ${entry.done ? 'مسجّلة' : 'بداية مسجّلة'} ${entry.minutes === null ? '' : '· ' + fmt(entry.minutes) + ' دقيقة'}</span>
        ${entry.activity === 'rest' ? '' : `<span>الجهد ${entry.effort ?? '—'} · الألم قبل ${entry.before ?? '—'} · بعد ${entry.after ?? '—'} · اليوم التالي ${entry.next ?? '—'}</span>`}
        ${worsened(entry) ? '<span>سُجّلت زيادة في الألم أو أعراض جديدة.</span>' : ''}</div>
        ${date < today() && canLog(date) ? `<button class="btn-plain" data-action="fit-log" data-date="${esc(date)}">أكملي تسجيل الحصة</button>` : ''}
        ${entry.done && entry.activity !== 'rest' && date < today() ? `<button class="btn-plain" data-action="fit-next" data-date="${esc(date)}">استجابة اليوم التالي</button>` : ''}</li>`).join('')}</ul>` : '<p class="subtle">تظهر هنا بداياتك وحصصك بعد تسجيلها.</p>'}</details>
      ${olderUnfinished.length ? `<details class="feature-section"><summary>حصص قديمة ما اكتمل تسجيلها</summary>
        <ul class="status-list">${olderUnfinished.map(([date, entry]) => `<li class="entry">
          <strong>${esc(prettyDate(date))} · ${days[entry.day].title}</strong>
          <button class="btn-plain" data-action="fit-log" data-date="${esc(date)}">أكملي تسجيل الحصة</button>
        </li>`).join('')}</ul></details>` : ''}
      ${progressByMovement()}</section>`;
  }

  return { homeCard, workoutView, preferences, progress, action, submit, tick, calendar, canAdvance, planDay, needsReview };
}

window.FitRoutines = { createRoutines, restoreProgram, programDefaults };
})();

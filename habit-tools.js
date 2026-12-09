/* Locally saved shortcuts, coping plans and weekly habit experiments. */
(() => {
'use strict';

const shortcuts = {
  warmup: 'عرض الإحماء المعتمد',
  meal: 'سجّلي وجبة سريعة'
};
const actionsList = {
  short: 'افتحي الحصة القصيرة',
  warmup: shortcuts.warmup,
  meal: shortcuts.meal,
  orders: 'افتحي طلباتي المحفوظة',
  prep: 'اعرضي الأدوات اللي أحتاجها'
};
const barriers = {
  prep: { label: 'تجهيز الأدوات', next: 'prep', suggestion: 'شيّكي الأدوات المطلوبة قبل الحصة وجهّزيها من الليلة اللي قبل.' },
  time: { label: 'الوقت ما سمح', next: 'short', suggestion: 'حددي الحصة القصيرة كخيارك إذا كان وقتك ضيق.' },
  energy: { label: 'طاقتي كانت منخفضة', next: 'short', suggestion: 'خلي الحصة القصيرة خيارًا متاحًا في الأيام اللي يناسبك فيها التمرين.' },
  location: { label: 'تغيّر المكان', next: 'prep', suggestion: 'افتحي قائمة الأدوات قبل الحصة عشان تعرفين وش متوفر لك.' },
  other: { label: 'سبب ثاني' }
};
const clean = (value, max) => typeof value === 'string' ? value.trim().slice(0, max) : '';

function restoreHabitsTools(raw, validDate) {
  const result = { shortcut: 'warmup', plans: [], barriers: {}, experiments: [] };
  if (!raw || typeof raw !== 'object') return result;
  if (Object.hasOwn(shortcuts, raw.shortcut)) result.shortcut = raw.shortcut;
  for (const plan of Array.isArray(raw.plans) ? raw.plans : []) {
    if (/^plan_\d+_\d+$/.test(plan?.id) && clean(plan.trigger, 120) && Object.hasOwn(actionsList, plan.action)) {
      result.plans.push({ id: plan.id, trigger: clean(plan.trigger, 120), action: plan.action });
    }
  }
  for (const [date, reason] of Object.entries(raw.barriers || {})) {
    if (validDate(date) && Object.hasOwn(barriers, reason)) result.barriers[date] = reason;
  }
  for (const experiment of Array.isArray(raw.experiments) ? raw.experiments : []) {
    if (!/^test_\d+_\d+$/.test(experiment?.id) || !validDate(experiment.start) || !clean(experiment.name, 140)) continue;
    const logs = {};
    for (const [date, value] of Object.entries(experiment.logs || {})) {
      const day = Date.parse(date) - Date.parse(experiment.start);
      if (validDate(date) && day >= 0 && day < 7 * 86400000 && ['helped', 'didnt-help', 'skipped'].includes(value)) logs[date] = value;
    }
    result.experiments.push({ id: experiment.id, name: clean(experiment.name, 140), start: experiment.start,
      result: ['keep', 'try-another'].includes(experiment.result) ? experiment.result : null, logs });
  }
  return result;
}

function createHabitsTools({ getState, today, dayOffset, prettyDate, validDate, fmt, esc, save, render, toast,
  openModal, closeModal, navigate, routines, openQuickMeal }) {
  const get = () => getState().habitTools;
  const button = (action, label, attrs = '') => `<button type="button" class="btn secondary small" data-action="habittool-${action}" ${attrs}>${label}</button>`;
  const id = prefix => prefix + '_' + Date.now() + '_' + Math.floor(Math.random() * 1000000);

  function edit(patch, message, dismiss = false) {
    const state = getState();
    const previous = get();
    state.habitTools = { ...previous, ...patch };
    if (!save()) {
      state.habitTools = previous;
      return false;
    }
    if (dismiss) closeModal();
    render(true);
    if (message) toast(message);
    return true;
  }

  function run(action) {
    if (action === 'meal' || action === 'orders') {
      navigate('food');
      if (action === 'meal') openQuickMeal();
      else document.getElementById('savedOrderTitle')?.scrollIntoView({ block: 'start' });
    } else if (['short', 'warmup', 'prep'].includes(action)) {
      routines.action(action === 'short' ? 'fit-quick' : 'fit-open', { dataset: {} });
      if (action === 'warmup' || action === 'prep') routines.action(action === 'warmup' ? 'fit-warmup' : 'fit-prep', { dataset: {} });
    }
  }

  function shortcutURL(value = 'chosen') {
    return './index.html?quick=' + value;
  }

  function consumeShortcut() {
    if (!window.location?.search) return;
    const params = new URLSearchParams(window.location?.search || '');
    const action = params.get('quick');
    if (!['chosen', ...Object.keys(shortcuts)].includes(action)) return;
    if (window.history?.replaceState) {
      params.delete('quick');
      const suffix = params.size ? '?' + params : '';
      window.history.replaceState(null, '', window.location.pathname + suffix + window.location.hash);
    }
    run(action === 'chosen' ? get().shortcut : action);
  }

  function settings() {
    return `<section class="card feature-section"><h2>اختصار أول خطوة</h2>
      <form id="habittool-shortcut" class="feature-form"><label class="field">اختاري وش يفتح الاختصار
        <select name="action">${Object.entries(shortcuts).map(([key, label]) => `<option value="${key}" ${get().shortcut === key ? 'selected' : ''}>${label}</option>`).join('')}</select></label>
        <div class="actions-row"><button class="btn primary small" type="submit">حفظ الاختصار</button><a class="btn outline small" href="${shortcutURL()}">جرّبيه</a>
          ${button('copy', 'انسخي رابط الاختصار')}</div>
      </form>
      <details class="feature-section"><summary>استخدميه من اختصارات الجوال</summary>
        <p>على الآيفون الداعم، أنشئي اختصارًا بإجراء «فتح عناوين URL» والصقي رابط الخيار المحدد. بعدها اختاريه من عناصر التحكم في شاشة القفل. قد يطلب الجوال فتح القفل.</p>
        <p>على الجوالات الداعمة لاختصارات تطبيقات الويب، اضغطي مطولًا على أيقونة التطبيق للوصول إلى اختصاري الأكل والإحماء.</p>
        <p><a href="https://support.apple.com/en-sa/guide/iphone/iph4d0e6c351/ios" target="_blank" rel="noopener noreferrer">دليل تخصيص شاشة القفل · Apple</a></p>
      </details></section>`;
  }

  function plansCard() {
    return `<section class="card feature-section"><div class="card-header"><h2>خطتي البديلة</h2>${button('plan', 'ضيفي خطة')}</div>
      ${get().plans.length ? `<ul class="status-list">${get().plans.map(plan => `<li class="entry">
        <div class="entry-main"><strong>${esc(plan.trigger)}</strong><span>${actionsList[plan.action]}</span></div>
        <div class="actions-row">${button('run-plan', 'نفّذيها الآن', `data-id="${plan.id}"`)}${button('plan', 'تعديل', `data-id="${plan.id}"`)}</div>
      </li>`).join('')}</ul>` : '<p class="subtle">حضّري خيارًا لليوم اللي يتغيّر فيه وقتك. مثال: إذا ما قدرت أكمّل الحصة، بسوي خمس دقائق.</p>'}</section>`;
  }

  function monthCard() {
    const state = getState();
    const dates = Array.from({ length: 28 }, (_, i) => dayOffset(today(), i - 27));
    const legacy = new Set(Object.entries(state.workouts).filter(([, entry]) => entry?.finished).map(([key, entry]) => entry.date || key.slice(0, 10)));
    const days = dates.map(date => {
      const session = state.program.sessions[date];
      if ((session?.done && session.activity !== 'rest' && session.minutes > 0) || legacy.has(date)) return 'movement';
      if (session?.activity === 'rest') return 'rest';
      if (session && !session.done) return 'started';
      if (!session && date >= state.settings.startDate && routines.planDay(date) === 6) return 'planned';
      return 'empty';
    });
    const labels = { movement: 'حركة مكتملة', rest: 'تعافٍ مسجّل', started: 'حصة بدأت', planned: 'تعافٍ حسب الجدول الحالي', empty: 'لا سجل حركة' };
    const count = type => fmt(days.filter(value => value === type).length);
    return `<section class="card feature-section"><h2>حركتك في آخر ٢٨ يومًا</h2>
      <p class="subtle">${count('movement')} أيام حركة مكتملة · ${count('rest')} أيام تعافٍ مسجّلة · ${count('planned')} حسب جدولك الحالي</p>
      <ol class="habit-month">${dates.map((date, i) => `<li data-status="${days[i]}" aria-label="${esc(prettyDate(date))}، ${labels[days[i]]}" title="${esc(prettyDate(date))}، ${labels[days[i]]}">
        <span>${fmt(Number(date.slice(-2)))}</span><small>${labels[days[i]]}</small></li>`).join('')}</ol>
    </section>`;
  }

  function loggable(date) {
    return validDate(date) && date <= today() && date >= dayOffset(today(), -6) &&
      !getState().program.sessions[date] && routines.planDay(date) !== 6;
  }

  function barrierCard() {
    const recent = Object.entries(get().barriers).filter(([date]) => date >= dayOffset(today(), -27) && date <= today() && !getState().program.sessions[date]);
    const repeated = Object.entries(barriers).map(([key, info]) => ({ ...info, key, count: recent.filter(([, reason]) => reason === key).length }))
      .filter(item => item.next && item.count >= 2).sort((a, b) => b.count - a.count)[0];
    return `<section class="card feature-section"><div class="card-header"><h2>وش عطّلني؟</h2>${button('barrier', 'سجّلي سبب تأجيل')}</div>
      ${repeated ? `<p>تكرر «${repeated.label}» في ${fmt(repeated.count)} أيام. ${repeated.suggestion}</p>
        ${button('plan', 'احفظي خطة لهذا الموقف', `data-reason="${repeated.key}"`)}`
        : '<p class="subtle">سجّلي سبب تأجيل الحصة إذا حبيتي. إذا تكرر سبب، يظهر خيار عملي له.</p>'}</section>`;
  }

  function experimentsCard() {
    const active = get().experiments.find(entry => !entry.result);
    const history = get().experiments.filter(entry => entry.result).slice(-6).reverse();
    const totals = entry => Object.values(entry.logs).filter(value => value === 'helped').length;
    return `<section class="card feature-section"><div class="card-header"><h2>تجربة أسبوع واحد</h2>
      ${!active ? button('experiment', 'ابدئي تجربة') : ''}</div>
      ${active ? `<p><strong>${esc(active.name)}</strong> · إلى ${esc(prettyDate(dayOffset(active.start, 6)))}</p>
        <p class="subtle">ساعدتك ${fmt(totals(active))} أيام من ${fmt(Object.keys(active.logs).length)} أيام سجلتيها.</p>
        <div class="actions-row">${button('experiment-log', 'سجّلي نتيجة يوم')}
          ${today() >= dayOffset(active.start, 6) ? button('experiment-review', 'راجعي نتيجة الأسبوع') : ''}</div>`
        : '<p class="subtle">جرّبي تغييرًا واحدًا مثل تجهيز الملابس من الليل، وسجّلي أثره خلال الأسبوع.</p>'}
      ${history.length ? `<details class="feature-section"><summary>تجارب سابقة</summary><ul class="status-list">${history.map(entry => `<li class="entry">
        <strong>${esc(entry.name)}</strong><span>${entry.result === 'keep' ? 'ثبّتيها' : 'جرّبي فكرة ثانية'} · ${fmt(totals(entry))} أيام ساعدتك</span></li>`).join('')}</ul></details>` : ''}
    </section>`;
  }

  function actions(action, trigger) {
    const plan = get().plans.find(entry => entry.id === trigger.dataset.id);
    const experiment = get().experiments.find(entry => !entry.result);
    const reason = Object.hasOwn(barriers, trigger.dataset.reason) ? barriers[trigger.dataset.reason] : null;
    switch (action) {
      case 'copy': {
        const url = new URL(shortcutURL(get().shortcut), window.location.href).href;
        navigator.clipboard?.writeText(url).then(() => toast('اننسخ رابط الاختصار.'), () => showLink(url));
        if (!navigator.clipboard) showLink(url);
        break;
      }
      case 'plan':
        openModal('خطة لموقف محدد', `<form id="habittool-plan" class="feature-form"><input type="hidden" name="id" value="${plan?.id || ''}">
          <label class="field">إذا صار…<input name="trigger" required maxlength="120" value="${esc(plan?.trigger || reason?.label || '')}" placeholder="مثلًا إذا رجعت متأخرة"></label>
          <label class="field">بسوي…<select name="action">${Object.entries(actionsList).map(([key, label]) =>
            `<option value="${key}" ${(plan?.action || reason?.next) === key ? 'selected' : ''}>${label}</option>`).join('')}</select></label>
          <div class="actions-row"><button class="btn primary" type="submit">حفظ الخطة</button>
            ${plan ? button('remove-plan', 'حذف الخطة', `data-id="${plan.id}"`) : ''}</div></form>`);
        break;
      case 'run-plan':
        if (plan) run(plan.action);
        break;
      case 'remove-plan':
        if (plan) edit({ plans: get().plans.filter(entry => entry !== plan) }, 'حُذفت الخطة.', true);
        break;
      case 'barrier': {
        const days = Array.from({ length: 7 }, (_, i) => dayOffset(today(), -i)).filter(loggable);
        if (!days.length) return toast('ما فيه حصة قابلة للتأجيل في الأيام المعروضة.');
        openModal('وش عطّلك؟', `<form id="habittool-barrier" class="feature-form">
          <label class="field">اليوم <select name="date">${days.map(date => `<option value="${date}">${esc(prettyDate(date))}
            ${get().barriers[date] ? ' · ' + barriers[get().barriers[date]].label : ''}</option>`).join('')}</select></label>
          <label class="field">السبب <select name="reason">${Object.entries(barriers).map(([key, entry]) => `<option value="${key}">${entry.label}</option>`).join('')}
            <option value="">امسحي سببًا مسجّلًا</option></select></label><button class="btn primary" type="submit">حفظ السبب</button></form>`);
        break;
      }
      case 'experiment':
        if (!experiment) openModal('وش تبين تجربين؟', `<form id="habittool-experiment" class="feature-form">
          <label class="field">تغيير واحد لمدة أسبوع<input name="name" required maxlength="140" placeholder="أجهّز ملابس التمرين من الليل"></label>
          <button class="btn primary" type="submit">ابدئي الأسبوع</button></form>`);
        break;
      case 'experiment-log':
        if (experiment) {
          const days = Array.from({ length: 7 }, (_, i) => dayOffset(experiment.start, i)).filter(day => day <= today()).reverse();
          openModal('كيف مشت تجربتك؟', `<form id="habittool-experiment-log" class="feature-form">
            <label class="field">اليوم<select name="date">${days.map(day => `<option value="${day}">${esc(prettyDate(day))}${experiment.logs[day] ? ' · مسجّل' : ''}</option>`).join('')}</select></label>
            <label class="field">نتيجة اليوم<select name="result"><option value="helped">جرّبتها وساعدتني</option>
              <option value="didnt-help">جرّبتها وما فرقت</option><option value="skipped">ما جرّبتها اليوم</option></select></label>
            <button class="btn primary" type="submit">حفظ النتيجة</button></form>`);
        }
        break;
      case 'experiment-review':
        if (experiment && today() >= dayOffset(experiment.start, 6)) openModal('نتيجة تجربة الأسبوع', `<form id="habittool-experiment-review" class="feature-form">
          <label class="field">قرارك<select name="result"><option value="keep">ثبّتي هالخطوة</option>
            <option value="try-another">جرّبي فكرة ثانية</option></select></label><button class="btn primary" type="submit">حفظ القرار</button></form>`);
        break;
    }
  }

  function showLink(url) {
    openModal('رابط الاختصار', `<label class="field">انسخي الرابط<input type="url" dir="ltr" readonly value="${esc(url)}"></label>`);
  }

  function submit(form, data) {
    if (!form.startsWith('habittool-')) return false;
    const experiment = get().experiments.find(entry => !entry.result);
    const updateExperiment = patch => edit({ experiments: get().experiments.map(entry =>
      entry === experiment ? { ...entry, ...patch } : entry) }, 'انحفظت تجربتك.', true);
    const trigger = clean(data.trigger, 120);
    if (form === 'habittool-shortcut' && Object.hasOwn(shortcuts, data.action)) edit({ shortcut: data.action }, 'انحفظ اختصارك.');
    if (form === 'habittool-plan' && trigger && Object.hasOwn(actionsList, data.action)) {
      const existing = get().plans.find(entry => entry.id === data.id);
      edit({ plans: [...get().plans.filter(entry => entry !== existing),
        { id: existing?.id || id('plan'), trigger, action: data.action }] }, 'انحفظت خطتك.', true);
    }
    if (form === 'habittool-barrier' && loggable(data.date) && (data.reason === '' || Object.hasOwn(barriers, data.reason))) {
      const next = { ...get().barriers };
      if (data.reason) next[data.date] = data.reason;
      else delete next[data.date];
      edit({ barriers: next }, 'انحفظت ملاحظتك.', true);
    }
    if (form === 'habittool-experiment' && !experiment && clean(data.name, 140)) {
      edit({ experiments: [...get().experiments,
        { id: id('test'), start: today(), name: clean(data.name, 140), result: null, logs: {} }] }, 'بدأت تجربتك.', true);
    }
    if (form === 'habittool-experiment-log' && experiment && validDate(data.date) && data.date >= experiment.start &&
        data.date <= today() && data.date <= dayOffset(experiment.start, 6) && ['helped', 'didnt-help', 'skipped'].includes(data.result)) {
      updateExperiment({ logs: { ...experiment.logs, [data.date]: data.result } });
    }
    if (form === 'habittool-experiment-review' && experiment && today() >= dayOffset(experiment.start, 6) &&
        ['keep', 'try-another'].includes(data.result)) updateExperiment({ result: data.result });
    return true;
  }

  return { settings, plansCard, progress: () => monthCard() + barrierCard() + experimentsCard(), actions, submit, consumeShortcut };
}

window.FitHabitsTools = { createHabitsTools, restoreHabitsTools };
})();

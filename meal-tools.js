/* Local tools for planning portions, recipes, orders and special occasions. */
(() => {
'use strict';

const slots = ['فطور', 'غداء', 'عشاء', 'سناك'];
const splitDefaults = [
  { name: 'بيض وخبز', share: 25 }, { name: 'دجاج وأرز', share: 35 },
  { name: 'ساندويتش لبنة وخيار', share: 30 }, { name: 'زبادي وتمر', share: 10 }
];
const nutrientLimits = { cal: 4000, protein: 300, carbs: 600, fat: 300 };
const text = (value, size) => typeof value === 'string' ? value.trim().slice(0, size) : '';
const nullable = (value, min, max) => typeof value === 'number' && value >= min && value <= max ? value : null;
const photo = value => typeof value === 'string' && value.length <= 90000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(value) ? value : '';
const localId = prefix => prefix + '_' + Date.now() + '_' + Math.floor(Math.random() * 1000000);

function safeMenuURL(value) {
  try {
    const url = new URL(text(value, 500));
    return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password ? url.href : '';
  } catch (_) {
    return '';
  }
}

function restoreMealTools(raw, validDate) {
  const result = { split: splitDefaults, showSplitNumbers: true, recipes: [], orderPairs: [], occasions: {}, completeDays: {} };
  if (!raw || typeof raw !== 'object') return result;
  const split = Array.isArray(raw.split) ? raw.split.map(entry => ({
    name: text(entry?.name, 80), share: nullable(entry?.share, 0, 100)
  })) : [];
  if (split.length === slots.length && split.every(item => item.share !== null) &&
      split.reduce((sum, item) => sum + item.share, 0) === 100) result.split = split;
  result.showSplitNumbers = raw.showSplitNumbers !== false;
  for (const recipe of Array.isArray(raw.recipes) ? raw.recipes : []) {
    const name = text(recipe?.name, 100);
    const servings = nullable(recipe?.servings, 1, 100);
    if (!name || !Number.isInteger(servings) || !/^recipe_\d+_\d+$/.test(recipe?.id)) continue;
    const components = (Array.isArray(recipe.components) ? recipe.components : []).slice(0, 30).map(component => ({
      name: text(component?.name, 70), grams: nullable(component?.grams, 0.1, 10000),
      cal: nullable(component?.cal, 0, 900),
      ...Object.fromEntries(['protein', 'carbs', 'fat'].map(key => [key, nullable(component?.[key], 0, 100)]))
    })).filter(component => component.name && component.grams !== null && component.cal !== null);
    if (components.length) result.recipes.push({ id: recipe.id, name, servings, components });
  }
  for (const pair of Array.isArray(raw.orderPairs) ? raw.orderPairs : []) {
    if (!/^order_\d+_\d+$/.test(pair?.id) || !text(pair?.name, 80)) continue;
    const variants = (Array.isArray(pair.variants) ? pair.variants : []).slice(0, 2).map(item => ({
      name: text(item?.name, 100), notes: text(item?.notes, 180), cal: nullable(item?.cal, 0, 4000)
    }));
    if (variants.length === 2 && variants.every(item => item.name)) {
      result.orderPairs.push({ id: pair.id, name: text(pair.name, 80), variants });
    }
  }
  for (const [date, entry] of Object.entries(raw.occasions || {})) {
    if (validDate(date) && text(entry?.name, 100)) result.occasions[date] = {
      name: text(entry.name, 100), note: text(entry.note, 180), hideNumbers: entry.hideNumbers === true
    };
  }
  for (const [date, signature] of Object.entries(raw.completeDays || {})) {
    if (validDate(date) && text(signature, 5000) === signature) result.completeDays[date] = signature;
  }
  return result;
}

function createMealTools({ getState, today, dayOffset, prettyDate, validDate, validNumber, fmt, esc, save, render,
  toast, openModal, closeModal, mealModal, ingredientModal, targets, isRecordedNutrient }) {
  const get = () => getState().mealTools;
  const entries = date => getState().meals.filter(meal => meal.date === date);
  const occasion = () => get().occasions[today()];
  const numbersVisible = () => getState().foodPlan.mode === 'calories' && !occasion()?.hideNumbers;
  const btn = (action, label, attrs = '') => `<button type="button" class="btn secondary small" data-action="mealtool-${action}" ${attrs}>${label}</button>`;
  const field = (label, name, value = '', attrs = '') => `<label class="field">${label}<input name="${name}" value="${esc(value)}" ${attrs}></label>`;
  const submitButton = label => `<button type="submit" class="btn primary">${label}</button>`;
  const edit = (patch, message, dismiss = true) => {
    const state = getState();
    const previous = get();
    state.mealTools = { ...previous, ...patch };
    if (!save()) {
      state.mealTools = previous;
      return false;
    }
    if (dismiss) closeModal();
    render(true);
    if (message) toast(message);
    return true;
  };

  function recipeSave({ id, name, servings, components }) {
    const existing = get().recipes.find(recipe => recipe.id === id);
    const recipe = { id: existing?.id || localId('recipe'), name, servings, components };
    return edit({ recipes: [...get().recipes.filter(item => item.id !== recipe.id), recipe] }, 'انحفظت وصفة البيت.');
  }

  function logRecipe(recipe, count) {
    const amounts = Object.keys(nutrientLimits).map(key => {
      const complete = recipe.components.every(component => component[key] !== null);
      const total = recipe.components.reduce((sum, item) => sum + item[key] * item.grams / 100, 0);
      const value = Math.round(total * count / recipe.servings * 10) / 10;
      return [key, complete && value <= nutrientLimits[key] ? value : null];
    });
    mealModal({ name: recipe.name + (count === 1 ? ' · حصة' : ' · ' + fmt(count, 2) + ' حصة'),
      ingredients: recipe.components.map(item => item.name), ...Object.fromEntries(amounts) });
  }

  function splitCard() {
    if (!numbersVisible()) return '';
    return `<section class="card feature-section"><h2>كم آكل اليوم؟</h2>
      <p>المرجع التقريبي من هدفك المحدد · <strong>${fmt(targets().cal)} سعرة</strong></p>
      <ul class="status-list">${get().split.map(({ name, share }, i) => `<li class="entry"><div class="entry-main">
        <strong>${slots[i]}</strong><span>${esc(name) || 'اختاري وجبتك'}</span></div>
        ${get().showSplitNumbers ? `<span>${fmt(Math.round(targets().cal * share / 100))} سعرة تقريبًا</span>` : ''}</li>`).join('')}</ul>
      <div class="actions-row feature-section">${btn('split', 'عدّلي توزيع الوجبات')}
        ${btn('split-numbers', get().showSplitNumbers ? 'طي أرقام الوجبات' : 'عرض أرقام الوجبات', `aria-pressed="${get().showSplitNumbers}"`)}
      </div></section>`;
  }

  function completion(date) {
    const list = entries(date);
    if (!list.length || !list.every(entry => isRecordedNutrient(entry, 'cal') && !entry.draft)) return '';
    return JSON.stringify(list.map(({ id, name, cal }) => [id ?? name, Number(cal)]));
  }

  function dailyAverage() {
    const dates = Array.from({ length: 7 }, (_, i) => dayOffset(today(), -i));
    return dates.filter(date => {
      const key = completion(date);
      return key && key === get().completeDays[date];
    });
  }

  function coverageCard() {
    const dates = dailyAverage();
    const sum = dates.flatMap(entries).reduce((total, meal) => total + Number(meal.cal), 0);
    return `<div class="feature-section"><p class="subtle">متوسط آخر ٧ أيام · ${dates.length
      ? fmt(sum / dates.length) + ' سعرة من ' + fmt(dates.length) + ' أيام مؤكدة'
      : 'يظهر بعد تأكيد أول يوم مكتمل'}</p>${btn('coverage', 'راجعي الأيام المكتملة')}</div>`;
  }

  function view() {
    const special = occasion();
    const upcoming = Object.entries(get().occasions).filter(([date]) => date >= today()).sort(([a], [b]) => a.localeCompare(b));
    const recipes = get().recipes;
    return `${splitCard()}
      <div class="grid two feature-grid feature-section">
        <section class="card"><div class="card-header"><h2>قدر البيت</h2>${btn('recipe', 'وصفة جديدة')}</div>
          ${recipes.length ? `<ul class="status-list">${recipes.map(recipe => `<li class="meal-list-item">
            <strong>${esc(recipe.name)}</strong><p class="subtle">${fmt(recipe.servings)} حصص · ${esc(recipe.components.map(item => item.name).join('، '))}</p>
            <div class="actions-row">${btn('log-recipe', 'سجّلي حصّتك', `data-id="${recipe.id}"`)}${btn('recipe', 'عدّلي الدفعة', `data-id="${recipe.id}"`)}</div></li>`).join('')}</ul>`
            : '<p class="subtle">احفظي مقدار القدر وعدد حصصه، وسجّلي حصّتك من الوصفة وقت الأكل.</p>'}
        </section>
        <section class="card"><h2>قارني قبل الطلب</h2><p class="subtle">قارني خيارين من المنيو حسب السعر، الحجم، أو السعرات المتاحة.</p>
          ${btn('compare', 'افتحي المقارنة')}
          <p class="subtle feature-section"><a href="https://www.sfda.gov.sa/ar/guide/19731" target="_blank" rel="noopener noreferrer">دليل بيانات السعرات في قوائم الطعام · هيئة الغذاء والدواء</a></p>
        </section>
        <section class="card"><div class="card-header"><h2 id="savedOrderTitle">طلبي المعتاد</h2>${btn('order', 'احفظي طلبًا')}</div>
          ${get().orderPairs.length ? `<ul class="status-list">${get().orderPairs.map(pair => `<li class="meal-list-item">
            <strong>${esc(pair.name)}</strong><div class="actions-row feature-section">${pair.variants.map((item, i) =>
              btn('log-order', esc(item.name), `data-id="${pair.id}" data-variant="${i}"`)).join('')}
              ${btn('order', 'تعديل', `data-id="${pair.id}"`)}</div></li>`).join('')}</ul>`
            : '<p class="subtle">احفظي نسختين من الطلب بتعديلاتك عشان ترجعين لها بسهولة.</p>'}
        </section>
        <section class="card"><div class="card-header"><h2>تقويم الأكل</h2>${btn('occasion', 'ضيفي مناسبة')}</div>
          ${special?.hideNumbers ? '<p class="subtle">أرقام الأكل مطوية اليوم حسب تفضيلك للمناسبة.</p>' : ''}
          ${upcoming.length ? `<ul class="status-list">${upcoming.map(([date, event]) => `<li class="entry"><div class="entry-main">
            <strong>${esc(event.name)}</strong><span>${esc(prettyDate(date))}${event.note ? ' · ' + esc(event.note) : ''}</span></div>
            ${btn('occasion', 'تعديل', `data-date="${date}"`)}</li>`).join('')}</ul>` : '<p class="subtle">ثبّتي عزيمة أو طلعة وخلي ملاحظتك جاهزة ليومها.</p>'}
        </section>
      </div>`;
  }

  function comparisonForm() {
    openModal('قارني قبل الطلب', `<form id="mealtool-compare" class="feature-form">
      <label class="field">وش الأهم لك؟
        <select name="priority"><option value="price">السعر</option><option value="portion">حجم الحصة</option><option value="cal">السعرات</option></select>
      </label>
      <div class="form-grid">${[1, 2].map(i => `<fieldset class="fit-fieldset"><legend>الخيار ${fmt(i)}</legend>
        ${field('اسم الصنف', 'name' + i, '', 'required maxlength="100"')}
        ${field('السعر بالريال', 'price' + i, '', 'type="number" min="0" max="10000" step="any"')}
        ${field('حجم الحصة كما في المنيو', 'portion' + i, '', 'maxlength="80" placeholder="مثلًا ٢٥٠ جم أو قطعة"')}
        ${field('السعرات إن توفرت', 'cal' + i, '', 'type="number" min="0" max="4000" step="any"')}
        ${field('مصدر الرقم', 'source' + i, '', 'maxlength="120" placeholder="مثلًا قائمة المطعم"')}
        ${field('رابط المنيو (اختياري)', 'url' + i, '', 'type="url" maxlength="500"')}
        <label class="fit-check"><input type="checkbox" name="approx${i}"> السعرات تقديرية</label></fieldset>`).join('')}</div>
      ${submitButton('قارني الخيارات')}</form>`);
  }

  function showComparison(data) {
    const list = [1, 2].map(i => ({
      name: text(data['name' + i], 100), portion: text(data['portion' + i], 80),
      price: validNumber(data['price' + i], 0, 10000) ? Number(data['price' + i]) : null,
      cal: validNumber(data['cal' + i], 0, 4000) ? Number(data['cal' + i]) : null,
      source: text(data['source' + i], 120), url: safeMenuURL(data['url' + i]),
      approx: data['approx' + i] === 'on'
    }));
    if (list.some(item => !item.name)) return toast('اكتبي اسم الخيارين.');
    const rows = [
      ['price', 'السعر', item => item.price === null ? 'غير متوفر' : fmt(item.price, 2) + ' ريال'],
      ['portion', 'حجم الحصة', item => esc(item.portion) || 'غير متوفر'],
      ['cal', 'السعرات', item => item.cal === null ? 'غير متوفر' : fmt(item.cal) + ' سعرة ' + (item.approx ? '· تقديرية' : '')],
      ['source', 'المصدر', item => item.url ? `<a href="${esc(item.url)}" target="_blank" rel="noopener noreferrer">${esc(item.source || 'المنيو')}</a>` : esc(item.source) || 'لم يُذكر']
    ].sort(([a], [b]) => Number(b === data.priority) - Number(a === data.priority));
    openModal('مقارنة طلبك', `<div class="table-wrap"><table class="data-table"><thead><tr><th scope="col">البند</th>
      ${list.map(item => `<th scope="col">${esc(item.name)}</th>`).join('')}</tr></thead>
      <tbody>${rows.map(([, label, value]) => `<tr><th scope="row">${label}</th>${list.map(item => `<td>${value(item)}</td>`).join('')}</tr>`).join('')}
      </tbody></table></div>${btn('compare', 'مقارنة جديدة')}`);
  }

  function actions(action, button) {
    const recipe = get().recipes.find(item => item.id === button.dataset.id);
    const pair = get().orderPairs.find(item => item.id === button.dataset.id);
    const date = button.dataset.date;
    switch (action) {
      case 'split':
        openModal('توزيع وجبات يومك', `<form id="mealtool-split" class="feature-form"><p>وزّعي ١٠٠٪ على الوجبات اللي تناسبك.</p>
          ${get().split.map((item, i) => `<div class="form-grid">
            ${field(slots[i], 'name' + i, item.name, 'maxlength="80"')}
            ${field('نسبة من الهدف اليومي', 'share' + i, item.share, 'type="number" min="0" max="100" required')}</div>`).join('')}
          ${submitButton('حفظ التوزيع')}</form>`);
        break;
      case 'split-numbers':
        edit({ showSplitNumbers: !get().showSplitNumbers }, '', false);
        break;
      case 'recipe':
        ingredientModal(recipe || { name: '', servings: 1, components: [] });
        break;
      case 'recipe-delete':
        if (recipe) edit({ recipes: get().recipes.filter(item => item.id !== recipe.id) }, 'حُذفت الوصفة من قدر البيت.');
        break;
      case 'log-recipe':
        if (recipe) openModal(recipe.name, `<form id="mealtool-log-recipe" class="feature-form"><input type="hidden" name="id" value="${recipe.id}">
          <p>الوصفة تكفي ${fmt(recipe.servings)} حصص.</p>
          ${field('كم حصة أخذتِ؟', 'count', 1, `type="number" min="0.05" max="${recipe.servings}" step="any" required`)}
          ${submitButton('كمّلي تسجيل الوجبة')}</form>`);
        break;
      case 'compare':
        comparisonForm();
        break;
      case 'order':
        openModal('نسختين من طلبك المعتاد', `<form id="mealtool-order" class="feature-form">
          <input type="hidden" name="id" value="${pair?.id || ''}">${field('اسم الطلب', 'name', pair?.name, 'required maxlength="80"')}
          <div class="form-grid">${['طلبي المعتاد', 'نسخة ثانية'].map((label, i) => `<fieldset class="fit-fieldset"><legend>${label}</legend>
            ${field('اسم النسخة', 'name' + i, pair?.variants[i].name, 'required maxlength="100"')}
            ${field('تعديلاتك على الطلب', 'notes' + i, pair?.variants[i].notes, 'maxlength="180"')}
            ${field('السعرات إن توفرت', 'cal' + i, pair?.variants[i].cal ?? '', 'type="number" min="0" max="4000" step="any"')}</fieldset>`).join('')}</div>
          <div class="actions-row">${submitButton('حفظ الطلب')}${pair ? btn('order-delete', 'حذف الطلب', `data-id="${pair.id}"`) : ''}</div></form>`);
        break;
      case 'order-delete':
        if (pair) edit({ orderPairs: get().orderPairs.filter(item => item.id !== pair.id) }, 'حُذف الطلب المحفوظ.');
        break;
      case 'log-order': {
        const item = pair?.variants[Number(button.dataset.variant)];
        if (item) mealModal({ ...item, name: [item.name, item.notes].filter(Boolean).join(' · ').slice(0, 100) });
        break;
      }
      case 'occasion': {
        const event = get().occasions[date];
        openModal('مناسبة في تقويم الأكل', `<form id="mealtool-occasion" class="feature-form">
          <input type="hidden" name="previous" value="${event ? date : ''}">
          ${field('التاريخ', 'date', event ? date : today(), 'type="date" required')}
          ${field('اسم المناسبة', 'name', event?.name, 'required maxlength="100"')}
          ${field('وش تبين تتذكرين في يومها؟', 'note', event?.note, 'maxlength="180"')}
          <label class="fit-check"><input name="hide" type="checkbox" ${event?.hideNumbers ? 'checked' : ''}> طي أرقام الأكل في هذا اليوم</label>
          <div class="actions-row">${submitButton('حفظ المناسبة')}${event ? btn('occasion-delete', 'حذف المناسبة', `data-date="${date}"`) : ''}</div></form>`);
        break;
      }
      case 'occasion-delete': {
        const occasions = { ...get().occasions };
        if (!validDate(date)) break;
        delete occasions[date];
        edit({ occasions }, 'حُذفت المناسبة.');
        break;
      }
      case 'coverage':
        openModal('أيام الأكل المكتملة', `<p class="subtle">أكّدي اليوم بعد تسجيل كل وجباته وسعراتها. المتوسط يستخدم الأيام المؤكدة فقط.</p>
          <ul class="status-list">${Array.from({ length: 7 }, (_, i) => dayOffset(today(), -i)).map(day => {
            const key = completion(day);
            const confirmed = key && key === get().completeDays[day];
            return `<li class="entry"><strong>${esc(prettyDate(day))}</strong>${key
              ? btn('mark-day', confirmed ? 'إلغاء التأكيد' : 'تأكيد اكتمال اليوم', `data-date="${day}"`)
              : '<span class="subtle">التسجيل غير مكتمل</span>'}</li>`;
          }).join('')}</ul>`);
        break;
      case 'mark-day': {
        const key = validDate(date) && date >= dayOffset(today(), -6) && date <= today() && completion(date);
        if (!key) break;
        const completeDays = { ...get().completeDays };
        if (completeDays[date] === key) delete completeDays[date];
        else completeDays[date] = key;
        if (edit({ completeDays }, '', false)) actions('coverage', button);
        break;
      }
    }
  }

  function submit(id, data) {
    if (!id.startsWith('mealtool-')) return false;
    if (id === 'mealtool-split') {
      const split = slots.map((_, i) => ({ name: text(data['name' + i], 80), share: Number(data['share' + i]) }));
      if (split.some(({ share }, i) => !validNumber(data['share' + i], 0, 100) || !Number.isInteger(share)) ||
          split.reduce((sum, { share }) => sum + share, 0) !== 100) toast('خلي مجموع النسب ١٠٠٪.');
      else edit({ split }, 'انحفظ توزيع وجباتك.');
    }
    if (id === 'mealtool-log-recipe') {
      const recipe = get().recipes.find(item => item.id === data.id);
      if (recipe && validNumber(data.count, 0.05, recipe.servings)) logRecipe(recipe, Number(data.count));
    }
    if (id === 'mealtool-compare') showComparison(data);
    if (id === 'mealtool-order') {
      const name = text(data.name, 80);
      const variants = [0, 1].map(i => ({ name: text(data['name' + i], 100), notes: text(data['notes' + i], 180),
        cal: validNumber(data['cal' + i], 0, 4000) ? Number(data['cal' + i]) : null }));
      if (name && variants.every(item => item.name)) {
        const existing = get().orderPairs.find(item => item.id === data.id);
        edit({ orderPairs: [...get().orderPairs.filter(item => item !== existing),
          { name, variants, id: existing?.id || localId('order') }] }, 'انحفظ طلبك بالنسختين.');
      }
    }
    if (id === 'mealtool-occasion' && validDate(data.date) && text(data.name, 100)) {
      const occasions = { ...get().occasions };
      if (occasions[data.date] && data.previous !== data.date) toast('فيه مناسبة محفوظة في هذا اليوم. عدّليها من التقويم.');
      else {
        if (validDate(data.previous)) delete occasions[data.previous];
        occasions[data.date] = { name: text(data.name, 100), note: text(data.note, 180), hideNumbers: data.hide === 'on' };
        edit({ occasions }, 'انحفظت المناسبة.');
      }
    }
    return true;
  }

  return { view, actions, submit, coverageCard, numbersVisible, recipeSave, dailyAverage };
}

window.FitMealTools = { restoreMealTools, createMealTools, photo };
})();

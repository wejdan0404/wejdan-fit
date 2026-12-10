/* Home meal ideas use ingredient lists. Nutrition values come from the user's entries. */
(() => {
'use strict';

const mealIdeas = [
  { id: 'kabsa', name: 'كبسة دجاج منزلية', minutes: 45, ingredients: ['دجاج', 'أرز', 'طماطم', 'بصل', 'بهارات كبسة'], prep: 'إذا كان الدجاج والأرز مطبوخين، استخدميهما كأساس لوجبة سريعة حسب طريقتك.' },
  { id: 'saleeg', name: 'سليق بالدجاج', minutes: 45, ingredients: ['دجاج', 'أرز', 'حليب', 'مرق'], prep: 'جهّزي المرق في يوم يناسبك لتسهيل الطبخ وقت الوجبة.' },
  { id: 'jareesh', name: 'جريش باللبن', minutes: 60, ingredients: ['جريش', 'لبن', 'بصل', 'كمون'], prep: 'قطّعي البصل مسبقًا واستخدمي طريقة الجريش اللي تفضّلينها.' },
  { id: 'eggs', name: 'شكشوكة', minutes: 15, ingredients: ['بيض', 'طماطم', 'بصل', 'خبز'], prep: 'قطّعي الطماطم والبصل مسبقًا، وخلي الخبز خيارًا جانبيًا.' },
  { id: 'foul', name: 'فول بالطماطم والليمون', minutes: 10, ingredients: ['فول مطبوخ', 'طماطم', 'ليمون', 'خبز'], prep: 'استخدمي فولًا مطبوخًا وقت الزحمة وأضيفي الطماطم والليمون عند التقديم.' },
  { id: 'yogurt', name: 'زبادي بالتمر والشوفان', minutes: 5, ingredients: ['زبادي', 'تمر', 'شوفان'], prep: 'جهّزي الشوفان والتمر وأضيفي الزبادي وقت الوجبة.' },
  { id: 'lentil', name: 'شوربة عدس وجزر', minutes: 25, ingredients: ['عدس', 'جزر', 'بصل', 'كمون', 'ليمون'], prep: 'جهّزي الجزر والبصل مسبقًا، وقدّمي الليمون مع الوجبة.' },
  { id: 'tuna', name: 'ساندويتش تونة وخيار', minutes: 10, ingredients: ['تونة', 'خيار', 'ليمون', 'خبز'], prep: 'حضّري الخيار أولًا واخلطي التونة وقت الأكل.' },
  { id: 'rice', name: 'صحن دجاج وأرز وخيار', minutes: 10, ingredients: ['دجاج مطبوخ', 'أرز مطبوخ', 'خيار', 'ليمون'], prep: 'وجبة سريعة إذا كان الدجاج والأرز جاهزين ومخزّنين بشكل مناسب.' },
  { id: 'labneh', name: 'ساندويتش لبنة وخيار', minutes: 5, ingredients: ['لبنة', 'خيار', 'خبز'], prep: 'جهّزي الخيار قبل الوجبة واختاري الخبز اللي عندك.' },
  { id: 'beans', name: 'سلطة حمص وخيار', minutes: 10, ingredients: ['حمص مطبوخ', 'خيار', 'طماطم', 'ليمون'], prep: 'استخدمي الحمص المطبوخ وأضيفي الخضار والليمون وقت التقديم.' },
  { id: 'tamees', name: 'تميس بالبيض والطماطم', minutes: 15, ingredients: ['تميس', 'بيض', 'طماطم'], prep: 'جهّزي البيض والطماطم وقدّميهما مع التميس.' }
];

const cueGroups = [
  { title: 'الجوع والشبع', options: [['hungry', 'جوعانة'], ['craving', 'مشتهية'], ['satisfied', 'شبعانة']] },
  { title: 'المزاج', options: [['happy', 'مبسوطة'], ['calm', 'هادية'], ['stressed', 'متوترة'], ['low', 'مزاجي منخفض']] }
];
const cues = cueGroups.flatMap(group => group.options);
const nutritionModes = ['habits', 'calories'];
const defaults = () => ({ mode: 'habits', favorites: [], plan: [], bought: [], extras: [], cues: {}, reviews: {} });
const plainText = (value, max) => typeof value === 'string' ? value.trim().slice(0, max) : '';
const items = value => Array.isArray(value) ? [...new Set(value.map(item => plainText(item, 80)).filter(Boolean))] : [];
const parseItems = value => items((value || '').split(/[,،\n]+/)).slice(0, 30);
const searchText = value => value.normalize('NFC')
  .replace(/[\u0640\u064B-\u065F\u0670]/g, '')
  .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
  .replace(/\s+/g, ' ').trim().toLowerCase();
const numbers = { cal: 4000, protein: 300, carbs: 600, fat: 300 };

function isRecordedNutrient(meal, key) {
  const value = meal[key];
  if (typeof value !== 'number' && !(typeof value === 'string' && value.trim())) return false;
  const amount = Number(value);
  return Number.isFinite(amount) && amount >= 0 && amount <= numbers[key];
}

function restoreFood(raw, validDate) {
  const result = defaults();
  if (!raw || typeof raw !== 'object') return result;
  if (nutritionModes.includes(raw.mode)) result.mode = raw.mode;
  if (Array.isArray(raw.favorites)) {
    result.favorites = raw.favorites.filter(entry => entry && /^saved_\d+_\d+$/.test(entry.id) && plainText(entry.name, 100)).map(entry => ({
      id: entry.id, name: plainText(entry.name, 100), slot: plainText(entry.slot, 40),
      ingredients: items(entry.ingredients).slice(0, 30),
      ...Object.fromEntries(Object.keys(numbers).map(key => [key, isRecordedNutrient(entry, key) ? Number(entry[key]) : null]))
    }));
  }
  const known = new Set([...mealIdeas, ...result.favorites].map(entry => entry.id));
  result.plan = items(raw.plan).filter(id => known.has(id));
  result.bought = items(raw.bought);
  result.extras = items(raw.extras);
  for (const [date, value] of Object.entries(raw.cues || {})) {
    if (!validDate(date) || !Array.isArray(value)) continue;
    result.cues[date] = cues.map(([id]) => id).filter(id => value.includes(id));
  }
  for (const [date, review] of Object.entries(raw.reviews || {})) {
    if (!validDate(date) || !review) continue;
    result.reviews[date] = { worked: plainText(review.worked, 220), barrier: plainText(review.barrier, 220),
      next: plainText(review.next, 220) };
  }
  return result;
}

function createMeals({ getState, today, validNumber, fmt, esc, pageHeader, save, render, toast, openModal, closeModal, mealModal, targets, foodType, nutrientTotal, nutrientCoverage, weeklySnapshot, mealTools }) {
  const get = () => getState().foodPlan;
  let filters = { query: '', minutes: '', pantry: [], readyOnly: false };
  const definitions = () => [...mealIdeas, ...get().favorites];
  const findMeal = id => definitions().find(meal => meal.id === id);
  const hasLoggedCalories = meal => isRecordedNutrient(meal, 'cal');

  function changeFood(update, message, dismiss = false) {
    const state = getState();
    const previous = state.foodPlan;
    state.foodPlan = { ...previous, ...update };
    if (!save()) {
      state.foodPlan = previous;
      return false;
    }
    if (dismiss) closeModal();
    render(true);
    if (message) toast(message);
    return true;
  }

  function choices() {
    const { query, minutes, pantry, readyOnly } = filters;
    if (readyOnly && !pantry.length) return [];
    const term = searchText(query);
    const available = new Set(pantry.map(searchText));
    return mealIdeas.filter(meal => searchText(meal.name).includes(term) && (!minutes || meal.minutes <= Number(minutes)))
      .map(meal => ({ ...meal, missing: available.size ? meal.ingredients.filter(item => !available.has(searchText(item))) : [] }))
      .filter(meal => !readyOnly || meal.missing.length === 0)
      .sort((a, b) => a.missing.length - b.missing.length || (minutes ? a.minutes - b.minutes : 0));
  }

  function ingredientCounts() {
    const tally = new Map(get().extras.map(item => [item, 0]));
    for (const id of get().plan) {
      for (const item of findMeal(id)?.ingredients || []) tally.set(item, (tally.get(item) || 0) + 1);
    }
    return tally;
  }

  const shoppingKeys = tally => new Set([...tally.keys()].map(searchText));
  const unlistedIngredients = (meal, listed) => meal.missing.filter(item => !listed.has(searchText(item)));

  const planButton = id => `<button class="btn outline small" type="button" data-action="food-plan" data-id="${esc(id)}" aria-pressed="${get().plan.includes(id)}">
    ${get().plan.includes(id) ? 'إزالة من المشتريات' : 'أضيفي للمشتريات'}</button>`;

  function view() {
    const state = getState();
    const plan = get();
    const date = today();
    const meals = state.meals.filter(meal => meal.date === date);
    const calories = mealTools.numbersVisible();
    const olderDrafts = state.meals.filter(meal => meal.date < date && meal.draft && meal.id)
      .sort((a, b) => b.date.localeCompare(a.date));
    const tally = ingredientCounts();
    const shopping = shoppingKeys(tally);
    const selectedCues = plan.cues[date] || [];
    const matchingMeals = choices();
    const noIdeas = filters.readyOnly
      ? (filters.pantry.length ? 'ما لقينا وجبة بكل المكونات المتوفرة ضمن بحثك والوقت المحدد. تقدرين توسّعين البحث أو تعرضين الوجبات اللي ينقصها شيء.' : 'اكتبي المكونات المتوفرة أول عشان نعرض لك الوجبات اللي تقدرين تسوينها.')
      : 'ما لقينا وجبة ضمن الوقت والبحث. جرّبي وقتًا أطول أو اسمًا آخر.';
    return `${pageHeader('أكلي', 'سجّلي وجباتك المعتادة واختاري طريقة المتابعة اللي تناسبك.')}
      <section class="card plan-hero">
        <div class="card-header"><div><h2>تسجيل الأكل اليوم</h2><span class="card-sub">${fmt(meals.length)} وجبة أو سناك مسجّل</span></div>
        <div class="pills" aria-label="طريقة تسجيل الأكل">${[['habits','أسماء الوجبات'],['calories','المقادير والسعرات']].map(([id, label]) =>
          `<button class="pill ${plan.mode === id ? 'active' : ''}" data-action="food-track" data-id="${id}" aria-pressed="${plan.mode === id}">${label}</button>`).join('')}</div></div>
        <div class="actions-row"><button class="btn primary" data-action="open-meal">سجّلي وجبة</button>
          <button class="btn outline" data-action="open-quick-meal" id="quickMealButton">سجّلي بسرعة</button>
          ${calories ? '<button class="btn outline" data-action="open-ingredient">حاسبة المقادير</button><button class="btn outline" data-action="food-target">تعديل أهدافي</button>' : ''}</div>
        ${calories ? nutritionNumbers(meals) + mealTools.coverageCard() : ''}
        ${meals.length ? `<ul class="status-list feature-section">${meals.map(meal => `<li class="entry">
          ${meal.photo ? `<img class="meal-photo meal-thumbnail" src="${esc(meal.photo)}" alt="صورة ${esc(meal.name)}" loading="lazy">` : ''}
          <div class="entry-main"><strong>${esc(meal.name)}</strong><span>${esc(meal.slot)}
          ${meal.draft ? ' · تسجيل جزئي' : ''}
          ${calories ? ' · ' + (hasLoggedCalories(meal) ? fmt(meal.cal) + ' سعرة' : 'السعرات غير مسجّلة') : ''}</span></div>
          ${meal.id ? `<div class="actions-row"><button class="btn-plain" data-action="edit-meal" data-id="${esc(meal.id)}">${meal.draft ? 'كمّلي' : 'تعديل'}</button>
          <button class="btn-plain" data-action="delete-meal" data-id="${esc(meal.id)}">حذف</button></div>` : ''}</li>`).join('')}</ul>` : ''}
        ${olderDrafts.length ? `<details class="feature-section"><summary>تسجيلات جزئية من أيام سابقة</summary><ul class="status-list">
          ${olderDrafts.map(meal => `<li class="entry"><div class="entry-main"><strong>${esc(meal.name)}</strong><span>${esc(meal.date)}</span></div>
            <button class="btn-plain" data-action="edit-meal" data-id="${esc(meal.id)}">كمّلي التسجيل</button></li>`).join('')}</ul></details>` : ''}
      </section>
      ${mealTools.view()}
      <div class="grid two feature-grid feature-section">
        <section class="card"><h2>وجباتي المحفوظة</h2>
          ${plan.favorites.length ? `<ul class="status-list">${plan.favorites.map(meal => `<li class="meal-list-item"><strong>${esc(meal.name)}</strong>
            ${meal.ingredients.length ? `<p class="subtle">${esc(meal.ingredients.join('، '))}</p>` : ''}
            <div class="actions-row"><button class="btn secondary small" data-action="food-repeat" data-id="${esc(meal.id)}">سجّليها لليوم</button>
            <button class="btn-plain" data-action="food-edit-saved" data-id="${esc(meal.id)}">تعديل الوجبة المحفوظة</button>
            <button class="btn-plain" data-action="food-edit-repeat" data-id="${esc(meal.id)}">تعديل قبل التسجيل</button>
            <button class="btn-plain" data-action="food-edit-saved" data-id="${esc(meal.id)}">تعديل الوجبة المحفوظة</button>
            ${meal.ingredients.length ? planButton(meal.id) : ''}
            <button class="btn-plain" data-action="food-unfavorite" data-id="${esc(meal.id)}">إزالة الحفظ</button></div></li>`).join('')}</ul>` :
            '<p class="subtle">فعّلي «احفظيها ضمن وجباتي» عند التسجيل عشان تضيفين الوجبة بسرعة المرة الجاية.</p>'}
        </section>
        <section class="card"><h2>كيف كان شعورك اليوم؟</h2><p class="subtle">تقدرين تختارين أكثر من شعور أو تتركينها فاضية.</p>
          ${cueGroups.map(({ title, options }) => `<fieldset class="fit-fieldset"><legend>${title}</legend>
            <div class="pills">${options.map(([id, label]) => `<button type="button" class="pill ${selectedCues.includes(id) ? 'active' : ''}" data-action="food-cue" data-date="${date}" data-id="${id}" aria-pressed="${selectedCues.includes(id)}">${label}</button>`).join('')}</div>
          </fieldset>`).join('')}
        </section>
      </div>
      <div class="grid two feature-grid feature-section">
        <section class="card" aria-labelledby="mealIdeas"><h2 id="mealIdeas">أكلات سعودية وبيتية</h2>
          <form id="foodFiltersForm" class="feature-form"><div class="form-grid">
            <label class="field">ابحثي عن وجبة<input name="query" type="search" maxlength="100" value="${esc(filters.query)}"></label>
            <label class="field">كم وقتك؟<select name="minutes">
              ${[['','أي وقت'],['5','٥ دقائق'],['10','١٠ دقائق'],['15','١٥ دقيقة'],['30','٣٠ دقيقة']].map(([id, label]) =>
                `<option value="${id}" ${filters.minutes === id ? 'selected' : ''}>${label}</option>`).join('')}</select></label></div>
            <label class="field">وش متوفر عندك؟ افصلي المكونات بأسطر أو فواصل
              <textarea name="pantry" rows="2" maxlength="350" placeholder="خبز، خيار، تونة">${esc(filters.pantry.join('\n'))}</textarea></label>
            <label class="fit-check"><input type="checkbox" name="readyOnly"${filters.readyOnly ? ' checked' : ''}> اعرضي الوجبات اللي كل مكوناتها متوفرة</label>
            <button type="submit" class="btn secondary small">عرض الخيارات</button>
          </form>
          <p id="mealIdeaResults" class="subtle feature-section" tabindex="-1">${matchingMeals.length
            ? 'عدد الوجبات المطابقة ' + fmt(matchingMeals.length) : noIdeas}</p>
          ${matchingMeals.length ? `<ul class="status-list">${matchingMeals.map(meal => `<li class="meal-list-item">
            <div class="recipe-meta"><h3>${meal.name}</h3><span class="tag outline">${fmt(meal.minutes)} دقيقة تقريبًا</span></div>
            <p class="subtle">${esc(meal.ingredients.join('، '))}</p>
            ${filters.pantry.length ? `<p class="subtle">${meal.missing.length ? 'قد تحتاجين: ' + esc(meal.missing.join('، ')) : 'كل المكونات موجودة حسب قائمتك'}</p>` : ''}
            <details><summary>فكرة للتجهيز</summary><p>${meal.prep}</p></details>
            <div class="actions-row"><button class="btn secondary small" data-action="food-idea" data-id="${meal.id}">سجّليها</button>${planButton(meal.id)}
              ${unlistedIngredients(meal, shopping).length ? `<button class="btn outline small" type="button" data-action="food-buy-missing" data-id="${meal.id}">أضيفي الناقص فقط</button>` : ''}</div>
          </li>`).join('')}</ul>` : ''}
        </section>
        <section class="card" aria-labelledby="shoppingTitle"><h2 id="shoppingTitle">قائمة المشتريات</h2>
          <p class="subtle">${plan.plan.length ? 'من ' + fmt(plan.plan.length) + ' وجبة مختارة. المكونات المشتركة تظهر مرة واحدة.' : 'اختاري وجبة لتجميع مكوناتها أو أضيفي صنفًا بنفسك.'}</p>
          <form id="foodGroceryForm" class="feature-form"><label class="field">صنف إضافي<input name="item" maxlength="80" required></label>
            <button class="btn secondary small" type="submit">أضيفي الصنف</button></form>
          <ul class="status-list">${[...tally].map(([item, count]) => `<li class="entry">
            <button class="pill ${plan.bought.includes(item) ? 'active' : ''}" data-action="food-bought" data-id="${esc(item)}" aria-pressed="${plan.bought.includes(item)}">${plan.bought.includes(item) ? '✓ ' : ''}${esc(item)}</button>
            ${count > 1 ? `<span class="subtle">في ${fmt(count)} وجبات</span>` : ''}
            ${plan.extras.includes(item) ? `<button class="btn-plain" data-action="food-remove-item" data-id="${esc(item)}" aria-label="حذف ${esc(item)}">حذف</button>` : ''}
          </li>`).join('')}</ul>
        </section>
      </div>`;
  }

  function nutritionNumbers(meals) {
    const t = targets();
    const sum = nutrientTotal();
    const coverage = nutrientCoverage();
    const calorieCount = meals.filter(hasLoggedCalories).length;
    const calorieSum = fmt(sum.cal);
    const partial = calorieCount > 0 && (calorieCount < meals.length || meals.some(meal => meal.draft));
    const calorieLabel = partial ? calorieSum + ' سعرة · سجل جزئي' : calorieSum + ' / ' + fmt(t.cal) + ' سعرة';
    return `<div class="feature-section"><div class="pills">
      ${[['high', 'أعلى كارب'], ['medium', 'متوسط كارب']].map(([id, label]) =>
        `<button class="pill ${foodType() === id ? 'active' : ''}" data-food-mode="${id}" aria-pressed="${foodType() === id}">${label}</button>`).join('')}</div>
      <div class="metric-row"><span>السعرات المسجّلة</span><strong>${calorieCount ? calorieLabel : 'غير مسجّلة'}</strong></div>
      ${partial ? `<p class="subtle">وجبات بسعرات مسجّلة · ${fmt(calorieCount)} من ${fmt(meals.length)}</p>` : ''}
      ${!calorieCount || partial ? `<p class="subtle">الهدف اليومي ${fmt(t.cal)} سعرة</p>` : ''}
      ${[['protein', 'بروتين', 'p'], ['carbs', 'كارب', 'c'], ['fat', 'دهون', 'f']].map(([key, label, target]) =>
        `<div class="metric-row"><span>${label}</span><strong>${coverage[key] ? fmt(sum[key], 1) + ' / ' + fmt(t[target]) + ' جم' : 'غير مكتمل'}</strong></div>`).join('')}
      <p class="subtle">الأهداف قابلة للتعديل حسب احتياجك. الأرقام المسجلة من مدخلاتك وملصقات المنتجات.</p></div>`;
  }

  function review() {
    const stats = weeklySnapshot();
    const dates = Object.keys(get().reviews).sort();
    const latest = get().reviews[dates.at(-1)] || {};
    const recentCues = Object.entries(get().cues)
      .filter(([date]) => date >= stats.from && date <= stats.to).map(([, selected]) => selected);
    const cueSummary = cueGroups.map(({ title, options }) => {
      const counts = options.map(([id, label]) => [label, recentCues.filter(selected => selected.includes(id)).length]);
      const rows = counts.filter(([, count]) => count)
        .map(([label, count]) => `<li>${label} · ${fmt(count)} أيام</li>`).join('');
      return rows ? `<h3>${title}</h3><ul class="fit-cue-summary">${rows}</ul>` : '';
    }).join('');
    return `<section class="card feature-section"><h2>مراجعة الأسبوع</h2>
      <p class="subtle">آخر ٧ أيام · ${fmt(stats.meals)} وجبة مسجّلة${stats.walk === null ? '' : ` · ${fmt(stats.walk)} دقيقة مشي في سجل العادات`}</p>
      ${stats.sleepDays ? `<p class="subtle">متوسط النوم المسجّل ${fmt(stats.avgSleep, 1)} ساعة · الليالي المسجّلة ${fmt(stats.sleepDays)} من ٧</p>` : ''}
      ${cueSummary}
      ${latest.next ? `<p>خطوتك القادمة: <strong>${esc(latest.next)}</strong></p>` : ''}
      <form id="foodReviewForm" class="feature-form">
        <div class="form-grid"><label class="field">وش ساعدك؟<textarea name="worked" maxlength="220">${esc(get().reviews[today()]?.worked || '')}</textarea></label>
        <label class="field">وش صعّب عليك؟<textarea name="barrier" maxlength="220">${esc(get().reviews[today()]?.barrier || '')}</textarea></label></div>
        <label class="field">تعديل واحد للأسبوع القادم<input name="next" required maxlength="220" value="${esc(get().reviews[today()]?.next || '')}"></label>
        <button class="btn primary small" type="submit">حفظ المراجعة</button>
      </form>
      ${dates.length ? `<details class="feature-section"><summary>مراجعات سابقة</summary>
        <ul class="status-list">${dates.reverse().slice(0, 8).map(date => `<li class="meal-list-item">
          <strong>${esc(date)}</strong><p>${esc(get().reviews[date].next)}</p><p class="subtle">${esc(get().reviews[date].worked)} ${esc(get().reviews[date].barrier)}</p></li>`).join('')}</ul></details>` : ''}
    </section>`;
  }

  function actions(name, button) {
    const id = button.dataset.id;
    const plan = get();
    if (name === 'food-track' && nutritionModes.includes(id)) changeFood({ mode: id });
    if (name === 'food-cue' && cues.some(cue => cue[0] === id)) {
      const date = today();
      const wasFocused = document.activeElement === button;
      if (button.dataset.date !== date) {
        render(true);
        toast('تغيّر التاريخ. اختاري شعورك لليوم.');
      } else {
        const entries = plan.cues[date] || [];
        const next = entries.includes(id) ? entries.filter(item => item !== id) : [...entries, id];
        if (!changeFood({ cues: { ...plan.cues, [date]: next } })) return;
      }
      if (wasFocused) {
        document.querySelector(`button[data-action="food-cue"][data-id="${id}"]`)?.focus({ preventScroll: true });
      }
    }
    if (name === 'food-idea' && findMeal(id)) mealModal(findMeal(id));
    if (name === 'food-buy-missing') {
      const meal = choices().find(option => option.id === id);
      if (!meal) return;
      const missing = unlistedIngredients(meal, shoppingKeys(ingredientCounts()));
      if (missing.length) changeFood({ extras: items([...plan.extras, ...missing]) }, 'أُضيفت المكونات الناقصة للمشتريات.');
    }
    if (name === 'food-plan' && findMeal(id)) {
      const next = plan.plan.includes(id) ? plan.plan.filter(item => item !== id) : [...plan.plan, id];
      changeFood({ plan: next, bought: keepBought(next, plan.extras) });
    }
    if (name === 'food-bought' && ingredientCounts().has(id)) {
      changeFood({ bought: plan.bought.includes(id) ? plan.bought.filter(item => item !== id) : [...plan.bought, id] });
    }
    if (name === 'food-remove-item') {
      const extras = plan.extras.filter(item => item !== id);
      changeFood({ extras, bought: keepBought(plan.plan, extras) });
    }
    if (['food-repeat', 'food-edit-repeat', 'food-edit-saved'].includes(name)) {
      const favorite = plan.favorites.find(meal => meal.id === id);
      if (!favorite) return;
      if (name === 'food-edit-saved') return mealModal(favorite, null, { editSaved: true });
      if (name === 'food-edit-repeat') return mealModal(favorite);
      const state = getState();
      const previous = state.meals;
      const { ingredients, ...meal } = favorite;
      state.meals = [...previous, { ...meal, date: today(), id: 'meal_' + Date.now() + '_' + Math.floor(Math.random() * 100000) }];
      if (!save()) state.meals = previous;
      else {
        render(true);
        toast('أُضيفت وجبتك إلى اليوم.');
      }
    }
    if (name === 'food-edit-saved') {
      const favorite = plan.favorites.find(meal => meal.id === id);
      if (!favorite) return;
      openModal('تعديل الوجبة المحفوظة', `<form id="savedMealForm" class="feature-form">
        <input type="hidden" name="id" value="${esc(favorite.id)}">
        <label class="field">اسم الوجبة<input name="name" maxlength="100" required value="${esc(favorite.name)}"></label>
        <label class="field">نوع الوجبة<input name="slot" maxlength="40" value="${esc(favorite.slot)}"></label>
        <label class="field">المكونات (اختياري)<textarea name="ingredients" maxlength="450">${esc(favorite.ingredients.join('، '))}</textarea></label>
        ${Object.entries(numbers).map(([key, max]) => `<label class="field">${{cal:'السعرات',protein:'بروتين (جم)',carbs:'كارب (جم)',fat:'دهون (جم)'}[key]}<input type="number" name="${key}" min="0" max="${max}" step="any" value="${esc(favorite[key] ?? '')}" placeholder="اتركيه فارغًا إذا ما عندك قيمة"></label>`).join('')}
        <button class="btn primary block" type="submit">حفظ تعديلات الوجبة</button>
      </form>`);
    }
    if (name === 'food-unfavorite') {
      const next = plan.plan.filter(item => item !== id);
      changeFood({ favorites: plan.favorites.filter(item => item.id !== id), plan: next, bought: keepBought(next, plan.extras) });
    }
    if (name === 'food-target') {
      const list = [['goalHigh', 'سعرات اليوم الأعلى كارب', 4500, 800], ['goalMedium', 'سعرات اليوم المتوسط كارب', 4500, 800],
        ['protein', 'البروتين بالجرام', 300, 0], ['carbHigh', 'كارب اليوم الأعلى بالجرام', 600, 0],
        ['carbMedium', 'كارب اليوم المتوسط بالجرام', 600, 0], ['fatHigh', 'دهون اليوم الأعلى بالجرام', 300, 0],
        ['fatMedium', 'دهون اليوم المتوسط بالجرام', 300, 0]];
      openModal('أهدافك الغذائية', `<form id="foodTargetForm"><div class="form-grid">
        ${list.map(([key, label, max, min]) => `<label class="field">${label}<input name="${key}" type="number" min="${min}" max="${max}" required value="${getState().settings[key]}"></label>`).join('')}
        </div><button class="btn primary block" type="submit">حفظ الأهداف</button></form>`);
    }
  }

  function keepBought(plan, extras, updatedMeal) {
    const keep = new Set([...extras, ...plan.flatMap(id => (id === updatedMeal?.id ? updatedMeal : findMeal(id))?.ingredients || [])]);
    return get().bought.filter(item => keep.has(item));
  }

  const formIds = ['foodFiltersForm', 'foodGroceryForm', 'foodReviewForm', 'foodTargetForm', 'savedMealForm'];
  function submit(id, data) {
    if (!formIds.includes(id)) return false;
    if (id === 'foodFiltersForm') {
      filters = {
        query: plainText(data.query, 100),
        minutes: ['5','10','15','30'].includes(data.minutes) ? data.minutes : '',
        pantry: parseItems(data.pantry).filter(searchText),
        readyOnly: data.readyOnly === 'on'
      };
      render(true);
      document.getElementById('mealIdeaResults')?.focus();
    }
    if (id === 'foodGroceryForm') {
      const item = plainText(data.item, 80);
      if (item) changeFood({ extras: [...new Set([...get().extras, item])] }, 'انضاف الصنف للمشتريات.');
    }
    if (id === 'foodReviewForm' && plainText(data.next, 220)) {
      const review = Object.fromEntries(['worked', 'barrier', 'next'].map(key => [key, plainText(data[key], 220)]));
      changeFood({ reviews: { ...get().reviews, [today()]: review } }, 'انحفظت مراجعتك.');
    }
    if (id === 'savedMealForm') {
      const mealId = data.id;
      const name = plainText(data.name, 100);
      const slot = plainText(data.slot, 40) || 'وجبة';
      if (!mealId || !name || Object.entries(numbers).some(([key, max]) => data[key] != null && data[key] !== '' && !validNumber(data[key], 0, max))) {
        toast('راجعي اسم الوجبة والقيم المدخلة.');
        return true;
      }
      const favorite = get().favorites.find(item => item.id === mealId);
      if (!favorite) return true;
      const updated = { ...favorite, name, slot, ingredients: parseItems(data.ingredients),
        ...Object.fromEntries(Object.entries(numbers).map(([key]) => [key, data[key] == null || data[key] === '' ? null : Number(data[key])])) };
      const favorites = get().favorites.map(item => item.id === mealId ? updated : item);
      changeFood({ favorites }, 'انحفظت تعديلات الوجبة المحفوظة.', true);
    }
    if (id === 'foodTargetForm') {
      const bounds = { goalHigh: [800,4500], goalMedium: [800,4500], protein: [0,300], carbHigh: [0,600],
        carbMedium: [0,600], fatHigh: [0,300], fatMedium: [0,300] };
      if (Object.entries(bounds).some(([key, [min, max]]) => !validNumber(data[key], min, max))) return true;
      const state = getState();
      const previous = state.settings;
      state.settings = { ...previous, ...Object.fromEntries(Object.keys(bounds).map(key => [key, Number(data[key])])) };
      if (!save()) state.settings = previous;
      else {
        closeModal();
        render(true);
        toast('انحفظت أهدافك.');
      }
    }
    return true;
  }

  function favoriteEntry(entry, data) {
    const ingredients = parseItems(data.ingredients);
    if (data.favorite !== 'on') return get().favorites;
    const previous = get().favorites.find(item => item.name === entry.name && item.slot === entry.slot);
    const item = { id: previous?.id || 'saved_' + Date.now() + '_' + Math.floor(Math.random() * 100000),
      name: entry.name, slot: entry.slot, ingredients,
      ...Object.fromEntries(Object.keys(numbers).map(key => [key, entry[key] ?? previous?.[key] ?? null])) };
    return [...get().favorites.filter(meal => meal.id !== item.id), item];
  }

  function updateFavorite(id, entry, ingredientText) {
    const current = get();
    const original = current.favorites.find(meal => meal.id === id);
    if (!original) return;
    const originalText = original.ingredients.join('، ').replace(/\r\n?/g, '\n');
    const ingredientsChanged = ingredientText?.replace(/\r\n?/g, '\n') !== originalText;
    const ingredients = ingredientsChanged ? parseItems(ingredientText) : original.ingredients;
    const updatedMeal = { ...entry, id, ingredients };
    const favorites = current.favorites.map(meal => meal.id === id ? updatedMeal : meal);
    const plan = ingredientsChanged && !ingredients.length ? current.plan.filter(item => item !== id) : current.plan;
    const bought = ingredientsChanged ? keepBought(plan, current.extras, updatedMeal) : current.bought;
    changeFood({ favorites, plan, bought }, 'انحفظ تعديل وجبتك.', true);
  }

  return { view, review, actions, submit, favoriteEntry, updateFavorite, ingredientCounts, choices };
}

window.FitMeals = { createMeals, restoreFood, defaults, isRecordedNutrient };
})();

/* WEJDAN FIT — privacy-first, local-only fitness companion.
   Source: user's WEJDAN FIT V6; identity tokens: user's Figma Wejdan — Color.
   No backend, account, telemetry, AI API, or automatic calorie claims. */
(()=>{
'use strict';
const { createRoutines, restoreProgram, programDefaults } = window.FitRoutines;
const { createMeals, restoreFood, defaults: foodDefaults, isRecordedNutrient } = window.FitMeals;
const { createMealTools, restoreMealTools, photo: safePhoto } = window.FitMealTools;
const { createHabitsTools, restoreHabitsTools } = window.FitHabitsTools;
const { createDemoActivityProvider, labels: activityStatusLabels } = window.FitActivity;
const shell = window.FitShell || { native: false, text: () => undefined, init: () => {} };
const KEY=shell.native ? 'fit-iphone-web-workspace-v1' : 'fit-feature-review-20261209';
const BASE={version:1,settings:{startDate:'2026-11-23',startWeight:0,targetWeight:0,height:0,age:0,setupComplete:false,activity:'قليل جدًا',goalHigh:1650,goalMedium:1500,protein:100,carbHigh:200,carbMedium:140,fatHigh:50,fatMedium:60,trainingSets:1,theme:'light'},weights:[],meals:[],habits:{},workouts:{},foodModes:{},feelings:{},program:programDefaults(),foodPlan:foodDefaults()};
const deep=x=>JSON.parse(JSON.stringify(x));
function migrate(raw) {
  return { ...deep(BASE), ...raw,
    settings: { ...BASE.settings, ...raw.settings,
      startDate: validDate(raw.settings?.startDate) ? raw.settings.startDate : today() },
    weights: Array.isArray(raw.weights) ? raw.weights : [],
    meals: Array.isArray(raw.meals) ? raw.meals.filter(meal => meal && validDate(meal.date)).map((meal, index) => ({
      ...meal, id: typeof meal.id === 'string' && meal.id ? meal.id : 'legacy_meal_' + index,
      photo: safePhoto(meal.photo), draft: meal.draft === true
    })) : [],
    habits: raw.habits || {}, workouts: raw.workouts || {}, foodModes: raw.foodModes || {},
    program: restoreProgram(raw.program, validDate), foodPlan: restoreFood(raw.foodPlan, validDate, validNumber),
    mealTools: restoreMealTools(raw.mealTools, validDate), habitTools: restoreHabitsTools(raw.habitTools, validDate) };
}
function parseSaved() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (raw && typeof raw === 'object') return migrate(raw);
  } catch (_) {}
  return migrate({});
}
let deferredInstallPrompt=null;
let modalReturnFocus=null;
let state, view='home', toastTimer=null;
const activityProvider = createDemoActivityProvider();
const NAV=[['home','اليوم','home'],['workout','تماريني','dumbbell'],['food','أكلي','utensils'],['progress','تقدّمي','chart'],['more','المزيد','sparkles']];
const icons={home:'<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',dumbbell:'<path d="m6.5 6.5 11 11M3 10l7-7M14 21l7-7M5 12l7-7M12 19l7-7"/>',utensils:'<path d="M4 3v8a4 4 0 0 0 8 0V3M8 3v18M19 3v18M19 3c-3 2-3 8 0 9"/>',chart:'<path d="M3 3v18h18M6 16l5-5 4 3 5-8"/>',sparkles:'<path d="m12 3 1.6 5.4L19 10l-5.4 1.6L12 17l-1.6-5.4L5 10l5.4-1.6zM19 17l.8 2.2L22 20l-2.2.8L19 23l-.8-2.2L16 20l2.2-.8z"/>',moon:'<path d="M20 14.2A8 8 0 0 1 9.8 4 8.4 8.4 0 1 0 20 14.2Z"/>',sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4m0-14.2-1.4 1.4M6.3 17.7l-1.4 1.4"/>',heart:'<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 1 0-7.8 7.8L12 20.4l8.8-8.9a5.5 5.5 0 0 0 0-7.8z"/>',check:'<path d="m4 12 5 5L20 6"/>',weight:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M9 11a3 3 0 0 1 6 0m-3 0v3"/>',calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4m8-4v4M3 10h18"/>',play:'<path d="m8 5 12 7-12 7z"/>',info:'<circle cx="12" cy="12" r="10"/><path d="M12 11v6m0-10h.01"/>',award:'<circle cx="12" cy="9" r="6"/><path d="m7 14-2 8 7-3 7 3-2-8"/>',walk:'<circle cx="14" cy="4" r="2"/><path d="m6 20 3-6 3 2 2 6m-5-8 2-5 4 2 2 4m-6-8-3 4"/>',sleep:'<path d="M20 15A8 8 0 0 1 9 4 8 8 0 1 0 20 15Z"/>',add:'<path d="M12 5v14M5 12h14"/>',trash:'<path d="M3 6h18M8 6V4h8v2m-9 0 1 15h8l1-15M10 10v7m4-7v7"/>',download:'<path d="M12 3v12m-5-5 5 5 5-5M5 17v4h14v-4"/>',upload:'<path d="M12 17V5m-5 5 5-5 5 5M5 17v4h14v-4"/>',warning:'<path d="m12 3 10 18H2zM12 9v5m0 3v.3"/>',close:'<path d="M5 5l14 14M19 5 5 19"/>',coffee:'<path d="M3 8h14v7a7 7 0 0 1-14 0zM17 9h2a3 3 0 1 1 0 6h-2M2 21h18"/>'};
const I=(name,cls='')=>`<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${icons[name]||icons.sparkles}</svg>`;
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const validDate=d=>{if(typeof d!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(d))return false;const dt=new Date(d+'T12:00:00');return !Number.isNaN(dt.getTime())&&iso(dt)===d};
const validNumber=(v,min,max)=>v!==''&&v!==null&&v!==undefined&&Number.isFinite(Number(v))&&Number(v)>=min&&Number(v)<=max;
const n=x=>Number.isFinite(Number(x))?Number(x):0;
const fmt=(x,dp=0)=>Number(x||0).toLocaleString('ar-SA',{maximumFractionDigits:dp,minimumFractionDigits:0});
function iso(d=new Date()){let z=new Date(d.getTime()-d.getTimezoneOffset()*60000);return z.toISOString().slice(0,10)}
const today=()=>iso();
state=parseSaved();
const prettyDate=(d)=>new Date(d+'T12:00:00').toLocaleDateString('ar-SA',{weekday:'long',day:'numeric',month:'long'});
function dayOffset(s,days){const d=new Date(s+'T12:00:00');d.setDate(d.getDate()+days);return iso(d)}
function updateSaveIndicator(success=true){const el=document.getElementById('saveIndicator');if(!el)return;el.classList.toggle('is-saved',success);el.classList.toggle('is-error',!success);el.textContent=success?'✓ محفوظ على هذا الجهاز':'تعذّر الحفظ المحلي'}
function save(){try{localStorage.setItem(KEY,JSON.stringify(state));updateSaveIndicator(true);return true}catch(e){updateSaveIndicator(false);toast(shell.native ? 'تعذر الحفظ على الآيفون. تحققي من مساحة التخزين قبل إغلاق الواجهة.' : 'تعذر الحفظ في هذا المتصفح. جرّبي Safari/Chrome العادي وتحققي من مساحة التخزين.');return false}}
function foodType(d=today()){if(state.foodModes[d])return state.foodModes[d];const day=new Date(d+'T12:00:00').getDay();return [1,4,6].includes(day)?'high':'medium'}
function targets(d=today()){const high=foodType(d)==='high';return {type:high?'أعلى كارب':'متوسط كارب',cal:high?n(state.settings.goalHigh):n(state.settings.goalMedium),p:n(state.settings.protein),c:high?n(state.settings.carbHigh):n(state.settings.carbMedium),f:high?n(state.settings.fatHigh):n(state.settings.fatMedium)}}
function todayMeals(d=today()){return state.meals.filter(x=>x.date===d)}
const nutrientKeys = ['cal', 'protein', 'carbs', 'fat'];
function nutrientTotal(date = today()) {
  const total = { cal: 0, protein: 0, carbs: 0, fat: 0 };
  for (const meal of todayMeals(date)) {
    for (const key of nutrientKeys) {
      if (isRecordedNutrient(meal, key)) total[key] += Number(meal[key]);
    }
  }
  return total;
}
function nutrientCoverage(date = today()) {
  const meals = todayMeals(date);
  return Object.fromEntries(nutrientKeys.map(key => [key, meals.length > 0 && meals.every(meal => isRecordedNutrient(meal, key))]));
}
function workoutFinished(){return Object.values(state.workouts).filter(x=>x.finished).length}
function lastWeight(){const weights=state.weights.filter(x=>Number.isFinite(Number(x.kg))).sort((a,b)=>a.date.localeCompare(b.date));return weights.length?n(weights[weights.length-1].kg):n(state.settings.startWeight)}
function progressPct(){const goal=n(state.settings.startWeight)-n(state.settings.targetWeight);return goal<=0?0:Math.max(0,Math.min(100,((n(state.settings.startWeight)-lastWeight())/goal)*100))}
function activityDates(){const set=new Set();state.weights.forEach(x=>set.add(x.date));state.meals.forEach(x=>set.add(x.date));Object.keys(state.habits).forEach(d=>{const h=state.habits[d];if(h&&(n(h.walk)>0||n(h.sleep)>0||n(h.water)>0))set.add(d)});Object.entries(state.workouts).forEach(([k,w])=>{if(w.finished)set.add(k.slice(0,10))});Object.keys(state.program.sessions).forEach(date=>set.add(date));return set}
function activeWeekDays(){const days=activityDates();return Array.from({length:7},(_,i)=>dayOffset(today(),-i)).filter(d=>days.has(d)).length}
function toast(message){const el=document.getElementById('toast');el.textContent=message;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),3300)}
function confetti(){if(window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;const box=document.getElementById('celebration');box.innerHTML='';for(let i=0;i<30;i++){const p=document.createElement('i');p.className='petal';p.style.left=(Math.random()*100)+'%';p.style.animationDelay=(Math.random()*.8)+'s';p.style.background=['#6172B5','#9BC4EE','#BEDAF7','#207F4D'][i%4];box.append(p)}setTimeout(()=>box.innerHTML='',3400)}
function pageHeader(title,subtitle,eyebrow='WEJDAN FIT'){return `<section class="page-header"><div><div class="eyebrow">${esc(eyebrow)}</div><h1>${esc(title)}</h1><p>${esc(subtitle)}</p></div><div class="date-pill">${esc(prettyDate(today()))}</div></section>`}
function navRender(){const side=document.getElementById('sideNav'),bottom=document.getElementById('bottomNav');side.innerHTML=NAV.map(([id,label,icon])=>`<button class="nav-link ${view===id?'active':''}" data-view="${id}" ${view===id?'aria-current="page"':''}>${I(icon)}${shell.text(id) || label}</button>`).join('');bottom.innerHTML=NAV.map(([id,label,icon])=>`<button class="bottom-link ${view===id?'active':''}" data-view="${id}" ${view===id?'aria-current="page"':''}>${I(icon)}<span>${shell.text(id) || label}</span></button>`).join('')}
function render(restore=false){const sc=window.scrollY;document.documentElement.dataset.theme=state.settings.theme==='dark'?'dark':'light';navRender();document.getElementById('themeSwitch').innerHTML=I(state.settings.theme==='dark'?'sun':'moon');document.querySelector('meta[name="theme-color"]').content=state.settings.theme==='dark'?'#0E121C':'#6172B5';const root=document.getElementById('app');root.innerHTML=({home:homeView,workout:routines.workoutView,food:food.view,progress:progressView,more:moreView}[view]||homeView)();routines.tick();if(restore)window.scrollTo(0,sc)}
function navigate(to){if(!NAV.some(x=>x[0]===to))return;view=to;closeModal();render();window.scrollTo({top:0,behavior:'smooth'});document.getElementById('app')?.focus({preventScroll:true})}
const featureContext = {
  getState: () => state, today, dayOffset, prettyDate, validDate, validNumber,
  fmt, esc, pageHeader, save, render, navigate, toast, openModal, closeModal
};
const routines = createRoutines(featureContext);
const mealTools = createMealTools({ ...featureContext, mealModal, ingredientModal, targets, isRecordedNutrient });
const food = createMeals({ ...featureContext, mealModal, targets, foodType, nutrientTotal, nutrientCoverage, weeklySnapshot, mealTools });
const habitTools = createHabitsTools({ ...featureContext, routines, openQuickMeal: () => mealModal(null, null, { quick: true }) });

function homeView() {
  const meals = todayMeals().length;
  const habits = state.habits[today()] || {};
  return `${pageHeader('أهلًا بكِ في فيت وجدان', 'اختاري اللي يناسب وقتك وطاقتك اليوم.')}
    ${routines.homeCard()}
    ${habitTools.plansCard()}
    <div class="grid two feature-grid feature-section">
      <section class="card"><div class="card-header"><div><h2>أكلك اليوم</h2>
        <span class="card-sub">${meals ? fmt(meals) + ' وجبة أو سناك مسجّل' : 'سجّلي وجبة من أكلك المعتاد'}</span></div></div>
        <button class="btn secondary" data-view="food">افتحي أكلي</button></section>
      ${shell.native ? appleHealthNote() : activityTodayCard()}
      <section class="card"><div class="card-header"><div><h2>حركة ونوم وعادات</h2>
        <span class="card-sub">${fmt(activeWeekDays())} أيام متابعة خلال آخر ٧ أيام</span></div></div>
        ${habits.walk ? `<p>${fmt(habits.walk)} دقيقة مشي مسجّلة اليوم</p>` : ''}
        <p class="subtle">دقائق المشي اليدوية منفصلة عن خطوات المصدر.</p>
        <button class="btn secondary" data-action="open-habit">سجّلي عاداتك</button></section>
    </div>`;
}
function activityTime(value) {
  if (!value) return 'لا توجد قراءة محفوظة';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'وقت القراءة غير معروف' : date.toLocaleString('ar-SA', { dateStyle: 'medium', timeStyle: 'short' });
}
function appleHealthNote() {
  const language = document.documentElement.lang;
  return `<section class="card" lang="${language}" dir="auto" data-shell-language><h2 data-shell-text="health">${shell.text('health')}</h2><p data-shell-text="${shell.native ? 'healthOnIOS' : 'healthOnWeb'}">${shell.text(shell.native ? 'healthOnIOS' : 'healthOnWeb')}</p></section>`;
}
function activityTodayCard() {
  const snapshot = activityProvider.readOverview(today());
  const reading = snapshot.today;
  const hasReading = Boolean(reading && Number.isFinite(reading.count));
  const count = hasReading ? fmt(reading.count) : 'لا بيانات';
  const goal = Number(state.settings.stepsGoal) > 0 ? Number(state.settings.stepsGoal) : null;
  const showProgress = Boolean(goal && hasReading && snapshot.status === 'ready');
  const percent = goal && hasReading ? Math.min(100, Math.round(reading.count / goal * 100)) : 0;
  const stateText = snapshot.demo ? 'بيانات تجريبية' : snapshot.statusLabel;
  const timestamp = (hasReading && reading.readAt) || snapshot.week.filter(row => row.count !== null).at(-1)?.readAt;
  return `<section class="card activity-card" aria-labelledby="todayStepsTitle">
    <div class="card-header"><div><h2 id="todayStepsTitle">خطوات اليوم</h2><span class="card-sub">${esc(stateText)}</span></div>
      <span class="tag outline">${esc(snapshot.statusLabel)}</span></div>
    <div class="activity-count"><strong class="num">${count}</strong>${hasReading ? '<span>خطوة</span>' : ''}</div>
    ${showProgress ? `<div class="steps-progress" role="progressbar" aria-label="التقدم نحو هدف الخطوات" aria-valuemin="0" aria-valuemax="${goal}" aria-valuenow="${Math.min(reading.count, goal)}"><span style="width:${percent}%"></span></div><p class="subtle">${fmt(Math.min(reading.count, goal))} من ${fmt(goal)} خطوة</p>` : goal ? '<p class="subtle">لا يظهر تقدم الهدف قبل قراءة اليوم بحالة جاهزة.</p>' : '<p class="subtle">هدف الخطوات اختياري؛ حدديه من الأجهزة والربط إذا رغبتِ.</p>'}
    <div class="activity-meta"><span>المصدر: ${esc(reading?.source || snapshot.source)}</span><span>آخر قراءة: ${timestamp ? esc(activityTime(timestamp)) : 'لا توجد قراءة محفوظة'}</span></div>
    <div class="actions-row"><a class="btn-plain" href="#activity-week" data-view="progress">عرض الأسبوع</a><span class="demo-chip">بيانات تجريبية</span></div>
  </section>`;
}
function weeklySnapshot() {
  const to = today();
  const days = Array.from({ length: 7 }, (_, i) => dayOffset(to, -i));
  const from = days[6];
  const workouts = Object.entries(state.workouts).filter(([key, workout]) =>
    workout?.finished && key.slice(0, 10) >= from && key.slice(0, 10) <= to).length;
  const meals = state.meals.filter(meal => meal.date >= from && meal.date <= to).length;
  const walk = days.map(date => state.habits[date]?.walk).filter(value => validNumber(value, 0, 600));
  const sleep = days.map(date => state.habits[date]?.sleep).filter(value => validNumber(value, 0, 24));
  const walkTotal = walk.length ? walk.reduce((sum, value) => sum + Number(value), 0) : null;
  const avgSleep = sleep.length ? sleep.reduce((sum, value) => sum + Number(value), 0) / sleep.length : null;
  const weights = state.weights.filter(entry => validNumber(entry.kg, 25, 350) && entry.date >= from && entry.date <= to);
  return { from, to, workouts, meals, walk: walkTotal, avgSleep, sleepDays: sleep.length, weightEntries: weights.length };
}
function progressView(){const weight=lastWeight(),loss=Math.max(0,n(state.settings.startWeight)-weight),progress=progressPct(),weights=state.weights.slice().sort((a,b)=>a.date.localeCompare(b.date)),act=activityDates().size,days=activeWeekDays(),hab=state.habits[today()]||{},completed=workoutFinished();return `${pageHeader('تقدّمك يستاهل الاحتفال','نقيس التقدم بإنجازاتك وصحتك وقوتك، مو برقم الميزان وحده.','YOUR JOURNEY')}
${activityWeekCard()}
<section class="grid four"><article class="card kpi"><div class="label">وزنك الحالي</div><div class="big"><span class="num">${weight ? fmt(weight,1) : '—'}</span> <small>كجم</small></div></article><article class="card kpi"><div class="label">التغير من البداية</div><div class="big"><span class="num">${state.settings.startWeight && weight ? fmt(loss,1) : '—'}</span> <small>كجم</small></div></article><article class="card kpi"><div class="label">إكمال حصص المقاومة</div><div class="big">${fmt(completed)} <small>حصة</small></div></article><article class="card kpi"><div class="label">أيام المتابعة</div><div class="big">${fmt(act)} <small>يوم</small></div></article></section>
<section class="grid two" style="margin-top:19px;align-items:start"><article class="card"><div class="card-header"><h2>تطور الوزن</h2><span class="tag outline">${state.settings.targetWeight ? 'الهدف ' + fmt(state.settings.targetWeight) + ' كجم' : 'اختياري'}</span></div>${weightChart(weights)}<div class="soft-rule"></div><form id="weightForm"><div class="form-row"><label class="field">التاريخ<input type="date" name="date" required value="${today()}"/></label><label class="field">الوزن (كجم)<input type="number" name="kg" min="25" max="350" step="0.1" required placeholder="مثال: 79.5"/></label><button class="btn primary" type="submit">حفظ</button></div></form><p class="subtle">سجّلي وزنك عند رغبتك، ويفضل في ظروف قياس متشابهة. التذبذب اليومي طبيعي.</p></article>
<article class="card"><div class="card-header"><h2>رعاية جسمك اليوم</h2><span class="tag outline">الراحة إنجاز</span></div><form id="habitForm"><p class="subtle">سجّلي اللي يناسبك واتركي الباقي فاضي.</p><div class="form-grid">${habitNumberFields(hab)}<label class="field">طاقة اليوم<select name="energy">${[['','بدون تقييم'],['1','قليلة جدًا'],['2','قليلة'],['3','متوسطة'],['4','جيدة'],['5','ممتازة']].map(([v,l])=>`<option value="${v}" ${String(hab.energy||'')===v?'selected':''}>${l}</option>`).join('')}</select></label></div><label class="field" style="margin-top:12px">ملاحظة لجسمك أو مزاجك<textarea name="note" placeholder="كيف كان جسمك اليوم؟ هل احتجتِ راحة؟">${esc(hab.note||'')}</textarea></label><div class="actions-row" style="margin-top:12px"><button class="btn primary" type="submit">${I('heart')} حفظ اليوم</button><span class="subtle">ما فيه هدف ماء أو مشي مفروض عليك</span></div></form></article></section>
${routines.progress()}
${habitTools.progress()}
${food.review()}
<section class="card" style="margin-top:19px"><div class="card-header"><h2>سجل جلسات A وB السابقة</h2><span class="tag outline">آخر 12 جلسة</span></div>${workoutHistory()}</section>
<section class="card" style="margin-top:19px"><div class="card-header"><h2>سجل الميزان</h2><span class="tag outline">اختياري تمامًا</span></div>${weights.length?`<div class="table-wrap"><table class="data-table"><thead><tr><th>التاريخ</th><th>الوزن</th><th>التحكم</th></tr></thead><tbody>${weights.slice().reverse().map(x=>`<tr><td>${esc(x.date)}</td><td><span class="num">${fmt(x.kg,1)}</span> كجم</td><td><button class="btn-plain" data-action="delete-weight" data-date="${esc(x.date)}">حذف</button></td></tr>`).join('')}</tbody></table></div>`:'<div class="empty">لا توجد قياسات وزن مسجّلة بعد.</div>'}</section>`}
function activityWeekCard() {
  if (shell.native) return appleHealthNote();
  const snapshot = activityProvider.readOverview(today());
  const rows = snapshot.week;
  if (!rows.some(row => row.count !== null)) return `<section class="card activity-week" id="activity-week"><div class="card-header"><h2>خطوات آخر ٧ أيام</h2><span class="demo-chip">بيانات تجريبية</span></div><p class="empty">لا بيانات</p><p class="subtle">${esc(snapshot.statusLabel)}</p></section>`;
  const values = rows.filter(row => row.count !== null).map(row => row.count);
  const max = Math.max(1, ...values);
  const list = rows.map(row => {
    const date = row?.date || '';
    const dateValue = date ? new Date(`${date}T12:00:00`) : null;
    const label = dateValue ? dateValue.toLocaleDateString('ar-SA', { weekday: 'short' }) : 'غير متاح';
    const dayLabel = dateValue ? dateValue.toLocaleDateString('ar-SA', { day: 'numeric', month: 'numeric' }) : '—';
    const fullDate = dateValue ? dateValue.toLocaleDateString('ar-SA', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : 'تاريخ غير متاح';
    const missing = !row || row.count === null;
    const valueLabel = missing ? 'لا بيانات' : `${fmt(row.count)} خطوة`;
    const height = missing ? 0 : row.count === 0 ? 2 : Math.max(4, Math.round(row.count / max * 100));
    return `<li class="step-day" aria-label="${esc(fullDate)}: ${esc(valueLabel)}"><div class="step-bar-wrap"><span class="step-bar ${missing ? 'missing' : ''}" style="height:${height}%" aria-hidden="true"></span></div><strong>${missing ? 'لا بيانات' : fmt(row.count)}</strong><time datetime="${esc(date)}" title="${esc(fullDate)}"><span>${esc(label)}</span><small>${esc(dayLabel)}</small></time></li>`;
  }).join('');
  const textAlternative = rows.map(row => `<li>${esc(row.count === null ? `${row.date}: لا بيانات` : `${row.date}: ${fmt(row.count)} خطوة`)}</li>`).join('');
  return `<section class="card activity-week" id="activity-week"><div class="card-header"><h2>خطوات آخر ٧ أيام</h2><span class="demo-chip">بيانات تجريبية</span></div>
    <ul class="steps-chart" aria-label="رسم أعمدة خطوات الأسبوع">${list}</ul><h3 class="sr-only">ملخص نصّي لخطوات كل يوم</h3><ol class="sr-only">${textAlternative}</ol>
    <p class="subtle">المصدر: ${esc(snapshot.source)} · ${esc(snapshot.statusLabel)}</p></section>`;
}
function weightChart(weights){const baseline=state.settings.startWeight?[{date:state.settings.startDate,kg:n(state.settings.startWeight)}]:[];if(!baseline.length&&!weights.length)return '<p class="subtle">يظهر الرسم بعد تسجيل أول قياس.</p>';let pts=[...baseline,...weights.map(x=>({date:x.date,kg:n(x.kg)}))].sort((a,b)=>a.date.localeCompare(b.date));const uniqueByDate=new Map();pts.forEach(x=>uniqueByDate.set(x.date,x));pts=Array.from(uniqueByDate.values());let vals=pts.map(x=>x.kg);let low=Math.min(n(state.settings.targetWeight),...vals)-1,high=Math.max(n(state.settings.startWeight),...vals)+1;if(high-low<4)high=low+4;const w=560,h=210,l=30,r=18,t=15,b=32;function coord(p,i){return [l+(pts.length===1?.5:i/(pts.length-1))*(w-l-r),t+(high-p.kg)/(high-low)*(h-t-b)]}let lines=pts.map(coord),path=lines.map((x,i)=>(i?'L':'M')+x[0].toFixed(1)+' '+x[1].toFixed(1)).join(' '),area=path+` L${lines.at(-1)[0].toFixed(1)} ${h-b} L${lines[0][0].toFixed(1)} ${h-b} Z`;return `<div class="chart-wrap"><svg class="linechart" viewBox="0 0 ${w} ${h}" role="img" aria-label="منحنى سجل الوزن"><line class="gridline" x1="${l}" x2="${w-r}" y1="${t}" y2="${t}"/><line class="gridline" x1="${l}" x2="${w-r}" y1="${(h-b+t)/2}" y2="${(h-b+t)/2}"/><line class="gridline" x1="${l}" x2="${w-r}" y1="${h-b}" y2="${h-b}"/><text x="${l}" y="${t+13}">${fmt(high,1)}</text><text x="${l}" y="${h-b-8}">${fmt(low,1)}</text><path class="area" d="${area}"/><path class="trend" d="${path}"/>${lines.map(([x,y])=>`<circle class="dot" cx="${x}" cy="${y}" r="5"/>`).join('')}<text x="${l}" y="${h-6}">${esc(pts[0].date)}</text>${pts.length>1?`<text x="${w-100}" y="${h-6}">${esc(pts.at(-1).date)}</text>`:''}</svg></div>`}
function moreView() {
  const s = state.settings;
  const activityState = activityProvider.readOverview(today());
  const lastActivityRead = activityState.today && activityState.today.count !== null ? activityState.today : [...activityState.week].reverse().find(row => row.count !== null);
  const fields = [['startWeight','الوزن المرجعي (كجم)',25,350],['targetWeight','وزن الهدف (كجم)',25,350],
    ['height','الطول (سم)',100,230],['age','العمر (سنة)',18,100]];
  return `${pageHeader('المزيد', 'تفضيلاتك وحفظ بياناتك.')}
    <p class="subtle" lang="${document.documentElement.lang}" dir="auto" data-shell-language data-shell-text="partial">${shell.text('partial') || ''}</p>
    ${routines.preferences()}
    ${habitTools.settings()}
    <div class="grid two feature-grid feature-section">
      ${shell.native ? appleHealthNote() : `<section class="card activity-settings" aria-labelledby="activitySettingsTitle"><div class="card-header"><h2 id="activitySettingsTitle">الأجهزة والربط</h2><span class="demo-chip">بيانات تجريبية</span></div>
        <p>هذا عرض توضيحي فقط؛ لا يربط الهاتف أو الساعة ولا يطلب إذنًا حقيقيًا.</p>
        <dl class="activity-details"><div><dt>المصدر المختار</dt><dd>${esc(activityState.source)}</dd></div><div><dt>الإذن المقصود</dt><dd>قراءة الخطوات فقط</dd></div><div><dt>طريقة الفصل</dt><dd>إزالة إذن الخطوات من إعدادات المصدر. لا يوجد حساب مربوط في العرض التجريبي.</dd></div><div><dt>الحالة</dt><dd>${esc(activityState.statusLabel)}</dd></div><div><dt>آخر قراءة محفوظة في الجلسة</dt><dd>${lastActivityRead ? `${fmt(lastActivityRead.count)} خطوة · ${esc(activityTime(lastActivityRead.readAt))}` : 'لا توجد قراءة محفوظة'}</dd></div></dl>
        <p class="subtle">عند انقطاع الاتصال نعرض آخر قراءة ووقتها إن توفرت، ولا نصفها بأنها حديثة.</p>
        <label class="field" for="activityDemoStatus">محاكاة حالة الربط في العرض التجريبي<select id="activityDemoStatus" name="activityDemoStatus">${Object.entries(activityStatusLabels).map(([key, label]) => `<option value="${key}" ${activityProvider.getStatus() === key ? 'selected' : ''}>${esc(label)}</option>`).join('')}</select></label>
        <form id="activitySettingsForm" class="feature-form"><label class="field" for="stepsGoal">هدف الخطوات (اختياري)<input id="stepsGoal" name="stepsGoal" type="number" min="1" max="100000" step="1" value="${esc(s.stepsGoal || '')}" placeholder="اتركيه فارغًا بلا هدف"></label><button type="submit" class="btn secondary small">حفظ الهدف</button></form>
        <div class="actions-row"><button type="button" class="btn outline small" data-action="activity-sync">إعادة قراءة المثال</button><button type="button" class="btn outline small" data-action="activity-disconnect">فصل العرض التجريبي</button></div>
        <p><a href="https://developer.huawei.com/consumer/en/doc/hmscore-guides/application_description-0000001418052318/" target="_blank" rel="noopener noreferrer">متطلبات Huawei Health Service Kit الرسمية</a></p>
      </section>`}
      <section class="card"><h2>ملفك وهدفك</h2><form class="feature-form" id="settingsForm">
        <div class="form-grid">${fields.map(([key, label, min, max]) => `<label class="field">${label}
          <input type="number" name="${key}" min="${min}" max="${max}" step="${key.endsWith('Weight') ? '.1' : '1'}" value="${esc(s[key] || '')}"></label>`).join('')}</div>
        <label class="field">تاريخ بداية الخطة<input name="startDate" type="date" required value="${esc(s.startDate)}"></label>
        <button type="submit" class="btn primary small">حفظ ملفك</button>
      </form></section>
      <article class="grid" style="gap:18px">${mealTools.numbersVisible() && s.startWeight && s.height && s.age ? `<section class="card">
        <h2>تقدير احتياج الطاقة</h2><p>في الراحة: ${fmt(10*s.startWeight+6.25*s.height-5*s.age-161)} سعرة.</p>
        <p class="subtle">معادلة تقديرية تعتمد على العمر والطول والوزن. <a href="https://pubmed.ncbi.nlm.nih.gov/2305711/" target="_blank" rel="noopener noreferrer">مصدر المعادلة</a></p></section>` : ''}<section class="card"><h2>ثبّتي التطبيق على جوالك</h2>
        <button class="btn secondary" data-action="install-help">طريقة التثبيت</button></section>
        <section class="card"><h2>بياناتك وخصوصيتك</h2><p>سجلاتك محفوظة على هذا الجهاز. استخدمي النسخة الاحتياطية لنقلها إلى جهاز آخر.</p>
        <div class="actions-row"><button class="btn primary" data-action="export">${I('download')} تصدير JSON</button>
        <button class="btn outline" data-action="import">${I('upload')} ${shell.native ? 'استعادة نسخة JSON' : 'استيراد نسخة تجريبية'}</button></div>
        ${shell.native ? '<input id="importPicker" type="file" accept="application/json,.json" hidden>' : ''}
        <div class="soft-rule"></div><button class="btn danger small" data-action="reset-data">مسح بيانات المعاينة</button></section>
        <section class="card"><h2>مصادر التصميم السلوكي</h2>
          <ul><li><a href="https://www.jmir.org/2024/1/e54375" target="_blank" rel="noopener noreferrer">تكوين العادات في التطبيقات · JMIR</a></li>
          <li><a href="https://mhealth.jmir.org/2025/1/e63313" target="_blank" rel="noopener noreferrer">أدوات المتابعة والتغذية الراجعة · JMIR</a></li></ul>
        </section>
      </article>
    </div>`;
}
function openModal(title,body){if(!modalReturnFocus&&document.activeElement?.focus)modalReturnFocus=document.activeElement;closeModal(false);const modal=document.getElementById('modalRoot');modal.innerHTML=`<div class="modal-backdrop"><div class="modal" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="modal-head"><h2>${esc(title)}</h2><button class="icon-button" data-action="close-modal" aria-label="إغلاق">${I('close')}</button></div>${body}</div></div>`;document.body.style.overflow='hidden';modal.querySelector('.icon-button')?.focus()}
function closeModal(restore=true){document.getElementById('modalRoot').innerHTML='';document.body.style.overflow='';if(restore){const focused=modalReturnFocus;modalReturnFocus=null;if(focused?.isConnected)focused.focus({preventScroll:true})}}
const ingredientFields = [
  ['name', 'اسم المكوّن', 'type="text" maxlength="70" required'],
  ['grams', 'الكمية بالجرام', 'type="number" min="0.1" max="10000" required'],
  ['cal', 'سعرة لكل ١٠٠ جم', 'type="number" min="0" max="900" required'],
  ['protein', 'بروتين / ١٠٠ جم', 'type="number" min="0" max="100"'],
  ['carbs', 'كارب / ١٠٠ جم', 'type="number" min="0" max="100"'],
  ['fat', 'دهون / ١٠٠ جم', 'type="number" min="0" max="100"']
];

function ingredientRow(component = {}) {
  const fields = ingredientFields.map(([key, label, attrs]) => `<label class="field">${label}
    <input data-ingredient="${key}" ${attrs} ${key === 'name' ? '' : 'inputmode="decimal" step="any"'}
      value="${esc(component[key] ?? '')}"></label>`);
  return `<div class="ingredient-row"><div class="ingredient-row-head"><strong>مكوّن</strong>
    <button class="btn-plain" type="button" data-action="ingredient-remove" aria-label="حذف مكوّن">حذف</button></div>
    <div class="form-grid thirds">${fields.slice(0, 3).join('')}</div><div class="form-grid thirds">${fields.slice(3).join('')}</div></div>`;
}

function ingredientModal(recipe = null) {
  const components = recipe?.components.length ? recipe.components : [{}];
  openModal(recipe ? 'وصفة من قدر البيت' : 'حاسبة مقادير الوجبة', `<p class="muted">أدخلي وزن كل مكوّن وقيمته لكل ١٠٠ جم من الملصق أو مصدر موثوق. الناتج تقدير حسب مدخلاتك.</p>
    <form id="ingredientForm" class="feature-form">
      ${recipe ? `<input name="recipeId" type="hidden" value="${esc(recipe.id || '')}">
        <div class="form-grid"><label class="field">اسم الوصفة<input name="recipeName" maxlength="100" required value="${esc(recipe.name)}"></label>
        <label class="field">عدد الحصص في القدر<input name="servings" type="number" min="1" max="100" required value="${recipe.servings}"></label></div>` : ''}
      <div id="ingredientRows">${components.map(ingredientRow).join('')}</div>
      <div class="actions-row"><button class="btn secondary small" type="button" data-action="ingredient-add">+ مكوّن آخر</button>
        <button class="btn outline small" type="button" data-action="ingredient-calculate">احسبي الإجمالي</button></div>
      <div id="ingredientResult" role="status" class="ingredient-result" hidden></div>
      <div class="actions-row">${recipe ? `<button type="submit" class="btn primary">حفظ الوصفة</button>
        ${recipe.id ? `<button type="button" class="btn-plain" data-action="mealtool-recipe-delete" data-id="${recipe.id}">حذف الوصفة</button>` : ''}` :
        '<button type="button" class="btn primary" data-action="ingredient-to-meal">سجّلي الناتج كوجبة</button>'}</div>
    </form>`);
}

function ingredientTotal() {
  const rows = Array.from(document.querySelectorAll('.ingredient-row'));
  if (!rows.length || rows.length > 30) return null;
  const components = [];
  for (const row of rows) {
    const get = key => row.querySelector(`[data-ingredient="${key}"]`)?.value.trim() || '';
    const name = get('name');
    const grams = get('grams');
    const cal = get('cal');
    if (!name || !validNumber(grams, 0.1, 10000) || !validNumber(cal, 0, 900)) {
      toast('أدخلي اسم كل مكوّن ووزنه وسعراته لكل ١٠٠ جم.');
      return null;
    }
    const macros = ['protein', 'carbs', 'fat'].map(key => [key, get(key)]);
    if (macros.some(([, value]) => value && !validNumber(value, 0, 100))) {
      toast('راجعي قيم الماكروز لكل ١٠٠ جم.');
      return null;
    }
    components.push({ name: name.slice(0, 70), grams: Number(grams), cal: Number(cal),
      ...Object.fromEntries(macros.map(([key, value]) => [key, value ? Number(value) : null])) });
  }
  const ingredients = components.map(item => item.name);
  return { ...ingredientNutrition(components), name: ingredients.join('، ').slice(0, 100), ingredients, components };
}

function ingredientNutrition(components, servings = 1) {
  return Object.fromEntries(['cal', 'protein', 'carbs', 'fat'].map(key => {
    if (components.some(item => item[key] === null)) return [key, null];
    const total = components.reduce((sum, item) => sum + item[key] * item.grams / 100, 0);
    return [key, Math.round(total * 10 / servings) / 10];
  }));
}

function ingredientPreview() {
  const node = document.getElementById('ingredientResult');
  const total = ingredientTotal();
  if (!node) return total;
  node.hidden = !total;
  if (!total) return null;
  const field = document.querySelector('#ingredientForm [name="servings"]');
  const servings = Number(field?.value);
  const describe = ({ cal, protein, carbs, fat }) => {
    const grams = value => value === null ? 'غير مكتمل' : fmt(value, 1) + ' جم';
    return `${fmt(cal, 1)} سعرة · بروتين ${grams(protein)} · كارب ${grams(carbs)} · دهون ${grams(fat)}`;
  };
  node.innerHTML = `<div>الإجمالي: ${describe(total)}</div>` +
    (Number.isInteger(servings) && servings >= 1 && servings <= 100
      ? `<div>الحصة تقريبًا: ${describe(ingredientNutrition(total.components, servings))}</div>`
      : '');
  return total;
}

let mealDraftPhoto = '';
function mealModal(idea = null, calculated = null, options = {}) {
  const item = calculated || idea || {};
  const editSaved = options.editSaved;
  const original = options.edit ? item : null;
  const slots = ['فطور', 'غداء', 'عشاء', 'سناك', 'وجبة 1', 'وجبة 2', 'سناك اختياري'];
  if (editSaved && item.slot && !slots.includes(item.slot)) slots.push(item.slot);
  const countNutrition = !options.quick && (options.details || mealTools.numbersVisible());
  mealDraftPhoto = safePhoto(item.photo);
  const title = editSaved ? 'عدّلي الوجبة المحفوظة' : original ? 'كمّلي تسجيل الوجبة' : options.quick ? 'تسجيل وجبة سريع' : 'سجّلي وجبتك';
  openModal(title, `<form id="${editSaved ? 'savedMealForm' : 'mealForm'}" class="feature-form">
    ${editSaved ? `<input type="hidden" name="favoriteId" value="${esc(item.id)}">` : ''}
    <input type="hidden" name="entry" value="${esc(original?.id || '')}">
    <input type="hidden" name="quick" value="${options.quick ? '1' : ''}">
    <div class="form-grid">${editSaved ? '' : `<label class="field">التاريخ<input type="date" name="date" required value="${esc(original?.date || today())}"></label>`}
    <label class="field">نوع الوجبة<select name="slot">${slots.map(slot =>
      `<option ${item.slot === slot ? 'selected' : ''}>${esc(slot)}</option>`).join('')}</select></label></div>
    <label class="field">اسم الوجبة<input name="name" maxlength="100" ${options.quick ? 'placeholder="يكفي اسم أو صورة"' : 'required'} value="${esc(item.name || '')}"></label>
    ${options.quick || original ? `<label class="field">صورة الوجبة (اختياري)<input type="file" id="mealPhoto" accept="image/*"></label>
      <div id="mealPhotoPreview">${mealPhotoPreview()}</div><p id="mealPhotoStatus" class="subtle" role="status"></p>` : ''}
    ${countNutrition ? `<div class="form-grid">${[['cal','السعرات',4000],['protein','بروتين (جم)',300],['carbs','كارب (جم)',600],['fat','دهون (جم)',300]]
      .map(([key, label, max]) => `<label class="field">${label}<input type="number" name="${key}" min="0" max="${max}" step="any" inputmode="decimal"
        value="${esc(item[key] ?? '')}" placeholder="اختياري"></label>`).join('')}</div>` :
      ['cal','protein','carbs','fat'].map(key => `<input type="hidden" name="${key}" value="${esc(item[key] ?? '')}">`).join('')}
    ${original?.draft ? '<label class="fit-check"><input type="checkbox" name="finishDraft"> اعتبري تسجيل الوجبة مكتملًا حتى لو بدون أرقام</label>' : ''}
    ${options.quick ? '<p class="subtle">ينحفظ تسجيلًا جزئيًا وتقدرين تكملينه لاحقًا.</p>' :
      `${editSaved ? '' : '<label class="fit-check"><input type="checkbox" name="favorite"> احفظيها ضمن وجباتي</label>'}
      <label class="field">مكونات الوجبة (اختياري)<textarea name="ingredients" maxlength="450" placeholder="افصلي بين الأصناف بفاصلة">${esc(Array.isArray(item.ingredients) ? item.ingredients.join('، ') : '')}</textarea></label>`}
    <button class="btn primary block" type="submit">${options.quick ? 'احفظي مؤقتًا' : 'حفظ الوجبة'}</button></form>`);
}

function mealPhotoPreview() {
  return mealDraftPhoto ? `<div class="actions-row"><img class="meal-photo" src="${mealDraftPhoto}" alt="صورة وجبتك">
    <button type="button" class="btn-plain" data-action="meal-remove-photo">إزالة الصورة</button></div>` : '';
}

async function loadMealPhoto(input) {
  const file = input.files?.[0];
  if (!file) return;
  const form = input.form;
  const submit = form.querySelector('[type="submit"]');
  const status = form.querySelector('#mealPhotoStatus');
  const image = new Image();
  let url;
  submit.disabled = true;
  input.disabled = true;
  status.textContent = 'نعالج الصورة على جهازك…';
  try {
    if (!file.type.startsWith('image/') || file.size > 20 * 1024 * 1024) throw Error('image');
    url = URL.createObjectURL(file);
    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = reject;
      image.src = url;
    });
    if (!form.isConnected) return;
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 440 / Math.max(image.naturalWidth, image.naturalHeight));
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext('2d');
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const result = [0.72, 0.5, 0.3].map(quality => safePhoto(canvas.toDataURL('image/jpeg', quality))).find(Boolean);
    if (!result) throw Error('image');
    mealDraftPhoto = result;
    form.querySelector('#mealPhotoPreview').innerHTML = mealPhotoPreview();
    status.textContent = 'الصورة جاهزة للحفظ.';
  } catch (_) {
    if (form.isConnected) status.textContent = 'تعذّرت قراءة الصورة. جرّبي صورة JPEG أو PNG أصغر.';
  } finally {
    if (url) URL.revokeObjectURL(url);
    if (form.isConnected) {
      submit.disabled = false;
      input.disabled = false;
      input.value = '';
    }
  }
}
const habitMeasures = [
  { key: 'walk', label: 'مشي مريح (دقيقة)', max: 600, step: 1 },
  { key: 'sleep', label: 'النوم (ساعة)', max: 24, step: 0.5 },
  { key: 'water', label: 'الماء (كوب)', max: 40, step: 1 }
];
function habitNumberFields(habits) {
  return habitMeasures.map(({ key, label, max, step }) => {
    const value = validNumber(habits[key], 0, max) ? Number(habits[key]) : '';
    return `<label class="field">${label}<input type="number" name="${key}" min="0" max="${max}" step="${step}" value="${value}"></label>`;
  }).join('');
}
function habitModal(){const h=state.habits[today()]||{};openModal('كيف كان جسمك اليوم؟',`<form id="habitForm"><p class="subtle">سجّلي اللي يناسبك واتركي الباقي فاضي.</p><div class="form-grid">${habitNumberFields(h)}<label class="field">طاقة اليوم<select name="energy">${[['','بدون تقييم'],['1','منخفضة جدًا'],['2','منخفضة'],['3','عادية'],['4','جيدة'],['5','عالية']].map(([v,l])=>`<option value="${v}" ${String(h.energy||'')===v?'selected':''}>${l}</option>`).join('')}</select></label></div><label class="field" style="margin-top:12px">ملاحظة لطيفة<textarea name="note">${esc(h.note||'')}</textarea></label><button class="btn primary block" style="margin-top:12px" type="submit">حفظ يومي ✳</button></form>`)}
function workoutHistory(){const rows=Object.entries(state.workouts).filter(([key,w])=>w&&w.finished).sort((a,b)=>b[0].localeCompare(a[0])).slice(0,12);if(!rows.length)return '<div class="empty">بعد أول جلسة مكتملة بيظهر تاريخ تمرينك وتقدم العدّات والأوزان هنا.</div>';return '<div class="table-wrap"><table class="data-table"><thead><tr><th>اليوم</th><th>الجلسة</th><th>المجموعات</th><th>العدّات والأوزان</th></tr></thead><tbody>'+rows.map(([key,w])=>{const count=Object.values(w.sets||{}).reduce((acc,sets)=>acc+(Array.isArray(sets)?sets.filter(Boolean).length:0),0);const details=Object.entries(w.metrics||{}).filter(([,m])=>m&&((m.reps??'')!==''||(m.kg??'')!=='')).map(([id,m])=>esc(id)+': '+(m.reps===undefined?'—':fmt(m.reps))+' عدة / '+(m.kg===undefined?'—':fmt(m.kg,1))+' كجم').join('، ');return '<tr><td>'+esc((w.date||key.slice(0,10)))+'</td><td>'+esc(w.session||key.slice(-1))+'</td><td>'+count+'</td><td>'+(details||'لم تُدخل التفاصيل')+'</td></tr>'}).join('')+'</tbody></table></div>'}
function exportJSON(){const doc={app:'WEJDAN FIT',exportedAt:new Date().toISOString(),data:state};const blob=new Blob([JSON.stringify(doc,null,2)],{type:'application/json'});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`WEJDAN_FIT_demo_${today()}.json`;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),4000);toast('تم تجهيز النسخة الاحتياطية')}
function demoBackup() {
  const now = new Date();
  const ago = days => {
    const local = new Date(now.getFullYear(), now.getMonth(), now.getDate() - days);
    return local.getFullYear() + '-' + String(local.getMonth() + 1).padStart(2, '0') + '-' + String(local.getDate()).padStart(2, '0');
  };
  const session = { day: 0, week: 1, mode: 'short', activity: 'moves', selected: ['glute'], before: 0 };
  const example = {
    settings: { setupComplete: true, startDate: ago(6) },
    workouts: {},
    weights: [{ date: ago(2), kg: 68.4 }, { date: ago(6), kg: 69 }],
    meals: [
      { id: 'demo-lunch', date: ago(0), name: 'وجبة مثال · أرز وخضار', slot: 'غداء', cal: 350 },
      { id: 'demo-snack', date: ago(0), name: 'سناك مثال · تسجيل جزئي', slot: 'سناك', cal: null, draft: true }
    ],
    habits: { [ago(0)]: { walk: 0, sleep: 7 } },
    foodPlan: { cues: { [ago(0)]: ['hungry', 'calm'] } },
    program: { ...programDefaults(), badges: true, sessions: {
      [ago(1)]: { ...session, startedAt: now.getTime() - 86400000 },
      [ago(4)]: { ...session, startedAt: now.getTime() - 345600000, done: true, minutes: 5, after: 0, next: 0 },
      [ago(8)]: { ...session, startedAt: now.getTime() - 691200000, done: true, minutes: 4, after: 0, next: 0 }
    } }
  };
  return new Blob([JSON.stringify(example)], { type: 'application/json' });
}
function importJSON(file) {
  const reader = new FileReader();
  const invalid = 'ملف النسخة الاحتياطية غير صالح؛ لم نغيّر سجلاتك';
  reader.onerror = () => toast('تعذّرت قراءة الملف؛ لم نغيّر سجلاتك');
  reader.onload = () => {
    try {
      const parsed = JSON.parse(reader.result);
      const restored = parsed.data || parsed;
      if (!restored || typeof restored !== 'object' || !restored.settings || typeof restored.settings !== 'object' ||
          !Array.isArray(restored.weights) || !Array.isArray(restored.meals) || !restored.workouts ||
          typeof restored.workouts !== 'object' || Array.isArray(restored.workouts)) throw Error('format');
      if (restored.weights.some(entry => !entry || !validDate(entry.date) || !validNumber(entry.kg, 25, 350)) ||
          restored.meals.some(entry => !entry || !validDate(entry.date) ||
            (entry.cal != null && !validNumber(entry.cal, 0, 4000)))) throw Error('invalid-rows');
      const message = shell.native
        ? 'استعادة الملف تستبدل سجلات واجهة فيت المشتركة على هذا الآيفون فقط. متأكدة؟'
        : 'تحميل المثال سيستبدل سجلات المعاينة في هذا المتصفح. متأكدة؟';
      if (!confirm(message)) return;
      const previous = state;
      state = migrate(restored);
      if (!save()) {
        state = previous;
        toast('تعذّر حفظ النسخة؛ بقيت بياناتك السابقة كما هي');
        return;
      }
      render();
      toast('استعدنا بياناتك من النسخة الاحتياطية ✓');
    } catch {
      toast(invalid);
    }
  };
  reader.readAsText(file);
}
// Actions
function installHelp(){const ios=/iPhone|iPad|iPod/.test(navigator.userAgent);openModal('خلي WEJDAN FIT على شاشة جوالك',`<p class="muted">${ios?'على الآيفون: افتحي رابط التطبيق عبر Safari، اضغطي زر المشاركة، ثم «إضافة إلى الشاشة الرئيسية / Add to Home Screen». فعّلي خيار «فتح كتطبيق ويب» عند ظهوره.':'على أندرويد: افتحي الرابط في Chrome، واختاري «تثبيت التطبيق» من القائمة ⋮ أو من نافذة التثبيت إذا ظهرت.'}</p><div class="alert warn">${I('info')}<div>إنجازاتك تنحفظ محليًا على نفس الجوال والمتصفح. GitHub لا يستقبل سجلاتك، ولا توجد مزامنة بين الأجهزة. صدّري نسخة احتياطية من «المزيد» كل فترة ولا تفتحي التطبيق في وضع خاص.</div></div>${deferredInstallPrompt?'<button class="btn primary block" data-action="install-native">تثبيت التطبيق الآن</button>':''}`)}
function onboard() {
  openModal('أهلًا بكِ في فيت وجدان', `<p>تقدرين تبدئين من اليوم. سجلاتك تُحفظ على هذا الجهاز.</p>
    <button class="btn primary block" data-action="skip-setup">ابدئي الآن</button>`);
}
function handleClick(e) {
  if (e.target.classList?.contains('modal-backdrop')) {
    if (state.settings.setupComplete) closeModal();
    return;
  }
  const nav = e.target.closest('[data-view]');
  if (nav) return navigate(nav.dataset.view);
  const foodMode = e.target.closest('[data-food-mode]');
  if (foodMode && ['high', 'medium'].includes(foodMode.dataset.foodMode)) {
    const previous = state.foodModes;
    state.foodModes = { ...previous, [today()]: foodMode.dataset.foodMode };
    if (!save()) state.foodModes = previous;
    else render(true);
    return;
  }
  const button = e.target.closest('[data-action]');
  if (!button) return;
  const { action, id, date } = button.dataset;
  if (action.startsWith('fit-')) return routines.action(action, button);
  if (action.startsWith('mealtool-')) return mealTools.actions(action.slice(9), button);
  if (action.startsWith('habittool-')) return habitTools.actions(action.slice(10), button);
  if (action.startsWith('food-')) return food.actions(action, button);
  switch (action) {
    case 'close-modal':
      if (state.settings.setupComplete) closeModal();
      break;
    case 'install-help':
      installHelp();
      break;
    case 'install-native':
      if (deferredInstallPrompt) {
        deferredInstallPrompt.prompt();
        deferredInstallPrompt = null;
        closeModal();
      }
      break;
    case 'skip-setup': {
      const previous = state.settings;
      state.settings = { ...previous, setupComplete: true };
      if (!save()) state.settings = previous;
      else {
        closeModal();
        render();
        habitTools.consumeShortcut();
      }
      break;
    }
    case 'open-meal':
      mealModal(null, null, { details: id === 'details' });
      break;
    case 'open-quick-meal':
      mealModal(null, null, { quick: true });
      break;
    case 'edit-meal': {
      const item = state.meals.find(meal => meal.id === id);
      if (item) mealModal(item, null, { edit: true, details: !state.mealTools.occasions[today()]?.hideNumbers });
      break;
    }
    case 'meal-remove-photo': {
      mealDraftPhoto = '';
      const preview = document.getElementById('mealPhotoPreview');
      if (preview) preview.innerHTML = '';
      const status = document.getElementById('mealPhotoStatus');
      if (status) status.textContent = 'تُزال الصورة عند الحفظ.';
      break;
    }
    case 'open-ingredient':
      ingredientModal();
      break;
    case 'ingredient-add':
      if (document.querySelectorAll('.ingredient-row').length >= 30) return toast('الحد ٣٠ مكوّنًا للوصفة.');
      document.getElementById('ingredientRows')?.insertAdjacentHTML('beforeend', ingredientRow());
      document.getElementById('ingredientResult').hidden = true;
      break;
    case 'ingredient-remove':
      if (document.querySelectorAll('.ingredient-row').length <= 1) return toast('احتفظي بمكوّن واحد على الأقل');
      button.closest('.ingredient-row')?.remove();
      document.getElementById('ingredientResult').hidden = true;
      break;
    case 'ingredient-calculate':
      ingredientPreview();
      break;
    case 'ingredient-to-meal': {
      const total = ingredientPreview();
      if (total?.cal > 4000) toast('للكمية الكبيرة، احفظيها في «قدر البيت» وسجّلي حصتك فقط.');
      else if (total) mealModal(null, total, { details: mealTools.numbersVisible() });
      break;
    }
    case 'open-habit':
      habitModal();
      break;
    case 'activity-sync':
      activityProvider.sync(); render(true); toast('أُعيد عرض بيانات المثال التجريبي.');
      break;
    case 'activity-disconnect':
      activityProvider.disconnect(); render(true); toast('فُصل العرض التجريبي.');
      break;
    case 'delete-meal': {
      if (!confirm('حذف هذه الوجبة من السجل؟')) return;
      const previous = state.meals;
      state.meals = previous.filter(meal => meal.id !== id);
      if (!save()) state.meals = previous;
      else render(true);
      break;
    }
    case 'delete-weight': {
      if (!confirm('حذف هذا الوزن المسجل؟')) return;
      const previous = state.weights;
      state.weights = previous.filter(row => row.date !== date);
      if (!save()) state.weights = previous;
      else render(true);
      break;
    }
    case 'export':
      exportJSON();
      break;
    case 'import':
      if (shell.native) document.getElementById('importPicker')?.click();
      else importJSON(demoBackup());
      break;
    case 'reset-data': {
      if (!confirm('هذا سيمسح سجلات المعاينة في هذا المتصفح. متأكدة؟')) return;
      if (!confirm('تأكيد أخير لمسح بيانات المعاينة؟')) return;
      const previous = state;
      state = migrate({});
      if (!save()) state = previous;
      else {
        render();
        onboard();
        toast('أعيدت المساحة إلى البداية');
      }
      break;
    }
  }
}
function handleSubmit(e){
 const form=e.target;
 const formId=form.getAttribute('id');
 if (!formId) return;
 e.preventDefault();
 const d=Object.fromEntries(new FormData(form).entries());
 if(e.submitter?.name)d[e.submitter.name]=e.submitter.value;
 if(routines.submit(formId,d)||food.submit(formId,d)||mealTools.submit(formId,d)||habitTools.submit(formId,d))return;
 if(formId==='ingredientForm'){
  const total = ingredientTotal();
  if (total && d.recipeName?.trim() && validNumber(d.servings, 1, 100) && Number.isInteger(Number(d.servings))) {
    mealTools.recipeSave({ id: d.recipeId, name: d.recipeName.trim().slice(0, 100),
      servings: Number(d.servings), components: total.components });
  }
  return;
 }
 if(formId==='mealForm'||formId==='savedMealForm'){
  const editSaved = formId === 'savedMealForm';
  const bounds = { cal: 4000, protein: 300, carbs: 600, fat: 300 };
  const previousMeals = state.meals;
  const original = d.entry ? previousMeals.find(meal => meal.id === d.entry) : null;
  if (d.entry && !original) return toast('ما لقينا الوجبة لتعديلها.');
  const photo = safePhoto(mealDraftPhoto);
  const quick = d.quick === '1';
  const name = d.name?.trim() || (quick && photo ? 'صورة وجبة' : '');
  if (!name || (!editSaved && !validDate(d.date)) ||
      Object.entries(bounds).some(([key, max]) => d[key] != null && d[key] !== '' && !validNumber(d[key], 0, max))) {
    toast('راجعي اسم أو صورة الوجبة، والتاريخ والقيم المدخلة.');
    return;
  }
  const nutrients = Object.fromEntries(Object.keys(bounds).map(key => [key, d[key] == null || d[key] === '' ? null : Number(d[key])]));
  if (editSaved) return food.updateFavorite(d.favoriteId, {
    slot: String(d.slot || 'وجبة').slice(0, 40), name: name.slice(0, 100), ...nutrients
  }, d.ingredients);
  const entry = { ...original, id: original?.id || 'meal_' + Date.now() + '_' + Math.floor(Math.random() * 100000),
    date: d.date, slot: String(d.slot || 'وجبة').slice(0, 40), name: name.slice(0, 100), ...nutrients, photo,
    draft: quick || Boolean(original?.draft && nutrients.cal === null && d.finishDraft !== 'on') };
  const previous = state.foodPlan;
  state.meals = original ? previousMeals.map(item => item === original ? entry : item) : [...previousMeals, entry];
  state.foodPlan = { ...previous, favorites: food.favoriteEntry(entry, d) };
  if (!save()) {
    state.meals = previousMeals;
    state.foodPlan = previous;
    return;
  }
  mealDraftPhoto = '';
  closeModal();
  render(true);
  toast(quick ? 'انحفظ التسجيل الجزئي.' : 'انحفظت وجبتك، بالعافية ♡');
  return;
 }
 if(formId==='weightForm'){
  if(!validDate(d.date)||!validNumber(d.kg,25,350)){toast('تأكدي من التاريخ والوزن');return}
  const previous=state.weights;state.weights=previous.filter(x=>x.date!==d.date);state.weights.push({date:d.date,kg:Number(d.kg)});
  if(!save()){state.weights=previous;return}confetti();render(true);toast('سجّلنا القياس، وشكرًا لاهتمامك بنفسك');return;
 }
 if(formId==='habitForm'){
  if (habitMeasures.some(({ key, max }) => d[key] != null && d[key] !== '' && !validNumber(d[key], 0, max))) {
    toast('تأكدي من دقائق المشي والنوم والماء');
    return;
  }
  const date = today();
  const previous = state.habits[date];
  const measures = Object.fromEntries(habitMeasures.map(({ key }) =>
    [key, d[key] == null || d[key] === '' ? null : Number(d[key])]));
  state.habits[date] = { ...previous, ...measures, energy: d.energy || '', note: String(d.note || '').slice(0, 600) };
  if (!save()) {
    if (previous) state.habits[date] = previous;
    else delete state.habits[date];
    return;
  }
  closeModal();
  render(true);
  toast('شكراً إنك اعتنيتِ بيومك ♡');
  return;
 }
 if(formId==='settingsForm'){
  const ranges = { startWeight: [25,350], targetWeight: [25,350], height: [100,230], age: [18,100] };
  if (!validDate(d.startDate) || Object.entries(ranges).some(([key, [min, max]]) =>
    d[key] !== '' && !validNumber(d[key], min, max))) {
    toast('راجعي القيم المدخلة.');
    return;
  }
  const previous = state.settings;
  state.settings = { ...previous, startDate: d.startDate,
    ...Object.fromEntries(Object.keys(ranges).map(key => [key, d[key] === '' ? 0 : Number(d[key])])) };
  if (!save()) state.settings = previous;
  else {
    render(true);
    toast('انحفظ ملفك.');
  }
 }
 if(formId==='activitySettingsForm'){
  const goal = d.stepsGoal === '' ? null : Number(d.stepsGoal);
  if (goal !== null && (!Number.isInteger(goal) || goal < 1 || goal > 100000)) { toast('أدخلي هدفًا اختياريًا بين ١ و١٠٠٬٠٠٠ خطوة.'); return; }
  const previous = state.settings.stepsGoal;
  if (goal === null) delete state.settings.stepsGoal;
  else state.settings.stepsGoal = goal;
  if (!save()) { if (previous === undefined) delete state.settings.stepsGoal; else state.settings.stepsGoal = previous; return; }
  render(true); toast('انحفظ هدف الخطوات الاختياري.'); return;
 }
}
function handleChange(e) {
  if (e.target.id === 'importPicker' && shell.native) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) importJSON(file);
  } else if (e.target.id === 'mealPhoto') loadMealPhoto(e.target);
  else if (e.target.id === 'activityDemoStatus') { activityProvider.setStatus(e.target.value); render(true); }
}
function init(){shell.init(navRender);window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferredInstallPrompt=e});document.getElementById('installHelpBtn')?.addEventListener('click',installHelp);document.getElementById('themeSwitch').addEventListener('click',()=>{state.settings.theme=state.settings.theme==='dark'?'light':'dark';save();render(true)});document.addEventListener('click',handleClick);document.addEventListener('submit',handleSubmit);document.addEventListener('change',handleChange);setInterval(routines.tick, 1000);document.addEventListener('keydown',e=>{const modal=document.querySelector('#modalRoot .modal');if(e.key==='Escape'&&modal&&state.settings.setupComplete){closeModal();return}if(e.key==='Tab'&&modal){const focusables=Array.from(modal.querySelectorAll('button:not([disabled]),a[href],input:not([disabled]):not([type=hidden]),select:not([disabled]),textarea:not([disabled])')).filter(x=>x.getClientRects().length);if(!focusables.length)return;const first=focusables[0],last=focusables[focusables.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}}});render();save();if(!state.settings.setupComplete)onboard();else habitTools.consumeShortcut();if(!shell.native && 'serviceWorker'in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('./sw.js').catch(()=>{});}
init();
})();

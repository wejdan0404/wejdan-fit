/* WEJDAN FIT — privacy-first, local-only fitness companion.
   Source: user's WEJDAN FIT V6; identity tokens: user's Figma Wejdan — Color.
   No backend, account, telemetry, AI API, or automatic calorie claims. */
(()=>{
'use strict';
const { createRoutines, restoreProgram, programDefaults } = window.FitRoutines;
const { createMeals, restoreFood, defaults: foodDefaults, isRecordedNutrient } = window.FitMeals;
const KEY='wejdan-fit-app-v1';
const BASE={version:1,settings:{startDate:'2026-11-23',startWeight:0,targetWeight:0,height:0,age:0,setupComplete:false,activity:'قليل جدًا',goalHigh:1650,goalMedium:1500,protein:100,carbHigh:200,carbMedium:140,fatHigh:50,fatMedium:60,trainingSets:1,theme:'light'},weights:[],meals:[],habits:{},workouts:{},foodModes:{},feelings:{},program:programDefaults(),foodPlan:foodDefaults()};
const deep=x=>JSON.parse(JSON.stringify(x));
function migrate(raw) {
  return { ...deep(BASE), ...raw,
    settings: { ...BASE.settings, ...raw.settings,
      startDate: validDate(raw.settings?.startDate) ? raw.settings.startDate : today() },
    weights: Array.isArray(raw.weights) ? raw.weights : [],
    meals: Array.isArray(raw.meals) ? raw.meals : [],
    habits: raw.habits || {}, workouts: raw.workouts || {}, foodModes: raw.foodModes || {},
    program: restoreProgram(raw.program, validDate), foodPlan: restoreFood(raw.foodPlan, validDate) };
}
function parseSaved() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (raw && typeof raw === 'object') return migrate(raw);
  } catch (_) {}
  return migrate({});
}
let deferredInstallPrompt=null;
let modalReturnFocus=null,ingredientRowCount=0;
let state, view='home', toastTimer=null;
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
function save(){try{localStorage.setItem(KEY,JSON.stringify(state));updateSaveIndicator(true);return true}catch(e){updateSaveIndicator(false);toast('تعذر الحفظ في هذا المتصفح. جرّبي Safari/Chrome العادي وتحققي من مساحة التخزين.');return false}}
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
function navRender(){const side=document.getElementById('sideNav'),bottom=document.getElementById('bottomNav');side.innerHTML=NAV.map(([id,label,icon])=>`<button class="nav-link ${view===id?'active':''}" data-view="${id}" ${view===id?'aria-current="page"':''}>${I(icon)}${label}</button>`).join('');bottom.innerHTML=NAV.map(([id,label,icon])=>`<button class="bottom-link ${view===id?'active':''}" data-view="${id}" ${view===id?'aria-current="page"':''}>${I(icon)}<span>${label}</span></button>`).join('')}
function render(restore=false){const sc=window.scrollY;document.documentElement.dataset.theme=state.settings.theme==='dark'?'dark':'light';navRender();document.getElementById('themeSwitch').innerHTML=I(state.settings.theme==='dark'?'sun':'moon');document.querySelector('meta[name="theme-color"]').content=state.settings.theme==='dark'?'#0E121C':'#6172B5';const root=document.getElementById('app');root.innerHTML=({home:homeView,workout:routines.workoutView,food:food.view,progress:progressView,more:moreView}[view]||homeView)();routines.tick();if(restore)window.scrollTo(0,sc)}
function navigate(to){if(!NAV.some(x=>x[0]===to))return;view=to;closeModal();render();window.scrollTo({top:0,behavior:'smooth'});document.getElementById('app')?.focus({preventScroll:true})}
const featureContext = {
  getState: () => state, today, dayOffset, prettyDate, validDate, validNumber,
  fmt, esc, pageHeader, save, render, navigate, toast, openModal, closeModal
};
const routines = createRoutines(featureContext);
const food = createMeals({ ...featureContext, mealModal, targets, foodType, nutrientTotal, nutrientCoverage, weeklySnapshot });

function homeView() {
  const meals = todayMeals().length;
  const habits = state.habits[today()] || {};
  return `${pageHeader('أهلًا بكِ في فيت وجدان', 'اختاري اللي يناسب وقتك وطاقتك اليوم.')}
    ${routines.homeCard()}
    <div class="grid two feature-grid feature-section">
      <section class="card"><div class="card-header"><div><h2>أكلك اليوم</h2>
        <span class="card-sub">${meals ? fmt(meals) + ' وجبة أو سناك مسجّل' : 'سجّلي وجبة من أكلك المعتاد'}</span></div></div>
        <button class="btn secondary" data-view="food">افتحي أكلي</button></section>
      <section class="card"><div class="card-header"><div><h2>حركة ونوم وعادات</h2>
        <span class="card-sub">${fmt(activeWeekDays())} أيام متابعة خلال آخر ٧ أيام</span></div></div>
        ${habits.walk ? `<p>${fmt(habits.walk)} دقيقة مشي مسجّلة اليوم</p>` : ''}
        <button class="btn secondary" data-action="open-habit">سجّلي عاداتك</button></section>
    </div>`;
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
<section class="grid four"><article class="card kpi"><div class="label">وزنك الحالي</div><div class="big"><span class="num">${weight ? fmt(weight,1) : '—'}</span> <small>كجم</small></div></article><article class="card kpi"><div class="label">التغير من البداية</div><div class="big"><span class="num">${state.settings.startWeight && weight ? fmt(loss,1) : '—'}</span> <small>كجم</small></div></article><article class="card kpi"><div class="label">إكمال حصص المقاومة</div><div class="big">${fmt(completed)} <small>حصة</small></div></article><article class="card kpi"><div class="label">أيام المتابعة</div><div class="big">${fmt(act)} <small>يوم</small></div></article></section>
<section class="grid two" style="margin-top:19px;align-items:start"><article class="card"><div class="card-header"><h2>تطور الوزن</h2><span class="tag outline">${state.settings.targetWeight ? 'الهدف ' + fmt(state.settings.targetWeight) + ' كجم' : 'اختياري'}</span></div>${weightChart(weights)}<div class="soft-rule"></div><form id="weightForm"><div class="form-row"><label class="field">التاريخ<input type="date" name="date" required value="${today()}"/></label><label class="field">الوزن (كجم)<input type="number" name="kg" min="25" max="350" step="0.1" required placeholder="مثال: 79.5"/></label><button class="btn primary" type="submit">حفظ</button></div></form><p class="subtle">سجّلي وزنك عند رغبتك، ويفضل في ظروف قياس متشابهة. التذبذب اليومي طبيعي.</p></article>
<article class="card"><div class="card-header"><h2>رعاية جسمك اليوم</h2><span class="tag outline">الراحة إنجاز</span></div><form id="habitForm"><p class="subtle">سجّلي اللي يناسبك واتركي الباقي فاضي.</p><div class="form-grid">${habitNumberFields(hab)}<label class="field">طاقة اليوم<select name="energy">${[['','بدون تقييم'],['1','قليلة جدًا'],['2','قليلة'],['3','متوسطة'],['4','جيدة'],['5','ممتازة']].map(([v,l])=>`<option value="${v}" ${String(hab.energy||'')===v?'selected':''}>${l}</option>`).join('')}</select></label></div><label class="field" style="margin-top:12px">ملاحظة لجسمك أو مزاجك<textarea name="note" placeholder="كيف كان جسمك اليوم؟ هل احتجتِ راحة؟">${esc(hab.note||'')}</textarea></label><div class="actions-row" style="margin-top:12px"><button class="btn primary" type="submit">${I('heart')} حفظ اليوم</button><span class="subtle">ما فيه هدف ماء أو مشي مفروض عليك</span></div></form></article></section>
${routines.progress()}
${food.review()}
<section class="card" style="margin-top:19px"><div class="card-header"><h2>سجل جلسات A وB السابقة</h2><span class="tag outline">آخر 12 جلسة</span></div>${workoutHistory()}</section>
<section class="card" style="margin-top:19px"><div class="card-header"><h2>سجل الميزان</h2><span class="tag outline">اختياري تمامًا</span></div>${weights.length?`<div class="table-wrap"><table class="data-table"><thead><tr><th>التاريخ</th><th>الوزن</th><th>التحكم</th></tr></thead><tbody>${weights.slice().reverse().map(x=>`<tr><td>${esc(x.date)}</td><td><span class="num">${fmt(x.kg,1)}</span> كجم</td><td><button class="btn-plain" data-action="delete-weight" data-date="${esc(x.date)}">حذف</button></td></tr>`).join('')}</tbody></table></div>`:'<div class="empty">لا توجد قياسات وزن مسجّلة بعد.</div>'}</section>`}
function weightChart(weights){const baseline=state.settings.startWeight?[{date:state.settings.startDate,kg:n(state.settings.startWeight)}]:[];if(!baseline.length&&!weights.length)return '<p class="subtle">يظهر الرسم بعد تسجيل أول قياس.</p>';let pts=[...baseline,...weights.map(x=>({date:x.date,kg:n(x.kg)}))].sort((a,b)=>a.date.localeCompare(b.date));const uniqueByDate=new Map();pts.forEach(x=>uniqueByDate.set(x.date,x));pts=Array.from(uniqueByDate.values());let vals=pts.map(x=>x.kg);let low=Math.min(n(state.settings.targetWeight),...vals)-1,high=Math.max(n(state.settings.startWeight),...vals)+1;if(high-low<4)high=low+4;const w=560,h=210,l=30,r=18,t=15,b=32;function coord(p,i){return [l+(pts.length===1?.5:i/(pts.length-1))*(w-l-r),t+(high-p.kg)/(high-low)*(h-t-b)]}let lines=pts.map(coord),path=lines.map((x,i)=>(i?'L':'M')+x[0].toFixed(1)+' '+x[1].toFixed(1)).join(' '),area=path+` L${lines.at(-1)[0].toFixed(1)} ${h-b} L${lines[0][0].toFixed(1)} ${h-b} Z`;return `<div class="chart-wrap"><svg class="linechart" viewBox="0 0 ${w} ${h}" role="img" aria-label="منحنى سجل الوزن"><line class="gridline" x1="${l}" x2="${w-r}" y1="${t}" y2="${t}"/><line class="gridline" x1="${l}" x2="${w-r}" y1="${(h-b+t)/2}" y2="${(h-b+t)/2}"/><line class="gridline" x1="${l}" x2="${w-r}" y1="${h-b}" y2="${h-b}"/><text x="${l}" y="${t+13}">${fmt(high,1)}</text><text x="${l}" y="${h-b-8}">${fmt(low,1)}</text><path class="area" d="${area}"/><path class="trend" d="${path}"/>${lines.map(([x,y])=>`<circle class="dot" cx="${x}" cy="${y}" r="5"/>`).join('')}<text x="${l}" y="${h-6}">${esc(pts[0].date)}</text>${pts.length>1?`<text x="${w-100}" y="${h-6}">${esc(pts.at(-1).date)}</text>`:''}</svg></div>`}
function moreView() {
  const s = state.settings;
  const fields = [['startWeight','الوزن المرجعي (كجم)',25,350],['targetWeight','وزن الهدف (كجم)',25,350],
    ['height','الطول (سم)',100,230],['age','العمر (سنة)',18,100]];
  return `${pageHeader('المزيد', 'تفضيلاتك وحفظ بياناتك.')}
    ${routines.preferences()}
    <div class="grid two feature-grid feature-section">
      <section class="card"><h2>ملفك وهدفك</h2><form class="feature-form" id="settingsForm">
        <div class="form-grid">${fields.map(([key, label, min, max]) => `<label class="field">${label}
          <input type="number" name="${key}" min="${min}" max="${max}" step="${key.endsWith('Weight') ? '.1' : '1'}" value="${esc(s[key] || '')}"></label>`).join('')}</div>
        <label class="field">تاريخ بداية الخطة<input name="startDate" type="date" required value="${esc(s.startDate)}"></label>
        <button type="submit" class="btn primary small">حفظ ملفك</button>
      </form></section>
      <article class="grid" style="gap:18px">${state.foodPlan.mode === 'calories' && s.startWeight && s.height && s.age ? `<section class="card">
        <h2>تقدير احتياج الطاقة</h2><p>في الراحة: ${fmt(10*s.startWeight+6.25*s.height-5*s.age-161)} سعرة.</p>
        <p class="subtle">معادلة تقديرية تعتمد على العمر والطول والوزن. <a href="https://pubmed.ncbi.nlm.nih.gov/2305711/" target="_blank" rel="noopener noreferrer">مصدر المعادلة</a></p></section>` : ''}<section class="card"><h2>ثبّتي التطبيق على جوالك</h2>
        <button class="btn secondary" data-action="install-help">طريقة التثبيت</button></section>
        <section class="card"><h2>بياناتك وخصوصيتك</h2><p>سجلاتك محفوظة على هذا الجهاز. استخدمي النسخة الاحتياطية لنقلها إلى جهاز آخر.</p>
        <div class="actions-row"><button class="btn primary" data-action="export">${I('download')} تصدير JSON</button>
        <button class="btn outline" data-action="import">${I('upload')} استيراد نسخة</button></div>
        <input id="importPicker" type="file" accept="application/json,.json" hidden>
        <div class="soft-rule"></div><button class="btn danger small" data-action="reset-data">حذف سجلاتي المحلية</button></section>
        <section class="card"><h2>مصادر التصميم السلوكي</h2>
          <ul><li><a href="https://www.jmir.org/2024/1/e54375" target="_blank" rel="noopener noreferrer">تكوين العادات في التطبيقات · JMIR</a></li>
          <li><a href="https://mhealth.jmir.org/2025/1/e63313" target="_blank" rel="noopener noreferrer">أدوات المتابعة والتغذية الراجعة · JMIR</a></li></ul>
        </section>
      </article>
    </div>`;
}
function openModal(title,body){if(!modalReturnFocus&&document.activeElement?.focus)modalReturnFocus=document.activeElement;closeModal(false);const modal=document.getElementById('modalRoot');modal.innerHTML=`<div class="modal-backdrop"><div class="modal" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="modal-head"><h2>${esc(title)}</h2><button class="icon-button" data-action="close-modal" aria-label="إغلاق">${I('close')}</button></div>${body}</div></div>`;document.body.style.overflow='hidden';modal.querySelector('.icon-button')?.focus()}
function closeModal(restore=true){document.getElementById('modalRoot').innerHTML='';document.body.style.overflow='';if(restore){const focused=modalReturnFocus;modalReturnFocus=null;if(focused?.isConnected)focused.focus({preventScroll:true})}}
function ingredientRow(){const i=++ingredientRowCount;return `<div class="ingredient-row" data-row="${i}"><div class="ingredient-row-head"><strong>مكوّن ${i}</strong><button class="btn-plain" type="button" data-action="ingredient-remove" aria-label="حذف مكون">حذف</button></div><div class="form-grid thirds"><label class="field">اسم المكوّن<input data-ingredient="name" type="text" placeholder="أرز مطبوخ" maxlength="70" required></label><label class="field">الكمية بالجرام<input data-ingredient="grams" type="number" inputmode="decimal" min="0.1" max="10000" step="any" placeholder="150" required></label><label class="field">سعرة لكل 100 جم<input data-ingredient="cal" type="number" inputmode="decimal" min="0" max="900" step="any" placeholder="130" required></label></div><div class="form-grid thirds"><label class="field">بروتين / 100 جم<input data-ingredient="protein" type="number" min="0" max="100" step="any" placeholder="اختياري"></label><label class="field">كارب / 100 جم<input data-ingredient="carbs" type="number" min="0" max="100" step="any" placeholder="اختياري"></label><label class="field">دهون / 100 جم<input data-ingredient="fat" type="number" min="0" max="100" step="any" placeholder="اختياري"></label></div></div>`}
function ingredientModal(){ingredientRowCount=0;openModal('حاسبة مقادير الوجبة',`<p class="muted">أدخلي وزن كل مكوّن وقيمته لكل 100 جم من الملصق أو مصدر موثوق. الناتج تقدير يعتمد على مدخلاتك، وليس تحليلًا تلقائيًا للطعام.</p><div class="alert warn" style="margin-bottom:15px">راجعي ملصقات المكونات إذا عندك حساسية غذائية.</div><div id="ingredientRows">${ingredientRow()}</div><div class="actions-row" style="margin-top:12px"><button class="btn secondary small" type="button" data-action="ingredient-add">+ مكوّن آخر</button><button class="btn outline small" type="button" data-action="ingredient-calculate">احسبي الإجمالي</button></div><div id="ingredientResult" role="status" aria-live="polite" class="ingredient-result" hidden></div><button class="btn primary block" style="margin-top:18px" type="button" data-action="ingredient-to-meal">سجّلي الناتج كوجبة</button>`)}
function ingredientTotal(){const rows=Array.from(document.querySelectorAll('.ingredient-row'));if(!rows.length){toast('أضيفي مكونًا واحدًا على الأقل');return null}const out={name:[],cal:0,protein:0,carbs:0,fat:0,known:{protein:true,carbs:true,fat:true}};for(const row of rows){const get=k=>row.querySelector(`[data-ingredient="${k}"]`)?.value??'';const grams=get('grams'),cal=get('cal'),name=get('name').trim();if(!name||!validNumber(grams,0.1,10000)||!validNumber(cal,0,900)){toast('أدخلي اسم كل مكون ووزنه وسعراته لكل 100 جم');return null}const w=Number(grams)/100;out.name.push(name);out.cal+=w*Number(cal);for(const key of ['protein','carbs','fat']){const v=get(key);if(v===''){out.known[key]=false;continue}if(!validNumber(v,0,100)){toast('راجعي قيم الماكروز: لكل 100 جم، من 0 إلى 100');return null}out[key]+=w*Number(v)}}if(out.cal>4000){toast('الإجمالي أكبر من 4000 سعرة؛ راجعي المقادير');return null}out.ingredients=out.name.slice();out.name=out.name.join("، ");out.cal=Math.round(out.cal);for(const k of ['protein','carbs','fat'])out[k]=out.known[k]?Math.round(out[k]*10)/10:null;return out}
function ingredientPreview(){const t=ingredientTotal();if(!t)return null;const node=document.getElementById('ingredientResult');if(node){node.hidden=false;node.textContent=`الوجبة: ${t.cal} سعرة · بروتين ${t.protein===null?'غير مكتمل':t.protein+' جم'} · كارب ${t.carbs===null?'غير مكتمل':t.carbs+' جم'} · دهون ${t.fat===null?'غير مكتمل':t.fat+' جم'}`;}return t}
function mealModal(idea = null, calculated = null, { editSaved = false } = {}) {
  const item = calculated || idea || {};
  const countNutrition = state.foodPlan.mode === 'calories';
  const slots = ['فطور', 'غداء', 'عشاء', 'سناك', 'وجبة 1', 'وجبة 2', 'سناك اختياري'];
  if (editSaved && item.slot && !slots.includes(item.slot)) slots.push(item.slot);
  openModal(editSaved ? 'عدّلي الوجبة المحفوظة' : 'سجّلي وجبتك', `<form id="${editSaved ? 'savedMealForm' : 'mealForm'}" class="feature-form">
    ${editSaved ? `<input type="hidden" name="favoriteId" value="${esc(item.id)}">` : ''}
    <div class="form-grid">${editSaved ? '' : `<label class="field">التاريخ<input type="date" name="date" required value="${today()}"></label>`}
    <label class="field">نوع الوجبة<select name="slot">${slots.map(slot =>
      `<option ${item.slot === slot ? 'selected' : ''}>${esc(slot)}</option>`).join('')}</select></label></div>
    <label class="field">اسم الوجبة<input name="name" maxlength="100" required value="${esc(item.name || '')}"></label>
    ${countNutrition ? `<div class="form-grid">${[['cal','السعرات',4000],['protein','بروتين (جم)',300],['carbs','كارب (جم)',600],['fat','دهون (جم)',300]]
      .map(([key, label, max]) => `<label class="field">${label}<input type="number" name="${key}" min="0" max="${max}" step="any" inputmode="decimal" value="${esc(item[key] ?? '')}" placeholder="اختياري"></label>`).join('')}</div>` :
      ['cal','protein','carbs','fat'].map(key => `<input type="hidden" name="${key}" value="${esc(item[key] ?? '')}">`).join('')}
    ${editSaved ? '' : '<label class="fit-check"><input type="checkbox" name="favorite"> احفظيها ضمن وجباتي</label>'}
    <label class="field">المكونات لحفظها مع الوجبة (اختياري)<textarea name="ingredients" maxlength="450" placeholder="افصلي بين الأصناف بفاصلة">${esc(Array.isArray(item.ingredients) ? item.ingredients.join('، ') : '')}</textarea></label>
    <button class="btn primary block" type="submit">حفظ الوجبة</button>
  </form>`);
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
function exportJSON(){const doc={app:'WEJDAN FIT',exportedAt:new Date().toISOString(),data:state};const blob=new Blob([JSON.stringify(doc,null,2)],{type:'application/json'});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`WEJDAN_FIT_backup_${today()}.json`;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),4000);toast('تم تجهيز النسخة الاحتياطية')}
function importJSON(file){const reader=new FileReader();reader.onload=()=>{try{const obj=JSON.parse(reader.result);const dat=obj.data||obj;if(!dat||typeof dat!=='object'||!dat.settings||typeof dat.settings!=='object'||!Array.isArray(dat.weights)||!Array.isArray(dat.meals)||!dat.workouts||typeof dat.workouts!=='object'||Array.isArray(dat.workouts))throw Error('format');if(dat.weights.some(x=>!x||!validDate(x.date)||!validNumber(x.kg,25,350))||dat.meals.some(x=>!x||!validDate(x.date)||(x.cal!=null&&!validNumber(x.cal,0,4000))))throw Error('invalid-rows');if(!confirm('استيراد النسخة سيستبدل بياناتك الحالية في هذا المتصفح. متأكدة؟'))return;const previous=state;state=migrate(dat);if(!save()){state=previous;throw Error('save-failed')}render();toast('استعدنا بياناتك من النسخة الاحتياطية ✓')}catch(e){toast(e.message==='save-failed'?'تعذّر حفظ النسخة؛ بقيت بياناتك السابقة كما هي':'ملف النسخة الاحتياطية غير صالح؛ لم نغيّر سجلاتك')}};reader.readAsText(file)}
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
      }
      break;
    }
    case 'open-meal':
      mealModal();
      break;
    case 'open-ingredient':
      ingredientModal();
      break;
    case 'ingredient-add':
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
      if (total) mealModal(null, total);
      break;
    }
    case 'open-habit':
      habitModal();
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
      document.getElementById('importPicker')?.click();
      break;
    case 'reset-data': {
      if (!confirm('هذا سيحذف جميع سجلاتك المحلية بعد آخر نسخة احتياطية. متأكدة؟')) return;
      if (!confirm('تأكيد أخير: حذف سجلات WEJDAN FIT؟')) return;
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
 e.preventDefault();
 const d=Object.fromEntries(new FormData(form).entries());
 if(e.submitter?.name)d[e.submitter.name]=e.submitter.value;
 if(routines.submit(form.id,d)||food.submit(form.id,d))return;
 if(form.id==='mealForm'||form.id==='savedMealForm'){
  const editSaved = form.id === 'savedMealForm';
  const bounds = { cal: 4000, protein: 300, carbs: 600, fat: 300 };
  if (!d.name?.trim() || (!editSaved && !validDate(d.date)) ||
      Object.entries(bounds).some(([key, max]) => d[key] != null && d[key] !== '' && !validNumber(d[key], 0, max))) {
    toast(editSaved ? 'راجعي اسم الوجبة والقيم المدخلة' : 'راجعي تاريخ الوجبة والقيم المدخلة');
    return;
  }
  const entry = { slot: String(d.slot || 'وجبة').slice(0, 40), name: d.name.trim().slice(0, 100),
    ...Object.fromEntries(Object.keys(bounds).map(key => [key, d[key] == null || d[key] === '' ? null : Number(d[key])])) };
  if (editSaved) return food.updateFavorite(d.favoriteId, entry, d.ingredients);
  const previous = state.foodPlan;
  state.meals.push({ ...entry, id: 'meal_' + Date.now() + '_' + Math.floor(Math.random() * 100000), date: d.date });
  state.foodPlan = { ...previous, favorites: food.favoriteEntry(entry, d) };
  if(!save()) {
    state.meals.pop();
    state.foodPlan = previous;
    return;
  }
  closeModal();
  render(true);
  toast('انحفظت وجبتك، بالعافية ♡');
  return;
 }
 if(form.id==='weightForm'){
  if(!validDate(d.date)||!validNumber(d.kg,25,350)){toast('تأكدي من التاريخ والوزن');return}
  const previous=state.weights;state.weights=previous.filter(x=>x.date!==d.date);state.weights.push({date:d.date,kg:Number(d.kg)});
  if(!save()){state.weights=previous;return}confetti();render(true);toast('سجّلنا القياس، وشكرًا لاهتمامك بنفسك');return;
 }
 if(form.id==='habitForm'){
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
 if(form.id==='settingsForm'){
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
}
function handleChange(e) {
  if (e.target.id === 'importPicker' && e.target.files?.length) importJSON(e.target.files[0]);
}
function init(){window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferredInstallPrompt=e});document.getElementById('installHelpBtn')?.addEventListener('click',installHelp);document.getElementById('themeSwitch').addEventListener('click',()=>{state.settings.theme=state.settings.theme==='dark'?'light':'dark';save();render(true)});document.addEventListener('click',handleClick);document.addEventListener('submit',handleSubmit);document.addEventListener('change',handleChange);setInterval(routines.tick, 1000);document.addEventListener('keydown',e=>{const modal=document.querySelector('#modalRoot .modal');if(e.key==='Escape'&&modal&&state.settings.setupComplete){closeModal();return}if(e.key==='Tab'&&modal){const focusables=Array.from(modal.querySelectorAll('button:not([disabled]),a[href],input:not([disabled]):not([type=hidden]),select:not([disabled]),textarea:not([disabled])')).filter(x=>x.getClientRects().length);if(!focusables.length)return;const first=focusables[0],last=focusables[focusables.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}}});render();save();if(!state.settings.setupComplete)onboard();if('serviceWorker'in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('./sw.js').catch(()=>{});}
init();
})();

const vm = require('node:vm');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const data = new Map();
const storage = {
  getItem: key => data.get(key) ?? null,
  setItem: (key, value) => data.set(key, String(value))
};
let clock = new Date(2026, 11, 8, 12).getTime();
class Clock extends Date {
  constructor(...args) { super(...(args.length ? args : [clock])); }
  static now() { return clock; }
}

function makeEnv() {
  const elements = new Map();
  const ingredientRows = [];
  const el = id => {
    if (!elements.has(id)) elements.set(id, {
      innerHTML: '', textContent: '', value: '', style: {}, dataset: {},
      classList: { add() {}, remove() {}, toggle() {} },
      addEventListener() {}, focus() {}, scrollIntoView() {}, querySelector() { return { focus() {} }; }
    });
    return elements.get(id);
  };
  const window = { scrollY: 0, matchMedia: () => ({ matches: true }), addEventListener() {}, scrollTo() {} };
  const document = {
    getElementById: el,
    querySelector(selector) { return selector === '#ingredientForm [name="servings"]' ? el('recipeServings') : { content: '' }; },
    querySelectorAll(selector) { return selector === '.ingredient-row' ? ingredientRows : []; },
    addEventListener() {},
    body: { style: {} }, documentElement: { dataset: {} }
  };
  const context = vm.createContext({
    window, document, localStorage: storage, navigator: { userAgent: 'test' }, location: { protocol: 'file:' },
    Date: Clock, URL, URLSearchParams, confirm: () => true, setTimeout() {}, clearTimeout() {}, setInterval() {},
    FormData: class { constructor(form) { this.data = form.data; } entries() { return Object.entries(this.data); } },
    FileReader: class { readAsText(file) { this.result = file.text; this.onload(); } }
  });
  ['routines.js', 'meals.js', 'meal-tools.js', 'habit-tools.js'].forEach(file => vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), context));
  const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8').replace(
    /init\(\);\s*\}\)\(\);\s*$/,
    'globalThis.test={getState:()=>state,handleClick,handleSubmit,today,importJSON,workoutHistory,nutrientCoverage,routines,food,mealTools,habitTools,weeklySnapshot};init();})();'
  );
  vm.runInContext(app, context);
  return { ...context.test, el, ingredientRows };
}

function submit(env, id, fields) {
  env.handleSubmit({ target: { id, getAttribute: name => name === 'id' ? id : null, data: fields }, preventDefault() {} });
}
function click(env, action, fields = {}) {
  const button = { dataset: { action, ...fields } };
  env.handleClick({ target: { closest: selector => selector === '[data-action]' ? button : null } });
}

const env = makeEnv();
const state = env.getState;
const start = env.today();
click(env, 'skip-setup');
assert.equal(state().settings.setupComplete, true);
assert.equal(state().foodPlan.mode, 'habits');
assert.equal(env.routines.planDay(), 0);
click(env, 'fit-quick');
assert.match(env.el('app').innerHTML, /القصيرة|قصيرة/);
submit(env, 'fitStartForm', { activity: 'moves', 'move-glute': 'on' });
assert.equal(state().program.sessions[start], undefined, 'unapproved movement stays closed');
submit(env, 'fitApprovalForm', { id: 'glute', note: 'توجيه الحركة', confirmed: 'on' });
submit(env, 'fitStartForm', { activity: 'moves', 'move-glute': 'on' });
submit(env, 'fitBeforeForm', { before: '2' });
assert.equal(state().program.sessions[start].mode, 'short');
assert.equal(state().program.sessions[start].until - state().program.sessions[start].startedAt, 300000);
submit(env, 'fitLogForm', { minutes: '3', effort: '2', after: '3' });
assert.equal(state().program.sessions[start].minutes, 3);
assert.equal(env.routines.needsReview(), true);
assert.ok(!env.routines.canAdvance());
clock += 86400000;
submit(env, 'fitNextForm', { date: start, next: '2' });
assert.equal(state().program.sessions[start].next, 2);
assert.equal(env.routines.needsReview(), true);
clock += 1000;
submit(env, 'fitHoldForm', { confirmed: 'on' });
assert.equal(env.routines.needsReview(), false);
submit(env, 'fitScheduleForm', { day: '6' });
assert.equal(env.routines.planDay(), 6);
submit(env, 'fitStartForm', { activity: 'rest' });
assert.equal(state().program.sessions[env.today()].activity, 'rest');
assert.equal(state().program.sessions[start].minutes, 3, 'reordering keeps past entries');
submit(env, 'fitReminderForm', { time: '18:30', badges: 'on' });
assert.equal((env.routines.calendar().match(/RRULE:FREQ=WEEKLY/g) || []).length, 6);

submit(env, 'mealForm', { name: 'invalid', date: env.today(), slot: 'غداء', cal: '-50' });
assert.equal(state().meals.length, 0);
submit(env, 'mealForm', { name: 'بيض وخبز', date: env.today(), slot: 'غداء', cal: '', favorite: 'on', ingredients: 'بيض، خبز' });
assert.equal(state().meals[0].cal, null);
assert.equal(env.nutrientCoverage().cal, false);
const savedMeal = state().foodPlan.favorites[0];
const loggedMealCount = state().meals.length;
env.food.actions('food-edit-saved', { dataset: { id: savedMeal.id } });
assert.match(env.el('modalRoot').innerHTML, /id="savedMealForm"/);
submit(env, 'savedMealForm', { id: savedMeal.id, name: 'بيض وخبز معدّل', slot: 'فطور', ingredients: 'بيض، خبز أسمر', cal: '320', protein: '18', carbs: '', fat: '' });
assert.equal(state().foodPlan.favorites.length, 1, 'editing a saved meal updates the existing template');
assert.equal(state().foodPlan.favorites[0].id, savedMeal.id, 'saved template keeps its stable ID');
assert.equal(state().foodPlan.favorites[0].name, 'بيض وخبز معدّل');
assert.equal(state().foodPlan.favorites[0].cal, 320);
assert.equal(state().foodPlan.favorites[0].carbs, null, 'blank nutrient stays unrecorded');
assert.equal(state().meals.length, loggedMealCount, 'editing a saved meal does not add a food log');
// Render a separate view so nutrition fixtures do not affect the saved-meal tests.
const calorieEnv = makeEnv();
const calorieState = calorieEnv.getState();
calorieState.foodPlan.mode = 'calories';
const calorieRow = () => calorieEnv.food.view().match(/السعرات المسجّلة<\/span><strong>([^<]+)<\/strong>/)[1];
const formatCount = value => value.toLocaleString('ar-SA');
assert.equal(calorieRow(), 'غير مسجّلة', 'a meal logged without calories is not a measured zero');

const recordedMeal = { ...calorieState.meals[0], id: 'synthetic-recorded', cal: 0 };
calorieState.meals.push(recordedMeal);
assert.equal(calorieRow(), formatCount(0) + ' سعرة · سجل جزئي');
assert.ok(calorieEnv.food.view().includes('وجبات بسعرات مسجّلة · ' + formatCount(1) + ' من ' + formatCount(2)));

recordedMeal.cal = 240;
assert.equal(calorieRow(), formatCount(240) + ' سعرة · سجل جزئي');
calorieState.meals.shift();
assert.match(calorieRow(), new RegExp('^' + formatCount(240) + ' / .+ سعرة$'));
calorieState.meals = [];
assert.equal(calorieRow(), 'غير مسجّلة');
const legacyMeal = { ...recordedMeal, cal: ' ', protein: '', carbs: false, fat: 0 };
calorieState.meals = [legacyMeal];
assert.equal(calorieRow(), 'غير مسجّلة', 'a blank legacy value is not a measured zero');
assert.equal(calorieEnv.nutrientCoverage().protein, false);
assert.equal(calorieEnv.nutrientCoverage().carbs, false);
assert.equal(calorieEnv.nutrientCoverage().fat, true);
legacyMeal.cal = '0';
legacyMeal.protein = '12.5';
legacyMeal.carbs = 601;
assert.match(calorieRow(), new RegExp('^' + formatCount(0) + ' / .+ سعرة$'));
assert.equal(calorieEnv.nutrientCoverage().protein, true);
assert.equal(calorieEnv.nutrientCoverage().carbs, false);
calorieState.foodPlan.mode = 'habits';
assert.doesNotMatch(calorieEnv.food.view(), /السعرات المسجّلة<\/span>/);

const saved = state().foodPlan.favorites[0];
click(env, 'food-repeat', { id: saved.id });
assert.equal(state().meals.length, 2);
click(env, 'food-plan', { id: saved.id });
click(env, 'food-plan', { id: 'eggs' });
assert.equal(env.food.ingredientCounts().get('بيض'), 2);
click(env, 'food-bought', { id: 'بيض' });
click(env, 'food-plan', { id: 'eggs' });
assert.ok(state().foodPlan.bought.includes('بيض'));
click(env, 'food-plan', { id: saved.id });
assert.equal(state().foodPlan.bought.includes('بيض'), false);
submit(env, 'foodFiltersForm', { query: '', minutes: '5', pantry: 'خيار، لبنة، خبز' });
assert.equal(env.food.choices()[0].id, 'labneh');
click(env, 'food-cue', { id: 'hungry' });
submit(env, 'foodReviewForm', { worked: 'وجبة جاهزة', next: 'أجهّز الخيار' });
assert.equal(makeEnv().getState().foodPlan.reviews[env.today()].next, 'أجهّز الخيار');
assert.equal(makeEnv().getState().meals.length, 2);

const backup = JSON.stringify(state());
env.importJSON({ text: backup });
assert.equal(state().meals.length, 2, 'new backups accept meals without calories');
const snapshot = JSON.stringify(state());
env.importJSON({ text: JSON.stringify({ settings: {}, weights: [], meals: [{ date: env.today(), cal: -1 }], workouts: {} }) });
assert.equal(JSON.stringify(state()), snapshot, 'invalid backup keeps existing rows');
env.importJSON({ text: JSON.stringify({
  settings: { setupComplete: true, startDate: start }, weights: [], meals: [{ name: 'وجبة قديمة', date: start, cal: 300 }],
  workouts: { [start + '__A']: { session: 'A', finished: true, metrics: { A01: { reps: 8, kg: 0.5 } } } }
}) });
assert.equal(state().meals[0].cal, 300);
assert.match(env.workoutHistory(), /A01/);
assert.equal(state().foodPlan.mode, 'habits');
assert.equal(state().program.week, 1);
// A partial habit entry must not add an unrecorded zero to the week.
click(env, 'open-habit');
assert.match(env.el('modalRoot').innerHTML, /name="sleep"[^>]*value=""/);
assert.doesNotMatch(env.food.review(), /دقيقة مشي|متوسط النوم/);
submit(env, 'habitForm', { walk: '0', sleep: '', water: '' });
assert.match(env.food.review(), /٠ دقيقة مشي/);
submit(env, 'habitForm', { walk: '15', sleep: '', water: '' });
assert.equal(state().habits[env.today()].walk, 15);
assert.equal(state().habits[env.today()].sleep, null);
assert.equal(env.weeklySnapshot().avgSleep, null);
assert.doesNotMatch(env.food.review(), /متوسط النوم/);
clock += 86400000;
submit(env, 'habitForm', { walk: '', sleep: '7.5', water: '0' });
let reloaded = makeEnv();
assert.equal(reloaded.getState().habits[env.today()].water, 0);
assert.equal(reloaded.weeklySnapshot().avgSleep, 7.5);
assert.match(reloaded.food.review(), /متوسط النوم المسجّل ٧٫٥ ساعة · الليالي المسجّلة ١ من ٧/);
clock += 86400000;
submit(env, 'habitForm', { walk: '', sleep: '0', water: '' });
assert.equal(env.weeklySnapshot().avgSleep, 3.75, 'an explicit zero remains a recorded value');
assert.match(env.food.review(), /الليالي المسجّلة ٢ من ٧/);
click(env, 'open-habit');
assert.match(env.el('modalRoot').innerHTML, /name="sleep"[^>]*value="0"/);
submit(env, 'habitForm', { walk: '', sleep: '', water: '' });
assert.equal(env.weeklySnapshot().avgSleep, 7.5, 'clearing a value removes it from the average');
assert.match(env.food.review(), /الليالي المسجّلة ١ من ٧/);
const habitBackup = JSON.parse(JSON.stringify(state()));
habitBackup.habits[env.today()] = { walk: 0, sleep: 0, water: 0, note: 'سجل قديم' };
env.importJSON({ text: JSON.stringify({ data: habitBackup }) });
reloaded = makeEnv();
assert.equal(reloaded.getState().habits[env.today()].sleep, 0, 'older stored zeros survive import');
assert.equal(reloaded.weeklySnapshot().avgSleep, 3.75);

console.log('PASS: weekly split, short start, movement approval, symptom hold, rescheduling, calendar, flexible meals, grocery, review, optional habits, local persistence, and legacy backups');


const personal = makeEnv();
const personalState = personal.getState;
const personalDate = personal.today();
click(personal, 'food-track', { id: 'calories' });

const ingredients = { name: 'أرز', grams: '800', cal: '160', protein: '2', carbs: '', fat: '0' };
personal.ingredientRows.push({ querySelector: selector => ({ value: ingredients[selector.split('"')[1]] }) });
const preview = personal.el('ingredientResult');
click(personal, 'ingredient-calculate');
assert.equal(preview.hidden, false);
assert.match(preview.innerHTML, /بروتين ١٦ جم · كارب غير مكتمل · دهون ٠ جم/);
assert.doesNotMatch(preview.innerHTML, /الحصة/);
personal.el('recipeServings').value = '4';
click(personal, 'ingredient-calculate');
assert.match(preview.innerHTML, /الحصة تقريبًا: ٣٢٠ سعرة · بروتين ٤ جم · كارب غير مكتمل · دهون ٠ جم/);
ingredients.grams = '';
click(personal, 'ingredient-calculate');
assert.equal(preview.hidden, true, 'invalid input hides the previous calculation');

submit(personal, 'mealtool-split', { name0: 'بيض', name1: 'كبسة', name2: 'ساندويتش', name3: 'تمر',
  share0: '25', share1: '40', share2: '25', share3: '10' });
assert.equal(personalState().mealTools.split[1].share, 40);
submit(personal, 'mealtool-split', { share0: '25', share1: '25', share2: '25', share3: '24' });
assert.equal(personalState().mealTools.split[1].share, 40, 'invalid distribution leaves the old allocation intact');
click(personal, 'mealtool-split-numbers');
assert.equal(personalState().mealTools.showSplitNumbers, false);

click(personal, 'open-quick-meal');
submit(personal, 'mealForm', { date: personalDate, slot: 'غداء', name: 'كبسة', quick: '1' });
const partial = personalState().meals.at(-1);
assert.equal(partial.draft, true);
assert.equal(partial.cal, null);
click(personal, 'mealtool-mark-day', { date: personalDate });
assert.equal(personal.mealTools.dailyAverage().length, 0, 'drafts cannot enter the average');
partial.draft = false;
partial.cal = ' ';
click(personal, 'mealtool-mark-day', { date: personalDate });
assert.equal(personal.mealTools.dailyAverage().length, 0, 'blank legacy calories cannot enter the average');
partial.draft = true;
partial.cal = 0;
assert.match(personal.food.view(), /السعرات المسجّلة<\/span><strong>٠ سعرة · سجل جزئي<\/strong>/);
click(personal, 'edit-meal', { id: partial.id });
submit(personal, 'mealForm', { entry: partial.id, date: personalDate, slot: 'غداء', name: 'كبسة', cal: '500' });
assert.equal(personalState().meals.filter(meal => meal.id === partial.id).length, 1);
assert.equal(personalState().meals.at(-1).draft, false);
click(personal, 'mealtool-mark-day', { date: personalDate });
assert.equal(personal.mealTools.dailyAverage()[0], personalDate);
submit(personal, 'mealForm', { date: personalDate, slot: 'سناك', name: 'تمر', cal: '140' });
assert.equal(personal.mealTools.dailyAverage().length, 0, 'changing a confirmed day requires confirming it again');

personal.mealTools.recipeSave({ name: 'قدر رز', servings: 4, components: [
  { name: 'أرز', grams: 800, cal: 150, protein: 2, carbs: null, fat: null }
] });
const recipe = personalState().mealTools.recipes[0];
submit(personal, 'mealtool-log-recipe', { id: recipe.id, count: '1.5' });
assert.match(personal.el('modalRoot').innerHTML, /name="cal"[^>]*value="450"/);
personal.mealTools.recipeSave({ ...recipe, servings: 6 });
assert.equal(personalState().mealTools.recipes.length, 1);
assert.equal(makeEnv().getState().mealTools.recipes[0].servings, 6);
submit(personal, 'mealtool-compare', { name1: 'أ', name2: 'ب', cal1: '500', approx1: 'on', url1: 'javascript:alert(1)',
  price2: '18', url2: 'https://example.com/menu', priority: 'cal' });
assert.match(personal.el('modalRoot').innerHTML, /تقديرية/);
assert.doesNotMatch(personal.el('modalRoot').innerHTML, /javascript:/);
assert.match(personal.el('modalRoot').innerHTML, /https:\/\/example.com\/menu/);
submit(personal, 'mealtool-order', { name: 'قهوة', name0: 'عادي', notes0: 'بدون إضافة', name1: 'صغير' });
click(personal, 'mealtool-log-order', { id: personalState().mealTools.orderPairs[0].id, variant: '0' });
assert.match(personal.el('modalRoot').innerHTML, /عادي · بدون إضافة/);
submit(personal, 'mealtool-occasion', { date: personalDate, name: 'عزيمة', hide: 'on', note: 'أجهز قبلها' });
assert.equal(personal.mealTools.numbersVisible(), false);
clock += 86400000;
assert.equal(personal.mealTools.numbersVisible(), true);

submit(personal, 'fitScheduleForm', { day: '0' });
submit(personal, 'fitApprovalForm', { id: 'glute', confirmed: 'on', note: 'توجيه أول' });
submit(personal, 'fitApprovalForm', { id: 'curl', confirmed: 'on', note: 'توجيه بديل' });
submit(personal, 'fitAlternativeForm', { id: 'glute', target: 'hip' });
assert.equal(personalState().program.alternatives['0:glute'], undefined, 'unapproved alternative is blocked');
submit(personal, 'fitAlternativeForm', { id: 'glute', target: 'curl' });
assert.equal(personalState().program.alternatives['0:glute'], 'curl');
click(personal, 'fit-hint', { id: 'glute' });
submit(personal, 'fitHintForm', { id: 'glute', note: 'تذكيري المكتوب' });
assert.equal(makeEnv().getState().program.hints.glute.note, 'تذكيري المكتوب');
click(personal, 'fit-week', { id: '1' });
assert.match(personal.el('modalRoot').innerHTML, /الأسبوع التالي/);
click(personal, 'fit-repeat-stage');
assert.equal(personalState().program.stageDecision.choice, 'repeat');
assert.equal(personalState().program.week, 1);
click(personal, 'fit-quick');
assert.match(personal.el('app').innerHTML, /كرسي ثابت/);
submit(personal, 'fitStartForm', { activity: 'moves', 'move-glute': 'on' });
submit(personal, 'fitBeforeForm', { before: '1' });
const movementDate = personal.today();
const initialDeadline = personalState().program.sessions[movementDate].until;
click(personal, 'fit-check-movement');
click(personal, 'fit-pause');
clock += 16000;
const resumed = makeEnv();
assert.equal(resumed.getState().program.sessions[movementDate].cursor, 1);
assert.ok(resumed.getState().program.sessions[movementDate].pausedAt);
click(resumed, 'fit-resume');
assert.equal(resumed.getState().program.sessions[movementDate].until, initialDeadline + 16000);
submit(resumed, 'fitLogForm', { date: movementDate, minutes: '4', effort: '2', after: '1', 'note-glute': 'تحكم أفضل' });
assert.match(resumed.routines.progress(), /تحكم أفضل/);
assert.match(resumed.habitTools.progress(), /حركة مكتملة/);

submit(resumed, 'habittool-plan', { trigger: 'إذا رجعت متأخرة', action: 'meal' });
const plan = resumed.getState().habitTools.plans[0];
click(resumed, 'habittool-run-plan', { id: plan.id });
assert.match(resumed.el('modalRoot').innerHTML, /تسجيل وجبة سريع/);
submit(resumed, 'habittool-shortcut', { action: 'meal' });
assert.equal(resumed.getState().habitTools.shortcut, 'meal');
clock += 86400000;
submit(resumed, 'habittool-barrier', { date: resumed.today(), reason: 'prep' });
clock += 86400000;
submit(resumed, 'habittool-barrier', { date: resumed.today(), reason: 'prep' });
assert.match(resumed.habitTools.progress(), /جهّزيها من الليلة/);
submit(resumed, 'habittool-experiment', { name: 'أجهز ملابسي' });
submit(resumed, 'habittool-experiment-log', { date: resumed.today(), result: 'helped' });
submit(resumed, 'habittool-experiment-review', { result: 'keep' });
assert.equal(resumed.getState().habitTools.experiments[0].result, null, 'review follows the seven-day window');
clock += 6 * 86400000;
submit(resumed, 'habittool-experiment-review', { result: 'keep' });
const loadedPersonal = makeEnv().getState();
assert.equal(loadedPersonal.habitTools.experiments[0].result, 'keep');
assert.equal(Object.values(loadedPersonal.habitTools.experiments[0].logs)[0], 'helped');
assert.match(resumed.habitTools.progress(), /أجهز ملابسي/);
console.log('PASS: meal tools, coverage, recipes, comparisons, workout resume and alternatives, hints, stage decisions, shortcuts, coping plans and habit experiments');

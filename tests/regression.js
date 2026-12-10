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

{
  const initialClock = clock;
  const late = makeEnv();
  click(late, 'skip-setup');
  const sessionDate = late.today();
  submit(late, 'fitApprovalForm', { id: 'walk', note: 'توجيه تجريبي', confirmed: 'on' });
  click(late, 'fit-quick');
  submit(late, 'fitStartForm', { activity: 'walk' });
  submit(late, 'fitBeforeForm', { before: '2' });
  clock += 86400000;
  const reopened = makeEnv();
  const currentDate = reopened.today();
  click(reopened, 'fit-open');
  assert.match(reopened.el('app').innerHTML, new RegExp(`data-action="fit-log" data-date="${sessionDate}"`));
  assert.match(reopened.routines.progress(), new RegExp(`data-action="fit-log" data-date="${sessionDate}"`));
  click(reopened, 'fit-log', { date: sessionDate });
  assert.match(reopened.el('modalRoot').innerHTML, new RegExp(`name="date" value="${sessionDate}"`));

  // Keep another day on record while submitting the earlier session.
  submit(reopened, 'fitStartForm', { activity: 'rest' });
  const readSessions = () => reopened.getState().program.sessions;
  const restSnapshot = JSON.stringify(readSessions()[currentDate]);
  submit(reopened, 'fitLogForm', { date: currentDate, minutes: '4', effort: '3', after: '3' });
  assert.equal(JSON.stringify(readSessions()[currentDate]), restSnapshot, 'rest stays unchanged');
  click(reopened, 'fit-log', { date: sessionDate });
  submit(reopened, 'fitLogForm', { date: sessionDate, minutes: '4', effort: '3', after: '3' });
  assert.equal(readSessions()[sessionDate].done, true);
  assert.equal(readSessions()[sessionDate].minutes, 4);
  assert.equal(readSessions()[sessionDate].effort, 3);
  assert.equal(readSessions()[sessionDate].until, null);
  assert.equal(readSessions()[sessionDate].before, 2);
  assert.equal(JSON.stringify(readSessions()[currentDate]), restSnapshot, 'late logging changes only the original session');
  assert.equal(reopened.routines.needsReview(), true);
  assert.match(reopened.el('app').innerHTML, new RegExp(`data-action="fit-next" data-date="${sessionDate}"`));
  clock += 2 * 86400000;
  assert.notEqual(reopened.today(), currentDate);
  click(reopened, 'fit-next', { date: sessionDate });
  const followUpForm = reopened.el('modalRoot').innerHTML;
  assert.ok(followUpForm.includes(`الحصة <time datetime="${sessionDate}">`));
  assert.ok(followUpForm.includes(`المتابعة عن يوم <time datetime="${currentDate}">`));
  assert.ok(!followUpForm.includes(`datetime="${reopened.today()}"`));
  submit(reopened, 'fitNextForm', { date: sessionDate, next: '2' });
  assert.equal(makeEnv().getState().program.sessions[sessionDate].next, 2, 'late logs and follow-up survive reload');
  const olderDate = '2026-11-01';
  const recentRecovery = Object.fromEntries(Array.from({ length: 14 }, (_, index) =>
    ['2026-11-' + (index + 15), JSON.parse(restSnapshot)]));
  const backup = reopened.getState();
  reopened.importJSON({ text: JSON.stringify({ ...backup, program: {
    ...backup.program, sessions: { ...recentRecovery,
      [olderDate]: { ...readSessions()[sessionDate], done: false, minutes: null, next: null }
    }
  } }) });
  const oldLogButton = new RegExp(`data-action="fit-log" data-date="${olderDate}"`);
  assert.match(reopened.routines.progress(), oldLogButton, 'an unfinished session beyond the latest 14 remains discoverable');
  click(reopened, 'fit-log', { date: olderDate });
  assert.match(reopened.el('modalRoot').innerHTML, new RegExp(`name="date" value="${olderDate}"`));
  submit(reopened, 'fitLogForm', { date: olderDate, minutes: '4', effort: '', after: '2' });
  assert.equal(makeEnv().getState().program.sessions[olderDate].minutes, 4);
  assert.doesNotMatch(reopened.routines.progress(), oldLogButton, 'the completed session leaves the unfinished list');
  clock = initialClock;
  data.clear();
  console.log('PASS: late session logging and dated symptom follow-up');
}

function makeEnv() {
  const elements = new Map();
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
    querySelector() { return { content: '' }; },
    addEventListener() {},
    body: { style: {} }, documentElement: { dataset: {} }
  };
  const context = vm.createContext({
    window, document, localStorage: storage, navigator: { userAgent: 'test' }, location: { protocol: 'file:' },
    Date: Clock, confirm: () => true, setTimeout() {}, clearTimeout() {}, setInterval() {},
    FormData: class { constructor(form) { this.data = form.data; } entries() { return Object.entries(this.data); } },
    FileReader: class { readAsText(file) { this.result = file.text; this.onload(); } }
  });
  ['routines.js', 'meals.js'].forEach(file => vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), context));
  const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8').replace(
    /init\(\);\s*\}\)\(\);\s*$/,
    'globalThis.test={getState:()=>state,handleClick,handleSubmit,today,importJSON,workoutHistory,nutrientCoverage,routines,food,weeklySnapshot};init();})();'
  );
  vm.runInContext(app, context);
  return { ...context.test, el };
}

function submit(env, id, fields) {
  env.handleSubmit({ target: { id, data: fields }, preventDefault() {} });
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
submit(env, 'fitLogForm', { date: start, minutes: '3', effort: '2', after: '3' });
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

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
    'globalThis.test={getState:()=>state,handleClick,handleSubmit,today,importJSON,workoutHistory,nutrientCoverage,routines,food};init();})();'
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
const beforeFilters = JSON.stringify(state());
let focusedResults = 0;
env.el('mealIdeaResults').focus = () => { focusedResults += 1; };
submit(env, 'foodFiltersForm', { query: 'لُبْنَة', minutes: '5', pantry: 'خيار\r\nلبنه\nخبز', readyOnly: 'on' });
assert.equal(env.food.choices().map(meal => meal.id).join(','), 'labneh');
assert.equal(env.food.choices()[0].missing.length, 0);
assert.match(env.food.view(), /<textarea name="pantry"[^>]*>خيار\nلبنه\nخبز<\/textarea>/);
assert.match(env.food.view(), /name="readyOnly" checked/);
assert.match(env.food.view(), /id="mealIdeaResults"[^>]*tabindex="-1">عدد الوجبات المطابقة ١/);
assert.equal(focusedResults, 1);
submit(env, 'foodFiltersForm', { query: '', minutes: '5', pantry: 'خيار، لبنه', readyOnly: 'on' });
assert.equal(env.food.choices().length, 0, 'ready-only hides options with missing ingredients');
assert.match(env.food.view(), /id="mealIdeaResults"[^>]*>ما لقينا وجبة بكل المكونات المتوفرة/);
assert.equal(focusedResults, 2);
submit(env, 'foodFiltersForm', { query: '', minutes: '10', pantry: '', readyOnly: 'on' });
assert.equal(env.food.choices().length, 0, 'no recipe is marked ready without a pantry list');
assert.match(env.food.view(), /اكتبي المكونات المتوفرة أول/);
submit(env, 'foodFiltersForm', { query: 'صحن', minutes: '10', pantry: 'دجاج، ارز، خيار، ليمون' });
assert.equal(env.food.choices()[0].missing.join('، '), 'دجاج مطبوخ، أرز مطبوخ');
submit(env, 'foodFiltersForm', { query: 'صحن', minutes: '5', pantry: 'دجاج مطبوخ، ارز مطبوخ، خيار، ليمون', readyOnly: 'on' });
assert.equal(env.food.choices().length, 0, 'ready-only respects the time limit');
submit(env, 'foodFiltersForm', { query: 'صحن', minutes: '10', pantry: 'دجاج مطبوخ، ارز مطبوخ، خيار، ليمون', readyOnly: 'on' });
assert.equal(env.food.choices().map(meal => meal.id).join(','), 'rice');
assert.equal(JSON.stringify(state()), beforeFilters, 'food idea filters preserve saved data');
submit(env, 'foodGroceryForm', { item: 'لبنه' });
click(env, 'food-bought', { id: 'لبنه' });
submit(env, 'foodFiltersForm', { query: 'لبنة', minutes: '5', pantry: 'خيار' });
assert.match(env.food.view(), /data-action="food-buy-missing" data-id="labneh"/);
click(env, 'food-buy-missing', { id: 'labneh' });
click(env, 'food-buy-missing', { id: 'labneh' });
assert.equal(state().foodPlan.extras.join(','), 'لبنه,خبز');
assert.equal(state().foodPlan.bought.join(','), 'لبنه');
assert.equal(state().foodPlan.plan.includes('labneh'), false);
assert.doesNotMatch(env.food.view(), /data-action="food-buy-missing" data-id="labneh"/);
assert.equal(makeEnv().getState().foodPlan.extras.join(','), 'لبنه,خبز');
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
console.log('PASS: weekly split, short start, movement approval, symptom hold, rescheduling, calendar, flexible meals, grocery, review, local persistence, and legacy backups');

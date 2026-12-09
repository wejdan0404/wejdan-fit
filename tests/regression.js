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
  ['routines.js', 'meals.js', 'meal-tools.js', 'habit-tools.js', 'activity-provider.js'].forEach(file => vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), context));
  const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8').replace(
    /init\(\);\s*\}\)\(\);\s*$/,
    'globalThis.test={getState:()=>state,handleClick,handleSubmit,handleChange,today,importJSON,workoutHistory,nutrientCoverage,routines,food,mealTools,habitTools,weeklySnapshot,activityProvider,FitActivity:window.FitActivity,homeView,progressView,moreView,activityWeekCard,activityTodayCard};init();})();'
  );
  vm.runInContext(app, context);
  return { ...context.test, el, document, ingredientRows };
}

function submit(env, id, fields) {
  env.handleSubmit({ target: { id, getAttribute: name => name === 'id' ? id : null, data: fields }, preventDefault() {} });
}
function click(env, action, fields = {}) {
  const button = { dataset: { action, ...fields } };
  env.handleClick({ target: { closest: selector => selector === '[data-action]' ? button : null } });
}

{
  const initialClock = clock;
  const progression = makeEnv();
  const startGluteSession = minutes => {
    submit(progression, 'fitScheduleForm', { day: '0' });
    submit(progression, 'fitStartForm', { activity: 'moves', 'move-glute': 'on' });
    submit(progression, 'fitBeforeForm', { before: '1' });
    submit(progression, 'fitLogForm', { date: progression.today(), minutes, effort: '', after: '1' });
  };
  click(progression, 'skip-setup');
  click(progression, 'fit-open');
  submit(progression, 'fitApprovalForm', { id: 'glute', note: 'توجيه تجريبي', confirmed: 'on' });
  const stoppedDate = progression.today();
  startGluteSession('0');
  clock += 86400000;
  submit(progression, 'fitNextForm', { date: stoppedDate, next: '1' });
  assert.ok(!progression.routines.canAdvance(), 'a session with no actual movement does not qualify');
  submit(progression, 'fitWeekForm', { confirmed: 'on' });
  assert.equal(progression.getState().program.week, 1);

  const practicedDate = progression.today();
  startGluteSession('4');
  assert.ok(!progression.routines.canAdvance(), 'the following-day response is required');
  clock += 86400000;
  submit(progression, 'fitNextForm', { date: practicedDate, next: '1' });
  startGluteSession('0');
  assert.ok(progression.routines.canAdvance(), 'a later zero-minute entry does not erase a qualifying session');
  submit(progression, 'fitLogForm', { date: progression.today(), minutes: '0', effort: '', after: '1', symptoms: 'on' });
  assert.ok(!progression.routines.canAdvance(), 'symptoms still require review even when no movement was recorded');
  clock += 1000;
  submit(progression, 'fitHoldForm', { confirmed: 'on' });
  assert.ok(progression.routines.canAdvance());
  assert.equal(progression.getState().program.week, 1, 'the app does not advance automatically');
  click(progression, 'fit-week', { id: '1' });
  assert.match(progression.el('modalRoot').innerHTML, /id="fitWeekForm"/);
  submit(progression, 'fitWeekForm', {});
  assert.equal(progression.getState().program.week, 1);
  submit(progression, 'fitWeekForm', { confirmed: 'on' });
  assert.equal(progression.getState().program.week, 2);
  assert.ok(!progression.routines.canAdvance(), 'the same session cannot advance the next week');

  clock = initialClock;
  const sessionDate = progression.today();
  const futureDate = '2026-12-09';
  const reviewedSession = { day: 0, mode: 'full', activity: 'moves', week: 1,
    selected: ['glute'], done: true, minutes: 4, before: 1, after: 1, next: 1 };
  const restoreReview = sessions => progression.importJSON({ text: JSON.stringify({
    settings: { setupComplete: true, startDate: sessionDate },
    weights: [], meals: [], workouts: {}, program: { week: 1, sessions }
  }) });
  restoreReview({ [futureDate]: reviewedSession });
  assert.equal(progression.getState().program.sessions[futureDate].minutes, 4, 'the backup keeps future-dated entries');
  assert.ok(!progression.routines.canAdvance(), 'a future-dated session does not qualify');
  restoreReview({ [sessionDate]: reviewedSession });
  assert.ok(!progression.routines.canAdvance(), 'a same-day entry cannot satisfy next-day follow-up');
  submit(progression, 'fitWeekForm', { confirmed: 'on' });
  assert.equal(progression.getState().program.week, 1, 'confirmation cannot bypass the date check');
  clock += 86400000;
  assert.ok(progression.routines.canAdvance(), 'the restored session qualifies once the follow-up day arrives');
  restoreReview({ [sessionDate]: reviewedSession, '2026-12-10': { ...reviewedSession, next: null } });
  assert.ok(progression.routines.canAdvance(), 'a future entry does not replace the latest past session');

  clock = initialClock;
  data.clear();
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
assert.match(env.el('modalRoot').innerHTML, /id="fitBeforeForm"/);
click(env, 'fit-revoke', { id: 'glute' });
submit(env, 'fitBeforeForm', { before: '2' });
assert.equal(state().program.sessions[start], undefined, 'a stale start form cannot start a movement after its permission is revoked');
submit(env, 'fitApprovalForm', { id: 'walk', note: 'توجيه تجريبي', confirmed: 'on' });
submit(env, 'fitStartForm', { activity: 'walk' });
click(env, 'fit-revoke', { id: 'walk' });
submit(env, 'fitBeforeForm', { before: '2' });
assert.equal(state().program.sessions[start], undefined, 'walking permission is rechecked before starting');
submit(env, 'fitApprovalForm', { id: 'glute', note: 'توجيه الحركة', confirmed: 'on' });
submit(env, 'fitStartForm', { activity: 'moves', 'move-glute': 'on' });
submit(env, 'fitBeforeForm', { before: '2' });
assert.equal(state().program.sessions[start].mode, 'short');
assert.match(env.el('app').innerHTML, /id="starterClock"/);
const startedSession = JSON.stringify(state().program.sessions[start]);
click(env, 'fit-revoke', { id: 'glute' });
assert.equal(state().program.approvals.glute, undefined);
assert.equal(JSON.stringify(state().program.sessions[start]), startedSession, 'revocation preserves the session record');
assert.doesNotMatch(env.el('app').innerHTML, /id="starterClock"|<p><strong>عصر عضلات المؤخرة جالسة/);
assert.match(env.el('app').innerHTML, /تقدرين تسجّلين اللي سويتيه/);
assert.match(env.el('app').innerHTML, /data-action="fit-log"/);
const reopenedBlocked = makeEnv();
click(reopenedBlocked, 'fit-open');
assert.doesNotMatch(reopenedBlocked.el('app').innerHTML, /id="starterClock"/);
assert.equal(state().program.sessions[start].until - state().program.sessions[start].startedAt, 300000);
submit(env, 'fitLogForm', { date: start, minutes: '3', effort: '2', after: '3' });
assert.equal(state().program.sessions[start].minutes, 3);
assert.equal(env.routines.needsReview(), true);
assert.ok(!env.routines.canAdvance());
clock += 1000;
submit(env, 'fitHoldForm', { confirmed: 'on' });
assert.equal(env.routines.needsReview(), false);
clock += 1000;
submit(env, 'fitLogForm', { minutes: '3', effort: '4', after: '3' });
assert.equal(state().program.sessions[start].effort, 4);
assert.equal(env.routines.needsReview(), false, 'changing exertion leaves the unchanged symptoms review recorded');
clock += 1000;
submit(env, 'fitLogForm', { minutes: '3', effort: '4', after: '4' });
assert.equal(env.routines.needsReview(), true, 'a change in the recorded pain still requires review');
clock += 86400000;
submit(env, 'fitNextForm', { date: start, next: '2' });
assert.equal(state().program.sessions[start].next, 2);
assert.equal(env.routines.needsReview(), true);
clock += 1000;
submit(env, 'fitHoldForm', { confirmed: 'on' });
assert.equal(env.routines.needsReview(), false);
clock += 1000;
submit(env, 'fitNextForm', { date: start, next: '2' });
assert.equal(env.routines.needsReview(), false, 'resaving the same follow-up leaves the previous review recorded');
submit(env, 'fitScheduleForm', { day: '6' });
assert.equal(env.routines.planDay(), 6);
submit(env, 'fitStartForm', { activity: 'rest' });
assert.equal(state().program.sessions[env.today()].activity, 'rest');
assert.equal(state().program.sessions[start].minutes, 3, 'reordering keeps past entries');
submit(env, 'fitReminderForm', { time: '18:30', badges: 'on' });
assert.equal((env.routines.calendar().match(/RRULE:FREQ=WEEKLY/g) || []).length, 6);

// Use a separate view of the saved state so the badge fixtures do not change the main log.
const badgeEnv = makeEnv();
const badgeProgram = badgeEnv.getState().program;
const movement = badgeProgram.sessions[start];
const recovery = badgeProgram.sessions[env.today()];
badgeProgram.sessions = {
  '2026-11-24': movement,
  '2026-11-27': movement,
  '2026-12-09': recovery,
  '2026-12-20': movement
};
const returnBadge = /رجعتِ بعد انقطاع/;
const startBadge = /أخذتِ خطوة هذا الأسبوع/;
assert.doesNotMatch(badgeEnv.routines.progress(), returnBadge, 'old and future returns do not count this week');
assert.doesNotMatch(badgeEnv.routines.progress(), startBadge, 'a recovery day is not a movement start');

badgeProgram.sessions['2026-12-03'] = movement;
assert.match(badgeEnv.routines.progress(), returnBadge, 'a return on the first day of the window can follow an older session');
assert.match(badgeEnv.routines.progress(), startBadge);
badgeProgram.badges = false;
assert.doesNotMatch(badgeEnv.routines.progress(), returnBadge);
assert.doesNotMatch(badgeEnv.routines.progress(), startBadge);
assert.equal(Object.keys(badgeProgram.sessions).length, 5, 'hiding badges keeps the log');

badgeProgram.badges = true;
const stopped = { ...movement, done: true, minutes: 0 };
const started = { ...movement, done: false, minutes: null };
badgeProgram.sessions = {
  '2026-12-04': movement,
  '2026-12-07': stopped,
  '2026-12-08': started
};
assert.doesNotMatch(badgeEnv.routines.progress(), returnBadge, 'a start without recorded movement does not award the return badge');
assert.match(badgeEnv.routines.progress(), startBadge, 'the weekly start badge still recognizes the attempt');
badgeProgram.sessions = {
  '2026-12-05': movement,
  '2026-12-07': stopped,
  '2026-12-08': started,
  '2026-12-09': movement
};
assert.match(badgeEnv.routines.progress(), returnBadge, 'attempts without recorded movement do not break the gap between completed sessions');

submit(env, 'mealForm', { name: 'invalid', date: env.today(), slot: 'غداء', cal: '-50' });
assert.equal(state().meals.length, 0);
submit(env, 'mealForm', { name: 'بيض وخبز', date: env.today(), slot: 'غداء', cal: '', favorite: 'on', ingredients: 'بيض، خبز' });
assert.equal(state().meals[0].cal, null);
assert.equal(env.nutrientCoverage().cal, false);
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

assert.match(calorieEnv.food.view(), /يظهر بعد إكمال تسجيل السعرات/);
recordedMeal.cal = 240;
assert.equal(calorieRow(), formatCount(240) + ' سعرة · سجل جزئي');
calorieState.meals.shift();
assert.equal(calorieRow(), formatCount(240) + ' سعرة');
assert.match(calorieEnv.food.view(), /الباقي من الهدف<\/span><strong>[^<]+ سعرة<\/strong>/);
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
assert.equal(calorieRow(), formatCount(0) + ' سعرة');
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
click(env, 'food-cue', { id: 'hungry', date: env.today() });
submit(env, 'foodReviewForm', { worked: 'وجبة جاهزة', next: 'أجهّز الخيار' });
assert.equal(makeEnv().getState().foodPlan.reviews[env.today()].next, 'أجهّز الخيار');
assert.equal(makeEnv().getState().meals.length, 2);

const previousCueBackup = JSON.stringify({ ...state(), foodPlan: { ...state().foodPlan,
  cues: { '2026-12-02': ['happy'], [start]: ['stressed'], [env.today()]: ['hungry'] }
} });
env.importJSON({ text: previousCueBackup });
assert.equal(state().foodPlan.cues[start].join(','), 'stressed', 'existing stress selections remain in the mood group');
assert.match(env.food.view(), /<legend>الجوع والشبع<\/legend>/);
assert.match(env.food.view(), /<legend>المزاج<\/legend>/);
assert.match(env.food.view(), /data-id="calm" aria-pressed="false"/);
const originalCue = { dataset: { id: 'calm', date: env.today() } };
const renderedCue = { focus: () => { env.document.activeElement = renderedCue; } };
const querySelector = env.document.querySelector;
env.document.querySelector = selector => selector === 'button[data-action="food-cue"][data-id="calm"]'
  ? renderedCue : querySelector(selector);
env.document.activeElement = originalCue;
env.food.actions('food-cue', originalCue);
assert.equal(env.document.activeElement, renderedCue, 'focus follows the selected cue after rendering');
env.document.querySelector = querySelector;
click(env, 'food-cue', { id: 'stressed', date: env.today() });
assert.match(env.food.view(), /data-id="calm" aria-pressed="true"/);
assert.equal(makeEnv().getState().foodPlan.cues[env.today()].join(','), 'hungry,calm,stressed');
assert.match(env.food.review(), new RegExp(`متوترة · ${new Intl.NumberFormat('ar-SA').format(2)}`));
assert.match(env.food.review(), /هادية/);
submit(env, 'habitForm', { walk: '0', sleep: '7.5', water: '' });
const reviewWithHabits = env.food.review();
assert.match(reviewWithHabits, /٠ دقيقة مشي/);
assert.match(reviewWithHabits, /متوسط النوم المسجّل ٧٫٥ ساعة/);
assert.match(reviewWithHabits, /<h3>الجوع والشبع<\/h3>/);
assert.match(reviewWithHabits, /<h3>المزاج<\/h3>/);
assert.doesNotMatch(env.food.review(), /مبسوطة/, 'weekly mood summary excludes entries older than seven days');
click(env, 'food-cue', { id: 'calm', date: env.today() });
assert.equal(state().foodPlan.cues[env.today()].join(','), 'hungry,stressed', 'removing a mood keeps hunger selected');
const cueDate = env.today();
const beforeDateChange = clock;
assert.match(env.food.view(), new RegExp(`data-date="${cueDate}" data-id="stressed" aria-pressed="true"`));
clock += 86400000;
click(env, 'food-cue', { id: 'stressed', date: cueDate });
assert.equal(state().foodPlan.cues[env.today()], undefined, 'a stale check-in does not write to the new day');
assert.equal(state().foodPlan.cues[cueDate].join(','), 'hungry,stressed');
assert.match(env.el('toast').textContent, /تغيّر التاريخ/);
clock = beforeDateChange;

const backup = JSON.stringify({ ...state(), foodPlan: { ...state().foodPlan, extras: [], bought: [] } });
env.importJSON({ text: backup });
assert.equal(state().meals.length, 2, 'new backups accept meals without calories');
const mealLog = JSON.stringify(state().meals);
click(env, 'food-plan', { id: saved.id });
click(env, 'food-bought', { id: 'بيض' });
click(env, 'food-bought', { id: 'خبز' });
click(env, 'food-edit-saved', { id: saved.id });
assert.match(env.el('modalRoot').innerHTML, /id="savedMealForm"/);
assert.doesNotMatch(env.el('modalRoot').innerHTML, /name="date"/);
const savedEdit = { favoriteId: saved.id, name: 'خبز وخيار', slot: 'فطور', ingredients: 'خبز، خيار' };
submit(env, 'savedMealForm', { ...savedEdit, cal: '-1' });
assert.equal(state().foodPlan.favorites[0].name, saved.name);
submit(env, 'savedMealForm', savedEdit);
assert.equal(state().foodPlan.favorites.length, 1);
assert.equal(state().foodPlan.favorites[0].id, saved.id);
assert.equal(state().foodPlan.favorites[0].name, 'خبز وخيار');
assert.equal(state().foodPlan.favorites[0].slot, 'فطور');
assert.equal(state().foodPlan.favorites[0].cal, null);
assert.equal(state().foodPlan.plan[0], saved.id);
assert.equal(env.food.ingredientCounts().has('بيض'), false);
assert.equal(env.food.ingredientCounts().get('خيار'), 1);
assert.equal(state().foodPlan.bought.join(','), 'خبز');
assert.equal(JSON.stringify(state().meals), mealLog);
assert.equal(makeEnv().getState().foodPlan.favorites[0].name, 'خبز وخيار');
submit(env, 'savedMealForm', { ...savedEdit, ingredients: '' });
assert.equal(state().foodPlan.favorites[0].ingredients.length, 0);
assert.equal(state().foodPlan.plan.includes(saved.id), false);
assert.equal(env.food.ingredientCounts().size, 0);
assert.equal(JSON.stringify(state().meals), mealLog);

const importedIngredient = 'خضار، مجمّدة';
const oldSavedMeal = { ...saved, ingredients: [importedIngredient, 'خبز'], cal: ' ', protein: '0', carbs: false, fat: '4.5' };
env.importJSON({ text: JSON.stringify({ ...state(), foodPlan: {
  ...state().foodPlan, favorites: [oldSavedMeal], plan: [saved.id], bought: [importedIngredient]
} }) });
const restoredMeal = state().foodPlan.favorites[0];
assert.equal(restoredMeal.cal, null, 'a blank saved calorie field stays unrecorded');
assert.equal(restoredMeal.protein, 0, 'a saved explicit zero stays recorded');
assert.equal(restoredMeal.carbs, null);
assert.equal(restoredMeal.fat, 4.5);
click(env, 'food-edit-saved', { id: saved.id });
assert.match(env.el('modalRoot').innerHTML, />خضار، مجمّدة، خبز<\/textarea>/);
submit(env, 'savedMealForm', { ...savedEdit, name: 'وجبة باسم جديد', cal: '0', ingredients: 'خضار، مجمّدة، خبز' });
const renamed = makeEnv().getState();
assert.equal(renamed.foodPlan.favorites[0].name, 'وجبة باسم جديد');
assert.equal(renamed.foodPlan.favorites[0].ingredients.join('|'), 'خضار، مجمّدة|خبز');
assert.equal(renamed.foodPlan.favorites[0].cal, 0);
assert.equal(renamed.foodPlan.bought.join('|'), importedIngredient);
assert.equal(JSON.stringify(renamed.meals), mealLog);

env.importJSON({ text: JSON.stringify({ ...state(), foodPlan: { ...state().foodPlan, favorites: [oldSavedMeal] } }) });
click(env, 'food-repeat', { id: saved.id });
assert.equal(state().meals.at(-1).cal, null, 'repeating a saved meal does not turn missing calories into zero');
assert.equal(state().meals.at(-1).protein, 0);

const snapshot = JSON.stringify(state());
env.importJSON({ text: JSON.stringify({ settings: {}, weights: [], meals: [{ date: env.today(), cal: -1 }], workouts: {} }) });
assert.equal(JSON.stringify(state()), snapshot, 'invalid backup keeps existing rows');

const beforeReminderTests = clock;
const reminderEnv = makeEnv();
const setReminderClock = (day, hour, minute) => { clock = new Date(2026, 11, day, hour, minute).getTime(); };
const reminderToast = reminderEnv.el('toast');
const checkReminder = expected => {
  reminderToast.textContent = '';
  reminderEnv.routines.tick();
  assert.equal(reminderToast.textContent.startsWith('موعد تذكير التمرين'), expected);
};
setReminderClock(13, 18, 29);
reminderEnv.importJSON({ text: JSON.stringify({
  settings: { setupComplete: true, startDate: '2026-12-14' },
  weights: [], meals: [], workouts: {}
}) });
submit(reminderEnv, 'fitReminderForm', { time: '18:30' });
setReminderClock(13, 18, 35);
assert.match(reminderEnv.routines.calendar(), /DTSTART:20261214T183000/);
assert.doesNotMatch(reminderEnv.routines.calendar(), /DTSTART:20261213T/);
checkReminder(false);
setReminderClock(14, 18, 30);
checkReminder(true);
setReminderClock(15, 18, 29);
submit(reminderEnv, 'fitScheduleForm', { day: '0' });
submit(reminderEnv, 'fitReminderForm', { time: '' });
setReminderClock(15, 18, 30);
checkReminder(false);
setReminderClock(15, 18, 29);
submit(reminderEnv, 'fitReminderForm', { time: '18:30' });
checkReminder(false);
setReminderClock(15, 18, 40);
reminderEnv.document.visibilityState = 'hidden';
checkReminder(false);
reminderEnv.document.visibilityState = 'visible';
checkReminder(true);
checkReminder(false);
setReminderClock(16, 19, 0);
checkReminder(false);
setReminderClock(17, 18, 21);
submit(reminderEnv, 'fitScheduleForm', { day: '6' });
setReminderClock(17, 18, 35);
checkReminder(false);
setReminderClock(18, 18, 10);
submit(reminderEnv, 'fitApprovalForm', { id: 'walk', note: 'توجيه تجريبي', confirmed: 'on' });
submit(reminderEnv, 'fitStartForm', { activity: 'walk' });
submit(reminderEnv, 'fitBeforeForm', { before: '2', symptoms: 'on' });
setReminderClock(18, 18, 35);
checkReminder(false);
setReminderClock(19, 18, 35);
assert.equal(reminderEnv.routines.needsReview(), true);
checkReminder(false);

setReminderClock(20, 23, 40);
reminderEnv.importJSON({ text: JSON.stringify({
  settings: { setupComplete: true, startDate: '2026-12-21' },
  weights: [], meals: [], workouts: {}, program: { reminder: '23:50' }
}) });
setReminderClock(21, 0, 5);
checkReminder(false);
setReminderClock(22, 0, 5);
reminderEnv.document.visibilityState = 'hidden';
checkReminder(false);
reminderEnv.document.visibilityState = 'visible';
checkReminder(true);
checkReminder(false);
setReminderClock(23, 0, 20);
checkReminder(false);
setReminderClock(23, 23, 40);
submit(reminderEnv, 'fitScheduleForm', { day: '6' });
setReminderClock(24, 0, 5);
checkReminder(false);
setReminderClock(24, 23, 40);
submit(reminderEnv, 'fitStartForm', { activity: 'rest' });
setReminderClock(25, 0, 5);
checkReminder(false);
clock = beforeReminderTests;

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

{
  data.clear();
  const review = makeEnv();
  click(review, 'skip-setup');
  submit(review, 'fitScheduleForm', { day: '0' });
  click(review, 'fit-open');
  const workoutMarkup = review.el('app').innerHTML;
  assert.match(workoutMarkup, /ترتيب حصة اليوم/);
  assert.match(workoutMarkup, /Seated glute squeeze/);
  assert.match(workoutMarkup, /تحتاج مراجعة/);
  assert.match(workoutMarkup, /data-action="fit-start-info"/);
  assert.doesNotMatch(workoutMarkup, /سجّلي يوم تعافٍ|<h2>خطة الستة أشهر<\/h2>|١٥ دقيقة مبدئيًا/);
  click(review, 'fit-start-info');
  assert.match(review.el('modalRoot').innerHTML, /بدء الحركات يحتاج تسجيل الإذن/);
  assert.equal(Object.keys(review.getState().program.sessions).length, 0);
  console.log('PASS: workout details before approval, clear start requirements, no automatic session');
}

{
  data.clear();
  const activity = makeEnv();
  const snapshot = activity.activityProvider.readOverview(activity.today());
  assert.equal(snapshot.demo, true);
  assert.equal(snapshot.source, 'مصدر تجريبي · هاتف محاكى');
  assert.equal(snapshot.week.length, 7);
  assert.ok(snapshot.week.some(row => row?.count === 0), 'a measured zero remains distinct from a missing sample');
  assert.ok(snapshot.week.some(row => row.count === null), 'a missing sample remains null and retains its date');
  assert.match(activity.el('app').innerHTML, /خطوات اليوم/);
  assert.match(activity.el('app').innerHTML, /عرض الأسبوع/);
  assert.doesNotMatch(activity.el('app').innerHTML, /role="progressbar"/, 'no progress appears without an optional goal');
  assert.match(activity.progressView(), /لا بيانات/);
  assert.match(activity.progressView(), /٠/);
  const noSample = snapshot.week.find(row => row.count === null);
  assert.match(activity.activityWeekCard(), new RegExp(`${noSample.date}: لا بيانات`), 'text alternative includes each missing day date');
  const legacyDate = activity.today();
  activity.getState().habits[legacyDate] = { walk: 23, sleep: 7 };
  activity.getState().workouts[legacyDate] = { finished: true, minutes: 34 };
  activity.getState().weights.push({ date: legacyDate, kg: 88 });
  activity.handleSubmit({ target: { id: 'activitySettingsForm', getAttribute: key => key === 'id' ? 'activitySettingsForm' : null, data: { stepsGoal: '8000' } }, preventDefault() {} });
  assert.match(activity.homeView(), /role="progressbar"/);
  const primaryBefore = JSON.stringify(activity.getState());
  activity.activityProvider.sync();
  const repeated = activity.activityProvider.sync();
  assert.equal(repeated.today.count, snapshot.today.count, 'repeat sync does not duplicate or add steps');
  activity.handleChange({ target: { id: 'activityDemoStatus', value: 'permission-denied' } });
  assert.equal(activity.activityProvider.getStatus(), 'permission-denied');
  assert.match(activity.moreView(), /إذن قراءة الخطوات مرفوض/);
  for (const [status, label] of [['awaiting-first-sync', 'بانتظار أول مزامنة'], ['permission-expired', 'إذن قراءة الخطوات منتهي'], ['stale', 'البيانات قديمة']]) {
    activity.handleChange({ target: { id: 'activityDemoStatus', value: status } });
    assert.match(activity.moreView(), new RegExp(label));
  }
  activity.handleChange({ target: { id: 'activityDemoStatus', value: 'awaiting-first-sync' } });
  assert.match(activity.activityWeekCard(), /لا بيانات/, 'a week without samples is distinct from measured zero');
  activity.handleChange({ target: { id: 'activityDemoStatus', value: 'offline' } });
  const oldReadAt = activity.activityProvider.readOverview(activity.today()).today.readAt;
  assert.equal(clock - new Date(oldReadAt).getTime(), 2 * 86400000, 'offline state exposes an explicitly old last-read time');
  activity.activityProvider.disconnect();
  const disconnected = activity.activityProvider.readOverview(activity.today());
  assert.equal(disconnected.status, 'unbound');
  assert.equal(disconnected.today.count, snapshot.today.count, 'disconnect retains last reading and timestamp in memory');
  assert.equal(disconnected.today.readAt, oldReadAt, 'rerender and disconnect do not relabel stale data as fresh');
  assert.equal(JSON.stringify(activity.getState()), primaryBefore, 'provider operations do not change workouts, manual minutes, habits or other primary records');
  assert.equal(data.has('fit-activity-demo-v1'), false, 'demo data has no local-storage key');
  assert.match(activity.moreView(), /لا يوجد حساب مربوط في العرض التجريبي/);
  const beforeMidnight = new Clock(2026, 11, 8, 23, 59);
  const afterMidnight = new Clock(2026, 11, 9, 0, 1);
  const dateProvider = activity.FitActivity.createDemoActivityProvider({ now: () => new Clock(beforeMidnight.getTime()) });
  const dayOne = dateProvider.readOverview().today.date;
  const rolloverProvider = activity.FitActivity.createDemoActivityProvider({ now: () => new Clock(afterMidnight.getTime()) });
  const dayTwo = rolloverProvider.readOverview().today.date;
  assert.notEqual(dayOne, dayTwo, 'provider follows local device date across midnight');
  console.log('PASS: activity demo isolation, statuses, zero and missing samples, optional goal, idempotent sync, disconnect, and local-day rollover');
}

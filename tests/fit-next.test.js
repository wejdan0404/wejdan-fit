const assert = require('node:assert/strict');
const NEXT = require('../fit-next.js');
const CORE = require('../fit-core.js');
const date = '2026-11-23';
const base={version:1,settings:{startWeight:80,targetWeight:65,trainingSets:1},weights:[{date,kg:80},{date:'2026-11-25',kg:79.7}],meals:[{id:'1',date,cal:500,protein:30,carbs:null,fat:15},{id:'2',date:'2026-11-24',cal:600,protein:40,carbs:60,fat:20}],habits:{[date]:{walk:20}},workouts:{[date+'__A']:{session:'A',finished:true,sets:{A01:[true]},setMetrics:{A01:[{reps:8,kg:.5,rpe:4}]}}},dayPlans:{},checkins:{},foodModes:{}};
const original=JSON.stringify(base);
const v=NEXT.migrateState(base);
assert.equal(JSON.stringify(base),original, 'migrations cannot mutate original');
assert.equal(v.schemaVersion,NEXT.SCHEMA_VERSION);
assert.deepEqual(v.settings.avoidExercises,[]);
assert.equal(v.weights.length,2);
assert.equal(NEXT.validateState(v).schemaVersion,NEXT.SCHEMA_VERSION);
assert.equal(NEXT.previewBackup({data:base,exportedAt:'2026-11-23T11:20:00Z'}).meta.weights,2);
assert.equal(NEXT.previewBackup(base).meta.schemaVersion,NEXT.SCHEMA_VERSION);
assert.throws(()=>NEXT.validateState({...base,schemaVersion:1000}),/version/);
assert.throws(()=>NEXT.validateState({...base,shopping:[{name:'A',done:'yes'}]}),/مشتريات/);
assert.throws(()=>NEXT.validateState({...base,measurements:[{date,waist:-20}]}),/قياسات/);
assert.throws(()=>NEXT.validateState({...base,recoveryModes:{'2026-11-23':'crazy'}}),/تعاف/);
assert.throws(()=>NEXT.validateState({...base,weights:[{date:'2026-02-30',kg:65}]}),/وزن/);
assert.throws(()=>NEXT.validateState({...base,workouts:{[date+'__A']:{session:'A',setMetrics:{A01:[{kg:101}]}}}}),/مجموعة/);
const stats=NEXT.nutritionStats(base,'2026-11-25');assert.equal(stats.loggedDays,2);assert.equal(stats.meanCalories,550);assert.equal(stats.missingDays,5);assert.equal(stats.fullMacroDays,1);
const trend=NEXT.weightTrend(base.weights);assert.equal(trend.observations,2);assert.equal(trend.average,79.85);assert.equal(NEXT.weightTrend([{date,kg:80}]).status,'insufficient');
const strength=NEXT.strengthHistory(base.workouts,'A01');assert.equal(strength.length,1);assert.equal(strength[0].reps,8);assert.equal(strength[0].kg,0.5);
const day=NEXT.dayOverview(base,date,CORE);assert.equal(day.workoutComplete,true);assert.equal(day.meals,1);assert.equal(day.walkLogged,true);
const day2=NEXT.dayOverview({...base,recoveryModes:{[date]:'rest'}},date,CORE);assert.equal(day2.plan,'rest');
const p=NEXT.recipePortion({servings:1,kcal:400,cal:400,protein:20,carbs:50,fat:10},0.5);assert.equal(p.cal,200);assert.equal(p.carbs,25);assert.equal(p.verified,false);
assert.equal(NEXT.reviewAllergens([{name:'حليب جوز الهند'}]).status,'avoid');assert.equal(NEXT.reviewAllergens(['peanut butter']).status,'avoid');assert.equal(NEXT.reviewAllergens(['زبادي']).status,'unknown');
assert.equal(NEXT.trainingGuard({avoidExercises:['A01']},null,'A01',CORE).paused,true);
assert.equal(NEXT.trainingGuard({avoidExercises:[]},{newWeakness:true},'A01',CORE).paused,true);
assert.equal(NEXT.macrosEnergy({cal:400,protein:20,carbs:50,fat:10}).fromMacros,370);
assert.equal(NEXT.macrosEnergy({cal:400,protein:null,carbs:50,fat:10}).status,'insufficient');
const restored=NEXT.validateState(v);assert.equal(restored.weights[0].kg,80);assert.equal(restored.workouts[date+'__A'].finished,true);
console.log('PASS: phase2 schema migrations, local backups, units, allergens, portions, weekly statistics, progress, exercise safety');


// RC-01: reject malformed present collections; migrate genuinely absent optional fields.
for(const bad of [{meals:{}},{weights:'synthetic-corrupt'},{shopping:{}},{workouts:[]},{settings:null},{settings:{avoidExercises:null}}]){
 const fixture={...base,...bad};const before=JSON.stringify(fixture);
 assert.throws(()=>NEXT.validateState(fixture),/Invalid/);
 assert.throws(()=>NEXT.previewBackup({data:fixture}),/Invalid/);
 assert.equal(JSON.stringify(fixture),before);
}
const legacy=NEXT.validateState({settings:{},weights:[],meals:[]});
assert.deepEqual(legacy.shopping,[]);assert.deepEqual(legacy.workouts,{});
console.log('PASS: malformed present fields rejected; absent legacy fields migrated');


// Smart nutrition daily targets: synthetic fixtures only.
{
 const n=require('../fit-next.js');
 const g=n.nutritionGoal({cal:2000,protein:100,fat:60,fiberMode:'density'});
 const changed=n.nutritionGoal({cal:2200,protein:100,fat:60,fiberMode:'density'});
 const ok=(condition,label)=>{if(!condition)throw Error(label)};
 ok(g.protein===changed.protein&&g.carbs===265&&changed.carbs===315,'fixed protein and carb recomputation');
 ok(g.fiber===28&&changed.fiber===30.8,'fiber density');
 ok(n.nutritionGoal({cal:2000,protein:100,fat:60,fiberMode:'manual',fiber:20}).fiber===20,'manual fiber');
 const meals=[{date:'2026-01-01',cal:500,protein:25,carbs:60,fat:15,fiber:8},{date:'2026-01-01',cal:100,protein:0,carbs:10,fat:0}];
 const b=n.nutrientBalance(meals,g);
 ok(b.cal.remaining===1400&&b.protein.remaining===75&&b.fiber.consumed===8&&b.fiber.remaining===null,'partial fiber stays unknown');
 ok(n.nutrientBalance([],g).fiber.remaining===28,'empty day has no consumption');
 ok(n.nutrientBalance([{cal:2100,protein:0,carbs:0,fat:0,fiber:0}],g).cal.remaining===-100,'signed difference');
 for(const invalid of [{cal:2000,protein:300,fat:300,fiberMode:'density'},{cal:0,protein:100,fat:60,fiberMode:'density'},{cal:2000,protein:100,fat:60,fiberMode:'manual',fiber:''}]){
  let rejected=false;try{n.nutritionGoal(invalid)}catch(e){rejected=true}ok(rejected,'invalid inputs rejected');
 }
 const state=n.validateState({meals,nutritionGoals:{'2026-01-01':g}});
 ok(state.nutritionGoals['2026-01-01'].protein===100&&state.meals[1].fiber===undefined,'snapshot persisted, old missing fiber preserved');
 let rejected=false;try{n.validateState({nutritionGoals:{'2026-01-01':{...g,carbs:1}}})}catch(e){rejected=true}ok(rejected,'corrupt snapshot rejected');
 console.log('smart nutrition goal tests passed');
}

{
 const n=require('../fit-next.js'), assert=require('assert');
 const weight=n.nutritionGoal({cal:2200,proteinMode:'weight',referenceWeight:75,proteinFactor:1.2,fatMode:'percent',fatPercent:30,fiberMode:'density'});
 assert.strictEqual(weight.protein,90);
 assert.strictEqual(weight.fat,73.3);
 assert.strictEqual(weight.carbs,295.1);
 assert.strictEqual(weight.fiber,30.8);
 const changed=n.nutritionGoal({...weight,cal:2000});
 assert.strictEqual(changed.protein,90);
 assert.strictEqual(changed.fat,66.7);
 const restored=n.validateState({nutritionGoals:{'2026-12-01':weight}});
 assert.strictEqual(restored.nutritionGoals['2026-12-01'].fatMode,'percent');
 const legacy=n.nutritionGoal({cal:2000,protein:100,fat:60,fiberMode:'density'});
 assert.strictEqual(legacy.proteinMode,undefined);
 for(const bad of [{cal:2000,proteinMode:'weight',referenceWeight:0,proteinFactor:1,fatMode:'fixed',fat:60,fiberMode:'density'},{cal:2000,proteinMode:'weight',referenceWeight:75,proteinFactor:1.2,fatMode:'percent',fatPercent:90,fiberMode:'density'}])assert.throws(()=>n.nutritionGoal(bad));
 console.log('weight and percentage nutrition modes passed');
}

// SMART-NUT-001 home integration contract (no private fixtures).
{
 const fs=require('fs'),assert=require('assert'),source=fs.readFileSync(require('path').join(__dirname,'..','app.js'),'utf8');
 assert(source.includes('ملخص أهداف التغذية')&&source.includes('data-view="food">عدّلي أهدافك'),'home offers direct editable goal navigation');
 assert(source.includes("state.settings.calorieVisibility===false?'':"),'home goal summary honors hidden-calorie setting');
 assert(source.includes("goalSummary({cal:tw.cal,protein:tw.p,carbs:tw.c,fat:tw.f,fiber:state.nutritionGoals?.[date]?.fiber??null})"),'home summary uses daily goal and actual meal balance');
 console.log('home nutrition summary integration contract passed');
}

{
 const n=require('../fit-next.js');
 const meals=[{id:'a',name:'وجبة أ',protein:20,fiber:null},{id:'b',name:'وجبة ب',protein:0,fiber:5},{id:'c',name:'وجبة ج',protein:null,fiber:2}];
 const protein=n.nutrientSources(meals,'protein'),fiber=n.nutrientSources(meals,'fiber');
 assert(protein.total===20&&protein.known.length===2&&protein.known[1].amount===0,'zero is a known nutrient amount');
 assert(!protein.complete&&protein.unknown.length===1,'missing protein is unknown');
 assert(fiber.total===7&&fiber.known[0].amount===5&&!fiber.complete,'fiber sources sorted and partial');
 assert(n.nutrientSources([],'protein').complete,'empty log is complete');
 let invalid=false;try{n.nutrientSources(meals,'unknown')}catch(e){invalid=true}assert(invalid,'reject unsupported nutrient');
 const source=require('fs').readFileSync(require('path').join(__dirname,'..','app.js'),'utf8');
 assert(source.includes('nutrientSourcesCard()')&&source.includes('مصادر المغذيات في وجباتك'),'nutrient sources UI linked to food page');
 console.log('nutrient sources tests passed');
}

{
 const assert=require('node:assert/strict'),n=require('../fit-next.js');
 const rows=[{id:'a',slot:'وجبة 2',name:'طبق',cal:0},{id:'b',slot:'وجبة 1',name:'فطور',cal:250,estimated:true},{id:'c',slot:'وجبة 2',name:'وجبة أخرى',cal:null}];
 const before=JSON.stringify(rows),groups=n.mealTimeline(rows);
 assert.deepEqual(groups.map(g=>g.slot),['وجبة 1','وجبة 2']);
 assert.equal(groups[0].items[0].estimated,true);
 assert.equal(groups[1].calKnown,false);
 assert.equal(groups[1].items[0].cal,0);
 assert.equal(groups[1].items[1].cal,null);
 assert.equal(JSON.stringify(rows),before,'timeline must not mutate meal history');
 assert.deepEqual(n.mealTimeline([]),[]);
 const source=require('node:fs').readFileSync(require('node:path').join(__dirname,'..','app.js'),'utf8');
 assert(source.includes('${mealTimelineCard()}'),'timeline visible in food view');
 assert(source.includes('state.settings.calorieVisibility===false'),'privacy mode retained');
 console.log('meal timeline tests passed');
}

{
 const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
 const app=fs.readFileSync(path.join(__dirname,'..','app.js'),'utf8');
 for(const token of ['id="mealSearch"','id="mealSlot"','function applyMealFilter()','data-meal-row','data-meal-name','data-meal-slot',"if(view==='food')applyMealFilter()","if(e.target.id==='mealSearch')","if(e.target.id==='mealSlot')"])assert(app.includes(token),'missing meal filter integration: '+token);
 assert(app.includes('row.hidden=!matches'),'filter only hides DOM rows, not records');
 assert(!app.includes('state.meals=state.meals.filter('),'filter must never rewrite meal history');
 console.log('meal search/slot filter integration contract passed');
}

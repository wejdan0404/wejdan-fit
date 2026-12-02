const vm=require('vm'),fs=require('fs'),assert=require('assert');
const path=require('node:path').resolve(__dirname,'..')+'/';
const data=new Map();
const storage={getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)};
function makeEnv(){
 const els=new Map();
 const el=id=>{if(!els.has(id))els.set(id,{innerHTML:'',textContent:'',value:'',classList:{add(){},remove(){},toggle(){}},style:{},dataset:{},addEventListener(event,callback){this.listeners??={};this.listeners[event]=callback},querySelector(){return{focus(){}}},click(){}});return els.get(id)};
 const doc={getElementById:el,querySelector(){return {content:''}},querySelectorAll(){return[]},addEventListener(){},body:{style:{}},documentElement:{dataset:{}},createElement:tag=>({style:{},className:'',remove(){}})};
 const win={FIT_DATA:null,scrollY:0,matchMedia(){return{matches:true}},addEventListener(){},scrollTo(){}};
 class FR{readAsText(file){this.result=file.text;this.onload()}}
 const ctx={window:win,document:doc,localStorage:storage,navigator:{userAgent:'Mozilla/5.0 (iPhone)'},location:{protocol:'file:'},console,Date,JSON,Intl,Math,Number,String,Array,Set,Map,Object,Boolean,RegExp,parseInt,parseFloat,isNaN,Error,URL,clearTimeout(){},setTimeout(){},clearInterval(){},setInterval(){},confirm(){return true},FormData:class{constructor(form){this.form=form}entries(){return Object.entries(this.form.data)}},FileReader:FR};
 vm.createContext(ctx);
 vm.runInContext(fs.readFileSync(path+'fit-data.js','utf8'),ctx);
 vm.runInContext(fs.readFileSync(path+'masari-catalog.js','utf8'),ctx);
 vm.runInContext(fs.readFileSync(path+'masari-migration.js','utf8'),ctx);
 vm.runInContext(fs.readFileSync(path+'fit-core.js','utf8'),ctx);
 vm.runInContext(fs.readFileSync(path+'fit-next.js','utf8'),ctx);
 vm.runInContext(fs.readFileSync(path+'exercise-coach.js','utf8'),ctx);
 vm.runInContext(fs.readFileSync(path+'exercise-alternatives.js','utf8'),ctx);
 const src=fs.readFileSync(path+'app.js','utf8').replace(/init\(\);\s*\}\)\(\);\s*$/,'globalThis.__test={getState:()=>state,prepareMasariForTest:(raw)=>{masariPendingBackup=raw},masariConfirmMerge,handleClick,handleSubmit,handleChange,save,workoutFinished,workoutHistory,importJSON,restoreEmergencyBackup,today,nutrientCoverage,validDate,weeklySnapshot,setSessionForTest:(value)=>{selectedSession=value}};init();})();');
 vm.runInContext(src,ctx,{timeout:3000});return {ctx,els};
}
function submit(x,id,fields){x.ctx.__test.handleSubmit({target:{id,data:fields},preventDefault(){}})}
function click(x,action,args={}){const node={dataset:{action,...args}};x.ctx.__test.handleClick({target:{classList:{contains(){return false}},closest(query){return query==='[data-action]'?node:null}}})}
let x=makeEnv();
submit(x,'setupForm',{startWeight:'80',targetWeight:'65',height:'168',age:'22'});
assert(x.ctx.__test.getState().settings.setupComplete);
assert.strictEqual(x.ctx.__test.validDate('2026-02-31'),false,'reject impossible calendar dates');
const badStart=x.ctx.__test.getState().settings.startWeight;
submit(x,'settingsForm',{startWeight:'-100',targetWeight:'65',height:'168',age:'22',goalHigh:'1650',goalMedium:'1500',protein:'100',carbHigh:'200',carbMedium:'140',fatHigh:'50',fatMedium:'60',startDate:'2026-11-23'});
assert.strictEqual(x.ctx.__test.getState().settings.startWeight,badStart);
submit(x,'mealForm',{name:'invalid',date:'2026-11-23',slot:'وجبة 1',cal:'-50',protein:'20',carbs:'40',fat:'10'});
assert.strictEqual(x.ctx.__test.getState().meals.length,0,'negative meal rejected');
submit(x,'mealForm',{name:'test meal',date:x.ctx.__test.today(),slot:'وجبة 1',cal:'500',protein:'',carbs:'',fat:''});
assert.strictEqual(x.ctx.__test.getState().meals.length,1,'valid meal saved');
assert.strictEqual(x.ctx.__test.getState().meals[0].protein,null,'missing macros not treated as measured 0');
assert.strictEqual(x.ctx.__test.nutrientCoverage().protein,false,'missing protein must be incomplete');
let t=x.ctx.__test.getState();
x.ctx.__test.handleChange({target:{dataset:{workoutSetField:'reps',exercise:'A01',set:'0'},value:'8'}});
x.ctx.__test.handleChange({target:{dataset:{workoutSetField:'kg',exercise:'A01',set:'0'},value:'0.5'}});
assert.strictEqual(x.ctx.__test.getState().workouts[x.ctx.__test.today()+'__A'].setMetrics.A01[0].reps,8);
assert.strictEqual(x.ctx.__test.getState().workouts[x.ctx.__test.today()+'__A'].setMetrics.A01[0].kg,0.5);
x.ctx.__test.handleChange({target:{dataset:{workoutSetField:'reps',exercise:'A01',set:'0'},value:'-2'}});
assert.strictEqual(x.ctx.__test.getState().workouts[x.ctx.__test.today()+'__A'].setMetrics.A01[0].reps,8,'reject negative reps');
click(x,'toggle-set',{exercise:'A01',set:'0'});click(x,'finish-workout');
assert.strictEqual(x.ctx.__test.workoutFinished(),0,'one set is not the entire session');
click(x,'partial-workout');
assert.strictEqual(x.ctx.__test.getState().workouts[x.ctx.__test.today()+'__A'].status,'partial');
assert.strictEqual(x.ctx.__test.workoutFinished(),0,'partial session not counted complete');
for(const id of ['A02','A03','A04','A05','A06'])click(x,'toggle-set',{exercise:id,set:'0'});
click(x,'finish-workout');
assert.strictEqual(x.ctx.__test.workoutFinished(),1);
assert(x.ctx.__test.workoutHistory().includes('A01'));
assert.strictEqual(x.ctx.__test.weeklySnapshot().workouts,1);
assert.strictEqual(x.ctx.__test.weeklySnapshot().meals,1);
const snapshot=JSON.stringify(x.ctx.__test.getState());
x.ctx.__test.importJSON({text:JSON.stringify({data:{settings:{},weights:[],meals:[{name:'bad',date:'2026-11-23',cal:-40}],workouts:{}}})});
assert.strictEqual(JSON.stringify(x.ctx.__test.getState()),snapshot,'bad backup cannot corrupt existing data');
const y=makeEnv();assert.strictEqual(y.ctx.__test.workoutFinished(),1);assert.strictEqual(y.ctx.__test.getState().meals.length,1);assert.strictEqual(y.ctx.__test.getState().workouts[y.ctx.__test.today()+'__A'].setMetrics.A01[0].kg,0.5);
// A substitute that only covers part of the original movement cannot falsely complete a full A/B workout.
const z=makeEnv();
z.ctx.__test.setSessionForTest('B');
const day=z.ctx.__test.today(),bkey=day+'__B';
const b=z.ctx.__test.getState();
b.workouts[bkey]={session:'B',date:day,status:'in_progress',finished:false,sets:Object.fromEntries(['B01','B02','B03','B04','B05','B06'].map(id=>[id,[true]])),setMetrics:{},exerciseChoices:{B06:'B06-ALT2'}};
assert(z.ctx.__test.save());
click(z,'finish-workout');
assert.strictEqual(z.ctx.__test.getState().workouts[bkey].finished,false,'partial-match alternative must not count as original full workout');
click(z,'partial-workout');
assert.strictEqual(z.ctx.__test.getState().workouts[bkey].status,'partial');
assert.strictEqual(z.ctx.__test.workoutFinished(),1,'old completed A remains preserved; adapted B partial does not count');
console.log('PASS: setup, validation, nutrition, actual reps and resistance, completed session, backup rejection, persistence across reopen');


// V7-002 characterization: synthetic corrupt JSON and save on the existing storage key.
// This documents the current destructive path, NOT approval of the behavior.
const syntheticKey='wejdan-fit-app-v1';
const previousRaw=data.get(syntheticKey);
data.set(syntheticKey,'{invalid-synthetic-json');
const corruptEnv=makeEnv();
assert.strictEqual(corruptEnv.ctx.__test.getState().settings.setupComplete,false,'corrupt stored JSON falls back to setup');
assert.strictEqual(data.get(syntheticKey),'{invalid-synthetic-json','initialization itself does not rewrite the invalid raw value');
assert.strictEqual(corruptEnv.ctx.__test.save(),false,'corrupt data must block writes');
assert.strictEqual(data.get(syntheticKey),'{invalid-synthetic-json','original raw bytes preserved');
assert(corruptEnv.els.get('app').innerHTML.includes('حماية بياناتك'),'show recovery instead of setup');
if(previousRaw===undefined)data.delete(syntheticKey);else data.set(syntheticKey,previousRaw);
console.log('PASS: corrupt stored JSON blocks writes and preserves original bytes');


// V7-002 A10 characterization: synthetic quota/permission failure, without touching real data.
// The write is rejected by the mock and the prior persisted snapshot must remain intact.
const stableRaw=data.get(syntheticKey);
const realSetItem=storage.setItem;
storage.setItem=()=>{throw new Error('QuotaExceededError synthetic')};
try {
  const deniedEnv=makeEnv();
  assert.strictEqual(deniedEnv.ctx.__test.save(),false,'save must report a failed local write');
  assert.strictEqual(data.get(syntheticKey),stableRaw,'failed write must not change persisted bytes');
  assert.strictEqual(deniedEnv.els.get('saveIndicator').textContent,'تعذّر الحفظ المحلي','UI must show failure');
} finally {
  storage.setItem=realSetItem;
}
console.log('V7-002 CHARACTERIZATION: denied localStorage write returns false and preserves persisted bytes (mock only)');

// V7-002 A10-M01/M02: characterize unpersisted UI state after a rejected write.
// Mock-only, deliberately asserts current divergence, not a fix or desired outcome.
const stableModeRaw=data.get(syntheticKey);
const modeEnv=makeEnv();
const modeBefore=modeEnv.ctx.__test.getState().foodModes[modeEnv.ctx.__test.today()];
storage.setItem=()=>{throw new Error('synthetic denied storage')};
try {
  const targetMode=modeBefore==='high'?'medium':'high';
  const foodNode={dataset:{foodMode:targetMode}};
  modeEnv.ctx.__test.handleClick({target:{classList:{contains(){return false}},closest(query){return query==='[data-food-mode]'?foodNode:null}}});
  assert.strictEqual(modeEnv.ctx.__test.getState().foodModes[modeEnv.ctx.__test.today()],modeBefore,'food mode rolls back on denied write');
  assert.strictEqual(data.get(syntheticKey),stableModeRaw,'food-mode failure must preserve stored raw bytes');
  assert.strictEqual(modeEnv.els.get('saveIndicator').textContent,'تعذّر الحفظ المحلي');
  const themeBefore=modeEnv.ctx.__test.getState().settings.theme;
  const switcher=modeEnv.els.get('themeSwitch');
  assert.strictEqual(typeof switcher.listeners?.click,'function','theme click listener must be registered');
  switcher.listeners.click();
  assert.strictEqual(modeEnv.ctx.__test.getState().settings.theme,themeBefore,'theme rolls back on denied write');
  assert.strictEqual(data.get(syntheticKey),stableModeRaw,'theme failure must preserve stored raw bytes');
  assert.strictEqual(modeEnv.els.get('saveIndicator').textContent,'تعذّر الحفظ المحلي');
} finally {storage.setItem=realSetItem;}
console.log('PASS: food-mode/theme rollback after denied write (mock only)');

// Fail closed on unsupported version and wrong-shaped saved data.
for(const bad of ['null','[]','{"schemaVersion":999}','{"meals":{}}','{"weights":null}']){data.set(syntheticKey,bad);const e=makeEnv();assert.strictEqual(e.ctx.__test.save(),false);assert.strictEqual(data.get(syntheticKey),bad);assert(e.els.get('app').innerHTML.includes('حماية بياناتك'));}
if(stableModeRaw===undefined)data.delete(syntheticKey);else data.set(syntheticKey,stableModeRaw);
console.log('PASS: unsupported or malformed stored roots cannot be overwritten');

// RC-01 M04/M05: rejected writes cannot leave phantom workout defaults or settings.
const rollbackEnv=makeEnv();const rollbackKey=rollbackEnv.ctx.__test.today()+'__A';const beforeRollback=JSON.stringify(rollbackEnv.ctx.__test.getState());
const previousSetter=storage.setItem;storage.setItem=()=>{throw Error('synthetic write rejected')};
try {
 rollbackEnv.ctx.__test.handleChange({target:{dataset:{workoutField:'reps',exercise:'A01'},value:'8'}});
 assert.strictEqual(JSON.stringify(rollbackEnv.ctx.__test.getState()),beforeRollback,'legacy workout field rolls back');
 rollbackEnv.ctx.__test.handleChange({target:{id:'setLevel',dataset:{},value:'3'}});
 assert.strictEqual(JSON.stringify(rollbackEnv.ctx.__test.getState()),beforeRollback,'training set setting rolls back');
} finally {storage.setItem=previousSetter;}
console.log('PASS: M04/M05 synthetic workout/setting denied-write rollback');

// RC-01: emergency restore cannot claim a reversible swap when recovery-key write fails.
const recoveryEnv=makeEnv();
const recoveryOld=JSON.stringify(recoveryEnv.ctx.__test.getState());
const recoveryKey='wejdan-fit-emergency-backup-v1';
const recoveryFixture=JSON.parse(recoveryOld);recoveryFixture.settings.theme=recoveryFixture.settings.theme==='dark'?'light':'dark';
const recoveryKeys=[...data.keys()].filter(k=>k.includes('recover')||k.includes('backup'));
const backupKey=recoveryKeys.find(k=>k!==syntheticKey)||recoveryKey;
// This fixture is synthetic; use the actual app recovery key if discoverable.
const source=fs.readFileSync(path+'app.js','utf8');
assert(source.includes("const RECOVERY_KEY=KEY+'-pre-restore-v3'"),'recovery key derivation must remain stable');
const actualRecoveryKey=syntheticKey+'-pre-restore-v3';
const beforeRecoveryRaw=data.get(actualRecoveryKey);
data.set(actualRecoveryKey,JSON.stringify(recoveryFixture));
const restoreWrite=storage.setItem;
storage.setItem=(k,v)=>{if(k===actualRecoveryKey)throw Error('synthetic recovery swap denied');return restoreWrite(k,v)};
try{
 recoveryEnv.ctx.__test.restoreEmergencyBackup();
 assert.strictEqual(recoveryEnv.ctx.__test.getState().settings.theme,recoveryFixture.settings.theme,'restored state saved even if swap denied');
 assert.strictEqual(data.get(actualRecoveryKey),JSON.stringify(recoveryFixture),'failed swap leaves prior recovery bytes intact');
}finally{storage.setItem=restoreWrite;if(beforeRecoveryRaw===undefined)data.delete(actualRecoveryKey);else data.set(actualRecoveryKey,beforeRecoveryRaw);}
console.log('PASS: emergency restore survives denied recovery-key swap (mock only)');

// RC-01: recovery read denied or corrupted must never mutate the active state.
const readGuardEnv=makeEnv(),readGuardState=JSON.stringify(readGuardEnv.ctx.__test.getState());
const originalGet=storage.getItem;
storage.getItem=(k)=>{if(k===actualRecoveryKey)throw Error('synthetic read denied');return originalGet(k)};
try{
 readGuardEnv.ctx.__test.restoreEmergencyBackup();
 assert.strictEqual(JSON.stringify(readGuardEnv.ctx.__test.getState()),readGuardState,'denied recovery read preserves active state');
}finally{storage.getItem=originalGet;}
const oldCorruptRecovery=data.get(actualRecoveryKey);
data.set(actualRecoveryKey,'{synthetic-broken-recovery');
try{
 readGuardEnv.ctx.__test.restoreEmergencyBackup();
 assert.strictEqual(JSON.stringify(readGuardEnv.ctx.__test.getState()),readGuardState,'corrupted recovery bytes preserve active state');
 assert.strictEqual(data.get(actualRecoveryKey),'{synthetic-broken-recovery','corrupted recovery remains available for private inspection');
}finally{if(oldCorruptRecovery===undefined)data.delete(actualRecoveryKey);else data.set(actualRecoveryKey,oldCorruptRecovery);}
console.log('PASS: denied and malformed recovery reads preserve current state (synthetic mock only)');

// RC-01-C: synthetic allergen classification; lexical detection is not a clinical clearance.
const allergyEnv=makeEnv();
const review=allergyEnv.ctx.window.FIT_NEXT.reviewAllergens;
assert.strictEqual(review([{name:'زبدة فول سوداني'}]).status,'avoid','known peanut token must be blocked');
assert.strictEqual(review([{name:'حليب جوز الهند'}]).status,'avoid','known coconut token must be blocked');
assert.strictEqual(review([{name:'مكوّن غير محدد'}]).status,'unknown','unverified ingredients cannot be marked safe');
assert.strictEqual(review([]).status,'unknown','empty ingredients must remain unknown');
assert.strictEqual(review([{name:'دقيق'}],true).status,'source-reviewed','source-reviewed must not mean clinically safe');
assert.strictEqual(review([{name:'peanut'}],true).status,'avoid','known allergen must override reviewed flag');
const estimate=allergyEnv.ctx.window.FIT_NEXT.recipePortion({servings:1,cal:400,protein:null,carbs:null,fat:null},.5);
assert.strictEqual(estimate.cal,200,'synthetic portion estimate scales');
assert.strictEqual(estimate.verified,false,'unverified recipe must remain unverified');
console.log('PASS: RC-01-C synthetic allergen unknown/avoid precedence and unverified portions (mock only)');


// RC-01 M05 regression: synthetic merge must not destroy the existing recovery slot
// when the primary state write is denied. This test never reads real user backups.
const m05Env=makeEnv();
const m05PrimaryBefore=data.get(syntheticKey);
const m05RecoveryBefore=data.get(actualRecoveryKey);
const m05OldRecovery='{"fixture":"previous-recovery-slot"}';
const m05Legacy={days:{'2026-11-26':{foodEntries:[{id:'m05-synthetic',name:'اختبار اصطناعي',meal:'breakfast',amount:1,kcalPerUnit:100}]}}};
data.set(actualRecoveryKey,m05OldRecovery);
m05Env.ctx.document.getElementById('masariBackupConfirm').checked=true;
m05Env.ctx.__test.prepareMasariForTest(m05Legacy);
const m05StateBefore=JSON.stringify(m05Env.ctx.__test.getState());
const m05SetItem=storage.setItem;
let m05PrimaryDenied=0;
storage.setItem=(k,v)=>{
 if(k===syntheticKey){m05PrimaryDenied++;throw Error('synthetic primary write denied')}
 return m05SetItem(k,v);
};
try{
 m05Env.ctx.__test.masariConfirmMerge();
 assert(m05PrimaryDenied>0,'fixture must exercise denied primary write');
 assert.strictEqual(data.get(syntheticKey),m05PrimaryBefore,'denied merge preserves primary persisted bytes');
 assert.strictEqual(data.get(actualRecoveryKey),m05OldRecovery,'denied merge restores previous recovery bytes');
 assert.strictEqual(JSON.stringify(m05Env.ctx.__test.getState()),m05StateBefore,'denied merge rolls back in-memory state');
}finally{
 storage.setItem=m05SetItem;
 if(m05RecoveryBefore===undefined)data.delete(actualRecoveryKey);else data.set(actualRecoveryKey,m05RecoveryBefore);
}
console.log('PASS: M05 denied primary write preserves previous recovery slot and in-memory state (synthetic mock)');

// RC-01 M05: a denied recovery write after a successful primary write must roll back
// the persisted primary state and preserve the prior recovery slot.
const m05RecoveryEnv=makeEnv();
const m05BeforeState=JSON.stringify(m05RecoveryEnv.ctx.__test.getState());
const m05BeforePrimary=data.get(syntheticKey);
const m05PriorSlot='{"fixture":"existing-undo-snapshot"}';
const m05PriorSlotSaved=data.get(actualRecoveryKey);
data.set(actualRecoveryKey,m05PriorSlot);
m05RecoveryEnv.ctx.document.getElementById('masariBackupConfirm').checked=true;
m05RecoveryEnv.ctx.__test.prepareMasariForTest(m05Legacy);
const m05RecoverySetter=storage.setItem;
let m05RecoveryDenied=0, m05PrimaryWrites=0;
storage.setItem=(k,v)=>{
 if(k===actualRecoveryKey){m05RecoveryDenied++;throw Error('synthetic recovery write denied')}
 if(k===syntheticKey)m05PrimaryWrites++;
 return m05RecoverySetter(k,v);
};
try{
 m05RecoveryEnv.ctx.__test.masariConfirmMerge();
 assert(m05PrimaryWrites>=2,'primary merge write and rollback must both be exercised');
 assert(m05RecoveryDenied>0,'recovery write denial must be exercised');
 assert.strictEqual(data.get(syntheticKey),m05BeforePrimary,'primary bytes rolled back after denied recovery');
 assert.strictEqual(data.get(actualRecoveryKey),m05PriorSlot,'prior recovery slot preserved');
 assert.strictEqual(JSON.stringify(m05RecoveryEnv.ctx.__test.getState()),m05BeforeState,'in-memory state rolled back');
}finally{
 storage.setItem=m05RecoverySetter;
 if(m05PriorSlotSaved===undefined)data.delete(actualRecoveryKey);else data.set(actualRecoveryKey,m05PriorSlotSaved);
}
console.log('PASS: M05 denied recovery write rolls back primary bytes and preserves prior recovery (synthetic mock)');


// M05: primary setItem succeeds, but the immediate read-back reports stale bytes.
// This models a storage adapter/browser verification failure after mutation.
const m05ReadbackEnv=makeEnv();
const m05ReadbackState=JSON.stringify(m05ReadbackEnv.ctx.__test.getState());
const m05ReadbackPrimary=data.get(syntheticKey);
const m05ReadbackPriorSlot=data.get(actualRecoveryKey);
const m05ReadbackSlot='{"fixture":"must-remain-untouched-on-primary-readback-failure"}';
data.set(actualRecoveryKey,m05ReadbackSlot);
m05ReadbackEnv.ctx.document.getElementById('masariBackupConfirm').checked=true;
m05ReadbackEnv.ctx.__test.prepareMasariForTest(m05Legacy);
const m05ReadbackSetter=storage.setItem;
const m05ReadbackGetter=storage.getItem;
let m05PrimarySetCount=0, m05StaleReadCount=0, m05RecoveryWriteCount=0;
storage.setItem=(k,v)=>{
 if(k===syntheticKey)m05PrimarySetCount++;
 if(k===actualRecoveryKey)m05RecoveryWriteCount++;
 return m05ReadbackSetter(k,v);
};
storage.getItem=(k)=>{
 if(k===syntheticKey&&m05PrimarySetCount===1&&m05StaleReadCount++===0)return m05ReadbackPrimary;
 return m05ReadbackGetter(k);
};
try{
 m05ReadbackEnv.ctx.__test.masariConfirmMerge();
 assert(m05PrimarySetCount>=2,'read-back failure must restore prior primary bytes');
 assert(m05StaleReadCount>0,'synthetic stale read must be exercised');
 assert.strictEqual(m05RecoveryWriteCount,0,'failed primary verification must not write recovery slot');
 assert.strictEqual(data.get(syntheticKey),m05ReadbackPrimary,'original primary bytes restored');
 assert.strictEqual(data.get(actualRecoveryKey),m05ReadbackSlot,'previous recovery snapshot remains intact');
 assert.strictEqual(JSON.stringify(m05ReadbackEnv.ctx.__test.getState()),m05ReadbackState,'in-memory state unchanged');
}finally{
 storage.setItem=m05ReadbackSetter;
 storage.getItem=m05ReadbackGetter;
 if(m05ReadbackPriorSlot===undefined)data.delete(actualRecoveryKey);else data.set(actualRecoveryKey,m05ReadbackPriorSlot);
}
console.log('PASS: M05 stale primary read-back restores primary and preserves recovery slot (synthetic mock)');


// M05: when the primary write succeeds but verification fails AND rollback is
// denied, the UI must enter blocked-storage mode; the previous recovery is intact.
const m05BlockedEnv=makeEnv();
const m05BlockedBefore=JSON.stringify(m05BlockedEnv.ctx.__test.getState());
const m05BlockedPrimary=data.get(syntheticKey);
const m05BlockedOldRecovery=data.get(actualRecoveryKey);
const m05BlockedRecovery='{"fixture":"previous-recovery-survives-unrecoverable-write"}';
data.set(actualRecoveryKey,m05BlockedRecovery);
m05BlockedEnv.ctx.document.getElementById('masariBackupConfirm').checked=true;
m05BlockedEnv.ctx.__test.prepareMasariForTest(m05Legacy);
const m05BlockedSet=storage.setItem,m05BlockedGet=storage.getItem;
let m05BlockedWrites=0,m05BlockedStale=false;
storage.setItem=(k,v)=>{
 if(k===syntheticKey){
  m05BlockedWrites++;
  if(m05BlockedWrites>1)throw Error('synthetic rollback denied');
 }
 return m05BlockedSet(k,v);
};
storage.getItem=(k)=>{
 if(k===syntheticKey&&m05BlockedWrites===1&&!m05BlockedStale){
  m05BlockedStale=true;
  return m05BlockedPrimary;
 }
 return m05BlockedGet(k);
};
try{
 m05BlockedEnv.ctx.__test.masariConfirmMerge();
 assert(m05BlockedStale&&m05BlockedWrites>=2,'exercise failed verification and failed rollback');
 assert.strictEqual(data.get(actualRecoveryKey),m05BlockedRecovery,'recovery slot cannot be overwritten');
 assert.strictEqual(JSON.stringify(m05BlockedEnv.ctx.__test.getState()),m05BlockedBefore,'in-memory state remains original');
 assert.notStrictEqual(data.get(syntheticKey),m05BlockedPrimary,'fixture must expose unresolved primary mutation');
 assert.strictEqual(m05BlockedEnv.ctx.__test.save(),false,'further writes must be blocked after uncertain rollback');
}finally{
 storage.setItem=m05BlockedSet;
 storage.getItem=m05BlockedGet;
 if(m05BlockedPrimary===undefined)data.delete(syntheticKey);else data.set(syntheticKey,m05BlockedPrimary);
 if(m05BlockedOldRecovery===undefined)data.delete(actualRecoveryKey);else data.set(actualRecoveryKey,m05BlockedOldRecovery);
}
console.log('PASS: M05 failed rollback blocks subsequent writes and preserves recovery slot (synthetic mock)');

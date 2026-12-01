'use strict';
const assert=require('node:assert/strict');
const lib=require('../exercise-library.js');
assert.equal(lib.movements.length,4);
assert.equal(new Set(lib.movements.map(m=>m.id)).size,4);
for(const m of lib.movements){
 for(const k of ['id','name','english','category','muscles','equipment','level','how','mistakes','caution','source','addedOn'])assert(m[k],m.id+' missing '+k);
 assert.equal(m.review,'reference-only');
 assert.equal(m.sourceStatus,'needs-item-review');
 assert.equal(m.video,null);
 assert.equal(m.sourceVerifiedOn,null); // No unverified source may be labeled verified.
 assert.match(m.source,/^https:\/\/www\.nhs\.uk\//);
}
assert.equal(lib.search({category:'balance'}).length,1);
assert.equal(lib.search({level:'beginner'}).length,4);
assert.equal(lib.search({level:'advanced'}).length,0);
assert.equal(lib.search({level:'beginner',category:'balance'}).length,1);
assert.equal(lib.search({level:'advanced',category:'balance'}).length,0);
assert.equal(lib.search({query:'knee'}).length,1);
assert.equal(lib.search({equipment:'كرسي ثابت'}).length,3);
assert.equal(lib.get('LIB-999'),null);
const found=lib.search({query:'مد الركبة'});found[0].muscles.push('mutation');
assert.equal(lib.get('LIB-001').muscles.includes('mutation'),false);
assert.equal(Object.keys(lib).includes('activate'),false);
assert.equal(lib.search({query:'مَدّ الرُّكْبَة'}).length,1);
assert.equal(lib.search({query:'مَد الركبه'}).length,1);
assert.equal(lib.search({query:'  KNEE  '}).length,1);
assert.equal(lib.search({query:'الوقوف قدمًا أمام قدم'}).length,1);
assert.equal(lib.search({query:'مد الركبة',category:'balance'}).length,0);

// Reference records must remain read-only and never expose a session activation API.
for(const item of lib.movements){
 assert(Object.isFrozen(item));
 for(const field of ['muscles','equipment','mistakes'])assert(Object.isFrozen(item[field]));
 assert.match(item.id,/^LIB-\d{3,}$/);
 assert(item.caution.trim().length>0);
}
assert.equal(new Set(lib.movements.map(m=>m.english.trim().toLowerCase())).size,lib.movements.length);
const arabicKey=s=>s.normalize('NFKC').replace(/[\u064b-\u065f\u0670\u0640]/g,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/\s+/g,' ').trim();
assert.equal(new Set(lib.movements.map(m=>arabicKey(m.name))).size,lib.movements.length);
assert.equal(lib.search({query:'does-not-exist'}).length,0);
const edited=lib.get('LIB-001');edited.name='changed';edited.mistakes.push('fake');
assert.equal(lib.get('LIB-001').name,'مد الركبة جلوسًا');
assert.equal(lib.get('LIB-001').mistakes.includes('fake'),false);
// Synthetic duplicate Arabic identity must fail closed even with a different ID and English name.
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../exercise-library.js'),'utf8');
const duplicate=source.replace("{id:'LIB-004',name:'الوقوف", "{id:'LIB-004',name:'مَدّ الركبه جلوسا',english:'Another unique movement',originalName:'الوقوف");
assert.throws(()=>vm.runInNewContext(duplicate,{module:{exports:{}}}),/duplicate library movement/);
console.log('PASS: reference-only library, filtering, uniqueness, no automatic activation');

// Visible library controls are accessible and do not mutate exercise plans or user storage.
const html=fs.readFileSync(path.join(__dirname,'../exercise-library.html'),'utf8');
assert.match(html,/id="exerciseReset"[^>]*disabled/);
assert.match(html,/reset\.addEventListener\('click'/);
assert.match(html,/library-pill/);
assert.match(html,/reset\.disabled=/);

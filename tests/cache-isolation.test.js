'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const handlers={},deleted=[];let claimed=false;
const names=['wejdan-fit-static-exercise-library-v1','wejdan-fit-static-exercise-library-v3','wejdan-fit-static-exercise-library-v4','wejdan-fit-preview-v7-app-cache','wejdan-fit-unrelated-module-v1','other-app-cache'];
const ctx={URL,self:{location:new URL('https://example.invalid/wejdan-fit/sw.js'),addEventListener:(name,fn)=>handlers[name]=fn,clients:{claim:async()=>{claimed=true}}},caches:{keys:async()=>names,delete:async key=>{deleted.push(key);return true}}};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../sw.js'),'utf8'),ctx);
(async()=>{let task;handlers.activate({waitUntil:p=>task=p});await task;assert.deepEqual(deleted.sort(),['wejdan-fit-static-exercise-library-v1','wejdan-fit-static-exercise-library-v3']);assert.equal(claimed,true);console.log('PASS: cache activation preserves unrelated cache families')})().catch(err=>{console.error(err);process.exitCode=1});

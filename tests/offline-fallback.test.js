'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const base=new URL('https://example.invalid/wejdan-fit/'),handlers={},index={kind:'index'},library={kind:'library'},calls=[];
const cache={match:async req=>{const key=String(req.url||req);calls.push(key);if(key.includes('exercise-library.html'))return library;if(key==='./index.html')return index;return null},put:async()=>{}};
const ctx={self:{location:base,addEventListener:(name,fn)=>handlers[name]=fn},caches:{open:async()=>cache},URL,fetch:async()=>{throw Error('offline')}};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../sw.js'),'utf8'),ctx);
const request=(route,mode='navigate')=>{let response;handlers.fetch({request:{method:'GET',url:new URL(route,base).href,mode},respondWith:p=>response=p});return response};
(async()=>{
 assert.equal(await request('./'),index);
 assert.equal(await request('./index.html'),index);
 assert.equal(await request('./exercise-library.html'),library);
 await assert.rejects(request('./missing-page.html'),/offline/);
 await assert.rejects(request('./missing.css','no-cors'),/offline/);
 assert.equal(calls.filter(key=>key==='./index.html').length,2);
 console.log('PASS: offline entry fallback only; library and unknown paths do not become app index');
})().catch(err=>{console.error(err);process.exitCode=1});

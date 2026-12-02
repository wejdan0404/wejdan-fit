/* WEJDAN FIT: optional reference library; never modifies A/B plans or personal data. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root)root.FIT_EXERCISE_LIBRARY=api;
})(typeof window!=='undefined'?window:null,function(){
 'use strict';
 const sitting='https://www.nhs.uk/live-well/exercise/sitting-exercises/';
 const balance='https://www.nhs.uk/live-well/exercise/balance-exercises/';
 const records=[
 {id:'LIB-001',name:'مد الركبة جلوسًا',english:'Seated knee extension',category:'strength',muscles:['الفخذ الأمامي'],equipment:['كرسي ثابت'],level:'beginner',how:'اجلسي بثبات والقدمان على الأرض، مدي ركبة واحدة ببطء إلى مدى مريح ثم أعيدي القدم للأرض.',mistakes:['قفل الركبة بعنف','رفع الفخذ عن الكرسي'],caution:'توقفي إذا ظهر ألم حاد أو دوخة أو تنميل.',source:sitting},
 {id:'LIB-002',name:'رفع مقدمة القدم جلوسًا',english:'Seated toe raises',category:'mobility',muscles:['مقدمة الساق'],equipment:['كرسي ثابت'],level:'beginner',how:'مع بقاء الكعبين على الأرض، ارفعي أصابع القدمين ومقدمتهما بلطف ثم أنزليهما.',mistakes:['رفع الكعبين','الاندفاع بالحركة'],caution:'توقفي عند ألم جديد في الكاحل أو القدم.',source:sitting},
 {id:'LIB-003',name:'رفع الركبة جلوسًا',english:'Seated marching',category:'mobility',muscles:['مثنيات الورك'],equipment:['كرسي ثابت'],level:'beginner',how:'اجلسي مستقيمة مع سند مريح، ارفعي قدمًا قليلًا عن الأرض ثم أعيديها وبدّلي الجهة.',mistakes:['إرجاع الجذع بقوة','حبس النفس'],caution:'لا تتابعي عند دوخة أو ألم في الورك أو الظهر.',source:sitting},
 {id:'LIB-004',name:'الوقوف قدمًا أمام قدم مع سند',english:'Tandem stance with support',category:'balance',muscles:['مثبتات الكاحل والورك'],equipment:['سطح ثابت للسند'],level:'beginner',how:'قفي قرب سطح ثابت، ضعي قدمًا أمام الأخرى على خط واحد تقريبًا، واستعيني بالسند للمحافظة على توازنك.',mistakes:['الابتعاد عن السند','إغلاق العينين'],caution:'تجنبيه عند عدم الاتزان أو الدوخة دون إشراف مناسب؛ أوقفيه عند فقدان الثبات.',source:balance}
 ];
 // Fail closed if future catalog additions contain duplicate identities or incomplete safety metadata.
 const ids=new Set(), names=new Set(), arabicNames=new Set();
 const normalizeArabic=value=>String(value).normalize('NFKC').replace(/[\u064b-\u065f\u0670\u0640]/g,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/\s+/g,' ').trim();
 for(const m of records){
  const nameKey=m.english.trim().toLowerCase(), arabicKey=normalizeArabic(m.name);
  if(!/^LIB-\d{3,}$/.test(m.id)||ids.has(m.id)||names.has(nameKey)||arabicNames.has(arabicKey))throw Error('Invalid or duplicate library movement: '+m.id);
  if(!m.name||!m.english||!m.how||!m.caution||!m.muscles?.length||!m.equipment?.length||!m.mistakes?.length||!/^https:\/\/www\.nhs\.uk\//.test(m.source))throw Error('Incomplete or untrusted library movement: '+m.id);
  ids.add(m.id);names.add(nameKey);arabicNames.add(arabicKey);
 }
 const movements=Object.freeze(records.map(m=>Object.freeze({...m,review:'reference-only',sourceStatus:'needs-item-review',sourceVerifiedOn:null,addedOn:'2026-12-01',video:null,muscles:Object.freeze(m.muscles),equipment:Object.freeze(m.equipment),mistakes:Object.freeze(m.mistakes)})));
 function search({query='',category='',equipment='',level=''}={}){
  const normalize=value=>String(value??'').normalize('NFKC').toLocaleLowerCase('ar').replace(/[\u064b-\u065f\u0670\u0640]/g,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/\s+/g,' ').trim();
  const q=normalize(query);
  return movements.filter(m=>(!category||m.category===category)&&(!equipment||m.equipment.includes(equipment))&&(!level||m.level===level)&&(!q||normalize([m.name,m.english,...m.muscles].join(' ')).includes(q))).map(m=>({...m,muscles:[...m.muscles],equipment:[...m.equipment],mistakes:[...m.mistakes]}));
 }
 function get(id){return search().find(m=>m.id===id)||null;}
 return Object.freeze({movements,search,get});
});

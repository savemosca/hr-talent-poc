'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
// Scripts load in the order of index.html; they share one global scope, as in the browser.
const scriptFiles = [...fs.readFileSync('index.html','utf8').matchAll(/<script src="([^"]+)"><\/script>/g)].map(match => match[1]);
const appSource = scriptFiles.map(file => fs.readFileSync(file,'utf8')).join('\n');
const elements = {};
const labels = [{nodeValue:'SOFT SKILL PIÙ ALTE'}, {nodeValue:'SOFT SKILL →'}];
const document = {
  body: {}, documentElement: {dataset:{}},
  createTreeWalker() { let index = -1; return {nextNode() { return ++index < labels.length; }, get currentNode() { return labels[index]; }}; },
  querySelectorAll() { return []; },
  getElementById(id) { return elements[id] ??= {innerHTML:'', textContent:'', value:'', hidden:false, disabled:false, classList:{toggle(){}}, setAttribute(name,value) { this[name]=value; }, toggleAttribute(name,enabled) { this[name]=enabled; }, querySelectorAll() {return [];}, focus() {}, click() {}}; },
  createElement() {return {click() {}};}
};
const context = {document, navigator:{languages:['it-IT']}, NodeFilter:{SHOW_TEXT:4}, Blob, URL, TextDecoder, setTimeout};
vm.createContext(context);
for(const file of scriptFiles) vm.runInContext(fs.readFileSync(file,'utf8'),context,{filename:file});
vm.runInContext(`
  const parsed=loadData(parseCSV(csvEncode(sampleRows())));
  if(parsed.length!==50 || new Set(parsed.map(p=>p.id)).size!==50) throw Error('Expected 50 unique profiles');
  if(new Set(parsed.map(p=>p.department)).size!==5) throw Error('Expected five departments');
  const quadrants=new Set();
  for(const department of new Set(parsed.map(p=>p.department))){
    const group=parsed.filter(p=>p.department===department);
    if(group.length!==10||new Set(group.map(p=>p.role)).size!==1) throw Error('Expected 10 people per role');
    const definitions=group.map(p=>p.skills.filter(s=>s.type==='hard').map(s=>s.skill+':'+s.weight).join('|'));
    if(new Set(definitions).size!==1) throw Error('Hard skills or weights differ within a role');
    for(const person of group){const soft=average(person.skills.filter(s=>s.type==='soft'));const hard=average(person.skills.filter(s=>s.type==='hard'));quadrants.add((soft>=THRESHOLD?'high':'low')+'-'+(hard>=THRESHOLD?'high':'low'));}
  }
  if(quadrants.size!==4) throw Error('Sample must span all four quadrants');
  const legacy=loadData([requiredHeaders,...sampleRows().map(row=>row.slice(0,requiredHeaders.length))]);
  if(legacy.length!==50||legacy[0].skills[0].target!=='') throw Error('Legacy CSV should not invent target levels');
  const badTarget=sampleRows();badTarget[0][18]=5;let targetRejected=false;try{loadData([headers,...badTarget])}catch{targetRejected=true}if(!targetRejected)throw Error('Invalid target accepted');
  const badHistory=sampleRows();badHistory[0][22]='2024-01-01:3|2023-01-01:2';let historyRejected=false;try{loadData([headers,...badHistory])}catch{historyRejected=true}if(!historyRejected)throw Error('Unordered history accepted');
  if(Math.abs(average([{current:3,weight:1},{current:5,weight:3}])-4.5)>1e-10) throw Error('Incorrect weighted average');
  const invalid=sampleRows(); invalid[0][11]=4.1; let rejected=false;
  try { loadData([headers,...invalid]); } catch { rejected=true; }
  if(!rejected) throw Error('Invalid score was accepted');
`,context);
assert.equal(elements.name.textContent,'Marco Bianchi');
assert.ok(elements.radar.innerHTML.includes('radar-series--initial'));
assert.ok(elements.radar.innerHTML.includes('radar-series--current'));
// Change since the first assessment, with an explicit sign.
assert.equal(vm.runInContext(`formatChange(2,2.5)+formatChange(2.5,2)+formatChange(2,2)+formatChange(null,2)`,context),'+0,5−0,5±0,0');
assert.match(elements['ov-soft-change'].textContent,/^\+0,\d\d dalla prima valutazione$/);
elements['nav-profile'].onclick();elements['tab-skills'].onclick();
assert.equal(elements['gap-card'].hidden,true);
assert.ok(elements['history-content'].innerHTML.includes('2023-01-15'));
// Target levels and full history still work with the detailed format.
vm.runInContext(`renderAdvanced(loadData([headers,...sampleRows()])[0])`,context);
assert.equal(elements['gap-card'].hidden,false);
assert.ok(elements['gap-content'].innerHTML.includes('Divario'));
assert.ok(elements['history-content'].innerHTML.includes('2024-07-15'));
assert.equal(elements['panel-skills'].hidden,false);
assert.equal(elements['panel-development'].hidden,true);
elements['tab-development'].onclick();
assert.ok(elements['plan-content'].innerHTML.includes('Priorità'));
assert.ok(elements['aspiration-content'].innerHTML.includes('coordinamento'));
assert.equal(elements.theme['aria-pressed'],'false');
elements.theme.onclick();
assert.equal(elements.theme['aria-pressed'],'true');
assert.equal(document.documentElement.dataset.theme,'dark');
assert.equal(elements['flag-it'].hidden,false);
assert.equal(elements['flag-en'].hidden,true);
elements.theme.onclick();
elements.search.oninput({target:{value:'amina'}});
assert.equal(elements.name.textContent,'Marco Bianchi');
assert.ok(elements['people-list'].innerHTML.includes('Amina Benali'));
assert.ok(!elements['people-list'].innerHTML.includes('Marco Bianchi'));
elements['people-list'].onclick({target:{closest:()=>({dataset:{person:'P006'}})}});
assert.equal(elements.name.textContent,'Amina Benali');
elements['tab-skills'].onclick();
assert.ok(elements['skill-list'].innerHTML.includes('bar-fill--animate'));
assert.equal(elements['result-count'].textContent,'1 di 50 persone');
assert.equal(elements['view-profile'].hidden,false);
assert.equal(elements['panel-skills'].hidden,false);
assert.equal(elements['tab-skills']['aria-selected'],'true');
let prevented=false;elements['tab-skills'].onkeydown({key:'ArrowRight',preventDefault(){prevented=true}});
assert.equal(prevented,true);assert.equal(elements['panel-development'].hidden,false);
elements['nav-team'].onclick();assert.equal(elements['view-team'].hidden,false);
elements['team-department'].onchange({target:{value:'Manutenzione'}});
assert.equal(elements['team-count'].textContent,'10 persone');
assert.ok(elements['team-list'].innerHTML.includes('Anna Müller'));
assert.ok(!elements['team-list'].innerHTML.includes('Amina Benali'));
assert.equal(elements.dept.textContent,'Manutenzione');
elements['team-department'].onchange({target:{value:''}});
elements['team-role'].onchange({target:{value:'Saldatore industriale'}});
assert.equal(elements['team-count'].textContent,'10 persone');
assert.ok(elements['team-list'].innerHTML.includes('Aisha Khan'));
assert.ok(!elements['team-list'].innerHTML.includes('Amina Benali'));
assert.equal(elements.role.textContent,'Saldatore industriale');
elements['nav-data'].onclick();assert.equal(elements['view-data'].hidden,false);
elements['nav-people'].onclick();
elements.search.oninput({target:{value:'not-a-person'}});
assert.equal(elements.empty.hidden,false);
assert.equal(elements.directory.hidden,true);
elements['clear-filters'].onclick();
assert.equal(elements.empty.hidden,true);
elements.language.onchange({target:{value:'en'}});
assert.equal(elements['flag-it'].hidden,true);
assert.equal(elements['flag-en'].hidden,false);
assert.equal(labels[0].nodeValue,'HIGHEST SOFT SKILLS');
assert.equal(labels[1].nodeValue,'SOFT SKILLS →');
assert.equal(elements.role.textContent,'Industrial welder');
assert.ok(!elements.radar.innerHTML.includes('NaN'));
assert.ok(elements.radar.innerHTML.includes('dominant-baseline="middle"'));
assert.ok(elements['hard-list'].innerHTML.includes('Weight'));

// Spreadsheet programs run cells that start with =, +, - or @ as formulas: text must be neutralised, numbers left alone.
assert.equal(vm.runInContext(`csvCell('=HYPERLINK("x")')`,context),`"'=HYPERLINK(""x"")"`);
assert.equal(vm.runInContext(`csvCell('+1')`,context),`"'+1"`);
assert.equal(vm.runInContext(`csvCell(-1)`,context),'"-1"');
assert.equal(vm.runInContext(`csvCell('Rossi')`,context),'"Rossi"');
// The protective quote disappears on import, and words such as "constructor" are ordinary text.
assert.equal(vm.runInContext(`(()=>{const r=sampleEmployeeRows();r[0][6]='- Assembly';r[0][0]="'Ndrea";const p=loadData(parseCSV(csvEncode(r,employeeHeaders)))[0];return p.job_description+'|'+p.name})()`,context),"- Assembly|'Ndrea");
assert.equal(vm.runInContext(`language='en';t('constructor')`,context),'constructor');
// The matrix table names the same areas as the chart, using the 2.5 threshold on both axes.
vm.runInContext('language="it"',context);
assert.equal(vm.runInContext(`matrixArea(2.5,2.5)`,context),'Area da approfondire');
assert.equal(vm.runInContext(`matrixArea(2.4,4)`,context),'Da sviluppare');
assert.equal(vm.runInContext(`matrixArea(4,2.4)`,context),'Soft solide');
assert.equal(vm.runInContext(`matrixArea(2,2)`,context),'Base da costruire');
vm.runInContext('language="en"',context);
assert.equal(vm.runInContext(`matrixArea(2,2)`,context),'Build the foundation');
// Agreed framework: ten soft and ten hard skills, weights adding up to 100%, axes crossing at the centre.
vm.runInContext(`
  if(THRESHOLD!==2.5||scorePercent(THRESHOLD)!==50||scorePercent(1)!==0||scorePercent(4)!==100) throw Error('Matrix is not symmetric');
  for(const type of ['soft','hard']) if(framework[type].length!==10||framework[type].reduce((a,s)=>a+s.weight,0)!==100) throw Error('Invalid framework: '+type);
  if(framework.soft.map(s=>s.weight).join()!=='15,10,10,10,10,10,15,5,10,5') throw Error('Unexpected soft weights');
  if(framework.soft.some(s=>!s.description||s.metrics.length!==3)) throw Error('Every soft skill needs a description and three metrics');
`,context);
// Soft skills are on the vertical axis and hard skills on the horizontal one.
{
  const {soft,hard,id}=vm.runInContext(`(()=>{const p=dataset.find(p=>p.id===current);const avg=type=>average(p.skills.filter(s=>s.type===type));return {soft:avg('soft'),hard:avg('hard'),id:p.id}})()`,context);
  const point=elements.points.innerHTML.split('<button').find(x=>x.includes('data-id="'+id+'"'));
  assert.ok(Math.abs(parseFloat(point.match(/left:([\d.]+)%/)[1])-(hard-1)/3*100)<1e-6);
  assert.ok(Math.abs(parseFloat(point.match(/bottom:([\d.]+)%/)[1])-(soft-1)/3*100)<1e-6);
}
// Employee format: one row per person, weights taken from the framework.
{
  const run=code=>vm.runInContext(code,context);
  run(`var employees=()=>[employeeHeaders,...sampleEmployeeRows()].map(r=>r.map(String));
    var without=(rows,title)=>{const i=rows[0].indexOf(title);return rows.map(r=>r.filter((_,n)=>n!==i))};`);
  assert.equal(run(`employeeHeaders.slice(0,7).join('|')`),'Nome|Età|Ruolo|Livello|Centro di costo|Reparto|Job description');
  assert.equal(run(`employees().length`),51);
  assert.equal(run(`(()=>{const a=loadData(parseCSV(csvEncode(sampleEmployeeRows(),employeeHeaders))),b=loadData([headers,...sampleRows()]);
    const key=list=>JSON.stringify(list.map(p=>[p.id,p.name,p.age,p.level,p.cost_center,p.skills.map(s=>[s.type,s.skill,s.initial,s.current,s.weight])]));
    return key(a)===key(b)})()`),true);
  // Only the agreed 47 columns are needed: without Matricola the name identifies the person.
  assert.equal(run(`loadData(employees().map(r=>r.slice(0,47)))[0].id`),'Marco Bianchi');
  assert.equal(run(`loadData(employees().map((r,i)=>i?r:r.map(h=>h.toUpperCase())))[0].name`),'Marco Bianchi');
  assert.throws(()=>run(`loadData(without(employees(),'Centro di costo'))`),/Missing required column: Centro di costo/);
  assert.throws(()=>run(`loadData(without(employees(),'Hard attuale - ERP/MES systems operation'))`),/Missing required column: Hard attuale - ERP/);
  assert.throws(()=>run(`{const r=employees();r[3][7]='5';loadData(r)}`),/Row 4: Soft iniziale - Leadership & People Management must be between 1 and 4/);
  // Blank scores mean "not assessed yet": no average, rather than a partial or zero one.
  assert.equal(run(`{const r=employees();r[3][17]='';const p=loadData(r)[2];averageOf(p,'soft')===null&&averageOf(p,'hard')>1&&!isAssessed(p)}`),true);
  assert.equal(run(`formatScore(null)`),'—');
  assert.throws(()=>run(`{const r=employees();r[3][1]='abc';loadData(r)}`),/Row 4: age/);
  assert.throws(()=>run(`{const r=employees().map(x=>x.slice(0,47));r[2][0]=r[1][0];loadData(r)}`),/Row 3: duplicate name/);
  assert.throws(()=>run(`{const r=employees();r[2][47]=r[1][47];loadData(r)}`),/Row 3: duplicate ID/);
}
// Assessments older than twelve months are flagged.
assert.equal(vm.runInContext(`isStale('2000-01-01')`,context),true);
assert.equal(vm.runInContext(`isStale(new Date().toISOString().slice(0,10))`,context),false);
// Every visible static string needs an English translation, except brand names and text set from code.
{
  const html = fs.readFileSync('index.html','utf8').replace(/<script[\s\S]*?<\/script>/g,'').replace(/<svg[\s\S]*?<\/svg>/g,'');
  const texts = [...new Set([...html.matchAll(/>([^<>]+)</g)].map(m => m[1].replace(/&nbsp;/g,' ').trim()).filter(x => /\p{L}{2}/u.test(x)))];
  const allowed = new Set(['TalentFlow | POC HR','TalentFlow','PEOPLE DEVELOPMENT PLATFORM','Tema scuro','LINGUA / LANGUAGE','Italiano','English','SOFT / HARD','TALENTFLOW','Stai visualizzando dati dimostrativi interamente fittizi. Importa un CSV per esplorare i tuoi dati in locale.']);
  const keys = Object.keys(vm.runInContext('translations',context)).sort((a,b) => b.length - a.length);
  const missing = texts.filter(text => !allowed.has(text) && /\p{L}{2}/u.test(keys.reduce((rest,key) => rest.split(key).join(''), text)));
  assert.deepEqual(missing, [], 'Static strings without an English translation: ' + missing.join(' | '));
}
console.log('PASS: import validation, scoring, search, empty state, language and skill detail');

function storage() {const values=new Map();return {getItem:k=>values.has(k)?values.get(k):null,setItem:(k,v)=>values.set(k,String(v)),removeItem:k=>values.delete(k)};}
function boot(localStorage,sessionStorage,languages){
 const nodes={};const document={body:{},documentElement:{dataset:{}},createTreeWalker(){return{nextNode(){return false}}},querySelectorAll(){return[]},getElementById(id){return nodes[id]??={innerHTML:'',textContent:'',value:'',hidden:false,disabled:false,classList:{toggle(){}},setAttribute(){},toggleAttribute(name,enabled){this[name]=enabled},querySelectorAll(){return[]},focus(){},click(){}}},createElement(){return{click(){}}}};
 const context={document,navigator:{languages},localStorage,sessionStorage,NodeFilter:{SHOW_TEXT:4},Blob,URL,TextDecoder,setTimeout};vm.createContext(context);for(const file of scriptFiles) vm.runInContext(fs.readFileSync(file,'utf8'),context,{filename:file});return {nodes,context,document};
}
(async()=>{
 const local=storage(),session=storage();
 let page=boot(local,session,['it-IT']);assert.equal(page.document.documentElement.lang,'it');
 page.nodes.language.onchange({target:{value:'en'}});page.nodes['nav-profile'].onclick();page.nodes['tab-skills'].onclick();assert.equal(page.nodes['panel-skills'].hidden,false);
 page.nodes.search.value='Amina';page.nodes.search.oninput({target:page.nodes.search});page.nodes['people-list'].onclick({target:{closest:()=>({dataset:{person:'P006'}})}});assert.equal(page.nodes.name.textContent,'Amina Benali');
 page=boot(local,session,['it-IT']);assert.equal(page.document.documentElement.lang,'en');assert.equal(page.nodes['view-profile'].hidden,false);assert.equal(page.nodes.search.value,'Amina');assert.equal(page.nodes.name.textContent,'Amina Benali');
 const csv=vm.runInContext('csvEncode(sampleEmployeeRows(),employeeHeaders)',page.context);
 await page.nodes.file.onchange({target:{files:[{name:'demo.csv',arrayBuffer:async()=>new TextEncoder().encode(csv)}],value:'demo.csv'}});
 page.nodes.search.value='Amina';page.nodes.search.oninput({target:page.nodes.search});page.nodes['people-list'].onclick({target:{closest:()=>({dataset:{person:'P006'}})}});
 page=boot(local,session,['it-IT']);assert.equal(page.nodes.name.textContent,'Amina Benali');assert.ok(page.nodes.notice.textContent.includes('demo.csv'));assert.ok(page.nodes.notice.textContent.includes('session'));
 const teamLocal=storage(),teamSession=storage();let teamPage=boot(teamLocal,teamSession,['it-IT']);teamPage.nodes['nav-team'].onclick();teamPage.nodes['team-role'].onchange({target:{value:'Saldatore industriale'}});assert.equal(teamPage.nodes['team-count'].textContent,'10 persone');teamPage=boot(teamLocal,teamSession,['it-IT']);assert.equal(teamPage.nodes['view-team'].hidden,false);assert.equal(teamPage.nodes['team-count'].textContent,'10 persone');assert.ok(teamPage.nodes['team-role'].innerHTML.includes('Saldatore industriale'));
 // A realistic HR export: Windows-1252, separate surname, Italian dates and decimals, unrelated columns, a new employee.
 {
  const exportSession=storage();let hr=boot(storage(),exportSession,['it-IT']);
  const rows=JSON.parse(vm.runInContext('JSON.stringify([employeeHeaders,...sampleEmployeeRows().slice(0,3)])',hr.context));
  const date=rows[0].indexOf('Data valutazione attuale');
  const lines=rows.map((row,i)=>{
   const r=row.map((v,c)=>i&&c>=7&&c<47?(i===2?'':String(v).replace('.',',')):v);
   if(i){r[date]=i===2?'':'15/01/2026';r[0]=['','Nicolò','Giulia','Luca'][i];}
   return [...r,...(i?['Rossi','RSSMRA80A01H501U','x','y']:['Cognome','Codice fiscale','Note','Note'])].join(';');
  });
  const bytes=Buffer.from(lines.join('\r\n'),'latin1');
  await hr.nodes.file.onchange({target:{files:[{name:'export.csv',arrayBuffer:async()=>bytes}]}});
  assert.equal(hr.nodes.error.hidden,true,hr.nodes.error.textContent);
  assert.equal(hr.nodes.name.textContent,'Nicolò Rossi');
  assert.equal(vm.runInContext('dataset[0].skills[0].current_date',hr.context),'2026-01-15');
  assert.ok(!exportSession.getItem('talentflow-import').includes('RSSMRA80A01H501U'));
  hr=boot(storage(),exportSession,['it-IT']);assert.equal(hr.nodes.name.textContent,'Nicolò Rossi');
  hr.nodes['people-list'].onclick({target:{closest:()=>({dataset:{person:'P002'}})}});
  for(const tab of ['overview','skills','development']) hr.nodes['tab-'+tab].onclick();
  assert.equal(hr.nodes.potential.textContent,'Valutazione incompleta');assert.equal(hr.nodes['soft-score'].textContent,'—');
  assert.ok(hr.nodes.advice.innerHTML.includes('dopo la prima valutazione'));assert.equal(hr.nodes['plan-card'].hidden,true);
  assert.ok(hr.nodes.notice.textContent.includes('3 persone, 1 con valutazione incompleta'));
  hr.nodes['nav-team'].onclick();hr.nodes['team-role'].onchange({target:{value:''}});
  assert.equal((hr.nodes.points.innerHTML.match(/<button/g)||[]).length,2);assert.equal(hr.nodes['matrix-missing'].hidden,false);
  for(const node of Object.values(hr.nodes)) assert.ok(!/NaN|null|undefined/.test(node.innerHTML+node.textContent));
  // Age is hidden together with photos.
  hr.nodes.photos.onchange({target:{checked:true}});assert.match(hr.nodes.seniority.textContent,/anni/);
  hr.nodes.photos.onchange({target:{checked:false}});assert.equal(hr.nodes.seniority.textContent,'');
 }
 const english=boot(storage(),storage(),['en-US']);assert.equal(english.document.documentElement.lang,'en');
 const italian=boot(storage(),storage(),['it-IT']);assert.equal(italian.document.documentElement.lang,'it');
 console.log('PASS: browser language, saved language, refresh state and imported data');
})().catch(error=>{console.error(error);process.exitCode=1});

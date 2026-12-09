'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
const {readFileSync}=require('node:fs');
const source=readFileSync(require('node:path').join(__dirname,'script.js'),'utf8');
function mockDocument(){
 const nodes=new Map();
 function node(tag='div'){return {tagName:tag.toUpperCase(),value:'',textContent:'',hidden:false,children:[],listeners:{},
  addEventListener(name,fn){(this.listeners[name]??=[]).push(fn)},
  emit(name,event={}){for(const fn of this.listeners[name]??[])fn(event)},
  append(...items){this.children.push(...items)},replaceChildren(){this.children=[]},
  setAttribute(){},focus(){},reset(){},requestSubmit(){this.emit('submit',{preventDefault(){}})}
 };}
 function get(id){if(!nodes.has(id))nodes.set(id,node());return nodes.get(id)}
 return {get,doc:{getElementById:get,createElement:node,createTextNode:s=>s}};
}

function setup(){const ctx=mockDocument();const api=Function('document',source+'\nreturn {relatedOriginRows,normalizeEvidenceUrl,rows,validateBackup};')(ctx.doc);return {...ctx,...api}}
const link=s=>'https://example.invalid/'+s;
test('a source URL and matching origin point to the same evidence group',()=>{
 const {relatedOriginRows}=setup();
 assert.deepEqual([...relatedOriginRows([{url:link('a'),origin:''},{url:link('b'),origin:link('a')},{url:link('c'),origin:''}])],[0,1]);
});
test('linked source chains flag connected rows, not standalone notes',()=>{
 const {relatedOriginRows}=setup();
 assert.deepEqual([...relatedOriginRows([{url:link('a#part'),origin:''},{url:link('b'),origin:link('a')},{url:link('c'),origin:link('b')},{url:link('d'),origin:''}])],[0,1,2]);
});
test('sample is explicitly fictional and has no live source targets',()=>{
 const app=setup();app.get('example').onclick();
 assert.match(app.get('claim').value,/Fictional example/);
 assert.equal(app.rows.length,2);
 assert.ok(app.rows.every(r=>new URL(r.url).hostname==='example.invalid'));
 assert.match(app.get('sample-feedback').textContent,/placeholders/);
});
test('sample does not replace any current claim or evidence draft',()=>{
 const app=setup();app.get('note').value='Draft note';app.get('example').onclick();
 assert.equal(app.rows.length,0);assert.equal(app.get('note').value,'Draft note');
 assert.match(app.get('sample-feedback').textContent,/draft work/);
});
test('backup validation and URL controls stay enforced',()=>{
 const api=setup();assert.equal(api.normalizeEvidenceUrl('ftp://example.invalid/document'),'');
 assert.throws(()=>api.validateBackup({format:'truthguard-review-v1',claim:'test',entries:[{title:'test',url:link('a'),stance:'context',note:'text',date:'2025-02-29',type:'primary',origin:''}]}),/invalid/);
});

test('manual checklist never infers a verdict and preserves next action after evidence changes',()=>{
 const {doc,get}=mockDocument();
 const api=Function('document',source+'\nreturn {readReview,report,rows};')(doc);
 get('example').onclick();assert.equal(api.readReview().publisher,false);
 get('review-publisher').checked=true;get('review-publisher').emit('change');
 get('review-next').value='Find a second fictional observation';get('review-next').emit('input');
 assert.match(get('review-status').textContent,/1 of 3 reminders marked done/);
 assert.match(api.report(get('claim').value,api.rows,api.readReview()),/user-reported; no verdict/);
 get('claim').emit('input');assert.equal(api.readReview().publisher,false);
 assert.equal(api.readReview().next,'Find a second fictional observation');
});
test('legacy backups receive empty review; new review state validates and restores',()=>{
 const {doc,get}=mockDocument();
 const api=Function('document',source+'\nreturn {validateBackup,readReview,restoreReview};')(doc);
 const base={format:'truthguard-review-v1',claim:'A fictional claim',entries:[]};
 assert.deepEqual(api.validateBackup(base).review,{publisher:false,evidence:false,independent:false,next:''});
 const r={publisher:true,evidence:false,independent:true,next:'Synthetic note'};
 api.restoreReview(api.validateBackup({...base,review:r}).review);
 assert.deepEqual(api.readReview(),r);
 assert.throws(()=>api.validateBackup({...base,review:{...r,next:'x'.repeat(301)}}),/invalid manual review notes/);
 get('example').onclick();assert.match(get('sample-feedback').textContent,/draft work/);
});
test('review input while a backup is loading prevents older state replacing the draft',async()=>{
 const {doc,get}=mockDocument();
 Function('document',source)(doc);
 let read;
 get('backup-file').files=[{size:100,text:()=>new Promise(resolve=>{read=resolve})}];
 get('claim').value='Keep this synthetic claim';
 const pending=get('restore').onclick();
 get('review-next').value='New local work';get('review-next').emit('input');
 read(JSON.stringify({format:'truthguard-review-v1',claim:'Old synthetic claim',entries:[]}));
 await pending;assert.equal(get('claim').value,'Keep this synthetic claim');assert.match(get('status').textContent,/Draft changed/);
});

test('evidence text, source type and stance can intersect without changing totals',()=>{
 const {doc,get}=mockDocument();
 Function('document',source)(doc);get('example').onclick();
 get('evidence-query').value=' facilities log ';get('evidence-query').emit('input');
 get('view-type').value='primary';get('view-type').emit('change');
 assert.match(get('filtered').textContent,/Showing 1 of 2/);
 assert.match(get('stats').textContent,/1 support · 0 contradict · 1 add context/);
 get('view-type').value='secondary';get('view-type').emit('change');
 assert.match(get('filtered').textContent,/Showing 0 of 2/);
});
test('note comparison and origin group index give review clues without a verdict',()=>{
 const {doc,get}=mockDocument();Function('document',source)(doc);get('example').onclick();
 assert.match(get('origin-groups').children[0].textContent,/Fictional facilities log ↔ Fictional bulletin summary/);
 get('compare-first').value='0';get('compare-second').value='1';get('compare-first').emit('change');
 assert.equal(get('compare-notes').children.length,2);assert.match(get('compare-status').textContent,/share a recorded source group/);
 get('compare-second').value='0';get('compare-second').emit('change');
 assert.equal(get('compare-notes').children.length,0);
});
test('visible index is filtered and omits titles by default, full links and private observations always',()=>{
 const {doc,get}=mockDocument();Function('document',source)(doc);get('example').onclick();
 get('view-stance').value='supports';get('view-stance').onchange();
 const preview=get('index-preview').textContent;
 assert.match(preview,/Source 1: Supports claim/);assert.doesNotMatch(preview,/Source 2|Fictional facilities log|https:|staff member/);
 get('index-titles').checked=true;get('index-titles').emit('change');
 assert.match(get('index-preview').textContent,/Fictional facilities log/);assert.doesNotMatch(get('index-preview').textContent,/Fictional bulletin/);
});
test('undo restores the latest deleted note in order and does not allow duplicate undo',()=>{
 const {doc,get}=mockDocument();const api=Function('document',source+'\nreturn {rows};')(doc);get('example').onclick();
 const card=get('entries').children[0],buttons=card.children.at(-1);buttons.children[1].onclick();
 assert.equal(api.rows.length,1);assert.equal(get('undo-remove').disabled,false);
 get('undo-remove').onclick();assert.deepEqual(api.rows.map(row=>row.title),['Fictional facilities log','Fictional bulletin summary']);
 get('undo-remove').onclick();assert.equal(api.rows.length,2);assert.equal(get('undo-remove').disabled,true);
});
test('claim edits invalidate a prior removal and do not revive old notes',()=>{
 const {doc,get}=mockDocument();const api=Function('document',source+'\nreturn {rows};')(doc);get('example').onclick();
 get('entries').children[0].children.at(-1).children[1].onclick();get('claim').emit('input');
 get('undo-remove').onclick();assert.equal(api.rows.length,1);assert.equal(get('undo-remove').disabled,true);
});

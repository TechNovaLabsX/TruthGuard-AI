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

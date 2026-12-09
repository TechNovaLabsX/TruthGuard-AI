
function safeUrl(value){try{const u=new URL(value.trim());return ['https:','http:'].includes(u.protocol)&&!u.username&&!u.password?u:null}catch{return null}}
function summarize(entries){const counts={supports:0,contradicts:0,context:0};const hosts=new Set();for(const row of entries){if(Object.hasOwn(counts,row.stance)){counts[row.stance]++;const u=safeUrl(row.url);if(u)hosts.add(u.hostname.toLowerCase().replace(/^www\./,''))}}return {counts,domains:hosts.size}}
function report(claim,entries,review){const output=['TruthGuard · Evidence review',reportField('Claim',claim),'Manual notes only. Sources and conclusions are not automatically verified.',''];for(const [i,row] of entries.entries()){output.push((i+1)+'. Evidence entry',reportField('Title',row.title),reportField('Direction',labels[row.stance]),reportField('URL',row.url));for(const [label,value] of [['Publication date',row.date],['Source type',sourceTypes[row.type]],['Origin',row.origin],['Note',row.note]])if(value)output.push(reportField(label,value));output.push('')}if(review){output.push('Manual review checklist (user-reported; no verdict)');for(const [key,label] of Object.entries(reviewLabels)){output.push(label+': '+(review[key]?'Checked':'Not checked'));}if(review.next)output.push(reportField('Next check',review.next));}return output.join('\n')}const $=id=>document.getElementById(id);const rows=[];const labels={supports:'Supports claim',contradicts:'Contradicts claim',context:'Adds context'};

const sourceTypes={unclassified:'Unclassified',primary:'Primary',secondary:'Secondary',repost:'Repost'};
function normalizeEvidenceUrl(value){if(typeof value!=='string'||value.length>1000)return '';const url=safeUrl(value);return url&&url.href.length<=1000?url.href:''}
function reportField(label,value){return label+': '+String(value).replace(/\r\n?/g,'\n').split('\n').join('\n    ')}
function urlKey(value){const u=safeUrl(value);if(!u)return '';u.hash='';return u.href}
function validDate(s){if(s==='')return true;if(!/^\d{4}-\d{2}-\d{2}$/.test(s)||s.startsWith('0000'))return false;const date=new Date(s+'T00:00:00Z');return !Number.isNaN(date.getTime())&&date.toISOString().slice(0,10)===s}
const reviewLabels={publisher:'Original publisher checked',evidence:'Original evidence read',independent:'Independent source sought'};
const reviewIds={publisher:'review-publisher',evidence:'review-evidence',independent:'review-independent'};
function cleanReview(value){
 if(value===undefined)return {publisher:false,evidence:false,independent:false,next:''};
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(reviewLabels).some(k=>typeof value[k]!=='boolean')||typeof value.next!=='string'||value.next.length>300)throw Error('Backup contains invalid manual review notes.');
 return {publisher:value.publisher,evidence:value.evidence,independent:value.independent,next:value.next};
}
function readReview(){
 const obj={next:$('review-next').value.trim().slice(0,300)};
 for(const [key,id] of Object.entries(reviewIds))obj[key]=Boolean($(id).checked);
 return obj;
}
function restoreReview(rv){
 for(const [key,id] of Object.entries(reviewIds))$(id).checked=rv[key];
 $('review-next').value=rv.next;
 showReviewStatus();
}
function showReviewStatus(message){
 const v=readReview();
 const count=Object.keys(reviewLabels).filter(key=>v[key]).length;
 $('review-status').textContent=message||count+' of 3 reminders marked done. No truth verdict is calculated.';
}
function clearReviewChecks(){
 const had=Object.values(reviewIds).some(id=>$(id).checked);
 for(const id of Object.values(reviewIds))$(id).checked=false;
 showReviewStatus(had?'Claim or evidence changed. Recheck the reminders before relying on this review.':'');
}

function validateBackup(data){if(!data||data.format!=='truthguard-review-v1'||typeof data.claim!=='string'||data.claim.length>1500||!Array.isArray(data.entries)||data.entries.length>100)throw Error('Invalid backup structure.');
const entries=data.entries.map(r=>{if(!r||typeof r.title!=='string'||!r.title.trim()||r.title.length>160||!normalizeEvidenceUrl(r.url)||!Object.hasOwn(labels,r.stance)||typeof r.note!=='string'||!r.note.trim()||r.note.length>1500||typeof r.date!=='string'||!validDate(r.date)||!Object.hasOwn(sourceTypes,r.type)||typeof r.origin!=='string'||(r.origin&&!normalizeEvidenceUrl(r.origin)))throw Error('Backup contains an invalid evidence entry.');
return {title:r.title.trim(),url:normalizeEvidenceUrl(r.url),stance:r.stance,note:r.note.trim(),date:r.date,type:r.type,origin:normalizeEvidenceUrl(r.origin)}});
return {claim:data.claim,entries,review:cleanReview(data.review)}}
function displayOrder(entries,stance,order){const visible=entries.map((entry,index)=>({entry,index})).filter(x=>!stance||x.entry.stance===stance);if(order!=='added')visible.sort((a,b)=>{const x=a.entry.date,y=b.entry.date;if(!x&&!y)return a.index-b.index;if(!x)return 1;if(!y)return -1;return (order==='newest'?-1:1)*x.localeCompare(y)||a.index-b.index});return visible}
function relatedOriginGroups(entries){
 const parent=entries.map((_,i)=>i);
 function root(i){while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i]}return i}
 const owners=new Map();
 for(const [i,r] of entries.entries())for(const key of new Set([urlKey(r.url),urlKey(r.origin)])){
  if(!key)continue;
  if(owners.has(key))parent[root(i)]=root(owners.get(key));
  else owners.set(key,i);
 }
 const components=new Map();for(let i=0;i<entries.length;i++){const group=root(i);if(!components.has(group))components.set(group,[]);components.get(group).push(i);}
 return [...components.values()].filter(group=>group.length>1);
}
function relatedOriginRows(entries){return new Set(relatedOriginGroups(entries).flat())}
function downloadFile(body,type,name){const href=URL.createObjectURL(new Blob([body],{type}));const a=document.createElement('a');a.href=href;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(href),1000)}

let editIndex=-1, revision=0, restoreAttempt=0;
function resetEditor(){editIndex=-1;$('evidence').reset();$('save-entry').textContent='Add evidence';$('cancel-edit').hidden=true;$('form-feedback').textContent=''}
function editEntry(i){const r=rows[i];editIndex=i;for(const [id,value] of [['title',r.title],['url',r.url],['stance',r.stance],['note',r.note],['published',r.date],['source-type',r.type],['origin',r.origin]])$(id).value=value;$('save-entry').textContent='Save changes';$('cancel-edit').hidden=false;$('form-feedback').textContent='Editing '+r.title;$('title').focus()}
function render(){const {counts,domains}=summarize(rows);$('stats').textContent=rows.length?counts.supports+' support · '+counts.contradicts+' contradict · '+counts.context+' add context · '+domains+' distinct normalized source hostname(s)':'No evidence notes added yet.';
const visible=visibleResearchNotes();$('filtered').textContent='Showing '+visible.length+' of '+rows.length+' notes.';const list=$('entries');list.replaceChildren();const related=relatedOriginRows(rows);
for(const {entry:r,index:i} of visible){const card=document.createElement('article');card.className='record';const h=document.createElement('h3');h.textContent=r.title;const tag=document.createElement('p');tag.className='quiet';tag.textContent=[labels[r.stance],sourceTypes[r.type],r.date].filter(Boolean).join(' · ');
const link=document.createElement('a');link.href=r.url;link.target='_blank';link.rel='noopener noreferrer';link.referrerPolicy='no-referrer';link.textContent=safeUrl(r.url).hostname;
const p=document.createElement('p');p.textContent=r.note;card.append(h,tag,link,p);if(r.origin){const origin=document.createElement('p');origin.className='quiet';origin.textContent='Recorded origin: '+r.origin;card.append(origin)}
if(related.has(i)){const flag=document.createElement('p');flag.className='quiet';flag.textContent='Linked by a matching source URL or recorded origin. This is a clue to review, not proof of shared reporting.';card.append(flag)}
const buttons=document.createElement('div');buttons.className='actions';for(const [label,handler] of [['Edit',()=>editEntry(i)],['Remove',()=>{const [removed]=rows.splice(i,1);lastRemoved={entry:removed,index:i};revision++;clearReviewChecks();resetComparison();if(editIndex===i)resetEditor();else if(editIndex>i)editIndex--;render();$('status').textContent='Evidence entry removed.';$('undo-status').textContent='One removal can be undone until you save another note or change the claim.';$('view-stance').focus()}]]){const button=document.createElement('button');button.textContent=label;button.type='button';button.className='alt';button.setAttribute('aria-label',label+' '+r.title);button.onclick=handler;buttons.append(button)}card.append(buttons);list.append(card)}
$('export').disabled=!rows.length;renderResearchTools(visible);}
$('evidence').addEventListener('submit',event=>{event.preventDefault();const title=$('title').value.trim(),url=normalizeEvidenceUrl($('url').value),note=$('note').value.trim(),stance=$('stance').value,date=$('published').value,type=$('source-type').value;const originText=$('origin').value.trim(),origin=originText?normalizeEvidenceUrl(originText):'';if(!title||!url||!note||!validDate(date)||(originText&&!origin)){ $('form-feedback').textContent='Enter a title, note, valid date if supplied, and complete HTTP(S) URL(s) up to 1,000 characters after normalization.';return}
if(editIndex<0&&rows.length>=100){$('form-feedback').textContent='Export or remove some entries before adding more.';return}const r={title,url,note,stance,date,type,origin};const edited=editIndex>=0;if(edited)rows[editIndex]=r;else rows.push(r);lastRemoved=null;revision++;clearReviewChecks();resetComparison();resetEditor();render();$('form-feedback').textContent=edited?'Changes saved.':'Evidence entry added.';$('title').focus();});
$('example').onclick=()=>{
 if(rows.length||['claim','title','url','origin','note','published','review-next'].some(id=>$(id).value.trim())||Object.values(reviewIds).some(id=>$(id).checked)){$('sample-feedback').textContent='The sample was not loaded because this tab already has draft work. Open a fresh tab to try it.';return}
 $('claim').value='Fictional example: the Rivermint campus reading room opened at 9:00.';
 rows.push(
  {title:'Fictional facilities log',url:'https://example.invalid/rivermint/facilities-log',stance:'supports',note:'This fictional log records a staff member opening the room at 9:00. It does not show when visitors first entered.',date:'2025-01-10',type:'primary',origin:''},
  {title:'Fictional bulletin summary',url:'https://example.invalid/rivermint/bulletin',stance:'context',note:'This invented summary repeats the facilities log. It is not an independent observation.',date:'2025-01-11',type:'repost',origin:'https://example.invalid/rivermint/facilities-log'}
 );
 revision++;lastRemoved=null;clearReviewChecks();resetComparison();render();$('sample-feedback').textContent='Fictional sample loaded. The example URLs are placeholders.';
};
$('cancel-edit').onclick=()=>{resetEditor();$('title').focus()};for(const id of ['view-stance','view-order'])$(id).onchange=render;
$('export').onclick=()=>{const claim=$('claim').value.trim();if(!claim){$('status').textContent='Enter the claim before downloading notes.';$('claim').focus();return}downloadFile(report(claim,rows,readReview()),'text/plain;charset=utf-8','truthguard-review.txt');$('status').textContent='Review exported.';};
$('backup').onclick=()=>{downloadFile(JSON.stringify({format:'truthguard-review-v1',claim:$('claim').value,entries:rows,review:readReview()},null,2),'application/json','truthguard-backup.json');$('status').textContent='Backup downloaded.'};
$('claim').addEventListener('input',()=>{revision++;lastRemoved=null;refreshUndo();clearReviewChecks()});
$('evidence').addEventListener('input',()=>{revision++});
$('backup-file').addEventListener('change',()=>{restoreAttempt++});
for(const id of Object.values(reviewIds))$(id).addEventListener('change',()=>{revision++;showReviewStatus()});
$('review-next').addEventListener('input',()=>{revision++});
$('restore').onclick=async()=>{const file=$('backup-file').files[0],expected=revision,attempt=++restoreAttempt;try{if(!file||file.size>5000000)throw Error('Choose a TruthGuard backup under 5 MB.');const backup=validateBackup(JSON.parse(await file.text()));if(attempt!==restoreAttempt)return;if(expected!==revision)throw Error('Draft changed while the file loaded. Review your edits and choose restore again.');revision++;rows.splice(0,rows.length,...backup.entries);$('claim').value=backup.claim;restoreReview(backup.review);lastRemoved=null;$('index-titles').checked=false;resetComparison();resetEditor();$('view-stance').value='';$('view-order').value='added';$('view-type').value='';$('evidence-query').value='';render();$('status').textContent='Backup restored in this tab.';$('backup-file').value=''}catch(error){if(attempt!==restoreAttempt)return;$('status').textContent=error instanceof SyntaxError?'The selected file is not valid JSON.':error.message}};

let lastRemoved=null;
function noteFilter(entries,stance,order,query,type){
 const q=query.normalize('NFKC').trim().toLowerCase();
 return displayOrder(entries,stance,order).filter(({entry:r})=>
  (!type||r.type===type)&&(!q||[r.title,r.note,r.url,r.origin].some(x=>x.normalize('NFKC').toLowerCase().includes(q))));
}
function visibleResearchNotes(){return noteFilter(rows,$('view-stance').value,$('view-order').value,$('evidence-query').value,$('view-type').value)}
function oneLine(value){return String(value).replace(/[\s\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]+/gu,' ').trim()}
function buildEvidenceIndex(visible,showTitles){
 if(!visible.length)return '';
 const lines=['TruthGuard displayed evidence index','Reader-entered metadata. No truth verdict. The claim, observations and full links are intentionally omitted.',''];
 visible.forEach(({entry:r},i)=>{const host=safeUrl(r.url)?.hostname||'Undisclosed';lines.push('Source '+(i+1)+': '+[showTitles?oneLine(r.title):'',labels[r.stance],sourceTypes[r.type],r.date||'Undated',host].filter(Boolean).join(' | '));});
 return lines.join('\n');
}
function refreshUndo(){
 $('undo-remove').disabled=!lastRemoved;
 if(!lastRemoved)$('undo-status').textContent='';
}
function resetComparison(){
 for(const id of ['compare-first','compare-second'])$(id).value='';
}
function comparisonChoices(){
 for(const id of ['compare-first','compare-second']){
  const select=$(id),previous=select.value;select.replaceChildren();
  const blank=document.createElement('option');blank.value='';blank.textContent='Choose a note';select.append(blank);
  for(const [i,row] of rows.entries()){
   const option=document.createElement('option');option.value=String(i);option.textContent=(i+1)+'. '+row.title;select.append(option);
  }
  select.value=previous!==''&&Number.isInteger(Number(previous))&&rows[Number(previous)]?previous:'';
 }
}
function showComparison(){
 const a=$('compare-first').value,b=$('compare-second').value,container=$('compare-notes');
 container.replaceChildren();
 if(a===''||b===''||a===b||!rows[Number(a)]||!rows[Number(b)]){$('compare-status').textContent='Choose two different notes.';return;}
 const indexes=[Number(a),Number(b)],groups=relatedOriginGroups(rows);
 const linked=groups.some(g=>indexes.every(i=>g.includes(i)));
 $('compare-status').textContent=linked?'These notes share a recorded source group. Check their independence.':'No recorded shared-source link between these notes. This is not proof of independence.';
 for(const i of indexes){
  const r=rows[i],card=document.createElement('article'),title=document.createElement('h4'),body=document.createElement('p'),meta=document.createElement('p');
  card.className='record';title.textContent=r.title;
  meta.textContent=[labels[r.stance],sourceTypes[r.type],r.date||'Undated',safeUrl(r.url)?.hostname].filter(Boolean).join(' · ');
  body.textContent=r.note;card.append(title,meta,body);container.append(card);
 }
}
function renderResearchTools(visible){
 refreshUndo();comparisonChoices();showComparison();
 const list=$('origin-groups');list.replaceChildren();const groups=relatedOriginGroups(rows);
 for(const group of groups){const li=document.createElement('li');li.textContent=group.map(i=>rows[i].title).join(' ↔ ');list.append(li);}
 if(!groups.length){const li=document.createElement('li');li.textContent='No linked groups in the saved notes.';list.append(li);}
 const text=buildEvidenceIndex(visible,$('index-titles').checked);
 $('index-preview').textContent=text||'No displayed notes to export.';$('index-download').disabled=!text;
}
$('evidence-query').addEventListener('input',render);
$('view-type').addEventListener('change',render);
for(const id of ['compare-first','compare-second'])$(id).addEventListener('change',showComparison);
$('index-titles').addEventListener('change',()=>renderResearchTools(visibleResearchNotes()));
$('index-download').onclick=()=>{const out=buildEvidenceIndex(visibleResearchNotes(),$('index-titles').checked);if(out)downloadFile(out,'text/plain;charset=utf-8','truthguard-visible-evidence-index.txt');};
$('undo-remove').onclick=()=>{
 if(!lastRemoved)return;
 const {entry,index}=lastRemoved;lastRemoved=null;
 rows.splice(index,0,entry);if(editIndex>=index)editIndex++;
 revision++;clearReviewChecks();resetComparison();render();
 $('status').textContent='Restored last removed note. Current filters can still hide it.';$('view-stance').focus();
};
showReviewStatus();render();

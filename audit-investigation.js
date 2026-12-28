/* Audit investigation workspace 0.5: browser-memory-only, no approval or write-back. */
(() => {
'use strict';
const root=document.getElementById('audit-section');
if(!root||root.dataset.investigationInit)return;
root.dataset.investigationInit='1';
let records=[],data=null,active=null,selectedGroup=null;
const candidates=new Map(),boxDims={X:[12,10,8],R:[16,10.75,8.75],Z:[18,12,12]};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pack=(b,q)=>b&&q!==null&&q!==undefined?b+q:'—';
const close=(a,b)=>Math.abs(Number(a)-Number(b))<0.000001;
const style=document.createElement('style');
style.textContent=[
'#ra-workspace{border:0;border-radius:16px;width:min(1040px,calc(100vw - 24px));max-width:1040px;max-height:94dvh;margin:auto;padding:0;background:#fff;color:#28475c;box-shadow:0 20px 60px #10273765}',
'#ra-workspace::backdrop{background:#102737b3}',
'#ra-workspace .rw-inner{padding:22px;max-height:94dvh;overflow:auto;overscroll-behavior:contain}',
'#ra-workspace .rw-head{position:sticky;top:-22px;z-index:2;background:#fff;display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #d2e0e8;padding:7px 0 12px}',
'#ra-workspace h2{font-size:23px;margin:0}#ra-workspace h3{font-size:18px;margin:20px 0 9px}',
'#ra-workspace .rw-x{font:700 26px system-ui;border:1px solid #b9cdda;background:#f5f8fb;border-radius:9px;min-width:44px;min-height:44px;cursor:pointer}',
'#ra-workspace .rw-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin:18px 0}',
'#ra-workspace .rw-card,#ra-workspace .rw-item{border:1px solid #cfdee8;border-radius:10px;background:#fafcfd;padding:14px}',
'#ra-workspace .rw-card small{display:block;color:#5d7587}#ra-workspace .rw-card strong{font-size:25px}',
'#ra-workspace .rw-item{margin:9px 0;background:#fff;line-height:1.5;overflow-wrap:anywhere}',
'#ra-workspace .rw-group{font:inherit;text-align:left;width:100%;background:#fff;border:1px solid #c9dbe5;border-radius:9px;padding:13px;cursor:pointer;color:#29495f;display:flex;justify-content:space-between;align-items:center;gap:8px;margin:7px 0}',
'#ra-workspace .rw-group[aria-pressed=true]{background:#e7f3fa;border:2px solid #2c658c;padding:12px}',
'#ra-workspace .rw-group:hover{background:#eff7fc}',
'#ra-workspace .rw-chip{display:inline-block;background:#eef4f8;color:#345a74;font-size:12px;border-radius:10px;padding:3px 7px}',
'#ra-workspace .rw-analysis{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:9px;margin:12px 0}',
'#ra-workspace .rw-analysis>div{background:#eef5f9;padding:12px;border-radius:9px;border:1px solid #d5e4eb;min-width:0;overflow-wrap:anywhere}',
'#ra-workspace .rw-analysis strong{display:block;font-size:16px;line-height:1.35;margin-top:5px}',
'#ra-workspace .rw-analysis small{color:#59758a}',
'#ra-workspace .rw-frequency{display:flex;justify-content:space-between;gap:10px;padding:7px 0;border-bottom:1px solid #e1eaf0;font-size:13px}',
'#ra-workspace .rw-flex{display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap}',
'#ra-workspace .rw-muted{font-size:13px;color:#596f80;line-height:1.5}',
'#ra-workspace .rw-warning{padding:12px;border-left:4px solid #c18d42;background:#fff7eb;font-size:14px}',
'#ra-workspace .rw-candidate{border:1px solid #bdd3e2;background:#f1f7fb;padding:16px;border-radius:10px}',
'#ra-workspace .rw-file{padding:10px 0;max-width:100%;font:inherit}',
'#ra-workspace .rw-error{color:#8a3030;font-size:13px}',
'#ra-workspace .rw-recipe{background:#fff;padding:11px;font:12px/1.5 monospace;overflow-wrap:anywhere;border:1px solid #d4e0e7;border-radius:7px}',
'#ra-workspace .rw-btn{background:#285675;color:white;border:0;border-radius:8px;padding:12px 17px;font:700 15px system-ui;cursor:pointer}',
'@media(max-width:650px){#ra-workspace{width:100%;height:100dvh;max-height:100dvh;border-radius:0}#ra-workspace .rw-inner{max-height:100dvh}#ra-workspace .rw-grid,#ra-workspace .rw-analysis{grid-template-columns:1fr}}'
].join('\n');
document.head.append(style);
const dialog=document.createElement('dialog');
dialog.id='ra-workspace';
dialog.setAttribute('aria-label','SKU investigation');
dialog.innerHTML='<div class="rw-inner"><div class="rw-head"><h2 id="rw-title">SKU investigation</h2><button type="button" class="rw-x" aria-label="Close investigation">×</button></div><div id="rw-content"></div></div>';
document.body.append(dialog);
dialog.querySelector('.rw-x').addEventListener('click',()=>dialog.close());
dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});
dialog.addEventListener('close',()=>{active=null;selectedGroup=null});
window.addEventListener('repack:audit-snapshot',e=>{
 records=Array.isArray(e.detail?.records)?e.detail.records:[];
 data=e.detail?.dataset||null;
 if(active!==null){if(records.some(r=>r.index===active))draw();else dialog.close()}
});
function baseline(sku,box){
 const item=data?.items?.[sku];if(!item)return{wmsBox:'',wmsQty:null,suggested:null,item:null};
 const m=String(item.wms_rp||'').trim().toUpperCase().match(/^([XRZ])\s*(\d+)$/);
 return{wmsBox:m?.[1]||'',wmsQty:m?Number(m[2]):null,suggested:item.modes?.[box]?.suggested?.q??null,item};
}
function reportedIssue(observation){
 const s=String(observation||'').toLowerCase();
 if(/recipe|cannot|can.t|not possible|unable/.test(s))return 'Recipe feasibility';
 if(/dimension|measurement/.test(s))return 'Dimensions';
 if(/wrong|incorrect|different|mismatch|issue|problem/.test(s))return 'Packing discrepancy';
 return '';
}
function comparison(r){
 const b=baseline(r.sku,r.box),w=!!b.wmsBox&&r.box===b.wmsBox&&r.qty===b.wmsQty,s=b.suggested!==null&&r.qty===b.suggested;
 return w&&s?'Matches both':w?'Matches WMS':s?'Matches Suggested':b.wmsQty!==null||b.suggested!==null?'Matches neither':'Baseline unavailable';
}
function verify(c,sku){
 if(!c||c.schema!=='repack-decision-candidate-v1'||c.status!=='CANDIDATE_NOT_APPROVED'||String(c.sku)!==sku)throw Error('Invalid candidate or wrong SKU');
 if(!boxDims[c.box]||!Number.isSafeInteger(c.decision_qty)||c.decision_qty<1)throw Error('Invalid Decision Qty / box');
 const item=data?.items?.[sku];
 if(!item||!Array.isArray(c.item_dimensions)||c.item_dimensions.length!==3||!c.item_dimensions.every((v,i)=>close(v,item.d[i])))throw Error('SKU dimensions mismatch');
 if(!Array.isArray(c.box_dimensions)||c.box_dimensions.length!==3||!c.box_dimensions.every((v,i)=>close(v,boxDims[c.box][i])))throw Error('Box dimensions mismatch');
 if(c.source_run_id!==data.run_id)throw Error('Candidate was generated against a different packout dataset');
 if(c.result!=='NOMINAL_LAYOUT_FOUND'||!c.layout||c.layout.q!==c.decision_qty||!Array.isArray(c.layout.s)||!c.layout.s.length)throw Error('Candidate lacks exact quantity geometry');
 let total=0;const areas=[];
 for(const s of c.layout.s){
  if(!s||!Array.isArray(s.n)||!Array.isArray(s.p)||s.n.length!==3||s.p.length!==3)throw Error('Invalid segment');
  const o=String(s.o).split(','),dims={L:item.d[0],W:item.d[1],H:item.d[2]};
  if(o.length!==3||new Set(o).size!==3||o.some(v=>!Object.hasOwn(dims,v)))throw Error('Invalid orientation');
  if(!s.n.every(v=>Number.isSafeInteger(v)&&v>0)||!s.p.every(v=>typeof v==='number'&&Number.isFinite(v)&&v>=-0.000001))throw Error('Invalid segment coordinates');
  total+=s.n[0]*s.n[1]*s.n[2];
  const ext=s.n.map((v,i)=>v*dims[o[i]]);
  if(ext.some((v,i)=>s.p[i]+v>boxDims[c.box][i]+0.000001))throw Error('Segment outside box');
  areas.push({p:s.p,ext});
 }
 if(total!==c.decision_qty)throw Error('Segment counts disagree with Decision Qty');
 for(let i=0;i<areas.length;i++)for(let j=0;j<i;j++)if([0,1,2].every(k=>areas[i].p[k]<areas[j].p[k]+areas[j].ext[k]-0.000001&&areas[j].p[k]<areas[i].p[k]+areas[i].ext[k]-0.000001))throw Error('Overlapping segments');
 return c;
}
function reasonFrequency(items) {
 const map=new Map();
 for(const r of items) {
  const raw=String(r.reason||'').trim();
  let values=[];
  if(raw.startsWith('['))try{const parsed=JSON.parse(raw);if(Array.isArray(parsed))values=parsed.map(String)}catch{}
  if(!values.length)values=raw?raw.split(/\s*;\s*/):['(Not provided)'];
  for(const value of new Set(values.map(x=>x.trim()).filter(Boolean))) {
   const key=value.toLowerCase();
   if(!map.has(key))map.set(key,{label:value,count:0});
   map.get(key).count++;
  }
 }
 return [...map.values()].sort((a,b)=>b.count-a.count||a.label.localeCompare(b.label));
}
function frequency(items, field) {
 const groups=new Map();
 for(const r of items){
  const value=String(r[field]||'').trim()||'(Not provided)';
  const key=value.toLocaleLowerCase('en-US');
  if(!groups.has(key))groups.set(key,{label:value,count:0});
  groups.get(key).count++;
 }
 return [...groups.values()].sort((a,b)=>b.count-a.count||a.label.localeCompare(b.label));
}
function addVerificationForm(target,row,same) {
 const section=document.createElement('section');
 section.className='rw-item';
 const html=[
  '<h3>Supervisor physical verification — draft</h3>',
  '<div class="rw-warning"><strong>Not an operational approval.</strong> Record a physical test and download a draft. No supervisor authentication or SharePoint write-back is configured; this does not activate any standard.</div>',
  '<form id="rw-verify-form">',
  '<label style="display:block;margin:10px 0">Packing source <select id="rw-source"><option>WMS</option><option>Suggested</option><option>Decision Qty</option></select></label>',
  '<label style="display:block;margin:10px 0">Box <select id="rw-box"><option>X</option><option>R</option><option>Z</option></select></label>',
  '<label style="display:block;margin:10px 0">Quantity tested (IPs) <input id="rw-qty" type="number" min="1" step="1" required></label>',
  '<label style="display:block;margin:10px 0">Physical test completed <select id="rw-tested"><option>No</option><option>Yes</option></select></label>',
  '<label style="display:block;margin:10px 0">Test result <select id="rw-outcome"><option>Not Tested</option><option>Pass</option><option>Fail</option><option>Inconclusive</option></select></label>',
  '<label style="display:block;margin:10px 0">Tested by <input id="rw-tested-by" maxlength="120" required placeholder="Name or badge ID"></label>',
  '<label style="display:block;margin:10px 0">Physical findings <textarea id="rw-notes" rows="3" maxlength="1600" required placeholder="Describe actual physical test and findings"></textarea></label>',
  '<p class="rw-muted">Selecting WMS or Suggested fills its published quantity. Decision Qty requires the matching validated Python candidate. Downloaded CSV is an unapproved draft for your restricted SharePoint workflow.</p>',
  '<button type="submit" class="rw-btn">Download verification draft CSV</button><p id="rw-verify-msg" role="status" class="rw-muted"></p>',
  '</form>'
 ];
 section.innerHTML=html.join('');
 target.querySelector('#rw-return').parentElement.before(section);
 const byId=id=>section.querySelector('#'+id);
 const source=byId('rw-source'),box=byId('rw-box'),qty=byId('rw-qty'),test=byId('rw-tested'),outcome=byId('rw-outcome'),who=byId('rw-tested-by'),notes=byId('rw-notes'),message=byId('rw-verify-msg');
 const original=baseline(row.sku,row.box);
 box.value=original.wmsBox||row.box;
 function sourceChanged(){
  const b=baseline(row.sku,box.value);
  if(source.value==='WMS'){box.value=b.wmsBox||row.box;qty.value=baseline(row.sku,box.value).wmsQty??'';}
  else if(source.value==='Suggested'){qty.value=b.suggested??'';}
  else if(selectedGroup){const m=selectedGroup.match(/^([XRZ])(\d+)$/);if(m){box.value=m[1];qty.value=m[2]}}
  qty.readOnly=source.value!=='Decision Qty';
  box.disabled=source.value==='WMS';
 }
 source.addEventListener('change',sourceChanged);
 box.addEventListener('change',()=>{if(source.value==='Suggested')sourceChanged()});
 sourceChanged();
 byId('rw-verify-form').addEventListener('submit',event=>{
  event.preventDefault();message.textContent='';
  const selectedBox=box.value,n=Number(qty.value),b=baseline(row.sku,selectedBox);
  if(!Number.isSafeInteger(n)||n<1){message.textContent='Enter a positive whole IP quantity.';return;}
  if(!who.value.trim()||!notes.value.trim()){message.textContent='Enter tester identity and physical findings.';return;}
  if((test.value==='Yes'&&outcome.value==='Not Tested')||(test.value==='No'&&outcome.value!=='Not Tested')){message.textContent='Physical test completion and outcome disagree.';return;}
  if(source.value==='WMS'&&(selectedBox!==b.wmsBox||n!==b.wmsQty)){message.textContent='WMS values do not match the published baseline.';return;}
  if(source.value==='Suggested'&&n!==b.suggested){message.textContent='Suggested quantity does not match the selected box.';return;}
  const candidate=candidates.get(row.sku+'|'+selectedBox);
  if(source.value==='Decision Qty'&&(!candidate||candidate.decision_qty!==n)){message.textContent='A matching validated Python Decision Qty artifact must be imported first.';return;}
  const when=new Date(),rec=source.value==='Decision Qty'?candidate.layout:(source.value==='Suggested'?data.items[row.sku].modes[selectedBox].suggested:null);
  const headers=['Title','VerificationID','SKU','Box','IPQty','PackSource','TestOutcome','PhysicallyTested','TestedBy','VerifiedBy','TestedOn','VerificationNotes','WMSBaseline','SuggestedBaseline','RecipeID','RecipeSource','SourceRunID','RelatedFeedbackIDs','ReviewStatus','ReviewDate','CreatedForDemo'];
  const vals=['Verification draft '+row.sku,'DRAFT-'+when.getTime(),row.sku,selectedBox,n,source.value,outcome.value,test.value,who.value.trim(),' ',when.toISOString(),notes.value.trim(),pack(b.wmsBox,b.wmsQty),pack(selectedBox,b.suggested),rec?.recipe_id||'',source.value,data.run_id||'',same.map(x=>x.id).filter(Boolean).join('; '),'Draft','','No'];
  const csvCell=v=>'"'+String(v??'').replace(/"/g,'""')+'"';
  const csv=[headers.map(csvCell).join(','),vals.map(csvCell).join(',')].join('\r\n')+'\r\n';
  const url=URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}));
  const link=document.createElement('a');link.href=url;link.download='Repack_Verification_DRAFT_'+row.sku+'_'+selectedBox+n+'.csv';
  document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
  message.textContent='Draft exported locally. No SharePoint record or active standard was created.';
 });
}
function draw(){
 const row=records.find(r=>r.index===active);if(!row)return;
 const same=records.filter(r=>r.sku===row.sku),freq=new Map();
 for(const r of same){const k=pack(r.box,r.qty);freq.set(k,(freq.get(k)||0)+1)}
 const b=baseline(row.sku,row.box);
 const chosen=selectedGroup&&freq.has(selectedGroup)?selectedGroup:null;
 if(!chosen)selectedGroup=null;
 const visible=chosen?same.filter(r=>pack(r.box,r.qty)===chosen):same;
 const reasons=reasonFrequency(visible),observations=frequency(visible,'observation');
 const issues=visible.filter(r=>reportedIssue(r.observation)).length;
 const badges=new Set(visible.map(r=>String(r.employee||'').trim()).filter(Boolean));
 const share=same.length?Math.round((visible.length/same.length)*100):0;
 dialog.querySelector('#rw-title').textContent='SKU '+row.sku+' · Investigation';
 const html=[];
 html.push('<div class="rw-grid"><div class="rw-card"><small>WMS</small><strong>'+esc(pack(b.wmsBox,b.wmsQty))+'</strong></div><div class="rw-card"><small>Suggested ('+esc(row.box)+')</small><strong>'+esc(pack(row.box,b.suggested))+'</strong></div><div class="rw-card"><small>Imported reports</small><strong>'+same.length+'</strong></div></div>');
 html.push('<h3>Evidence convergence</h3>');
 html.push('<p class="rw-muted">Select a reported box and quantity to filter the evidence below, or select All. Frequency is an indicator, never automatic verification.</p>');
 html.push('<button type="button" class="rw-group" data-rw-group="" aria-pressed="'+(selectedGroup===null)+'"><strong>All box / qty reports</strong><span class="rw-chip">'+same.length+' · 100%</span></button>');
 for(const [key,count] of [...freq].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))) {
  const percent=Math.round(count/same.length*100);
  html.push('<button type="button" class="rw-group" data-rw-group="'+esc(key)+'" aria-pressed="'+(selectedGroup===key)+'"><strong>'+esc(key)+'</strong><span class="rw-chip">'+count+' reports · '+percent+'%</span></button>');
 }
 html.push('<h3>Evidence summary '+(chosen?'— '+esc(chosen):'— All reports')+'</h3>');
 html.push('<p class="rw-muted">Summaries describe only the '+visible.length+' displayed report'+(visible.length===1?'':'s')+'. They do not establish independence, physical feasibility or a verified standard.</p>');
 html.push('<div class="rw-analysis"><div><small>Selected convergence</small><strong>'+visible.length+' of '+same.length+' ('+share+'%)</strong></div><div><small>Most selected reason</small><strong>'+esc(reasons[0]?.label||'—')+'</strong><small>'+esc(reasons[0]?.count||0)+' of '+visible.length+' reports</small></div><div><small>Most common observation</small><strong>'+esc(observations[0]?.label||'—')+'</strong><small>'+esc(observations[0]?.count||0)+' of '+visible.length+' reports</small></div></div>');
 html.push('<div class="rw-analysis"><div><small>Reported issues</small><strong>'+issues+' of '+visible.length+'</strong></div><div><small>Distinct badge IDs (as reported)</small><strong>'+badges.size+'</strong></div><div><small>Share of this SKU’s submissions</small><strong>'+share+'%</strong></div></div>');
 html.push('<h3>Reason breakdown · individual checkbox selections</h3>');
 for(const x of reasons.slice(0,7))html.push('<div class="rw-frequency"><span>'+esc(x.label)+'</span><strong>'+x.count+' · '+Math.round(x.count/visible.length*100)+'%</strong></div>');
 if(reasons.length>7)html.push('<p class="rw-muted">+'+(reasons.length-7)+' less frequent reasons</p>');
 html.push('<p class="rw-muted">Each checkbox is counted individually. Percentages are based on displayed submissions and may total more than 100%.</p>');
 html.push('<h3>Employee submissions '+(chosen?'— '+esc(chosen):'— All')+' ('+visible.length+')</h3>');
 for(const r of visible){
  html.push('<div class="rw-item"><div class="rw-flex"><strong>'+esc(pack(r.box,r.qty))+' · '+esc(comparison(r))+'</strong><span class="rw-muted">'+esc(r.created||'Date unavailable')+'</span></div>');
  html.push('<div>'+esc(r.observation||'No observation')+'</div>');
  if(r.reason)html.push('<div class="rw-muted">Reason: '+esc(r.reason)+'</div>');
  const issue=reportedIssue(r.observation);if(issue)html.push('<div class="rw-warning">Reported issue: '+esc(issue)+' — requires independent verification</div>');
  html.push('<div class="rw-muted">Review: '+esc(r.review||'Pending')+' · Badge: '+esc(r.employee||'Not provided')+' · Response: '+esc(r.id||'—')+'</div>');
  if(r.supervisorNotes)html.push('<div class="rw-muted">Supervisor notes: '+esc(r.supervisorNotes)+'</div>');
  if(r.reviewedBy)html.push('<div class="rw-muted">Reviewed by: '+esc(r.reviewedBy)+' · '+esc(r.reviewedOn||'—')+'</div>');
  html.push('</div>');
 }
 html.push('<h3>Decision Qty candidate</h3><div class="rw-candidate"><label for="rw-upload"><strong>Import decision-candidate.json from GitHub Actions</strong></label><input id="rw-upload" class="rw-file" type="file" accept=".json,application/json"><p class="rw-muted">Extract the JSON from the workflow artifact ZIP. Import validates SKU, published dimensions, exact unit counts, box bounds and segment overlaps.</p><p id="rw-message" role="status"></p>');
 const imported=[...candidates.values()].filter(c=>c.sku===row.sku);
 if(!imported.length)html.push('<p class="rw-muted">No Decision Qty candidate loaded for this SKU.</p>');
 for(const c of imported){
  html.push('<div class="rw-item"><div class="rw-flex"><strong>'+esc(pack(c.box,c.decision_qty))+'</strong><span class="rw-warning">Not approved</span></div><p class="rw-muted">Validated geometric candidate · '+c.layout.s.length+' segments · '+esc(c.generated_utc||'')+'</p><div class="rw-recipe">'+esc(c.layout.r)+'</div></div>');
 }
 html.push('</div><h3>Supervisor packing standard</h3><div class="rw-warning"><strong>Read-only investigation.</strong> The supervisor must physically verify and approve a WMS, Suggested, or Decision Qty plan before it becomes a local packing instruction. No SharePoint update or override publication occurs here. ICS retains official WMS authority.</div><p style="text-align:right"><button type="button" class="rw-btn" id="rw-return">Back to queue</button></p>');
 const target=dialog.querySelector('#rw-content');target.innerHTML=html.join('');
 addVerificationForm(target,row,same);
 for(const button of target.querySelectorAll('[data-rw-group]'))button.addEventListener('click',()=>{
  selectedGroup=button.dataset.rwGroup||null;
  draw();
 });
 target.querySelector('#rw-return').addEventListener('click',()=>dialog.close());
 target.querySelector('#rw-upload').addEventListener('change',async e=>{
  const file=e.target.files?.[0];if(!file)return;
  const msg=target.querySelector('#rw-message');
  try{
   if(file.size>500000)throw Error('Candidate JSON exceeds 500 KB');
   const imported=verify(JSON.parse(await file.text()),row.sku);
   candidates.set(imported.sku+'|'+imported.box,imported);draw();
   target.querySelector('#rw-message').textContent='Candidate geometry validated locally; physical verification still required.';
  }catch(err){msg.textContent='Import rejected: '+err.message;msg.className='rw-error'}
 });
}
root.addEventListener('click',e=>{
 const btn=e.target.closest?.('button[data-row]');
 if(!btn||!root.contains(btn))return;
 e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
 active=Number(btn.dataset.row);selectedGroup=null;
 if(!records.some(r=>r.index===active))return;
 draw();if(!dialog.open)dialog.showModal();
},true);
})();
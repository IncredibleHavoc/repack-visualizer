/* Repack Supervisor Audit v0.2 — local-only CSV analysis, NO SharePoint credentials or write-back. */
(() => {
  'use strict';
  const root = document.getElementById('audit-section');
  if (!root || root.dataset.auditInitialized) return;
  root.dataset.auditInitialized = 'true';
  const style = document.createElement('style');
  style.textContent = `
    #audit-section .ra-container{max-width:1450px;margin:0 auto}
    #audit-section .ra-lead{font-size:17px;line-height:1.5;color:#4e6579;margin:8px 0 19px}
    #audit-section .ra-info{padding:15px 19px;background:#eef4f8;border-left:4px solid #527a97;border-radius:9px;font-size:15px;line-height:1.55;color:#334e62}
    #audit-section .ra-toolbar{display:flex;flex-wrap:wrap;align-items:end;gap:13px;margin:22px 0}
    #audit-section .ra-field{display:flex;flex-direction:column;gap:6px;font-size:14px;font-weight:650;color:#3c5566}
    #audit-section input[type="search"],#audit-section select,#audit-section .ra-file{font:inherit;padding:12px 13px;border:1px solid #b9ccd9;border-radius:9px;min-height:46px;background:#fff;color:#263f52}
    #audit-section input[type="search"]{min-width:220px}
    #audit-section .ra-file{width:min(100%,400px);font-size:14px}
    #audit-section .ra-btn{font:700 15px/1.25 system-ui,sans-serif;padding:13px 17px;border-radius:9px;border:1px solid #8aaabc;background:#fff;color:#214b68;cursor:pointer;min-height:46px}
    #audit-section .ra-btn:disabled{opacity:.48;cursor:not-allowed}
    #audit-section .ra-btn-primary{color:#fff;background:#285675;border-color:#285675}
    #audit-section .ra-btn:focus-visible,#audit-section input:focus-visible,#audit-section select:focus-visible{outline:3px solid #d8a65a;outline-offset:2px}
    #audit-section .ra-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:13px;margin:16px 0 23px}
    #audit-section .ra-stat{border:1px solid #cbdbe5;border-radius:12px;padding:18px;background:#fff}
    #audit-section .ra-stat strong{display:block;font-size:32px;line-height:1.15;color:#254a65}
    #audit-section .ra-stat span{display:block;margin-top:6px;color:#587086;font-size:14px}
    #audit-section .ra-table-wrap{overflow:auto;border:1px solid #cfdee8;border-radius:12px;background:#fff}
    #audit-section table.ra-table{border-collapse:collapse;width:100%;min-width:890px;font-size:14px}
    #audit-section .ra-table th{background:#f1f6f9;text-align:left;padding:13px 12px;position:sticky;top:0;white-space:nowrap;color:#344f65}
    #audit-section .ra-table td{border-top:1px solid #e1eaf0;padding:13px 12px;vertical-align:top;color:#304d62}
    #audit-section .ra-table tbody tr:hover{background:#f7fafc}
    #audit-section .ra-sub{font-size:12px;color:#647c8f;margin-top:4px}
    #audit-section .ra-tag{display:inline-block;border:1px solid #cbdbe3;border-radius:20px;padding:4px 9px;background:#f5f8fa;white-space:nowrap;font-size:12px}
    #audit-section .ra-tag.problem{border-color:#debda3;color:#825027;background:#fff7ef}
    #audit-section .ra-tag.missing{border-color:#d6b9b9;color:#8c4040;background:#fff2f2}
    #audit-section .ra-tag.suggested{border-color:#aac9ba;background:#effaf4;color:#245a40}
    #audit-section .ra-tag.warning{border-color:#debda3;background:#fff7ef;color:#825027}
    #audit-section .ra-flags{display:flex;gap:6px;flex-wrap:wrap;margin-top:5px}
    #audit-section .ra-fact{display:grid;grid-template-columns:minmax(135px,220px) 1fr;gap:7px 14px;margin-top:15px}
    #audit-section .ra-fact dt{font-weight:650;color:#4b657a}
    #audit-section .ra-fact dd{margin:0;overflow-wrap:anywhere}
    #audit-section .ra-evidence{border-left:4px solid #c58b45;padding:10px 13px;background:#fff8ed;margin:15px 0}
    #audit-section .ra-detail-head{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap}
    #audit-section .ra-pager{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:12px 0;flex-wrap:wrap;color:#506c80;font-size:14px}
    #audit-section .ra-detail{margin-top:15px;border:1px solid #c7d9e4;background:#fff;border-radius:12px;padding:20px;line-height:1.55}
    #audit-section .ra-detail h3{margin:0 0 12px;color:#254a65}
    #audit-section .ra-detail-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}
    #audit-section .ra-detail-grid>div{border:1px solid #dce7ee;border-radius:9px;padding:12px}
    #audit-section .ra-detail-grid strong{display:block;margin:4px 0;font-size:19px}
    #audit-section .ra-detail-grid small{color:#587085}
    #audit-section .ra-muted{color:#617c90;font-size:14px;line-height:1.5}
    #audit-section .ra-empty{padding:27px;text-align:center;color:#647e91}
    #audit-section button.ra-detail-btn{font:inherit;color:#1b597d;text-decoration:underline;border:0;background:transparent;cursor:pointer;padding:0;text-align:left}
    #audit-section #ra-status{font-size:14px;color:#496579;margin:8px 0}
    @media(max-width:850px){#audit-section .ra-stats{grid-template-columns:repeat(2,minmax(0,1fr))}#audit-section .ra-detail-grid{grid-template-columns:1fr}#audit-section .ra-toolbar>*{flex:1 1 180px}}
    @media(max-width:430px){#audit-section .ra-stat strong{font-size:26px}#audit-section .ra-toolbar{gap:9px}}
  `;
  document.head.append(style);
  root.innerHTML = `
    <div class="ra-container">
      <header class="repack-head"><h1>Supervisor Audit</h1><p>Physical packout evidence compared with authoritative WMS and Suggested results.</p></header>
      <div class="ra-info"><strong>Local comparison only — not connected to SharePoint.</strong> Export a CSV from the authorized <em>Repack_Feedback</em> SharePoint List and select it below. Records stay in this browser tab's memory; the site does not upload, save, or transmit the imported CSV. Keep access to real employee records within Scholastic's approved environment. Update verification decisions directly in SharePoint.</div>
      <div class="ra-toolbar">
        <label class="ra-field">SharePoint CSV export <input class="ra-file" id="ra-file" type="file" accept=".csv,text/csv" aria-label="Select SharePoint CSV export"></label>
        <button class="ra-btn" id="ra-clear" type="button">Clear imported data</button>
        <button class="ra-btn" id="ra-open-list" type="button">Open Microsoft Lists ↗</button>
      </div>
      <div id="ra-status" role="status">No employee records loaded.</div>
      <div class="ra-stats" aria-label="Audit summary">
        <div class="ra-stat"><strong id="ra-total">—</strong><span>Submissions</span></div>
        <div class="ra-stat"><strong id="ra-pending">—</strong><span>Pending review</span></div>
        <div class="ra-stat"><strong id="ra-diff">—</strong><span>Mismatch vs WMS and Suggested</span></div>
        <div class="ra-stat"><strong id="ra-unknown">—</strong><span>No WMS assignment</span></div>
      </div>
      <div class="ra-toolbar">
        <label class="ra-field">Search SKU or observation<input type="search" id="ra-search" placeholder="Search SKU / observation / reason"></label>
        <label class="ra-field">Review status<select id="ra-review"><option value="">All statuses</option><option>Pending</option><option>Under Review</option><option>Verified</option><option>Rejected</option></select></label>
        <label class="ra-field">Numerical comparison<select id="ra-comparison"><option value="">All results</option><option value="both">Matches both</option><option value="wms">Matches WMS</option><option value="suggested">Matches Suggested</option><option value="neither">Matches neither</option><option value="unknown">No numerical match available</option></select></label>
        <label class="ra-field">Employee report<select id="ra-observation"><option value="">All observations</option><option value="issue">Reported issue</option><option value="confirmed">Confirmed packout</option><option value="other">Other / unclear</option></select></label>
      </div>
      <div class="ra-table-wrap"><table class="ra-table"><thead><tr><th>Submitted</th><th>SKU</th><th>Reported pack</th><th>WMS assignment</th><th>Suggested (same box)</th><th>Numerical comparison</th><th>Employee report</th><th>Review status</th></tr></thead><tbody id="ra-rows"><tr><td colspan="8" class="ra-empty">Select a SharePoint CSV export to begin. No employee data is preloaded.</td></tr></tbody></table></div>
      <div class="ra-pager"><span id="ra-count">No records loaded</span><div><button class="ra-btn" type="button" id="ra-prev" disabled>Previous</button> <button class="ra-btn" type="button" id="ra-next" disabled>Next</button></div></div>
      <div id="ra-detail" class="ra-detail" hidden aria-live="polite"></div>
      <p class="ra-muted">Comparison is informational, not a verification decision. Changes to Python recipes and published JSON must follow the separate controlled algorithm review process. CSV imports are temporary and cleared when the page reloads.</p>
    </div>`;

  const $ = id => document.getElementById(id);
  const key = s => String(s || '').toLowerCase().replace(/\uFEFF/g,'').replace(/[^a-z0-9]/g,'');
  const esc = s => String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const num = n => Number.isFinite(Number(n)) && String(n).trim()!=='' ? Number(n) : null;
  const fmtPack = (b,q) => b && q!==null ? `${b} · ${q} IPs` : '—';
  const firstVal = (obj,aliases) => {for(const n of aliases){const v=obj[key(n)];if(v!==undefined && v!==null && String(v).trim()!=='')return String(v).trim()}return ''};
  function csvParse(src){
    const rows=[];let row=[],field='',quoted=false;
    src=src.replace(/^\uFEFF/,'');
    for(let i=0;i<src.length;i++){
      const c=src[i];
      if(quoted){if(c==='"'&&src[i+1]==='"'){field+='"';i++}else if(c==='"')quoted=false;else field+=c}
      else if(c==='"')quoted=true;
      else if(c===','){row.push(field);field=''}
      else if(c==='\n'||c==='\r'){if(c==='\r'&&src[i+1]==='\n')i++;row.push(field);if(row.some(x=>x!==''))rows.push(row);row=[];field=''}
      else field+=c;
    }
    if(quoted)throw new Error('Malformed CSV: unterminated quoted field');
    row.push(field);if(row.some(x=>x!==''))rows.push(row);
    if(rows.length<2)throw new Error('CSV has no data rows');
    const heads=rows.shift().map(key);
    if(!heads.includes('sku') || !heads.includes('packedqty') || !heads.includes('packedbox'))throw new Error('Missing SKU, PackedQty, or PackedBox columns. Export the Repack_Feedback list as CSV and verify headers.');
    return rows.map((arr,i)=>{const obj={};heads.forEach((h,j)=>obj[h]=arr[j]??'');
      return {index:i+1,sku:firstVal(obj,['SKU']),box:firstVal(obj,['PackedBox']).toUpperCase(),qty:num(firstVal(obj,['PackedQty'])),observation:firstVal(obj,['Observation']),reason:firstVal(obj,['Reason']),review:firstVal(obj,['ReviewStatus'])||'Pending',created:firstVal(obj,['Created','SubmissionTime','Submitted','Date']),id:firstVal(obj,['ID','FormResponseID']),employee:firstVal(obj,['EmployeeID','BadgeID','EmployeeBadgeID']),title:firstVal(obj,['Title']),supervisorNotes:firstVal(obj,['SupervisorNotes']),reviewedBy:firstVal(obj,['ReviewedBy']),reviewedOn:firstVal(obj,['ReviewedOn'])};
    }).filter(r=>r.sku);
  }
  let dataset=null,records=[],page=0,selected=null;
  const pageSize=30;
  function baseline(r){
    const item=dataset?.items?.[r.sku];
    if(!item)return {wmsBox:'',wmsQty:null,suggQty:null,known:false};
    const code=String(item.wms_rp||'').trim().toUpperCase();
    const m=code.match(/^([XRZ])\s*(\d+)$/);
    const wmsBox=m?m[1]:'';
    const wmsQty=m?Number(m[2]):null;
    const suggested=item.modes?.[r.box]?.suggested;
    const suggQty=num(suggested?.q);
    return {wmsBox,wmsQty,suggQty,known:true};
  }
  function classify(r,b){
    const hasReported=['X','R','Z'].includes(r.box)&&r.qty!==null;
    if(!hasReported||!b.known)return 'unknown';
    const matchesWms=!!b.wmsBox&&b.wmsQty!==null&&r.box===b.wmsBox&&r.qty===b.wmsQty;
    const matchesSuggested=b.suggQty!==null&&r.qty===b.suggQty;
    if(matchesWms&&matchesSuggested)return 'both';
    if(matchesWms)return 'wms';
    if(matchesSuggested)return 'suggested';
    if(b.wmsQty===null&&b.suggQty===null)return 'unknown';
    return 'neither';
  }
  function reportType(r){
    const obs=String(r.observation||'').toLowerCase();
    if(/wrong|incorrect|cannot|can.t|not possible|unable|issue|problem|different|mismatch|discrepancy|not fit|doesn.t fit|other/i.test(obs))return 'issue';
    if(/confirmed|correct|match|as expected/i.test(obs))return 'confirmed';
    return 'other';
  }
  function issueLabel(r){
    const obs=String(r.observation||'').toLowerCase();
    if(/recipe|cannot|can.t|not possible|unable/i.test(obs))return 'Recipe feasibility reported';
    if(/dimension|measurement/i.test(obs))return 'Dimensions reported wrong';
    if(/box/i.test(obs))return 'Box/quantity issue reported';
    return 'Employee issue reported';
  }
  const compLabels={both:'Matches both',wms:'Matches WMS',suggested:'Matches Suggested',neither:'Matches neither',unknown:'Insufficient baseline'};
  const enriched=()=>records.map(r=>({...r,b:baseline(r)})).map(r=>({...r,c:classify(r,r.b),report:reportType(r)}));
  function filtered(){const q=$('ra-search').value.trim().toLowerCase(),review=$('ra-review').value,comp=$('ra-comparison').value,observation=$('ra-observation').value;
    return enriched().filter(r=>(!review||r.review===review)&&(!comp||r.c===comp)&&(!observation||r.report===observation)&&(!q||`${r.sku} ${r.observation} ${r.reason}`.toLowerCase().includes(q)));
  }
  function render(){
    const all=enriched();$('ra-total').textContent=records.length||'—';$('ra-pending').textContent=records.length?all.filter(r=>r.review==='Pending').length:'—';
    $('ra-diff').textContent=records.length?all.filter(r=>r.c==='neither').length:'—';$('ra-unknown').textContent=records.length?all.filter(r=>!r.b.wmsBox).length:'—';
    const list=filtered(),pages=Math.max(1,Math.ceil(list.length/pageSize));page=Math.min(page,pages-1);
    $('ra-rows').innerHTML=list.length?list.slice(page*pageSize,(page+1)*pageSize).map(r=>`<tr><td>${esc(r.created||'—')}</td><td><button class="ra-detail-btn" data-row="${r.index}">${esc(r.sku)}</button><div class="ra-sub">${esc(r.observation)}</div></td><td>${esc(fmtPack(r.box,r.qty))}</td><td>${esc(fmtPack(r.b.wmsBox,r.b.wmsQty))}</td><td>${esc(fmtPack(r.box,r.b.suggQty))}</td><td><span class="ra-tag ${r.c==='neither'?'problem':r.c==='suggested'||r.c==='both'?'suggested':r.c==='unknown'?'missing':''}">${esc(compLabels[r.c])}</span>${!r.b.wmsBox?'<div class="ra-sub">WMS unavailable</div>':''}</td><td>${r.report==='issue'?'<span class="ra-tag warning">'+esc(issueLabel(r))+'</span>':r.report==='confirmed'?'<span class="ra-tag">Confirmed by employee</span>':'<span class="ra-tag">Other / unclear</span>'}</td><td>${esc(r.review)}</td></tr>`).join(''):'<tr><td colspan="8" class="ra-empty">No matching records.</td></tr>';
    $('ra-count').textContent=list.length?`${list.length} matching · page ${page+1} of ${pages}`:'No matching records';
    $('ra-prev').disabled=page===0;$('ra-next').disabled=page>=pages-1;
    root.querySelectorAll('[data-row]').forEach(button=>button.addEventListener('click',()=>showDetail(Number(button.dataset.row))));
    window.dispatchEvent(new CustomEvent('repack:audit-snapshot',{detail:{records,dataset}}));
    if(selected!==null){const r=all.find(x=>x.index===selected);if(r)showDetail(selected);else $('ra-detail').hidden=true;}
  }
  function showDetail(id){const r=enriched().find(x=>x.index===id);if(!r)return;selected=id;
    const other=enriched().filter(x=>x.sku===r.sku);
    const related=other.length>1?'<p><strong>Other imported observations for this SKU:</strong> '+(other.length-1)+' additional submission(s); inspect all records before deciding.</p>':'';
    $('ra-detail').hidden=false;
    $('ra-detail').innerHTML=`<div class="ra-detail-head"><h3>Submission review · ${esc(r.sku)}</h3><button type="button" class="ra-btn" id="ra-close-detail">Close details</button></div>
    <div class="ra-detail-grid"><div><small>Reported physical packout</small><strong>${esc(fmtPack(r.box,r.qty))}</strong><small>${esc(r.created||'No submission date in export')}</small></div><div><small>Assigned WMS</small><strong>${esc(fmtPack(r.b.wmsBox,r.b.wmsQty))}</strong><small>${r.b.wmsBox?'Source: published packouts.json':'No WMS assignment for this SKU'}</small></div><div><small>Suggested capacity in reported box</small><strong>${esc(fmtPack(r.box,r.b.suggQty))}</strong><small>Source: published packouts.json</small></div></div>
    <dl class="ra-fact"><dt>Numerical comparison</dt><dd>${esc(compLabels[r.c])}${!r.b.wmsBox?' (WMS unavailable)':''}</dd>
    <dt>Employee observation category</dt><dd>${esc(r.report==='issue'?issueLabel(r):r.report==='confirmed'?'Confirmed by employee':'Other / unclear')}</dd>
    <dt>Employee observation</dt><dd>${esc(r.observation||'—')}</dd>
    <dt>Reason given</dt><dd>${esc(r.reason||'—')}</dd>
    <dt>Employee badge ID</dt><dd>${esc(r.employee||'Not included in CSV')}</dd>
    <dt>Form response ID</dt><dd>${esc(r.id||'—')}</dd>
    <dt>Review status (SharePoint)</dt><dd>${esc(r.review)}</dd>
    <dt>Supervisor notes</dt><dd>${esc(r.supervisorNotes||'—')}</dd>
    <dt>Reviewed by</dt><dd>${esc(r.reviewedBy||'—')}</dd>
    <dt>Reviewed on</dt><dd>${esc(r.reviewedOn||'—')}</dd></dl>
    ${r.report==='issue'?'<div class="ra-evidence"><strong>Reported issue needs independent verification.</strong> A numerical WMS or Suggested match does not establish that the recipe is feasible or that dimensions are correct.</div>':''}
    ${related}<p class="ra-muted">Numerical matches are computed from the published JSON, not from employee opinion. This interface cannot verify physical feasibility, dimensions, or write decisions back to SharePoint.</p>
    <p><strong>To save a supervisor decision:</strong> update the authorized SharePoint record. No edits are stored by this prototype.</p>`;
    $('ra-close-detail').addEventListener('click',()=>{selected=null;$('ra-detail').hidden=true});
  }
  $('ra-file').addEventListener('change',async e=>{
    const file=e.target.files?.[0];if(!file)return;
    try{if(file.size>12_000_000)throw Error('CSV exceeds 12 MB; filter the SharePoint view before exporting.');
      const text=await file.text();records=csvParse(text);selected=null;page=0;
      $('ra-status').textContent=`Loaded ${records.length} rows from ${file.name} locally. No records uploaded.`;
      render();
    }catch(err){records=[];selected=null;$('ra-status').textContent=`Import failed: ${err.message}`;render();}
  });
  $('ra-clear').addEventListener('click',()=>{records=[];selected=null;page=0;$('ra-file').value='';$('ra-status').textContent='Imported data cleared from this tab.';$('ra-detail').hidden=true;render();});
  $('ra-open-list').addEventListener('click',()=>window.open('https://lists.microsoft.com/','_blank','noopener,noreferrer'));
  for(const id of ['ra-search','ra-review','ra-comparison','ra-observation'])$(id).addEventListener(id==='ra-search'?'input':'change',()=>{page=0;selected=null;$('ra-detail').hidden=true;render()});
  $('ra-prev').addEventListener('click',()=>{page=Math.max(0,page-1);selected=null;$('ra-detail').hidden=true;render()});
  $('ra-next').addEventListener('click',()=>{page++;selected=null;$('ra-detail').hidden=true;render()});
  (async()=>{try{const r=await fetch('packouts.json',{cache:'no-cache'});if(!r.ok)throw Error('HTTP '+r.status);dataset=await r.json();if(!dataset?.items)throw Error('Missing items');if(records.length)render();}catch(e){$('ra-status').textContent='Authoritative packout JSON unavailable: '+e.message}})();
  render();
})();

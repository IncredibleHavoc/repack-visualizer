/* Repack unified UI scaffold. No live employee data capture or submission. */
(()=>{'use strict';
const $=id=>document.getElementById(id);
const tabs=[...document.querySelectorAll('[data-repack-tab]')];
const sections={packout:$('packout-main'),feedback:$('feedback-section'),audit:$('audit-section')};
function switchTab(tab,{updateHistory=true}={}){
  if(!Object.prototype.hasOwnProperty.call(sections,tab))tab='packout';
  Object.entries(sections).forEach(([key,node])=>node.hidden=key!==tab);
  tabs.forEach(button=>{const active=button.dataset.repackTab===tab;button.classList.toggle('active',active);button.setAttribute('aria-selected',String(active));button.tabIndex=active?0:-1});
  if(updateHistory){const url=new URL(location.href);if(tab==='packout')url.searchParams.delete('section');else url.searchParams.set('section',tab);history.pushState(null,'',url.pathname+url.search+url.hash)}
  if(tab==='feedback')$('feedback-sku').focus();
  if(tab==='packout')window.dispatchEvent(new Event('resize'));
}
tabs.forEach(button=>button.addEventListener('click',()=>switchTab(button.dataset.repackTab)));
window.addEventListener('popstate',()=>switchTab(new URL(location.href).searchParams.get('section')||'packout',{updateHistory:false}));
function clean(value){return String(value??'').trim().toUpperCase().replace(/[\s-]+/g,'')}
function isbn10to13(value){if(!/^[0-9]{9}[0-9X]$/.test(value))return null;let check=0;for(let i=0;i<9;i++)check+=(10-i)*Number(value[i]);check+=value[9]==='X'?10:Number(value[9]);if(check%11!==0)return null;const core='978'+value.slice(0,9);let sum=0;for(let i=0;i<12;i++)sum+=Number(core[i])*(i%2?3:1);return core+String((10-sum%10)%10)}
let record=null;
function renderSnapshot(){const data=window.repackDatasetSnapshot?.();const note=$('feedback-lookup-note');const key=clean($('feedback-sku').value);record=null;
  for(const id of ['feedback-resolved','feedback-wms','feedback-suggested','feedback-version'])$(id).textContent='—';
  if(!key){note.textContent='Scan or enter a SKU / ISBN to load its published packout baseline.';return}
  if(!data?.items){note.textContent='Published JSON is still loading or unavailable. Packout baselines cannot be verified yet.';return}
  const potential=[key,...(isbn10to13(key)?[isbn10to13(key)]:[])];
  if(potential.some(k=>(data.ambiguous||[]).includes(k))){note.textContent='Identifier is ambiguous. Enter the six-digit SKU.';return}
  let sku=potential.find(k=>Object.prototype.hasOwnProperty.call(data.items,k));
  if(!sku)sku=potential.map(k=>data.identifiers?.[k]).find(k=>k&&data.items[k]);
  if(!sku){note.textContent='No matching published SKU. Verify the identifier before proceeding.';return}
  const item=data.items[sku],wms=/^([XRZ])(\d+)$/.exec(String(item.wms_rp||'').trim().toUpperCase());
  record={sku,item,version:String(data.version||'Unversioned snapshot'),wmsBox:wms?.[1]||null,wmsQty:wms?Number(wms[2]):null};
  $('feedback-resolved').textContent=sku;
  $('feedback-wms').textContent=wms?`${wms[1]} · ${wms[2]} IPs`:'Not specified';
  $('feedback-version').textContent=record.version;
  renderSuggested();note.textContent='Baseline loaded from the published packout JSON. No employee information has been sent or saved.';
}
function renderSuggested(){if(!record)return;const b=$('feedback-box').value;const r=record.item.modes?.[b]?.suggested||record.item.b?.[b]||null;$('feedback-suggested').textContent=r?`${b} · ${r.q} IPs`:'No calculated layout'}
$('feedback-sku').addEventListener('change',renderSnapshot);
$('feedback-sku').addEventListener('input',()=>{record=null;$('feedback-resolved').textContent='—';$('feedback-wms').textContent='—';$('feedback-suggested').textContent='—'});
$('feedback-lookup').addEventListener('click',renderSnapshot);
$('feedback-box').addEventListener('change',renderSuggested);
$('feedback-form').addEventListener('submit',event=>{event.preventDefault();$('feedback-message').textContent='Live submission is intentionally disabled. Microsoft 365 identity, permissions, and a secure write endpoint must be approved first.';$('feedback-message').classList.remove('good')});
$('feedback-reset').addEventListener('click',()=>{record=null;['feedback-resolved','feedback-wms','feedback-suggested','feedback-version'].forEach(id=>$(id).textContent='—');$('feedback-message').textContent='';$('feedback-lookup-note').textContent='Scan or enter a SKU / ISBN to load its published packout baseline.'});
$('audit-refresh').addEventListener('click',()=>{$('audit-message').textContent='No authenticated SharePoint connection configured. Live records cannot be displayed.'});
const first=new URL(location.href).searchParams.get('section');switchTab(first||'packout',{updateHistory:false});
})();

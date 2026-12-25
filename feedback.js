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
const outcomeReasons={
  'Confirmed WMS':['Packed as instructed','WMS quantity verified','WMS box verified','Other'],
  'Confirmed Suggested':['Suggested quantity verified','Suggested orientation easier to pack','Suggested pattern more stable','Other'],
  'Different quantity':['Fewer IPs physically fit','More IPs physically fit','Compression too high','Product dimensions differ','Other'],
  'Different box':['Prescribed box too small','Prescribed box too large','Alternative box fits better','Prescribed box unavailable','Other'],
  'Recipe impractical':['Pattern unstable','Difficult to insert or remove items','Excessive compression','Requires damaging or bending items','Other'],
  'Measurement issue':['Item length incorrect','Item width incorrect','Item height incorrect','Box dimensions incorrect','Other'],
  'Other':['Packaging or handling concern','Product condition','Other']
};
function updateNotes(){
  const select=$('feedback-notes');const previous=select.value;
  select.replaceChildren(new Option('Select a reason (optional)',''),...(outcomeReasons[$('feedback-outcome').value]||['Other']).map(value=>new Option(value,value)));
  if([...select.options].some(option=>option.value===previous))select.value=previous;
  updateDetail();
}
function updateDetail(){$('feedback-notes-other-wrap').hidden=$('feedback-notes').value!=='Other';if($('feedback-notes').value!=='Other')$('feedback-notes-other').value=''}
function showLookup(message,ok=false){
  const result=$('feedback-lookup-result');result.hidden=false;result.classList.toggle('success',ok);
  $('feedback-lookup-note').textContent=message;
  $('feedback-lookup-detail').hidden=!ok;
}
function clearLookup(){
  record=null;$('feedback-lookup-result').hidden=true;$('feedback-lookup-detail').hidden=true;
  for(const id of ['feedback-resolved','feedback-wms','feedback-suggested','feedback-version'])$(id).textContent='—';
}
function renderSnapshot(){const data=window.repackDatasetSnapshot?.();const key=clean($('feedback-sku').value);clearLookup();
  if(!key)return;
  if(!data?.items){showLookup('Published packout data is not available yet.');return}
  const converted=isbn10to13(key);const potential=[key,...(converted?[converted]:[])];
  if(potential.some(k=>(data.ambiguous||[]).includes(k))){showLookup('Ambiguous identifier. Enter the six-digit SKU.');return}
  let sku=potential.find(k=>Object.prototype.hasOwnProperty.call(data.items,k));
  if(!sku)sku=potential.map(k=>data.identifiers?.[k]).find(k=>k&&data.items[k]);
  if(!sku){showLookup('SKU / ISBN not found in published data.');return}
  const item=data.items[sku],wms=/^([XRZ])(\d+)$/.exec(String(item.wms_rp||'').trim().toUpperCase());
  record={sku,item,version:String(data.version||'Unversioned snapshot'),wmsBox:wms?.[1]||null,wmsQty:wms?Number(wms[2]):null};
  $('feedback-resolved').textContent=sku;
  $('feedback-wms').textContent=wms?`${wms[1]} ${wms[2]}`:'—';
  $('feedback-version').textContent=record.version;
  // Default to the prescribed box only when it is a valid box type.
  if(wms)$('feedback-box').value=wms[1];
  renderSuggested();showLookup('Found',true);
}
function renderSuggested(){if(!record)return;const b=$('feedback-box').value;const r=record.item.modes?.[b]?.suggested||record.item.b?.[b]||null;$('feedback-suggested').textContent=r?`${b} ${r.q}`:'—'}
$('feedback-sku').addEventListener('change',()=>{if(clean($('feedback-sku').value)&&!record)renderSnapshot()});
$('feedback-sku').addEventListener('input',clearLookup);
$('feedback-lookup').addEventListener('click',renderSnapshot);
$('feedback-box').addEventListener('change',renderSuggested);
$('feedback-outcome').addEventListener('change',()=>{$('feedback-notes').value='';updateNotes()});
$('feedback-notes').addEventListener('change',updateDetail);
$('feedback-form').addEventListener('submit',event=>{event.preventDefault();$('feedback-message').textContent='Live submission is intentionally disabled. Microsoft 365 identity, permissions, and a secure write endpoint must be approved first.';$('feedback-message').classList.remove('good')});
$('feedback-reset').addEventListener('click',()=>{clearLookup();$('feedback-message').textContent='';setTimeout(updateNotes,0)});
updateNotes();
$('audit-refresh').addEventListener('click',()=>{$('audit-message').textContent='No authenticated SharePoint connection configured. Live records cannot be displayed.'});
const first=new URL(location.href).searchParams.get('section');switchTab(first||'packout',{updateHistory:false});
})();

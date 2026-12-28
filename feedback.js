/* Repack unified navigation and Microsoft Forms SKU prefill. No Packout renderer changes. */
(()=>{'use strict';
const $=id=>document.getElementById(id);
const tabs=[...document.querySelectorAll('[data-repack-tab]')];
const sections={packout:$('packout-main'),feedback:$('feedback-section'),audit:$('audit-section')};
const feedbackFrame=$('repack-feedback-frame');
const externalFormLink=$('feedback-open-form');
const formBase='https://forms.cloud.microsoft/Pages/ResponsePage.aspx?id=0CcDaa69Bkqlp9wX6SzdfDgktgpa4wxGpc23ChXSq7NUMVk0TDRZRE5FVU4zUllTTk5QQkRGWTNHOC4u';
const skuQuestion='r7b3a6502f3d44255a8f2533efdab0794';
let hasOpenedFeedback=false;
let frameSku=null;

function confirmedPackoutSku(){
  const viewer=$('viewer');
  const title=$('pack-title');
  if(!viewer || viewer.classList.contains('hidden') || !title)return '';
  // The title changes only after a successful Packout lookup. Never prefill unsubmitted typing.
  const match=title.textContent.match(/^SKU\s*[-–]\s*(\d{5,})\s*\(/i);
  return match?match[1]:'';
}
function urlForSku(sku,embedded){
  const url=new URL(formBase);
  if(sku)url.searchParams.set(skuQuestion,sku);
  if(embedded)url.searchParams.set('embed','true');
  return url.toString();
}
function syncFeedbackForm(){
  if(!feedbackFrame || !externalFormLink)return;
  const sku=confirmedPackoutSku();
  // Always keep the nonembedded backup link consistent with the packout selection.
  externalFormLink.href=urlForSku(sku,false);
  if(frameSku===sku)return; // Preserve in-progress answers when switching tabs.
  if(hasOpenedFeedback){
    const reload=window.confirm('The selected Packout SKU has changed. Load feedback for '+(sku||'a blank SKU')+'? This resets any unfinished form response.');
    if(!reload)return;
  }
  frameSku=sku;
  feedbackFrame.src=urlForSku(sku,true);
}
function switchTab(tab,{updateHistory=true}={}){
  if(!Object.prototype.hasOwnProperty.call(sections,tab))tab='packout';
  if(tab==='feedback')syncFeedbackForm();
  Object.entries(sections).forEach(([key,node])=>node.hidden=key!==tab);
  tabs.forEach(button=>{const active=button.dataset.repackTab===tab;button.classList.toggle('active',active);button.setAttribute('aria-selected',String(active));button.tabIndex=active?0:-1});
  if(updateHistory){const url=new URL(location.href);if(tab==='packout')url.searchParams.delete('section');else url.searchParams.set('section',tab);history.pushState(null,'',url.pathname+url.search+url.hash)}
  if(tab==='feedback')hasOpenedFeedback=true;
  if(tab==='packout'){
    window.dispatchEvent(new Event('resize'));
    // Run after the section becomes visible; also covers initial page load.
    requestAnimationFrame(()=>{
      if(!sections.packout.hidden)window.repackFocusSku?.();
    });
  }
}
tabs.forEach(button=>button.addEventListener('click',()=>switchTab(button.dataset.repackTab)));
window.addEventListener('popstate',()=>switchTab(new URL(location.href).searchParams.get('section')||'packout',{updateHistory:false}));
$('audit-refresh').addEventListener('click',()=>{$('audit-message').textContent='No authenticated SharePoint connection configured. Live records cannot be displayed.'});
const first=new URL(location.href).searchParams.get('section');switchTab(first||'packout',{updateHistory:false});
})();

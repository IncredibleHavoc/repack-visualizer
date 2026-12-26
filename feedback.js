/* Repack unified navigation. Employee feedback lives in Microsoft Forms. */
(()=>{'use strict';
const $=id=>document.getElementById(id);
const tabs=[...document.querySelectorAll('[data-repack-tab]')];
const sections={packout:$('packout-main'),feedback:$('feedback-section'),audit:$('audit-section')};
function switchTab(tab,{updateHistory=true}={}){
  if(!Object.prototype.hasOwnProperty.call(sections,tab))tab='packout';
  Object.entries(sections).forEach(([key,node])=>node.hidden=key!==tab);
  tabs.forEach(button=>{const active=button.dataset.repackTab===tab;button.classList.toggle('active',active);button.setAttribute('aria-selected',String(active));button.tabIndex=active?0:-1});
  if(updateHistory){const url=new URL(location.href);if(tab==='packout')url.searchParams.delete('section');else url.searchParams.set('section',tab);history.pushState(null,'',url.pathname+url.search+url.hash)}
  if(tab==='packout')window.dispatchEvent(new Event('resize'));
}
tabs.forEach(button=>button.addEventListener('click',()=>switchTab(button.dataset.repackTab)));
window.addEventListener('popstate',()=>switchTab(new URL(location.href).searchParams.get('section')||'packout',{updateHistory:false}));
$('audit-refresh').addEventListener('click',()=>{$('audit-message').textContent='No authenticated SharePoint connection configured. Live records cannot be displayed.'});
const first=new URL(location.href).searchParams.get('section');switchTab(first||'packout',{updateHistory:false});
})();

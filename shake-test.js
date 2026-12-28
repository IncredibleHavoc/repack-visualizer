/* Opt-in experimental motion feature. Loaded only for ?shake_test=1. */
(() => {
  'use strict';
  if (new URL(location.href).searchParams.get('shake_test') !== '1') return;
  const $ = id => document.getElementById(id);
  const style = document.createElement('style');
  style.textContent = `
    #repack-shake-test-panel{position:fixed;right:0;bottom:calc(16px + env(safe-area-inset-bottom, 0px));z-index:9000;display:flex;align-items:flex-end;width:min(294px,calc(100vw - 18px));color:#fff;font:600 13px/1.4 system-ui;transform:translateX(calc(100% - 46px));transition:transform .25s ease;box-sizing:border-box;pointer-events:none}
    #repack-shake-test-panel.shake-open{transform:translateX(0)}
    #repack-shake-test-panel button{font:inherit;cursor:pointer}
    #shake-dock{align-self:flex-end;display:flex;flex:none;align-items:center;justify-content:center;width:46px;height:58px;border:0;background:#173c56;color:#fff;padding:0;border-radius:13px 0 0 13px;box-shadow:-3px 3px 13px #001c3150;pointer-events:auto}
    #shake-dock svg{width:34px;height:38px;display:block}
    #shake-content{min-width:0;flex:1;padding:13px 12px;background:#173c56;border-radius:12px 0 0 0;box-shadow:-3px 3px 13px #001c3150;pointer-events:auto}
    #shake-content strong{display:block;font-size:15px;margin-bottom:9px}
    #shake-enable{border:0;background:white;color:#173c56;border-radius:7px;padding:10px 13px;font-weight:750}
    #shake-enable:disabled{opacity:.8}
    #shake-status{font-size:12px;margin-top:9px;font-weight:450}
    #shake-dock:focus-visible,#shake-enable:focus-visible{outline:3px solid #f2a93b;outline-offset:-2px}
    @media(prefers-reduced-motion:reduce){#repack-shake-test-panel{transition:none}}
  `;
  document.head.appendChild(style);
  const panel = document.createElement('aside');
  panel.id = 'repack-shake-test-panel';
  panel.setAttribute('aria-label','Shake-to-reset experiment');
  panel.innerHTML = `
    <button id="shake-dock" type="button" aria-expanded="false" aria-controls="shake-content" aria-label="Open shake settings" title="Shake-to-reset settings">
      <svg viewBox="0 0 40 44" fill="none" aria-hidden="true">
        <rect x="13" y="5" width="14" height="34" rx="4" stroke="currentColor" stroke-width="2.6"/>
        <path d="M18 35h4" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>
        <path d="M9 12 4 17 9 22 4 27 9 32 M31 12 36 17 31 22 36 27 31 32" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>
        <path id="shake-off-mark" d="M5 5 35 39" stroke="#ffb5ad" stroke-width="2.9" stroke-linecap="round"/>
      </svg>
    </button>
    <div id="shake-content">
      <strong>Shake-to-reset TEST</strong>
      <button id="shake-enable" type="button">Enable shake</button>
      <div id="shake-status" role="status">Not enabled. Normal scanning works without shake.</div>
    </div>
  `;
  document.body.appendChild(panel);
  const status=$('shake-status'), enable=$('shake-enable'), dock=$('shake-dock');
  const viewer=$('viewer'), main=$('packout-main');
  let enabled=false,armedAt=0,lastPeak=0,peaks=[],cooldown=0,gravity=null;
  function setOpen(open){
    panel.classList.toggle('shake-open',open);
    dock.setAttribute('aria-expanded',String(open));
    dock.setAttribute('aria-label',open?'Close shake settings':'Open shake settings');
  }
  dock.addEventListener('click',()=>setOpen(!panel.classList.contains('shake-open')));
  const activePackout=()=>!document.hidden && !main.hidden && !viewer.classList.contains('hidden') && !$('scanner-modal').open;
  function resetPackout(){
    if(!activePackout())return;
    viewer.classList.add('hidden');
    main.classList.add('scan-ready');
    $('sku-input').value='';
    $('notice').className='notice';
    $('notice').textContent='Ready for next scan.';
    const url=new URL(location.href);
    url.searchParams.delete('sku');
    history.replaceState(null,'',url.pathname+url.search+url.hash);
    // On phones do not open the software keyboard after shake reset.
    if(!window.matchMedia('(max-width: 600px)').matches)window.repackFocusSku?.();
    status.textContent='Reset complete. Ready for another scan.';
    peaks=[];
    cooldown=performance.now()+1800;
    setOpen(false);
  }
  function onMotion(event){
    if(!enabled||!activePackout()){peaks=[];return;}
    const now=performance.now();
    if(now<armedAt||now<cooldown)return;
    const a=event.acceleration;
    let magnitude=0;
    if(a && [a.x,a.y,a.z].every(Number.isFinite)){
      magnitude=Math.hypot(a.x,a.y,a.z);
    }else{
      const g=event.accelerationIncludingGravity;
      if(!g||![g.x,g.y,g.z].every(Number.isFinite))return;
      if(!gravity){gravity=[g.x,g.y,g.z];return;}
      const delta=[g.x-gravity[0],g.y-gravity[1],g.z-gravity[2]];
      gravity=gravity.map((old,i)=>old*.85+[g.x,g.y,g.z][i]*.15);
      magnitude=Math.hypot(...delta);
    }
    if(magnitude<13||now-lastPeak<120)return;
    lastPeak=now;
    peaks.push(now);
    peaks=peaks.filter(t=>now-t<1000);
    if(peaks.length>=3)resetPackout();
  }
  enable.addEventListener('click',async()=>{
    if(enabled)return;
    if(!window.DeviceMotionEvent){status.textContent='Motion sensors unavailable in this browser.';return;}
    try{
      if(typeof DeviceMotionEvent.requestPermission==='function'){
        // iOS requires this in a direct user gesture. Never request silently.
        const permission=await DeviceMotionEvent.requestPermission();
        if(permission!=='granted'){status.textContent='Motion permission was not granted.';return;}
      }
      enabled=true;
      armedAt=performance.now()+1200;
      window.addEventListener('devicemotion',onMotion,{passive:true});
      enable.textContent='Shake enabled';
      enable.disabled=true;
      $('shake-off-mark').style.display='none';
      status.textContent='Enabled. Shake while viewing a packout to reset.';
      setOpen(false);
    }catch(error){
      status.textContent='Motion access failed: '+(error?.message||'unsupported');
    }
  });
})();

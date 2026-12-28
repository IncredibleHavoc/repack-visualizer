/* Opt-in experimental motion feature. Loaded only for ?shake_test=1. */
(() => {
  'use strict';
  if (new URL(location.href).searchParams.get('shake_test') !== '1') return;
  const $ = id => document.getElementById(id);
  const style = document.createElement('style');
  style.textContent = `
    #repack-shake-test-panel{position:fixed;right:0;top:43%;z-index:9000;display:flex;width:min(294px,calc(100vw - 18px));min-height:126px;border-radius:13px 0 0 13px;background:#173c56;color:#fff;box-shadow:-3px 4px 16px #001c3150;font:600 13px/1.4 system-ui;transform:translateX(calc(100% - 46px));transition:transform .25s ease;box-sizing:border-box}
    #repack-shake-test-panel.shake-open{transform:translateX(0)}
    #repack-shake-test-panel button{font:inherit;cursor:pointer}
    #shake-dock{align-self:stretch;display:flex;flex:none;align-items:center;justify-content:center;width:46px;border:0;border-right:1px solid #ffffff35;background:transparent;color:#fff;padding:0;border-radius:13px 0 0 13px}
    #shake-dock svg{width:29px;height:29px;display:block}
    #shake-content{min-width:0;flex:1;padding:13px 12px}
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
      <svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <path d="M11 7 8 9 M21 7l3 2M7 15l-3 2m24-2 3 2M8 23l-3 3m19-3 3 3" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>
        <rect x="10" y="5" width="12" height="22" rx="3" stroke="currentColor" stroke-width="2.4"/>
        <path d="M14 23h4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
        <path id="shake-off-mark" d="M6 4 27 29" stroke="#ffb5ad" stroke-width="2.6" stroke-linecap="round"/>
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

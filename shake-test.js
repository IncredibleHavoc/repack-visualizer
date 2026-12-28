/* Experimental rapid scanning — loaded only by ?shake_test=1.
   Preserves the standard app's barcode scanner and packout renderer.
*/
(() => {
  'use strict';
  if (new URL(location.href).searchParams.get('shake_test') !== '1') return;
  const $ = id => document.getElementById(id);
  const mobile = matchMedia('(max-width: 600px)');
  // Physical gesture feature is not exposed on Windows kiosk or large screens.
  if (!mobile.matches) return;

  const onIcon = `<svg viewBox="0 0 40 44" fill="none" aria-hidden="true"><rect x="13" y="5" width="14" height="34" rx="4" stroke="currentColor" stroke-width="2.6"/><path d="M18 35h4M9 12 4 17 9 22 4 27 9 32M31 12 36 17 31 22 36 27 31 32" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const offIcon = onIcon.replace('</svg>', '<path d="M5 5 35 39" stroke="#b95454" stroke-width="3.3" stroke-linecap="round"/></svg>');
  const css=document.createElement('style');
  css.textContent = `
    #rapid-slider{position:relative;touch-action:pan-y;user-select:none;-webkit-user-select:none;height:64px;border:2px solid #8daabd;border-radius:31px;background:#d9e4ec;margin:14px 0 10px;overflow:hidden;box-shadow:inset 0 1px 4px #193b4d16;display:flex;align-items:center;justify-content:center;color:#1a405c;font:650 13px system-ui;z-index:1}
    #rapid-slider[aria-busy="true"]{opacity:.68}
    #rapid-slider .rapid-label{pointer-events:none;text-align:center;padding:0 52px;font-size:clamp(15px,3.9vw,17px);font-weight:750;line-height:1.16;max-width:100%;text-wrap:balance}
    #rapid-slider .rapid-goal{position:absolute;right:11px;top:50%;transform:translateY(-50%);height:37px;width:37px;display:grid;place-items:center;pointer-events:none}
    #rapid-slider .rapid-goal svg{width:27px;height:30px}
    #rapid-slider .rapid-thumb{position:absolute;top:3px;bottom:3px;left:3px;width:54px;border-radius:50%;display:grid;place-items:center;background:white;color:#214d6d;box-shadow:0 1px 5px #112f4c55;border:1px solid #b9cbd7;touch-action:none;cursor:grab;z-index:2;transform:translateX(var(--travel,0px))}
    #rapid-slider .rapid-thumb:focus-visible{outline:3px solid #e6a13f;outline-offset:1px}
    #rapid-slider .rapid-thumb svg{width:24px;height:24px}
    #rapid-slider.rapid-active{background:#e3eaf0}
    #rapid-slider.rapid-active .rapid-goal{right:auto;left:10px}
    #rapid-slider.rapid-active .rapid-thumb{left:auto;right:3px;transform:translateX(var(--travel,0px))}
    #rapid-slider .rapid-fill{position:absolute;inset:0 auto 0 0;width:var(--fill,0%);background:#92b0c3;opacity:.35;pointer-events:none}
    #rapid-slider.rapid-active .rapid-fill{left:auto;right:0}
    #rapid-indicator{display:none;align-items:center;justify-content:center;color:#284d6b;width:36px;height:38px;margin-left:auto;flex:none}
    #rapid-indicator svg{width:26px;height:30px}
    #rapid-message{font:550 12px/1.4 system-ui;color:#6d5360;text-align:center;min-height:0}
    #rapid-toast{position:fixed;inset:0;z-index:11000;display:none;align-items:center;justify-content:center;flex-direction:column;gap:26px;background:#102d47a8;color:#fff;text-align:center;pointer-events:none}
    #rapid-toast.rapid-show{display:flex}
    #rapid-toast .rapid-burst{background:#fff;color:#214d6d;border-radius:50%;width:154px;height:154px;display:grid;place-items:center;box-shadow:0 0 0 16px #ffffff25,0 8px 25px #0d283c55}
    #rapid-toast .rapid-burst svg{width:90px;height:104px}
    #rapid-toast .rapid-toast-text{background:white;color:#193b55;padding:15px 22px;border-radius:12px;font:750 18px/1.4 system-ui;max-width:90vw;box-shadow:0 8px 24px #0018}
    #packout-main:not(.scan-ready) #rapid-slider{margin:8px 0 8px;height:60px}
    #packout-main:not(.scan-ready) #rapid-slider .rapid-thumb{width:52px}
    @media(max-width:600px){.site-header{gap:8px} #rapid-indicator{display:flex}}
    @media(prefers-reduced-motion:reduce){#rapid-slider .rapid-thumb{transition:none}}
  `;
  document.head.append(css);

  const header=document.querySelector('.site-header');
  const indicator=document.createElement('span');
  indicator.id='rapid-indicator';
  indicator.setAttribute('role','status');
  indicator.setAttribute('aria-label','Rapid scanning off');
  indicator.innerHTML=offIcon;
  header.append(indicator);

  const slider=document.createElement('div');
  slider.id='rapid-slider';
  slider.setAttribute('role','group');
  slider.setAttribute('aria-label','Rapid scanning control');
  slider.innerHTML=`
    <span class="rapid-fill"></span>
    <span class="rapid-label">Slide for rapid scanning</span>
    <span class="rapid-goal">${onIcon}</span>
    <button class="rapid-thumb" type="button" aria-label="Slide right to enable rapid scanning">
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 12h16m-7-7 7 7-7 7" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>
    </button>`;
  const search=document.querySelector('#packout-main .search-bar');
  search.insertAdjacentElement('afterend',slider);
  const message=document.createElement('div');
  message.id='rapid-message';
  message.setAttribute('role','status');
  slider.after(message);

  const toast=document.createElement('div');
  toast.id='rapid-toast';
  toast.setAttribute('aria-live','polite');
  toast.innerHTML=`<div class="rapid-burst">${onIcon}</div><div class="rapid-toast-text">Shake to quickly go to next scan</div>`;
  document.body.append(toast);
  const thumb=slider.querySelector('.rapid-thumb');
  const label=slider.querySelector('.rapid-label');
  const goal=slider.querySelector('.rapid-goal');
  let enabled=false, activating=false, dragging=false, pointerStart=0, baseTravel=0;
  let armedAt=0,lastPeak=0,peaks=[],cooldown=0,gravity=null;

  function maximum(){return Math.max(0,slider.getBoundingClientRect().width-62)}
  function progress(px){
    slider.style.setProperty('--travel',px+'px');
    slider.style.setProperty('--fill',(Math.abs(px)/Math.max(maximum(),1)*100)+'%');
  }
  function resetThumb(){progress(0)}
  function render(){
    slider.classList.toggle('rapid-active',enabled);
    label.textContent=enabled?'Slide to disable rapid scanning':'Slide for rapid scanning';
    goal.innerHTML=enabled?offIcon:onIcon;
    thumb.setAttribute('aria-label',enabled?'Slide left to disable rapid scanning':'Slide right to enable rapid scanning');
    thumb.innerHTML=enabled
      ? '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M20 12H4m7-7-7 7 7 7" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>'
      : '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 12h16m-7-7 7 7-7 7" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    indicator.innerHTML=enabled?onIcon:offIcon;
    indicator.setAttribute('aria-label',enabled?'Rapid scanning enabled':'Rapid scanning disabled');
    resetThumb();
  }
  function showInstruction(){
    toast.classList.add('rapid-show');
    const burst=toast.querySelector('.rapid-burst');
    const target=indicator.getBoundingClientRect();
    const from=burst.getBoundingClientRect();
    const dx=target.left+target.width/2-(from.left+from.width/2);
    const dy=target.top+target.height/2-(from.top+from.height/2);
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches && burst.animate){
      burst.animate([{transform:'translate(0,0) scale(1)',opacity:1,offset:0},
                     {transform:'translate(0,0) scale(1)',opacity:1,offset:.35},
                     {transform:`translate(${dx}px,${dy}px) scale(.17)`,opacity:.15,offset:1}],
                    {duration:1600,easing:'ease-in-out'});
    }
    setTimeout(()=>toast.classList.remove('rapid-show'),1650);
  }
  function disable(){
    enabled=false;activating=false;
    window.removeEventListener('devicemotion',onMotion);
    peaks=[];gravity=null;
    message.textContent='';
    render();
  }
  function activePackout(){
    return enabled&&!document.hidden&&!$('packout-main').hidden&&!$('viewer').classList.contains('hidden')&&!$('scanner-modal').open;
  }
  function nextScan(){
    if(!activePackout())return;
    const viewer=$('viewer'), main=$('packout-main');
    viewer.classList.add('hidden');
    main.classList.add('scan-ready');
    $('sku-input').value='';
    $('sku-input').blur();
    $('notice').className='notice';
    $('notice').textContent='Ready for next scan.';
    const url=new URL(location.href);
    url.searchParams.delete('sku');
    history.replaceState(null,'',url.pathname+url.search+url.hash);
    window.scrollTo({top:0,behavior:'instant'});
    peaks=[];cooldown=performance.now()+1800;
    // Reuse the existing app camera scanner; no duplicate barcode reader.
    $('scan-button').click();
  }
  function onMotion(e){
    if(!activePackout()){peaks=[];return}
    const now=performance.now();
    if(now<armedAt||now<cooldown)return;
    const a=e.acceleration;let magnitude=0;
    if(a&&[a.x,a.y,a.z].every(Number.isFinite))magnitude=Math.hypot(a.x,a.y,a.z);
    else{
      const g=e.accelerationIncludingGravity;
      if(!g||![g.x,g.y,g.z].every(Number.isFinite))return;
      if(!gravity){gravity=[g.x,g.y,g.z];return;}
      const d=[g.x-gravity[0],g.y-gravity[1],g.z-gravity[2]];
      gravity=gravity.map((old,i)=>old*.85+[g.x,g.y,g.z][i]*.15);
      magnitude=Math.hypot(...d);
    }
    if(magnitude<13||now-lastPeak<120)return;
    lastPeak=now;peaks.push(now);peaks=peaks.filter(t=>now-t<1000);
    if(peaks.length>=3)nextScan();
  }

  // If iOS rejects a drag-release as user activation, offer a real tap.
  // This is only shown on failure and makes the next motion prompt reliable.
  let fallback;
  function showMotionFallback(){
    if(!fallback){
      fallback=document.createElement('button');
      fallback.type='button';
      fallback.textContent='Enable motion';
      fallback.style.cssText='display:block;margin:8px auto;padding:10px 18px;border:1px solid #8daabd;border-radius:9px;background:#fff;color:#214d6d;font:700 14px system-ui';
      message.after(fallback);
      fallback.addEventListener('click',()=>{
        // This handler is itself a trusted tap, so requestPermission happens
        // synchronously before anything else asynchronous.
        fallback.style.display='none';
        activate();
      });
    }
    fallback.style.display='block';
  }
  async function activate(){
    if(enabled||activating)return;
    activating=true;slider.setAttribute('aria-busy','true');
    message.textContent='Step 1/3: Checking motion permission…';
    // Request motion FIRST, synchronously in the trusted slider release.
    // iOS motion permission needs transient activation. Concurrent camera prompts
    // can consume/suppress the gesture and obscure the motion failure.
    let motionPromise;
    try{
      motionPromise=typeof DeviceMotionEvent==='undefined'
        ? Promise.resolve('unavailable')
        : typeof DeviceMotionEvent.requestPermission==='function'
          ? DeviceMotionEvent.requestPermission()
          : Promise.resolve('granted');
    }catch(error){motionPromise=Promise.reject(error);}
    let motion='unavailable', cameraOk=false;
    try{
      try{motion=await motionPromise}
      catch(error){
        const reason=error?.name==='NotAllowedError'?'Motion permission requires a direct tap.':'Motion request failed: '+(error?.message||'unknown');
        message.textContent=reason+' Use the Enable motion button below.';
        showMotionFallback();
        enabled=false;render();return;
      }
      if(motion!=='granted'){
        message.textContent='Motion permission '+(motion==='denied'?'denied':'unavailable')+'. Enable it before camera access.';
        showMotionFallback();
        enabled=false;render();return;
      }
      // No additional motion prompt is expected when a prior grant is reused.
      message.textContent='Step 2/3: Motion granted. Waiting for camera permission…';
      // After motion has been granted, request the camera separately.
      if(!navigator.mediaDevices?.getUserMedia){
        message.textContent='Camera access is not supported in this browser.';
        enabled=false;render();return;
      }
      try{
        const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});
        cameraOk=true;
        message.textContent='Step 3/3: Camera granted. Activating rapid scanning…';
        stream.getTracks().forEach(track=>track.stop());
      }catch(error){
        message.textContent='Camera request failed ('+(error?.name||'unknown')+'). Allow camera and slide again.';
        enabled=false;render();return;
      }
      if(!cameraOk){message.textContent='Camera permission was not granted.';enabled=false;render();return;}
      enabled=true;
      armedAt=performance.now()+1200;
      window.addEventListener('devicemotion',onMotion,{passive:true});
      message.textContent='';
      render();
      showInstruction();
    }catch(err){
      message.textContent='Rapid scan activation error: '+(err?.name||'Error')+': '+(err?.message||'unknown')+'. Slide to retry.';
      enabled=false;render();
    }finally{activating=false;slider.removeAttribute('aria-busy')}
  }
  thumb.addEventListener('pointerdown',e=>{
    if(activating)return;
    dragging=true;pointerStart=e.clientX;baseTravel=maximum();
    thumb.setPointerCapture(e.pointerId);
  });
  thumb.addEventListener('pointermove',e=>{
    if(!dragging)return;
    const delta=e.clientX-pointerStart;
    progress(enabled?Math.max(-baseTravel,Math.min(0,delta)):Math.min(baseTravel,Math.max(0,delta)));
  });
  thumb.addEventListener('pointerup',e=>{
    if(!dragging)return;
    dragging=false;
    const delta=e.clientX-pointerStart;
    const complete=enabled?delta<=-baseTravel*.78:delta>=baseTravel*.78;
    if(complete){if(enabled)disable();else activate()}
    else resetThumb();
  });
  thumb.addEventListener('pointercancel',()=>{dragging=false;resetThumb()});
  thumb.addEventListener('lostpointercapture',()=>{if(dragging){dragging=false;resetThumb()}});
  thumb.addEventListener('keydown',e=>{
    if(e.key==='Enter'||e.key===' '||(!enabled&&e.key==='ArrowRight')||(enabled&&e.key==='ArrowLeft')){
      e.preventDefault();if(enabled)disable();else activate();
    }
  });
  render();
})();
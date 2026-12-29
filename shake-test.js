/* Repack mobile Rapid Scanning.
   Reuses the normal camera scanner and packout renderer.
   Motion access is opt-in and requested only upon in-track confirmation.
*/
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  // Enable on mobile devices, including iPadOS's desktop-class Safari UA.
  // Never expose the gesture on the Windows touchscreen kiosk.
  const phoneWidth = matchMedia('(max-width: 600px)').matches;
  const ua = navigator.userAgent || '';
  const os = navigator.userAgentData?.platform || navigator.platform || '';
  const isWindows = /Windows|Win32|Win64|WinCE/i.test(os) || /Windows NT/i.test(ua);
  const mobileOS = /Android|iPad|iPhone|iPod/i.test(ua)
    || (/MacIntel|Macintosh/i.test(os) && navigator.maxTouchPoints > 1);
  const eligible = !isWindows && (mobileOS || (phoneWidth && navigator.maxTouchPoints > 0));
  if (!eligible) return;
  document.documentElement.classList.add('repack-mobile-device');
  if (!phoneWidth) document.documentElement.classList.add('repack-tablet');

  const onIcon = `<svg viewBox="0 0 40 44" fill="none" aria-hidden="true"><rect x="13" y="5" width="14" height="34" rx="4" stroke="currentColor" stroke-width="2.6"/><path d="M18 35h4M9 12 4 17 9 22 4 27 9 32M31 12 36 17 31 22 36 27 31 32" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const offIcon = onIcon.replace('</svg>', '<path d="M5 5 35 39" stroke="#b95454" stroke-width="3.3" stroke-linecap="round"/></svg>');
  const css=document.createElement('style');
  css.textContent = `
    #rapid-slider{position:relative;touch-action:pan-y;user-select:none;-webkit-user-select:none;height:64px;border:2px solid #8daabd;border-radius:31px;background:#d9e4ec;margin:14px 0 10px;overflow:hidden;box-shadow:inset 0 1px 4px #193b4d16;display:flex;align-items:center;justify-content:center;color:#1a405c;font:650 13px system-ui;z-index:1}
    #rapid-slider[aria-busy="true"] .rapid-confirm{opacity:.72;cursor:wait}
    #rapid-slider .rapid-label{pointer-events:none;text-align:center;padding:0 52px;font-size:clamp(15px,3.9vw,17px);font-weight:750;line-height:1.16;max-width:100%;text-wrap:balance}
    #rapid-slider.rapid-pending{background:#dcebf4;border-color:#527c9b}
    #rapid-slider.rapid-pending .rapid-label,#rapid-slider.rapid-pending .rapid-goal{visibility:hidden}
    #rapid-slider .rapid-confirm{display:none;position:absolute;left:8px;right:65px;top:6px;bottom:6px;z-index:4;border:0;border-radius:23px;background:#214d6d;color:#fff;font:800 clamp(15px,4vw,18px)/1 system-ui;letter-spacing:.01em;cursor:pointer;box-shadow:0 2px 6px #112d4960;touch-action:manipulation}
    #rapid-slider.rapid-pending .rapid-confirm{display:block}
    #rapid-slider.rapid-pending .rapid-thumb{pointer-events:none}
    #rapid-slider .rapid-confirm:focus-visible{outline:3px solid #e6a13f;outline-offset:-4px}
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
    html.repack-mobile-device .site-header{gap:8px}
    html.repack-mobile-device #rapid-indicator{display:flex}
    html.repack-tablet #rapid-slider{width:min(100%,650px);margin-left:auto;margin-right:auto}
    html.repack-tablet #rapid-message{max-width:650px;margin-left:auto;margin-right:auto}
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
    <button class="rapid-confirm" type="button">Tap To Confirm</button>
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
  const confirm=slider.querySelector('.rapid-confirm');
  const thumb=slider.querySelector('.rapid-thumb');
  const label=slider.querySelector('.rapid-label');
  const goal=slider.querySelector('.rapid-goal');
  let enabled=false, pending=false, activating=false, dragging=false, pointerStart=0, baseTravel=0;
  let armedAt=0,lastPeak=0,peaks=[],cooldown=0,gravity=null;

  function maximum(){return Math.max(0,slider.getBoundingClientRect().width-62)}
  function progress(px){
    slider.style.setProperty('--travel',px+'px');
    slider.style.setProperty('--fill',(Math.abs(px)/Math.max(maximum(),1)*100)+'%');
  }
  function resetThumb(){progress(0)}
  function render(){
    slider.classList.toggle('rapid-active',enabled);
    slider.classList.toggle('rapid-pending',pending&&!enabled);
    label.textContent=enabled?'Slide to disable rapid scanning':'Slide for rapid scanning';
    goal.innerHTML=enabled?offIcon:onIcon;
    thumb.setAttribute('aria-label',enabled?'Slide left to disable rapid scanning':'Slide right to enable rapid scanning');
    thumb.innerHTML=enabled
      ? '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M20 12H4m7-7-7 7 7 7" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>'
      : '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 12h16m-7-7 7 7-7 7" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    indicator.innerHTML=enabled?onIcon:offIcon;
    indicator.setAttribute('aria-label',enabled?'Rapid scanning enabled':'Rapid scanning disabled');
    confirm.disabled=activating;
    progress(pending&&!enabled?maximum():0);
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
    enabled=false;pending=false;activating=false;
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

  // The swipe is a confirmation stage only. Permission requests start from
  // one real click on the in-track button, which Safari can recognize as a
  // direct user gesture. A rejection leaves the button usable for a retry.
  async function activate(){
    if(enabled||activating||!pending)return;
    activating=true;
    slider.setAttribute('aria-busy','true');
    confirm.disabled=true;
    message.textContent='Requesting motion permission…';
    // No await before this call; it is inside the direct click event.
    let motionPromise;
    try{
      motionPromise=typeof DeviceMotionEvent==='undefined'
        ? Promise.resolve('unavailable')
        : typeof DeviceMotionEvent.requestPermission==='function'
          ? DeviceMotionEvent.requestPermission()
          : Promise.resolve('granted');
    }catch(error){motionPromise=Promise.reject(error);}
    try{
      let motion;
      try{motion=await motionPromise;}
      catch(error){
        message.textContent='Motion permission failed ('+(error?.name||'error')+'). Tap To Confirm to retry.';
        return;
      }
      if(motion!=='granted'){
        message.textContent='Motion '+(motion==='denied'?'permission denied':'unavailable')+'. Tap To Confirm to retry.';
        return;
      }
      message.textContent='Motion granted. Requesting camera permission…';
      if(!navigator.mediaDevices?.getUserMedia){
        message.textContent='Camera access unavailable. Tap To Confirm to retry.';
        return;
      }
      try{
        const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});
        // Stop the temporary permission probe; the normal scanner starts later.
        stream.getTracks().forEach(track=>track.stop());
      }catch(error){
        message.textContent='Camera access failed ('+(error?.name||'error')+'). Tap To Confirm to retry.';
        return;
      }
      enabled=true;
      pending=false;
      armedAt=performance.now()+1200;
      peaks=[];gravity=null;
      window.addEventListener('devicemotion',onMotion,{passive:true});
      message.textContent='';
      render();
      showInstruction();
    }catch(error){
      message.textContent='Rapid scanning error: '+(error?.message||'unknown')+'. Tap To Confirm to retry.';
    }finally{
      activating=false;
      slider.removeAttribute('aria-busy');
      confirm.disabled=false;
      render();
    }
  }
  // Safari can consume the first tap as focus after the drag's pointer capture.
  // A genuine touchend is an iOS user-activation event. Request permission
  // directly during that event, and suppress its following synthetic click.
  confirm.addEventListener('touchend',event=>{
    if(event.cancelable)event.preventDefault();
    activate();
  },{passive:false});
  // Keyboard/desktop accessibility and browsers without touch use click.
  confirm.addEventListener('click',activate);
  thumb.addEventListener('pointerdown',e=>{
    if(activating||pending)return;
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
    if(complete){
      if(enabled)disable();
      else{pending=true;message.textContent='';render();}
    }else resetThumb();
  });
  thumb.addEventListener('pointercancel',()=>{dragging=false;resetThumb()});
  thumb.addEventListener('lostpointercapture',()=>{if(dragging){dragging=false;resetThumb()}});
  thumb.addEventListener('keydown',e=>{
    if(e.key==='Enter'||e.key===' '||(!enabled&&e.key==='ArrowRight')||(enabled&&e.key==='ArrowLeft')){
      e.preventDefault();
      if(enabled)disable();
      else if(!pending){pending=true;message.textContent='';render();confirm.focus();}
      else confirm.focus();
    }
  });
  render();
})();
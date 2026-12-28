/* Optional shake-to-new-scan prototype. Only loaded for ?shake_test=1. */
(() => {
  'use strict';
  if (new URL(location.href).searchParams.get('shake_test') !== '1') return;
  const $ = id => document.getElementById(id);
  const panel = document.createElement('aside');
  panel.id = 'repack-shake-test-panel';
  panel.setAttribute('aria-label', 'Experimental shake to reset');
  panel.style.cssText = 'position:fixed;right:10px;bottom:12px;z-index:9000;max-width:min(330px,calc(100vw - 20px));background:#173c56;color:white;border-radius:12px;padding:10px;box-shadow:0 4px 16px #0005;font:600 13px/1.4 system-ui';
  panel.innerHTML = '<div style="margin-bottom:7px">Shake-to-reset TEST</div><div style="display:flex;gap:6px;flex-wrap:wrap"><button id="shake-enable" type="button" style="border:0;background:white;color:#173c56;border-radius:7px;padding:9px;font-weight:700">Enable shake</button><button id="shake-new" type="button" style="border:1px solid #fff9;background:#2b5e7b;color:white;border-radius:7px;padding:9px;font-weight:700">New Scan</button></div><div id="shake-status" role="status" style="font-size:11px;margin-top:7px;font-weight:450">Not enabled. Standard scanning is unchanged.</div>';
  document.body.appendChild(panel);
  const status = $('shake-status'), enable = $('shake-enable');
  const viewer = $('viewer'), main = $('packout-main');
  let enabled = false, armedAt = 0, lastPeak = 0, peaks = [], cooldown = 0, gravity = null;
  function activePackout() {
    return !document.hidden && !main.hidden && !viewer.classList.contains('hidden') && !$('scanner-modal').open;
  }
  function resetPackout() {
    if (!activePackout()) return;
    viewer.classList.add('hidden');
    main.classList.add('scan-ready');
    const input = $('sku-input');
    input.value = '';
    const notice = $('notice');
    notice.className = 'notice';
    notice.textContent = 'Ready for next scan.';
    const url = new URL(location.href);
    url.searchParams.delete('sku');
    history.replaceState(null, '', url.pathname + url.search + url.hash);
    window.repackFocusSku?.();
    status.textContent = 'Reset complete. Ready for another scan.';
    peaks = [];
    cooldown = performance.now() + 1800;
  }
  $('shake-new').addEventListener('click', resetPackout);
  function onMotion(event) {
    if (!enabled || !activePackout()) { peaks = []; return; }
    const now = performance.now();
    if (now < armedAt || now < cooldown) return;
    let a = event.acceleration, magnitude = 0;
    if (a && [a.x,a.y,a.z].every(Number.isFinite)) {
      magnitude = Math.hypot(a.x,a.y,a.z);
    } else {
      const g = event.accelerationIncludingGravity;
      if (!g || ![g.x,g.y,g.z].every(Number.isFinite)) return;
      if (!gravity) {gravity = [g.x,g.y,g.z]; return;}
      const delta = [g.x-gravity[0],g.y-gravity[1],g.z-gravity[2]];
      gravity = gravity.map((old,i)=>old*.85+[g.x,g.y,g.z][i]*.15);
      magnitude = Math.hypot(...delta);
    }
    if (magnitude < 13 || now-lastPeak < 120) return;
    lastPeak = now;
    peaks.push(now);
    peaks = peaks.filter(t => now-t < 1000);
    if (peaks.length >= 3) resetPackout();
  }
  enable.addEventListener('click', async () => {
    if (enabled) return;
    if (!window.DeviceMotionEvent) { status.textContent = 'Motion sensors unavailable in this browser.'; return; }
    try {
      if (typeof DeviceMotionEvent.requestPermission === 'function') {
        const permission = await DeviceMotionEvent.requestPermission();
        if (permission !== 'granted') {status.textContent='Motion permission was not granted.'; return;}
      }
      enabled = true;
      armedAt = performance.now() + 1200;
      window.addEventListener('devicemotion', onMotion, {passive:true});
      enable.textContent = 'Shake enabled';
      enable.disabled = true;
      status.textContent = 'Enabled. Open a packout, then shake deliberately to reset.';
    } catch (error) {
      status.textContent = 'Motion access failed: ' + (error?.message || 'unsupported');
    }
  });
})();
/* Repack deployment/update manager — v0.6.
   Never reads Microsoft Forms contents; protects the embedded response iframe from auto-reloads.
   GitHub Pages must publish version.json on every release.
*/
(() => {
  'use strict';
  const BUILD = '2026.12.28.31';
  const VERSION_PATH = new URL('version.json', document.baseURI).pathname;
  const SW_PATH = new URL('service-worker.js', document.baseURI).pathname;
  const KEY = 'repack-seen-build';
  const $ = id => document.getElementById(id);
  const footerVersion = $('repack-footer-version');
  if (footerVersion) footerVersion.textContent = 'v' + BUILD;
  let busy = false, pending = '', formVisited = false;

  // sessionStorage is an optimization, not a source of truth. A cache-busted
  // navigation also ensures a previous cached HTML file is not re-used.
  const seen = () => { try { return sessionStorage.getItem(KEY) || BUILD; } catch { return BUILD; } };
  const mark = x => { try { sessionStorage.setItem(KEY, x); } catch {} };
  mark(BUILD);

  const notice = document.createElement('div');
  notice.id = 'repack-update-notice';
  notice.setAttribute('role','status');
  notice.style.cssText = 'position:fixed;inset:auto 12px 12px auto;z-index:9999;max-width:min(450px,calc(100vw - 24px));padding:14px 16px;background:#244b68;color:white;border-radius:12px;box-shadow:0 8px 25px #0005;font:600 15px/1.4 system-ui;display:none;';
  notice.innerHTML = '<span id="repack-update-text">A new Repack version is available.</span> <button id="repack-update-apply" type="button" style="margin-left:8px;padding:8px 12px;font:700 14px system-ui;border:0;border-radius:7px;background:white;color:#244b68;cursor:pointer">Update</button>';
  document.body.append(notice);

  const activeFeedback = () => !$('feedback-section')?.hidden;
  // Conservative: once the form has been opened this session, do not force a
  // reload. We cannot inspect unsaved answers inside the cross-origin iframe.
  const protectDraft = () => formVisited || activeFeedback();

  function reloadTo(build) {
    if (!build) return;
    mark(build);
    const url = new URL(location.href);
    url.searchParams.set('repack_build', build);
    location.replace(url.href);
  }
  function showPending() {
    $('repack-update-text').textContent = protectDraft()
      ? 'A Repack update is ready. Finish the Microsoft Form, then select Update.'
      : 'A newer Repack version is available.';
    notice.style.display = 'block';
  }
  $('repack-update-apply').addEventListener('click', () => {
    if (protectDraft() && !confirm('Updating will restart Repack and may erase an unfinished Microsoft Form. Continue?')) return;
    reloadTo(pending);
  });

  async function check() {
    if (busy || !navigator.onLine) return;
    busy = true;
    try {
      const url = new URL(VERSION_PATH, location.origin);
      url.searchParams.set('_', String(Date.now()));
      const r = await fetch(url.href, {cache:'no-store'});
      if (!r.ok) throw Error('Version check HTTP '+r.status);
      const data = await r.json();
      if (typeof data.build !== 'string' || !/^\d{4}\.\d{2}\.\d{2}\.\d+$/.test(data.build)) throw Error('Invalid version manifest');
      if (data.build !== BUILD) {
        pending = data.build;
        if (protectDraft()) showPending();
        else reloadTo(pending);
      } else {
        notice.style.display = 'none';
      }
    } catch (err) {
      // A temporary network failure must never force a reload or claim data is current.
      console.info('Repack update check unavailable:',err);
    } finally { busy = false; }
  }

  const feedbackTab = document.querySelector('[data-repack-tab="feedback"]');
  feedbackTab?.addEventListener('click', () => { formVisited = true; }, true);
  if (new URL(location.href).searchParams.get('section') === 'feedback') formVisited = true;

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', async () => {
      try {
        const reg = await navigator.serviceWorker.register(SW_PATH, {scope:new URL('./',document.baseURI).pathname,updateViaCache:'none'});
        // Check worker updates when Repack opens, not only on browser schedule.
        await reg.update();
      } catch(err) {console.info('Repack service worker not installed:',err)}
    });
  }
  window.addEventListener('pageshow', check);
  document.addEventListener('visibilitychange', () => {if(!document.hidden) check();});
  window.addEventListener('focus', check);
  window.addEventListener('online', check);
  // In long-lived Home Screen sessions, also check on a modest interval.
  setInterval(() => {if (!document.hidden) check()}, 5*60*1000);

  // Report connection loss; do not falsely claim JSON/SharePoint data is live.
  const connection = document.createElement('div');
  connection.setAttribute('role','status');
  connection.textContent = 'Offline — current packout data and feedback submissions may be unavailable.';
  connection.style.cssText = 'display:none;position:fixed;top:0;left:0;right:0;z-index:9998;background:#7e3f27;color:white;text-align:center;padding:8px 15px;font:600 14px system-ui';
  document.body.append(connection);
  const updateOnline = () => connection.style.display = navigator.onLine ? 'none':'block';
  window.addEventListener('online',updateOnline);
  window.addEventListener('offline',updateOnline);
  updateOnline();
})();

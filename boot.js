// ASCEND boot script (classic, runs first). Applies the theme before paint, records load errors,
// and — if the app hasn't started after a few seconds — shows a diagnostic screen instead of
// an endless "Loading" message. Contains no personal data.
(function () {
  try {
    var t = localStorage.getItem('ascend.theme'), a = localStorage.getItem('ascend.accent');
    if (t) document.documentElement.setAttribute('data-theme', t);
    if (a) document.documentElement.setAttribute('data-accent', a);
  } catch (e) { /* storage unavailable */ }

  var errors = [];
  window.ascendBootErrors = errors;
  window.addEventListener('error', function (e) {
    var target = e.target;
    if (target && target !== window && (target.src || target.href)) errors.push('Failed to load ' + (target.src || target.href));
    else if (e.message) errors.push(e.message + (e.filename ? ' (' + e.filename.split('/').pop() + ':' + e.lineno + ')' : ''));
  }, true);
  window.addEventListener('unhandledrejection', function (e) { errors.push('Unhandled: ' + (e.reason && e.reason.message || e.reason)); });

  var FILES = ['ascend.js', 'ascend.css', 'manifest.webmanifest', 'service-worker.js', 'icon-192.png'];

  function el(tag, text, style) { var n = document.createElement(tag); if (text) n.textContent = text; if (style) n.setAttribute('style', style); return n; }

  function resetAndReload() {
    var jobs = [];
    if (navigator.serviceWorker && navigator.serviceWorker.getRegistrations) jobs.push(navigator.serviceWorker.getRegistrations().then(function (rs) { return Promise.all(rs.map(function (r) { return r.unregister(); })); }));
    if (window.caches) jobs.push(caches.keys().then(function (ks) { return Promise.all(ks.map(function (k) { return caches.delete(k); })); }));
    // Your records (IndexedDB) are NOT touched — only cached app files.
    Promise.all(jobs).catch(function () {}).then(function () { location.replace(location.pathname + '?r=' + Date.now()); });
  }

  function showDiagnostics(stage) {
    var view = document.getElementById('view');
    if (!view) return;
    view.innerHTML = '';
    var box = el('div', '', 'max-width:560px;margin:8vh auto 0;padding:0 4px;font-size:15px;line-height:1.45');
    box.appendChild(el('h2', 'ASCEND didn’t start', 'margin:0 0 8px'));
    box.appendChild(el('p', stage === 'db'
      ? 'The app loaded, but the on-device database isn’t responding. Close other ASCEND tabs, make sure you are not in Private Browsing, then force-quit Safari (or the Home Screen app) and reopen.'
      : 'The app’s code didn’t load. This almost always means a file is missing from the GitHub repository or is in the wrong folder.', 'color:#94A3B8'));
    var list = el('ul', '', 'padding-left:18px;margin:10px 0');
    box.appendChild(el('b', 'File check:'));
    box.appendChild(list);
    FILES.forEach(function (f) {
      var li = el('li', f + ' … checking');
      list.appendChild(li);
      fetch(f + '?check=' + Date.now(), { cache: 'no-store' }).then(function (r) {
        li.textContent = f + ' — ' + (r.ok ? 'OK' : 'MISSING (HTTP ' + r.status + ')');
        if (!r.ok) li.style.color = '#D65A5A';
      }).catch(function () { li.textContent = f + ' — could not check (offline?)'; });
    });
    if (errors.length) {
      box.appendChild(el('b', 'Errors:'));
      var ul = el('ul', '', 'padding-left:18px;margin:6px 0 10px;color:#E5A84B;font-size:13px;word-break:break-word');
      errors.slice(0, 8).forEach(function (m) { ul.appendChild(el('li', m)); });
      box.appendChild(ul);
    }
    box.appendChild(el('p', 'Page: ' + location.href, 'font-size:12px;color:#6B7A90;word-break:break-all;margin:4px 0'));
    box.appendChild(el('p', 'Browser: ' + navigator.userAgent, 'font-size:12px;color:#6B7A90;word-break:break-all;margin:4px 0 14px'));
    var btn = el('button', 'Clear cached app files and reload', 'min-height:44px;padding:0 16px;border-radius:10px;border:0;background:#C9A45C;color:#0B0F14;font:inherit;font-weight:650;width:100%');
    btn.addEventListener('click', resetAndReload);
    box.appendChild(btn);
    box.appendChild(el('p', 'This does not delete your records. A screenshot of this screen is enough to diagnose the problem.', 'font-size:13px;color:#6B7A90;margin-top:10px'));
    view.appendChild(box);
  }

  setTimeout(function () {
    if (!window.ascendBooted) showDiagnostics('code');
    else if (!window.ascendReady) setTimeout(function () { if (!window.ascendReady) showDiagnostics('db'); }, 6000);
  }, 7000);
})();

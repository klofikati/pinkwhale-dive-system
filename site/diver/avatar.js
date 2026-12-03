/* Small round "My diver profile" button for the logbook and dive map pages.
   Read-only: reads the profile from localStorage and the photo from the existing
   pwc-diver-media database. It never creates or changes any database or saved data. */
(function () {
  'use strict';
  if (document.getElementById('pwcAvatar')) return;
  var p = null;
  try { p = JSON.parse(localStorage.getItem('pwc_diver_profile_v1') || 'null'); } catch (e) { p = null; }
  var per = (p && p.personal) || {};
  var first = String(per.firstName || '').trim(), last = String(per.lastName || '').trim();
  var initials = ((first[0] || '') + (last[0] || '')).toUpperCase();
  var a = document.createElement('a');
  a.id = 'pwcAvatar'; a.href = '/diver/';
  a.setAttribute('aria-label', 'My diver profile');
  a.title = first ? 'My diver profile (' + first + ')' : 'My diver profile';
  a.className = 'notranslate';
  a.innerHTML = '<span class="pwcav-in">' + (initials ? initials.replace(/[<>&"]/g, '') : '🤿') + '</span>';
  var st = document.createElement('style');
  st.textContent = '#pwcAvatar{position:fixed;top:calc(10px + env(safe-area-inset-top,0px));right:12px;z-index:900;width:46px;height:46px;border-radius:50%;background:#F21D81;border:3px solid #fff;box-shadow:0 4px 14px rgba(4,6,38,.35);display:flex;align-items:center;justify-content:center;overflow:hidden;text-decoration:none;color:#fff;font:700 16px/1 system-ui,sans-serif}#pwcAvatar img{width:100%;height:100%;object-fit:cover}#pwcAvatar:focus-visible{outline:3px solid #0487D9;outline-offset:2px}.pwcav-in{font-size:18px}@media(min-width:900px){#pwcAvatar{top:76px;right:20px;width:52px;height:52px}}@media print{#pwcAvatar{display:none}}';
  document.head.appendChild(st);
  document.body.appendChild(a);
  var id = per.photoMediaId;
  if (!id || !window.indexedDB || !indexedDB.databases) return;
  indexedDB.databases().then(function (list) {
    if (!list.some(function (d) { return d.name === 'pwc-diver-media'; })) return; // never create it
    var r = indexedDB.open('pwc-diver-media');
    r.onupgradeneeded = function () { try { r.transaction.abort(); } catch (e) {} };
    r.onsuccess = function () {
      var db = r.result;
      try {
        var g = db.transaction('images', 'readonly').objectStore('images').get(id);
        g.onsuccess = function () {
          db.close();
          if (g.result && g.result.blob) { var img = new Image(); img.alt = ''; img.src = URL.createObjectURL(g.result.blob); a.innerHTML = ''; a.appendChild(img); }
        };
        g.onerror = function () { db.close(); };
      } catch (e) { db.close(); }
    };
  }).catch(function () {});
})();

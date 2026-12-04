/* Date format setting for the Diver Profile (day first by default).
   Phones show <input type="date"> in their own system format, which can't be changed,
   so each date field becomes a simple text field in the format the diver picks.
   Saved data keeps the same ISO format (YYYY-MM-DD) as before: nothing in stored data changes. */
(function () {
  'use strict';
  var KEY = 'pwc_date_format';
  var FORMATS = { dmy: 'DD/MM/YYYY', mdy: 'MM/DD/YYYY', ymd: 'YYYY-MM-DD' };
  var nativeValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
  var fields = [];

  function order() { var v; try { v = localStorage.getItem(KEY); } catch (e) {} return FORMATS[v] ? v : 'dmy'; }
  function pad(n) { return String(n).padStart(2, '0'); }
  function fmt(iso, o) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
    if (!m) return iso || '';
    o = o || order();
    return o === 'ymd' ? iso : o === 'mdy' ? m[2] + '/' + m[3] + '/' + m[1] : m[3] + '/' + m[2] + '/' + m[1];
  }
  /* Returns ISO date, '' for empty, or null when it can't be understood. */
  function parse(text, o) {
    text = String(text || '').trim();
    if (!text) return '';
    o = o || order();
    var p = text.split(/[^0-9]+/).filter(Boolean);
    if (p.length !== 3) return null;
    var y, m, d;
    if (o === 'ymd' || p[0].length === 4) { y = p[0]; m = p[1]; d = p[2]; }
    else if (o === 'mdy') { m = p[0]; d = p[1]; y = p[2]; }
    else { d = p[0]; m = p[1]; y = p[2]; }
    if (y.length === 2) y = (Number(y) > (new Date().getFullYear() % 100) ? '19' : '20') + y;
    y = Number(y); m = Number(m); d = Number(d);
    var dt = new Date(Date.UTC(y, m - 1, d));
    if (y < 1900 || y > 2100 || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
    return y + '-' + pad(m) + '-' + pad(d);
  }

  function enhance(input) {
    var form = input.form;
    var vis = document.createElement('input');
    vis.type = 'text';
    vis.inputMode = 'numeric';
    vis.autocomplete = input.name === 'birthDate' ? 'bday' : 'off';
    vis.className = 'date-text';
    vis.setAttribute('aria-label', (input.closest('label') ? input.closest('label').firstChild.textContent : 'Date').trim());
    input.type = 'hidden';
    input.insertAdjacentElement('afterend', vis);
    function show() { vis.value = fmt(nativeValue.get.call(input)); vis.placeholder = FORMATS[order()]; vis.setCustomValidity(''); }
    Object.defineProperty(input, 'value', {
      configurable: true,
      get: function () { return nativeValue.get.call(input); },
      set: function (v) { nativeValue.set.call(input, v == null ? '' : v); show(); }
    });
    vis.addEventListener('input', function () {
      var iso = parse(vis.value);
      if (iso === null) { vis.setCustomValidity('Please use ' + FORMATS[order()]); return; }
      vis.setCustomValidity('');
      nativeValue.set.call(input, iso);
    });
    vis.addEventListener('blur', function () { if (parse(vis.value) !== null) show(); else vis.reportValidity(); });
    // A hidden field keeps its value on form.reset(), so clear it ourselves.
    if (form) form.addEventListener('reset', function () { nativeValue.set.call(input, ''); show(); });
    show();
    fields.push(show);
  }

  function chooser() {
    var bd = document.querySelector('input[name="birthDate"] + .date-text');
    var host = bd ? bd.closest('label') : null;
    var wrap = document.createElement('label');
    wrap.className = 'date-format-choice';
    wrap.innerHTML = 'Date format <select id="dateFormat">' + Object.keys(FORMATS).map(function (k) {
      return '<option value="' + k + '">' + FORMATS[k] + (k === 'dmy' ? ' (day first)' : k === 'mdy' ? ' (month first)' : '') + '</option>';
    }).join('') + '</select>';
    if (host) host.insertAdjacentElement('afterend', wrap); else return;
    var sel = wrap.querySelector('select');
    sel.value = order();
    sel.addEventListener('change', function () {
      try { localStorage.setItem(KEY, sel.value); } catch (e) {}
      fields.forEach(function (f) { f(); });
      document.dispatchEvent(new CustomEvent('pwc-date-format'));
    });
  }

  window.PWC_DATE = { fmt: fmt, parse: parse, order: order, formats: FORMATS };
  Array.prototype.forEach.call(document.querySelectorAll('input[type="date"]'), enhance);
  chooser();
})();

/* Shared dive-system date and unit primitives.
   Conversion functions are intentionally small and preserve existing rounding policy at call sites. */
(function () {
  "use strict";
  function todayISO(now) {
    var d = now instanceof Date ? now : (now == null ? new Date() : new Date(now));
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  }
  function toMeters(value, unit) { return unit === "ft" ? value * 0.3048 : value; }
  function toFeet(value, unit) { return unit === "m" ? value / 0.3048 : value; }
  function toBar(value, unit) { return unit === "psi" ? value / 14.5038 : value; }
  function toPsi(value, unit) { return unit === "bar" ? value * 14.5038 : value; }
  /* Date display, same rules as /diver/dates.js: stored dates stay ISO (YYYY-MM-DD); only the display changes.
     Order comes from localStorage "pwc_date_format": dmy (default), mdy or ymd. Non-ISO input is returned unchanged. */
  var DATE_ORDERS = { dmy: 1, mdy: 1, ymd: 1 };
  function dateOrder() { var v; try { v = localStorage.getItem("pwc_date_format"); } catch (e) {} return DATE_ORDERS[v] ? v : "dmy"; }
  function formatDate(iso, order) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso == null ? "" : iso));
    if (!m) return iso == null ? "" : String(iso);
    var o = DATE_ORDERS[order] ? order : dateOrder();
    return o === "ymd" ? m[0] : o === "mdy" ? m[2] + "/" + m[3] + "/" + m[1] : m[3] + "/" + m[2] + "/" + m[1];
  }
  window.PWDCore = window.PWDCore || {};
  window.PWDCore.formats = {
    todayISO: todayISO,
    toMeters: toMeters, toFeet: toFeet, toBar: toBar, toPsi: toPsi,
    dateOrder: dateOrder, formatDate: formatDate
  };
})();
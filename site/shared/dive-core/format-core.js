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
  window.PWDCore = window.PWDCore || {};
  window.PWDCore.formats = {
    todayISO: todayISO,
    toMeters: toMeters, toFeet: toFeet, toBar: toBar, toPsi: toPsi
  };
})();
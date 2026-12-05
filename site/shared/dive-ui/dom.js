/* Pinkwhale Dive UI primitives shared by the PWC logbook/map and standalone app.
   Keep this module presentation-only: no storage, backup, or dive-domain logic. */
(function (w) {
  "use strict";
  function escapeHtml(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  w.PWDUI = w.PWDUI || {};
  w.PWDUI.escapeHtml = escapeHtml;
})(window);

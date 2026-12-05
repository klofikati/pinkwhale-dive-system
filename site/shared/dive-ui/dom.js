/* Pinkwhale Dive UI primitives shared by the PWC logbook/map and standalone app.
   Keep this module presentation-only: no storage, backup, or dive-domain logic. */
(function (w) {
  "use strict";
  function escapeHtml(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function createScope(root) {
    if (!root || typeof root.querySelector !== "function" || typeof root.addEventListener !== "function") {
      throw new TypeError("A DOM root element is required");
    }
    var disposers = [], destroyed = false;
    function byId(id) {
      if (destroyed) return null;
      id = String(id);
      return root.id === id ? root : root.querySelector("#" + id);
    }
    function listen(target, type, handler, options) {
      if (destroyed) throw new Error("This screen scope has been destroyed");
      var el = target || root;
      if (!el || typeof el.addEventListener !== "function") throw new TypeError("An event target is required");
      el.addEventListener(type, handler, options);
      var active = true;
      function dispose() {
        if (!active) return;
        active = false;
        el.removeEventListener(type, handler, options);
      }
      disposers.push(dispose);
      return dispose;
    }
    function destroy() {
      if (destroyed) return;
      destroyed = true;
      while (disposers.length) disposers.pop()();
    }
    return { root: root, byId: byId, listen: listen, destroy: destroy, isDestroyed: function () { return destroyed; } };
  }
  w.PWDUI = w.PWDUI || {};
  w.PWDUI.escapeHtml = escapeHtml;
  w.PWDUI.createScope = createScope;
})(window);

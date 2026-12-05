(function () {
  "use strict";
  var view = document.getElementById("dive-view");
  var message = document.getElementById("dive-message");
  var warning = document.getElementById("dive-ios-warning");
  var connection = document.getElementById("dive-connection");
  var installButton = document.getElementById("dive-install");
  var navButtons = Array.prototype.slice.call(document.querySelectorAll(".dive-nav [data-view]"));
  var activeController = null, activeStyle = null, activeView = null, requestNo = 0;
  var templates = Object.create(null), installPrompt = null;

  function setMessage(text) {
    message.textContent = text || "";
    message.hidden = !text;
  }
  function setActive(name) {
    activeView = name;
    navButtons.forEach(function (b) {
      if (b.getAttribute("data-view") === name) b.setAttribute("aria-current", "page");
      else b.removeAttribute("aria-current");
    });
  }
  function setTheme(value) {
    var v = value || "auto", dark = v === "dark" || (v === "auto" && window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches);
    if (dark) document.documentElement.setAttribute("data-theme", "dark");
    else document.documentElement.removeAttribute("data-theme");
    try { localStorage.setItem("pwc-theme", v); } catch (e) {}
    document.querySelectorAll("[data-dive-theme]").forEach(function (b) {
      b.setAttribute("aria-pressed", b.getAttribute("data-dive-theme") === v ? "true" : "false");
    });
  }
  function clearActiveScreen() {
    if (activeController && activeController.destroy) activeController.destroy();
    activeController = null;
    if (activeStyle) activeStyle.remove();
    activeStyle = null;
    view.replaceChildren();
  }
  function placeholder(name) {
    clearActiveScreen();
    setActive(name);
    if (name === "profile") {
      view.innerHTML = '<section class="dive-placeholder"><h1>My diver profile</h1><p>Your profile and certification records are still available in the existing Diver Profile area. Profile integration into this app is the next stage.</p><a href="/diver/">Open current diver profile</a></section>';
      return;
    }
    view.innerHTML = '<section class="dive-placeholder"><h1>Settings</h1><p>Appearance is shared with the Pinkwhale site. Your choice is stored locally on this device.</p><div class="dive-settings-row" aria-label="Appearance"><button type="button" data-dive-theme="auto">System</button><button type="button" data-dive-theme="light">Light</button><button type="button" data-dive-theme="dark">Dark</button></div><p>Logbook units, backup and restore remain available from <b>Log → Backup and tools</b>. Map backup is available from the Map screen.</p></section>';
    setTheme((function () { try { return localStorage.getItem("pwc-theme") || "auto"; } catch (e) { return "auto"; } })());
    view.querySelectorAll("[data-dive-theme]").forEach(function (b) {
      b.addEventListener("click", function () { setTheme(b.getAttribute("data-dive-theme")); });
    });
  }
  function fetchTemplate(name) {
    if (templates[name]) return Promise.resolve(templates[name]);
    var url = name === "log" ? "/logbook/" : "/divemap/";
    var selector = name === "log" ? "#lb" : "#dm";
    return fetch(url).then(function (r) {
      if (!r.ok) throw new Error("Could not load the " + (name === "log" ? "logbook" : "dive map") + " screen (" + r.status + ").");
      return r.text();
    }).then(function (html) {
      var doc = new DOMParser().parseFromString(html, "text/html");
      var root = doc.querySelector(selector), style = doc.querySelector("main style");
      if (!root) throw new Error("The shared screen template is missing " + selector + ".");
      var result = { html: root.outerHTML, css: style ? style.textContent : "" };
      templates[name] = result;
      return result;
    });
  }
  function loadScreen(name) {
    var seq = ++requestNo;
    clearActiveScreen();
    setActive(name);
    setMessage("Loading " + (name === "log" ? "logbook" : "dive map") + "…");
    return fetchTemplate(name).then(function (t) {
      if (seq !== requestNo) return;
      if (t.css) {
        activeStyle = document.createElement("style");
        activeStyle.id = "dive-screen-style";
        activeStyle.textContent = t.css;
        document.head.appendChild(activeStyle);
      }
      var template = document.createElement("template");
      template.innerHTML = t.html;
      var root = template.content.firstElementChild;
      if (!root) throw new Error("The shared screen could not be mounted.");
      view.appendChild(root);
      activeController = name === "log" ? window.PWDUI.mountLogbook(root) : window.PWDUI.mountMap(root);
      setMessage("");
    }).catch(function (e) {
      if (seq !== requestNo) return;
      setMessage((e && e.message) || "This screen could not be loaded. Connect once to download it for offline use.");
      view.innerHTML = '<section class="dive-placeholder"><h1>Screen unavailable</h1><p>Connect to the internet once, then reopen this screen. Your local dive data has not been changed.</p></section>';
    });
  }
  function showView(name) {
    if (name === "profile" || name === "settings") {
      requestNo++;
      placeholder(name);
    } else {
      loadScreen(name === "map" ? "map" : "log");
    }
    var query = name === "log" ? "" : "?view=" + encodeURIComponent(name);
    try { history.replaceState(null, "", "/dive/" + query); } catch (e) {}
  }

  navButtons.forEach(function (b) {
    b.addEventListener("click", function () { showView(b.getAttribute("data-view")); });
  });
  view.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a[href]");
    if (!a) return;
    var u;
    try { u = new URL(a.href, location.href); } catch (x) { return; }
    if (u.origin !== location.origin) return;
    if (u.pathname === "/logbook/" || u.pathname === "/divemap/") {
      e.preventDefault();
      showView(u.pathname === "/divemap/" ? "map" : "log");
    } else if (u.pathname === "/diver/") {
      e.preventDefault();
      showView("profile");
    }
  });

  function updateConnection() {
    connection.textContent = navigator.onLine ? "On this device" : "Offline";
    connection.setAttribute("aria-label", navigator.onLine ? "Local-first app" : "Offline mode");
  }
  window.addEventListener("online", updateConnection);
  window.addEventListener("offline", updateConnection);
  updateConnection();

  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault();
    installPrompt = e;
    installButton.hidden = false;
  });
  installButton.addEventListener("click", function () {
    if (!installPrompt) return;
    installPrompt.prompt();
    installPrompt.userChoice.finally(function () {
      installPrompt = null;
      installButton.hidden = true;
    });
  });

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("/dive/sw.js", { scope: "/dive/" }).catch(function () {
      setMessage("Offline support could not be enabled. You can still use the app while online.");
    });
  }

  (function checkIOSStorage() {
    var ios = /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    var standalone = navigator.standalone === true || (window.matchMedia && matchMedia("(display-mode: standalone)").matches);
    if (!ios || !standalone || !window.PWDCore || !PWDCore.logbook) return;
    PWDCore.logbook.readExisting().then(function (r) {
      if (r && r.missing) {
        warning.textContent = "On iPhone and iPad, Safari and an installed Home Screen app can have separate storage. If your dives are missing here, export a logbook backup from Safari and restore it in this app.";
        warning.hidden = false;
      }
    }).catch(function () {});
  })();

  var initial = new URLSearchParams(location.search).get("view") || "log";
  showView(["log", "map", "profile", "settings"].indexOf(initial) >= 0 ? initial : "log");
})();

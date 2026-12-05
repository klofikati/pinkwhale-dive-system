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
  function localJson(key) {
    try { return JSON.parse(localStorage.getItem(key) || "null"); } catch (e) { return null; }
  }
  function renderProfile() {
    clearActiveScreen();
    setActive("profile");
    var data = localJson("pwc_diver_profile_v1") || {};
    var personal = data.personal || {};
    var name = [personal.preferredName || personal.firstName, personal.lastName].filter(Boolean).join(" ") || "Name not set";
    var diverId = data.meta && data.meta.diverId || "Not set up yet";
    /* Same filter as /diver/ normalize(): only plain objects count. A broken entry must never blank the screen. */
    var qualifications = (Array.isArray(data.certifications) ? data.certifications : []).filter(function (c) {
      return c && typeof c === "object" && !Array.isArray(c);
    });
    /* Date order (owner's brief): newest first, undated last; stored order breaks ties. Display only, nothing is saved. */
    qualifications = qualifications.map(function (c, i) { return { c: c, i: i }; }).sort(function (x, y) {
      var a = /^\d{4}-\d{2}-\d{2}$/.test(x.c.issueDate || "") ? x.c.issueDate : "", b = /^\d{4}-\d{2}-\d{2}$/.test(y.c.issueDate || "") ? y.c.issueDate : "";
      if (a !== b) return !a ? 1 : !b ? -1 : (a < b ? 1 : -1);
      return x.i - y.i;
    }).map(function (x) { return x.c; });
    var fmtDate = window.PWDCore && PWDCore.formats && PWDCore.formats.formatDate ? PWDCore.formats.formatDate : function (d) { return d; };
    var incomplete = 0;
    var certMarkup = qualifications.length ? qualifications.map(function (cert) {
      if (!cert.agency || !cert.qualification) incomplete++;
      var agencyLabel = cert.agency === "Other" && String(cert.agencyOther || "").trim() ? String(cert.agencyOther).trim() : cert.agency;
      var agency = PWDUI.escapeHtml(agencyLabel || "Agency not set");
      var qualification = PWDUI.escapeHtml(cert.qualification || "Qualification details incomplete");
      var date = cert.issueDate ? PWDUI.escapeHtml(fmtDate(cert.issueDate)) : "";
      var centre = cert.centre ? PWDUI.escapeHtml(cert.centre) : "";
      var pending = cert.status === "pending";
      /* Same words as /diver/: nothing here is verified, and no review process is promised. */
      var status = pending ? "Evidence available · not reviewed yet" : "Self-declared · not verified";
      return '<article class="dive-cert-card"><div class="dive-cert-agency">' + agency + '</div><div class="dive-cert-details"><h3>' + qualification + '</h3><p>' + [date, centre].filter(Boolean).join(" · ") + '</p><span class="dive-cert-status ' + (pending ? "pending" : "self") + '">' + status + '</span></div></article>';
    }).join("") : '<p class="dive-cert-empty">No qualifications added yet. You can add certifications from different training agencies in your full profile.</p>';
    if (incomplete) certMarkup += '<p class="dive-profile-note dive-cert-fix">' + incomplete + (incomplete === 1 ? ' qualification is' : ' qualifications are') + ' missing the agency or name. Open your full profile to complete ' + (incomplete === 1 ? 'it' : 'them') + '.</p>';
    view.innerHTML = '<section class="dive-placeholder"><h1>My diver profile</h1><div class="dive-profile-summary"><div><span>Display name</span><b>' + PWDUI.escapeHtml(name) + '</b></div><div><span>Diver ID</span><b>' + PWDUI.escapeHtml(diverId) + '</b></div><div><span>Qualifications</span><b>' + qualifications.length + '</b></div></div><h2>My qualifications</h2><div class="dive-cert-list">' + certMarkup + '</div><p>Your full profile, certification records and documents remain stored locally on this device.</p><p class="dive-profile-note">Qualifications are shown as self-declared or awaiting review. This app does not mark a certification as verified.</p><a href="/diver/" target="_blank" rel="noopener">Manage profile and certifications</a></section>';
  }
  function renderSettings() {
    clearActiveScreen();
    setActive("settings");
    var theme = "auto", dateFormat = "dmy";
    try { theme = localStorage.getItem("pwc-theme") || "auto"; dateFormat = localStorage.getItem("pwc_date_format") || "dmy"; } catch (e) {}
    view.innerHTML = '<section class="dive-placeholder"><h1>Settings</h1><h2>Appearance</h2><div class="dive-settings-row" aria-label="Appearance"><button type="button" data-dive-theme="auto">System</button><button type="button" data-dive-theme="light">Light</button><button type="button" data-dive-theme="dark">Dark</button></div><h2>Date format</h2><label class="dive-field">Display dates as<select id="dive-date-format"><option value="dmy">DD/MM/YYYY</option><option value="mdy">MM/DD/YYYY</option><option value="ymd">YYYY-MM-DD</option></select></label><h2>Logbook units for new dives</h2><form id="dive-settings-form"><div class="dive-unit-grid"><label>Depth<select name="depth"><option>m</option><option>ft</option></select></label><label>Pressure<select name="press"><option>bar</option><option>psi</option></select></label><label>Temperature<select name="temp"><option>C</option><option>F</option></select></label><label>Weight<select name="weight"><option>kg</option><option>lb</option></select></label></div><p class="dive-settings-note">Each existing dive keeps the units it was recorded in. These defaults apply to new dives.</p><p class="dive-settings-note">Name and certification details are managed in your Diver Profile to avoid duplicate copies.</p><button class="dive-save-settings" type="submit">Save settings</button><p id="dive-settings-status" role="status" aria-live="polite"></p></form><h2>Privacy and backup</h2><p>Your logbook and map stay on this device. Use the Log and Map screens to export or restore their existing backup files.</p></section>';
    setTheme(theme);
    var dateSelect = view.querySelector("#dive-date-format");
    dateSelect.value = ["dmy", "mdy", "ymd"].indexOf(dateFormat) >= 0 ? dateFormat : "dmy";
    view.querySelectorAll("[data-dive-theme]").forEach(function (b) {
      b.addEventListener("click", function () { setTheme(b.getAttribute("data-dive-theme")); });
    });
    var form = view.querySelector("#dive-settings-form");
    var status = view.querySelector("#dive-settings-status");
    var unitsDefault = { depth: "m", press: "bar", temp: "C", weight: "kg" };
    window.PWDCore.logbook.openDB().then(function () {
      return window.PWDCore.logbook.kvGet("kv", "db");
    }).then(function (db) {
      if (activeView !== "settings") return;
      var units = db && db.settings && db.settings.units || unitsDefault;
      Object.keys(unitsDefault).forEach(function (key) {
        if (form.elements[key]) form.elements[key].value = units[key] || unitsDefault[key];
      });
    }).catch(function () {
      if (activeView === "settings") status.textContent = "Current units could not be read. Defaults are shown.";
    });
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      status.textContent = "Saving…";
      window.PWDCore.logbook.openDB().then(function () {
        return window.PWDCore.logbook.kvGet("kv", "db");
      }).then(function (db) {
        if (!db || typeof db !== "object" || Array.isArray(db)) {
          db = {
            app: "pinkwhale-logbook", v: 1,
            settings: { units: unitsDefault, name: "", cert: "", certNo: "", priorDives: 0, priorHours: 0, lastBackup: null, changes: 0 },
            dives: []
          };
        } else {
          db.app = db.app || "pinkwhale-logbook";
          db.v = db.v || 1;
          if (!db.settings || typeof db.settings !== "object" || Array.isArray(db.settings)) db.settings = {};
          if (!Array.isArray(db.dives)) db.dives = [];
        }
        db.settings.units = {
          depth: form.elements.depth.value,
          press: form.elements.press.value,
          temp: form.elements.temp.value,
          weight: form.elements.weight.value
        };
        db.settings.changes = (db.settings.changes || 0) + 1;
        return window.PWDCore.logbook.kvPut("kv", "db", db);
      }).then(function (saved) {
        if (!saved) throw new Error("The logbook settings could not be written.");
        localStorage.setItem("pwc_date_format", dateSelect.value);
        status.textContent = window.PWDCore.logbook.usingMemory()
          ? "Saved for this session, but browser storage is unavailable. Export a backup before leaving."
          : "Saved on this device.";
      }).catch(function (error) {
        status.textContent = (error && error.message) || "Settings could not be saved. Check device storage.";
      });
    });
  }
  function placeholder(name) {
    if (name === "profile") renderProfile();
    else renderSettings();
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
    if (a.target === "_blank") return;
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

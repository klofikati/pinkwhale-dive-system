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
    view.innerHTML = '<section class="dive-placeholder"><h1>Settings</h1><h2>You</h2><p class="dive-settings-note" id="dive-role-line"></p><button type="button" class="dive-link-btn" id="dive-rerun-setup">Run the 1-minute setup again</button><h2>Appearance</h2><div class="dive-settings-row" aria-label="Appearance"><button type="button" data-dive-theme="auto">System</button><button type="button" data-dive-theme="light">Light</button><button type="button" data-dive-theme="dark">Dark</button></div><h2>Date format</h2><label class="dive-field">Display dates as<select id="dive-date-format"><option value="dmy">DD/MM/YYYY</option><option value="mdy">MM/DD/YYYY</option><option value="ymd">YYYY-MM-DD</option></select></label><h2>Logbook units for new dives</h2><form id="dive-settings-form"><div class="dive-settings-row" aria-label="Quick choice"><button type="button" data-dive-preset="metric">Metric</button><button type="button" data-dive-preset="imperial">Imperial</button></div><div class="dive-unit-grid"><label>Depth<select name="depth"><option>m</option><option>ft</option></select></label><label>Pressure<select name="press"><option>bar</option><option>psi</option></select></label><label>Temperature<select name="temp"><option>C</option><option>F</option></select></label><label>Weight<select name="weight"><option>kg</option><option>lb</option></select></label></div><p class="dive-settings-note">Each existing dive keeps the units it was recorded in. These defaults apply to new dives.</p><p class="dive-settings-note">Name and certification details are managed in your Diver Profile to avoid duplicate copies.</p><button class="dive-save-settings" type="submit">Save settings</button><p id="dive-settings-status" role="status" aria-live="polite"></p></form><h2>Data safety</h2><p>Your logbook and map stay on this device only. A backup file is the only copy that survives a lost phone or cleared browser data.</p><div class="dive-safety" id="dive-safety"><p class="dive-safety-line" id="dive-safety-backup" data-level="checking">Checking your logbook backup…</p><p class="dive-safety-line" id="dive-safety-persist" data-level="checking">Checking browser storage…</p><p class="dive-settings-note" id="dive-safety-usage"></p><div class="dive-settings-row"><button type="button" id="dive-backup-now">Open logbook backup</button><button type="button" id="dive-restore-now">Open logbook restore</button><button type="button" id="dive-persist" hidden>Ask the browser to keep my data</button></div><p class="dive-settings-note">These buttons open the Log screen with the right button highlighted. Tap it there to save or choose your backup file. Map pins and photos have their own backup on the Map screen.</p></div></section>';
    renderSafety();
    var roleNow = (localJson("pwc_onboarding_v1") || {}).primaryRole, roleRow = ROLES.filter(function (r) { return r[0] === roleNow; })[0];
    view.querySelector("#dive-role-line").textContent = roleRow ? "You told us: " + roleRow[2] + "." : "You have not said who you are yet.";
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
    view.querySelectorAll("[data-dive-preset]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var u = UNIT_PRESETS[btn.getAttribute("data-dive-preset")];
        Object.keys(u).forEach(function (k) { if (form.elements[k]) form.elements[k].value = u[k]; });
        status.textContent = "Press Save settings to keep this choice.";
      });
    });
    var rerun = view.querySelector("#dive-rerun-setup");
    if (rerun) rerun.addEventListener("click", function () { renderSetup(); });
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      status.textContent = "Saving…";
      saveUnits({ depth: form.elements.depth.value, press: form.elements.press.value, temp: form.elements.temp.value, weight: form.elements.weight.value }).then(function () {
        localStorage.setItem("pwc_date_format", dateSelect.value);
        status.textContent = window.PWDCore.logbook.usingMemory()
          ? "Saved for this session, but browser storage is unavailable. Export a backup before leaving."
          : "Saved on this device.";
      }).catch(function (error) {
        status.textContent = (error && error.message) || "Settings could not be saved. Check device storage.";
      });
    });
  }
  var UNIT_PRESETS = { metric: { depth: "m", press: "bar", temp: "C", weight: "kg" }, imperial: { depth: "ft", press: "psi", temp: "F", weight: "lb" } };
  /* Logbook default units live in the existing logbook record (pinkwhale-logbook kv "db" settings.units). Same write as before, now shared by Settings and the first-run setup. */
  // Stage 5d data safety. Read-only: reads the existing logbook record and the browser's storage state, writes nothing.
  // Same "backup due" rule as the logbook screen: no backup yet, older than 30 days, or 5+ changes since the last one.
  function backupStatus(r, now) {
    if (!r || r.error) return { level: "error", text: "Could not read the logbook on this device" + (r && r.error ? " (" + r.error + ")" : "") + ". Nothing was changed." };
    var dives = (r.counts && r.counts.dives) || 0, photos = (r.counts && r.counts.photos) || 0;
    if (r.missing || !dives) return { level: "empty", text: "No dives on this device yet. If you logged dives before (in Safari, another browser or another phone), restore your backup file." };
    var s = r.settings || {}, what = dives + (dives === 1 ? " dive" : " dives") + (photos ? " and " + photos + (photos === 1 ? " photo" : " photos") : "");
    if (!s.lastBackup) return { level: "due", text: what + " on this device and no backup yet. Make one now." };
    var days = Math.floor((now - new Date(s.lastBackup)) / 864e5), changes = s.changes || 0;
    if (!(days >= 0)) days = 0;
    var when = days === 0 ? "today" : days === 1 ? "yesterday" : days + " days ago";
    var changeText = changes ? ", " + changes + (changes === 1 ? " change" : " changes") + " since then" : "";
    return { level: days > 30 || changes >= 5 ? "due" : "ok", text: what + ". Last backup " + when + changeText + "." };
  }
  function renderSafety() {
    var box = view.querySelector("#dive-safety");
    if (!box) return;
    var line = function (id, level, text) { var el = box.querySelector(id); if (!el || !el.isConnected) return; el.setAttribute("data-level", level); el.textContent = text; };
    var core = window.PWDCore && PWDCore.logbook;
    (core ? core.readExisting() : Promise.resolve({ error: "logbook code not loaded" })).catch(function (e) { return { error: String(e && (e.message || e.name) || e) }; }).then(function (r) {
      var st = backupStatus(r, Date.now()); line("#dive-safety-backup", st.level, st.text);
    });
    var persistBtn = box.querySelector("#dive-persist"), sto = navigator.storage;
    var showPersist = function (yes) {
      line("#dive-safety-persist", yes ? "ok" : "due", yes ? "This browser has granted persistent storage, which helps protect this app's data from automatic cleanup. It is not a backup: keep exporting your logbook regularly." : "This browser may clear this app's data automatically when the phone runs low on space. You can ask it to keep the data, but only a backup file is a safe copy.");
      persistBtn.hidden = !!yes || !(sto && sto.persist);
    };
    if (sto && sto.persisted) sto.persisted().then(showPersist).catch(function () { line("#dive-safety-persist", "unknown", "This browser does not say whether it keeps this app's data. Keep your backup up to date."); });
    else line("#dive-safety-persist", "unknown", "This browser does not say whether it keeps this app's data. Keep your backup up to date.");
    persistBtn.addEventListener("click", function () {
      if (!(sto && sto.persist)) return;
      persistBtn.disabled = true;
      sto.persist().then(function (granted) {
        persistBtn.disabled = false; showPersist(granted);
        if (!granted) line("#dive-safety-persist", "due", "The browser said no for now. Browsers usually agree once the app is installed and used often. Your backup file is the safe copy.");
      }).catch(function () { persistBtn.disabled = false; });
    });
    if (sto && sto.estimate) sto.estimate().then(function (e) {
      var el = box.querySelector("#dive-safety-usage"); if (!el || !(e && e.usage >= 0)) return;
      var mb = function (b) { return b >= 1e9 ? (b / 1e9).toFixed(1) + " GB" : Math.max(0.1, b / 1e6).toFixed(1) + " MB"; };
      el.textContent = "Used on this device by the Pinkwhale site: " + mb(e.usage) + (e.quota ? " of about " + mb(e.quota) + " allowed" : "") + ".";
    }).catch(function () {});
    box.querySelector("#dive-backup-now").addEventListener("click", function () { showView("log", "backup"); });
    box.querySelector("#dive-restore-now").addEventListener("click", function () { showView("log", "restore"); });
  }
  function saveUnits(units, opts) {
    var unitsDefault = UNIT_PRESETS.metric;
    return window.PWDCore.logbook.openDB().then(function () {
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
      db.settings.units = { depth: units.depth, press: units.press, temp: units.temp, weight: units.weight };
      /* Units already chosen in the quick setup: the logbook's own welcome would ask the same question again. */
      if (opts && opts.welcomed) db.settings.welcomed = true;
      db.settings.changes = (db.settings.changes || 0) + 1;
      return window.PWDCore.logbook.kvPut("kv", "db", db);
    }).then(function (saved) {
      if (!saved) throw new Error("The logbook settings could not be written.");
      return true;
    });
  }
  function readUnits() {
    return window.PWDCore.logbook.readExisting().then(function (r) {
      var u = r && r.settings && r.settings.units;
      return u && typeof u === "object" ? u : null;
    }).catch(function () { return null; });
  }

  /* ---------- first-run quick setup (owner, 5 Dec 2026): who are you + look, dates and units, about a minute ----------
     Everything here is also in Settings and can be changed any time. Keys reused: pwc_onboarding_v1 (role, same shape
     /diver/ onboarding writes), pwc-theme, pwc_date_format, logbook settings.units. Only new key: pwc_dive_setup_v1 (done flag). */
  var SETUP_KEY = "pwc_dive_setup_v1";
  var ROLES = [["non_diver", "🌊", "Non-diver"], ["aspiring_diver", "🤿", "Wannabe diver"], ["certified_diver", "🐠", "Certified diver"], ["professional", "🧭", "Dive professional"], ["dive_centre", "🏝️", "Dive centre"], ["association", "🌐", "Diving association"]];
  function setupDone() { var v = localJson(SETUP_KEY); return !!(v && v.done); }
  function markSetupDone(how) { try { localStorage.setItem(SETUP_KEY, JSON.stringify({ done: true, how: how, at: new Date().toISOString() })); } catch (e) {} }
  function saveRole(role) {
    if (!role) return;
    var prev = localJson("pwc_onboarding_v1");
    prev = prev && typeof prev === "object" && !Array.isArray(prev) ? prev : {};
    var roles = Array.isArray(prev.roles) ? prev.roles.slice() : [];
    if (roles.indexOf(role) < 0) roles.push(role);
    var merged = Object.assign({}, prev, { roles: roles, primaryRole: role, onboardingComplete: true, updatedAt: new Date().toISOString() });
    try { localStorage.setItem("pwc_onboarding_v1", JSON.stringify(merged)); } catch (e) {}
  }
  function renderSetup() {
    clearActiveScreen();
    setActive("settings");
    var onb = localJson("pwc_onboarding_v1") || {};
    var role = onb.primaryRole || "", hasRole = !!(onb.onboardingComplete && role), theme = "auto", date = "dmy", preset = "metric";
    var roleRow = ROLES.filter(function (r) { return r[0] === role; })[0];
    try { theme = localStorage.getItem("pwc-theme") || "auto"; date = localStorage.getItem("pwc_date_format") || "dmy"; } catch (e) {}
    var F = window.PWDCore && PWDCore.formats, today = F ? F.todayISO() : "2026-12-31";
    var ex = function (o) { return F && F.formatDate ? F.formatDate(today, o) : today; };
    var chip = function (group, value, label, on) { return '<button type="button" class="dive-chip" data-setup="' + group + '" data-value="' + value + '" aria-pressed="' + (on ? "true" : "false") + '">' + label + '</button>'; };
    view.innerHTML = '<section class="dive-placeholder dive-setup"><h1>Quick setup</h1><p class="dive-settings-note">About a minute. Everything can be changed later in ⚙ Settings.</p>' +
      (hasRole ? '<p class="dive-settings-note" id="dive-setup-existing-role">Profile type already set: <b>' + PWDUI.escapeHtml(roleRow ? roleRow[2] : role) + '</b></p>' : '<h2>1. Who are you?</h2><div class="dive-chip-row" role="group" aria-label="Who are you">' + ROLES.map(function (r) { return chip("role", r[0], r[1] + " " + r[2], role === r[0]); }).join("") + '</div>') +
      '<h2>' + (hasRole ? '1' : '2') + '. Light or dark</h2><div class="dive-chip-row" role="group" aria-label="Light or dark">' + chip("theme", "auto", "Follow my phone", theme === "auto") + chip("theme", "light", "Light", theme === "light") + chip("theme", "dark", "Dark", theme === "dark") + '</div>' +
      '<h2>' + (hasRole ? '2' : '3') + '. Date format</h2><div class="dive-chip-row" role="group" aria-label="Date format">' + chip("date", "dmy", ex("dmy") + " (day first)", date === "dmy") + chip("date", "mdy", ex("mdy") + " (month first)", date === "mdy") + chip("date", "ymd", ex("ymd"), date === "ymd") + '</div>' +
      '<h2>' + (hasRole ? '3' : '4') + '. Units</h2><div class="dive-chip-row" role="group" aria-label="Units">' + chip("units", "metric", "Metric: m, bar, °C, kg", true) + chip("units", "imperial", "Imperial: ft, psi, °F, lb", false) + '</div>' +
      '<p class="dive-settings-note">Units apply to new dives. Dives you already logged keep their own units.</p>' +
      '<div class="dive-setup-actions"><button type="button" class="dive-save-settings" id="dive-setup-save">Save and start</button><button type="button" class="dive-link-btn" id="dive-setup-skip">Skip for now</button></div><p id="dive-setup-status" role="status" aria-live="polite"></p></section>';
    var pick = { role: role, theme: theme, date: date, units: preset };
    readUnits().then(function (u) {
      if (!u || activeView !== "settings") return;
      pick.units = u.depth === "ft" ? "imperial" : "metric";
      view.querySelectorAll('[data-setup="units"]').forEach(function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-value") === pick.units ? "true" : "false"); });
    });
    view.querySelectorAll("[data-setup]").forEach(function (b) {
      b.addEventListener("click", function () {
        var g = b.getAttribute("data-setup"), v = b.getAttribute("data-value");
        pick[g] = v;
        view.querySelectorAll('[data-setup="' + g + '"]').forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
        if (g === "theme") setTheme(v);
      });
    });
    var st = view.querySelector("#dive-setup-status");
    view.querySelector("#dive-setup-skip").addEventListener("click", function () { markSetupDone("skipped"); showView("log"); });
    view.querySelector("#dive-setup-save").addEventListener("click", function () {
      st.textContent = "Saving…";
      saveRole(pick.role);
      setTheme(pick.theme);
      try { localStorage.setItem("pwc_date_format", pick.date); } catch (e) {}
      saveUnits(UNIT_PRESETS[pick.units] || UNIT_PRESETS.metric, { welcomed: true }).then(function () {
        markSetupDone("saved");
        showView("log");
      }).catch(function (error) {
        st.textContent = ((error && error.message) || "Units could not be saved.") + " Your other choices are saved; you can set units in Settings.";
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
  function showView(name, action) {
    // action ("backup" | "restore") is handed to the shared logbook screen through its existing ?do= link support;
    // the screen opens that tool and removes the parameter itself.
    var query = name === "log" ? (action === "backup" || action === "restore" ? "?do=" + action : "") : "?view=" + encodeURIComponent(name);
    try { history.replaceState(null, "", "/dive/" + query); } catch (e) {}
    if (name === "profile" || name === "settings") {
      requestNo++;
      placeholder(name);
    } else {
      loadScreen(name === "map" ? "map" : "log");
    }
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
        warning.innerHTML = '<b>Dives missing?</b> On iPhone and iPad, the Home Screen app keeps its own storage, separate from Safari. To bring your logbook in: 1. open pinkwhaleclub.com/dive/ in Safari, 2. Log → Back up, save the file, 3. come back here and restore it. <button type="button" class="dive-link-btn" id="dive-ios-restore">Open logbook restore</button>';
        warning.hidden = false;
        warning.querySelector("#dive-ios-restore").addEventListener("click", function () { showView("log", "restore"); });
      }
    }).catch(function () {});
  })();

  var initial = new URLSearchParams(location.search).get("view") || "log";
  if (!setupDone() && initial !== "setup") initial = "setup";
  if (initial === "setup") renderSetup();
  else showView(["log", "map", "profile", "settings"].indexOf(initial) >= 0 ? initial : "log");
})();

/* Pinkwhale Dive System – shared dive-map data store.
   Keeps the existing IndexedDB database and version unchanged:
   database "pinkwhale-map" v1; stores "kv", "album", "full".
   This is an extraction of the legacy map page's storage adapter, not a migration.
   Do not rename the database, bump its version, or change record shapes here.
   Plain script; exposes window.PWDCore.map. */
(function () {
  "use strict";
  var NAME = "pinkwhale-map", VERSION = 1;
  var db = null, useMemory = false;
  var memory = { st: null, album: {}, full: {} };
  var lastError = null;

  function fail(error) { lastError = error || new Error("Map storage operation failed"); }
  function openDB() {
    return new Promise(function (resolve) {
      try {
        var request = indexedDB.open(NAME, VERSION);
        request.onupgradeneeded = function () {
          var d = request.result;
          if (!d.objectStoreNames.contains("kv")) d.createObjectStore("kv");
          if (!d.objectStoreNames.contains("album")) d.createObjectStore("album");
          if (!d.objectStoreNames.contains("full")) d.createObjectStore("full");
        };
        request.onsuccess = function () { db = request.result; db.onversionchange = function () { db.close(); db = null; }; resolve(true); };
        request.onerror = function () { fail(request.error); useMemory = true; resolve(false); };
        request.onblocked = function () { fail(new Error("Map database open was blocked")); useMemory = true; resolve(false); };
      } catch (error) { fail(error); useMemory = true; resolve(false); }
    });
  }
  function get(store, key) {
    return new Promise(function (resolve) {
      if (useMemory) { resolve(store === "kv" ? memory.st : memory[store] && memory[store][key]); return; }
      try {
        var request = db.transaction(store, "readonly").objectStore(store).get(key);
        request.onsuccess = function () { resolve(request.result); };
        request.onerror = function () { fail(request.error); resolve(undefined); };
      } catch (error) { fail(error); resolve(undefined); }
    });
  }
  function put(store, key, value) {
    return new Promise(function (resolve) {
      if (useMemory) { if (store === "kv") memory.st = value; else if (memory[store]) memory[store][key] = value; resolve(true); return; }
      try {
        var tx = db.transaction(store, "readwrite");
        tx.objectStore(store).put(value, key);
        tx.oncomplete = function () { resolve(true); };
        tx.onerror = tx.onabort = function () { fail(tx.error); resolve(false); };
      } catch (error) { fail(error); resolve(false); }
    });
  }
  function del(store, key) {
    return new Promise(function (resolve) {
      if (useMemory) { if (memory[store]) delete memory[store][key]; resolve(true); return; }
      try {
        var tx = db.transaction(store, "readwrite");
        tx.objectStore(store).delete(key);
        tx.oncomplete = function () { resolve(true); };
        tx.onerror = tx.onabort = function () { fail(tx.error); resolve(false); };
      } catch (error) { fail(error); resolve(false); }
    });
  }
  function all(store) {
    return new Promise(function (resolve) {
      if (useMemory) { resolve(JSON.parse(JSON.stringify(memory[store] || {}))); return; }
      try {
        var out = {}, tx = db.transaction(store, "readonly"), cursor = tx.objectStore(store).openCursor();
        cursor.onsuccess = function () { var item = cursor.result; if (item) { out[item.key] = item.value; item.continue(); } };
        tx.oncomplete = function () { resolve(out); };
        tx.onerror = tx.onabort = function () { fail(tx.error); resolve(out); };
      } catch (error) { fail(error); resolve({}); }
    });
  }
  function status() { return { database: NAME, version: VERSION, memoryFallback: useMemory, lastError: lastError ? String(lastError.message || lastError) : null }; }
  window.PWDCore = window.PWDCore || {};
  window.PWDCore.map = { openDB: openDB, get: get, put: put, del: del, all: all, status: status };
})();
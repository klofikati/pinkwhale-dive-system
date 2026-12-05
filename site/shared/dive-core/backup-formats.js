/* Pinkwhale backup envelope helpers.
   Pure format helpers only: preserve both existing JSON contracts exactly.
   No storage access, migration, merge policy or destructive restore behavior lives here. */
(function () {
  "use strict";
  function object(value) { return !!value && typeof value === "object" && !Array.isArray(value); }
  function makeMap(state, album, full, exported) {
    return { format: "pinkwhale-map", version: 1, exported: exported, state: state, album: album, full: full };
  }
  function isMap(value) {
    return object(value) && value.format === "pinkwhale-map" && object(value.state);
  }
  function makeLogbook(data) {
    return {
      format: "pinkwhale-logbook", version: 1, photoLayout: "multi-1",
      exported: data.exported, counts: data.counts, settings: data.settings,
      dives: data.dives, photos: data.photos
    };
  }
  function isLogbook(value) {
    return object(value) && value.format === "pinkwhale-logbook" && Array.isArray(value.dives);
  }
  window.PWDCore = window.PWDCore || {};
  window.PWDCore.backupFormats = {
    makeMap: makeMap, isMap: isMap, makeLogbook: makeLogbook, isLogbook: isLogbook
  };
})();
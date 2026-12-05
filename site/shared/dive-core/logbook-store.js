/* Pinkwhale Dive System – shared dive data core: the logbook store.
   The main code that opens the IndexedDB database "pinkwhale-logbook" (the only other reader is the read-only,
   error-propagating fallback in /diver/js/core/legacy.js, used only if this script failed to load) (version 1, stores "kv" and "photos").
   Used by /logbook/ (read/write), /divemap/ and /diver/ (read-only), and later the /dive/ app.
   Never rename the database, never change its version, never change the record shapes:
   every diver's existing logbook lives in it.
   Plain script (no build step). Exposes window.PWDCore.logbook. */
(function(){
"use strict";
var NAME="pinkwhale-logbook",VERSION=1;

/* ---------- storage (IndexedDB, with in-memory fallback) ---------- */
var idb=null,mem={db:null,photos:{}},useMem=false;
function openDB(){return new Promise(function(res){
 try{var r=indexedDB.open(NAME,VERSION);
  r.onupgradeneeded=function(){var d=r.result;d.createObjectStore("kv");d.createObjectStore("photos")};
  r.onsuccess=function(){idb=r.result;res(true)};r.onerror=function(){useMem=true;res(false)};
 }catch(e){useMem=true;res(false)}})}
function kvGet(store,key){return new Promise(function(res){
 if(useMem){res(store==="kv"?mem.db:mem.photos[key]);return}
 var t=idb.transaction(store).objectStore(store).get(key);t.onsuccess=function(){res(t.result)};t.onerror=function(){res(undefined)}})}
/* kvPut/kvDel resolve true when the write is committed and false when it failed or was aborted (e.g. storage full).
   Before the photo-backup fix they always resolved, so failed photo writes were invisible. */
/* Any request error is recorded and NOT prevented, so the transaction aborts and the write resolves false.
   (Review fix: an earlier version called preventDefault(), which let a failed request still "complete".) */
function txDone(tx,res){var d=false,failed=false;
 tx.onerror=function(e){failed=true;var er=e&&e.target&&e.target.error;if(er)lastErr=er.name||er.message||String(er)};
 tx.oncomplete=function(){if(!d){d=true;res(!failed)}};
 tx.onabort=function(){if(!d){d=true;if(!failed||!lastErr)lastErr=(tx.error&&(tx.error.name||tx.error.message))||"aborted";res(false)}}}
/* Remove every photo in one transaction (Replace restore, erase). */
function clearPhotos(){return new Promise(function(res){
 if(useMem){mem.photos={};res(true);return}
 try{var tx=idb.transaction("photos","readwrite");txDone(tx,res);tx.objectStore("photos").clear()}catch(e){lastErr=e.name||String(e);res(false)}})}
var lastErr="";
function kvPut(store,key,val){return new Promise(function(res){
 if(useMem){if(store==="kv")mem.db=val;else mem.photos[key]=val;res(true);return}
 try{var tx=idb.transaction(store,"readwrite");txDone(tx,res);tx.objectStore(store).put(val,key)}catch(e){lastErr=e.name||String(e);res(false)}})}
function kvDel(store,key){return new Promise(function(res){
 if(useMem){delete mem.photos[key];res(true);return}
 try{var tx=idb.transaction(store,"readwrite");txDone(tx,res);tx.objectStore(store).delete(key)}catch(e){lastErr=e.name||String(e);res(false)}})}
/* allPhotos rejects on a read error, so a backup is never built from a partial photo list. */
function allPhotos(){return new Promise(function(res,rej){
 if(useMem){res(JSON.parse(JSON.stringify(mem.photos)));return}
 try{var out={},tx=idb.transaction("photos"),c=tx.objectStore("photos").openCursor();
 c.onsuccess=function(){var k=c.result;if(k){out[k.key]=k.value;k.continue()}};
 tx.oncomplete=function(){res(out)};tx.onabort=function(){rej(tx.error||new Error("Photo read failed"))}}catch(e){rej(e)}})}
/* ---------- photos: several per dive ----------
   Store layout (same database "pinkwhale-logbook" v1, same "photos" store, no version bump):
   photos[diveId]      = first photo (cover). Older pages, the dive map and old backups only know this key.
   photos[diveId+"|"+n] = photo n+1 (n = 1, 2, ...). Older pages keep and back these up as plain extra keys. */
var MAXPH=20;
function pkey(id,i){return i?String(id)+"|"+i:String(id)}
function diveOf(k){k=String(k);var j=k.indexOf("|");return j<0?k:k.slice(0,j)}
function photoIdx(k){k=String(k);var j=k.indexOf("|");return j<0?0:(parseInt(k.slice(j+1),10)||0)}
function isPhoto(v){return typeof v==="string"&&v.length>40&&/^data:image\/[a-z0-9.+-]+;base64,[A-Za-z0-9+\/=\s]+$/i.test(v.slice(0,200))}
function groupPhotos(ph){var g={};Object.keys(ph).forEach(function(k){var id=diveOf(k);(g[id]=g[id]||[]).push([photoIdx(k),k])});
 Object.keys(g).forEach(function(id){g[id]=g[id].sort(function(a,b){return a[0]-b[0]}).map(function(x){return ph[x[1]]})});return g}
/* Rejects when the photos cannot be read, so callers never mistake a failed read for "no photos". */
function getDivePhotos(id){id=String(id);return new Promise(function(res,rej){
 if(useMem){var o={};Object.keys(mem.photos).forEach(function(k){if(diveOf(k)===id)o[k]=mem.photos[k]});res(groupPhotos(o)[id]||[]);return}
 try{var o={},tx=idb.transaction("photos"),st=tx.objectStore("photos"),g=st.get(id);g.onsuccess=function(){if(g.result!=null)o[id]=g.result};
  var c=st.openCursor(IDBKeyRange.bound(id+"|",id+"|\uffff"));c.onsuccess=function(){var k=c.result;if(k){o[k.key]=k.value;k.continue()}};
  tx.oncomplete=function(){res(groupPhotos(o)[id]||[])};tx.onabort=function(){rej(tx.error||new Error("Photo read aborted"))}}catch(e){rej(e)}})}
/* Replace all photos of one dive in ONE transaction, then read them back and compare.
   Resolves {ok:true} only when every photo is stored byte-for-byte. */
function setDivePhotos(id,arr){id=String(id);arr=(arr||[]).filter(isPhoto);return new Promise(function(res){
 if(useMem){Object.keys(mem.photos).forEach(function(k){if(diveOf(k)===id)delete mem.photos[k]});arr.forEach(function(p,i){mem.photos[pkey(id,i)]=p});res(true);return}
 try{var tx=idb.transaction("photos","readwrite"),st=tx.objectStore("photos");txDone(tx,res);
  st.delete(id);st.delete(IDBKeyRange.bound(id+"|",id+"|\uffff"));arr.forEach(function(p,i){st.put(p,pkey(id,i))})}catch(e){lastErr=e.name||String(e);res(false)}
 }).then(function(ok){if(!ok)return {ok:false,err:lastErr||"write failed"};
  return getDivePhotos(id).then(function(back){var same=back.length===arr.length&&back.every(function(p,i){return p===arr[i]});return same?{ok:true}:{ok:false,err:"read-back check failed"}},function(e){return {ok:false,err:"read-back failed: "+((e&&(e.name||e.message))||e)}})})}

/* Replace: the new logbook record and ALL photo changes go in ONE IndexedDB transaction over "kv" and "photos",
   so they commit together or not at all. The page's in-memory logbook changes only after the commit. */
function replaceAllAtomic(newDB,groups){return new Promise(function(res){
 if(useMem){mem.db=newDB;mem.photos={};Object.keys(groups).forEach(function(id){groups[id].forEach(function(p,i){mem.photos[pkey(id,i)]=p})});res(true);return}
 try{var tx=idb.transaction(["kv","photos"],"readwrite");txDone(tx,res);var ps=tx.objectStore("photos");ps.clear();
  Object.keys(groups).forEach(function(id){groups[id].forEach(function(p,i){ps.put(p,pkey(id,i))})});
  tx.objectStore("kv").put(newDB,"db")}catch(e){lastErr=e.name||String(e);res(false)}})}

/* ---------- read-only access for other screens (map, diver profile, safety copy) ----------
   Contract: a failed read returns error != null. Consumers must show "could not read", never an empty logbook.
   Never creates the database: if it does not exist yet the open is cancelled, so no empty
   database without stores can appear. Closes the connection straight after reading. */
function readExisting(){return new Promise(function(res){
 var none=function(extra){var o={exists:false,missing:false,error:null,version:null,raw:null,record:null,settings:null,dives:[],photos:{},photoSets:{},counts:{dives:0,photos:0,divesWithPhotos:0}};for(var k in extra)o[k]=extra[k];return o};
 if(!("indexedDB" in window)){res(none({error:"indexedDB unavailable"}));return}
 var req,created=false;
 try{req=indexedDB.open(NAME)}catch(e){res(none({error:String(e)}));return}
 req.onupgradeneeded=function(){created=true;try{req.transaction.abort()}catch(e){}};
 req.onblocked=function(){res(none({error:"blocked"}))};
 req.onerror=function(){res(none({missing:created,error:created?null:String(req.error)}))};
 req.onsuccess=function(){var db=req.result;
  if(created){db.close();res(none({missing:true}));return}
  var have=["kv","photos"].filter(function(s){return db.objectStoreNames.contains(s)}),out={kv:{},photos:{}};
  var done=function(err){db.close();var rec=out.kv.db||null,ok=rec&&rec.app==="pinkwhale-logbook";
   var dives=ok&&Array.isArray(rec.dives)?rec.dives:[],sets=groupPhotos(out.photos);
   res({exists:true,missing:false,error:err||null,version:db.version,storeNames:Array.prototype.slice.call(db.objectStoreNames),
    raw:rec,record:ok?rec:null,settings:ok?(rec.settings||{}):null,dives:dives,photos:out.photos,photoSets:sets,
    counts:{dives:dives.length,photos:Object.keys(out.photos).length,divesWithPhotos:Object.keys(sets).length}})};
  if(!have.length){done(null);return}
  try{var tx=db.transaction(have,"readonly");
   have.forEach(function(s){var c=tx.objectStore(s).openCursor();c.onsuccess=function(){var k=c.result;if(k){out[s][k.key]=k.value;k.continue()}}});
   tx.oncomplete=function(){done(null)};tx.onabort=function(){done(String(tx.error||"read aborted"))}}catch(e){done(String(e))}}})}

window.PWDCore=window.PWDCore||{};
window.PWDCore.logbook={
 NAME:NAME,VERSION:VERSION,MAXPH:MAXPH,
 openDB:openDB,kvGet:kvGet,kvPut:kvPut,kvDel:kvDel,clearPhotos:clearPhotos,allPhotos:allPhotos,
 getDivePhotos:getDivePhotos,setDivePhotos:setDivePhotos,replaceAllAtomic:replaceAllAtomic,
 pkey:pkey,diveOf:diveOf,photoIdx:photoIdx,isPhoto:isPhoto,groupPhotos:groupPhotos,
 lastErr:function(){return lastErr},usingMemory:function(){return useMem},
 readExisting:readExisting
};
})();

(function(){
"use strict";
function mountLogbook(root){
 if(!root||!root.querySelector)throw new TypeError("Logbook root element required");
 var scope=window.PWDUI.createScope(root);
 var $=function(i){return scope.byId(i)};
function esc(s){return window.PWDUI.escapeHtml(s)}
function uid(){return Date.now().toString(36)+Math.random().toString(36).slice(2,7)}
function today(){var d=new Date();return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10)}
function num(v){var n=parseFloat(String(v).replace(",","."));return isNaN(n)?null:n}

/* ---------- storage: shared dive core (/shared/dive-core/logbook-store.js) ---------- */
var LBS=window.PWDCore.logbook;
var openDB=LBS.openDB,kvGet=LBS.kvGet,kvPut=LBS.kvPut,kvDel=LBS.kvDel,clearPhotos=LBS.clearPhotos,allPhotos=LBS.allPhotos,
 getDivePhotos=LBS.getDivePhotos,setDivePhotos=LBS.setDivePhotos,pkey=LBS.pkey,diveOf=LBS.diveOf,photoIdx=LBS.photoIdx,
 isPhoto=LBS.isPhoto,groupPhotos=LBS.groupPhotos,MAXPH=LBS.MAXPH,replaceAllAtomic=LBS.replaceAllAtomic;

/* ---------- data ---------- */
var DB=null;
function defaults(){return {app:"pinkwhale-logbook",v:1,settings:{units:{depth:"m",press:"bar",temp:"C",weight:"kg"},name:"",cert:"",certNo:"",priorDives:0,priorHours:0,lastBackup:null,changes:0},dives:[]}}
function save(bump){if(bump!==false)DB.settings.changes=(DB.settings.changes||0)+1;return kvPut("kv","db",DB)}
function nextNo(){var m=DB.settings.priorDives||0;DB.dives.forEach(function(d){if(d.n>m)m=d.n});return m+1}

/* ---------- gas maths ---------- */
function gasName(g){var o=num(g.o2),h=num(g.he);if(h&&h>0)return "Tx "+(o||21)+"/"+h;if(o==null||o===21)return "Air";if(o>=99)return "O2";return "EAN"+o}
function toM(v,u){return window.PWDCore.formats.toMeters(v,u)}
function toBar(v,u){return window.PWDCore.formats.toBar(v,u)}
function ppo2(g,depth,u){var o=num(g.o2);if(o==null)o=21;var d=toM(depth,u);return +(((d/10)+1)*o/100).toFixed(2)}
function mod(g,u,lim){var o=num(g.o2);if(o==null)o=21;var m=((lim/(o/100))-1)*10;return u==="ft"?Math.round(m/0.3048):Math.round(m*10)/10}
function sac(d){var g=(d.gases||[])[0];if(!g)return null;var s=num(g.start),e=num(g.end),v=num(g.vol),t=num(d.btime),a=num(d.avgd);
 if(s==null||e==null||v==null||t==null||a==null||t<=0||s<=e)return null;
 var u=d.u||DB.settings.units,ap=toM(a,u.depth)/10+1,used=(toBar(s,u.press)-toBar(e,u.press))*v;return +(used/(ap*t)).toFixed(1)}

/* ---------- form definition ---------- */
function F(id,label,type,cls,opts){return {id:id,label:label,type:type||"text",cls:cls||"",opts:opts}}
var SECTIONS=[
 ["Dive",[F("n","Dive no.","number"),F("date","Date","date"),F("time","Start time","time"),F("site","Dive site","text","w2"),F("loc","Location / country","text","w2"),F("lat","Latitude (for the map)","number"),F("lon","Longitude (for the map)","number"),
   F("dtype","Dive type","select","",["Scuba","Freediving"]),F("entry","Entry","select","",["","Boat","Shore","Live-aboard","Other"]),F("purpose","Purpose / course","text","w2")]],
 ["Depth and time",[F("maxd","Max depth ({depth})","number"),F("avgd","Average depth ({depth})","number"),F("btime","Dive time / bottom time (min)","number"),F("rtime","Total run time (min)","number"),
   F("stop","Safety stop (min)","number"),F("si","Surface interval (min)","number"),F("deco","Deco stops / profile notes","text","w2")]],
 ["Freediving",[F("fdisc","Discipline","select","w2",["","Recreational / fun dive","Free immersion (FIM)","Constant weight (CWT)","Constant weight, no fins (CNF)","Variable weight (VWT)","Dynamic with fins (DYN)","Dynamic, no fins (DNF)","Static apnea (STA)"]),F("ftime","Dive time (mm:ss, e.g. 2:15)","text"),F("fdist","Distance, dynamic only (m)","number"),F("fhold","Breath-hold before the dive (mm:ss)","text"),F("fsi","Rest between dives (min)","number")]],
 ["Gas and equipment",[F("config","Configuration","select","w2",["","Single cylinder","Twinset","Sidemount","Rebreather (CCR/SCR)","Stage / deco cylinders"]),
   F("suit","Exposure suit","text"),F("weight","Weight ({weight})","number")]],
 ["Conditions",[F("tsurf","Surface temp ({temp})","number"),F("tbot","Bottom temp ({temp})","number"),F("vis","Visibility ({depth})","number"),
   F("current","Current","select","",["","None","Light","Moderate","Strong"]),F("water","Water","select","",["","Salt","Fresh","Brackish"]),F("weather","Weather / waves","text")]],
 ["People",[F("buddy","Buddy","text","w2"),F("instr","Instructor / supervisor","text","w2"),F("instrno","Instructor no. / stamp","text","w2")]],
 ["Notes",[F("life","Marine life seen","text","wall"),F("notes","Notes","textarea","wall")]]
];
var FIELDS=[];SECTIONS.forEach(function(s){s[1].forEach(function(f){FIELDS.push(f)})});
function lab(t){var u=DB.settings.units;return t.replace("{depth}",u.depth).replace("{weight}",u.weight).replace("{temp}","°"+u.temp)}

/* ---------- list + stats ---------- */
function fmtH(min){var h=Math.floor(min/60),m=Math.round(min%60);return h+":"+(m<10?"0":"")+m+" h"}
function renderStats(){
 var ds=DB.dives,tot=ds.reduce(function(a,d){var t=num(d.btime)||0;if(d.dtype==="Freediving"&&d.ftime){var p=String(d.ftime).split(":");t=p.length===2?(+p[0]||0)+(+p[1]||0)/60:(+p[0]||0)}return a+t},0)+(DB.settings.priorHours||0)*60;
 var deep=0,du="m";ds.forEach(function(d){var v=num(d.maxd);if(v!=null){var m=toM(v,(d.u||{}).depth||"m");if(m>deep){deep=m;du=(d.u||{}).depth||"m"}}});
 var nx=ds.filter(function(d){return (d.gases||[]).some(function(g){var o=num(g.o2);return o!=null&&o>21})}).length;
 var yr=new Date().getFullYear(),ty=ds.filter(function(d){return (d.date||"").slice(0,4)==String(yr)}).length;
 $("lbstats").innerHTML='<div><b>'+((DB.settings.priorDives||0)+ds.length)+'</b><span>Total dives</span></div><div><b>'+fmtH(tot)+'</b><span>Total time</span></div><div><b>'+(deep?(du==="ft"?Math.round(deep/0.3048)+" ft":(Math.round(deep*10)/10)+" m"):"-")+'</b><span>Deepest</span></div><div><b>'+nx+'</b><span>Nitrox / mixed gas</span></div><div><b>'+ty+'</b><span>Dives in '+yr+'</span></div>';
}
function renderWarn(){
 var s=DB.settings,n=DB.dives.length,w="";
 if(n){var days=s.lastBackup?Math.floor((Date.now()-new Date(s.lastBackup))/864e5):null;
  }
 if(!n&&!(s.priorDives>0))w='<div class="lbwarn" style="border-left-color:#0487D9"><b>Logbook empty?</b> If you used it before on this device, or cleared your browser data, restore your dives from your backup file. <button class="lbb pink sm" type="button" id="lbw2">Restore from backup</button></div>';
 if($("lbbkstat")){$("lbbkstat").style.color=(n&&(s.lastBackup?Math.floor((Date.now()-new Date(s.lastBackup))/864e5)>30||s.changes>=5:true))?"#e0a100":"";var d2=s.lastBackup?Math.floor((Date.now()-new Date(s.lastBackup))/864e5):null;$("lbbkstat").textContent=!n?"":(d2===null?"no backup yet":(d2===0?"backed up today":"last backup "+d2+" d ago"))}
 $("lbbackwarn").innerHTML=w;if($("lbw"))$("lbw").onclick=doExport;if($("lbw2"))$("lbw2").onclick=function(){$("lbfile").click()};
}
function matches(d,q){
 var ty=$("lbfty").value,cf=$("lbfcfg").value,st=$("lbfsite").value;
 if(ty&&((d.dtype==="Freediving")?"Freediving":"Scuba")!==ty)return false;
 if(cf&&d.config!==cf)return false;if(st&&d.site!==st)return false;
 if(!q)return true;q=q.toLowerCase();return [d.site,d.loc,d.buddy,d.notes,d.life,d.purpose,d.instr,d.config,d.dtype||"Scuba",d.fdisc].join(" ").toLowerCase().indexOf(q)>-1}
function fillFilters(){var cf=$("lbfcfg"),st=$("lbfsite"),cv=cf.value,sv=st.value;
 var cs={},ss={};DB.dives.forEach(function(d){if(d.config)cs[d.config]=1;if(d.site)ss[d.site]=1});
 cf.innerHTML='<option value="">All configurations</option>'+Object.keys(cs).sort().map(function(x){return '<option'+(x===cv?" selected":"")+'>'+esc(x)+'</option>'}).join("");
 st.innerHTML='<option value="">All dive places</option>'+Object.keys(ss).sort().map(function(x){return '<option'+(x===sv?" selected":"")+'>'+esc(x)+'</option>'}).join("")}
var SEL={},selMode=false;
function selN(){return Object.keys(SEL).length}
function selUi(){var n=selN();$("lbsel").textContent=selMode?"Done selecting"+(n?" ("+n+")":""):"Select dives";$("lb").classList.toggle("lbselm",selMode);
 var q=$("lbq").value.trim(),f=($("lbfty").value||$("lbfcfg").value||$("lbfsite").value||q);
 $("lbcsv").textContent="CSV"+(n?" ("+n+")":"");$("lbprt").textContent="Print / PDF"+(n?" ("+n+")":"");
 var m=$("lbexnote");if(m)m.textContent=n?"CSV and Print use the "+n+" dive"+(n>1?"s":"")+" you selected.":(f?"CSV and Print use the dives currently shown (your search and filters).":"CSV and Print use all your dives. Tap Select dives to choose some, or use the filters.")}
function exportSet(){var q=$("lbq").value.trim();var all=DB.dives.slice();
 if(selN())return all.filter(function(d){return SEL[d.id]});return all.filter(function(d){return matches(d,q)})}
function renderList(){
 fillFilters();
 var q=$("lbq").value.trim(),ds=DB.dives.slice().sort(function(a,b){return (b.date||"").localeCompare(a.date||"")||b.n-a.n}).filter(function(d){return matches(d,q)});
 if(!ds.length){$("lblist").innerHTML='<div class="lbcard" style="text-align:center">'+(DB.dives.length?"No dives match your search.":"No dives yet. Tap <b>+ New dive</b> to log your first one.")+'</div>';return}
 $("lblist").innerHTML=ds.map(function(d){
  var u=d.u||DB.settings.units,gs=(d.dtype==="Freediving"?[]:(d.gases||[])).map(function(g){return '<span class="lbpill">'+esc(gasName(g))+'</span>'}).join("");
  var m=[];if(d.maxd!=="" &&d.maxd!=null)m.push(esc(d.maxd)+" "+esc(u.depth));if(d.dtype==="Freediving"){m.unshift("Freediving");if(d.ftime)m.push(esc(d.ftime)+" dive time")}else if(d.btime)m.push(esc(d.btime)+" min");if(d.tbot)m.push(esc(d.tbot)+"°"+esc(u.temp));var sc=sac(d);if(sc)m.push("SAC "+sc+" L/min");
  var fd=d.dtype==="Freediving",tm=fd?(d.ftime?d.ftime:""):(d.btime?d.btime+" min":""),dp=(d.maxd!==""&&d.maxd!=null)?d.maxd+" "+u.depth:"";
  var line=[dp?"max "+esc(dp):"",tm?"time "+esc(tm):""].filter(Boolean).join(" · ");
  return '<div class="lbcard lbdive'+(SEL[d.id]?" sel":"")+'" data-id="'+esc(d.id)+'" tabindex="0" role="button" aria-label="Open dive '+esc(d.n)+'"><span class="lbck">'+(SEL[d.id]?"✓":"")+'</span><img class="th" alt="" hidden><div style="flex:1;min-width:0"><h3>#'+esc(d.n)+" · "+esc(d.site||"Dive")+'</h3><div class="m">'+esc(d.date||"")+(d.loc?" · "+esc(d.loc):"")+'</div><div class="m">'+line+'</div><div><span class="lbpill">'+(fd?"Freediving":"Scuba")+'</span>'+(fd?(d.fdisc?'<span class="lbpill">'+esc(d.fdisc)+'</span>':""):gs)+(d.config&&!fd?'<span class="lbpill">'+esc(d.config)+'</span>':"")+'</div></div></div>'}).join("");
 Array.prototype.forEach.call($("lblist").querySelectorAll(".lbdive"),function(el){var id=el.dataset.id;kvGet("photos",id).then(function(p){if(p){var im=el.querySelector("img.th");im.src=p;im.hidden=false}})});
}
function renderAll(){renderStats();renderWarn();renderList();selUi()}

/* ---------- dive form ---------- */
var idPhoto=null;
function identHtml(p){idPhoto=p;return '<div class="lbnote" style="margin:.5rem 0"><b>Not sure what animal this is?</b><br><span style="font-size:.88rem">Tap <b>Identify</b> and pick Seek, iNaturalist or Google Lens from the list. They are free. Results can be wrong, so treat them as a hint. When you are done, come back here with the back button or your app switcher.</span><div style="margin-top:.4rem"><button class="lbb sm" type="button" data-lbid="share">Identify (share photo)</button> <a class="lbb grey sm" style="text-decoration:none;display:inline-block" target="_blank" rel="noopener" href="https://www.inaturalist.org/pages/seek_app">Seek app</a> <a class="lbb grey sm" style="text-decoration:none;display:inline-block" target="_blank" rel="noopener" href="https://lens.google.com/">Google Lens</a></div></div>'}
scope.listen(document,"click",function(e){var b=e.target.closest&&e.target.closest("[data-lbid]");if(!b||!idPhoto)return;
 fetch(idPhoto).then(function(r){return r.blob()}).then(function(bl){var file=new File([bl],"dive-photo.jpg",{type:"image/jpeg"});
  if(navigator.canShare&&navigator.canShare({files:[file]}))return navigator.share({files:[file],title:"Dive photo"}).catch(function(){});
  var u=URL.createObjectURL(bl),l=document.createElement("a");l.href=u;l.download="dive-photo.jpg";document.body.appendChild(l);l.click();setTimeout(function(){URL.revokeObjectURL(u);l.remove()},500)})});
var cur=null,curPhotos=null,phLoadErr=null,phDirty=false,phBusy=Promise.resolve(),sigDirty=false,sigData=null;
function gasRowHtml(g,i){var u=DB.settings.units;
 return '<div class="gasrow" data-i="'+i+'"><div class="lbg"><div><label>O₂ %<input data-g="o2" type="number" step="1" min="5" max="100" value="'+esc(g.o2)+'" placeholder="21"></label></div><div><label>He %<input data-g="he" type="number" min="0" max="95" value="'+esc(g.he)+'" placeholder="0"></label></div><div><label>Tank (litres)<input data-g="vol" type="number" step="0.1" value="'+esc(g.vol)+'" placeholder="12"></label></div><div><label>Start ('+u.press+')<input data-g="start" type="number" value="'+esc(g.start)+'"></label></div><div><label>End ('+u.press+')<input data-g="end" type="number" value="'+esc(g.end)+'"></label></div></div><div class="calc" data-calc></div>'+(i>0?'<button class="lbb grey sm" type="button" data-rm="'+i+'" style="margin-top:.4rem">Remove gas</button>':'')+'</div>'}
function readGases(){var rows=$("lbform").querySelectorAll(".gasrow"),out=[];Array.prototype.forEach.call(rows,function(r){var g={};Array.prototype.forEach.call(r.querySelectorAll("[data-g]"),function(i){g[i.dataset.g]=i.value});out.push(g)});return out}
function updCalc(){
 var f=$("lbform"),u=cur.u,maxd=num(f.elements.maxd.value),gs=readGases(),rows=f.querySelectorAll(".gasrow");
 gs.forEach(function(g,i){var c=rows[i].querySelector("[data-calc]"),t=gasName(g)+": MOD @1.4 = "+mod(g,u.depth,1.4)+" "+u.depth,bad=false;
  if(maxd!=null){var p=ppo2(g,maxd,u.depth);t+=" · ppO₂ at max depth "+p;if(p>1.4){bad=true;t+=" (over 1.4!)"}}
  c.textContent=t;c.className="calc"+(bad?" bad":"")});
 var tmp={gases:gs,btime:f.elements.btime.value,avgd:f.elements.avgd.value,u:u},s=sac(tmp);
 $("lbsac").textContent=s?"Surface air consumption (gas 1): about "+s+" L/min":"";
}
function addMics(){
 var SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR)return;
 var f=$("lbform"),rec=null,activeBtn=null;
 ["life","notes","site"].forEach(function(n){var el=f.elements[n];if(!el||el.dataset.mic)return;el.dataset.mic=1;
  var b=document.createElement("button");b.type="button";b.className="lbb grey sm";b.textContent="🎤 Speak";b.style.marginTop=".3rem";
  el.parentNode.insertBefore(b,el.nextSibling);
  b.onclick=function(){
   if(rec){try{rec.stop()}catch(e){}return}
   rec=new SR();rec.lang=(document.documentElement.lang||navigator.language||"en-US");rec.interimResults=false;rec.continuous=true;activeBtn=b;
   b.textContent="⏹ Stop";b.style.background="#c62828";b.style.color="#fff";
   rec.onresult=function(e){var t="";for(var i=e.resultIndex;i<e.results.length;i++)if(e.results[i].isFinal)t+=e.results[i][0].transcript;
    if(t){t=t.trim();el.value=(el.value&&!/\s$/.test(el.value)?el.value+" ":el.value)+t;el.dispatchEvent(new Event("input",{bubbles:true}))}};
   rec.onerror=function(e){if(e.error==="not-allowed"||e.error==="service-not-allowed")alert("Microphone is blocked. Allow the microphone for this site in your browser settings, or use the microphone key on your phone keyboard.")};
   rec.onend=function(){rec=null;b.textContent="🎤 Speak";b.style.background="";b.style.color=""};
   try{rec.start()}catch(e){rec=null;b.textContent="🎤 Speak";b.style.background="";b.style.color=""}
  }})}
function openForm(d,asNew){
 var isNew=!d||!!asNew;cur=d?JSON.parse(JSON.stringify(d)):{id:uid(),n:nextNo(),date:today(),gases:[{o2:"21",he:"",vol:"12",start:"200",end:""}],u:JSON.parse(JSON.stringify(DB.settings.units))};
 if(!cur.u)cur.u=JSON.parse(JSON.stringify(DB.settings.units));if(!cur.gases||!cur.gases.length)cur.gases=[{o2:"21",he:"",vol:"",start:"",end:""}];
 if(isNew&&!d&&DB.dives.length){var last=DB.dives.slice().sort(function(a,b){return (b.date||"").localeCompare(a.date||"")||b.n-a.n})[0];["config","suit","weight"].forEach(function(k){if(last[k])cur[k]=last[k]})}
 curPhotos=null;phLoadErr=null;phDirty=false;phBusy=Promise.resolve();sigDirty=false;sigData=cur.sig||null;
 var h='<h2>'+(isNew?"New dive":"Edit dive #"+esc(cur.n))+'</h2><p style="font-size:.85rem;color:#555;margin:0">Units: '+cur.u.depth+', '+cur.u.press+', °'+cur.u.temp+', '+cur.u.weight+' (change in Settings)</p>';
 SECTIONS.forEach(function(s){
  h+='<div class="lbsec" data-sec="'+s[0]+'"><h4>'+s[0]+'</h4>';
  if(s[0]==="Gas and equipment"){h+='<div id="lbgases">'+cur.gases.map(gasRowHtml).join("")+'</div><button class="lbb grey sm" type="button" id="lbaddgas">+ Add gas (deco, stage, bailout)</button><div class="calc" id="lbsac"></div>'}
  h+='<div class="lbg">'+s[1].map(function(f){
   var v=cur[f.id]==null?"":cur[f.id],inner;
   if(f.type==="select")inner='<select name="'+f.id+'">'+f.opts.map(function(o){return '<option'+(o===v?" selected":"")+'>'+esc(o)+'</option>'}).join("")+'</select>';
   else if(f.type==="textarea")inner='<textarea name="'+f.id+'" rows="3">'+esc(v)+'</textarea>';
   else inner='<input name="'+f.id+'" type="'+f.type+'"'+(f.type==="number"?' step="any" inputmode="decimal"':"")+' value="'+esc(v)+'">';
   return '<div class="'+f.cls+'"><label>'+esc(lab(f.label))+inner+'</label></div>'}).join("")+'</div>';
  if(s[0]==="People")h+='<label style="font-size:.82rem;font-weight:600;display:block;margin-top:.6rem">Signature (instructor or buddy, optional)</label><canvas class="sig" id="lbsig" width="680" height="220"></canvas><button class="lbb grey sm" type="button" id="lbsigclr" style="margin-top:.3rem">Clear signature</button>';
  h+='</div>';
 });
 h+='<h4>Photos</h4><div id="lbphwrap"></div><label class="lbb sm" style="display:inline-block;cursor:pointer">+ Add photos<input type="file" id="lbphoto" accept="image/*" multiple style="display:none"></label> <span class="lbmini" id="lbphmsg"></span>';
 h+='<div class="lbfoot"><button class="lbb pink" id="lbsave" type="button">Save dive</button><button class="lbb grey" type="button" id="lbcancel">Cancel</button></div>';
 $("lbform").innerHTML=h;
 var f=$("lbform");
 // photo preview
 var phLoad=getDivePhotos(cur.id).catch(function(e){phLoadErr=(e&&(e.name||e.message))||"read failed";return null}).then(function(a){if(a===null){$("lbphmsg").textContent="Photos could not be read ("+phLoadErr+"). Photo changes are switched off for this dive so nothing is lost.";return}if(curPhotos===null)curPhotos=a;showPhotos()});
 function showPhotos(){var a=curPhotos||[];$("lbphwrap").innerHTML=a.length?'<div style="display:flex;flex-wrap:wrap;gap:.5rem;margin-bottom:.4rem">'+a.map(function(p,i){return '<figure style="margin:0;text-align:center"><img src="'+p+'" alt="Dive photo '+(i+1)+'" style="width:110px;height:110px;object-fit:cover;border-radius:10px;display:block"><button class="lbb grey sm" type="button" data-phrm="'+i+'" style="margin-top:.25rem">Remove</button></figure>'}).join("")+'</div>'+identHtml(a[0]):"";$("lbphmsg").textContent=a.length?a.length+" photo"+(a.length>1?"s":""):""}
 // dive-site autocomplete + map position
 (function(){var si=f.elements.site;if(!si)return;si.setAttribute("list","lbsites");si.setAttribute("autocomplete","off");
  var dl=$("lbsites");if(!dl){dl=document.createElement("datalist");dl.id="lbsites";root.appendChild(dl)}
  var hint=document.createElement("div");hint.style.cssText="font-size:.78rem;color:#555;margin:.3rem 0";
  hint.innerHTML='Start typing to pick from the world dive-site list, or fill in latitude and longitude yourself. <button class="lbb grey sm" type="button" id="lbgps">Use my location</button> <a href="/divemap/" target="_blank">Open the map</a>';
  var lonw=f.elements.lon.closest("div");lonw.parentNode.insertBefore(hint,lonw.nextSibling);
  $("lbgps").onclick=function(){if(!navigator.geolocation){alert("Location is not available on this device.");return}navigator.geolocation.getCurrentPosition(function(p){f.elements.lat.value=p.coords.latitude.toFixed(5);f.elements.lon.value=p.coords.longitude.toFixed(5)},function(){alert("Could not get your location. You can type the numbers instead.")},{timeout:15000})};
  function fill(list){dl.innerHTML=list.map(function(x){return '<option value="'+esc(x.n)+'">'+esc(x.c)+'</option>'}).join("");
   si.addEventListener("change",function(){var m=list.filter(function(x){return x.n===si.value})[0];if(!m)return;if(!f.elements.loc.value)f.elements.loc.value=m.c;if(!f.elements.lat.value){f.elements.lat.value=m.la;f.elements.lon.value=m.lo}})}
  if(window.__PWSITES)fill(window.__PWSITES);else fetch("/data/dive-sites.json").then(function(r){return r.json()}).then(function(j){window.__PWSITES=j;fill(j)}).catch(function(){})})();
 function shrink(file){return new Promise(function(res){var r=new FileReader();r.onerror=function(){res(null)};r.onload=function(){var im=new Image();im.onerror=function(){res(null)};im.onload=function(){var s=Math.min(1,1000/Math.max(im.width,im.height)),c=document.createElement("canvas");c.width=Math.round(im.width*s);c.height=Math.round(im.height*s);c.getContext("2d").drawImage(im,0,0,c.width,c.height);res(c.toDataURL("image/jpeg",0.72))};im.src=r.result};r.readAsDataURL(file)})}
 $("lbphoto").onchange=function(){var files=Array.prototype.slice.call(this.files||[]);this.value="";if(!files.length)return;
  phBusy=phLoad.then(function(){if(phLoadErr)return;var bad=0,full=0;return files.reduce(function(pr,file){return pr.then(function(){if(curPhotos.length>=MAXPH){full++;return}return shrink(file).then(function(p){if(p&&isPhoto(p)){curPhotos.push(p);phDirty=true}else bad++})})},Promise.resolve()).then(function(){showPhotos();
   if(bad||full)$("lbphmsg").textContent=(bad?bad+" file(s) could not be read as a photo. ":"")+(full?"Max "+MAXPH+" photos per dive. ":"")})})};
 $("lbphwrap").addEventListener("click",function(e){var i=e.target.dataset&&e.target.dataset.phrm;if(i==null||i==="")return;curPhotos.splice(+i,1);phDirty=true;showPhotos()});
 // gases
 $("lbaddgas").onclick=function(){var gs=readGases();gs.push({o2:"",he:"",vol:"",start:"",end:""});cur.gases=gs;$("lbgases").innerHTML=gs.map(gasRowHtml).join("");updCalc()};
 f.addEventListener("click",function(e){var rm=e.target.dataset&&e.target.dataset.rm;if(rm!=null&&rm!==""){var gs=readGases();gs.splice(+rm,1);cur.gases=gs;$("lbgases").innerHTML=gs.map(gasRowHtml).join("");updCalc()}});
 f.addEventListener("input",updCalc);updCalc();
 function applyType(){var fd=f.elements.dtype.value==="Freediving";
  Array.prototype.forEach.call(f.querySelectorAll(".lbsec"),function(el){var n=el.dataset.sec;if(n==="Gas and equipment")el.style.display=fd?"none":"";if(n==="Freediving")el.style.display=fd?"":"none"});
  ["btime","rtime","avgd","stop","deco"].forEach(function(n){var w=f.elements[n]&&f.elements[n].closest("div");if(w)w.style.display=fd?"none":""})}
 f.elements.dtype.addEventListener("change",applyType);applyType();
 // signature
 var cv=$("lbsig"),cx=cv.getContext("2d"),drawing=false;cx.lineWidth=4;cx.lineCap="round";cx.strokeStyle="#040626";
 if(sigData){var im2=new Image();im2.onload=function(){cx.drawImage(im2,0,0,cv.width,cv.height)};im2.src=sigData}
 function pt(e){var r=cv.getBoundingClientRect();return [(e.clientX-r.left)*cv.width/r.width,(e.clientY-r.top)*cv.height/r.height]}
 cv.onpointerdown=function(e){drawing=true;sigDirty=true;var p=pt(e);cx.beginPath();cx.moveTo(p[0],p[1]);cv.setPointerCapture(e.pointerId);e.preventDefault()};
 cv.onpointermove=function(e){if(!drawing)return;var p=pt(e);cx.lineTo(p[0],p[1]);cx.stroke()};
 cv.onpointerup=cv.onpointercancel=function(){drawing=false};
 $("lbsigclr").onclick=function(){cx.clearRect(0,0,cv.width,cv.height);sigDirty=true;sigData=null;cur.sig=null};
 $("lbcancel").onclick=function(){$("lbdlg").close()};
 $("lbsave").onclick=function(){
  var d=JSON.parse(JSON.stringify(cur));
  FIELDS.forEach(function(fl){d[fl.id]=f.elements[fl.id].value});
  d.n=parseInt(d.n,10)||nextNo();d.gases=readGases().filter(function(g){return g.o2||g.he||g.vol||g.start||g.end});
  if(sigDirty){var blank=document.createElement("canvas");blank.width=cv.width;blank.height=cv.height;d.sig=(cv.toDataURL()===blank.toDataURL())?null:cv.toDataURL("image/png")}
  d.updated=new Date().toISOString();
  var i=DB.dives.findIndex(function(x){return x.id===d.id});if(i>-1)DB.dives[i]=d;else DB.dives.push(d);
  var phErr=null;
  phBusy.catch(function(){}).then(function(){return phDirty&&!phLoadErr?setDivePhotos(d.id,curPhotos):{ok:true}}).then(function(r){if(!r.ok)phErr=r.err;return save()}).then(function(ok){$("lbdlg").close();renderAll();
   if(phErr||!ok)alert((ok?"The dive was saved, but its photos could NOT be stored on this device ("+phErr+"). ":"This dive could NOT be saved on this device ("+LBS.lastErr()+"). ")+"Free some storage space and try again.");else savedDlg(d)});
 };
 addMics();$("lbdlg").showModal();
}

function savedDlg(d){
 var dl=$("lbsaved");if(!dl){dl=document.createElement("dialog");dl.id="lbsaved";dl.className="lbdlg";root.appendChild(dl)}
 var one=function(fn){SEL={};SEL[d.id]=1;try{fn()}finally{SEL={};selUi()}};
 dl.innerHTML='<div style="padding:1.1rem 1.2rem"><h2 style="margin:.1rem 0 .4rem">&#10003; Dive saved</h2><p class="lbmini" style="font-size:.95rem">#'+esc(d.n)+' &middot; '+esc(d.site||"Dive")+'. Want to keep a copy?</p><div style="display:flex;flex-direction:column;gap:.5rem;margin-top:.8rem"><button class="lbb green" type="button" id="svbk">&#128190; Refresh my backup</button><button class="lbb" type="button" id="svcsv">Export this dive (CSV)</button><button class="lbb" type="button" id="svprt">Print this dive</button><button class="lbb grey" type="button" id="svok">Done</button></div></div>';
 dl.showModal();
 $("svok").onclick=function(){dl.close()};
 $("svbk").onclick=function(){dl.close();doExport()};
 $("svcsv").onclick=function(){dl.close();one(function(){$("lbcsv").onclick()})};
 $("svprt").onclick=function(){dl.close();setTimeout(function(){one(function(){$("lbprt").onclick()})},150)};
}

function openTools(){var d=$("lbtooldlg");if(!d.open)d.showModal()}
$("lbtoolopen").onclick=function(e){e.preventDefault();openTools()};$("lbtoolx").onclick=function(){$("lbtooldlg").close()};
$("lbtooldlg").addEventListener("click",function(e){var b=e.target.closest("button");if(b&&b.id!=="lbtoolx"&&b.id!=="lbimp"&&b.id!=="lbexp")setTimeout(function(){$("lbtooldlg").close()},0)});
/* ---------- list actions ---------- */
function viewDive(d){
 var u=d.u||DB.settings.units,h='<h2>#'+esc(d.n)+" · "+esc(d.site||"Dive")+'</h2>',fd=d.dtype==="Freediving";
 SECTIONS.forEach(function(sec){
  if(sec[0]==="Gas and equipment"&&fd)return;if(sec[0]==="Freediving"&&!fd)return;
  var rows=sec[1].filter(function(f){var v=d[f.id];if(v===""||v==null)return false;if(fd&&["btime","rtime","avgd","stop","deco"].indexOf(f.id)>-1)return false;return true}).map(function(f){var lb=lab(f.label).replace(/\s*\((?:m|ft|kg|lb|°[CF])\)/,"");var v=String(d[f.id]);if(["maxd","avgd","vis"].indexOf(f.id)>-1)v+=" "+u.depth;if(f.id==="weight")v+=" "+u.weight;if(f.id==="tsurf"||f.id==="tbot")v+=" °"+u.temp;return '<div class="vrow"><span>'+esc(lb)+'</span><b>'+esc(v)+'</b></div>'}).join("");
  var gas="";if(sec[0]==="Gas and equipment"&&!fd)gas=(d.gases||[]).map(function(g,i){return '<div class="vrow"><span>Gas '+(i+1)+'</span><b>'+esc(gasName(g))+(g.vol?", "+esc(g.vol)+" L":"")+(g.start?", "+esc(g.start)+(g.end?" → "+esc(g.end):"")+" "+u.press:"")+'</b></div>'}).join("");
  if(rows||gas)h+='<h4>'+sec[0]+'</h4>'+gas+rows});
 var sc=sac(d);if(sc)h+='<div class="vrow"><span>SAC (gas 1)</span><b>about '+sc+' L/min</b></div>';
 h+='<div id="lbvph"></div>'+(d.sig?'<h4>Signature</h4><img src="'+d.sig+'" alt="Signature" style="max-width:260px;background:#fff;border-radius:8px">':"")+'<div class="lbfoot"><button class="lbb" data-v="edit" type="button">Edit</button><button class="lbb grey" data-v="dup" type="button">Copy as new</button><button class="lbb red" data-v="del" type="button">Delete</button><button class="lbb grey" data-v="close" type="button">Close</button></div>';
 $("lbview").innerHTML=h;
 getDivePhotos(d.id).then(function(a){if(a.length)$("lbvph").innerHTML='<h4>'+(a.length>1?a.length+" photos":"Photo")+'</h4>'+a.map(function(p,i){return '<img src="'+p+'" alt="Dive photo '+(i+1)+'" style="max-width:100%;border-radius:10px;display:block;margin-bottom:.5rem">'}).join("")+identHtml(a[0])},function(e){$("lbvph").innerHTML='<p class="lbwarn">The photos of this dive could not be read ('+esc((e&&(e.name||e.message))||e)+'). They are not deleted: reload the page.</p>'});
 $("lbview").onclick=function(e){var a=e.target.dataset&&e.target.dataset.v;if(!a)return;
  if(a==="close"){$("lbviewdlg").close();return}
  $("lbviewdlg").close();
  if(a==="edit")openForm(d);
  if(a==="dup"){var c=JSON.parse(JSON.stringify(d));c.id=uid();c.n=nextNo();c.date=today();c.sig=null;(c.gases||[]).forEach(function(g){g.end=""});openForm(c,true)}
  if(a==="del"&&confirm("Delete dive #"+d.n+"? This cannot be undone (unless you have a backup).")){DB.dives=DB.dives.filter(function(x){return x.id!==d.id});setDivePhotos(d.id,[]).then(function(){return save()}).then(renderAll)}};
 $("lbviewdlg").showModal()}
function openFromCard(e){var el=e.target.closest(".lbdive");if(!el)return;if(selMode){var i=el.dataset.id;if(SEL[i])delete SEL[i];else SEL[i]=1;el.classList.toggle("sel",!!SEL[i]);el.querySelector(".lbck").textContent=SEL[i]?"✓":"";selUi();return}var d=DB.dives.filter(function(x){return x.id===el.dataset.id})[0];if(d)viewDive(d)}
$("lblist").addEventListener("click",openFromCard);
$("lblist").addEventListener("keydown",function(e){if(e.key==="Enter"||e.key===" "){e.preventDefault();openFromCard(e)}});
['lbfty','lbfcfg','lbfsite'].forEach(function(i){$(i).onchange=renderList});
$("lbfclr").onclick=function(){$("lbfty").value="";$("lbfcfg").value="";$("lbfsite").value="";$("lbq").value="";renderList()};
$("lbnew").onclick=function(){openForm(null)};
$("lbq").oninput=renderList;

/* ---------- backup / restore / csv / print ---------- */
function stamp(){return new Date().toISOString().slice(0,10)}
function mb(n){return n>=1048576?(n/1048576).toFixed(1)+" MB":Math.max(1,Math.round(n/1024))+" KB"}
function infoDlg(html){var dl=$("lbinfo");if(!dl){dl=document.createElement("dialog");dl.id="lbinfo";dl.className="lbdlg";root.appendChild(dl)}
 dl.innerHTML='<div style="padding:1.1rem 1.2rem">'+html+'<div class="lbfoot"><button class="lbb grey" type="button" id="lbinfook">OK</button></div></div>';$("lbinfook").onclick=function(){dl.close()};if(!dl.open)dl.showModal()}
function buildBackup(ph){
 var ids={},good={},bad=[],orphan=0;DB.dives.forEach(function(d){ids[String(d.id)]=1});
 Object.keys(ph).forEach(function(k){if(!isPhoto(ph[k])){bad.push(k);return}good[k]=ph[k];if(!ids[diveOf(k)])orphan++});
 var np=Object.keys(good).length,withPh=Object.keys(groupPhotos(good)).filter(function(id){return ids[id]}).length;
 var out=window.PWDCore.backupFormats.makeLogbook({exported:new Date().toISOString(),counts:{dives:DB.dives.length,photos:np},settings:DB.settings,dives:DB.dives,photos:good});
 var json=JSON.stringify(out);
 var back=JSON.parse(json);if(Object.keys(back.photos).length!==np||back.dives.length!==DB.dives.length)throw new Error("Backup self-check failed");
 return {json:json,dives:DB.dives.length,photos:np,withPh:withPh,bad:bad,orphan:orphan}}
function doExport(){
 allPhotos().then(function(ph){
  var b=buildBackup(ph);
  var blob=new Blob([b.json],{type:"application/json"}),name="pinkwhale-logbook-"+stamp()+".json",file;
  function done(){DB.settings.lastBackup=new Date().toISOString();DB.settings.changes=0;save(false).then(renderAll);
   infoDlg('<h2 style="margin:.1rem 0 .5rem">&#10003; Backup file made</h2><p><b>'+b.dives+' dives</b> and <b>'+b.photos+' photos</b>'+(b.photos?' (on '+b.withPh+' dives)':'')+', about '+mb(blob.size)+'.</p>'+
    (b.bad.length?'<p class="lbwarn">'+b.bad.length+' damaged photo entr'+(b.bad.length>1?'ies':'y')+' could not be included.</p>':'')+
    (b.orphan?'<p class="lbmini">'+b.orphan+' photo(s) belong to dives that are no longer in the logbook. They are kept in the file.</p>':'')+
    '<p class="lbmini">File: '+esc(name)+'. Check this number of photos when you restore it on the other device.</p>')}
  try{file=new File([blob],name,{type:"application/json"})}catch(e){}
  if(file&&navigator.canShare&&navigator.canShare({files:[file]})&&/Android|iPhone|iPad/i.test(navigator.userAgent)){
   navigator.share({files:[file],title:"My dive logbook backup"}).then(done).catch(function(){download()});
  }else download();
  function download(){var a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();setTimeout(function(){URL.revokeObjectURL(a.href);a.remove()},500);done()}
 }).catch(function(e){infoDlg('<h2 style="margin:.1rem 0 .5rem">Backup NOT made</h2><p>The photos on this device could not be read ('+esc(e&&(e.name||e.message)||e)+'). No file was saved. Close other logbook tabs and try again.</p>')});
}
$("lbexp").onclick=doExport;
/* Restore helpers. A backup's photos are keyed by dive id (see "photos: several per dive"). */
function analyzeBackup(data){
 var ph=data.photos&&typeof data.photos==="object"?data.photos:{},ids={},valid={},bad=[],orphan=0,warn=[];
 data.dives.forEach(function(d){if(d&&d.id!=null&&d.id!=="")ids[String(d.id)]=1});
 Object.keys(ph).forEach(function(k){if(!isPhoto(ph[k])){bad.push(k);return}valid[k]=ph[k];if(!ids[diveOf(k)])orphan++});
 var groups=groupPhotos(valid),np=Object.keys(valid).length,existing=0,newer=0;
 data.dives.forEach(function(d){if(!d||d.id==null)return;var x=DB.dives.filter(function(y){return y.id===String(d.id)})[0];if(!x)return;existing++;if((d.updated||"")>(x.updated||""))newer++});
 if(bad.length)warn.push(bad.length+' photo entr'+(bad.length>1?'ies are':'y is')+' damaged and will be skipped.');
 if(data.counts&&typeof data.counts.photos==="number"&&data.counts.photos!==np)warn.push('The file says it holds '+data.counts.photos+' photos, but only '+np+' can be read. It may be incomplete.');
 if(data.source==="diver-safety-copy")warn.push('This is an older <b>safety copy</b>, not a fresh backup. Dives and photos added after '+esc(String(data.exported||"").slice(0,10))+' are not in it.');
 if(orphan)warn.push(orphan+' photo(s) in the file have no matching dive. They will be kept but not shown.');
 return {valid:valid,groups:groups,photos:np,withPh:Object.keys(groups).filter(function(id){return ids[id]}).length,bad:bad,orphan:orphan,existing:existing,newerInFile:newer,warn:warn}}
function restoreBackup(data,A,replace){
 var R={dives:0,added:0,updated:0,keptHere:0,phSaved:0,phHere:0,phFailed:0,errs:[],bad:A.bad.length};
 var incoming=data.dives.filter(function(d){return d&&typeof d==="object"}).map(function(d){d.id=String(d.id!=null&&d.id!==""?d.id:uid());return d});
 if(replace)return replaceRestore(data,A,R,incoming);
 var before=JSON.stringify(DB);
 return Promise.resolve().then(function(){
  var fileWins={};
  incoming.forEach(function(d){R.dives++;var i=DB.dives.findIndex(function(x){return x.id===d.id});
   if(i<0){DB.dives.push(d);R.added++;fileWins[d.id]=1}else if((d.updated||"")>(DB.dives[i].updated||"")){DB.dives[i]=d;R.updated++;fileWins[d.id]=1}else R.keptHere++});
  if(!replace&&data.settings){var s=data.settings,me=DB.settings;if(!me.name)me.name=s.name||"";if(!me.cert)me.cert=s.cert||"";if(!me.certNo)me.certNo=s.certNo||"";if(!me.priorDives)me.priorDives=s.priorDives||0;if(!me.priorHours)me.priorHours=s.priorHours||0}
  /* dives first, so a photo is never stored for a dive that is not saved */
  return save(false).then(function(ok){if(!ok){DB=JSON.parse(before);throw new Error("The dives could not be saved on this device ("+LBS.lastErr()+"). Nothing was changed.")}
   var ids=Object.keys(A.groups);
   return ids.reduce(function(p,id){return p.then(function(){var fromFile=A.groups[id];
    return getDivePhotos(id).catch(function(e){return {readErr:(e&&(e.name||e.message))||"read failed"}}).then(function(here){
     /* Could not read this dive's device photos: write nothing for it, report it. */
     if(here&&here.readErr){R.phFailed+=fromFile.length;R.errs.push("dive "+id+": device photos could not be read ("+here.readErr+"), nothing changed");return}
     var win=fileWins[id]?fromFile:here,lose=fileWins[id]?here:fromFile,merged=win.slice();
     lose.forEach(function(x){if(merged.indexOf(x)<0)merged.push(x)});
     var fresh=fromFile.filter(function(x){return here.indexOf(x)<0}).length;R.phHere+=fromFile.length-fresh;
     var same=merged.length===here.length&&merged.every(function(x,i){return x===here[i]});
     if(same)return;
     return setDivePhotos(id,merged).then(function(r){if(r.ok)R.phSaved+=fresh;else{R.phFailed+=fresh;R.errs.push("dive "+id+": "+r.err)}})})})},Promise.resolve())});
 }).then(function(){return finishRestore(R)})}
/* replaceAllAtomic (one transaction over "kv" + "photos") lives in the shared core: LBS.replaceAllAtomic. */
function replaceRestore(data,A,R,incoming){
 var nd=defaults();nd.settings=Object.assign(defaults().settings,data.settings||{});
 incoming.forEach(function(d){R.dives++;var i=nd.dives.findIndex(function(x){return x.id===d.id});
  if(i<0){nd.dives.push(d);R.added++}else if((d.updated||"")>(nd.dives[i].updated||""))nd.dives[i]=d});
 return replaceAllAtomic(nd,A.groups).then(function(ok){
  if(!ok)throw new Error("Replace stopped: the new logbook could not be saved ("+LBS.lastErr()+"). Nothing was changed: your dives and photos are as before.");
  DB=nd;Object.keys(A.groups).forEach(function(id){R.phSaved+=A.groups[id].length});
  return allPhotos().then(function(now){var want=0,got=Object.keys(now).length;Object.keys(A.groups).forEach(function(id){want+=A.groups[id].length});
   var g=groupPhotos(now),same=got===want&&Object.keys(A.groups).every(function(id){var a=A.groups[id],b=g[id]||[];return a.length===b.length&&a.every(function(x,i){return x===b[i]})});
   if(!same){R.phSaved=0;R.phFailed+=Math.max(1,want);R.errs.push("photo store does not match the backup ("+got+" stored, "+want+" expected)")}})
 }).then(function(){return finishRestore(R)})}
function finishRestore(R){if(!R.phFailed){DB.settings.lastBackup=new Date().toISOString();DB.settings.changes=0}return save(false).then(function(){return R})}
function restoreReport(R){
 var okAll=!R.phFailed;
 return '<h2>'+(okAll?'&#10003; Backup restored':'Restore finished with problems')+'</h2><p><b>'+R.dives+' dives</b>: '+R.added+' added, '+R.updated+' updated, '+R.keptHere+' kept as they are (same or newer on this device).</p>'+
  '<p><b>Photos</b>: '+R.phSaved+' restored and checked'+(R.phHere?', '+R.phHere+' already on this device':'')+'.</p>'+
  (R.phFailed?'<p class="lbwarn"><b>'+R.phFailed+' photo(s) could NOT be saved</b> on this device ('+esc(R.errs.slice(0,3).join("; "))+'). Your backup file still has them: free some storage space and restore again with Merge.</p>':'')+
  (R.bad?'<p class="lbwarn">'+R.bad+' damaged photo entr'+(R.bad>1?'ies':'y')+' in the file were skipped.</p>':'')}
$("lbimp").onclick=function(){$("lbfile").click()};
$("lbfile").onchange=function(){
 var file=this.files[0];this.value="";if(!file)return;var r=new FileReader();
 r.onload=function(){var data;try{data=JSON.parse(r.result)}catch(e){alert("That file could not be read.");return}
  if(!window.PWDCore.backupFormats.isLogbook(data)){alert("This is not a Pinkwhale logbook backup file.");return}
  var A=analyzeBackup(data);
  $("lbimpform").innerHTML='<h2>Restore backup</h2><p>The file holds <b>'+data.dives.length+' dives</b> and <b>'+A.photos+' photos</b>'+(A.photos?' (on '+A.withPh+' dives)':'')+(data.exported?' (saved '+esc(String(data.exported).slice(0,10))+')':'')+'.</p>'+
   (A.existing?'<p class="lbmini">'+A.existing+' of these dives are already on this device: '+A.newerInFile+' newer in the file, '+(A.existing-A.newerInFile)+' same or newer here. Photos are never removed by Merge.</p>':'')+
   A.warn.map(function(w){return '<p class="lbwarn">'+w+'</p>'}).join("")+
   '<p><b>Merge</b> adds them to what is on this device and keeps the newer version of any dive that exists in both. <b>Replace</b> deletes this device\'s logbook first.</p><div class="lbfoot"><button class="lbb green" type="button" id="lbmerge">Merge</button><button class="lbb red" type="button" id="lbrepl">Replace everything</button><button class="lbb grey" type="button" id="lbimpc">Cancel</button></div>';
  $("lbimpc").onclick=function(){$("lbimpdlg").close()};
  function apply(replace){
   $("lbimpform").innerHTML='<h2>Restoring…</h2><p>Saving and checking every dive and photo. Keep this page open.</p>';
   restoreBackup(data,A,replace).then(function(R){renderAll();$("lbimpform").innerHTML=restoreReport(R)+'<div class="lbfoot"><button class="lbb grey" type="button" id="lbimpok">OK</button></div>';$("lbimpok").onclick=function(){$("lbimpdlg").close()}})
   .catch(function(e){renderAll();$("lbimpform").innerHTML='<h2>Restore NOT finished</h2><p class="lbwarn">'+esc(e&&(e.message||e.name)||e)+'</p><p>Your backup file is unchanged. Free some storage space and try again.</p><div class="lbfoot"><button class="lbb grey" type="button" id="lbimpok">OK</button></div>';$("lbimpok").onclick=function(){$("lbimpdlg").close()}});
  }
  $("lbmerge").onclick=function(){apply(false)};
  $("lbrepl").onclick=function(){if(confirm("Replace everything on this device with the backup?"))apply(true)};
  $("lbimpdlg").showModal();
 };r.readAsText(file);
};
function csvCell(v){v=v==null?"":String(v);return /[",\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v}
$("lbsel").onclick=function(){selMode=!selMode;renderList();selUi()};
$("lbcsv").onclick=function(){
 var cols=["n","date","time","site","loc","entry","purpose","dtype","fdisc","ftime","fdist","fhold","fsi","maxd","avgd","btime","rtime","stop","si","deco","config","suit","weight","tsurf","tbot","vis","current","water","weather","buddy","instr","instrno","life","notes"];
 var head=cols.concat(["depth_unit","pressure_unit","temp_unit","weight_unit","gas1","gas1_vol_l","gas1_start","gas1_end","gas2","gas2_vol_l","gas2_start","gas2_end","sac_l_min"]);
 var rows=exportSet().sort(function(a,b){return (a.date||"").localeCompare(b.date||"")||a.n-b.n}).map(function(d){var u=d.u||DB.settings.units,g=d.gases||[];
  return cols.map(function(c){return csvCell(d[c])}).concat([u.depth,u.press,u.temp,u.weight]).concat([0,1].reduce(function(a,i){var x=g[i];return a.concat(x?[gasName(x),x.vol,x.start,x.end]:["","","",""])},[])).concat([sac(d)||""]).map(csvCell).join(",")});
 var blob=new Blob(["﻿"+head.join(",")+"\n"+rows.join("\n")],{type:"text/csv"}),a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="pinkwhale-logbook-"+stamp()+".csv";document.body.appendChild(a);a.click();setTimeout(function(){a.remove()},500);
};
$("lbprt").onclick=function(){
 var s=DB.settings,ds=exportSet().sort(function(a,b){return (a.date||"").localeCompare(b.date||"")||a.n-b.n});
 $("lbprint").innerHTML='<h2 style="text-align:left">Dive logbook'+(s.name?" – "+esc(s.name):"")+'</h2><p>'+(s.cert?esc(s.cert)+" ":"")+(s.certNo?esc(s.certNo):"")+' · printed '+stamp()+' · pinkwhaleclub.com</p><table><tr><th>#</th><th>Date</th><th>Site</th><th>Max depth</th><th>Time</th><th>Gas</th><th>Tank start/end</th><th>Temp</th><th>Buddy / instructor</th><th>Notes</th></tr>'+ds.map(function(d){var u=d.u||s.units;var g=(d.gases||[]).map(function(x){return gasName(x)}).join(", "),t=(d.gases||[]).map(function(x){return (x.start||"")+"/"+(x.end||"")}).join(" ; ");
  return '<tr><td>'+esc(d.n)+'</td><td>'+esc(d.date)+'</td><td>'+esc(d.site)+(d.loc?", "+esc(d.loc):"")+'</td><td>'+esc(d.maxd)+" "+u.depth+'</td><td>'+(d.dtype==='Freediving'?esc(d.ftime||'')+' (freediving)':esc(d.btime)+' min')+'</td><td>'+esc(g)+'</td><td>'+esc(t)+' '+u.press+'</td><td>'+esc(d.tbot)+'</td><td>'+esc(d.buddy)+(d.instr?" / "+esc(d.instr):"")+'</td><td>'+esc(d.notes)+'</td></tr>'}).join("")+'</table>';
 window.print();
};

/* ---------- settings ---------- */
$("lbset").onclick=function(){
 var s=DB.settings,u=s.units;function sel(id,opts,v){return '<select name="'+id+'">'+opts.map(function(o){return '<option'+(o===v?" selected":"")+'>'+o+'</option>'}).join("")+'</select>'}
 $("lbsetform").innerHTML='<h2>Settings</h2><h4>Appearance</h4><div class="lbg"><div><label>Light or dark <select id="lbth"><option value="light">Light</option><option value="dark">Dark</option><option value="auto">Auto (follow phone)</option></select></label></div></div><h4>Units for new dives</h4><div class="lbg"><div><label>Depth'+sel("depth",["m","ft"],u.depth)+'</label></div><div><label>Pressure'+sel("press",["bar","psi"],u.press)+'</label></div><div><label>Temperature'+sel("temp",["C","F"],u.temp)+'</label></div><div><label>Weight'+sel("weight",["kg","lb"],u.weight)+'</label></div></div><p style="font-size:.85rem;color:#555">Each dive remembers the units it was logged in. Tank sizes are always in litres.</p><h4>About you</h4><div class="lbg"><div class="w2"><label>Name<input name="name" value="'+esc(s.name)+'"></label></div><div><label>Certification<input name="cert" value="'+esc(s.cert)+'" placeholder="e.g. Advanced"></label></div><div><label>Cert. number<input name="certNo" value="'+esc(s.certNo)+'"></label></div></div><h4>Dives before using this logbook</h4><div class="lbg"><div><label>Number of dives<input name="priorDives" type="number" value="'+esc(s.priorDives)+'"></label></div><div><label>Total hours<input name="priorHours" type="number" step="any" value="'+esc(s.priorHours)+'"></label></div></div><p style="font-size:.85rem;color:#555">These are added to your totals and set the numbering of new dives.</p><div class="lbfoot"><button class="lbb pink" type="button" id="lbsetsave">Save</button><button class="lbb grey" type="button" id="lbsetc">Cancel</button><button class="lbb red sm" type="button" id="lbwipe" style="margin-left:auto">Erase all data</button></div>';
 $("lbth").value=window.pwcThm?pwcThm():"light";$("lbth").onchange=function(){if(window.pwcTh)pwcTh(this.value)};
 var f=$("lbsetform");$("lbsetc").onclick=function(){$("lbsetdlg").close()};
 $("lbsetsave").onclick=function(){["name","cert","certNo"].forEach(function(k){s[k]=f.elements[k].value});s.priorDives=parseInt(f.elements.priorDives.value,10)||0;s.priorHours=num(f.elements.priorHours.value)||0;
  s.units={depth:f.elements.depth.value,press:f.elements.press.value,temp:f.elements.temp.value,weight:f.elements.weight.value};save(false).then(function(){$("lbsetdlg").close();renderAll()})};
 $("lbwipe").onclick=function(){if(confirm("Erase ALL dives, photos and settings from this device? Make a backup first!")&&confirm("Really erase everything?")){clearPhotos().then(function(ok){if(!ok)throw new Error(LBS.lastErr())}).then(function(){DB=defaults();return save(false)}).then(function(){$("lbsetdlg").close();renderAll()}).catch(function(e){alert("Erase stopped: the photos could not be removed ("+(e&&e.message)+"). Nothing was erased.")})}};
 $("lbsetdlg").showModal();
};

/* ---------- install hint ---------- */
var standalone=(window.matchMedia&&matchMedia("(display-mode: standalone)").matches)||navigator.standalone;
var deferred=null;
scope.listen(window,"beforeinstallprompt",function(e){e.preventDefault();deferred=e;showInstall()});
function showInstall(){
 if(standalone)return;var ios=/iPhone|iPad|iPod/i.test(navigator.userAgent);
 $("lbinstall").innerHTML='<div class="lbnote">📲 <b>Install this as an app.</b> '+(ios?'In Safari tap <b>Share</b>, then <b>Add to Home Screen</b>.':(deferred?'<button class="lbb pink sm" type="button" id="lbinst">Install</button>':'In your browser menu choose <b>Install app</b> or <b>Add to Home screen</b>.'))+'</div>';
 if($("lbinst"))$("lbinst").onclick=function(){deferred.prompt();deferred=null;$("lbinstall").innerHTML=""};
}

/* ---------- start ---------- */
openDB().then(function(){return kvGet("kv","db")}).then(function(d){
 if(scope.isDestroyed())return;
 DB=d&&d.app==="pinkwhale-logbook"?d:defaults();
 if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(function(){});
 if(LBS.usingMemory())$("lbbackwarn").innerHTML='<div class="lbwarn">Your browser blocks storage here (private mode?). Dives will be lost when you close the page. Use Back up before leaving.</div>';
 showInstall();renderAll();
 try{if(!DB.dives.length&&!DB.settings.welcomed&&!new URLSearchParams(location.search).get("do")){var wd=$("lbwelcome"),lg=(navigator.language||"en-US").toUpperCase(),imp=/-(US|GB|LR|MM)$/.test(lg)||lg==="EN";
  var pre=wd.querySelector('[data-wu="'+(imp?"imperial":"metric")+'"]');if(pre)pre.style.outline="3px solid #1fa855";
  wd.querySelectorAll("[data-wu]").forEach(function(b){b.onclick=function(){DB.settings.units=b.getAttribute("data-wu")==="imperial"?{depth:"ft",press:"psi",temp:"F",weight:"lb"}:{depth:"m",press:"bar",temp:"C",weight:"kg"};DB.settings.welcomed=true;save(false);wd.close()}});
  wd.addEventListener("cancel",function(){DB.settings.welcomed=true;save(false)});wd.showModal()}}catch(e){}
 try{var dd=new URLSearchParams(location.search).get("do");if(dd){var m={backup:"lbexp",restore:"lbimp",csv:"lbcsv",print:"lbprt",select:"lbsel",settings:"lbset"}[dd];if(m){history.replaceState(null,"",location.pathname);openTools();setTimeout(function(){var b=$(m);b.scrollIntoView({block:"center"});if(m==="lbset"||m==="lbsel"){b.click()}else{b.classList.add("lbpulse");setTimeout(function(){b.classList.remove("lbpulse")},4500)}},400)}}}catch(e){}
 try{var qp=new URLSearchParams(location.search);if(qp.get("newdive")){openForm(null);var ff=$("lbform");["site","loc","lat","lon"].forEach(function(k){if(qp.get(k)&&ff.elements[k])ff.elements[k].value=qp.get(k)});history.replaceState(null,"",location.pathname)}}catch(e){}
});
  return {destroy:scope.destroy,root:root,isDestroyed:scope.isDestroyed};
 }
 window.PWDUI.mountLogbook=mountLogbook;
 var initialRoot=document.getElementById("lb");
 if(initialRoot)window.PWDUI.activeLogbook=mountLogbook(initialRoot);
})();

(function(){
"use strict";
function mountMap(root){
 if(!root||!root.querySelector)throw new TypeError("Dive map root element required");
 var scope=window.PWDUI.createScope(root);
 function $(i){return scope.byId(i)}
function esc(s){return window.PWDUI.escapeHtml(s)}
function uid(){return Date.now().toString(36)+Math.random().toString(36).slice(2,7)}
function today(){return window.PWDCore.formats.todayISO()}
function num(v){var n=parseFloat(String(v).replace(",","."));return isNaN(n)?null:n}

var SPECIES=["Acropora coral","Angelfish","Anthias","Barracuda","Batfish","Black tip reef shark","Blue-spotted stingray","Blue tang","Boxfish","Bump-head parrotfish","Butterflyfish","Cardinalfish","Clownfish (anemonefish)","Cleaner shrimp","Cobia","Cownose ray","Cuttlefish","Damselfish","Dolphin","Dragonet","Eagle ray","Eel (moray)","Elkhorn coral","Filefish","Flamingo tongue snail","Flatworm","Frogfish","Garden eel","Ghost pipefish","Giant clam","Giant trevally","Goatfish","Goby","Green moray","Green turtle","Grey reef shark","Groupers","Grunts","Hammerhead shark","Hawksbill turtle","Hogfish","Humpback whale","Jackfish","Jellyfish","Lemon shark","Leopard shark","Lionfish","Lobster","Mackerel","Manta ray","Mandarinfish","Mantis shrimp","Moorish idol","Nassau grouper","Nudibranch","Nurse shark","Octopus","Oceanic whitetip shark","Parrotfish","Pipefish","Porcupinefish","Pufferfish","Queen angelfish","Rainbow runner","Reef octopus","Reef shark","Remora","Sailfish","Scorpionfish","Sea cucumber","Sea fan (gorgonian)","Sea horse","Sea snake","Sea star","Sea urchin","Sergeant major","Soldierfish","Spanish dancer","Spotted eagle ray","Squid","Squirrelfish","Stingray","Stonefish","Surgeonfish","Sweetlips","Tarpon","Tiger shark","Triggerfish","Trumpetfish","Tuna","Turtle","Whale shark","White-tip reef shark","Wrasse","Yellowtail snapper","Zebra shark","Other"];

/* ---------- storage: shared map core (same pinkwhale-map v1 database) ---------- */
var MAP=window.PWDCore.map;
var openDB=MAP.openDB,get=MAP.get,put=MAP.put,del=MAP.del,all=MAP.all;

var ST={app:"pinkwhale-map",v:1,visits:{},custom:[],centers:[],rates:{},changes:0,lastBackup:null};
function saveST(){ST.changes=(ST.changes||0)+1;return put("kv","st",ST)}

/* read-only look at the dive logbook, through the shared dive core (/shared/dive-core/logbook-store.js).
   Never creates the logbook database. LOG.photos keeps the raw store keys: photos[id] = cover, photos["id|n"] = more photos. */
function readLogbook(){var fail=function(e){return {dives:[],photos:{},error:String(e||"read failed")}};
 try{return window.PWDCore.logbook.readExisting().then(function(r){if(r.error)return fail(r.error);return {dives:r.dives,photos:r.photos,error:null}},fail)}catch(e){return Promise.resolve(fail(e))}}
/* A failed read is never shown as "no logged dives": say so on the page instead. */
function showLogReadError(){if(!LOG.error||$("dmlogerr"))return;var s=$("dmstats");if(!s)return;
 s.insertAdjacentHTML("beforebegin",'<div id="dmlogerr" role="alert" style="background:#fff4e5;color:#5a3a00;border:1px solid #f0b45a;border-radius:10px;padding:.7rem .9rem;margin:.6rem 0"><b>Your logbook could not be read just now.</b> Your logged dives and their photos are not shown on the map. Nothing was changed. Reload the page; if it keeps happening, open the logbook and save a backup.</div>')}

/* ---------- data ---------- */
var SITES=[],BYID={},LOG={dives:[],photos:{}},ALBUM={};
var pts=[];           // points on the map
var selId=null;
function nrm(s){return String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim()}
function buildPoints(){
 var byName={};SITES.forEach(function(s){byName[nrm(s.n)]=s});
 var P={};
 function pt(id,s,kind){if(!P[id])P[id]={id:id,n:s.n,c:s.c,la:s.la,lo:s.lo,site:s,kind:kind,dives:0,map:0,logs:[]};return P[id]}
 SITES.forEach(function(s){pt(s.id,s,"s")});
 ST.custom.forEach(function(s){s.custom=true;P[s.id]=null;pt(s.id,s,"c")});
 ST.centers.forEach(function(c){var id="dc"+c.id;P[id]={id:id,n:c.n,c:c.c,la:c.la,lo:c.lo,site:{id:id,n:c.n,c:c.c,la:c.la,lo:c.lo,t:"dive center",r:"Dive center",h:c.h||"",dc:true},kind:"dc",dives:0,map:0,logs:[],center:c}});
 Object.keys(ST.visits).forEach(function(id){var v=ST.visits[id];if(P[id]&&v&&v.n>0){P[id].map=v.n}});
 LOG.dives.forEach(function(d){
  var key=null,m=byName[nrm(d.site)];
  if(m)key=m.id;
  else{var la=num(d.lat),lo=num(d.lon);if(la!=null&&lo!=null&&Math.abs(la)<=90&&Math.abs(lo)<=180){
    key="L"+la.toFixed(2)+","+lo.toFixed(2);
    if(!P[key]){var s={id:key,n:d.site||"Logged dive",c:d.loc||"",r:"From your logbook",la:la,lo:lo,a:"s",t:"",d:"",l:"",s:"",h:"",w:"",fromLog:true};pt(key,s,"s")}}}
  if(key&&P[key]){P[key].logs.push(d)}});
 Object.keys(P).forEach(function(k){var p=P[k];if(!p)return;p.dives=p.map+p.logs.length;if(p.dives>0)p.kind=p.kind==="c"?"c":"v";if(p.site.fromLog)p.kind="v";});
 pts=Object.keys(P).map(function(k){return P[k]}).filter(Boolean);
}
function P_(id){for(var i=0;i<pts.length;i++)if(pts[i].id===id)return pts[i]}
function renderStats(){
 var vis=pts.filter(function(p){return p.dives>0}),cs={},tot=0;
 vis.forEach(function(p){if(p.c)cs[p.c]=1;tot+=p.dives});
 var np=Object.keys(ALBUM).length;
 var cc={};SITES.forEach(function(s){cc[s.c]=1});
 $("dmstats").innerHTML=[[vis.length,"Sites I dived"],[Object.keys(cs).length,"Countries"],[tot,"Dives on the map"],[SITES.length+ST.custom.length,"Dive sites listed"],[np,"Photos"]].map(function(a){return '<div><b>'+a[0]+'</b><span>'+a[1]+'</span></div>'}).join("")}

/* ---------- map engine ---------- */
var T=256,M={z:2,cx:0,cy:0,w:0,h:0,ox:0,oy:0,minz:1,tiles:{},pickMode:false};
function ws(z){return T*Math.pow(2,z)}
function proj(la,lo,z){var s=ws(z),x=(lo+180)/360*s,sl=Math.sin(la*Math.PI/180);sl=Math.max(-0.9999,Math.min(0.9999,sl));return [x,(0.5-Math.log((1+sl)/(1-sl))/(4*Math.PI))*s]}
function unproj(x,y,z){var s=ws(z),lo=x/s*360-180,n=Math.PI-2*Math.PI*y/s;return [180/Math.PI*Math.atan(0.5*(Math.exp(n)-Math.exp(-n))),lo]}
var el=$("pm"),layer=$("pmlayer");
function size(){M.w=el.clientWidth;M.h=el.clientHeight;M.minz=Math.max(1,Math.ceil(Math.log(M.h/T)/Math.LN2-0.001));if(M.z<M.minz)M.z=M.minz}
function clampC(){var s=ws(M.z);M.cx=((M.cx%s)+s)%s;if(s<=M.h)M.cy=s/2;else M.cy=Math.max(M.h/2,Math.min(s-M.h/2,M.cy))}
function setView(la,lo,z){size();M.z=Math.max(M.minz,Math.min(17,z));var p=proj(la,lo,M.z);M.cx=p[0];M.cy=p[1];render()}
function tileUrl(z,x,y){return "https://tile.openstreetmap.org/"+z+"/"+x+"/"+y+".png"}
function render(){
 size();clampC();
 var s=ws(M.z),L=M.cx-M.w/2,Tp=M.cy-M.h/2;M.ox=L;M.oy=Tp;layer.style.transform="translate(0,0)";
 // tiles
 var n=Math.pow(2,M.z),x0=Math.floor(L/T)-1,x1=Math.floor((L+M.w)/T)+1,y0=Math.max(0,Math.floor(Tp/T)-1),y1=Math.min(n-1,Math.floor((Tp+M.h)/T)+1),need={};
 for(var x=x0;x<=x1;x++)for(var y=y0;y<=y1;y++){var wx=((x%n)+n)%n,k=M.z+"/"+x+"/"+y;need[k]=1;
  var im=M.tiles[k];if(!im){im=new Image();im.className="t";im.alt="";im.draggable=false;im.referrerPolicy="origin";im.src=tileUrl(M.z,wx,y);im.onerror=function(){this.style.visibility="hidden"};layer.insertBefore(im,layer.firstChild);M.tiles[k]=im}
  im.style.left=(x*T-L)+"px";im.style.top=(y*T-Tp)+"px"}
 Object.keys(M.tiles).forEach(function(k){if(!need[k]){M.tiles[k].remove();delete M.tiles[k]}});
 renderMarkers(L,Tp,s);
}
var mk=[];
function renderMarkers(L,Tp,s){
 mk.forEach(function(e){e.remove()});mk=[];
 var only=$("dmonly").checked,cell=46,grid={},out=[];
 pts.forEach(function(p){
  if(only&&p.kind==="s")return;
  if(p.kind==="s"){var sn=/snorkel/i.test(p.site.t||""),fd=$("dmfd").checked,fs=$("dmfs").checked;if(sn?!fs:!fd)return}
  var q=proj(p.la,p.lo,M.z);
  for(var k=-1;k<=1;k++){var x=q[0]+k*s-L,y=q[1]-Tp;if(x<-30||x>M.w+30||y<-30||y>M.h+30)continue;
   if(p.kind==="s"&&p.id!==selId){var key=Math.floor(x/cell)+","+Math.floor(y/cell);(grid[key]=grid[key]||[]).push({p:p,x:x,y:y})}
   else out.push({p:p,x:x,y:y})}});
 Object.keys(grid).forEach(function(key){var g=grid[key];
  if(g.length===1||M.z>=12){g.forEach(function(o){out.push(o)});return}
  var sx=0,sy=0,sel=false;g.forEach(function(o){sx+=o.x;sy+=o.y;if(o.p.id===selId)sel=true});
  out.push({cl:g,x:sx/g.length,y:sy/g.length})});
 out.sort(function(a,b){var ra=a.cl?0:(a.p.kind==="s"?1:2),rb=b.cl?0:(b.p.kind==="s"?1:2);return ra-rb});
 out.forEach(function(o){
  var b=document.createElement("button");b.type="button";b.style.left=o.x+"px";b.style.top=o.y+"px";
  if(o.cl){b.className="pmm cl";b.textContent=o.cl.length;b.setAttribute("aria-label",o.cl.length+" dive sites, zoom in");
   b.onclick=function(e){e.stopPropagation();var cx=0,cy=0;o.cl.forEach(function(q){cx+=q.x;cy+=q.y});cx/=o.cl.length;cy/=o.cl.length;zoomAt(cx,cy,M.z+2)}}
  else{var p=o.p;b.className="pmm "+p.kind+(p.id===selId?" sel":"");b.setAttribute("aria-label",p.n);b.title=p.n+(p.c?" - "+p.c:"");
   b.onclick=function(e){e.stopPropagation();if(M.pickMode)return;select(p.id,true)};
   if(EDIT)b.addEventListener("pointerdown",function(e){e.stopPropagation();e.preventDefault();var r=el.getBoundingClientRect();
    function mv(ev){var ll=unproj(M.cx-M.w/2+(ev.clientX-r.left),M.cy-M.h/2+(ev.clientY-r.top),M.z);p.la=ll[0];p.lo=ll[1];b.style.left=(ev.clientX-r.left)+"px";b.style.top=(ev.clientY-r.top)+"px"}
    function up(){document.removeEventListener("pointermove",mv);document.removeEventListener("pointerup",up);CH[p.id]=[+p.la.toFixed(5),+p.lo.toFixed(5),p.n];if(BYID[p.id]){BYID[p.id].la=CH[p.id][0];BYID[p.id].lo=CH[p.id][1]}ST.pinfix=ST.pinfix||{};ST.pinfix[p.id]=[CH[p.id][0],CH[p.id][1]];put("kv","st",ST);editBar();render()}
    scope.listen(document,"pointermove",mv);scope.listen(document,"pointerup",up)})}
  layer.appendChild(b);mk.push(b);
  if(!o.cl&&(o.p.id===selId||(o.p.kind!=="s"&&M.z>=8)||M.z>=15)){var l=document.createElement("span");l.className="pmlbl"+(o.p.id===selId?" sel":"");l.style.left=o.x+"px";l.style.top=o.y+"px";l.textContent=o.p.n;layer.appendChild(l);mk.push(l)}
 });
 drawMe(L,Tp);
}

/* ---------- guide to a site (works offline: uses phone GPS + compass) ---------- */
var G={la:null,lo:null,acc:0,hd:null,gh:null,w:null,id:null,first:true},gbar=null,meEl=[];
function dist(a,b,c,d){var p=Math.PI/180,x=Math.sin((c-a)*p/2),y=Math.sin((d-b)*p/2);return 12742000*Math.asin(Math.sqrt(x*x+Math.cos(a*p)*Math.cos(c*p)*y*y))}
function bear(a,b,c,d){var p=Math.PI/180,y=Math.sin((d-b)*p)*Math.cos(c*p),x=Math.cos(a*p)*Math.sin(c*p)-Math.sin(a*p)*Math.cos(c*p)*Math.cos((d-b)*p);return (Math.atan2(y,x)/p+360)%360}
function drawMe(L,Tp){meEl.forEach(function(e){e.remove()});meEl=[];if(G.la==null)return;
 var q=proj(G.la,G.lo,M.z),sz=ws(M.z),x=q[0]-L,y=q[1]-Tp;
 var mpp=156543.03*Math.cos(G.la*Math.PI/180)/Math.pow(2,M.z)*(256/T),r=Math.max(8,G.acc/mpp);
 var a=document.createElement("div");a.className="pmacc";a.style.cssText="left:"+x+"px;top:"+y+"px;width:"+2*r+"px;height:"+2*r+"px";layer.appendChild(a);
 var m=document.createElement("div");m.className="pmme";m.style.left=x+"px";m.style.top=y+"px";layer.appendChild(m);meEl=[a,m]}
function updGuide(){
 if(!gbar||!G.id)return;var p=P_(G.id);if(!p){stopGuide();return}
 if(G.la==null){gbar.querySelector(".gd").textContent="Finding you...";gbar.querySelector(".gn").textContent="Waiting for GPS. Go outside or on deck if it takes long.";return}
 var d=dist(G.la,G.lo,p.la,p.lo),b=bear(G.la,G.lo,p.la,p.lo),hd=G.hd!=null?G.hd:G.gh,rot=hd!=null?(b-hd):b;
 var here=d<=25;gbar.classList.toggle("here",here);
 gbar.querySelector(".ar").style.transform="rotate("+rot+"deg)";
 gbar.querySelector(".gd").textContent=here?"You are here. Stop!":(d>=1000?(d/1000).toFixed(2)+" km":Math.round(d)+" m");
 gbar.querySelector(".gn").textContent=p.n+(here?"":(hd!=null?" - follow the arrow":" - compass off, arrow points from north (up)"))+" - GPS +/-"+Math.round(G.acc)+" m";
 if(here&&!G.buzzed){G.buzzed=true;try{navigator.vibrate&&navigator.vibrate([300,100,300])}catch(e){}}
 if(!here&&d>40)G.buzzed=false}
function onOri(e){var h=null;if(e.webkitCompassHeading!=null)h=e.webkitCompassHeading;else if(e.absolute&&e.alpha!=null)h=(360-e.alpha)%360;else if(e.alpha!=null&&e.type==="deviceorientationabsolute")h=(360-e.alpha)%360;
 if(h!=null){var sa=(screen.orientation&&screen.orientation.angle)||0;G.hd=(h+sa)%360;updGuide()}}
function startGuide(id){
 if(!navigator.geolocation){alert("Location is not available on this device.");return}
 G.id=id;G.buzzed=false;G.first=true;
 if(!gbar){gbar=document.createElement("div");gbar.className="pmguide";
  gbar.innerHTML='<svg class="ar" width="64" height="64" viewBox="0 0 64 64" style="width:64px;height:64px;max-width:64px"><circle cx="32" cy="32" r="30" fill="none" stroke="#fff" stroke-opacity=".3"/><path d="M32 6 L48 46 L32 38 L16 46 Z" fill="#F21D81" stroke="#fff" stroke-width="2" stroke-linejoin="round"/></svg><div class="gt"><div class="gd"></div><div class="gn"></div></div><button type="button" id="dmgstop">Stop</button>';
  el.appendChild(gbar);gbar.querySelector("#dmgstop").onclick=stopGuide}
 gbar.hidden=false;
 try{var D=window.DeviceOrientationEvent;if(D&&typeof D.requestPermission==="function"){D.requestPermission().then(function(r){if(r==="granted"&&!scope.isDestroyed())scope.listen(window,"deviceorientation",onOri,true)}).catch(function(){})}
  else{scope.listen(window,"deviceorientationabsolute",onOri,true);scope.listen(window,"deviceorientation",onOri,true)}}catch(e){}
 if(G.w==null)G.w=navigator.geolocation.watchPosition(function(p){G.la=p.coords.latitude;G.lo=p.coords.longitude;G.acc=p.coords.accuracy||0;G.gh=(p.coords.heading!=null&&!isNaN(p.coords.heading)&&p.coords.speed>1)?p.coords.heading:G.gh;
   if(G.first){G.first=false;var t=P_(G.id);if(t){var mid=[(t.la+G.la)/2,(t.lo+G.lo)/2],dd=dist(G.la,G.lo,t.la,t.lo),z=dd<300?16:dd<1500?14:dd<6000?12:10;setView(mid[0],mid[1],z)}}
   else render();updGuide()},function(){if(gbar){gbar.querySelector(".gd").textContent="No GPS";gbar.querySelector(".gn").textContent="Allow location for this site in your phone settings."}},{enableHighAccuracy:true,maximumAge:2000,timeout:30000});
 updGuide();render()}
function stopGuide(){G.id=null;if(G.w!=null){navigator.geolocation.clearWatch(G.w);G.w=null}window.removeEventListener("deviceorientation",onOri,true);window.removeEventListener("deviceorientationabsolute",onOri,true);G.la=null;G.hd=null;G.gh=null;if(gbar)gbar.hidden=true;render()}
function zoomAt(px,py,z){z=Math.max(M.minz,Math.min(17,z));if(z===M.z)return;
 var ll=unproj(M.cx-M.w/2+px,M.cy-M.h/2+py,M.z);var old=M.z;M.z=z;var p=proj(ll[0],ll[1],z);M.cx=p[0]-px+M.w/2;M.cy=p[1]-py+M.h/2;render()}
// pointer handling
var ptrs={},drag=null,pinch=null,moved=0,wheelT=0;
el.addEventListener("pointerdown",function(e){if(e.target.closest(".pmctl,.pmguide"))return;if(EDIT&&e.target.classList.contains("pmm")&&!e.target.classList.contains("cl"))return;ptrs[e.pointerId]={x:e.clientX,y:e.clientY};moved=0;
  var ids=Object.keys(ptrs);if(ids.length===1){drag={x:e.clientX,y:e.clientY};el.classList.add("drag")}
 else if(ids.length===2){var a=ptrs[ids[0]],b=ptrs[ids[1]];pinch={d:Math.hypot(a.x-b.x,a.y-b.y),z:M.z};drag=null}});
el.addEventListener("pointermove",function(e){if(!ptrs[e.pointerId])return;var pr=ptrs[e.pointerId];
 if(pinch&&Object.keys(ptrs).length===2){ptrs[e.pointerId]={x:e.clientX,y:e.clientY};var ids=Object.keys(ptrs),a=ptrs[ids[0]],b=ptrs[ids[1]],d=Math.hypot(a.x-b.x,a.y-b.y);
  var steps=Math.round(Math.log(d/pinch.d)/Math.LN2*1.6);if(steps!==0){var r=el.getBoundingClientRect();zoomAt((a.x+b.x)/2-r.left,(a.y+b.y)/2-r.top,M.z+(steps>0?1:-1));pinch.d=d}moved=99;return}
 if(!drag)return;var dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;ptrs[e.pointerId]={x:e.clientX,y:e.clientY};
 moved+=Math.abs(dx)+Math.abs(dy);if(moved>6&&!el.hasPointerCapture(e.pointerId)){try{el.setPointerCapture(e.pointerId)}catch(x){}}M.cx-=dx;M.cy-=dy;
 var cur=layer.style.transform.match(/-?[\d.]+/g)||[0,0];var tx=(+cur[0]||0)+dx,ty=(+cur[1]||0)+dy;
 layer.style.transform="translate("+tx+"px,"+ty+"px)";
 if(Math.abs(tx)>180||Math.abs(ty)>180)render()});
function endPtr(e){var was=ptrs[e.pointerId];delete ptrs[e.pointerId];if(Object.keys(ptrs).length<2)pinch=null;
 if(!Object.keys(ptrs).length){el.classList.remove("drag");if(drag){drag=null;if(moved>3)render()}
  if(was&&moved<=4&&M.pickMode&&e.type==="pointerup"&&!e.target.closest(".pmctl,.pmguide")){var r=el.getBoundingClientRect(),ll=unproj(M.cx-M.w/2+(e.clientX-r.left),M.cy-M.h/2+(e.clientY-r.top),M.z);pickDone(ll[0],ll[1])}}}
el.addEventListener("pointerup",endPtr);el.addEventListener("pointercancel",endPtr);
el.addEventListener("wheel",function(e){e.preventDefault();var t=Date.now();if(t-wheelT<250)return;wheelT=t;var r=el.getBoundingClientRect();zoomAt(e.clientX-r.left,e.clientY-r.top,M.z+(e.deltaY<0?1:-1))},{passive:false});
el.addEventListener("dblclick",function(e){var r=el.getBoundingClientRect();zoomAt(e.clientX-r.left,e.clientY-r.top,M.z+1)});
$("pmzi").onclick=function(){zoomAt(M.w/2,M.h/2,M.z+1)};$("pmzo").onclick=function(){zoomAt(M.w/2,M.h/2,M.z-1)};
scope.listen(window,"resize",function(){render()});
$("dmonly").onchange=render;$("dmfd").onchange=render;$("dmfs").onchange=render;

/* ---------- site panel ---------- */
function select(id,fromMap){
 selId=id;var p=P_(id);if(!p)return;
 if(!fromMap){setView(p.la,p.lo,16);renderPanel();el.scrollIntoView({behavior:"smooth",block:"center"});return}
 if(M.z<5)setView(p.la,p.lo,6);else{render()}
 renderPanel();var pn=$("dmpanel");if(window.innerWidth<800)pn.scrollIntoView({behavior:"smooth",block:"nearest"});
}
function photosFor(p){
 var out=[];Object.keys(ALBUM).forEach(function(k){var a=ALBUM[k];if(a.site===p.id)out.push({src:"album",id:k,th:a.th,cap:a.cap,tags:a.tags})});
 p.logs.forEach(function(d){var K=window.PWDCore.logbook,id=String(d.id);Object.keys(LOG.photos).filter(function(k){return K.diveOf(k)===id}).sort(function(a,b){return K.photoIdx(a)-K.photoIdx(b)}).forEach(function(k,n){out.push({src:"log",id:k,th:LOG.photos[k],cap:"Dive #"+d.n+" "+(d.date||"")+(n?" ("+(n+1)+")":""),tags:[]})})});
 return out}
function stars(n){n=Math.round(n||0);var o="";for(var i=1;i<=5;i++)o+=i<=n?"★":"<i>★</i>";return '<span class="stars" aria-label="'+n+' of 5 stars">'+o+'</span>'}
function centersAt(id){return ST.centers.filter(function(c){return c.site===id})}
function renderCenterPanel(p){
 var c=p.center,sp=c.site?P_(c.site):null,h='<h3 class="sn">'+esc(c.n)+'</h3><div class="dmmute" style="margin-top:0">'+esc([c.c,"Dive center"].filter(Boolean).join(" · "))+'</div>';
 h+='<p style="margin:.4rem 0">Dive center '+stars(c.cr)+'</p>';
 if(sp){var r=ST.rates[sp.id];h+='<p style="margin:.4rem 0">Dive site: <button type="button" class="dmlink" id="dmgosite">'+esc(sp.n)+'</button> '+(r&&r.s?stars(r.s):"")+'</p>'}
 else if(c.siteName)h+='<p style="margin:.4rem 0">Dive site: '+esc(c.siteName)+(c.sr?" "+stars(c.sr):"")+'</p>';
 if(c.date)h+='<p class="dmmute">Dived '+esc(c.date)+'</p>';
 if(c.h)h+='<p>'+esc(c.h)+'</p>';
 if(c.w)h+='<p class="dmmute">Contact: '+(/^https?:/i.test(c.w)?'<a href="'+esc(c.w)+'" target="_blank" rel="noopener">'+esc(c.w)+'</a>':esc(c.w))+'</p>';
 h+='<div class="dmrow"><button class="dmb amber sm" type="button" id="dmcedit">Edit</button><button class="dmb grey sm" type="button" id="dmcshare">Tell the club</button><a class="dmb grey sm" style="text-decoration:none" target="_blank" rel="noopener" href="https://www.openstreetmap.org/?mlat='+p.la+'&mlon='+p.lo+'#map=15/'+p.la+'/'+p.lo+'">OpenStreetMap</a></div>';
 $("dmpanel").innerHTML=h;
 if($("dmgosite"))$("dmgosite").onclick=function(){select(sp.id,false)};
 $("dmcedit").onclick=function(){centerForm(c)};
 $("dmcshare").onclick=function(){var t="Dive center review for the Pinkwhale Club map: "+c.n+", "+c.c+". "+c.cr+"/5 stars."+(sp?" Dive site "+sp.n+(ST.rates[sp.id]?" "+ST.rates[sp.id].s+"/5.":"."):"")+(c.h?" "+c.h:"");window.open("https://wa.me/66949404270?text="+encodeURIComponent(t),"_blank")}
}
function renderPanel(){
 var p=P_(selId);if(!p){return}
 if(p.kind==="dc"){renderCenterPanel(p);return}
 var s=p.site,h='<h3 class="sn">'+esc(p.n)+'</h3><div class="dmmute" style="margin-top:0">'+esc([p.c,s.r].filter(Boolean).join(" · "))+'</div><div>';
 if(s.t)h+='<span class="dmpill">'+esc(s.t)+'</span>';if(s.l)h+='<span class="dmpill">'+esc(s.l)+'</span>';if(s.d)h+='<span class="dmpill">Depth '+esc(s.d)+' m</span>';if(s.s)h+='<span class="dmpill">Best: '+esc(s.s)+'</span>';
 if(s.a==="a")h+='<span class="dmpill warn">Position approximate</span>';if(s.custom)h+='<span class="dmpill warn">Added by you</span>';
 h+='</div>';
 h+='<p style="margin:.5rem 0"><button class="dmb pink" type="button" id="dmguideb">Guide me here</button></p>';
 var rt=ST.rates[p.id];if(rt&&rt.s)h+='<p style="margin:.4rem 0">Your rating '+stars(rt.s)+(rt.d?' <span class="dmmute">'+esc(rt.d)+'</span>':"")+'</p>';
 var cl=centersAt(p.id);if(cl.length)h+='<p style="margin:.4rem 0">Dive centers you used here: '+cl.map(function(c){return '<button type="button" class="dmlink" data-dc="'+esc(c.id)+'">'+esc(c.n)+'</button> '+stars(c.cr)}).join(", ")+'</p>';
 if(s.h)h+='<p>'+esc(s.h)+'</p>';
 h+='<p class="dmmute">'+p.dives+' dive'+(p.dives===1?"":"s")+' here'+(p.dives?' ('+p.logs.length+' from your logbook, '+p.map+' added on this map)':'')+'. Position '+p.la.toFixed(3)+', '+p.lo.toFixed(3)+'.</p>';
 h+='<div class="dmrow">';
 if(!s.fromLog)h+='<button class="dmb pink sm" type="button" id="dmplus">+ I dived here</button><button class="dmb amber sm" type="button" id="dmrate">★ Rate it</button>'+(p.map>0?'<button class="dmb grey sm" type="button" id="dmminus">− Remove one</button>':'')+'<button class="dmb sm" type="button" id="dmphoto">+ Add photo</button>';
 h+='<a class="dmb grey sm" style="text-decoration:none" href="/logbook/?newdive=1&site='+encodeURIComponent(p.n)+'&loc='+encodeURIComponent(p.c||"")+'&lat='+p.la+'&lon='+p.lo+'">Log this dive</a>';
 h+='<a class="dmb grey sm" style="text-decoration:none" target="_blank" rel="noopener" href="https://www.openstreetmap.org/?mlat='+p.la+'&mlon='+p.lo+'#map=12/'+p.la+'/'+p.lo+'">OpenStreetMap</a>';
 if(s.custom)h+='<button class="dmb grey sm" type="button" id="dmedit">Edit</button><button class="dmb grey sm" type="button" id="dmshare">Tell the club</button>';
 h+='</div>';
 if(s.w)h+='<p class="dmmute" style="font-size:.8rem">More: <a href="'+esc(s.w)+'" target="_blank" rel="noopener">Wikipedia</a> (text CC BY-SA)</p>';
 var ph=photosFor(p);
 if(ph.length){h+='<h4 style="margin:.8rem 0 .2rem">Your photos here</h4><div class="dmph">'+ph.map(function(f,i){return '<img src="'+f.th+'" alt="'+esc(f.cap||"photo")+'" data-i="'+i+'">'}).join("")+'</div>'}
 if(p.logs.length){h+='<h4 style="margin:.8rem 0 .2rem">Your logbook dives here</h4><div class="dmmute">'+p.logs.slice().sort(function(a,b){return (b.date||"").localeCompare(a.date||"")}).slice(0,8).map(function(d){return esc((d.date||"")+" · #"+d.n+(d.maxd?" · "+d.maxd+" "+((d.u&&d.u.depth)||"m"):"")+(d.btime?" · "+d.btime+" min":""))}).join("<br>")+(p.logs.length>8?"<br>…":"")+'</div>'}
 $("dmpanel").innerHTML=h;
 if($("dmrate"))$("dmrate").onclick=function(){centerForm(null,p.id)};
 Array.prototype.forEach.call($("dmpanel").querySelectorAll("[data-dc]"),function(b){b.onclick=function(){select("dc"+b.dataset.dc,false)}});
 if($("dmplus"))$("dmplus").onclick=function(){var v=ST.visits[p.id]||{n:0};v.n++;v.last=today();ST.visits[p.id]=v;saveST().then(refresh)};
 if($("dmguideb"))$("dmguideb").onclick=function(){startGuide(p.id)};
 if($("dmminus"))$("dmminus").onclick=function(){var v=ST.visits[p.id];if(v&&v.n>0){v.n--;saveST().then(refresh)}};
 if($("dmphoto"))$("dmphoto").onclick=function(){addTo=p.id;$("dmfile").click()};
 if($("dmedit"))$("dmedit").onclick=function(){siteForm(s)};
 if($("dmshare"))$("dmshare").onclick=function(){var t="New dive site for the Pinkwhale Club map: "+s.n+", "+s.c+". Position "+s.la+", "+s.lo+". "+[s.t,s.d?"depth "+s.d+" m":"",s.l,s.s?"best "+s.s:"",s.h].filter(Boolean).join(". ");window.open("https://wa.me/66949404270?text="+encodeURIComponent(t),"_blank")};
 Array.prototype.forEach.call($("dmpanel").querySelectorAll(".dmph img"),function(im){im.onclick=function(){var f=ph[+im.dataset.i];f.src==="album"?viewer(f.id):viewLog(f.id)}});
}
function refresh(){buildPoints();renderStats();render();if(selId)renderPanel();renderAlbum()}

/* ---------- search ---------- */
function doSearch(){
 var q=nrm($("dmq").value),box=$("dmres");if(!q){box.hidden=true;return}
 var words=q.split(" "),hits=pts.filter(function(p){var t=nrm([p.n,p.c,p.site.r,p.site.t,p.site.h].join(" "));return words.every(function(w){return t.indexOf(w)>-1})}).slice(0,12);
 box.innerHTML=hits.length?hits.map(function(p){return '<button type="button" data-id="'+esc(p.id)+'">'+esc(p.n)+' <small>'+esc(p.c)+(p.site.t?" · "+esc(p.site.t):"")+'</small></button>'}).join(""):'<button type="button" disabled>No match. You can add this site yourself.</button>';
 box.hidden=false;
 Array.prototype.forEach.call(box.querySelectorAll("button[data-id]"),function(b){b.onclick=function(){box.hidden=true;$("dmq").value="";select(b.dataset.id,false)}})}
$("dmq").addEventListener("input",doSearch);
scope.listen(document,"click",function(e){if(!e.target.closest(".dmsearch"))$("dmres").hidden=true});

/* ---------- add / edit site ---------- */
var pickCb=null;
function pickDone(la,lo){M.pickMode=false;$("pmpick").hidden=true;if(pickCb){var f=pickCb;pickCb=null;f(la,lo)}}
function siteForm(s){
 var isNew=!s;s=s||{id:"u"+uid(),n:"",c:"",la:"",lo:"",t:"",d:"",l:"",s:"",h:"",a:"s"};
 function opt(list,v){return list.map(function(o){return '<option'+(o===v?" selected":"")+'>'+esc(o)+'</option>'}).join("")}
 var h='<h2>'+(isNew?"Add a dive site":"Edit dive site")+'</h2><p class="dmmute">The site is saved on this device and shown on your map. You can also send it to the club so it can be added to the shared list.</p>'+
 '<label>Name<input name="n" value="'+esc(s.n)+'" required></label><label>Country<input name="c" value="'+esc(s.c)+'"></label>'+
 '<div class="dmg2"><label>Latitude<input name="la" inputmode="decimal" value="'+esc(s.la)+'"></label><label>Longitude<input name="lo" inputmode="decimal" value="'+esc(s.lo)+'"></label></div>'+
 '<div class="dmrow"><button class="dmb grey sm" type="button" id="dmgps">Use my location</button><button class="dmb grey sm" type="button" id="dmpickb">Pick on the map</button></div>'+
 '<div class="dmg2"><label>Type<select name="t">'+opt(["","reef","wall","wreck","cave / cenote","drift","shore dive","pinnacle / seamount","muck / macro","shark / pelagic","freshwater / quarry","other"],s.t)+'</select></label>'+
 '<label>Level<select name="l">'+opt(["","Beginner","Intermediate","Advanced","Technical"],s.l)+'</select></label></div>'+
 '<div class="dmg2"><label>Depth range in metres, e.g. 5-30<input name="d" value="'+esc(s.d)+'"></label><label>Best season<input name="s" value="'+esc(s.s)+'"></label></div>'+
 '<label>What is special about it? Hazards, access, tips<textarea name="h" rows="3">'+esc(s.h)+'</textarea></label>'+
 '<div class="dmfoot"><button class="dmb pink" type="button" id="dmsave">Save</button>'+(isNew?'':'<button class="dmb red" type="button" id="dmdelsite">Delete</button>')+'<button class="dmb grey" type="button" id="dmcancel">Cancel</button></div>';
 $("dmform").innerHTML=h;var f=$("dmform");
 $("dmcancel").onclick=function(){$("dmdlg").close()};
 $("dmgps").onclick=function(){if(!navigator.geolocation){alert("Location is not available on this device.");return}navigator.geolocation.getCurrentPosition(function(p){f.elements.la.value=p.coords.latitude.toFixed(5);f.elements.lo.value=p.coords.longitude.toFixed(5)},function(){alert("Could not get your location. You can type the numbers or pick on the map.")},{timeout:15000})};
 $("dmpickb").onclick=function(){$("dmdlg").close();$("pmpick").textContent="Tap the map where the dive site is";M.pickMode=true;$("pmpick").hidden=false;el.scrollIntoView({behavior:"smooth",block:"center"});
  pickCb=function(la,lo){siteForm(Object.assign({},s,readForm(),{la:la.toFixed(5),lo:lo.toFixed(5)}))};};
 function readForm(){var o={};["n","c","la","lo","t","l","d","s","h"].forEach(function(k){o[k]=f.elements[k].value.trim()});return o}
 $("dmsave").onclick=function(){var v=readForm(),la=num(v.la),lo=num(v.lo);
  if(!v.n){alert("Please give the site a name.");return}if(la==null||lo==null||Math.abs(la)>90||Math.abs(lo)>180){alert("Please give a latitude and longitude, or use the buttons.");return}
  var ns=Object.assign({},s,v,{la:la,lo:lo,a:"s",custom:true,r:"Added by you"});
  var i=ST.custom.findIndex(function(x){return x.id===ns.id});if(i>-1)ST.custom[i]=ns;else ST.custom.push(ns);
  saveST().then(function(){$("dmdlg").close();buildPoints();selId=ns.id;renderStats();setView(la,lo,Math.max(M.z,8));renderPanel()})};
 if($("dmdelsite"))$("dmdelsite").onclick=function(){if(confirm("Delete this site from your map? Photos and dive counts for it stay in your backup but will not show here.")){ST.custom=ST.custom.filter(function(x){return x.id!==s.id});delete ST.visits[s.id];selId=null;$("dmpanel").innerHTML='<p class="dmmute">Site deleted.</p>';saveST().then(function(){$("dmdlg").close();refresh()})}};
 addMics(["h","cap"]); if(!$("dmdlg").open)$("dmdlg").showModal();
}
$("dmadd").onclick=function(){siteForm(null)};
scope.listen(document,"keydown",function(e){if(e.key==="Escape"&&M.pickMode){M.pickMode=false;$("pmpick").hidden=true;pickCb=null}});

/* ---------- dive centers and star ratings ---------- */
function centerForm(c,siteId,pre,keepId){
 var isNew=!c;c=c?Object.assign({},c):{id:uid(),n:"",c:"",la:"",lo:"",site:siteId||"",siteName:"",cr:0,sr:0,h:"",w:"",date:today()};
 if(keepId)c.id=keepId;
 var sp=c.site?P_(c.site):null,srv=sp&&ST.rates[sp.id]?ST.rates[sp.id].s:(c.sr||0),crv=c.cr||0;
 if(isNew&&sp&&!pre){c.c=sp.c||"";c.siteName=sp.n}
 var siteText=sp?sp.n:c.siteName;
 if(pre){Object.assign(c,pre);crv=pre.cr;srv=pre.sr;siteText=pre.siteText}
 var names=pts.filter(function(q){return q.kind!=="dc"}).map(function(q){return '<option value="'+esc(q.n)+'">'}).join("");
 var h='<h2>'+(isNew?"Add a dive center":"Edit dive center")+'</h2><p class="dmmute">Saved on this device and shown on your map with a gold star pin. Rate the dive center and the dive site separately.</p>'+
 '<label>Dive center name<input name="n" value="'+esc(c.n)+'" required></label><label>Country<input name="c" value="'+esc(c.c)+'"></label>'+
 '<label>Dive site you dived<input name="site" list="dmcsites" value="'+esc(siteText)+'" placeholder="Type to search the list"></label><datalist id="dmcsites">'+names+'</datalist>'+
 '<div><b>Dive center</b><div class="starin" id="dmcs1"></div></div><div><b>Dive site</b><div class="starin" id="dmcs2"></div></div>'+
 '<label>Date you dived<input type="date" name="date" value="'+esc(c.date||"")+'"></label>'+
 '<label>How was it? Guides, equipment, safety, tips<textarea name="h" rows="3">'+esc(c.h||"")+'</textarea></label>'+
 '<label>Website, phone or WhatsApp (optional)<input name="w" value="'+esc(c.w||"")+'"></label>'+
 '<div class="dmg2"><label>Latitude<input name="la" inputmode="decimal" value="'+esc(c.la)+'"></label><label>Longitude<input name="lo" inputmode="decimal" value="'+esc(c.lo)+'"></label></div>'+
 '<div class="dmrow"><button class="dmb grey sm" type="button" id="dmcgps">Use my location</button><button class="dmb grey sm" type="button" id="dmcpick">Pick on the map</button><button class="dmb grey sm" type="button" id="dmcsame">Next to the dive site</button></div>'+
 '<div class="dmfoot"><button class="dmb amber" type="button" id="dmcsave">Save</button>'+(isNew?'':'<button class="dmb red" type="button" id="dmcdel">Delete</button>')+'<button class="dmb grey" type="button" id="dmccancel">Cancel</button></div>';
 $("dmform").innerHTML=h;var f=$("dmform");
 function drawStars(id,get,set){var box=$(id);box.innerHTML="";for(var i=1;i<=5;i++)(function(i){var b=document.createElement("button");b.type="button";b.textContent="★";b.setAttribute("aria-label",i+" star"+(i>1?"s":""));if(i<=get())b.className="on";b.onclick=function(){set(get()===i?0:i);drawStars(id,get,set)};box.appendChild(b)})(i)}
 drawStars("dmcs1",function(){return crv},function(v){crv=v});drawStars("dmcs2",function(){return srv},function(v){srv=v});
 function siteByName(){var n=nrm(f.elements.site.value);if(!n)return null;for(var i=0;i<pts.length;i++)if(pts[i].kind!=="dc"&&nrm(pts[i].n)===n)return pts[i];return null}
 function snap(){var o={};["n","c","site","date","h","w","la","lo"].forEach(function(k){o[k]=f.elements[k].value.trim()});return o}
 $("dmccancel").onclick=function(){$("dmdlg").close()};
 $("dmcgps").onclick=function(){if(!navigator.geolocation){alert("Location is not available on this device.");return}navigator.geolocation.getCurrentPosition(function(q){f.elements.la.value=q.coords.latitude.toFixed(5);f.elements.lo.value=q.coords.longitude.toFixed(5)},function(){alert("Could not get your location. You can type the numbers or pick on the map.")},{timeout:15000})};
 $("dmcsame").onclick=function(){var q=siteByName();if(!q){alert("Choose the dive site first.");return}f.elements.la.value=(q.la+0.0006).toFixed(5);f.elements.lo.value=(q.lo+0.0006).toFixed(5);if(!f.elements.c.value)f.elements.c.value=q.c||""};
 $("dmcpick").onclick=function(){var v=snap();$("dmdlg").close();M.pickMode=true;$("pmpick").hidden=false;$("pmpick").textContent="Tap the map where the dive center is";el.scrollIntoView({behavior:"smooth",block:"center"});
  pickCb=function(la,lo){$("pmpick").textContent="Tap the map where the dive site is";centerForm(isNew?null:c,c.site,Object.assign({},v,{la:la.toFixed(5),lo:lo.toFixed(5),cr:crv,sr:srv,siteText:v.site}),c.id)}};
 $("dmcsave").onclick=function(){var v=snap();
  if(!v.n){alert("Please give the dive center a name.");return}
  var st=siteByName(),la=num(v.la),lo=num(v.lo);
  if((la==null||lo==null)&&st){la=st.la+0.0006;lo=st.lo+0.0006}
  if(la==null||lo==null||Math.abs(la)>90||Math.abs(lo)>180){alert("Please give a position: use my location, pick on the map, or choose a dive site and tap Next to the dive site.");return}
  if(!crv&&!srv&&!confirm("No stars given yet. Save anyway?"))return;
  var id=c.id;
  var nc={id:id,n:v.n,c:v.c,la:la,lo:lo,site:st?st.id:"",siteName:st?st.n:v.site,cr:crv,sr:srv,h:v.h,w:v.w,date:v.date};
  var i=ST.centers.findIndex(function(x){return x.id===id});if(i>-1)ST.centers[i]=nc;else ST.centers.push(nc);
  if(st&&srv)ST.rates[st.id]={s:srv,d:v.date||today(),h:""};else if(st&&!srv&&ST.rates[st.id]&&c.sr)delete ST.rates[st.id];
  saveST().then(function(){$("dmdlg").close();buildPoints();selId="dc"+nc.id;renderStats();setView(la,lo,Math.max(M.z,9));renderPanel()})};
 if($("dmcdel"))$("dmcdel").onclick=function(){if(confirm("Delete this dive center from your map?")){ST.centers=ST.centers.filter(function(x){return x.id!==c.id});selId=null;$("dmpanel").innerHTML='<p class="dmmute">Dive center deleted.</p>';saveST().then(function(){$("dmdlg").close();refresh()})}};
 addMics(["h","cap"]); if(!$("dmdlg").open)$("dmdlg").showModal();
}
$("dmaddc").onclick=function(){centerForm(null,selId&&P_(selId)&&P_(selId).kind!=="dc"?selId:"")};

/* ---------- album ---------- */
var addTo="";
function resize(file,max,q){return new Promise(function(res,rej){var r=new FileReader();r.onload=function(){var im=new Image();im.onload=function(){var s=Math.min(1,max/Math.max(im.width,im.height)),c=document.createElement("canvas");c.width=Math.round(im.width*s);c.height=Math.round(im.height*s);c.getContext("2d").drawImage(im,0,0,c.width,c.height);res(c.toDataURL("image/jpeg",q))};im.onerror=rej;im.src=r.result};r.onerror=rej;r.readAsDataURL(file)})}
$("dmaddph").onclick=function(){addTo=$("dmfsite").value||selId||"";$("dmfile").click()};
$("dmfile").onchange=function(){
 var files=Array.prototype.slice.call(this.files);this.value="";if(!files.length)return;var site=addTo,firstId=null;
 var chain=Promise.resolve();
 files.forEach(function(f){chain=chain.then(function(){return Promise.all([resize(f,1200,0.75),resize(f,320,0.7)]).then(function(r){
  var id="p"+uid(),d=f.lastModified?new Date(f.lastModified-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10):today();
  var rec={id:id,site:site||"",date:d,cap:"",tags:[],th:r[1],added:Date.now()};ALBUM[id]=rec;if(!firstId)firstId=id;
  return put("full",id,r[0]).then(function(){return put("album",id,rec)})}).catch(function(){})})});
 chain.then(function(){ST.changes=(ST.changes||0)+1;return put("kv","st",ST)}).then(function(){refresh();if(firstId)viewer(firstId)})};
function siteName(id){var p=P_(id);return p?p.n:""}
function renderAlbum(){
 var sel=$("dmfsite"),cur=sel.value,ids={};Object.keys(ALBUM).forEach(function(k){if(ALBUM[k].site)ids[ALBUM[k].site]=1});
 sel.innerHTML='<option value="">All photos</option>'+Object.keys(ids).map(function(i){return '<option value="'+esc(i)+'">'+esc(siteName(i)||"(removed site)")+'</option>'}).join("");sel.value=ids[cur]?cur:"";
 var list=Object.keys(ALBUM).map(function(k){return ALBUM[k]}).filter(function(a){return !sel.value||a.site===sel.value}).sort(function(a,b){return (b.date||"").localeCompare(a.date||"")||b.added-a.added});
 $("dmgrid").innerHTML=list.length?list.map(function(a){return '<figure data-id="'+esc(a.id)+'"><img src="'+a.th+'" alt="'+esc(a.cap||siteName(a.site)||"dive photo")+'">'+((a.tags&&a.tags.length)||a.site?'<figcaption>'+esc((a.tags||[]).join(", ")||siteName(a.site))+'</figcaption>':"")+'</figure>'}).join(""):'<p class="dmmute">No photos yet. Tap <b>+ Add photos</b>. They are saved only on this device.</p>';
 Array.prototype.forEach.call($("dmgrid").querySelectorAll("figure"),function(f){f.onclick=function(){viewer(f.dataset.id)}});
}
$("dmfsite").onchange=renderAlbum;
function addMics(names){
 var SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR)return;
 var f=$("dmform"),rec=null;
 names.forEach(function(n){var el=f.elements[n];if(!el||el.dataset.mic)return;el.dataset.mic=1;
  var b=document.createElement("button");b.type="button";b.className="dmb grey sm";b.textContent="🎤 Speak";b.style.marginTop=".3rem";
  var lab=el.closest("label");(lab||el).insertAdjacentElement("afterend",b);
  function reset(){rec=null;b.textContent="🎤 Speak";b.style.background="";b.style.color=""}
  b.onclick=function(){
   if(rec){try{rec.stop()}catch(e){}return}
   rec=new SR();rec.lang=(document.documentElement.lang||navigator.language||"en-US");rec.interimResults=false;rec.continuous=true;
   b.textContent="⏹ Stop";b.style.background="#c62828";b.style.color="#fff";
   rec.onresult=function(e){var t="";for(var i=e.resultIndex;i<e.results.length;i++)if(e.results[i].isFinal)t+=e.results[i][0].transcript;
    if(t){t=t.trim();el.value=(el.value&&!/\s$/.test(el.value)?el.value+" ":el.value)+t;el.dispatchEvent(new Event("input",{bubbles:true}))}};
   rec.onerror=function(e){if(e.error==="not-allowed"||e.error==="service-not-allowed")alert("Microphone is blocked. Allow the microphone for this site in your browser settings, or use the microphone key on your phone keyboard.")};
   rec.onend=reset;
   try{rec.start()}catch(e){reset()}
  }})}
function viewLog(id){var d=LOG.photos[id];if(!d)return;$("dmform").innerHTML='<h2>Logbook photo</h2><div class="vwrap"><img src="'+d+'" alt="Logbook photo"></div><div class="dmfoot"><button class="dmb grey" type="button" id="dmclose">Close</button></div>';$("dmclose").onclick=function(){$("dmdlg").close()};$("dmdlg").showModal()}
function viewer(id){
 var a=ALBUM[id];if(!a)return;var tags=(a.tags||[]).slice();
 get("full",id).then(function(full){
  function draw(){
   var h='<h2>Photo</h2><div class="vwrap"><img src="'+(full||a.th)+'" alt="'+esc(a.cap||"dive photo")+'"><div class="vtags">'+tags.map(function(t){return '<span>'+esc(t)+'</span>'}).join("")+'</div></div>'+
   '<label>Dive site<input name="site" list="dmsitelist" value="'+esc(siteName(a.site))+'" placeholder="Type to search the list"></label><datalist id="dmsitelist">'+pts.map(function(p){return '<option value="'+esc(p.n)+'">'}).join("")+'</datalist>'+
   '<div class="dmg2"><label>Date<input type="date" name="date" value="'+esc(a.date||"")+'"></label><label>Caption<input name="cap" value="'+esc(a.cap||"")+'"></label></div>'+
   '<label>Names shown on the photo (animals, coral, wreck…)<span style="display:flex;gap:.4rem"><input name="tag" list="dmspecies" placeholder="Type or pick, then Add"><button class="dmb sm" type="button" id="dmtagadd">Add</button></span></label><datalist id="dmspecies">'+SPECIES.map(function(s){return '<option value="'+esc(s)+'">'}).join("")+'</datalist>'+
   '<div class="chips">'+tags.map(function(t,i){return '<span>'+esc(t)+'<button type="button" data-rm="'+i+'" aria-label="Remove">×</button></span>'}).join("")+'</div>'+
   '<div class="dmcard" style="margin:.8rem 0"><b>Identify this animal</b><p class="dmmute" style="margin:.3rem 0">Tap <b>Share photo</b> and pick Seek, iNaturalist or Google Lens from the list (or save it and upload it there). It is free. <b>Results may not be 100% accurate</b>, especially underwater; use them as a hint and check with a guide book or your instructor.</p><p class="dmmute" style="margin:.3rem 0">When you are done, come back here with the back button or your app switcher. Your photo and tags stay in your album.</p><div class="dmrow"><button class="dmb sm" type="button" id="dmshph">Share photo</button><a class="dmb grey sm" style="text-decoration:none" target="_blank" rel="noopener" href="https://www.inaturalist.org/pages/seek_app">Seek app</a><a class="dmb grey sm" style="text-decoration:none" target="_blank" rel="noopener" href="https://www.inaturalist.org/">iNaturalist</a><a class="dmb grey sm" style="text-decoration:none" target="_blank" rel="noopener" href="https://lens.google.com/">Google Lens</a></div></div>'+
   '<div class="dmfoot"><button class="dmb pink" type="button" id="dmpsave">Save</button><button class="dmb red" type="button" id="dmpdel">Delete photo</button><button class="dmb grey" type="button" id="dmpcancel">Close</button></div>';
   $("dmform").innerHTML=h;var f=$("dmform");
   function addTag(){var v=f.elements.tag.value.trim();if(v&&tags.indexOf(v)<0)tags.push(v);keep();draw()}
   function keep(){a.cap=f.elements.cap.value;a.date=f.elements.date.value;a._site=f.elements.site.value}
   $("dmtagadd").onclick=addTag;f.elements.tag.addEventListener("keydown",function(e){if(e.key==="Enter"){e.preventDefault();addTag()}});
   Array.prototype.forEach.call(f.querySelectorAll("[data-rm]"),function(b){b.onclick=function(){keep();tags.splice(+b.dataset.rm,1);draw()}});
   if(a._site!=null)f.elements.site.value=a._site;
   $("dmpcancel").onclick=function(){delete a._site;ALBUM[id]=a;$("dmdlg").close();get("album",id).then(function(r){if(r)ALBUM[id]=r;renderAlbum()})};
   $("dmpsave").onclick=function(){keep();var nm=nrm(f.elements.site.value),m=pts.filter(function(p){return nrm(p.n)===nm})[0];
    a.site=m?m.id:(nm?a.site:"");a.tags=tags;delete a._site;ALBUM[id]=a;put("album",id,a).then(saveST).then(function(){$("dmdlg").close();refresh()})};
   $("dmpdel").onclick=function(){if(confirm("Delete this photo from your album?")){delete ALBUM[id];del("album",id).then(function(){return del("full",id)}).then(saveST).then(function(){$("dmdlg").close();refresh()})}};
   $("dmshph").onclick=function(){fetch(full||a.th).then(function(r){return r.blob()}).then(function(b){var file=new File([b],"dive-photo.jpg",{type:"image/jpeg"});
     if(navigator.canShare&&navigator.canShare({files:[file]}))return navigator.share({files:[file],title:"Dive photo"}).catch(function(){});
     var u=URL.createObjectURL(b),l=document.createElement("a");l.href=u;l.download="dive-photo.jpg";document.body.appendChild(l);l.click();setTimeout(function(){URL.revokeObjectURL(u);l.remove()},500)})};
  }
  draw();if(!$("dmdlg").open)$("dmdlg").showModal();
 })}

/* ---------- backup / restore ---------- */
$("dmexp").onclick=function(){
 Promise.all([all("album"),all("full")]).then(function(r){
  var out=window.PWDCore.backupFormats.makeMap(ST,r[0],r[1],new Date().toISOString());
  var blob=new Blob([JSON.stringify(out)],{type:"application/json"}),name="pinkwhale-map-"+today()+".json";
  function done(){ST.lastBackup=new Date().toISOString();ST.changes=0;put("kv","st",ST)}
  function dl(){var a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();setTimeout(function(){URL.revokeObjectURL(a.href);a.remove()},500);done()}
  try{var f=new File([blob],name,{type:"application/json"});if(navigator.canShare&&navigator.canShare({files:[f]})){navigator.share({files:[f],title:"Pinkwhale map backup"}).then(done).catch(function(e){if(e&&e.name!=="AbortError")dl()});return}}catch(e){}
  dl()})};
$("dmimp").onclick=function(){$("dmrest").click()};
$("dmrest").onchange=function(){var file=this.files[0];this.value="";if(!file)return;var r=new FileReader();r.onload=function(){
 var data;try{data=JSON.parse(r.result)}catch(e){alert("That file could not be read.");return}
 if(!window.PWDCore.backupFormats.isMap(data)){alert("This is not a Pinkwhale map backup.");return}
 if(!confirm("Add the backup to what is on this device? Sites you added, dive counts and photos are merged (the bigger dive count wins)."))return;
 var s=data.state||{},ps=[];
 (s.custom||[]).forEach(function(c){if(!ST.custom.some(function(x){return x.id===c.id}))ST.custom.push(c)});
 (s.centers||[]).forEach(function(c){if(!ST.centers.some(function(x){return x.id===c.id}))ST.centers.push(c)});
 Object.keys(s.rates||{}).forEach(function(k){if(!ST.rates[k])ST.rates[k]=s.rates[k]});
 Object.keys(s.visits||{}).forEach(function(k){var v=s.visits[k];if(!ST.visits[k]||(ST.visits[k].n||0)<(v.n||0))ST.visits[k]=v});
 Object.keys(data.album||{}).forEach(function(k){if(!ALBUM[k]){ALBUM[k]=data.album[k];ps.push(put("album",k,data.album[k]));if(data.full&&data.full[k])ps.push(put("full",k,data.full[k]))}});
 Promise.all(ps).then(saveST).then(function(){refresh();alert("Backup restored.")})};r.readAsText(file)};

/* ---------- edit mode (?edit=1): drag pins, copy the changes ---------- */
var EDIT=/[?&]edit=1/.test(location.search),CH={};
function editLines(){return Object.keys(CH).map(function(k){return k+" | "+CH[k][2]+" | "+CH[k][0]+", "+CH[k][1]}).join("\n")}
function editBar(){var b=$("dmeditbar");if(!EDIT){if(b)b.remove();return}if(!b){b=document.createElement("div");b.id="dmeditbar";b.className="dmcard";b.style.cssText="border-left:5px solid #D9073F";el.parentNode.insertBefore(b,el.nextSibling)}
 var n=Object.keys(CH).length;b.innerHTML='<b>Move pins.</b> Zoom in close, then drag a pin to where the dive site really is. It is saved on your device straight away. <span class="dmmute">'+n+' pin(s) moved.</span><div style="margin-top:8px;display:flex;gap:6px;flex-wrap:wrap"><button class="dmb pink sm" type="button" id="dmsendch"'+(n?"":" disabled")+'>Send to the club</button><button class="dmb grey sm" type="button" id="dmcopych"'+(n?"":" disabled")+'>Copy the changes</button><button class="dmb grey sm" type="button" id="dmundoch">Undo my moves</button><button class="dmb grey sm" type="button" id="dmdonech">Done</button></div><span id="dmcopyn" class="dmmute"></span>';
 $("dmsendch").onclick=function(){window.open("https://wa.me/66949404270?text="+encodeURIComponent("Pin corrections for the Pinkwhale Club dive map (id | name | lat, lon):\n"+editLines()),"_blank")};
 $("dmcopych").onclick=function(){var t=editLines();(navigator.clipboard?navigator.clipboard.writeText(t):Promise.reject()).then(function(){$("dmcopyn").textContent="Copied."}).catch(function(){prompt("Copy this and send it to the club:",t)})};
 $("dmundoch").onclick=function(){if(!confirm("Put all pins back to the original positions?"))return;ST.pinfix={};put("kv","st",ST).then(function(){location.reload()})};
 $("dmdonech").onclick=function(){EDIT=false;$("dmmove").textContent="Move pins";editBar();render()}}
$("dmmove").onclick=function(){EDIT=!EDIT;this.textContent=EDIT?"Stop moving pins":"Move pins";editBar();render();if(EDIT)$("dmeditbar").scrollIntoView({block:"nearest"})};
/* ---------- start ---------- */
size();render();if(EDIT){editBar();$("dmmove").textContent="Stop moving pins"}
Promise.all([openDB(),fetch("/data/dive-sites.json").then(function(r){return r.json()}).catch(function(){return []}),readLogbook()]).then(function(r){
 if(scope.isDestroyed())return;
 SITES=r[1];SITES.forEach(function(s){BYID[s.id]=s});LOG=r[2];
 return get("kv","st")}).then(function(st){
 if(scope.isDestroyed())return;
 if(st&&st.app==="pinkwhale-map"){ST=st;ST.visits=ST.visits||{};ST.custom=ST.custom||[];ST.centers=ST.centers||[];ST.rates=ST.rates||{}}
 if(ST.pinfix)Object.keys(ST.pinfix).forEach(function(k){var q=BYID[k];if(q){q.la=ST.pinfix[k][0];q.lo=ST.pinfix[k][1]}});
 if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(function(){});
 return all("album")}).then(function(al){
 if(scope.isDestroyed())return;
 ALBUM=al||{};buildPoints();renderStats();showLogReadError();
 var vis=pts.filter(function(p){return p.dives>0});
 if(vis.length){var la=0,lo=0;vis.forEach(function(p){la+=p.la;lo+=p.lo});setView(la/vis.length,lo/vis.length,vis.length>1?3:6)}else setView(15,100,2);
 renderAlbum();
 var q=new URLSearchParams(location.search).get("site");if(q&&P_(q))select(q,false);
});
 return {destroy:scope.destroy,root:root,isDestroyed:scope.isDestroyed};
 }
 window.PWDUI.mountMap=mountMap;
 var initialRoot=document.getElementById("dm");
 if(initialRoot)window.PWDUI.activeMap=mountMap(initialRoot);
})();

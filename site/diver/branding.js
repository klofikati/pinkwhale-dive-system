/* Pinkwhale V53.10: personal look settings on the diver profile (ported from V53.9).
   Light/dark uses the site-wide setting (localStorage pwc-theme: auto/light/dark), same as every page.
   Name, logo and colours stay on this device and never change a dive centre's branding. */
(()=>{'use strict';
const KEY='pwc_diver_brand_v1';
const D={custom:false,name:'',accent:'#F21D81',accent2:'#11468C',logo:''};
const read=()=>{try{return {...D,...JSON.parse(localStorage.getItem(KEY)||'{}')}}catch(e){return {...D}}};
let s=read();
const $=(q,r=document)=>r.querySelector(q);
const esc=t=>String(t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const okLogo=v=>/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(v||'');
function getTheme(){try{return localStorage.getItem('pwc-theme')||'auto'}catch(e){return 'auto'}}
function setTheme(v){try{localStorage.setItem('pwc-theme',v)}catch(e){}
 const dark=v==='dark'||(v==='auto'&&matchMedia('(prefers-color-scheme: dark)').matches);
 if(dark)document.documentElement.setAttribute('data-theme','dark');else document.documentElement.removeAttribute('data-theme');}
function apply(){
 const r=document.documentElement.style;
 if(s.custom){r.setProperty('--pink',s.accent);r.setProperty('--accent',s.accent);r.setProperty('--pwb-2',s.accent2);document.documentElement.classList.add('pwb-on');}
 else{['--pink','--accent','--pwb-2'].forEach(p=>r.removeProperty(p));document.documentElement.classList.remove('pwb-on');}
 const t=$('.topbar .brand span:not(.whale)'),m=$('.topbar .brand .whale');
 if(t)t.innerHTML=s.custom&&s.name?esc(s.name)+'<small>DIVER SPACE</small>':'Pinkwhale <b>Club</b><small>DIVER SPACE</small>';
 if(m){if(s.custom&&okLogo(s.logo))m.innerHTML='<img alt="" src="'+s.logo+'" class="pwb-logo">';else m.textContent='🐋';}
}
function mount(){
 const nav=$('.tabs'),content=$('.content');if(!nav||!content||$('#pwBrandTab'))return;
 const tab=document.createElement('button');tab.type='button';tab.className='tab';tab.id='pwBrandTab';tab.dataset.tab='appearance';
 tab.innerHTML='<span>✦</span> Look & branding';nav.appendChild(tab);
 const p=document.createElement('div');p.className='panel pwb';p.id='panel-appearance';
 p.innerHTML='<div class="panel-head"><div><p class="eyebrow">MAKE IT YOURS</p><h2>Look & branding</h2><p class="muted">Pick light or dark, or give your own app a name, logo and colours.</p></div></div>'+
 '<div class="pwb-preview"><div class="pwb-mark" id="pwbMark">🐋</div><div><b id="pwbName">Pinkwhale Club</b><div class="muted">How your app header looks</div></div></div>'+
 '<div class="form-grid"><label class="wide">Light or dark<select id="pwbMode"><option value="auto">Follow my phone</option><option value="light">Light</option><option value="dark">Dark</option></select></label>'+
 '<label class="wide pwb-check"><input id="pwbCustom" type="checkbox"> Use my own name, logo and colours</label></div>'+
 '<div id="pwbFields" class="form-grid" hidden>'+
 '<label class="wide">Display name<input id="pwbNameIn" type="text" maxlength="40" placeholder="Your name or brand"></label>'+
 '<label>Main colour<input id="pwbA" type="color"></label><label>Second colour<input id="pwbB" type="color"></label>'+
 '<label class="wide">Logo <small>(square PNG, JPG or WebP, under 400 KB)</small><input id="pwbLogo" type="file" accept="image/png,image/jpeg,image/webp"></label></div>'+
 '<div class="button-row"><button class="primary" id="pwbSave" type="button">Save my look</button><button class="secondary" id="pwbReset" type="button">Back to Pinkwhale</button></div>'+
 '<p class="save-status" id="pwbStatus" role="status" aria-live="polite"></p>'+
 '<p class="hint">Saved on this phone only and works offline. It does not change any dive centre\'s branding and is not synced between devices yet.</p>';
 content.appendChild(p);
 const show=()=>{document.querySelectorAll('.tab').forEach(x=>x.classList.toggle('active',x===tab));document.querySelectorAll('.panel').forEach(x=>x.classList.toggle('active',x===p));};
 tab.addEventListener('click',show);
 const mode=$('#pwbMode'),cu=$('#pwbCustom'),f=$('#pwbFields'),nm=$('#pwbNameIn'),a=$('#pwbA'),b=$('#pwbB');
 let logo=s.logo;
 const fill=()=>{mode.value=getTheme();cu.checked=!!s.custom;f.hidden=!cu.checked;nm.value=s.name;a.value=s.accent;b.value=s.accent2;logo=s.logo;prev();};
 const prev=()=>{$('#pwbName').textContent=cu.checked&&nm.value.trim()?nm.value.trim():'Pinkwhale Club';const m=$('#pwbMark');if(cu.checked&&okLogo(logo))m.innerHTML='<img alt="" src="'+logo+'">';else m.textContent='🐋';m.style.background=cu.checked?a.value:'';};
 mode.addEventListener('change',()=>setTheme(mode.value));
 cu.addEventListener('change',()=>{f.hidden=!cu.checked;prev();});nm.addEventListener('input',prev);a.addEventListener('input',prev);
 $('#pwbLogo').addEventListener('change',e=>{const fl=e.target.files&&e.target.files[0];if(!fl)return;
  if(!/^image\/(png|jpeg|webp)$/.test(fl.type)||fl.size>400*1024){$('#pwbStatus').textContent='Please pick a PNG, JPG or WebP under 400 KB.';e.target.value='';return;}
  const rd=new FileReader();rd.onload=()=>{logo=String(rd.result||'');prev();};rd.readAsDataURL(fl);});
 const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(s));$('#pwbStatus').textContent='Saved on this device.';}catch(e){$('#pwbStatus').textContent='Could not save. Phone storage may be full.';}apply();};
 $('#pwbSave').addEventListener('click',()=>{s={custom:cu.checked,name:nm.value.trim(),accent:a.value,accent2:b.value,logo:okLogo(logo)?logo:''};save();});
 $('#pwbReset').addEventListener('click',()=>{s={...D};save();fill();});
 fill();
}
apply();
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})();

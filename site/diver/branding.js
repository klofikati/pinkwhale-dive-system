/* Pinkwhale V53.9 — optional local app identity and appearance settings.
   Personal settings stay on this device. They do not change a dive centre's identity. */
(()=>{'use strict';
const KEY='pwc_diver_brand_v1';
const defaults={mode:'system',custom:false,name:'Pinkwhale Club',accent:'#D9073F',accent2:'#F21D81',logo:''};
const read=()=>{try{return {...defaults,...JSON.parse(localStorage.getItem(KEY)||'{}')}}catch(e){return {...defaults}}};
let settings=read();
const $=(s,r=document)=>r.querySelector(s);
function apply(){
 const root=document.documentElement;
 const dark=settings.mode==='dark'||(settings.mode==='system'&&window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches);
 if(dark)root.setAttribute('data-pw-mode','dark');else root.removeAttribute('data-pw-mode');
 if(settings.custom){
  root.style.setProperty('--pw-accent',settings.accent||defaults.accent);
  root.style.setProperty('--pw-accent-2',settings.accent2||defaults.accent2);
 }else{
  root.style.setProperty('--pw-accent',defaults.accent);
  root.style.setProperty('--pw-accent-2',defaults.accent2);
 }
 const title=$('.brand span:not(.whale)');
 if(title)title.innerHTML=settings.custom&&settings.name?escapeHtml(settings.name)+'<small>DIVER SPACE</small>':'Pinkwhale <b>Club</b><small>DIVER SPACE</small>';
 const mark=$('.brand .whale');
 if(mark){
  if(settings.custom&&settings.logo){mark.innerHTML='<img alt="" src="'+settings.logo+'" style="width:34px;height:34px;object-fit:contain">';}
  else mark.textContent='🐋';
 }
}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function persist(){try{localStorage.setItem(KEY,JSON.stringify(settings));apply();const st=$('#pwBrandStatus');if(st)st.textContent='Your appearance is saved on this device.';}catch(e){const st=$('#pwBrandStatus');if(st)st.textContent='Could not save. Your browser storage may be full.';}}
function mount(){
 const nav=$('.tabs'),content=$('.content');if(!nav||!content||$('#pwBrandTab'))return;
 const tab=document.createElement('button');tab.type='button';tab.className='tab';tab.id='pwBrandTab';tab.dataset.tab='appearance';tab.innerHTML='<span aria-hidden="true">✦</span> Appearance & branding';nav.appendChild(tab);
 const panel=document.createElement('div');panel.className='panel pw-brand-panel';panel.id='panel-appearance';
 panel.innerHTML='<div class="panel-head"><div><p class="eyebrow">MAKE IT YOURS</p><h2>Appearance & branding</h2><p class="muted">Keep Pinkwhale as it is, or give your personal app its own look.</p></div></div>'+
 '<div class="brand-preview"><div class="preview-mark" id="pwPreviewMark">🐋</div><div><b id="pwPreviewName">Pinkwhale Club</b><div class="muted">Your personal app identity</div></div></div>'+
 '<div class="field"><label for="pwMode">App appearance</label><select id="pwMode"><option value="system">Follow device setting</option><option value="light">Light mode</option><option value="dark">Dark mode</option></select></div>'+
 '<div class="field"><label><input id="pwCustom" type="checkbox"> Customise my personal app branding</label><p class="hint">Optional. Your personal choices never change a dive centre's branding or another person's app.</p></div>'+
 '<div id="pwCustomFields" hidden><div class="field"><label for="pwName">Display name</label><input id="pwName" type="text" maxlength="48" placeholder="Your name or personal brand"></div>'+
 '<div class="field"><label for="pwAccent">Primary brand colour</label><input id="pwAccent" type="color"></div>'+
 '<div class="field"><label for="pwAccent2">Secondary brand colour</label><input id="pwAccent2" type="color"></div>'+
 '<div class="field"><label>Personal logo</label><label class="logo-upload">Choose logo <input id="pwLogo" type="file" accept="image/png,image/jpeg,image/webp"></label><p class="hint">Use a square PNG, JPG or WebP image, ideally under 400 KB. The logo is stored locally on this device.</p></div></div>'+
 '<div class="button-row"><button class="primary" id="pwSave" type="button">Save my appearance</button><button class="secondary" id="pwDefaults" type="button">Restore Pinkwhale defaults</button></div><p class="status" id="pwBrandStatus" role="status" aria-live="polite"></p>'+
 '<div class="notice"><b>Offline-friendly:</b> these preferences are saved on this device and work without an internet connection. They are not yet synced between devices.</div>';
 content.appendChild(panel);
 function show(){document.querySelectorAll('.tab').forEach(x=>x.classList.toggle('active',x===tab));document.querySelectorAll('.panel').forEach(x=>x.classList.toggle('active',x===panel));}
 tab.addEventListener('click',show);
 document.querySelectorAll('.tab').forEach(x=>{if(x!==tab)x.addEventListener('click',()=>{if(x.dataset.tab!=='appearance'){tab.classList.remove('active');panel.classList.remove('active');}})});
 const mode=$('#pwMode'),custom=$('#pwCustom'),fields=$('#pwCustomFields'),name=$('#pwName'),a=$('#pwAccent'),b=$('#pwAccent2');
 mode.value=settings.mode;custom.checked=!!settings.custom;fields.hidden=!custom.checked;name.value=settings.name;a.value=settings.accent;b.value=settings.accent2;
 const preview=()=>{const p=$('#pwPreviewName'),m=$('#pwPreviewMark');p.textContent=settings.custom&&name.value.trim()?name.value.trim():'Pinkwhale Club';m.innerHTML=settings.custom&&settings.logo?'<img alt="" src="'+settings.logo+'">':'🐋';};
 custom.addEventListener('change',()=>{fields.hidden=!custom.checked;});
 $('#pwLogo').addEventListener('change',e=>{const f=e.target.files&&e.target.files[0];if(!f)return;if(!/^image\/(png|jpeg|webp)$/.test(f.type)||f.size>400*1024){$('#pwBrandStatus').textContent='Please choose a PNG, JPG or WebP logo smaller than 400 KB.';e.target.value='';return;}const reader=new FileReader();reader.onload=()=>{settings.logo=String(reader.result||'');preview();};reader.readAsDataURL(f);});
 $('#pwSave').addEventListener('click',()=>{settings.mode=mode.value;settings.custom=custom.checked;settings.name=name.value.trim()||'Pinkwhale Club';settings.accent=a.value;settings.accent2=b.value;persist();preview();});
 $('#pwDefaults').addEventListener('click',()=>{settings={...defaults};mode.value='system';custom.checked=false;fields.hidden=true;name.value=defaults.name;a.value=defaults.accent;b.value=defaults.accent2;persist();preview();});
 preview();
}
apply();
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
if(window.matchMedia){const mq=window.matchMedia('(prefers-color-scheme: dark)');mq.addEventListener?.('change',()=>{if(settings.mode==='system')apply();});}
})();
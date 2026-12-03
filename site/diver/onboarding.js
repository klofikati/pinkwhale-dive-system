(()=>{'use strict';
const KEY='pwc_onboarding_v1';
const $=id=>document.getElementById(id);
const read=()=>{try{return JSON.parse(localStorage.getItem(KEY)||'null')}catch(e){return null}};
let saved=read(), role='', goal='', step='role';
const roles=[
 ['non_diver','🌊','Non-diver','Explore the community and diving world'],
 ['aspiring_diver','🤿','Wannabe diver','I want to try diving or learn to dive'],
 ['certified_diver','🐠','Certified diver','I already have a diving qualification'],
 ['professional','🧭','Dive professional','Instructor, divemaster or other pro'],
 ['dive_centre','🏝️','Dive centre','Manage customers, staff and dive operations'],
 ['association','🌐','Diving association','Manage programmes, regions and standards']
];
const agencies=['PADI','SSI','SDI','TDI','PFI','ERDI','NAUI','CMAS','BSAC','RAID','Other'];
const departments=['Scuba diving','Freediving','Snorkelling','Training & courses','Guided fun dives','Technical diving','Equipment rental','Boat trips','Retail / shop','Food & restaurant','Accommodation'];
const services=['Food / drinks','Accommodation','Airport / hotel transfers','Equipment rental','Private boat trips','Snorkelling trips','Retail / shop'];
const responsibilityTasks=[['tanks','Tank filling and handling'],['equipment','Equipment preparation and fitting'],['boat','Boat preparation and loading'],['customer','Customer check-in and paperwork'],['food','Food and refreshments']];
const responsibilityOptions=[['instructors','Instructors / guides'],['dedicated','Dedicated department / staff'],['shared','Shared team / whoever is on duty'],['manager','Centre manager'],['external','External provider'],['none','Not provided here']];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function show(){document.body.classList.add('app-locked');$('onboarding').classList.remove('hidden');$('role-home').classList.add('hidden')}
function hide(){document.body.classList.remove('app-locked');$('onboarding').classList.add('hidden');$('role-home').classList.add('hidden');const shell=document.querySelector('.shell');if(shell)shell.style.display='';const exportButton=$('exportTop');if(exportButton)exportButton.hidden=false;}
function head(k,title,lead){return '<p class="onboard-eyebrow">'+k+'</p><h1>'+title+'</h1><p class="onboard-lead">'+lead+'</p>'}
function buttons(back,label='Continue'){return '<div class="onboard-actions">'+(back?'<button type="button" class="onboard-back" data-back>← Back</button>':'<span></span>')+'<button type="button" class="primary" data-next>'+label+' →</button></div>'}
function render(){
 show();const c=$('onboard-content');
 if(step==='role'){
 c.innerHTML=head('WELCOME TO PINKWHALE','Who are you?','Choose the option that best describes you. You can add another role later.')+'<div class="role-grid">'+roles.map(r=>'<button class="role-option" type="button" data-role="'+r[0]+'"><span class="role-icon">'+r[1]+'</span><span><b>'+r[2]+'</b><small>'+r[3]+'</small></span></button>').join('')+'</div><p class="onboard-note">One person can have more than one role — for example, an instructor can also have a personal diver profile.</p>';
 return;
 }
 if(step==='nondiver'){
 c.innerHTML=head('YOUR STARTING POINT','What would you like to do?','Keep it simple. You can explore first and add more details whenever you want.')+'<div class="role-grid"><button class="role-option" data-goal="community"><span class="role-icon">👋</span><span><b>Create a basic profile</b><small>Join the community and explore</small></span></button><button class="role-option" data-goal="try_dive"><span class="role-icon">🤿</span><span><b>Book a try dive</b><small>Find a dive centre and choose an experience</small></span></button></div>'+buttons(true);
 return;
 }
 if(step==='trydive'){
 c.innerHTML=head('YOUR FIRST DIVE','Who should choose the training association?','The dive centre can assign the programme when you book. You do not need to decide now.')+'<form id="tryForm" class="onboard-form"><label class="wide">Training association<select name="association"><option value="centre_choice">Let the dive centre choose</option>'+agencies.map(a=>'<option>'+a+'</option>').join('')+'</select></label><label class="wide">Preferred language<select name="language"><option value="en">English</option><option value="de">Deutsch</option><option value="fr">Français</option><option value="pt">Português</option><option value="zh">中文</option><option value="ru">Русский</option><option value="ar">العربية</option><option value="id">Bahasa Indonesia</option><option value="ms">Bahasa Melayu</option></select></label></form>'+buttons(true,'Save and continue');
 return;
 }
 if(step==='centre'){
 c.innerHTML=head('DIVE CENTRE PROFILE','Set up your centre','Every centre works differently. Choose only what applies — you can change this later.')+'<form id="centreForm" class="onboard-form"><label class="wide">Dive centre name<input name="name" required placeholder="Your dive centre"></label><label>Country<input name="country" placeholder="Country"></label><label>City / area<input name="region" placeholder="City or island"></label><div class="wide"><b style="font-size:12px;color:#476174">Which associations or programmes do you work with?</b><div class="onboard-checks">'+agencies.map(a=>'<label><input type="checkbox" name="associations" value="'+a+'">'+a+'</label>').join('')+'</div></div><div class="wide"><b style="font-size:12px;color:#476174">What services do you offer?</b><p class="onboard-note">Select only the services your centre actually provides.</p><div class="onboard-checks">'+services.map(a=>'<label><input type="checkbox" name="services" value="'+a+'">'+a+'</label>').join('')+'</div></div><div class="wide"><b style="font-size:12px;color:#476174">Who handles each task?</b><p class="onboard-note">A task can belong to a specialist team, instructors, a shared team or an outside provider.</p><div class="onboard-form">'+responsibilityTasks.map(([key,label])=>'<label class="wide">'+label+'<select name="responsibility_'+key+'">'+responsibilityOptions.map(([v,l])=>'<option value="'+v+'"'+(key==='food'&&v==='none'?' selected':'')+'>'+l+'</option>').join('')+'</select></label>').join('')+'</div></div><div class="wide"><b style="font-size:12px;color:#476174">Do you have dedicated departments or teams?</b><p class="onboard-note">Optional. Select any teams that exist at your centre.</p><div class="onboard-checks">'+departments.map(a=>'<label><input type="checkbox" name="departments" value="'+a+'">'+a+'</label>').join('')+'</div></div></form>'+buttons(true,'Create centre profile');
 return;
 }
 if(step==='association'){
 c.innerHTML=head('ASSOCIATION PROFILE','Which organisation are you representing?','Regional offices can have their own operating scope while remaining part of the same parent association.')+'<form id="associationForm" class="onboard-form"><label class="wide">Association / regional office name<input name="name" required placeholder="e.g. PADI Southeast Asia or PADI"></label><label>Parent association (if regional)<input name="parent" placeholder="e.g. PADI"></label><label>Region / jurisdiction<input name="region" placeholder="e.g. Southeast Asia"></label><label class="wide">Scope<select name="scope"><option value="global">Global</option><option value="regional">Regional office / territory</option><option value="national">National organisation</option><option value="other">Other / not sure</option></select></label><label class="wide">Country or countries covered<input name="territory" placeholder="Optional"></label></form>'+buttons(true,'Create organisation profile');
 return;
 }
 if(step==='basic'){
 c.innerHTML=head('COMMUNITY PROFILE','A little about you','You can skip your name for now and complete it later.')+'<form id="basicForm" class="onboard-form"><label>First name<input name="firstName" placeholder="First name"></label><label>Display name<input name="displayName" placeholder="How should we show you?"></label><label class="wide">Preferred language<select name="language"><option value="en">English</option><option value="de">Deutsch</option><option value="fr">Français</option><option value="pt">Português</option><option value="zh">中文</option><option value="ru">Русский</option><option value="ar">العربية</option><option value="id">Bahasa Indonesia</option><option value="ms">Bahasa Melayu</option></select></label></form>'+buttons(true,'Create profile');
 return;
 }
}
function formValues(form){const fd=new FormData(form),out={};for(const [k,v] of fd.entries()){if(k==='associations'||k==='departments'||k==='services'){(out[k]??=[]).push(v)}else out[k]=v}return out}
function finish(payload){
 const prev=read()||{};const roleset=new Set(prev.roles||[]);roleset.add(role);
 const merged={...prev,...payload,roles:[...roleset],primaryRole:role,onboardingComplete:true,updatedAt:new Date().toISOString()};
 try{localStorage.setItem(KEY,JSON.stringify(merged));saved=merged}catch(e){alert('Could not save your profile on this device. Please check available storage.');return}
 const oldBanner=$('roleBanner');if(oldBanner)oldBanner.remove();
 if(role==='certified_diver'||role==='professional'){hide();document.body.dataset.userRole=role;if(role==='professional'){const banner=document.createElement('div');banner.id='roleBanner';banner.className='notice';banner.id='roleBanner';banner.innerHTML='<b>Professional profile selected.</b> Your personal diver profile is available below. Instructor qualifications and work history will have their own professional workspace.';const shell=document.querySelector('.shell');if(shell&&!$('roleBanner'))shell.insertBefore(banner,shell.children[1]);}return}
 renderHome(merged);
}
function renderHome(p){
 hide();document.querySelector('.topbar').style.display='flex';document.querySelector('.shell').style.display='none';
 const home=$('role-home');home.classList.remove('hidden');const exportButton=$('exportTop');if(exportButton)exportButton.hidden=true;
 const titles={non_diver:'Welcome to the diving community',aspiring_diver:'Your first step towards diving',dive_centre:'Your dive centre workspace',association:'Your association workspace'};
 const desc={non_diver:'Your community profile is ready. Explore dive sites, marine life and the global diving community.',aspiring_diver:'Your try-dive preference is saved. When you choose a centre, it can assign the training association and help you book.',dive_centre:'Your centre profile has been created locally. Staff, customer connections, boat lists and operations will be added to this workspace.',association:'Your organisation profile has been created locally. Regional scopes and standards publishing will be added to this workspace.'};
 const roleTitle=roles.find(r=>r[0]===p.primaryRole)?.[2]||'Profile';
 let details='';
 if(p.primaryRole==='dive_centre'){const x=p.centre||{};const who={instructors:'Instructors / guides',dedicated:'Dedicated staff / department',shared:'Shared team',manager:'Centre manager',external:'External provider',none:'Not provided'};details='<p><b>'+esc(x.name||'Dive centre')+'</b> · '+esc([x.region,x.country].filter(Boolean).join(', '))+'</p><p>Associations: '+esc((x.associations||[]).join(', ')||'Not selected')+'</p><p>Services: '+esc((x.services||[]).join(', ')||'Not selected')+'</p><p>Teams: '+esc((x.departments||[]).join(', ')||'No dedicated teams selected')+'</p><p><b>Task responsibilities</b></p><ul>'+Object.entries(x.responsibilities||{}).map(([k,v])=>'<li>'+esc(k)+': '+esc(who[v]||v)+'</li>').join('')+'</ul>'}
 if(p.primaryRole==='association'){const x=p.association||{};details='<p><b>'+esc(x.name||'Organisation')+'</b> · '+esc(x.scope||'')+'</p><p>Region: '+esc(x.region||'Not specified')+' · Territory: '+esc(x.territory||'Not specified')+'</p>'}
 if(p.primaryRole==='aspiring_diver')details='<p>Training association: '+esc(p.tryDive?.association==='centre_choice'?'To be chosen by the dive centre':p.tryDive?.association||'Not selected')+'</p>';
 if(p.primaryRole==='non_diver')details='<p>Display name: '+esc(p.basic?.displayName||p.basic?.firstName||'Not set')+'</p>';
 home.innerHTML='<div class="onboard-brand">🐋 <b>Pinkwhale Club</b></div><div class="card"><p class="onboard-eyebrow">'+esc(roleTitle.toUpperCase())+'</p><h1>'+esc(titles[p.primaryRole]||'Welcome')+'</h1><p class="muted">'+esc(desc[p.primaryRole]||'Your profile is ready.')+'</p>'+details+'<p class="hint">This is an early local prototype. Centre and association profiles are not yet connected to a secure shared service.</p><div class="button-row"><button class="primary" id="changeRole">Change profile type</button>'+(p.primaryRole==='professional'?'<button class="secondary" id="openDiverProfile">Open diver profile</button>':'')+'</div></div>';
 $('changeRole').onclick=()=>{step='role';render()};
 const open=$('openDiverProfile');if(open)open.onclick=()=>{document.querySelector('.shell').style.display='';home.classList.add('hidden');document.body.dataset.userRole='professional'};
}
$('onboard-content').addEventListener('click',e=>{
 const r=e.target.closest('[data-role]');if(r){role=r.dataset.role;step=role==='non_diver'?'nondiver':role==='aspiring_diver'?'trydive':role==='dive_centre'?'centre':role==='association'?'association':null;if(!step){finish({});return}render();return}
 const g=e.target.closest('[data-goal]');if(g){goal=g.dataset.goal;if(goal==='community'){role='non_diver';step='basic'}else{role='aspiring_diver';step='trydive'}render();return}
 if(e.target.closest('[data-back]')){step=step==='nondiver'||step==='trydive'||step==='centre'||step==='association'||step==='basic'?'role': 'role';render();return}
 if(e.target.closest('[data-next]')){
 if(step==='trydive'){const f=$('tryForm');finish({goal:'try_dive',tryDive:formValues(f)});return}
 if(step==='centre'){const f=$('centreForm');if(!f.reportValidity())return;const centre=formValues(f);centre.responsibilities={};for(const key of ['tanks','equipment','boat','customer','food']){centre.responsibilities[key]=centre['responsibility_'+key]||'none';delete centre['responsibility_'+key]}finish({centre});return}
 if(step==='association'){const f=$('associationForm');if(!f.reportValidity())return;finish({association:formValues(f)});return}
 if(step==='basic'){finish({basic:formValues($('basicForm'))});return}
 }
});
const switcher=$('switchRole');if(switcher)switcher.addEventListener('click',()=>{step='role';render()});
if(saved?.onboardingComplete){
 role=saved.primaryRole;
 if(role==='certified_diver'||role==='professional'){hide();if(role==='professional'){document.body.dataset.userRole=role;const shell=document.querySelector('.shell');const banner=document.createElement('div');banner.id='roleBanner';banner.className='notice';banner.innerHTML='<b>Professional profile selected.</b> Your personal diver profile is available here; instructor-specific tools are coming in a separate workspace.';shell.insertBefore(banner,shell.children[1]);}}
 else renderHome(saved);
}else{step='role';render()}
})();
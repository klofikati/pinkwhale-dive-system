(()=>{'use strict';
const KEY='pwc_diver_profile_v1';
const newId=()=>{try{return 'PWC-'+(crypto.randomUUID?crypto.randomUUID():Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10)).toUpperCase()}catch(e){return 'PWC-'+Date.now().toString(36).toUpperCase()}};
const blank=()=>({meta:{schemaVersion:2,diverId:newId(),createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()},personal:{},emergency:{},certifications:[],experience:{},health:{hasAllergies:'no',allergies:[],allergyNotes:'',diveRestrictions:''},insurance:{status:'unknown',type:'',provider:'',expiry:''},equipment:[],documents:{},preferences:{diveModes:['Recreational scuba'],units:'metric',language:'en'},sharing:{shareBasic:false,shareCerts:false,shareGear:false,shareExperience:false,shareEmergency:false,shareHealth:false,shareInsurance:false}});
let data=load();
let liveLogbookStats=null;
function normalize(raw){
 const base=blank(); if(!raw||typeof raw!=='object'||Array.isArray(raw)) return base;
 const out={...base,...raw};
 out.meta={...base.meta,...(raw.meta&&typeof raw.meta==='object'?raw.meta:{})};
 if(!out.meta.diverId)out.meta.diverId=newId();
 out.meta.schemaVersion=2;
 out.preferences={...base.preferences,...(raw.preferences&&typeof raw.preferences==='object'?raw.preferences:{})};
 out.personal=raw.personal&&typeof raw.personal==='object'&&!Array.isArray(raw.personal)?raw.personal:{};
 out.emergency=raw.emergency&&typeof raw.emergency==='object'&&!Array.isArray(raw.emergency)?raw.emergency:{};
 out.experience=raw.experience&&typeof raw.experience==='object'&&!Array.isArray(raw.experience)?raw.experience:{};
 out.health={...base.health,...(raw.health&&typeof raw.health==='object'&&!Array.isArray(raw.health)?raw.health:{})};out.health.allergies=Array.isArray(out.health.allergies)?out.health.allergies:[];
 out.insurance={...base.insurance,...(raw.insurance&&typeof raw.insurance==='object'&&!Array.isArray(raw.insurance)?raw.insurance:{})};
 out.certifications=Array.isArray(raw.certifications)?raw.certifications.filter(x=>x&&typeof x==='object'&&!Array.isArray(x)).map(x=>({...x,status:x.status==='pending'?'pending':'self'})):[];
 out.equipment=Array.isArray(raw.equipment)?raw.equipment.filter(x=>x&&typeof x==='object'&&!Array.isArray(x)):[];
 out.documents=raw.documents&&typeof raw.documents==='object'&&!Array.isArray(raw.documents)?raw.documents:{};
 out.sharing=raw.sharing&&typeof raw.sharing==='object'&&!Array.isArray(raw.sharing)?raw.sharing:{};
 return out;
}
function load(){try{const saved=localStorage.getItem(KEY);if(!saved){const fresh=blank();localStorage.setItem(KEY,JSON.stringify(fresh));return fresh}const raw=JSON.parse(saved);const migrated=normalize(raw);if(!raw.meta||raw.meta.schemaVersion!==2||!raw.meta.diverId){try{if(!localStorage.getItem(KEY+'_original'))localStorage.setItem(KEY+'_original',saved)}catch(e){}localStorage.setItem(KEY,JSON.stringify(migrated))}return migrated}catch(e){return blank()}}
function save(){try{data.meta.updatedAt=new Date().toISOString();localStorage.setItem(KEY,JSON.stringify(data));render();toast('Saved on this device')}catch(e){toast('Could not save. Export a backup and free device storage.');console.error('Pinkwhale local save failed',e)}}
function persist(){try{data.meta.updatedAt=new Date().toISOString();localStorage.setItem(KEY,JSON.stringify(data))}catch(e){toast('Could not save. Export a backup and free device storage.')}}
function toast(msg){const el=document.getElementById('toast');el.textContent=msg;el.classList.add('show');clearTimeout(toast.t);toast.t=setTimeout(()=>el.classList.remove('show'),2300)}
function formObj(form){return Object.fromEntries(new FormData(form).entries())}
/* Agency shown to the diver: the typed name when "Other" was picked, otherwise the listed agency. Stored as agency:"Other" + agencyOther. */
function agencyName(c){const o=c&&c.agency==='Other'?String(c.agencyOther||'').trim():'';return o||(c&&c.agency)||''}
function agencyOtherToggle(focus){const w=document.getElementById('agencyOtherWrap');if(!w||!cf.elements.agency)return;const on=cf.elements.agency.value==='Other';w.hidden=!on;w.style.display=on?'':'none';if(!on&&cf.elements.agencyOther)cf.elements.agencyOther.value='';if(on&&focus&&cf.elements.agencyOther)cf.elements.agencyOther.focus()}
function fill(form,obj){Object.entries(obj||{}).forEach(([k,v])=>{if(form.elements[k])form.elements[k].value=v??''})}
function initials(){const p=data.personal;return ((p.firstName||'')[0]||'')+((p.lastName||'')[0]||'')}
function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function readExistingLogbook(){
 const status=document.getElementById('logbookConnectionText');
 const metrics=document.getElementById('logbookMetrics');
 const sub=document.getElementById('logbookSyncStatus');
 function unavailable(message){setLbHint(false);status.textContent=message;metrics.innerHTML='';sub.textContent='No live logbook data';}
 if(!('indexedDB' in window)){unavailable('This browser does not support local database access. Your logbook remains available separately.');return;}
 // Read through the shared dive core (/shared/dive-core/logbook-store.js): read-only, never creates the database.
 if(!window.PWDCore||!window.PWDCore.logbook){unavailable('The logbook reader did not load. Open the logbook separately; no data was changed.');return;}
 window.PWDCore.logbook.readExisting().then(r=>{
  if(!r.exists){if(r.error)throw new Error(r.error);unavailable('No Pinkwhale logbook database was found on this browser and website address. If you have used the logbook on another domain or device, its data is stored separately.');return undefined;}
  if(r.error)throw new Error(r.error);
  return r.record;
  }).then(record=>{
  if(record===undefined)return;
  if(!record){unavailable('The logbook database exists, but no valid Pinkwhale dive records were found. Open the logbook to check it.');return;}
  const dives=Array.isArray(record.dives)?record.dives:[],settings=record.settings||{};
  const priorDives=Number(settings.priorDives)||0,priorHours=Number(settings.priorHours)||0;
  let minutes=priorHours*60,deepestM=0,lastDate='',firstDate='';
  dives.forEach(d=>{
   let mins=Number.parseFloat(d.btime)||0;
   if(d.dtype==='Freediving'&&d.ftime){const parts=String(d.ftime).split(':');mins=parts.length===2?(Number(parts[0])||0)+(Number(parts[1])||0)/60:(Number(parts[0])||0)}
   minutes+=mins;
   const depth=Number.parseFloat(d.maxd);
   if(Number.isFinite(depth)){const units=(d.u&&d.u.depth)||((settings.units||{}).depth)||'m';const m=units==='ft'?depth*0.3048:depth;if(m>deepestM)deepestM=m;}
   if(d.date&&d.date>lastDate)lastDate=d.date;
   if(d.date&&(!firstDate||d.date<firstDate))firstDate=d.date;
  });
  liveLogbookStats={totalDives:priorDives+dives.length,minutes,deepestM,lastDate,firstDate,storedDives:dives.length};
  document.getElementById('statDives').textContent=liveLogbookStats.totalDives;setLbHint(true,liveLogbookStats);
  sub.textContent='Read-only connection · '+dives.length+' dive records';
  status.textContent='Your existing logbook is connected in read-only mode. The Diver Profile has not changed your dive records.';
  const hours=(minutes/60).toFixed(1).replace(/\.0$/,'');
  const deepest=deepestM?deepestM.toFixed(1).replace(/\.0$/,'')+' m':'Not recorded';
  const last=lastDate||'Not recorded';
  metrics.innerHTML='<div><span>Total underwater time</span><b>'+esc(hours)+' hours</b></div><div><span>Deepest logged dive</span><b>'+esc(deepest)+'</b></div><div><span>First recorded dive</span><b>'+esc(firstDate||'Not recorded')+'</b></div><div><span>Most recent dive</span><b>'+esc(last)+'</b></div><div><span>Dive records in this logbook</span><b>'+esc(dives.length)+'</b></div>';
  const idEl=document.getElementById('diverIdentityId');if(idEl)idEl.textContent=data.meta.diverId;
 }).catch(err=>{console.warn('Pinkwhale read-only logbook connection:',err);unavailable('Could not safely read the existing logbook. Nothing was written or changed. You can still use the logbook directly.');});
}
function renderAvatar(){const avatar=document.getElementById('avatarInitials'),preview=document.getElementById('profilePhotoPreview'),hint=document.getElementById('profilePhotoHint');const id=data.personal.photoMediaId;const fallback=data.personal.photoUrl||'';if(id&&window.PWC_MEDIA){PWC_MEDIA.url(id).then(url=>{if(url){avatar.innerHTML='<img class="avatar-image" alt="" src="'+url+'">';if(preview){preview.src=url;preview.classList.remove('hidden')}if(hint)hint.textContent='Profile photo saved on this device.'}}).catch(()=>{});return}if(fallback){avatar.innerHTML='<img class="avatar-image" alt="" src="'+esc(fallback)+'">';if(preview){preview.src=fallback;preview.classList.remove('hidden')}if(hint)hint.textContent='Using the optional photo URL.';return}avatar.textContent=initials()||'🤿';if(preview){preview.removeAttribute('src');preview.classList.add('hidden')}if(hint)hint.textContent='No profile photo selected yet.'}
function renderCertPreviews(){[['frontMediaId','certFrontPreview'],['backMediaId','certBackPreview']].forEach(([field,id])=>{const img=document.getElementById(id),mediaId=cf.elements[field]?.value;if(!img)return;if(!mediaId||!window.PWC_MEDIA){img.removeAttribute('src');img.classList.add('hidden');return}PWC_MEDIA.url(mediaId).then(url=>{if(url){img.src=url;img.classList.remove('hidden')}}).catch(()=>{})})}
function render(){const p=data.personal;const idEl=document.getElementById('diverIdentityId');if(idEl)idEl.textContent=data.meta.diverId;const name=[p.preferredName||p.firstName,p.lastName].filter(Boolean).join(' ')||'Your name';document.getElementById('sideName').textContent=name;document.getElementById('sideCert').textContent=data.certifications.length?data.certifications.length+' qualification(s)':'Diver profile';renderAvatar();document.getElementById('statCert').textContent=data.certifications.length;document.getElementById('statDives').textContent=liveLogbookStats?liveLogbookStats.totalDives:(data.experience.totalDives||0);document.getElementById('statGear').textContent=data.equipment.length;
const bits=[['Email',p.email],['Phone',p.phone],['Country',p.country],['Languages',p.languages]].filter(x=>x[1]);document.getElementById('overviewPersonal').innerHTML=bits.length?bits.map(x=>`<div><span>${esc(x[0])}</span><b>${esc(x[1])}</b></div>`).join(''):'<p class="empty">Add your personal details to get started.</p>';
document.getElementById('overviewCerts').innerHTML=data.certifications.length?data.certifications.slice(0,3).map(c=>`<div class="detail-list"><div><span>${esc(agencyName(c))}</span><b>${esc(c.qualification)}</b></div></div>`).join(''):'<p class="empty">Your certifications will appear here.</p>';
document.getElementById('certList').innerHTML=data.certifications.length?data.certifications.map(c=>`<article class="cert-card"><div class="cert-main"><div class="agency-mark">${esc(agencyName(c)||'?')}</div><div><h3>${esc(c.qualification||'Certification (check details)')}</h3><p>${esc(agencyName(c))}${c.issueDate?' · '+esc(window.PWC_DATE?PWC_DATE.fmt(c.issueDate):c.issueDate):''}${c.centre?' · '+esc(c.centre):''}</p><span class="status ${esc(c.status||'self')}">${c.status==='pending'?'Evidence available · not reviewed yet':'Self-declared'}</span></div></div><div class="cert-actions"><button class="mini-btn" data-edit-cert="${esc(c.id)}">Edit</button><button class="mini-btn" data-delete-cert="${esc(c.id)}">Delete</button></div></article>`).join(''):'<div class="empty large">No certifications added yet. Add your first qualification to start your history.</div>';
kitCount();
 document.querySelectorAll('[data-doc]').forEach(el=>el.checked=!!data.documents[el.dataset.doc]);document.querySelectorAll('#panel-sharing input[type=checkbox]').forEach(el=>el.checked=data.sharing[el.name]===true);
}
function go(tab){document.querySelectorAll('.tab').forEach(b=>b.classList.toggle('active',b.dataset.tab===tab));document.querySelectorAll('.panel').forEach(p=>p.classList.toggle('active',p.id==='panel-'+tab));}
document.querySelectorAll('.tab').forEach(b=>b.addEventListener('click',()=>go(b.dataset.tab)));document.querySelectorAll('[data-goto]').forEach(b=>b.addEventListener('click',()=>go(b.dataset.goto)));
const pf=document.getElementById('personalForm'),ef=document.getElementById('emergencyForm'),xf=document.getElementById('experienceForm'),hf=document.getElementById('healthForm'),inf=document.getElementById('insuranceForm');fill(pf,data.personal);fill(ef,data.emergency);fill(xf,data.experience);fill(hf,data.health);fill(inf,data.insurance);if(pf.elements.language)pf.elements.language.value=data.preferences.language||data.personal.language||'en';
 document.querySelectorAll('#healthForm input[name=allergies]').forEach(el=>el.checked=data.health.allergies.includes(el.value));
 document.querySelectorAll('#healthForm input[name=hasAllergies]').forEach(el=>el.checked=el.value===(data.health.hasAllergies||'no'));
 document.getElementById('allergyDetails').classList.toggle('hidden',data.health.hasAllergies!=='yes');
 const langSelect=document.getElementById('uiLanguage');if(langSelect){langSelect.value=data.preferences.language||data.personal.language||'en';langSelect.addEventListener('change',()=>{data.preferences.language=langSelect.value;if(pf.elements.language)pf.elements.language.value=langSelect.value;data.personal.language=langSelect.value;persist();document.documentElement.lang=langSelect.value;toast('Language preference saved. Translations are being added.');});}
const profilePhotoInput=document.getElementById('profilePhotoInput');if(profilePhotoInput)profilePhotoInput.addEventListener('change',async()=>{const file=profilePhotoInput.files?.[0];if(!file)return;try{const old=data.personal.photoMediaId;const id=await PWC_MEDIA.put(file);data.personal.photoMediaId=id;persist();renderAvatar();if(old)PWC_MEDIA.remove(old).catch(()=>{});toast('Profile photo saved on this device')}catch(err){toast(err.message||'Could not save this photo')}});
pf.addEventListener('submit',e=>{e.preventDefault();data.personal={...data.personal,...formObj(pf)};if(data.personal.language)data.preferences.language=data.personal.language;save();document.getElementById('personalStatus').textContent='Saved';if(langSelect)langSelect.value=data.preferences.language||'en';});
 document.querySelectorAll('#healthForm input[name=hasAllergies]').forEach(el=>el.addEventListener('change',()=>document.getElementById('allergyDetails').classList.toggle('hidden',el.value!=='yes')));
 hf.addEventListener('submit',e=>{e.preventDefault();const v=formObj(hf);data.health={hasAllergies:v.hasAllergies||'no',allergies:[...hf.querySelectorAll('input[name=allergies]:checked')].map(x=>x.value),allergyNotes:v.allergyNotes||'',diveRestrictions:v.diveRestrictions||''};if(data.health.hasAllergies==='no'){data.health.allergies=[];data.health.allergyNotes=''}save();document.getElementById('healthStatus').textContent='Saved';});
 inf.addEventListener('submit',e=>{e.preventDefault();data.insurance=formObj(inf);save();document.getElementById('insuranceStatus').textContent='Saved';});
 const voiceBtn=document.getElementById('voiceAllergy');if(voiceBtn){voiceBtn.addEventListener('click',()=>{const SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR){document.getElementById('voiceStatus').textContent='Voice input is not supported in this browser. You can type instead.';return;}const rec=new SR();rec.lang=(data.preferences.language||'en')==='zh'?'zh-CN':(data.preferences.language||'en');rec.interimResults=false;rec.onstart=()=>document.getElementById('voiceStatus').textContent='Listening…';rec.onerror=()=>document.getElementById('voiceStatus').textContent='Voice input unavailable. Please type instead.';rec.onresult=e=>{const box=document.getElementById('allergyNotes');box.value=(box.value?box.value+' ':'')+e.results[0][0].transcript;document.getElementById('voiceStatus').textContent='Voice note added. Check it before saving.'};rec.onend=()=>{};try{rec.start()}catch(err){document.getElementById('voiceStatus').textContent='Could not start voice input. Please type instead.'}});}ef.addEventListener('submit',e=>{e.preventDefault();data.emergency=formObj(ef);save();document.getElementById('emergencyStatus').textContent='Saved';});xf.addEventListener('submit',e=>{e.preventDefault();data.experience=formObj(xf);save();document.getElementById('experienceStatus').textContent='Saved';});
const ce=document.getElementById('certEditor'),cf=document.getElementById('certForm');let certUploadTasks=[];function certOpen(c){cf.reset();certUploadTasks=[];fill(cf,c||{});if(c&&c.agency&&cf.elements.agency&&cf.elements.agency.value!==c.agency){cf.elements.agency.value='Other';if(cf.elements.agencyOther&&!String(c.agencyOther||'').trim())cf.elements.agencyOther.value=c.agency}agencyOtherToggle(false);document.getElementById('certEditorTitle').textContent=c?'Edit certification':'Add certification';renderCertPreviews();ce.classList.remove('hidden');ce.scrollIntoView({behavior:'smooth',block:'start'})}function certClose(){ce.classList.add('hidden');cf.reset();certUploadTasks=[];document.getElementById('certOcrPanel').classList.add('hidden');document.getElementById('certOcrText').value='';document.getElementById('certOcrStatus').textContent='';renderCertPreviews()}
let ocrQueue=Promise.resolve();
function fillOcrSuggestion(field,value){if(value&&cf.elements[field]&&!String(cf.elements[field].value||'').trim())cf.elements[field].value=value}
function parseCardText(text){
 const lines=text.split(/\r?\n/).map(x=>x.trim()).filter(Boolean),upper=text.toUpperCase(),out={};
 const agency=['PADI','SSI','SDI','TDI','NAUI','CMAS','BSAC','RAID','NDL','PFI'].find(a=>new RegExp('\\b'+a+'\\b','i').test(upper));if(agency)out.agency=agency;else{const full=[['PADI',/PROFESSIONAL ASSOCIATION OF DIVING/],['SSI',/SCUBA SCHOOLS INTERNATIONAL/],['NAUI',/NATIONAL ASSOCIATION OF UNDERWATER/],['SDI',/SCUBA DIVING INTERNATIONAL/],['TDI',/TECHNICAL DIVING INTERNATIONAL/],['BSAC',/BRITISH SUB-?AQUA/],['RAID',/REBREATHER ASSOCIATION/]].find(([,r])=>r.test(upper));if(full)out.agency=full[0]}
 const qual=lines.find(x=>/(open water|advanced|rescue|divemaster|instructor|nitrox|freediv|master scuba|scuba diver|specialty|speciality|deep diver|wreck diver|enriched air|first aid|emergency first response)/i.test(x));
 if(qual)out.qualification=qual.replace(/^(PADI|SSI|SDI|NAUI|CMAS|BSAC|RAID)\s+/i,'').trim();
 const cardName=lines.find(x=>/^(?:diver\s+|student\s+|cardholder\s+)?name\s*[:#-]/i.test(x));if(cardName)out.cardholderName=cardName.replace(/^(?:diver\s+|student\s+|cardholder\s+)?name\s*[:#-]\s*/i,'').trim();
 const no=text.match(/\b(?:cert(?:ification)?(?:\s*(?:no\.?|number))?|card\s*(?:no\.?|number)|member\s*(?:no\.?|number)|id)\s*[:#-]?\s*([A-Z0-9][A-Z0-9-]{4,})/i);if(no)out.number=no[1];
 const centre=lines.find(x=>/(dive|training)\s*(centre|center)\s*[:#-]/i.test(x));if(centre)out.centre=centre.replace(/^.*?(?:centre|center)\s*[:#-]\s*/i,'').trim();
 const instructor=lines.find(x=>/instructor\s*[:#-]/i.test(x));if(instructor)out.instructor=instructor.replace(/^.*?instructor\s*[:#-]\s*/i,'').trim();
 const instructorNo=text.match(/instructor\s*(?:no\.?|number|#)\s*[:#-]?\s*([A-Z0-9-]{4,})/i);if(instructorNo)out.instructorNumber=instructorNo[1];
 const centreNo=text.match(/(?:centre|center)\s*(?:no\.?|number|#)\s*[:#-]?\s*([A-Z0-9-]{3,})/i);if(centreNo)out.centreNumber=centreNo[1];
 let date=text.match(/\b((?:19|20)\d{2})[-/.](\d{1,2})[-/.](\d{1,2})\b/);if(date)out.issueDate=date[1]+'-'+String(date[2]).padStart(2,'0')+'-'+String(date[3]).padStart(2,'0');
 else{date=text.match(/\b(\d{1,2})[-/.](\d{1,2})[-/.]((?:19|20)\d{2})\b/);if(date){let a=+date[1],b=+date[2];const mdy=window.PWC_DATE&&PWC_DATE.order()==='mdy';let d=mdy?b:a,m=mdy?a:b;if(m>12&&d<=12){const t=d;d=m;m=t}if(m>=1&&m<=12&&d>=1&&d<=31)out.issueDate=date[3]+'-'+String(m).padStart(2,'0')+'-'+String(d).padStart(2,'0')}else{const M={JAN:1,FEB:2,MAR:3,APR:4,MAY:5,JUN:6,JUL:7,AUG:8,SEP:9,OCT:10,NOV:11,DEC:12};const n=upper.match(/\b(\d{1,2})\s*(JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)[A-Z]*\.?,?\s*((?:19|20)\d{2})\b/)||null;const n2=n?null:upper.match(/\b(JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)[A-Z]*\.?\s*(\d{1,2}),?\s*((?:19|20)\d{2})\b/);if(n)out.issueDate=n[3]+'-'+String(M[n[2]]).padStart(2,'0')+'-'+n[1].padStart(2,'0');else if(n2)out.issueDate=n2[3]+'-'+String(M[n2[1]]).padStart(2,'0')+'-'+n2[2].padStart(2,'0')}}
 return out;
}
async function runCertOCR(){
 const panel=document.getElementById('certOcrPanel'),status=document.getElementById('certOcrStatus'),raw=document.getElementById('certOcrText');const ids=[cf.elements.frontMediaId.value,cf.elements.backMediaId.value].filter(Boolean);if(!ids.length)return;
 panel.classList.remove('hidden');status.textContent='Reading card image(s)… this can take a little while the first time.';
 try{const chunks=[];for(let i=0;i<ids.length;i++){const url=await PWC_MEDIA.url(ids[i]);if(url){const result=await PWC_OCR.recognize(url);if(result.text)chunks.push(result.text)}}const text=chunks.join('\n\n--- BACK OF CARD ---\n\n');raw.value=text;
 if(!text.trim()){status.textContent='No readable text was found. Try a sharper, well-lit photo with the card filling the frame.';return}
 const found=parseCardText(text);Object.entries(found).forEach(([k,v])=>fillOcrSuggestion(k,v));status.textContent='Suggestions added to empty fields. Please check and correct every field before saving; OCR is not verification.';
 }catch(err){status.textContent=err.message||'OCR could not read this image. You can still save the card and enter details manually.'}
}
function scheduleCertOCR(){ocrQueue=ocrQueue.then(runCertOCR).catch(()=>{});}
function attachCertPhoto(inputId,field){const input=document.getElementById(inputId);if(!input)return;input.addEventListener('change',()=>{const file=input.files?.[0];if(!file)return;const task=PWC_MEDIA.put(file).then(id=>{cf.elements[field].value=id;renderCertPreviews();toast('Card image attached');scheduleCertOCR()}).catch(err=>{toast(err.message||'Could not save card image');throw err});certUploadTasks.push(task)})}
attachCertPhoto('certFrontInput','frontMediaId');attachCertPhoto('certBackInput','backMediaId');
(function(){const inp=document.getElementById('scanCardsInput'),st=document.getElementById('scanCardsStatus');if(!inp)return;
inp.addEventListener('change',async()=>{const files=[...(inp.files||[])];inp.value='';if(!files.length)return;st.classList.remove('hidden');let done=0,read=0;
for(const file of files){st.textContent='Reading card '+(done+1)+' of '+files.length+'… (the first one takes longer)';
 try{const id=await PWC_MEDIA.put(file);let found={},text='';try{const url=await PWC_MEDIA.url(id);const r=await PWC_OCR.recognize(url);text=r.text||'';found=parseCardText(text)}catch(e){}
 if(Object.keys(found).length)read++;
 const c=Object.assign({agency:'',qualification:'',cardholderName:'',number:'',issueDate:'',centre:'',centreNumber:'',instructor:'',instructorNumber:'',evidence:'Card photo saved in this app',notes:''},found,{id:crypto.randomUUID?crypto.randomUUID():String(Date.now()+Math.random()),status:'pending',backMediaId:id,frontMediaId:'',ocrText:text.slice(0,2000)});
 data.certifications.push(c);save()}catch(err){toast(err.message||'Could not add one of the photos')}
 done++}
st.textContent=done+' card'+(done===1?'':'s')+' added'+(read<done?' ('+(done-read)+' could not be read, tap Edit to check them)':'')+'. Tap Edit on any card to check the details or add the other side.';});})();

document.getElementById('addCert').onclick=()=>certOpen();if(cf.elements.agency)cf.elements.agency.addEventListener('change',()=>agencyOtherToggle(true));document.getElementById('closeCert').onclick=certClose;document.getElementById('cancelCert').onclick=certClose;cf.addEventListener('submit',async e=>{e.preventDefault();try{await Promise.all(certUploadTasks);await ocrQueue}catch(err){return}const c=formObj(cf);if(c.agency==='Other'){c.agencyOther=String(c.agencyOther||'').trim();if(!c.agencyOther)delete c.agencyOther}else delete c.agencyOther;if(!c.qualification&&!c.agency&&!c.frontMediaId&&!c.backMediaId){toast('Add a card photo or type the qualification name');return}if(!['self','pending'].includes(c.status))c.status='self';if((c.frontMediaId||c.backMediaId)&&c.status==='self')c.status='pending';if(c.id){const i=data.certifications.findIndex(x=>x.id===c.id);if(i>=0)data.certifications[i]=c}else{c.id=crypto.randomUUID?crypto.randomUUID():String(Date.now());data.certifications.push(c)}save();certClose()});
document.getElementById('certList').addEventListener('click',e=>{const edit=e.target.closest('[data-edit-cert]'),del=e.target.closest('[data-delete-cert]');if(edit){const c=data.certifications.find(x=>x.id===edit.dataset.editCert);if(c)certOpen(c)}if(del&&confirm('Delete this certification record?')){const old=data.certifications.find(x=>x.id===del.dataset.deleteCert);data.certifications=data.certifications.filter(x=>x.id!==del.dataset.deleteCert);save();if(old){[old.frontMediaId,old.backMediaId].filter(Boolean).forEach(id=>PWC_MEDIA.remove(id).catch(()=>{}))}}});
document.querySelectorAll('[data-doc]').forEach(el=>el.addEventListener('change',()=>{data.documents[el.dataset.doc]=el.checked;persist()}));document.querySelectorAll('#panel-sharing input[type=checkbox]').forEach(el=>el.addEventListener('change',()=>{data.sharing[el.name]=el.checked;persist()}));
function exportData(){data.meta.updatedAt=new Date().toISOString();const blob=new Blob([JSON.stringify({app:'Pinkwhale Club Diver Profile',version:2,schemaVersion:2,exportedAt:new Date().toISOString(),data},null,2)],{type:'application/json'});const name='pinkwhale-diver-profile-'+new Date().toISOString().slice(0,10)+'.json';
 const dl=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.rel='noopener';document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},4000);toast('Backup downloaded')};
 try{const file=new File([blob],name,{type:'application/json'});if(navigator.canShare&&navigator.canShare({files:[file]})&&matchMedia('(pointer:coarse)').matches){navigator.share({files:[file],title:'My diver profile backup'}).then(()=>toast('Backup saved')).catch(e=>{if(!e||e.name!=='AbortError')dl()});return}}catch(e){}
 dl()}
document.getElementById('exportData').onclick=exportData;document.getElementById('exportTop').onclick=exportData;document.getElementById('importData').addEventListener('change',async e=>{const f=e.target.files[0];if(!f)return;try{const obj=JSON.parse(await f.text());const incoming=obj.data||obj;if(!incoming||typeof incoming!=='object'||Array.isArray(incoming)||!incoming.personal||typeof incoming.personal!=='object')throw Error('Invalid backup');if(!confirm('Import this backup and REPLACE the profile currently saved in this browser? Export your current backup first if you need both.'))return;const next=normalize(incoming);next.meta.updatedAt=new Date().toISOString();try{localStorage.setItem(KEY,JSON.stringify(next))}catch(storageError){throw Error('Storage unavailable')}data=next;fill(pf,data.personal);fill(ef,data.emergency);fill(xf,data.experience);fill(hf,data.health);fill(inf,data.insurance);document.querySelectorAll('#healthForm input[name=allergies]').forEach(el=>el.checked=data.health.allergies.includes(el.value));document.querySelectorAll('#healthForm input[name=hasAllergies]').forEach(el=>el.checked=el.value===(data.health.hasAllergies||'no'));document.getElementById('allergyDetails').classList.toggle('hidden',data.health.hasAllergies!=='yes');if(langSelect)langSelect.value=data.preferences.language||'en';if(pf.elements.language)pf.elements.language.value=data.preferences.language||'en';document.documentElement.lang=data.preferences.language||'en';render();toast('Backup imported. Review certification statuses.')}catch(err){alert('Could not import this file. Please select a Pinkwhale diver profile JSON backup.')}e.target.value=''});
document.getElementById('resetData').onclick=()=>{if(confirm('This permanently clears the diver profile and its locally stored profile/certification images in this browser. Download a backup first if you need one. Continue?')){const mediaIds=[data.personal.photoMediaId,...data.certifications.flatMap(c=>[c.frontMediaId,c.backMediaId])].filter(Boolean);mediaIds.forEach(id=>PWC_MEDIA.remove(id).catch(()=>{}));data=blank();localStorage.removeItem(KEY);[pf,ef,xf,hf,inf].forEach(f=>f.reset());document.getElementById('allergyDetails').classList.add('hidden');if(langSelect)langSelect.value='en';render();toast('Local profile reset')}};
/* V53.5: full dive kit list (own / rent, size, colour, brand) */
const KIT=[
 ['Basics',[['Mask','🥽','e.g. low volume, prescription -2.5'],['Snorkel','🫧',''],['Fins','🐟','e.g. L, 42–43 EU']]],
 ['Exposure protection',[['Wetsuit','🤿','e.g. M, 5 mm full suit'],['Drysuit','🧥','e.g. ML'],['Rash guard / skin','👕','e.g. M'],['Hood','🧢','e.g. M, 3 mm'],['Gloves','🧤','e.g. L, 3 mm'],['Boots','🥾','e.g. 42 EU, 5 mm']]],
 ['Scuba gear',[['BCD / Wing','🦺','e.g. M, jacket or wing'],['Regulator','💨','e.g. DIN or yoke (INT)'],['Octopus / alternate air','🐙',''],['Dive computer','⌚','e.g. wrist or console'],['Pressure gauge (SPG)','⏱️',''],['Weight system','⚖️','e.g. 6 kg, belt or integrated'],['Cylinder preference','🛢️','e.g. 12 L aluminium, DIN']]],
 ['Extras',[['Torch','🔦',''],['SMB / reel','🎈',''],['Cutting tool','✂️',''],['Compass','🧭',''],['Camera','📷','e.g. GoPro in housing']]]
];
const KIT_TYPES=new Set(KIT.flatMap(g=>g[1].map(x=>x[0])));
const kitEl=document.getElementById('gearList');const kitOpen=new Set();
function kitOn(g){return !!(g&&g.ownership)}
function kitSummary(g){return [g.size,g.colour,g.brand].filter(Boolean).map(esc).join(' · ')||(kitOn(g)?'Add size and colour':'')}
function kitRow(type,icon,hint,g){
 const key=g?g.id:'new:'+type,on=kitOn(g),own=g&&g.ownership,open=on&&kitOpen.has(key),rent=own==='Usually rent';
 const seg=[['Own equipment','I own it'],['Usually rent','I rent'],['','No']].map(([v,l])=>`<button type="button" data-own="${v}" aria-pressed="${(own||'')===v||(v==='Own equipment'&&own==='Either')}">${l}</button>`).join('');
 const fields=open?`<div class="kit-fields"><label>Size<input name="size" value="${esc(g.size||'')}" placeholder="${esc(hint||'e.g. M')}"></label>${rent?'':`<label>Colour<input name="colour" value="${esc(g.colour||'')}" placeholder="e.g. black and pink"></label><label>Brand / model<input name="brand" value="${esc(g.brand||'')}" placeholder="e.g. Scubapro, Mares"></label>`}<label class="wide">Notes<input name="notes" value="${esc(g.notes||'')}" placeholder="Fit, condition, anything a centre should know"></label>${KIT_TYPES.has(type)?'':'<button type="button" class="mini-btn kit-remove" data-remove>Remove this item</button>'}<button type="button" class="secondary kit-done" data-toggle>Done</button></div>`:'';
 return `<article class="kit-item${on?' is-on':''}${open?' is-open':''}" data-key="${esc(key)}" data-type="${esc(type)}"><div class="kit-row"><button type="button" class="kit-name" data-toggle ${on?'':'disabled'} aria-expanded="${open}"><span class="kit-ico" aria-hidden="true">${icon}</span><span><b>${esc(type)}</b><small>${on?kitSummary(g):'Not in my kit'}</small></span></button><div class="kit-seg" role="group" aria-label="${esc(type)}">${seg}</div></div>${fields}</article>`;
}
function renderKit(){
 if(!kitEl)return;const used=new Set();let html='';
 KIT.forEach(([group,items])=>{html+=`<h3 class="kit-group">${group}</h3>`;items.forEach(([type,icon,hint])=>{
  const list=data.equipment.filter(g=>g.type===type);if(!list.length)html+=kitRow(type,icon,hint,null);list.forEach(g=>{used.add(g.id);html+=kitRow(type,icon,hint,g)})})});
 const rest=data.equipment.filter(g=>!used.has(g.id));
 if(rest.length){html+='<h3 class="kit-group">My other items</h3>';rest.forEach(g=>html+=kitRow(g.type||'Other','🎒','',g))}
 kitEl.innerHTML=html;kitCount();
}
function kitCount(){const n=data.equipment.filter(kitOn).length;const el=document.getElementById('kitCount');if(el)el.textContent=n+(n===1?' item':' items');document.getElementById('statGear').textContent=n}
const kitNewId=()=>crypto.randomUUID?crypto.randomUUID():String(Date.now())+Math.random().toString(36).slice(2,6);
if(kitEl){
 kitEl.addEventListener('click',e=>{
  const art=e.target.closest('.kit-item');if(!art)return;const key=art.dataset.key,type=art.dataset.type;
  let g=data.equipment.find(x=>x.id===key);
  const b=e.target.closest('[data-own]');
  if(b){const v=b.dataset.own;
   if(!g&&v){g={id:kitNewId(),type,ownership:v,size:'',colour:'',brand:'',notes:''};data.equipment.push(g);kitOpen.add(g.id)}
   else if(g){g.ownership=v;if(v)kitOpen.add(g.id);else kitOpen.delete(g.id)}
   if(g){if(!v&&!g.size&&!g.colour&&!g.brand&&!g.notes&&KIT_TYPES.has(type))data.equipment=data.equipment.filter(x=>x!==g);save()}
   renderKit();const again=kitEl.querySelector(`[data-key="${CSS.escape(g&&data.equipment.includes(g)?g.id:'new:'+type)}"] input`);if(again&&v)again.focus();return}
  if(e.target.closest('[data-remove]')&&g){data.equipment=data.equipment.filter(x=>x!==g);save();renderKit();return}
  if(e.target.closest('[data-toggle]')&&g){kitOpen.has(g.id)?kitOpen.delete(g.id):kitOpen.add(g.id);renderKit();const t=kitEl.querySelector(`[data-key="${CSS.escape(g.id)}"] .kit-name`);if(t)t.focus()}
 });
 kitEl.addEventListener('change',e=>{const inp=e.target.closest('.kit-fields input');if(!inp)return;const g=data.equipment.find(x=>x.id===inp.closest('.kit-item').dataset.key);if(!g)return;g[inp.name]=inp.value.trim();save();const s=inp.closest('.kit-item').querySelector('.kit-name small');if(s)s.innerHTML=kitSummary(g)});
 const addF=document.getElementById('kitAddForm');addF.addEventListener('submit',e=>{e.preventDefault();const t=addF.elements.type.value.trim();if(!t)return;const g={id:kitNewId(),type:t,ownership:'Own equipment',size:'',colour:'',brand:'',notes:''};data.equipment.push(g);kitOpen.add(g.id);addF.reset();save();renderKit();const i=kitEl.querySelector(`[data-key="${CSS.escape(g.id)}"] input`);if(i)i.focus()});
 renderKit();
}

/* V53.5: dive experience import (Pinkwhale logbook, another app's export, or typed in) */
const expStatus=document.getElementById('expImportStatus');
function expSay(msg){expStatus.textContent=msg;expStatus.classList.remove('hidden')}
function setLbHint(ok,stats){const h=document.getElementById('expLogbookHint');if(!h)return;h.textContent=ok?stats.totalDives+' dives found on this phone. Tap to copy them in.':'No Pinkwhale logbook found on this phone and browser yet.';document.getElementById('expFromLogbook').classList.toggle('is-off',!ok)}
function applyExperience(sum,source){
 const r1=n=>String(Math.round(n*10)/10);
 if(sum.totalDives!=null)xf.elements.totalDives.value=sum.totalDives;
 if(sum.minutes)xf.elements.totalHours.value=r1(sum.minutes/60);
 if(sum.firstDate)xf.elements.firstDive.value=sum.firstDate;
 if(sum.lastDate)xf.elements.lastDive.value=sum.lastDate;
 if(sum.deepestM)xf.elements.deepestDive.value=r1(sum.deepestM);
 data.experience={...data.experience,...formObj(xf),source,importedAt:new Date().toISOString()};save();
 document.getElementById('experienceStatus').textContent='Saved';
}
document.getElementById('expFromLogbook').addEventListener('click',()=>{
 if(!liveLogbookStats){expSay('No Pinkwhale logbook was found on this phone and browser. Open the logbook on this phone first, or use "From another app" or "Type it in".');return}
 applyExperience(liveLogbookStats,'Pinkwhale logbook');
 expSay('Copied '+liveLogbookStats.totalDives+' dives from your logbook into this summary and saved it. Your logbook itself was not changed.');
});
document.getElementById('expManual').addEventListener('click',()=>{xf.elements.totalDives.focus();xf.scrollIntoView({behavior:'smooth',block:'start'})});
function expDate(v){v=String(v||'').trim();let m=/^(\d{4})-(\d{2})-(\d{2})/.exec(v);if(m)return m[1]+'-'+m[2]+'-'+m[3];m=/^(\d{4})[\/.](\d{1,2})[\/.](\d{1,2})/.exec(v);if(m)return m[1]+'-'+m[2].padStart(2,'0')+'-'+m[3].padStart(2,'0');m=/^(\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{2,4})/.exec(v);if(m&&window.PWC_DATE){const iso=PWC_DATE.parse(m[1].replace(/[.\-]/g,'/'));if(iso)return iso}const t=Date.parse(v);return isNaN(t)?'':new Date(t).toISOString().slice(0,10)}
function expMinutes(v,isSeconds){v=String(v||'').trim().replace(/\s*(min|mins|minutes)$/i,'');if(!v)return 0;const p=v.split(':').map(Number);if(p.some(isNaN))return 0;if(p.length===3)return p[0]*60+p[1]+p[2]/60;if(p.length===2)return p[0]+p[1]/60;return isSeconds?p[0]/60:p[0]}
function csvRows(text){const first=text.split(/\r?\n/)[0]||'';const sep=[';','\t',','].sort((a,b)=>first.split(b).length-first.split(a).length)[0];const rows=[];let row=[],cell='',q=false;for(let i=0;i<text.length;i++){const c=text[i];if(q){if(c==='"'){if(text[i+1]==='"'){cell+='"';i++}else q=false}else cell+=c}else if(c==='"')q=true;else if(c===sep){row.push(cell);cell=''}else if(c==='\n'||c==='\r'){if(c==='\r'&&text[i+1]==='\n')i++;row.push(cell);rows.push(row);row=[];cell=''}else cell+=c}if(cell||row.length){row.push(cell);rows.push(row)}return rows.filter(r=>r.some(x=>String(x).trim()))}
function summarise(dives){const s={totalDives:dives.length,minutes:0,deepestM:0,firstDate:'',lastDate:''};dives.forEach(d=>{s.minutes+=d.min||0;if(d.depth>s.deepestM)s.deepestM=d.depth;if(d.date){if(!s.firstDate||d.date<s.firstDate)s.firstDate=d.date;if(d.date>s.lastDate)s.lastDate=d.date}});return s}
function parseDiveFile(text,name){
 const t=text.trim();
 if(t.startsWith('{')||t.startsWith('[')){const o=JSON.parse(t);const rec=o.dives?o:(o.data&&o.data.dives?o.data:null);if(!rec||!Array.isArray(rec.dives))throw Error('json');const prior=Number((rec.settings||{}).priorDives)||0;const s=summarise(rec.dives.map(d=>({date:expDate(d.date),depth:(Number.parseFloat(d.maxd)||0)*(((d.u||{}).depth||((rec.settings||{}).units||{}).depth)==='ft'?0.3048:1),min:Number.parseFloat(d.btime)||0})));s.totalDives+=prior;s.minutes+=(Number((rec.settings||{}).priorHours)||0)*60;return s}
 if(t.startsWith('<')){const doc=new DOMParser().parseFromString(t,'application/xml');const dives=[...doc.getElementsByTagName('dive')];if(!dives.length)throw Error('xml');const val=(el,tags)=>{for(const tg of tags){const x=el.getElementsByTagName(tg)[0];if(x)return x.textContent||x.getAttribute('value')||''}return ''};return summarise(dives.map(d=>{const dur=d.getAttribute('duration')||val(d,['diveduration','duration']);const isUddf=!!val(d,['diveduration'])||/uddf/i.test(name);return{date:expDate(d.getAttribute('date')||val(d,['datetime','date'])),depth:Number.parseFloat(d.getAttribute('maxdepth')||val(d,['greatestdepth','maxdepth','depth']))||0,min:expMinutes(dur,isUddf)}}))}
 const rows=csvRows(text);if(rows.length<2)throw Error('csv');const head=rows[0].map(h=>String(h).toLowerCase().trim());
 const col=(...res)=>{for(const re of res){const i=head.findIndex(h=>re.test(h));if(i>=0)return i}return -1};const ci=col(/^date|date/),di=col(/max.*depth|depth.*max/,/depth/),ti=col(/duration/,/bottom ?time|dive ?time|run ?time/,/length/);
 if(ci<0&&di<0&&ti<0)throw Error('csv');const ft=di>=0&&/\bft\b|feet|\[ft\]|\(ft\)/.test(head[di]),secs=ti>=0&&/\bs\b|sec|\[s\]|\(s\)/.test(head[ti]);
 return summarise(rows.slice(1).map(r=>({date:ci>=0?expDate(r[ci]):'',depth:di>=0?(Number.parseFloat(String(r[di]).replace(',','.'))||0)*(ft?0.3048:1):0,min:ti>=0?expMinutes(r[ti],secs):0})));
}
document.getElementById('expFile').addEventListener('change',async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;
 try{const s=parseDiveFile(await f.text(),f.name);if(!s.totalDives)throw Error('empty');applyExperience(s,'File: '+f.name);expSay('Found '+s.totalDives+' dives in '+f.name+'. The summary below is filled in and saved. Please check it.')}
 catch(err){expSay('Could not read dives from '+f.name+'. Export a CSV or UDDF file from your dive app and try again, or type your numbers in below.')}});
if(window.PWC_EXP_TEST)window.PWC_EXP_TEST.parse=parseDiveFile;

render();
readExistingLogbook();
})();
document.addEventListener('pwc-date-format',()=>{try{render()}catch(e){}});

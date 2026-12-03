(()=>{'use strict';
const css=`
.pwc-appnav{width:min(900px,calc(100% - 24px));margin:12px auto 16px;display:grid;grid-template-columns:1fr 1fr 1.35fr;gap:8px;position:relative;z-index:5}
.pwc-appnav a{min-width:0;min-height:54px;display:flex;align-items:center;justify-content:center;gap:8px;padding:8px 10px;border:1px solid #dce5eb;border-radius:13px;background:#fff;color:#183348;text-decoration:none;font:600 13px/1.2 system-ui,-apple-system,Segoe UI,sans-serif;box-shadow:0 3px 12px #102d4310}
.pwc-appnav a[aria-current=page]{border-color:#ef4c9b;background:#fff5fa}
.pwc-appnav .pwc-nav-icon{font-size:20px;flex:none}
.pwc-appnav .pwc-nav-profile{justify-content:flex-start}
.pwc-appnav .pwc-nav-avatar{width:36px;height:36px;border-radius:50%;background:#102d43;color:#fff;display:grid;place-items:center;overflow:hidden;flex:none;font-size:14px}
.pwc-appnav .pwc-nav-avatar img{width:100%;height:100%;object-fit:cover}
.pwc-appnav .pwc-nav-copy{min-width:0;display:block}
.pwc-appnav .pwc-nav-copy b{display:block;white-space:nowrap}
.pwc-appnav .pwc-nav-copy small{display:block;color:#718391;font-size:10px;font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
@media(max-width:420px){.pwc-appnav{gap:5px}.pwc-appnav a{padding:7px 5px;font-size:11px;gap:5px}.pwc-appnav .pwc-nav-profile{justify-content:center}.pwc-appnav .pwc-nav-copy small{display:none}.pwc-appnav .pwc-nav-avatar{width:32px;height:32px}}
`;
const style=document.createElement('style');style.textContent=css;document.head.appendChild(style);
const nav=document.createElement('nav');nav.className='pwc-appnav';nav.setAttribute('aria-label','Diver app navigation');
const links=[['/logbook/','📓','Logbook'],['/divemap/','🌍','Dive map']];
links.forEach(([href,icon,label])=>{const a=document.createElement('a');a.href=href;a.innerHTML='<span class="pwc-nav-icon" aria-hidden="true">'+icon+'</span><span>'+label+'</span>';if(location.pathname.startsWith(href))a.setAttribute('aria-current','page');nav.appendChild(a)});
const profile=document.createElement('a');profile.href='/diver/';profile.className='pwc-nav-profile';
const avatar=document.createElement('span');avatar.className='pwc-nav-avatar';avatar.textContent='🤿';
const copy=document.createElement('span');copy.className='pwc-nav-copy';const title=document.createElement('b');title.textContent='My profile';const sub=document.createElement('small');sub.textContent='Personal data & settings';copy.append(title,sub);profile.append(avatar,copy);if(location.pathname.startsWith('/diver/'))profile.setAttribute('aria-current','page');nav.appendChild(profile);
try{const p=JSON.parse(localStorage.getItem('pwc_diver_profile_v1')||'null');const person=p?.personal||{};const name=[person.preferredName||person.firstName,person.lastName].filter(Boolean).join(' ');if(name)sub.textContent=name+' · Settings';const initials=(name||'').split(/\\s+/).filter(Boolean).slice(0,2).map(x=>x[0]).join('').toUpperCase();if(initials)avatar.textContent=initials;if(person.photoUrl){const img=document.createElement('img');img.src=person.photoUrl;img.alt='';avatar.replaceChildren(img)}if(person.photoMediaId&&window.PWC_MEDIA){window.PWC_MEDIA.url(person.photoMediaId).then(url=>{if(url){const img=document.createElement('img');img.src=url;img.alt='';avatar.replaceChildren(img)}}).catch(()=>{})}}catch(e){}
const anchor=document.querySelector('.hero')||document.querySelector('.topbar')||document.querySelector('main');if(anchor&&anchor.parentNode){if(anchor.matches('main'))anchor.parentNode.insertBefore(nav,anchor);else anchor.insertAdjacentElement('afterend',nav)}
})();
(function(){document.querySelectorAll('.slideshow').forEach(function(box){
var s=box.querySelectorAll('.slide'),d=box.querySelector('.dots'),i=0,t;
if(s.length<2)return;
s.forEach(function(_,k){var e=document.createElement('i');e.onclick=function(){go(k);play()};d.appendChild(e)});
function go(n){s[i].classList.remove('on');d.children[i].classList.remove('on');i=(n+s.length)%s.length;s[i].classList.add('on');d.children[i].classList.add('on')}
function play(){if(window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;clearInterval(t);t=setInterval(function(){go(i+1)},5000)}
box.querySelector('.prev').onclick=function(){go(i-1);play()};
box.querySelector('.next').onclick=function(){go(i+1);play()};
box.onmouseenter=function(){clearInterval(t)};box.onmouseleave=play;
d.children[0].classList.add('on');play();
})})();

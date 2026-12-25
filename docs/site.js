// Mobile menu and enlarged pictures. Without this script the links still open the pictures.
(function(){
  var root=document.documentElement; root.classList.add('js');
  var top=document.querySelector('.top'), menu=top.querySelector('.menu');
  function set(o){top.classList.toggle('open',o);menu.setAttribute('aria-expanded',o)}
  menu.addEventListener('click',function(){set(!top.classList.contains('open'))});
  top.querySelector('ul').addEventListener('click',function(e){if(e.target.closest('a'))set(false)});
  top.addEventListener('keydown',function(e){if(e.key==='Escape'&&top.classList.contains('open')){set(false);menu.focus()}});

  var links=[].slice.call(document.querySelectorAll('a.z')), box=document.getElementById('box');
  if(!links.length||!box.showModal)return;
  var img=box.querySelector('img'), cap=box.querySelector('p'), at=0;
  function show(i){
    at=(i+links.length)%links.length;
    var a=links[at], t=a.querySelector('img');
    img.removeAttribute('src'); img.alt=t.alt; img.src=a.href;
    cap.textContent=t.alt+' ('+(at+1)+' of '+links.length+')';
  }
  links.forEach(function(a,i){a.addEventListener('click',function(e){
    if(e.ctrlKey||e.metaKey||e.shiftKey)return;
    e.preventDefault(); show(i); box.showModal(); root.style.overflow='hidden';
  })});
  box.querySelector('.prev').onclick=function(){show(at-1)};
  box.querySelector('.next').onclick=function(){show(at+1)};
  box.querySelector('.close').onclick=function(){box.close()};
  box.addEventListener('click',function(e){if(e.target===box||e.target.className==='pic')box.close()});
  box.addEventListener('keydown',function(e){
    if(e.key==='ArrowLeft'){e.preventDefault();show(at-1)}
    if(e.key==='ArrowRight'){e.preventDefault();show(at+1)}
  });
  box.addEventListener('close',function(){root.style.overflow='';links[at].focus()});
})();

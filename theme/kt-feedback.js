/* חיווי לחיצה משותף לאתר כל טוב.
   ktBusy(btn,'שולח…') → נועל, מוסיף ספינר ו-aria-busy, שומר רוחב; מחזיר done(restore,label).
   קישורים מסומנים (data-kt-open או ברשימה למטה): בלחיצה רגילה מוצג מיד "פותח…" והקישור עובד כרגיל. */
(function(){
  window.ktBusy=function(b,label){if(!b)return function(){};var orig=b.getAttribute('data-kt-orig');if(orig==null){orig=b.textContent;b.setAttribute('data-kt-orig',orig)}
    b.style.minWidth=b.offsetWidth?b.offsetWidth+'px':'';b.disabled=true;b.classList.add('is-busy');b.setAttribute('aria-busy','true');if(label)b.textContent=label;
    return function(restore,newLabel){b.classList.remove('is-busy');b.removeAttribute('aria-busy');b.style.minWidth='';if(restore){b.disabled=false;b.textContent=newLabel||orig;b.removeAttribute('data-kt-orig')}else if(newLabel)b.textContent=newLabel}};
  var SEL='a[data-kt-open],#brandEvent,#brandThu,a.event-link',tip=null,tmr=0;
  function clear(){if(tip){tip.remove();tip=null}clearTimeout(tmr);document.querySelectorAll('a.is-busy[data-kt-link]').forEach(function(a){a.classList.remove('is-busy');a.removeAttribute('aria-busy');a.removeAttribute('data-kt-link')})}
  document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest(SEL);if(!a||e.defaultPrevented||e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
    var t=a.getAttribute('target');if(t&&t!=='_self')return;var h=a.getAttribute('href')||'';if(!h||h.charAt(0)==='#'||/^(tel:|mailto:|whatsapp:|https?:\/\/(wa\.me|api\.whatsapp))/i.test(h))return;
    clear();var file=/\.(pdf|png|jpe?g)(\?|#|$)/i.test(h);a.classList.add('is-busy');a.setAttribute('aria-busy','true');a.setAttribute('data-kt-link','1');
    tip=document.createElement('div');tip.className='kt-open-tip';tip.setAttribute('role','status');tip.textContent=a.getAttribute('data-kt-open')||(file?'פותח קובץ…':'פותח תפריט…');document.body.appendChild(tip);
    tmr=setTimeout(clear,file?6000:12000)},false);
  window.addEventListener('pageshow',clear);
})();

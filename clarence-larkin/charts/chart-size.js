
(function(){
 const button=document.getElementById('chartSizeToggle');
 if(!button)return;
 const root=document.documentElement;
 function update(minimized){
   root.classList.toggle('larkin-reading-mode',minimized);
   button.setAttribute('aria-pressed',String(minimized));
   button.setAttribute('aria-label',minimized?'Maximize chart':'Minimize chart');button.innerHTML='<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" aria-hidden="true"><path d="'+(minimized?'M4 10V4H10M14 4H20V10M20 14V20H14M10 20H4V14':'M4 9H9V4M15 4V9H20M20 15H15V20M9 20V15H4')+'"/></svg>';
   button.title=minimized?'Restore the full chart and regular study layout':'Shrink the chart to enlarge the reading area';
 }
 ['pointerdown','pointerup','touchstart','touchend','dblclick'].forEach(type=>button.addEventListener(type,event=>event.stopPropagation()));
 button.addEventListener('click',function(){update(!root.classList.contains('larkin-reading-mode'));});
 update(false);
})();

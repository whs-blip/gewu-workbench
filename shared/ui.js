export const $=id=>document.getElementById(id);
export const all=sel=>Array.from(document.querySelectorAll(sel));
export const press=(el,v)=>el.setAttribute('aria-pressed',String(v));
export function element(tag,t,cls){const n=document.createElement(tag);if(t!=null)n.textContent=t;if(cls)n.className=cls;return n}
export function button(label,fn,title=label){const b=element('button',label);b.title=title;b.onclick=fn;return b}
const icons={
 cube:'M12 2 3 7v10l9 5 9-5V7L12 2 M3 7l9 5 9-5 M12 12v10',
 camera:'M3 6h12v12H3z M15 10l6-4v12l-6-4',
 split:'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18 M12 3v18 M12 8l4-4M12 13l7-7M12 18l9-9M15 20l6-6',
 book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
 play:'M6 4l14 8-14 8Z',pause:'M7 5v14M16 5v14',step:'M5 5l11 7-11 7Z M19 5v14',
 sound:'M3 9h4l5-5v16l-5-5H3Z M16 8q4 4 0 8M19 5q6 7 0 14',muted:'M3 9h4l5-5v16l-5-5H3Z M16 9l6 6m0-6-6 6',
 full:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 dock:'M3 4h18v16H3z M15 4v16',sun:'M12 7a5 5 0 1 1 0 10a5 5 0 1 1 0-10M12 1v2M12 21v2M1 12h2M21 12h2M4 4l2 2M18 18l2 2M4 20l2-2M18 6l2-2',
 fog:'M4 6h12M7 10h14M2 14h15M6 18h14',layers:'M12 3 2 8l10 5 10-5Z M2 12l10 5 10-5M2 16l10 5 10-5',
 focus:'M2 8V3h6M16 3h6v5M22 16v5h-6M8 21H2v-5M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8',
 hand:'M5 13V6a1.6 1.6 0 0 1 3.2 0v5-7a1.6 1.6 0 0 1 3.2 0v7-8a1.6 1.6 0 0 1 3.2 0v8-5a1.6 1.6 0 0 1 3.2 0v9q0 6-6 6-4 0-6-3l-4-6q-.7-2 1.6-1L5 13',
 move:'M12 2v20M2 12h20M9 5l3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3M19 9l3 3-3 3',rotate:'M4 10a8 8 0 1 0 3-5L4 8M4 3v6h6',
 scale:'M3 12v9h9v-9Z M12 12l9-9m-7 0h7v7',ring:'M5 12a7 7 0 0 1 14 0q0 4 2 6H3q2-2 2-6M12 2v2M10 21h4M2 5l2-2M20 3l2 2',
 undo:'M4 6v6h6M4 12q2-10 11-8a8 8 0 1 1-6 15',terminal:'M4 5l6 6-6 6M12 18h8',time:'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18 M12 6v6l4 3',
 chart:'M2 12h4l3-8 5 16 4-11 2 3h2',up:'M5 15l7-7 7 7',tree:'M3 3h6v5H3zM6 8v10h6M6 11h6M12 9h8v4h-8zM12 16h8v4h-8z',
 search:'M10 3a7 7 0 1 1 0 14a7 7 0 1 1 0-14M15 15l6 6',sliders:'M3 7h5m4 0h9M8 5h4v4H8zM3 17h11m4 0h3M14 15h4v4h-4z',
 link:'M10 8l3-3a5 5 0 0 1 7 7l-3 3M14 16l-3 3a5 5 0 0 1-7-7l3-3M8 16l8-8',
 import:'M12 15V3m-5 5 5-5 5 5M4 14v6h16v-6',export:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
 eye:'M2 12Q12-2 22 12 12 26 2 12 M12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6',off:'M3 3l18 18M3 9l-1 3q7 9 14 6M9 6q7-3 13 6l-2 3',
 photo:'M4 7h4l2-2h4l2 2h4v12H4Z M12 10a3.5 3.5 0 1 0 0 7a3.5 3.5 0 1 0 0-7',
 captions:'M3 5h18v14H3Z M7 11h4M7 15h6M13 11h4M15 15h2'
};
export function icon(el,k){
  el.querySelector('.icon')?.remove();
  el.insertAdjacentHTML('afterbegin','<svg aria-hidden="true" class="icon" viewBox="0 0 24 24"><path d="'+icons[k]+'"/></svg>');
  if(el.title&&!el.textContent.trim())el.setAttribute('aria-label',el.title)
}
export function save(name,v){
  const a=element('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(v,null,2)],{type:'application/json'}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
let notice;
export function toast(t){$('toast').textContent=t;$('toast').hidden=false;clearTimeout(notice);notice=setTimeout(()=>$('toast').hidden=true,3400)}

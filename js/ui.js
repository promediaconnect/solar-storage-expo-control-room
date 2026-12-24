// Small UI helpers shared by every screen.
window.ASSET = p => (window.__A && window.__A[p]) || p;
(function(){
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num = v => { const n = parseFloat(String(v ?? '').replace(/[^0-9.\-]/g,'')); return isNaN(n) ? 0 : n; };
const money = (v, cur='PKR') => (cur||'PKR') + ' ' + Math.round(num(v)).toLocaleString('en-US');
const today = () => { const d = new Date(); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); };
const parseDate = s => { if(!s) return null; const [y,m,d] = s.split('-').map(Number); return new Date(y, m-1, d||1); };
const fmtLong = s => { const d = parseDate(s); return d ? d.toLocaleDateString('en-US',{month:'long', day:'2-digit', year:'numeric'}) : ''; };
const fmtDMY = s => { const d = parseDate(s); return d ? String(d.getDate()).padStart(2,'0')+'/'+String(d.getMonth()+1).padStart(2,'0')+'/'+d.getFullYear() : ''; };
const fmtShort = s => { const d = parseDate(s); return d ? d.toLocaleDateString('en-GB',{day:'2-digit', month:'short'}) : ''; };
const safeUrl = u => /^https?:\/\//i.test(String(u||'').trim()) ? String(u).trim() : '';

// "21-28, 211-214, 23A" -> ['21',...,'28','211',...,'214','23A']
function parseBooths(str){
  const out = [];
  String(str||'').split(/[,;\s]+/).map(s=>s.trim()).filter(Boolean).forEach(tok=>{
    const m = tok.match(/^(\d+)\s*[-–]\s*(\d+)$/);
    if(m){ let a=+m[1], b=+m[2]; if(a>b) [a,b]=[b,a]; if(b-a<400) for(let i=a;i<=b;i++) out.push(String(i)); }
    else out.push(tok.replace(/^0+(?=\d)/,'').toUpperCase());
  });
  return [...new Set(out)];
}
// ['21','22','23','25'] -> "21-23, 25"
function compactBooths(list){
  const nums = list.filter(x=>/^\d+$/.test(x)).map(Number).sort((a,b)=>a-b), other = list.filter(x=>!/^\d+$/.test(x));
  const parts = []; let s=null, p=null;
  for(const n of nums){ if(s===null){s=p=n;continue;} if(n===p+1){p=n;continue;} parts.push(s===p?''+s:s+'-'+p); s=p=n; }
  if(s!==null) parts.push(s===p?''+s:s+'-'+p);
  return [...parts, ...other].join(', ');
}

const ICONS = {
  bus:'<path d="M4 16c0 .9.4 1.7 1 2.2V20a1 1 0 0 0 1 1h1a1 1 0 0 0 1-1v-1h8v1a1 1 0 0 0 1 1h1a1 1 0 0 0 1-1v-1.8c.6-.5 1-1.300 1-2.200V6c0-3.500-3.600-4-8-4s-8 .5-8 4zm3.500 1a1.500 1.500 0 1 1 0-3 1.500 1.500 0 0 1 0 3zm9 0a1.500 1.500 0 1 1 0-3 1.500 1.500 0 0 1 0 3zM6 11V6h12v5z"/>',
  board:'<path d="M2 4h20v11h-6v6h-2v-6h-4v6H8v-6H2zm2 2v7h16V6z"/>',
  gift:'<path d="M20 7h-2.200A3 3 0 0 0 12 4.500 3 3 0 0 0 6.200 7H4a1 1 0 0 0-1 1v4h8V8h2v4h8V8a1 1 0 0 0-1-1zM9 7a1 1 0 1 1 1-1v1zm6 0h-1V6a1 1 0 1 1 1 1zM4 14v6a1 1 0 0 0 1 1h6v-7zm9 0v7h6a1 1 0 0 0 1-1v-6z"/>',
  mega:'<path d="M18 11v2h4v-2zm-2 6.600 3.200 2.400 1.200-1.600-3.200-2.400zM20.400 5.600 19.200 4 16 6.400 17.200 8zM4 9a2 2 0 0 0-2 2v2a2 2 0 0 0 2 2h1v4h2v-4h1l5 3V6L8 9zm11.500 3c0-1.300-.6-2.500-1.500-3.300v6.600c.9-.8 1.500-2 1.500-3.300z"/>',
  image:'<path d="M21 19V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2zM8.500 13.500l2.500 3 3.500-4.500 4.500 6H5z"/>',
  store:'<path d="M4 4h16v2H4zm17 10v-2l-1-5H4l-1 5v2h1v6h10v-6h4v6h2v-6zm-9 4H6v-4h6z"/>',
  clock:'<path fill-rule="evenodd" d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 2.200a7.800 7.800 0 1 1 0 15.600 7.800 7.800 0 0 1 0-15.600zM11 7h2v4.600l3.600 2.100-1 1.700L11 12.700z"/>',
  right:'<path d="M9 5l7 7-7 7-1.500-1.500L13 12 7.500 6.500z"/>',
  dash:'<path d="M3 13h8V3H3zm10 8h8V11h-8zM3 21h8v-6H3zm10-18v6h8V3z"/>',
  map:'<path d="M9 3 3 5v16l6-2 6 2 6-2V3l-6 2-6-2zm0 2.2 6 2v11.6l-6-2V5.2z"/>',
  list:'<path d="M4 6h16v2H4zm0 5h16v2H4zm0 5h16v2H4z"/>',
  star:'<path d="m12 2 3 6.9 7.5.6-5.7 5 1.8 7.4L12 18l-6.6 3.9 1.8-7.4-5.7-5 7.5-.6z"/>',
  check:'<path d="M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z"/>',
  brush:'<path d="M7 14c-1.7 0-3 1.3-3 3 0 1.3-1.2 2-2 2 .9 1.2 2.5 2 4 2 2.2 0 4-1.8 4-4 0-1.7-1.3-3-3-3zm13.7-9.6-1.3-1.3a1 1 0 0 0-1.4 0L9 12l3 3 9-9c.4-.4.4-1 0-1.4z"/>',
  cal:'<path d="M19 4h-1V2h-2v2H8V2H6v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zm0 16H5V9h14z"/>',
  doc:'<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zm-1 7V3.5L18.5 9z"/>',
  users:'<path d="M16 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm-8 0a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm0 2c-2.3 0-7 1.2-7 3.5V19h14v-2.5C15 14.2 10.3 13 8 13zm8 0h-1c1.2.9 2 2 2 3.5V19h6v-2.5c0-2.3-4.7-3.5-7-3.5z"/>',
  gear:'<path d="M19.4 13a7.5 7.5 0 0 0 0-2l2.1-1.6-2-3.5-2.5 1a7 7 0 0 0-1.7-1L15 3h-4l-.4 2.9a7 7 0 0 0-1.7 1l-2.5-1-2 3.5L6.6 11a7.5 7.5 0 0 0 0 2l-2.1 1.6 2 3.5 2.5-1c.5.4 1.1.7 1.7 1L11 21h4l.4-2.9c.6-.3 1.2-.6 1.7-1l2.5 1 2-3.5zM13 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7z"/>',
  plus:'<path d="M11 5h2v14h-2z"/><path d="M5 11h14v2H5z"/>',
  dl:'<path d="M11 3h2v10l3.5-3.5 1.4 1.4L12 16.8 6.1 10.9l1.4-1.4L11 13zM5 19h14v2H5z"/>',
  edit:'<path d="M3 17.2V21h3.8L17.8 10l-3.8-3.8zM20.7 7a1 1 0 0 0 0-1.4l-2.3-2.3a1 1 0 0 0-1.4 0l-1.8 1.8 3.7 3.7z"/>',
  trash:'<path d="M6 19a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V7H6zM19 4h-3.5l-1-1h-5l-1 1H5v2h14z"/>',
  link:'<path d="M10.6 13.4a1 1 0 0 1 0-1.4l3-3a1 1 0 1 1 1.4 1.4l-3 3a1 1 0 0 1-1.4 0zM8 18a3 3 0 0 1-2.1-5.1l2.5-2.5 1.4 1.4-2.5 2.5a1 1 0 1 0 1.4 1.4l2.5-2.5 1.4 1.4-2.5 2.5A3 3 0 0 1 8 18zm6.2-4.4-1.4-1.4 2.5-2.5a1 1 0 1 0-1.4-1.4l-2.5 2.5-1.4-1.4 2.5-2.5a3 3 0 1 1 4.2 4.2z"/>',
  logout:'<path d="M10 17l1.4 1.4L17.8 12l-6.4-6.4L10 7l4 4H3v2h11zM19 3h-6v2h6v14h-6v2h6a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2z"/>',
  menu:'<path d="M3 6h18v2H3zm0 5h18v2H3zm0 5h18v2H3z"/>',
  copy:'<path d="M16 1H4a2 2 0 0 0-2 2v14h2V3h12zm3 4H8a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2zm0 16H8V7h11z"/>',
  up:'<path d="M5 20h14v-2H5zM12 2 5.5 8.5 7 10l4-4v10h2V6l4 4 1.5-1.5z"/>'
};
const icon = (n, cls='') => `<svg viewBox="0 0 24 24" fill="currentColor" class="${cls}" aria-hidden="true">${ICONS[n]||''}</svg>`;

function toast(msg){ const t = document.createElement('div'); t.className='toast'; t.textContent = msg; document.body.appendChild(t); setTimeout(()=>t.remove(), 2600); }

// modal({title, body (html), foot (html), narrow, onMount(el,close)}) -> close()
function modal({title, body, foot='', narrow=false, wide=false, onMount}){
  const bg = document.createElement('div'); bg.className='modal-bg';
  bg.innerHTML = `<div class="modal ${narrow?'narrow':''} ${wide?'wide':''}" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="modal-h"><h2>${esc(title)}</h2><button class="btn ghost sm" data-x aria-label="Close">✕</button></div><div class="modal-b">${body}</div>${foot?`<div class="modal-f">${foot}</div>`:''}</div>`;
  // headed parts of a form (.sec-t) each become a card, so every pop-up reads the same way
  const mb = bg.querySelector('.modal-b');
  if(mb.querySelector(':scope > .sec-t')){ mb.classList.add('cards'); let cur = null;
    [...mb.children].forEach(n=>{ if(n.matches('.sec-t')){ cur = document.createElement('section'); cur.className = 'fc'; n.before(cur); n.className = 'fc-t'; } if(cur) cur.append(n); }); }
  document.body.appendChild(bg);
  const close = () => { bg.remove(); document.removeEventListener('keydown', onKey); };
  const onKey = e => { if(e.key==='Escape' && bg===[...document.querySelectorAll('.modal-bg')].pop()) close(); };
  document.addEventListener('keydown', onKey);
  bg.addEventListener('mousedown', e=>{ if(e.target===bg) close(); });
  bg.querySelector('[data-x]').onclick = close;
  onMount && onMount(bg, close);
  const f = bg.querySelector('input,select,textarea'); f && setTimeout(()=>f.focus(), 30);
  return close;
}
function confirmBox(text, okLabel='Delete'){
  return new Promise(res=>{
    modal({title:'Please confirm', narrow:true, body:`<p style="margin:0">${esc(text)}</p>`,
      foot:`<button class="btn" data-no>Cancel</button><button class="btn danger" data-ok>${esc(okLabel)}</button>`,
      onMount(el, close){ el.querySelector('[data-no]').onclick=()=>{close();res(false)}; el.querySelector('[data-ok]').onclick=()=>{close();res(true)}; }});
  });
}

// Saves a generated file. Works on a normal website and inside a Claude artifact.
let dlCap;
async function saveFile(blob, filename){
  try{
    if(window.claude && window.claude.use){
      dlCap = dlCap === undefined ? await Promise.race([window.claude.use('downloads'), new Promise(r=>setTimeout(()=>r(null),3000))]) : dlCap;
      if(dlCap){ await dlCap.save({filename, data:blob}); return; }
    }
  }catch(e){ console.warn(e); }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename;
  document.body.appendChild(a); a.click(); setTimeout(()=>{URL.revokeObjectURL(a.href); a.remove();}, 1500);
}

// Read an image file -> resized PNG/JPEG data URL (keeps database small)
// Crops empty transparent margins so signatures, stamps and logos sit where the templates expect
function trimCanvas(c){
  try{ const g = c.getContext('2d'), {width:w, height:h} = c, a = g.getImageData(0,0,w,h).data; let x0=w, y0=h, x1=-1, y1=-1;
    for(let y=0;y<h;y++) for(let x=0;x<w;x++) if(a[(y*w+x)*4+3]>16){ if(x<x0)x0=x; if(x>x1)x1=x; if(y<y0)y0=y; if(y>y1)y1=y; }
    if(x1<0 || (x0<3 && y0<3 && x1>w-4 && y1>h-4)) return c;
    const o = document.createElement('canvas'); o.width = x1-x0+3; o.height = y1-y0+3; o.getContext('2d').drawImage(c, x0-1, y0-1, o.width, o.height, 0, 0, o.width, o.height); return o;
  }catch(e){ return c; }
}
function readImage(file, max=420, type='image/png'){
  return new Promise((res, rej)=>{
    const fr = new FileReader();
    fr.onerror = rej;
    fr.onload = () => { const img = new Image(); img.onload = () => {
      const k = Math.min(1, max/Math.max(img.width, img.height)); const c = document.createElement('canvas');
      c.width = Math.round(img.width*k); c.height = Math.round(img.height*k); c.getContext('2d').drawImage(img,0,0,c.width,c.height);
      res(trimCanvas(c).toDataURL(type, .9)); }; img.onerror = rej; img.src = fr.result; };
    fr.readAsDataURL(file);
  });
}
async function urlToDataURL(url){
  if(!url || url.startsWith('data:')) return url;
  const r = await fetch(url); const b = await r.blob();
  return await new Promise(res=>{ const fr = new FileReader(); fr.onload=()=>res(fr.result); fr.readAsDataURL(b); });
}
async function copyText(t){ try{ await navigator.clipboard.writeText(t); toast('Copied'); }catch(e){ toast('Copy not allowed here — select the text and copy'); } }

window.UI = {esc, num, money, today, parseDate, fmtLong, fmtDMY, fmtShort, safeUrl, parseBooths, compactBooths, icon, toast, modal, confirmBox, saveFile, readImage, urlToDataURL, copyText};
})();

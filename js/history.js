// History: who added, changed or deleted what, and when. Live: written by the database (supabase/history.sql). Demo: kept in this browser.
(function(){
const A = window.AppCtx; if(!A) return;
const {esc, num, icon, toast, today, fmtShort} = UI, {$, $$} = A;
const ROLES = ['admin','expo','forms'];
A.NAV.push({id:'history', label:'History', ic:'clock', roles:ROLES});
window.EXTRA_VIEWS = Object.assign(window.EXTRA_VIEWS||{}, {history:viewHistory});

const KINDS = {brand:'Brand', doc:'Document', file:'File', bus:'Bus booking', ooh:'Billboard', gift:'Gifting', post:'Social post', logo:'Logo', settings:'Settings', team:'Team'};
const PAGE = {brand:'exhibitors', doc:'library', file:'library', bus:'buses', ooh:'ooh', gift:'gifting', post:'social', logo:'logos', settings:'settings', team:'team'};
const L = {name:'Name', kind:'Type', hall:'Hall', booths:'Booths', sqm:'Area (SQM)', sponsor:'Sponsorship level', status:'Status', amount:'Amount', received:'Received', currency:'Currency', contact:'Contact person', designation:'Designation',
  phone:'Phone', email:'Email', address:'Address', ntn:'NTN', country:'Country', company:'Company', logo:'Logo', notes:'Notes', labelBold:'Bold on map', labelCaps:'Capitals on map', brandId:'Exhibitor', clientName:'Client', clientType:'Client type',
  billing:'Who pays', stage:'Status', type:'Type', city:'City', route:'Route', buses:'No. of buses', busNos:'Bus numbers', location:'Location', code:'Site code', size:'Size', from:'From', to:'To', design:'Design', designLink:'Design file', proof:'Proof', qty:'Quantity', unit:'Unit price',
  item:'Item', branding:'Branding', title:'Title', date:'Date', time:'Time', category:'Category', role:'Role', busAmount:'Bus amount', busReceived:'Bus received', oohAmount:'Billboard amount', oohReceived:'Billboard received', giftAmount:'Gifting amount', giftReceived:'Gifting received',
  'pipe.whatsapp':'WhatsApp group','pipe.exhibitorPost':'Exhibitor / logo post','pipe.finalReveal':'Final reveal post','pipe.brandVideo':'Brand video (joining)',
  'design.brief':'Logo / artwork received','design.designed':'Design made','design.approved':'Design approved','design.printed':'Design printed','design.installed':'Design installed','video.raw':'Raw video','video.edited':'Video edited','video.approved':'Video approved','video.posted':'Video posted',
  'data.number':'Number','data.company':'Company','data.amount':'Amount','data.received':'Received','data.booths':'Booths','data.hall':'Hall','data.sqm':'Area (SQM)','data.date':'Date','data.discount':'Discount','data.currency':'Currency','data.brandName':'Brand name','data.sponsor':'Sponsorship',
  bankName:'Bank', accNo:'Account no.', accTitle:'Account title', iban:'IBAN', usdRate:'Dollar rate', brandTypes:'Brand types', boothNums:'Booth numbers', signature:'Signature', stamp:'Stamp'};
const HIDE = /(^|\.)(id|by|invoiceId|invLine|placeholder|path|dataUrl)$/;
const words = k => k.split('.').pop().replace(/([a-z])([A-Z])/g,'$1 $2').replace(/^./,c=>c.toUpperCase());
const label = k => L[k] || L[k.replace(/\.(done|date|link|note)$/,'')] && (/\.done$/.test(k) ? L[k.replace(/\.done$/,'')] : L[k.replace(/\.(date|link|note)$/,'')]+' '+k.split('.').pop()) || words(k);
const val = (k, v) => { if(v==null || v==='') return ''; if(/\.done$/.test(k)||v==='true'||v==='false') return v==='true' ? (/\.done$/.test(k)?'Done':'Yes') : (/\.done$/.test(k)?'Not done':'No');
  if(k==='brandId') return Store.get('brand', v)?.name || 'removed exhibitor'; if(v==='[image]' || (k==='logo'||k==='src')) return 'picture'; if(k==='sponsor'&&v==='None') return 'None';
  if(/(amount|received|unit)$/i.test(k) && /^[\d.]+$/.test(v)) return num(v).toLocaleString('en-US'); return v.length>=160 ? v.slice(0,120)+'…' : v; };
const lines = h => { const c = h.changes||{}, ks = Object.keys(c).filter(k=>!HIDE.test(k) && !(h.kind==='doc' && h.action!=='changed' && ['type','brandId','data.number','data.brandName'].includes(k)) && !(/\.date$/.test(k) && c[k.replace(/date$/,'done')]));
  const first = ['status','amount','received','booths','hall','sponsor','kind']; ks.sort((a,b)=>(first.indexOf(a)+1||99)-(first.indexOf(b)+1||99));
  if(h.kind==='settings') return ks.map(k=>`<li><b>${esc(label(k))}</b> changed</li>`);
  if(h.action!=='changed') return ks.filter(k=>!['name','labelBold','labelCaps','clientType','country'].includes(k) && !(k==='sponsor'&&(c[k][0]||c[k][1])==='None')).map(k=>[k, val(k, h.action==='added'?c[k][1]:c[k][0])]).filter(x=>x[1]).map(([k,v])=>`<li><b>${esc(label(k))}</b> ${esc(v)}</li>`);
  return ks.map(k=>{ const a = val(k,c[k][0]), b = val(k,c[k][1]); return a===b ? `<li><b>${esc(label(k))}</b> changed</li>` : `<li><b>${esc(label(k))}</b> ${a?`<s>${esc(a)}</s> → `:''}${b?`<span>${esc(b)}</span>`:'<em>removed</em>'}</li>`; }); };
const person = w => { w = w||''; return w.includes('@') ? w.split('@')[0] : w; };
const thing = h => { let n = h.name || ''; if(h.kind==='doc'){ const t = n.split(' ')[0]; n = n.replace(t, Docs.TYPES[t]?.label||t).replace(/ ·$/,'').replace(/ · $/,''); } return n || KINDS[h.kind] || 'Item'; };
const VERB = {added:'added', changed:'changed', deleted:'deleted'};
const when = t => new Date(t).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'});
const dayName = t => { const d = new Date(t), n = new Date(), key = x=>x.toDateString(), y = new Date(Date.now()-864e5); return key(d)===key(n)?'Today':key(d)===key(y)?'Yesterday':d.toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long',year:d.getFullYear()===n.getFullYear()?undefined:'numeric'}); };
const OF = {bus:'bus booking of', ooh:'billboard', gift:'gifting order of', post:'social post', file:'file', logo:'logo', team:'team member'};
const sentence = h => `${h.who?`<b>${esc(person(h.who))}</b> ${VERB[h.action]}`:`<span class="cap">${VERB[h.action]}</span>`}${OF[h.kind]?' '+OF[h.kind]:''} <b>${esc(thing(h))}</b>`;

const F = {q:'', kind:'', who:'', action:'', days:''}; let rows = null, more = false, people = [], seq = 0;
async function load(add){
  const my = ++seq;
  try{ const r = await Store.history({...F, offset: add&&rows ? rows.length : 0, limit:100}); if(my!==seq) return; rows = add&&rows ? rows.concat(r) : r; more = r.length===100; }
  catch(e){ if(my!==seq) return; rows = rows||[]; toast('Could not load history: '+e.message); }
  draw();
}
function draw(){
  const el = $('#hlist'); if(!el) return;
  if(!rows){ el.innerHTML = '<div class="empty">Loading…</div>'; return; }
  let day = '', out = '';
  for(const h of rows){ const d = dayName(h.at); if(d!==day){ out += (day?'</div>':'')+`<h3 class="hday">${esc(d)}</h3><div class="panel hbox">`; day = d; }
    const li = lines(h), n = h.action==='changed'?6:4;
    out += `<div class="hrow"><i class="hic ${h.action}">${icon(h.action==='added'?'plus':h.action==='deleted'?'trash':'edit')}</i><div class="hb"><div>${h.action!=='deleted'&&(h.kind==='brand'?Store.get('brand',h.record_id):PAGE[h.kind])?`<button class="hname" data-open="${esc(h.kind)}|${esc(h.record_id)}">${sentence(h)}</button>`:sentence(h)} <span class="hk">${KINDS[h.kind]||esc(h.kind)}</span></div>
      ${li.length?`<ul>${li.slice(0,n).join('')}</ul>${li.length>n?`<details><summary>${li.length-n} more</summary><ul>${li.slice(n).join('')}</ul></details>`:''}`:''}</div><time title="${esc(new Date(h.at).toLocaleString('en-GB'))}">${when(h.at)}</time></div>`; }
  el.innerHTML = rows.length ? out+'</div>'+(more?'<button class="btn" id="hmore" style="margin:14px auto;display:flex">Show older</button>':'') : '<div class="panel empty">Nothing found. Try a different search or filter.</div>';
  $('#hmore') && ($('#hmore').onclick = ()=> load(true));
  $$('[data-open]',el).forEach(b=> b.onclick = ()=>{ const [k,id] = b.dataset.open.split('|'); if(k==='brand') A.brandModal(Store.get('brand',id)); else location.hash = PAGE[k]; });
}
function viewHistory(m){
  const op = (v, l, c) => `<option value="${esc(v)}" ${c===v?'selected':''}>${esc(l)}</option>`;
  m.innerHTML = A.topbar('History') + `<div class="xbar"><input type="search" id="hq" placeholder="Search a brand, document or person" value="${esc(F.q)}">
    <select id="hk" aria-label="What">${op('','Everything',F.kind)}${Object.entries(KINDS).map(([k,l])=>op(k,l,F.kind)).join('')}</select>
    <select id="ha" aria-label="Action">${op('','All actions',F.action)}${op('added','Added',F.action)}${op('changed','Changed',F.action)}${op('deleted','Deleted',F.action)}</select>
    <select id="hw" aria-label="Person"><option value="">Everyone</option>${people.map(p=>op(p,person(p),F.who)).join('')}</select>
    <select id="hd" aria-label="Period">${op('','All time',F.days)}${op('1','Today',F.days)}${op('7','Last 7 days',F.days)}${op('30','Last 30 days',F.days)}</select></div>
    <div id="hlist"></div>
    <p class="small muted">Before 24 December 2026 only the day an item was added and its last change are known. From then on every step is recorded, with the old and new value.</p>`;
  A.wireTop(m); draw(); load();
  Store.historyPeople().then(p=>{ if(p.join()!==people.join()){ people = p; const s = $('#hw'); if(s) s.innerHTML = '<option value="">Everyone</option>'+people.map(x=>op(x,person(x),F.who)).join(''); } }).catch(()=>{});
  let t; $('#hq',m).oninput = e => { F.q = e.target.value; clearTimeout(t); t = setTimeout(()=>load(), 250); };
  [['hk','kind'],['ha','action'],['hw','who'],['hd','days']].forEach(([id,k])=> $('#'+id,m).onchange = e=>{ F[k] = e.target.value; load(); });
}
// short list for the dashboard
let lastFew = null;
window.HistoryLog = { allowed:()=>ROLES.includes(Store.me?.role),
  recent(el){ const show = () => { el.innerHTML = lastFew.map(h=>`<div class="act"><i class="hic ${h.action}">${icon(h.action==='added'?'plus':h.action==='deleted'?'trash':'edit')}</i><div>${sentence(h)}<ul>${lines(h).slice(0,1).join('')}</ul></div><time>${dayName(h.at)==='Today'?when(h.at):esc(fmtShort(new Date(h.at).toLocaleDateString('en-CA')))}</time></div>`).join('') || '<div class="empty">No activity yet.</div>'; };
    if(lastFew) show(); Store.history({limit:6}).then(r=>{ lastFew = r; if(el.isConnected) show(); }).catch(()=>{ if(!lastFew) el.innerHTML = '<div class="empty">Could not load.</div>'; }); } };
})();

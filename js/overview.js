// Brand Overview: every brand in one place — stall on the floor plan (or none), sponsorship, buses,
// billboards, indoor branding and documents. Also lists bus / billboard clients that aren't exhibitors yet.
(function(){
const A = window.AppCtx; if(!A) return;
const {esc, num, money, toast, icon, modal} = UI;
const {$, $$} = A;

const at = A.NAV.findIndex(n=>n.id==='sponsors');
A.NAV.splice(at+1, 0, {id:'overview', label:'Brand Overview', ic:'dash', roles:['admin','expo','forms','design','social']});
window.EXTRA_VIEWS = Object.assign(window.EXTRA_VIEWS||{}, {overview:viewOverview});

const DSTEPS = [['brief','Artwork'],['designed','Designed'],['approved','Approved'],['printed','Printed'],['installed','Installed']];
const onPlan = b => ['1','2','3'].includes(b.hall) && UI.parseBooths(b.booths).length>0;
const keyOf = s => String(s||'').trim().toLowerCase();
const fin = () => !['design'].includes(Store.me?.role);

// one row per brand, plus one per bus/billboard client that isn't a brand yet (grouped by name)
function rows(){
  const bus = Store.all('bus'), ooh = Store.all('ooh').filter(r=> r.brandId || r.clientName), docs = Store.all('doc');
  const out = A.brands().filter(b=>b.status!=='Cancelled').map(b=>{
    const mine = r => r.brandId===b.id || (!r.brandId && keyOf(r.clientName)===keyOf(b.name));   // also bookings typed in by name
    const bb = bus.filter(mine), oo = ooh.filter(mine), dz = b.design||{};
    return {b, name:b.name, type: onPlan(b) ? 'Stall on floor plan' : 'No stall', sponsor: b.sponsor && b.sponsor!=='None' ? b.sponsor : '',
      stall: onPlan(b) ? `Hall ${b.hall} · ${b.booths}` : '', bus: bb, buses: bb.reduce((s,r)=>s+(num(r.buses)||1),0), ooh: oo,
      brandDone: DSTEPS.filter(([k])=>dz[k]?.done).length, docs: new Set(docs.filter(d=>d.brandId===b.id).map(d=>d.type)),
      value: num(b.amount) + bb.reduce((s,r)=>s+num(r.amount),0) + oo.reduce((s,r)=>s+num(r.amount),0)};
  });
  const known = new Set(A.brands().map(b=>keyOf(b.name)));
  const others = {};
  for(const [list, part] of [[bus,'bus'],[ooh,'ooh']]) list.filter(r=>!r.brandId && r.clientName).forEach(r=>{
    const k = keyOf(r.clientName); if(known.has(k)) return;
    (others[k] ||= {name: r.clientName.trim(), bus:[], ooh:[]})[part].push(r);
  });
  Object.values(others).forEach(o=> out.push({other:true, name:o.name, type:'Not added as a brand', sponsor:'', stall:'', bus:o.bus, buses:o.bus.reduce((s,r)=>s+(num(r.buses)||1),0),
    ooh:o.ooh, brandDone:0, docs:new Set(), value: [...o.bus, ...o.ooh].reduce((s,r)=>s+num(r.amount),0)}));
  return out;
}

function viewOverview(m){
  const f = A.state.ov ||= {show:'all', q:''}, all = rows();
  const q = f.q.toLowerCase();
  const l = all.filter(r=> (!q || r.name.toLowerCase().includes(q)) && ({
    all: true, plan: r.type==='Stall on floor plan', noplan: r.type!=='Stall on floor plan', sponsors: !!r.sponsor,
    buses: r.buses>0, ooh: r.ooh.length>0, nostall: !r.other && r.type==='No stall' && (r.sponsor || r.buses || r.ooh.length || r.brandDone), others: r.other }[f.show]))
    .sort((a,b)=> (a.other-b.other) || (b.sponsor?1:0)-(a.sponsor?1:0) || a.name.localeCompare(b.name));
  const count = k => all.filter(r=>({plan:r.type==='Stall on floor plan', noplan:r.type!=='Stall on floor plan', sponsors:!!r.sponsor, buses:r.buses>0, ooh:r.ooh.length>0, others:r.other}[k])).length;
  const tot = {buses: all.reduce((s,r)=>s+r.buses,0), ooh: all.reduce((s,r)=>s+r.ooh.length,0)};
  const chips = [['all',`All (${all.length})`],['plan',`On floor plan (${count('plan')})`],['noplan',`Not on floor plan (${count('noplan')})`],['sponsors',`Sponsors (${count('sponsors')})`],['buses',`With buses (${count('buses')})`],['ooh',`With billboards (${count('ooh')})`],['others',`Bus / billboard clients not added (${count('others')})`]];
  m.innerHTML = A.topbar('Brand Overview', `<button class="btn" id="ovx">${icon('dl')}Excel</button>${A.can('brand')?`<button class="btn pri" id="ovadd">${icon('plus')}Add sponsor without stall</button>`:''}`) + `
  <div class="kpis">
    <div class="kpi"><div class="l">With a stall</div><div class="v">${count('plan')}</div><div class="s">on the floor plans</div></div>
    <div class="kpi"><div class="l">Without a stall</div><div class="v">${count('noplan')}</div><div class="s">branding / buses / billboards</div></div>
    <div class="kpi"><div class="l">Buses</div><div class="v">${tot.buses}</div><div class="s">booked</div></div>
    <div class="kpi"><div class="l">Billboards</div><div class="v">${tot.ooh}</div><div class="s">booked</div></div>
  </div>
  <div class="panel">
  <div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:10px">${chips.map(([k,l])=>`<button class="chipbtn ${f.show===k?'on':''}" data-sh="${k}">${l}</button>`).join('')}</div>
  <input id="ovq" value="${esc(f.q)}" placeholder="Search brand…" style="margin-bottom:10px">
  <div class="tbl-wrap"><table class="t"><thead><tr><th></th><th>Brand</th><th>Stall</th><th>Sponsorship</th><th class="num">Buses</th><th class="num">Billboards</th><th>Indoor branding</th>${fin()?'<th>Documents</th><th class="num">Total value</th>':''}</tr></thead><tbody>
  ${l.map((r,i)=>`<tr data-ov="${i}" style="cursor:pointer">
    <td>${r.b ? A.logoHTML(r.b) : ''}</td>
    <td><div class="bname">${esc(r.name)}</div>${r.other?'<span class="tag offmap">Not a brand yet</span>':''}</td>
    <td>${r.stall ? esc(r.stall) : '<span class="muted">No stall</span>'}</td>
    <td>${r.sponsor ? A.tierTag(r.b) : '<span class="muted">—</span>'}</td>
    <td class="num">${r.buses||'<span class="muted">—</span>'}</td>
    <td class="num">${r.ooh.length||'<span class="muted">—</span>'}</td>
    <td>${r.other ? '<span class="muted">—</span>' : `<span class="dots" title="${r.brandDone}/5 steps">${DSTEPS.map(([k,lab])=>`<i class="${r.b.design?.[k]?.done?'on':''}" title="${lab}"></i>`).join('')}</span>`}</td>
    ${fin()?`<td>${r.other?'<span class="muted">—</span>':`<span class="dchips">${[['invoice','Inv'],['contract','Con'],['booking','Book'],['confirmation','Conf']].map(([t,s])=>`<i class="${r.docs.has(t)?'on':''}">${s}</i>`).join('')}</span>`}</td><td class="num">${r.value?money(r.value):'<span class="muted">—</span>'}</td>`:''}
  </tr>`).join('') || '<tr><td colspan="9"><div class="empty">Nothing here.</div></td></tr>'}
  </tbody></table></div></div>`;
  A.wireTop(m);
  $$('[data-sh]',m).forEach(b=> b.onclick = ()=>{ f.show = b.dataset.sh; A.render(); });
  $('#ovq',m).oninput = e=>{ f.q = e.target.value; clearTimeout(A.state.ovT); A.state.ovT = setTimeout(()=>{ A.render(); const i = $('#ovq',document); if(i){ i.focus(); i.setSelectionRange(i.value.length,i.value.length); } }, 250); };
  $$('[data-ov]',m).forEach(tr=> tr.onclick = ()=> detail(l[+tr.dataset.ov]));
  $('#ovadd',m) && ($('#ovadd',m).onclick = ()=> addNoStall());
  $('#ovx',m).onclick = ()=>{ const data = l.map(r=>({Brand:r.name, Stall:r.stall||'No stall', Sponsorship:r.sponsor, Buses:r.buses||'', Billboards:r.ooh.length||'',
      'Indoor branding':r.other?'':`${r.brandDone}/5`, ...(fin()?{Documents:[...r.docs].join(', '), 'Total value':r.value||''}:{}), Note:r.other?'Not added as a brand':''}));
    const ws = XLSX.utils.json_to_sheet(data), wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Brands');
    UI.saveFile(new Blob([XLSX.write(wb,{bookType:'xlsx',type:'array'})],{type:'application/octet-stream'}), 'Solar-Storage-2027-Brand-Overview.xlsx'); };
}

function detail(r){
  const busRows = r.bus.map(x=>`<tr><td>${esc(x.buses||'')} ${x.type?esc(x.type):'bus'+(num(x.buses)>1?'es':'')}</td><td>${esc(x.billing||'')}</td>${fin()?`<td class="num">${x.amount?money(x.amount):''}</td>`:''}<td>${x.invoiceNo?'Invoice '+esc(x.invoiceNo):''}</td></tr>`).join('');
  const oohRows = r.ooh.map(x=>`<tr><td>${esc(x.code||'')}</td><td>${esc(x.location||'')}${x.size?' · '+esc(x.size):''}</td>${fin()?`<td class="num">${x.amount?money(x.amount):''}</td>`:''}<td>${x.invoiceNo?'Invoice '+esc(x.invoiceNo):esc(x.billing||'')}</td></tr>`).join('');
  modal({title: r.name, body:`
    <div class="grid2" style="margin-bottom:10px">
      <div><div class="small muted">Stall</div><b>${r.stall?esc(r.stall):'No stall on the floor plan'}</b></div>
      <div><div class="small muted">Sponsorship</div><b>${r.sponsor?esc(r.sponsor):'—'}</b></div>
    </div>
    <div class="sec-t">Buses (${r.buses})</div>${busRows?`<table class="t"><tbody>${busRows}</tbody></table>`:'<p class="small muted">None</p>'}
    <div class="sec-t">Billboards (${r.ooh.length})</div>${oohRows?`<table class="t"><tbody>${oohRows}</tbody></table>`:'<p class="small muted">None</p>'}
    ${r.other?'':`<div class="sec-t">Indoor branding</div><p class="small">${DSTEPS.map(([k,l])=>`${r.b.design?.[k]?.done?'✅':'⬜'} ${l}`).join(' &nbsp; ')}</p>`}`,
    foot: r.other ? (A.can('brand')?`<button class="btn" data-c>Close</button><button class="btn pri" id="mk">Add “${esc(r.name)}” as a brand</button>`:'<button class="btn" data-c>Close</button>')
      : `<button class="btn" data-c>Close</button><button class="btn pri" id="op">Open exhibitor</button>`,
    onMount(el, close){ el.querySelector('[data-c]').onclick = close;
      el.querySelector('#op')?.addEventListener('click', ()=>{ close(); location.hash = 'exhibitors'; setTimeout(()=> document.querySelector(`tr[data-id="${CSS.escape(r.b.id)}"]`)?.click(), 400); });
      el.querySelector('#mk')?.addEventListener('click', async ()=>{ const b = await makeBrand(r.name); for(const x of [...r.bus, ...r.ooh]){ const kind = Store.get('bus', x.id) ? 'bus' : 'ooh'; x.clientType = 'brand'; x.brandId = b.id; x.clientName = ''; await Store.save(kind, x, true); }
        close(); toast(`${r.name} added as a brand (no stall) — its buses and billboards are linked`); A.render(); });
    }});
}
async function makeBrand(name, extra={}){
  const b = {id:Store.uid(), name, hall:'Other', booths:'', sqm:'', sponsor:'None', status:'Booked', kind:'Sponsor (no stall)', pipe:{}, ...extra, createdAt:new Date().toISOString()};
  await Store.save('brand', b, true); return b;
}
function addNoStall(){
  modal({title:'Add sponsor / brand without a stall', narrow:true, body:`
    <label class="f">Brand name<input id="nn" placeholder="e.g. Huawei"></label>
    <label class="f">Sponsorship<select id="ns"><option>None</option>${['Title','Platinum','Diamond','Gold','Silver'].map(t=>`<option>${t}</option>`).join('')}</select></label>
    <p class="small muted">It won’t appear on the floor plan, but it shows in Exhibitors, Sponsors, Branding, Reveal Posts, Documents, Buses and Billboards like everyone else.</p>`,
    foot:`<button class="btn" data-c>Cancel</button><button class="btn pri" data-ok>Add</button>`,
    onMount(el, close){ el.querySelector('[data-c]').onclick = close; $('#nn',el).focus();
      el.querySelector('[data-ok]').onclick = async ()=>{ const n = $('#nn',el).value.trim(); if(!n){ toast('Enter a name'); return; }
        const dupe = A.brands().find(b=>keyOf(b.name)===keyOf(n)); if(dupe){ toast(`${dupe.name} already exists`); return; }
        await makeBrand(n, {sponsor:$('#ns',el).value}); close(); toast(`${n} added`); A.render(); }; }});
}
})();

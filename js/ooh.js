// OOH (billboard sites) and Buses — bookings for exhibitors, sponsors or other clients.
(function(){
const A = window.AppCtx; if(!A) return;
const {esc, num, money, icon, toast, modal, confirmBox, today, safeUrl, fmtShort} = UI;
const {$, $$} = A;

// ---------- navigation & permissions ----------
const at = A.NAV.findIndex(n=>n.id==='documents');
A.NAV.splice(at, 0,
  {id:'ooh', label:'OOH / Billboards', ic:'board', roles:['admin','expo','forms','social']},
  {id:'buses', label:'Buses', ic:'bus', roles:['admin','expo','forms','social']},
  {id:'gifting', label:'Gifting', ic:'gift', roles:['admin','expo','forms','social']});
A.EDIT.ooh = ['admin','expo','forms','design'];
window.EXTRA_VIEWS = Object.assign(window.EXTRA_VIEWS||{}, {ooh:viewOOH, buses:viewBuses, gifting:viewGifting});

// ---------- shared bits ----------
const BILLING = ['Paid','FOC (free)','Included in sponsorship'];
const DESIGN = ['Awaiting artwork','Artwork received','Design approved','Printed','Installed','Removed'];
const DEF = {
  oohType: ['Billboard','Unipole','Streamer','Pole sign','SMD screen','Bridge panel','Hoarding','Wall wrap','Backlit','Mupi'],
  oohSize: ['20 x 10 ft','30 x 10 ft','40 x 20 ft','60 x 20 ft','10 x 5 ft','6 x 4 ft'],
  oohLight: ['Lit','Non-lit','Digital'],
  busType: ['Full wrap','Side panels','Back panel','Side + back','Interior branding'],
  city: ['Lahore','Karachi','Islamabad','Rawalpindi','Faisalabad','Multan'],
  giftItem: ['Diaries','Notebooks','Pens','Mugs','Tumblers','Water bottles','Tote bags','Backpacks','T-shirts','Polo shirts','Caps','Lanyards','Key chains','Power banks','USB drives','Desk organisers','Shields / awards','Gift hampers','Calendars','Umbrellas'],
  giftBrand: ['Logo printed','Logo engraved','Embroidered','Co-branded (brand + expo)','Expo branding only','Plain (no branding)'],
  giftStatus: ['Proposed','Artwork received','Sample approved','In production','Ready','Delivered']
};
const used = (kind, field, extra=[]) => [...new Set([...(extra||[]), ...Store.all(kind).map(r=>r[field]).filter(Boolean)])];
const dl = (id, list) => `<datalist id="${id}">${list.map(v=>`<option value="${esc(v)}">`).join('')}</datalist>`;
const clientName = r => r.clientType==='other' ? (r.clientName||'') : (Store.get('brand', r.brandId)?.name || r.clientName || '');
const S = () => A.S();
const cols = k => (S()[k]||[]);
const brandOptions = sel => A.brands().sort((a,b)=>a.name.localeCompare(b.name)).map(b=>`<option value="${esc(b.id)}" ${sel===b.id?'selected':''}>${esc(b.name)}${b.sponsor&&b.sponsor!=='None'?' ('+esc(b.sponsor)+' sponsor)':''} · H${esc(b.hall)}</option>`).join('');
const billTag = b => !b ? '' : `<span class="tag ${b==='Paid'?'st-Confirmed':b.startsWith('FOC')?'Planned':'Diamond'}">${esc(b)}</span>`;
const designTag = d => d ? `<span class="tag ${d==='Installed'||d==='Printed'?'st-Confirmed':d==='Removed'?'st-Lead':'st-Booked'}">${esc(d)}</span>` : '<span class="muted small">—</span>';

// client + billing + design part of a booking form (shared by OOH and Buses)
function bookingFields(r, withFree=true){
  return `
    <div class="sec-t">Booked by</div>
    <div class="row"><label class="chk"><input type="radio" name="clientType" value="brand" ${r.clientType!=='other'?'checked':''}>Exhibitor / sponsor</label>
      <label class="chk"><input type="radio" name="clientType" value="other" ${r.clientType==='other'?'checked':''}>Other client (not exhibiting)</label></div>
    <div class="grid2">
      <label class="f" data-ct="brand">Exhibitor / sponsor<select name="brandId"><option value="">${withFree?'— not booked yet —':'— choose —'}</option>${brandOptions(r.brandId)}</select></label>
      <label class="f" data-ct="other">Client name<input name="clientName" value="${esc(r.clientName||'')}" placeholder="e.g. Huawei"></label>
      <label class="f">Billing<select name="billing"><option value=""></option>${BILLING.map(b=>`<option ${r.billing===b?'selected':''}>${b}</option>`).join('')}</select></label>
      <label class="f">Amount (PKR)<input name="amount" value="${esc(r.amount||'')}" inputmode="decimal" placeholder="leave empty if FOC"></label>
      <label class="f">From<input type="date" name="from" value="${esc(r.from||'')}"></label>
      <label class="f">To<input type="date" name="to" value="${esc(r.to||'')}"></label>
    </div>
    <div class="sec-t">Design & installation</div>
    <div class="grid2">
      <label class="f">Design status<input name="design" list="dl-design" value="${esc(r.design||'')}" placeholder="choose or type">${dl('dl-design', DESIGN)}</label>
      <label class="f">Design file (Drive link)<input name="designLink" value="${esc(r.designLink||'')}" placeholder="https://"></label>
      <label class="f" style="grid-column:1/3">Proof photos / posted links (one per line)<textarea name="proof" style="min-height:56px">${esc(r.proof||'')}</textarea></label>
    </div>`;
}
function wireBookingFields(el){
  const sync = () => { const v = el.querySelector('[name=clientType]:checked')?.value || 'brand';
    $$('[data-ct]', el).forEach(x=> x.style.display = x.dataset.ct===v ? '' : 'none'); };
  $$('[name=clientType]', el).forEach(r=> r.onchange = sync); sync();
}
function readForm(el, r){
  $$('input[name],select[name],textarea[name]', el).forEach(i=>{
    if(i.type==='radio'){ if(i.checked) r[i.name] = i.value; return; }
    if(i.name.startsWith('x:')){ (r.extra ||= {})[i.name.slice(2)] = i.value.trim(); return; }
    r[i.name] = i.value.trim();
  });
  if(r.clientType!=='other') r.clientName = ''; else r.brandId = '';
  return r;
}
const extraFields = (key, r) => cols(key).length ? `<div class="sec-t">More details</div><div class="grid2">${cols(key).map(c=>`<label class="f">${esc(c)}<input name="x:${esc(c)}" value="${esc(r.extra?.[c]||'')}"></label>`).join('')}</div>` : '';

function columnsModal(key, title){
  let list = [...cols(key)];
  const draw = el => { $('#cl', el).innerHTML = list.length ? list.map((c,i)=>`<div class="row" style="padding:4px 0;border-bottom:1px solid #eef1ea"><span style="flex:1">${esc(c)}</span><button class="btn sm danger" data-rm="${i}">Remove</button></div>`).join('') : '<div class="muted small">No extra columns yet.</div>';
    $$('[data-rm]', el).forEach(b=> b.onclick = ()=>{ list.splice(+b.dataset.rm,1); draw(el); }); };
  modal({title, narrow:true, body:`<p class="small muted" style="margin:0">Add your own columns. They appear in the form, the table and the Excel download.</p><div id="cl"></div><div class="row"><input id="cn" placeholder="New column, e.g. Vendor, Bus numbers, Permit no." style="flex:1"><button class="btn" id="ca">${icon('plus')}Add</button></div>`,
    foot:`<button class="btn pri" id="ok">Save columns</button>`, onMount(el, close){
      draw(el);
      $('#ca',el).onclick = ()=>{ const v = $('#cn',el).value.trim(); if(v && !list.includes(v)){ list.push(v); $('#cn',el).value=''; draw(el); } };
      $('#ok',el).onclick = async ()=>{ await Store.saveSettings({[key]: list}); close(); A.render(); };
    }});
}
async function exportXlsx(rows, sheet, file){
  const ws = XLSX.utils.json_to_sheet(rows); ws['!cols'] = Object.keys(rows[0]||{}).map(k=>({wch:Math.max(10, Math.min(40, k.length+4))}));
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, sheet);
  const out = XLSX.write(wb, {bookType:'xlsx', type:'array'});
  await UI.saveFile(new Blob([out],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}), file);
}


// ---------- invoices -> bookings ----------
// Reads the lines of an invoice ("3 BUSES", "Solis - 3 OOH Sites", "Bus Branding") and keeps the
// Buses and OOH lists in step: re-saving the invoice updates the same bookings, never duplicates.
const BUS_RE = /\bbus(es)?\b/i, OOH_RE = /\b(ooh|billboards?|hoardings?|unipoles?|smd|streamers?|sites?)\b/i;
function lineInfo(it){
  const title = String(it.title||'').trim(), text = `${title} ${it.desc||''}`;
  const kind = BUS_RE.test(text) ? 'bus' : OOH_RE.test(text) ? 'ooh' : '';
  if(!kind) return null;
  const n = (text.match(kind==='bus' ? /(\d+)\s*(?:x\s*)?(?:branded\s+)?bus/i : /(\d+)\s*(?:x\s*)?(?:ooh|billboard|hoarding|unipole|smd|streamer|site)/i) || [])[1];
  const pre = (title.match(/^(.+?)\s+[-–—:]\s+/) || [])[1] || '';   // "Solis - 3 BUSES" -> Solis
  return {kind, count: n ? +n : (kind==='ooh' ? 1 : ''), client: pre.trim(), amount: String(it.amount||'').trim(), text: title || String(it.desc||'').trim()};
}
function clientFor(info, rec){
  const d = rec.data||{};
  if(info.client){
    const b = A.brands().find(b=> b.name.toLowerCase()===info.client.toLowerCase() || (b.company||'').toLowerCase()===info.client.toLowerCase());
    return b ? {clientType:'brand', brandId:b.id, clientName:''} : {clientType:'other', brandId:'', clientName:info.client};
  }
  const bid = rec.brandId || d.brandId;
  return bid ? {clientType:'brand', brandId:bid, clientName:''} : {clientType:'other', brandId:'', clientName: d.brandName || d.company || ''};
}
const FREE = {brandId:'', clientName:'', clientType:'brand', billing:'', amount:'', from:'', to:'', design:'', invoiceId:'', invLine:'', invoiceNo:''};
async function syncInvoice(rec, remove=false){
  if(!rec || rec.type!=='invoice') return {bus:0, ooh:0};
  const d = rec.data||{}, no = d.number||'', lines = remove ? [] : (d.items||[]).map(lineInfo);
  let nb = 0, no2 = 0;
  // buses: one booking per invoice line
  const myBus = Store.all('bus').filter(r=>r.invoiceId===rec.id);
  for(const [i, info] of lines.entries()){ if(!info || info.kind!=='bus') continue;
    const r = myBus.find(x=>+x.invLine===i) || {id:Store.uid(), city:'Lahore'};
    Object.assign(r, clientFor(info, rec), {buses: String(info.count||r.buses||''), billing: r.billing||'Paid', amount: info.amount, invoiceId: rec.id, invLine: i, invoiceNo: no,
      type: r.type || (info.count ? '' : info.text), notes: r.notes || `From invoice ${no}`});
    await Store.save('bus', r, true); nb++;
  }
  for(const r of myBus) if(!lines[+r.invLine] || lines[+r.invLine].kind!=='bus') await Store.remove('bus', r.id);
  // OOH: book as many sites as the line says, using free sites first, else "to be assigned" rows
  const myOoh = Store.all('ooh').filter(r=>r.invoiceId===rec.id);
  for(const [i, info] of lines.entries()){ if(!info || info.kind!=='ooh') continue;
    const have = myOoh.filter(r=>+r.invLine===i), want = info.count || 1, per = info.amount ? String(Math.round(num(info.amount)/want)) : '';
    const book = {...clientFor(info, rec), billing:'Paid', amount: per, invoiceId: rec.id, invLine: i, invoiceNo: no};
    for(const r of have.slice(want)){ if(r.placeholder) await Store.remove('ooh', r.id); else { Object.assign(r, FREE); await Store.save('ooh', r, true); } }
    const keep = have.slice(0, want);
    for(const r of keep){ Object.assign(r, book); await Store.save('ooh', r, true); }
    let need = want - keep.length;
    for(const r of Store.all('ooh').filter(r=>!isBooked(r) && !r.placeholder).sort((a,b)=>String(a.code||'').localeCompare(String(b.code||''),undefined,{numeric:true}))){
      if(need<=0) break; Object.assign(r, book); await Store.save('ooh', r, true); need--; }
    for(let k=0; k<need; k++){ const n = keep.length + (want - keep.length - need) + k + 1;
      await Store.save('ooh', {id:Store.uid(), code:`INV${no}-${i+1}.${n}`, location:'To be assigned', city:'Lahore', placeholder:true, ...book}, true); }
    no2 += want;
  }
  for(const r of myOoh) if(!lines[+r.invLine] || lines[+r.invLine].kind!=='ooh'){ if(r.placeholder) await Store.remove('ooh', r.id); else { Object.assign(r, FREE); await Store.save('ooh', r, true); } }
  return {bus:nb, ooh:no2};
}
window.syncInvoiceBookings = syncInvoice;
window.invoiceLineKind = it => lineInfo(it)?.kind || '';   // 'bus' / 'ooh' / '' (booth, sponsorship, other)
async function syncAll(){
  let b = 0, o = 0; for(const rec of Store.all('doc').filter(x=>x.type==='invoice')){ const r = await syncInvoice(rec); b += r.bus; o += r.ooh; }
  toast(`Updated from invoices: ${b} bus line${b===1?'':'s'}, ${o} OOH site${o===1?'':'s'}`); A.render();
}

// ================= OOH =================
function siteModal(site){
  const isNew = !site; const r = site ? structuredClone(site) : {id:Store.uid(), code:'', city:'Lahore', clientType:'brand'};
  const ed = A.can('ooh');
  modal({title: isNew ? 'Add OOH site' : (r.code ? r.code+' · ' : '')+(r.location||'Site'), body:`
    <div class="sec-t">Site</div>
    <div class="grid3">
      <label class="f">Site code / no.<input name="code" value="${esc(r.code||'')}" placeholder="e.g. LHR-01"></label>
      <label class="f">City<input name="city" list="dl-city" value="${esc(r.city||'')}">${dl('dl-city', used('ooh','city',DEF.city))}</label>
      <label class="f">Type<input name="type" list="dl-type" value="${esc(r.type||'')}" placeholder="choose or type">${dl('dl-type', used('ooh','type',DEF.oohType))}</label>
    </div>
    <label class="f">Location / address<input name="location" value="${esc(r.location||'')}" placeholder="e.g. Main Boulevard Gulberg, near Liberty roundabout"></label>
    <div class="grid3">
      <label class="f">Size<input name="size" list="dl-size" value="${esc(r.size||'')}" placeholder="e.g. 20 x 10 ft">${dl('dl-size', used('ooh','size',DEF.oohSize))}</label>
      <label class="f">Faces / sides<input name="faces" value="${esc(r.faces||'')}" inputmode="numeric" placeholder="1"></label>
      <label class="f">Lighting<input name="light" list="dl-light" value="${esc(r.light||'')}">${dl('dl-light', used('ooh','light',DEF.oohLight))}</label>
      <label class="f" style="grid-column:1/3">Google Maps link<input name="mapLink" value="${esc(r.mapLink||'')}" placeholder="https://maps.google.com/…"></label>
      <label class="f">Site photo (link)<input name="photo" value="${esc(r.photo||'')}" placeholder="https://"></label>
    </div>
    ${extraFields('oohCols', r)}
    ${bookingFields(r)}
    <label class="f">Notes<textarea name="notes" style="min-height:56px">${esc(r.notes||'')}</textarea></label>`,
    foot: ed ? `${isNew?'':`<button class="btn danger left" id="del">${icon('trash')}Delete site</button><button class="btn" id="free">Mark available</button>`}<button class="btn pri" id="ok">Save</button>` : '',
    onMount(el, close){
      wireBookingFields(el);
      if(!ed) $$('input,select,textarea', el).forEach(i=> i.disabled = true);
      $('#ok',el)?.addEventListener('click', async ()=>{ readForm(el, r); if(!r.location && !r.code){ toast('Add a code or location'); return; } await Store.save('ooh', r); close(); toast('Site saved'); });
      $('#free',el)?.addEventListener('click', async ()=>{ Object.assign(r, {brandId:'', clientName:'', clientType:'brand', billing:'', amount:'', from:'', to:'', design:''}); await Store.save('ooh', r); close(); toast('Site is available again'); });
      $('#del',el)?.addEventListener('click', async ()=>{ if(await confirmBox('Delete this site from the list?')){ await Store.remove('ooh', r.id); close(); } });
    }});
}
const isBooked = r => !!(r.brandId || r.clientName);

function bulkAddModal(){
  modal({title:'Add many sites', body:`<p class="small muted" style="margin:0">One site per line: <b>Location, City, Type, Size</b> (city/type/size optional). Example:<br><code>Main Boulevard Gulberg, Lahore, Billboard, 40 x 20 ft</code></p>
    <textarea id="bl" style="min-height:200px" placeholder="Canal Road near Thokar, Lahore, Unipole, 60 x 20 ft"></textarea>`,
    foot:`<button class="btn pri" id="ok">Add sites</button>`, onMount(el, close){
      $('#ok',el).onclick = async ()=>{ const lines = $('#bl',el).value.split('\n').map(l=>l.trim()).filter(Boolean); let n = Store.all('ooh').length;
        for(const l of lines){ const [location, city, type, size] = l.split(',').map(x=>x?.trim()||''); n++;
          await Store.save('ooh', {id:Store.uid(), code:'SITE-'+String(n).padStart(3,'0'), location, city:city||'Lahore', type, size, clientType:'brand'}, true); }
        close(); A.render(); toast(lines.length+' sites added'); };
    }});
}

// Import a list (Excel / CSV / ODS…). Unknown columns become your own columns. The file is also kept in the Document Library.
const MAP = [['code',/^(site\s*)?(code|id|no\.?|number|#|sr\.?)$/i],['location',/(location|address|site|place|area name|landmark)/i],['city',/(city|town|district)/i],['type',/(type|media|format|category)/i],
  ['size',/(size|dimension)/i],['faces',/(face|side)/i],['light',/(light|lit|illum)/i],['mapLink',/(map|gps|coordinates)/i],['notes',/(note|remark|comment)/i],['client',/(brand|client|booked)/i]];
function importModal(){
  modal({title:'Import sites list', narrow:true, body:`<p class="small muted" style="margin:0">Excel (.xlsx/.xls), CSV or OpenOffice files are read into the list: sites with the same code (or same location) are updated, new ones are added. PDF, Word or image lists can't be read automatically: they're saved in the Document Library for reference.</p>
    <input type="file" id="if"><div id="ist" class="small muted"></div>`,
    foot:`<button class="btn pri" id="ok">Import</button>`, onMount(el, close){
      $('#ok',el).onclick = async ()=>{
        const f = $('#if',el).files[0]; if(!f){ toast('Choose a file'); return; }
        try{
          // keep a copy of the file
          try{ const ref = await Store.putBlob(f, f.name); await Store.save('file', {id:Store.uid(), brandId:'', name:f.name, category:'OOH sites list', mime:f.type, size:f.size, note:'Imported into OOH', createdBy:Store.me.name, ...ref}, true); }catch(e){ console.warn('copy not kept', e); }
          if(!/\.(xlsx|xls|xlsm|csv|ods|tsv|txt)$/i.test(f.name)){ close(); toast('File saved in the Document Library (not a spreadsheet, so sites were not read)'); return; }
          const wb = XLSX.read(await f.arrayBuffer(), {type:'array'});
          const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], {defval:''});
          if(!rows.length){ $('#ist',el).textContent = 'No rows found in the first sheet.'; return; }
          const heads = Object.keys(rows[0]), map = {}, extraCols = [...cols('oohCols')];
          heads.forEach(h=>{ const m = MAP.find(([k,re])=> re.test(String(h).trim()) && !Object.values(map).includes(k)); if(m) map[h] = m[0]; else if(String(h).trim() && !/^__EMPTY/.test(h)){ map[h] = 'x:'+String(h).trim(); if(!extraCols.includes(String(h).trim())) extraCols.push(String(h).trim()); } });
          const existing = Store.all('ooh'); let added=0, updated=0;
          for(const row of rows){
            const r = {};
            for(const [h,k] of Object.entries(map)){ const v = String(row[h]??'').trim(); if(!v) continue;
              if(k.startsWith('x:')) (r.extra ||= {})[k.slice(2)] = v; else r[k] = v; }
            if(!r.location && !r.code) continue;
            const hit = existing.find(e=> (r.code && e.code && e.code.toLowerCase()===r.code.toLowerCase()) || (!r.code && r.location && e.location?.toLowerCase()===r.location.toLowerCase()));
            if(r.client){ const b = A.brands().find(b=>b.name.toLowerCase()===r.client.toLowerCase()); if(b){ r.brandId=b.id; r.clientType='brand'; } else if(!/^(available|free|no|-|vacant)$/i.test(r.client)){ r.clientType='other'; r.clientName=r.client; } }
            delete r.client;
            if(hit){ Object.assign(hit, r, {extra:{...(hit.extra||{}), ...(r.extra||{})}}); await Store.save('ooh', hit, true); updated++; }
            else { await Store.save('ooh', {id:Store.uid(), clientType:'brand', city:'Lahore', ...r}, true); added++; }
          }
          if(extraCols.length !== cols('oohCols').length) await Store.saveSettings({oohCols: extraCols});
          close(); A.render(); toast(`${added} sites added, ${updated} updated`);
        }catch(e){ console.error(e); $('#ist',el).textContent = 'Could not read this file: '+e.message; }
      };
    }});
}

function viewOOH(m){
  const st = A.state; const f = st.ooh ||= {q:'', status:'', type:'', city:'', client:'', sel:new Set()};
  const all = Store.all('ooh').sort((a,b)=>String(a.code||'').localeCompare(String(b.code||''), undefined, {numeric:true}) || String(a.location||'').localeCompare(String(b.location||'')));
  const q = f.q.toLowerCase();
  const list = all.filter(r=> (!f.status || (f.status==='booked')===isBooked(r)) && (!f.type||r.type===f.type) && (!f.city||r.city===f.city)
    && (!f.client || (f.client==='__other' ? r.clientType==='other' && isBooked(r) : r.brandId===f.client))
    && (!q || `${r.code} ${r.location} ${r.city} ${r.type} ${r.size} ${clientName(r)} ${Object.values(r.extra||{}).join(' ')}`.toLowerCase().includes(q)));
  const booked = all.filter(isBooked), foc = booked.filter(r=>(r.billing||'').startsWith('FOC'));
  const value = booked.reduce((t,r)=>t+num(r.amount),0);
  const ed = A.can('ooh'), xc = cols('oohCols');
  // per-client summary
  const byClient = {}; booked.forEach(r=>{ const k = r.clientType==='other' ? 'o:'+r.clientName : 'b:'+r.brandId; (byClient[k] ||= {name:clientName(r), brandId:r.brandId, sites:[], amount:0}); byClient[k].sites.push(r); byClient[k].amount += num(r.amount); });
  const clients = Object.values(byClient).sort((a,b)=>b.sites.length-a.sites.length);
  m.innerHTML = A.topbar('OOH / Billboards', `${ed?`<button class="btn" id="cols">Columns</button><button class="btn" id="imp">${icon('up')}Import list</button><button class="btn" id="bulk">Add many</button><button class="btn" id="syncinv" title="Book sites for every OOH line on saved invoices">Update from invoices</button>`:''}<button class="btn" id="xls">${icon('dl')}Excel</button>${ed?`<button class="btn pri" id="add">${icon('plus')}Add site</button>`:''}`) + `
  <div class="kpis">
    <div class="kpi hero"><div class="l">Sites</div><div class="v">${all.length}</div><div class="s">${booked.length} booked · ${all.length-booked.length} available</div></div>
    <div class="kpi"><div class="l">Booked sites</div><div class="v">${booked.length}</div><div class="s">${clients.length} client${clients.length===1?'':'s'}</div></div>
    <div class="kpi"><div class="l">FOC (free)</div><div class="v">${foc.length}</div><div class="s">sites given free</div></div>
    <div class="kpi"><div class="l">OOH value</div><div class="v">${money(value)}</div><div class="s">booked, paid sites</div></div>
    <div class="kpi"><div class="l">Installed</div><div class="v">${booked.filter(r=>r.design==='Installed').length}</div><div class="s">of ${booked.length} booked</div></div>
  </div>
  <div class="filters">
    <input type="search" id="q" placeholder="Search code, location, client…" value="${esc(f.q)}">
    <select id="fs"><option value="">All sites</option><option value="available" ${f.status==='available'?'selected':''}>Available</option><option value="booked" ${f.status==='booked'?'selected':''}>Booked</option></select>
    <select id="ft"><option value="">All types</option>${used('ooh','type').map(t=>`<option ${f.type===t?'selected':''}>${esc(t)}</option>`).join('')}</select>
    <select id="fc"><option value="">All cities</option>${used('ooh','city').map(t=>`<option ${f.city===t?'selected':''}>${esc(t)}</option>`).join('')}</select>
    <select id="fb"><option value="">All clients</option>${clients.filter(c=>c.brandId).map(c=>`<option value="${esc(c.brandId)}" ${f.client===c.brandId?'selected':''}>${esc(c.name)}</option>`).join('')}<option value="__other" ${f.client==='__other'?'selected':''}>Other clients</option></select>
    <span class="muted small">${list.length} site${list.length===1?'':'s'}</span>
  </div>
  <div class="tbl-wrap"><table class="t"><thead><tr>${ed?'<th><input type="checkbox" id="selall" aria-label="Select all"></th>':''}<th>Code</th><th>Location</th><th>City</th><th>Type</th><th>Size</th>${xc.map(c=>`<th>${esc(c)}</th>`).join('')}<th>Status</th><th>Billing</th><th class="num">Amount</th><th>Dates</th><th>Design</th></tr></thead><tbody>
  ${list.map(r=>`<tr data-id="${esc(r.id)}" style="cursor:pointer">${ed?`<td onclick="event.stopPropagation()"><input type="checkbox" data-sel="${esc(r.id)}" ${f.sel.has(r.id)?'checked':''}></td>`:''}
    <td class="bname">${esc(r.code||'')}</td><td>${esc(r.location||'')}${safeUrl(r.mapLink)?` <a class="small" href="${esc(safeUrl(r.mapLink))}" target="_blank" rel="noopener" onclick="event.stopPropagation()">map</a>`:''}</td><td>${esc(r.city||'')}</td><td>${esc(r.type||'')}</td><td style="white-space:nowrap">${esc(r.size||'')}</td>
    ${xc.map(c=>`<td class="small">${esc(r.extra?.[c]||'')}</td>`).join('')}
    <td>${isBooked(r)?`<span class="tag st-Booked">Booked</span> <b class="small">${esc(clientName(r))}</b>`:'<span class="tag st-Confirmed">Available</span>'}</td>
    <td>${billTag(r.billing)}</td><td class="num">${r.amount?money(r.amount):''}</td><td class="small" style="white-space:nowrap">${r.from?esc(fmtShort(r.from)):''}${r.to?' – '+esc(fmtShort(r.to)):''}</td><td>${designTag(r.design)}</td></tr>`).join('') || `<tr><td colspan="${12+xc.length}"><div class="empty">No sites yet. Add sites one by one, paste many at once, or import your Excel list.</div></td></tr>`}
  </tbody></table></div>
  <div id="oselbar"></div>
  <div class="panel" style="margin-top:16px"><div class="panel-h"><h2>Bookings by client</h2><span class="muted small">Make an invoice for a client's sites in one click</span></div>
  ${clients.length ? `<div class="tbl-wrap" style="max-height:none"><table class="t"><thead><tr><th>Client</th><th class="num">Sites</th><th>Locations</th><th>Billing</th><th class="num">Amount</th><th></th></tr></thead><tbody>
    ${clients.map((c,i)=>`<tr><td class="bname">${esc(c.name)}${c.brandId?'':' <span class="tag st-Lead">other client</span>'}</td><td class="num">${c.sites.length}</td><td class="small">${esc(c.sites.slice(0,3).map(s=>s.location||s.code).join('; '))}${c.sites.length>3?' …':''}</td><td>${[...new Set(c.sites.map(s=>s.billing).filter(Boolean))].map(billTag).join(' ')}</td><td class="num">${c.amount?money(c.amount):''}</td>
    <td>${A.can('docs')?`<button class="btn sm" data-inv="${i}">${icon('doc')}Invoice</button>`:''}</td></tr>`).join('')}</tbody></table></div>` : '<div class="empty">No bookings yet.</div>'}</div>`;
  A.wireTop(m); $('#syncinv',m) && ($('#syncinv',m).onclick = syncAll);
  const rer = id => { const pos = $('#'+id,m)?.selectionStart; A.render(); const i = $('#'+id); if(i){ i.focus(); try{ i.setSelectionRange(pos,pos); }catch(_){} } };
  $('#q',m).oninput = e=>{ f.q = e.target.value; rer('q'); };
  [['fs','status'],['ft','type'],['fc','city'],['fb','client']].forEach(([id,k])=> $('#'+id,m).onchange = e=>{ f[k] = e.target.value; A.render(); });
  $$('tbody tr[data-id]',m).forEach(tr=> tr.onclick = ()=> siteModal(Store.get('ooh', tr.dataset.id)));
  $('#add',m) && ($('#add',m).onclick = ()=> siteModal());
  $('#bulk',m) && ($('#bulk',m).onclick = bulkAddModal);
  $('#imp',m) && ($('#imp',m).onclick = importModal);
  $('#cols',m) && ($('#cols',m).onclick = ()=> columnsModal('oohCols','OOH columns'));
  $('#xls',m).onclick = ()=> exportXlsx(list.map(r=>({'Site code':r.code||'', Location:r.location||'', City:r.city||'', Type:r.type||'', Size:r.size||'', Faces:r.faces||'', Lighting:r.light||'',
    ...Object.fromEntries(xc.map(c=>[c, r.extra?.[c]||''])), Status:isBooked(r)?'Booked':'Available', 'Booked by':clientName(r), Billing:r.billing||'', 'Amount (PKR)':num(r.amount)||'', From:r.from||'', To:r.to||'',
    'Design status':r.design||'', 'Design file':r.designLink||'', 'Map link':r.mapLink||'', Notes:r.notes||''})), 'OOH sites', `Solar-Storage-2027-OOH-sites.xlsx`);
  $$('[data-inv]',m).forEach(b=> b.onclick = ()=>{ const c = clients[+b.dataset.inv];
    const items = [{title:`${c.sites.length} Billboard${c.sites.length>1?'s':''} (Main sites)`, desc:c.sites.map(s=>[s.location||s.code, s.city, s.size].filter(Boolean).join(' · ')).slice(0,6).join('\n')+(c.sites.length>6?`\n+ ${c.sites.length-6} more sites`:''), amount: c.amount ? String(c.amount) : ''}];
    A.openInvoice(c.brandId, {company: c.brandId ? (Store.get('brand',c.brandId)?.company || c.name) : c.name, brandName:c.name, items, amount:String(c.amount||'')}); });
  // select several available sites and book them together
  const selbar = () => { const el = $('#oselbar',m); const ids = [...f.sel].filter(id=>Store.get('ooh',id));
    if(!ids.length){ el.innerHTML=''; return; }
    el.innerHTML = `<div class="selbar"><b>${ids.length} site${ids.length>1?'s':''} selected</b><span class="spacer"></span><button class="btn sun sm" id="bk">Book for…</button><button class="btn sm" id="fr">Mark available</button><button class="btn sm" id="sc">Clear</button></div>`;
    $('#sc',el).onclick = ()=>{ f.sel.clear(); A.render(); };
    $('#fr',el).onclick = async ()=>{ for(const id of ids){ const r = Store.get('ooh',id); Object.assign(r,{brandId:'',clientName:'',clientType:'brand',billing:'',amount:'',from:'',to:'',design:''}); await Store.save('ooh', r, true); } f.sel.clear(); A.render(); toast('Sites marked available'); };
    $('#bk',el).onclick = ()=>{ const r = {clientType:'brand'};
      modal({title:`Book ${ids.length} site${ids.length>1?'s':''}`, body: bookingFields(r, false) + `<label class="f">Amount is <select id="per"><option value="each">per site</option><option value="total">total for all selected sites</option></select></label>`,
        foot:`<button class="btn pri" id="ok">Book sites</button>`, onMount(mel, close){ wireBookingFields(mel);
          $('#ok',mel).onclick = async ()=>{ const b = readForm(mel, {}); if(!b.brandId && !b.clientName){ toast('Choose who booked them'); return; }
            const per = $('#per',mel).value, amt = num(b.amount);
            for(const id of ids){ const s = Store.get('ooh',id); Object.assign(s, b, {amount: b.amount==='' ? '' : String(per==='total' ? Math.round(amt/ids.length) : amt)}); await Store.save('ooh', s, true); }
            f.sel.clear(); close(); A.render(); toast('Sites booked'); }; }}); };
  };
  $$('[data-sel]',m).forEach(c=> c.onchange = ()=>{ c.checked ? f.sel.add(c.dataset.sel) : f.sel.delete(c.dataset.sel); selbar(); });
  $('#selall',m) && ($('#selall',m).onchange = e=>{ list.forEach(r=> e.target.checked ? f.sel.add(r.id) : f.sel.delete(r.id)); A.render(); });
  selbar();
}

// ================= BUSES =================
function busModal(bus){
  const isNew = !bus; const r = bus ? structuredClone(bus) : {id:Store.uid(), clientType:'brand', buses:'', city:'Lahore'};
  const ed = A.can('ooh');
  modal({title: isNew ? 'Add bus booking' : clientName(r)+' · '+(r.buses||'?')+' buses', body:`
    ${bookingFields(r, false)}
    <div class="sec-t">Buses</div>
    <div class="grid3">
      <label class="f">No. of buses<input name="buses" value="${esc(r.buses||'')}" inputmode="numeric" placeholder="3"></label>
      <label class="f">Branding type<input name="type" list="dl-btype" value="${esc(r.type||'')}" placeholder="choose or type">${dl('dl-btype', used('bus','type',DEF.busType))}</label>
      <label class="f">City<input name="city" list="dl-bcity" value="${esc(r.city||'')}">${dl('dl-bcity', used('bus','city',DEF.city))}</label>
      <label class="f" style="grid-column:1/3">Route(s)<input name="route" value="${esc(r.route||'')}" placeholder="e.g. Metro / Orange Line / Thokar–Railway Station"></label>
      <label class="f">Bus numbers<input name="busNos" value="${esc(r.busNos||'')}" placeholder="e.g. LES-1234, LES-5678"></label>
    </div>
    ${extraFields('busCols', r)}
    <label class="f">Notes<textarea name="notes" style="min-height:56px">${esc(r.notes||'')}</textarea></label>`,
    foot: ed ? `${isNew?'':`<button class="btn danger left" id="del">${icon('trash')}Delete</button>`}<button class="btn pri" id="ok">Save</button>` : '',
    onMount(el, close){
      wireBookingFields(el);
      if(!ed) $$('input,select,textarea', el).forEach(i=> i.disabled = true);
      $('#ok',el)?.addEventListener('click', async ()=>{ readForm(el, r); if(!r.brandId && !r.clientName){ toast('Choose who booked the buses'); return; } await Store.save('bus', r); close(); toast('Saved'); });
      $('#del',el)?.addEventListener('click', async ()=>{ if(await confirmBox('Delete this bus booking?')){ await Store.remove('bus', r.id); close(); } });
    }});
}
function viewBuses(m){
  const f = A.state.bus ||= {q:'', billing:''};
  const all = Store.all('bus').sort((a,b)=>clientName(a).localeCompare(clientName(b)));
  const q = f.q.toLowerCase();
  const list = all.filter(r=> (!f.billing || (r.billing||'')===f.billing) && (!q || `${clientName(r)} ${r.type} ${r.city} ${r.route} ${r.busNos} ${Object.values(r.extra||{}).join(' ')}`.toLowerCase().includes(q)));
  const total = all.reduce((t,r)=>t+num(r.buses),0), foc = all.filter(r=>(r.billing||'').startsWith('FOC')).reduce((t,r)=>t+num(r.buses),0);
  const value = all.reduce((t,r)=>t+num(r.amount),0), xc = cols('busCols'), ed = A.can('ooh');
  m.innerHTML = A.topbar('Buses', `${ed?`<button class="btn" id="cols">Columns</button><button class="btn" id="syncinv" title="Add a booking for every bus line on saved invoices">Update from invoices</button>`:''}<button class="btn" id="xls">${icon('dl')}Excel</button>${ed?`<button class="btn pri" id="add">${icon('plus')}Add bus booking</button>`:''}`) + `
  <div class="kpis">
    <div class="kpi hero"><div class="l">Buses booked</div><div class="v">${total}</div><div class="s">${all.length} booking${all.length===1?'':'s'}</div></div>
    <div class="kpi"><div class="l">Clients</div><div class="v">${new Set(all.map(clientName)).size}</div></div>
    <div class="kpi"><div class="l">FOC (free)</div><div class="v">${foc}</div><div class="s">buses given free</div></div>
    <div class="kpi"><div class="l">Bus value</div><div class="v">${money(value)}</div></div>
    <div class="kpi"><div class="l">Installed</div><div class="v">${all.filter(r=>r.design==='Installed').reduce((t,r)=>t+num(r.buses),0)}</div><div class="s">of ${total} buses</div></div>
  </div>
  <div class="filters"><input type="search" id="q" placeholder="Search client, route, bus no…" value="${esc(f.q)}">
    <select id="fb"><option value="">All billing</option>${BILLING.map(b=>`<option ${f.billing===b?'selected':''}>${b}</option>`).join('')}</select>
    <span class="muted small">${list.length} booking${list.length===1?'':'s'} · ${list.reduce((t,r)=>t+num(r.buses),0)} buses</span></div>
  <div class="tbl-wrap"><table class="t"><thead><tr><th>Client</th><th class="num">Buses</th><th>Type</th><th>City</th><th>Route</th><th>Bus no.</th>${xc.map(c=>`<th>${esc(c)}</th>`).join('')}<th>Billing</th><th class="num">Amount</th><th>Dates</th><th>Design</th><th></th></tr></thead><tbody>
  ${list.map(r=>`<tr data-id="${esc(r.id)}" style="cursor:pointer"><td><span class="bname">${esc(clientName(r))}</span>${r.clientType==='other'?' <span class="tag st-Lead">other client</span>':''}</td><td class="num"><b>${esc(r.buses||'')}</b></td><td>${esc(r.type||'')}</td><td>${esc(r.city||'')}</td><td class="small">${esc(r.route||'')}</td><td class="small">${esc(r.busNos||'')}</td>
    ${xc.map(c=>`<td class="small">${esc(r.extra?.[c]||'')}</td>`).join('')}<td>${billTag(r.billing)}</td><td class="num">${r.amount?money(r.amount):''}</td><td class="small" style="white-space:nowrap">${r.from?esc(fmtShort(r.from)):''}${r.to?' – '+esc(fmtShort(r.to)):''}</td><td>${designTag(r.design)}</td>
    <td onclick="event.stopPropagation()">${A.can('docs')?`<button class="btn sm" data-inv="${esc(r.id)}">${icon('doc')}Invoice</button>`:''}</td></tr>`).join('') || `<tr><td colspan="${12+xc.length}"><div class="empty">No bus bookings yet.</div></td></tr>`}
  </tbody></table></div>`;
  A.wireTop(m); $('#syncinv',m) && ($('#syncinv',m).onclick = syncAll);
  $('#q',m).oninput = e=>{ f.q = e.target.value; const p = e.target.selectionStart; A.render(); const i=$('#q'); i.focus(); try{i.setSelectionRange(p,p)}catch(_){} };
  $('#fb',m).onchange = e=>{ f.billing = e.target.value; A.render(); };
  $$('tbody tr[data-id]',m).forEach(tr=> tr.onclick = ()=> busModal(Store.get('bus', tr.dataset.id)));
  $('#add',m) && ($('#add',m).onclick = ()=> busModal());
  $('#cols',m) && ($('#cols',m).onclick = ()=> columnsModal('busCols','Bus columns'));
  $('#xls',m).onclick = ()=> exportXlsx(list.map(r=>({Client:clientName(r), 'Client type':r.clientType==='other'?'Other client':'Exhibitor / sponsor', Buses:num(r.buses)||'', Type:r.type||'', City:r.city||'', Route:r.route||'', 'Bus numbers':r.busNos||'',
    ...Object.fromEntries(xc.map(c=>[c, r.extra?.[c]||''])), Billing:r.billing||'', 'Amount (PKR)':num(r.amount)||'', From:r.from||'', To:r.to||'', 'Design status':r.design||'', 'Design file':r.designLink||'', Notes:r.notes||''})), 'Buses', 'Solar-Storage-2027-Buses.xlsx');
  $$('[data-inv]',m).forEach(b=> b.onclick = ()=>{ const r = Store.get('bus', b.dataset.inv); const name = clientName(r);
    A.openInvoice(r.brandId, {company: r.brandId ? (Store.get('brand',r.brandId)?.company || name) : name, brandName:name,
      items:[{title:`${r.buses||''} BUSES`.trim(), desc:[r.type, r.route].filter(Boolean).join(' · '), amount:r.amount||''}], amount:String(r.amount||'')}); });
}

// ---------- Gifting: corporate gifts & branded giveaways for exhibitors, sponsors or other clients ----------
function giftModal(gift){
  const isNew = !gift; const r = gift ? structuredClone(gift) : {id:Store.uid(), clientType:'brand', qty:'', status:'Proposed'};
  const ed = A.can('ooh');
  modal({title: isNew ? 'Add gifting order' : `${clientName(r)} · ${r.qty||''} ${r.item||'items'}`, body:`
    ${bookingFields(r, false)}
    <div class="sec-t">Gift items</div>
    <div class="grid3">
      <label class="f">Item<input name="item" list="dl-gitem" value="${esc(r.item||'')}" placeholder="choose or type">${dl('dl-gitem', used('gift','item',DEF.giftItem))}</label>
      <label class="f">Quantity<input name="qty" value="${esc(r.qty||'')}" inputmode="numeric" placeholder="100"></label>
      <label class="f">Unit price (PKR)<input name="unit" value="${esc(r.unit||'')}" inputmode="decimal" placeholder="e.g. 850"></label>
      <label class="f">Branding<input name="branding" list="dl-gbrand" value="${esc(r.branding||'')}" placeholder="choose or type">${dl('dl-gbrand', used('gift','branding',DEF.giftBrand))}</label>
      <label class="f">Order status<input name="status" list="dl-gstat" value="${esc(r.status||'')}" placeholder="choose or type">${dl('dl-gstat', DEF.giftStatus)}</label>
      <label class="f">Delivery date<input type="date" name="delivery" value="${esc(r.delivery||'')}"></label>
      <label class="f" style="grid-column:1/4">Specs (colour, size, material, packaging)<input name="specs" value="${esc(r.specs||'')}"></label>
    </div>
    ${extraFields('giftCols', r)}
    <label class="f">Notes<textarea name="notes" style="min-height:56px">${esc(r.notes||'')}</textarea></label>`,
    foot: ed ? `${isNew?'':`<button class="btn danger left" id="del">${icon('trash')}Delete</button>`}<button class="btn pri" id="ok">Save</button>` : '',
    onMount(el, close){
      wireBookingFields(el);
      if(!ed) $$('input,select,textarea', el).forEach(i=> i.disabled = true);
      // amount follows quantity × unit price unless typed in
      const q = el.querySelector('[name=qty]'), u = el.querySelector('[name=unit]'), a = el.querySelector('[name=amount]');
      let auto = !r.amount || num(r.amount)===num(r.qty)*num(r.unit);
      a?.addEventListener('input', ()=> auto = false);
      [q,u].forEach(i=> i?.addEventListener('input', ()=>{ if(auto && a && num(q.value) && num(u.value)) a.value = String(Math.round(num(q.value)*num(u.value))); }));
      $('#ok',el)?.addEventListener('click', async ()=>{ readForm(el, r); if(!r.brandId && !r.clientName){ toast('Choose who the gifts are for'); return; } await Store.save('gift', r); close(); toast('Saved'); });
      $('#del',el)?.addEventListener('click', async ()=>{ if(await confirmBox('Delete this gifting order?')){ await Store.remove('gift', r.id); close(); } });
    }});
}
function viewGifting(m){
  const f = A.state.gift ||= {q:'', status:'', billing:''};
  const all = Store.all('gift').sort((a,b)=>clientName(a).localeCompare(clientName(b)));
  const q = f.q.toLowerCase();
  const list = all.filter(r=> (!f.billing || (r.billing||'')===f.billing) && (!f.status || (r.status||'')===f.status) && (!q || `${clientName(r)} ${r.item} ${r.branding} ${r.specs} ${Object.values(r.extra||{}).join(' ')}`.toLowerCase().includes(q)));
  const units = all.reduce((t,r)=>t+num(r.qty),0), value = all.reduce((t,r)=>t+num(r.amount),0), xc = cols('giftCols'), ed = A.can('ooh');
  const delivered = all.filter(r=>r.status==='Delivered').reduce((t,r)=>t+num(r.qty),0);
  const stTag = st => st ? `<span class="tag ${st==='Delivered'?'st-Confirmed':st==='Proposed'?'st-Lead':'st-Booked'}">${esc(st)}</span>` : '<span class="muted small">—</span>';
  m.innerHTML = A.topbar('Gifting', `${ed?`<button class="btn" id="cols">Columns</button>`:''}<button class="btn" id="xls">${icon('dl')}Excel</button>${ed?`<button class="btn pri" id="add">${icon('plus')}Add gifting order</button>`:''}`) + `
  <div class="kpis">
    <div class="kpi hero"><div class="l">Gift items</div><div class="v">${units.toLocaleString()}</div><div class="s">${all.length} order${all.length===1?'':'s'}</div></div>
    <div class="kpi"><div class="l">Clients</div><div class="v">${new Set(all.map(clientName)).size}</div></div>
    <div class="kpi"><div class="l">Delivered</div><div class="v">${delivered.toLocaleString()}</div><div class="s">of ${units.toLocaleString()} items</div></div>
    <div class="kpi"><div class="l">Gifting value</div><div class="v">${money(value)}</div></div>
  </div>
  <div class="filters"><input type="search" id="q" placeholder="Search client, item, branding…" value="${esc(f.q)}">
    <select id="fs"><option value="">All statuses</option>${[...new Set([...DEF.giftStatus, ...all.map(r=>r.status).filter(Boolean)])].map(x=>`<option ${f.status===x?'selected':''}>${esc(x)}</option>`).join('')}</select>
    <select id="fb"><option value="">All billing</option>${BILLING.map(b=>`<option ${f.billing===b?'selected':''}>${b}</option>`).join('')}</select>
    <span class="muted small">${list.length} order${list.length===1?'':'s'} · ${list.reduce((t,r)=>t+num(r.qty),0).toLocaleString()} items</span></div>
  <div class="tbl-wrap"><table class="t"><thead><tr><th>Client</th><th>Item</th><th class="num">Qty</th><th>Branding</th>${xc.map(c=>`<th>${esc(c)}</th>`).join('')}<th>Status</th><th>Delivery</th><th>Billing</th><th class="num">Amount</th><th></th></tr></thead><tbody>
  ${list.map(r=>`<tr data-id="${esc(r.id)}" style="cursor:pointer"><td><span class="bname">${esc(clientName(r))}</span>${r.clientType==='other'?' <span class="tag st-Lead">other client</span>':''}</td>
    <td>${esc(r.item||'')}${r.specs?`<div class="small muted">${esc(r.specs)}</div>`:''}</td><td class="num"><b>${r.qty?num(r.qty).toLocaleString():''}</b></td><td class="small">${esc(r.branding||'')}</td>
    ${xc.map(c=>`<td class="small">${esc(r.extra?.[c]||'')}</td>`).join('')}<td>${stTag(r.status)}</td><td class="small">${r.delivery?esc(fmtShort(r.delivery)):''}</td><td>${billTag(r.billing)}</td><td class="num">${r.amount?money(r.amount):''}</td>
    <td onclick="event.stopPropagation()">${A.can('docs')?`<button class="btn sm" data-inv="${esc(r.id)}">${icon('doc')}Invoice</button>`:''}</td></tr>`).join('') || `<tr><td colspan="${10+xc.length}"><div class="empty">No gifting orders yet.</div></td></tr>`}
  </tbody></table></div>`;
  A.wireTop(m);
  $('#q',m).oninput = e=>{ f.q = e.target.value; const p = e.target.selectionStart; A.render(); const i=$('#q'); i.focus(); try{i.setSelectionRange(p,p)}catch(_){} };
  $('#fs',m).onchange = e=>{ f.status = e.target.value; A.render(); };
  $('#fb',m).onchange = e=>{ f.billing = e.target.value; A.render(); };
  $$('tbody tr[data-id]',m).forEach(tr=> tr.onclick = ()=> giftModal(Store.get('gift', tr.dataset.id)));
  $('#add',m) && ($('#add',m).onclick = ()=> giftModal());
  $('#cols',m) && ($('#cols',m).onclick = ()=> columnsModal('giftCols','Gifting columns'));
  $('#xls',m).onclick = ()=> exportXlsx(list.map(r=>({Client:clientName(r), 'Client type':r.clientType==='other'?'Other client':'Exhibitor / sponsor', Item:r.item||'', Quantity:num(r.qty)||'', 'Unit price':num(r.unit)||'', Branding:r.branding||'', Specs:r.specs||'',
    ...Object.fromEntries(xc.map(c=>[c, r.extra?.[c]||''])), Status:r.status||'', Delivery:r.delivery||'', Billing:r.billing||'', 'Amount (PKR)':num(r.amount)||'', 'Design file':r.designLink||'', Notes:r.notes||''})), 'Gifting', 'Solar-Storage-2027-Gifting.xlsx');
  $$('[data-inv]',m).forEach(b=> b.onclick = ()=>{ const r = Store.get('gift', b.dataset.inv); const name = clientName(r);
    A.openInvoice(r.brandId, {company: r.brandId ? (Store.get('brand',r.brandId)?.company || name) : name, brandName:name,
      items:[{title:`${r.qty||''} ${r.item||'Gift items'}`.trim(), desc:[r.branding, r.specs].filter(Boolean).join(' · '), amount:r.amount||''}], amount:String(r.amount||'')}); });
}
})();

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
  giftStatus: ['Artwork received','Sample approved','In production','Ready','Delivered']
};
const used = (kind, field, extra=[]) => [...new Set([...(extra||[]), ...Store.all(kind).map(r=>r[field]).filter(Boolean)])];
const dl = (id, list) => `<datalist id="${id}">${list.map(v=>`<option value="${esc(v)}">`).join('')}</datalist>`;
const clientName = r => r.clientType==='other' ? (r.clientName||'') : (Store.get('brand', r.brandId)?.name || r.clientName || '');
const S = () => A.S();
const cols = k => (S()[k]||[]);
const brandOptions = sel => A.brands().sort((a,b)=>a.name.localeCompare(b.name)).map(b=>`<option value="${esc(b.id)}" ${sel===b.id?'selected':''}>${esc(b.name)}${b.sponsor&&b.sponsor!=='None'?' ('+esc(b.sponsor)+' sponsor)':''} · H${esc(b.hall)}</option>`).join('');
const BILL = {'Paid':'Client pays','FOC (free)':'Free','Included in sponsorship':'In sponsorship'};
const billTag = b => !b ? '' : `<span class="tag ${b==='Paid'?'st-Confirmed':b.startsWith('FOC')?'Planned':'Diamond'}">${esc(BILL[b]||b)}</span>`;
const cur = r => A.curOf(r);
// Status of a booking. Until someone picks one it follows the booking: fully received = Payment done, partly received = Confirmed, on an invoice = Proposed, else Prospect
const STAGES = [['Prospect','Still talking'],['Proposed','Invoice sent'],['Confirmed','Client said yes'],['Payment done','Full amount received']];
const fullyPaid = r => num(r.amount)>0 && num(r.received)>=num(r.amount);
const stageOf = r => r.stage || (fullyPaid(r) ? 'Payment done' : num(r.received)>0 ? 'Confirmed' : r.invoiceId ? 'Proposed' : 'Prospect');
const isSure = r => ['Confirmed','Payment done'].includes(stageOf(r));   // only these count in the totals
window.bookingSure = isSure;
const stageTag = (st, n) => `<span class="tag st-${st.replace(' ','')}">${st}${n?` · ${n}`:''}</span>`;
const stageTags = list => { const c = STAGES.map(([v])=>[v, list.filter(r=>stageOf(r)===v).length]).filter(x=>x[1]); return c.map(([v,n])=>stageTag(v, c.length>1?n:0)).join(' '); };
const stageBtns = () => `<div class="fstat" role="group" aria-label="Status">${STAGES.map(([v,h])=>`<button type="button" data-st="${v}"><b>${v}</b><span>${h}</span></button>`).join('')}</div>`;
const stageCard = r => card('Status', `<input type="hidden" name="stage" value="${esc(r.stage||'')}">${stageBtns()}`);
const stageOpts = sel => STAGES.map(([v])=>`<option ${sel===v?'selected':''}>${v}</option>`).join('');
const markStage = (el, v) => $$('[data-st]',el).forEach(x=>{ const on = x.dataset.st===v; x.classList.toggle('on',on); x.setAttribute('aria-pressed',on); });
const onInvoice = r => r.stage==='Prospect' ? 'Proposed' : (r.stage||'');   // an invoice was made: no longer just a prospect
// totals of a list of bookings, rupees and dollars kept apart: amount, received, balance
const tot = (list, get) => A.sum2(list.map(r=>({currency:cur(r), a:get(r)})), x=>x.a);
const show = t => t.p && t.u ? money(t.pkr) : t.u ? money(t.u,'USD') : t.p ? money(t.p) : '';
const A_ = r => num(r.amount), R_ = r => num(r.received), B_ = r => num(r.amount)-num(r.received);
const moneyCells = list => { const a = tot(list,A_), r = tot(list,R_), b = tot(list,B_), has = a.pkr || r.pkr, neg = b.p<0 || b.u<0;
  const kinds = [...new Set(list.map(x=>x.billing).filter(x=>x && x!=='Paid'))].map(x=>BILL[x]||x);   // given free or part of a sponsorship
  return `<td class="num">${show(a)}${kinds.map(k=>`<div class="small muted">${esc(k)}</div>`).join('')}</td><td class="num">${show(r) || (has?'<span class="muted">0</span>':'')}</td><td class="num">${!has?'':b.p||b.u?(neg?`<span class="muted">${show({p:Math.abs(b.p),u:Math.abs(b.u),pkr:Math.abs(b.pkr)})} extra</span>`:`<span class="due">${show(b)}</span>`):'<span class="paid">Paid</span>'}</td>`; };
const MONEYH = '<th class="num">Amount</th><th class="num">Received</th><th class="num">Balance</th>';
// page summary, confirmed bookings only: how many on the left; amount, received, balance on the right with a bar for what has come in
const summary = (ic, count, one, many, list0, extra='') => { const list = list0.filter(isSure), n = count(list), rest = count(list0)-n, cl = new Set(list.map(clientName)).size;
  const word = `${n===1?one:many} confirmed`, facts = [n?`${cl} client${cl===1?'':'s'}`:'', rest>0?`${rest.toLocaleString()} not confirmed yet`:'', extra].filter(Boolean).join(' · '); const [a,r,b] = [A_,R_,B_].map(g=>tot(list,g)), pc = a.pkr>0 ? Math.max(0, Math.round(r.pkr/a.pkr*100)) : 0;
  const fig = (l, t, c) => `<div class="${c}"><span>${l}</span><b>${money(t.pkr)}</b><small>${money(t.usd,'USD')}</small></div>`;
  return `<section class="sumc"><div class="sum-n">${icon(ic)}<div><b>${n.toLocaleString()}</b><span>${word}</span><small>${facts}</small></div></div>
    <div class="sum-m"><div class="sum-f">${fig('Amount',a,'')}${fig('Received',r,'in')}${fig('Balance',b,'out')}</div><div class="sum-b" role="img" aria-label="${pc}% received"><i style="width:${Math.min(100,pc)}%"></i></div><small class="sum-p">${a.pkr ? `${pc}% received · confirmed bookings only` : n ? 'No amounts written on the confirmed bookings yet' : 'The total shows here when a booking is Confirmed or Payment done'}</small></div></section>`; };
// shares one received amount over several bookings: fills each one up, the last takes any extra
const spread = (total, amounts) => { let left = total; return amounts.map((a,i)=>{ const x = i===amounts.length-1 ? left : Math.min(left, a||0); left -= x; return x; }); };
const designTag = d => d ? `<span class="tag ${d==='Installed'||d==='Printed'?'st-Confirmed':d==='Removed'?'st-Lead':'st-Booked'}">${esc(d)}</span>` : '<span class="muted small">—</span>';

// ---- the booking form: who, how many, who pays. Everything else sits closed under "More details".
const card = (title, inner) => `<section class="fc"><h3>${title}</h3>${inner}</section>`;
const whoCard = (r, free) => card('Who is it for?', `<input id="who" list="dl-who" autocomplete="off" aria-label="Brand or client name" value="${esc(clientName(r))}" placeholder="${free?'Type the brand name, or leave empty if not booked yet':'Type the brand name'}"><datalist id="dl-who">${A.brands().sort((a,b)=>a.name.localeCompare(b.name)).map(b=>`<option value="${esc(b.name)}">`).join('')}</datalist><div id="whoS" class="small" aria-live="polite"></div>`);
const stepper = (name, v, label) => `<div class="stepper"><button type="button" data-step="-1" aria-label="Less">−</button><input name="${name}" value="${esc(v||'')}" inputmode="numeric" aria-label="${label}"><button type="button" data-step="1" aria-label="More">+</button></div>`;
const payCard = (r, label='Amount') => card('Who pays?', `<input type="hidden" name="billing" value="${esc(r.billing||'Paid')}">
  <div class="pick" role="group" aria-label="Who pays">${[['Paid','Client pays','Write the amount'],['FOC (free)','Free','We give it free'],['Included in sponsorship','In sponsorship','Part of the package']].map(([v,l,h])=>`<button type="button" data-bill="${v}"><b>${l}</b><span>${h}</span></button>`).join('')}</div>
  <div class="amt" id="amtRow"><label class="f"><span id="amtL">${label}</span><input name="amount" value="${esc(r.amount||'')}" inputmode="decimal" placeholder="0"></label><label class="f">Received so far<input name="received" value="${esc(r.received||'')}" inputmode="decimal" placeholder="0"></label><label class="f">Currency<select name="currency">${['PKR','USD'].map(c=>`<option ${cur(r)===c?'selected':''}>${c}</option>`).join('')}</select></label></div><div id="balS" class="balS" aria-live="polite"></div><div id="amtS" class="small muted"></div>`);
const moreCard = (r, top, key) => { const names = {route:'route', busNos:'bus numbers', type:'type', size:'size', from:'dates', design:'design', designLink:'design file', proof:'photos', notes:'notes', mapLink:'map', branding:'branding', specs:'specs', delivery:'delivery'};
  const has = [...new Set(Object.keys(names).filter(k=>r[k]).map(k=>names[k]))];
  return `<details class="fc more-d"><summary><h3>More details</h3><span>${has.length?'Filled: '+has.join(', '):'Optional'}</span></summary><div class="grid2">${top}
    <label class="f">From<input type="date" name="from" value="${esc(r.from||'')}"></label><label class="f">To<input type="date" name="to" value="${esc(r.to||'')}"></label>
    <label class="f">Design status<input name="design" list="dl-design" value="${esc(r.design||'')}" placeholder="choose or type">${dl('dl-design', DESIGN)}</label>
    <label class="f">Design file (Drive link)<input name="designLink" value="${esc(r.designLink||'')}" placeholder="https://"></label>
    ${cols(key).map(c=>`<label class="f">${esc(c)}<input name="x:${esc(c)}" value="${esc(r.extra?.[c]||'')}"></label>`).join('')}
    <label class="f wide">Photos / posted links (one per line)<textarea name="proof" style="min-height:56px">${esc(r.proof||'')}</textarea></label>
    <label class="f wide">Notes<textarea name="notes" style="min-height:56px">${esc(r.notes||'')}</textarea></label></div></details>`; };
const findBrand = (name, r) => { const n = name.trim().toLowerCase(); if(!n) return null; const own = r?.brandId && Store.get('brand', r.brandId); if(own && own.name.toLowerCase()===n) return own; return A.brands().find(b=>b.name.trim().toLowerCase()===n) || null; };
function wireForm(el, r, count){
  el.querySelector('.modal-b').classList.add('cards');
  const w = $('#who',el), bill = el.querySelector('[name=billing]'), a = el.querySelector('[name=amount]'), c = el.querySelector('[name=currency]'), rc = el.querySelector('[name=received]');
  const who = () => { const n = w.value.trim(), b = findBrand(n, r); $('#whoS',el).innerHTML = !n ? '' : b ? `<span class="okk">✓ ${esc(b.name)} is in your brand list${b.hall!=='Other'&&b.booths?` · Hall ${esc(b.hall)}, booth ${esc(b.booths)}`:''}</span>` : `<span class="muted">Not in your brand list. It will be saved as another client.</span>`; };
  const pay = () => { $$('[data-bill]',el).forEach(x=>{ const on = x.dataset.bill===bill.value; x.classList.toggle('on',on); x.setAttribute('aria-pressed',on); }); $('#amtRow',el).hidden = bill.value.startsWith('FOC');
    const free = $('#amtRow',el).hidden, bal = num(a.value)-num(rc.value); $('#balS',el).innerHTML = free || !(num(a.value)||num(rc.value)) ? '' : `<span>Balance</span><b class="${bal>0?'due':bal<0?'due':'paid'}">${bal>0?money(bal,c.value):bal<0?money(-bal,c.value)+' extra received':'Fully paid'}</b>`;
    const n = count ? count() : 1; $('#amtS',el).textContent = n>1 && num(a.value) && !$('#amtRow',el).hidden ? `${money(num(a.value)/n, c.value)} for each one` : ''; };
  const sg = el.querySelector('[name=stage]'), stage = () => markStage(el, stageOf({stage:sg.value, amount:a.value, received:rc.value, invoiceId:r.invoiceId}));
  $$('[data-st]',el).forEach(x=> x.onclick = ()=>{ sg.value = x.dataset.st; if(sg.value==='Payment done' && num(a.value) && num(rc.value)<num(a.value)) rc.value = a.value; pay(); stage(); });
  // status and money stay in step while typing
  [a,rc].forEach(i=> i.addEventListener('input', ()=>{ const full = fullyPaid({amount:a.value, received:rc.value}); if(full) sg.value = 'Payment done'; else if(sg.value==='Payment done' && num(a.value)) sg.value = 'Confirmed'; stage(); })); stage();
  if(w){ w.oninput = who; who(); }
  $$('[data-bill]',el).forEach(x=> x.onclick = ()=>{ bill.value = x.dataset.bill; if(bill.value.startsWith('FOC')) a.value = rc.value = ''; pay(); });
  $$('[data-step]',el).forEach(x=> x.onclick = ()=>{ const i = x.parentElement.querySelector('input'); i.value = Math.max(1, (num(i.value)||0) + +x.dataset.step); i.dispatchEvent(new Event('input',{bubbles:true})); });
  el.addEventListener('input', pay); el.addEventListener('change', pay); pay();
}
function readForm(el, r){
  const w = $('#who',el);
  if(w){ const n = w.value.trim(), b = findBrand(n, r); r.clientType = n && !b ? 'other' : 'brand'; r.brandId = b ? b.id : ''; r.clientName = n && !b ? n : ''; }
  $$('input[name],select[name],textarea[name]', el).forEach(i=>{
    if(i.name.startsWith('x:')){ (r.extra ||= {})[i.name.slice(2)] = i.value.trim(); return; }
    r[i.name] = i.value.trim();
  });
  return r;
}
const lock = el => { $$('input,select,textarea,.modal-b button', el).forEach(i=> i.disabled = true); };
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
  const kind = it.kind || (BUS_RE.test(text) ? 'bus' : OOH_RE.test(text) ? 'ooh' : '');   // lines made from a booking say what they are
  if(kind!=='bus' && kind!=='ooh') return null;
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
const FREE = {brandId:'', clientName:'', clientType:'brand', billing:'', stage:'', amount:'', received:'', from:'', to:'', design:'', invoiceId:'', invLine:'', invoiceNo:''};
async function syncInvoice(rec, remove=false){
  if(!rec || rec.type!=='invoice') return {bus:0, ooh:0};
  const d = rec.data||{}, no = d.number||'', lines = remove ? [] : (d.items||[]).map(lineInfo);
  if(!remove && Store.all('doc').some(x=>x.type==='invoice' && x.id!==rec.id && (x.data?.replaces||[]).includes(rec.id))) return {bus:0, ooh:0};   // a newer invoice took over these bookings
  const from = new Set(d.fromBookings||[]), norm = x => String(x||'').trim().toLowerCase();
  const same = (r, c) => c.brandId ? r.brandId===c.brandId || norm(r.clientName)===norm(Store.get('brand',c.brandId)?.name) : !!norm(c.clientName) && norm(clientName(r))===norm(c.clientName);
  const mine = (kind, info) => { const c = clientFor(info, rec); return Store.all(kind).filter(r=> r.invoiceId!==rec.id && same(r,c) && (from.has(r.id) || !r.invoiceId)); };
  const letGo = async (kind, r) => Store.save(kind, {...r, invoiceId:'', invLine:'', invoiceNo:'', own:false}, true);
  let nb = 0, no2 = 0;
  // gifting orders are only linked to the invoice, their figures are not changed
  const hasGift = !remove && (d.items||[]).some(it=>it.kind==='gift');
  for(const r of Store.all('gift')){ if(hasGift && from.has(r.id)){ if(r.invoiceId!==rec.id || r.invoiceNo!==no) await Store.save('gift', {...r, stage:onInvoice(r), invoiceId:rec.id, invoiceNo:no}, true); } else if(r.invoiceId===rec.id) await letGo('gift', r); }
  // buses: one booking per invoice line
  const myBus = Store.all('bus').filter(r=>r.invoiceId===rec.id);
  for(const [i, info] of lines.entries()){ if(!info || info.kind!=='bus') continue;
    const typed = mine('bus', info), hit = myBus.find(x=>+x.invLine===i), own = hit ? null : typed.find(x=>from.has(x.id)) || typed.find(x=>!info.count || num(x.buses)===info.count);
    const r = hit || (own ? {...own, own:true} : {id:Store.uid(), city:'Lahore'});
    Object.assign(r, clientFor(info, rec), {buses: String(info.count||r.buses||''), billing: r.billing||'Paid', stage: onInvoice(r), amount: info.amount||r.amount||'', currency: d.currency||'PKR', invoiceId: rec.id, invLine: i, invoiceNo: no,
      type: r.type || (info.count ? '' : info.text), notes: r.notes || `From invoice ${no}`});
    await Store.save('bus', r, true); nb++;
  }
  for(const r of myBus) if(!lines[+r.invLine] || lines[+r.invLine].kind!=='bus') await (r.own ? letGo('bus', r) : Store.remove('bus', r.id));
  // OOH: book as many sites as the line says, using free sites first, else "to be assigned" rows
  const myOoh = Store.all('ooh').filter(r=>r.invoiceId===rec.id);
  for(const [i, info] of lines.entries()){ if(!info || info.kind!=='ooh') continue;
    const have = myOoh.filter(r=>+r.invLine===i), want = info.count || 1, per = info.amount ? String(Math.round(num(info.amount)/want)) : '';
    const book = {...clientFor(info, rec), ...(per?{amount: per}:{}), currency: d.currency||'PKR', invoiceId: rec.id, invLine: i, invoiceNo: no};
    for(const r of have.slice(want)){ if(r.own) await letGo('ooh', r); else if(r.placeholder) await Store.remove('ooh', r.id); else { Object.assign(r, FREE); await Store.save('ooh', r, true); } }
    const keep = have.slice(0, want);
    for(const r of keep){ Object.assign(r, book, {billing:r.billing||'Paid', stage:onInvoice(r)}); await Store.save('ooh', r, true); }
    let need = want - keep.length;
    for(const r of mine('ooh', info).sort((a,b)=>from.has(b.id)-from.has(a.id))){ if(need<=0) break; await Store.save('ooh', {...r, ...book, billing:r.billing||'Paid', stage:onInvoice(r), own:true}, true); need--; }
    for(const r of Store.all('ooh').filter(r=>!isBooked(r) && !r.placeholder).sort((a,b)=>String(a.code||'').localeCompare(String(b.code||''),undefined,{numeric:true}))){
      if(need<=0) break; Object.assign(r, book, {billing:'Paid'}); await Store.save('ooh', r, true); need--; }
    for(let k=0; k<need; k++){ const n = keep.length + (want - keep.length - need) + k + 1;
      await Store.save('ooh', {id:Store.uid(), code:`INV${no}-${i+1}.${n}`, location:'To be assigned', city:'Lahore', placeholder:true, billing:'Paid', ...book}, true); }
    no2 += want;
  }
  for(const r of myOoh) if(!lines[+r.invLine] || lines[+r.invLine].kind!=='ooh'){ if(r.own) await letGo('ooh', r); else if(r.placeholder) await Store.remove('ooh', r.id); else { Object.assign(r, FREE); await Store.save('ooh', r, true); } }
  return {bus:nb, ooh:no2};
}
window.syncInvoiceBookings = syncInvoice;
window.invoiceLineKind = it => it.kind==='gift' ? 'gift' : lineInfo(it)?.kind || '';   // 'bus' / 'ooh' / '' (booth, sponsorship, other)
async function syncAll(){
  let b = 0, o = 0; for(const rec of Store.all('doc').filter(x=>x.type==='invoice')){ const r = await syncInvoice(rec); b += r.bus; o += r.ooh; }
  toast(`Updated from invoices: ${b} bus line${b===1?'':'s'}, ${o} OOH site${o===1?'':'s'}`); A.render();
}

// ================= OOH =================
const NOLOC = 'To be assigned', noLoc = r => !r.location || r.location===NOLOC;
function siteModal(site, pre){
  const isNew = !site; const r = site ? structuredClone(site) : {id:Store.uid(), code:'', city:'Lahore', clientType:'brand', ...(pre||{})};
  const ed = A.can('ooh');
  const lst = (n, l, opts, ph='') => `<label class="f">${l}<input name="${n}" list="dl-${n}" value="${esc(r[n]||'')}" placeholder="${ph}">${dl('dl-'+n, opts)}</label>`;
  modal({title: isNew ? 'Add billboards' : `Billboard${clientName(r)?' · '+clientName(r):''}`, body:
    whoCard(r, true) + (isNew ? card('How many billboards?', `${stepper('count','1','Number of billboards')}
      <label class="f">Where are they? One location per line. Leave empty if not decided yet.<textarea id="locs" style="min-height:64px" placeholder="Mall Road near Charing Cross&#10;Canal Road near Thokar"></textarea></label>`)
      : card('Where is it?', `<input name="location" aria-label="Location" value="${esc(noLoc(r)?'':r.location)}" placeholder="Not decided yet. Write the location here">`))
    + stageCard(r) + payCard(r, isNew ? 'Total amount for all of them' : 'Amount for this billboard')
    + moreCard(r, `${isNew?'':`<label class="f">Site code<input name="code" value="${esc(r.code||'')}"></label>`}${lst('city','City',used('ooh','city',DEF.city))}${lst('type','Type',used('ooh','type',DEF.oohType),'choose or type')}${lst('size','Size',used('ooh','size',DEF.oohSize),'e.g. 20 x 10 ft')}
      ${lst('light','Lighting',used('ooh','light',DEF.oohLight))}<label class="f">Faces / sides<input name="faces" value="${esc(r.faces||'')}" inputmode="numeric" placeholder="1"></label>
      <label class="f">Google Maps link<input name="mapLink" value="${esc(r.mapLink||'')}" placeholder="https://maps.google.com/…"></label><label class="f">Site photo (link)<input name="photo" value="${esc(r.photo||'')}" placeholder="https://"></label>`, 'oohCols'),
    foot: ed ? `${isNew?'':`<button class="btn danger left" id="del">${icon('trash')}Delete</button>${isBooked(r)?'<button class="btn" id="free">Remove client</button>':''}`}<button class="btn pri" id="ok">Save</button>` : '',
    onMount(el, close){
      const cnt = () => Math.max(1, Math.min(200, Math.round(num(el.querySelector('[name=count]')?.value)) || 1));
      wireForm(el, r, isNew ? cnt : null); if(!ed) lock(el);
      const lo = $('#locs',el); if(lo) lo.addEventListener('input', ()=>{ const n = lo.value.split('\n').filter(x=>x.trim()).length, i = el.querySelector('[name=count]'); if(n>num(i.value)) i.value = n; });
      $('#ok',el)?.addEventListener('click', async e=>{ readForm(el, r); if(!isNew){ if(!r.location) r.location = NOLOC; await Store.save('ooh', r); close(); toast('Saved'); return; }
        e.target.disabled = true; const n = cnt(), locs = lo.value.split('\n').map(x=>x.trim()).filter(Boolean), tot = num(r.amount), per = tot ? Math.floor(tot/n) : 0, parts = Array.from({length:n},(_,i)=> tot ? (i ? per : tot-per*(n-1)) : 0), got = spread(num(r.received), parts); delete r.count;
        if(!isBooked(r) && !locs.length){ e.target.disabled = false; toast('Write who it is for, or at least one location'); return; }
        const top = Math.max(0, ...Store.all('ooh').map(x=>+(String(x.code||'').match(/^SITE-(\d+)$/)||[])[1]||0));
        for(let i=0;i<n;i++) await Store.save('ooh', {...structuredClone(r), id:Store.uid(), code:'SITE-'+String(top+i+1).padStart(3,'0'), location:locs[i]||NOLOC, amount: tot ? String(parts[i]) : '', received: got[i] ? String(got[i]) : '', billing:isBooked(r)?r.billing:'', stage:isBooked(r)?r.stage:''}, i<n-1);
        close(); toast(`${n} billboard${n>1?'s':''} saved`); });
      $('#free',el)?.addEventListener('click', async ()=>{ Object.assign(r, {brandId:'', clientName:'', clientType:'brand', billing:'', stage:'', amount:'', received:'', from:'', to:'', design:''}); await Store.save('ooh', r); close(); toast('Client removed. The site is available again'); });
      $('#del',el)?.addEventListener('click', async ()=>{ if(await confirmBox('Delete this billboard?')){ await Store.remove('ooh', r.id); close(); } });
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
  const st = A.state; const f = st.ooh ||= {q:'', status:'', type:'', city:'', client:'', sel:new Set()}, view = st.oohView || 'client';
  const all = Store.all('ooh').sort((a,b)=>String(a.code||'').localeCompare(String(b.code||''), undefined, {numeric:true}) || String(a.location||'').localeCompare(String(b.location||'')));
  const q = f.q.toLowerCase(); if(view==='client'){ f.type = f.city = ''; if(['available','booked'].includes(f.status)) f.status = ''; }
  const list = all.filter(r=> (!f.status || (f.status==='available' ? !isBooked(r) : isBooked(r) && (f.status==='booked' || stageOf(r)===f.status))) && (!f.type||r.type===f.type) && (!f.city||r.city===f.city)
    && (!f.client || (f.client==='__other' ? r.clientType==='other' && isBooked(r) : r.brandId===f.client))
    && (!q || `${r.code} ${r.location} ${r.city} ${r.type} ${r.size} ${clientName(r)} ${Object.values(r.extra||{}).join(' ')}`.toLowerCase().includes(q)));
  const booked = all.filter(isBooked);
  const ed = A.can('ooh'), xc = cols('oohCols');
  // per-client summary
  const byClient = {}; booked.forEach(r=>{ const k = r.clientType==='other' ? 'o:'+r.clientName : 'b:'+r.brandId; (byClient[k] ||= {name:clientName(r), brandId:r.brandId, sites:[], amount:0, cur:cur(r)}); byClient[k].sites.push(r); byClient[k].amount += num(r.amount); });
  const clients = Object.values(byClient).sort((a,b)=>b.sites.length-a.sites.length);
  const open = all.filter(r=>isBooked(r) && noLoc(r)).length, cl = clients.filter(c=>(!f.status || c.sites.some(r=>stageOf(r)===f.status))).filter(c=>!q || `${c.name} ${c.sites.map(x=>x.location).join(' ')}`.toLowerCase().includes(q));
  m.innerHTML = A.topbar('OOH / Billboards', menu(`<button id="xls">Download Excel</button>${ed?`<button id="syncinv">Update from invoices</button><button id="imp">Import a list (Excel)</button><button id="bulk">Paste many sites</button><button id="cols">Add my own columns</button>`:''}`)+(ed?`<button class="btn pri" id="add">${icon('plus')}Add billboards</button>`:'')) +
  summary('board', l=>l.length, 'billboard', 'billboards', booked) + `
  <div class="xtabs"><button data-ov="client" class="${view==='client'?'on':''}">By client <em>${clients.length}</em></button><button data-ov="site" class="${view==='site'?'on':''}">All sites <em>${all.length}</em></button></div>
  <div class="xbar"><input type="search" id="q" placeholder="Search client or location" value="${esc(f.q)}">
    ${view==='site'?`<select id="fs" aria-label="Status"><option value="">All sites</option><option value="available" ${f.status==='available'?'selected':''}>Available</option><option value="booked" ${f.status==='booked'?'selected':''}>All booked</option>${stageOpts(f.status)}</select>
    ${some(all,'type')?`<select id="ft" aria-label="Type"><option value="">All types</option>${used('ooh','type').map(t=>`<option ${f.type===t?'selected':''}>${esc(t)}</option>`).join('')}</select>`:''}
    ${used('ooh','city').length>1?`<select id="fc" aria-label="City"><option value="">All cities</option>${used('ooh','city').map(t=>`<option ${f.city===t?'selected':''}>${esc(t)}</option>`).join('')}</select>`:''}`:`<select id="fs" aria-label="Status"><option value="">All statuses</option>${stageOpts(f.status)}</select>`}
    ${open?`<span class="warn small">${open} billboard${open>1?'s have':' has'} no location yet</span>`:''}</div>
  ${view==='client' ? `<div class="tbl-wrap"><table class="t xt oc"><thead><tr><th>Client</th><th>Billboards</th><th>Locations</th><th>Status</th>${MONEYH}<th class="num">Invoice</th></tr></thead><tbody>
    ${cl.map(c=>{ const i = clients.indexOf(c), w = c.sites.filter(x=>!noLoc(x)), left = c.sites.length-w.length; return `<tr data-c="${i}" style="cursor:pointer"><td class="bname">${esc(c.name)}</td><td><b>${c.sites.length}</b></td><td>${w.slice(0,2).map(x=>esc(x.location)).join('<br>')}${w.length>2?`<br>+ ${w.length-2} more`:''}${left?`<div class="muted">${w.length?left+' not':'Not'} decided yet</div>`:''}</td><td>${stageTags(c.sites)}</td>${moneyCells(c.sites)}
      <td class="num" onclick="event.stopPropagation()">${invCell(c.sites, i)}</td></tr>`; }).join('') || '<tr><td colspan="8"><div class="empty">No billboards booked yet.</div></td></tr>'}</tbody></table></div>`
  : `<div class="tbl-wrap"><table class="t xt"><thead><tr>${ed?'<th><input type="checkbox" id="selall" aria-label="Select all"></th>':''}<th>Location</th><th>Client</th>${some(list,'type')?'<th>Type</th>':''}${some(list,'size')?'<th>Size</th>':''}${xc.map(c=>`<th>${esc(c)}</th>`).join('')}${some(list,'from')?'<th>Dates</th>':''}${some(list,'design')?'<th>Design</th>':''}<th>Status</th>${MONEYH}</tr></thead><tbody>
  ${list.map(r=>`<tr data-id="${esc(r.id)}" style="cursor:pointer">${ed?`<td onclick="event.stopPropagation()"><input type="checkbox" data-sel="${esc(r.id)}" aria-label="Select" ${f.sel.has(r.id)?'checked':''}></td>`:''}
    <td>${noLoc(r)?'<span class="muted">Not decided yet</span>':`<b>${esc(r.location)}</b>`}${safeUrl(r.mapLink)?` <a class="small" href="${esc(safeUrl(r.mapLink))}" target="_blank" rel="noopener" onclick="event.stopPropagation()">map</a>`:''}<div class="small muted">${esc([r.code,r.city].filter(Boolean).join(' · '))}</div></td>
    <td>${isBooked(r)?`<span class="bname">${esc(clientName(r))}</span>`:'<span class="tag st-Confirmed">Available</span>'}</td>${some(list,'type')?`<td>${esc(r.type||'')}</td>`:''}${some(list,'size')?`<td style="white-space:nowrap">${esc(r.size||'')}</td>`:''}
    ${xc.map(c=>`<td>${esc(r.extra?.[c]||'')}</td>`).join('')}${some(list,'from')?`<td style="white-space:nowrap">${r.from?esc(fmtShort(r.from)):''}${r.to?' – '+esc(fmtShort(r.to)):''}</td>`:''}${some(list,'design')?`<td>${designTag(r.design)}</td>`:''}<td>${isBooked(r)?stageTag(stageOf(r)):''}</td>${moneyCells([r])}</tr>`).join('') || `<tr><td colspan="${12+xc.length}"><div class="empty">No sites match.</div></td></tr>`}
  </tbody></table></div><div id="oselbar"></div>`}`;
  A.wireTop(m); $('#syncinv',m) && ($('#syncinv',m).onclick = syncAll);
  const rer = id => { const pos = $('#'+id,m)?.selectionStart; A.render(); const i = $('#'+id); if(i){ i.focus(); try{ i.setSelectionRange(pos,pos); }catch(_){} } };
  $('#q',m).oninput = e=>{ f.q = e.target.value; rer('q'); };
  f.client = '';
  [['fs','status'],['ft','type'],['fc','city']].forEach(([id,k])=> $('#'+id,m) && ($('#'+id,m).onchange = e=>{ f[k] = e.target.value; A.render(); }));
  $$('[data-ov]',m).forEach(b=> b.onclick = ()=>{ st.oohView = b.dataset.ov; f.sel.clear(); A.render(); });
  $$('tr[data-c]',m).forEach(tr=> tr.onclick = ()=>{ const c = clients[+tr.dataset.c]; window.Bookings.open('ooh', c.sites, c.name, c.brandId?{brandId:c.brandId}:{clientType:'other', clientName:c.name}); });
  $$('tbody tr[data-id]',m).forEach(tr=> tr.onclick = ()=> siteModal(Store.get('ooh', tr.dataset.id)));
  $('#add',m) && ($('#add',m).onclick = ()=> siteModal());
  $('#bulk',m) && ($('#bulk',m).onclick = bulkAddModal);
  $('#imp',m) && ($('#imp',m).onclick = importModal);
  $('#cols',m) && ($('#cols',m).onclick = ()=> columnsModal('oohCols','OOH columns'));
  $('#xls',m).onclick = ()=> exportXlsx(list.map(r=>({'Site code':r.code||'', Location:r.location||'', City:r.city||'', Type:r.type||'', Size:r.size||'', Faces:r.faces||'', Lighting:r.light||'',
    ...Object.fromEntries(xc.map(c=>[c, r.extra?.[c]||''])), Status:isBooked(r)?stageOf(r):'Available', 'Booked by':clientName(r), 'Who pays':BILL[r.billing]||r.billing||'', Amount:num(r.amount)||'', Received:num(r.received)||'', Balance:num(r.amount)||num(r.received)?B_(r):'', Currency:num(r.amount)?cur(r):'', From:r.from||'', To:r.to||'',
    'Design status':r.design||'', 'Design file':r.designLink||'', 'Map link':r.mapLink||'', Notes:r.notes||''})), 'OOH sites', `Solar-Storage-2027-OOH-sites.xlsx`);
  wireSee(m); $$('[data-inv]',m).forEach(b=> b.onclick = ()=> makeInvoice(clients[+b.dataset.inv].sites[0], 'ooh'));
  // select several available sites and book them together
  const selbar = () => { const el = $('#oselbar',m); if(!el) return; const ids = [...f.sel].filter(id=>Store.get('ooh',id));
    if(!ids.length){ el.innerHTML=''; return; }
    el.innerHTML = `<div class="selbar"><b>${ids.length} site${ids.length>1?'s':''} selected</b><span class="spacer"></span><button class="btn sun sm" id="bk">Book for…</button><button class="btn sm" id="fr">Mark available</button><button class="btn sm" id="sc">Clear</button></div>`;
    $('#sc',el).onclick = ()=>{ f.sel.clear(); A.render(); };
    $('#fr',el).onclick = async ()=>{ for(const id of ids){ const r = Store.get('ooh',id); Object.assign(r,{brandId:'',clientName:'',clientType:'brand',billing:'',stage:'',amount:'',received:'',from:'',to:'',design:''}); await Store.save('ooh', r, true); } f.sel.clear(); A.render(); toast('Sites marked available'); };
    $('#bk',el).onclick = ()=> modal({title:`Book ${ids.length} billboard${ids.length>1?'s':''}`, body: whoCard({}) + stageCard({}) + payCard({}, 'Total amount for all of them'), foot:`<button class="btn pri" id="ok">Book</button>`,
      onMount(mel, close){ wireForm(mel, {}, ()=>ids.length);
        $('#ok',mel).onclick = async ()=>{ const b = readForm(mel, {}); if(!b.brandId && !b.clientName){ toast('Write who they are for'); return; } const tot = num(b.amount), per = Math.floor(tot/ids.length), parts = ids.map((_,i)=> tot ? (i ? per : tot-per*(ids.length-1)) : 0), got = spread(num(b.received), parts);
          for(const [i,id] of ids.entries()) await Store.save('ooh', {...Store.get('ooh',id), ...b, amount: tot ? String(parts[i]) : '', received: got[i] ? String(got[i]) : ''}, true);
          f.sel.clear(); close(); A.render(); toast('Booked'); }; }});
  };
  $$('[data-sel]',m).forEach(c=> c.onchange = ()=>{ c.checked ? f.sel.add(c.dataset.sel) : f.sel.delete(c.dataset.sel); selbar(); });
  $('#selall',m) && ($('#selall',m).onchange = e=>{ list.forEach(r=> e.target.checked ? f.sel.add(r.id) : f.sel.delete(r.id)); A.render(); });
  selbar();
}

// everything one client has of one kind; billboard locations can be filled in right here
function listModal(kind, ids, name, pre){
  const rows = () => ids.map(id=>Store.get(kind,id)).filter(Boolean), l = rows(), ed = A.can('ooh'), edit = {bus:busModal, ooh:siteModal, gift:giftModal}[kind], word = {bus:'Buses', ooh:'Billboards', gift:'Gifting'}[kind];
  const one = new Set(l.map(cur)).size===1, c0 = one ? cur(l[0]) : '', total = l.reduce((t,r)=>t+A_(r),0), got0 = l.reduce((t,r)=>t+R_(r),0), pay = one && (total||got0);
  let pick = '', all0 = new Set(l.map(stageOf)); modal({title:`${name} · ${word}`, body:`${stageBtns()}${all0.size>1?`<p class="small muted" style="margin:0">Now: ${stageTags(l)} Pick one to set it for all of them.</p>`:''}${pay?`<div class="lpay"><div><span>Amount</span><b>${money(total,c0)}</b></div><label class="f">Received so far<input id="lrec" value="${got0||''}" inputmode="decimal" placeholder="0" ${ed?'':'disabled'}></label><div><span>Balance</span><b id="lbal"></b></div></div>`:''}${kind==='ooh'&&ed?'<p class="small muted" style="margin:0">Write the locations here, then Save.</p>':''}<div class="blist">${l.map((r,i)=>`<div><span class="bn">${i+1}</span>${kind==='ooh'?`<input data-loc="${esc(r.id)}" aria-label="Location of billboard ${i+1}" value="${esc(noLoc(r)?'':r.location)}" placeholder="Location not decided yet" ${ed?'':'disabled'}>`:`<b>${kind==='bus'?`${esc(r.buses||'?')} buses`:`${esc(r.qty||'')} ${esc(r.item||'items')}`}</b>`}${all0.size>1?stageTag(stageOf(r)):''}<span class="ba">${A_(r)?money(r.amount,cur(r)):billTag(r.billing)}</span><button class="btn sm" data-e="${esc(r.id)}">${ed?'Edit':'Open'}</button></div>`).join('')}</div>`,
    foot: ed ? `<button class="btn left" id="addm">${icon('plus')}Add more</button><button class="btn pri" id="ok">Save</button>` : '',
    onMount(el, close){
      const rec = $('#lrec',el), bal = () => { if(!rec) return; const x = total-num(rec.value), b = $('#lbal',el); b.textContent = x>0 ? money(x,c0) : x<0 ? money(-x,c0)+' extra' : 'Fully paid'; b.className = x ? 'due' : 'paid'; }; const now = all0.size===1 ? [...all0][0] : ''; markStage(el, now); if(!ed) lock(el);
      if(rec){ rec.oninput = ()=>{ bal(); if(total && num(rec.value)>=total) pick = 'Payment done'; else if((pick||now)==='Payment done') pick = 'Confirmed'; else if(num(rec.value)===got0 && pick==='Payment done') pick = ''; markStage(el, pick||now); }; bal(); }
      $$('[data-st]',el).forEach(x=> x.onclick = ()=>{ pick = x.dataset.st; if(rec && pick==='Payment done' && total && num(rec.value)<total){ rec.value = total; bal(); } markStage(el, pick); });
      $$('[data-e]',el).forEach(b=> b.onclick = ()=>{ close(); edit(Store.get(kind, b.dataset.e)); });
      $('#addm',el) && ($('#addm',el).onclick = ()=>{ close(); edit(null, pre); });
      $('#ok',el) && ($('#ok',el).onclick = async ()=>{ let n = 0; const paid = rec && num(rec.value)!==got0, share = paid ? spread(num(rec.value), l.map(A_)) : [];
        for(const [i,r0] of l.entries()){ const r = Store.get(kind, r0.id); if(!r) continue; const up = {}, li = [...$$('[data-loc]',el)].find(x=>x.dataset.loc===r.id);
          if(li && r.location!==(li.value.trim()||NOLOC)) up.location = li.value.trim()||NOLOC; if(paid && share[i]!==R_(r)) up.received = share[i] ? String(share[i]) : ''; if(pick && r.stage!==pick) up.stage = pick;
          if(Object.keys(up).length){ await Store.save(kind, {...r, ...up}, true); n++; } }
        close(); A.render(); toast(n?'Saved':'Nothing changed'); });
    }});
}
window.Bookings = { add:(kind, pre)=> ({bus:busModal, ooh:siteModal, gift:giftModal})[kind](null, pre), open:(kind, list, name, pre)=> list.length===1 ? ({bus:busModal, ooh:siteModal, gift:giftModal})[kind](list[0]) : listModal(kind, list.map(r=>r.id), name, pre) };
const menu = inner => `<details class="menu"><summary class="btn">More</summary><div>${inner}</div></details>`;
const some = (list, k) => list.some(r=>r[k]);


// the invoice(s) a client's bookings are on; the same invoice shows on Buses, OOH and Gifting when it covers them all
const KN = {bus:'Buses', ooh:'OOH', gift:'Gifting'};
const invOf = list => [...new Set(list.map(r=>r.invoiceId).filter(Boolean))].map(id=>Store.get('doc',id)).filter(Boolean);
const covers = doc => { const k = new Set((doc.data?.items||[]).map(it=>lineInfo(it)?.kind).filter(Boolean)); if((doc.data?.items||[]).some(it=>it.kind==='gift')) k.add('gift'); return ['bus','ooh','gift'].filter(x=>k.has(x)); };
const invCell = (list, key) => { if(!A.can('docs')) return ''; const inv = invOf(list);
  return `<div class="invc">${inv.map(d=>{ const c = covers(d); return `<button class="btn sm inv" data-see="${esc(d.id)}" title="Open invoice ${esc(d.data?.number||'')}">${icon('doc')}Invoice ${esc(d.data?.number||'')}${c.length>1?`<small>${c.map(x=>KN[x]).join(' + ')}</small>`:''}</button>`; }).join('')}<button class="btn sm ${inv.length?'ghost':''}" data-inv="${esc(key)}" ${inv.length?'title="Make a new invoice" aria-label="Make a new invoice"':''}>${inv.length?'+ New':'Make invoice'}</button></div>`; };
const wireSee = m => $$('[data-see]',m).forEach(b=> b.onclick = ()=> A.viewItem('doc', b.dataset.see));
// one invoice for everything a client has: tick what goes on it
function makeInvoice(rec, kind){
  const name = clientName(rec), who = String(name).trim().toLowerCase(), all = k => Store.all(k).filter(r=> isBooked(r) && String(clientName(r)).trim().toLowerCase()===who);
  const pick = k => { const l = all(k), open = l.filter(r=>!invOf([r]).length); return open.length ? open : l; };
  const have = ['bus','ooh','gift'].map(k=>({k, l:pick(k)})).filter(x=>x.l.length), c0 = cur(pick(kind)[0]||rec);
  const go = kinds => { const items = [], ids = [], old = new Set();
    for(const {k,l} of have.filter(x=>kinds.includes(x.k))){ l.forEach(r=>{ ids.push(r.id); if(r.invoiceId) old.add(r.invoiceId); });
      const v = r => { const c = cur(r), n = A_(r); return c===c0 ? n : Math.round(A.sum2([{currency:c, a:n}], x=>x.a)[c0==='USD'?'usd':'pkr']); }, sum = x => { const t = x.reduce((a,r)=>a+v(r),0); return t ? String(t) : ''; };
      if(k==='bus') l.forEach(r=> items.push({kind:'bus', title:`${r.buses||''} BUSES`.trim(), desc:[r.type, r.route].filter(Boolean).join(' · '), amount:sum([r])}));
      if(k==='ooh') items.push({kind:'ooh', title:`${l.length} Billboard${l.length>1?'s':''} (Main sites)`, desc:l.filter(r=>!noLoc(r)).map(r=>[r.location, r.city, r.size].filter(Boolean).join(' · ')).slice(0,6).join('\n'), amount:sum(l)});
      if(k==='gift') l.forEach(r=> items.push({kind:'gift', title:`${r.qty||''} ${r.item||'Gift items'}`.trim(), desc:[r.branding, r.specs].filter(Boolean).join(' · '), amount:sum([r])})); }
    const b = rec.brandId ? Store.get('brand', rec.brandId) : null, total = items.reduce((t,x)=>t+num(x.amount),0);
    A.openInvoice(b ? b.id : '', {company: b?.company || name, brandName:name, items, currency:c0, amount: total ? String(total) : '', fromBookings:ids, replaces:[...old]}); };
  if(have.length<2) return go([kind]);
  modal({title:`New invoice for ${name}`, narrow:true, body:`<p style="margin:0">What should be on this invoice?</p><div class="ichk">${have.map(({k,l})=>`<label><input type="checkbox" value="${k}" ${k===kind||l.some(r=>!invOf([r]).length)||invOf(all(kind)).length?'checked':''}><span><b>${KN[k]}</b><small>${k==='ooh'?`${l.length} billboard${l.length>1?'s':''}`:k==='bus'?`${l.reduce((t,r)=>t+num(r.buses),0)} buses`:`${l.reduce((t,r)=>t+num(r.qty),0).toLocaleString()} items`}${invOf(l).length?` · already on invoice ${esc(invOf(l).map(d=>d.data?.number).join(', '))}`:''}</small></span><b>${show(tot(l,A_))||'No amount'}</b></label>`).join('')}</div>`,
    foot:`<button class="btn pri" id="ok">Make invoice</button>`, onMount(el, close){ $('#ok',el).onclick = ()=>{ const k = $$('.ichk input:checked',el).map(i=>i.value); if(!k.length){ toast('Tick at least one'); return; } close(); go(k); }; }});
}

// ================= BUSES =================
function busModal(bus, pre){
  const isNew = !bus; const r = bus ? structuredClone(bus) : {id:Store.uid(), clientType:'brand', buses:'3', city:'Lahore', ...(pre||{})};
  const ed = A.can('ooh');
  modal({title: isNew ? 'Add buses' : 'Buses · '+clientName(r), body:
    whoCard(r) + card('How many buses?', stepper('buses', r.buses, 'Number of buses')) + stageCard(r) + payCard(r, 'Total amount for these buses')
    + moreCard(r, `<label class="f">City<input name="city" list="dl-bcity" value="${esc(r.city||'')}">${dl('dl-bcity', used('bus','city',DEF.city))}</label>
      <label class="f">Branding type<input name="type" list="dl-btype" value="${esc(r.type||'')}" placeholder="choose or type">${dl('dl-btype', used('bus','type',DEF.busType))}</label>
      <label class="f">Route<input name="route" value="${esc(r.route||'')}" placeholder="e.g. Metro / Orange Line"></label>
      <label class="f">Bus numbers<input name="busNos" value="${esc(r.busNos||'')}" placeholder="e.g. LES-1234, LES-5678"></label>`, 'busCols'),
    foot: ed ? `${isNew?'':`<button class="btn danger left" id="del">${icon('trash')}Delete</button>`}<button class="btn pri" id="ok">Save</button>` : '',
    onMount(el, close){
      wireForm(el, r, ()=> num(el.querySelector('[name=buses]').value)); if(!ed) lock(el);
      $('#ok',el)?.addEventListener('click', async ()=>{ readForm(el, r); if(!r.brandId && !r.clientName){ toast('Write who the buses are for'); $('#who',el).focus(); return; } await Store.save('bus', r); close(); toast('Saved'); });
      $('#del',el)?.addEventListener('click', async ()=>{ if(await confirmBox('Delete this bus booking?')){ await Store.remove('bus', r.id); close(); } });
    }});
}
function viewBuses(m){
  const f = A.state.bus ||= {q:'', stage:''};
  const all = Store.all('bus').sort((a,b)=>clientName(a).localeCompare(clientName(b)));
  const q = f.q.toLowerCase();
  const list = all.filter(r=> (!f.stage || stageOf(r)===f.stage) && (!q || `${clientName(r)} ${r.type} ${r.city} ${r.route} ${r.busNos} ${Object.values(r.extra||{}).join(' ')}`.toLowerCase().includes(q)));
  const xc = cols('busCols'), ed = A.can('ooh');
  m.innerHTML = A.topbar('Buses', menu(`<button id="xls">Download Excel</button>${ed?`<button id="syncinv">Update from invoices</button><button id="cols">Add my own columns</button>`:''}`)+(ed?`<button class="btn pri" id="add">${icon('plus')}Add buses</button>`:'')) +
  summary('bus', l=>l.reduce((t,r)=>t+num(r.buses),0), 'bus', 'buses', all) + `
  <div class="xbar"><input type="search" id="q" placeholder="Search client" value="${esc(f.q)}">
    <select id="fb" aria-label="Status"><option value="">All statuses</option>${stageOpts(f.stage)}</select>
    <span class="muted small">${list.reduce((t,r)=>t+num(r.buses),0)} buses</span></div>
  <div class="tbl-wrap"><table class="t xt"><thead><tr><th>Client</th><th>Buses</th>${some(list,'type')?'<th>Type</th>':''}${some(list,'route')?'<th>Route</th>':''}${some(list,'busNos')?'<th>Bus numbers</th>':''}${xc.map(c=>`<th>${esc(c)}</th>`).join('')}${some(list,'from')?'<th>Dates</th>':''}${some(list,'design')?'<th>Design</th>':''}<th>Status</th>${MONEYH}<th class="num">Invoice</th></tr></thead><tbody>
  ${list.map(r=>`<tr data-id="${esc(r.id)}" style="cursor:pointer"><td><span class="bname">${esc(clientName(r))}</span></td><td><b>${esc(r.buses||'')}</b> <span class="muted">${esc(r.city||'')}</span></td>${some(list,'type')?`<td>${esc(r.type||'')}</td>`:''}${some(list,'route')?`<td>${esc(r.route||'')}</td>`:''}${some(list,'busNos')?`<td>${esc(r.busNos||'')}</td>`:''}
    ${xc.map(c=>`<td>${esc(r.extra?.[c]||'')}</td>`).join('')}${some(list,'from')?`<td style="white-space:nowrap">${r.from?esc(fmtShort(r.from)):''}${r.to?' – '+esc(fmtShort(r.to)):''}</td>`:''}${some(list,'design')?`<td>${designTag(r.design)}</td>`:''}<td>${stageTag(stageOf(r))}</td>${moneyCells([r])}
    <td class="num" onclick="event.stopPropagation()">${invCell([r], r.id)}</td></tr>`).join('') || `<tr><td colspan="${12+xc.length}"><div class="empty">No bus bookings here.</div></td></tr>`}
  </tbody></table></div>`;
  A.wireTop(m); $('#syncinv',m) && ($('#syncinv',m).onclick = syncAll);
  $('#q',m).oninput = e=>{ f.q = e.target.value; const p = e.target.selectionStart; A.render(); const i=$('#q'); i.focus(); try{i.setSelectionRange(p,p)}catch(_){} };
  $('#fb',m).onchange = e=>{ f.stage = e.target.value; A.render(); };
  $$('tbody tr[data-id]',m).forEach(tr=> tr.onclick = ()=> busModal(Store.get('bus', tr.dataset.id)));
  $('#add',m) && ($('#add',m).onclick = ()=> busModal());
  $('#cols',m) && ($('#cols',m).onclick = ()=> columnsModal('busCols','Bus columns'));
  $('#xls',m).onclick = ()=> exportXlsx(list.map(r=>({Client:clientName(r), 'Client type':r.clientType==='other'?'Other client':'Exhibitor / sponsor', Buses:num(r.buses)||'', Type:r.type||'', City:r.city||'', Route:r.route||'', 'Bus numbers':r.busNos||'',
    ...Object.fromEntries(xc.map(c=>[c, r.extra?.[c]||''])), Status:stageOf(r), 'Who pays':BILL[r.billing]||r.billing||'', Amount:num(r.amount)||'', Received:num(r.received)||'', Balance:num(r.amount)||num(r.received)?B_(r):'', Currency:num(r.amount)?cur(r):'', From:r.from||'', To:r.to||'', 'Design status':r.design||'', 'Design file':r.designLink||'', Notes:r.notes||''})), 'Buses', 'Solar-Storage-2027-Buses.xlsx');
  wireSee(m); $$('[data-inv]',m).forEach(b=> b.onclick = ()=> makeInvoice(Store.get('bus', b.dataset.inv), 'bus'));
}

// ---------- Gifting: corporate gifts & branded giveaways for exhibitors, sponsors or other clients ----------
function giftModal(gift, pre){
  const isNew = !gift; const r = gift ? structuredClone(gift) : {id:Store.uid(), clientType:'brand', qty:'', ...(pre||{})};
  const ed = A.can('ooh');
  modal({title: isNew ? 'Add gifting' : 'Gifting · '+clientName(r), body:
    whoCard(r) + card('What and how many?', `<div class="grid3"><label class="f">Item<input name="item" list="dl-gitem" value="${esc(r.item||'')}" placeholder="choose or type">${dl('dl-gitem', used('gift','item',DEF.giftItem))}</label>
      <label class="f">Quantity<input name="qty" value="${esc(r.qty||'')}" inputmode="numeric" placeholder="100"></label><label class="f">Price for one<input name="unit" value="${esc(r.unit||'')}" inputmode="decimal" placeholder="e.g. 850"></label></div>`)
    + stageCard(r) + payCard(r, 'Total amount')
    + moreCard(r, `<label class="f">Order progress<input name="status" list="dl-gstat" value="${esc(r.status||'')}">${dl('dl-gstat', DEF.giftStatus)}</label><label class="f">Delivery date<input type="date" name="delivery" value="${esc(r.delivery||'')}"></label>
      <label class="f">Branding<input name="branding" list="dl-gbrand" value="${esc(r.branding||'')}" placeholder="choose or type">${dl('dl-gbrand', used('gift','branding',DEF.giftBrand))}</label><label class="f">Specs (colour, size, material)<input name="specs" value="${esc(r.specs||'')}"></label>`, 'giftCols'),
    foot: ed ? `${isNew?'':`<button class="btn danger left" id="del">${icon('trash')}Delete</button>`}<button class="btn pri" id="ok">Save</button>` : '',
    onMount(el, close){
      const q = el.querySelector('[name=qty]'), u = el.querySelector('[name=unit]'), a = el.querySelector('[name=amount]');
      // amount follows quantity × price unless typed in
      let auto = !r.amount || num(r.amount)===num(r.qty)*num(r.unit); a.addEventListener('input', ()=> auto = false);
      [q,u].forEach(i=> i.addEventListener('input', ()=>{ if(auto && num(q.value) && num(u.value) && !el.querySelector('[name=billing]').value.startsWith('FOC')) a.value = String(Math.round(num(q.value)*num(u.value))); }));
      wireForm(el, r); if(!ed) lock(el);
      $('#ok',el)?.addEventListener('click', async ()=>{ readForm(el, r); if(!r.brandId && !r.clientName){ toast('Write who the gifts are for'); $('#who',el).focus(); return; } await Store.save('gift', r); close(); toast('Saved'); });
      $('#del',el)?.addEventListener('click', async ()=>{ if(await confirmBox('Delete this gifting order?')){ await Store.remove('gift', r.id); close(); } });
    }});
}
function viewGifting(m){
  const f = A.state.gift ||= {q:'', stage:''};
  const all = Store.all('gift').sort((a,b)=>clientName(a).localeCompare(clientName(b)));
  const q = f.q.toLowerCase();
  const list = all.filter(r=> (!f.stage || stageOf(r)===f.stage) && (!q || `${clientName(r)} ${r.item} ${r.branding} ${r.specs} ${Object.values(r.extra||{}).join(' ')}`.toLowerCase().includes(q)));
  const xc = cols('giftCols'), ed = A.can('ooh');
  const delivered = all.filter(r=>r.status==='Delivered').reduce((t,r)=>t+num(r.qty),0);
  const stTag = st => st ? `<span class="tag ${st==='Delivered'?'st-Confirmed':'st-Booked'}">${esc(st)}</span>` : '<span class="muted small">—</span>';
  m.innerHTML = A.topbar('Gifting', menu(`<button id="xls">Download Excel</button>${ed?`<button id="cols">Add my own columns</button>`:''}`)+(ed?`<button class="btn pri" id="add">${icon('plus')}Add gifting</button>`:'')) +
  summary('gift', l=>l.reduce((t,r)=>t+num(r.qty),0), 'gift item', 'gift items', all, delivered?`${delivered.toLocaleString()} delivered`:'') + `
  <div class="xbar"><input type="search" id="q" placeholder="Search client or item" value="${esc(f.q)}">
    <select id="fb" aria-label="Status"><option value="">All statuses</option>${stageOpts(f.stage)}</select></div>
  <div class="tbl-wrap"><table class="t xt"><thead><tr><th>Client</th><th>Gift</th>${some(list,'branding')?'<th>Branding</th>':''}${xc.map(c=>`<th>${esc(c)}</th>`).join('')}<th>Status</th>${some(list,'status')?'<th>Progress</th>':''}${some(list,'delivery')?'<th>Delivery</th>':''}${MONEYH}<th class="num">Invoice</th></tr></thead><tbody>
  ${list.map(r=>`<tr data-id="${esc(r.id)}" style="cursor:pointer"><td><span class="bname">${esc(clientName(r))}</span></td><td><b>${r.qty?num(r.qty).toLocaleString():''}</b> ${esc(r.item||'items')}${r.specs?`<div class="small muted">${esc(r.specs)}</div>`:''}</td>${some(list,'branding')?`<td>${esc(r.branding||'')}</td>`:''}
    ${xc.map(c=>`<td>${esc(r.extra?.[c]||'')}</td>`).join('')}<td>${stageTag(stageOf(r))}</td>${some(list,'status')?`<td>${stTag(r.status)}</td>`:''}${some(list,'delivery')?`<td>${r.delivery?esc(fmtShort(r.delivery)):''}</td>`:''}${moneyCells([r])}
    <td class="num" onclick="event.stopPropagation()">${invCell([r], r.id)}</td></tr>`).join('') || `<tr><td colspan="${10+xc.length}"><div class="empty">No gifting yet.</div></td></tr>`}
  </tbody></table></div>`;
  A.wireTop(m);
  $('#q',m).oninput = e=>{ f.q = e.target.value; const p = e.target.selectionStart; A.render(); const i=$('#q'); i.focus(); try{i.setSelectionRange(p,p)}catch(_){} };
  $('#fb',m).onchange = e=>{ f.stage = e.target.value; A.render(); };
  $$('tbody tr[data-id]',m).forEach(tr=> tr.onclick = ()=> giftModal(Store.get('gift', tr.dataset.id)));
  $('#add',m) && ($('#add',m).onclick = ()=> giftModal());
  $('#cols',m) && ($('#cols',m).onclick = ()=> columnsModal('giftCols','Gifting columns'));
  $('#xls',m).onclick = ()=> exportXlsx(list.map(r=>({Client:clientName(r), 'Client type':r.clientType==='other'?'Other client':'Exhibitor / sponsor', Item:r.item||'', Quantity:num(r.qty)||'', 'Unit price':num(r.unit)||'', Branding:r.branding||'', Specs:r.specs||'',
    ...Object.fromEntries(xc.map(c=>[c, r.extra?.[c]||''])), Status:stageOf(r), Progress:r.status||'', Delivery:r.delivery||'', 'Who pays':BILL[r.billing]||r.billing||'', Amount:num(r.amount)||'', Received:num(r.received)||'', Balance:num(r.amount)||num(r.received)?B_(r):'', Currency:num(r.amount)?cur(r):'', 'Design file':r.designLink||'', Notes:r.notes||''})), 'Gifting', 'Solar-Storage-2027-Gifting.xlsx');
  wireSee(m); $$('[data-inv]',m).forEach(b=> b.onclick = ()=> makeInvoice(Store.get('gift', b.dataset.inv), 'gift'));
}
})();

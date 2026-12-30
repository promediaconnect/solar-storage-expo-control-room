// Solar & Storage Pakistan — Expo Control Room : screens
(function(){
const {esc, num, money, icon, toast, modal, confirmBox, parseBooths, compactBooths, fmtShort, fmtLong, today, safeUrl} = UI;
const $ = (s, el=document) => el.querySelector(s);
const $$ = (s, el=document) => [...el.querySelectorAll(s)];
const app = document.getElementById('app');

// ---------------- permissions ----------------
const NAV = [
  {id:'dashboard', label:'Dashboard', ic:'dash', roles:['admin','expo','forms','social']},
  {id:'floor', label:'Floor Plans', ic:'map', roles:['admin','expo','forms','design','social']},
  {id:'exhibitors', label:'Exhibitors, Booths & Sponsors', ic:'store', roles:['admin','expo','forms','design','social']},
  {id:'sponsors', label:'Sponsors', ic:'star', roles:['admin','expo','forms','design']},
  {id:'onboarding', label:'Onboarding & Reveals', ic:'check', roles:['admin','expo','social','design']},
  {id:'branding', label:'Branding & Videos', ic:'brush', roles:['admin','expo','design','social']},
  {id:'social', label:'Social Calendar', ic:'cal', roles:['admin','social']},
  {id:'documents', label:'Documents', ic:'doc', roles:['admin','forms','expo']},
  {id:'library', label:'Document Library', ic:'list', roles:['admin','forms','expo']},
  {id:'team', label:'Team & Roles', ic:'users', roles:['admin']},
  {id:'settings', label:'Settings', ic:'gear', roles:['admin']}
];
const EDIT = { brand:['admin','expo','forms','design'], pipe:['admin','expo','social','design'], design:['admin','design','expo'], video:['admin','design','social'], post:['admin','social','design'], docs:['admin','forms','expo'] };
const can = k => EDIT[k]?.includes(Store.me?.role);
// Money (amounts, received, balances, invoices, documents) is hidden from these roles
const NO_FINANCE = ['design'];
const fin = () => !NO_FINANCE.includes(Store.me?.role);

const PIPE = [['whatsapp','WhatsApp group'],['exhibitorPost','Exhibitor / logo post'],['finalReveal','Final reveal post'],['brandVideo','Brand video (joining)']];
const DESIGN = [['brief','Logo / artwork received'],['designed','Design made'],['approved','Approved by brand'],['printed','Printed'],['installed','Installed at expo']];
const VIDEO = [['raw','Raw footage received'],['edited','Edited'],['approved','Approved'],['posted','Posted']];
const SPONSORS = ['Title','Platinum','Diamond','Gold','Silver'];
// Prospect = still talking, nothing sent; Proposed = invoice / proposal sent; Confirmed = set by hand once payment is done
const STATUSES = ['Prospect','Proposed','Confirmed','Cancelled'];
const statusOf = b => STATUSES.includes(b.status) ? b.status : 'Proposed';
const PLATFORMS = ['Instagram','Facebook','LinkedIn','TikTok','YouTube','X','WhatsApp'];
const CATS = ['Exhibitor reveal','Final reveal','Brand video','Sponsor spotlight','Countdown','Speaker','Event promo','Behind the scenes','Other'];
const CAT_TO_PIPE = {'Exhibitor reveal':'exhibitorPost','Final reveal':'finalReveal','Brand video':'brandVideo'};

let route = 'dashboard', state = {hall:'1', sel:new Set(), showFree:false, showLogos:false, hl:new Set(), editNums:false, filt:{q:'',cat:'',hall:'',sponsor:'',status:'',map:'',show:''}, sort:{k:'hall',d:1}, calMonth:null, calView:'month', brandTab:'design', docType:'invoice', docData:null, docBrand:''};

const brands = () => Store.all('brand');
const S = () => Store.settings();
const boothCount = b => parseBooths(b.booths).length;
const sqmOf = b => num(b.sqm) || boothCount(b)*S().boothSqm;
// ---- totals in both currencies: every amount is converted with the one rate kept in Settings
const usdRate = () => num(S().usdRate)>0 ? num(S().usdRate) : 276.17;
const sum2 = (list, get) => { let p = 0, u = 0; list.forEach(b=>{ if(b.currency==='USD') u += get(b); else p += get(b); }); return {p, u, pkr: p+u*usdRate(), usd: u+p/usdRate()}; };
// ---- what each brand has: booth space, buses, billboards, gifting
const curOf = r => r.currency || Store.get('doc', r.invoiceId)?.data?.currency || 'PKR';   // older bookings take it from their invoice
const lc = x => String(x||'').trim().toLowerCase();
const bookOf = (b, k) => Store.all(k).filter(r=> r.clientType==='other' ? lc(r.clientName) && lc(r.clientName)===lc(b.name) : r.brandId && r.brandId===b.id);
const cntOf = (k, l) => k==='ooh' ? l.length : l.reduce((t,r)=>t+num(k==='bus'?r.buses:r.qty),0);
const KS = ['bus','ooh','gift'];
// amount typed in the brand's Payment tab wins over the sum of its bookings
const entries = (b, k) => { const o = String(b[k+'Amount']??'').trim(); return o!=='' ? [{currency:b.currency, a:num(o)}] : bookOf(b,k).map(r=>({currency:curOf(r), a:num(r.amount)})); };
const mix = t => t.p && t.u ? money(t.pkr) : t.u ? money(t.u,'USD') : t.p ? money(t.p) : '';
const strays = () => { const by = {}, names = new Set(brands().map(b=>lc(b.name))); for(const k of KS) for(const r of Store.all(k)) if(r.clientType==='other' && lc(r.clientName) && !names.has(lc(r.clientName))) ((by[lc(r.clientName)] ||= {name:r.clientName, bus:[], ooh:[], gift:[]})[k]).push(r); return Object.values(by); };
// buses, billboards and gifting count in the totals only once they are Confirmed or Payment done
const sure = r => window.bookingSure ? window.bookingSure(r) : true;
const sureKind = (b, k) => { const l = bookOf(b,k); return l.length ? l.some(sure) : statusOf(b)==='Confirmed'; };
const typed = (b, k, f) => String(b[k+f]??'').trim()!=='';
const gotTotal = k => sum2([...brands().flatMap(b=>typed(b,k,'Received') ? (sureKind(b,k) ? [{currency:b.currency, a:num(b[k+'Received'])}] : []) : bookOf(b,k).filter(sure).map(r=>({currency:curOf(r), a:num(r.received)}))), ...strays().flatMap(x=>x[k].filter(sure).map(r=>({currency:curOf(r), a:num(r.received)})))], x=>x.a);
const kindTotal = k => sum2([...brands().flatMap(b=>typed(b,k,'Amount') ? (sureKind(b,k) ? entries(b,k) : []) : bookOf(b,k).filter(sure).map(r=>({currency:curOf(r), a:num(r.amount)}))), ...strays().flatMap(x=>x[k].filter(sure).map(r=>({currency:curOf(r), a:num(r.amount)})))], x=>x.a);
function rateModal(){ modal({title:'Dollar rate', narrow:true,
  body:`<label class="f">1 USD = how many PKR<input id="rt" type="number" step="any" min="1" value="${usdRate()}"></label><p class="small muted" style="margin:0">Used only to show totals in both currencies. It does not change any brand, invoice or payment.</p>`,
  foot:`<button class="btn pri" data-ok>Save</button>`,
  onMount(el, close){ const ok = async ()=>{ const v = num($('#rt',el).value); if(!(v>=1)){ toast('Write the rate, e.g. 276.17'); return; } await Store.saveSettings({usdRate:v, usdRateDate:today()}); close(); render(); toast('Rate saved'); };
    el.querySelector('[data-ok]').onclick = ok; $('#rt',el).onkeydown = e => { if(e.key==='Enter'){ e.preventDefault(); ok(); } }; }}); }
// ---- brand types. Older records say 'Exhibitor' or 'Sponsor (no stall)'; for those, booth / other sponsor follows from level + booths.
const TYPES = ['Exhibitor','Booth sponsor','Other sponsor','Branding partner','Feature'], AUTO_KINDS = ['','Exhibitor','Sponsor (no stall)'];
const hasBooth = b => b.hall!=='Other' && parseBooths(b.booths||'').length>0;
const autoType = b => b.kind==='Sponsor (no stall)' || (b.sponsor && b.sponsor!=='None') ? (hasBooth(b) ? 'Booth sponsor' : 'Other sponsor') : 'Exhibitor';
const typeOf = b => AUTO_KINDS.includes(b.kind||'') ? autoType(b) : b.kind;
const isSponsor = b => ['Booth sponsor','Other sponsor'].includes(typeOf(b));
const customTypes = () => [...new Set([...(S().brandTypes||[]), ...brands().map(typeOf)])].filter(t=>t && !TYPES.includes(t));
const inCat = (b, c) => !c || (c==='sponsor' ? isSponsor(b) : typeOf(b)===c);
// returns the type's name as saved ('' when nothing was typed); an existing name is reused whatever its capitals
const addType = async name => { name = (name||'').trim().replace(/\s+/g,' ').slice(0,30); if(!name) return '';
  const old = [...TYPES, ...customTypes()].find(t=>t.toLowerCase()===name.toLowerCase()); if(old) return old;
  await Store.saveSettings({brandTypes:[...(S().brandTypes||[]), name]}); return name; };
const isExhibitor = b => b.kind!=='Feature' && b.status!=='Cancelled';
const pipeDone = b => PIPE.filter(([k])=>b.pipe?.[k]?.done).length;
const logoHTML = b => b.logo ? `<img class="logo-sm" src="${esc(b.logo)}" alt="">` : `<div class="logo-ph" style="--c:${HallMap.TIER[HallMap.tierOf(b)].stroke}">${esc((b.name||'?').replace(/[^A-Za-z0-9]/g,'').slice(0,2).toUpperCase())}</div>`;
const tierTag = b => b.sponsor && b.sponsor!=='None' ? `<span class="tag ${esc(b.sponsor)}">${esc(b.sponsor)}</span>` : '';

// ================= LOGIN =================
function renderLogin(msg=''){
  const live = Store.LIVE;
  app.innerHTML = `<div class="login"><div class="login-card">
    <img src="${ASSET('assets/logo.png')}" alt="Solar & Storage Pakistan">
    <h1>Expo Control Room</h1><p class="sub">${esc(S().eventDates)} · ${esc(S().venue)}</p>
    <form id="lf" style="display:grid;gap:10px">
      <label class="f">Email<input name="email" type="email" required autocomplete="username"></label>
      <label class="f">Password<input name="password" type="password" required autocomplete="current-password"></label>
      <div id="lerr" class="small" style="color:var(--red)">${esc(msg)}</div>
      <button class="btn pri" style="justify-content:center">Sign in</button>
    </form>
    <p class="small" style="margin:12px 0 0"><a href="#" id="fp">Forgot password?</a></p>
    ${live ? `<p class="small muted" style="margin:10px 0 0">New team member? <a href="#" id="su">Create an account</a> — an admin then gives you your role.</p>`
    : `<p class="small muted" style="margin:10px 0 0">Demo mode — data stays in this browser only.</p>`}
  </div></div>`;
  $('#lf').onsubmit = async e => { e.preventDefault(); const f = new FormData(e.target); await doLogin(f.get('email'), f.get('password')); };
  $('#fp').onclick = e => { e.preventDefault(); forgotModal(); };
  const su = $('#su'); if(su) su.onclick = e => { e.preventDefault(); signupModal(); };
}
async function doLogin(email, pw){
  try{ $('#lerr') && ($('#lerr').textContent='Signing in…'); await Store.login(email, pw); start(); }
  catch(e){ renderLogin(e.message || 'Could not sign in'); }
}
function forgotModal(){
  if(Store.LIVE){
    modal({title:'Reset your password', narrow:true, body:`<label class="f">Your email<input id="fe" type="email"></label><div id="fst" class="small muted">We’ll email you a link. Open it on this device and choose a new password.</div>`,
      foot:`<button class="btn pri" id="fgo">Send reset link</button>`, onMount(el, close){
        $('#fgo',el).onclick = async ()=>{ try{ await Store.resetPassword($('#fe',el).value.trim()); $('#fst',el).textContent = 'Sent. Check your inbox (and spam).'; }catch(e){ $('#fst',el).textContent = e.message; } }; }});
  } else {
    modal({title:'Reset the admin login', narrow:true, body:`<p style="margin:0">In demo mode logins live only in this browser. This puts the admin login back to the default (shown after reset). Your exhibitors and documents are kept.</p>`,
      foot:`<button class="btn pri" id="fgo">Reset admin login</button>`, onMount(el, close){
        $('#fgo',el).onclick = async ()=>{ await Store.resetPassword(); close();
          modal({title:'Admin login reset', narrow:true, body:`<p style="margin:0">Email: <b>areesha@solarstoragepakistan.com</b><br>Password: <b>admin123</b></p><p class="small muted" style="margin:8px 0 0">After signing in, change it with “Change password” at the bottom of the menu.</p>`}); }; }});
  }
}
function setPasswordModal(title='Choose a new password'){
  modal({title, narrow:true, body:`<label class="f">New password (min 6)<input id="np1" type="password" autocomplete="new-password"></label><label class="f">Repeat it<input id="np2" type="password" autocomplete="new-password"></label><div id="nst" class="small" style="color:var(--red)"></div>`,
    foot:`<button class="btn pri" id="ngo">Save password</button>`, onMount(el, close){
      $('#ngo',el).onclick = async ()=>{ const a = $('#np1',el).value, b = $('#np2',el).value; if(a!==b){ $('#nst',el).textContent='The two passwords don’t match'; return; }
        try{ await Store.changePassword(a); close(); toast('Password changed'); }catch(e){ $('#nst',el).textContent = e.message; } }; }});
}
Store.onRecovery = () => setTimeout(()=> setPasswordModal('Set your new password'), 300);
// The login ended (expired, or signed out on purpose): go back to the sign-in screen instead of failing quietly
let lostShown = false;
Store.onSessionLost = () => { if(lostShown) return; lostShown = true; document.querySelectorAll('.modal-bg,.led,.fmap').forEach(x=>x.remove());
  renderLogin('Your login has expired. Please sign in again. If you were in the middle of a change, do it once more after signing in.'); setTimeout(()=> lostShown = false, 3000); };
function signupModal(){
  modal({title:'Create your account', narrow:true, body:`<label class="f">Full name<input id="sn"></label><label class="f">Email<input id="se" type="email"></label><label class="f">Password (min 6)<input id="sp" type="password"></label><div id="serr" class="small" style="color:var(--red)"></div>`,
    foot:`<button class="btn pri" id="sgo">Create account</button>`, onMount(el, close){
      $('#sgo',el).onclick = async () => { try{ const r = await Store.signup($('#sn',el).value, $('#se',el).value, $('#sp',el).value); close();
        if(r==='confirm') renderLogin('Check your email to confirm, then sign in.'); else start(); }catch(e){ $('#serr',el).textContent = e.message; } };
    }});
}

// ================= SHELL =================
function start(){
  const me = Store.me; if(!me) return renderLogin();
  if(me.role==='pending'){
    app.innerHTML = `<div class="login"><div class="login-card"><img src="${ASSET('assets/logo.png')}" alt=""><h1>Waiting for approval</h1><p class="sub">Hi ${esc(me.name)} — your account is created. Ask an admin to give you a role in Team &amp; Roles, then sign in again.</p><button class="btn" id="lo">Sign out</button></div></div>`;
    $('#lo').onclick = async()=>{ await Store.logout(); renderLogin(); }; return;
  }
  const nav = NAV.filter(n=>n.roles.includes(me.role));
  app.innerHTML = `<div class="shell"><aside class="side" id="side">
    <div class="brand"><img src="${esc(S().logo||ASSET('assets/logo.png'))}" alt=""><b>Expo Control Room<br><span style="font-weight:400;color:#bcd3bc">${esc(S().eventDates)}</span></b></div>
    <nav class="navs" aria-label="Main">${navHTML(nav)}</nav>
    <div class="who"><div class="who-n"><i>${esc((me.name||'?').trim()[0].toUpperCase())}</i><span><b>${esc(me.name)}</b><small>${esc(Store.ROLES[me.role]?.label||me.role)}${Store.LIVE?' · <em>Live</em>':''}</small></span></div><div class="who-b"><button id="chpw">Change password</button><button id="logout">${icon('logout')}Sign out</button></div></div>
  </aside><main class="main" id="main"></main></div>`;
  $('#chpw').onclick = ()=> setPasswordModal();
  $('#logout').onclick = async()=>{ await Store.logout(); location.hash=''; renderLogin(); };
  window.onhashchange = () => go(location.hash.slice(1));
  go(location.hash.slice(1));
}
// Side-panel groups: these pages sit under one heading that opens to show them all
const NAV_GROUPS = [{id:'mkt', label:'Marketing & Reveals', ic:'mega', items:['onboarding','reveal','logos','branding']}];
const NAV_ORDER = ['dashboard','floor','exhibitors','sponsors','buses','ooh','gifting','documents','library','onboarding','reveal','logos','branding','social','history','team','settings'];
const DOC_LINKS = [['invoice','Invoice'],['booking','Booking Form'],['contract','Contract'],['confirmation','Confirmation Letter']];
function navHTML(nav){
  const link = n => `<a class="nav" href="#${n.id}" data-r="${n.id}">${icon(n.ic)}${n.label}</a>`, done = new Set(); let out = '';
  nav = [...nav].sort((a,b)=> (NAV_ORDER.indexOf(a.id)+1||99) - (NAV_ORDER.indexOf(b.id)+1||99));
  for(const n of nav){
    if(n.id==='documents'){   // Documents opens to show each document type, plus the library
      const lib = nav.find(x=>x.id==='library'); if(lib) done.add('library');
      out += `<div class="navg" data-g="docs"><button class="nav navh" type="button" aria-expanded="false">${icon('doc')}<span>Documents</span><span class="chev">▸</span></button><div class="navsub">${DOC_LINKS.map(([t,l])=>`<a class="nav" href="#documents" data-r="documents" data-doct="${t}">${l}</a>`).join('')}${lib?`<a class="nav" href="#library" data-r="library">${lib.label}</a>`:''}</div></div>`;
      continue; }
    if(done.has(n.id)) continue;
    const g = NAV_GROUPS.find(g=>g.items.includes(n.id));
    if(!g){ out += link(n); continue; }
    const items = g.items.map(id=>nav.find(x=>x.id===id)).filter(Boolean); items.forEach(x=>done.add(x.id));
    if(items.length===1){ out += link(items[0]); continue; }
    out += `<div class="navg" data-g="${g.id}"><button class="nav navh" type="button" aria-expanded="false">${icon(g.ic)}<span>${g.label}</span><span class="chev">▸</span></button><div class="navsub">${items.map(link).join('')}</div></div>`;
  }
  return out;
}
function setGroup(el, open){ el.classList.toggle('open', open); el.querySelector('.navh').setAttribute('aria-expanded', open); }
document.addEventListener('click', e=>{ const d = e.target.closest('.side a[data-doct]'); if(d){ state.docType = d.dataset.doct; state.docData = null; if(location.hash==='#documents'){ e.preventDefault(); go('documents'); } } });
document.addEventListener('click', e=>{ const h = e.target.closest('.side .navh'); if(!h) return; const g = h.parentElement, open = !g.classList.contains('open'); $$('.side .navg').forEach(x=> setGroup(x, x===g && open)); });
function go(r){
  const me = Store.me; if(!me) return;
  const allowed = NAV.filter(n=>n.roles.includes(me.role)).map(n=>n.id);
  route = allowed.includes(r) ? r : allowed[0];
  $$('.side a.nav').forEach(a=>a.classList.toggle('on', a.dataset.r===route && (!a.dataset.doct || a.dataset.doct===state.docType)));
  $$('.side .navg').forEach(g=>{ const has = !!g.querySelector(`a[data-r="${route}"]`); g.classList.toggle('has', has); setGroup(g, has); });
  $('#side')?.classList.remove('open');
  render();
}
function render(){
  document.querySelectorAll('.side a[data-doct]').forEach(x=> x.classList.toggle('on', route==='documents' && x.dataset.doct===state.docType));
  HallMap.applyBoothNums(S().boothNums, S().hallLayout);
  const m = $('#main'); if(!m) return;
  const keepScroll = window.scrollY;
  (VIEWS[route] || window.EXTRA_VIEWS?.[route])(m);
  if(document.activeElement===document.body) window.scrollTo(0, keepScroll);
}
function topbar(title, actions=''){
  return `<div class="topbar"><button class="btn burger" id="burger" aria-label="Menu">${icon('menu')}</button><h1>${title}</h1>${actions}${Store.LIVE?'':'<span class="mode-pill">Demo · this browser only</span>'}</div>`;
}
function wireTop(m){ const b = $('#burger', m); if(b) b.onclick = ()=> $('#side').classList.toggle('open'); }

// ================= DASHBOARD =================
function viewDashboard(m){
  const st = S(), all = brands(), ex = all.filter(isExhibitor);
  const booked = ex.reduce((s,b)=>s+boothCount(b),0), sqm = ex.reduce((s,b)=>s+sqmOf(b),0);
  const T = sum2(ex, b=>num(b.amount)), C = sum2(ex, b=>num(b.received)), pct = T.pkr>0 ? Math.round(C.pkr/T.pkr*100) : 0;
  const days = Math.ceil((UI.parseDate(st.eventStart) - UI.parseDate(today()))/864e5);
  const halls = HallMap.HALLS.map(h=>{ const occ = HallMap.occupancy(all,h), total = HallMap.boothsOnPlan(h).length, used = HallMap.boothsOnPlan(h).filter(n=>occ[n]).length; return {h,total,used,n:all.filter(b=>b.hall===h&&isExhibitor(b)).length}; });
  const posts = Store.all('post').filter(p=>p.date>=today()).sort((a,b)=>(a.date+(a.time||'')).localeCompare(b.date+(b.time||''))).slice(0,6);
  const stepCount = (grp, k) => ex.filter(b=>b[grp]?.[k]?.done).length;
  const recent = window.HistoryLog?.allowed() ? null : [...all, ...Store.all('doc'), ...Store.all('post')].filter(x=>x.updatedAt).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt)).slice(0,6);
  // things that need someone: each line opens the list of brands behind it
  const inv = new Set(Store.all('doc').filter(d=>d.type==='invoice').map(d=>d.brandId)), bal = b => num(b.amount)-num(b.received), stand = ex.filter(b=>typeOf(b)!=='Feature');
  const todo = [
    ['red','Two brands on the same booth','Fix the booth numbers', ex.filter(b=>HallMap.boothCheck(b,all).clash.length)],
    ['red','Received more than the amount','Check the payment', ex.filter(b=>num(b.amount)>0 && bal(b)<0)],
    ['amber','Confirmed, but money still due','Collect the balance', ex.filter(b=>statusOf(b)==='Confirmed' && bal(b)>0)],
    ['amber','No amount written','Add the price', stand.filter(b=>!num(b.amount))],
    ['amber','No invoice made','Make the invoice', stand.filter(b=>!inv.has(b.id))],
    ['grey','No contact person or phone','Add contact details', stand.filter(b=>!b.contact && !b.phone && !b.email)],
    ['grey','No logo','Upload the logo', stand.filter(b=>!b.logo)]
  ].filter(x=>x[3].length);
  const inUsd = b => b.currency==='USD' ? 1 : 1/usdRate(), due = ex.filter(b=>bal(b)>0).sort((a,b)=>bal(b)*inUsd(b)-bal(a)*inUsd(a)).slice(0,6), dueMax = due.length ? bal(due[0])*inUsd(due[0]) : 1;
  const extra = [['Buses','buses','bus','bus'],['Billboards','ooh','ooh','board'],['Gifting','gifting','gift','gift']].map(([l,h,k,ic])=>({l,h,ic,...kindTotal(k), got:gotTotal(k)}));
  const every = [T, ...extra].reduce((t,x)=>({pkr:t.pkr+x.pkr, usd:t.usd+x.usd}), {pkr:0, usd:0});
  const everyGot = C.pkr + extra.reduce((t,x)=>t+x.got.pkr,0);
  const steps = [...PIPE.map(([k,l])=>[l,stepCount('pipe',k)]), ['Expo branding design made',stepCount('design','designed')], ['Brand video edited',stepCount('video','edited')]];
  const nSp = ex.filter(isSponsor).length;
  m.innerHTML = topbar('Dashboard') + `
  <section class="dhero"><div class="dh-c"><strong>${days>0?days:days===0?'Today':'Done'}</strong><span>${days>0?`day${days===1?'':'s'} to go`:days===0?'is the first day':'the expo is over'}<small>${esc(st.eventDates)} · ${esc(st.venue)}</small></span></div>
    <a href="#exhibitors"><b>${ex.length}</b>brands</a><a href="#sponsors"><b>${nSp}</b>sponsors</a><a href="#floor"><b>${booked}</b>booths booked</a><a href="#floor"><b>${halls.reduce((s,x)=>s+x.total-x.used,0)}</b>booths free</a></section>
  <div class="dg">
    <section class="panel d-money"><div class="panel-h"><h2>Money</h2><a class="more" href="#exhibitors">See brands ${icon('right')}</a></div>
      <p class="dl">Total value of booths and sponsorship</p>
      <div class="tot2"><b>${money(T.pkr)}</b><b class="alt">${money(T.usd,'USD')}</b></div>
      <div class="mbar" role="img" aria-label="${pct}% received"><i style="width:${Math.min(100,pct)}%"></i></div>
      <div class="dpay-r"><div><span><i class="key in"></i>Received (${pct}%)</span><b>${money(C.pkr)}</b><small>${money(C.usd,'USD')}</small></div><div class="due"><span><i class="key"></i>Still to collect</span><b>${money(T.pkr-C.pkr)}</b><small>${money(T.usd-C.usd,'USD')}</small></div></div>
      <p class="dl" style="margin-top:16px">Booked separately (confirmed only)</p><div class="dx">${extra.map(x=>`<a href="#${x.h}">${icon(x.ic)}<span>${x.l}<b>${money(x.pkr)}</b><small>${money(x.usd,'USD')}</small>${x.pkr?`<small class="dxr">Received<em>${Math.round(x.got.pkr).toLocaleString()}</em>Balance<em>${Math.round(x.pkr-x.got.pkr).toLocaleString()}</em></small>`:''}</span></a>`).join('')}</div>
      <p class="dall"><span>Everything together</span><b>${money(every.pkr)}</b><b>${money(every.usd,'USD')}</b></p>
      <p class="small muted" style="margin:2px 0 0">Received ${money(everyGot)} · Balance ${money(every.pkr-everyGot)}</p>
      <p class="small muted" style="margin:8px 0 0">1 USD = ${usdRate()} PKR (${esc(fmtShort(st.usdRateDate))})${Store.me.role==='admin'?' · <button class="lnk in" id="rate">Change rate</button>':''}</p></section>
    <section class="panel"><div class="panel-h"><h2>Needs attention</h2></div>
      ${todo.map(([c,l,h,li],i)=>`<button class="todo" data-todo="${i}"><em class="${c}">${li.length}</em><span><b>${l}</b><small>${h}</small></span>${icon('right')}</button>`).join('') || '<div class="empty">All good. Nothing is waiting.</div>'}</section>
    <section class="panel"><div class="panel-h"><h2>Halls</h2><a class="more" href="#floor">Open floor plans ${icon('right')}</a></div>
      <div class="dhalls">${halls.map(x=>{ const pc = x.total?Math.round(x.used/x.total*100):0; return `<button data-hall="${x.h}" title="Hall ${x.h}: ${x.used} of ${x.total} booths booked"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="42"/><circle class="v" cx="50" cy="50" r="42" pathLength="100" stroke-dasharray="${pc} 100"/><text x="50" y="57">${pc}%</text></svg><b>Hall ${x.h}</b><span>${x.total-x.used} booths free</span><small>${x.used} of ${x.total} booked · ${x.n} brands</small></button>`; }).join('')}</div></section>
    <section class="panel"><div class="panel-h"><h2>Biggest amounts to collect</h2></div>
      ${due.map(b=>`<button class="duer" data-b="${esc(b.id)}"><span>${esc(b.name)}</span><b>${money(bal(b),b.currency)}</b><i><u style="width:${Math.max(2,bal(b)*inUsd(b)/dueMax*100)}%"></u></i></button>`).join('') || '<div class="empty">Nothing left to collect.</div>'}</section>
    <section class="panel"><div class="panel-h"><h2>Marketing progress</h2><a class="more" href="#onboarding">Open tracker ${icon('right')}</a></div>
      ${steps.map(([l,c])=>`<div class="stp"><span>${l}</span><b>${c}<small> of ${ex.length}</small></b><i><u style="width:${ex.length?c/ex.length*100:0}%"></u></i></div>`).join('')}</section>
    <section class="panel"><div class="panel-h"><h2>Latest activity</h2>${recent?'':`<a class="more" href="#history">Full history ${icon('right')}</a>`}</div>
      <div id="act">${recent?recent.map(x=>`<div class="act"><i class="hic changed">${icon('edit')}</i><div><b>${esc(x.name||x.title||(x.type?Docs.TYPES[x.type]?.label+' '+(x.data?.number||''):'')||'Item')}</b> updated${x.updatedBy?' by '+esc(x.updatedBy):''}</div><time>${esc(fmtShort(x.updatedAt.slice(0,10)))}</time></div>`).join(''):'<div class="empty">Loading…</div>'}</div></section>
    <section class="panel d-wide"><div class="panel-h"><h2>Sponsors</h2><a class="more" href="#sponsors">All sponsors ${icon('right')}</a></div>
      <div class="dsp">${SPONSORS.map(t=>{ const l = all.filter(b=>b.sponsor===t && b.status!=='Cancelled'); return l.length?`<div><span class="tag ${t}">${t}</span><p>${l.map(b=>`<button data-b="${esc(b.id)}" title="${esc(b.name)}">${b.logo?`<img src="${esc(b.logo)}" alt="${esc(b.name)}">`:esc(b.name)}</button>`).join('')}</p></div>`:''; }).join('') || '<div class="empty">No sponsors yet.</div>'}</div></section>
    ${posts.length?`<section class="panel d-wide"><div class="panel-h"><h2>Coming up on social</h2><a class="more" href="#social">Calendar ${icon('right')}</a></div>${posts.map(p=>`<div class="act"><b style="width:60px">${esc(fmtShort(p.date))}</b><div>${esc(p.title||p.category||'Post')}${p.brandId&&Store.get('brand',p.brandId)?' · <span class="muted">'+esc(Store.get('brand',p.brandId).name)+'</span>':''}</div><span class="tag ${esc(p.status)}">${esc(p.status)}</span></div>`).join('')}</section>`:''}
  </div>`;
  if(!recent) window.HistoryLog.recent($('#act',m));
  $$('[data-b]',m).forEach(x=> x.onclick = ()=> brandModal(Store.get('brand', x.dataset.b)));
  $$('[data-hall]',m).forEach(x=> x.onclick = ()=>{ state.hall = x.dataset.hall; state.sel.clear(); location.hash = 'floor'; });
  $$('[data-todo]',m).forEach(x=> x.onclick = ()=>{ const [,l,h,li] = todo[+x.dataset.todo];
    modal({title:`${l} (${li.length})`, narrow:true, body:`<p class="small muted" style="margin:0">${h}: click a brand to open it.</p><div class="tlist">${[...li].sort((a,b)=>a.name.localeCompare(b.name)).map(b=>`<button data-tb="${esc(b.id)}">${logoHTML(b)}<span><b>${esc(b.name)}</b><small>${hasBooth(b)?`Hall ${esc(b.hall)} · ${esc(b.booths)}`:'No booth'}${bal(b)&&num(b.amount)?` · ${bal(b)>0?money(bal(b),b.currency)+' due':money(-bal(b),b.currency)+' extra'}`:''}</small></span></button>`).join('')}</div>`, foot:'',
      onMount(el, close){ $$('[data-tb]',el).forEach(y=> y.onclick = ()=>{ close(); brandModal(Store.get('brand', y.dataset.tb)); }); }}); });
  $('#rate',m) && ($('#rate',m).onclick = rateModal);
  wireTop(m);
}

// ================= FILES & DOCUMENTS PER EXHIBITOR =================
const FILE_CATS = ['Signed contract','Signed booking form','Invoice','Confirmation letter','Payment slip','Cheque / receipt','Design file','OOH sites list','Bus list','Other'];
const fmtSize = n => n>1048576 ? (n/1048576).toFixed(1)+' MB' : Math.max(1,Math.round(n/1024))+' KB';
async function renderDocBlob(rec){
  const holder = document.createElement('div'); holder.style.cssText='position:fixed;left:-10000px;top:0'; holder.innerHTML = Docs.render(rec.type, rec.data, S()); document.body.appendChild(holder);
  try{ await Promise.all([...holder.querySelectorAll('img')].map(im=>im.complete?0:new Promise(r=>{im.onload=im.onerror=r;}))); if(document.fonts) await document.fonts.ready; return await Docs.toPDF(holder); }
  finally{ holder.remove(); }
}
const docFileName = rec => `${Docs.TYPES[rec.type].label.replace(/ /g,'-')}${rec.data.number?'-'+rec.data.number:''}-${(rec.data.brandName||rec.data.company||'blank').replace(/[^A-Za-z0-9]+/g,'-')}.pdf`;
async function downloadItem(kind, id){
  const rec = Store.get(kind, id); if(!rec) return;
  toast('Preparing download…');
  try{
    if(kind==='file') return await UI.saveFile(await Store.getBlob(rec), rec.name);
    const blob = rec.pdf ? await Store.getBlob(rec.pdf) : await renderDocBlob(rec);
    await UI.saveFile(blob, docFileName(rec));
  }catch(e){ console.error(e); toast('Download failed: '+e.message); }
}
// Opens a saved document or uploaded file in a popup on the same page
function editDoc(h){ document.querySelectorAll('.modal-bg').forEach(x=>x.remove()); state.docType = h.type; state.docBrand = h.brandId||''; state.docData = {...h.data, _docId:h.id}; if(location.hash==='#documents') render(); else location.hash='documents'; window.scrollTo(0,0); }
async function viewItem(kind, id){
  const rec = Store.get(kind, id); if(!rec) return;
  if(kind==='doc'){
    const title = `${Docs.TYPES[rec.type]?.label||'Document'}${rec.data?.number?' #'+rec.data.number:''} · ${rec.data?.brandName||rec.data?.company||''}`;
    modal({title, wide:true, body:`<div class="viewer" id="vw"><div class="doc-scale" id="vs">${Docs.render(rec.type, rec.data, S())}</div></div>`,
      foot:`<button class="btn" data-c>Close</button>${can('docs')?'<button class="btn" data-e>Edit</button>':''}<button class="btn pri" data-d>${icon('dl')}Download PDF</button>`,
      onMount(el, close){
        const vw = el.querySelector('#vw'), vs = el.querySelector('#vs');
        const fit = () => { const pg = vs.firstElementChild; if(!pg) return; const k = Math.min(1, (vw.clientWidth-36)/pg.offsetWidth); vs.style.transform = `scale(${k})`; vs.style.width = pg.offsetWidth*k+'px'; vs.style.height = pg.offsetHeight*k+'px'; };
        fit(); requestAnimationFrame(fit); vs.querySelectorAll('img').forEach(im=> im.addEventListener('load', fit));
        const ro = new ResizeObserver(fit); ro.observe(vw);
        el.querySelector('[data-c]').onclick = close;
        el.querySelector('[data-d]').onclick = ()=> downloadItem('doc', id);
        el.querySelector('[data-e]') && (el.querySelector('[data-e]').onclick = ()=>{ ro.disconnect(); close(); editDoc(rec); });
      }});
    return;
  }
  // uploaded file: show PDFs and images inline, other types offer a download
  const isPdf = /pdf/i.test(rec.mime||'') || /\.pdf$/i.test(rec.name||''), isImg = /^image\//i.test(rec.mime||'') || /\.(png|jpe?g|gif|webp|svg)$/i.test(rec.name||'');
  let url = '';
  const close = modal({title: rec.name||'File', wide:true, body:`<div class="viewer" id="vw"><div class="small muted" style="padding:30px">Loading…</div></div>`,
    foot:`<button class="btn" data-c>Close</button><button class="btn pri" data-d>${icon('dl')}Download</button>`,
    onMount(el, c){ el.querySelector('[data-c]').onclick = c; el.querySelector('[data-d]').onclick = ()=> downloadItem('file', id);
      new MutationObserver((_, o)=>{ if(!el.isConnected){ url && URL.revokeObjectURL(url); o.disconnect(); } }).observe(document.body, {childList:true}); }});
  const vw = document.querySelector('.modal-bg:last-child #vw'); if(!vw) return;
  if(!isPdf && !isImg){ vw.innerHTML = `<div style="padding:30px;text-align:center">This file type can’t be previewed here.<br><span class="small muted">Use Download to open it.</span></div>`; return; }
  try{
    let blob = await Store.getBlob(rec);
    if(isPdf && blob.type!=='application/pdf') blob = new Blob([blob], {type:'application/pdf'});
    url = URL.createObjectURL(blob);
    vw.innerHTML = isPdf ? `<iframe src="${url}" title="${esc(rec.name||'PDF')}"></iframe>` : `<img src="${url}" alt="${esc(rec.name||'')}">`;
  }catch(e){ vw.innerHTML = `<div style="padding:30px">Could not load the file: ${esc(e.message)}</div>`; }
}
async function deleteItem(kind, id){
  const rec = Store.get(kind, id); if(!rec) return false;
  if(!(await confirmBox(`Delete ${kind==='file'?rec.name:Docs.TYPES[rec.type]?.label+' '+(rec.data?.number||'')}?`))) return false;
  await Store.dropBlob(kind==='file'?rec:rec.pdf); await Store.remove(kind, id);
  if(kind==='doc' && rec.type==='invoice' && window.syncInvoiceBookings) try{ await window.syncInvoiceBookings(rec, true); }catch(e){ console.warn(e); }
  return true;
}
function uploadModal(brandId, onDone){
  const bl = brands().sort((a,b)=>a.name.localeCompare(b.name));
  modal({title:'Upload a file', narrow:true, body:`
    <label class="f">Exhibitor<select id="ub"><option value="">— choose —</option>${bl.map(b=>`<option value="${esc(b.id)}" ${b.id===brandId?'selected':''}>${esc(b.name)} · H${esc(b.hall)}</option>`).join('')}</select></label>
    <label class="f">What is it?<select id="uc">${FILE_CATS.map(c=>`<option>${c}</option>`).join('')}</select></label>
    <label class="f">File (PDF, image, Word, Excel…) — you can pick several<input type="file" id="uf" multiple></label>
    <label class="f">Note (optional)<input id="un" placeholder="e.g. advance payment 1 of 2"></label><div id="ust" class="small muted"></div>`,
    foot:`<button class="btn pri" id="ugo">${icon('up')}Upload</button>`, onMount(el, close){
      $('#ugo',el).onclick = async ()=>{
        const bId = $('#ub',el).value, files = [...$('#uf',el).files];
        if(!bId){ toast('Choose the exhibitor'); return; } if(!files.length){ toast('Choose a file'); return; }
        $('#ugo',el).disabled = true;
        try{ for(const [i,f] of files.entries()){ $('#ust',el).textContent = `Uploading ${i+1} of ${files.length}: ${f.name}`;
            const ref = await Store.putBlob(f, f.name);
            await Store.save('file', {id:Store.uid(), brandId:bId, name:f.name, category:$('#uc',el).value, mime:f.type, size:f.size, note:$('#un',el).value.trim(), createdBy:Store.me.name, ...ref}); }
          close(); toast(files.length>1?files.length+' files uploaded':'File uploaded'); onDone && onDone();
        }catch(e){ $('#ust',el).textContent = 'Upload failed: '+e.message; $('#ugo',el).disabled = false; }
      };
    }});
}
// All documents + uploads, newest first. brandId optional.
// Exhibitors with the same name (e.g. a second record made for extra booths) can be combined into one
const dupsOf = b => b.id ? brands().filter(x=> x.id!==b.id && x.name.trim().toLowerCase()===String(b.name||'').trim().toLowerCase()) : [];
async function mergeBrands(keep, dups){
  for(const d of dups){
    if(d.hall===keep.hall || !keep.hall) keep.booths = compactBooths([...parseBooths(keep.booths), ...parseBooths(d.booths)]);
    else keep.notes = [keep.notes, `Also booths ${d.booths} in Hall ${d.hall}`].filter(Boolean).join('\n');
    keep.hall ||= d.hall; keep.sqm = String(num(keep.sqm) + num(d.sqm) || keep.sqm || '');
    for(const k of ['logo','company','contact','designation','phone','email','ntn','address','country']) if(!keep[k] && d[k]) keep[k] = d[k];
    if(num(d.amount) && !num(keep.amount)) keep.amount = d.amount;
    for(const kind of ['doc','file','bus','ooh','gift','post']) for(const r of Store.all(kind).filter(r=> r.brandId===d.id || r.data?.brandId===d.id)){
      if(r.brandId===d.id) r.brandId = keep.id; if(r.data?.brandId===d.id) r.data.brandId = keep.id; await Store.save(kind, r, true); }
    if(d.logo) window.LogoLib?.add(d.logo, d.name);
    await Store.remove('brand', d.id);
  }
  await Store.save('brand', keep, true);
}
// When a document is saved, copy what it says back onto the exhibitor so the lists stay current.
// Money: the latest booth/sponsorship document sets the total; "received" only ever goes up.
const MONEY_DOCS = rec => rec.type!=='invoice' || (rec.data?.layout||'booth')!=='items';
async function syncBrandFromDoc(rec){
  const b = rec.brandId && Store.get('brand', rec.brandId); if(!b) return [];
  const d = rec.data||{}, ch = [], set = (k, v, label) => { if(String(b[k]??'')!==String(v)){ b[k] = v; ch.push(label); } };
  for(const [k, l] of [['company','company'],['contact','contact'],['designation','designation'],['phone','phone'],['email','email'],['ntn','NTN'],['address','address'],['country','country']])
    if(String(d[k]||'').trim()) set(k, String(d[k]).trim(), l);
  for(const k of ['hall','booths','sqm']) if(!String(b[k]||'').trim() && String(d[k]||'').trim()) set(k, String(d[k]).trim(), k);
  if(d.sponsor && d.sponsor!=='None' && SPONSORS.includes(d.sponsor)) set('sponsor', d.sponsor, 'sponsorship');
  // Booth / sponsorship money only: bus, billboard and gifting lines are paid separately and live on their own pages
  const items = d.items||[], sideLine = it => !!(window.invoiceLineKind && window.invoiceLineKind(it)) || /gift/i.test(`${it.title||''} ${it.desc||''}`);
  const hasSide = rec.type==='invoice' && items.some(sideLine);
  let boothAmt = num(d.amount);
  if(rec.type==='invoice' && (d.layout||'booth')==='items') boothAmt = hasSide ? items.filter(it=>!sideLine(it)).reduce((t,it)=>t+num(it.amount),0) : num(d.amount);
  if(boothAmt>0){ set('amount', String(boothAmt), 'amount'); if(d.currency) set('currency', d.currency, 'currency'); }
  if(!hasSide && num(d.received) > num(b.received)) set('received', String(num(d.received)), 'received');
  if(!b.status || b.status==='Lead' || b.status==='Booked' || (b.status==='Prospect' && rec.type==='invoice')) set('status', 'Proposed', 'status Proposed');   // Confirmed is only ever set by hand
  if(ch.length){ b.updatedAt = new Date().toISOString(); await Store.save('brand', b, true); }
  return ch;
}
// Which documents an exhibitor has: invoice, contract, booking form, confirmation letter
const DOC_CHIPS = [['invoice','Inv','Invoice'],['contract','Con','Contract'],['booking','Book','Booking form'],['confirmation','Conf','Confirmation letter']];
function docChips(brandId){
  const have = new Set(Store.all('doc').filter(d=>d.brandId===brandId).map(d=>d.type));
  return `<span class="dchips">${DOC_CHIPS.map(([t,s,l])=>`<i class="${have.has(t)?'on':''}" title="${l}${have.has(t)?' made':' not made yet'}">${s}</i>`).join('')}</span>`;
}
function itemsFor(brandId){
  const docs = Store.all('doc').filter(d=>!brandId || d.brandId===brandId).map(d=>({kind:'doc', id:d.id, brandId:d.brandId, date:d.createdAt, label:Docs.TYPES[d.type]?.label||d.type, ref:d.data?.number||'', name:docFileName(d), amount:d.data?.amount?money(d.data.amount,d.data.currency):'', by:d.createdBy||d.updatedBy||'', src:'Made here', rec:d}));
  const files = Store.all('file').filter(f=>!brandId || f.brandId===brandId).map(f=>({kind:'file', id:f.id, brandId:f.brandId, date:f.createdAt, label:f.category, ref:'', name:f.name, amount:'', by:f.createdBy||'', src:'Uploaded · '+fmtSize(f.size||0), note:f.note, rec:f}));
  return [...docs, ...files].sort((a,b)=>String(b.date).localeCompare(String(a.date)));
}
function itemsTable(list, {showBrand=false, canEdit=false}={}){
  if(!list.length) return '<div class="empty" style="padding:18px">No documents or files yet.</div>';
  return `<div class="tbl-wrap" style="max-height:360px"><table class="t"><thead><tr><th>Document</th>${showBrand?'<th>Exhibitor</th>':''}<th>File</th><th class="num">Amount</th><th>Date</th><th>By</th><th></th></tr></thead><tbody>
  ${list.map(x=>`<tr><td><b>${esc(x.label)}</b>${x.ref?' '+esc(x.ref):''}<div class="small muted">${esc(x.src)}</div></td>${showBrand?`<td class="bname">${Store.get('brand',x.brandId) ? esc(Store.get('brand',x.brandId).name) : `${esc(x.rec.data?.brandName||x.rec.data?.company||'—')}${x.brandId?' <span class="tag nobooth">exhibitor removed</span>':''}`}</td>`:''}
    <td class="small" style="max-width:240px;overflow-wrap:anywhere">${esc(x.name)}${x.note?`<div class="muted">${esc(x.note)}</div>`:''}</td><td class="num">${x.amount}</td><td style="white-space:nowrap">${esc(x.date?new Date(x.date).toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric'}):'')}</td><td class="small">${esc(x.by)}</td>
    <td style="white-space:nowrap"><button class="btn sm" data-view="${x.kind}:${esc(x.id)}">Open</button> <button class="btn sm" data-dl="${x.kind}:${esc(x.id)}">${icon('dl')}Download</button>${canEdit?` <button class="btn sm danger" data-rmi="${x.kind}:${esc(x.id)}" aria-label="Delete">${icon('trash')}</button>`:''}</td></tr>`).join('')}
  </tbody></table></div>`;
}
function wireItems(el, after){
  $$('[data-dl]',el).forEach(b=> b.onclick = ()=>{ const [k,id] = b.dataset.dl.split(':'); downloadItem(k,id); });
  $$('[data-rmi]',el).forEach(b=> b.onclick = async ()=>{ const [k,id] = b.dataset.rmi.split(':'); if(await deleteItem(k,id)) after && after(); });
  $$('[data-view]',el).forEach(b=> b.onclick = ()=>{ const [k,id] = b.dataset.view.split(':'); viewItem(k,id); });
}

// ================= BRAND MODAL =================
function brandModal(b, prefill){
  const isNew = !b; b = b ? structuredClone(b) : Store.newBrand(prefill||{});
  const ro = !can('brand');
  const st = S();
  const opt = (arr, v) => arr.map(x=>`<option ${x===v?'selected':''}>${esc(x)}</option>`).join('');
  const docsN = isNew ? 0 : itemsFor(b.id).length, showDocs = !isNew && fin();
  const tabs = [...(isNew?[]:[['over','Overview']]), ['main','Brand & booth'], ['contact','Contact'], ...(fin()?[['pay','Payment']]:[]), ...(showDocs?[['docs',`Documents${docsN?` <em>${docsN}</em>`:''}`]]:[])];
  const card = (title, hint, inner) => `<section class="fc"><header><h3>${title}</h3>${hint?`<p>${hint}</p>`:''}</header>${inner}</section>`;
  const bookSum = (k, fld, bc) => (b.id ? bookOf(b,k) : []).reduce((t,r)=>{ const c = curOf(r), v = num(r[fld]); return t+(c===bc ? v : Math.round(bc==='USD' ? v/usdRate() : v*usdRate())); },0);
  const payCard = () => { const mine = k => b.id ? bookOf(b,k) : [];
    const bs = mine('bus'), oo = mine('ooh'), gf = mine('gift');
    const row = (key, label, note, booked) => `<tr><td><b>${label}</b><div class="small muted">${note}</div></td>
      <td data-l="Amount"><input name="${key}Amount" aria-label="${label} amount" data-pa="${key}" value="${esc(b[key+'Amount']||'')}" inputmode="decimal" placeholder="0"></td>
      <td data-l="Received"><input name="${key}Received" aria-label="${label} received" data-pr="${key}" value="${esc(b[key+'Received']||'')}" inputmode="decimal" placeholder="0"></td><td class="num" data-l="Balance" data-pb="${key}"></td></tr>`;
    return `<div class="paysum"><div><span>Total</span><b id="ptA"></b></div><div class="ok"><span>Received</span><b id="ptR"></b></div><div class="due"><span>Balance to collect</span><b id="ptB"></b></div></div>
    <div class="paybar" aria-hidden="true"><i id="ptBar"></i></div>
    ${card('Payments', 'Each one is kept separately. For buses, billboards and gifting, click the figure to change it in the booking.', `
      <label class="f" style="max-width:130px">Currency<select name="currency">${opt(['PKR','USD'], b.currency||'PKR')}</select></label>
      <table class="t paytbl"><thead><tr><th style="width:34%">For</th><th>Amount</th><th>Received</th><th class="num">Balance</th></tr></thead><tbody>
        <tr><td><b id="payFor"></b><div class="small muted">space & sponsorship</div></td>
          <td data-l="Amount"><input name="amount" aria-label="Booth amount" value="${esc(b.amount)}" inputmode="decimal" placeholder="0"></td><td data-l="Received"><input name="received" aria-label="Booth received" value="${esc(b.received)}" inputmode="decimal" placeholder="0"></td><td class="num" data-l="Balance" id="bal"></td></tr>
        ${row('bus','Buses', bs.length ? `${bs.reduce((t,r)=>t+(num(r.buses)||1),0)} booked` : 'none booked', 0)}
        ${row('ooh','Billboards (OOH)', oo.length ? `${oo.length} booked` : 'none booked', 0)}
        ${row('gift','Gifting', gf.length ? `${gf.length} order${gf.length>1?'s':''}` : 'no orders', 0)}
      </tbody></table>`)}`; };
  const body = `
    <div class="fhead" id="fhead">
      <div class="fhero"><div class="prev" id="lp2"></div><div class="fh-t"><b id="fhN"></b><span id="fhB"></span></div><div class="fh-tags" id="fhT"></div></div>
      <div class="ftabs" role="tablist">${tabs.map(([k,l],n)=>`<button type="button" role="tab" data-tab="${k}" aria-selected="${!n}" class="${n?'':'on'}">${l}</button>`).join('')}</div>
    </div>
    ${isNew?'':'<div class="tp on" data-tp="over"><div id="ovw"></div></div>'}
    <div class="tp ${isNew?'on':''}" data-tp="main">
    ${dupsOf(b).length && can('brand') ? `<div class="led-warn" style="display:flex;gap:10px;align-items:center;justify-content:space-between">There ${dupsOf(b).length>1?'are':'is'} another “${esc(b.name)}” (${dupsOf(b).map(d=>'Hall '+esc(d.hall)+' · '+esc(d.booths||'no booths')).join('; ')}).<button type="button" class="btn sm" id="bmerge">Combine into this one</button></div>` : ''}
    ${card('Brand', '', `<div class="fbrand">
      <div class="logo-drop"><div class="prev" id="lp">${b.logo?`<img src="${esc(b.logo)}" alt="">`:'<span class="small muted">No logo</span>'}</div>
        <div class="row"><label class="btn sm">${icon('up')}Upload<input type="file" accept="image/*" id="lf" hidden></label><button type="button" class="btn sm" id="llib">From library</button><button type="button" class="btn sm ghost" id="lrm" title="Takes it off this exhibitor; it stays in the Logo Library">Remove</button></div></div>
      <div class="fcol"><label class="f">Brand name *<input name="name" value="${esc(b.name)}" required placeholder="Shown on the floor plan"></label>
      <label class="f">Company name for documents<input name="company" value="${esc(b.company)}" placeholder="Legal name, e.g. DJDC Pakistan"></label></div></div>`)}
    ${card('Booth', 'More than one group of booths? Separate them with commas.', `<div class="fbooth">
      <label class="f">Hall<select name="hall">${[...HallMap.HALLS.map(h=>[h,'Hall '+h]),['Other','No booth']].map(([v,l])=>`<option value="${v}" ${b.hall===v?'selected':''}>${l}</option>`).join('')}</select></label>
      <label class="f">Booth numbers<input name="booths" value="${esc(b.booths)}" placeholder="e.g. 25-36, 63-74"></label>
      <label class="f">Area (SQM)<input name="sqm" value="${esc(b.sqm)}" placeholder="auto"></label></div>
      <div id="bchk" class="fnote"></div>
      <div class="row"><span class="small muted">Name on the map:</span><label class="chk"><input type="checkbox" name="labelBold" ${b.labelBold?'checked':''}>Bold</label><label class="chk"><input type="checkbox" name="labelCaps" ${b.labelCaps?'checked':''}>CAPITALS</label></div>`)}
    ${card('Status & sponsorship', '', `<div class="grid2">
      <label class="f">Sponsorship level<select name="sponsor">${opt(['None',...SPONSORS], b.sponsor||'None')}</select></label>
      <label class="f">Type<select name="kind">${[...TYPES,...customTypes()].map(t=>`<option value="${esc(t)}" ${typeOf(b)===t?'selected':''}>${esc(t)}</option>`).join('')}<option value="__new">+ Add other type…</option></select></label></div>
      <label class="f" id="knewL" hidden>New type name<input id="knew" maxlength="30" placeholder="e.g. Media partner"></label>
      <select name="status" hidden>${opt(STATUSES, statusOf(b))}</select>
      <div class="fstat" role="group" aria-label="Status">${[['Prospect','Still talking'],['Proposed','Invoice sent'],['Confirmed','Payment done'],['Cancelled','Not coming']].map(([v,h])=>`<button type="button" data-st="${v}"><b>${v}</b><span>${h}</span></button>`).join('')}</div>`)}
    </div>
    <div class="tp" data-tp="contact">
    ${card('Contact person', '', `<div class="grid2">
      <label class="f">Name<input name="contact" value="${esc(b.contact)}"></label>
      <label class="f">Designation<input name="designation" value="${esc(b.designation)}"></label>
      <label class="f">Phone / WhatsApp<input name="phone" value="${esc(b.phone)}" inputmode="tel"></label>
      <label class="f">Email<input name="email" value="${esc(b.email)}" inputmode="email"></label></div>`)}
    ${card('Company details', 'Used on invoices, contracts and letters.', `<div class="grid2">
      <label class="f">NTN<input name="ntn" value="${esc(b.ntn)}"></label>
      <label class="f">Country<input name="country" value="${esc(b.country)}"></label></div>
      <label class="f">Address<input name="address" value="${esc(b.address)}"></label>`)}
    ${card('Notes', '', `<textarea name="notes" aria-label="Notes">${esc(b.notes)}</textarea>`)}
    </div>
    ${fin()?`<div class="tp" data-tp="pay">${payCard()}</div>`:''}
    ${showDocs?`<div class="tp" data-tp="docs">${card('Documents & files', 'Invoices, contracts, booking forms and letters for this exhibitor, plus anything you upload.', `<div class="row">${can('docs')?`<button type="button" class="btn sm" data-doc2>${icon('doc')}Make document</button>`:''}<button type="button" class="btn sm" data-up>${icon('up')}Upload file</button></div><div id="bfiles"></div>`)}</div>`:''}`;
  modal({title: isNew ? 'Add exhibitor / brand' : 'Exhibitor details', body,
    foot: (!isNew && HallMap.HALLS.includes(b.hall) && parseBooths(b.booths).length ? `<button class="btn left" data-hlplan title="Floor plan with ${esc(b.name)} framed in red">${icon('dl')}Highlighted plan</button>` : '') + (ro ? `<span class="muted small left">View only for your role</span>` : `${isNew||!can('brand')?'':`<button class="btn danger left" data-del>${icon('trash')}Delete</button>`}${!isNew && can('docs')?`<button class="btn" data-doc>${icon('doc')}Make document</button>`:''}<button class="btn" data-x2>Cancel</button><button class="btn pri" data-save>Save</button>`),
    onMount(el, close){
      el.querySelector('[data-hlplan]')?.addEventListener('click', ()=> highlightJPG(b.hall, [b.id]));
      const f = n => el.querySelector(`[name="${n}"]`);
      el.querySelector('.modal').classList.add('bm'); el.querySelector('.modal-h').after($('#fhead',el));   // summary + tabs stay put while the form scrolls
      const tab = k => { $$('[data-tab]',el).forEach(t=>{ const on = t.dataset.tab===k; t.classList.toggle('on',on); t.setAttribute('aria-selected',on); }); $$('[data-tp]',el).forEach(t=> t.classList.toggle('on', t.dataset.tp===k)); el.querySelector('.modal-b').scrollTop = 0; };
      $$('[data-tab]',el).forEach(t=> t.onclick = ()=>{ if(t.dataset.tab==='over') drawOver(); tab(t.dataset.tab); });
      // Overview: everything this brand has, in one look. Bookings open on top of this window and come back here.
      const bookable = !ro && can('ooh') && NAV.find(n=>n.id==='buses')?.roles.includes(Store.me.role);
      const drawOver = () => { const box = $('#ovw',el); if(!box) return;
        const v = n => f(n) ? f(n).value.trim() : String(b[n]||''), cur = v('currency')||'PKR', list = parseBooths(v('booths')), hall = v('hall'), sp = v('sponsor');
        const fig = (a, r) => { if(!fin() || !(a.pkr||r.pkr)) return ''; const d = {p:a.p-r.p, u:a.u-r.u, pkr:a.pkr-r.pkr}, neg = Math.round(d.pkr)<0; return `<dl><div><dt>Amount</dt><dd>${mix(a)||'0'}</dd></div><div><dt>Received</dt><dd>${mix(r)||'0'}</dd></div><div><dt>Balance</dt><dd class="${Math.round(d.pkr)?'due':'paid'}">${!Math.round(d.pkr)?'Paid':neg?mix({p:Math.abs(d.p),u:Math.abs(d.u),pkr:Math.abs(d.pkr)})+' extra':mix(d)}</dd></div></dl>`; };
        const figB = l => { const g = fld => sum2(l.map(r=>({currency:curOf(r), a:num(r[fld])})), x=>x.a); return fig(g('amount'), g('received')); }, figBooth = () => { const one = n => sum2([{currency:cur, a:num(v(n))}], x=>x.a); return fig(one('amount'), one('received')); };
        const tile = (k, ic, name, big, lines, right, btns) => `<section class="ot ${big?'':'none'}"><header>${icon(ic)}<h3>${name}</h3>${right?`<span>${right}</span>`:''}</header>${big?`<strong>${big}</strong>`:''}${lines.map(x=>`<p>${x}</p>`).join('')}${k==='booth'?figBooth():figB({bus:bs,ooh:oo,gift:gf}[k])}<div class="ob">${btns}</div></section>`;
        const btn = (a, l, pri) => `<button type="button" class="btn sm ${pri?'pri':''}" data-oa="${a}">${l}</button>`;
        const pays = l => { const t = sum2(l.map(r=>({currency:curOf(r), a:num(r.amount)})), x=>x.a); return !fin() || t.pkr ? '' : (l.every(r=>(r.billing||'').startsWith('FOC')) ? 'Free' : l.every(r=>r.billing==='Included in sponsorship') ? 'In sponsorship' : 'No amount yet'); };
        const more = (k, l, word) => bookable ? (l.length ? btn('open:'+k,'Edit')+btn('add:'+k,'Add more') : btn('add:'+k,'+ Add '+word)) : '';
        const bs = bookOf(b,'bus'), oo = bookOf(b,'ooh'), gf = bookOf(b,'gift'), loc = oo.filter(r=>r.location && r.location!=='To be assigned'), left = oo.length-loc.length;
        const nb = cntOf('bus',bs), ng = cntOf('gift',gf), t = k => el.querySelector('#'+k)?.textContent||'';
        upd();
        box.innerHTML = (fin()?`<div class="osum"><div><span>Total</span><b>${t('ptA')}</b></div><div><span>Received</span><b class="g">${t('ptR')}</b></div><div><span>Still to collect</span><b class="r">${t('ptB')}</b></div>${btn('tab:pay','Payments')}</div>`:'') + `<div class="ogrid">
          ${tile('booth','store','Booth space', list.length?`${list.length} booth${list.length===1?'':'s'}`:'', list.length?[`${hall==='Other'?'':`Hall ${esc(hall)} · `}${esc(compactBooths(list))}`, `${num(v('sqm'))||list.length*st.boothSqm} SQM${sp&&sp!=='None'?` · ${esc(sp)} sponsor`:''}`]:[`No booth${sp&&sp!=='None'?` · ${esc(sp)} sponsor`:''}`], '', ro?'':btn('tab:main',list.length?'Edit':'+ Add booth'))}
          ${tile('bus','bus','Buses', bs.length?`${nb||'?'} bus${nb===1?'':'es'}`:'', bs.length?[[...new Set(bs.map(r=>[r.city,r.type,r.route].filter(Boolean).join(' · ')).filter(Boolean))].map(esc).join('<br>')]:['No buses'], bs.length?pays(bs):'', more('bus',bs,'buses'))}
          ${tile('ooh','board','Billboards', oo.length?`${oo.length} billboard${oo.length===1?'':'s'}`:'', oo.length?[...loc.slice(0,3).map(r=>esc(r.location)), ...(loc.length>3?[`+ ${loc.length-3} more`]:[]), ...(left?[loc.length?`${left} without a location yet`:'Locations not decided yet']:[])]:['No billboards'], oo.length?pays(oo):'', more('ooh',oo,'billboards'))}
          ${tile('gift','gift','Gifting', gf.length?`${ng?ng.toLocaleString():'?'} item${ng===1?'':'s'}`:'', gf.length?gf.slice(0,3).map(r=>`${r.qty?num(r.qty).toLocaleString()+' ':''}${esc(r.item||'items')}${r.status?` · ${esc(r.status)}`:''}`):['No gifting'], gf.length?pays(gf):'', more('gift',gf,'gifting'))}</div>`
          + (showDocs?`<div class="odocs"><h3>Documents</h3>${(have=>DOC_CHIPS.map(([k,,l])=>`<span class="${have.has(k)?'on':''}">${have.has(k)?'✓':'–'} ${l}</span>`).join(''))(new Set(Store.all('doc').filter(d=>d.brandId===b.id).map(d=>d.type)))}${btn('tab:docs','Open')}</div>`:'');
        $$('[data-oa]',box).forEach(x=> x.onclick = ()=>{ const [a,k] = x.dataset.oa.split(':'); if(a==='tab') return tab(k); const pre = {brandId:b.id};
          a==='add' ? window.Bookings.add(k, pre) : window.Bookings.open(k, bookOf(b,k), b.name, pre); });
      };
      // buses / billboards / gifting: amount and received come from the bookings themselves, and are changed there
      const fromBookings = () => { for(const k of KS) for(const [at,fld] of [['pa','amount'],['pr','received']]){ const i = el.querySelector(`[data-${at}="${k}"]`); if(!i) continue; const has = !isNew && bookOf(b,k).length>0; i.placeholder = has ? bookSum(k, fld, f('currency')?.value||'PKR').toLocaleString() : '0'; i.readOnly = has && !i.value; i.title = i.readOnly ? 'Comes from the booking. Click to change it there.' : ''; i.classList.toggle('frm', i.readOnly);
          i.onclick = () => { if(i.readOnly && bookable) window.Bookings.open(k, bookOf(b,k), b.name, {brandId:b.id}); }; } };
      fromBookings(); f('currency')?.addEventListener('change', fromBookings);
      if(!isNew){ const seen = new MutationObserver(()=>{ if(!el.isConnected) return seen.disconnect(); if(el===[...document.querySelectorAll('.modal-bg')].pop()){ // back from a booking: refresh what is shown
          fromBookings(); drawOver(); } }); seen.observe(document.body,{childList:true}); }
      const head = () => { const sp = f('sponsor').value, st2 = f('status').value, hall = f('hall').value, bo = f('booths').value.trim();
        $('#fhN',el).textContent = f('name').value.trim() || 'New brand'; $('#fhB',el).textContent = hall==='Other' || !bo ? 'No booth' : `Hall ${hall} · Booth ${bo}`;
        $('#fhT',el).innerHTML = `${sp!=='None'?`<span class="tag ${esc(sp)}">${esc(sp)} sponsor</span>`:''}<span class="tag st-${esc(st2)}">${esc(st2)}</span>`;
        $('#lp2',el).innerHTML = b.logo ? `<img src="${esc(b.logo)}" alt="">` : `<span>${esc((f('name').value.trim()[0]||'+').toUpperCase())}</span>`;
        $$('[data-st]',el).forEach(x=>{ const on = x.dataset.st===st2; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); });
        if($('#payFor',el)) $('#payFor',el).textContent = sp!=='None' ? 'Sponsorship / booth' : 'Exhibitor booth'; };
      $$('[data-st]',el).forEach(x=>{ x.disabled = ro; x.onclick = ()=>{ f('status').value = x.dataset.st; head(); }; });
      // level, booths and type stay in step: a level makes it a sponsor, booths make it a booth sponsor
      const setK = v => { f('kind').value = v; $('#knewL',el).hidden = v!=='__new'; }, booth = () => hasBooth({hall:f('hall').value, booths:f('booths').value});
      f('kind').addEventListener('change', ()=>{ const v = f('kind').value; setK(v); if(v==='__new') $('#knew',el).focus(); if(v==='Exhibitor') f('sponsor').value = 'None'; head(); });
      f('sponsor').addEventListener('change', ()=>{ const k = f('kind').value; if(f('sponsor').value!=='None' && k==='Exhibitor') setK(booth() ? 'Booth sponsor' : 'Other sponsor'); else if(f('sponsor').value==='None' && k==='Booth sponsor') setK('Exhibitor'); });
      let had = booth(); const reK = () => { const now = booth(); if(now===had) return; had = now; const k = f('kind').value; if(now && k==='Other sponsor') setK('Booth sponsor'); else if(!now && k==='Booth sponsor') setK('Other sponsor'); };
      f('booths').addEventListener('change', reK); f('hall').addEventListener('change', reK);
      ['name','booths'].forEach(n=> f(n).addEventListener('input', head)); ['hall','sponsor'].forEach(n=> f(n).addEventListener('change', head));
      new MutationObserver(head).observe($('#lp',el), {childList:true}); head();
      if(ro) $$('input,select,textarea,label.btn,#lrm,#llib', el).forEach(x=>{ if(x.matches('input,select,textarea')) x.disabled=true; else x.style.display='none'; });
      const upd = () => {
        const tmp = {...b, hall:f('hall').value, booths:f('booths').value};
        const c = HallMap.boothCheck(tmp, brands()); const n = c.list.length;
        let h = n ? `<b>${n} booth${n>1?'s':''} · ${num(f('sqm').value)||n*st.boothSqm} SQM</b> · ${esc(compactBooths(c.list))}` : '<span class="muted">No booths yet — you can add the brand now and assign booths later.</span>';
        if(n && tmp.hall!=='Other') h += c.onMap ? ` · <span style="color:var(--green)">all on Hall ${esc(tmp.hall)} plan ✓</span>` : ` · <span style="color:#6b21a8">${c.off.length} not on the Hall ${esc(tmp.hall)} plan (${esc(c.off.slice(0,8).join(', '))}) — listed but not drawn</span>`;
        if(c.clash.length) h += `<br><span style="color:var(--red)">Already taken: ${esc(c.clash.slice(0,6).join('; '))}</span>`;
        $('#bchk',el).innerHTML = h;
        if($('#bal',el)){ const cur = f('currency').value, fmt = v => money(v, cur), booked = {bus:Store.all('bus'), ooh:Store.all('ooh'), gift:Store.all('gift')};
          const bal = num(f('amount').value) - num(f('received').value); $('#bal',el).textContent = num(f('amount').value) ? fmt(bal) : '';
          let tA = num(f('amount').value), tR = num(f('received').value);
          for(const key of ['bus','ooh','gift']){ const a = el.querySelector(`[data-pa="${key}"]`), r = el.querySelector(`[data-pr="${key}"]`);
            const amt = a.value.trim()!=='' ? num(a.value) : num(a.placeholder), rec = r.value.trim()!=='' ? num(r.value) : num(r.placeholder); tA += amt; tR += rec;
            el.querySelector(`[data-pb="${key}"]`).textContent = amt||rec ? fmt(amt-rec) : ''; }
          $('#ptA',el).textContent = fmt(tA); $('#ptR',el).textContent = fmt(tR); $('#ptB',el).textContent = fmt(tA-tR); $('#ptBar',el).style.width = (tA>0 ? Math.min(100, tR/tA*100) : 0)+'%'; }
      };
      ['hall','booths','sqm','amount','received','currency'].forEach(n=> f(n)?.addEventListener('input', upd)); $$('[data-pa],[data-pr]',el).forEach(i=> i.addEventListener('input', upd)); f('currency')?.addEventListener('change', upd); upd(); drawOver();
      $('#lf',el)?.addEventListener('change', async e=>{ const file = e.target.files[0]; if(!file) return; b.logo = await UI.readImage(file, 420); $('#lp',el).innerHTML = `<img src="${b.logo}" alt="">`; window.LogoLib?.add(b.logo, f('name').value || file.name); });
      $('#bmerge',el) && ($('#bmerge',el).onclick = async ()=>{ const ds = dupsOf(b);
        if(!(await confirmBox(`Combine ${ds.length} duplicate “${b.name}” record${ds.length>1?'s':''} into this one? Booths, documents, files, logo and bookings move here and the duplicate is removed.`, 'Combine'))) return;
        await mergeBrands(b, ds); close(); toast(`Combined into ${b.name}`); render(); });
      $('#llib',el) && ($('#llib',el).onclick = async ()=>{ const src = await window.LogoLib.pick({title:`Logo for ${f('name').value||'this exhibitor'}`, current:b.logo}); if(src){ b.logo = src; $('#lp',el).innerHTML = `<img src="${esc(src)}" alt="">`; } });
      $('#lrm',el) && ($('#lrm',el).onclick = ()=>{ b.logo=''; $('#lp',el).innerHTML='<span class="small muted">No logo</span>'; });
      el.querySelector('[data-x2]')?.addEventListener('click', close);
      el.querySelector('[data-save]')?.addEventListener('click', async ()=>{
        $$('input[name],select[name],textarea[name]', el).forEach(i=> b[i.name] = i.type==='checkbox' ? i.checked : i.value.trim());
        if(!b.name){ toast('Brand name is required'); tab('main'); f('name').focus(); return; }
        if(b.kind==='__new'){ b.kind = await addType($('#knew',el).value); if(!b.kind){ toast('Write a name for the new type'); tab('main'); $('#knew',el).focus(); return; } }
        // keep sponsors on automatic when that gives the same answer, so assigning a booth on the plan moves them by itself
        if(['Booth sponsor','Other sponsor'].includes(b.kind) && autoType({...b, kind:'Sponsor (no stall)'})===b.kind) b.kind = 'Sponsor (no stall)';
        if(b.logo) window.LogoLib?.add(b.logo, b.name);
        b.booths = b.booths ? compactBooths(parseBooths(b.booths)) : '';
        await Store.save('brand', b); close(); toast('Saved '+b.name); state.sel.clear();
      });
      el.querySelector('[data-del]')?.addEventListener('click', async ()=>{ if(await confirmBox(`Delete ${b.name}? This removes it from the map and lists. Its invoices and other documents stay in the Document Library, and its logo stays in the Logo Library.`)){ if(b.logo) window.LogoLib?.add(b.logo, b.name); await Store.remove('brand', b.id); close(); toast('Deleted'); } });
      el.querySelector('[data-doc]')?.addEventListener('click', ()=>{ close(); state.docBrand=b.id; state.docData=null; location.hash='documents'; });
      el.querySelector('[data-doc2]')?.addEventListener('click', ()=>{ close(); state.docBrand=b.id; state.docData=null; location.hash='documents'; });
      const files = () => { const box = $('#bfiles',el); if(!box) return; box.innerHTML = itemsTable(itemsFor(b.id), {canEdit:can('docs')||can('brand')}); wireItems(box, files); };
      files(); el.querySelector('[data-up]')?.addEventListener('click', ()=> uploadModal(b.id, files));
    }});
}

// ================= FLOOR PLANS =================
// brands whose booth / sponsorship money has come in, in full or in part (hidden from roles that can't see money)
const paidBrands = () => brands().filter(b=>b.status!=='Cancelled' && num(b.received)>0);
const paidOn = () => fin() && state.showPaid ? paidBrands().map(b=>b.id) : [];
function viewFloor(m){
  const h = state.hall, all = brands(), occ = HallMap.occupancy(all, h);
  const list = all.filter(b=>b.hall===h).sort((a,b)=>a.name.localeCompare(b.name));
  const hlHere = list.filter(b=>state.hl.has(b.id)), hl = hlHere.map(b=>b.id);
  const total = HallMap.boothsOnPlan(h).length, used = HallMap.boothsOnPlan(h).filter(n=>occ[n]).length;
  const paid = paidOn(), pOn = fin() && state.showPaid, inHall = pOn ? paidBrands().filter(b=>b.hall===h && boothCount(b)) : [], full = inHall.filter(b=>num(b.received)>=num(b.amount));
  const odd = pOn ? list.filter(b=>statusOf(b)==='Confirmed' && b.kind!=='Feature' && !num(b.received)) : [];
  const payTag = b => !pOn || !num(b.received) ? '' : num(b.received)>=num(b.amount) ? '<span class="tag pfull">Full</span>' : `<span class="tag ppart">Partial ${Math.round(num(b.received)/num(b.amount)*100)}%</span>`;
  m.innerHTML = topbar('Floor Plans', `<button class="btn" id="svg1" title="Vector file — opens in Adobe Illustrator">${icon('dl')}Hall ${h} vector (SVG)</button><button class="btn" id="jpg1">${icon('dl')}Hall ${h} JPG</button><button class="btn" id="pdf1">${icon('dl')}Hall ${h} PDF</button><button class="btn" id="pdfall">${icon('dl')}All halls PDF</button>${can('brand')?`<button class="btn pri" id="add">${icon('plus')}Add brand</button>`:''}`) + `
  <div class="map-tools"><div class="seg">${HallMap.HALLS.map(x=>`<button data-h="${x}" class="${x===h?'on':''}">Hall ${x}</button>`).join('')}</div>
    <label class="chk"><input type="checkbox" id="free" ${state.showFree?'checked':''}>Highlight free booths</label>
    <label class="chk"><input type="checkbox" id="logos" ${state.showLogos?'checked':''}>Show logos instead of names</label>
    ${fin()?`<label class="chk paidchk"><input type="checkbox" id="paidb" ${state.showPaid?'checked':''}><i></i>Show payment received</label>`:''}
    ${can('brand')?`<label class="chk" title="Click a booth to change its number"><input type="checkbox" id="ednum" ${state.editNums?'checked':''}>Edit booth numbers</label>`:''}
    <select id="hlpick" style="width:auto;min-height:32px;padding:4px 8px" title="Frame a brand in red, then download and send"><option value="">Highlight a brand…</option>${list.filter(b=>!state.hl.has(b.id) && parseBooths(b.booths).length).map(b=>`<option value="${esc(b.id)}">${esc(b.name)}</option>`).join('')}</select>
    ${hlHere.map(b=>`<span class="hlchip">${esc(b.name)}<button data-unhl="${esc(b.id)}" aria-label="Remove highlight">×</button></span>`).join('')}
    ${hlHere.length?`<button class="btn sm" id="hljpg">${icon('dl')}Download highlighted JPG</button><button class="btn sm" id="hlclr">Clear</button>`:''}
    <span class="spacer"></span><span class="muted small">${used}/${total} booths booked · ${total-used} free. ${state.editNums?'<b>Editing numbers:</b> click any booth to change its number.':can('brand')?'Click free booths to select, then assign. Click a brand to edit.':'Click a brand to view.'}</span></div>
  ${pOn?`<div class="paidbar"><i></i><div><b>${inHall.length} brand${inHall.length===1?'':'s'} in Hall ${h} ${inHall.length===1?'has':'have'} paid</b> · ${full.length} in full, ${inHall.length-full.length} partly · ${inHall.reduce((t,b)=>t+boothCount(b),0)} booths in dark green${odd.length?`<small>Confirmed but no received amount written, so not green: ${odd.map(b=>`<button class="lnk in" data-odd="${esc(b.id)}">${esc(b.name)}</button>`).join(', ')}</small>`:''}</div><span class="spacer"></span><button class="btn sm" id="pjpg">${icon('dl')}Hall ${h} JPG</button><button class="btn sm" id="ppdf">${icon('dl')}All halls PDF</button></div>`:''}
  <div class="map-side"><div>
    <div class="map-box"><div class="map-wrap" id="mapw">${HallMap.svg({hall:h, brands:all, selected:state.sel, showFree:state.showFree, showLogos:state.showLogos, highlight:hl, paid:paidOn()})}</div>${can('brand')?`<button class="map-ed" id="ledit" title="Edit layout: move, resize, split or merge booth blocks" aria-label="Edit layout"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/></svg><span>Edit layout</span></button>`:''}<button class="map-fs" id="fullmap2" title="Full screen" aria-label="Full screen"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg></button></div>
    <div class="legend"><span><i style="background:#c4dea4"></i>Under mezzanine stall</span><span><i style="background:#f7e76e"></i>3×3 meter stall</span><span><i style="background:#fff"></i>Free booth (when highlighted)</span><span><i style="background:#ffb27a"></i>Selected</span><span><i style="background:#ff9b8a"></i>Double-booked</span><span>Sponsor tags (TITLE, PLATINUM, DIAMOND, GOLD) are added under the brand automatically.</span></div>
    <div id="selbar"></div>
  </div>
  <div class="panel mini-list"><div class="panel-h"><h3>Hall ${h} brands (${list.length})</h3></div>
    ${list.map(b=>{ const c = HallMap.boothCheck(b, all); return `<div class="it" data-id="${esc(b.id)}">${logoHTML(b)}<div style="flex:1"><div class="bname">${esc(b.name)} ${tierTag(b)} ${payTag(b)}</div><div class="small muted">${esc(b.booths||'no booths')} ${c.onMap?'':'<span class="tag offmap">off plan</span>'} ${c.clash.length?'<span class="tag st-Cancelled">clash</span>':''}</div></div></div>`; }).join('') || '<div class="empty">No brands in this hall yet.</div>'}
  </div></div>`;
  wireTop(m);
  $$('.seg button', m).forEach(b=> b.onclick = ()=>{ state.hall=b.dataset.h; state.sel.clear(); render(); });
  $('#free',m).onchange = e => { state.showFree = e.target.checked; render(); };
  $('#paidb',m) && ($('#paidb',m).onchange = e => { state.showPaid = e.target.checked; render(); });
  $$('[data-odd]',m).forEach(x=> x.onclick = ()=> brandModal(Store.get('brand', x.dataset.odd)));
  $('#pjpg',m) && ($('#pjpg',m).onclick = ()=> $('#jpg1',m).click()); $('#ppdf',m) && ($('#ppdf',m).onclick = ()=> mapPDF(HallMap.HALLS));
  $('#logos',m).onchange = e => { state.showLogos = e.target.checked; render(); };
  $('#fullmap2',m).onclick = ()=> fullMap(h, hl);
  $('#ledit',m) && ($('#ledit',m).onclick = ()=> window.openLayoutEditor(h));
  $('#ednum',m) && ($('#ednum',m).onchange = e => { state.editNums = e.target.checked; state.sel.clear(); render(); });
  $('#hlpick',m).onchange = e => { if(e.target.value){ state.hl.add(e.target.value); render(); } };
  $$('[data-unhl]',m).forEach(x=> x.onclick = ()=>{ state.hl.delete(x.dataset.unhl); render(); });
  $('#hlclr',m) && ($('#hlclr',m).onclick = ()=>{ state.hl.clear(); render(); });
  $('#hljpg',m) && ($('#hljpg',m).onclick = ()=> highlightJPG(h, hl));
  $('#add',m) && ($('#add',m).onclick = ()=> brandModal(null, {hall:h}));
  $$('.mini-list .it', m).forEach(it=> it.onclick = ()=> brandModal(Store.get('brand', it.dataset.id)));
  $('#mapw',m).addEventListener('click', e=>{
    const g = e.target.closest('.cell'); if(!g) return; const n = g.dataset.b;
    if(state.editNums && can('brand')){ boothNumModal(h, n); return; }
    const o = occ[n]; if(o){ brandModal(o[0]); return; }
    if(!can('brand')) return;
    state.sel.has(n) ? state.sel.delete(n) : state.sel.add(n);
    $('#mapw',m).innerHTML = HallMap.svg({hall:h, brands:all, selected:state.sel, showFree:state.showFree, showLogos:state.showLogos, highlight:hl, paid:paidOn()}); selbar();
  });
  const selbar = () => {
    const el = $('#selbar', m); const arr = [...state.sel];
    if(!arr.length){ el.innerHTML=''; return; }
    const others = all.filter(b=>b.hall===h || b.hall==='Other').sort((a,b)=>a.name.localeCompare(b.name));
    el.innerHTML = `<div class="selbar"><b>${arr.length} booth${arr.length>1?'s':''} selected</b><span>${esc(compactBooths(arr))} · ${arr.length*S().boothSqm} SQM</span><span class="spacer"></span>
      <button class="btn sun sm" id="asnew">${icon('plus')}New brand here</button>
      <select id="asex" style="width:auto;min-height:32px;padding:4px 8px"><option value="">Add to existing brand…</option>${others.map(b=>`<option value="${esc(b.id)}">${esc(b.name)}</option>`).join('')}</select>
      <button class="btn sm" id="asclr">Clear</button></div>`;
    $('#asnew',el).onclick = ()=> brandModal(null, {hall:h, booths:compactBooths(arr)});
    $('#asclr',el).onclick = ()=>{ state.sel.clear(); render(); };
    $('#asex',el).onchange = async e=>{ const b = Store.get('brand', e.target.value); if(!b) return;
      b.hall = h; b.booths = compactBooths([...parseBooths(b.booths), ...arr]); await Store.save('brand', b); state.sel.clear(); toast('Booths added to '+b.name); };
  };
  selbar();
  $('#pdf1',m).onclick = ()=> mapPDF([h], hl);
  $('#svg1',m).onclick = async ()=>{ toast('Building vector file…');
    try{ await UI.saveFile(await HallMap.exportSVG(h, brands(), {showLogos:state.showLogos, highlight:hl, paid:paidOn()}), planName(h, hl, 'svg')); }catch(e){ console.error(e); toast('Vector export failed: '+e.message); } };
  $('#jpg1',m).onclick = async ()=>{ toast('Building image…');
    try{ await UI.saveFile(await HallMap.exportJPG(h, brands(), {showLogos:state.showLogos, highlight:hl, paid:paidOn()}), planName(h, hl, 'jpg')); }catch(e){ console.error(e); toast('Image failed: '+e.message); } };
  $('#pdfall',m).onclick = ()=> mapPDF(HallMap.HALLS);
}
// Full-screen floor plan with zoom and pan (wheel / pinch / buttons, drag to move)
function fullMap(h, hl){
  const ov = document.createElement('div'); ov.className = 'fmap';
  let hall = h, k = 1, x = 0, y = 0;
  ov.innerHTML = `<div class="fmap-bar"><div class="seg">${HallMap.HALLS.map(n=>`<button data-fh="${n}">Hall ${n}</button>`).join('')}</div>
    <span class="spacer"></span><button class="btn sm" data-z="-1">−</button><button class="btn sm" data-z="0">Fit</button><button class="btn sm" data-z="1">+</button><button class="btn sm" id="fclose">✕ Close</button></div>
    <div class="fmap-view"><div class="fmap-in"></div></div>`;
  document.body.appendChild(ov);
  const view = ov.querySelector('.fmap-view'), inner = ov.querySelector('.fmap-in');
  const apply = () => { inner.style.transform = `translate(${x}px,${y}px) scale(${k})`; };
  const fit = () => { k = 1; x = 0; y = 0; apply(); };
  const draw = () => { inner.innerHTML = HallMap.svg({hall, brands:brands(), showFree:state.showFree, showLogos:state.showLogos, highlight: hall===h ? hl : [], paid:paidOn()});
    const sv = inner.querySelector('svg'); sv.removeAttribute('width'); sv.removeAttribute('height');
    const [, H] = HallMap.SZ(hall), vw = view.clientWidth - 24, vh = view.clientHeight - 24, sc = Math.min(vw/1600, vh/H);
    sv.style.width = 1600*sc+'px'; sv.style.height = H*sc+'px';
    ov.querySelectorAll('[data-fh]').forEach(b=> b.classList.toggle('on', b.dataset.fh===hall)); fit(); };
  const zoomAt = (f, cx, cy) => { const r = view.getBoundingClientRect(); cx ??= r.width/2; cy ??= r.height/2;
    const nk = Math.min(8, Math.max(1, k*f)); x = cx - (cx - x)*nk/k; y = cy - (cy - y)*nk/k; k = nk; if(k===1){ x=0; y=0; } apply(); };
  ov.querySelectorAll('[data-fh]').forEach(b=> b.onclick = ()=>{ hall = b.dataset.fh; draw(); });
  ov.querySelectorAll('[data-z]').forEach(b=> b.onclick = ()=> +b.dataset.z ? zoomAt(+b.dataset.z>0?1.4:1/1.4) : fit());
  view.addEventListener('wheel', e=>{ e.preventDefault(); const r = view.getBoundingClientRect(); zoomAt(e.deltaY<0?1.15:1/1.15, e.clientX-r.left, e.clientY-r.top); }, {passive:false});
  const pts = new Map(); let last = null, pinch = null;
  view.addEventListener('pointerdown', e=>{ view.setPointerCapture(e.pointerId); pts.set(e.pointerId, e); last = {x:e.clientX, y:e.clientY}; });
  view.addEventListener('pointermove', e=>{ if(!pts.has(e.pointerId)) return; pts.set(e.pointerId, e);
    if(pts.size===2){ const [a,b] = [...pts.values()], d = Math.hypot(a.clientX-b.clientX, a.clientY-b.clientY), r = view.getBoundingClientRect();
      if(pinch) zoomAt(d/pinch, (a.clientX+b.clientX)/2-r.left, (a.clientY+b.clientY)/2-r.top); pinch = d; return; }
    if(last && k>1){ x += e.clientX-last.x; y += e.clientY-last.y; apply(); } last = {x:e.clientX, y:e.clientY}; });
  const up = e=>{ pts.delete(e.pointerId); if(pts.size<2) pinch = null; if(!pts.size) last = null; };
  view.addEventListener('pointerup', up); view.addEventListener('pointercancel', up);
  view.addEventListener('dblclick', e=>{ const r = view.getBoundingClientRect(); k>1 ? fit() : zoomAt(2.2, e.clientX-r.left, e.clientY-r.top); });
  const close = ()=>{ document.removeEventListener('keydown', onKey); window.removeEventListener('resize', draw); if(document.fullscreenElement) document.exitFullscreen().catch(()=>{}); ov.remove(); };
  const onKey = e=>{ if(e.key==='Escape') close(); if(e.key==='+'||e.key==='=') zoomAt(1.4); if(e.key==='-') zoomAt(1/1.4); };
  document.addEventListener('keydown', onKey); window.addEventListener('resize', draw);
  ov.querySelector('#fclose').onclick = close;
  document.addEventListener('fullscreenchange', function f(){ if(!document.fullscreenElement && ov.isConnected){ document.removeEventListener('fullscreenchange', f); close(); } });
  ov.requestFullscreen?.().catch(()=>{}).finally(()=> setTimeout(draw, 60));
  draw();
}
// Change one booth's number on the plan; brands that use the old number move to the new one
function boothNumModal(h, cur){
  const orig = HallMap.TO_ORIG[h][cur] || cur, map = structuredClone(S().boothNums || {}), hm = map[h] ||= {};
  const users = brands().filter(b=>b.hall===h && parseBooths(b.booths).includes(cur));
  modal({title:`Hall ${h} · booth ${cur}`, narrow:true, body:`
    <label class="f">New booth number<input id="nn" value="${esc(cur)}" maxlength="8" autocomplete="off"></label>
    <p class="small muted" style="margin:6px 0 0">${orig!==cur?`Original number on the plan: <b>${esc(orig)}</b>. `:''}${users.length?`Booked by <b>${esc(users.map(b=>b.name).join(', '))}</b> — their booth list updates too.`:'This booth is free.'}</p>
    <p class="small" id="nerr" style="color:var(--red);margin:6px 0 0"></p>`,
    foot:`${orig!==cur?'<button class="btn left" id="nrs">Back to original</button>':''}<button class="btn" data-x>Cancel</button><button class="btn pri" id="nok">Save number</button>`,
    onMount(el, close){
      const inp = $('#nn',el); inp.focus(); inp.select();
      el.querySelector('[data-x]').onclick = close;
      const apply = async (val) => {
        val = String(val||'').trim().toUpperCase().replace(/\s+/g,'');
        if(!val){ $('#nerr',el).textContent = 'Enter a booth number.'; return; }
        if(!/^[0-9A-Z]+$/.test(val)){ $('#nerr',el).textContent = 'Use only numbers and letters (e.g. 151 or 23A).'; return; }
        if(val!==cur && HallMap.GEO[h][val]){ $('#nerr',el).textContent = `Booth ${val} already exists in Hall ${h}.`; return; }
        if(val===orig) delete hm[orig]; else hm[orig] = val;
        if(!Object.keys(hm).length) delete map[h];
        for(const b of users){ b.booths = compactBooths(parseBooths(b.booths).map(x=> x===cur ? val : x)); await Store.save('brand', b, true); }
        await Store.saveSettings({boothNums: map}); close(); toast(`Booth ${cur} is now ${val}`); render();
      };
      $('#nok',el).onclick = ()=> apply(inp.value);
      inp.addEventListener('keydown', e=>{ if(e.key==='Enter') apply(inp.value); });
      $('#nrs',el) && ($('#nrs',el).onclick = ()=> apply(orig));
    }});
}
const planName = (h, ids, ext) => { const names = ids.map(id=>Store.get('brand',id)?.name).filter(Boolean).map(n=>n.replace(/[^\p{L}\p{N}]+/gu,'-').replace(/^-|-$/g,''));
  return `Solar-Storage-2027-Hall-${h}${names.length?'-'+names.join('-'):''}${paidOn().length?'-Payments':''}.${ext}`; };
async function highlightJPG(h, ids){
  toast('Building highlighted plan…');
  try{ await UI.saveFile(await HallMap.exportJPG(h, brands(), {showLogos:state.showLogos, highlight:ids}), planName(h, ids, 'jpg')); }catch(e){ console.error(e); toast('Image failed: '+e.message); }
}
async function mapPDF(halls, hl=[]){
  toast('Building PDF…');
  try{ const blob = await HallMap.exportPDF(halls, brands(), {showLogos:state.showLogos, withList:true, highlight:hl, paid:paidOn()});
    await UI.saveFile(blob, halls.length>1 ? `Solar-Storage-2027-All-Halls${paidOn().length?'-Payments':''}.pdf` : planName(halls[0], hl, 'pdf'));
  }catch(e){ console.error(e); toast('PDF failed: '+e.message); }
}

// ================= EXHIBITORS =================
function filtered(){
  const f = state.filt, q = f.q.toLowerCase(), all = brands();
  let l = all.filter(b=>{
    const hasBooth = b.hall!=='Other' && parseBooths(b.booths).length>0;
    if(f.hall==='none' ? hasBooth : f.hall && b.hall!==f.hall) return false;
    if(!inCat(b, f.cat)) return false;
    if(f.has){ const n = KS.filter(k=>bookOf(b,k).length); if(f.has==='none' ? n.length : f.has==='any' ? !n.length : !n.includes(f.has)) return false; }
    if(f.sponsor==='any' ? !(b.sponsor&&b.sponsor!=='None') : f.sponsor && (b.sponsor||'None')!==f.sponsor) return false;
    if(f.status && statusOf(b)!==f.status) return false;
    if(f.map==='on' && !hasBooth || f.map==='off' && hasBooth) return false;

    if(q && !(`${b.name} ${b.company} ${b.booths} ${b.contact} ${b.phone} ${b.email}`.toLowerCase().includes(q))) return false;
    return true;
  });
  const {k,d} = state.sort, firstNum = b => parseInt(parseBooths(b.booths)[0])||9999;
  const val = b => k==='booths'?firstNum(b): k==='count'?boothCount(b): k==='sqm'?sqmOf(b): k==='amount'?num(b.amount): k==='received'?num(b.received): k==='balance'?num(b.amount)-num(b.received): k==='pipe'?pipeDone(b): KS.includes(k)?cntOf(k,bookOf(b,k)):  k==='type'?String([...TYPES].indexOf(typeOf(b))+1||9)+typeOf(b)+String(SPONSORS.indexOf(b.sponsor)+1||9): k==='hall'?(b.hall+'').padStart(5,'0')+String(firstNum(b)).padStart(5,'0') : String(b[k]||'').toLowerCase();
  return l.sort((a,b)=>{ const x=val(a), y=val(b); return (x>y?1:x<y?-1:0)*d; });
}
function viewExhibitors(m){
  const f = state.filt, all = brands(), custom = customTypes(), sp = ['sponsor','Booth sponsor','Other sponsor'].includes(f.cat);
  if(f.sponsor==='any') f.sponsor = '';            // that choice belongs to the marketing pages; here it is the Sponsors tab
  if(f.cat && f.cat!=='sponsor' && ![...TYPES,...custom].includes(f.cat)) f.cat = '';
  const l = filtered(), cnt = c => all.filter(b=>inCat(b,c)).length;
  const tabBtn = (c, lab, on) => `<button data-cat="${esc(c)}" class="${on?'on':''}" aria-pressed="${on}">${esc(lab)} <em>${cnt(c)}</em></button>`;
  const sel = (id, arr, v, lab) => `<select id="${id}"><option value="">${lab}</option>${arr.map(([a,b])=>`<option value="${a}" ${v===a?'selected':''}>${b}</option>`).join('')}</select>`;
  const th = (k, l, cls='') => `<th class="sort ${cls}" data-k="${k}">${l}${state.sort.k===k?(state.sort.d>0?' ▲':' ▼'):''}</th>`;
  const nf = [f.hall, f.sponsor, f.map, f.status, f.has].filter(Boolean).length, open = state.exOpen;
  const showType = !f.cat || sp;
  const none = `<tr><td colspan="14"><div class="empty">${f.cat && !cnt(f.cat) ? `Nothing here yet.${can('brand')?` Use “Add brand”, or open any brand and change its Type.${custom.includes(f.cat)?` <button class="lnk" id="rmcat" style="margin:8px auto 0">Remove this type</button>`:''}`:''}` : 'No brands match these filters.'}</div></td></tr>`;
  const chip = (k, lab) => f[k] ? `<button class="fchip" data-clr="${k}" title="Remove this filter">${esc(lab)} <b>×</b></button>` : '';
  m.innerHTML = topbar('Exhibitors, Booths & Sponsors', `<details class="menu"><summary class="btn">${icon('dl')}Download</summary><div><button id="xls">Excel file</button><button id="csv">CSV file</button></div></details>${can('brand')?`<button class="btn pri" id="add">${icon('plus')}Add brand</button>`:''}`) + `
  <div class="xtabs">${tabBtn('','All',!f.cat)}${tabBtn('Exhibitor','Exhibitors',f.cat==='Exhibitor')}${tabBtn('sponsor','Sponsors',sp)}${tabBtn('Branding partner','Branding partners',f.cat==='Branding partner')}${tabBtn('Feature','Feature',f.cat==='Feature')}${custom.map(t=>tabBtn(t,t,f.cat===t)).join('')}${can('brand')?`<button class="add" id="addcat" title="Add another type">${icon('plus')}Add other</button>`:''}</div>
  <div class="xbar">
    <input type="search" id="q" placeholder="Search brand, booth or contact" value="${esc(f.q)}">
    ${sp?`<select id="fsp" aria-label="Kind of sponsor">${[['sponsor','All sponsors'],['Booth sponsor','Booth sponsors'],['Other sponsor','Other sponsors (no booth)']].map(([c,n])=>`<option value="${c}" ${f.cat===c?'selected':''}>${n} (${cnt(c)})</option>`).join('')}</select>`:''}
    <button class="btn ${open?'on':''}" id="fbtn" aria-expanded="${!!open}">Filters${nf?` <em>${nf}</em>`:''}</button>
    <span class="muted small xsum">${l.length} brand${l.length===1?'':'s'} · ${l.reduce((s,b)=>s+boothCount(b),0)} booths${fin()?(t=>` · Total <b title="1 USD = ${usdRate()} PKR">${money(t.pkr)}</b> / <b>${money(t.usd,'USD')}</b>`)(sum2(l.filter(b=>b.status!=='Cancelled'), b=>num(b.amount))):''}</span>
  </div>
  ${open?`<div class="xfil">
    ${sel('fh',[...HallMap.HALLS.map(h=>[h,'Hall '+h]),['none','Not in hall']],f.hall,'All halls')}
    ${!f.cat||sp?sel('fs',SPONSORS.map(s=>[s,s+' sponsor']),f.sponsor,'All sponsor levels'):''}
    ${sel('fm',[['on','In floor plan'],['off','Not in floor plan']],f.map,'Floor plan: all')}
    ${sel('fst',[['Prospect','Prospect (still talking)'],['Proposed','Proposed (invoice only)'],['Confirmed','Confirmed (payment done)']],f.status,'All statuses')}
    ${sel('fhas',[['any','Has any extra'],['bus','Has buses'],['ooh','Has billboards'],['gift','Has gifting'],['none','Booth only']],f.has,'Buses, billboards, gifting: all')}
    <label class="chk"><input type="checkbox" id="xfull" ${state.exFull?'checked':''}>Show all columns</label></div>`
  : nf?`<div class="xchips">${chip('hall', f.hall==='none'?'Not in hall':'Hall '+f.hall)}${chip('sponsor', f.sponsor+' sponsor')}${chip('map', f.map==='on'?'In floor plan':'Not in floor plan')}${chip('status', f.status)}${chip('has', ({bus:'Has buses',ooh:'Has billboards',gift:'Has gifting',any:'Has any extra',none:'Booth only'})[f.has])}</div>`:''}
  ${state.exFull ? `<div class="tbl-wrap"><table class="t"><thead><tr><th></th>${th('name','Brand')}${th('hall','Hall')}${th('booths','Booth no.')}${th('count','Booths','num')}${th('sqm','SQM','num')}${th('type','Type')}${th('status','Status')}${th('contact','Contact')}${fin()?th('amount','Amount','num')+th('received','Received','num')+th('balance','Balance','num'):''}${th('pipe','Onboarding')}${fin()?'<th>Documents</th>':''}</tr></thead><tbody>
  ${l.map(b=>{ const c = HallMap.boothCheck(b, all), bal = num(b.amount)-num(b.received); return `<tr data-id="${esc(b.id)}" style="cursor:pointer">
    <td>${logoHTML(b)}</td><td><div class="bname">${esc(b.name)}</div>${b.company&&b.company!==b.name?`<div class="small muted">${esc(b.company)}</div>`:''}</td>
    <td>${b.hall==='Other'?'<span class="muted">—</span>':'Hall '+esc(b.hall)}</td><td>${esc(b.booths)||'<span class="tag nobooth">No booth</span>'} ${b.booths&&!c.onMap?'<span class="tag offmap">off plan</span>':''}${c.clash.length?' <span class="tag st-Cancelled" title="'+esc(c.clash.join('; '))+'">clash</span>':''}</td>
    <td class="num">${boothCount(b)}</td><td class="num">${sqmOf(b)}</td><td style="white-space:nowrap">${tierTag(b)}<div class="small muted">${esc(typeOf(b))}</div></td><td><span class="tag st-${statusOf(b)}">${statusOf(b)}</span></td>
    <td><div>${esc(b.contact)}</div><div class="small muted">${esc(b.phone)}</div></td>
    ${fin()?`<td class="num">${b.amount?money(b.amount,b.currency):''}</td><td class="num">${b.received?money(b.received,b.currency):''}</td><td class="num" style="${bal>0?'color:var(--red)':''}">${b.amount?money(bal,b.currency):''}</td>`:''}
    <td><span class="dots">${PIPE.map(([k,l])=>`<i class="${b.pipe?.[k]?.done?'on':''}" title="${l}"></i>`).join('')}</span></td>${fin()?`<td>${docChips(b.id)}</td>`:''}</tr>`; }).join('') || none}
  </tbody></table></div>` : `<div class="tbl-wrap"><table class="t xt"><thead><tr>${th('name','Brand')}${th('hall','Booth')}${showType?th('type','Type'):''}${th('status','Status')}${fin()?th('amount','Amount','num')+th('received','Received','num')+th('balance','Balance','num'):''}</tr></thead><tbody>
  ${l.map(b=>{ const c = HallMap.boothCheck(b, all), bal = num(b.amount)-num(b.received), n = boothCount(b); return `<tr data-id="${esc(b.id)}" style="cursor:pointer">
    <td><div class="xb">${logoHTML(b)}<span class="bname">${esc(b.name)}</span></div></td>
    <td>${n||b.booths?`${b.hall==='Other'?'':'Hall '+esc(b.hall)+' · '}${esc(b.booths)}<div class="small muted">${n} booth${n===1?'':'s'} · ${sqmOf(b)} SQM</div>`:'<span class="muted">No booth</span>'}${b.booths&&!c.onMap?' <span class="tag offmap">off plan</span>':''}${c.clash.length?' <span class="tag st-Cancelled" title="'+esc(c.clash.join('; '))+'">clash</span>':''}</td>
    ${showType?`<td>${typeOf(b)==='Exhibitor'?'<span class="muted">Exhibitor</span>':`${esc(typeOf(b))} ${tierTag(b)}`}</td>`:''}
    <td><span class="sdot ${statusOf(b)}">${statusOf(b)}</span></td>
    ${fin()?`<td class="num">${num(b.amount)?money(b.amount,b.currency):''}</td><td class="num">${num(b.received)?money(b.received,b.currency):num(b.amount)?'<span class="muted">0</span>':''}</td><td class="num">${num(b.amount)||num(b.received)?(bal>0?`<span class="due">${money(bal,b.currency)}</span>`:bal<0?`<span class="muted">${money(-bal,b.currency)} extra</span>`:'<span class="paid">Paid</span>'):''}</td>`:''}</tr>`; }).join('') || none}
  </tbody></table></div>`}`;
  wireTop(m);
  const rer = () => { const pos = $('#q',m).selectionStart; render(); const q=$('#q'); q.focus(); try{q.setSelectionRange(pos,pos)}catch(e){} };
  $('#q',m).oninput = e => { f.q = e.target.value; rer(); };
  $('#fbtn',m).onclick = ()=>{ state.exOpen = !state.exOpen; render(); };
  $('#fsp',m) && ($('#fsp',m).onchange = e=>{ f.cat = e.target.value; render(); });
  $('#xfull',m) && ($('#xfull',m).onchange = e=>{ state.exFull = e.target.checked; render(); });
  $$('[data-clr]',m).forEach(x=> x.onclick = ()=>{ f[x.dataset.clr] = ''; render(); });
  $$('[data-cat]',m).forEach(x=> x.onclick = ()=>{ f.cat = x.dataset.cat; f.sponsor = ''; render(); });
  $('#addcat',m) && ($('#addcat',m).onclick = ()=> UI.modal({title:'Add another type', narrow:true,
    body:`<label class="f">Name<input id="tn" maxlength="30" placeholder="e.g. Media partner, Knowledge partner"></label><p class="small muted" style="margin:0">It gets its own tab here and appears in the Type list of every brand.</p>`,
    foot:`<button class="btn pri" data-ok>Add</button>`,
    onMount(el, close){ const go2 = async ()=>{ const t = await addType($('#tn',el).value); if(!t){ toast('Write a name first'); return; } f.cat = t; f.sponsor = ''; close(); render(); };
      el.querySelector('[data-ok]').onclick = go2; $('#tn',el).onkeydown = e => { if(e.key==='Enter'){ e.preventDefault(); go2(); } }; $('#tn',el).focus(); }}));
  $('#rmcat',m) && ($('#rmcat',m).onclick = async ()=>{ const t = f.cat; f.cat = ''; await Store.saveSettings({brandTypes:(S().brandTypes||[]).filter(x=>x!==t)}); render(); });
  [['fh','hall'],['fs','sponsor'],['fm','map'],['fst','status'],['fhas','has']].forEach(([id,k])=> $('#'+id,m) && ($('#'+id,m).onchange = e=>{ f[k]=e.target.value; render(); }));
  $$('th.sort',m).forEach(t=> t.onclick = ()=>{ const k=t.dataset.k; state.sort = {k, d: state.sort.k===k ? -state.sort.d : 1}; render(); });
  $$('tbody tr[data-id]',m).forEach(tr=> tr.onclick = ()=> brandModal(Store.get('brand', tr.dataset.id)));
  $('#add',m) && ($('#add',m).onclick = ()=> brandModal(null, f.cat ? {kind: f.cat==='sponsor' ? 'Booth sponsor' : f.cat} : undefined));
  const rows = () => filtered().map(b=>({Brand:b.name, Company:b.company, Hall:b.hall, 'Booth no.':b.booths, Booths:boothCount(b), SQM:sqmOf(b), Sponsorship:b.sponsor==='None'?'':b.sponsor, Status:statusOf(b), Type:typeOf(b), Buses:cntOf('bus',bookOf(b,'bus'))||'', Billboards:bookOf(b,'ooh').length||'', Gifts:cntOf('gift',bookOf(b,'gift'))||'',
    'Contact person':b.contact, Designation:b.designation, Phone:b.phone, Email:b.email, NTN:b.ntn, Address:b.address, ...(fin()?{Currency:b.currency, Amount:num(b.amount)||'', Received:num(b.received)||'', Balance:b.amount?num(b.amount)-num(b.received):''}:{}),
    ...Object.fromEntries(PIPE.map(([k,l])=>[l, b.pipe?.[k]?.done?'Done':''])), 'Design made':b.design?.designed?.done?'Done':'', 'Video edited':b.video?.edited?.done?'Done':'', 'On plan':HallMap.boothCheck(b,brands()).onMap?'Yes':'No', Notes:b.notes}));
  $('#xls',m).onclick = async ()=>{ const ws = XLSX.utils.json_to_sheet(rows()); ws['!cols']=[{wch:26},{wch:26},{wch:6},{wch:18}]; const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Exhibitors');
    const out = XLSX.write(wb, {bookType:'xlsx', type:'array'}); await UI.saveFile(new Blob([out],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}), 'Solar-Storage-2027-Exhibitors.xlsx'); };
  $('#csv',m).onclick = async ()=>{ const ws = XLSX.utils.json_to_sheet(rows()); await UI.saveFile(new Blob(['﻿'+XLSX.utils.sheet_to_csv(ws)],{type:'text/csv'}), 'Solar-Storage-2027-Exhibitors.csv'); };
}

// ================= SPONSORS =================
function viewSponsors(m){
  const all = brands(), st = S();
  const sf = state.spf||'', noLvl = all.some(b=>isSponsor(b) && !SPONSORS.includes(b.sponsor)), sc = c => all.filter(b=>c?typeOf(b)===c:(isSponsor(b)||SPONSORS.includes(b.sponsor))).length;
  m.innerHTML = topbar('Sponsors') + `<div class="cats">${[['','All sponsors'],['Booth sponsor','Booth sponsors'],['Other sponsor','Other sponsors (no booth)']].map(([c,n])=>`<button data-sf="${c}" class="${sf===c?'on':''}">${n} <em>${sc(c)}</em></button>`).join('')}</div>` + [...SPONSORS, ...(noLvl?['No level set']:[])].map(t=>{ const l = all.filter(b=>(t==='No level set' ? isSponsor(b)&&!SPONSORS.includes(b.sponsor) : b.sponsor===t) && (!sf||typeOf(b)===sf)); if(sf && !l.length) return '';
    return `<div class="panel"><div class="panel-h"><h2><span class="tag ${t}" style="font-size:14px;padding:3px 14px">${t}</span></h2><span class="muted small">${fin()&&st.packages?.[t]?'Package: '+esc(st.packages[t])+' · ':''}${l.length} sponsor${l.length===1?'':'s'}</span></div>
    ${l.length?`<div class="tbl-wrap" style="max-height:none"><table class="t sptbl"><thead><tr><th></th><th>Brand</th><th>Hall</th><th>Booths</th><th class="num">SQM</th><th>Status</th>${fin()?'<th class="num">Amount</th><th class="num">Received</th><th class="num">Balance</th>':''}<th>Design</th><th>Video</th></tr></thead><tbody>
    ${l.map(b=>`<tr data-id="${esc(b.id)}" style="cursor:pointer"><td>${logoHTML(b)}</td><td class="bname">${esc(b.name)}</td><td>${esc(b.hall)}</td><td>${esc(b.booths)}</td><td class="num">${sqmOf(b)}</td><td><span class="tag st-${statusOf(b)}">${statusOf(b)}</span></td>${fin()?`<td class="num">${b.amount?money(b.amount,b.currency):''}</td><td class="num">${num(b.received)?money(b.received,b.currency):num(b.amount)?'<span class="muted">0</span>':''}</td><td class="num">${b.amount?money(num(b.amount)-num(b.received),b.currency):''}</td>`:''}<td>${b.design?.designed?.done?'✓ made':'—'}</td><td>${b.video?.edited?.done?'✓ edited':'—'}</td></tr>`).join('')}</tbody></table></div>`
    : '<div class="empty">No '+t+' sponsor yet. Open a brand and set its sponsorship.</div>'}</div>`; }).join('');
  $$('[data-sf]',m).forEach(x=> x.onclick = ()=>{ state.spf = x.dataset.sf; render(); });
  wireTop(m);
  $$('tr[data-id]',m).forEach(tr=> tr.onclick = ()=> brandModal(Store.get('brand', tr.dataset.id)));
}

// ================= STEP TRACKERS (onboarding, branding) =================
function stepCell(b, grp, key, label, editable){
  const s = b[grp]?.[key] || {};
  return `<td class="c"><button class="step ${s.done?'on':''}" data-id="${esc(b.id)}" data-g="${grp}" data-k="${key}" ${editable?'':'disabled'} title="${esc(label)}${s.by?' — '+esc(s.by):''}"><span class="box">${s.done?icon('check'):''}</span><small>${s.done?esc(fmtShort(s.date)||'done'):'—'}</small></button>${safeUrl(s.link)?`<br><a class="linkicon" href="${esc(safeUrl(s.link))}" target="_blank" rel="noopener">open link</a>`:''}</td>`;
}
function stepModal(b, grp, key, label){
  const s = {...(b[grp]?.[key]||{})};
  modal({title:`${b.name} — ${label}`, narrow:true, body:`
    <label class="chk"><input type="checkbox" id="sd" ${s.done?'checked':''}> Done</label>
    <label class="f">Date<input type="date" id="sdt" value="${esc(s.date||today())}"></label>
    <label class="f">Link (Drive, post URL, WhatsApp group…)<input id="sl" value="${esc(s.link||'')}" placeholder="https://"></label>
    <label class="f">Note<textarea id="sn">${esc(s.note||'')}</textarea></label>${s.by?`<div class="small muted">Last updated by ${esc(s.by)}</div>`:''}`,
    foot:`<button class="btn pri" id="ok">Save</button>`, onMount(el, close){
      $('#ok',el).onclick = async ()=>{ b[grp] ||= {}; b[grp][key] = {done:$('#sd',el).checked, date:$('#sdt',el).value, link:$('#sl',el).value.trim(), note:$('#sn',el).value.trim(), by:Store.me.name}; await Store.save('brand', b); close(); };
    }});
}
function wireSteps(m, perm){
  $$('button.step', m).forEach(btn=>{
    btn.onclick = async e => { const b = Store.get('brand', btn.dataset.id), g = btn.dataset.g, k = btn.dataset.k;
      const label = [...PIPE,...DESIGN,...VIDEO].find(x=>x[0]===k)?.[1] || k;
      if(e.altKey || e.shiftKey || e.detail===0){ return stepModal(b, g, k, label); }
      b[g] ||= {}; const s = b[g][k] || {};
      if(!s.done){ b[g][k] = {...s, done:true, date:s.date||today(), by:Store.me.name}; await Store.save('brand', b); }
      else stepModal(b, g, k, label);
    };
    btn.oncontextmenu = e => { e.preventDefault(); const b = Store.get('brand', btn.dataset.id); stepModal(b, btn.dataset.g, btn.dataset.k, btn.title.split(' — ')[0]); };
  });
}
function trackerFilters(m, id){
  const f = state.filt;
  return `<div class="filters"><input type="search" id="${id}" placeholder="Search brand…" value="${esc(f.q)}">
    <select id="th"><option value="">All halls</option>${[...HallMap.HALLS,'Other'].map(h=>`<option value="${h}" ${f.hall===h?'selected':''}>${h==='Other'?'No booth':'Hall '+h}</option>`).join('')}</select>
    <select id="ts"><option value="">All brands</option><option value="any" ${f.sponsor==='any'?'selected':''}>Sponsors only</option></select>
    <span class="muted small">Tap an empty box to tick it (date is saved). Tap a ticked box to add a link, note, or untick.</span></div>`;
}
function trackerList(){
  const f = state.filt, q = f.q.toLowerCase();
  return brands().filter(b=>isExhibitor(b) && (!f.hall||b.hall===f.hall) && (f.sponsor!=='any'||(b.sponsor&&b.sponsor!=='None')) && (!q||b.name.toLowerCase().includes(q)))
    .sort((a,b)=>a.hall.localeCompare(b.hall)||a.name.localeCompare(b.name));
}
function wireTrackerFilters(m, id){
  $('#'+id,m).oninput = e=>{ state.filt.q = e.target.value; const p=e.target.selectionStart; render(); const q=$('#'+id); q.focus(); try{q.setSelectionRange(p,p)}catch(_){} };
  $('#th',m).onchange = e=>{ state.filt.hall = e.target.value; render(); };
  $('#ts',m).onchange = e=>{ state.filt.sponsor = e.target.value; render(); };
}
function viewOnboarding(m){
  const l = trackerList(), ed = can('pipe');
  const done = k => l.filter(b=>b.pipe?.[k]?.done).length;
  m.innerHTML = topbar('Onboarding & Reveals') + `
  <div class="kpis">${PIPE.map(([k,lab])=>`<div class="kpi"><div class="l">${lab}</div><div class="v">${done(k)}<span class="muted" style="font-size:15px"> / ${l.length}</span></div><div class="bar" style="margin-top:6px"><i style="width:${l.length?done(k)/l.length*100:0}%"></i></div></div>`).join('')}</div>
  ${trackerFilters(m,'oq')}
  <div class="tbl-wrap"><table class="t"><thead><tr><th></th><th>Brand</th><th>Hall · booths</th>${PIPE.map(([,lab])=>`<th class="c">${lab}</th>`).join('')}<th class="c">Progress</th></tr></thead><tbody>
  ${l.map(b=>`<tr><td>${logoHTML(b)}</td><td><div class="bname">${esc(b.name)}</div>${tierTag(b)}<button class="lnk" data-rv="${esc(b.id)}" title="Make the reveal post">Reveal post</button></td><td class="small">${b.hall==='Other'||!b.booths?'<span class="tag nobooth">No booth</span>':'Hall '+esc(b.hall)}<br><span class="muted">${esc(b.booths)}</span></td>${PIPE.map(([k,lab])=>stepCell(b,'pipe',k,lab,ed)).join('')}<td class="c"><b>${pipeDone(b)}/4</b></td></tr>`).join('') || '<tr><td colspan="8"><div class="empty">No brands.</div></td></tr>'}
  </tbody></table></div>`;
  wireTop(m); wireTrackerFilters(m,'oq'); wireSteps(m); $$('[data-rv]',m).forEach(x=> x.onclick = ()=> window.openReveal(x.dataset.rv));
}
function viewBranding(m){
  const l = trackerList(), tab = state.brandTab, steps = tab==='design'?DESIGN:VIDEO, ed = can(tab);
  const linkFields = tab==='design' ? [['fileLink','Design file (Drive)']] : [['rawLink','Raw footage (Drive)'],['editedLink','Edited video (Drive)'],['postedLinks','Posted links']];
  m.innerHTML = topbar('Branding & Videos') + `
  <div class="map-tools"><div class="seg"><button data-t="design" class="${tab==='design'?'on':''}">Expo branding designs</button><button data-t="video" class="${tab==='video'?'on':''}">Brand videos</button></div></div>
  ${trackerFilters(m,'bq')}
  <div class="tbl-wrap"><table class="t"><thead><tr><th></th><th>Brand</th>${steps.map(([,lab])=>`<th class="c">${lab}</th>`).join('')}<th>Links & notes</th></tr></thead><tbody>
  ${l.map(b=>{ const g = b[tab]||{}; return `<tr><td>${logoHTML(b)}</td><td><div class="bname">${esc(b.name)}</div><div class="small muted">${b.hall==='Other'||!b.booths?'No booth':'Hall '+esc(b.hall)+' · '+esc(b.booths)}</div>${tierTag(b)}</td>${steps.map(([k,lab])=>stepCell(b,tab,k,lab,ed)).join('')}
    <td style="min-width:220px">${linkFields.map(([k,lab])=> safeUrl(g[k]) ? `<a class="small" href="${esc(safeUrl(g[k]))}" target="_blank" rel="noopener">${lab}</a><br>` : (g[k]&&k==='postedLinks' ? g[k].split('\n').map(u=>safeUrl(u)?`<a class="small" href="${esc(safeUrl(u))}" target="_blank" rel="noopener">${esc(u.replace(/^https?:\/\/(www\.)?/,'').slice(0,34))}</a>`:'').join('<br>')+'<br>' : '')).join('')}
      ${g.notes?`<div class="small muted">${esc(g.notes)}</div>`:''}${ed?`<button class="btn sm" data-lk="${esc(b.id)}">${icon('link')}Links & notes</button>`:''}</td></tr>`; }).join('') || '<tr><td colspan="9"><div class="empty">No brands.</div></td></tr>'}
  </tbody></table></div>`;
  wireTop(m); wireTrackerFilters(m,'bq'); wireSteps(m);
  $$('.seg button',m).forEach(x=> x.onclick = ()=>{ state.brandTab = x.dataset.t; render(); });
  $$('[data-lk]',m).forEach(btn=> btn.onclick = ()=>{ const b = Store.get('brand', btn.dataset.lk); const g = {...(b[tab]||{})};
    modal({title:`${b.name} — ${tab==='design'?'design':'video'} links`, narrow:true,
      body: linkFields.map(([k,lab])=> k==='postedLinks' ? `<label class="f">${lab} (one per line)<textarea data-k="${k}">${esc(g[k]||'')}</textarea></label>` : `<label class="f">${lab}<input data-k="${k}" value="${esc(g[k]||'')}" placeholder="https://"></label>`).join('') + `<label class="f">Notes<textarea data-k="notes">${esc(g.notes||'')}</textarea></label>`,
      foot:`<button class="btn pri" id="ok">Save</button>`, onMount(el, close){ $('#ok',el).onclick = async ()=>{ $$('[data-k]',el).forEach(i=> g[i.dataset.k] = i.value.trim()); b[tab] = {...(b[tab]||{}), ...g}; await Store.save('brand', b); close(); }; }}); });
}

// ================= SOCIAL CALENDAR =================
function postModal(p, date){
  const isNew = !p; p = p ? {...p} : {id:Store.uid(), date:date||today(), time:'', title:'', brandId:'', category:'Exhibitor reveal', platforms:['Instagram','Facebook','LinkedIn'], driveLink:'', caption:'', status:'Planned', postedLinks:'', notes:''};
  const ed = can('post'), bl = brands().sort((a,b)=>a.name.localeCompare(b.name));
  modal({title: isNew?'New social post':(p.title||'Post'), body:`
    <div class="grid3"><label class="f">1 · Date<input type="date" name="date" value="${esc(p.date)}"></label><label class="f">Time<input type="time" name="time" value="${esc(p.time)}"></label><label class="f">Status<select name="status">${['Planned','Ready','Posted'].map(s=>`<option ${p.status===s?'selected':''}>${s}</option>`).join('')}</select></label></div>
    <div class="grid3"><label class="f">Title<input name="title" value="${esc(p.title)}" placeholder="e.g. Welcome Sungrow"></label>
      <label class="f">Brand (optional)<select name="brandId"><option value="">— none —</option>${bl.map(b=>`<option value="${esc(b.id)}" ${p.brandId===b.id?'selected':''}>${esc(b.name)} (H${esc(b.hall)})</option>`).join('')}</select></label>
      <label class="f">Type<select name="category">${CATS.map(c=>`<option ${p.category===c?'selected':''}>${c}</option>`).join('')}</select></label></div>
    <div><div class="small muted" style="margin-bottom:4px">Platforms</div><div class="row">${PLATFORMS.map(x=>`<label class="chk"><input type="checkbox" data-pl="${x}" ${p.platforms?.includes(x)?'checked':''}>${x}</label>`).join('')}</div></div>
    <label class="f">2 · Drive link (artwork / video)<input name="driveLink" value="${esc(p.driveLink)}" placeholder="https://drive.google.com/…"></label>
    <label class="f"><span>3 · Caption <button type="button" class="btn sm ghost" id="cc">${icon('copy')}Copy</button></span><textarea name="caption" style="min-height:130px">${esc(p.caption)}</textarea></label>
    <label class="f">4 · After posting — post links (one per line)<textarea name="postedLinks" placeholder="https://www.instagram.com/p/…">${esc(p.postedLinks)}</textarea></label>
    <label class="f">Notes<input name="notes" value="${esc(p.notes)}"></label>
    <div class="small muted">Marking an Exhibitor reveal / Final reveal / Brand video post as <b>Posted</b> also ticks that step for the brand in Onboarding.</div>`,
    foot: ed ? `${isNew?'':`<button class="btn danger left" id="del">${icon('trash')}Delete</button>`}<button class="btn pri" id="ok">Save</button>` : '',
    onMount(el, close){
      if(!ed) $$('input,select,textarea',el).forEach(i=>i.disabled=true);
      $('#cc',el).onclick = ()=> UI.copyText(el.querySelector('[name=caption]').value);
      $('#ok',el) && ($('#ok',el).onclick = async ()=>{
        $$('[name]',el).forEach(i=> p[i.name] = i.value.trim()); p.platforms = $$('[data-pl]',el).filter(i=>i.checked).map(i=>i.dataset.pl);
        if(!p.date){ toast('Pick a date'); return; }
        await Store.save('post', p);
        const pk = CAT_TO_PIPE[p.category], b = p.brandId && Store.get('brand', p.brandId);
        if(p.status==='Posted' && pk && b && !b.pipe?.[pk]?.done){ b.pipe ||= {}; b.pipe[pk] = {done:true, date:p.date, link:(p.postedLinks||'').split('\n')[0]||p.driveLink, by:Store.me.name}; await Store.save('brand', b); }
        close(); toast('Post saved'); });
      $('#del',el) && ($('#del',el).onclick = async ()=>{ if(await confirmBox('Delete this post?')){ await Store.remove('post', p.id); close(); } });
    }});
}
function viewSocial(m){
  const st = S(); const base = state.calMonth || (()=>{ const d=new Date(); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0'); })(); state.calMonth = base;
  const [Y, M] = base.split('-').map(Number), first = new Date(Y, M-1, 1), startDow = (first.getDay()+6)%7, dim = new Date(Y, M, 0).getDate();
  const posts = Store.all('post'), f = state.filt;
  const vis = posts.filter(p=>(!f.status||p.status===f.status));
  const key = d => d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  const cells = []; for(let i=0;i<Math.ceil((startDow+dim)/7)*7;i++) cells.push(new Date(Y, M-1, 1-startDow+i));
  const shift = k => { const d = new Date(Y, M-1+k, 1); state.calMonth = d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0'); render(); };
  const bn = id => Store.get('brand', id)?.name || '';
  const listRows = [...vis].sort((a,b)=>(a.date+(a.time||'')).localeCompare(b.date+(b.time||'')));
  m.innerHTML = topbar('Social Calendar', can('post')?`<button class="btn pri" id="np">${icon('plus')}New post</button>`:'') + `
  <div class="map-tools"><div class="seg"><button data-v="month" class="${state.calView==='month'?'on':''}">Month</button><button data-v="list" class="${state.calView==='list'?'on':''}">List</button></div>
    ${state.calView==='month'?`<button class="btn sm" id="pm">‹</button><h2 style="min-width:170px;text-align:center">${first.toLocaleDateString('en-GB',{month:'long',year:'numeric'})}</h2><button class="btn sm" id="nm">›</button><button class="btn sm" id="tm">Today</button><button class="btn sm" id="em">Expo month</button>`:''}
    <span class="spacer"></span><select id="fs2" style="width:auto"><option value="">All statuses</option>${['Planned','Ready','Posted'].map(s=>`<option ${f.status===s?'selected':''}>${s}</option>`).join('')}</select>
    <span class="small muted">${posts.filter(p=>p.status==='Posted').length} posted · ${posts.filter(p=>p.status!=='Posted').length} to go</span></div>
  ${state.calView==='month' ? `<div class="cal">${['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(d=>`<div class="dh">${d}</div>`).join('')}
    ${cells.map(d=>{ const k = key(d), ps = vis.filter(p=>p.date===k).sort((a,b)=>(a.time||'').localeCompare(b.time||'')), expo = k>=st.eventStart && k<=st.eventEnd;
      return `<div class="d ${d.getMonth()!==M-1?'out':''} ${k===today()?'today':''}" data-d="${k}"><span class="n">${d.getDate()}</span>${expo?'<div class="ev expo">Expo day</div>':''}${ps.map(p=>`<div class="ev ${esc(p.status)}" data-p="${esc(p.id)}" title="${esc(p.title||p.category)}">${p.time?esc(p.time)+' ':''}${esc(p.title||bn(p.brandId)||p.category)}</div>`).join('')}</div>`; }).join('')}</div>`
  : `<div class="tbl-wrap"><table class="t"><thead><tr><th>Date</th><th>Title</th><th>Brand</th><th>Type</th><th>Platforms</th><th>Drive</th><th>Caption</th><th>Status</th><th>Posted links</th></tr></thead><tbody>
    ${listRows.map(p=>`<tr data-p="${esc(p.id)}" style="cursor:pointer"><td style="white-space:nowrap">${esc(fmtShort(p.date))} ${esc(p.time||'')}</td><td class="bname">${esc(p.title)}</td><td>${esc(bn(p.brandId))}</td><td class="small">${esc(p.category)}</td><td class="small">${esc((p.platforms||[]).join(', '))}</td><td>${safeUrl(p.driveLink)?`<a href="${esc(safeUrl(p.driveLink))}" target="_blank" rel="noopener" onclick="event.stopPropagation()">Drive</a>`:''}</td><td class="small" style="max-width:280px">${esc((p.caption||'').slice(0,90))}${(p.caption||'').length>90?'…':''}</td><td><span class="tag ${esc(p.status)}">${esc(p.status)}</span></td><td class="small">${(p.postedLinks||'').split('\n').filter(safeUrl).map(u=>`<a href="${esc(u)}" target="_blank" rel="noopener" onclick="event.stopPropagation()">link</a>`).join(' ')}</td></tr>`).join('') || '<tr><td colspan="9"><div class="empty">No posts yet.</div></td></tr>'}</tbody></table></div>`}`;
  wireTop(m);
  $$('.seg button',m).forEach(x=> x.onclick = ()=>{ state.calView = x.dataset.v; render(); });
  $('#pm',m) && ($('#pm',m).onclick = ()=>shift(-1)); $('#nm',m) && ($('#nm',m).onclick = ()=>shift(1));
  $('#tm',m) && ($('#tm',m).onclick = ()=>{ state.calMonth=null; render(); });
  $('#em',m) && ($('#em',m).onclick = ()=>{ state.calMonth = st.eventStart.slice(0,7); render(); });
  $('#fs2',m).onchange = e=>{ f.status = e.target.value; render(); };
  $('#np',m) && ($('#np',m).onclick = ()=> postModal());
  $$('[data-p]',m).forEach(x=> x.onclick = e=>{ e.stopPropagation(); postModal(Store.get('post', x.dataset.p)); });
  $$('.cal .d .n',m).forEach(x=> x.onclick = ()=> can('post') && postModal(null, x.parentElement.dataset.d));
}

// ================= DOCUMENTS =================
function viewDocuments(m){
  const st = S(), t = state.docType, bl = brands().sort((a,b)=>a.name.localeCompare(b.name));
  if(!state.docData) state.docData = Docs.defaults(t, Store.get('brand', state.docBrand), st);
  const d = state.docData;
  const field = ([k, lab, kind]) => {
    if(kind==='bool') return `<label class="chk"><input type="checkbox" data-f="${k}" ${k==='showReceived' ? ((d[k] ?? true)?'checked':'') : (d[k]?'checked':'')}>${lab}</label>`;
    if(kind==='area') return `<label class="f">${lab}<textarea data-f="${k}" style="min-height:110px">${esc(d[k])}</textarea></label>`;
    if(kind==='date') return `<label class="f">${lab}<input type="date" data-f="${k}" value="${esc(d[k])}"></label>`;
    if(kind==='sponsor') return `<label class="f">${lab}<select data-f="${k}">${['None',...SPONSORS].map(s=>`<option ${d[k]===s?'selected':''}>${s}</option>`).join('')}</select></label>`;
    if(kind==='cur') return `<label class="f">${lab}<select data-f="${k}">${['PKR','USD'].map(s=>`<option ${d[k]===s?'selected':''}>${s}</option>`).join('')}</select></label>`;
    if(kind==='ctlayout') return `<label class="f">${lab}<select data-clayout>${Object.entries(Docs.CONTRACT_LAYOUTS).map(([k,v])=>`<option value="${k}" ${d.layout===k?'selected':''}>${v}</option>`).join('')}</select></label>`;
    if(kind==='paymode') return `<label class="f">${lab}<select data-paymode>${Object.entries(Docs.PAY_MODES).map(([k2,v])=>`<option value="${k2}" ${(d.payMode||(num(d.received)>0?'advance':'hide'))===k2?'selected':''}>${v.name}</option>`).join('')}</select><span class="small muted">In the text, {received}, {balance} and {amount} are filled in automatically.</span></label>`;
    if(kind==='stalltype'){ const sk = Docs.stallKey(d); return `<label class="f">${lab}<select data-stall>${Object.entries(Docs.STALL_TYPES).map(([k2,v])=>`<option value="${k2}" ${sk===k2?'selected':''}>${v.name}</option>`).join('')}</select></label>${sk==='custom'?`<label class="f">Stall type text<input data-f="${k}" value="${esc(d[k])}" placeholder="e.g. Shell Scheme Stall without Furniture"></label>`:''}`; }
    if(kind==='duemode') return `<label class="f">${lab}<select data-duemode>${Object.entries(Docs.DUE_MODES).map(([k2,v])=>`<option value="${k2}" ${(d.dueMode||'due')===k2?'selected':''}>${v.name}</option>`).join('')}</select></label>`;
    if(kind==='layout') return `<label class="f">${lab}<select data-layout>${Object.entries(Docs.INVOICE_LAYOUTS).map(([k,v])=>`<option value="${k}" ${d.layout===k?'selected':''}>${v}</option>`).join('')}</select></label>`;
    if(kind==='items') return `<div><div class="small muted" style="margin-bottom:4px">${lab} — green heading, grey details, amount (amounts add up to the total)</div>${(d.items||[]).map((it,i)=>`<div style="border:1px solid var(--line);border-radius:9px;padding:8px;margin-bottom:8px;display:grid;gap:6px"><div class="row"><input data-it="${i}" data-ik="title" value="${esc(it.title||'')}" placeholder="Heading (green) e.g. 3 BUSES / Title Sponsor" style="flex:1"><input data-it="${i}" data-ik="amount" value="${esc(it.amount??'')}" style="width:120px" placeholder="Amount"><button class="btn sm ghost" data-rmit="${i}" aria-label="Remove line">✕</button></div><textarea data-it="${i}" data-ik="desc" style="min-height:52px" placeholder="Details (grey) e.g. Booth no : 159-170">${esc(it.desc||'')}</textarea></div>`).join('')}<button class="btn sm" id="addit">${icon('plus')}Add line</button></div>`;
    return `<label class="f">${lab}<input data-f="${k}" value="${esc(d[k])}"></label>`;
  };
    m.innerHTML = topbar(Docs.TYPES[t]?.label || 'Documents') + `
  <div class="docs-layout"><div class="panel">

    <div class="doc-form">
      <label class="f">Fill from exhibitor<select id="db"><option value="">— choose a brand —</option>${bl.map(b=>`<option value="${esc(b.id)}" ${state.docBrand===b.id?'selected':''}>${esc(b.name)} · H${esc(b.hall)} · ${esc(b.booths)}</option>`).join('')}</select></label>
      <div class="sec-t">Details (all editable)</div>
      <div class="grid2">${Docs.F.common.map(field).join('')}</div>
      ${Docs.F[t].filter(([k])=> t!=='contract' || ((d.layout||'agreement')==='sponsor' ? !['balanceDue','terms','signatory','signDesignation','phone','email','ntn','address','contact','designation'].includes(k) : !['city','invTitle','intro','category','amountLabel','includes','letterTerms','closing','regards','signer'].includes(k))).map(field).join('')}
      <div class="small muted">Logo, bank details, signature and stamp come from Settings.</div>
    </div>
    <div class="row" style="margin-top:12px"><button class="btn pri" id="dpdf">${icon('dl')}Download PDF</button><button class="btn" id="dsave">Save to history</button><button class="btn ghost" id="dreset">Reset</button></div>
  </div>
  <div class="doc-preview-wrap" id="pw"><div class="doc-scale" id="pv">${Docs.render(t, d, st)}</div></div></div>
  <div class="panel" style="margin-top:16px"><div class="panel-h"><h2>Saved documents & uploaded files</h2>
    <select id="hf" style="width:auto"><option value="">All exhibitors</option>${bl.map(b=>`<option value="${esc(b.id)}" ${state.histBrand===b.id?'selected':''}>${esc(b.name)}</option>`).join('')}</select>
    <button class="btn" id="hup">${icon('up')}Upload file</button></div>
  <div id="hist">${itemsTable(itemsFor(state.histBrand||''), {showBrand:true, canEdit:true})}</div>
  <p class="small muted" style="margin:10px 0 0">Every document you download or save is kept here and on the exhibitor’s card${Store.LIVE?' (the exact PDF is stored)':''}. Upload signed contracts, payment slips and other files the same way.</p></div>`;
  wireTop(m);
  const pv = $('#pv',m), pw = $('#pw',m);
  const scale = () => { const page = pv.firstElementChild; if(!page) return; const k = Math.min(1, (pw.clientWidth-36)/page.offsetWidth); pv.style.transform = `scale(${k})`; pv.style.height = page.offsetHeight*k+'px'; pv.style.width = page.offsetWidth*k+'px'; };
  const refresh = () => { pv.innerHTML = Docs.render(t, d, st); scale(); };
  scale(); new ResizeObserver(scale).observe(pw);
  $$('.doctype button',m).forEach(b=> b.onclick = ()=>{ state.docType = b.dataset.t; state.docData = null; render(); });
  $('#db',m).onchange = e=>{ state.docBrand = e.target.value; state.docData = null; render(); };
  $$('[data-f]',m).forEach(i=> i.addEventListener(i.type==='checkbox'||i.tagName==='SELECT'?'change':'input', ()=>{ d[i.dataset.f] = i.type==='checkbox' ? i.checked : i.value; refresh(); }));
  const sumItems = () => { const am = (d.items||[]).map(it=>String(it.amount??'').trim()).filter(Boolean); if(am.length){ d.amount = String(am.reduce((t,v)=>t+num(v),0)); const f = m.querySelector('[data-f="amount"]'); if(f) f.value = d.amount; } };
  $$('[data-it]',m).forEach(i=> i.addEventListener('input', ()=>{ d.items[+i.dataset.it][i.dataset.ik] = i.value; if(i.dataset.ik==='amount' && d.layout==='items') sumItems(); refresh(); }));
  $('[data-clayout]',m)?.addEventListener('change', e=>{ d.layout = e.target.value; render(); });
  $('[data-paymode]',m)?.addEventListener('change', e=>{ d.payMode = e.target.value; const pm = Docs.PAY_MODES[d.payMode]; if(d.payMode!=='custom'){ d.payLine1 = pm.l1; d.payLine2 = pm.l2; } render(); });
  $('[data-stall]',m)?.addEventListener('change', e=>{ d.stallLabel = Docs.STALL_TYPES[e.target.value].label; render(); if(e.target.value==='custom') $('[data-f="stallLabel"]')?.focus(); });
  $('[data-duemode]',m)?.addEventListener('change', e=>{ d.dueMode = e.target.value; const lb = Docs.DUE_MODES[d.dueMode].label; if(lb) d.dueLabel = lb; else if(['Total due','Amount Received'].includes(d.dueLabel)) d.dueLabel = ''; render(); });
  $('[data-layout]',m)?.addEventListener('change', e=>{ d.layout = e.target.value; Object.assign(d, Docs.invoiceLayout(d.layout, d)); render(); });
  $$('[data-rmit]',m).forEach(b=> b.onclick = ()=>{ d.items.splice(+b.dataset.rmit,1); render(); });
  $('#addit',m) && ($('#addit',m).onclick = ()=>{ d.items.push({title:'',desc:'',amount:''}); render(); });
  $('#dreset',m).onclick = ()=>{ state.docData = null; render(); };
  const saveHist = async () => {
    const rec = {id: d._docId || Store.uid(), type:t, brandId:state.docBrand, data:{...d}, createdBy:Store.me.name}; d._docId = rec.id;
    const existing = Store.get('doc', rec.id); if(existing) rec.createdAt = existing.createdAt;
    await Store.save('doc', rec, true);
    try{ const ch = await syncBrandFromDoc(rec); if(ch.length) toast(`Exhibitor updated: ${ch.join(', ')}`); }catch(e){ console.warn('exhibitor sync failed', e); }
    if(t==='invoice' && window.syncInvoiceBookings){ try{ const r = await window.syncInvoiceBookings(rec); if(r.bus||r.ooh) toast(`Buses / OOH lists updated from this invoice`); }catch(e){ console.warn('booking sync failed', e); } }
    if(!existing && t==='invoice' && String(d.number)===String(st.invoiceNext)) await Store.saveSettings({invoiceNext: +st.invoiceNext+1});
    else if(!existing && t==='contract') await Store.saveSettings({contractNext: +st.contractNext+1});
  };
  $('#dsave',m).onclick = async ()=>{ await saveHist(); toast('Saved to the exhibitor’s documents'); render(); };
  $('#dpdf',m).onclick = async ()=>{
    toast('Creating PDF…');
    const holder = document.createElement('div'); holder.style.cssText='position:fixed;left:-10000px;top:0'; holder.innerHTML = Docs.render(t, d, st); document.body.appendChild(holder);
    try{ await Promise.all([...holder.querySelectorAll('img')].map(im=>im.complete?0:new Promise(r=>{im.onload=im.onerror=r;})));
      if(document.fonts) await document.fonts.ready;
      const blob = await Docs.toPDF(holder);
      const name = `${Docs.TYPES[t].label.replace(/ /g,'-')}${d.number?'-'+d.number:''}-${(d.brandName||d.company||'blank').replace(/[^A-Za-z0-9]+/g,'-')}.pdf`;
      await UI.saveFile(blob, name); await saveHist();
      if(Store.LIVE){ try{ const rec = Store.get('doc', d._docId); await Store.dropBlob(rec.pdf); rec.pdf = await Store.putBlob(blob, name); await Store.save('doc', rec, true); }catch(e){ console.warn('PDF copy not stored', e); } }
      render();
    }catch(e){ console.error(e); toast('PDF failed: '+e.message); } finally{ holder.remove(); }
  };
  wireItems($('#hist',m), ()=>render());
  $('#hf',m).onchange = e=>{ state.histBrand = e.target.value; render(); };
  $('#hup',m).onclick = ()=> uploadModal(state.histBrand || state.docBrand, ()=>render());
}

// ================= DOCUMENT LIBRARY =================
const LIB_TYPES = [['all','All'],['invoice','Invoices'],['booking','Booking forms'],['contract','Contracts'],['confirmation','Confirmation letters'],['other','Other files']];
const FILE_TO_TYPE = {'Invoice':'invoice','Signed booking form':'booking','Signed contract':'contract','Confirmation letter':'confirmation'};
const libType = x => x.kind==='doc' ? x.rec.type : (FILE_TO_TYPE[x.rec.category] || 'other');
function viewLibrary(m){
  const f = state.lib ||= {type:'all', q:'', brand:'', src:''};
  const all = itemsFor('').map(x=>({...x, t:libType(x)}));
  const count = t => t==='all' ? all.length : all.filter(x=>x.t===t).length;
  const q = f.q.toLowerCase();
  const list = all.filter(x=> (f.type==='all'||x.t===f.type) && (!f.brand||x.brandId===f.brand) && (!f.src||(f.src==='made')===(x.kind==='doc'))
    && (!q || `${x.label} ${x.ref} ${x.name} ${Store.get('brand',x.brandId)?.name||''} ${x.rec.data?.company||''} ${x.by}`.toLowerCase().includes(q)));
  const inv = all.filter(x=>x.kind==='doc' && x.rec.type==='invoice');
  const invTotal = inv.filter(x=>(x.rec.data.currency||'PKR')==='PKR').reduce((t,x)=>{ const d=x.rec.data, r=String(d.discount??'').trim(), disc=/%$/.test(r)?Math.round(num(d.amount)*num(r)/100):num(r); return t+num(d.amount)-disc; },0);
  const bl = brands().sort((a,b)=>a.name.localeCompare(b.name));
  m.innerHTML = topbar('Document Library', `<button class="btn" id="lup">${icon('up')}Upload file</button><a class="btn pri" href="#documents">${icon('plus')}New document</a>`) + `
  <div class="kpis">
    <div class="kpi"><div class="l">Invoices</div><div class="v">${count('invoice')}</div><div class="s">${money(invTotal)} invoiced</div></div>
    <div class="kpi"><div class="l">Booking forms</div><div class="v">${count('booking')}</div></div>
    <div class="kpi"><div class="l">Contracts</div><div class="v">${count('contract')}</div></div>
    <div class="kpi"><div class="l">Confirmation letters</div><div class="v">${count('confirmation')}</div></div>
    <div class="kpi"><div class="l">Other files</div><div class="v">${count('other')}</div><div class="s">payment slips, receipts…</div></div>
  </div>
  <div class="map-tools"><div class="seg">${LIB_TYPES.map(([k,l])=>`<button data-lt="${k}" class="${f.type===k?'on':''}">${l} <span class="muted small" style="color:inherit;opacity:.75">${count(k)}</span></button>`).join('')}</div></div>
  <div class="filters"><input type="search" id="lq" placeholder="Search number, exhibitor, file name…" value="${esc(f.q)}">
    <select id="lb"><option value="">All exhibitors</option>${bl.map(b=>`<option value="${esc(b.id)}" ${f.brand===b.id?'selected':''}>${esc(b.name)} · H${esc(b.hall)}</option>`).join('')}</select>
    <select id="ls"><option value="">Made here + uploaded</option><option value="made" ${f.src==='made'?'selected':''}>Made here</option><option value="up" ${f.src==='up'?'selected':''}>Uploaded</option></select>
    <span class="muted small">${list.length} document${list.length===1?'':'s'}</span></div>
  <div id="lt">${itemsTable(list, {showBrand:true, canEdit:can('docs')})}</div>
  <p class="small muted" style="margin:10px 0 0">Every invoice, booking form, contract and confirmation letter made in <b>Documents</b> is saved here automatically. Uploads are sorted by what you choose when uploading (e.g. “Signed contract” goes under Contracts).</p>`;
  wireTop(m); wireItems($('#lt',m), ()=>render());
  $$('[data-lt]',m).forEach(b=> b.onclick = ()=>{ f.type = b.dataset.lt; render(); });
  $('#lq',m).oninput = e=>{ f.q = e.target.value; const p = e.target.selectionStart; render(); const i=$('#lq'); i.focus(); try{i.setSelectionRange(p,p)}catch(_){} };
  $('#lb',m).onchange = e=>{ f.brand = e.target.value; render(); };
  $('#ls',m).onchange = e=>{ f.src = e.target.value; render(); };
  $('#lup',m).onclick = ()=> uploadModal(f.brand, ()=>render());
}

// ================= TEAM =================
async function viewTeam(m){
  m.innerHTML = topbar('Team & Roles') + '<div class="panel"><div class="empty">Loading…</div></div>'; wireTop(m);
  let users = []; try{ users = await Store.listUsers(); }catch(e){ m.querySelector('.panel').innerHTML = `<div class="empty">${esc(e.message)}</div>`; return; }
  if(route!=='team') return;
  const roleSel = (u) => `<select data-role="${esc(u.id)}" style="width:auto">${Object.entries(Store.ROLES).map(([k,v])=>`<option value="${k}" ${u.role===k?'selected':''}>${v.label}</option>`).join('')}</select>`;
  m.innerHTML = topbar('Team & Roles', Store.LIVE?'':`<button class="btn pri" id="nu">${icon('plus')}Add team member</button>`) + `
  <div class="panel"><div class="tbl-wrap" style="max-height:none"><table class="t"><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Can do</th><th></th></tr></thead><tbody>
  ${users.map(u=>`<tr><td class="bname">${esc(u.name)}</td><td>${esc(u.email)}</td><td>${roleSel(u)}</td><td class="small muted">${esc(Store.ROLES[u.role]?.desc||'')}</td><td style="white-space:nowrap">${Store.LIVE?'':`<button class="btn sm" data-ed="${esc(u.id)}">${icon('edit')}Edit</button> `}${u.id!==Store.me.id?`<button class="btn sm danger" data-rm="${esc(u.id)}">${Store.LIVE?'Block':'Remove'}</button>`:''}</td></tr>`).join('')}
  </tbody></table></div>
  <p class="small muted" style="margin:12px 0 0">${Store.LIVE ? 'New people open the website link, choose “Create an account”, and appear here as “Waiting for approval”. Pick their role and they can sign in. “Block” sets someone back to waiting.' : 'Demo mode: these logins only exist in this browser. Go live (README step 1) for real online accounts.'}</p></div>
  <div class="panel"><h3 style="margin-bottom:8px">What each role sees</h3>${Object.entries(Store.ROLES).filter(([k])=>k!=='pending').map(([k,v])=>`<div class="small" style="padding:5px 0;border-bottom:1px solid #eef1ea"><b>${v.label}</b> — ${NAV.filter(n=>n.roles.includes(k)).map(n=>n.label).join(', ')}</div>`).join('')}</div>`;
  wireTop(m);
  $$('[data-role]',m).forEach(s=> s.onchange = async ()=>{ const u = users.find(x=>x.id===s.dataset.role); if(u.id===Store.me.id && s.value!=='admin' && !(await confirmBox('Remove your own admin access?','Yes, change'))){ s.value='admin'; return; } await Store.saveUser({...u, role:s.value}); toast('Role updated'); });
  $$('[data-rm]',m).forEach(b=> b.onclick = async ()=>{ const u = users.find(x=>x.id===b.dataset.rm); if(await confirmBox(`${Store.LIVE?'Block':'Remove'} ${u.name}?`)){ await Store.deleteUser(u.id); viewTeam(m); } });
  const ed = u => modal({title:u?'Edit team member':'Add team member', narrow:true, body:`<label class="f">Name<input id="un" value="${esc(u?.name||'')}"></label><label class="f">Email (login)<input id="ue" type="email" value="${esc(u?.email||'')}"></label><label class="f">Password<input id="up" value="${esc(u?.password||'')}"></label><label class="f">Role<select id="ur">${Object.entries(Store.ROLES).filter(([k])=>k!=='pending').map(([k,v])=>`<option value="${k}" ${u?.role===k?'selected':''}>${v.label}</option>`).join('')}</select></label>`,
    foot:`<button class="btn pri" id="ok">Save</button>`, onMount(el, close){ $('#ok',el).onclick = async ()=>{ try{ await Store.saveUser({...(u||{}), id:u?.id||Store.uid(), name:$('#un',el).value.trim(), email:$('#ue',el).value.trim(), password:$('#up',el).value, role:$('#ur',el).value}); close(); viewTeam(m); }catch(e){ toast(e.message); } }; }});
  $('#nu',m) && ($('#nu',m).onclick = ()=> ed());
  $$('[data-ed]',m).forEach(b=> b.onclick = ()=> ed(users.find(x=>x.id===b.dataset.ed)));
}

// ================= SETTINGS =================
function viewSettings(m){
  const st = S();
  const inp = (k, lab, type='text') => `<label class="f">${lab}<input data-s="${k}" type="${type}" value="${esc(st[k])}"></label>`;
  const imgSlot = (k, lab, def) => `<div class="logo-drop"><div class="prev">${st[k]||def?`<img src="${esc(st[k]||def)}" alt="">`:'<span class="small muted">none</span>'}</div><div><b class="small">${lab}</b><div class="row" style="margin-top:6px"><label class="btn sm">${icon('up')}Upload<input type="file" accept="image/*" data-img="${k}" hidden></label>${st[k]?`<button class="btn sm" data-imgrm="${k}">Use default</button>`:''}</div></div></div>`;
  m.innerHTML = topbar('Settings', `<button class="btn pri" id="ssave">Save settings</button>`) + `
  <div class="panel"><h2 style="margin-bottom:12px">Event</h2><div class="grid3">${inp('eventName','Event name')}${inp('eventShort','Short name (documents)')}${inp('eventDates','Dates (as printed)')}${inp('eventStart','First day','date')}${inp('eventEnd','Last day','date')}${inp('venue','Venue')}</div></div>
  <div class="panel"><h2 style="margin-bottom:12px">Organizer & signatories</h2><div class="grid3">${inp('orgName','Organization')}${inp('address','Address')}${inp('email','Email')}${inp('phone1','Phone 1')}${inp('phone2','Phone 2')}${inp('website','Website')}${inp('signName','Signatory name (invoice, booking form, contract)')}${inp('signTitle','Signatory title')}${inp('pmName','Project manager (confirmation letter)')}${inp('pmTitle','PM title')}${inp('pmPhone','PM phone')}</div></div>
  <div class="panel"><h2 style="margin-bottom:12px">Bank & numbering</h2><div class="grid3">${inp('bankName','Bank')}${inp('accTitle','Account title')}${inp('accNo','Account no.')}${inp('iban','IBAN')}${inp('swift','SWIFT')}${inp('invoiceNext','Next invoice no.','number')}${inp('contractNext','Next contract no.','number')}${inp('boothSqm','SQM per booth','number')}${inp('usdRate','Dollar rate (PKR for 1 USD)','number')}</div></div>
  <div class="panel"><h2 style="margin-bottom:12px">Default terms</h2><div class="grid3">
    <label class="f">Invoice terms<textarea data-s="invoiceTerms" style="min-height:140px">${esc(st.invoiceTerms)}</textarea></label>
    <label class="f">Booking form terms<textarea data-s="bookingTerms" style="min-height:140px">${esc(st.bookingTerms)}</textarea></label>
    <label class="f">Contract terms<textarea data-s="contractTerms" style="min-height:140px">${esc(st.contractTerms)}</textarea></label></div></div>
  <div class="panel"><h2 style="margin-bottom:4px">What each sponsorship includes (contract)</h2><p class="small muted" style="margin:0 0 12px">One item per line. <b>{stalls}</b>, <b>{sqm}</b>, <b>{hall}</b>, <b>{booths}</b> and <b>{tier}</b> are filled in from the exhibitor. New contracts use this list; you can still edit each contract.</p><div class="grid2">${SPONSORS.map(t=>`<label class="f">${t} sponsor<textarea data-inc="${t}" style="min-height:200px">${esc(Docs.tierIncludesText(t, st))}</textarea></label>`).join('')}</div></div>
  <div class="panel"><h2 style="margin-bottom:12px">Sponsorship packages</h2><div class="grid4">${SPONSORS.map(t=>`<label class="f">${t}<input data-pk="${t}" value="${esc(st.packages?.[t]||'')}" placeholder="price / what's included"></label>`).join('')}</div></div>
  <div class="panel"><h2 style="margin-bottom:12px">Logo, signature & stamp</h2><div class="grid4">${imgSlot('logo','Event logo',ASSET('assets/logo.png'))}${imgSlot('signature','Signature ('+esc(st.signName)+')','')}${imgSlot('stamp','Company stamp','')}${imgSlot('pmSignature','PM signature (letter)','')}</div></div>
  <div class="panel"><h2 style="margin-bottom:6px">Backup</h2><p class="small muted" style="margin:0 0 10px">Download everything as one file, or restore it (also how you move demo data to the live server).</p>
    <div class="row"><button class="btn" id="bx">${icon('dl')}Download backup</button><label class="btn">${icon('up')}Restore backup<input type="file" accept=".json" id="bi" hidden></label><button class="btn" id="seed">Re-load starter brands from hall plans</button></div></div>`;
  wireTop(m);
  const patch = {};
  $$('[data-s]',m).forEach(i=> i.addEventListener('input', ()=> patch[i.dataset.s] = i.type==='number' ? +i.value : i.value));
  $$('[data-inc]',m).forEach(i=> i.addEventListener('input', ()=>{ patch.tierIncludes = {...(patch.tierIncludes||st.tierIncludes||{}), [i.dataset.inc]: i.value}; }));
  $$('[data-pk]',m).forEach(i=> i.addEventListener('input', ()=>{ patch.packages = {...(patch.packages||st.packages||{}), [i.dataset.pk]: i.value}; }));
  $$('[data-img]',m).forEach(i=> i.onchange = async e=>{ const f = e.target.files[0]; if(!f) return; await Store.saveSettings({...patch, [i.dataset.img]: await UI.readImage(f, i.dataset.img==='logo'?600:500)}); toast('Image saved'); });
  $$('[data-imgrm]',m).forEach(b=> b.onclick = async ()=>{ await Store.saveSettings({[b.dataset.imgrm]:''}); });
  $('#ssave',m).onclick = async ()=>{ if('usdRate' in patch) patch.usdRateDate = today(); await Store.saveSettings(patch); toast('Settings saved'); };
  $('#bx',m).onclick = ()=> UI.saveFile(new Blob([Store.exportAll()],{type:'application/json'}), `expo-backup-${today()}.json`);
  $('#bi',m).onchange = async e=>{ const f = e.target.files[0]; if(!f) return; try{ const n = await Store.importAll(await f.text()); toast(`Restored ${n} records`); }catch(err){ toast(err.message); } };
  $('#seed',m).onclick = async ()=>{ if(await confirmBox('Add the starter brands from the hall plans that are missing? Brands already in the list are not changed.','Load')){ const n = await Store.seed(); render(); toast(n+' brands added'); } };
}

// Context for add-on screens (js/ooh.js)
function openInvoice(brandId, extra){
  const b = brandId ? Store.get('brand', brandId) : null;
  state.docType = 'invoice'; state.docBrand = brandId || '';
  const d = Docs.defaults('invoice', b, S());
  state.docData = {...d, layout:'items', showReceived:false, showSponsor:false, ...extra};
  location.hash = 'documents'; if(route==='documents') render();
}
window.AppCtx = {typeOf, brandModal, viewItem, curOf, sum2, syncBrandFromDoc, NAV, EDIT, can, brands, S, topbar, wireTop, render:()=>render(), logoHTML, tierTag, state, openInvoice, uploadModal, $, $$};
const VIEWS = {dashboard:viewDashboard, floor:viewFloor, exhibitors:viewExhibitors, sponsors:viewSponsors, onboarding:viewOnboarding, branding:viewBranding, social:viewSocial, documents:viewDocuments, library:viewLibrary, team:viewTeam, settings:viewSettings};

// re-render on data change (but never while a modal is open, so typing isn't lost)
let pend = false;
Store.onChange(()=>{ if(!Store.me || !$('#main')) return; if(document.querySelector('.modal-bg')){ pend = true; return; } if(route==='settings' || route==='team') return; render(); });
new MutationObserver(()=>{ if(pend && !document.querySelector('.modal-bg')){ pend=false; route!=='documents' && route!=='settings' && render(); } }).observe(document.body, {childList:true});

async function boot(){
  app.innerHTML = `<div class="login"><div class="login-card"><img src="${ASSET('assets/logo.png')}" alt=""><p class="sub">Loading…</p></div></div>`;
  try{ await Store.init(); }catch(e){ console.error(e); return renderLogin('Could not reach the database: '+e.message); }
  Store.me ? start() : renderLogin();
}
// start after every script (including add-on screens) has loaded
if(document.readyState==='loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();

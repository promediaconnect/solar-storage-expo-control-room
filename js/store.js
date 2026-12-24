// Data layer. DEMO mode = this browser's localStorage. LIVE mode = Supabase (shared online database).
(function(){
const cfg = window.APP_CONFIG || {};
const LIVE = !!(cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY && window.supabase);
const LS_KEY = 'ssp_expo_db_v1';
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'id'+Date.now().toString(36)+Math.random().toString(36).slice(2));

const ROLES = {
  admin:  {label:'Admin', desc:'Everything, users & settings'},
  expo:   {label:'Expo / Floor plan', desc:'Exhibitors, booths, maps, sponsors'},
  forms:  {label:'Forms & Accounts', desc:'Invoices, contracts, booking forms, letters'},
  design: {label:'Design & Video', desc:'Floor plans, exhibitors (add brands & logos), sponsors, onboarding & reveals, branding & videos — no amounts or documents'},
  social: {label:'Social Media', desc:'Social calendar, reveal posts, links & captions'},
  pending:{label:'Waiting for approval', desc:'No access until an admin assigns a role'}
};

const DEFAULT_SETTINGS = {
  id:'settings',
  eventName:'Solar & Storage Pakistan 2027', eventShort:'Solar & Storage Expo Pakistan',
  eventDates:'9 · 10 · 11 April 2027', eventStart:'2027-04-09', eventEnd:'2027-04-11',
  venue:'Lahore Expo Centre, Lahore',
  orgName:'Solar and Storage, Pakistan', address:'10/E2 Model Town, Lahore 54000, Pakistan',
  phone1:'+92 303 4191131', phone2:'+92 321 1290345',
  email:'info@solarstoragepakistan.com', website:'www.solarstoragepakistan.com',
  signName:'Areesha Shahzad', signTitle:'Head of Marketing',
  pmName:'Hamzah Hameed', pmTitle:'Project Manager', pmPhone:'0321-1290345',
  bankName:'', accTitle:'Solar & Storage Pakistan', accNo:'',
  iban:'', swift:'',   // private: entered by admin in Settings, saved only in your database
  invoiceNext:1005, contractNext:1, boothSqm:9, currency:'PKR',
  usdRate:276.17, usdRateDate:'2026-12-18',   // PKR for 1 USD (State Bank closing rate); editable in the app
  invoiceTerms:'50% at the time of booking - Balance payment 2 months before exhibition starts.\nMentioned Price is exclusive of all applicable Govt. Taxes.',
  bookingTerms:'Stall designs must be shared with the Solar & Storage team for approval.\nA copy of the Bank Transfer Slip must be submitted once the payment has been made.\nAll bookings are confirmed only after complete payment is received.\nCancellation charges apply as per event policy.',
  contractTerms:'The Exhibitor shall pay the balance amount no later than 2 months before the exhibition starts.\nAll prices are exclusive of applicable Government taxes.\nStall designs must be shared with the Solar & Storage team for approval before fabrication.\nA copy of the bank transfer slip must be submitted once each payment is made.\nThe booking is confirmed only after complete payment is received.\nCancellation charges apply as per event policy; advance payments are non-refundable.\nThe Exhibitor shall not sub-let or share the allotted space without written approval.\nThe Exhibitor is responsible for its staff, products and stall during build-up, show days and dismantling.\nThe Organizer may adjust the floor plan for safety or operational reasons with prior notice.',
  packages:{Title:'PKR 8,000,000 (exclusive)', Platinum:'', Diamond:'USD 10,000', Gold:'', Silver:''},
  logo:'', signature:'', stamp:'', seeded:false
};

function defaultUsers(){ return [
  {id:uid(), name:'Areesha Shahzad', email:'areesha@solarstoragepakistan.com', role:'admin', password:'admin123'},
  {id:uid(), name:'Hamzah Hameed', email:'hamzah@solarstoragepakistan.com', role:'expo', password:'expo123'}
]; }
let mem = {records:{}, users:[]};   // id -> {id,kind,data}
let listeners = [];
let sb = null, me = null;

function lsLoad(){ try{ const s = localStorage.getItem(LS_KEY); if(s) mem = JSON.parse(s); }catch(e){} mem.records ||= {}; mem.users ||= []; }
function lsSave(){ try{ localStorage.setItem(LS_KEY, JSON.stringify(mem)); }catch(e){ console.warn('localStorage full/unavailable', e); window.UI && UI.toast('Could not save in this browser (storage full?)'); } }
function emit(){ listeners.forEach(f=>{ try{f()}catch(e){console.error(e)} }); }

// Runs a database write; if the login has expired it refreshes it and tries once more.
// When the login can't be refreshed (signed out elsewhere, revoked), the person is asked to sign in again.
const isAuthErr = e => e && (e.status===401 || /jwt|expired|invalid.*token|not authenticated/i.test(e.message||'') || e.code==='PGRST301' || e.code==='PGRST303');
async function withSession(op){
  let { error } = await op();
  if(error && isAuthErr(error)){
    const { error: rErr } = await sb.auth.refreshSession();
    if(!rErr) ({ error } = await op());
    if(error && isAuthErr(error) || rErr){ Store.onSessionLost && Store.onSessionLost(); throw new Error('Your login has expired. Please sign in again — nothing was saved.'); }
  }
  if(error) throw error;
}
// ---- history in demo mode (live: the database writes it, see supabase/history.sql)
const flat = (d, p='', out={}) => { for(const [k,v] of Object.entries(d||{})){ if(!p && ['id','updatedAt','updatedBy','createdAt','seeded'].includes(k)) continue; const key = p+k; if(v && typeof v==='object' && !Array.isArray(v)) flat(v, key+'.', out); else { const s = v==null?'':Array.isArray(v)?JSON.stringify(v):String(v); if(s) out[key] = s.startsWith('data:')?'[image]':s.slice(0,160); } } return out; };
let snap = {};
const snapAll = () => { snap = {}; if(!LIVE) for(const r of Object.values(mem.records)) snap[r.id] = {kind:r.kind, f:flat(r.data)}; };
function demoLog(id, kind, data){
  const a = snap[id]?.f, b = data ? flat(data) : null, ch = {}; for(const k of new Set([...Object.keys(a||{}), ...Object.keys(b||{})])) if((a||{})[k]!==(b||{})[k]) ch[k] = [a?.[k]??null, b?.[k]??null];
  if(b) snap[id] = {kind, f:b}; else delete snap[id];
  if(kind==='settings') ['invoiceNext','contractNext','usdRateDate'].forEach(k=>delete ch[k]);
  if(!Object.keys(ch).length) return; const d = b||a||{};
  (mem.hist ||= []).push({id:Date.now()+Math.random(), at:new Date().toISOString(), record_id:id, kind, action:!a?'added':b?'changed':'deleted', who:me?.name||'', changes:ch,
    name: kind==='settings'?'Settings':kind==='doc'?`${d.type} ${d['data.number']||''} · ${d['data.brandName']||d['data.company']||''}`:(d.name||d.title||d.clientName||mem.records[d.brandId]?.data.name||d.code||d.location||'')});
  if(mem.hist.length>1000) mem.hist.splice(0, mem.hist.length-1000);
}
const Store = {
  LIVE, ROLES, uid,
  get me(){ return me; },
  onChange(f){ listeners.push(f); },

  async init(){
    if(LIVE){
      sb = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);
      sb.auth.onAuthStateChange((ev, session) => {
        if(ev==='PASSWORD_RECOVERY') Store.onRecovery && Store.onRecovery();
        if(ev==='SIGNED_OUT' && me){ me = null; Store.onSessionLost && Store.onSessionLost(); }
      });
      const { data } = await sb.auth.getSession();
      if(data.session){ await Store._loadProfile(data.session.user); }
    } else {
      lsLoad();
      if(!mem.users.length){ mem.users = defaultUsers(); lsSave(); }
      try{ const sid = sessionStorage.getItem('ssp_me') || localStorage.getItem('ssp_me'); if(sid) me = mem.users.find(u=>u.id===sid) || null; }catch(e){}
    }
    if(me) await Store._afterLogin();
    return me;
  },

  async _loadProfile(user){
    const { data, error } = await sb.from('profiles').select('*').eq('id', user.id).maybeSingle();
    if(error) throw error;
    me = data ? {id:user.id, email:user.email, name:data.name || user.email, role:data.role || 'pending'} : {id:user.id,email:user.email,name:user.email,role:'pending'};
  },

  async _afterLogin(){
    if(LIVE){
      if(me.role==='pending') return;
      const all = []; let from = 0;
      while(true){
        const { data, error } = await sb.from('records').select('id,kind,data').range(from, from+999);
        if(error) throw error; all.push(...data); if(data.length<1000) break; from += 1000;
      }
      mem.records = {}; all.forEach(r=> mem.records[r.id] = r);
      sb.channel('records-live').on('postgres_changes',{event:'*',schema:'public',table:'records'}, p=>{
        if(p.eventType==='DELETE') delete mem.records[p.old.id];
        else mem.records[p.new.id] = {id:p.new.id, kind:p.new.kind, data:p.new.data};
        emit();
      }).subscribe();
    }
    snapAll();
    if(!mem.records.settings){ mem.records.settings = {id:'settings',kind:'settings',data:{...DEFAULT_SETTINGS}}; if(me.role==='admin' || !LIVE) await Store._put(mem.records.settings); }
    const s = Store.settings();
    if(!s.seeded && (me.role==='admin' || !LIVE)) await Store.seed();
  },

  // Adds the starter brands from the hall plans that are not in the list yet (one request, safe to re-run).
  async seed(){
    const now = new Date().toISOString(), have = new Set(Store.all('brand').map(b=>b.hall+'|'+String(b.name).toLowerCase()));
    const recs = [];
    for(const [hall,name,booths,extra] of (window.SEED_BRANDS||[])){
      if(have.has(hall+'|'+name.toLowerCase())) continue;
      const b = Store.newBrand({name, hall, booths, status:'Proposed', labelBold:(window.SEED_BOLD||[]).includes(name), labelCaps:(window.SEED_CAPS||[]).includes(name), ...(extra||{})});
      b.createdAt = b.updatedAt = now; b.updatedBy = me?.name || '';
      recs.push({id:b.id, kind:'brand', data:b});
    }
    if(recs.length){
      if(LIVE){ const { error } = await sb.from('records').upsert(recs.map(r=>({...r, updated_at:now, updated_by:me?.id}))); if(error) throw error; }
      recs.forEach(r=> mem.records[r.id] = r); if(!LIVE) lsSave();
    }
    snapAll(); await Store.saveSettings({seeded:true});
    emit(); return recs.length;
  },

  newBrand(p={}){
    return Object.assign({id:uid(), name:'', company:'', kind:'Exhibitor', hall:'1', booths:'', sqm:'', sponsor:'None', status:'Proposed',
      contact:'', designation:'', phone:'', email:'', address:'', ntn:'', country:'Pakistan', currency:'PKR', amount:'', received:'',
      logo:'', notes:'',
      pipe:{whatsapp:{}, exhibitorPost:{}, finalReveal:{}, brandVideo:{}},
      design:{brief:{}, designed:{}, approved:{}, printed:{}, installed:{}, fileLink:'', notes:''},
      video:{raw:{}, edited:{}, approved:{}, posted:{}, rawLink:'', editedLink:'', postedLinks:'', notes:''}
    }, p);
  },

  // ---------- auth ----------
  async login(email, password){
    if(LIVE){
      const { data, error } = await sb.auth.signInWithPassword({email, password});
      if(error) throw error; await Store._loadProfile(data.user);
    } else {
      const u = mem.users.find(u=>u.email.toLowerCase()===String(email).toLowerCase().trim());
      if(!u || u.password!==password) throw new Error('Wrong email or password');
      me = u; try{ localStorage.setItem('ssp_me', u.id); }catch(e){}
    }
    await Store._afterLogin(); return me;
  },
  async signup(name, email, password){
    if(!LIVE) throw new Error('Sign-up works in live mode. In demo mode an admin adds users under Team & Roles.');
    const { data, error } = await sb.auth.signUp({email, password, options:{data:{name}}});
    if(error) throw error;
    if(!data.session) return 'confirm';
    await Store._loadProfile(data.user); await Store._afterLogin(); return me;
  },
  async resetPassword(email){
    if(LIVE){ const { error } = await sb.auth.resetPasswordForEmail(email, {redirectTo: location.origin + location.pathname}); if(error) throw error; return 'sent'; }
    // demo: put back the admin login in this browser (keeps all other data)
    const d = defaultUsers()[0], u = mem.users.find(x=>x.role==='admin');
    if(u){ u.email = d.email; u.password = d.password; } else mem.users.unshift(d);
    lsSave(); return 'reset';
  },
  async changePassword(pw){
    if(!pw || pw.length < 6) throw new Error('Use at least 6 characters');
    if(LIVE){ const { error } = await sb.auth.updateUser({password:pw}); if(error) throw error; return; }
    const u = mem.users.find(x=>x.id===me.id); u.password = pw; lsSave();
  },
  async logout(){
    if(LIVE) await sb.auth.signOut({scope:'local'}); else { try{ localStorage.removeItem('ssp_me'); }catch(e){} }
    me = null;
  },
  async listUsers(){
    if(LIVE){ const { data, error } = await sb.from('profiles').select('*').order('created_at'); if(error) throw error; return data; }
    return mem.users;
  },
  async saveUser(u){
    if(LIVE){ const { error } = await sb.from('profiles').update({name:u.name, role:u.role}).eq('id', u.id); if(error) throw error; return; }
    const i = mem.users.findIndex(x=>x.id===u.id);
    if(i<0){ if(mem.users.some(x=>x.email.toLowerCase()===u.email.toLowerCase())) throw new Error('That email already exists'); mem.users.push({...u, id:u.id||uid()}); }
    else mem.users[i] = {...mem.users[i], ...u};
    if(me && me.id===u.id) me = mem.users.find(x=>x.id===u.id);
    lsSave();
  },
  async deleteUser(id){
    if(LIVE){ const { error } = await sb.from('profiles').update({role:'pending'}).eq('id', id); if(error) throw error; return; }
    mem.users = mem.users.filter(u=>u.id!==id); lsSave();
  },

  // ---------- records ----------
  all(kind){ return Object.values(mem.records).filter(r=>r.kind===kind).map(r=>r.data); },
  get(kind,id){ const r = mem.records[id]; return r && r.kind===kind ? r.data : null; },
  settings(){ return {...DEFAULT_SETTINGS, ...(mem.records.settings?.data||{})}; },
  async history({q='', kind='', who='', action='', days='', offset=0, limit=100}={}){
    const since = days ? (d=>{ d.setHours(0,0,0,0); d.setDate(d.getDate()-(+days-1)); return d.toISOString(); })(new Date()) : '';
    if(!LIVE){ const s = q.toLowerCase().trim(); return [...(mem.hist||[])].reverse().filter(h=>(!kind||h.kind===kind)&&(!who||h.who===who)&&(!action||h.action===action)&&(!since||h.at>=since)&&(!s||`${h.name} ${h.who}`.toLowerCase().includes(s))).slice(offset, offset+limit); }
    let r = sb.from('history').select('*').order('at',{ascending:false}).order('id',{ascending:false}).range(offset, offset+limit-1);
    if(kind) r = r.eq('kind',kind); if(who) r = r.eq('who',who); if(action) r = r.eq('action',action); if(since) r = r.gte('at',since);
    const s = q.replace(/[%,()"\\*]/g,' ').trim(); if(s) r = r.or(`name.ilike.%${s}%,who.ilike.%${s}%`);
    const { data, error } = await r; if(error) throw error; return data;
  },
  async historyPeople(){
    if(!LIVE) return [...new Set((mem.hist||[]).map(h=>h.who).filter(Boolean))].sort();
    const { data, error } = await sb.from('history').select('who').not('who','is',null).order('at',{ascending:false}).limit(1000); if(error) throw error;
    return [...new Set(data.map(x=>x.who))].sort();
  },
  async saveSettings(patch){
    const rec = {id:'settings', kind:'settings', data:{...Store.settings(), ...patch}};
    mem.records.settings = rec; await Store._put(rec); emit();
  },
  async save(kind, obj, silent){
    obj.id ||= uid(); obj.updatedAt = new Date().toISOString(); obj.updatedBy = me?.name || '';
    obj.createdAt ||= obj.updatedAt;
    const rec = {id:obj.id, kind, data:obj}; mem.records[obj.id] = rec;
    await Store._put(rec); if(!silent) emit(); return obj;
  },
  async remove(kind, id){
    const old = mem.records[id];
    delete mem.records[id];
    if(LIVE){
      try{ await withSession(()=> sb.from('records').delete().eq('id', id)); }
      catch(error){ if(old) mem.records[id] = old; emit(); window.UI && UI.toast('Delete failed: '+error.message); throw error; }
    } else { if(old) demoLog(id, kind, null); lsSave(); }
    emit();
  },
  async _put(rec){
    if(LIVE){
      try{ await withSession(()=> sb.from('records').upsert({id:rec.id, kind:rec.kind, data:rec.data, updated_at:new Date().toISOString(), updated_by:me?.id})); }
      catch(error){ console.error(error); window.UI && UI.toast('Save failed: '+error.message); throw error; }
    } else { demoLog(rec.id, rec.kind, rec.data); lsSave(); }
  },

  // ---------- backup ----------
  // ---------- files (PDFs, scans, slips) ----------
  // LIVE: private Supabase Storage bucket "files". DEMO: kept inside the record (small files only).
  async putBlob(blob, name){
    if(LIVE){
      const safe = String(name).replace(/[^A-Za-z0-9._-]+/g,'-').slice(-80);
      const path = `${new Date().getFullYear()}/${uid()}-${safe}`;
      const { error } = await sb.storage.from('files').upload(path, blob, {contentType: blob.type || 'application/octet-stream'});
      if(error) throw error; return {path};
    }
    if(blob.size > 1.5*1024*1024) throw new Error('Demo mode keeps files up to 1.5 MB. Go live (Supabase) for bigger files.');
    const dataUrl = await new Promise((res,rej)=>{ const fr = new FileReader(); fr.onload=()=>res(fr.result); fr.onerror=rej; fr.readAsDataURL(blob); });
    return {dataUrl};
  },
  async getBlob(ref){
    if(ref.path && LIVE){ const { data, error } = await sb.storage.from('files').download(ref.path); if(error) throw error; return data; }
    if(ref.dataUrl){ return await (await fetch(ref.dataUrl)).blob(); }
    throw new Error('File not available');
  },
  async dropBlob(ref){ if(ref?.path && LIVE){ await sb.storage.from('files').remove([ref.path]); } },

  exportAll(){ return JSON.stringify({exportedAt:new Date().toISOString(), records:Object.values(mem.records)}, null, 1); },
  async importAll(json){
    const d = JSON.parse(json); if(!Array.isArray(d.records)) throw new Error('Not a backup file');
    for(const r of d.records){ mem.records[r.id] = r; await Store._put(r); }
    emit(); return d.records.length;
  }
};
window.Store = Store;
})();

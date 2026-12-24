// Logo Library: every logo ever added is kept here (kind 'logo'), even when an exhibitor's logo is
// removed or the exhibitor is deleted. Any logo can be picked for any exhibitor or reveal post.
(function(){
const A = window.AppCtx; if(!A) return;
const {esc, toast, icon, modal, confirmBox} = UI;
const {$, $$} = A;

const at = A.NAV.findIndex(n=>n.id==='reveal');
A.NAV.splice(at+1, 0, {id:'logos', label:'Logo Library', ic:'image', roles:['admin','expo','forms','design','social']});
A.EDIT.logos = ['admin','expo','forms','design','social'];
window.EXTRA_VIEWS = Object.assign(window.EXTRA_VIEWS||{}, {logos:viewLogos});

const all = () => Store.all('logo').sort((a,b)=> String(a.name).localeCompare(String(b.name)));
const findSrc = src => Store.all('logo').find(l=>l.src===src);
async function add(src, name){
  if(!src) return null;
  const hit = findSrc(src); if(hit) return hit;
  const rec = {id:Store.uid(), name: String(name||'Logo').trim() || 'Logo', src, addedBy: Store.me?.name||'', addedAt: new Date().toISOString()};
  await Store.save('logo', rec, true); return rec;
}
const fileName = f => f.name.replace(/\.[^.]+$/,'').replace(/[_-]+/g,' ').replace(/\s+/g,' ').trim();
async function uploadFiles(files){
  const out = [];
  for(const f of files){ try{ out.push(await add(await UI.readImage(f, 420), fileName(f))); }catch(e){ toast(`Could not read ${f.name}`); } }
  return out.filter(Boolean);
}
const usedBy = src => A.brands().filter(b=>b.logo===src).map(b=>b.name);

// Pick a logo: resolves to the chosen logo's src, or null when closed
function pick({title='Choose a logo', current=''}={}){
  return new Promise(res=>{
    let q = '', done = false;
    const close = modal({title, wide:true, body:`<div class="row" style="gap:8px;margin-bottom:12px"><input id="lq" placeholder="Search logos…" style="flex:1">
        <label class="btn">${icon('up')}Upload new<input type="file" id="lu" accept="image/*" multiple hidden></label></div><div class="lgrid" id="lg"></div>`,
      foot:`<button class="btn" data-c>Cancel</button>`,
      onMount(el, c){
        const grid = () => { const l = all().filter(x=> !q || x.name.toLowerCase().includes(q));
          $('#lg',el).innerHTML = l.map(x=>`<button class="lcard ${x.src===current?'on':''}" data-src="${esc(x.id)}" title="${esc(x.name)}"><span class="lim"><img src="${esc(x.src)}" alt="" loading="lazy"></span><span class="lname">${esc(x.name)}</span></button>`).join('') || '<div class="empty">No logos found.</div>';
          $$('[data-src]',el).forEach(bt=> bt.onclick = ()=>{ done = true; res(Store.get('logo', bt.dataset.src).src); c(); }); };
        grid(); $('#lq',el).oninput = e=>{ q = e.target.value.trim().toLowerCase(); grid(); }; $('#lq',el).focus();
        $('#lu',el).onchange = async e=>{ const added = await uploadFiles([...e.target.files]); if(added.length===1){ done = true; res(added[0].src); c(); } else { toast(`${added.length} logos added`); grid(); } };
        el.querySelector('[data-c]').onclick = c;
        new MutationObserver((_, o)=>{ if(!el.isConnected){ o.disconnect(); if(!done) res(null); } }).observe(document.body, {childList:true});
      }});
  });
}
window.LogoLib = {all, add, pick, uploadFiles};

function viewLogos(m){
  const ed = A.can('logos'), admin = Store.me?.role==='admin', q = A.state.logoQ || '';
  const l = all().filter(x=> !q || x.name.toLowerCase().includes(q.toLowerCase()) || usedBy(x.src).some(n=>n.toLowerCase().includes(q.toLowerCase())));
  m.innerHTML = A.topbar('Logo Library', `<button class="btn" id="lzip" ${l.length?'':'disabled'}>${icon('dl')}Download ${q?'these':'all'} (${l.length})</button>` + (ed ? `<label class="btn pri">${icon('up')}Add logos<input type="file" id="lup" accept="image/*" multiple hidden></label>` : '')) + `
  <div class="panel"><div class="row" style="gap:10px;flex-wrap:wrap;margin-bottom:14px">
    <input id="lsq" value="${esc(q)}" placeholder="Search by logo or exhibitor name…" style="flex:1;min-width:220px">
    <span class="small muted">${all().length} logos · kept even if an exhibitor’s logo is removed or the exhibitor is deleted</span></div>
  <div class="lgrid big">${l.map(x=>{ const u = usedBy(x.src); return `<div class="lcard" data-id="${esc(x.id)}">
      <span class="lim"><img src="${esc(x.src)}" alt="" loading="lazy"></span>
      <span class="lname">${esc(x.name)}</span>
      <span class="small ${u.length?'':'muted'}">${u.length ? 'Used by '+esc(u.join(', ')) : 'Not used'}</span>
      ${ed ? `<span class="row" style="gap:4px;flex-wrap:wrap;justify-content:center"><button class="btn sm" data-as="${esc(x.id)}">Use for…</button><button class="btn sm" data-rn="${esc(x.id)}">Rename</button><button class="btn sm" data-dl="${esc(x.id)}">${icon('dl')}</button>${admin?`<button class="btn sm danger" data-del="${esc(x.id)}" title="Delete from library">✕</button>`:''}</span>` : ''}
    </div>`; }).join('') || '<div class="empty">No logos yet.</div>'}</div></div>`;
  A.wireTop(m);
  $('#lsq',m).oninput = e=>{ A.state.logoQ = e.target.value; clearTimeout(A.state.logoT); A.state.logoT = setTimeout(()=>{ A.render(); const i = $('#lsq',document); if(i){ i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 250); };
  $('#lup',m) && ($('#lup',m).onchange = async e=>{ const added = await uploadFiles([...e.target.files]); toast(`${added.length} logo${added.length===1?'':'s'} added`); A.render(); });
  $('#lzip',m).onclick = async ()=>{
    try{ toast(`Preparing ${l.length} logos…`); const zip = new JSZip(), used = {};
      for(const x of l){ const blob = await (await fetch(x.src)).blob(); const ext = (blob.type.split('/')[1]||'png').replace('jpeg','jpg').replace('svg+xml','svg');
        let base = (x.name||'logo').replace(/[^\p{L}\p{N} ._-]+/gu,'').trim() || 'logo', n = base, i = 2; while(used[n.toLowerCase()]) n = `${base} ${i++}`; used[n.toLowerCase()] = 1;
        zip.file(`${n}.${ext}`, blob); }
      await UI.saveFile(await zip.generateAsync({type:'blob'}), `Solar-Storage-2027-Logos${q?'-'+q.replace(/[^\p{L}\p{N}]+/gu,'-'):''}.zip`);
    }catch(e){ console.error(e); toast('Download failed: '+e.message); } };
  $$('[data-rn]',m).forEach(b=> b.onclick = ()=>{ const r = Store.get('logo', b.dataset.rn);
    modal({title:'Rename logo', narrow:true, body:`<label class="f">Name<input id="nn" value="${esc(r.name)}"></label>`, foot:`<button class="btn" data-c>Cancel</button><button class="btn pri" data-ok>Save</button>`,
      onMount(el, c){ el.querySelector('[data-c]').onclick = c; el.querySelector('[data-ok]').onclick = async ()=>{ r.name = $('#nn',el).value.trim()||r.name; await Store.save('logo', r, true); c(); A.render(); }; }}); });
  $$('[data-as]',m).forEach(b=> b.onclick = ()=>{ const r = Store.get('logo', b.dataset.as), list = A.brands().sort((a,c)=>a.name.localeCompare(c.name));
    modal({title:`Use “${r.name}” for…`, narrow:true, body:`<label class="f">Exhibitor<select id="ab">${list.map(x=>`<option value="${esc(x.id)}">${esc(x.name)}${x.logo?' (has a logo)':''}</option>`).join('')}</select></label><p class="small muted">The exhibitor’s current logo stays in the library.</p>`,
      foot:`<button class="btn" data-c>Cancel</button><button class="btn pri" data-ok>Use this logo</button>`,
      onMount(el, c){ const nm = r.name.toLowerCase(); const g = list.find(x=> x.name.toLowerCase()===nm || nm.includes(x.name.toLowerCase())); if(g) $('#ab',el).value = g.id;
        el.querySelector('[data-c]').onclick = c; el.querySelector('[data-ok]').onclick = async ()=>{ const br = Store.get('brand', $('#ab',el).value); br.logo = r.src; await Store.save('brand', br, true); toast(`Logo set for ${br.name}`); c(); A.render(); }; }}); });
  $$('[data-dl]',m).forEach(b=> b.onclick = async ()=>{ const r = Store.get('logo', b.dataset.dl); const blob = await (await fetch(r.src)).blob(); UI.saveFile(blob, r.name.replace(/[^\p{L}\p{N} ._-]+/gu,'')+'.png'); });
  $$('[data-del]',m).forEach(b=> b.onclick = async ()=>{ const r = Store.get('logo', b.dataset.del), u = usedBy(r.src);
    if(!(await confirmBox(`Delete “${r.name}” from the library?${u.length?` It stays on ${u.join(', ')} until you change it there.`:''}`))) return;
    await Store.remove('logo', r.id); A.render(); });
}
})();

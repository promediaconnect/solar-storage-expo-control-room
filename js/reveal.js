// Reveal posts: pick an exhibitor and its logo lands in the centre of the post; label, extra text,
// logo size and the background are editable; download as a JPG. Layout and background are shared via settings.
(function(){
const A = window.AppCtx; if(!A) return;
const {esc, toast, icon} = UI;
const {$, $$} = A;

const at = A.NAV.findIndex(n=>n.id==='onboarding');
A.NAV.splice(at+1, 0, {id:'reveal', label:'Reveal Posts', ic:'edit', roles:['admin','expo','social','design']});
A.EDIT.reveal = ['admin','expo','social','design'];
window.EXTRA_VIEWS = Object.assign(window.EXTRA_VIEWS||{}, {reveal:viewReveal});

const W = 1600, H = 1200;
const DEF = {   // positions match the standard Solar & Storage exhibitor post
  label:{x:790, y:563, size:54, color:'#ffffff', font:'Montserrat', weight:700, spacing:1},
  logo:{cx:801, cy:828, w:660, h:360, scale:100},
  extra:{text:'', x:801, y:1008, size:30, color:'#1f5f2a', weight:600}
};
const tpl = () => { const t = A.S().revealTpl || {}; return {label:{...DEF.label, ...t.label}, logo:{...DEF.logo, ...t.logo}, extra:{...DEF.extra, ...t.extra}, bg:t.bg||null}; };
const labelFor = b => !b ? 'EXHIBITOR' : (b.sponsor && b.sponsor!=='None' ? `${b.sponsor} Sponsor`.toUpperCase() : (b.kind==='Feature' ? 'PARTNER' : /sponsor/i.test(A.typeOf(b)) ? 'SPONSOR' : A.typeOf(b).toUpperCase()));

let cur = null;            // what's on screen now: {brandId, label, logoScale, logoDY, extra}
const imgCache = {};
function loadImg(src){
  if(!src) return Promise.resolve(null);
  return imgCache[src] ||= new Promise(res=>{ const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = ()=>res(i); i.onerror = ()=>{ delete imgCache[src]; res(null); }; i.src = src; });
}
let bgURL = null, bgKey = null;
async function bgImage(t){
  if(!t.bg) return loadImg('assets/reveal_bg.jpg');
  const key = t.bg.path || t.bg.dataUrl;
  if(key!==bgKey){ try{ const blob = await Store.getBlob(t.bg); if(bgURL) URL.revokeObjectURL(bgURL); bgURL = URL.createObjectURL(blob); bgKey = key; }catch(e){ toast('Custom background not available, using the standard one'); return loadImg('assets/reveal_bg.jpg'); } }
  return loadImg(bgURL);
}

async function draw(cv){
  const t = tpl(), b = cur.brandId && Store.get('brand', cur.brandId), g = cv.getContext('2d');
  await Promise.all([document.fonts.load(`${t.label.weight} ${t.label.size}px ${t.label.font}`), document.fonts.load(`${t.extra.weight} 30px Montserrat`)]).catch(()=>{});
  const bg = await bgImage(t);
  g.clearRect(0,0,W,H); g.fillStyle = '#fff'; g.fillRect(0,0,W,H);
  if(bg) g.drawImage(bg, 0, 0, W, H);
  // label in the green banner
  if(cur.label){ g.save(); g.fillStyle = t.label.color; g.textAlign = 'center'; g.textBaseline = 'middle';
    let fs = t.label.size; g.font = `${t.label.weight} ${fs}px ${t.label.font}, Arial`;
    try{ g.letterSpacing = t.label.spacing+'px'; }catch(e){}
    while(g.measureText(cur.label).width > 600 && fs > 20){ fs -= 2; g.font = `${t.label.weight} ${fs}px ${t.label.font}, Arial`; }
    g.fillText(cur.label, t.label.x, t.label.y); g.restore(); }
  // logo, centred in the white card
  const box = {w: t.logo.w*cur.logoScale/100, h: t.logo.h*cur.logoScale/100, cx: t.logo.cx, cy: t.logo.cy + (cur.logoDY||0)};
  const src = cur.logoSrc || b?.logo, logo = src ? await loadImg(src) : null;
  if(logo){ const k = Math.min(box.w/logo.naturalWidth, box.h/logo.naturalHeight); const w = logo.naturalWidth*k, h = logo.naturalHeight*k;
    g.imageSmoothingQuality = 'high'; g.drawImage(logo, box.cx - w/2, box.cy - h/2, w, h); }
  else if(b){ g.save(); g.fillStyle = '#1f2a22'; g.textAlign = 'center'; g.textBaseline = 'middle'; let fs = 110; g.font = `700 ${fs}px Montserrat, Arial`;
    while(g.measureText(b.name).width > box.w && fs > 30){ fs -= 4; g.font = `700 ${fs}px Montserrat, Arial`; } g.fillText(b.name, box.cx, box.cy); g.restore(); }
  // optional extra line (e.g. Hall 2 · Booths 57-66)
  if(cur.extra){ g.save(); g.fillStyle = t.extra.color; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `${t.extra.weight} ${t.extra.size}px Montserrat, Arial`; g.fillText(cur.extra, t.extra.x, t.extra.y); g.restore(); }
  return {hasLogo: !!logo};
}

function viewReveal(m){
  const ed = A.can('reveal'), list = A.brands().filter(b=>b.status!=='Cancelled').sort((a,b)=>a.name.localeCompare(b.name));
  const want = A.state.revealBrand; A.state.revealBrand = null;
  if(!cur || want){ const b = Store.get('brand', want || cur?.brandId) || null; cur = {brandId: b?.id||'', label: labelFor(b), logoScale: 100, logoDY: 0, extra: '', logoSrc: ''}; }
  const b = cur.brandId && Store.get('brand', cur.brandId), t = tpl();
  m.innerHTML = A.topbar('Reveal Posts', '') + `
  <div class="rv">
    <div class="panel rv-side">
      <label class="f">Exhibitor / sponsor<select id="rvb"><option value="">— choose —</option>${list.map(x=>`<option value="${esc(x.id)}" ${x.id===cur.brandId?'selected':''}>${esc(x.name)}${x.logo?'':' (no logo)'}</option>`).join('')}</select></label>
      <div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn sm" id="rvpick">${icon('up')}Choose / upload logo</button>${cur.logoSrc && b?.logo ? `<button class="btn sm" id="rvorig">Use ${esc(b.name)}’s own logo</button>` : ''}</div>
      ${b && !b.logo && !cur.logoSrc ? `<div class="led-warn">${esc(b.name)} has no logo yet — the name is shown instead. Add a logo on the exhibitor to use it here.</div>` : ''}
      <label class="f">Banner text<input id="rvl" value="${esc(cur.label)}"></label>
      <div class="row" style="gap:6px;flex-wrap:wrap">${['EXHIBITOR','TITLE SPONSOR','PLATINUM SPONSOR','DIAMOND SPONSOR','GOLD SPONSOR','SILVER SPONSOR','PARTNER'].map(v=>`<button class="btn sm" data-lab="${v}">${v.replace(' SPONSOR','')}</button>`).join('')}</div>
      <label class="f">Logo size <span class="muted small" id="rvsv">${cur.logoScale}%</span><input type="range" id="rvs" min="40" max="140" value="${cur.logoScale}"></label>
      <label class="f">Logo up / down<input type="range" id="rvy" min="-120" max="120" value="${cur.logoDY}"></label>
      <label class="f">Extra line under the logo (optional)<input id="rve" value="${esc(cur.extra)}" placeholder="e.g. Hall 2 · Booths 57-66"></label>
      ${b ? `<button class="btn sm" id="rvfill" style="align-self:flex-start">Use hall & booths</button>` : ''}
      <button class="btn pri" id="rvdl" ${b||cur.logoSrc?'':'disabled'}>${icon('dl')}Download JPG</button>
      ${ed ? `<details class="rv-adv"><summary>Background & text style (shared with the team)</summary>
        <label class="f">Background image (1600 × 1200 works best)<input type="file" id="rvbg" accept="image/*"></label>
        ${t.bg ? `<button class="btn sm" id="rvbgx">Use the standard background</button>` : ''}
        <div class="grid2">
          <label class="f">Banner text colour<input type="color" id="rvlc" value="${esc(t.label.color)}"></label>
          <label class="f">Banner text size<input type="number" id="rvls" value="${t.label.size}" min="20" max="120"></label>
          <label class="f">Extra line colour<input type="color" id="rvec" value="${esc(t.extra.color)}"></label>
          <label class="f">Extra line size<input type="number" id="rves" value="${t.extra.size}" min="14" max="80"></label>
          <label class="f">Banner text X<input type="number" id="rvlx" value="${t.label.x}"></label>
          <label class="f">Banner text Y<input type="number" id="rvly" value="${t.label.y}"></label>
          <label class="f">Logo centre X<input type="number" id="rvcx" value="${t.logo.cx}"></label>
          <label class="f">Logo centre Y<input type="number" id="rvcy" value="${t.logo.cy}"></label>
          <label class="f">Logo area width<input type="number" id="rvcw" value="${t.logo.w}"></label>
          <label class="f">Logo area height<input type="number" id="rvch" value="${t.logo.h}"></label>
        </div>
        <p class="small muted" style="margin:0">Positions are in pixels on the 1600 × 1200 post. For your own background, set where the banner text and the logo should sit.</p>
        <button class="btn sm" id="rvreset">Reset style to standard</button>
      </details>` : ''}
    </div>
    <div class="rv-prev"><canvas id="rvc" width="${W}" height="${H}"></canvas></div>
  </div>`;
  A.wireTop(m);
  const cv = $('#rvc', m);
  const redraw = () => draw(cv).catch(e=>console.error(e));
  redraw();
  $('#rvb',m).onchange = e=>{ const nb = Store.get('brand', e.target.value); cur = {brandId: nb?.id||'', label: labelFor(nb), logoScale:100, logoDY:0, extra:'', logoSrc:''}; A.render(); };
  $('#rvpick',m).onclick = async ()=>{ const src = await window.LogoLib.pick({title:'Logo for this post', current: cur.logoSrc || b?.logo}); if(src){ cur.logoSrc = src; A.render(); } };
  $('#rvorig',m) && ($('#rvorig',m).onclick = ()=>{ cur.logoSrc = ''; A.render(); });
  $('#rvl',m).oninput = e=>{ cur.label = e.target.value; redraw(); };
  $$('[data-lab]',m).forEach(x=> x.onclick = ()=>{ cur.label = x.dataset.lab; $('#rvl',m).value = cur.label; redraw(); });
  $('#rvs',m).oninput = e=>{ cur.logoScale = +e.target.value; $('#rvsv',m).textContent = cur.logoScale+'%'; redraw(); };
  $('#rvy',m).oninput = e=>{ cur.logoDY = +e.target.value; redraw(); };
  $('#rve',m).oninput = e=>{ cur.extra = e.target.value; redraw(); };
  $('#rvfill',m) && ($('#rvfill',m).onclick = ()=>{ cur.extra = `Hall ${b.hall} · Booth${UI.parseBooths(b.booths).length>1?'s':''} ${b.booths}`; $('#rve',m).value = cur.extra; redraw(); });
  $('#rvdl',m).onclick = ()=> new Promise(res=> cv.toBlob(res, 'image/jpeg', 0.95)).then(blob=>{
    const name = `Solar-Storage-2027-${(b?.name||'Exhibitor').replace(/[^\p{L}\p{N}]+/gu,'-').replace(/^-|-$/g,'')}-${cur.label.replace(/[^\p{L}\p{N}]+/gu,'-')}.jpg`;
    return UI.saveFile(blob, name); }).catch(e=>toast('Download failed: '+e.message));
  if(!ed) return;
  const setStyle = async (part, k, v) => { const r = structuredClone(A.S().revealTpl || {}); r[part] = {...(r[part]||{}), [k]: v}; await Store.saveSettings({revealTpl: r}); redraw(); };
  [['rvlc','label','color'],['rvec','extra','color']].forEach(([id,p,k])=> $('#'+id,m).onchange = e=> setStyle(p,k,e.target.value));
  [['rvls','label','size'],['rves','extra','size'],['rvlx','label','x'],['rvly','label','y'],['rvcx','logo','cx'],['rvcy','logo','cy'],['rvcw','logo','w'],['rvch','logo','h']]
    .forEach(([id,p,k])=> $('#'+id,m).onchange = e=> setStyle(p,k,+e.target.value||DEF[p][k]));
  $('#rvreset',m).onclick = async ()=>{ const r = {...(A.S().revealTpl||{})}; delete r.label; delete r.logo; delete r.extra; await Store.saveSettings({revealTpl: r}); A.render(); };
  $('#rvbg',m).onchange = async e=>{ const f = e.target.files[0]; if(!f) return;
    try{ toast('Uploading background…'); const ref = await Store.putBlob(f, 'reveal-bg-'+f.name); const r = {...(A.S().revealTpl||{}), bg: ref};
      await Store.saveSettings({revealTpl: r}); toast('Background saved for everyone'); A.render(); }catch(err){ toast('Upload failed: '+err.message); } };
  $('#rvbgx',m) && ($('#rvbgx',m).onclick = async ()=>{ const r = {...(A.S().revealTpl||{})}; const old = r.bg; delete r.bg; await Store.saveSettings({revealTpl: r}); try{ await Store.dropBlob(old); }catch(e){} A.render(); });
}
window.openReveal = id => { A.state.revealBrand = id; if(location.hash==='#reveal') A.render(); else location.hash = 'reveal'; };
})();

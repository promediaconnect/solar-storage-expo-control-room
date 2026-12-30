// Hall plans: booth geometry, live SVG map, PDF export.
(function(){
const {esc, parseBooths} = UI;
const HALLS = ['1','2','3','4'];
// Vector plans (sharp at any size). The booths, numbers, names and sponsor tags are drawn live on top.
const VECTOR = true;
const IMG = VECTOR ? {1:ASSET('assets/plan_1.svg'), 2:ASSET('assets/plan_2.svg'), 3:ASSET('assets/plan_3.svg'), 4:ASSET('assets/plan_4.svg')} : {1:ASSET('assets/hall1.jpg'), 2:ASSET('assets/hall2.jpg'), 3:ASSET('assets/hall3.jpg')};
const SZ = h => (window.HALL_SIZE&&window.HALL_SIZE[h]) || [1600,1284];
const W = 1600;

// booth -> {x,y,w,h,block,kind}
// Booth numbers can be renamed from the floor plan; renames are kept in settings.boothNums
// as {hall: {originalNo: newNo}} and applied on top of the original numbering below.
const ORIG = JSON.parse(JSON.stringify(window.HALL_BLOCKS));
const GEO = {}, TO_ORIG = {};
let numsKey = null;
// A hall's layout (block positions, sizes and booth grids) can be redrawn in the layout editor;
// the edited layout is kept in settings.hallLayout[hall] and replaces the original for that hall.
function applyBoothNums(map, layouts){
  map = map || {}; layouts = layouts || {}; const key = JSON.stringify([map, layouts]); if(key===numsKey) return false; numsKey = key;
  for(const h of HALLS){
    const o = map[h] || {}; GEO[h] = {}; TO_ORIG[h] = {};
    (window.HALL_BLOCKS[h] = JSON.parse(JSON.stringify((layouts[h] && layouts[h].length ? layouts[h] : ORIG[h])||[]))).forEach((bl, bi)=>{
      const [x,y,w,hh,grid,kind] = bl;
      bl[4] = grid.map(row=> row.map(n=> o[String(n).toUpperCase()] ?? n));
      bl[4].forEach((row, ri)=>{ const cw = w/row.length, ch = hh/bl[4].length;
        row.forEach((n, ci)=>{ const cur = String(n).toUpperCase(); GEO[h][cur] = {x:x+ci*cw, y:y+ri*ch, w:cw, h:ch, block:bi, kind}; TO_ORIG[h][cur] = String(grid[ri][ci]).toUpperCase(); }); });
    });
  }
  return true;
}
applyBoothNums({});
const boothsOnPlan = h => Object.keys(GEO[h]||{});
const totalPlanBooths = () => HALLS.reduce((s,h)=>s+boothsOnPlan(h).length, 0);

const TIER = {
  Title:   {fill:'#16181a', ink:'#f4d012', stroke:'#f4d012'},
  Platinum:{fill:'#d5dae1', ink:'#2b3138', stroke:'#8b95a1'},
  Diamond: {fill:'#bfe7f8', ink:'#064e6e', stroke:'#4fb3df'},
  Gold:    {fill:'#ffe189', ink:'#5a4100', stroke:'#d9a400'},
  Silver:  {fill:'#e4e7eb', ink:'#3a4048', stroke:'#a7aeb7'},
  None:    {fill:'#a9d98f', ink:'#0f3d1e', stroke:'#4f9a3a'},
  Feature: {fill:'#e7d6fb', ink:'#4c1d95', stroke:'#a78bfa'}
};
const tierOf = b => b.kind==='Feature' ? 'Feature' : (TIER[b.sponsor] ? b.sponsor : 'None');

// occupancy index for a hall: booth -> brand
function occupancy(brands, hall){
  const occ = {};
  brands.filter(b=>b.hall===hall && b.status!=='Cancelled').forEach(b=> parseBooths(b.booths).forEach(n=>{ (occ[n] ||= []).push(b); }));
  return occ;
}
function boothCheck(brand, brands){
  const list = parseBooths(brand.booths), geo = GEO[brand.hall] || {};
  const off = list.filter(n=>!geo[n]);
  const occ = occupancy(brands.filter(b=>b.id!==brand.id), brand.hall);
  const clash = []; list.forEach(n=> (occ[n]||[]).forEach(o=> clash.push(n+' → '+o.name)));
  return {list, off, clash, onMap: list.length>0 && off.length===0};
}

function fitText(name, w, h, oneLine=false){
  // try one line and the best two-line split; keep whichever allows the larger text
  const size = ls => Math.min(h*0.95/ls.length, w/(Math.max(...ls.map(l=>l.length))*0.7), 62);
  let best = {lines:[name], fs:size([name])};
  const words = String(name).split(/\s+/);
  if(!oneLine && words.length>1){
    for(let i=1;i<words.length;i++){ const ls=[words.slice(0,i).join(' '), words.slice(i).join(' ')], fs=size(ls); if(fs > best.fs*1.08) best = {lines:ls, fs}; }
  }
  best.fs = Math.max(best.fs, 6); return best;
}

// What the plan images already show (from the starter list): booth -> {name, sponsor}
const PRINTED = {};
for(const h of HALLS) PRINTED[h] = {};
(window.SEED_BRANDS||[]).forEach(([h,name,booths,extra])=>{ parseBooths(booths).forEach(n=>{ PRINTED[h][n] = {name:name.toLowerCase(), sponsor:(extra&&extra.sponsor)||'None'}; }); });

// Build SVG markup. Blocks whose bookings match the printed plan show the original artwork untouched;
// a block is redrawn in the plan's style only when its booking differs (new / moved / renamed / sponsor changed).
// opts: {hall, brands, selected:Set, showFree, showLogos, bg, fontCSS}
const CELL = {g:'#c5dfa6', y:'#f8e76f'};
const TAG = {Title:['TITLE','#e53935','middle'], Platinum:['PLATINUM','#2e9b3a','end'], Diamond:['DIAMOND','#2e9b3a','start'], Gold:['GOLD','#c08a00','start'], Silver:['SILVER','#7b8591','start']};
function blockCells([bx,by,bw,bh,grid]){ const out=[]; grid.forEach((row,ri)=>{ const cw=bw/row.length, ch=bh/grid.length; row.forEach((n,ci)=> out.push({n:String(n).toUpperCase(), raw:String(n), x:bx+ci*cw, y:by+ri*ch, w:cw, h:ch, ri, ci, rows:grid.length, cols:row.length})); }); return out; }
function svg(opts){
  const {hall, brands, selected=new Set(), showFree=false, showLogos=false, bg, fontCSS='', highlight=[], paid=[]} = opts;
  const [, H] = SZ(hall), occ = occupancy(brands, hall), printed = PRINTED[hall];
  const blocks = window.HALL_BLOCKS[hall]||[], masks = window.HALL_MASKS?.[hall]||[];
  // booths whose brand has paid, in full or in part, are drawn dark green with white text
  const paidIds = new Set(paid), isPaid = n => (occ[n]||[]).some(b=>paidIds.has(b.id));
  const live = brands.filter(b=>b.hall===hall && b.status!=='Cancelled');
  const dirty = VECTOR ? blocks.map(()=>true) : blocks.map(bl => blockCells(bl).some(c=>{
    const o = occ[c.n], p = printed[c.n];
    if((o && o.length>1) || isPaid(c.n)) return true;
    const cur = o ? o[0] : null;
    if(!cur && !p) return false;
    if(!cur || !p) return true;
    if(String(cur.name).trim().toLowerCase() !== p.name) return true;
    if((cur.sponsor||'None') !== p.sponsor) return true;
    if(showLogos && cur.logo) return true;
    return false;
  }));
  let s = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">`;
  s += `<defs>${fontCSS?`<style>${fontCSS}</style>`:''}<filter id="bblur" x="-5%" y="-5%" width="115%" height="120%"><feGaussianBlur stdDeviation="1.6"/></filter></defs>`;
  s += `<image href="${esc(bg||IMG[hall])}" xlink:href="${esc(bg||IMG[hall])}" x="0" y="0" width="${W}" height="${H}"/>`;
  // printed sponsor tags belong to the block just above them: hide them only when that block is redrawn
  if(!VECTOR) masks.forEach(([x,y,w,h])=>{ const bi = blocks.findIndex(([bx,by,bw,bh])=> x+w/2>bx && x+w/2<bx+bw && y>=by+bh-4 && y<by+bh+20); if(bi>=0 && dirty[bi]) s += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#fff"/>`; });
  // redrawn blocks: clean cover (hides the printed name, outline and shadow), shadow, cells, numbers
  blocks.forEach((bl, bi)=>{ if(!dirty[bi]) return; const [bx,by,bw,bh,grid,kind] = bl;
    if(!VECTOR) s += `<rect x="${bx-4}" y="${by-4}" width="${bw+12}" height="${bh+12}" fill="#fff"/>`;
    s += `<rect x="${bx+2.5}" y="${by+3}" width="${bw}" height="${bh}" fill="#000" opacity=".22" filter="url(#bblur)"/>`;
    s += `<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" fill="${CELL[kind]}" stroke="#2f2f2f" stroke-width="1.4"/>`;
    blockCells(bl).forEach(c=>{
      s += `<rect x="${c.x}" y="${c.y}" width="${c.w}" height="${c.h}" fill="${isPaid(c.n)?'#0b5a28':'none'}" stroke="${isPaid(c.n)?'#7fb08c':'#2f2f2f'}" stroke-width="0.8"/>`;
      const fs = Math.max(8, Math.min(13.5, c.w/2.7, c.h/2.7)); let ty, anchor='middle', tx=c.x+c.w/2;
      if(c.rows===1 || c.ri===0) ty = c.y+fs+1; else if(c.ri===c.rows-1) ty = c.y+c.h-4; else ty = c.y+c.h/2+fs/2.8;
      if(kind==='y' && c.cols===2 && c.rows>2){ anchor = c.ci===0?'start':'end'; tx = c.ci===0 ? c.x+4 : c.x+c.w-4; }
      const label = /^\d$/.test(c.raw) ? c.raw.padStart(2,'0') : c.raw;
      s += `<text x="${tx}" y="${ty}" text-anchor="${anchor}" font-size="${fs.toFixed(1)}" fill="${isPaid(c.n)?'#fff':'#1d1d1d'}" font-family="Inter, Arial, sans-serif">${esc(label)}</text>`;
    });
  });
  // names for brands in redrawn blocks
  live.forEach(b=>{
    const groups = {};
    parseBooths(b.booths).forEach(n=>{ const c = GEO[hall][n]; if(c && dirty[c.block]) (groups[c.block] ||= []).push(c); });
    Object.values(groups).forEach(cells=>{
      const x0=Math.min(...cells.map(c=>c.x)), y0=Math.min(...cells.map(c=>c.y)), x1=Math.max(...cells.map(c=>c.x+c.w)), y1=Math.max(...cells.map(c=>c.y+c.h));
      const w=x1-x0, h=y1-y0, cx=x0+w/2, cy=y0+h/2, vertical = h > w*1.35 && w < 130;
      s += `<g pointer-events="none">`;
      if(showLogos && b.logo){
        const pad = Math.min(w,h)*0.14;
        if(paidIds.has(b.id)) s += `<rect x="${x0+pad*0.8}" y="${y0+pad*0.8}" width="${w-pad*1.6}" height="${h-pad*1.6}" rx="4" fill="#fff"/>`;
        s += `<image href="${esc(b.logo)}" xlink:href="${esc(b.logo)}" x="${x0+pad}" y="${y0+pad}" width="${w-pad*2}" height="${h-pad*2}" preserveAspectRatio="xMidYMid meet"/>`;
      } else {
        const L = vertical ? h : w, T = vertical ? w : h;
        const nm = b.labelCaps ? String(b.name).toUpperCase() : b.name;
        const {lines, fs} = fitText(nm, L*0.9, T*(b.labelBold?0.6:0.62), vertical);
        const lh = fs*1.05, rot = vertical ? (cx < 800 ? -90 : 90) : 0;
        s += `<g transform="translate(${cx} ${cy})${rot?` rotate(${rot})`:''}">`;
        lines.forEach((l,i)=>{ const y = (i-(lines.length-1)/2)*lh + fs*0.35;
          s += `<text x="0" y="${y.toFixed(1)}" text-anchor="middle" font-size="${(b.labelBold?fs*0.94:fs).toFixed(1)}" font-weight="${b.labelBold?700:500}" fill="${paidIds.has(b.id)?'#fff':'#111'}" font-family="Montserrat, Poppins, Arial, sans-serif">${esc(l)}</text>`; });
        s += `</g>`;
      }
      s += `</g>`;
      const t = TAG[b.sponsor];
      if(t && !vertical){ const tx = t[2]==='start'? x0+4 : t[2]==='end'? x1-4 : cx;
        s += `<text x="${tx}" y="${y1+14}" text-anchor="${t[2]}" font-size="11.5" font-style="italic" font-weight="700" fill="${t[1]}" font-family="Poppins, Inter, Arial, sans-serif" pointer-events="none">${t[0]}</text>`; }
    });
  });
  // click targets + highlights (free / selected / double-booked) on top of every booth
  blocks.forEach(bl=> blockCells(bl).forEach(c=>{
    const o = occ[c.n], sel = selected.has(c.n);
    let fill = 'transparent', op = 0;
    if(sel){ fill = '#ff8a3d'; op = .55; } else if(o && o.length>1){ fill = '#ff5a40'; op = .45; } else if(showFree && !o){ fill = '#ffffff'; op = .8; }
    s += `<rect class="cell" data-b="${esc(c.n)}" x="${c.x}" y="${c.y}" width="${c.w}" height="${c.h}" fill="${fill}" fill-opacity="${op}" stroke="${sel?'#e4002b':'none'}" stroke-width="${sel?2:0}"/>`;
  }));
  // brand highlight: a bold red frame around the brand's booths (one frame per block)
  const hl = new Set(highlight);
  live.filter(b=>hl.has(b.id)).forEach(b=>{
    const groups = {}; parseBooths(b.booths).forEach(n=>{ const c = GEO[hall][n]; if(c) (groups[c.block] ||= []).push(c); });
    Object.values(groups).forEach(cells=>{
      const x0=Math.min(...cells.map(c=>c.x)), y0=Math.min(...cells.map(c=>c.y)), x1=Math.max(...cells.map(c=>c.x+c.w)), y1=Math.max(...cells.map(c=>c.y+c.h));
      s += `<rect x="${x0-2.5}" y="${y0-2.5}" width="${x1-x0+5}" height="${y1-y0+5}" fill="none" stroke="#e8141c" stroke-width="4.5" pointer-events="none"/>`;
    });
  });
  return s + `</svg>`;
}

const bgCache = {};
async function bgData(h){ if(!bgCache[h]){ try{ bgCache[h] = await UI.urlToDataURL(IMG[h]); }catch(e){ bgCache[h] = IMG[h]; } } return bgCache[h]; }

let fontCSS = null;
async function embedFonts(){
  if(fontCSS!==null) return fontCSS;
  try{ const f = async (n) => await UI.urlToDataURL(ASSET('fonts/'+n));
    fontCSS = `@font-face{font-family:Montserrat;font-weight:500;src:url(${await f('montserrat-latin-500-normal.woff2')})}@font-face{font-family:Montserrat;font-weight:700;src:url(${await f('montserrat-latin-700-normal.woff2')})}@font-face{font-family:Inter;font-weight:400;src:url(${await f('inter-latin-400-normal.woff2')})}@font-face{font-family:Poppins;font-weight:700;src:url(${await f('poppins-latin-700-normal.woff2')})}@font-face{font-family:Poppins;font-weight:500;src:url(${await f('poppins-latin-500-normal.woff2')})}`;
  }catch(e){ fontCSS = ''; }
  return fontCSS;
}
async function svgToCanvas(markup, scale=2, H=1284){
  const blob = new Blob([markup], {type:'image/svg+xml'}); const url = URL.createObjectURL(blob);
  const img = new Image(); img.decoding='sync';
  await new Promise((res, rej)=>{ img.onload=res; img.onerror=rej; img.src=url; });
  const c = document.createElement('canvas'); c.width=Math.round(W*scale); c.height=Math.round(H*scale);
  const g = c.getContext('2d'); g.fillStyle='#fff'; g.fillRect(0,0,c.width,c.height); g.imageSmoothingQuality='high'; g.drawImage(img,0,0,c.width,c.height);
  URL.revokeObjectURL(url); return c;
}

// Logos saved as web addresses are turned into embedded images, so they show in downloaded files
const logoCache = {};
async function inlineLogos(brands, showLogos){
  if(!showLogos) return brands;
  return Promise.all(brands.map(async b=>{
    if(!b.logo || b.logo.startsWith('data:')) return b;
    try{ logoCache[b.logo] ||= await UI.urlToDataURL(b.logo); return {...b, logo: logoCache[b.logo]}; }catch(e){ return b; }
  }));
}
// One hall as an editable vector file (SVG: opens in Adobe Illustrator, Inkscape, browsers)
async function exportSVG(h, brands, {showLogos=false, highlight=[], paid=[]}={}){
  brands = await inlineLogos(brands, showLogos);
  const [, H] = SZ(h);
  const base = await (await fetch(IMG[h])).text();
  const inner = base.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
  const live = svg({hall:h, brands, showLogos, highlight, paid, bg:'data:,', fontCSS: await embedFonts()});
  const liveInner = live.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '').replace(/<image href="data:," [^>]*\/>/, '');
  const out = `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${W} ${H}" width="${W*3}" height="${H*3}"><g id="plan">${inner}</g><g id="booths">${liveInner.replace(/<rect class="cell"[^>]*fill="transparent"[^>]*\/>/g,'')}</g></svg>`;
  return new Blob([out], {type:'image/svg+xml'});
}

// One hall as a high-resolution JPG image
async function exportJPG(h, brands, {showLogos=false, highlight=[], paid=[]}={}){
  brands = await inlineLogos(brands, showLogos);
  const H = SZ(h)[1];
  const c = await svgToCanvas(svg({hall:h, brands, showLogos, highlight, paid, bg: await bgData(h), fontCSS: await embedFonts()}), 3, H);
  return await new Promise(res=> c.toBlob(res, 'image/jpeg', 0.93));
}

// halls: ['1'] or ['1','2','3']; withList: add exhibitor list pages
async function exportPDF(halls, brands, {showLogos=false, withList=true, highlight=[], paid=[]}={}){
  brands = await inlineLogos(brands, showLogos);
  const { jsPDF } = window.jspdf; const pdf = new jsPDF({orientation:'landscape', unit:'mm', format:'a4'});
  const pw=297, ph=210; let first = true;
  for(const h of halls){
    if(!first) pdf.addPage(); first=false;
    const H = SZ(h)[1];
    const c = await svgToCanvas(svg({hall:h, brands, showLogos, highlight, paid, bg: await bgData(h), fontCSS: await embedFonts()}), 2.5, H);
    const k = Math.min(pw/W, ph/H), iw=W*k, ih=H*k;
    pdf.addImage(c.toDataURL('image/jpeg', .9), 'JPEG', (pw-iw)/2, (ph-ih)/2, iw, ih);
  }
  if(withList){
    const S = Store.settings();
    const rows = brands.filter(b=>halls.includes(b.hall) && b.status!=='Cancelled').sort((a,b)=>a.hall.localeCompare(b.hall)||a.name.localeCompare(b.name));
    let y = 0; const head = () => { pdf.addPage(); pdf.setFillColor(31,107,52); pdf.rect(0,0,pw,16,'F'); pdf.setTextColor(255); pdf.setFontSize(13); pdf.text(`${S.eventName} — Exhibitor list (${halls.map(h=>'Hall '+h).join(', ')})`, 12, 10.5); pdf.setTextColor(30); pdf.setFontSize(9); y = 24;
      pdf.setFont(undefined,'bold'); ['Brand','Hall','Booth no.','Booths','SQM','Sponsor','Status'].forEach((t,i)=>pdf.text(t, [12,110,128,200,222,240,268][i], y)); pdf.setFont(undefined,'normal'); y+=2; pdf.setDrawColor(200); pdf.line(12,y,285,y); y+=5; };
    head();
    rows.forEach((b,i)=>{ if(y>200){ head(); }
      const n = parseBooths(b.booths).length, sqm = b.sqm || n*S.boothSqm;
      if(i%2===0){ pdf.setFillColor(244,247,240); pdf.rect(11,y-3.8,275,5.6,'F'); }
      [b.name.slice(0,52), 'Hall '+b.hall, String(b.booths).slice(0,40), String(n), String(sqm), b.sponsor==='None'?'—':b.sponsor, b.status].forEach((t,j)=>pdf.text(t, [12,110,128,200,222,240,268][j], y));
      y+=5.6; });
  }
  return pdf.output('blob');
}

window.HallMap = {HALLS, GEO, TO_ORIG, applyBoothNums, original: h => JSON.parse(JSON.stringify(ORIG[h]||[])), IMG, SZ, TIER, tierOf, boothsOnPlan, totalPlanBooths, occupancy, boothCheck, svg, exportPDF, exportJPG, exportSVG, bgData, svgToCanvas};
})();

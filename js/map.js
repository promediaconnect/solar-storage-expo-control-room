// Hall plans: booth geometry, live SVG map, PDF export.
(function(){
const {esc, parseBooths} = UI;
const HALLS = ['1','2','3'];
const IMG = {1:ASSET('assets/hall1.jpg'), 2:ASSET('assets/hall2.jpg'), 3:ASSET('assets/hall3.jpg')};
const SZ = h => (window.HALL_SIZE&&window.HALL_SIZE[h]) || [1600,1284];
const W = 1600;

// booth -> {x,y,w,h,block,kind}
const GEO = {};
for(const h of HALLS){
  GEO[h] = {};
  (window.HALL_BLOCKS[h]||[]).forEach(([x,y,w,hh,grid,kind], bi)=>{
    grid.forEach((row, ri)=>{ const cw = w/row.length, ch = hh/grid.length;
      row.forEach((n, ci)=>{ GEO[h][String(n).toUpperCase()] = {x:x+ci*cw, y:y+ri*ch, w:cw, h:ch, block:bi, kind}; }); });
  });
}
const boothsOnPlan = h => Object.keys(GEO[h]||{});
const totalPlanBooths = () => HALLS.reduce((s,h)=>s+boothsOnPlan(h).length, 0);

const TIER = {
  Title:   {fill:'#16181a', ink:'#f4d012', stroke:'#f4d012'},
  Platinum:{fill:'#d5dae1', ink:'#2b3138', stroke:'#8b95a1'},
  Diamond: {fill:'#bfe7f8', ink:'#064e6e', stroke:'#4fb3df'},
  Gold:    {fill:'#ffe189', ink:'#5a4100', stroke:'#d9a400'},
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
  const words = String(name).split(/\s+/);
  let lines = [name];
  if(!oneLine && words.length>1 && ((name.length>10 && w/h < 3.2) || w/h < 1.4)){ // try 2 lines
    let best = null; for(let i=1;i<words.length;i++){ const a=words.slice(0,i).join(' '), b=words.slice(i).join(' '); const m=Math.max(a.length,b.length); if(!best||m<best.m) best={m,l:[a,b]}; }
    lines = best.l;
  }
  const longest = Math.max(...lines.map(l=>l.length));
  let fs = Math.min(h*0.95/lines.length, w/(longest*0.62), 62);
  return {lines, fs: Math.max(fs, 6)};
}

// Build SVG markup in the plan's own style.
// opts: {hall, brands, selected:Set, showFree, showLogos, bg, fontCSS}
const CELL = {g:'#c4dea4', y:'#f7e76e'};
const TAG = {Title:['TITLE','#e53935','middle'], Platinum:['PLATINUM','#2e9b3a','end'], Diamond:['DIAMOND','#2e9b3a','start'], Gold:['GOLD','#c08a00','start']};
function svg(opts){
  const {hall, brands, selected=new Set(), showFree=false, showLogos=false, bg, fontCSS=''} = opts;
  const [w0, H] = SZ(hall), geo = GEO[hall], occ = occupancy(brands, hall);
  let s = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">`;
  if(fontCSS) s += `<style>${fontCSS}</style>`;
  s += `<image href="${esc(bg||IMG[hall])}" xlink:href="${esc(bg||IMG[hall])}" x="0" y="0" width="${W}" height="${H}"/>`;
  (window.HALL_MASKS?.[hall]||[]).forEach(([x,y,w,h])=>{ s += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#fff"/>`; });
  // blocks: cells + numbers (top row numbers at top, bottom row at bottom)
  (window.HALL_BLOCKS[hall]||[]).forEach(([bx,by,bw,bh,grid,kind])=>{
    s += `<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" fill="${CELL[kind]}" stroke="#3b3b3b" stroke-width="1.6"/>`;
    const rows = grid.length;
    grid.forEach((row, ri)=>{ const cw = bw/row.length, ch = bh/rows;
      row.forEach((n, ci)=>{
        const x = bx+ci*cw, y = by+ri*ch, key = String(n).toUpperCase(), owners = occ[key], sel = selected.has(key);
        let fill = 'none';
        if(sel) fill = '#ffb27a'; else if(owners && owners.length>1) fill = '#ff9b8a'; else if(showFree && !owners) fill = '#ffffff';
        s += `<g class="cell" data-b="${esc(key)}"><rect x="${x}" y="${y}" width="${cw}" height="${ch}" fill="${fill}" fill-opacity="${fill==='none'?0:.85}" stroke="#3b3b3b" stroke-width="0.9"${sel?' stroke-dasharray="4 2"':''}/>`;
        const fs = Math.max(8, Math.min(14.5, cw/2.6, ch/2.6));
        let ty, anchor='middle', tx = x+cw/2;
        if(rows===1) ty = y+fs+1;
        else if(ri===0) ty = y+fs+1;
        else if(ri===rows-1) ty = y+ch-4;
        else ty = y+ch/2+fs/2.8;
        if(kind==='y' && row.length===2 && rows>2){ anchor = ci===0?'start':'end'; tx = ci===0 ? x+4 : x+cw-4; }
        s += `<text x="${tx}" y="${ty}" text-anchor="${anchor}" font-size="${fs.toFixed(1)}" fill="#1d1d1d" font-family="Poppins, Inter, Arial, sans-serif">${esc(String(n).padStart(kind==='y'&&/^\d$/.test(String(n))?2:1,'0'))}</text></g>`;
      });
    });
  });
  // brand names, drawn across their booths like the printed plan
  brands.filter(b=>b.hall===hall && b.status!=='Cancelled').forEach(b=>{
    const groups = {};
    parseBooths(b.booths).forEach(n=>{ const c = geo[n]; if(c) (groups[c.block] ||= []).push(c); });
    Object.values(groups).forEach(cells=>{
      const x0=Math.min(...cells.map(c=>c.x)), y0=Math.min(...cells.map(c=>c.y)), x1=Math.max(...cells.map(c=>c.x+c.w)), y1=Math.max(...cells.map(c=>c.y+c.h));
      const w=x1-x0, h=y1-y0, cx=x0+w/2, cy=y0+h/2;
      const vertical = h > w*1.35 && w < 130;
      s += `<g class="lbl" pointer-events="none">`;
      if(showLogos && b.logo){
        const pad = Math.min(w,h)*0.12;
        s += `<rect x="${x0+pad/2}" y="${y0+pad/2}" width="${w-pad}" height="${h-pad}" rx="4" fill="#fff" opacity=".92"/><image href="${esc(b.logo)}" xlink:href="${esc(b.logo)}" x="${x0+pad}" y="${y0+pad}" width="${w-pad*2}" height="${h-pad*2}" preserveAspectRatio="xMidYMid meet"/>`;
      } else {
        const L = vertical ? h : w, T = vertical ? w : h;
        const {lines, fs} = fitText(b.name, L*0.96, T*0.78, vertical);
        const lh = fs*1.02, rot = vertical ? (cx < 800 ? -90 : 90) : 0;
        s += `<g transform="translate(${cx} ${cy})${rot?` rotate(${rot})`:''}">`;
        lines.forEach((l,i)=>{ const y = (i-(lines.length-1)/2)*lh + fs*0.36;
          s += `<text x="0" y="${y.toFixed(1)}" text-anchor="middle" font-size="${fs.toFixed(1)}" font-weight="500" fill="#111" font-family="Poppins, Inter, Arial, sans-serif">${esc(l)}</text>`; });
        s += `</g>`;
      }
      s += `</g>`;
      const t = TAG[b.sponsor];
      if(t && !vertical){ const tx = t[2]==='start'? x0+4 : t[2]==='end'? x1-4 : cx;
        s += `<text x="${tx}" y="${y1+13}" text-anchor="${t[2]}" font-size="11.5" font-style="italic" font-weight="700" fill="${t[1]}" font-family="Poppins, Inter, Arial, sans-serif" pointer-events="none">${t[0]}</text>`; }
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
    fontCSS = `@font-face{font-family:Poppins;font-weight:400;src:url(${await f('poppins-latin-400-normal.woff2')})}@font-face{font-family:Poppins;font-weight:500;src:url(${await f('poppins-latin-500-normal.woff2')})}`;
  }catch(e){ fontCSS = ''; }
  return fontCSS;
}
async function svgToCanvas(markup, scale=2, H=1284){
  const blob = new Blob([markup], {type:'image/svg+xml'}); const url = URL.createObjectURL(blob);
  const img = new Image(); img.decoding='sync';
  await new Promise((res, rej)=>{ img.onload=res; img.onerror=rej; img.src=url; });
  const c = document.createElement('canvas'); c.width=W*scale; c.height=H*scale;
  const g = c.getContext('2d'); g.fillStyle='#fff'; g.fillRect(0,0,c.width,c.height); g.drawImage(img,0,0,c.width,c.height);
  URL.revokeObjectURL(url); return c;
}

// halls: ['1'] or ['1','2','3']; withList: add exhibitor list pages
async function exportPDF(halls, brands, {showLogos=false, withList=true}={}){
  const { jsPDF } = window.jspdf; const pdf = new jsPDF({orientation:'landscape', unit:'mm', format:'a4'});
  const pw=297, ph=210; let first = true;
  for(const h of halls){
    if(!first) pdf.addPage(); first=false;
    const H = SZ(h)[1];
    const c = await svgToCanvas(svg({hall:h, brands, showLogos, bg: await bgData(h), fontCSS: await embedFonts()}), 2, H);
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

window.HallMap = {HALLS, GEO, IMG, SZ, TIER, tierOf, boothsOnPlan, totalPlanBooths, occupancy, boothCheck, svg, exportPDF, bgData, svgToCanvas};
})();

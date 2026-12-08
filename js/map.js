// Hall plans: booth geometry, live SVG map, PDF export.
(function(){
const {esc, parseBooths} = UI;
const HALLS = ['1','2','3'];
const IMG = {1:ASSET('assets/hall1.jpg'), 2:ASSET('assets/hall2.jpg'), 3:ASSET('assets/hall3.jpg')};
const W = 1600, H = 1284;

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

function fitText(name, w, h){
  const words = String(name).split(/\s+/);
  let lines = [name];
  if(words.length>1 && ((name.length>10 && w/h < 3.2) || w/h < 1.4)){ // try 2 lines
    let best = null; for(let i=1;i<words.length;i++){ const a=words.slice(0,i).join(' '), b=words.slice(i).join(' '); const m=Math.max(a.length,b.length); if(!best||m<best.m) best={m,l:[a,b]}; }
    lines = best.l;
  }
  const longest = Math.max(...lines.map(l=>l.length));
  let fs = Math.min(h*0.8/lines.length, (w*0.92)/(longest*0.6), 40);
  return {lines, fs: Math.max(fs, 6)};
}

// Build SVG markup. opts: {hall, brands, selected:Set, showNums, bg (url/dataURL), interactive}
function svg(opts){
  const {hall, brands, selected=new Set(), showNums=true, bg} = opts;
  const geo = GEO[hall], occ = occupancy(brands, hall);
  let s = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="Poppins, Inter, Arial, sans-serif">`;
  s += `<image href="${esc(bg||IMG[hall])}" xlink:href="${esc(bg||IMG[hall])}" x="0" y="0" width="${W}" height="${H}"/>`;
  // cells
  for(const [n,c] of Object.entries(geo)){
    const owners = occ[n]; const sel = selected.has(n);
    let fill, stroke='#55624f', sw=0.8;
    if(owners){ const t = TIER[tierOf(owners[0])]; fill = owners.length>1 ? '#ff9b8a' : t.fill; stroke = owners.length>1?'#c8371e':t.stroke; }
    else fill = c.kind==='y' ? '#fff6bf' : '#eaf5df';
    if(sel){ fill='#ffcf9e'; stroke='#e4002b'; sw=2; }
    s += `<g class="cell" data-b="${esc(n)}"><rect x="${c.x+.5}" y="${c.y+.5}" width="${c.w-1}" height="${c.h-1}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
    if(!owners || showNums){ const fs = Math.min(11, c.w/3.2); s += `<text x="${c.x+3}" y="${c.y+fs+2}" font-size="${fs}" fill="${owners?'#0007':'#55624f'}" font-family="Inter, Arial">${esc(n)}</text>`; }
    s += `</g>`;
  }
  // brand labels: one per brand per block
  const done = new Set();
  brands.filter(b=>b.hall===hall && b.status!=='Cancelled').forEach(b=>{
    const groups = {};
    parseBooths(b.booths).forEach(n=>{ const c = geo[n]; if(c) (groups[c.block] ||= []).push(c); });
    Object.values(groups).forEach(cells=>{
      const x0=Math.min(...cells.map(c=>c.x)), y0=Math.min(...cells.map(c=>c.y)), x1=Math.max(...cells.map(c=>c.x+c.w)), y1=Math.max(...cells.map(c=>c.y+c.h));
      const w=x1-x0, h=y1-y0, t = TIER[tierOf(b)], key=b.id+':'+x0+':'+y0; if(done.has(key)) return; done.add(key);
      s += `<g class="lbl" data-brand="${esc(b.id)}" pointer-events="none">`;
      // continuous fill to hide the inner grid of one brand
      s += `<rect x="${x0+2}" y="${y0+2}" width="${w-4}" height="${h-4}" fill="${t.fill}" opacity="${showNums?0:1}" rx="2"/>`;
      let ty = y0, th = h;
      if(b.logo && h>30 && w>30){
        const lh = h*(w/h>2.2?0.62:0.5), pad=4;
        s += `<image href="${esc(b.logo)}" xlink:href="${esc(b.logo)}" x="${x0+pad}" y="${y0+pad}" width="${w-pad*2}" height="${lh-pad}" preserveAspectRatio="xMidYMid meet"/>`;
        ty = y0+lh; th = h-lh;
      }
      const {lines, fs} = fitText(b.name, w, th*(b.logo?0.9:0.82));
      const lh2 = fs*1.08, start = ty + th/2 - (lines.length-1)*lh2/2 + fs*0.35;
      lines.forEach((l,i)=>{ s += `<text x="${x0+w/2}" y="${start+i*lh2}" text-anchor="middle" font-size="${fs.toFixed(1)}" font-weight="700" fill="${t.ink}" stroke="${t.fill}" stroke-width="${Math.max(2,fs/7).toFixed(1)}" paint-order="stroke" stroke-linejoin="round">${esc(l)}</text>`; });
      if(b.sponsor && b.sponsor!=='None' && h>40){ s += `<text x="${x1-4}" y="${y1-4}" text-anchor="end" font-size="${Math.min(11,h/7).toFixed(1)}" font-weight="700" fill="${t.ink}" opacity=".85">${esc(b.sponsor.toUpperCase())}</text>`; }
      s += `</g>`;
    });
  });
  return s + `</svg>`;
}

const bgCache = {};
async function bgData(h){ if(!bgCache[h]){ try{ bgCache[h] = await UI.urlToDataURL(IMG[h]); }catch(e){ bgCache[h] = IMG[h]; } } return bgCache[h]; }

async function svgToCanvas(markup, scale=2){
  const blob = new Blob([markup], {type:'image/svg+xml'}); const url = URL.createObjectURL(blob);
  const img = new Image(); img.decoding='sync';
  await new Promise((res, rej)=>{ img.onload=res; img.onerror=rej; img.src=url; });
  const c = document.createElement('canvas'); c.width=W*scale; c.height=H*scale;
  const g = c.getContext('2d'); g.fillStyle='#fff'; g.fillRect(0,0,c.width,c.height); g.drawImage(img,0,0,c.width,c.height);
  URL.revokeObjectURL(url); return c;
}

// halls: ['1'] or ['1','2','3']; withList: add exhibitor list pages
async function exportPDF(halls, brands, {showNums=false, withList=true}={}){
  const { jsPDF } = window.jspdf; const pdf = new jsPDF({orientation:'landscape', unit:'mm', format:'a4'});
  const pw=297, ph=210; let first = true;
  for(const h of halls){
    if(!first) pdf.addPage(); first=false;
    const c = await svgToCanvas(svg({hall:h, brands, showNums, bg: await bgData(h)}), 2);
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

window.HallMap = {HALLS, GEO, IMG, TIER, tierOf, boothsOnPlan, totalPlanBooths, occupancy, boothCheck, svg, exportPDF, bgData, svgToCanvas};
})();

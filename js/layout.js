// Floor plan layout editor: move, resize, split, merge and renumber booth blocks in a pop-up.
// The edited layout is saved in settings.hallLayout[hall]; brands keep their booth numbers.
(function(){
const {esc, toast, confirmBox, parseBooths} = UI;
const A = () => window.AppCtx;
const W = 1600;
const KIND = {g:{fill:'#c5dfa6', label:'Green · under mezzanine'}, y:{fill:'#f8e76f', label:'Yellow · 3×3 meter'}};
const clone = o => JSON.parse(JSON.stringify(o));
const r1 = v => Math.round(v*10)/10;

function gridToText(grid){ return grid.map(r=>r.join(', ')).join('\n'); }
function textToGrid(t){ return String(t).split(/\n+/).map(l=> l.split(/[,\s]+/).map(x=>x.trim().toUpperCase()).filter(Boolean)).filter(r=>r.length); }
const cellsOf = bl => { const [x,y,w,h,grid] = bl, out=[]; grid.forEach((row,ri)=>{ const cw=w/row.length, ch=h/grid.length; row.forEach((n,ci)=> out.push({n:String(n).toUpperCase(), x:x+ci*cw, y:y+ri*ch, w:cw, h:ch, ri, rows:grid.length})); }); return out; };

function openLayoutEditor(h){
  const S = A().S();
  let blocks = clone(window.HALL_BLOCKS[h] || []);
  let sel = -1, picked = new Set(), hist = [], dirty = false;
  const H = HallMap.SZ(h)[1];
  const occ = HallMap.occupancy(A().brands(), h);
  const snap = () => { hist.push(clone(blocks)); if(hist.length>60) hist.shift(); dirty = true; };

  const ov = document.createElement('div'); ov.className = 'led';
  ov.innerHTML = `<div class="led-top"><b>Hall ${h} · layout editor</b>
      <span class="muted small">Drag a block to move it · drag the blue corner to resize · arrow keys nudge (Shift = 10)</span><span class="spacer"></span>
      <button class="btn sm" id="lundo">Undo</button><button class="btn sm" id="ladd">+ Add block</button>
      <button class="btn sm" id="lreset">Reset hall to original</button><button class="btn sm" id="lcancel">Cancel</button><button class="btn pri sm" id="lsave">Save layout</button></div>
    <div class="led-main"><div class="led-canvas" id="lcv"></div><div class="led-side" id="lside"></div></div>`;
  document.body.appendChild(ov);
  const $ = q => ov.querySelector(q);

  function dupes(){ const seen = {}, d = new Set(); blocks.forEach(b=> b[4].flat().forEach(n=>{ n=String(n).toUpperCase(); if(seen[n]) d.add(n); seen[n]=1; })); return d; }

  function draw(){
    const d = dupes();
    let s = `<svg id="lsvg" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;display:block;user-select:none;touch-action:none">`;
    s += `<image href="${esc(HallMap.IMG[h])}" x="0" y="0" width="${W}" height="${H}" opacity=".55"/>`;
    blocks.forEach((bl, bi)=>{ const [x,y,w,hh,,kind] = bl;
      s += `<g data-blk="${bi}" style="cursor:move"><rect x="${x}" y="${y}" width="${w}" height="${hh}" fill="${KIND[kind]?.fill||'#ddd'}" stroke="${bi===sel?'#1a73e8':'#2f2f2f'}" stroke-width="${bi===sel?3:1.2}"/>`;
      cellsOf(bl).forEach(c=>{ const on = bi===sel && picked.has(c.n), dup = d.has(c.n), o = occ[c.n];
        s += `<rect data-cell="${esc(c.n)}" data-cb="${bi}" x="${c.x}" y="${c.y}" width="${c.w}" height="${c.h}" fill="${on?'#ff8a3d':dup?'#ff5a40':'transparent'}" fill-opacity="${on||dup?.6:0}" stroke="#2f2f2f" stroke-width=".7"><title>${esc(c.n)}${o?' · '+esc(o.map(b=>b.name).join(', ')):''}</title></rect>`;
        const fs = Math.max(8, Math.min(13, c.w/2.6, c.h/2.6));
        s += `<text x="${c.x+c.w/2}" y="${c.y+c.h/2+fs/3}" text-anchor="middle" font-size="${fs}" font-family="Inter, Arial" fill="#1d1d1d" pointer-events="none">${esc(c.n)}</text>`;
        if(o) s += `<circle cx="${c.x+c.w-4}" cy="${c.y+4}" r="2.6" fill="#1f6b34" pointer-events="none"/>`;
      });
      if(bi===sel) s += `<rect data-rs="${bi}" x="${x+w-7}" y="${y+hh-7}" width="14" height="14" fill="#1a73e8" stroke="#fff" stroke-width="2" style="cursor:nwse-resize"/>`;
      s += `</g>`;
    });
    $('#lcv').innerHTML = s + `</svg>`;
    side(d);
  }

  function side(d){
    const el = $('#lside');
    const warn = d.size ? `<div class="led-warn">Booth number used twice: <b>${esc([...d].join(', '))}</b> (shown in red). Fix before saving.</div>` : '';
    if(sel<0){ el.innerHTML = `${warn}<h3>No block selected</h3><p class="small muted">Click a block on the plan to edit it.</p>
      <p class="small muted"><b>To move booths from one block to another:</b><br>1. Click the block, then click the booths you want to take (they turn orange).<br>2. Press <b>Split off selected</b> — they become their own block.<br>3. Drag the new block next to the other block, then use <b>Merge with…</b> to join them.<br><br>Or simply edit the booth numbers in the box: one line per row, numbers separated by commas.</p>
      <p class="small muted">A green dot means the booth is booked. Brands keep their booth numbers, so a moved booth keeps its brand.</p>`; return; }
    const bl = blocks[sel], [x,y,w,hh,grid,kind] = bl;
    const others = blocks.map((b,i)=>({i, label:b[4].flat().slice(0,3).join(', ')+(b[4].flat().length>3?'…':'')})).filter(o=>o.i!==sel);
    el.innerHTML = `${warn}<h3>Block ${sel+1} <span class="muted small">(${grid.flat().length} booths)</span></h3>
      <div class="grid4 led-xy">${['X','Y','Width','Height'].map((l,i)=>`<label class="f">${l}<input type="number" step="1" data-geo="${i}" value="${r1(bl[i])}"></label>`).join('')}</div>
      <label class="f">Type<select id="lkind">${Object.entries(KIND).map(([k,v])=>`<option value="${k}" ${k===kind?'selected':''}>${v.label}</option>`).join('')}</select></label>
      <label class="f">Booth numbers <span class="muted small">(one line per row, commas between)</span><textarea id="lgrid" rows="${Math.min(8, grid.length+1)}" style="font-family:ui-monospace,monospace">${esc(gridToText(grid))}</textarea></label>
      <div class="row" style="flex-wrap:wrap;gap:6px">
        <button class="btn sm" id="lsplit" ${picked.size&&picked.size<grid.flat().length?'':'disabled'}>Split off selected (${picked.size})</button>
        <select id="lmerge" style="width:auto"><option value="">Merge with…</option>${others.map(o=>`<option value="${o.i}">Block ${o.i+1}: ${esc(o.label)}</option>`).join('')}</select>
      </div>
      <div class="row" style="flex-wrap:wrap;gap:6px">
        <button class="btn sm" id="lrot">Swap rows ↔ columns</button><button class="btn sm" id="ldup">Duplicate</button><button class="btn sm danger" id="ldel">Delete block</button>
      </div>
      <p class="small muted" style="margin:0">Click booths on the plan to select them for splitting.</p>`;
    el.querySelectorAll('[data-geo]').forEach(i=> i.onchange = ()=>{ snap(); bl[+i.dataset.geo] = Math.max(+i.dataset.geo>1?10:0, +i.value||0); draw(); });
    $('#lkind').onchange = e=>{ snap(); bl[5] = e.target.value; draw(); };
    $('#lgrid').onchange = e=>{ const g = textToGrid(e.target.value); if(!g.length){ toast('A block needs at least one booth'); draw(); return; } snap(); bl[4] = g; picked.clear(); draw(); };
    $('#lsplit').onclick = split;
    $('#lmerge').onchange = e=>{ if(e.target.value!=='') merge(+e.target.value); };
    $('#lrot').onclick = ()=>{ snap(); const g = bl[4], cols = Math.max(...g.map(r=>r.length)); bl[4] = Array.from({length:cols}, (_,c)=> g.map(r=>r[c]).filter(v=>v!==undefined)); [bl[2], bl[3]] = [bl[3], bl[2]]; draw(); };
    $('#ldup').onclick = ()=>{ snap(); const c = clone(bl); c[0] += 20; c[1] += 20; c[4] = c[4].map(r=>r.map(n=>n+'B')); blocks.push(c); sel = blocks.length-1; picked.clear(); draw(); toast('Copy added — rename its booth numbers'); };
    $('#ldel').onclick = async ()=>{ const bk = grid.flat().filter(n=>occ[String(n).toUpperCase()]);
      if(bk.length && !(await confirmBox(`Booths ${bk.join(', ')} are booked. Delete this block anyway? Those brands will show as “off plan”.`))) return;
      snap(); blocks.splice(sel,1); sel=-1; picked.clear(); draw(); };
  }

  // take the picked booths out of the selected block into a new block placed beside it
  function split(){
    const bl = blocks[sel], [x,y,w,hh,grid,kind] = bl;
    const take = grid.map(r=> r.filter(n=>picked.has(String(n).toUpperCase()))).filter(r=>r.length);
    const keep = grid.map(r=> r.filter(n=>!picked.has(String(n).toUpperCase()))).filter(r=>r.length);
    if(!take.length || !keep.length) return;
    snap();
    const cols = Math.max(...grid.map(r=>r.length)), cw = w/cols, rh = hh/grid.length;
    const tc = Math.max(...take.map(r=>r.length)), kc = Math.max(...keep.map(r=>r.length));
    const sameRows = take.length===grid.length && keep.length===grid.length;
    let nb;
    if(sameRows){ bl[2] = kc*cw; bl[4] = keep; nb = [x+kc*cw+24, y, tc*cw, hh, take, kind]; }
    else { bl[3] = keep.length*rh; bl[4] = keep; nb = [x, y+keep.length*rh+24, tc*cw, take.length*rh, take, kind]; }
    blocks.push(nb); sel = blocks.length-1; picked.clear(); draw(); toast('Booths split into a new block — drag it where it belongs');
  }
  // join the selected block with another: side by side when they share rows, otherwise stacked
  function merge(oi){
    const a = blocks[sel], b = blocks[oi]; snap();
    const [L, R] = a[0] <= b[0] ? [a, b] : [b, a], [T, B] = a[1] <= b[1] ? [a, b] : [b, a];
    const sideBySide = L[4].length===R[4].length && Math.abs(L[1]-R[1]) < Math.max(L[3],R[3])*0.6;
    let nb;
    if(sideBySide){ nb = [L[0], Math.min(L[1],R[1]), L[2]+R[2], Math.max(L[3],R[3]), L[4].map((r,i)=>[...r, ...R[4][i]]), L[5]]; }
    else { const cw = Math.max(T[2], B[2]); nb = [Math.min(T[0],B[0]), T[1], cw, T[3]+B[3], [...T[4], ...B[4]], T[5]]; }
    blocks = blocks.filter((_,i)=>i!==sel && i!==oi); blocks.push(nb); sel = blocks.length-1; picked.clear(); draw(); toast('Blocks merged');
  }

  // pointer: click to select / pick booths, drag to move, corner to resize
  let drag = null;
  const pt = e => { const svg = $('#lsvg'), p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; return p.matrixTransform(svg.getScreenCTM().inverse()); };
  $('#lcv').addEventListener('pointerdown', e=>{
    const rs = e.target.closest('[data-rs]'), g = e.target.closest('[data-blk]');
    if(!g){ sel = -1; picked.clear(); draw(); return; }
    const bi = +(rs ? rs.dataset.rs : g.dataset.blk), p = pt(e), bl = blocks[bi];
    const wasSel = bi===sel, cell = e.target.dataset?.cell;
    if(!wasSel){ sel = bi; picked.clear(); draw(); }
    drag = {bi, mode: rs?'size':'move', x0:p.x, y0:p.y, start: clone(bl), moved:false, cell: wasSel ? cell : null};
    $('#lcv').setPointerCapture(e.pointerId); e.preventDefault();
  });
  $('#lcv').addEventListener('pointermove', e=>{
    if(!drag) return; const p = pt(e), dx = p.x-drag.x0, dy = p.y-drag.y0;
    if(!drag.moved && Math.hypot(dx,dy) < 3) return;
    if(!drag.moved){ snap(); drag.moved = true; }
    const bl = blocks[drag.bi], s0 = drag.start;
    if(drag.mode==='move'){ bl[0] = Math.round(s0[0]+dx); bl[1] = Math.round(s0[1]+dy); }
    else { bl[2] = Math.max(12, Math.round(s0[2]+dx)); bl[3] = Math.max(12, Math.round(s0[3]+dy)); }
    draw();
  });
  $('#lcv').addEventListener('pointerup', ()=>{
    if(drag && !drag.moved && drag.cell){ picked.has(drag.cell) ? picked.delete(drag.cell) : picked.add(drag.cell); draw(); }
    drag = null;
  });
  const onKey = e=>{
    if(e.target.matches('input,textarea,select')) return;
    if((e.ctrlKey||e.metaKey) && e.key==='z'){ undo(); e.preventDefault(); return; }
    if(e.key==='Escape'){ cancel(); return; }
    if(sel<0) return; const st = e.shiftKey?10:1, mv = {ArrowLeft:[-st,0], ArrowRight:[st,0], ArrowUp:[0,-st], ArrowDown:[0,st]}[e.key];
    if(mv){ snap(); blocks[sel][0] += mv[0]; blocks[sel][1] += mv[1]; draw(); e.preventDefault(); }
    if(e.key==='Delete' && document.activeElement===document.body) $('#ldel')?.click();
  };
  document.addEventListener('keydown', onKey);
  const close = ()=>{ document.removeEventListener('keydown', onKey); ov.remove(); };
  const undo = ()=>{ if(hist.length){ blocks = hist.pop(); sel = Math.min(sel, blocks.length-1); picked.clear(); draw(); } };
  const cancel = async ()=>{ if(!dirty || await confirmBox('Close without saving your layout changes?')) close(); };

  $('#lundo').onclick = undo;
  $('#lcancel').onclick = cancel;
  $('#ladd').onclick = ()=>{ snap(); const used = new Set(blocks.flatMap(b=>b[4].flat().map(n=>String(n).toUpperCase()))); let n = 1; while(used.has(String(n))) n++;
    blocks.push([700, Math.round(H/2), 92, 46, [[String(n), String(n+1)]], 'g']); sel = blocks.length-1; picked.clear(); draw(); toast('New block added in the middle — drag it into place'); };
  $('#lreset').onclick = async ()=>{ if(await confirmBox(`Reset Hall ${h} to the original layout and booth numbers?`)){ snap(); blocks = HallMap.original(h); sel=-1; picked.clear(); draw(); toast('Original layout loaded — press Save layout to keep it'); } };
  $('#lsave').onclick = async ()=>{
    const d = dupes(); if(d.size){ toast('Fix the duplicate booth numbers first: '+[...d].join(', ')); return; }
    const all = new Set(blocks.flatMap(b=>b[4].flat().map(n=>String(n).toUpperCase())));
    const lost = A().brands().filter(b=>b.hall===h && parseBooths(b.booths).some(n=>!all.has(n)));
    if(lost.length && !(await confirmBox(`These brands have booths that are no longer on the plan: ${lost.map(b=>b.name).join(', ')}. Save anyway?`))) return;
    const orig = JSON.stringify(HallMap.original(h)), cur = blocks.map(b=>[r1(b[0]),r1(b[1]),r1(b[2]),r1(b[3]),b[4].map(r=>r.map(String)),b[5]]);
    const lay = clone(A().S().hallLayout || {}), nums = clone(A().S().boothNums || {});
    if(JSON.stringify(cur.map(b=>[...b.slice(0,4), b[4].map(r=>r.map(n=>n.toUpperCase())), b[5]])) === JSON.stringify(JSON.parse(orig).map(b=>[...b.slice(0,4).map(r1), b[4].map(r=>r.map(n=>String(n).toUpperCase())), b[5]]))) delete lay[h]; else lay[h] = cur;
    delete nums[h];   // the booth numbers now live in the layout itself
    await Store.saveSettings({hallLayout: lay, boothNums: nums});
    close(); toast(`Hall ${h} layout saved`); A().render();
  };
  draw();
}
window.openLayoutEditor = openLayoutEditor;
})();

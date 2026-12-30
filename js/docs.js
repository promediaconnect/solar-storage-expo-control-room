// Document templates (Invoice, Booking Form, Confirmation Letter, Contract) -> A4 HTML -> PDF
(function(){
const {esc, num, fmtLong, fmtDMY, parseBooths} = UI;
// Signature & stamp are private: uploaded in Settings (stored in your database), never kept in the code.
const BLANK = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
const A = { logo:ASSET('assets/logo.png'), sign:BLANK, stamp:BLANK };
const img = (S,k) => S[k==='sign'?'signature':k] || A[k];
const n0 = v => Math.round(num(v)).toLocaleString('en-US');
const lines = t => String(t||'').split('\n').map(s=>s.trim()).filter(Boolean);

const TYPES = {
  invoice:{label:'Invoice'}, booking:{label:'Booking Form'}, confirmation:{label:'Confirmation Letter'}, contract:{label:'Contract'}
};

// Confirmation letter formats
const CONTRACT_LAYOUTS = {sponsor:'Sponsorship / participation letter (package & terms)', agreement:'Formal agreement (two signatures)'};
const LETTER_TERMS = 'Payment Terms: 50 % advance, and 50% 2 months before the exhibitions\nTax: The mentioned price is exclusive of all applicable govt taxes.\nArt work: Company to provide art work for all branding for printing\nI do hope you will contact me for further considerations.';
// What each sponsorship includes, printed in the contract (sponsor letter). Editable per tier in Settings.
// {stalls} {sqm} {hall} {booths} {tier} are filled in from the exhibitor.
const STALL_LINE = 'Allocation of Pavilion at most prime location comprising of {stalls} stalls ({sqm} SQM) in exhibition hall#{hall} bare single space Stall numbers are {booths} mentioned in floor plan';
const GENERIC_INCLUDES = [STALL_LINE, 'Placement of logo on all event collaterals as a {tier} sponsor.', '30 second ad running in loop on SMD screen at Reception area.',
  'Placement of banner at right side of corridor entrance to hall 2 (10X10 ft)', 'Placement of 6 banners at railing mezzanine hall 2, 6 on hall 1 and 6 on hall 3',
  'Placement of banner at entrance of Hall 1 corridor coming from hall 2', 'Placement of 10 banners at fence wall inside expo center (10x5)',
  'Guest speaker at event conference (optional)', '8 complimentary invitations at event concert and gala dinner', 'Guest of honor shield from chief guest',
  'Complimentary special ad on our event website', 'Mascot can walk with company gift items in all 3 halls.'].join('\n');
const TIER_INCLUDES = {
  Title: [STALL_LINE, 'KIOSK placement to display your products in reception area of size 12 x 8.', 'Placement of logo on all event collaterals as a Title sponsor.',
    '30 second ad running in loop on SMD screen at Reception area.', 'Placement of banner at right side of corridor entrance to hall 2 (10X10 ft)',
    'Placement of total 9 banners at railing mezzanine in  hall 1, 2 and 3.', 'Placement of banner at entrance of Hall 1 corridor coming from hall 2',
    'Placement of 10 banners at fence wall inside expo center (10x5).', 'Guest speaker at event conference (optional)', 'Guest of honor shield from chief guest.',
    'Complimentary social post in our official social pages.', 'Logo Placement on official website as title.'].join('\n'),
  Platinum: [STALL_LINE, 'Placement of logo on all event collaterals as a Platinum sponsor.', '30 second ad running in loop on SMD screen at Reception area.',
    'Placement of banner at right side of corridor entrance to hall 2 (10X10 ft)', 'Placement of total 9 banners at railing mezzanine in hall 1, hall 2 and hall 3.',
    'Placement of banner at entrance of Hall 1 corridor coming from hall 2', 'Placement of 5 banners at fence wall inside expo center (10x5)',
    'Guest speaker at event conference (optional)', 'Guest of honor shield from chief guest', 'Complimentary social post in our official social pages.',
    'Logo Placement on official website as Platinum'].join('\n'),
  Diamond: [STALL_LINE, 'Placement of logo on all event collaterals as a Diamond sponsor.', '30 second ad running in loop on SMD screen at Reception area.',
    'Placement of banner at right side of corridor entrance to hall 2 (10X10 ft).', 'Placement of total 6 banners at railing mezzanine hall 1, hall 2 and hall 3',
    'Placement of banner at entrance of Hall 1 corridor coming from hall 2.', 'Placement of 4 banners at fence wall inside expo center (10x5).',
    'Guest speaker at event conference (optional).', 'Guest of honor shield from chief guest.', 'Complimentary social post in our official social pages.',
    'Logo Placement on official website as Diamond.'].join('\n')
};
const tierIncludesText = (tier, S) => (S?.tierIncludes?.[tier] || TIER_INCLUDES[tier] || GENERIC_INCLUDES);
function defaultIncludes(tier, d, S){
  const n = parseBooths(d.booths).length;
  const fill = t => t.replace(/\{stalls\}/g, n||'__').replace(/\{sqm\}/g, d.sqm||'__').replace(/\{hall\}/g, String(d.hall||'').replace(/^0/,'')||'__')
    .replace(/\{booths\}/g, d.booths||'__').replace(/\{tier\}/g, tier||'');
  if(!tier) return fill(STALL_LINE);
  return fill(tierIncludesText(tier, S));
}

// The three invoice formats in use
const INVOICE_LAYOUTS = {booth:'Booth / sponsorship (no payment yet)', received:'Booth with amount received', items:'Itemised (buses, billboards, extras)'};
function invoiceLayout(layout, d){
  const lines2 = `Booth no : ${d.booths||''}\nHall-${d.hall||''} , ${d.sqm||''} SQM`;
  const sp = d.sponsor && d.sponsor!=='None' ? d.sponsor+' Sponsor' : '';
  if(layout==='items') return {showReceived:false, showSponsor:false, items:[{title:'3 BUSES', desc:'', amount:''},{title:'3 Billboards (Main sites)', desc:'', amount:''}]};
  if(layout==='received') return {showReceived:true, showSponsor:true, items:[{title:sp, desc:lines2, amount:d.amount||''}]};
  return {showReceived:false, showSponsor:true, items:[{title:sp, desc:lines2, amount:''}]};
}

// Default field values from a brand + settings
function defaults(type, brand, S){
  const b = brand || {}; const list = parseBooths(b.booths); const sqm = b.sqm || (list.length ? list.length*S.boothSqm : '');
  const cur = b.currency || 'PKR';
  const base = {
    brandId:b.id||'', company:b.company||b.name||'', brandName:b.name||'', sponsor:b.sponsor||'None',
    booths:b.booths||'', hall: b.hall && b.hall!=='Other' ? String(b.hall).padStart(2,'0') : '', sqm:String(sqm||''),
    currency:cur, amount:b.amount||'', received:b.received||'', date:UI.today(),
    contact:b.contact||'', designation:b.designation||'', phone:b.phone||'', email:b.email||'', address:b.address||'', ntn:b.ntn||''
  };
  if(type==='invoice'){ const layout = num(b.received)>0 ? 'received' : 'booth';
    return {...base, number:String(S.invoiceNext), layout, ...invoiceLayout(layout, base), discount:'', discountLabel:'Discount', terms:S.invoiceTerms, showSponsor:true, dueMode:'due', dueLabel:'Total due'}; }
  if(type==='booking') return {...base, blank:false, signatory:b.contact||'', signDesignation:b.designation||'', terms:S.bookingTerms, signDate:''};
  if(type==='confirmation') return {...base, title:`EXHIBITOR PARTICIPATION DETAILS - SOLAR & STORAGE EXPO 2027`, salutation:`M/S ${b.company||b.name||''}`, stallLabel:STALL_TYPES.raw.label, payMode: num(b.received)>0 ? 'advance' : 'none', payLine1: PAY_MODES[num(b.received)>0 ? 'advance' : 'none'].l1, payLine2: PAY_MODES[num(b.received)>0 ? 'advance' : 'none'].l2};
  if(type==='contract'){ const tier = b.sponsor && b.sponsor!=='None' ? b.sponsor : '';
    return {...base, layout:'sponsor', number:'SSP-C-'+String(S.contractNext).padStart(3,'0'), balanceDue:'2 months before the exhibition', terms:S.contractTerms, signatory:b.contact||'', signDesignation:b.designation||'',
      city: (b.address||'Lahore').split(',').pop().trim() || 'Lahore', invTitle:'INVITATION TO PARTICIPATE AT SOLAR AND STORAGE PAKISTAN EXPO 2027',
      category: tier ? tier+' Sponsorship' : 'Exhibitor Participation',
      intro: `We are pleased to invite you as our ${tier ? tier+' sponsor' : 'exhibitor'} to participate and exhibit your products at ${S.eventName} Exhibition, which is going to be held on ${S.eventDates.replace(/ · /g,'-')} at ${S.venue}.\nFollowing our discussion, please find below the proposed ${tier?'sponsorship ':''}package:`,
      amountLabel: tier ? 'Total Sponsorship Amount' : 'Total Amount',
      includes: defaultIncludes(tier, base, S), letterTerms: S.letterTerms || LETTER_TERMS, closing:'Thank you.', regards:'Best Regards,', signer:`${S.pmName} (${S.pmTitle})` }; }
  return base;
}

// Form field definitions per type: [key,label,kind]
const F = {
  common:[['company','Company / billed to'],['brandName','Brand name'],['sponsor','Sponsorship','sponsor'],['hall','Hall no.'],['booths','Booth no(s).'],['sqm','Area (SQM)'],['currency','Currency','cur'],['amount','Total amount','num'],['received','Amount received','num'],['date','Document date','date']],
  invoice:[['layout','Invoice format','layout'],['number','Invoice no.'],['showSponsor','Show sponsor tag next to name','bool'],['showReceived','Show “Amount Received” line','bool'],['dueMode','Last line (big amount)','duemode'],['dueLabel','Last line text (editable)'],['dueAmount','Last line amount — only for “Custom text” (empty = total due)'],['discount','Discount — amount (e.g. 50000) or percent (e.g. 10%), leave empty for none'],['discountLabel','Discount name (e.g. Early-bird discount)'],['items','Description lines','items'],['terms','Terms & conditions (one per line)','area']],
  booking:[['blank','Print as a blank form (no filled values)','bool'],['contact','Contact person'],['designation','Designation'],['phone','Phone'],['email','Email'],['address','Address'],['ntn','NTN'],['signatory','Authorized signatory'],['signDesignation','Signatory designation'],['signDate','Signing date','date'],['terms','Payment terms (one per line)','area']],
  confirmation:[['title','Heading'],['salutation','Dear …'],['stallLabel','Stall type','stalltype'],['payMode','Payment status','paymode'],['payLine1','Payment line 1 (editable)'],['payLine2','Payment line 2 (editable, leave empty to hide)']],
  contract:[['layout','Contract format','ctlayout'],['city','City (under the company name)'],['invTitle','Heading'],['intro','Opening text (edit freely)','area'],['category','Sponsorship category'],['amountLabel','Amount label'],['includes','Includes — one per line','area'],['letterTerms','Terms & conditions — one per line, “Label: text” makes the label bold','area'],['closing','Closing line'],['regards','Sign-off'],['signer','Signed by'],['number','Contract no.'],['contact','Contact person'],['designation','Designation'],['phone','Phone'],['email','Email'],['address','Address'],['ntn','NTN'],['balanceDue','Balance due'],['signatory','Exhibitor signatory'],['signDesignation','Signatory designation'],['terms','Terms (one per line)','area']]
};

const PG = (w,h) => `width:${w}px;height:${h}px;background:#fff;position:relative;overflow:hidden;color:#222;box-sizing:border-box;`;
const PAGE = PG(794,1123);

// ------------------------------ INVOICE ------------------------------
const DUE_MODES = {due:{label:'Total due', name:'Total due'}, received:{label:'Amount Received', name:'Amount Received'}, custom:{label:'', name:'Custom text…'}};
// Confirmation letter payment lines. {received} {balance} {amount} are filled in automatically.
const PAY_MODES = {
  advance:{name:'Advance received', l1:'Advance payment of {received}/- has been received.', l2:'Balance Payment: {balance}/-'},
  full:   {name:'Full payment received', l1:'Full payment of {amount}/- has been received.', l2:'Balance Payment: Nil'},
  none:   {name:'No payment yet', l1:'Payment of {amount}/- is due as per the payment terms.', l2:''},
  hide:   {name:'Don’t show payment lines', l1:'', l2:''},
  custom: {name:'Custom text…', l1:'', l2:''}
};
// What the exhibitor gets: shown in the red “Includes” part of the confirmation letter
const STALL_TYPES = {
  raw:   {name:'Raw space', label:'Raw Space'},
  shell: {name:'Shell scheme stall with furniture', label:'Shell Scheme Stall with Furniture'},
  custom:{name:'Custom text…', label:''}
};
const stallKey = d => Object.keys(STALL_TYPES).find(k => k!=='custom' && STALL_TYPES[k].label===(d.stallLabel ?? 'Raw Space')) || 'custom';
function payLines(d){
  const mode = d.payMode || (num(d.received)>0 ? 'advance' : 'hide');
  const fill = t => String(t||'').replace(/\{received\}/g, n0(d.received)).replace(/\{balance\}/g, n0(Math.max(0, num(d.amount)-num(d.received)))).replace(/\{amount\}/g, n0(d.amount));
  const l1 = d.payLine1 ?? PAY_MODES[mode]?.l1, l2 = d.payLine2 ?? PAY_MODES[mode]?.l2;
  return [fill(l1), fill(l2)].map(t=>t.trim());
}
function invoice(d, S){
  const tier = d.showSponsor && d.sponsor && d.sponsor!=='None' ? ` <span style="color:#8bab2f;font-weight:700;font-size:21px">( ${esc(d.sponsor)} Sponsor )</span>` : '';
  const items = d.items||[], compact = items.every(it=>!String(it.desc||'').trim());
  const rows = items.map(it=>`<div style="display:flex;justify-content:space-between;align-items:${it.desc?'flex-start':'center'};border-bottom:2px solid #e6e6e6;padding:${compact?'7px':'12px'} 0">
      <div style="line-height:1.45">${it.title?`<div style="font-size:19px;font-weight:700;color:#8bab2f">${esc(it.title)}</div>`:''}${it.desc?`<div style="font-size:19px;color:#555;white-space:pre-line">${esc(it.desc)}</div>`:''}</div>
      <div style="font-size:${compact?19:21}px;font-weight:700;color:#555;padding-right:42px;white-space:nowrap">${String(it.amount??'').trim()!==''?esc(d.currency)+' '+n0(it.amount):''}</div></div>`).join('');
  const showRec = d.showReceived ?? true;  // older saved invoices had no format option
  // discount: a fixed amount ("50000") or a percentage of the total ("10%")
  const dRaw = String(d.discount??'').trim(), disc = /%$/.test(dRaw) ? Math.round(num(d.amount)*num(dRaw)/100) : num(dRaw);
  const net = num(d.amount) - disc;
  const due = net - (showRec ? num(d.received) : 0);
  // last line: Total due / Amount Received / custom text, the wording can always be edited
  const mode = d.dueMode || 'due';
  const lastLabel = d.dueLabel || DUE_MODES[mode].label;
  const lastAmt = mode==='received' ? num(d.received) : (mode==='custom' && String(d.dueAmount??'').trim()!=='' ? num(d.dueAmount) : due);
  const tight = disc>0 || items.length>3;   // more lines: tighten the lower part so it fits the page
  const bpad = tight ? 5 : 8;
  const bankRows = () => [['Bank',S.bankName],['Account title',S.accTitle],['Account  no.',S.accNo],['IBAN',S.iban],['SWIFT',S.swift]].map(([k,v])=>`<tr><td style="padding:${bpad}px 0;border-bottom:1.5px solid #e6e6e6;color:#555;width:125px">${k}</td><td style="padding:${bpad}px 0;border-bottom:1.5px solid #e6e6e6;font-weight:700">${esc(v)}</td></tr>`).join('');
  return `<div class="page" data-fmt="a4" style="${PG(924,1308)}font-family:Inter,Arial,sans-serif;padding:0 70px">
  <img src="${esc(img(S,'logo'))}" style="position:absolute;left:68px;top:74px;width:282px">
  <div style="position:absolute;right:74px;top:84px;text-align:right;font-size:14.5px;color:#444;line-height:1.6">Invoice No. <b style="color:#111">${esc(d.number)}</b><br>Date <b style="color:#111">${esc(fmtLong(d.date))}</b></div>
  <div style="position:absolute;left:72px;top:238px;font-size:128px;font-weight:800;letter-spacing:-3px;color:#111;line-height:1">Invoice<span style="display:inline-block;width:22px;height:22px;border-radius:50%;background:#8bab2f;margin-left:6px"></span></div>
  <div style="position:absolute;left:73px;right:73px;top:412px;border-top:2.5px solid #111"></div>
  <div style="position:absolute;left:75px;top:444px;width:395px"><div style="font-size:7.5px;color:#555;letter-spacing:.3px">BILLED TO</div><div style="font-size:21px;font-weight:700;color:#222;margin-top:2px;line-height:1.25">${esc(d.company)}${tier}</div></div>
  <div style="position:absolute;left:476px;top:444px"><div style="font-size:7.5px;color:#555;letter-spacing:.3px">TOTAL AMOUNT</div><div style="font-size:21px;font-weight:700;margin-top:2px">${esc(d.currency)} ${n0(disc>0?net:d.amount)}</div></div>
  <div style="position:absolute;left:73px;right:75px;top:538px">
    <div style="font-size:21px;font-weight:700;padding:0 2px 10px;border-bottom:2px solid #e6e6e6">Description</div>${rows}
    ${disc>0?`<div style="display:flex;justify-content:space-between;align-items:flex-end;margin-top:18px"><b style="font-size:15px">Subtotal</b><b style="font-size:21px;color:#555;padding-right:42px">${esc(d.currency)} ${n0(d.amount)}</b></div>
    <div style="display:flex;justify-content:space-between;align-items:flex-end;margin-top:6px"><b style="font-size:15px;color:#8bab2f">${esc(d.discountLabel||'Discount')}${/%$/.test(dRaw)?' ('+esc(dRaw)+')':''}</b><b style="font-size:21px;color:#8bab2f;padding-right:42px">− ${esc(d.currency)} ${n0(disc)}</b></div>`:''}
    ${showRec?`<div style="display:flex;justify-content:space-between;align-items:flex-end;margin-top:${disc>0?6:28}px"><b style="font-size:15px">Amount Received</b><b style="font-size:26px;color:#555;padding-right:42px">${esc(d.currency)} ${n0(d.received)}</b></div>`:''}
    <div style="display:flex;justify-content:space-between;align-items:flex-end;margin-top:${showRec?4:(disc>0?10:56)}px;padding-bottom:18px;border-bottom:2.5px solid #111"><b style="font-size:15px">${esc(lastLabel)}</b><b style="font-size:38px;color:#222;padding-right:42px">${esc(d.currency)} ${n0(lastAmt)}</b></div>
  <div style="width:420px;margin:${tight?22:(items.length>2?28:46)}px 0 0 1px">
    <div style="font-size:11.5px;font-weight:700;letter-spacing:2.6px;color:#555;margin-bottom:8px">PAYMENT — BANK TRANSFER</div>
    <table style="width:100%;border-collapse:collapse;font-size:13.5px">${bankRows()}</table>
    <div style="font-size:11.5px;font-weight:700;letter-spacing:2.6px;color:#555;margin:${tight?16:40}px 0 8px">TERMS &amp; CONDITIONS</div>
    <ul style="margin:0;padding-left:24px;font-size:13px;color:#555;line-height:1.6">${lines(d.terms).map(t=>`<li>${esc(t)}</li>`).join('')}</ul>
  </div></div>
  <img src="${esc(img(S,'stamp'))}" style="position:absolute;left:692px;top:942px;width:160px;opacity:.9">
  <img src="${esc(img(S,'sign'))}" style="position:absolute;left:650px;top:1030px;width:134px">
  <div style="position:absolute;left:615px;width:233px;top:1120px;border-top:2px solid #111"></div>
  <div style="position:absolute;left:615px;width:233px;top:1134px;text-align:center"><div style="font-size:17px;font-weight:700">${esc(S.signName)}</div><div style="font-size:13px;letter-spacing:1.5px;color:#444">${esc(String(S.signTitle).toUpperCase())}</div></div>
  <div style="position:absolute;left:0;right:0;bottom:0;height:64px;background:#8bab2f;color:#fff;font-weight:600;font-size:14.5px;display:flex;align-items:center;justify-content:center;gap:34px"><span style="display:flex;align-items:center;gap:7px"><svg width="15" height="15" viewBox="0 0 24 24" fill="#fff"><path d="M6.6 10.8a15 15 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.3 11.4 11.4 0 0 0 3.6.6 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.3.2 2.5.6 3.6a1 1 0 0 1-.3 1z"/></svg>${esc(S.invPhone || '0321 1290345')}</span><span style="display:flex;align-items:center;gap:7px"><svg width="15" height="15" viewBox="0 0 24 24" fill="#fff"><path d="M2 4h20v2l-10 6L2 6zM2 8l10 6 10-6v10H2z"/></svg>${esc(S.email)}</span><span style="display:flex;align-items:center;gap:7px"><svg width="15" height="15" viewBox="0 0 24 24" fill="#fff"><path d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6a2.5 2.5 0 0 1 0 5z"/></svg>${esc(S.invAddress || '10/E2 Model Town, Lahore, Pakistan')}</span></div>
  </div>`;
}

// ------------------------------ BOOKING FORM ------------------------------
function booking(d, S){
  const v = k => d.blank ? '' : esc(String(d[k]??'').toUpperCase());
  const box = (label, val, extra='') => `<div style="${extra}"><div style="font-size:10px;color:#666;font-weight:500;margin-bottom:5px">${label}</div><div style="background:#f6f7f2;border:1px solid #dfe3d6;border-radius:7px;height:30px;padding:0 10px;display:flex;align-items:center;font-size:12.5px;font-weight:600;color:#1b2a10;white-space:nowrap;overflow:hidden">${val}</div></div>`;
  const head = (n, t) => `<div style="display:flex;align-items:center;gap:12px;margin:22px 0 10px"><span style="background:linear-gradient(135deg,#f4d012,#7cb342);color:#fff;font-weight:700;font-size:10.5px;border-radius:5px;padding:3px 7px">${n}</span><b style="font-size:15.5px;white-space:nowrap">${t}</b><span style="flex:1;height:1px;background:#dde2d4"></span></div>`;
  const pk = ['Title','Platinum','Diamond','Gold','Silver'], colors={Title:'#1b1d22',Platinum:'linear-gradient(90deg,#8d96a3,#e8ecf1)',Diamond:'linear-gradient(90deg,#4fc3f7,#d8f1fd)',Gold:'linear-gradient(90deg,#f6a700,#f7d35b)',Silver:'linear-gradient(90deg,#aab2bc,#eef1f4)'};
  const pkgs = pk.map(p=>`<div style="flex:1 1 0;border:1px solid #dfe3d6;border-radius:8px;overflow:hidden;background:#fff"><div style="height:6px;background:${colors[p]}"></div><div style="display:flex;align-items:center;gap:9px;padding:10px 12px;font-weight:700;font-size:13px"><span style="width:18px;height:18px;border-radius:50%;border:2px solid #2e7d32;display:grid;place-items:center">${!d.blank && d.sponsor===p?'<span style="width:9px;height:9px;border-radius:50%;background:#2e7d32"></span>':''}</span>${p}</div></div>`).join('');
  const amt = d.blank || d.amount==='' ? '' : esc(d.currency)+' '+n0(d.amount);
  return `<div class="page" data-fmt="a4" style="${PG(924,1308)}font-family:Poppins,Arial,sans-serif;padding:0 62px">
  <div style="position:absolute;right:0;top:0;width:560px;height:178px;background:linear-gradient(100deg,#fff 0 18%,#f4d012 18.2% 21%,#fff 21.2% 24%,#e6e021 24.2%,#9ccc3c 70%,#6db33f);clip-path:polygon(0 0,100% 0,100% 100%,38% 100%)"></div>
  <img src="${esc(img(S,'logo'))}" style="position:absolute;left:50px;top:38px;width:300px">
  <div style="position:absolute;right:62px;top:44px;text-align:right"><div style="font-weight:700;font-size:17px;color:#111">${esc(String(S.eventShort).toUpperCase())}</div><div style="font-size:13.5px;margin-top:6px">${esc(S.eventDates)}</div><div style="font-size:13.5px">${esc(S.venue)}</div><div style="display:inline-block;margin-top:10px;background:#16181a;color:#f4d012;font-weight:700;font-size:11px;padding:5px 12px;border-radius:20px">EXHIBITOR REGISTRATION</div></div>
  <div style="position:absolute;left:62px;right:62px;top:180px;height:52px;background:#16181a;border-radius:8px;display:flex;align-items:center;justify-content:space-between;padding:0 24px 0 30px;border-left:6px solid #9ccc3c">
    <b style="color:#fff;font-size:23px">EXHIBITION BOOKING FORM</b><span style="color:#cfd3cf;font-size:11px;text-align:right;line-height:1.35">Please complete in BLOCK LETTERS<br>or fill digitally before signing</span></div>
  <div style="position:absolute;left:62px;right:62px;top:242px">
    ${head('01','COMPANY DETAILS')}
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px 22px">${box('COMPANY NAME',v('company'))}${box('EMAIL',d.blank?'':esc(d.email))}${box('ADDRESS',v('address'),'grid-column:1/3')}${box('CONTACT PERSON',v('contact'))}${box('PHONE',v('phone'))}${box('DESIGNATION',v('designation'))}${box('NTN',v('ntn'))}</div>
    ${head('02','SELECT YOUR PACKAGE')}<div style="display:flex;gap:12px">${pkgs}</div>
    ${head('03','BOOTH &amp; STALL DETAILS')}
    <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:16px">${box('BOOTH NUMBER',v('booths'))}${box('HALL NUMBER',v('hall'))}${box('TOTAL AREA (SQM)',v('sqm'))}${box('TOTAL AMOUNT (USD/PKR)',amt)}</div>
    ${head('04','PAYMENT TERMS &amp; CONDITIONS')}
    <div style="background:#f1f5e8;border-left:5px solid #9ccc3c;border-radius:6px;padding:10px 18px;font-size:12px;line-height:1.75">${lines(d.terms).map(t=>`<div><span style="color:#7cb342">●</span>&nbsp; ${esc(t)}</div>`).join('')}</div>
    ${head('05','DECLARATION &amp; AUTHORIZATION')}
    <div style="border:1.5px solid #6db33f;border-radius:8px;padding:10px 14px;display:flex;gap:14px;font-size:12px;align-items:flex-start"><span style="width:18px;height:18px;border:1.5px solid #2e7d32;flex:none;margin-top:2px;display:grid;place-items:center;font-size:13px;color:#2e7d32">${d.blank?'':'✓'}</span><div><b>I AGREE</b>&nbsp;&nbsp; – I hereby confirm my participation in the Solar &amp; Storage Expo and agree to abide by all terms and conditions. All prices are exclusive of govt. taxes.</div></div>
    <div style="margin-top:10px">${box('NAME OF THE AUTHORIZED SIGNATORY',v('signatory'))}</div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px 22px;margin-top:10px">${box('DESIGNATION',v('signDesignation'))}${box('DATE (DD / MM / YYYY)',d.blank?'':esc(fmtDMY(d.signDate)))}</div>
  </div>
  <img src="${esc(img(S,'stamp'))}" style="position:absolute;left:704px;top:1138px;width:88px;opacity:.9">
  <img src="${esc(img(S,'sign'))}" style="position:absolute;left:578px;top:1164px;width:140px">
  <div style="position:absolute;left:62px;width:345px;top:1228px;border-top:1px solid #bbb;text-align:center;font-size:11px;color:#555;padding-top:8px">Exhibitor - Signature &amp; Stamp</div>
  <div style="position:absolute;left:474px;width:346px;top:1228px;border-top:1px solid #bbb;text-align:center;font-size:11px;color:#555;padding-top:8px">${esc(S.signName)} — ${esc(S.signTitle)}, Solar &amp; Storage</div>
  <div style="position:absolute;left:0;right:0;bottom:0;height:40px;background:linear-gradient(90deg,#f4d012,#9ccc3c 55%,#6db33f);display:grid;place-items:center;font-size:12px;font-weight:500;color:#1b2a10">${esc(S.eventShort)} &nbsp;•&nbsp; ${esc(S.eventDates.replace(/ · /g,' – ').replace(/^(\d+) – \d+ – /,'$1 – '))} &nbsp;•&nbsp; ${esc(S.venue.split(',')[0])}</div>
  </div>`;
}

// ------------------------------ CONFIRMATION LETTER ------------------------------
function confirmation(d, S){
  const icon = p => `<svg viewBox="0 0 24 24" width="15" height="15" fill="#1f4e79" style="vertical-align:-3px;margin-right:6px">${p}</svg>`;
  const pin='<path d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6a2.5 2.5 0 0 1 0 5z"/>', ph='<path d="M6.6 10.8a15 15 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.3 11.4 11.4 0 0 0 3.6.6 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.3.2 2.5.6 3.6a1 1 0 0 1-.3 1z"/>',
    mob='<path d="M16 1H8a2 2 0 0 0-2 2v18a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V3a2 2 0 0 0-2-2zm-4 21a1.3 1.3 0 1 1 0-2.6 1.3 1.3 0 0 1 0 2.6zM16 18H8V4h8z"/>', web='<path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm6.9 6h-3a15.7 15.7 0 0 0-1.4-3.6A8 8 0 0 1 18.9 8zM12 4a14 14 0 0 1 1.9 4h-3.8A14 14 0 0 1 12 4zM4.3 14a8.2 8.2 0 0 1 0-4h3.4a16.5 16.5 0 0 0 0 4zm.8 2h3a15.7 15.7 0 0 0 1.4 3.6A8 8 0 0 1 5.1 16zm3-8h-3a8 8 0 0 1 4.4-3.6A15.7 15.7 0 0 0 8.1 8zM12 20a14 14 0 0 1-1.9-4h3.8A14 14 0 0 1 12 20zm2.3-6H9.7a14.7 14.7 0 0 1 0-4h4.6a14.7 14.7 0 0 1 0 4zm.3 5.6a15.7 15.7 0 0 0 1.4-3.6h3a8 8 0 0 1-4.4 3.6zm1.7-5.6a16.5 16.5 0 0 0 0-4h3.4a8.2 8.2 0 0 1 0 4z"/>', mail='<path d="M20 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zm0 4-8 5-8-5V6l8 5 8-5z"/>';
  const red = 'color:#e00;font-weight:700';
  // extra lines (sponsorship, balance, long booth lists or texts) push the footer down so nothing prints over it
  const [q1, q2] = payLines(d), wrap = (t, n) => Math.max(0, Math.ceil(String(t||'').length/n)-1);
  const dy = Math.min(150, 25*((d.sponsor && d.sponsor!=='None' ? 1 : 0) + wrap('Stall no: '+(d.booths||''),72) + wrap((d.stallLabel||'')+': '+(d.sqm||'')+' SQM',66)) + (q1&&q2 ? 32 : 0) + 23*(wrap(q1,78)+wrap(q2,78)+wrap(d.title,62)));
  return `<div class="page" data-fmt="letter" style="${PG(950,1230)}font-family:'Times New Roman',Times,serif;font-size:19px;color:#111;padding:0 110px">
  <img src="${esc(img(S,'logo'))}" style="position:absolute;left:118px;top:42px;width:200px">
  <div style="position:absolute;left:110px;right:110px;top:184px">
    <div style="text-align:center;font-weight:700;text-decoration:underline;font-size:19px">${esc(d.title)}</div>
    <div style="display:flex;justify-content:space-between;margin-top:26px"><span>Dear ${esc(d.salutation)}</span><span>Date: ${esc(fmtDMY(d.date))}</span></div>
    <p style="margin:12px 0 0;line-height:1.28">We are pleased to confirm your participation so that your company can showcase your brand at Solar and Storage Pakistan Exhibition 2027, which is going to be held on 9<sup>th</sup> April to 11<sup>th</sup> April 2027 at Lahore Expo Center, Lahore</p>
    <p style="margin:46px 0 0">Please find below the proposed package:</p>
    <p style="margin:22px 0 0">Total Investment Amount: ${esc(d.currency)} ${n0(d.amount)}<span style="color:#e00">/-</span></p>
    <div style="margin-top:22px;line-height:1.3;${red}">Includes:<br>${esc(String(d.stallLabel ?? 'Raw Space').trim() || 'Area')}: ${esc(d.sqm)} SQM<br>Hall: ${esc(d.hall)}<br>Stall no: ${esc(d.booths)}${d.sponsor && d.sponsor!=='None'?'<br>Sponsorship: '+esc(d.sponsor)+' Sponsor':''}</div>
    ${(()=>{ const [p1, p2] = payLines(d); return (p1?`<p style="margin:22px 0 0;font-weight:700">${esc(p1)}</p>`:'') + (p2?`<p style="margin:${p1?8:22}px 0 0;font-weight:700">${esc(p2)}</p>`:''); })()}
    <p style="margin:22px 0 0;line-height:1.25">Thank you for your kindness and support.<br><span style="font-family:Arial,sans-serif;font-size:17px">Best Regards,</span></p>
    ${S.pmSignature?`<img src="${esc(S.pmSignature)}" style="height:52px;margin:6px 0 -8px 220px">`:'<div style="height:44px"></div>'}
    <div style="font-family:Arial,sans-serif;font-weight:700;font-size:17px;line-height:1.3;margin-top:8px">${esc(S.pmName)} (${esc(S.pmTitle)})<br>${esc(S.pmPhone)}</div>
  </div>
  <div style="position:absolute;left:0;right:0;top:${dy}px">
  <div style="position:absolute;left:0;right:0;top:846px;text-align:center;font-family:Verdana,Arial,sans-serif;font-weight:700;font-size:18px;letter-spacing:.5px">THANK YOU FOR YOUR BUSINESS</div>
  <div style="position:absolute;left:12px;right:12px;top:878px;height:9px;background:#f5cf2a"></div>
  <img src="${esc(img(S,'logo'))}" style="position:absolute;left:182px;top:960px;width:205px">
  <div style="position:absolute;left:420px;top:952px;width:11px;height:100px;background:#8bc34a"></div>
  <div style="position:absolute;left:490px;top:952px;font-family:Arial,sans-serif;font-size:12px;color:#222;line-height:1.95">
    <div style="font-size:16.5px;font-weight:700;margin-bottom:2px">${esc(S.orgName)}</div>
    <div>${icon(pin)}${esc(S.address)}</div>
    <div style="display:flex;gap:40px"><span>${icon(ph)}${esc(S.phone1)}</span><span>${icon(mob)}${esc(S.phone2)}</span></div>
    <div style="display:flex;gap:40px"><span>${icon(web)}<u style="color:#1f4e79">${esc(S.website)}</u></span><span>${icon(mail)}<u style="color:#1f4e79">${esc(S.email)}</u></span></div>
  </div></div></div>`;
}

// ------------------------------ CONTRACT ------------------------------
function contract(d, S){
  const bal = num(d.amount) - num(d.received);
  const kv = (k,v) => `<tr><td style="padding:6px 0;border-bottom:1.5px solid #e6e6e6;color:#555;width:150px">${k}</td><td style="padding:6px 0;border-bottom:1.5px solid #e6e6e6;font-weight:700">${v}</td></tr>`;
  return `<div class="page" data-fmt="a4" style="${PAGE}font-family:Inter,Arial,sans-serif">
  <img src="${esc(img(S,'logo'))}" style="position:absolute;left:68px;top:52px;width:230px">
  <div style="position:absolute;right:74px;top:62px;text-align:right;font-size:13.5px;color:#444;line-height:1.6">Contract No. <b style="color:#111">${esc(d.number)}</b><br>Date <b style="color:#111">${esc(fmtLong(d.date))}</b></div>
  <div style="position:absolute;left:70px;top:168px;font-size:64px;font-weight:800;letter-spacing:-2px;color:#111;line-height:1">Agreement<span style="display:inline-block;width:13px;height:13px;border-radius:50%;background:#8bab2f;margin-left:4px"></span></div>
  <div style="position:absolute;left:73px;right:73px;top:240px;font-size:11.5px;color:#555;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">Exhibitor Participation Agreement — ${esc(S.eventName)} · ${esc(S.eventDates)} · ${esc(S.venue)}</div>
  <div style="position:absolute;left:73px;right:73px;top:270px;border-top:2.5px solid #111"></div>
  <div style="position:absolute;left:73px;right:73px;top:286px;display:grid;grid-template-columns:1fr 1fr;gap:28px;font-size:12.5px;line-height:1.5">
    <div><div style="font-size:8px;color:#555;letter-spacing:.4px">ORGANIZER</div><div style="font-size:16px;font-weight:700">${esc(S.accTitle)}</div><div style="color:#555">${esc(S.address)}<br>${esc(S.phone2)} · ${esc(S.email)}<br>Represented by ${esc(S.signName)}, ${esc(S.signTitle)}</div></div>
    <div><div style="font-size:8px;color:#555;letter-spacing:.4px">EXHIBITOR</div><div style="font-size:16px;font-weight:700">${esc(d.company)}${d.sponsor&&d.sponsor!=='None'?` <span style="color:#8bab2f">( ${esc(d.sponsor)} Sponsor )</span>`:''}</div><div style="color:#555">${esc(d.address)||'&nbsp;'}<br>${[d.contact&&('Contact: '+esc(d.contact)+(d.designation?', '+esc(d.designation):'')), d.phone&&esc(d.phone), d.email&&esc(d.email)].filter(Boolean).join(' · ')||'&nbsp;'}${d.ntn?'<br>NTN: '+esc(d.ntn):''}</div></div>
  </div>
  <div style="position:absolute;left:73px;right:73px;top:418px;display:grid;grid-template-columns:1fr 1fr;gap:34px;font-size:13px">
    <div><div style="font-size:11px;font-weight:700;letter-spacing:2.4px;color:#555;margin-bottom:4px">BOOTH ALLOCATION</div><table style="width:100%;border-collapse:collapse">${kv('Hall',esc(d.hall))}${kv('Booth no(s).',esc(d.booths))}${kv('Raw space',esc(d.sqm)+' SQM')}${kv('Package',d.sponsor&&d.sponsor!=='None'?esc(d.sponsor)+' Sponsor':'Exhibitor')}</table></div>
    <div><div style="font-size:11px;font-weight:700;letter-spacing:2.4px;color:#555;margin-bottom:4px">FEES &amp; PAYMENT</div><table style="width:100%;border-collapse:collapse">${kv('Total amount',esc(d.currency)+' '+n0(d.amount))}${kv('Advance received',esc(d.currency)+' '+n0(d.received))}${kv('Balance',esc(d.currency)+' '+n0(bal))}${kv('Balance due',esc(d.balanceDue))}</table></div>
  </div>
  <div style="position:absolute;left:73px;right:73px;top:612px;font-size:12px;color:#333;line-height:1.55">
    <div style="font-size:11px;font-weight:700;letter-spacing:2.4px;color:#555;margin-bottom:6px">TERMS &amp; CONDITIONS</div>
    <ol style="margin:0;padding-left:20px">${lines(d.terms).map(t=>`<li style="margin-bottom:2px">${esc(t)}</li>`).join('')}</ol>
    <div style="margin-top:10px;font-size:11px;color:#555">Payment by bank transfer to ${esc(S.bankName)} · Account title ${esc(S.accTitle)} · Acc. ${esc(S.accNo)} · IBAN ${esc(S.iban)} · SWIFT ${esc(S.swift)}</div>
  </div>
  <img src="${esc(img(S,'stamp'))}" style="position:absolute;left:186px;top:893px;width:112px;opacity:.9">
  <img src="${esc(img(S,'sign'))}" style="position:absolute;left:96px;top:950px;width:128px">
  <div style="position:absolute;left:73px;width:320px;top:1010px;border-top:2px solid #111;padding-top:8px"><div style="font-size:15px;font-weight:700">${esc(S.signName)}</div><div style="font-size:11.5px;letter-spacing:1.3px;color:#444">${esc(String(S.signTitle).toUpperCase())} · FOR THE ORGANIZER</div></div>
  <div style="position:absolute;right:73px;width:320px;top:1010px;border-top:2px solid #111;padding-top:8px"><div style="font-size:15px;font-weight:700">${esc(d.signatory)||'&nbsp;'}</div><div style="font-size:11.5px;letter-spacing:1.3px;color:#444">${esc(String(d.signDesignation||'').toUpperCase())||'SIGNATURE &amp; STAMP'} · FOR THE EXHIBITOR</div></div>
  <div style="position:absolute;left:0;right:0;bottom:0;height:44px;background:#8bab2f;color:#fff;font-weight:700;font-size:14px;display:grid;place-items:center">${esc(S.email)} · ${esc(S.website)}</div>
  </div>`;
}

function sponsorLetter(d, S){
  const inc = lines(d.includes), terms = lines(d.letterTerms), small = inc.length > 13;
  const fs = small ? 17.5 : 18.6;
  const term = (t, i) => { const m = t.match(/^([^:]{2,30}):\s*(.*)$/);
    if(!m) return `<li>${esc(t)}</li>`;
    const red = i===0 ? 'color:#e00;font-weight:700;font-size:'+(fs+3)+'px' : '';
    return `<li><b>${esc(m[1])}:</b> <span style="${red}">${esc(m[2])}</span></li>`; };
  return `<div class="page" data-fmt="letter" style="${PG(950,1230)}font-family:'Times New Roman',Times,serif;font-size:${fs}px;color:#111;line-height:1.28">
  <img src="${esc(img(S,'logo'))}" style="position:absolute;left:118px;top:42px;width:228px">
  <div style="position:absolute;right:110px;top:146px;font-family:Calibri,Carlito,Arial,sans-serif;font-weight:700;font-size:17px">${esc(fmtDMY(d.date))}</div>
  <div style="position:absolute;left:122px;right:110px;top:186px">
    <div style="font-family:Calibri,Carlito,Arial,sans-serif;font-weight:700;font-size:20px">To,</div>
    <div style="font-family:Cambria,Caladea,Georgia,serif;font-weight:700;font-style:italic;font-size:25px;line-height:1.25">M/S ${esc(String(d.company||'').toUpperCase())}<br>${esc(d.city||'')}</div>
    <div style="text-align:center;font-weight:700;text-decoration:underline;font-size:18.5px;margin-top:28px;white-space:nowrap">${esc(d.invTitle)}</div>
    <div style="margin-top:4px">Dear,</div>
    <p style="margin:20px 0 0;white-space:pre-line">${esc(d.intro ?? `We are pleased to invite you as our ${(d.category||'').replace(/ Sponsorship$/,'')} sponsor to participate and exhibit your products at ${S.eventName} Exhibition, which is going to be held on ${S.eventDates.replace(/ · /g,'-')} at ${S.venue}.\nFollowing our discussion, please find below the proposed sponsorship package:`)}</p>
    <div>Sponsorship Category: ${esc(d.category)}</div>
    <div>${esc(d.amountLabel||'Total Sponsorship Amount')}: ${esc(d.currency)} <span style="color:#e00">${n0(d.amount)}/-</span></div>
    <div style="color:#e00">Includes:</div>
    <ul style="margin:0;padding-left:26px;list-style:none">${inc.map(t=>`<li style="position:relative"><span style="position:absolute;left:-24px">➢</span>${esc(t)}</li>`).join('')}</ul>
    <div style="font-weight:700;margin-top:2px">TERMS &amp; CONDITIONS<span style="font-weight:400">:</span></div>
    <ol style="margin:4px 0 0;padding-left:26px">${terms.map(term).join('')}</ol>
    <div>${esc(d.closing ?? 'Thank you.')}</div>
    <div style="font-family:Arial,sans-serif;font-size:17px;margin-top:14px">${esc(d.regards ?? 'Best Regards,')}</div>
    ${S.pmSignature?`<img src="${esc(S.pmSignature)}" style="height:50px;margin:4px 0 -6px">`:'<div style="height:14px"></div>'}
    <div style="font-family:Arial,sans-serif;font-weight:700;font-size:17px">${esc(d.signer ?? (S.pmName+' ('+S.pmTitle+')'))}</div>
  </div></div>`;
}

const RENDER = {invoice, booking, confirmation:(d,S)=> d.layout==='sponsor' ? sponsorLetter(d,S) : confirmation(d,S), contract:(d,S)=> (d.layout||'agreement')==='sponsor' ? sponsorLetter(d,S) : contract(d,S)};
function render(type, d, S){ return RENDER[type](d, S); }

async function toPDF(container){
  const { jsPDF } = window.jspdf; const pages = container.querySelectorAll('.page');
  const fmt = pages[0].dataset.fmt || 'a4', size = fmt==='letter' ? [215.9,279.4] : [210,297];
  const pdf = new jsPDF({unit:'mm', format:fmt});
  for(let i=0;i<pages.length;i++){
    const c = await html2canvas(pages[i], {scale:2, useCORS:true, backgroundColor:'#ffffff', logging:false});
    if(i) pdf.addPage(fmt); pdf.addImage(c.toDataURL('image/jpeg', .93), 'JPEG', 0, 0, size[0], size[1]);
  }
  return pdf.output('blob');
}

window.Docs = {DUE_MODES, PAY_MODES, STALL_TYPES, stallKey, TYPES, F, defaults, render, toPDF, INVOICE_LAYOUTS, invoiceLayout, CONTRACT_LAYOUTS, defaultIncludes, tierIncludesText};
})();

import {
  FIELD_LIMITS,
  formatUpdatedDate,
  makeSafeId,
  normalizeQty,
  normalizeRx,
  sanitizeMedicine,
  type MedicineRecord,
  type ShopDetails,
  type StandaloneExportData,
} from '../types/store';

export const CSV_HEADERS = [
  'Medicine',
  'Salt',
  'Brand',
  'Company',
  'Use',
  'Quantity',
  'MRP',
  'PTR',
  'PTC',
  'Prescription (Yes/No)',
] as const;

export function triggerFileDownload(filename: string, content: string, mime = 'text/plain;charset=utf-8'): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function medicinesToCsv(medicines: MedicineRecord[]): string {
  const rows: string[][] = [
    [...CSV_HEADERS],
    ...medicines.map((m) => [
      m.name,
      m.generic,
      m.brand,
      m.maker,
      m.use,
      String(m.qty),
      m.mrp,
      m.ptr,
      m.ptc,
      m.rx,
    ]),
  ];
  return (
    '\ufeff' +
    rows.map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n')
  );
}

export function parseCsvText(rawText: string): MedicineRecord[] {
  const text = rawText.replace(/^\ufeff/, '');
  const rows: string[][] = [['']];
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const row = rows[rows.length - 1];
    if (ch === '"') {
      if (inQuotes && text[i + 1] === '"') {
        row[row.length - 1] += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      row.push('');
    } else if (ch === '\n' && !inQuotes) {
      rows.push(['']);
    } else if (ch !== '\r') {
      row[row.length - 1] += ch;
    }
  }

  return rows
    .slice(1)
    .filter((r) => r[0] && r[0].trim().length > 0)
    .map((r, idx) =>
      sanitizeMedicine({
        id: makeSafeId(`csv-${idx}`),
        name: r[0] || '',
        generic: r[1] || '',
        brand: r[2] || '',
        maker: r[3] || '',
        use: r[4] || '',
        qty: normalizeQty(r[5]),
        mrp: r[6] || '',
        ptr: r[7] || '',
        ptc: r[8] || '',
        rx: normalizeRx(r[9]),
      }),
    );
}

export async function resizeImageToDataUrl(file: File, maxWidth = 260, quality = 0.78): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not load selected image'));
      el.src = objectUrl;
    });
    const ratio = Math.min(1, maxWidth / Math.max(1, img.width));
    const width = Math.max(1, Math.round(img.width * ratio));
    const height = Math.max(1, Math.round(img.height * ratio));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');
    ctx.drawImage(img, 0, 0, width, height);

    let dataUrl = canvas.toDataURL('image/jpeg', quality);
    if (dataUrl.length > FIELD_LIMITS.maxAssetLength) {
      dataUrl = canvas.toDataURL('image/jpeg', 0.55);
    }
    if (dataUrl.length > FIELD_LIMITS.maxAssetLength) {
      canvas.width = Math.round(width * 0.75);
      canvas.height = Math.round(height * 0.75);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      dataUrl = canvas.toDataURL('image/jpeg', 0.5);
    }
    return dataUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function buildStandalonePayload(
  shop: ShopDetails,
  medicines: MedicineRecord[],
  photo: string,
): StandaloneExportData {
  return {
    demo: shop.demo,
    name: shop.name,
    owner: shop.owner,
    address: shop.address,
    phone: shop.phone,
    whatsapp: shop.whatsapp,
    hours: shop.hours,
    gst: shop.gst,
    licences: shop.licences,
    pharmacist: shop.pharmacist,
    regno: shop.regno,
    photo: shop.consent ? photo : '',
    consent: shop.consent,
    hospital: shop.hospital,
    updated: shop.updatedLabel || formatUpdatedDate(),
    medicines: medicines.map(({ id: _id, ...rest }) => rest),
  };
}

function safeJsonScript(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

const SHARED_STANDALONE_CSS = `:root{--g:#0b6b4f;--d:#072e23;--m:#f2f7f4;--l:#d4e4dc;--w:#fff;--r:#d92d38;--a:#e59b2d;--i:#0f261f;--mut:#466159}
*{box-sizing:border-box;margin:0}html{scroll-behavior:smooth}
body{font:16px/1.6 Mukta,system-ui,sans-serif;background:var(--m);color:var(--i)}
h1,h2,h3{font-family:"Bricolage Grotesque",Mukta,sans-serif;line-height:1.25}
nav{position:sticky;top:0;z-index:10;background:#fff;display:flex;gap:24px;align-items:center;justify-content:space-between;padding:12px 5vw;border-bottom:1px solid var(--l)}
.brand{display:flex;gap:10px;align-items:center;font-family:"Bricolage Grotesque",sans-serif;font-weight:700;font-size:1.15rem;color:var(--d);text-decoration:none}
.cross{width:24px;height:24px;background:var(--r);clip-path:polygon(35% 0,65% 0,65% 35%,100% 35%,100% 65%,65% 65%,65% 100%,35% 100%,35% 65%,0 65%,0 35%,35% 35%);flex-shrink:0}
.links{display:flex;gap:20px;flex-wrap:wrap}.links a{color:var(--mut);text-decoration:none;font-weight:600;font-size:.95rem}.links a:hover{color:var(--d)}
.note{background:#fff3d6;color:#5c3c00;padding:10px 5vw;border-bottom:1px solid #f0d799;font-size:.95rem;text-align:center}
header{background:var(--d);color:#fff;padding:56px 5vw 0;overflow:hidden}
.hero{max-width:1160px;margin:0 auto;display:grid;grid-template-columns:1.2fr .8fr;gap:48px;align-items:center;padding-bottom:40px}
@media(max-width:760px){.hero{grid-template-columns:1fr;text-align:left}}
h1{font-size:clamp(2.1rem,4.8vw,3.5rem);letter-spacing:-.02em}header p{color:#cce5da;max-width:34em;margin-top:14px;font-size:1.08rem}
.cta-row{margin-top:26px;display:flex;gap:12px;flex-wrap:wrap}
.btn{font:600 .98rem Mukta,sans-serif;background:var(--g);color:#fff;border:0;border-radius:10px;padding:11px 22px;cursor:pointer;text-decoration:none;display:inline-flex;align-items:center;gap:8px}
.btn.red{background:var(--r)}.btn.ghost{background:transparent;border:1px solid rgba(255,255,255,.35);color:#fff}
.strip-wrap{display:flex;justify-content:center}
.strip{display:grid;grid-template-columns:repeat(3,64px);gap:14px;padding:20px;background:linear-gradient(145deg,#f3f6f7,#c8d3d6,#e8eeef);border-radius:20px;transform:rotate(3deg);box-shadow:0 24px 50px rgba(0,0,0,.32)}
.strip button{height:64px;border-radius:50%;border:4px solid rgba(255,255,255,.65);background:linear-gradient(95deg,var(--r) 49%,#f0a435 51%);cursor:pointer;transition:.18s}
.strip button.pop{background:#8b989d;box-shadow:inset 0 6px 12px rgba(0,0,0,.35);transform:scale(.9)}
.ecg{width:100%;height:56px;display:block}.ecg path{fill:none;stroke:#4cd99c;stroke-width:2.5;stroke-dasharray:280 1320;animation:run 4s linear infinite}
@keyframes run{from{stroke-dashoffset:1600}to{stroke-dashoffset:0}}
@media(prefers-reduced-motion:reduce){.ecg path{stroke-dasharray:none;animation:none}}
main{max-width:1160px;margin:0 auto;padding:48px 5vw}
section{margin-bottom:56px}h2{color:var(--d);font-size:1.75rem;margin-bottom:16px}
.controls{display:flex;gap:12px;flex-wrap:wrap;align-items:center;margin-bottom:16px}
input,textarea,select{font:inherit;width:100%;padding:10px 14px;border:1px solid var(--l);border-radius:10px;background:#fff;color:var(--i)}
.search-input{max-width:460px}
.chips{display:flex;gap:6px;background:#e3eee8;padding:4px;border-radius:10px}
.chips button{border:0;background:transparent;color:var(--mut);border-radius:7px;padding:6px 14px;font:600 .9rem Mukta,sans-serif;cursor:pointer}
.chips button.on{background:#fff;color:var(--d);box-shadow:0 1px 3px rgba(0,0,0,.08)}
.meta{font-size:.9rem;color:var(--mut);margin-bottom:20px;font-variant-numeric:tabular-nums}
.meds{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:18px}
.med{background:#fff;border:1px solid var(--l);border-radius:14px;padding:20px;display:flex;flex-direction:column;gap:10px}
.med-top{display:flex;justify-content:space-between;font-size:.82rem;font-weight:600}
.in-txt{color:var(--g)}.out-txt{color:var(--r)}.rx-txt{color:#8a5300}
.med h3{font-size:1.15rem;color:var(--d)}
.dl{border-top:1px solid #ebf2ee;padding-top:10px;font-size:.92rem;color:var(--mut);display:grid;gap:4px}
.dl strong{color:var(--i);font-weight:600}
.price{margin-top:auto;border-top:1px solid #ebf2ee;padding-top:10px;display:flex;justify-content:space-between;font-family:"JetBrains Mono",monospace;font-size:.88rem;color:var(--d)}
.info{background:#fff;border:1px solid var(--l);border-radius:16px;padding:28px;display:grid;gap:24px;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));white-space:pre-line}
.info h3{font-size:.95rem;color:var(--g);margin-bottom:6px}
.info img{width:108px;height:128px;object-fit:cover;border-radius:10px;margin-bottom:8px;border:1px solid var(--l)}
.contact-row{display:flex;gap:12px;flex-wrap:wrap}
footer{background:var(--d);color:#d7ebe2;padding:28px 5vw;font-size:.92rem}
.disclaimer{margin-top:20px;font-size:.88rem;color:var(--mut)}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:14px;margin-bottom:16px}
label{display:flex;flex-direction:column;gap:4px;font-size:.92rem;font-weight:600;color:var(--d)}
label.chk{flex-direction:row;align-items:center;gap:8px;font-weight:500}label.chk input{width:auto}
.scroll{overflow:auto;border:1px solid var(--l);border-radius:12px;background:#fff}
table{width:100%;border-collapse:collapse}th,td{border-bottom:1px solid #e6f0eb;padding:8px;text-align:left;font-size:.9rem}th{background:#f5faf7;color:var(--d)}
#poster{background:#fff;border:6px solid var(--g);border-radius:20px;padding:24px;max-width:360px;text-align:center;margin-top:16px}#poster svg{width:100%;height:auto;margin:12px 0}
@media print{body *{visibility:hidden}#poster,#poster *{visibility:visible}#poster{position:fixed;inset:0;margin:auto;height:fit-content}}`;

export function buildStorefrontHtml(payload: StandaloneExportData): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${payload.name.replace(/</g, '&lt;')}</title>
<link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@600;700&family=JetBrains+Mono:wght@400;500&family=Mukta:wght@400;600;700&display=swap" rel="stylesheet">
<style>${SHARED_STANDALONE_CSS}</style></head><body>
<nav><a class="brand" href="#"><span class="cross"></span><span id="nm"></span></a>
<div class="links"><a href="#dawa">Medicines</a><a href="#dukan">Shop details</a><a href="#sampark">Contact</a></div></nav>
<div class="note" id="demo" hidden>This is sample information. Real shop details are yet to be added.</div>
<header><div class="hero"><div><h1 id="title"></h1><p>Search any medicine to check stock availability, salt composition, and general use before visiting the counter.</p>
<div class="cta-row"><a class="btn red" href="#dawa">Search medicines</a><a class="btn ghost" id="dir-top" href="#sampark">Get directions</a></div></div>
<div class="strip-wrap"><div class="strip" aria-label="Interactive medicine strip"></div></div></div>
<svg class="ecg" viewBox="0 0 1400 56" preserveAspectRatio="none"><path d="M0 32H400l20-20 25 40 25-48 25 28H900l20-20 25 40 25-48 25 28H1400"/></svg></header>
<main>
<section id="dawa"><h2>Medicines</h2>
<div class="controls"><input id="q" class="search-input" placeholder="Search medicine name, salt, brand, or use" aria-label="Search medicine">
<div class="chips"><button class="on" data-f="all">All</button><button data-f="in">In stock</button><button data-f="out">Out of stock</button><button data-f="rx">Rx required</button></div></div>
<p class="meta" id="upd"></p><div class="meds" id="list"></div>
<p class="disclaimer">Medicine information is for general understanding only. Always take medicines on the advice of a registered doctor or pharmacist.</p></section>
<section id="dukan"><h2>Shop details &amp; licences</h2><div class="info" id="info"></div></section>
<section id="sampark"><h2>Contact us</h2><div class="contact-row" id="contact"></div></section>
</main><footer id="foot"></footer>
<script>window.SHOP=${safeJsonScript(payload)};</script>
<script>const S=window.SHOP,$=s=>document.querySelector(s),esc=v=>String(v??"").replace(/[&<>"']/g,c=>"&#"+c.charCodeAt(0)+";");
document.title=S.name;$("#nm").textContent=$("#title").textContent=S.name;$("#demo").hidden=!S.demo;
$(".strip").innerHTML='<button type="button" aria-label="Capsule"></button>'.repeat(9);
$(".strip").onclick=e=>e.target.matches("button")&&e.target.classList.toggle("pop");
const maps="https://maps.google.com/?q="+encodeURIComponent(S.name+" "+S.address);$("#dir-top").href=maps;
let f="all";
function draw(){const q=$("#q").value.trim().toLowerCase();
const m=(S.medicines||[]).filter(x=>{const hay=[x.name,x.generic,x.brand,x.maker,x.use].join(" ").toLowerCase();
const matchF=f=="all"?true:f=="in"?Number(x.qty)>0:f=="out"?Number(x.qty)<=0:x.rx=="Yes";
return hay.includes(q)&&matchF});
const inStock=(S.medicines||[]).filter(x=>Number(x.qty)>0).length;
$("#upd").textContent=m.length+" shown · "+inStock+" in stock · Last updated: "+(S.updated||"not yet");
$("#list").innerHTML=m.map(x=>{const qty=Number(x.qty)||0;return '<article class="med"><div class="med-top"><span class="'+(qty>0?'in-txt':'out-txt')+'">'+(qty>0?'In stock · '+esc(qty)+' units':'Out of stock')+'</span>'+(x.rx=="Yes"?'<span class="rx-txt">Rx required</span>':'')+'</div><h3>'+esc(x.name)+'</h3><div class="dl"><div><strong>Salt:</strong> '+esc(x.generic||"—")+'</div><div><strong>Brand:</strong> '+esc(x.brand||"—")+'</div><div><strong>Company:</strong> '+esc(x.maker||"—")+'</div><div><strong>Use:</strong> '+esc(x.use||"—")+'</div></div><div class="price"><span>MRP '+(x.mrp?'₹'+esc(x.mrp):'—')+'</span>'+(S.hospital?'<span>PTR '+(x.ptr?'₹'+esc(x.ptr):'—')+' · PTC '+(x.ptc?'₹'+esc(x.ptc):'—')+'</span>':'')+'</div></article>'}).join("")||'<p style="color:#466159">No matching medicine found. Please ask at the shop counter.</p>'}
$("#q").oninput=draw;document.querySelectorAll(".chips button").forEach(b=>b.onclick=()=>{f=b.dataset.f;document.querySelectorAll(".chips button").forEach(c=>c.classList.toggle("on",c==b));draw()});draw();
const box=(h,t)=>t?'<div><h3>'+h+'</h3>'+esc(t)+'</div>':"";
$("#info").innerHTML=box("Drug licence",S.licences)+box("Licence holder",S.owner)+'<div><h3>Pharmacist</h3>'+(S.photo&&S.consent?'<img src="'+esc(S.photo)+'" alt="Pharmacist"><br>':"")+esc(S.pharmacist)+'\\nReg. no.: '+esc(S.regno)+'</div>'+box("Address",S.address)+box("Opening hours",S.hours)+box("GSTIN",S.gst);
const ph=(S.phone||"").replace(/\\D/g,""),wa=(S.whatsapp||"").replace(/\\D/g,"");
$("#contact").innerHTML=(ph?'<a class="btn" href="tel:'+ph+'">Call '+esc(S.phone)+'</a>':"")+(wa?'<a class="btn" href="https://wa.me/'+(wa.length==10?"91"+wa:wa)+'">WhatsApp</a>':"")+'<a class="btn red" href="'+maps+'">Get directions</a>';
$("#foot").textContent=S.name+(S.address?", "+S.address:"");</script></body></html>`;
}

export function buildStandaloneAdminHtml(payload: StandaloneExportData, qrInlineSvg: string): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Shop Owner Panel — ${payload.name.replace(/</g, '&lt;')}</title>
<link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@600;700&family=JetBrains+Mono:wght@400;500&family=Mukta:wght@400;600;700&display=swap" rel="stylesheet">
<style>${SHARED_STANDALONE_CSS}</style></head><body>
<nav><a class="brand" href="#"><span class="cross"></span><span>Shop owner panel</span></a>
<div class="links"><a href="#a">Shop details</a><a href="#b">Medicines</a><a href="#c">QR poster</a></div>
<button class="btn red" id="save">Download website</button></nav>
<div class="note">After editing, click "Download website" and upload the new medical-store.html file to your hosting.</div>
<main>
<section id="a"><h2>Shop details</h2><div class="grid" id="form"></div>
<label>Pharmacist photo <input type="file" id="photo" accept="image/*"></label></section>
<section id="b"><h2>Medicines</h2><div class="cta-row" style="margin-bottom:14px">
<button class="btn" id="add">Add medicine</button><button class="btn" id="exp">Download CSV</button></div>
<p style="margin-bottom:12px;color:#466159">Upload full stock from a UTF-8 CSV file (replaces current list): <input type="file" id="imp" accept=".csv" style="width:auto"></p>
<div class="scroll"><table id="tb"></table></div></section>
<section id="c"><h2>QR poster</h2><button class="btn" id="pr">Print poster</button>
<div id="poster"><h2 id="pn"></h2><p>Scan for medicines and shop details</p>${qrInlineSvg}<p id="pa" style="font-size:.88rem;color:#466159"></p></div></section>
</main>
<script>window.SHOP=${safeJsonScript(payload)};</script>
<script>const $=s=>document.querySelector(s),esc=v=>String(v??"").replace(/[&<>"']/g,c=>"&#"+c.charCodeAt(0)+";");
let S=window.SHOP;try{S=JSON.parse(localStorage.getItem("meddesk_standalone_admin"))||S}catch(e){}
const keep=()=>{try{localStorage.setItem("meddesk_standalone_admin",JSON.stringify(S))}catch(e){}};
const F={name:"Shop name",owner:"Licence holder",address:"Shop address",phone:"Phone",whatsapp:"WhatsApp",hours:"Opening hours",gst:"GSTIN",licences:"Drug licences",pharmacist:"Pharmacist name",regno:"Registration number"};
const K=["name","generic","brand","maker","use","qty","mrp","ptr","ptc","rx"],H=["Medicine","Salt","Brand","Company","Use","Quantity","MRP","PTR","PTC","Prescription (Yes/No)"];
function draw(){$("#form").innerHTML=Object.entries(F).map(([k,l])=>'<label>'+l+(k=="licences"?'<textarea data-k="'+k+'">'+esc(S[k])+'</textarea>':'<input data-k="'+k+'" value="'+esc(S[k])+'">')+'</label>').join("")+[["consent","Pharmacist agreed to show photo"],["hospital","Hospital pharmacy (show PTR/PTC)"],["demo","Show sample info banner"]].map(([k,l])=>'<label class="chk"><input type="checkbox" data-k="'+k+'" '+(S[k]?"checked":"")+'>'+l+'</label>').join("");
$("#tb").innerHTML="<tr>"+H.map(h=>"<th>"+h+"</th>").join("")+"<th></th></tr>"+S.medicines.map((m,i)=>"<tr>"+K.map(k=>'<td><input data-i="'+i+'" data-m="'+k+'" value="'+esc(m[k])+'" style="min-width:'+(k=="use"?160:84)+'px"></td>').join("")+'<td><button class="btn red" data-del="'+i+'">Delete</button></td></tr>').join("");
$("#pn").textContent=S.name;$("#pa").textContent=S.address}
const stamp=()=>S.updated=new Date().toLocaleDateString("en-IN",{dateStyle:"medium"});
document.addEventListener("input",e=>{const d=e.target.dataset;if(d.k)S[d.k]=e.target.type=="checkbox"?e.target.checked:e.target.value;else if(d.m){S.medicines[d.i][d.m]=e.target.value;stamp()}else return;keep()});
document.addEventListener("click",e=>{const i=e.target.dataset.del;if(i!=null){S.medicines.splice(i,1);stamp();keep();draw()}});
$("#add").onclick=()=>{S.medicines.unshift({name:"",generic:"",brand:"",maker:"",use:"",qty:0,mrp:"",ptr:"",ptc:"",rx:"No"});stamp();keep();draw()};
function dl(n,t){const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([t],{type:"text/plain;charset=utf-8"}));a.download=n;a.click()}
$("#save").onclick=()=>dl("medical-store-data.json",JSON.stringify(S,null,2));
$("#exp").onclick=()=>dl("stock.csv","\\ufeff"+[H,...S.medicines.map(m=>K.map(k=>m[k]))].map(r=>r.map(v=>'"'+String(v??"").replace(/"/g,'""')+'"').join(",")).join("\\r\\n"));
$("#photo").onchange=e=>{const f=e.target.files[0];if(!f)return;const im=new Image();im.onload=()=>{const c=document.createElement("canvas");c.width=260;c.height=Math.round(260*im.height/im.width);c.getContext("2d").drawImage(im,0,0,c.width,c.height);S.photo=c.toDataURL("image/jpeg",.78);keep()};im.src=URL.createObjectURL(f)};
$("#pr").onclick=()=>print();draw();</script></body></html>`;
}

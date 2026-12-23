{
/* ---------- original invoice files (PDF, photo, e-invoice), kept on this device only ---------- */
const DocDB=(()=>{let db;
 const open=()=>db||(db=new Promise((r,j)=>{const q=indexedDB.open("diazcomptabilite-docs",1);q.onupgradeneeded=()=>q.result.createObjectStore("d");q.onsuccess=()=>r(q.result);q.onerror=()=>j(q.error)}));
 const go=async(m,f)=>{const d=await open();return new Promise((r,j)=>{const q=f(d.transaction("d",m).objectStore("d"));q.onsuccess=()=>r(q.result);q.onerror=()=>j(q.error)})};
 return{put:(id,v)=>go("readwrite",s=>s.put(v,id)),get:id=>go("readonly",s=>s.get(id)),keys:()=>go("readonly",s=>s.getAllKeys()),del:id=>go("readwrite",s=>s.delete(id))};
})();
const hasDoc=new Set();
// invoices whose file is on the other device (the PC), fetched over Wi-Fi when opened
let remoteDocs=new Set();try{remoteDocs=new Set(JSON.parse(localStorage.getItem("diazcomptabilite.remoteDocs")||"[]"))}catch(e){}
let fetchRemoteDoc=null;
// invoices whose file is in Google Drive
let driveDocs=new Set();try{driveDocs=new Set(JSON.parse(localStorage.getItem("diazcomptabilite.driveDocs")||"[]"))}catch(e){}
let driveGet=null;
const blob64=b=>new Promise((r,j)=>{const f=new FileReader();f.onload=()=>r(String(f.result).split(",")[1]||"");f.onerror=j;f.readAsDataURL(b)});
async function docWire(d){return d.text!=null?{name:d.name,type:d.type,text:d.text}:{name:d.name,type:d.type,b64:await blob64(d.blob)}}
function docUnwire(w){return w.text!=null?{name:w.name,type:w.type,text:w.text}:{name:w.name,type:w.type,blob:new Blob([Uint8Array.from(atob(w.b64),c=>c.charCodeAt(0))],{type:w.type})}}
async function keepDoc(id,doc,fromDrive){try{await DocDB.put(id,doc);hasDoc.add(id);if(!fromDrive)driveSoon()}catch(e){}}
const docBtn=id=>hasDoc.has(id)||remoteDocs.has(id)||driveDocs.has(id)?`<button type="button" class="mini doc" data-doc="${id}">${esc(t("docBtn"))}</button> `:"";
let scanDoc=null;
const badName=v=>/^-+\s*page\s*\d+/i.test(String(v||"").trim());
const CATS=[
 {id:"office",d:100,v:100},{id:"it",d:100,v:100,pro:86},{id:"telecom",d:100,v:100,pro:75},{id:"internet",d:100,v:100,pro:80},{id:"resto",d:69,v:0},
 {id:"recep",d:50,v:0},{id:"gift",d:50,v:100},{id:"car",d:"car",v:50},{id:"van",d:100,v:100},{id:"travel",d:100,v:100},{id:"hotel",d:100,v:100},
 {id:"train",d:100,v:100,pro:88},{id:"fees",d:100,v:100},{id:"workwear",d:100,v:100},{id:"home",d:100,v:100,pro:20},{id:"subcon",d:100,v:100},{id:"sector",d:100,v:100},{id:"social",d:100,v:0},{id:"pension",d:0,v:0},{id:"rent",d:0,v:0},{id:"private",d:0,v:0}
];
const catN=id=>I18N.cat(id,0),catS=id=>I18N.cat(id,1),catT=id=>I18N.cat(id,2);
const $=id=>document.getElementById(id);
// formatters are built once (building one per number or date made long lists slow)
const NF2=new Intl.NumberFormat("nl-BE",{minimumFractionDigits:2,maximumFractionDigits:2}),NF0=new Intl.NumberFormat("nl-BE");
const eur=x=>(x<0?"−":"")+"€"+NF2.format(Math.abs(Math.round((x||0)*100)/100));
const eur0=x=>(Math.round(x||0)<0?"−":"")+"€"+NF0.format(Math.abs(Math.round(x||0)));
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const today=()=>new Date().toLocaleDateString("sv-SE");
let DF=null,DFl="",DFc=new Map();
const fmtD=d=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(d||""))return d||"";
 if(DFl!==I18N.locale){DFl=I18N.locale;DF=new Intl.DateTimeFormat(DFl,{day:"numeric",month:"short",year:"numeric"});DFc=new Map()}
 let r=DFc.get(d);if(r===undefined){r=DF.format(new Date(d+"T12:00:00"));DFc.set(d,r)}return r};
const KEY="diazcomptabilite.v1";
const SET_KEYS=["company","vatStatus","carType","carCustom","communal","apiKey","model","engine","myVat","platiUrl","homeM2","homeM2T","homePct","telPct","netPct","carPro"];
let st={set:{homeM2:"",homeM2T:"",homePct:"15",telPct:"75",netPct:"80",carPro:"100",platiUrl:"",myVat:"",vatStatus:"reg",carType:"100",carCustom:75,rate:"0.50",apiKey:"",model:"claude-sonnet-5-5",engine:"auto",year:String(new Date().getFullYear())},items:[],income:[],del:{},setU:0};
try{const s=JSON.parse(localStorage.getItem(KEY));if(s&&s.items)st={set:{...st.set,...s.set},items:s.items,income:s.income||[],del:s.del||{},setU:s.setU||0,plati:s.plati,tax:s.tax,priv:s.priv}}catch(e){}
st.items.forEach((x,i)=>{if(!x.id)x.id=Date.now()-i});
// new year: if you were looking at last year (the year it was), move on to the new year by itself; nothing is deleted
try{const cy=String(new Date().getFullYear()),seen=localStorage.getItem("diazcomptabilite.yearSeen");if(seen&&seen!==cy&&st.set.year===seen)st.set.year=cy;localStorage.setItem("diazcomptabilite.yearSeen",cy)}catch(e){}
const saveRaw=()=>{try{localStorage.setItem(KEY,JSON.stringify(st))}catch(e){}};
let syncSoon=()=>{},nasSoon=()=>{},driveSoon=()=>{};
const save=()=>{saveRaw();syncSoon();nasSoon();driveSoon()};

/* ---------- rules ---------- */
const clampP=(v,d)=>{v=parseFloat(String(v??"").replace(",","."));return isFinite(v)?Math.max(0,Math.min(100,Math.round(v))):d};
function homePct(){const a=parseFloat(st.set.homeM2),b=parseFloat(st.set.homeM2T);return a>0&&b>0?Math.min(100,Math.round(a/b*100)):clampP(st.set.homePct,15)}
function catPro(c){c=typeof c==="string"?CATS.find(x=>x.id===c):c;if(!c)return 100;return c.id==="home"?homePct():c.id==="telecom"?clampP(st.set.telPct,75):c.id==="internet"?clampP(st.set.netPct,80):c.id==="car"?clampP(st.set.carPro,100):(c.pro||100)}
// utility, rent and home-insurance bills belong to the home office, not to office or car
const HOME_RE=/vivaqua|hydrobru|\bswde\b|watergroep|farys|\bpidpa\b|\bcile\b|\binasep\b|\bengie\b|luminus|sibelga|fluvius|\bores\b|eneco|mega energ|bolt energ|octa\+ energ|totalenergies power|lampiris|\bessent\b|(é|e)lectricit(é|e)|elektriciteit|gaz naturel|aardgas|distribution d.eau|drinkwater|consommation d.eau|waterverbruik|assurance habitation|woningverzekering|brandverzekering|pr(é|e)compte immobilier/i;
// e-mailed invoices: a few suppliers and words decide the category before the general rules
const RENT_RE=/\bloyer\b|huurprijs|\bhuur\b|bail de location|huurcontract/i;
const NET_RE=/internet|\bclic\b|fibre|fiber|\bbox\b|modem|wi-?fi|broadband|vdsl|\bone\b.*telenet/i, MOB_RE=/mobile|mobiel|gsm|t(é|e)l(é|e)phonie mobile|sim\b|forfait/i;
const TRAIN_RE=/formation|opleiding|cursus|\bcours\b|training|s(é|e)minaire|seminarie|workshop|certificat/i;
const SECTOR_RE=/buildwise|wtcb|\bcstc\b|constructiv|\bunizo\b|\bucm\b|embuild|confederatie bouw|conf(é|e)d(é|e)ration construction/i;
// health insurance funds (mutualité) are private: the user keeps them in Expenses only to see what they cost
const MUT_RE=/partenamut|mutualit(é|e)|mutualiteit|ziekenfonds|solidaris|\bhelan\b|mutualité chrétienne|christelijke mutualiteit/i;
function pickCat(txt,fb){txt=String(txt||"");if(MUT_RE.test(txt))return"private";
 if(RENT_RE.test(txt))return"rent";if(HOME_RE.test(txt))return"home";if(SECTOR_RE.test(txt))return"sector";
 const c=fb||AcParse.classify(txt)||"office";
 if(c==="telecom"&&NET_RE.test(txt)&&!MOB_RE.test(txt))return"internet";
 if(c==="office"&&TRAIN_RE.test(txt))return"train";
 return c}
function carPct(){return st.set.carType==="custom"?Math.max(0,Math.min(120,+st.set.carCustom||0)):+st.set.carType}
function calc(it){
 const c=CATS.find(x=>x.id===it.cat)||CATS[0];
 const total=+it.total||0,vat=Math.min(+it.vat||0,total),pro=Math.max(0,Math.min(100,+it.pro||0))/100;
 const ded=(c.d==="car"?carPct():c.d)/100;
 let vatPct=c.v/100;
 if(c.id==="gift"&&(total-vat)>50&&it.small===false)vatPct=0; // the €50 limit is per gift: unticked "small gifts" = one gift over €50
 let vatBack=0,base=total;
 if(st.set.vatStatus==="reg"){vatBack=c.id==="car"?vat*Math.min(vatPct,pro):c.id==="telecom"||c.id==="internet"?vat*Math.min(.75,pro):vat*vatPct*pro;base=total-vatBack}
 const dedAmt=base*pro*ded;
 return{dedAmt,vatBack,ded:ded*100,c};
}
const net=x=>(+x.total||0)-(+x.vat||0);
/* ---------- paid / unpaid ---------- */
const isPaid=x=>x.paid!==false;
const addDays=(d,n)=>{const x=new Date(d+"T12:00:00");x.setDate(x.getDate()+n);return x.toLocaleDateString("sv-SE")};
const dueOf=x=>x.due||(/^\d{4}-\d{2}-\d{2}$/.test(x.date||"")?addDays(x.date,30):"");
const overdue=x=>{const d=dueOf(x);return d?Math.round((new Date(today()+"T12:00:00")-new Date(d+"T12:00:00"))/864e5):0};
function payChip(m,x){
 let label,cls;
 if(isPaid(x)){label=t("stPaid");cls="inc"}
 else{const o=overdue(x);if(o>0){label=t("stOverdue",{n:o});cls="bad"}else if(o===0){label=t("stDueToday");cls="warn"}else{label=t("stDueIn",{n:-o});cls="warn"}}
 return`<button type="button" class="chip ${cls}" data-pay="${m}" data-id="${x.id}" title="${esc(t(isPaid(x)?"markUnpaid":"markPaid"))}">${esc(label)}</button>`;
}
const payOk=(x,v)=>!v||(v==="paid"?isPaid(x):v==="unpaid"?!isPaid(x):!isPaid(x)&&overdue(x)>0);
function badges(){
 const e=st.items.filter(x=>!isPaid(x)&&overdue(x)>0).length,i=st.income.filter(x=>!isPaid(x)&&overdue(x)>0).length;
 const pl=platiOpen().length,tx=taxOver(),sc=socOver();
 const nb=(id,n)=>{$(id).hidden=!n;$(id).textContent=n};
 nb("nbP",pl);nb("nbP2",pl);for(const [k,n] of [["nbED",e],["nbID",i],["nbPD",pl],["nbTD",tx],["nbSD",sc]])if($(k))nb(k,n);nb("nbT",tx);nb("nbT2",tx);nb("nbS",sc);nb("nbS2",sc);nb("nbM",pl+tx+sc);
 $("nbE").hidden=!e;$("nbE").textContent=e;$("nbI").hidden=!i;$("nbI").textContent=i;
}

/* ---------- language ---------- */
function langOpts(){return I18N.langs.map(l=>`<option value="${l}">${I18N.names[l]}</option>`).join("")}
for(const id of ["lang","langTop"]){$(id).innerHTML=langOpts();$(id).value=I18N.lang;$(id).addEventListener("change",e=>setLang(e.target.value))}
// light / dark / follow the system — this device only
try{$("theme").value=localStorage.getItem("diazcomptabilite.theme")||"auto"}catch(e){}
function setTheme(v){try{localStorage.setItem("diazcomptabilite.theme",v)}catch(x){}$("theme").value=v;$("themeBtn").textContent={auto:"◐",light:"☀",dark:"☾"}[v];
 if(v==="auto")delete document.documentElement.dataset.theme;else document.documentElement.dataset.theme=v;if(view==="home")home()}
$("theme").addEventListener("change",e=>setTheme(e.target.value));
$("themeBtn").addEventListener("click",()=>setTheme({auto:"light",light:"dark",dark:"auto"}[$("theme").value]||"auto"));
$("themeBtn").textContent={auto:"◐",light:"☀",dark:"☾"}[$("theme").value]||"◐";
/* your company name and picture (synced to your other devices) */
// a cut-out is cropped to the person (empty transparent edges removed), so every picture fills the same space
function trimCut(c){const w=c.width,h=c.height,px=c.getContext("2d").getImageData(0,0,w,h).data;let x0=w,y0=h,x1=-1,y1=-1;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(px[(y*w+x)*4+3]>16){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}
 if(x1<0)return c.toDataURL("image/webp",0.86);const o=document.createElement("canvas");o.width=x1-x0+1;o.height=y1-y0+1;
 o.getContext("2d").drawImage(c,x0,y0,o.width,o.height,0,0,o.width,o.height);let u=o.toDataURL("image/webp",0.86);if(!u.startsWith("data:image/webp"))u=o.toDataURL("image/png");return u}
// pictures added before this existed: crop them once
async function trimOld(){if(!st.set.avatar||!st.set.avatarCut||st.set.avatarTrim)return;try{const im=new Image();im.src=st.set.avatar;await im.decode();
 const c=document.createElement("canvas");c.width=im.naturalWidth;c.height=im.naturalHeight;c.getContext("2d").drawImage(im,0,0);
 st.set.avatar=trimCut(c);st.set.avatarTrim=1;st.setU=Date.now();save();applyProfile()}catch(e){}}
function applyProfile(){
 const a=st.set.avatar||"",photo=!!a&&!st.set.avatarCut;
 for(const im of document.querySelectorAll(".orb-me,#profImg"))im.src=a||"img/me-big.webp";
 $("meHeadImg").src=a||"img/me-head.webp";$("meHeadImg").style.objectFit=a?"cover":"";
 document.querySelector(".orb-me").classList.toggle("photo",photo);$("profPic").classList.toggle("photo",photo);
 $("avReset").hidden=!a;$("coSide").textContent=st.set.company||"";trimOld();
}
$("company").addEventListener("input",()=>{$("coSide").textContent=$("company").value.trim()});
$("avFile").addEventListener("change",async e=>{
 const f=e.target.files[0];e.target.value="";if(!f)return;const msg=$("avMsg");msg.hidden=false;
 try{
  const bm=await createImageBitmap(f),k=Math.min(1,720/Math.max(bm.width,bm.height)),w=Math.round(bm.width*k),h=Math.round(bm.height*k);
  const c=document.createElement("canvas");c.width=w;c.height=h;const g=c.getContext("2d");g.drawImage(bm,0,0,w,h);
  // a cut-out (transparent background) floats over the circle; any other picture is shown as a round photo
  const px=g.getImageData(0,0,w,h).data,at=(x,y)=>px[(y*w+x)*4+3];let clear=0,n=0;
  for(let x=0;x<w;x+=Math.max(1,w>>5)){n+=2;if(at(x,0)<20)clear++;if(at(x,Math.min(h-1,4))<20)clear++}
  for(let y=0;y<h;y+=Math.max(1,h>>5)){n+=2;if(at(0,y)<20)clear++;if(at(w-1,y)<20)clear++}
  const cut=clear/n>0.6;
  let url=cut?trimCut(c):c.toDataURL("image/webp",0.86);if(!url.startsWith("data:image/webp"))url=c.toDataURL(cut?"image/png":"image/jpeg",0.86);
  if(url.length>900000)throw new Error("big");
  st.set.avatar=url;st.set.avatarCut=cut;st.set.avatarTrim=1;st.setU=Date.now();save();applyProfile();
  msg.textContent=t(cut?"avOkCut":"avOkPhoto")+(Math.min(bm.width,bm.height)<400?" "+t("avSmall"):"");
 }catch(err){msg.textContent=t("avBad")}
});
$("avReset").addEventListener("click",()=>{delete st.set.avatar;delete st.set.avatarCut;st.setU=Date.now();save();applyProfile();$("avMsg").hidden=true});
/* silky light ribbons for the night themes: each ribbon is many thin strands between two curves that cross, so it looks twisted */
(function ribbons(){
 const R=[ // [edge A, edge B, strength]
  [[-150,330,380,60,900,560,1750,150],[-150,150,460,500,1020,60,1750,300],1],
  [[-150,880,520,560,1020,950,1750,600],[-150,690,420,1000,1120,520,1750,800],1],
  [[1060,-100,1540,260,1220,660,1750,950],[1280,-100,1330,400,1650,520,1720,1100],.8],
  [[-120,-120,300,220,120,640,-120,1120],[120,-120,-80,320,380,700,260,1120],.75],
  [[150,1100,620,720,1020,520,1750,430],[260,1100,720,860,1140,360,1750,580],.45]];
 const lerp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t),d=p=>`M${p[0]},${p[1]} C${p[2]},${p[3]} ${p[4]},${p[5]} ${p[6]},${p[7]}`;
 let defs="",g="";
 R.forEach(([A,B,k],r)=>{
  const id="rg"+r;defs+=`<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${A[0]}" y1="${A[1]}" x2="${A[6]}" y2="${A[7]}"><stop offset="0" style="stop-color:var(--rib1);stop-opacity:0"/><stop offset=".28" style="stop-color:var(--rib1);stop-opacity:${.7*k}"/><stop offset=".6" style="stop-color:var(--rib2);stop-opacity:${k}"/><stop offset=".85" style="stop-color:var(--rib2);stop-opacity:${.5*k}"/><stop offset="1" style="stop-color:var(--rib2);stop-opacity:0"/></linearGradient>`;
  g+=`<path d="${d(lerp(A,B,.5))}" stroke="url(#${id})" stroke-width="150" fill="none" opacity="${.13*k}" filter="url(#bl)"/>`;
  g+=`<path d="${d(lerp(A,B,.15))}" stroke="url(#${id})" stroke-width="18" fill="none" opacity="${.30*k}" filter="url(#bs)"/>`;
  for(let i=0;i<=56;i++){const t=i/56,o=Math.min(1,(.1+.6*Math.pow(Math.sin(Math.PI*t),.7))*k*(i%9?1:1.4));g+=`<path d="${d(lerp(A,B,t))}" stroke="url(#${id})" stroke-width="${i%7?0.6:1.2}" fill="none" opacity="${o.toFixed(2)}"/>`}
 });
 $("bgfx").innerHTML=`<svg viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice"><defs>${defs}<filter id="bl" filterUnits="userSpaceOnUse" x="-300" y="-300" width="2200" height="1600"><feGaussianBlur stdDeviation="26"/></filter><filter id="bs" filterUnits="userSpaceOnUse" x="-300" y="-300" width="2200" height="1600"><feGaussianBlur stdDeviation="7"/></filter></defs>${g}</svg>`;
})();
/* clock on Home (big screens): "desk" = like a desktop widget, "cal" = calendar page; this device only */
function clockTick(){const el=$("clock");if(!el)return;let k="desk";try{k=localStorage.getItem("diazcomptabilite.clock")||"desk"}catch(e){}
 if(k==="none"||view!=="home"){el.innerHTML="";return}
 const d=new Date(),L=I18N.locale,mo=d.toLocaleDateString(L,{month:"long"}),wd=d.toLocaleDateString(L,{weekday:"long"}),cap=x=>x.charAt(0).toUpperCase()+x.slice(1);
 const tm=d.toLocaleTimeString(L,{hour:"2-digit",minute:"2-digit"});
 el.innerHTML=k==="cal"
  ?`<div class="ck3"><div class="pg"><b>${esc(d.toLocaleDateString(L,{month:"short"}).replace(".","").toUpperCase())}</b><strong>${d.getDate()}</strong><small>${esc(wd)}</small></div><div><div class="tt">${esc(tm)}</div><div class="yy">${d.getFullYear()}</div></div></div>`
  :`<div class="ck1"><span class="m">${esc(mo.toUpperCase())}</span><span class="d">${d.getDate()}</span><span class="w">${esc(cap(wd))}</span><span class="t">${esc(tm)}</span></div>`}
setInterval(clockTick,10000);
try{$("clockSel").value=localStorage.getItem("diazcomptabilite.clock")||"desk"}catch(e){}
$("clockSel").addEventListener("change",e=>{try{localStorage.setItem("diazcomptabilite.clock",e.target.value)}catch(x){}clockTick()});
/* colour theme: this device only */
const PALS=[["blue", "#4f7cff", "#9b7bff", "#e6eaf2"], ["violet", "#8b5cf6", "#c084fc", "#efeafb"], ["green", "#16a34a", "#4ade80", "#e8f3ec"], ["orange", "#f97316", "#fb923c", "#fbefe6"], ["pink", "#e11d74", "#f472b6", "#fbe8f0"], ["teal", "#0d9488", "#2dd4bf", "#e2f3f1"], ["gold", "#c2780a", "#f59e0b", "#f8efe1"], ["steel", "#2f6aa8", "#7aa2c9", "#e8edf3"], ["champagne", "#b8860b", "#e0b354", "#f4ebdd"], ["neon-cyan", "#22d3ee", "#0ea5e9", "#0e1828"], ["neon-purple", "#a855f7", "#7c3aed", "#150e29"], ["neon-orange", "#f59e0b", "#f97316", "#111113"], ["night-gold", "#f5b301", "#ffd25a", "#100f0d"], ["night-green", "#22c55e", "#4ade80", "#0b1710"], ["night-orange", "#ff6a00", "#ff9a3d", "#18191c"]];
function palView(){const cur=document.documentElement.dataset.palette||"blue";
 $("pals").innerHTML=PALS.map(([k,a,b,bg])=>`<button type="button" class="pal${k===cur?" on":""}" data-pal="${k}"><i style="background:linear-gradient(135deg,${bg},${bg} 60%,${a}33)"><b style="background:linear-gradient(90deg,${a},${b})"></b><em style="background:${b}"></em></i>${esc(t("pal_"+k))}</button>`).join("")}
$("pals").addEventListener("click",e=>{const b=e.target.closest("[data-pal]");if(!b)return;const k=b.dataset.pal;
 try{if(k==="blue")localStorage.removeItem("diazcomptabilite.palette");else localStorage.setItem("diazcomptabilite.palette",k)}catch(x){}
 if(k==="blue")delete document.documentElement.dataset.palette;else document.documentElement.dataset.palette=k;palView()});
/* Home on big screens: the six cards around the picture may be taller than planned; keep the row below clear of them */
function fitOrbit(){const k=document.querySelector(".kpis");if(!k)return;k.style.minHeight="";
 if(getComputedStyle(k).display!=="block")return;let m=0;for(const c of k.querySelectorAll(".kpi"))m=Math.max(m,c.offsetTop+c.offsetHeight);k.style.minHeight=(m+40)+"px"}
addEventListener("resize",()=>{if(view==="home")fitOrbit()});
function setLang(l){I18N.set(l);$("lang").value=l;$("langTop").value=l;fillStatic();route()}
function fillStatic(){
 I18N.apply();
 $("cat").innerHTML=CATS.map(c=>`<option value="${c.id}">${esc(catN(c.id))}</option>`).join("");
 const cv=$("eCat").value;$("eCat").innerHTML=`<option value="">${esc(t("allCats"))}</option>`+CATS.map(c=>`<option value="${c.id}">${esc(catS(c.id))}</option>`).join("");$("eCat").value=cv;
 const mo=`<option value="">${esc(t("allMonths"))}</option>`+I18N.months().map((m,i)=>`<option value="${String(i+1).padStart(2,"0")}">${esc(m)}</option>`).join("");
 for(const id of ["eMonth","iMonth"]){const v=$(id).value;$(id).innerHTML=mo;$(id).value=v}
 const so=[["",t("allStatus")],["unpaid",t("stUnpaid")],["over",t("stOverdueF")],["paid",t("stPaid")]].map(([v,l])=>`<option value="${v}">${esc(l)}</option>`).join("");
 for(const id of ["eStatus","iStatus"]){const v=$(id).value;$(id).innerHTML=so;$(id).value=v}
 $("ver").textContent=t("version",{v:window.APP_VERSION||"dev"});
 $("verSide").textContent=t("version",{v:window.APP_VERSION||"dev"});
 if(!$("dropInner").querySelector("img"))$("dropInner").innerHTML=`<b>${esc(t("drop"))}</b><span class="mute">${esc(t("dropSub"))}</span>`;
 fillYears();setMode(mode);
}

/* ---------- year + routing ---------- */
const inYear=d=>st.set.year==="all"||String(d||"").slice(0,4)===st.set.year;
function years(){
 const ys=new Set([String(new Date().getFullYear())]);
 for(const x of [...st.items,...st.income])if(/^\d{4}/.test(x.date||""))ys.add(x.date.slice(0,4));
 return [...ys].sort().reverse();
}
function fillYears(){
 $("year").innerHTML=years().map(y=>`<option>${y}</option>`).join("")+`<option value="all">${esc(t("allYears"))}</option>`;
 if(![...$("year").options].some(o=>o.value===st.set.year))st.set.year=years()[0];
 $("year").value=st.set.year;
}
$("year").addEventListener("change",()=>{st.set.year=$("year").value;save();route()});
const VIEWS=["home","scan","expenses","income","plati","tax","soc","priv","more","settings"];
let view="home",prevView="",navDepth=0;
function route(){
 const h=location.hash.slice(1);view=VIEWS.includes(h)?h:"home";
 for(const v of VIEWS)$("v-"+v).hidden=v!==view;
 $("meSide").classList.toggle("on",view==="settings");
 for(const a of document.querySelectorAll("nav.pills a"))a.classList.toggle("on",a.dataset.v===view||(a.dataset.v==="more"&&["plati","tax","soc","priv","settings"].includes(view)));
 $("title").classList.toggle("home",view==="home");document.body.dataset.view=view;
 for(const a of document.querySelectorAll("#drNav a"))a.classList.toggle("on",a.dataset.v===view);
 navDepth=prevView&&prevView!==view?navDepth+1:navDepth;prevView=view;
 if(view==="home"){const h=new Date().getHours();$("title").textContent=t(h<12?"gm":h<18?"ga":"ge")+" 👋";$("sub").textContent=st.set.company?t("greetSubCo",{c:st.set.company,y:st.set.year==="all"?t("allYears").toLowerCase():st.set.year}):t("greetSub",{y:st.set.year==="all"?t("allYears").toLowerCase():st.set.year});$("sub").hidden=false}
 else{$("title").textContent=t($("v-"+view).dataset.title);$("sub").hidden=true}
 $("year").hidden=["scan","settings","plati","tax","soc","priv","more"].includes(view);
 render();window.scrollTo(0,0);
}
addEventListener("hashchange",route);
/* phone: side menu with every page, and a Back button on each page */
{
 const dr=$("drawer"),nav=$("drNav");
 for(const a of document.querySelectorAll("nav.pills a:not(.onlym)")){const c=a.cloneNode(true);c.classList.remove("xm","on");c.removeAttribute("id");for(const x of c.querySelectorAll("[id]"))x.id=x.id+"D";nav.appendChild(c)}
 const se=document.createElement("a");se.href="#settings";se.dataset.v="settings";se.innerHTML=$("meSide").querySelector("svg").outerHTML+`<span data-i="settings">${esc(t("settings"))}</span>`;nav.appendChild(se);
 const open=()=>{dr.hidden=false;$("verDr").textContent=$("verSide").textContent},close=()=>{dr.hidden=true};
 $("hamb").addEventListener("click",open);$("drClose").addEventListener("click",close);
 dr.addEventListener("click",e=>{if(e.target===dr||e.target.closest("#drNav a"))close()});
 addEventListener("keydown",e=>{if(e.key==="Escape"&&!dr.hidden)close()});
 $("backB").addEventListener("click",()=>{if(navDepth>0){navDepth-=2;history.back()}else location.hash="#home"});
}
function render(){badges();chkBadges();if(view==="home")home();if(view==="expenses")expTable();if(view==="income")incTable();if(view==="settings"){rulesTable();palView()}if(view==="plati"){platiView();platiPull()}if(view==="tax")taxView();if(view==="soc")socView();if(view==="priv")privView()}

/* ---------- home ---------- */
const PAL=[["#8fb0ff","#4f7cff","#3557c7"],["#cdbcff","#9b7bff","#6f50d6"],["#8be3f7","#38bdf8","#1d8fc0"],["#ffadc8","#ff5c8a","#c93c66"],["#8ef0c9","#22c38e","#178f67"],["#ffdc95","#fbbf24","#c48f0f"],["#d5dbe7","#94a3b8","#64748b"]];
/* Belgian personal income tax on your own profit, as a single person (no partner, no children):
   federal brackets − the tax-free allowance (at 25%), plus the municipal surcharge. Indexed amounts:
   income 2025 (tax year 2026) and income 2026 (tax year 2027). */
const PIT={2025:{b:[16320,28800,49840],free:10910},2026:{b:[16720,29510,51070],free:11550}};
// pension saving (épargne-pension) is not an expense: it lowers the tax by 30% up to €1,050, or 25% up to €1,350 (2026)
function pensionRed(y){const a=st.items.filter(x=>x.cat==="pension"&&String(x.date||"").slice(0,4)===String(y)).reduce((s,x)=>s+(+x.total||0),0);
 return r2(a<=0?0:a<=1050?a*.30:Math.max(315,Math.min(a,1350)*.25))}
// how much the estimated tax of year y goes down if `amt` more is deductible (uses the real brackets, so it is right across a bracket edge)
function yearProfit(y,skipId){let inc=0,ded=0;for(const x of st.income)if(String(x.date||"").startsWith(y))inc+=net(x);
 for(const x of st.items)if(String(x.date||"").startsWith(y)&&x.id!==skipId)ded+=calc(x).dedAmt;return inc-ded}
function taxSaved(amt,y,skipId){if(!(amt>0))return 0;y=String(y||new Date().getFullYear());const prof=yearProfit(y,skipId),red=pensionRed(y);
 return Math.max(0,pitEst(prof,+y,red)-pitEst(prof-amt,+y,red))}
function pitEst(profit,y,red=0){
 const P=PIT[y]||PIT[Math.max(...Object.keys(PIT).map(Number))],[a,b,c]=P.b,x=Math.max(0,profit);
 const fed=Math.min(x,a)*.25+Math.max(0,Math.min(x,b)-a)*.40+Math.max(0,Math.min(x,c)-b)*.45+Math.max(0,x-c)*.50;
 const net=Math.max(0,fed-Math.min(x,P.free)*.25-red),com=(+st.set.communal>=0&&st.set.communal!==""&&st.set.communal!=null?+st.set.communal:7)/100;
 return r2(net*(1+com));
}
function oweCards(){
 const I=st.income.filter(x=>!isPaid(x)),E=st.items.filter(x=>!isPaid(x)),PL=platiOpen();
 const TX=taxOpen(),SC=socOpen(String(new Date().getFullYear()));
 $("owe").hidden=false;
 const tTot=st.tax.debts.reduce((a,d)=>a+(+d.total||0),0);
 $("oweTaxA").textContent=eur(TX.a);$("oweTaxN").textContent=t("oweTaxN",{a:eur0(tTot)})+(TX.o?" · "+t("nOverdue",{n:TX.o}):"");$("oweTax").classList.toggle("bad",TX.o>0);
 $("oweSocA").textContent=eur(SC.a);$("oweSocN").textContent=t("nUnpaid",{n:SC.n})+(SC.o?" · "+t("nOverdue",{n:SC.o}):"");$("oweSoc").classList.toggle("bad",SC.o>0);
 $("owePlA").textContent=eur(PL.reduce((a,x)=>a+(+x.s||0),0));$("owePlN").textContent=t("nUnpaid",{n:PL.length});
 const B=monthBudget(curKey());$("oweBudA").textContent=eur(B.left);$("oweBud").classList.toggle("bad",B.left<0);
 $("oweBudN").textContent=t("oweBudN",{i:eur0(B.inc+B.rest),p:eur0(B.paid)});
 const fillC=(L,k)=>{const o=L.filter(x=>overdue(x)>0).length;$(k).hidden=!L.length;$(k).classList.toggle("bad",o>0);
  $(k+"A").textContent=eur(L.reduce((a,x)=>a+(+x.total||0),0));
  $(k+"N").textContent=t("nUnpaid",{n:L.length})+(o?" · "+t("nOverdue",{n:o}):"")};
 fillC(I,"oweIn");fillC(E,"oweOut");
}
$("oweIn").addEventListener("click",()=>{$("iStatus").value="unpaid"});
$("oweOut").addEventListener("click",()=>{$("eStatus").value="unpaid"});
function home(){
 oweCards();clockTick();requestAnimationFrame(fitOrbit);
 const E=st.items.filter(x=>inYear(x.date)),I=st.income.filter(x=>inYear(x.date));
 let paid=0,ded=0,vb=0,vpaid=0;for(const x of E){const r=calc(x);paid+=+x.total||0;ded+=r.dedAmt;vb+=r.vatBack;vpaid+=Math.min(+x.vat||0,+x.total||0)}
 const inc=I.reduce((a,x)=>a+net(x),0),col=I.reduce((a,x)=>a+(+x.vat||0),0);
 $("kInc").textContent=eur0(inc);$("kIncN").textContent=I.length===1?t("nInv1"):t("nInv",{n:I.length});
 $("kExp").textContent=eur0(paid);$("kExpN").textContent=E.length===1?t("nBills1"):t("nBills",{n:E.length});
 document.querySelector('[data-i="kVat"]').textContent=t(st.set.vatStatus==="reg"&&col-vb<0?"kVatBack":"kVat");
 $("kDed").textContent=eur0(ded);$("kProf").textContent=eur0(inc-ded);
 if(st.set.vatStatus==="reg"){$("kVat").textContent=eur0(Math.abs(col-vb));$("kVatN").textContent=t("vatCol",{a:eur0(col),b:eur0(vb)})}
 else{$("kVat").textContent="—";$("kVatN").textContent=t("vatEx")}
 const ty=st.set.year==="all"?new Date().getFullYear():+st.set.year,prof=inc-ded,pRed=pensionRed(ty),pit=pitEst(prof,ty,pRed);
 $("kSave").textContent=eur0(pit);$("kSaveN").textContent=(prof>0?t("pitN",{p:Math.round(pit/prof*100)}):t("pitNone"))+(pRed?" · "+t("pitPen",{a:eur0(pRed)}):"");
 rings([[paid?ded/paid:null,t("rDed")],[inc?(inc-ded)/inc:null,t("rMargin")],[vpaid&&st.set.vatStatus==="reg"?vb/vpaid:null,t("rVat")]]);
 let labels,key;
 if(st.set.year==="all"){labels=years().slice().reverse();key=d=>labels.indexOf(String(d).slice(0,4))}
 else{labels=I18N.months();key=d=>+String(d).slice(5,7)-1}
 const z=()=>labels.map(()=>0),S=[z(),z(),z()],VC=z(),VB=z();
 for(const x of I){const k=key(x.date);if(k>=0){S[0][k]+=net(x);VC[k]+=+x.vat||0}}
 for(const x of E){const k=key(x.date);if(k>=0){const r=calc(x);S[1][k]+=r.dedAmt;S[2][k]+=+x.total||0;VB[k]+=r.vatBack}}
 chartData={labels,S};drawChart();
 const ser={inc:S[0],ded:S[1],prof:S[0].map((v,i)=>v-S[1][i]),exp:S[2],vat:VC.map((v,i)=>v-VB[i]),save:(()=>{let c=0,prev=0;return S[0].map((v,i)=>{c+=v-S[1][i];const e=pitEst(c,st.set.year==="all"?new Date().getFullYear():+st.set.year),d=e-prev;prev=e;return Math.max(0,d)})})()};
 // compare the latest month (this month, or the last month with data) with the one before
 let last=labels.length-1;
 if(st.set.year===String(new Date().getFullYear()))last=new Date().getMonth();
 else while(last>0&&!S[0][last]&&!S[2][last])last--;
 const good={inc:1,prof:1,ded:0,exp:0,vat:0,save:0};
 for(const k in ser){
  const b=$("b_"+k),cur=ser[k][last],prev=ser[k][last-1];
  if(last<1||!prev||!isFinite(cur/prev)){b.hidden=true}
  else{const ch=(cur-prev)/Math.abs(prev);b.hidden=false;b.textContent=`${ch>=0?"↗ +":"↘ −"}${Math.abs(Math.round(ch*100))}%`;b.title=t("vsPrev");b.className="badge"+(good[k]?(ch>=0?" up":" down"):"")}
 }
 sparkData=ser;drawSparks();
 const cat={};for(const x of E){const r=calc(x);cat[x.cat]=cat[x.cat]||{p:0,d:0};cat[x.cat].p+=+x.total||0;cat[x.cat].d+=r.dedAmt}
 let rows=Object.entries(cat).filter(r=>r[1].p>0).sort((a,b)=>b[1].p-a[1].p);
 if(rows.length>6){const rest=rows.slice(5).reduce((a,[,v])=>({p:a.p+v.p,d:a.d+v.d}),{p:0,d:0});rows=[...rows.slice(0,5),["_other",rest]]}
 pieData=rows.map(([k,v],i)=>({label:k==="_other"?t("other"):catS(k),v:v.p,d:v.d,pal:PAL[i%PAL.length]}));drawPie();
 const tot=pieData.reduce((a,x)=>a+x.v,0);
 $("plist").innerHTML=pieData.map(x=>`<div><i style="background:${x.pal[1]}"></i><span>${esc(x.label)}</span><span>${eur0(x.v)} <em>· ${Math.round(x.v/tot*100)}%</em></span></div>`).join("");
 const R=[...E.map(x=>({...x,k:"tyExp",name:x.vendor,amt:-(+x.total||0)})),...I.map(x=>({...x,k:"tyInc",name:x.client,amt:+x.total||0}))].sort((a,b)=>String(b.date).localeCompare(a.date)||b.id-a.id).slice(0,6);
 $("recent").innerHTML=R.length?`<table class="stack"><thead><tr><th>${esc(t("hDate"))}</th><th>${esc(t("vendor"))}</th><th></th><th class="n">${esc(t("hTotal"))}</th></tr></thead><tbody>${R.map(x=>`<tr><td>${esc(fmtD(x.date))}</td><td>${esc(x.name)}</td><td><span class="chip${x.amt>0?" inc":""}">${esc(t(x.k))}</span></td><td class="n" style="font-weight:600;color:${x.amt<0?"var(--ink)":"var(--green)"}">${x.amt<0?"−":"+"}${eur(Math.abs(x.amt))}</td></tr>`).join("")}</tbody></table>`:`<p class="empty">${esc(t("nothing"))}</p>`;
}
function rings(list){
 const C=2*Math.PI*40;
 $("rings").innerHTML=list.map(([p,label],i)=>{
  const txt=p==null?"—":Math.round(p*100)+"%",f=p==null?0:Math.max(0,Math.min(1,p));
  return`<div class="ring"><svg viewBox="0 0 100 100" aria-hidden="true"><defs><linearGradient id="rg${i}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${["#4f7cff","#22c38e","#38bdf8"][i]}"/><stop offset="1" stop-color="${["#9b7bff","#4fd1c5","#9b7bff"][i]}"/></linearGradient></defs>
  <circle cx="50" cy="50" r="40" fill="none" stroke="var(--soft)" stroke-width="11"/>
  <circle class="p" cx="50" cy="50" r="40" fill="none" stroke="url(#rg${i})" stroke-width="11" stroke-linecap="round" transform="rotate(-90 50 50)" stroke-dasharray="${C}" stroke-dashoffset="${C}" data-o="${C*(1-f)}"/>
  <text x="50" y="57" text-anchor="middle" font-size="21" font-weight="800" fill="var(--ink)">${esc(txt)}</text></svg><b>${esc(label)}</b></div>`}).join("");
 requestAnimationFrame(()=>requestAnimationFrame(()=>{for(const c of document.querySelectorAll("#rings circle.p"))c.setAttribute("stroke-dashoffset",c.dataset.o)}));
}
let chartData=null,pieData=[],sparkData=null;
const SPK={inc:["bars","#4fd1c5","#22c38e"],ded:["area","#c4b1ff","#9b7bff"],prof:["bars","#ffb199","#ff5c8a"],exp:["area","#8be3f7","#4f7cff"],vat:["bars","#d8c8ff","#9b7bff"],save:["area","#ffd68a","#ff8a5c"]};
function drawSparks(){
 if(!sparkData)return;
 for(const k in SPK){
  const svg=$("s_"+k);if(!svg||svg.closest("[hidden]"))continue;
  const [type,c1,c2]=SPK[k],v=sparkData[k].map(x=>Math.max(0,x)),W=svg.clientWidth||200,H=svg.clientHeight||52,mx=Math.max(1,...v),n=v.length;
  let g=`<defs><linearGradient id="sg_${k}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient><linearGradient id="sa_${k}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c2}" stop-opacity=".35"/><stop offset="1" stop-color="${c2}" stop-opacity="0"/></linearGradient></defs>`;
  if(type==="bars"){
   const gw=W/n,bw=Math.max(3,gw*0.58);
   v.forEach((x,i)=>{const h=Math.max(3,x/mx*(H-2));g+=`<rect x="${(i*gw+(gw-bw)/2).toFixed(1)}" y="${(H-h).toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="${Math.min(4,bw/2)}" fill="${x?`url(#sg_${k})`:"var(--soft)"}"/>`});
  }else{
   const pts=v.map((x,i)=>[n>1?i/(n-1)*W:W/2,H-4-(x/mx)*(H-10)]),d=smooth(pts);
   g+=`<path d="${d} L${W},${H} L0,${H} Z" fill="url(#sa_${k})"/><path d="${d}" fill="none" stroke="url(#sg_${k})" stroke-width="2.5" stroke-linecap="round"/>`;
   const lp=pts[pts.length-1];g+=`<circle cx="${lp[0]}" cy="${lp[1]}" r="3.5" fill="${c2}" stroke="var(--solid)" stroke-width="2"/>`;
  }
  svg.setAttribute("viewBox",`0 0 ${W} ${H}`);svg.innerHTML=g;
 }
}
function smooth(p){
 if(p.length<2)return p.length?`M${p[0][0]},${p[0][1]}`:"";
 let d=`M${p[0][0].toFixed(1)},${p[0][1].toFixed(1)}`;
 for(let i=0;i<p.length-1;i++){const p0=p[i-1]||p[i],p1=p[i],p2=p[i+1],p3=p[i+2]||p2;
  const c1=[p1[0]+(p2[0]-p0[0])/6,p1[1]+(p2[1]-p0[1])/6],c2=[p2[0]-(p3[0]-p1[0])/6,p2[1]-(p3[1]-p1[1])/6];
  d+=` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`}
 return d;
}
let chartGeo=null;
function drawChart(){
 const svg=$("chart");if(!chartData||svg.closest("[hidden]"))return;
 const W=svg.clientWidth||600,H=svg.clientHeight||290,pl=58,pb=28,pt=14,pr=12;
 const {labels,S}=chartData,mx=Math.max(1,...S.flat());
 const step=10**Math.floor(Math.log10(mx)),nice=[0.25,0.5,1,2,2.5,5,10].map(m=>m*step).find(v=>v*4>=mx)||mx,top=nice*4;
 const n=labels.length,x=i=>pl+(n>1?i/(n-1):0.5)*(W-pl-pr),y=v=>pt+(H-pt-pb)*(1-v/top);
 const COL=[["#4f7cff","#7aa2ff"],["#9b7bff","#c4b1ff"],["#94a3b8","#cbd5e1"]];
 let g=`<defs>${COL.map((c,j)=>`<linearGradient id="ca${j}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c[0]}" stop-opacity="${j===2?0:.28}"/><stop offset="1" stop-color="${c[0]}" stop-opacity="0"/></linearGradient>`).join("")}</defs>`;
 for(let i=0;i<=4;i++){const v=nice*i,yy=y(v);g+=`<line x1="${pl}" x2="${W-pr}" y1="${yy}" y2="${yy}" stroke="var(--line)" ${i?'stroke-dasharray="3 5"':""}/><text x="${pl-10}" y="${yy+4}" text-anchor="end" font-size="12" fill="var(--mute)">${esc(eur0(v))}</text>`}
 labels.forEach((l,i)=>{if(n<=12||i%2===0)g+=`<text x="${x(i)}" y="${H-8}" text-anchor="middle" font-size="12" fill="var(--mute)">${esc(l)}</text>`});
 [2,1,0].forEach(j=>{
  const pts=S[j].map((v,i)=>[x(i),y(v)]),d=smooth(pts);
  if(j<2)g+=`<path d="${d} L${x(n-1)},${y(0)} L${x(0)},${y(0)} Z" fill="url(#ca${j})"/>`;
  g+=`<path d="${d}" fill="none" stroke="${COL[j][0]}" stroke-width="${j===2?2:3}" ${j===2?'stroke-dasharray="5 5"':""} stroke-linecap="round"/>`;
 });
 g+=`<line id="cguide" x1="0" x2="0" y1="${pt}" y2="${H-pb}" stroke="var(--mute)" stroke-dasharray="3 4" opacity="0"/>`+[0,1,2].map(j=>`<circle id="cdot${j}" r="5" fill="${COL[j][0]}" stroke="var(--solid)" stroke-width="2.5" opacity="0"/>`).join("");
 svg.setAttribute("viewBox",`0 0 ${W} ${H}`);svg.innerHTML=g;chartGeo={x,y,n,W,pl,pr};
}
function chartHover(e){
 if(!chartGeo||!chartData)return;
 const svg=$("chart"),r=svg.getBoundingClientRect(),{x,y,n,W,pl,pr}=chartGeo,px=(e.clientX-r.left)*(W/r.width);
 const i=Math.max(0,Math.min(n-1,Math.round((px-pl)/((W-pl-pr)/Math.max(1,n-1)))));
 const g=$("cguide");g.setAttribute("x1",x(i));g.setAttribute("x2",x(i));g.setAttribute("opacity",".6");
 chartData.S.forEach((s,j)=>{const c=$("cdot"+j);c.setAttribute("cx",x(i));c.setAttribute("cy",y(s[i]));c.setAttribute("opacity","1")});
 const tip=$("ctip"),keys=["lInc","lDed","lPaid"],cols=["#4f7cff","#9b7bff","#94a3b8"];
 tip.innerHTML=`<b>${esc(chartData.labels[i])}</b>`+chartData.S.map((s,j)=>`<div><i style="background:${cols[j]}"></i>${esc(t(keys[j]))}: <b style="display:inline">${esc(eur(s[i]))}</b></div>`).join("");
 tip.hidden=false;const box=svg.parentElement.getBoundingClientRect();
 tip.style.left=Math.max(90,Math.min(box.width-90,r.left-box.left+x(i)*(r.width/W)))+"px";
 tip.style.top=(r.top-box.top+Math.min(...chartData.S.map(s=>y(s[i])))*(r.height/(svg.viewBox.baseVal.height||1))-10)+"px";
}
$("chart").addEventListener("pointermove",chartHover);
$("chart").addEventListener("pointerleave",()=>{$("ctip").hidden=true;for(const id of ["cguide","cdot0","cdot1","cdot2"]){const e=$(id);if(e)e.setAttribute("opacity","0")}});
function drawPie(){
 const svg=$("pie");if(svg.closest("[hidden]"))return;
 const W=svg.clientWidth||360,H=svg.clientHeight||230,rx=Math.min(W*0.42,170),ry=rx*0.5,dep=Math.max(14,rx*0.16),cx=W/2,cy=(H-dep)/2+4;
 svg.setAttribute("viewBox",`0 0 ${W} ${H}`);
 const tot=pieData.reduce((a,x)=>a+x.v,0);
 if(!tot){svg.innerHTML=`<ellipse cx="${cx}" cy="${cy+dep}" rx="${rx}" ry="${ry}" fill="var(--soft)"/><ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="var(--soft)" stroke="var(--line)"/><text x="${cx}" y="${cy+5}" text-anchor="middle" font-size="14" fill="var(--mute)">${esc(t("noCats"))}</text>`;return}
 const big=pieData.reduce((m,x,i)=>x.v>pieData[m].v?i:m,0);
 let a=-Math.PI*0.62;
 const S=pieData.map((x,i)=>{const span=x.v/tot*Math.PI*2,s={...x,a,b:a+span,i};a+=span;const m=(s.a+s.b)/2,k=i===big&&pieData.length>1?rx*0.07:0;s.dx=Math.cos(m)*k;s.dy=Math.sin(m)*k*0.5;s.m=m;return s});
 const P=(s,th,z=0)=>[(cx+s.dx+rx*Math.cos(th)).toFixed(1),(cy+s.dy+ry*Math.sin(th)+z).toFixed(1)];
 const C=(s,z=0)=>[(cx+s.dx).toFixed(1),(cy+s.dy+z).toFixed(1)];
 const front=(s)=>{const out=[],TAU=Math.PI*2;let a0=((s.a%TAU)+TAU)%TAU,b0=a0+(s.b-s.a);for(const [lo,hi] of [[0,Math.PI],[TAU,TAU+Math.PI]]){const x=Math.max(a0,lo),y=Math.min(b0,hi);if(y>x)out.push([x,y])}return out};
 let defs="<defs>",radial="",walls="",tops="",labels="";
 for(const s of S){
  defs+=`<linearGradient id="pt${s.i}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${s.pal[0]}"/><stop offset="1" stop-color="${s.pal[1]}"/></linearGradient>`;
  for(const th of [s.a,s.b]){const p=P(s,th),q=P(s,th,dep),c=C(s),cd=C(s,dep);radial+=`<path d="M${c} L${p} L${q} L${cd} Z" fill="${s.pal[2]}"/>`}
  for(const [x,y] of front(s)){const p1=P(s,x),p2=P(s,y),q1=P(s,x,dep),q2=P(s,y,dep);walls+=`<path d="M${p1} A${rx} ${ry} 0 0 1 ${p2} L${q2} A${rx} ${ry} 0 0 0 ${q1} Z" fill="${s.pal[2]}"/>`}
  const p1=P(s,s.a),p2=P(s,s.b),large=s.b-s.a>Math.PI?1:0;
  tops+=pieData.length===1?`<ellipse cx="${C(s)[0]}" cy="${C(s)[1]}" rx="${rx}" ry="${ry}" fill="url(#pt${s.i})"/>`:`<path d="M${C(s)} L${p1} A${rx} ${ry} 0 ${large} 1 ${p2} Z" fill="url(#pt${s.i})" stroke="rgba(255,255,255,.35)" stroke-width="1"><title>${esc(s.label)}: ${esc(eur(s.v))}</title></path>`;
  const pct=s.v/tot;if(pct>=0.07){const lx=cx+s.dx+rx*0.6*Math.cos(s.m),ly=cy+s.dy+ry*0.6*Math.sin(s.m)+5;labels+=`<text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="middle" font-size="${pct>0.2?16:13}" font-weight="800" fill="#fff" style="paint-order:stroke" stroke="rgba(0,0,0,.18)" stroke-width="2">${Math.round(pct*100)}%</text>`}
 }
 svg.innerHTML=`${defs}</defs><ellipse cx="${cx}" cy="${cy+dep+ry*0.18}" rx="${rx*1.02}" ry="${ry*0.9}" fill="rgba(15,23,42,.10)" filter="blur(6px)"/>${radial}${walls}${tops}${labels}`;
}
const chartRO=new ResizeObserver(()=>{drawChart();drawPie();drawSparks()});chartRO.observe($("chart"));chartRO.observe($("pie"));chartRO.observe($("s_inc"));

/* ---------- duplicate check ---------- */
const norm=s=>String(s||"").toLowerCase().normalize("NFD").replace(/[^a-z0-9]/g,"");
const sameName=(a,b)=>{a=norm(a);b=norm(b);return !a||!b||a.slice(0,4)===b.slice(0,4)};
function isDup(a,b){
 if(norm(a.inv)&&norm(a.inv)===norm(b.inv)&&sameName(a.vendor||a.client,b.vendor||b.client))return true;
 const na=norm(a.vendor||a.client);let nb;
 return !!(a.date&&a.date===b.date&&Math.abs((+a.total||0)-(+b.total||0))<0.005&&+a.total>0&&na&&(na===(nb=norm(b.vendor||b.client))||(Math.min(na.length,nb.length)>=5&&(na.startsWith(nb)||nb.startsWith(na)))));
}

// duplicates are only possible between rows with the same invoice number or the same date and amount,
// so rows are grouped by those keys once and each row is compared only with its own group
function dupKeys(x){const k=[],i=norm(x.inv),c=Math.round((+x.total||0)*100);if(i)k.push("i"+i);if(x.date&&c>0)k.push("d"+x.date+"|"+c);return k}
function dupIndex(L){const m=new Map();for(const x of L)for(const k of dupKeys(x)){let a=m.get(k);if(!a)m.set(k,a=[]);a.push(x)}
 return x=>{for(const k of dupKeys(x))for(const y of m.get(k)||[])if(y!==x&&y.id!==x.id&&isDup(x,y))return true;return false}}

/* ---------- scan / edit form ---------- */
let mode="exp",editing=null,dupOf=null;
function setMode(m){
 mode=m;$("tExp").classList.toggle("on",m==="exp");$("tInc").classList.toggle("on",m==="inc");
 for(const e of document.querySelectorAll(".xo"))e.hidden=m!=="exp";
 for(const e of document.querySelectorAll(".xi"))e.hidden=m!=="inc";
 $("lVendor").textContent=t(m==="exp"?"vendor":"client");
 if(!editing&&!$("total").value)$("fPaid").value=m==="exp"?"1":"0";
 formLabels();preview();checkDup();
}
function formLabels(){
 $("formTitle").textContent=t(editing?(mode==="exp"?"editExp":"editInc"):(mode==="exp"?"newExp":"newInc"));
 $("saveBtn").textContent=t(editing?"saveCh":mode==="exp"?"addExp":"addInc");
}
$("tExp").addEventListener("click",()=>{if(!editing)setMode("exp")});
$("tInc").addEventListener("click",()=>{if(!editing)setMode("inc")});
function cur(){
 const o={inv:$("inv").value.trim(),date:$("date").value,total:$("total").value,vat:$("vat").value||0,desc:$("desc").value.trim()};
 o.paid=$("fPaid").value==="1";o.due=$("fDue").value;
 if(mode==="exp"){const r={...o,vendor:$("vendor").value.trim(),pro:$("pro").value,cat:$("cat").value};if(r.cat==="gift")r.small=$("small").checked;return r}
 return{...o,client:$("vendor").value.trim()};
}
function preview(){
 $("smallW").hidden=mode!=="exp"||$("cat").value!=="gift";
 const it=cur();
 if(mode==="inc"){
  $("oNet").textContent=it.total?eur(net(it)):"–";$("oCol").textContent=it.total?eur(+it.vat||0):"–";
  $("rule").textContent=t("incRule");return;
 }
 if(!it.total){for(const k of["oDed","oVat","oSave"])$(k).textContent="–";$("rule").textContent=it.cat?catT(it.cat):"";return}
 const r=calc(it);
 $("oDed").textContent=eur(r.dedAmt);$("oVat").textContent=eur(r.vatBack);$("oSave").textContent=eur(taxSaved(r.dedAmt,String(it.date||"").slice(0,4),editing));
 $("rule").textContent=t("ruleLine",{c:catN(r.c.id),d:Math.round(r.ded),p:it.pro||0,t:catT(r.c.id)})+(st.set.vatStatus==="exempt"?t("exNote"):"");
}
const list=()=>mode==="exp"?st.items:st.income;
function checkDup(){
 const it=cur();
 dupOf=it.total||it.inv?list().find(x=>x.id!==editing&&isDup(it,x))||null:null;
 $("dup").hidden=!dupOf;
 if(dupOf){
  const why=norm(it.inv)&&norm(it.inv)===norm(dupOf.inv)?t("dupInv",{n:dupOf.inv}):t("dupSame");
  $("dupMsg").textContent=t("dupMsg",{list:t(mode==="exp"?"listExp":"listInc"),why,name:dupOf.vendor||dupOf.client||"?",date:dupOf.date?fmtD(dupOf.date):t("noDate"),amt:eur(+dupOf.total)});
 }
 return dupOf;
}
for(const k of ["vendor","date","total","vat","pro","desc","inv"])$(k).addEventListener("input",preview);
for(const k of ["inv","vendor","date","total"])$(k).addEventListener("change",()=>checkDup());
$("cat").addEventListener("change",()=>{const c=CATS.find(x=>x.id===$("cat").value);$("pro").value=catPro(c);$("smallW").hidden=$("cat").value!=="gift";preview()});
$("small").addEventListener("change",preview);
let pendingHit=null;
function showRow(m,id){pendingHit=id;const h=m==="exp"?"expenses":"income";if(location.hash.slice(1)===h)route();else location.hash=h}
function hitRow(){
 if(!pendingHit)return;const id=pendingHit;pendingHit=null;
 const tr=[...document.querySelectorAll(`tr[data-id="${id}"],.mrow[data-id="${id}"]`)].find(x=>x.offsetParent);
 if(!tr)return;tr.scrollIntoView({block:"center"});tr.classList.add("hit");
}
/* ---------- data check: rows that look wrong ---------- */
const PERSON=/^(mr|mme|m\.|mrs|ms|monsieur|madame|mevrouw|dhr|mevr|de heer)\b/i;
function suspects(m){
 const L=m==="exp"?st.items:st.income,me=[norm(st.set.company)].filter(x=>x.length>3),tm=addDays(today(),2),out=[],hasTwin=dupIndex(L);
 for(const x of L){
  if(x.ok||x.src==="social")continue;
  const tot=+x.total||0,vat=+x.vat||0,name=m==="exp"?x.vendor:x.client,w=[];
  if(!tot)w.push("chkNoTotal");else if(tot>0&&tot<1)w.push("chkSmall");
  if(tot>0&&vat>tot)w.push("chkVatOver");else if(tot>0&&vat>tot*0.18+0.02)w.push("chkVatHigh");
  if(tot>25000)w.push("chkBig");
  if(!String(name||"").trim()||badName(name))w.push(m==="exp"?"chkNoVendor":"chkNoClient");
  else if(m==="exp"&&(PERSON.test(name.trim())||me.some(k=>norm(name).includes(k))))w.push("chkMe");
  if(!x.date)w.push("chkNoDate");else if(x.date>tm)w.push("chkFuture");else if(x.date<"2000-01-01")w.push("chkOld");
  if((x.src==="peppol"||x.src==="pdf")&&!String(x.inv||"").trim())w.push("chkNoInv");
  if(hasTwin(x))w.push("chkDup");
  if(w.length)out.push({x,w,name});
 }
 return out.sort((a,b)=>String(b.x.date).localeCompare(String(a.x.date)));
}
function chkBadges(){for(const m of ["exp","inc"]){const n=suspects(m).length,b=$(m==="exp"?"eChkN":"iChkN");b.hidden=!n;b.textContent=n}}
function chkView(m,open){
 const el=$(m==="exp"?"eChk":"iChk");if(open===false){el.hidden=true;return}
 const S=suspects(m);el.hidden=false;
 el.innerHTML=`<h2><span>${esc(t("chkT"))}</span><button type="button" class="mini" data-chk-close>${esc(t("close"))}</button></h2>`+
  (S.length?`<p class="note">${esc(t("chkNote",{n:S.length}))}</p>`+S.map(({x,w,name})=>`<div class="cr"><div>${esc(name||"—")} <small>${esc(fmtD(x.date))}${x.inv?" · nr. "+esc(x.inv):""}</small><div class="why">${w.map(k=>`<span>${esc(t(k))}</span>`).join("")}</div></div><b>${eur(+x.total||0)}</b>${docBtn(x.id)}<button type="button" class="mini" data-chk-go="${x.id}">${esc(t("chkGo"))}</button><button type="button" class="mini" data-chk-ok="${x.id}" title="${esc(t("chkOkT"))}">${esc(t("chkOk"))}</button></div>`).join("")
  :`<p class="ok">✓ ${esc(t("chkAllOk"))}</p>`);
}
for(const m of ["exp","inc"]){
 const el=$(m==="exp"?"eChk":"iChk"),L=()=>m==="exp"?st.items:st.income;
 $(m==="exp"?"eCheck":"iCheck").addEventListener("click",()=>chkView(m,el.hidden));
 el.addEventListener("click",e=>{
  if(e.target.closest("[data-chk-close]"))return chkView(m,false);
  const g=e.target.closest("[data-chk-go]"),o=e.target.closest("[data-chk-ok]");
  if(o){const x=L().find(y=>y.id===+o.dataset.chkOk);if(x){x.ok=1;x.u=Date.now();save();chkBadges();chkView(m,true)}return}
  if(g){const x=L().find(y=>y.id===+g.dataset.chkGo);if(!x)return;
   // make sure the row is visible: its year, no filters
   const y=String(x.date||"").slice(0,4);if(y&&st.set.year!=="all"&&st.set.year!==y){st.set.year=y;saveRaw();fillYears()}
   for(const id of (m==="exp"?["eQ","eCat","eMonth","eStatus"]:["iQ","iMonth","iStatus"]))$(id).value="";
   pendingHit=x.id;(m==="exp"?expTable:incTable)();hitRow()}
 });
}
/* invoice viewer */
async function pdfInto(box,data){
 pdfjsLib.GlobalWorkerOptions.workerSrc="vendor/pdf.worker.min.js";
 const pdf=await pdfjsLib.getDocument({data}).promise,w=Math.min(box.clientWidth||800,1000);
 for(let i=1;i<=Math.min(pdf.numPages,15);i++){const p=await pdf.getPage(i),v0=p.getViewport({scale:1}),sc=w/v0.width*(window.devicePixelRatio||1),vp=p.getViewport({scale:sc});
  const c=document.createElement("canvas");c.width=vp.width;c.height=vp.height;c.style.width=w+"px";box.appendChild(c);await p.render({canvasContext:c.getContext("2d"),viewport:vp}).promise}
}
const b64bytes=b=>Uint8Array.from(atob(b.replace(/\s+/g,"")),c=>c.charCodeAt(0));
async function showDoc(id){
 let d=await DocDB.get(id).catch(()=>null);const box=$("dvBody");
 if(!d&&(driveDocs.has(id)&&driveGet||remoteDocs.has(id)&&fetchRemoteDoc)){$("dvName").textContent=t(driveDocs.has(id)&&driveGet?"docGettingD":"docGetting");box.innerHTML="";$("docView").hidden=false;document.body.classList.add("dvOn");
  if(driveDocs.has(id)&&driveGet){try{const w=await driveGet(id);if(w){d=docUnwire(w);await keepDoc(id,d,true)}}catch(e){}}
  if(!d&&remoteDocs.has(id)&&fetchRemoteDoc){try{const w=await fetchRemoteDoc(id);if(w){d=docUnwire(w);await keepDoc(id,d)}}catch(e){}}
  if(!d){box.innerHTML=`<p class="empty">${esc(t(driveDocs.has(id)&&driveGet?"docDriveFail":"docOnPc"))}</p>`;return}}
 if(!d)return;
 $("dvName").textContent=d.name||"";box.innerHTML="";$("docView").hidden=false;document.body.classList.add("dvOn");
 let file=d.blob||null,fname=d.name||"invoice";
 try{
  if(d.text!=null&&(d.type==="text/plain"||!/^\s*</.test(d.text))){file=new Blob([d.text],{type:"text/plain"});fname=fname.replace(/\.xml$/i,".txt");box.innerHTML=`<pre class="dvt">${esc(d.text)}</pre>`}
  else if(d.type==="application/xml"){
   const m=d.text.match(/<(?:\w+:)?EmbeddedDocumentBinaryObject[^>]*mimeCode="application\/pdf"[^>]*>([\s\S]*?)<\//i);
   if(m){const by=b64bytes(m[1]);file=new Blob([by],{type:"application/pdf"});fname=fname.replace(/\.xml$/i,"")+".pdf";await pdfInto(box,by.slice())}
   else{const u=AcUBL.parse(d.text);file=new Blob([d.text],{type:"application/xml"});
    box.innerHTML=`<div class="dvx"><h3>${esc(u.supplier.name)}</h3><p class="mute">→ ${esc(u.customer.name)}<br>nr. ${esc(u.inv)} · ${esc(fmtD(u.date))}</p><ul>${u.items.map(x=>`<li>${esc(x)}</li>`).join("")}</ul><p><b>${esc(t("hTotal"))}: ${eur(u.total)}</b> · TVA ${eur(u.vat)}</p></div>`}
  }else if(/pdf/.test(d.type)){await pdfInto(box,new Uint8Array(await d.blob.arrayBuffer()))}
  else{const im=document.createElement("img");im.src=URL.createObjectURL(d.blob);box.appendChild(im)}
 }catch(e){box.innerHTML=`<p class="empty">${esc(t("docBad"))}</p>`}
 $("dvSave").onclick=async()=>{if(!file)return;
  if(native()){try{const {Filesystem,Share}=window.Capacitor.Plugins;const data=await new Promise(r=>{const f=new FileReader();f.onload=()=>r(String(f.result).split(",")[1]);f.readAsDataURL(file)});
   const w=await Filesystem.writeFile({path:fname,data,directory:"CACHE"});await Share.share({title:fname,url:w.uri,dialogTitle:fname})}catch(e){}return}
  const a=document.createElement("a");a.href=URL.createObjectURL(file);a.download=fname;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),5000)};
}
const closeDoc=()=>{$("docView").hidden=true;$("dvBody").innerHTML="";document.body.classList.remove("dvOn")};
document.addEventListener("click",e=>{const b=e.target.closest("[data-doc]");if(b){e.preventDefault();e.stopPropagation();showDoc(+b.dataset.doc)}},true);
$("dvClose").addEventListener("click",closeDoc);
$("docView").addEventListener("click",e=>{if(e.target.id==="docView")closeDoc()});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!$("docView").hidden)closeDoc()});
DocDB.keys().then(k=>{k.forEach(x=>hasDoc.add(x));if(k.length)render()}).catch(()=>{});
$("dupShow").addEventListener("click",()=>{if(dupOf)showRow(mode,dupOf.id)});
$("dupAdd").addEventListener("click",()=>saveItem(true));
function saveItem(force){
 const it=cur();
 if(!it.total){$("status").textContent=t("stTotal");return}
 if(!force&&checkDup()){$("status").textContent=t("stNotSaved");$("dup").scrollIntoView({block:"center",behavior:"smooth"});return}
 const L=list();
 if(editing){const i=L.findIndex(x=>x.id===editing);if(i>=0)L[i]={...L[i],...it,u:Date.now()}}
 const nid=Date.now(),doc=scanDoc;
 if(!editing)L.unshift({...it,id:nid,u:Date.now()});
 if(doc)keepDoc(editing||nid,doc).then(render);
 const m=mode,id=editing;save();clearForm();fillYears();
 $("status").textContent=t(id?"stSaved":m==="exp"?"stAddedExp":"stAddedInc");
 // go to the saved row, in its own year and with no filters hiding it, so it is always visible
 const row=L.find(x=>x.id===(id||nid)),y=row&&String(row.date||"").slice(0,4);
 if(y&&st.set.year!=="all"&&st.set.year!==y){st.set.year=y;st.setU=Date.now();saveRaw();fillYears()}
 for(const k of m==="exp"?["eQ","eCat","eMonth","eStatus"]:["iQ","iMonth","iStatus"])if($(k))$(k).value="";
 if(innerWidth<=720)mOpen=m+(id||nid);
 showRow(m,id||nid);
}
$("form").addEventListener("submit",e=>{e.preventDefault();saveItem(false)});
function clearForm(){
 $("form").reset();$("pro").value=100;editing=null;scanDoc=null;dupOf=null;$("dup").hidden=true;$("fPaid").value=mode==="exp"?"1":"0";
 $("dropInner").innerHTML=`<b>${esc(t("drop"))}</b><span class="mute">${esc(t("dropSub"))}</span>`;
 formLabels();preview();
}
$("clear").addEventListener("click",()=>{clearForm();$("status").textContent=""});
function edit(m,id){
 const x=(m==="exp"?st.items:st.income).find(x=>x.id===id);if(!x)return;
 clearForm();editing=id;setMode(m);
 $("vendor").value=x.vendor||x.client||"";$("date").value=x.date||"";$("total").value=x.total;$("vat").value=x.vat||0;
 $("inv").value=x.inv||"";$("desc").value=x.desc||"";
 if(m==="exp"){$("cat").value=x.cat;$("pro").value=x.pro;$("small").checked=x.small!==false;$("smallW").hidden=x.cat!=="gift"}
 $("fPaid").value=isPaid(x)?"1":"0";$("fDue").value=x.due||"";
 formLabels();preview();checkDup();$("status").textContent="";
 location.hash="scan";
}
$("eNew").addEventListener("click",()=>{clearForm();setMode("exp")});
$("iNew").addEventListener("click",()=>{clearForm();setMode("inc")});

/* ---------- tables ---------- */
let sortE={k:"date",d:-1},sortI={k:"date",d:-1};
const match=(x,q,fields)=>!q||fields.some(f=>norm(x[f]).includes(q));
function sorter(s){return (a,b)=>{const va=s.k==="total"?+a.total||0:String(a[s.k]||""),vb=s.k==="total"?+b.total||0:String(b[s.k]||"");return(va<vb?-1:va>vb?1:b.id-a.id)*s.d}}
const sortBtn=(s,k,key,tb)=>`<button type="button" data-sort="${k}" data-t="${tb}">${esc(t(key))}${s.k===k?(s.d<0?" ↓":" ↑"):""}</button>`;
const acts=(m,id)=>`<td class="a">${docBtn(id)}<button class="mini" data-edit="${m}" data-id="${id}">${esc(t("edit"))}</button> <button class="mini" data-del="${m}" data-id="${id}">${esc(t("del"))}</button></td>`;
function expRows(){
 const q=norm($("eQ").value),c=$("eCat").value,m=$("eMonth").value;
 return st.items.filter(x=>inYear(x.date)&&(!c||x.cat===c)&&(!m||String(x.date).slice(5,7)===m)&&payOk(x,$("eStatus").value)&&match(x,q,["vendor","desc","inv"])).sort(sorter(sortE));
}
// only the layout the screen shows is built: the PC table, or the phone cards
const NARROW=matchMedia("(max-width:720px)");NARROW.addEventListener("change",()=>{if(view==="expenses")expTable();else if(view==="income")incTable()});
/* phone: each invoice is a small two-line card; tapping it opens the details and buttons */
let mOpen=null;
function mCard(m,x,name,sub,details){
 const on=mOpen===m+x.id;
 return`<div class="mrow${on?" open":""}" data-mrow="${m}${x.id}" data-id="${x.id}"><div class="m1"><b>${esc(name||"—")}${hasDoc.has(x.id)||remoteDocs.has(x.id)||driveDocs.has(x.id)?' <i class="mdoc">📄</i>':""}</b><b>${eur(+x.total||0)}</b></div>
 <div class="m2"><span>${esc(sub)}</span>${payChip(m,x)}</div>
 ${on?`<div class="m3">${details}</div><div class="m4">${docBtn(x.id)}<button class="mini" data-edit="${m}" data-id="${x.id}">${esc(t("edit"))}</button><button class="mini del" data-del="${m}" data-id="${x.id}">${esc(t("del"))}</button></div>`:""}</div>`}
const mLine=(a,b)=>`<span>${a}</span><span>${b}</span>`;
document.addEventListener("click",e=>{const r=e.target.closest(".mrow");if(!r||e.target.closest("button,a"))return;const k=r.dataset.mrow;mOpen=mOpen===k?null:k;if(view==="expenses")expTable();else if(view==="income")incTable()});
function expTable(){
 const L=expRows();let p=0,d=0,v=0;const mc=[],hasTwin=dupIndex(st.items);
 const rows=L.map(x=>{const r=calc(x);p+=+x.total||0;d+=r.dedAmt;v+=r.vatBack;const twin=hasTwin(x);
  if(NARROW.matches)mc.push(mCard("exp",x,x.vendor,fmtD(x.date)+" · "+catS(x.cat),(x.desc||x.inv?`<p>${esc(x.desc||"")}${x.inv?(x.desc?" · ":"")+"nr. "+esc(x.inv):""}</p>`:"")+(twin?`<p><span class="tag">${esc(t("dupTag"))}</span></p>`:"")+`<div class="mg">${mLine(esc(t("hRule")),Math.round(r.ded)+"% × "+esc(x.pro)+"%")}${mLine(esc(t("hDed")),"<b>"+eur(r.dedAmt)+"</b>")}${mLine(esc(t("hVat")),"<b>"+eur(r.vatBack)+"</b>")}</div>`));
  if(NARROW.matches)return"";
  return`<tr data-id="${x.id}"><td>${esc(fmtD(x.date))}</td><td>${esc(x.vendor)}<br><small class="mute">${esc(x.desc)}${x.inv?" · nr. "+esc(x.inv):""}</small>${twin?`<br><span class="tag">${esc(t("dupTag"))}</span>`:""}</td><td><span class="chip">${esc(catS(x.cat))}</span></td><td class="n">${eur(+x.total)}</td><td>${payChip("exp",x)}</td><td class="n">${Math.round(r.ded)}% × ${esc(x.pro)}%</td><td class="n">${eur(r.dedAmt)}</td><td class="n">${eur(r.vatBack)}</td>${acts("exp",x.id)}</tr>`}).join("");
 $("eSpent").textContent=eur(p);$("eDed").textContent=eur(d);$("eVat").textContent=eur(v);$("eN").textContent=L.length;
 $("eTable").innerHTML=L.length?`<div class="scroll"><table class="stack"><thead><tr><th>${sortBtn(sortE,"date","hDate","e")}</th><th>${sortBtn(sortE,"vendor","hVendor","e")}</th><th>${esc(t("hCat"))}</th><th class="n">${sortBtn(sortE,"total","hTotal","e")}</th><th>${esc(t("fStatus"))}</th><th class="n">${esc(t("hRule"))}</th><th class="n">${esc(t("hDed"))}</th><th class="n">${esc(t("hVat"))}</th><th></th></tr></thead><tbody>${rows}</tbody></table></div><div class="mlist">${mc.join("")}</div>`:`<p class="empty">${esc(t("emptyE"))} <a href="#scan">${esc(t("scanOne"))}</a>.</p>`;
 hitRow();
}
function incTable(){
 const q=norm($("iQ").value),m=$("iMonth").value;
 const L=st.income.filter(x=>inYear(x.date)&&(!m||String(x.date).slice(5,7)===m)&&payOk(x,$("iStatus").value)&&match(x,q,["client","desc","inv"])).sort(sorter(sortI));
 let n=0,v=0;const mc=[];
 const hasTwin=dupIndex(st.income);
 const rows=L.map(x=>{n+=net(x);v+=+x.vat||0;const twin=hasTwin(x);
  if(NARROW.matches)mc.push(mCard("inc",x,x.client,fmtD(x.date)+(x.inv?" · nr. "+x.inv:""),(x.desc?`<p>${esc(x.desc)}</p>`:"")+(twin?`<p><span class="tag">${esc(t("dupTag"))}</span></p>`:"")+`<div class="mg">${mLine(esc(t("hNet")),"<b>"+eur(net(x))+"</b>")}${mLine(esc(t("hVatI")),"<b>"+eur(+x.vat||0)+"</b>")}</div>`));
  if(NARROW.matches)return"";
  return`<tr data-id="${x.id}"><td>${esc(fmtD(x.date))}</td><td>${esc(x.client)}<br><small class="mute">${esc(x.desc)}${x.inv?" · nr. "+esc(x.inv):""}</small>${twin?`<br><span class="tag">${esc(t("dupTag"))}</span>`:""}</td><td class="n">${eur(net(x))}</td><td class="n">${eur(+x.vat||0)}</td><td class="n">${eur(+x.total)}</td><td>${payChip("inc",x)}</td>${acts("inc",x.id)}</tr>`}).join("");
 $("iNet").textContent=eur(n);$("iVat").textContent=eur(v);$("iN").textContent=L.length;
 $("iTable").innerHTML=L.length?`<div class="scroll"><table class="stack"><thead><tr><th>${sortBtn(sortI,"date","hDate","i")}</th><th>${sortBtn(sortI,"client","hClient","i")}</th><th class="n">${esc(t("hNet"))}</th><th class="n">${esc(t("hVatI"))}</th><th class="n">${sortBtn(sortI,"total","hTotal","i")}</th><th>${esc(t("fStatus"))}</th><th></th></tr></thead><tbody>${rows}</tbody></table></div><div class="mlist">${mc.join("")}</div>`:`<p class="empty">${esc(t("emptyI"))}</p>`;
 hitRow();
}
for(const id of ["eQ","eCat","eMonth","eStatus"])$(id).addEventListener("input",expTable);
for(const id of ["iQ","iMonth","iStatus"])$(id).addEventListener("input",incTable);
document.addEventListener("click",e=>{
 const s=e.target.closest("[data-sort]");
 if(s){const o=s.dataset.t==="e"?sortE:sortI;if(o.k===s.dataset.sort)o.d*=-1;else{o.k=s.dataset.sort;o.d=s.dataset.sort==="date"||s.dataset.sort==="total"?-1:1}render();return}
 const pb=e.target.closest("[data-pay]");
 if(pb){const L=pb.dataset.pay==="exp"?st.items:st.income,x=L.find(y=>y.id===+pb.dataset.id);if(x){x.paid=!isPaid(x);x.paidOn=x.paid?today():"";x.u=Date.now();save();render()}return}
 const ed=e.target.closest("[data-edit]");if(ed){edit(ed.dataset.edit,+ed.dataset.id);return}
 const del=e.target.closest("[data-del]");
 if(del){const L=del.dataset.del==="exp"?st.items:st.income,i=L.findIndex(x=>x.id===+del.dataset.id);
  if(i>=0&&confirm(t("delQ",{name:L[i].vendor||L[i].client||t("thisItem"),amt:eur(+L[i].total)}))){st.del[L[i].id]=Date.now();L.splice(i,1);save();render()}}
});

/* ---------- files out ---------- */
const native=()=>!!(window.Capacitor&&window.Capacitor.isNativePlatform&&window.Capacitor.isNativePlatform());
async function saveFile(name,data,type,statusEl){
 if(native()){
  try{const {Filesystem,Share}=window.Capacitor.Plugins;
   const w=await Filesystem.writeFile({path:name,data,directory:"CACHE",encoding:"utf8"});
   await Share.share({title:name,url:w.uri,dialogTitle:name});statusEl.textContent=t("fileReady");
  }catch(e){statusEl.textContent=t("fileNo")}
  return;
 }
 const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([data],{type}));a.download=name;
 document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
 statusEl.textContent=t("fileSaved");
}
function toCSV(){
 const h=["date","invoice_number","vendor","description","category","total_incl_vat","vat","paid","due_date","professional_use_pct","deduction_pct","deductible_cost","vat_recoverable"];
 const q=v=>{v=String(v??"");return /[;"\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v};
 return [h.join(";")].concat(expRows().map(it=>{const r=calc(it);return[it.date,it.inv||"",it.vendor,it.desc,catN(r.c.id),(+it.total).toFixed(2),(+it.vat||0).toFixed(2),isPaid(it)?"yes":"no",dueOf(it),it.pro,Math.round(r.ded),r.dedAmt.toFixed(2),r.vatBack.toFixed(2)].map(q).join(";")})).join("\n");
}
$("csv").addEventListener("click",()=>{if(!expRows().length){$("eStatus").textContent=t("noExport");return}saveFile(`diazcomptabilite-expenses-${today()}.csv`,"﻿"+toCSV(),"text/csv",$("eStatus"))});
$("copy").addEventListener("click",async()=>{try{await navigator.clipboard.writeText(toCSV().replace(/;/g,"\t"));$("eStatus").textContent=t("copied")}catch(e){$("eStatus").textContent=t("copyNo")}});
$("bak").addEventListener("click",()=>saveFile(`diazcomptabilite-backup-${today()}.json`,JSON.stringify({app:"diazcomptabilite",saved:new Date().toISOString(),...st,set:{...st.set,apiKey:""}},null,1),"application/json",$("sStatus")));
$("restore").addEventListener("change",async e=>{
 const f=e.target.files[0];e.target.value="";if(!f)return;
 try{const d=JSON.parse(await f.text());
  if(d.app!=="diazcomptabilite"||!Array.isArray(d.items))throw 0;
  if(!confirm(t("restQ",{e:d.items.length,i:(d.income||[]).length})))return;
  st={set:{...st.set,...d.set,apiKey:st.set.apiKey},items:d.items.map(x=>({...x,u:x.u||Date.now()})),income:(d.income||[]).map(x=>({...x,u:x.u||Date.now()})),del:d.del||{},setU:Date.now()};save();fillYears();loadSettings();$("sStatus").textContent=t("restOk");
 }catch(_){$("sStatus").textContent=t("restNo")}
});

/* ---------- settings ---------- */
function applyPcts(){
 let n=0;const hp=String(homePct()),tp=String(catPro("telecom")),cp=String(catPro("car"));
 for(const x of st.items){if(x.src==="social")continue;const txt=(x.vendor||"")+" "+(x.desc||"");let ch=false;
  if(["office","car","fees","it","home"].includes(x.cat)&&RENT_RE.test(txt)){x.cat="rent";x.pro="100";ch=true}
  else if(["office","car","fees","it"].includes(x.cat)&&HOME_RE.test(txt)){x.cat="home";ch=true}
  if(x.cat==="telecom"&&NET_RE.test(txt)&&!MOB_RE.test(txt)){x.cat="internet";ch=true}
  if(["office","fees"].includes(x.cat)&&SECTOR_RE.test(txt)){x.cat="sector";ch=true}
  const want=x.cat==="home"?hp:x.cat==="telecom"?tp:x.cat==="internet"?String(catPro("internet")):x.cat==="car"?cp:null;
  if(want!==null&&String(x.pro)!==want){x.pro=want;ch=true}
  if(ch){x.u=Date.now();n++}}
 if(n)save();return n}
function pctNote(){$("homePctN").textContent=t("homePctN",{p:homePct()});const m=parseFloat(st.set.homeM2)>0&&parseFloat(st.set.homeM2T)>0;$("homePct").disabled=m;if(m)$("homePct").value=homePct();else $("homePct").value=st.set.homePct??""}
function loadSettings(){for(const k of SET_KEYS)$(k).value=st.set[k]??"";applyProfile();$("carCustomWrap").hidden=st.set.carType!=="custom";pctNote()}
for(const k of SET_KEYS)$(k).addEventListener("input",()=>{st.set[k]=$(k).value.trim();if(k!=="apiKey"&&k!=="engine")st.setU=Date.now();save();$("carCustomWrap").hidden=st.set.carType!=="custom";rulesTable();preview();if(["homeM2","homeM2T","homePct","telPct","netPct","carPro"].includes(k)){pctNote();clearTimeout(pctT);pctT=setTimeout(()=>{const n=applyPcts();$("pctMsg").textContent=t("pctDone",{n});render()},900)}});
let pctT=0;
$("pctApply").addEventListener("click",()=>{const n=applyPcts();$("pctMsg").textContent=t("pctDone",{n});render()});
// once after this update: move utility bills to the home office and use the new percentages
// petrol/diesel car: no income-tax deduction from 2026 (was left on the default "electric 100%")
try{if(!localStorage.getItem("diazcomptabilite.carV")){if(st.set.carType==="100"){st.set.carType="0";st.setU=Date.now();save()}localStorage.setItem("diazcomptabilite.carV","1")}}catch(e){}
try{if(!localStorage.getItem("diazcomptabilite.pctV")){applyPcts();localStorage.setItem("diazcomptabilite.pctV","1")}}catch(e){}
// the old names of the four supplier payments (also when they still come from the Google Sheet)
function pRename(n){const k=String(n||"").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/\s+/g," ");
 for(const[r,v]of[[/^internet$/,"Telenet"],[/^(factura ?)?gsm$/,"Orange"],[/^(factura ?)?(electricitate|curent)( ?(si|&|\+) ?gaz)?$/,"TotalEnergies"],[/^(factura ?)?apa$/,"Vivaqua"]])if(r.test(k))return v;return String(n||"")}
// once: monthly payments named after the supplier whose bill comes into Expenses
try{if(!localStorage.getItem("diazcomptabilite.pRen")){
 const fix=o=>{const n=pRename(o.n);if(n!==o.n){o.n=n;o.u=Date.now();return 1}return 0};
 let n=0;for(const tp of st.plati.tpl)n+=fix(tp);for(const m of Object.values(st.plati.m))for(const x of m)n+=fix(x);
 if(n){st.plati.u=Date.now();save();setTimeout(()=>{pEditAt=Date.now();platiPush()},0)}
 localStorage.setItem("diazcomptabilite.pRen","1")}}catch(e){}
// once: internet apart from mobile, rent at 0%, computer at 86%, courses at 88%
try{if(!localStorage.getItem("diazcomptabilite.pctV2")){for(const x of st.items){if((x.cat==="it"&&String(x.pro)==="100"&&x.src!=="manual")){x.pro="86";x.u=Date.now()}if(x.cat==="train"&&String(x.pro)==="100"){x.pro="88";x.u=Date.now()}}applyPcts();save();localStorage.setItem("diazcomptabilite.pctV2","1")}}catch(e){}
function rulesTable(){$("rulesBody").innerHTML=CATS.map(c=>{const p=catPro(c),d=c.d==="car"?carPct():c.d;return`<tr><td>${esc(catN(c.id))}</td><td class="n">${p<100?p+"% × ":""}${d}%</td><td class="n">${c.d===0?"0%":c.v===50?esc(t("max50")):c.id==="telecom"?Math.min(p,75)+"%":p<100&&c.v?p+"%":c.v+"%"}</td><td>${esc(catT(c.id))}</td></tr>`}).join("")}

/* ---------- reading bills ---------- */
const drop=$("drop");
drop.addEventListener("dragover",e=>{e.preventDefault();drop.classList.add("on")});
drop.addEventListener("dragleave",()=>drop.classList.remove("on"));
drop.addEventListener("drop",e=>{e.preventDefault();drop.classList.remove("on");const f=e.dataTransfer.files[0];if(f)scan(f)});
for(const id of ["file","cam"])$(id).addEventListener("change",e=>{const f=e.target.files[0];if(f)scan(f);e.target.value=""});
/* phone: "Take a photo" opens Google's document scanner, which finds the page edges, straightens the page and crops the background */
{
 const DS=()=>isNative()&&window.Capacitor.isPluginAvailable&&window.Capacitor.isPluginAvailable("DocumentScanner")?window.Capacitor.Plugins.DocumentScanner:null;
 async function ready(P){
  try{const r=await P.isGoogleDocumentScannerModuleAvailable();if(r&&r.available)return true}catch(e){return true}
  $("status").textContent=t("dsInstall");
  return new Promise(res=>{let done=false;const end=ok=>{if(!done){done=true;res(ok)}};
   P.addListener("googleDocumentScannerModuleInstallProgress",ev=>{if(ev&&(ev.state===4||ev.progress>=100))end(true);else if(ev&&ev.state===5)end(false)});
   P.installGoogleDocumentScannerModule().catch(()=>end(false));setTimeout(()=>end(true),60000)})}
 document.querySelector('label[for="cam"]').addEventListener("click",async e=>{
  const P=DS();if(!P)return;e.preventDefault();
  try{
   if(!await ready(P)){$("cam").click();return}
   const r=await P.scanDocument({galleryImportAllowed:true,pageLimit:5,resultFormats:"JPEG_PDF",scannerMode:"FULL"});
   const uri=r&&(r.pdf&&r.pdf.uri||r.scannedImages&&r.scannedImages[0]);if(!uri)return;
   const isPdf=!!(r.pdf&&r.pdf.uri);
   const blob=await (await fetch(window.Capacitor.convertFileSrc(uri))).blob();
   const d=new Date().toISOString().slice(0,10);
   scan(new File([blob],`scan-${d}.${isPdf?"pdf":"jpg"}`,{type:isPdf?"application/pdf":"image/jpeg"}));
  }catch(err){const m=String(err&&err.message||err);if(!/cancel/i.test(m)){$("status").textContent=t("dsFail");$("cam").click()}}
 });
}
async function shrink(src){
 const m=1800,s=Math.min(1,m/Math.max(src.width,src.height));
 const c=document.createElement("canvas");c.width=Math.round(src.width*s);c.height=Math.round(src.height*s);
 c.getContext("2d").drawImage(src,0,0,c.width,c.height);
 return{blob:await new Promise(r=>c.toBlob(r,"image/jpeg",.85)),url:c.toDataURL("image/jpeg",.7)};
}
const KW=/(montant total|total|totaal|te betalen|à payer|a payer|tva|btw|mwst|vat|facture|factuur|rechnung|invoice|ticket|bon|reçu|kassabon|excl|incl|htva|€)/gi;
async function toInput(file){
 if(file.type!=="application/pdf"){const x=await shrink(await createImageBitmap(file));return{blobs:[x.blob],url:x.url,text:"",pages:1,used:[1]}}
 if(!window.pdfjsLib)throw new Error("PDF reader missing");
 pdfjsLib.GlobalWorkerOptions.workerSrc="vendor/pdf.worker.min.js";
 const pdf=await pdfjsLib.getDocument({data:await file.arrayBuffer()}).promise;
 const n=Math.min(pdf.numPages,20),pg=[];
 for(let i=1;i<=n;i++){
  $("status").textContent=t("stPage",{i,n});
  const p=await pdf.getPage(i),tc=await p.getTextContent();
  const tx=tc.items.map(x=>x.str+(x.hasEOL?"\n":"")).join("");
  pg.push({i,p,t:tx,score:(tx.match(KW)||[]).length+(/\d+[.,]\d{2}/.test(tx)?3:0)});
 }
 const hasText=pg.some(x=>x.t.replace(/\s/g,"").length>40);
 const pick=(hasText?[...pg].filter(x=>x.score>0).sort((a,b)=>b.score-a.score):pg).slice(0,3).sort((a,b)=>a.i-b.i);
 if(!pick.length)pick.push(pg[0]);
 const out=[];
 for(const x of pick){
  const vp=x.p.getViewport({scale:2}),c=document.createElement("canvas");c.width=vp.width;c.height=vp.height;
  await x.p.render({canvasContext:c.getContext("2d"),viewport:vp}).promise;
  out.push({...(await shrink(c)),score:x.score});
 }
 const best=out.reduce((a,b)=>b.score>a.score?b:a,out[0]);
 const text=hasText?pg.map(x=>`--- page ${x.i} ---\n${x.t}`).join("\n"):"";
 return{blobs:out.map(x=>x.blob),url:best.url,text,pages:pdf.numPages,used:pick.map(x=>x.i)};
}
const PROMPT=m=>`You read a ${m==="exp"?"receipt or invoice the user PAID":"sales invoice the user SENT to a client"}; the user is self-employed in Belgium. It may be in Dutch, French, German or English.
Return ONLY a JSON object with these keys:
"vendor" (${m==="exp"?"shop or company name":"the CLIENT the invoice is addressed to, not the issuer"}), "date" (YYYY-MM-DD or ""), "total" (number, total incl. VAT, in euro),
"vat" (number, total VAT amount; if only rates are shown compute it from the lines: 21%, 12%, 6% or 0%; 0 if none),
"invoice_number" (invoice, ticket or receipt number as printed, "" if none; not the customer number or VAT number),
"description" (max 8 words, what was ${m==="exp"?"bought":"sold"}),
"category" (one id from this list: ${CATS.map(c=>c.id+" = "+I18N.cat(c.id,0)).join("; ")}),
"confidence" ("high","medium" or "low").
Hints: restaurants, cafés, brasseries -> resto; fuel stations, EV charging, garages, parking -> car; supermarket food -> private unless clearly office supplies; mobile phone/GSM plans -> telecom; home internet, TV and fixed lines (Telenet, Proximus, Orange internet) -> internet; electricity, gas, water and home insurance (Engie, Luminus, TotalEnergies power, Vivaqua, Sibelga) -> home; rent -> rent; Buildwise or trade federations -> sector; courses and training -> train; invoices from other builders or freelancers for work on a job -> subcon; SNCB/NMBS, De Lijn, STIB/MIVB, TEC -> travel.
Use dot decimals. If the image is not a receipt or invoice, return {"error":"not a receipt"}.`;
const b64=blob=>new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(String(r.result).split(",")[1]);r.onerror=rej;r.readAsDataURL(blob)});
async function readClaude(img){
 let ask=PROMPT(mode);
 if(img.pages>1)ask+=`\nThe document has ${img.pages} pages; some may be advertising, terms or call details. Find the page with the invoice totals and use the final amount ("Montant total", "Totaal te betalen", "Total TVA incl."). The images are pages ${img.used.join(", ")}.`;
 if(img.text)ask+=`\nText layer of the PDF (more exact than the images for numbers):\n${img.text.slice(0,15000)}`;
 const content=[];
 for(const b of img.blobs)content.push({type:"image",source:{type:"base64",media_type:"image/jpeg",data:await b64(b)}});
 content.push({type:"text",text:ask});
 const ctl=new AbortController(),tm=setTimeout(()=>ctl.abort(),60000);
 let r;
 try{r=await fetch("https://api.anthropic.com/v1/messages",{method:"POST",signal:ctl.signal,headers:{"content-type":"application/json","x-api-key":st.set.apiKey,"anthropic-version":"2023-06-01","anthropic-dangerous-direct-browser-access":"true"},
  body:JSON.stringify({model:st.set.model||"claude-sonnet-5-5",max_tokens:800,messages:[{role:"user",content}]})})}finally{clearTimeout(tm)}
 if(!r.ok){const e=new Error("api");e.status=r.status;try{e.detail=(await r.json()).error.message}catch(_){}throw e}
 const j=await r.json(),tx=(j.content||[]).filter(x=>x.type==="text").map(x=>x.text).join("");
 return JSON.parse(tx.slice(tx.indexOf("{"),tx.lastIndexOf("}")+1));
}
let ocrWorker=null;
async function readOffline(img){
 let text=img.text;
 if(!text||text.replace(/\s/g,"").length<40){
  if(!window.Tesseract)throw new Error("OCR missing");
  if(!ocrWorker){
   $("status").textContent=t("stOcrStart");
   ocrWorker=await Tesseract.createWorker(["fra","nld","eng"],1,{workerPath:"vendor/tesseract/worker.min.js",corePath:"vendor/tesseract-core",langPath:"vendor/tessdata",gzip:false,
    logger:m=>{if(m.status==="recognizing text")$("status").textContent=t("stOcr",{p:Math.round(m.progress*100)})}});
  }
  text="";for(const b of img.blobs){const r=await ocrWorker.recognize(b);text+=r.data.text+"\n"}
 }
 return AcParse.parse(text);
}
function fill(v){
 $("vendor").value=v.vendor||"";
 $("date").value=/^\d{4}-\d{2}-\d{2}$/.test(v.date||"")?v.date:"";
 $("total").value=v.total&&isFinite(+v.total)?(+v.total).toFixed(2):"";
 $("vat").value=isFinite(+v.vat)?(+v.vat).toFixed(2):"0.00";
 $("desc").value=v.description||"";$("inv").value=v.invoice_number||"";
 const c=CATS.find(x=>x.id===v.category)||CATS[0];$("cat").value=c.id;$("pro").value=catPro(c);
 if(v.paid!==undefined)$("fPaid").value=v.paid?"1":"0";if(v.due)$("fDue").value=v.due;
 preview();checkDup();
}
async function scan(file){
 editing=null;formLabels();
 const isX=/\.xml$/i.test(file.name||"")||/xml/.test(file.type||"");
 scanDoc=isX?{name:file.name||"invoice.xml",type:"application/xml",text:await file.text()}:{name:file.name||"scan",type:file.type||"application/pdf",blob:file};
 if(/\.xml$/i.test(file.name||"")||/xml/.test(file.type||"")){
  let d;try{d=AcUBL.parse(await file.text())}catch(e){$("status").textContent=t("stXmlBad");return}
  let dir=dirOf(d);
  if(!dir){dir=mode;st.set.myVat=dir==="exp"?d.customer.vat||d.customer.id:d.supplier.vat||d.supplier.id;st.setU=Date.now();save();loadSettings()}
  const it=fromUBL(d,dir);setMode(dir);
  $("dropInner").innerHTML=`<b>${esc(it.vendor||it.client)}</b><span class="mute">Peppol · ${esc(d.inv)} · ${esc(fmtD(d.date))}</span>`;
  fill({vendor:it.vendor||it.client,date:it.date,total:it.total,vat:it.vat,description:it.desc,invoice_number:it.inv,category:it.cat,paid:it.paid,due:it.due});
  $("status").textContent=t(dupOf?"stDupScan":"stXml");return;
 }
 $("status").textContent=t("stPrep");
 let img;
 try{img=await toInput(file)}catch(e){$("status").textContent=t("stOpen");return}
 $("dropInner").innerHTML=`<img alt="Your bill" src="${img.url}">`;
 const useClaude=st.set.engine!=="offline"&&st.set.apiKey&&navigator.onLine!==false;
 let note="";
 if(useClaude){
  try{
   $("status").textContent=img.pages>1?t("stClaudeP",{p:img.used.join(", "),n:img.pages}):t("stClaude");
   const v=await readClaude(img);
   if(!v||v.error){$("status").textContent=t("stNotBill");return}
   fill(v);
   $("status").textContent=t(dupOf?"stDupScan":v.confidence==="low"?"stLow":"stDone");
   return;
  }catch(e){note=e.status===401?t("stKey"):e.status===429||e.status===529?t("stBusy"):e.status===400&&e.detail?t("stSaid",{m:e.detail}):t("stReach")}
 }
 try{
  const v=await readOffline(img);fill(v);
  $("status").textContent=note+t(dupOf?"stDupScan":v.total?"stOff":"stNoTotal");
 }catch(e){$("status").textContent=note+t("stFail")}
}

/* ---------- e-invoices (Peppol XML) ---------- */
const myId=()=>AcUBL.digits(st.set.myVat);
function dirOf(d){const m=myId();if(!m)return null;if(d.supplier.id===m)return"inc";if(d.customer.id===m)return"exp";return null}
function fromUBL(d,dir){
 const desc=[...new Set(d.items)].join(", ").slice(0,80);
 const base={inv:d.inv,date:d.date,total:d.total.toFixed(2),vat:d.vat.toFixed(2),desc,src:"peppol",paid:d.paidAlready||["49","59"].includes(String(d.payCode||"")),paidOn:d.paidAlready?d.date:"",due:d.due||(d.date?addDays(d.date,30):"")};
 if(dir==="inc")return{...base,client:d.customer.name};
 const cat=pickCat(d.supplier.name+" "+d.items.join(" "));
 const c=CATS.find(x=>x.id===cat)||CATS[0];
 return{...base,vendor:d.supplier.name,cat,pro:String(catPro(c))};
}
// the same invoice is already in the list with a total that the e-invoice says is wrong: from an e-invoice before
// (old reading mistake), or plainly impossible (under €1, or less than its own VAT) — your own edits are left alone
const wrongTotal=(old,it)=>Math.abs((+old.total||0)-(+it.total))>0.01&&(old.src==="peppol"||(+old.total||0)<1||(+old.vat||0)>(+old.total||0));
function importDocs(docs){
 if(!myId()){const g=AcUBL.guessMyId(docs);if(g){st.set.myVat="BE0"+g.padStart(9,"0");st.setU=Date.now();loadSettings()}}
 let e=0,i=0,skip=0,unk=0,fixed=0;
 for(const d of docs){
  const dir=dirOf(d);if(!dir){unk++;continue}
  const it=fromUBL(d,dir),L=dir==="exp"?st.items:st.income;
  const old=L.find(x=>isDup(it,x));
  if(old){ // already there: if it came from an e-invoice with a wrong total (an old reading mistake), correct it
   if(wrongTotal(old,it)){old.total=it.total;old.vat=it.vat;old.src="peppol";if(it.paid&&!isPaid(old)){old.paid=true;old.paidOn=it.paidOn||old.date}old.u=Date.now();fixed++}
   skip++;continue}
  L.unshift({...it,id:Date.now()+Math.floor(Math.random()*1000),u:Date.now()});dir==="exp"?e++:i++;
 }
 save();fillYears();render();
 return{e,i,skip,unk,fixed};
}
const D=window.acDesktop;
if(D&&D.mail){
 $("mailDesk").hidden=false;$("mailPhone").hidden=true;
 const showCfg=c=>{
  $("mUser").value=c.user||"";$("mFrom").value=c.from||"efact.be";$("mSince").value=c.since||"";$("mAuto").checked=!!c.auto;
  $("mPass").value="";$("mPass").placeholder=c.hasPass?t("mailPassSaved"):"xxxx xxxx xxxx xxxx";
  $("mStatus").textContent=c.lastError?(c.lastError==="auth"?t("mailErrAuth"):t("mailErr",{m:c.lastError})):c.lastRun?t("mailLast",{d:new Date(c.lastRun).toLocaleString(I18N.locale),n:c.lastNew||0}):t("mailNever");
 };
 D.mail.get().then(showCfg);
 $("mSave").addEventListener("click",async()=>{
  const c=await D.mail.set({user:$("mUser").value,pass:$("mPass").value,from:$("mFrom").value,since:$("mSince").value,auto:$("mAuto").checked});
  showCfg(c);if(c.user&&c.hasPass)D.mail.sync();
 });
 D.mail.onStatus(s=>{
  if(s.state==="busy")$("mStatus").textContent=t("mailBusy");
  if(s.state==="error"){$("mStatus").textContent=s.code==="auth"?t("mailErrAuth"):s.code==="config"?t("mailNever"):t("mailErr",{m:s.message})}
 });
 $("mGuide").addEventListener("click",async()=>{const l=I18N.lang;
  try{const f=await D.guide.open(l,t("mailGuideFile"));$("mStatus").textContent=t("mailGuideSaved",{f})}catch(e){window.open("guides/mail-"+l+".pdf","_blank")}});
 $("mRescan").addEventListener("click",()=>{$("mStatus").textContent=t("mailBusy");D.mail.rescan()});
 const RK="diazcomptabilite.mailreport";
 const showReport=()=>{let rep=[];try{rep=JSON.parse(localStorage.getItem(RK))||[]}catch(e){}
  $("mReport").hidden=!rep.length;
  $("mReportBody").innerHTML=rep.map(x=>`<tr><td>${esc(x.date?fmtD(x.date.slice(0,10)):"")}</td><td>${esc(x.subject.slice(0,70))}</td><td><span class="chip${/^added/.test(x.r)?" inc":""}">${esc(t("r_"+x.r))}</span></td></tr>`).join("")};
 showReport();
 const sentRe=/confirm|a fost trimis|a été envoyée|est envoyée|werd verzonden|is verzonden|has been sent/i;
 async function fromPdf(x){
  const bytes=Uint8Array.from(atob(x.pdf),c=>c.charCodeAt(0));
  const img=await toInput(new File([bytes],x.name||"invoice.pdf",{type:"application/pdf"}));
  const v=await readOffline(img);if(!v.total)return null;
  const dir=sentRe.test(x.subject+" "+x.text)?"inc":"exp";
  const invM=(x.subject+" "+x.text).match(/(?:factura|facture|factuur|invoice)\s*(?:n[°o.]*\s*)?([0-9][0-9\-\/]{2,})/i);
  const base={inv:(dir==="inc"&&invM?invM[1]:v.invoice_number)||(invM?invM[1]:""),date:v.date||(x.date||"").slice(0,10),total:(+v.total).toFixed(2),vat:(+v.vat||0).toFixed(2),desc:v.description||"",src:"pdf",paid:false,due:addDays(v.date||(x.date||"").slice(0,10)||today(),30)};
  if(dir==="inc")return{dir,it:{...base,client:v.vendor||""}};
  const c=CATS.find(k=>k.id===pickCat((v.vendor||"")+" "+(v.description||"")+" "+x.subject,CATS.some(k=>k.id===v.category)?v.category:null))||CATS[0];
  return{dir,it:{...base,vendor:v.vendor||"",cat:c.id,pro:String(catPro(c))}};
 }
 D.mail.onItems(async r=>{
  const xs=r.items||[],docs=xs.map(x=>{if(!x.xml)return null;try{return AcUBL.parse(x.xml)}catch(e){return null}});
  if(!myId()){const g=AcUBL.guessMyId(docs.filter(Boolean));if(g){st.set.myVat="BE0"+g.padStart(9,"0");st.setU=Date.now();loadSettings()}}
  let e=0,i=0;const rep=[];
  for(let k=0;k<xs.length;k++){
   const x=xs[k];let res="none";
   try{
    let dir=null,it=null;
    if(x.xml){const d=docs[k];if(!d)res="badXml";else{dir=dirOf(d);if(!dir)res="notMine";else it=fromUBL(d,dir)}}
    else if(x.pdf){const p=await fromPdf(x);if(!p)res="pdfFail";else{dir=p.dir;it=p.it}}
    else if(x.none){const p=fromBody(x);if(p){dir=p.dir;it=p.it}}
    if(it){const L=dir==="exp"?st.items:st.income;
     const doc=x.none?{name:(it.vendor||"email")+".txt",type:"text/plain",text:(x.subject?x.subject+"\n\n":"")+String(x.text||"").trim()}:x.xml?{name:x.name||"invoice.xml",type:"application/xml",text:x.xml}:x.pdf?{name:x.name||"invoice.pdf",type:"application/pdf",blob:new Blob([Uint8Array.from(atob(x.pdf),c=>c.charCodeAt(0))],{type:"application/pdf"})}:null;
     const nm=it.vendor||it.client||"",old=L.find(y=>isDup(it,y))||L.find(y=>badName(y.vendor||y.client)&&y.date===it.date&&Math.abs((+y.total||0)-(+it.total||0))<0.005);
     if(old&&doc&&!hasDoc.has(old.id))await keepDoc(old.id,doc);
     if(old&&badName(old.vendor||old.client)&&nm&&!badName(nm)){if(dir==="exp")old.vendor=nm;else old.client=nm;old.u=Date.now();res="fixed"}
     else if(old){res="dup";if(x.xml&&wrongTotal(old,it)){old.total=it.total;old.vat=it.vat;old.src="peppol";if(it.paid&&!isPaid(old)){old.paid=true;old.paidOn=it.paidOn||old.date}old.u=Date.now();res="fixed"}}
     else{const nid=Date.now()+Math.floor(Math.random()*1e4);L.unshift({...it,id:nid,u:Date.now()});if(doc)await keepDoc(nid,doc);dir==="exp"?e++:i++;res=(x.pdf?"pdf":"added")+(dir==="exp"?"Exp":"Inc")}}
   }catch(err){res=x.pdf?"pdfFail":"badXml"}
   rep.push({date:x.date,subject:x.subject||x.name||"",r:res});
  }
  save();fillYears();render();
  if(rep.length){try{localStorage.setItem(RK,JSON.stringify(rep.slice(-100)))}catch(err){}showReport()}
  const c=await D.mail.ack({maxUid:r.maxUid,box:r.box,validity:r.validity,added:e+i});showCfg(c);
  if(e+i)AcUI.banner(t("mailNew",{n:e+i,e,i}),t("mailShow"),()=>{$("upd").hidden=true;location.hash=e?"expenses":"income"});
 });
}

/* bills written in the email itself, without a PDF (Partenamut and similar): amount, due date, payment reference */
const FR_M={janvier:1,"février":2,fevrier:2,mars:3,avril:4,mai:5,juin:6,juillet:7,"août":8,aout:8,septembre:9,octobre:10,novembre:11,"décembre":12,decembre:12,januari:1,februari:2,maart:3,april:4,mei:5,juni:6,juli:7,augustus:8,september:9,oktober:10,november:11,december:12,january:1,february:2,march:3,may:5,june:6,july:7,august:8,october:10};
function txtDate(s){s=String(s||"");let m=s.match(/(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})/);if(m)return`${m[3]}-${m[2].padStart(2,"0")}-${m[1].padStart(2,"0")}`;
 m=s.match(/(\d{1,2})\s+([a-zéû]+)\s+(\d{4})/i);if(m&&FR_M[m[2].toLowerCase()])return`${m[3]}-${String(FR_M[m[2].toLowerCase()]).padStart(2,"0")}-${m[1].padStart(2,"0")}`;return""}
const htmlText=html=>{try{const h=String(html||"").replace(/<(br|\/p|\/div|\/td|\/th|\/tr|\/h\d|\/li)[^>]*>/gi,"\n$&");
 const d=new DOMParser().parseFromString(h,"text/html");d.querySelectorAll("style,script,head").forEach(n=>n.remove());return(d.body&&d.body.textContent||"").replace(/[ \t]+/g," ").replace(/\n\s*\n+/g,"\n")}catch(e){return""}};
const BILL_RE=/(?:total|montant(?: total)?|à payer|a payer|te betalen|totaal|bedrag|amount due)\s*:?\s*(?:(?:€|eur)\s*((?:\d{1,3}(?:[.\s\u202f]\d{3})+|\d+)(?:[.,]\d{2})?)|((?:\d{1,3}(?:[.\s\u202f]\d{3})+|\d+)(?:[.,]\d{2})?)(?=\s*(?:€|eur\b)|[.,]\d{2}))/i;
function fromBody(x){
 // the plain-text part is often only a short stub; the bill itself is then in the HTML part
 let tx=String(x.text||"").replace(/[\u00a0\u202f]/g," ");
 if(!BILL_RE.test(tx)&&x.html){const h=htmlText(x.html).replace(/[\u00a0\u202f]/g," ");if(BILL_RE.test(h)||tx.replace(/\s/g,"").length<40)tx=h}
 x.text=tx;
 const num=v=>{v=v.replace(/[\s\u202f]/g,"");if(/,\d{2}$/.test(v))v=v.replace(/\./g,"").replace(",",".");else v=v.replace(/,/g,"");return parseFloat(v)};
 const m=tx.match(BILL_RE);
 if(!m)return null;const total=num(m[1]||m[2]);if(!(total>0))return null;
 const due=txtDate((tx.match(/(?:payer avant le|à payer avant|uiterlijk|te betalen voor|vóór|before|échéance)\s*:?\s*([^\n]{4,30})/i)||[])[1]);
 const ref=(tx.match(/\+\+\+\s*\d{3}\s*\/\s*\d{4}\s*\/\s*\d{5}\s*\+\+\+/)||[])[0]||"";
 const vendor=(x.fromName||String(x.fromAddr||"").split("@")[1]||"").replace(/\s*<.*$/,"").trim();
 const date=x.date?new Date(x.date).toLocaleDateString("sv-SE"):today();
 const c=CATS.find(k=>k.id===pickCat(vendor+" "+(x.subject||"")+" "+tx.slice(0,3000)))||CATS[0];
 return{dir:"exp",it:{date,vendor,desc:String(x.subject||"").slice(0,120),inv:ref.replace(/\s/g,""),total:total.toFixed(2),vat:"0",cat:c.id,pro:String(catPro(c)),paid:false,due:due||"",src:"mail"}}}

/* ---------- monthly payments (Plăți) ---------- */
if(!st.plati||!st.plati.m)st.plati={tpl:[],m:{},u:0};
const mKey=d=>d.toLocaleDateString("sv-SE").slice(0,7);
const curKey=()=>mKey(new Date());
const pid=()=>Date.now()+Math.floor(Math.random()*1e6);
let pView=curKey();
const tplId=(tid,k)=>tid*1000+((+k.slice(0,4)%80)*12+(+k.slice(5,7)))%1000;
function ensureMonth(k){const P=st.plati;if(!P.m[k]&&k>=curKey()&&P.tpl.length){P.m[k]=P.tpl.map(x=>({id:tplId(x.id,k),tid:x.id,n:x.n,s:x.s,p:false}));return true}return false}
function platiOpen(){if(ensureMonth(curKey()))saveRaw();const k=curKey();return (st.plati.m[k]||[]).filter(x=>!pIsPaid(x,k))}
function pTouch(){st.plati.u=Date.now();save();platiPushSoon();badges()}
const shiftM=(k,n)=>{const d=new Date(k+"-15T12:00:00");d.setMonth(d.getMonth()+n);return mKey(d)};
$("pPrev").addEventListener("click",()=>{pView=shiftM(pView,-1);platiView()});
$("pNext").addEventListener("click",()=>{pView=shiftM(pView,1);platiView()});
function platiView(){
 if(ensureMonth(pView))saveRaw();
 const L=st.plati.m[pView]||[],todo=L.filter(x=>!pIsPaid(x,pView)),done=L.filter(x=>pIsPaid(x,pView)),sum=a=>a.reduce((s,x)=>s+(+x.s||0),0);
 $("pMonth").textContent=new Date(pView+"-15T12:00:00").toLocaleDateString(I18N.locale,{month:"long",year:"numeric"});
 $("pLeftA").textContent=eur(sum(todo));$("pLeftN").textContent=t("nUnpaid",{n:todo.length});
 $("pPaidA").textContent=eur(sum(done));$("pPaidN").textContent=t("pOf",{a:done.length,b:L.length});
 const pct=L.length?Math.round(sum(done)/Math.max(sum(L),0.01)*100):0;$("pPct").textContent=t("pProgress",{p:L.length?pct:0});$("pBar").style.width=(L.length?pct:0)+"%";
 // budget: invoices paid in this month + what was left last month − what you already paid
 const B=monthBudget(pView);
 $("pBudA").textContent=eur(B.left);$("pBud").classList.toggle("bad",B.left<0);
 $("pBudN").textContent=budLine(B)+(B.paid?" ("+budParts(B)+")":"");
 const after=B.left-B.due;$("pBudAfter").textContent=B.todo.length?t(after<0?"pBudShort":"pBudAfter",{a:eur0(Math.abs(after))}):"";$("pBudAfter").className=after<0?"bad":"ok";
 $("pRest").value=st.plati.rest&&st.plati.rest[pView]!=null?st.plati.rest[pView]:"";$("pRest").placeholder=eur0(B.restAuto);
 const row=x=>{const lk=billVendor(x.n),b=lk&&billOf(x.n,pView),pd=pIsPaid(x,pView);
  const note=lk?`<span class="rec plink">${esc(b?t(isPaid(b)?"pBillPaid":"pBillOpen",{d:fmtD(b.date),a:eur(+b.total||0)}):t("pBillWait"))}</span>`:"";
  return`<div class="card prow${pd?" done":""}" data-pid="${x.id}"><div><input type="text" value="${esc(x.n)}" data-pf="n" aria-label="${esc(t("pName"))}">${x.tid?`<span class="rec">↻ ${esc(t("pEvery"))}</span>`:""}${note}</div><input type="number" step="0.01" inputmode="decimal" value="${esc(x.s)}" data-pf="s" aria-label="${esc(t("pAmount"))}"><button type="button" class="pp" data-pt>${esc(t(pd?"pPaidBtn":"pPayBtn"))}</button><button type="button" class="px" data-px aria-label="${esc(t("del"))}">✕</button></div>`};
 $("pTodo").innerHTML=todo.length?todo.map(row).join(""):`<p class="empty">${esc(t(L.length?"pAllDone":pView<curKey()?"pNoMonth":"pEmpty"))}</p>`;
 $("pDoneL").innerHTML=done.map(row).join("");
 const miss=pView>=shiftM(curKey(),-1)?st.plati.tpl.filter(tp=>!L.some(x=>x.tid===tp.id||x.n.trim().toLowerCase()===String(tp.n).trim().toLowerCase())):[];
 $("pMiss").hidden=!miss.length;$("pMiss").textContent=t("pMiss",{n:miss.length,l:miss.map(x=>x.n).join(", ")});$("pDoneL").parentElement.hidden=!done.length;
}
/* Monthly payments whose bill also comes into Expenses (Telenet, Orange, TotalEnergies, Vivaqua…) are only a reminder:
   the bill in Expenses is what counts in the budget, and a paid bill that month ticks the reminder by itself. */
const pKey=n=>norm(n);
function billVendor(n){const k=pKey(n);if(k.length<4)return false;return st.items.some(x=>{const v=pKey(x.vendor);return v.length>=4&&(v.startsWith(k)||k.startsWith(v))})}
function billOf(n,k){const kk=pKey(n);if(kk.length<4)return null;const inM=d=>String(d||"").slice(0,7)===k;
 const L=st.items.filter(x=>{const v=pKey(x.vendor);return v.length>=4&&(v.startsWith(kk)||kk.startsWith(v))&&(inM(x.date)||inM(x.paidOn))});
 return L.find(isPaid)||L[0]||null}
const pIsPaid=(x,k)=>{if(x.p)return true;const b=billVendor(x.n)&&billOf(x.n,k);return!!(b&&isPaid(b))};

/* THE budget rule (Payments tab and Home use the same one):
   invoices you got paid this month + what was left last month − everything you ticked as paid this month
   (monthly payments, business expenses, tax, social contributions, personal spending). Nothing is subtracted before you pay it. */
function monthBudget(k,depth=0){
 const inM=d=>String(d||"").slice(0,7)===k,end=lastDayM(k),L=st.plati.m[k]||[],S=a=>a.reduce((x,y)=>x+(+y||0),0);
 const inv=S(st.income.filter(x=>isPaid(x)&&inM(x.paidOn||x.date)).map(x=>x.total));
 const vr=S(Object.values(st.tax.vatr||{}).flat().filter(x=>x.paid&&inM(x.date||x.paidOn)).map(x=>x.amount)),inc=inv+vr;
 const taxR=[],socR=[];
 for(const d of st.tax.debts)for(const x of d.inst||[])taxR.push({x,n:d.title});
 for(const y of Object.keys(st.tax.va))for(const x of st.tax.va[y])taxR.push({x,n:t("vaL",{n:x.n})+" "+y,va:1});
 for(const y of Object.keys(st.tax.soc))for(const x of st.tax.soc[y])socR.push({x,n:t("socVendor")+" · "+(x.q?t("quarterL",{q:x.q}):x.label||t("regL"))+" "+y});
 const parts={
  pl:S(L.filter(x=>x.p&&!billVendor(x.n)).map(x=>x.s)),
  ex:S(st.items.filter(x=>isPaid(x)&&x.src!=="social"&&inM(x.paidOn||x.date)).map(x=>x.total)),
  tx:S(taxR.filter(r=>r.x.paid&&inM(r.x.paidOn||r.x.date)).map(r=>r.x.amount)),
  so:S(socR.filter(r=>r.x.paid&&inM(r.x.paidOn||r.x.date)).map(r=>r.x.amount)),
  pr:S((st.priv.spent||[]).filter(x=>inM(x.d)).map(x=>x.a))};
 const paid=S(Object.values(parts));
 const Rr=st.plati.rest||{},prev=shiftM(k,-1);
 // last month's rest: what you typed, otherwise what was left last month (only if that month has any data)
 const hasData=m=>{const iM=d=>String(d||"").slice(0,7)===m;return(st.plati.m[m]||[]).some(x=>x.p)||st.income.some(x=>isPaid(x)&&iM(x.paidOn||x.date))||st.items.some(x=>isPaid(x)&&iM(x.paidOn||x.date))||(st.priv.spent||[]).some(x=>iM(x.d))||Object.values(st.tax.vatr||{}).flat().some(x=>x.paid&&iM(x.date))||Rr[m]!=null};
 const restAuto=depth<24&&hasData(prev)?Math.max(0,monthBudget(prev,depth+1).left):0;
 const rest=Rr[k]!=null&&Rr[k]!==""?+Rr[k]||0:restAuto;
 // still to pay (not subtracted): this month's unpaid payments, and anything else due by the end of the month or late
 const open=d=>d&&d<=end,todo=[];
 for(const x of L){if(x.p||!(+x.s>0))continue;if(billVendor(x.n)){const b=billOf(x.n,k);if(b)continue} // its bill is already in Expenses (paid, or in the to-pay list below)
  todo.push({n:x.n,a:+x.s,d:""})}
 for(const r of taxR)if(!r.x.paid&&+r.x.amount>0&&open(r.x.date)&&!r.va)todo.push({n:r.n,a:+r.x.amount,d:r.x.date});
 for(const d of st.tax.debts)if(!(d.inst||[]).length&&debtRem(d)>0&&open(d.due))todo.push({n:d.title,a:debtRem(d),d:d.due});
 for(const r of socR)if(!r.x.paid&&+r.x.amount>0&&open(r.x.date))todo.push({n:r.n,a:+r.x.amount,d:r.x.date});
 for(const x of st.items)if(!isPaid(x)&&open(dueOf(x)))todo.push({n:x.vendor||"?",a:+x.total||0,d:dueOf(x)});
 todo.sort((a,b)=>(a.d||end).localeCompare(b.d||end));
 const due=S(todo.map(x=>x.a));
 return{inc,inv,vr,rest,restAuto,paid,parts,left:inc+rest-paid,todo,due};
}
const budLine=B=>t("pBudN",{i:eur0(B.inv),r:eur0(B.rest),p:eur0(B.paid)}).replace(" + ",B.vr>0.005?" + "+t("bpVr",{a:eur0(B.vr)})+" + ":" + ");
const budParts=B=>[["pl","bpPl"],["ex","bpEx"],["tx","bpTx"],["so","bpSo"],["pr","bpPr"]].filter(([k])=>B.parts[k]>0.005).map(([k,l])=>t(l)+" "+eur0(B.parts[k])).join(" · ");
$("pRest").addEventListener("change",e=>{const v=e.target.value.trim();st.plati.rest=st.plati.rest||{};if(v==="")delete st.plati.rest[pView];else st.plati.rest[pView]=v;pTouch();platiView()});
$("pMiss").addEventListener("click",()=>{const L=st.plati.m[pView]=st.plati.m[pView]||[];
 for(const tp of st.plati.tpl)if(!L.some(x=>x.tid===tp.id||x.n.trim().toLowerCase()===String(tp.n).trim().toLowerCase()))L.push({id:tplId(tp.id,pView),tid:tp.id,n:tp.n,s:tp.s,p:false,u:Date.now()});
 pTouch();platiView()});
const pItem=el=>{const r=el.closest("[data-pid]");return r&&(st.plati.m[pView]||[]).find(x=>x.id===+r.dataset.pid)};
$("v-plati").addEventListener("change",e=>{
 const f=e.target.dataset.pf;if(!f)return;const x=pItem(e.target);if(!x)return;
 x[f]=e.target.value.trim();x.u=Date.now();
 if(x.tid){const tp=st.plati.tpl.find(y=>y.id===x.tid);if(tp)tp[f]=x[f]}
 pTouch();platiView();
});
$("v-plati").addEventListener("click",e=>{
 if(e.target.closest("[data-pt]")){const x=pItem(e.target);if(x){x.p=!x.p;x.d=x.p?today():"";x.u=Date.now();pTouch();platiView()}return}
 if(e.target.closest("[data-px]")){const x=pItem(e.target);if(!x||!confirm(t("pDelQ",{n:x.n})))return;
  if(x.tid&&confirm(t("pDelAll")))st.plati.tpl=st.plati.tpl.filter(y=>y.id!==x.tid);
  st.plati.del=st.plati.del||{};st.plati.del[x.id]=Date.now();st.plati.m[pView]=st.plati.m[pView].filter(y=>y.id!==x.id);pTouch();platiView()}
});
$("pForm").addEventListener("submit",e=>{
 e.preventDefault();const n=$("pName").value.trim(),sv=$("pSum").value||"0";if(!n)return;
 const it={id:pid(),n,s:sv,p:false,u:Date.now()};
 if($("pRec").checked){const tid=pid();st.plati.tpl.push({id:tid,n,s:sv});it.tid=tid}
 (st.plati.m[pView]=st.plati.m[pView]||[]).push(it);
 $("pName").value="";$("pSum").value="";pTouch();platiView();
});
/* Google Sheet link: the same list as the web page luchianul.github.io/plati */
let pPushT=null,pPulling=false;
let pEditAt=0;
function platiPushSoon(){pEditAt=Date.now();if(!st.set.platiUrl)return;clearTimeout(pPushT);pPushT=setTimeout(platiPush,1500)}
async function platiPush(){
 if(!st.set.platiUrl)return;const k=curKey();if(ensureMonth(k))saveRaw();
 const L=st.plati.m[k]||[];
 try{await fetch(st.set.platiUrl,{method:"POST",mode:"no-cors",body:JSON.stringify(L.map(x=>({nume:x.n,suma:x.s,status:!!x.p})))});
  st.plati.sheetMonth=k;saveRaw();$("pSheetSt").textContent=t("pSheetOk",{d:new Date().toLocaleTimeString(I18N.locale)})}
 catch(e){$("pSheetSt").textContent=t("pSheetErr")}
}
async function platiPull(){
 if(!st.set.platiUrl||pPulling||Date.now()-pEditAt<60e3)return;pPulling=true; // never read the sheet right after a change here: it may not have the change yet
 try{
  const u=st.set.platiUrl,r=await fetch(u+(u.includes("?")?"&":"?")+"t="+Date.now(),{cache:"no-store"});
  const a=await r.json();if(!Array.isArray(a))throw 0;
  const P=st.plati,k=curKey();
  if(!P.tpl.length&&a.length)P.tpl=a.map(x=>({id:pid(),n:pRename(String(x.nume||"")),s:String(x.suma??"")}));
  if(P.sheetMonth&&P.sheetMonth!==k){platiPush();return} // a new month started: the sheet gets the fresh list
  const old=P.m[k]||(P.m[k]=[]);let changed=false;
  for(const x of a){const n=pRename(String(x.nume||""));if(!n)continue;const o=old.find(y=>y.n.trim().toLowerCase()===n.trim().toLowerCase()),sv=String(x.suma??""),pd=!!x.status;
   if(o){if(String(o.s)!==sv||!!o.p!==pd){o.s=sv;o.p=pd;o.d=pd?(o.d||today()):"";o.u=Date.now();changed=true}}
   else{const tp=P.tpl.find(y=>y.n===n);old.push({id:pid(),tid:tp&&tp.id,n,s:sv,p:pd,d:pd?today():"",u:Date.now()});changed=true}}
  if(changed){P.u=Date.now();saveRaw();syncSoon();nasSoon();driveSoon();badges();if(view==="plati")platiView();if(view==="home")home()}
  P.sheetMonth=k;saveRaw();
  $("pSheetSt").textContent=t("pSheetOk",{d:new Date().toLocaleTimeString(I18N.locale)});
 }catch(e){$("pSheetSt").textContent=t("pSheetErr")}
 finally{pPulling=false}
}
$("platiUrl").addEventListener("change",()=>{st.plati.sheetMonth="";saveRaw();platiPull()});
setTimeout(platiPull,1500);setInterval(platiPull,5*60e3);

/* ---------- income tax & social contributions ---------- */
if(!st.tax||!st.tax.debts)st.tax={debts:[],va:{},soc:{},u:0,toExp:true};
const tTouch=()=>{st.tax.u=Date.now();save();badges()};
const r2=x=>Math.round((+x||0)*100)/100;
const daysTo=d=>d?Math.round((new Date(d+"T12:00:00")-new Date(today()+"T12:00:00"))/864e5):null;
const VAD=y=>+y===2026?["2026-04-10","2026-07-10","2026-10-12","2026-12-21","2027-02-22"]:[`${y}-04-10`,`${y}-07-10`,`${y}-10-10`,`${y}-12-20`,`${+y+1}-02-20`];
const QD=y=>[`${y}-03-31`,`${y}-06-30`,`${y}-09-30`,`${y}-12-31`];
let taxY=String(new Date().getFullYear()),socY=taxY;
function yearSel(id,cur,on){const y0=new Date().getFullYear(),ys=[];for(let y=y0+1;y>=y0-4;y--)ys.push(String(y));$(id).innerHTML=ys.map(y=>`<option>${y}</option>`).join("");$(id).value=cur;$(id).onchange=e=>on(e.target.value)}
function stChip(x){
 if(x.paid)return["inc",t("pPaidBtn")];
 if(!(+x.amount>0))return["",t("pNoAmt")];
 const d=daysTo(x.date);if(d===null)return["warn",t("pPayBtn")];
 return d<0?["bad",t("stOverdue",{n:-d})]:d===0?["warn",t("stDueToday")]:["warn",t("stDueIn",{n:d})];
}
function tRow(k,x,label,opt={}){
 const [cls,txt]=stChip(x);
 return`<div class="trow${x.paid?" done":""}" data-k="${k}" data-rid="${x.id}">${opt.edit?`<input type="text" value="${esc(x.label||"")}" data-tf="label" aria-label="${esc(t("pName"))}">`:`<span class="lab">${esc(label)}</span>`}<input type="date" value="${esc(x.date||"")}" data-tf="date" aria-label="${esc(t("fDue"))}"><input type="number" step="0.01" inputmode="decimal" placeholder="€" value="${esc(x.amount??"")}" data-tf="amount" aria-label="${esc(t("pAmount"))}"><button type="button" class="chip ${cls}" data-tp title="${esc(t(x.paid?"markUnpaid":"markPaid"))}">${esc(txt)}</button>${opt.del?`<button type="button" class="px" data-tx aria-label="${esc(t("del"))}">✕</button>`:"<span></span>"}</div>`;
}
const debtPaid=d=>(d.inst||[]).filter(x=>x.paid).reduce((a,x)=>a+(+x.amount||0),0);
const debtRem=d=>Math.max(0,r2((+d.total||0)-debtPaid(d)));
function debtOver(d){if(debtRem(d)<=0)return 0;const un=(d.inst||[]).filter(x=>!x.paid);if(un.length)return un.filter(x=>daysTo(x.date)<0).length;return daysTo(d.due)<0?1:0}
function taxOpen(){const L=st.tax.debts.filter(d=>debtRem(d)>0);return{n:L.length,a:L.reduce((a,d)=>a+debtRem(d),0),o:L.reduce((a,d)=>a+debtOver(d),0)}}
function taxOver(){return st.tax.debts.reduce((a,d)=>a+debtOver(d),0)}
function ensureVr(y){st.tax.vatr=st.tax.vatr||{};if(!st.tax.vatr[y]){st.tax.vatr[y]=[1,2,3,4].map(q=>({id:pid(),q,date:"",amount:"",paid:false}));return true}return false}
// VAT back on the quarter's expenses minus VAT charged on the quarter's invoices (positive = the state owes you)
function vatQ(y,q){const inQ=d=>{const s=String(d||"");return s.slice(0,4)===String(y)&&Math.ceil(+s.slice(5,7)/3)===q};
 return r2(st.items.filter(x=>inQ(x.date)).reduce((a,x)=>a+calc(x).vatBack,0)-st.income.filter(x=>inQ(x.date)).reduce((a,x)=>a+(+x.vat||0),0))}
function ensureVa(y){if(!st.tax.va[y]){st.tax.va[y]=VAD(y).map((d,i)=>({id:pid(),n:i+1,date:d,amount:"",paid:false}));return true}return false}
function taxView(){
 if(ensureVa(taxY))saveRaw();
 yearSel("taxYear",taxY,v=>{taxY=v;taxView()});
 const D=st.tax.debts,VA=st.tax.va[taxY];
 const rem=D.reduce((a,d)=>a+debtRem(d),0),paid=D.reduce((a,d)=>a+debtPaid(d),0)+VA.filter(x=>x.paid).reduce((a,x)=>a+(+x.amount||0),0);
 const vaOpen=VA.filter(x=>!x.paid&&+x.amount>0).reduce((a,x)=>a+(+x.amount||0),0);
 $("tLeftA").textContent=eur(rem+vaOpen);$("tLeftN").textContent=t("nUnpaid",{n:D.filter(d=>debtRem(d)>0).length+VA.filter(x=>!x.paid&&+x.amount>0).length});
 $("tPaidA").textContent=eur(paid);$("tPaidN").textContent="";
 const all=rem+vaOpen+paid,pct=all?Math.round(paid/all*100):0;$("tPct").textContent=t("tPct",{p:pct});$("tBar").style.width=pct+"%";
 $("tDebts").innerHTML=D.length?D.map(d=>{const rm=debtRem(d),pp=d.total?Math.min(100,Math.round(debtPaid(d)/d.total*100)):0;
  return`<div class="card tcard" data-debt="${d.id}"><div class="th"><input type="text" value="${esc(d.title)}" data-df="title" aria-label="${esc(t("tTitleP"))}"><input type="number" class="tot" step="0.01" value="${esc(d.total)}" data-df="total" aria-label="${esc(t("tTotalL"))}"><input type="date" value="${esc(d.due||"")}" data-df="due" aria-label="${esc(t("fDue"))}"><button type="button" class="px" data-dx aria-label="${esc(t("del"))}" style="min-height:36px;background:transparent;color:var(--mute);font-size:17px">✕</button></div>
  <div class="tleft">${esc(t("tRemain",{a:eur(rm),b:eur(+d.total||0)}))}${rm>0&&!(d.inst||[]).some(x=>!x.paid)&&daysTo(d.due)<0?` · <span class="chip bad">${esc(t("stOverdue",{n:-daysTo(d.due)}))}</span>`:""}</div><div class="pbar"><i style="width:${pp}%"></i></div>
  ${(d.inst||[]).map((x,i)=>tRow("inst:"+d.id,x,t("instL",{n:i+1}),{del:true})).join("")}
  <div class="tact"><button class="sec" type="button" data-da="add">${esc(t("tAddInst"))}</button><span class="row small">${esc(t("tSplit"))} <input type="number" min="2" max="36" value="${(d.inst||[]).length>1?(d.inst||[]).length:6}" class="nsplit" style="width:70px;min-height:38px"> ${esc(t("tInst"))} <button class="sec" type="button" data-da="split">OK</button></span>${rm>0?`<button class="pri" type="button" data-da="all">${esc(t("tPayAll"))}</button>`:""}</div></div>`}).join(""):`<p class="empty">${esc(t("tNoBills"))}</p>`;
 $("tVaCard").innerHTML=VA.map((x,i)=>tRow("va",x,i<4?t("vaL",{n:i+1}):t("vaL5"))).join("");
 // VAT you get back from the state, quarter by quarter
 const reg=st.set.vatStatus==="reg";$("tVrW").hidden=!reg;
 if(reg){if(ensureVr(taxY))saveRaw();
  document.querySelector('#v-tax [data-i="tVr"]').textContent=t("tVr",{y:taxY});
  $("tVrCard").innerHTML=st.tax.vatr[taxY].map(x=>{const e=vatQ(taxY,x.q),exp=e>=0?t("vrExp",{a:eur(e)}):t("vrToPay",{a:eur(-e)});
   return`<div class="trow${x.paid?" done":""}" data-k="vatr" data-rid="${x.id}"><span class="lab">${esc(t("quarterL",{q:x.q}))}<small class="mute" style="display:block;font-size:12px">${esc(exp)}</small></span><input type="date" value="${esc(x.date||"")}" data-tf="date" aria-label="${esc(t("vrDate"))}"><input type="number" step="0.01" inputmode="decimal" placeholder="${esc(e>0?eur0(e):"€")}" value="${esc(x.amount??"")}" data-tf="amount" aria-label="${esc(t("pAmount"))}"><button type="button" class="chip ${x.paid?"inc":""}" data-tp>${esc(t(x.paid?"vrGot":"vrWait"))}</button><span></span></div>`}).join("");}
 document.querySelector('#v-tax [data-i="tVa"]').textContent=t("tVa",{y:taxY});
}
function findRow(k,id){
 if(k==="vatr")return st.tax.vatr[taxY].find(x=>x.id===id);
 if(k==="va")return st.tax.va[taxY].find(x=>x.id===id);
 if(k==="soc")return st.tax.soc[socY].find(x=>x.id===id);
 if(k.startsWith("inst:")){const d=st.tax.debts.find(d=>d.id===+k.slice(5));return d&&(d.inst||[]).find(x=>x.id===id)}
}
function rowEvents(root,redraw){
 root.addEventListener("change",e=>{
  const f=e.target.dataset.tf,r=e.target.closest("[data-rid]");
  if(f&&r){const x=findRow(r.dataset.k,+r.dataset.rid);if(x){x[f]=e.target.value.trim();if(r.dataset.k==="soc")linkSocExp(x);tTouch();redraw()}return}
  const df=e.target.dataset.df,c=e.target.closest("[data-debt]");
  if(df&&c){const d=st.tax.debts.find(d=>d.id===+c.dataset.debt);if(d){d[df]=e.target.value.trim();tTouch();redraw()}}
 });
 root.addEventListener("click",e=>{
  const r=e.target.closest("[data-rid]");
  if(r&&e.target.closest("[data-tp]")){const x=findRow(r.dataset.k,+r.dataset.rid);if(x){x.paid=!x.paid;x.paidOn=x.paid?today():"";if(r.dataset.k==="vatr"&&x.paid){if(!x.date)x.date=today();if(!x.amount){const e=vatQ(taxY,x.q);if(e>0)x.amount=String(r2(e))}}if(r.dataset.k==="soc")linkSocExp(x);tTouch();redraw()}return}
  if(r&&e.target.closest("[data-tx]")){const k=r.dataset.k,id=+r.dataset.rid;
   if(k==="soc"){const L=st.tax.soc[socY],x=L.find(y=>y.id===id);if(x){x.paid=false;linkSocExp(x);st.tax.soc[socY]=L.filter(y=>y.id!==id)}}
   else if(k.startsWith("inst:")){const d=st.tax.debts.find(d=>d.id===+k.slice(5));if(d)d.inst=d.inst.filter(y=>y.id!==id)}
   tTouch();redraw();return}
  const c=e.target.closest("[data-debt]");if(!c)return;
  const d=st.tax.debts.find(d=>d.id===+c.dataset.debt);if(!d)return;d.inst=d.inst||[];
  if(e.target.closest("[data-dx]")){if(confirm(t("tDelBill"))){st.tax.debts=st.tax.debts.filter(y=>y!==d);tTouch();redraw()}return}
  const a=e.target.closest("[data-da]");if(!a)return;const rm=debtRem(d);
  if(a.dataset.da==="add")d.inst.push({id:pid(),date:addDays(today(),30),amount:String(r2(rm)),paid:false});
  if(a.dataset.da==="all"&&rm>0){d.inst=d.inst.filter(x=>x.paid);d.inst.push({id:pid(),date:today(),amount:String(r2(rm)),paid:true,paidOn:today()})}
  if(a.dataset.da==="split"){const n=Math.max(2,Math.min(36,+c.querySelector(".nsplit").value||6));
   d.inst=d.inst.filter(x=>x.paid);const left=debtRem(d);if(left<=0)return redraw();
   const start=d.due&&d.due>today()?d.due:addDays(today(),30),per=Math.floor(left/n*100)/100;
   for(let i=0;i<n;i++){const dt=new Date(start+"T12:00:00");dt.setMonth(dt.getMonth()+i);d.inst.push({id:pid(),date:dt.toLocaleDateString("sv-SE"),amount:String(i<n-1?per:r2(left-per*(n-1))),paid:false})}}
  tTouch();redraw();
 });
}
rowEvents($("v-tax"),()=>taxView());
$("tForm").addEventListener("submit",e=>{e.preventDefault();const title=$("tTitle").value.trim();if(!title)return;
 st.tax.debts.push({id:pid(),title,total:$("tTotal").value||"0",due:$("tDue").value||"",inst:[]});$("tTitle").value="";$("tTotal").value="";$("tDue").value="";tTouch();taxView()});

/* social contributions */
function ensureSoc(y){if(!st.tax.soc[y]){st.tax.soc[y]=QD(y).map((d,i)=>({id:pid(),q:i+1,date:d,amount:"",paid:false}));return true}return false}
const socRows=y=>{if(ensureSoc(y))saveRaw();return st.tax.soc[y]};
function socOpen(y){const L=socRows(y).filter(x=>!x.paid&&+x.amount>0);return{n:L.length,a:L.reduce((a,x)=>a+(+x.amount||0),0),o:L.filter(x=>daysTo(x.date)<0).length}}
function socOver(){let n=0;for(const y of Object.keys(st.tax.soc))n+=st.tax.soc[y].filter(x=>!x.paid&&+x.amount>0&&daysTo(x.date)<0).length;return n}
function linkSocExp(x){ // paid contributions become a 100% deductible expense
 const i=st.items.findIndex(y=>y.id===x.exp);
 if(x.paid&&st.tax.toExp&&+x.amount>0){
  const it={vendor:t("socVendor"),desc:(x.q?t("quarterL",{q:x.q}):x.label||t("regL"))+" "+socY,date:x.paidOn||today(),total:String(r2(x.amount)),vat:"0",pro:"100",cat:"social",paid:true,src:"social",u:Date.now()};
  if(i>=0)st.items[i]={...st.items[i],...it};else{x.exp=pid();st.items.unshift({...it,id:x.exp})}
 }else if(i>=0){st.del[st.items[i].id]=Date.now();st.items.splice(i,1);x.exp=0}
}
function socView(){
 yearSel("socYear",socY,v=>{socY=v;socView()});
 const L=socRows(socY),paid=L.filter(x=>x.paid),open=L.filter(x=>!x.paid&&+x.amount>0),sum=a=>a.reduce((s,x)=>s+(+x.amount||0),0);
 $("sLeftA").textContent=eur(sum(open));$("sLeftN").textContent=t("nUnpaid",{n:open.length});
 $("sPaidA").textContent=eur(sum(paid));$("sPaidN").textContent=t("pOf",{a:paid.length,b:L.length});
 const pct=sum(L)?Math.round(sum(paid)/sum(L)*100):0;$("sPct").textContent=t("tPct",{p:pct});$("sBar").style.width=pct+"%";
 $("sRows").innerHTML=L.map(x=>x.q?tRow("soc",x,t("quarterL",{q:x.q})):tRow("soc",x,"",{edit:true,del:true})).join("");
 $("sToExp").checked=st.tax.toExp!==false;
 // estimate from the profit recorded in the app
 const I=st.income.filter(x=>String(x.date).startsWith(socY)),E=st.items.filter(x=>String(x.date).startsWith(socY)&&x.cat!=="social");
 const P=I.reduce((a,x)=>a+net(x),0)-E.reduce((a,x)=>a+calc(x).dedAmt,0);
 let c=0;for(let k=0;k<30;k++){const base=Math.max(0,P-c);c=Math.min(base,75024.54)*0.205+Math.max(0,Math.min(base,110562.42)-75024.54)*0.1416}
 const est=P>0?Math.max(c,890.42*4):0,planned=sum(L);
 $("sEst").innerHTML=`<h2 style="font-size:18px;margin-bottom:8px">${esc(t("sEstT",{y:socY}))}</h2><p class="note">${esc(t("sEst",{p:eur(P),a:eur(est),q:eur(est/4)}))}</p>${planned?`<p class="note"><b>${esc(t("sEstDiff",{a:eur(planned),d:eur(est-planned)}))}</b></p>`:""}<p class="note">${esc(t("sEstNote"))}</p>`;
}
rowEvents($("v-soc"),()=>socView());
$("sAddReg").addEventListener("click",()=>{socRows(socY).push({id:pid(),label:t("regL"),date:addDays(today(),30),amount:"",paid:false});tTouch();socView()});
$("sFill").addEventListener("click",()=>{const L=socRows(socY),f=L.find(x=>x.q&&+x.amount>0);if(!f)return;for(const x of L)if(x.q&&!x.paid&&!(+x.amount>0))x.amount=f.amount;tTouch();socView()});
$("sToExp").addEventListener("change",e=>{st.tax.toExp=e.target.checked;for(const y of Object.keys(st.tax.soc))for(const x of st.tax.soc[y])linkSocExp(x);tTouch();socView()});

/* ---------- personal (non-deductible) spending ---------- */
if(!st.priv||!st.priv.est)st.priv={est:[],u:0};
let privY=String(new Date().getFullYear());
const FREQ={w:52,m:12,y:1};
const yearly=x=>(+x.a||0)*(FREQ[x.f]||12);
function platiYear(y){ // every bill of the Payments tab in year y; months still to come use the monthly list
 let sum=0;const cur=curKey(),tpl=st.plati.tpl.reduce((a,x)=>a+(+x.s||0),0);
 for(let m=1;m<=12;m++){const k=`${y}-${String(m).padStart(2,"0")}`,L=st.plati.m[k];
  if(L)sum+=L.reduce((a,x)=>a+(+x.s||0),0);else if(k>=cur)sum+=tpl}
 return sum;
}
function privView(){
 yearSel("privYear",privY,v=>{privY=v;privView()});
 const E=st.items.filter(x=>String(x.date).startsWith(privY)&&x.cat!=="social");
 let priv=0,nonded=0;
 for(const x of E){const r=calc(x),rest=Math.max(0,(+x.total||0)-r.vatBack-r.dedAmt);if(x.cat==="private")priv+=rest;else nonded+=rest}
 const pl=platiYear(privY),est=st.priv.est.map(x=>({n:x.n,v:yearly(x)}));
 const SP=(st.priv.spent||[]).filter(x=>String(x.d).startsWith(privY)).sort((a,b)=>String(b.d).localeCompare(String(a.d))||b.id-a.id);
 const spT=SP.reduce((a,x)=>a+(+x.a||0),0);
 $("prSpRows").innerHTML=SP.length?SP.map(x=>`<div class="prow2 sp" data-sid="${x.id}"><input type="text" value="${esc(x.n)}" data-sf="n" aria-label="${esc(t("prName"))}"><input type="number" step="0.01" value="${esc(x.a)}" data-sf="a" aria-label="${esc(t("pAmount"))}"><input type="date" value="${esc(x.d)}" data-sf="d" aria-label="${esc(t("date"))}"><button type="button" class="px" data-sx aria-label="${esc(t("del"))}">✕</button></div>`).join(""):`<p class="empty">${esc(t("prNoSpent"))}</p>`;
 const parts=[[t("prSpent"),spT],[t("prPlati"),pl],...est.map(x=>[x.n||"?",x.v]),[t("prPrivate"),priv],[t("prNonDed"),nonded]].filter(p=>p[1]>0);
 const tot=parts.reduce((a,p)=>a+p[1],0);
 $("prYA").textContent=eur(tot);$("prMA").textContent=eur(tot/12);
 const inc=st.income.filter(x=>String(x.date).startsWith(privY)).reduce((a,x)=>a+net(x),0);
 $("prSA").textContent=inc?Math.round(tot/inc*100)+"%":"–";$("prSN").textContent=inc?t("prOfInc",{a:eur(inc)}):"";
 const mx=Math.max(1,...parts.map(p=>p[1]));
 $("prBars").innerHTML=parts.length?parts.sort((a,b)=>b[1]-a[1]).map(([n,v])=>`<div><p><span>${esc(n)}</span><span>${eur0(v)} <span class="mute">· ${eur0(v/12)}/${esc(t("moShort"))}</span></span></p><em><b style="width:${Math.max(2,v/mx*100)}%"></b></em></div>`).join(""):`<p class="empty">${esc(t("prEmpty"))}</p>`;
 $("prRows").innerHTML=st.priv.est.length?st.priv.est.map(x=>`<div class="prow2" data-eid="${x.id}"><input type="text" value="${esc(x.n)}" data-ef="n" aria-label="${esc(t("prName"))}"><input type="number" step="0.01" value="${esc(x.a)}" data-ef="a" aria-label="${esc(t("pAmount"))}"><select data-ef="f" aria-label="${esc(t("prFreq"))}">${["w","m","y"].map(f=>`<option value="${f}"${x.f===f?" selected":""}>${esc(t("f"+f))}</option>`).join("")}</select><b>${esc(t("prYearly",{a:eur0(yearly(x))}))}</b><button type="button" class="px" data-ex aria-label="${esc(t("del"))}">✕</button></div>`).join(""):`<p class="empty">${esc(t("prNoEst"))}</p>`;
}
const pTouchPriv=()=>{st.priv.u=Date.now();save();privView()};
$("prRows").addEventListener("change",e=>{const f=e.target.dataset.ef,r=e.target.closest("[data-eid]");if(!f||!r)return;const x=st.priv.est.find(y=>y.id===+r.dataset.eid);if(x){x[f]=e.target.value.trim();pTouchPriv()}});
$("prRows").addEventListener("click",e=>{if(!e.target.closest("[data-ex]"))return;const r=e.target.closest("[data-eid]");st.priv.est=st.priv.est.filter(y=>y.id!==+r.dataset.eid);pTouchPriv()});
$("prSpForm").addEventListener("submit",e=>{e.preventDefault();const n=$("prSpN").value.trim(),a=$("prSpA").value;if(!n||!a)return;
 (st.priv.spent=st.priv.spent||[]).push({id:pid(),n,a,d:$("prSpD").value||today(),u:Date.now()});$("prSpN").value="";$("prSpA").value="";$("prSpD").value=today();pTouchPriv();badges()});
$("prSpRows").addEventListener("change",e=>{const f=e.target.dataset.sf,r=e.target.closest("[data-sid]");if(!f||!r)return;const x=(st.priv.spent||[]).find(y=>y.id===+r.dataset.sid);if(x){x[f]=e.target.value.trim();x.u=Date.now();pTouchPriv()}});
$("prSpRows").addEventListener("click",e=>{if(!e.target.closest("[data-sx]"))return;const id=+e.target.closest("[data-sid]").dataset.sid;st.del[id]=Date.now();st.priv.spent=(st.priv.spent||[]).filter(y=>y.id!==id);pTouchPriv()});
$("prSpD").value=today();
$("prForm").addEventListener("submit",e=>{e.preventDefault();const n=$("prN").value.trim();if(!n)return;st.priv.est.push({id:pid(),n,a:$("prA").value||"0",f:$("prF").value});$("prN").value="";$("prA").value="";pTouchPriv()});

const lastDayM=k=>{const d=new Date(k+"-01T12:00:00");d.setMonth(d.getMonth()+1);d.setDate(0);return d.toLocaleDateString("sv-SE")};

/* ---------- Wi-Fi sync PC <-> phone ---------- */
function applyState(m){st.items=m.items;st.income=m.income;st.del=m.del;st.set=m.set;st.setU=m.setU;if(m.plati)st.plati=m.plati;if(m.tax)st.tax=m.tax;if(m.priv)st.priv=m.priv;saveRaw();fillYears();loadSettings();render()}
const isNative=()=>!!(window.Capacitor&&Capacitor.isNativePlatform&&Capacitor.isNativePlatform());
if(D&&D.sync){
 $("syncPc").hidden=false;$("syncWeb").hidden=true;
 const show=async()=>{const i=await D.sync.info();$("sAddr").textContent=i.ips[0]||"–";$("sCode").textContent=i.code;
  $("sDevs").textContent=i.devices.length?t("syncDevices",{n:i.devices.length})+(i.devices.some(d=>d.last)?" · "+t("syncLastAt",{d:new Date(i.devices.map(d=>d.last).filter(Boolean).sort().pop()).toLocaleString(I18N.locale)}):""):t("syncNone")};
 show();D.sync.onChanged(show);addEventListener("hashchange",()=>{if(location.hash==="#settings")show()});
 $("sForget").addEventListener("click",async()=>{await D.sync.forget();show()});
 D.sync.onMerge(async remote=>{
  if(remote&&remote.__op==="docGet"){const d=await DocDB.get(+remote.id).catch(()=>null);return d?await docWire(d):null}
  if(remote&&remote.__op==="docPut"){if(remote.doc&&remote.id){await keepDoc(+remote.id,docUnwire(remote.doc));render()}return null}
  const m=AcSync.merge(st,remote);applyState(m);return{...AcSync.outgoing(st),docIds:[...hasDoc]}});
}else if(isNative()){
 $("syncPhone").hidden=false;$("syncWeb").hidden=true;
 const SK="diazcomptabilite.sync";let cfg={};try{cfg=JSON.parse(localStorage.getItem(SK))||{}}catch(e){}
 const keep=()=>{try{localStorage.setItem(SK,JSON.stringify(cfg))}catch(e){}};
 async function http(method,url,data,token,ms){
  const H=window.Capacitor.Plugins.CapacitorHttp,headers={"content-type":"application/json"};if(token)headers.authorization="Bearer "+token;
  if(H){const r=await H.request({url,method,headers,data,connectTimeout:ms||4000,readTimeout:Math.max(ms||4000,30000)});let d=r.data;if(typeof d==="string"){try{d=JSON.parse(d)}catch(e){}}return{status:r.status,data:d}}
  const ctl=new AbortController(),tm=setTimeout(()=>ctl.abort(),ms||4000);
  try{const r=await fetch(url,{method,headers,body:data?JSON.stringify(data):undefined,signal:ctl.signal});return{status:r.status,data:await r.json().catch(()=>null)}}finally{clearTimeout(tm)}
 }
 const url=(h,p)=>`http://${h}:48124/diazcomptabilite/${p}`;
 const ui=msg=>{const on=!!cfg.token;$("sPairForm").hidden=on;$("sConnect").hidden=on;$("sNow").hidden=!on;$("sOff").hidden=!on;
  $("sState").textContent=msg||(on?t("syncOk",{h:cfg.hostName||cfg.host,d:cfg.last?new Date(cfg.last).toLocaleString(I18N.locale):"—"}):"")};
 ui();
 $("sConnect").addEventListener("click",async()=>{
  const h=$("sHost").value.trim(),code=$("sPin").value.trim();if(!h||!code)return;
  ui(t("syncBusy"));
  try{const r=await http("POST",url(h,"pair"),{code,name:"Android"});
   if(r.status===200&&r.data&&r.data.token){cfg={host:h,token:r.data.token,id:r.data.id,hostName:r.data.host,last:""};keep();ui();syncNow(true)}
   else ui(r.status===403?t("syncBadCode"):r.status===429?t("syncWait"):t("syncNoPc"))}
  catch(e){ui(t("syncNoPc"))}
 });
 $("sOff").addEventListener("click",()=>{cfg={};keep();ui()});
 $("sNow").addEventListener("click",()=>syncNow(true));
 let busy=false,lastScan=0;
 async function findPc(){ // the PC may have a new address: look for it on the same network
  if(Date.now()-lastScan<10*60e3||!cfg.host)return false;lastScan=Date.now();
  const base=cfg.host.split(".").slice(0,3).join(".");
  for(let s=1;s<255;s+=32){
   const hits=await Promise.all(Array.from({length:Math.min(32,255-s)},(_,k)=>`${base}.${s+k}`).map(h=>http("GET",url(h,"hello"),null,null,1200).then(r=>r.data&&r.data.id===cfg.id?h:null).catch(()=>null)));
   const h=hits.find(Boolean);if(h){cfg.host=h;keep();return true}
  }
  return false;
 }
 async function syncNow(manual){
  if(busy||!cfg.token)return;busy=true;if(manual)ui(t("syncBusy"));
  try{
   let r;
   try{r=await http("POST",url(cfg.host,"sync"),{state:AcSync.outgoing(st)},cfg.token)}
   catch(e){if(await findPc())r=await http("POST",url(cfg.host,"sync"),{state:AcSync.outgoing(st)},cfg.token);else throw e}
   if(r.status===401){cfg={};keep();ui(t("syncRepair"));return}
   if(r.status!==200||!r.data||!r.data.state)throw new Error("bad");
   const before={items:st.items,income:st.income};const m=AcSync.merge(st,r.data.state);applyState(m);
   cfg.last=new Date().toISOString();cfg.hostName=r.data.host||cfg.hostName;keep();
   const n=AcSync.changes(before,m);ui(manual&&n?t("syncDone",{n}):"");
   if(Array.isArray(r.data.state.docIds)){remoteDocs=new Set(r.data.state.docIds);try{localStorage.setItem("diazcomptabilite.remoteDocs",JSON.stringify([...remoteDocs]))}catch(e){}render();
    // send the PC the invoice files scanned on this phone
    const ids=new Set([...st.items,...st.income].map(x=>x.id));let sent=0;
    for(const id of hasDoc){if(remoteDocs.has(id)||!ids.has(id)||sent>=5)continue;const d=await DocDB.get(id).catch(()=>null);if(!d)continue;
     try{const q=await http("POST",url(cfg.host,"doc/put"),{id,doc:await docWire(d)},cfg.token,8000);if(q.status===200){remoteDocs.add(id);sent++}}catch(e){break}}
   }
  }catch(e){if(manual)ui(t("syncNoPc"))}
  finally{busy=false}
 }
 fetchRemoteDoc=async id=>{if(!cfg.token)return null;let r;
  try{r=await http("POST",url(cfg.host,"doc/get"),{id},cfg.token,6000)}catch(e){if(await findPc())r=await http("POST",url(cfg.host,"doc/get"),{id},cfg.token,6000);else throw e}
  return r&&r.status===200&&r.data?r.data.doc:null};
 let tm=null;syncSoon=()=>{clearTimeout(tm);tm=setTimeout(()=>syncNow(false),3000)};
 setTimeout(()=>syncNow(false),2500);setInterval(()=>syncNow(false),2*60e3);
 document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible")syncNow(false)});
}

/* ---------- Settings tabs: only one group of cards is shown at a time ---------- */
{
 const G={palT:"look",profT:"firm",sitT:"firm",pctT:"firm",mailT:"inv",readT:"inv",pSheetT:"inv",drvT:"sync",nasT:"sync",syncT:"sync",dataT:"data",updT:"data",rulesT:"data"};
 const cards=[...document.querySelectorAll("#v-settings>.card")];
 for(const c of cards){const h=c.querySelector("h2[data-i]");c.dataset.g=G[h&&h.dataset.i]||"data"}
 const pick=g=>{for(const b of document.querySelectorAll("#stabs button"))b.classList.toggle("on",b.dataset.g===g);
  for(const c of cards)c.classList.toggle("gOn",c.dataset.g===g);try{localStorage.setItem("diazcomptabilite.stab",g)}catch(e){}};
 let g0="firm";try{g0=localStorage.getItem("diazcomptabilite.stab")||"firm"}catch(e){}
 pick(g0);
 $("stabs").addEventListener("click",e=>{const b=e.target.closest("button[data-g]");if(b)pick(b.dataset.g)});
 window.settingsTab=pick;
}

/* ---------- Google Drive: one shared copy (data + invoice files) reachable from anywhere ---------- */
{
 const DK="diazcomptabilite.drive";let dv={};try{dv=JSON.parse(localStorage.getItem(DK))||{}}catch(e){}
 const keepD=()=>{try{localStorage.setItem(DK,JSON.stringify(dv))}catch(e){}};
 const stEl=$("drvSt"),say=m=>{stEl.textContent=m};
 const ui=m=>{const on=!!(dv.url&&dv.key);$("drvSetup").hidden=on;$("drvOn").hidden=!on;
  say(m!=null?m:on?(dv.err?t("drvErr",{m:dv.err}):dv.last?t("drvOk",{d:new Date(dv.last).toLocaleString(I18N.locale)}):""):"")};
 async function call(op,data){
  const r=await fetch(dv.url,{method:"POST",headers:{"content-type":"text/plain;charset=utf-8"},body:JSON.stringify({key:dv.key,op,...(data||{})}),redirect:"follow",cache:"no-store"});
  const txt=await r.text();let j;try{j=JSON.parse(txt)}catch(e){throw new Error(/<html/i.test(txt)?t("drvNotWeb"):"HTTP "+r.status)}
  if(j.error)throw new Error(j.error==="password"?t("drvBadPass"):j.error);return j}
 const genKey=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>"abcdefghijkmnpqrstuvwxyz23456789"[b%32]).join("");
 async function copyText(txt){$("drvText").value=txt;$("drvText").hidden=false;try{await navigator.clipboard.writeText(txt);return true}catch(e){$("drvText").select();try{return document.execCommand("copy")}catch(x){return false}}}
 $("drvCopy").addEventListener("click",async()=>{
  if(!dv.pend)dv.pend=genKey();keepD();
  const code=(await (await fetch("drive-script.gs.txt")).text()).replace("__PASSWORD__",dv.pend);
  say(await copyText(code)?t("drvCopied"):t("drvCopyHand"))});
 $("drvShare").addEventListener("click",async()=>{const c="ACD1:"+btoa(JSON.stringify({u:dv.url,k:dv.key}));say(await copyText(c)?t("drvCodeCopied"):t("drvCopyHand"))});
 $("drvConnect").addEventListener("click",async()=>{
  const v=$("drvUrl").value.trim();let u=v,k=dv.pend;
  if(/^ACD1:/.test(v)){try{const j=JSON.parse(atob(v.slice(5)));u=j.u;k=j.k}catch(e){return say(t("drvBadCode"))}}
  if(!/^https:\/\/script\.google(usercontent)?\.com\/.+/.test(u||""))return say(t("drvBadUrl"));
  if(!k)return say(t("drvNeedScript"));
  const old=dv;dv={url:u,key:k};say(t("syncBusy"));
  try{await call("docList");keepD();$("drvUrl").value="";$("drvText").hidden=true;ui();driveSync(true)}
  catch(e){dv=old;say(t("drvErr",{m:e.message}))}});
 $("drvNow").addEventListener("click",()=>driveSync(true));
 $("drvOff").addEventListener("click",()=>{dv={};keepD();driveDocs=new Set();try{localStorage.removeItem("diazcomptabilite.driveDocs")}catch(e){};ui();render()});
 let busy=false,again=false;
 async function driveSync(manual){
  if(!dv.url||!dv.key)return;if(busy){again=true;return}busy=true;if(manual)say(t("syncBusy"));
  try{
   for(let i=0;i<3;i++){
    const r=await call("get");
    if(r.state)applyState(AcSync.merge(st,r.state));
    const mine=AcSync.outgoing(st);
    if(r.state&&JSON.stringify(mine)===JSON.stringify(r.state))break;
    const w=await call("put",{state:mine,ver:r.ver});if(!w.conflict)break;
   }
   const L=await call("docList");driveDocs=new Set(L.ids||[]);
   const ids=new Set([...st.items,...st.income].map(x=>x.id)),todo=[...hasDoc].filter(id=>!driveDocs.has(id)&&ids.has(id));
   let n=0;for(const id of todo){if(n>=25){again=true;break}const d=await DocDB.get(id).catch(()=>null);if(!d)continue;
    say(t("drvUp",{n:n+1,t:todo.length}));await call("docPut",{id,doc:await docWire(d)});driveDocs.add(id);n++}
   try{localStorage.setItem("diazcomptabilite.driveDocs",JSON.stringify([...driveDocs]))}catch(e){}
   dv.last=new Date().toISOString();dv.err="";keepD();ui();render();
  }catch(e){dv.err=String(e&&e.message||e).slice(0,160);keepD();ui()}
  finally{busy=false;if(again){again=false;setTimeout(()=>driveSync(false),2000)}}
 }
 driveGet=async id=>dv.url?(await call("docGet",{id})).doc:null;
 let tmr=null;driveSoon=()=>{if(!dv.url)return;clearTimeout(tmr);tmr=setTimeout(()=>driveSync(false),5000)};
 ui();setTimeout(()=>driveSync(false),3000);setInterval(()=>driveSync(false),2*60e3);
 document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible")driveSync(false)});
}

/* ---------- network drive (NAS): one shared file every device merges with ---------- */
{
 const NK="diazcomptabilite.nas";let nas={};try{nas=JSON.parse(localStorage.getItem(NK))||{}}catch(e){}
 const keepN=()=>{try{localStorage.setItem(NK,JSON.stringify(nas))}catch(e){}};
 const P=isNative()&&window.Capacitor.Plugins&&window.Capacitor.Plugins.Nas;
 const pc=!!(D&&D.nas),ok=pc||!!P;
 $("nasWeb").hidden=ok;$("nasCtl").hidden=!ok;$("nasPc").hidden=!pc;$("nasPhone").hidden=!(P&&!pc);
 const ready=()=>pc?!!nas.dir:!!(nas.host&&nas.share);
 const fill=()=>{$("nasDir").value=nas.dir||"";$("nasHost").value=nas.host||"";$("nasShare").value=nas.share||"";$("nasSub").value=nas.sub??"DiazComptabilite";$("nasUser").value=nas.user||"";$("nasPass").value=nas.pass||"";$("nasBak").checked=nas.bak!==undefined?nas.bak:pc;
  $("nasSt").textContent=!ready()?t("nasNone"):nas.err?t("nasErr",{m:nas.err}):nas.last?t("nasOk",{d:new Date(nas.last).toLocaleString(I18N.locale)}):""};
 fill();
 const sub=()=>String(nas.sub??"DiazComptabilite").replace(/^[\\/]+|[\\/]+$/g,"");
 const rel=f=>(sub()?sub()+"/":"")+f;
 async function io(op,text,file){
  if(pc){const r=await D.nas[op](nas.dir,text);if(!r.ok)throw new Error(r.error);return r.v}
  const o={host:nas.host,share:nas.share,user:nas.user||"",pass:nas.pass||""};
  if(op==="read"){const r=await P.read({...o,path:rel("diazcomptabilite-data.json")});return r.exists?r.data:null}
  if(op==="write")return P.write({...o,path:rel("diazcomptabilite-data.json"),data:text});
  if(op==="backup")return P.write({...o,path:rel("backups/"+file),data:text,onlyIfAbsent:true});
 }
 let busy=false;
 async function nasSync(manual){
  if(!ok||!ready()||busy)return;busy=true;if(manual)$("nasSt").textContent=t("nasBusy");
  try{
   const txt=await io("read");let remote=null;
   if(txt){try{const j=JSON.parse(txt);if(j&&j.app==="diazcomptabilite"&&j.state)remote=j.state}catch(e){}}
   if(remote)applyState(AcSync.merge(st,remote));
   const mine=AcSync.outgoing(st);
   if(!remote||JSON.stringify(mine)!==JSON.stringify(remote))await io("write",JSON.stringify({app:"diazcomptabilite",saved:new Date().toISOString(),state:mine}));
   const day=today();
   if((nas.bak!==undefined?nas.bak:pc)&&nas.bakDay!==day){const b=JSON.stringify({app:"diazcomptabilite",saved:new Date().toISOString(),...st,set:{...st.set,apiKey:""}},null,1);await io("backup",b,`diazcomptabilite-backup-${day}.json`);nas.bakDay=day}
   nas.last=new Date().toISOString();nas.err="";keepN();fill();
  }catch(e){nas.err=String(e&&e.message||e).slice(0,160);keepN();if(manual||true)fill()}
  finally{busy=false}
 }
 let tmr=null;nasSoon=()=>{if(!ok||!ready())return;clearTimeout(tmr);tmr=setTimeout(()=>nasSync(false),4000)};
 $("nasSave").addEventListener("click",()=>{
  if(pc)nas.dir=$("nasDir").value.trim();else{nas.host=$("nasHost").value.trim();nas.share=$("nasShare").value.trim().replace(/^[\\/]+|[\\/]+$/g,"");nas.sub=$("nasSub").value.trim();nas.user=$("nasUser").value.trim();nas.pass=$("nasPass").value}
  nas.bak=$("nasBak").checked;nas.err="";keepN();fill();nasSync(true);
 });
 $("nasOff").addEventListener("click",()=>{nas={};keepN();fill()});
 if(pc)$("nasPick").addEventListener("click",async()=>{const d=await D.nas.pick();if(d){$("nasDir").value=d}});
 if(ok){setTimeout(()=>nasSync(false),3000);setInterval(()=>nasSync(false),2*60e3);document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible")nasSync(false)})}
}

/* ---------- shared with update.js ---------- */
window.AcUI={
 banner(msg,btn,fn){$("updMsg").textContent=msg;$("updBtn").textContent=btn;$("updBtn").onclick=fn;$("upd").hidden=false},
 info(x){$("updInfo").textContent=x},
 onCheck(fn){$("updCheck").onclick=fn}
};

loadSettings();fillStatic();route();
}

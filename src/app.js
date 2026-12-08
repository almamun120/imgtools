
import { isNative, saveNative } from "./native.js";
const $=id=>document.getElementById(id);
const items=[];let rot=0,flipH=false,flipV=false,uid=0,tool="resize",eRot=0,eH=false,eV=false;
const EXT={"image/jpeg":"jpg","image/png":"png","image/webp":"webp"};
const bn=n=>String(n).replace(/\d/g,d=>"০১২৩৪৫৬৭৮৯"[d]);
const fmtSize=b=>b<1024?b+" B":b<1048576?(b/1024).toFixed(0)+" KB":(b/1048576).toFixed(2)+" MB";

function updNet(){$("net").textContent=navigator.onLine?"অফলাইনেও কাজ করে":"অফলাইন মোডে চলছে"}
addEventListener("online",updNet);addEventListener("offline",updNet);updNet();

// ---- adding files
const drop=$("drop"),file=$("file");
drop.onclick=()=>file.click();
drop.onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();file.click()}};
["dragenter","dragover"].forEach(t=>drop.addEventListener(t,e=>{e.preventDefault();drop.classList.add("over")}));
["dragleave","drop"].forEach(t=>drop.addEventListener(t,e=>{e.preventDefault();drop.classList.remove("over")}));
drop.addEventListener("drop",e=>add(e.dataTransfer.files));
file.onchange=()=>{add(file.files);file.value=""};
addEventListener("paste",e=>{const f=[...(e.clipboardData?.files||[])];if(f.length)add(f)});

async function add(fl){
  for(const f of fl){
    if(!f.type.startsWith("image/"))continue;
    try{
      const url=URL.createObjectURL(f);
      const img=new Image();img.src=url;await img.decode();
      const it={id:++uid,file:f,img,url,w:img.naturalWidth,h:img.naturalHeight,res:null,err:null};
      items.push(it);
      if(items.length===1&&!$("w").value&&!$("h").value){$("w").value=it.w}
    }catch(e){alert("এই ফাইলটি খোলা যায়নি: "+f.name)}
  }
  render();
}

// ---- targets
function cropRect(sw,sh,it){
  if(it&&it.crop){const c=it.crop;return{x:Math.round(c.x*sw),y:Math.round(c.y*sh),w:Math.max(1,Math.round(c.w*sw)),h:Math.max(1,Math.round(c.h*sh))}}
  const [a,b]=$("ratio").value.split(":").map(Number);
  if(!a||!b)return{x:0,y:0,w:sw,h:sh};
  const r=a/b;let w=sw,h=Math.round(sw/r);if(h>sh){h=sh;w=Math.round(sh*r)}
  return{w:Math.max(1,w),h:Math.max(1,h),x:Math.round((sw-w)*$("cx").value/100),y:Math.round((sh-h)*$("cy").value/100)};
}
function target(it){
  const sw=(eRot%180)?it.h:it.w, sh=(eRot%180)?it.w:it.h;
  if(tool==="crop"){const k=cropRect(sw,sh,it);return[k.w,k.h]}
  if(tool!=="resize")return[sw,sh];
  if($("modeSeg").querySelector("input:checked").value==="pct"){
    const s=$("pct").value/100;return[Math.max(1,Math.round(sw*s)),Math.max(1,Math.round(sh*s))];
  }
  let w=parseInt($("w").value)||0,h=parseInt($("h").value)||0;
  if(!w&&!h)return[sw,sh];
  if(!(w&&h&&!$("lock").checked)){
    if(w)h=Math.round(w*sh/sw);else w=Math.round(h*sw/sh);
  }
  return[Math.min(w,16000),Math.min(h,16000)];
}

// ---- processing
function sharpen(o,k){
  const w=o.width,h=o.height,g=o.getContext("2d"),s=g.getImageData(0,0,w,h),d=g.createImageData(w,h),S=s.data,D=d.data,w4=w*4;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4;D[i+3]=S[i+3];
    for(let c=0;c<3;c++){const p=i+c;
      if(x===0||y===0||x===w-1||y===h-1)D[p]=S[p];
      else{const v=S[p]*(1+4*k)-k*(S[p-4]+S[p+4]+S[p-w4]+S[p+w4]);D[p]=v<0?0:v>255?255:v}}}
  g.putImageData(d,0,0);
}
function noise(o,amt){
  const g=o.getContext("2d"),s=g.getImageData(0,0,o.width,o.height),D=s.data,m=amt*1.2;
  for(let i=0;i<D.length;i+=4){const n=(Math.random()-.5)*m;D[i]+=n;D[i+1]+=n;D[i+2]+=n}
  g.putImageData(s,0,0);
}
function drawMark(g,W,H){
  const t=$("mt").value.trim();if(!t)return;
  const fs=Math.max(8,W*$("ms").value/100),p=$("mp").value,m=fs*.6;
  g.save();g.filter="none";g.globalAlpha=$("mo").value/100;
  g.font=`600 ${fs}px "Noto Sans Bengali",system-ui,sans-serif`;g.fillStyle=$("mc").value;
  g.shadowColor="rgba(0,0,0,.55)";g.shadowBlur=fs/8;g.textBaseline="middle";
  if(p==="tile"){
    const tw=g.measureText(t).width,sx=tw+fs*2,sy=fs*3,R=Math.hypot(W,H);
    g.translate(W/2,H/2);g.rotate(-Math.PI/6);g.textAlign="center";
    for(let y=-R,r=0;y<R;y+=sy,r++)for(let x=-R;x<R;x+=sx)g.fillText(t,x+(r%2?sx/2:0),y);
  }else{
    const L=p.includes("l"),Rt=p.includes("r"),T=p.includes("t"),B=p.includes("b");
    g.textAlign=L?"left":Rt?"right":"center";
    g.fillText(t,L?m:Rt?W-m:W/2,T?m+fs/2:B?H-m-fs/2:H/2);
  }
  g.restore();
}
function makePdf(pages,pg,mm){
  const enc=new TextEncoder(),ch=[],offs=[];let len=0;
  const put=x=>{const u=typeof x==="string"?enc.encode(x):x;ch.push(u);len+=u.length};
  const mg=mm*2.835,N=3+pages.length*3,f=v=>v.toFixed(2);
  put("%PDF-1.4\n");put(new Uint8Array([37,226,227,207,211,10]));
  offs[1]=len;put("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");
  offs[2]=len;put(`2 0 obj\n<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_,i)=>(3+i*3)+" 0 R").join(" ")}] >>\nendobj\n`);
  pages.forEach((p,i)=>{
    const n=3+i*3;let pw,ph,dw,dh,dx,dy;
    if(pg==="fit"){dw=p.w*.75;dh=p.h*.75;pw=dw+2*mg;ph=dh+2*mg;dx=dy=mg}
    else{let[a,b]=pg==="a4"?[595.28,841.89]:[612,792];if(p.w>p.h)[a,b]=[b,a];pw=a;ph=b;
      const k=Math.min((pw-2*mg)/p.w,(ph-2*mg)/p.h);dw=p.w*k;dh=p.h*k;dx=(pw-dw)/2;dy=(ph-dh)/2}
    const cs=`q ${f(dw)} 0 0 ${f(dh)} ${f(dx)} ${f(dy)} cm /Im0 Do Q`;
    offs[n]=len;put(`${n} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${f(pw)} ${f(ph)}] /Resources << /XObject << /Im0 ${n+2} 0 R >> >> /Contents ${n+1} 0 R >>\nendobj\n`);
    offs[n+1]=len;put(`${n+1} 0 obj\n<< /Length ${cs.length} >>\nstream\n${cs}\nendstream\nendobj\n`);
    offs[n+2]=len;put(`${n+2} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${p.w} /Height ${p.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.bytes.length} >>\nstream\n`);
    put(p.bytes);put("\nendstream\nendobj\n");
  });
  const xp=len;put(`xref\n0 ${N}\n0000000000 65535 f \n`);
  for(let i=1;i<N;i++)put(String(offs[i]).padStart(10,"0")+" 00000 n \n");
  put(`trailer\n<< /Size ${N} /Root 1 0 R >>\nstartxref\n${xp}\n%%EOF\n`);
  return new Blob(ch,{type:"application/pdf"});
}
function draw(it,tw,th){
  // rotate/flip on a full-size canvas, then step-down scale for quality
  const rw=(eRot%180)?it.h:it.w, rh=(eRot%180)?it.w:it.h;
  let c=document.createElement("canvas");c.width=rw;c.height=rh;
  let x=c.getContext("2d");
  x.translate(rw/2,rh/2);x.rotate(eRot*Math.PI/180);x.scale(eH?-1:1,eV?-1:1);
  x.drawImage(it.img,-it.w/2,-it.h/2);
  let cw=rw,ch=rh;
  if(tool==="crop"){const k=cropRect(rw,rh,it),n=document.createElement("canvas");n.width=k.w;n.height=k.h;n.getContext("2d").drawImage(c,-k.x,-k.y);c=n;cw=k.w;ch=k.h}
  while(cw/2>=tw&&ch/2>=th&&cw>1&&ch>1){
    const n=document.createElement("canvas");n.width=Math.max(1,cw>>1);n.height=Math.max(1,ch>>1);
    const g=n.getContext("2d");g.imageSmoothingQuality="high";g.drawImage(c,0,0,n.width,n.height);
    c=n;cw=n.width;ch=n.height;
  }
  const o=document.createElement("canvas");o.width=tw;o.height=th;
  const g=o.getContext("2d");g.imageSmoothingQuality="high";
  if(tool==="edit")g.filter=filterStr().replace(/blur\(([\d.]+)px\)/,(m,p)=>"blur("+(p*tw/600)+"px)");
  g.drawImage(c,0,0,tw,th);
  if(tool==="edit"){
    const s=+$("sh").value,n=+$("nz").value,v=+$("vg").value;
    if(s)sharpen(o,s/100*1.5);
    if(n)noise(o,n);
    if(v){const r=g.createRadialGradient(tw/2,th/2,Math.min(tw,th)*.25,tw/2,th/2,Math.hypot(tw,th)/2);
      r.addColorStop(0,"rgba(0,0,0,0)");r.addColorStop(1,`rgba(0,0,0,${v/100*.9})`);g.filter="none";g.fillStyle=r;g.fillRect(0,0,tw,th)}
  }
  if(tool==="mark")drawMark(g,tw,th);
  return o;
}
const toBlob=(c,t,q)=>new Promise(r=>c.toBlob(r,t,q));

async function process(it){
  it.err=null;
  eRot=tool==="rotate"?rot:0;eH=tool==="rotate"&&flipH;eV=tool==="rotate"&&flipV;
  let type=$("fmt").value;if(type==="orig")type=EXT[it.file.type]?it.file.type:"image/png";
  const [tw,th]=target(it);
  let c=draw(it,tw,th);
  if(type==="image/jpeg"){ // flatten transparency onto white
    const f=document.createElement("canvas");f.width=tw;f.height=th;const g=f.getContext("2d");
    g.fillStyle="#fff";g.fillRect(0,0,tw,th);g.drawImage(c,0,0);c=f;
  }
  let q=$("q").value/100,blob;
  const maxB=(parseInt($("kb").value)||0)*1024;
  if(type!=="image/png"&&maxB){
    let lo=.05,hi=q;blob=await toBlob(c,type,hi);
    if(blob.size>maxB){
      for(let i=0;i<8;i++){const m=(lo+hi)/2;const b=await toBlob(c,type,m);if(b.size>maxB)hi=m;else{lo=m;blob=b}}
      if(blob.size>maxB)blob=await toBlob(c,type,lo);
      if(blob.size>maxB)it.err="এই মাপে "+fmtSize(maxB)+" এ আনা যায়নি; মাপ আরও কমান।";
    }
  }else blob=await toBlob(c,type,q);
  if(!blob||blob.type!==type&&type==="image/webp"){it.err="এই ডিভাইসে "+type.split("/")[1].toUpperCase()+" সাপোর্ট নেই।"}
  if(it.res?.url)URL.revokeObjectURL(it.res.url);
  it.res={blob,url:URL.createObjectURL(blob),w:tw,h:th,type,name:it.file.name.replace(/\.[^.]+$/,"")+"-"+tw+"x"+th+"."+EXT[blob.type||type]};
}

async function pdfPage(it){
  let[w,h]=target(it);const k=Math.min(1,2400/Math.max(w,h));w=Math.max(1,Math.round(w*k));h=Math.max(1,Math.round(h*k));
  const c=draw(it,w,h),f=document.createElement("canvas");f.width=w;f.height=h;
  const g=f.getContext("2d");g.fillStyle="#fff";g.fillRect(0,0,w,h);g.drawImage(c,0,0);
  const b=await toBlob(f,"image/jpeg",$("q").value/100);
  return{w,h,bytes:new Uint8Array(await b.arrayBuffer())};
}
async function buildPdf(){
  eRot=0;eH=false;eV=false;
  const pages=[];for(const it of items)pages.push(await pdfPage(it));
  const blob=makePdf(pages,$("pg").value,+$("pm").value),out=$("pdfOut");
  out.textContent="PDF তৈরি হয়েছে: "+bn(pages.length)+" পাতা, "+fmtSize(blob.size)+" ";out.className="m ok";
  const bt=document.createElement("button");bt.className="pri";bt.textContent="PDF নামান";bt.onclick=()=>save(blob,"images.pdf");out.append(bt);
  save(blob,"images.pdf");
}
$("go").onclick=async()=>{
  const b=$("go");b.disabled=true;b.textContent="কাজ চলছে…";
  if(tool==="pdf"){try{await buildPdf()}catch(e){alert("PDF হয়নি: "+(e.message||e))}b.textContent=LABEL[tool];b.disabled=!items.length;return}
  for(const it of items){try{await process(it)}catch(e){it.err="ত্রুটি: "+e.message}render()}
  b.textContent=LABEL[tool];b.disabled=!items.length;
};

// ---- download / zip
function save(blob,name){
  if(isNative()){saveNative(blob,name).catch(e=>alert("সেভ হয়নি: "+(e.message||e)));return}
  const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),20000)}
const crcT=(()=>{const t=[];for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
const crc=u=>{let c=~0;for(let i=0;i<u.length;i++)c=crcT[(c^u[i])&255]^(c>>>8);return(~c)>>>0};
async function makeZip(files){
  const enc=new TextEncoder(),parts=[],cen=[];let off=0;
  for(const f of files){
    const d=new Uint8Array(await f.blob.arrayBuffer()),nm=enc.encode(f.name),cr=crc(d);
    const h=new DataView(new ArrayBuffer(30));
    h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0x0800,true);h.setUint32(14,cr,true);h.setUint32(18,d.length,true);h.setUint32(22,d.length,true);h.setUint16(26,nm.length,true);
    parts.push(h.buffer,nm,d);
    const e=new DataView(new ArrayBuffer(46));
    e.setUint32(0,0x02014b50,true);e.setUint16(4,20,true);e.setUint16(6,20,true);e.setUint16(8,0x0800,true);e.setUint32(16,cr,true);e.setUint32(20,d.length,true);e.setUint32(24,d.length,true);e.setUint16(28,nm.length,true);e.setUint32(42,off,true);
    cen.push(e.buffer,nm);off+=30+nm.length+d.length;
  }
  const cs=cen.reduce((s,b)=>s+b.byteLength,0),end=new DataView(new ArrayBuffer(22));
  end.setUint32(0,0x06054b50,true);end.setUint16(8,files.length,true);end.setUint16(10,files.length,true);end.setUint32(12,cs,true);end.setUint32(16,off,true);
  return new Blob([...parts,...cen,end.buffer],{type:"application/zip"});
}
$("zip").onclick=async()=>{
  const used=new Set(),files=[];
  for(const it of items.filter(i=>i.res)){let n=it.res.name,k=1;while(used.has(n))n=it.res.name.replace(/(\.[^.]+)$/,"-"+(++k)+"$1");used.add(n);files.push({name:n,blob:it.res.blob})}
  if(files.length)save(await makeZip(files),"resized-images.zip");
};
$("clr").onclick=()=>{items.forEach(i=>{URL.revokeObjectURL(i.url);i.res&&URL.revokeObjectURL(i.res.url)});items.length=0;render()};

// ---- ui
function render(){
  $("cnt").textContent="ছবি ("+bn(items.length)+")";
  $("go").disabled=!items.length;$("clr").disabled=!items.length;
  $("zip").disabled=!items.some(i=>i.res);
  const L=$("list");L.textContent="";
  if(!items.length){L.innerHTML='<div class="empty">এখনো কোনো ছবি নেই। উপরে ছবি বেছে নিন।</div>';return}
  for(const it of items){
    const d=document.createElement("div");d.className="item";
    const im=document.createElement("img");im.src=it.res?it.res.url:it.url;im.alt="";if(!it.res&&tool==="edit")im.style.filter=filterStr();
    const mid=document.createElement("div");mid.style.minWidth="0";
    const n=document.createElement("div");n.className="n";n.textContent=it.file.name;
    const m=document.createElement("div");m.className="m";
    m.textContent=`মূল: ${it.w}×${it.h}, ${fmtSize(it.file.size)}`;
    mid.append(n,m);
    if(tool==="crop"&&it.crop){const c=document.createElement("div");c.className="m ok";c.textContent="ক্রপ এলাকা ঠিক করা আছে";mid.append(c)}
    if(it.res){
      const r=document.createElement("div");r.className="m ok";
      const diff=Math.round((1-it.res.blob.size/it.file.size)*100);
      r.textContent=`নতুন: ${it.res.w}×${it.res.h}, ${fmtSize(it.res.blob.size)} (${diff>=0?bn(diff)+"% ছোট":bn(-diff)+"% বড়"})`;
      mid.append(r);
    }
    if(it.err){const e=document.createElement("div");e.className="m bad";e.textContent=it.err;mid.append(e)}
    const act=document.createElement("div");act.className="act";
    if(it.res){const b=document.createElement("button");b.className="pri";b.textContent="নামান";b.onclick=()=>save(it.res.blob,it.res.name);act.append(b)}
    if(tool==="crop"){const c=document.createElement("button");c.textContent="কাটুন";c.onclick=()=>openCrop(it);act.append(c)}
    if(tool==="pdf"&&items.indexOf(it)>0){const u=document.createElement("button");u.textContent="↑";u.setAttribute("aria-label","উপরে নিন");u.onclick=()=>{const i=items.indexOf(it);items.splice(i,1);items.splice(i-1,0,it);render()};act.append(u)}
    const x=document.createElement("button");x.textContent="সরান";x.setAttribute("aria-label",it.file.name+" সরান");
    x.onclick=()=>{URL.revokeObjectURL(it.url);it.res&&URL.revokeObjectURL(it.res.url);items.splice(items.indexOf(it),1);render()};
    act.append(x);d.append(im,mid,act);L.append(d);
  }
}
function tState(){
  const p=[];if(rot)p.push(rot+"° ঘোরানো");if(flipH)p.push("আড়াআড়ি উল্টানো");if(flipV)p.push("লম্বালম্বি উল্টানো");
  $("tState").textContent=p.length?"প্রযোজ্য: "+p.join(", "):"";
  $("fH").setAttribute("aria-pressed",flipH);$("fV").setAttribute("aria-pressed",flipV);
  $("fH").style.background=flipH?"var(--soft)":"";$("fV").style.background=flipV?"var(--soft)":"";
}
$("rotL").onclick=()=>{rot=(rot+270)%360;tState()};
$("rotR").onclick=()=>{rot=(rot+90)%360;tState()};
$("fH").onclick=()=>{flipH=!flipH;tState()};
$("fV").onclick=()=>{flipV=!flipV;tState()};
$("modeSeg").onchange=()=>{const p=$("modeSeg").querySelector("input:checked").value==="pct";$("pxBox").hidden=p;$("pctBox").hidden=!p};
$("pct").oninput=()=>$("pctV").textContent=$("pct").value;
$("q").oninput=()=>$("qV").textContent=$("q").value;
$("fmt").onchange=()=>{$("qBox").style.opacity=$("fmt").value==="image/png"?.5:1};
// typing in one dimension clears a stale value in the other when locked
$("w").oninput=()=>{if($("lock").checked)$("h").value=""};
$("h").oninput=()=>{if($("lock").checked)$("w").value=""};
tState();
const filterStr=()=>`brightness(${$("br").value}%) contrast(${$("co").value}%) saturate(${$("sa").value}%) hue-rotate(${$("hu").value}deg) blur(${$("bl").value}px) grayscale(${$("gs").value}%) sepia(${$("se").value}%) invert(${$("iv").checked?100:0}%)`;
document.querySelectorAll(".ed").forEach(el=>el.oninput=()=>{const v=$(el.id+"V");if(v)v.textContent=el.value;render()});
$("edReset").onclick=()=>{["br","co","sa"].forEach(i=>{$(i).value=100;$(i+"V").textContent=100});["hu","bl","gs","se","sh","vg","nz"].forEach(i=>{$(i).value=0;$(i+"V").textContent=0});$("iv").checked=false;render()};
const cm=$("cm"),cw=$("cw"),cr=$("cr"),clamp=v=>Math.min(1,Math.max(0,v));
let cIt=null,rc=null,drag=null;
const fixedAr=()=>{const[a,b]=$("ratio").value.split(":").map(Number);return a&&b?a/b:0};
const paint=()=>{cr.style.left=rc.x*100+"%";cr.style.top=rc.y*100+"%";cr.style.width=rc.w*100+"%";cr.style.height=rc.h*100+"%"};
function defRect(it){const k=cropRect(it.w,it.h,null);return{x:k.x/it.w,y:k.y/it.h,w:k.w/it.w,h:k.h/it.h}}
function openCrop(it){cIt=it;const im=$("ci");im.onload=()=>{rc=it.crop?{...it.crop}:defRect(it);paint()};im.src=it.url;cm.hidden=false}
cw.addEventListener("pointerdown",e=>{
  const h=e.target.dataset.h;if(!h&&!e.target.closest(".cr"))return;
  drag={h,sx:e.clientX,sy:e.clientY,r0:{...rc},b:cw.getBoundingClientRect()};cw.setPointerCapture(e.pointerId);e.preventDefault();
});
cw.addEventListener("pointermove",e=>{
  if(!drag)return;const{b,r0,h}=drag;
  if(!h){rc.x=Math.min(Math.max(r0.x+(e.clientX-drag.sx)/b.width,0),1-r0.w);rc.y=Math.min(Math.max(r0.y+(e.clientY-drag.sy)/b.height,0),1-r0.h)}
  else{
    const px=clamp((e.clientX-b.left)/b.width),py=clamp((e.clientY-b.top)/b.height);
    const ax=h.includes("w")?r0.x+r0.w:r0.x,ay=h.includes("n")?r0.y+r0.h:r0.y,sx=px<ax?-1:1,sy=py<ay?-1:1;
    let w=Math.min(Math.abs(px-ax),sx>0?1-ax:ax),hh=Math.min(Math.abs(py-ay),sy>0?1-ay:ay);
    const ar=fixedAr();
    if(ar){const h2=w*cIt.w/(ar*cIt.h);if(h2>hh)w=hh*ar*cIt.h/cIt.w;else hh=h2}
    w=Math.max(w,.03);hh=Math.max(hh,.03);
    rc={x:sx>0?ax:ax-w,y:sy>0?ay:ay-hh,w,h:hh};
  }
  paint();
});
["pointerup","pointercancel"].forEach(t=>cw.addEventListener(t,()=>{drag=null}));
$("cOk").onclick=()=>{cIt.crop={...rc};cm.hidden=true;render()};
$("cReset").onclick=()=>{cIt.crop=null;rc=defRect(cIt);paint()};
$("cNo").onclick=()=>{cm.hidden=true};
$("ratio").onchange=()=>{items.forEach(i=>{i.crop=null});render()};
const LABEL={mark:"মার্ক বসান",pdf:"PDF বানান",edit:"এডিট করুন",resize:"রিসাইজ করুন",crop:"ক্রপ করুন",compress:"কমপ্রেস করুন",convert:"কনভার্ট করুন",rotate:"প্রয়োগ করুন"};
$("tabs").onclick=e=>{
  const t=e.target.closest("button");if(!t)return;tool=t.dataset.t;
  $("tabs").querySelectorAll("button").forEach(x=>x.classList.toggle("on",x===t));
  document.querySelectorAll("[data-for]").forEach(el=>el.classList.toggle("nt",!el.dataset.for.split(" ").includes(tool)));
  if(tool==="convert"&&$("fmt").value==="orig"){$("fmt").value="image/jpeg"}
  $("go").textContent=LABEL[tool];render();
};
document.querySelectorAll("[data-for]").forEach(el=>el.classList.toggle("nt",!el.dataset.for.split(" ").includes(tool)));

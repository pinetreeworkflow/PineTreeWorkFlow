
const COLORS=["#8b3dff","#a855f7","#6d28d9","#c084fc","#7c3aed","#d946ef","#9333ea","#a78bfa"];
const MONTHS=["January","February","March","April","May","June","July","August","September","October","November","December"];
import { claude, sb, claimInvite, claimFirstOwner, ownerExists, signOut, refreshAll, sendPasswordReset } from "./backend.js";
const LINK=location.origin+"/";
const FEATURES={ai:false};
const TYPES=["Control","Boundary","Prelim","Staking","Grading","As-Built","UAV (Drone)","Truck Maintenance"];
let claimError="",invites=[],invitesLoaded=false,membersLoaded=false,pendingCode="",icoll=null,claiming=false,suggestions=[],scoll=null,typeFilter=new Set(),editMode=false,isOwnerR=false,dbRef=null,ncoll=null,adminNotes=[],sharedNotes=[],myName0="",members=[],myId=null,owner=false,isAdmin=false,myName="Crew",U=null,sample=null,mcoll=null,gotAccess=false,photos=[],photoColl=null,assets=null,downloads=null,reports=[],projects=[],cur=null,pcoll=null,favs=[],coll=null,view=new Date(),sel=new Date(),local=false;
const $=id=>document.getElementById(id);
const key=d=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
const parse=k=>{const[a,b,c]=k.split("-").map(Number);return new Date(a,b-1,c)};
const color=n=>{let h=0;for(const c of n||"")h=(h*31+c.charCodeAt(0))%COLORS.length;return COLORS[h]};
const el=(t,p={},kids=[])=>{const e=document.createElement(t);for(const k in p){if(k==="text")e.textContent=p[k];else if(k==="cls")e.className=p[k];else if(k.startsWith("on"))e[k]=p[k];else e.setAttribute(k,p[k])}[].concat(kids).forEach(c=>e.append(c));return e};
const store={get(k){try{return localStorage.getItem(k)||""}catch(e){return""}},set(k,v){try{localStorage.setItem(k,v)}catch(e){}}};
try{favs=JSON.parse(store.get("favs")||"[]")}catch(e){favs=[]}
const tm=r=>!typeFilter.size||(r.types||[]).some(t=>typeFilter.has(t==="As-built"?"As-Built":t));
const byDay=k=>reports.filter(r=>r.projectId===cur?.id&&r.date===k&&tm(r));
function renderFilter(){
  const F=$("fbar");if(!F||!cur)return;
  const old=F.firstChild?F.firstChild.scrollLeft:0;
  const mk=view.getFullYear()+"-"+String(view.getMonth()+1).padStart(2,"0"),cnt={};
  reports.forEach(r=>{if(r.projectId===cur.id&&(r.date||"").startsWith(mk))(r.types||[]).forEach(t=>{const n=t==="As-built"?"As-Built":t;cnt[n]=(cnt[n]||0)+1})});
  const chip=(t,on,fn,n)=>el("button",{style:"flex:none;border:0;border-radius:18px;font:inherit;font-size:14px;cursor:pointer;padding:8px 14px;white-space:nowrap;background:"+(on?"var(--red)":"var(--card)")+";color:"+(on?"#fff":"var(--fg)"),onclick:fn,text:n!=null?t+" · "+n:t});
  const upd=()=>{renderCal();renderList()};
  const row=el("div",{style:"display:flex;gap:8px;overflow-x:auto;padding:10px 16px;border-top:1px solid var(--line);-webkit-overflow-scrolling:touch"},[
    chip("All",!typeFilter.size,()=>{typeFilter.clear();upd()}),
    ...TYPES.map(t=>chip(t,typeFilter.has(t),()=>{typeFilter.has(t)?typeFilter.delete(t):typeFilter.add(t);upd()},cnt[t]||0))]);
  F.replaceChildren(row);row.scrollLeft=old;
}
function renderHome(){
  const q=$("search").value.trim().toLowerCase(),L=$("plist");L.replaceChildren();
  if(editMode)L.append(el("div",{style:"display:flex;justify-content:space-between;align-items:center;background:var(--card);border-radius:12px;padding:10px 12px;margin-bottom:10px"},[el("span",{text:"Tap a project to edit it",style:"color:var(--sub)"}),el("button",{cls:"sm",text:"Done",onclick:()=>{editMode=false;renderHome()}})]));
  const list=projects.filter(p=>(p.name||"").toLowerCase().includes(q)).sort((a,b)=>(favs.includes(b.id)-favs.includes(a.id))||(a.name||"").localeCompare(b.name||""));
  if(!list.length)L.append(el("div",{cls:"empty",text:projects.length?"No projects match your search.":"No projects yet. Tap + to create one."}));
  list.forEach(p=>{
    const f=favs.includes(p.id),n=reports.filter(r=>r.projectId===p.id).length;
    const star=el("button",{"aria-label":"Favorite",text:f?"★":"☆",style:"background:none;border:0;font-size:24px;color:"+(f?"#ffcc00":"var(--red)")+";cursor:pointer;padding:4px 8px",onclick:e=>{e.stopPropagation();favs=f?favs.filter(x=>x!==p.id):[...favs,p.id];store.set("favs",JSON.stringify(favs));renderHome()}});
    L.append(el("div",{cls:"task",onclick:()=>editMode?openEditProject(p):openProject(p)},[el("div",{style:"flex:1"},[el("b",{text:p.name}),el("small",{text:n+(n===1?" task":" tasks")})]),star]));
  });
}
function fabUpd(){$("fab").hidden=!gotAccess||!!cur||!isAdmin;$("addbtn").hidden=$("addlab").hidden=!gotAccess||!cur}
function openProject(p){cur=p;typeFilter.clear();fabUpd();sel=new Date();view=new Date();$("home").hidden=true;$("proj").hidden=false;$("title").textContent="";renderCal();renderList();window.scrollTo(0,0)}
function goHome(){cur=null;fabUpd();$("proj").hidden=true;$("home").hidden=false;renderHome()}
function openTopMenu(anchor){
  const back=el("div",{style:"position:fixed;inset:0;z-index:45"});
  const r=anchor.getBoundingClientRect();
  const done=()=>{back.remove();panel.remove()};
  const panel=el("div",{style:"position:fixed;z-index:46;min-width:180px;background:var(--bg);border:1px solid var(--line);border-radius:12px;box-shadow:0 10px 30px rgba(0,0,0,.35);overflow:hidden;top:"+(r.bottom+4)+"px;right:"+Math.max(8,innerWidth-r.right)+"px"},[
    el("button",{text:"Edit projects",style:"width:100%;text-align:left;background:none;border:0;color:var(--fg);font:inherit;padding:14px 16px;cursor:pointer",onclick:()=>{done();editMode=true;renderHome()}})]);
  back.onclick=done;document.body.append(back,panel);
}
function openEditProject(p){
  const inp=el("input",{value:p.name||""});
  const save0=async()=>{const n=inp.value.trim();if(!n){inp.focus();return}try{await pcoll.doc(p.id).set({name:n,createdAt:p.createdAt||Date.now()})}catch(e){return}close()};
  const save=()=>spin("Saving…",save0);
  inp.onkeydown=e=>{if(e.key==="Enter")save()};
  const parts=[el("div",{cls:"top"},[el("button",{cls:"l",text:"Cancel",onclick:close}),el("b",{text:"Edit Project"}),el("button",{cls:"r",text:"Save",onclick:save})]),el("label",{text:"Project name"}),inp];
  if(isOwnerR)parts.push(el("button",{cls:"btn alt",text:"Delete project",onclick:async()=>{if(!await askConfirm("Delete “"+p.name+"” and all its entries and photos?"))return;await spin("Deleting…",()=>deleteProject(p));close()}}));
  $("layer").replaceChildren(el("div",{cls:"ov dim",onclick:e=>{if(e.target.classList.contains("ov"))close()}},[el("div",{cls:"sheet"},parts)]));
}
function openNewProject(){
  const inp=el("input",{placeholder:"Project name"});
  const go0=async()=>{const n=inp.value.trim();if(!n){inp.focus();return}
    let p={name:n,createdAt:Date.now(),id:"l"+Date.now()};
    if(pcoll){try{const r=await pcoll.add({name:n,createdAt:p.createdAt});p.id=r.id}catch(e){return}}else projects.push(p);
    close();openProject(p)};
  const go=()=>spin("Creating…",go0);
  inp.onkeydown=e=>{if(e.key==="Enter")go()};
  const sheet=el("div",{cls:"sheet"},[el("div",{cls:"top"},[el("button",{cls:"l",text:"Cancel",onclick:close}),el("b",{text:"New Project"}),el("button",{cls:"r",text:"Create",onclick:go})]),el("label",{text:"Name"}),inp]);
  $("layer").replaceChildren(el("div",{cls:"ov dim",onclick:e=>{if(e.target.classList.contains("ov"))close()}},[sheet]));
  setTimeout(()=>inp.focus(),50);
}

function renderCal(){
  renderFilter();
  $("title").replaceChildren(el("span",{text:MONTHS[view.getMonth()]})," "+view.getFullYear());
  const g=$("grid");g.replaceChildren();
  const first=new Date(view.getFullYear(),view.getMonth(),1);
  const start=new Date(first);start.setDate(1-first.getDay());
  const tk=key(new Date()),sk=key(sel);
  for(let i=0;i<42;i++){
    const d=new Date(start);d.setDate(start.getDate()+i);
    const k=key(d),inM=d.getMonth()===view.getMonth(),items=inM?byDay(k):[];
    if(i>=35&&d.getMonth()!==view.getMonth())break;
    const names=[...new Set(items.map(r=>r.name))];
    const hasNote=isAdmin&&inM&&adminNotes.some(n=>n.projectId===cur?.id&&n.date===k),hasNM=inM&&nms.some(n=>n.type==="event"&&n.projectId===cur?.id&&n.date===k);
    const c=el("button",{cls:"cell"+(hasNote?" anote":"")+(hasNM?" nm":"")+(d.getMonth()!==view.getMonth()?" out":"")+(k===tk?" today":"")+(k===sk?" sel":""),onclick:()=>{sel=d;if(!inM)view=new Date(d.getFullYear(),d.getMonth(),1);renderCal();renderList();openDay()}},[
      el("div",{cls:"num",text:d.getDate()}),
      el("div",{cls:"dots"},names.slice(0,4).map(n=>{const i=el("i");i.style.background=color(n);return i})),
      items.length?el("div",{cls:"cnt",text:items.length+(items.length>1?" tasks":" task")}):""
    ]);
    g.append(c);
  }
}
function person(r){return members.find(m=>m.id===r.uid)||members.find(m=>(m.label||"").toLowerCase()===(r.name||"").toLowerCase())||{label:r.name,id:r.uid}}
function taskBtn(r){
  const p=person(r);
  const b=el("button",{cls:"task",onclick:()=>openTask(r)},[
    el("div",{cls:"bar"}),avatar(p,36),
    el("div",{style:"min-width:0"},[el("b",{text:(r.types&&r.types.length)?r.types.join(", "):r.task}),
      el("small",{},[el("span",{text:r.name,style:"text-decoration:underline",onclick:e=>{e.stopPropagation();openPerson(p)}}),document.createTextNode((r.types&&r.types.length&&r.task)?" · "+r.task.slice(0,40):"")])])
  ]);
  b.firstChild.style.background=color(r.name);return b;
}
function renderList(){
  const L=$("list");L.replaceChildren();
  if(sel.getMonth()!==view.getMonth()||sel.getFullYear()!==view.getFullYear()){L.append(el("div",{cls:"empty",text:"Tap a day to see its reports."}));return}
  const items=byDay(key(sel));
  L.append(el("h2",{text:sel.toLocaleDateString(undefined,{weekday:"long",month:"long",day:"numeric",year:"numeric"})}));
  if(!items.length)L.append(el("div",{cls:"empty",text:typeFilter.size?"No entries match this filter on this day.":"No tasks reported for this day."}));
  nmEv().filter(e=>e.date===key(sel)).forEach(e=>{const k=nmKids(e.id);L.append(el("button",{cls:"task",style:"background:"+NMY,onclick:()=>openNM(e,close)},[el("div",{style:"flex:1;min-width:0"},[el("b",{text:"Near miss: "+(e.title||"")}),el("small",{text:e.by+" · "+k.filter(x=>x.type==="photo").length+" pictures · "+k.filter(x=>x.type==="note").length+" notes"})])]))});
  items.sort((a,b)=>(a.name||"").localeCompare(b.name||"")).forEach(r=>L.append(taskBtn(r)));
  const ph=photos.filter(p=>p.projectId===cur?.id&&p.date===key(sel)&&(!typeFilter.size||items.some(r=>r.uid&&p.uid?r.uid===p.uid:r.name===p.name)));
  if(ph.length){L.append(el("h2",{text:"Photos",style:"margin-top:16px"}));L.append(thumbs(ph,x=>{const r=reports.find(q=>q.projectId===x.projectId&&q.date===x.date&&((q.uid&&x.uid)?q.uid===x.uid:q.name===x.name));r?openTask(r,close,x):openPhoto(x)}))}
}
function thumbs(list,onPick){
  return el("div",{style:"display:grid;grid-template-columns:repeat(3,1fr);gap:6px"},list.map(p=>{
    const im=el("img",{loading:"lazy",alt:p.filename,style:"width:100%;aspect-ratio:1;object-fit:cover;border-radius:8px;cursor:pointer"});im.src=p.url;im.onclick=()=>(onPick||openPhoto)(p);return im}));
}
let _loc=null,_locT=0;
function devLoc(){
  if(_loc&&Date.now()-_locT<60000)return Promise.resolve(_loc);
  return new Promise(res=>{
    if(!navigator.geolocation)return res(null);
    let done=false;const fin=v=>{if(!done){done=true;res(v)}};setTimeout(()=>fin(null),9000);
    try{navigator.geolocation.getCurrentPosition(p=>{_loc={lat:p.coords.latitude,lng:p.coords.longitude};_locT=Date.now();fin(_loc)},()=>fin(null),{enableHighAccuracy:true,timeout:8000,maximumAge:30000})}catch(e){fin(null)}
  });
}
async function exifGps(file){
  try{
    const buf=await file.slice(0,262144).arrayBuffer(),v=new DataView(buf);
    if(v.getUint16(0)!==0xFFD8)return null;
    let o=2;
    while(o<v.byteLength-4){
      const m=v.getUint16(o),len=v.getUint16(o+2);
      if((m&0xFF00)!==0xFF00||m===0xFFDA)break;
      if(m===0xFFE1&&v.getUint32(o+4)===0x45786966){
        const t=o+10,le=v.getUint16(t)===0x4949,g16=p=>v.getUint16(t+p,le),g32=p=>v.getUint32(t+p,le);
        const ifd0=g32(4),n0=g16(ifd0);let gps=0;
        for(let i=0;i<n0;i++){const e=ifd0+2+i*12;if(g16(e)===0x8825)gps=g32(e+8)}
        if(!gps)return null;
        const n=g16(gps),tg={};
        for(let i=0;i<n;i++){
          const e=gps+2+i*12,tag=g16(e);
          if(tag===1||tag===3)tg[tag]=String.fromCharCode(v.getUint8(t+e+8));
          else if(tag===2||tag===4){const off=g32(e+8),r=k=>g32(off+k*8)/g32(off+k*8+4);tg[tag]=r(0)+r(1)/60+r(2)/3600}
        }
        if(tg[2]==null||tg[4]==null)return null;
        let lat=tg[2],lng=tg[4];if(tg[1]==="S")lat=-lat;if(tg[3]==="W")lng=-lng;
        if(!isFinite(lat)||!isFinite(lng)||(lat===0&&lng===0))return null;
        return{lat,lng};
      }
      o+=2+len;
    }
  }catch(e){}
  return null;
}
function makeMap(host,o){
  const S=256;let z=o.zoom||15,cx=0,cy=0,items=o.markers||[],pin=null,tiles=new Map(),failed=false,pend=null,lock=0;
  host.style.cssText+=";position:relative;overflow:hidden;background:#d9dee2;touch-action:none;user-select:none";
  const tl=el("div",{style:"position:absolute;inset:0"}),ml=el("div",{style:"position:absolute;inset:0"});
  const att=el("div",{text:"© OpenStreetMap contributors",style:"position:absolute;left:6px;bottom:4px;font-size:10px;color:#333;background:rgba(255,255,255,.8);padding:1px 6px;border-radius:6px;pointer-events:none"});
  host.append(tl,ml,att);
  const W=()=>host.clientWidth||0,H=()=>host.clientHeight||0;
  const proj=(lat,lng,zz)=>{const n=S*Math.pow(2,zz==null?z:zz),s=Math.sin(Math.max(-85,Math.min(85,lat))*Math.PI/180);return[(lng+180)/360*n,(0.5-Math.log((1+s)/(1-s))/(4*Math.PI))*n]};
  const unproj=(x,y)=>{const n=S*Math.pow(2,z),lng=x/n*360-180,m=Math.PI*(1-2*y/n);return[180/Math.PI*Math.atan(0.5*(Math.exp(m)-Math.exp(-m))),lng]};
  const setC=(lat,lng)=>{const p=proj(lat,lng);cx=p[0];cy=p[1]};
  if(o.center)setC(o.center[0],o.center[1]);
  const dot=(x,y,txt,size,bg,fn)=>{
    const d=el("div",{style:"position:absolute;left:"+x+"px;top:"+y+"px;width:"+size+"px;height:"+size+"px;margin:-"+size/2+"px 0 0 -"+size/2+"px;border-radius:50%;background:"+bg+";border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.4);color:#fff;font-weight:700;font-size:13px;display:flex;align-items:center;justify-content:center;cursor:"+(fn?"pointer":"default")});
    if(txt)d.textContent=txt;
    if(fn){d.onpointerdown=e=>e.stopPropagation();d.onpointerup=e=>e.stopPropagation();d.onclick=e=>{e.stopPropagation();fn()}}
    return d;
  };
  function fitNow(pts,pad){
    if(pts.length===1){z=16;setC(pts[0][0],pts[0][1]);return}
    let a=90,b=-90,c=180,d=-180;pts.forEach(p=>{a=Math.min(a,p[0]);b=Math.max(b,p[0]);c=Math.min(c,p[1]);d=Math.max(d,p[1])});
    let zz=18;for(;zz>2;zz--){const p1=proj(b,c,zz),p2=proj(a,d,zz);if(p2[0]-p1[0]<=W()-2*pad&&p2[1]-p1[1]<=H()-2*pad)break}
    z=zz;const p1=proj(b,c,zz),p2=proj(a,d,zz);cx=(p1[0]+p2[0])/2;cy=(p1[1]+p2[1])/2;
  }
  function render(){
    const w=W(),h=H();if(w<20||h<20)return;
    if(pend){fitNow(pend,60);pend=null}
    const tlx=cx-w/2,tly=cy-h/2,n=Math.pow(2,z);
    const x0=Math.floor(tlx/S),x1=Math.floor((tlx+w)/S),y0=Math.max(0,Math.floor(tly/S)),y1=Math.min(n-1,Math.floor((tly+h)/S)),need=new Set();
    for(let ty=y0;ty<=y1;ty++)for(let tx=x0;tx<=x1;tx++){
      const wx=((tx%n)+n)%n,k=z+"/"+wx+"/"+ty+"@"+tx;need.add(k);
      let im=tiles.get(k);
      if(!im){im=document.createElement("img");im.draggable=false;im.alt="";
        im.style.cssText="position:absolute;width:256px;height:256px;pointer-events:none";
        im.onerror=()=>{im.style.display="none";if(!failed){failed=true;att.textContent="Map background unavailable · pins still show where photos were taken"}};
        im.src="https://tile.openstreetmap.org/"+z+"/"+wx+"/"+ty+".png";tl.append(im);tiles.set(k,im)}
      im.style.left=Math.round(tx*S-tlx)+"px";im.style.top=Math.round(ty*S-tly)+"px";
    }
    tiles.forEach((im,k)=>{if(!need.has(k)){im.remove();tiles.delete(k)}});
    ml.replaceChildren();
    if(!o.cluster){items.forEach(it=>{const p=proj(it.lat,it.lng);ml.append(dot(p[0]-tlx,p[1]-tly,"",22,"#8b3dff",o.onMarker?()=>o.onMarker(it):null))})}
    else{
      const B=new Map(),cell=58;
      for(const it of items){const p=proj(it.lat,it.lng),sx=p[0]-tlx,sy=p[1]-tly;if(sx<-60||sy<-60||sx>w+60||sy>h+60)continue;
        const k=Math.floor(sx/cell)+","+Math.floor(sy/cell);let b=B.get(k);if(!b){b={n:0,sx:0,sy:0,m:[]};B.set(k,b)}b.n++;b.sx+=sx;b.sy+=sy;if(b.m.length<800)b.m.push(it)}
      B.forEach(b=>{const x=b.sx/b.n,y=b.sy/b.n;
        if(b.n===1)ml.append(dot(x,y,"",22,"#8b3dff",()=>o.onMarker&&o.onMarker(b.m[0])));
        else ml.append(dot(x,y,b.n>999?"1k+":String(b.n),b.n>99?46:38,"#6d28d9",()=>{pend=b.m.map(m=>[m.lat,m.lng]);if(pend.length>1&&new Set(pend.map(q=>q.join())).size===1){z=Math.min(19,z+2);const q=pend[0];setC(q[0],q[1]);pend=null}render()}));
      });
    }
    if(pin){const p=proj(pin[0],pin[1]);ml.append(dot(p[0]-tlx,p[1]-tly,"",26,"#ff3b30"))}
  }
  function zoomAt(px,py,dz){
    const r=host.getBoundingClientRect(),ox=px-r.left,oy=py-r.top,ll=unproj(cx-W()/2+ox,cy-H()/2+oy);
    z=Math.max(2,Math.min(19,z+dz));const p=proj(ll[0],ll[1]);cx=p[0]-(ox-W()/2);cy=p[1]-(oy-H()/2);render();
  }
  if(o.interactive){
    const ptr=new Map();let moved=false,down=null,pinch=0;
    host.onpointerdown=e=>{ptr.set(e.pointerId,[e.clientX,e.clientY]);if(ptr.size===1){moved=false;down=[e.clientX,e.clientY]}pinch=0};
    host.onpointermove=e=>{
      if(!ptr.has(e.pointerId))return;const p=ptr.get(e.pointerId);
      if(ptr.size===1){if(Math.hypot(e.clientX-down[0],e.clientY-down[1])>6)moved=true;cx-=e.clientX-p[0];cy-=e.clientY-p[1];ptr.set(e.pointerId,[e.clientX,e.clientY]);render()}
      else{ptr.set(e.pointerId,[e.clientX,e.clientY]);moved=true;const v=[...ptr.values()],d=Math.hypot(v[0][0]-v[1][0],v[0][1]-v[1][1]),mx=(v[0][0]+v[1][0])/2,my=(v[0][1]+v[1][1])/2;
        if(pinch){const q=d/pinch;if(q>1.5){zoomAt(mx,my,1);pinch=d}else if(q<.66){zoomAt(mx,my,-1);pinch=d}}else pinch=d}
    };
    host.onpointerup=e=>{const one=ptr.size===1;ptr.delete(e.pointerId);
      if(one&&!moved&&o.onPick){const r=host.getBoundingClientRect(),ll=unproj(cx-W()/2+(e.clientX-r.left),cy-H()/2+(e.clientY-r.top));o.onPick(ll[0],ll[1])}};
    host.onpointercancel=host.onpointerleave=e=>{ptr.delete(e.pointerId)};
    host.onwheel=e=>{e.preventDefault();if(Date.now()-lock<220)return;lock=Date.now();zoomAt(e.clientX,e.clientY,e.deltaY<0?1:-1)};
    host.ondblclick=e=>zoomAt(e.clientX,e.clientY,1);
    const zb=(t,dz,top)=>{const b=el("button",{text:t,"aria-label":dz>0?"Zoom in":"Zoom out",style:"position:absolute;right:10px;top:"+top+"px;width:38px;height:38px;border-radius:10px;border:0;background:rgba(255,255,255,.92);color:#222;font-size:22px;line-height:1;cursor:pointer;box-shadow:0 1px 4px rgba(0,0,0,.35)"});
      b.onpointerdown=e=>e.stopPropagation();b.onpointerup=e=>e.stopPropagation();b.onclick=e=>{e.stopPropagation();const r=host.getBoundingClientRect();zoomAt(r.left+W()/2,r.top+H()/2,dz)};host.append(b)};
    zb("+",1,10);zb("−",-1,54);
  }else{host.style.cursor="pointer";host.onclick=()=>o.onTap&&o.onTap()}
  new ResizeObserver(()=>render()).observe(host);
  render();
  return{render,setMarkers(l){items=l;render()},setPin(a,b){pin=[a,b];render()},setView(a,b,zz){if(zz)z=zz;setC(a,b);render()},fit(pts){if(pts.length){pend=pts;render()}}};
}
function photoMapCard(p,onChange){
  const box=el("div",{style:"background:var(--card);border-radius:12px;overflow:hidden;margin:12px 0 14px"});
  if(p.lat!=null){
    const host=el("div",{style:"height:170px"});
    makeMap(host,{interactive:false,zoom:16,center:[p.lat,p.lng],markers:[{lat:p.lat,lng:p.lng}],onTap:()=>openPhotoMap(p,onChange)});
    const SRC={photo:"From the photo’s location data",device:"Where the photo was added",manual:"Location set manually"};
    box.append(host,el("div",{style:"padding:10px 14px;font-size:13px;color:var(--sub)"},[document.createTextNode("Where it was taken · tap the map to enlarge"),el("div",{text:SRC[p.locSrc]||"",style:"margin-top:2px"})]));
  }else{
    box.append(el("div",{style:"padding:14px"},[el("small",{text:"Location",style:"color:var(--sub);display:block"}),document.createTextNode("No location recorded"),
      canDel(p)?el("button",{cls:"sm",text:"Set location",style:"display:block;margin-top:8px",onclick:()=>openLocPicker(p,onChange)}):""]));
  }
  return box;
}
function openPhotoMap(p,onChange){
  const ov=el("div",{cls:"ov",style:"z-index:80;padding:0;display:flex;flex-direction:column"});
  const host=el("div",{style:"flex:1;min-height:0"});
  const link=el("a",{text:"Open in Maps",href:"https://www.openstreetmap.org/?mlat="+p.lat+"&mlon="+p.lng+"#map=18/"+p.lat+"/"+p.lng,target:"_blank",rel:"noopener",cls:"btn",style:"display:block;text-align:center;text-decoration:none;margin:0 0 8px"});
  ov.append(el("div",{cls:"top",style:"padding:12px 16px"},[el("button",{cls:"l",text:"Close",onclick:()=>ov.remove()}),el("b",{text:"Photo Location"}),el("button",{cls:"r",text:" "})]),host,
    el("div",{style:"padding:12px 16px calc(14px + env(safe-area-inset-bottom,0px))"},[
      el("div",{text:p.filename+" · "+p.date,style:"font-weight:600"}),
      el("div",{text:p.lat.toFixed(5)+", "+p.lng.toFixed(5),style:"color:var(--sub);font-size:13px;margin:2px 0 12px"}),
      link,canDel(p)?el("button",{cls:"btn alt",style:"margin:0",text:"Change location",onclick:()=>openLocPicker(p,np=>{ov.remove();onChange&&onChange(np)})}):""]));
  document.body.append(ov);
  makeMap(host,{interactive:true,zoom:17,center:[p.lat,p.lng],markers:[{lat:p.lat,lng:p.lng}]});
}
function openLocPicker(p,after){
  const ov=el("div",{cls:"ov",style:"z-index:90;padding:0;display:flex;flex-direction:column"});
  const host=el("div",{style:"flex:1;min-height:0"});let pick=p.lat!=null?[p.lat,p.lng]:null;
  const info=el("div",{text:pick?"Tap the map to move the pin.":"Tap the map to place the pin.",style:"padding:8px 16px;color:var(--sub);font-size:13px"});
  const save=el("button",{cls:"btn",style:"margin:0 16px calc(16px + env(safe-area-inset-bottom,0px));width:calc(100% - 32px)",text:"Save location",onclick:()=>{
    if(!pick){info.textContent="Tap the map first to place the pin.";return}
    spin("Saving…",async()=>{const {id,...d}=p;const np={...p,lat:pick[0],lng:pick[1],locSrc:"manual"};await photoColl.doc(id).set({...d,lat:np.lat,lng:np.lng,locSrc:"manual"});return np}).then(np=>{if(np){ov.remove();after&&after(np)}})}});
  ov.append(el("div",{cls:"top",style:"padding:12px 16px"},[el("button",{cls:"l",text:"Cancel",onclick:()=>ov.remove()}),el("b",{text:"Set Location"}),el("button",{cls:"r",text:" "})]),host,info,save);
  document.body.append(ov);
  const m=makeMap(host,{interactive:true,zoom:p.lat!=null?17:4,center:pick||[39.8,-98.5],onPick:(a,b)=>{pick=[a,b];m.setPin(a,b);info.textContent="Pin placed. Tap Save location."}});
  if(pick)m.setPin(pick[0],pick[1]);else devLoc().then(d=>{if(d&&!pick)m.setView(d.lat,d.lng,16)});
}
function openProjectMap(){
  const all=photos.filter(p=>p.projectId===cur.id),ps=all.filter(p=>p.lat!=null);
  const ov=el("div",{cls:"ov",style:"padding:0;display:flex;flex-direction:column"});
  const host=el("div",{style:"flex:1;min-height:0"});
  const card=el("div",{style:"display:none;padding:12px 16px calc(14px + env(safe-area-inset-bottom,0px));border-top:1px solid var(--line);background:var(--bg)"});
  const showCard=p=>{
    const r=reports.find(q=>q.projectId===p.projectId&&q.date===p.date&&((q.uid&&p.uid)?q.uid===p.uid:q.name===p.name));
    const im=el("img",{alt:"",style:"width:64px;height:64px;object-fit:cover;border-radius:10px;flex:none"});im.src=p.url;
    card.style.display="block";
    card.replaceChildren(el("div",{style:"display:flex;gap:12px;align-items:center"},[im,el("div",{style:"min-width:0;flex:1"},[
      el("b",{text:p.filename,style:"display:block;font-size:14px;overflow:hidden;text-overflow:ellipsis"}),
      el("small",{text:p.name+" · "+p.date,style:"color:var(--sub);display:block"}),
      r?el("small",{text:((r.types&&r.types.length)?r.types.join(", ")+" — ":"")+(r.task||"").slice(0,70),style:"color:var(--sub);display:block"}):""]),
      el("button",{cls:"sm",text:"View",onclick:()=>r?openTask(r,openProjectMap,p):openPhoto(p,openProjectMap)})]));
  };
  ov.append(el("div",{cls:"top",style:"padding:12px 16px 4px"},[el("button",{cls:"l",text:"Close",onclick:close}),el("b",{text:(cur.name||"")+" Map"}),el("button",{cls:"r",text:" "})]),
    el("div",{text:ps.length+" of "+all.length+(all.length===1?" photo has":" photos have")+" a location",style:"padding:0 16px 8px;color:var(--sub);font-size:13px"}),host,card);
  $("layer").replaceChildren(ov);
  const m=makeMap(host,{interactive:true,cluster:true,zoom:4,center:[39.8,-98.5],markers:ps.map(p=>({lat:p.lat,lng:p.lng,p})),onMarker:it=>showCard(it.p)});
  if(ps.length)m.fit(ps.map(p=>[p.lat,p.lng]));
}

let nms=[],nmColl=null;
const nmEv=()=>nms.filter(x=>x.type==="event"&&x.projectId===cur?.id);
const nmKids=id=>nms.filter(x=>x.nmId===id).sort((a,b)=>a.createdAt-b.createdAt);
const nmCan=x=>isAdmin||(x.uid?x.uid===myId:x.by===myName);
const NMY="rgba(255,204,0,.35)";
function nmWhen(t){return new Date(t).toLocaleString(undefined,{month:"short",day:"numeric",hour:"numeric",minute:"2-digit"})}
function nmDate(k){return parse(k).toLocaleDateString(undefined,{weekday:"long",month:"long",day:"numeric",year:"numeric"})}
async function nmUpload(ev,files){
  if(!assets){return}
  for(const f of files){
    const a=await assets.upload(await shrink(f));
    await nmColl.add({type:"photo",nmId:ev.id,projectId:ev.projectId,date:ev.date,assetId:a.id,url:a.url,by:myName,uid:myId,createdAt:Date.now()});
  }
}
function nmPicker(){
  const files=[],prev=el("div",{style:"display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-top:10px"});
  const inp=el("input",{type:"file",accept:"image/*",multiple:"",hidden:""});
  inp.onchange=()=>{[...inp.files].forEach(f=>{files.push(f);const im=el("img",{style:"width:100%;aspect-ratio:1;object-fit:cover;border-radius:8px"});im.src=URL.createObjectURL(f);
    const w=el("div",{style:"position:relative"},[im,el("button",{text:"✕","aria-label":"Remove",style:"position:absolute;top:2px;right:2px;border:0;border-radius:50%;width:24px;height:24px;background:rgba(0,0,0,.6);color:#fff;cursor:pointer",onclick:()=>{const k=files.indexOf(f);if(k>=0)files.splice(k,1);w.remove()}})]);prev.append(w)});inp.value=""};
  return{files,prev,inp,btn:el("button",{cls:"btn alt",style:"margin-top:8px",text:"+ Add pictures",onclick:()=>inp.click()})};
}
function openNMList(){
  const L=nmEv().sort((a,b)=>b.date.localeCompare(a.date)||b.createdAt-a.createdAt);
  const parts=[el("div",{cls:"top"},[el("button",{cls:"l",text:"Close",onclick:close}),el("b",{text:"Near Misses"}),el("button",{cls:"r",text:"+ New",onclick:()=>openNMNew(key(sel))})]),
    el("small",{text:(cur?cur.name:"")+" · days with a near miss are yellow on the calendar",style:"color:var(--sub);display:block;margin-bottom:10px"})];
  if(!L.length)parts.push(el("div",{cls:"empty",text:"No near misses reported."}));
  L.forEach(e=>{const k=nmKids(e.id),np=k.filter(x=>x.type==="photo").length,nn=k.filter(x=>x.type==="note").length;
    parts.push(el("button",{cls:"task",style:"background:"+NMY,onclick:()=>openNM(e,openNMList)},[el("div",{style:"flex:1;min-width:0"},[el("b",{text:e.title||"Near miss"}),el("small",{text:parse(e.date).toLocaleDateString(undefined,{month:"short",day:"numeric",year:"numeric"})+" · "+e.by+" · "+np+(np===1?" photo":" photos")+" · "+nn+(nn===1?" note":" notes")})]),el("span",{text:"›",style:"color:var(--sub);font-size:20px"})]))});
  $("layer").replaceChildren(el("div",{cls:"ov"},parts));
}
function openNMNew(dateStr){
  const dI=el("input",{type:"date",value:dateStr}),tI=el("input",{placeholder:"Short title (what happened?)"}),ta=el("textarea",{placeholder:"Describe what happened, where, and who was involved",style:"min-height:140px"});
  const pk=nmPicker();
  const save=()=>{
    if(!tI.value.trim()){tI.focus();return}
    if(!dI.value){dI.focus();return}
    spin("Saving…",async()=>{
      const d={type:"event",projectId:cur.id,date:dI.value,title:tI.value.trim(),desc:ta.value.trim(),by:myName,uid:myId,createdAt:Date.now()};
      const r=await nmColl.add(d);const ev={...d,id:r.id};
      await nmUpload(ev,pk.files);return ev;
    }).then(ev=>{if(ev){const [y,m]=ev.date.split("-").map(Number);view=new Date(y,m-1,1);sel=parse(ev.date);renderCal();renderList();openNM(ev,close)}});
  };
  $("layer").replaceChildren(el("div",{cls:"ov"},[el("div",{cls:"top"},[el("button",{cls:"l",text:"Cancel",onclick:close}),el("b",{text:"Report Near Miss"}),el("button",{cls:"r",text:"Save",onclick:save})]),
    el("label",{text:"Date"}),dI,el("label",{text:"Title"}),tI,el("label",{text:"Details"}),ta,el("label",{text:"Pictures"}),pk.btn,pk.inp,pk.prev,
    el("small",{text:"Anyone on the team can add more notes and pictures to this near miss afterward.",style:"color:var(--sub);display:block;margin-top:14px"}),el("button",{cls:"btn alt",style:"margin-top:18px",text:"View all near misses",onclick:openNMList})]));
}
function openNM(e,back){
  e=nms.find(x=>x.id===e.id)||e;
  const kids=nmKids(e.id),ph=kids.filter(x=>x.type==="photo"),nt=kids.filter(x=>x.type==="note");
  const p=person({uid:e.uid,name:e.by});
  const goBack=()=>back?back():close();
  const parts=[el("div",{cls:"top"},[el("button",{cls:"l",text:back?"Back":"Close",onclick:goBack}),el("b",{text:"Near Miss"}),el("button",{cls:"r",text:" "})]),
    el("h2",{text:e.title||"Near miss",style:"margin:6px 0"}),
    el("div",{cls:"kv",style:"background:"+NMY},[el("div",{},[el("small",{text:"Reported by"}),el("button",{style:"display:flex;align-items:center;gap:10px;background:none;border:0;color:var(--fg);font:inherit;padding:4px 0;cursor:pointer",onclick:()=>openPerson(p,()=>openNM(e,back))},[avatar(p,36),el("span",{text:e.by,style:"text-decoration:underline"})])]),
      el("div",{},[el("small",{text:"Date"}),document.createTextNode(nmDate(e.date))]),e.desc?el("div",{},[el("small",{text:"Details"}),el("div",{text:e.desc,style:"white-space:pre-wrap;padding:0;border:0"})]):""])];
  parts.push(el("h2",{text:"Pictures ("+ph.length+")",style:"font-size:15px;margin:18px 0 8px"}));
  if(ph.length)parts.push(el("div",{style:"display:grid;grid-template-columns:repeat(3,1fr);gap:6px"},ph.map(x=>{const im=el("img",{loading:"lazy",alt:"",style:"width:100%;aspect-ratio:1;object-fit:cover;border-radius:8px;cursor:pointer"});im.src=x.url;im.onclick=()=>nmPhoto(x,e,back);return im})));
  else parts.push(el("small",{text:"No pictures yet.",style:"color:var(--sub)"}));
  const inp=el("input",{type:"file",accept:"image/*",multiple:"",hidden:""});
  inp.onchange=()=>{const fs=[...inp.files];inp.value="";if(!fs.length)return;spin("Uploading…",()=>nmUpload(e,fs)).then(()=>openNM(e,back))};
  parts.push(inp,el("button",{cls:"btn alt",style:"margin-top:10px",text:"+ Add pictures",onclick:()=>inp.click()}));
  parts.push(el("h2",{text:"Notes ("+nt.length+")",style:"font-size:15px;margin:20px 0 6px"}),el("small",{text:"Anyone can add notes",style:"color:var(--sub);display:block;margin-bottom:6px"}));
  nt.forEach(n=>parts.push(el("div",{cls:"kv",style:"border-left:4px solid #ffcc00;border-radius:6px"},[el("div",{},[el("small",{text:n.by+" · "+nmWhen(n.createdAt)}),el("div",{text:n.text,style:"white-space:pre-wrap;padding:0;border:0"}),
    nmCan(n)?el("button",{cls:"sm",text:"Delete note",style:"display:block;margin-top:8px",onclick:async()=>{await nmColl.doc(n.id).delete();openNM(e,back)}}):""])])));
  parts.push(el("button",{cls:"btn alt",style:"margin-top:8px",text:"+ Add note",onclick:()=>bigEdit("Near Miss Note","",v=>spin("Saving…",async()=>{if(!v.trim())return;await nmColl.add({type:"note",nmId:e.id,projectId:e.projectId,date:e.date,text:v.trim(),by:myName,uid:myId,createdAt:Date.now()});openNM(e,back)}))}));
  if(nmCan(e)){const d=el("button",{cls:"btn alt",style:"margin-top:18px",text:"Delete near miss",onclick:async()=>{
    if(d.dataset.a!=="1"){d.dataset.a="1";d.textContent="Tap again to delete (removes its pictures and notes)";return}
    await spin("Deleting…",async()=>{for(const k of nmKids(e.id))await nmColl.doc(k.id).delete();await nmColl.doc(e.id).delete()});renderCal();renderList();close()}});parts.push(d)}
  parts.push(el("div",{style:"height:30px"}));
  $("layer").replaceChildren(el("div",{cls:"ov"},parts));
}
function nmPhoto(x,e,back){
  const im=el("img",{style:"width:100%;border-radius:10px;margin-top:8px"});im.src=x.url;
  const f={url:x.url,filename:"NearMiss-"+e.date+"-"+(x.id||"").slice(0,4)+".jpg"};
  $("layer").replaceChildren(el("div",{cls:"ov"},[el("div",{cls:"top"},[el("button",{cls:"l",text:"Back",onclick:()=>openNM(e,back)}),el("b",{text:e.title||"Near miss"}),el("button",{cls:"r",text:" "})]),im,
    el("div",{cls:"kv"},[el("div",{},[el("small",{text:"Added by"}),document.createTextNode(x.by+" · "+nmWhen(x.createdAt))])]),
    el("button",{cls:"btn",text:"Save to Camera Roll",onclick:()=>saveToRoll(f)}),
    nmCan(x)?el("button",{cls:"btn alt",text:"Delete picture",onclick:async function(){if(this.dataset.a!=="1"){this.dataset.a="1";this.textContent="Tap again to delete";return}await nmColl.doc(x.id).delete();openNM(e,back)}}):""]));
}

function makePicker(){
  const picked=[],prev=el("div",{style:"display:flex;flex-direction:column;gap:10px;margin-top:10px"});
  const pick=el("input",{type:"file",accept:"image/*",multiple:"",hidden:""});
  pick.onchange=()=>{[...pick.files].forEach(f=>{
    const it={f,note:"",loc:null};picked.push(it);it.locP=exifGps(f).then(g=>g?{lat:g.lat,lng:g.lng,src:"photo"}:devLoc().then(d=>d?{lat:d.lat,lng:d.lng,src:"device"}:null)).then(l=>{it.loc=l;if(st)st.textContent=l?(l.src==="photo"?"Location found in photo":"Location: where you are now"):"No location available (tap Allow Location, or set it later on the photo)"}).catch(()=>{});
    const im=el("img",{style:"width:72px;height:72px;object-fit:cover;border-radius:8px;flex:none"});im.src=URL.createObjectURL(f);
    const ta=el("textarea",{placeholder:"Add a note to this photo (optional)",style:"min-height:60px;flex:1;min-width:0;width:auto"});ta.oninput=()=>{it.note=ta.value};
    const st=el("small",{text:"Finding location…",style:"color:var(--sub);display:block;margin-top:4px"});const rm=el("button",{cls:"sm",text:"✕","aria-label":"Remove photo",onclick:()=>{const k=picked.indexOf(it);if(k>=0)picked.splice(k,1);row.remove()}});
    const row=el("div",{style:"display:flex;gap:10px;align-items:flex-start"},[im,el("div",{style:"flex:1;min-width:0"},[ta,st]),rm]);prev.append(row)});pick.value=""};
  return{picked,prev,pick};
}
async function saveToRoll(p){
  let b;try{b=await (await fetch(p.url)).blob()}catch(e){return}
  try{
    const file=new File([b],p.filename,{type:b.type||"image/jpeg"});
    if(navigator.canShare&&navigator.canShare({files:[file]})){await navigator.share({files:[file]});return}
  }catch(e){if(e&&e.name==="AbortError")return}
  try{if(downloads)await downloads.save({filename:p.filename,data:b})}catch(e){}
}
function editPhotoNote(p,back,after){
  bigEdit("Photo Note",p.note||"",async v=>{
    const {id,...d}=p,note=v.trim();
    await spin("Saving…",async()=>{await photoColl.doc(id).set({...d,note})});
    const np={...p,note};(after||(()=>openPhoto(np,back)))(np);
  });
}
function openPhoto(p,back){
  const im=el("img",{style:"width:100%;border-radius:10px;margin-top:8px"});im.src=p.url;
  const sheet=el("div",{cls:"ov"},[
    el("div",{cls:"top"},[el("button",{cls:"l",text:back?"Back":"Close",onclick:()=>back?back():close()}),el("b",{text:p.filename}),el("button",{cls:"r",text:" "})]),
    im,el("div",{cls:"kv"},[el("div",{},[el("small",{text:"Taken by"}),document.createTextNode(p.name)]),el("div",{},[el("small",{text:"Date"}),document.createTextNode(p.date)]),p.note?el("div",{},[el("small",{text:"Note"}),document.createTextNode(p.note)]):""]),photoMapCard(p,np=>openPhoto(np,back)),
    canDel(p)?el("button",{cls:"btn alt",text:p.note?"Edit note":"Add note",onclick:()=>editPhotoNote(p,back)}):"",el("button",{cls:"btn",text:"Save to Camera Roll",onclick:()=>saveToRoll(p)}),
    canDel(p)?el("button",{cls:"btn alt",text:"Delete photo",onclick:async function(){if(this.dataset.a!=="1"){this.dataset.a="1";this.textContent="Tap again to delete";return}try{await photoColl.doc(p.id).delete()}catch(e){}back?back():close()}}):""
  ]);
  $("layer").replaceChildren(sheet);
}
let fView=null,fBy="added",fDir=-1;
function openPicker(d,cb,anchor){
  let y=d.getFullYear();
  const back=el("div",{style:"position:fixed;inset:0;z-index:45"});
  const panel=el("div",{style:"position:fixed;z-index:46;width:264px;background:var(--bg);border:1px solid var(--line);border-radius:14px;box-shadow:0 10px 30px rgba(0,0,0,.35);padding:10px"});
  const r=anchor.getBoundingClientRect();
  panel.style.top=(r.bottom+6)+"px";panel.style.left=Math.max(8,Math.min(r.left,innerWidth-272))+"px";
  const done=()=>{back.remove();panel.remove()};
  const draw=()=>panel.replaceChildren(
    el("div",{style:"display:flex;align-items:center;justify-content:space-between;margin-bottom:8px"},[el("button",{cls:"sm",text:"‹",onclick:()=>{y--;draw()}}),el("b",{text:String(y)}),el("button",{cls:"sm",text:"›",onclick:()=>{y++;draw()}})]),
    el("div",{style:"display:grid;grid-template-columns:repeat(3,1fr);gap:6px"},MONTHS.map((n,i)=>{const on=i===d.getMonth()&&y===d.getFullYear();
      return el("button",{text:n.slice(0,3),style:"padding:10px 0;border:0;border-radius:10px;font:inherit;cursor:pointer;background:"+(on?"var(--red)":"var(--card)")+";color:"+(on?"#fff":"var(--fg)"),onclick:()=>{done();cb(new Date(y,i,1))}})})));
  back.onclick=done;draw();document.body.append(back,panel);
}
function openFolder(){
  if(!fView)fView=new Date(view.getFullYear(),view.getMonth(),1);
  const mk=fView.getFullYear()+"-"+String(fView.getMonth()+1).padStart(2,"0");
  const list=photos.filter(p=>p.projectId===cur.id&&(p.date||"").startsWith(mk));
  list.sort((a,b)=>(fBy==="name"?a.filename.localeCompare(b.filename,undefined,{numeric:true}):(a.createdAt||0)-(b.createdAt||0))*fDir);
  const shift=n=>{fView=new Date(fView.getFullYear(),fView.getMonth()+n,1);openFolder()};
  const label=MONTHS[fView.getMonth()]+" "+fView.getFullYear();
  const colS="background:none;border:0;color:var(--sub);font:inherit;font-weight:600;text-align:left;padding:10px 12px;cursor:pointer";
  const col=(t,by)=>el("button",{text:t+(fBy===by?(fDir===1?" ▲":" ▼"):""),style:colS,onclick:()=>{if(fBy===by)fDir=-fDir;else{fBy=by;fDir=by==="name"?1:-1}openFolder()}});
  const G="display:grid;grid-template-columns:1fr 128px;align-items:center";
  const page=el("div",{cls:"ov"},[
    el("div",{cls:"top"},[el("button",{cls:"l",text:"Back",onclick:close}),el("b",{text:(cur.name||"")+" Photos"}),el("button",{cls:"r",text:" "})]),
    el("div",{style:"display:flex;align-items:center;justify-content:center;gap:6px;margin:4px 0 12px"},[el("button",{cls:"sm",text:"‹",onclick:()=>shift(-1)}),el("button",{cls:"sm",text:label+" ▾",onclick:e=>openPicker(fView,d=>{fView=d;openFolder()},e.currentTarget)}),el("button",{cls:"sm",text:"›",onclick:()=>shift(1)})]),
    el("div",{style:G+";background:var(--card);border-radius:10px"},[col("Name","name"),col("Date added","added")])
  ]);
  if(!list.length)page.append(el("div",{cls:"empty",text:"No photos in "+label+"."}));
  list.forEach(p=>{
    const im=el("img",{loading:"lazy",alt:"",style:"width:40px;height:40px;object-fit:cover;border-radius:6px;flex:none"});im.src=p.url;
    const dt=p.createdAt?new Date(p.createdAt).toLocaleString(undefined,{year:"numeric",month:"numeric",day:"numeric",hour:"numeric",minute:"2-digit"}):"";
    page.append(el("div",{style:G+";border-bottom:1px solid var(--line);cursor:pointer;padding:8px 0",onclick:()=>openPhoto(p,openFolder)},[
      el("div",{style:"display:flex;align-items:center;gap:10px;padding:0 12px;min-width:0"},[im,el("span",{text:p.filename,style:"overflow:hidden;text-overflow:ellipsis;white-space:nowrap"})]),
      el("span",{text:dt,style:"font-size:12px;color:var(--sub);padding:0 8px"})]));
  });
  $("layer").replaceChildren(page);
}
function shrink(f){return createImageBitmap(f).then(b=>{const k=Math.min(1,1600/Math.max(b.width,b.height)),c=document.createElement("canvas");c.width=Math.round(b.width*k);c.height=Math.round(b.height*k);c.getContext("2d").drawImage(b,0,0,c.width,c.height);return new Promise(r=>c.toBlob(r,"image/jpeg",.85))})}
async function uploadPhotos(files,name,dateStr,uid){
  const base=name.trim().replace(/\s+/g,"_")+"-"+dateStr.slice(2).replace(/-/g,"")+"-";
  let n=0;photos.filter(p=>p.projectId===cur.id&&p.filename.startsWith(base)).forEach(p=>{n=Math.max(n,(parseInt(p.filename.slice(base.length))||0)+1)});
  for(const it of files){try{if(it.locP)await it.locP}catch(e){}const a=await assets.upload(await shrink(it.f));
    await photoColl.add({projectId:cur.id,date:dateStr,name,uid:uid||myId,assetId:a.id,url:a.url,note:(it.note||"").trim(),...(it.loc?{lat:it.loc.lat,lng:it.loc.lng,locSrc:it.loc.src}:{}),filename:base+String(n++).padStart(3,"0")+".jpg",createdAt:Date.now()})}
}
function bigEdit(title,val,cb){
  const ta=el("textarea",{style:"min-height:65vh;margin-top:10px"});ta.value=val;
  const ov=el("div",{cls:"ov",style:"z-index:40"},[el("div",{cls:"top"},[el("button",{cls:"l",text:"Cancel",onclick:()=>ov.remove()}),el("b",{text:title}),el("button",{cls:"r",text:"Done",onclick:()=>{cb(ta.value);ov.remove()}})]),ta]);
  document.body.append(ov);setTimeout(()=>ta.focus(),50);
}
function typePick(cur0,cb){
  const chosen=new Set(cur0.map(x=>x==="As-built"?"As-Built":x)),list=el("div");
  const draw=()=>{list.replaceChildren(...TYPES.map(t=>el("div",{cls:"chip",onclick:()=>{chosen.has(t)?chosen.delete(t):chosen.add(t);draw()}},[el("span",{text:t}),el("span",{text:chosen.has(t)?"✓":"",style:"color:var(--red);font-weight:700"})])))};
  draw();
  const ov=el("div",{cls:"ov dim",style:"z-index:40"},[el("div",{cls:"sheet"},[el("div",{cls:"top"},[el("button",{cls:"l",text:"Cancel",onclick:()=>ov.remove()}),el("b",{text:"Work Type"}),el("button",{cls:"r",text:"Done",onclick:()=>{cb(TYPES.filter(t=>chosen.has(t)));ov.remove()}})]),list])]);
  document.body.append(ov);
}
function saveM(m,c){const {id,...d}=m;return mcoll.doc(id).set({...d,...c})}
function openLink(){
  const page=el("div",{cls:"ov"},[el("div",{cls:"top"},[el("button",{cls:"l",text:"Back",onclick:close}),el("b",{text:"Link"}),el("button",{cls:"r",text:" "})])]);
  const qr=el("div",{style:"display:flex;justify-content:center;padding:14px;background:#fff;border-radius:12px;margin-top:10px"});
  try{new QRCode(qr,{text:LINK,width:200,height:200})}catch(e){qr.textContent="QR unavailable"}
  const copy=el("button",{cls:"btn alt",text:"Copy link",onclick:async function(){try{await navigator.clipboard.writeText(LINK);this.textContent="Copied ✓"}catch(e){this.textContent="Copy failed"}}});
  page.append(el("div",{cls:"kv"},[el("div",{},[el("small",{text:"App link"}),document.createTextNode(LINK)])]),qr,copy,
    el("small",{text:"Anyone with an invite can create an account here. Add them in Team first.",style:"color:var(--sub);display:block;margin-top:8px"}));
  $("layer").replaceChildren(page);
}
const rnd=()=>{const a=new Uint8Array(10);crypto.getRandomValues(a);return [...a].map(x=>(x%36).toString(36)).join("")};
const inviteLink=c=>LINK+"?invite="+c;
function avatar(m,sz){
  const d=el("div",{style:"width:"+sz+"px;height:"+sz+"px;border-radius:50%;background:var(--red);color:#fff;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:"+Math.round(sz*.45)+"px;overflow:hidden;flex:none"});
  if(m.photoUrl){const im=el("img",{style:"width:100%;height:100%;object-fit:cover"});im.src=m.photoUrl;d.append(im)}else{const w=(m.label||m.name||"").trim().split(/\s+/).filter(Boolean);d.textContent=((w[0]||"?")[0]+(w.length>1?w[w.length-1][0]:"")).toUpperCase()}
  return d;
}
function updProf(){const m=members.find(x=>x.id===myId),full=((m&&m.label)||myName||"Me").trim(),role=isOwnerR?"Account owner":isAdmin?"Admin":"User";
  $("prof").replaceChildren(avatar(m||{label:myName},34),el("span",{style:"display:flex;flex-direction:column;align-items:flex-start;text-align:left;line-height:1.2;min-width:0"},[el("span",{text:full,style:"font-weight:600;max-width:210px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap"}),el("span",{text:role,style:"font-size:12px;color:var(--sub)"})]))}
async function makeInvite(name,email,role,replaces){
  const id=rnd(),inv={name,email:email||"",role,replaces:replaces||"",createdAt:Date.now(),by:myName};
  await icoll.doc(id).set(inv);return {...inv,id};
}
function showInvite(inv){
  const link=inviteLink(inv.id);
  const copy=el("button",{cls:"btn",text:"Copy link",onclick:async function(){try{await navigator.clipboard.writeText(link);this.textContent="Copied ✓"}catch(e){this.textContent="Copy failed"}}});
  const ov=el("div",{cls:"ov dim",style:"z-index:60",onclick:e=>{if(e.target===ov)ov.remove()}},[el("div",{cls:"sheet"},[
    el("div",{cls:"top"},[el("button",{cls:"l",text:"Close",onclick:()=>ov.remove()}),el("b",{text:"Link for "+inv.name}),el("button",{cls:"r",text:" "})]),
    el("div",{cls:"kv"},[el("div",{style:"word-break:break-all"},[el("small",{text:"Personal link"}),document.createTextNode(link)]),el("div",{},[el("small",{text:"Invite code (if the link doesn’t open it)"}),document.createTextNode(inv.id)])]),
    copy,el("small",{text:"Send this to "+inv.name+" yourself (text, email, etc.). It only works for one person, one time. They use it to create their own account.",style:"color:var(--sub);display:block;margin-top:10px"})])]);
  document.body.append(ov);
}
function openEditProfile(kind,x){
  const n=el("input",{value:x.label||x.name||""}),em=el("input",{type:"email",value:x.email||""});
  const ov=el("div",{cls:"ov dim",style:"z-index:60",onclick:e=>{if(e.target===ov)ov.remove()}},[]);
  const save0=async()=>{const nm=n.value.trim();if(!nm){n.focus();return}
    try{if(kind==="member")await saveM(x,{label:nm,email:em.value.trim()});else{const {id,...d}=x;await icoll.doc(id).set({...d,name:nm,email:em.value.trim()})}}catch(e){return}
    ov.remove()};
  ov.append(el("div",{cls:"sheet"},[el("div",{cls:"top"},[el("button",{cls:"l",text:"Cancel",onclick:()=>ov.remove()}),el("b",{text:"Edit Profile"}),el("button",{cls:"r",text:"Save",onclick:()=>spin("Saving…",save0)})]),
    el("label",{text:"Name (used on reports and photo file names)"}),n,el("label",{text:"Email (for your records)"}),em]));
  document.body.append(ov);
}
let teamTab="owner";
function openTeam(){
  const page=el("div",{cls:"ov"}),mlist=el("div"),addBox=el("div");
  let q="",showAdd=false,detail=null;
  const nameI=el("input",{placeholder:"Full name"}),emailI=el("input",{type:"email",placeholder:"Email (optional, for your records)",style:"margin-top:8px"});
  const TABS=[["owner","Account owners"],["admin","Admins"],["user","Users"]];
  const NAMEOF={owner:"account owner",admin:"admin",user:"user"},RL={owner:"Account owner",admin:"Admin",user:"User"};
  const bd=(t,c)=>el("span",{text:t,style:"font-size:13px;font-weight:600;white-space:nowrap;color:"+c});
  const status=x=>x.kind==="invite"||!x.active?bd("◌ Pending","#ff9500"):bd("● Active","#34c759");
  const nm=x=>x.label||x.name||"Team member";
  const all=()=>[...members.map(m=>({...m,kind:"member"})),...invites.map(i=>({...i,kind:"invite"}))];
  const canMng=x=>isOwnerR||(isAdmin&&x.role==="user");
  const fmt=t=>t?new Date(t).toLocaleDateString(undefined,{month:"short",day:"numeric",year:"numeric"}):"";
  const row=x=>el("button",{cls:"task",onclick:()=>{detail={kind:x.kind,id:x.id};drawD()}},[avatar(x,38),
    el("div",{style:"flex:1;min-width:0"},[el("b",{text:nm(x),style:"overflow:hidden;text-overflow:ellipsis"}),el("small",{text:RL[x.role]||"",style:"display:block"})]),status(x),el("span",{text:"›",style:"color:var(--sub);font-size:20px;margin-left:4px"})]);
  const drawM=()=>{
    mlist.replaceChildren();
    const s=q.trim().toLowerCase();
    let L=all().filter(x=>s?(nm(x)+" "+(x.email||"")).toLowerCase().includes(s):x.role===teamTab);
    L.sort((a,b)=>nm(a).localeCompare(nm(b)));
    if(!s&&teamTab==="owner"&&owner&&!members.some(m=>m.id===myId))mlist.append(el("div",{cls:"task",style:"cursor:default"},[avatar({label:"You"},38),el("div",{style:"flex:1"},[el("b",{text:"You (app owner)"})]),bd("● Active","#34c759")]));
    if(!L.length&&!(!s&&teamTab==="owner"&&owner))mlist.append(el("div",{cls:"empty",text:s?"No one matches “"+q.trim()+"”.":"No "+NAMEOF[teamTab]+"s yet."}));
    L.forEach(x=>mlist.append(row(x)));
  };
  const drawAdd=()=>{
    const canAdd=isOwnerR||(isAdmin&&teamTab==="user");
    const create=()=>spin("Creating link…",async()=>{const n=nameI.value.trim();if(!n){nameI.focus();return}const v=await makeInvite(n,emailI.value.trim(),teamTab,"");nameI.value="";emailI.value="";return v}).then(v=>v&&showInvite(v));
    addBox.replaceChildren(canAdd?(showAdd?el("div",{cls:"tcard"},[el("label",{text:"Add to "+TABS.find(t=>t[0]===teamTab)[1],style:"margin-top:10px"}),nameI,emailI,el("button",{cls:"btn",style:"margin-top:10px",text:"Create personal link",onclick:create})]):el("button",{cls:"btn alt",style:"margin:14px 0 0",text:"+ Add to "+TABS.find(t=>t[0]===teamTab)[1],onclick:()=>{showAdd=true;drawAdd()}})):el("small",{text:"Only account owners can add to this group.",style:"color:var(--sub);display:block;margin-top:12px"}));
  };
  const tabsEl=el("div",{style:"display:flex;gap:6px;margin:4px 0 12px"});
  const drawT=()=>tabsEl.replaceChildren(...TABS.map(([k,t])=>{const on=k===teamTab&&!q.trim();return el("button",{text:t+" ("+all().filter(x=>x.role===k).length+")",style:"flex:1;padding:10px 2px;border:0;border-radius:10px;font:inherit;font-size:13px;font-weight:600;cursor:pointer;background:"+(on?"var(--red)":"var(--card)")+";color:"+(on?"#fff":"var(--fg)"),onclick:()=>{teamTab=k;q="";sI.value="";showAdd=false;drawT();drawM();drawAdd()}})}));
  const sI=el("input",{type:"search",placeholder:"Search people",style:"margin:4px 0 0"});
  sI.oninput=()=>{q=sI.value;drawT();drawM()};
  page.append(el("div",{cls:"top"},[el("button",{cls:"l",text:"Back",onclick:close}),el("b",{text:"Team"}),el("button",{cls:"r",text:" "})]),sI,tabsEl,mlist,addBox);
  $("layer").replaceChildren(page);drawT();drawM();drawAdd();
  let dOv=null;
  function drawD(){
    if(!detail){if(dOv){dOv.remove();dOv=null}return}
    const x=all().find(a=>a.kind===detail.kind&&a.id===detail.id);
    if(!x){detail=null;if(dOv){dOv.remove();dOv=null}return}
    if(!dOv){dOv=el("div",{cls:"ov",style:"z-index:50"});document.body.append(dOv)}
    const can=canMng(x),rs=all().length&&reports.filter(r=>x.kind==="member"&&(r.uid===x.id||(r.name||"").toLowerCase()===nm(x).toLowerCase())),
      np=x.kind==="member"?photos.filter(p=>p.uid===x.id||(p.name||"").toLowerCase()===nm(x).toLowerCase()).length:0;
    const kv=(k,v)=>v?el("div",{},[el("small",{text:k}),document.createTextNode(v)]):"";
    const kids=[el("div",{cls:"top"},[el("button",{cls:"l",text:"Team",onclick:()=>{detail=null;drawD()}}),el("b",{text:"Profile"}),el("button",{cls:"r",text:" "})]),
      el("div",{style:"text-align:center;margin:8px 0 14px"},[el("div",{style:"display:flex;justify-content:center"},[avatar(x,84)]),el("h2",{text:nm(x),style:"margin:10px 0 4px"}),status(x)]),
      el("div",{cls:"kv"},[kv("Role",RL[x.role]),kv("Email",x.email),kv("Status",x.kind==="invite"||!x.active?"Pending – hasn’t opened their link yet":"Active"+(x.activeAt?" since "+fmt(x.activeAt):"")),kv("Added",fmt(x.addedAt||x.createdAt)),x.by?kv("Added by",x.by):"",
        x.kind==="member"?kv("Activity",rs.length+(rs.length===1?" entry":" entries")+" · "+np+(np===1?" photo":" photos")):""])];
    if(x.kind==="member")kids.push(el("button",{cls:"btn alt",text:"View entries & photos",onclick:()=>{detail=null;drawD();openPerson(x,()=>openTeam())}}));
    if(can){
      kids.push(el("button",{cls:"btn",text:"Edit profile",onclick:()=>openEditProfile(x.kind,x)}));
      if(x.kind==="invite")kids.push(el("button",{cls:"btn alt",text:"Copy link",onclick:()=>showInvite(x)}),
        el("button",{cls:"btn alt",text:"Revoke link",onclick:async()=>{if(await askConfirm("Revoke the link for "+nm(x)+"?")){await icoll.doc(x.id).delete();detail=null;drawD()}}}));
      else{
        if(isOwnerR){const sel=el("select",{style:"margin-top:16px"},["user","admin","owner"].map(v=>el("option",{text:v==="owner"?"Account owner":v==="admin"?"Admin":"User",value:v})));sel.value=x.role;sel.onchange=()=>saveM(x,{role:sel.value});kids.push(el("label",{text:"Role"}),sel)}
        kids.push(el("button",{cls:"btn alt",text:"New personal link",onclick:async()=>{if(!await askConfirm("Create a new link for "+nm(x)+"? Their current access stays until the new link is used."))return;spin("Creating link…",()=>makeInvite(nm(x),x.email,x.role,x.id)).then(v=>v&&showInvite(v))}}),
          el("button",{cls:"btn alt",style:"color:#ff3b30",text:"Remove from team",onclick:async()=>{if(await askConfirm("Remove "+nm(x)+" from the team?")){await mcoll.doc(x.id).delete();detail=null;drawD()}}}));
      }
    }else kids.push(el("small",{text:"Only an account owner can change this person.",style:"color:var(--sub);display:block;margin-top:14px"}));
    dOv.replaceChildren(...kids);
  }
  window.__drawM=()=>{if(!$("layer").contains(page)){if(dOv){dOv.remove();dOv=null}return}drawT();drawM();if(detail)drawD()};
}
function shrinkN(f,n){return createImageBitmap(f).then(b=>{const k=Math.min(1,n/Math.max(b.width,b.height)),c=document.createElement("canvas");c.width=Math.round(b.width*k);c.height=Math.round(b.height*k);c.getContext("2d").drawImage(b,0,0,c.width,c.height);return new Promise(r=>c.toBlob(r,"image/jpeg",.85))})}
async function openCropper(file,done,init){
  let bm;try{bm=await createImageBitmap(file,{imageOrientation:"from-image"})}catch(e){try{bm=await createImageBitmap(file)}catch(x){return}}
  const S=Math.min(420,innerWidth-32),D=S-28,W=bm.width,H=bm.height,base=D/Math.min(W,H),minZ=Math.min(1,(S/Math.max(W,H))/base);
  let zoom=minZ,tx=0,ty=0;
  const cv=el("canvas",{width:S,height:S,style:"width:"+S+"px;height:"+S+"px;touch-action:none;border-radius:12px;background:#000;cursor:grab;display:block;margin:0 auto"});
  const ctx=cv.getContext("2d");
  const clamp=()=>{const sc=base*zoom,mx=Math.max(0,W*sc/2-D/2),my=Math.max(0,H*sc/2-D/2);tx=Math.max(-mx,Math.min(mx,tx));ty=Math.max(-my,Math.min(my,ty))};
  const draw=()=>{
    clamp();const sc=base*zoom;
    ctx.clearRect(0,0,S,S);ctx.fillStyle="#000";ctx.fillRect(0,0,S,S);
    ctx.drawImage(bm,S/2+tx-W*sc/2,S/2+ty-H*sc/2,W*sc,H*sc);
    ctx.save();ctx.fillStyle="rgba(0,0,0,.6)";ctx.beginPath();ctx.rect(0,0,S,S);ctx.arc(S/2,S/2,D/2,0,Math.PI*2,true);ctx.fill("evenodd");ctx.restore();
    ctx.strokeStyle="#fff";ctx.lineWidth=3;ctx.beginPath();ctx.arc(S/2,S/2,D/2,0,Math.PI*2);ctx.stroke();
  };
  const slider=el("input",{type:"range",min:String(minZ),max:"4",step:"0.01",value:String(zoom),style:"margin-top:16px;padding:0"});
  slider.oninput=()=>{zoom=+slider.value;draw()};
  const setZoom=z=>{zoom=Math.max(minZ,Math.min(4,z));slider.value=zoom;draw()};
  const ptrs=new Map();let lastD=0;
  cv.onpointerdown=e=>{cv.setPointerCapture(e.pointerId);ptrs.set(e.pointerId,[e.clientX,e.clientY]);lastD=0;cv.style.cursor="grabbing"};
  cv.onpointermove=e=>{
    if(!ptrs.has(e.pointerId))return;
    const p=ptrs.get(e.pointerId);
    if(ptrs.size===1){tx+=e.clientX-p[0];ty+=e.clientY-p[1];ptrs.set(e.pointerId,[e.clientX,e.clientY]);draw()}
    else{ptrs.set(e.pointerId,[e.clientX,e.clientY]);const [a,b]=[...ptrs.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(lastD)setZoom(zoom*d/lastD);lastD=d}
  };
  const up=e=>{ptrs.delete(e.pointerId);lastD=0;cv.style.cursor="grab"};
  cv.onpointerup=up;cv.onpointercancel=up;
  cv.onwheel=e=>{e.preventDefault();setZoom(zoom*(e.deltaY<0?1.06:.94))};
  const save=()=>{
    clamp();const sc=base*zoom,k=480/D,out=document.createElement("canvas");out.width=out.height=480;
    const x=(S/2+tx-W*sc/2)-(S-D)/2,y=(S/2+ty-H*sc/2)-(S-D)/2;
    const oc=out.getContext("2d");oc.fillStyle="#111";oc.fillRect(0,0,480,480);oc.drawImage(bm,x*k,y*k,W*sc*k,H*sc*k);
    out.toBlob(b=>{ov.remove();if(b)done(b,{z:zoom,x:tx/D,y:ty/D})},"image/jpeg",.9);
  };
  const ov=el("div",{cls:"ov",style:"z-index:70"},[
    el("div",{cls:"top"},[el("button",{cls:"l",text:"Cancel",onclick:()=>ov.remove()}),el("b",{text:"Crop Photo"}),el("button",{cls:"r",text:"Save",onclick:save})]),
    el("small",{text:"The whole photo is shown. Drag to move, pinch or use the slider to zoom. The ring shows what will be your profile photo.",style:"color:var(--sub);display:block;text-align:center;margin-bottom:12px"}),
    cv,slider,el("button",{cls:"btn alt",text:"Reset",onclick:()=>{tx=0;ty=0;setZoom(minZ)}}),el("button",{cls:"btn",text:"Save photo",onclick:save})]);
  document.body.append(ov);draw();
}
function openMyEntries(){
  const me=members.find(m=>m.id===myId)||{label:myName,id:myId};
  const nm=(me.label||myName||"").toLowerCase();
  const mine=x=>(myId&&x.uid===myId)||(x.name||"").toLowerCase()===nm;
  const rs=reports.filter(mine),ph=photos.filter(mine);
  const jobs=[...new Set(rs.map(r=>r.projectId))].map(id=>({id,name:(projects.find(p=>p.id===id)||{}).name||"Unknown project",n:rs.filter(r=>r.projectId===id).length,ph:ph.filter(x=>x.projectId===id).length,last:rs.filter(r=>r.projectId===id).reduce((a,r)=>r.date>a?r.date:a,"")})).sort((a,b)=>b.last.localeCompare(a.last));
  const page=el("div",{cls:"ov"},[el("div",{cls:"top"},[el("button",{cls:"l",text:"Back",onclick:openProfile}),el("b",{text:"My Entries"}),el("button",{cls:"r",text:" "})]),
    el("h2",{text:"Jobs",style:"font-size:15px;color:var(--sub);margin:8px 0 10px"})]);
  if(!jobs.length)page.append(el("div",{cls:"empty",text:"You haven’t added any entries yet."}));
  jobs.forEach(j=>page.append(el("div",{cls:"task",onclick:()=>openPerson(me,openMyEntries,{y:null,m:null,view:"entries",pj:j.id})},[
    el("div",{style:"flex:1;min-width:0"},[el("b",{text:j.name}),el("small",{text:j.n+(j.n===1?" entry":" entries")+" · "+j.ph+(j.ph===1?" photo":" photos")})]),el("span",{text:"›",style:"color:var(--sub);font-size:22px"})])));
  $("layer").replaceChildren(page);
}
let reqTab="new";
const SUG=[["new","New"],["saved","Saved for later"],["done","Completed"],["dismissed","Trash"]];
const sdate=ts=>ts?new Date(ts).toLocaleDateString(undefined,{month:"short",day:"numeric",year:"numeric"}):"";
function saveS(s,c){const {id,...d}=s;return scoll.doc(id).set({...d,...c})}
function updReq(){
  const b=$("reqbtn");if(!b)return;
  const n=suggestions.filter(s=>s.status==="new").length;
  b.replaceChildren(document.createTextNode("📥 Requests"),...(n?[el("span",{text:String(n>99?"99+":n),style:"position:absolute;top:-7px;right:-7px;min-width:18px;height:18px;padding:0 5px;border-radius:9px;background:#ff3b30;color:#fff;font-size:11px;font-weight:700;display:flex;align-items:center;justify-content:center"})]:[]));
}
function openSuggest(){
  const ta=el("textarea",{placeholder:"Type your suggestion…",style:"min-height:200px"});
  const err=el("div",{style:"color:var(--red);margin-top:8px"});
  const send=()=>spin("Sending…",async()=>{
    const t=ta.value.trim();if(!t){err.textContent="Please type a suggestion.";return false}
    try{await scoll.add({text:t,by:myName,uid:myId||"",role:isOwnerR?"Account owner":isAdmin?"Admin":"User",createdAt:Date.now(),status:"new"})}catch(e){err.textContent="Couldn’t send. Try again.";return false}
    return true}).then(ok=>{if(ok)$("layer").replaceChildren(el("div",{cls:"ov dim"},[el("div",{cls:"sheet",style:"text-align:center"},[el("h2",{text:"Thank you!"}),el("div",{text:"Your suggestion was sent to the account owners.",style:"color:var(--sub)"}),el("button",{cls:"btn",text:"Close",onclick:close})])]))});
  $("layer").replaceChildren(el("div",{cls:"ov dim",onclick:e=>{if(e.target.classList.contains("ov"))close()}},[el("div",{cls:"sheet"},[
    el("div",{cls:"top"},[el("button",{cls:"l",text:"Cancel",onclick:close}),el("b",{text:"Suggestion"}),el("button",{cls:"r",text:"Send",onclick:send})]),
    el("label",{text:"What would you like to suggest?"}),ta,err])]));
  setTimeout(()=>ta.focus(),50);
}
function openMakeChanges(s){
  const note=el("textarea",{placeholder:"What was changed? (optional)",style:"min-height:90px"});
  const done=()=>spin("Saving…",async()=>{await saveS(s,{status:"done",completedBy:myName,completedAt:Date.now(),completedNote:note.value.trim()});return true}).then(ok=>{if(ok)openRequests()});
  $("layer").replaceChildren(el("div",{cls:"ov"},[
    el("div",{cls:"top"},[el("button",{cls:"l",text:"Cancel",onclick:openRequests}),el("b",{text:"Make Changes"}),el("button",{cls:"r",text:" "})]),
    el("div",{cls:"kv"},[el("div",{style:"white-space:pre-wrap"},[el("small",{text:"Suggestion from "+s.by}),document.createTextNode(s.text)])]),
    el("small",{text:"Make the change, then mark it completed. The ✨ AI button can edit data. For layout or feature changes, ask Claude in the chat where the app was built.",style:"color:var(--sub);display:block;margin-top:12px"}),
    el("button",{cls:"btn alt",text:"Open AI assistant",onclick:openAI}),
    el("label",{text:"Notes"}),note,
    el("button",{cls:"btn",text:"Mark completed",onclick:done})]));
}
function openRequests(){
  const page=el("div",{cls:"ov"});
  const card=s=>{
    const meta=[];
    meta.push(el("small",{text:"From "+s.by+(s.role?" ("+s.role+")":"")+" · "+sdate(s.createdAt),style:"color:var(--sub);display:block;margin-top:8px"}));
    if(s.status==="saved")meta.push(el("small",{text:"Saved by "+(s.savedBy||"")+" on "+sdate(s.savedAt),style:"color:var(--sub);display:block"}));
    if(s.status==="done"){meta.push(el("small",{text:"Changed by "+(s.completedBy||"")+" on "+sdate(s.completedAt),style:"color:#34c759;display:block;font-weight:600"}));if(s.completedNote)meta.push(el("small",{text:s.completedNote,style:"color:var(--sub);display:block;white-space:pre-wrap"}))}
    if(s.status==="dismissed")meta.push(el("small",{text:"Dismissed by "+(s.dismissedBy||"")+" on "+sdate(s.dismissedAt),style:"color:#ff9500;display:block;font-weight:600"}));
    const b=(t,fn,cls)=>el("button",{cls:cls||"sm",text:t,onclick:fn});
    const dismiss=()=>saveS(s,{status:"dismissed",dismissedBy:myName,dismissedAt:Date.now(),prevStatus:s.status});
    let acts=[];
    if(s.status==="new")acts=[b("Dismiss",dismiss),b("Save for later",()=>saveS(s,{status:"saved",savedBy:myName,savedAt:Date.now()})),b("Make changes",()=>openMakeChanges(s))];
    else if(s.status==="saved")acts=[b("Dismiss",dismiss),b("Make changes",()=>openMakeChanges(s))];
    else if(s.status==="dismissed")acts=[b("Undelete",()=>saveS(s,{status:s.prevStatus||"new",dismissedBy:"",dismissedAt:0}))];
    return el("div",{cls:"tcard"},[el("div",{text:s.text,style:"white-space:pre-wrap;margin-top:12px"}),...meta,acts.length?el("div",{cls:"row",style:"margin-top:10px"},acts):""]);
  };
  const draw=()=>{
    const tabs=el("div",{style:"display:flex;gap:6px;margin:4px 0 14px;overflow-x:auto"},SUG.map(([k,t])=>{const n=suggestions.filter(s=>s.status===k).length,on=k===reqTab;
      return el("button",{text:t+(n?" ("+n+")":""),style:"flex:none;padding:10px 12px;border:0;border-radius:10px;font:inherit;font-size:14px;font-weight:600;cursor:pointer;white-space:nowrap;background:"+(on?"var(--red)":"var(--card)")+";color:"+(on?"#fff":"var(--fg)"),onclick:()=>{reqTab=k;draw()}})}));
    const key={new:"createdAt",saved:"savedAt",done:"completedAt",dismissed:"dismissedAt"}[reqTab];
    const list=suggestions.filter(s=>s.status===reqTab).sort((a,b)=>(b[key]||b.createdAt||0)-(a[key]||a.createdAt||0));
    const EM={new:"No new suggestions.",saved:"Nothing saved for later.",done:"No completed changes yet.",dismissed:"The trash is empty."};
    page.replaceChildren(el("div",{cls:"top"},[el("button",{cls:"l",text:"Back",onclick:close}),el("b",{text:"Requests"}),el("button",{cls:"r",text:" "})]),tabs,
      ...(list.length?list.map(card):[el("div",{cls:"empty",text:EM[reqTab]})]));
  };
  $("layer").replaceChildren(page);draw();
  window.__drawReq=()=>{if($("layer").contains(page))draw()};
}
function openProfile(){
  let me=members.find(m=>m.id===myId)||{label:myName};
  const holder=el("div",{style:"position:relative;width:110px;height:110px;margin:18px auto 10px"});
  const pick=el("input",{type:"file",accept:"image/*",hidden:""});
  const store1=(blob,st,orig)=>spin("Saving…",async()=>{
    const a=await assets.upload(blob),c={photoUrl:a.url,crop:st};
    if(orig)c.origUrl=(await assets.upload(orig)).url;
    const m=members.find(x=>x.id===myId);
    if(m)await saveM(m,c);else await mcoll.doc(myId).set({role:"owner",label:myName,addedAt:Date.now(),active:true,...c});
    me={...me,...c};draw();updProf()}).catch(()=>{});
  const editCurrent=async()=>{
    if(!me.photoUrl){pick.click();return}
    let b;try{b=await (await fetch(me.origUrl||me.photoUrl)).blob()}catch(e){pick.click();return}
    openCropper(b,(blob,st)=>store1(blob,st,null),null);
  };
  const draw=()=>{
    const pen=el("button",{"aria-label":"Edit photo",text:"✎",onclick:editCurrent,style:"position:absolute;top:-2px;right:-2px;width:34px;height:34px;border-radius:50%;border:2px solid var(--bg);background:var(--card);color:var(--red);font-size:18px;line-height:1;cursor:pointer;padding:0"});
    holder.replaceChildren(avatar(me,110),assets?pen:"");
  };
  draw();
  pick.onchange=()=>{const f=pick.files[0];pick.value="";if(!f)return;
    openCropper(f,async(blob,st)=>{let orig=null;try{orig=await shrinkN(f,1600)}catch(e){}store1(blob,st,orig)})};
  $("layer").replaceChildren(el("div",{cls:"ov"},[el("div",{cls:"top"},[el("button",{cls:"l",text:"Close",onclick:close}),el("b",{text:"Profile"}),el("button",{cls:"r",text:" "})]),
    holder,el("div",{style:"text-align:center"},[el("h2",{text:me.label||myName,style:"margin:6px 0 2px"}),el("div",{text:isOwnerR?"Account owner":isAdmin?"Admin":"User",style:"color:var(--sub)"})]),
    assets?el("button",{cls:"btn",text:"Change photo",onclick:()=>pick.click()}):"",pick,
    el("button",{cls:"btn alt",text:"Entries",onclick:openMyEntries}),
    el("button",{cls:"btn alt",text:"Change password",onclick:async function(){const em=(me&&me.email)||(await claude.use("user").then(u=>u.me())).email;await sendPasswordReset(em);this.textContent="Reset link sent to your email"}}),
    el("button",{cls:"btn alt",text:"Sign out",onclick:signOut}),
    el("small",{text:"Your name is set by an account owner or admin. Ask them if it needs to change.",style:"color:var(--sub);display:block;text-align:center;margin-top:14px"})]));
}
function openSummary(){
  let a=null,b=null,vm=new Date(view.getFullYear(),view.getMonth(),1);
  const out=el("div",{style:"white-space:pre-wrap;margin-top:16px;line-height:1.45"});
  const lab=el("div",{style:"display:flex;gap:10px;margin:8px 0 12px"}),calBox=el("div");
  const fmt=k=>k?parse(k).toLocaleDateString(undefined,{month:"short",day:"numeric",year:"numeric"}):"Select date";
  const chip=(t,v,act)=>el("div",{style:"flex:1;background:var(--card);border-radius:10px;padding:8px 12px;border:2px solid "+(act?"var(--red)":"transparent")},[el("small",{text:t,style:"color:var(--sub);display:block"}),el("b",{text:fmt(v)})]);
  const go=el("button",{cls:"btn",text:"Summarize",onclick:()=>run()});
  const pick=k=>{if(!a||b){a=k;b=null}else if(k<a){a=k}else{b=k}out.textContent="";draw()};
  function draw(){
    lab.replaceChildren(chip("Start",a,!a),chip("End",b,!!a&&!b));
    go.disabled=!(a&&b);go.style.opacity=go.disabled?".45":"1";
    const first=new Date(vm.getFullYear(),vm.getMonth(),1),st=new Date(first);st.setDate(1-first.getDay());
    const grid=el("div",{style:"display:grid;grid-template-columns:repeat(7,1fr);row-gap:2px"},["S","M","T","W","T","F","S"].map(x=>el("div",{text:x,style:"text-align:center;color:var(--sub);font-size:12px;padding:4px 0"})));
    for(let i=0;i<42;i++){
      const d=new Date(st);d.setDate(st.getDate()+i);const k=key(d);
      if(i>=35&&d.getMonth()!==vm.getMonth())break;
      const end=k===a||k===b,mid=a&&b&&k>a&&k<b;
      const c=el("button",{text:d.getDate(),onclick:()=>pick(k),style:"height:40px;border:0;font:inherit;font-size:16px;cursor:pointer;color:"+(end?"#fff":d.getMonth()!==vm.getMonth()?"var(--sub)":"var(--fg)")+";background:"+(end?"var(--red)":mid?"rgba(139,61,255,.22)":"none")+";border-radius:"+(end?"50%":mid?"0":"50%")});
      grid.append(c);
    }
    const nav=el("div",{style:"display:flex;align-items:center;justify-content:space-between;margin-bottom:6px"},[el("button",{cls:"sm",text:"‹",onclick:()=>{vm=new Date(vm.getFullYear(),vm.getMonth()-1,1);draw()}}),el("b",{text:MONTHS[vm.getMonth()]+" "+vm.getFullYear()}),el("button",{cls:"sm",text:"›",onclick:()=>{vm=new Date(vm.getFullYear(),vm.getMonth()+1,1);draw()}})]);
    calBox.replaceChildren(nav,grid);
  }
  async function run(){
    if(!a||!b)return;
    const rs=reports.filter(r=>r.projectId===cur.id&&r.date>=a&&r.date<=b).sort((x,y)=>x.date.localeCompare(y.date)).slice(0,200);
    const ph=photos.filter(p=>p.projectId===cur.id&&p.date>=a&&p.date<=b).length;
    if(!rs.length){out.textContent="No reports in this project between "+fmt(a)+" and "+fmt(b)+".";return}
    if(!sample){try{sample=await claude.use("sample")}catch(e){}}
    if(!sample){out.textContent="AI summaries aren’t available right now. Reopen the page and allow Claude access if asked.";return}
    const data=rs.map(r=>r.name+" | "+((r.types||[]).join(", ")||"-")+" | "+(r.task||"-")+" | notes: "+(r.notes||"-")).join("\n");
    await spin("Summarizing…",async()=>{
      try{const x=await sample("You summarize daily field reports for a land survey company. Project: "+cur.name+". "+ph+" photos were uploaded. Write a clear summary: overview, work completed by type (control, boundary, prelim, staking, grading, as-built, UAV, truck maintenance), who worked on what, and any notes, issues or safety items. Do not mention any dates, days, weekdays or date ranges anywhere in the summary; only summarize the work. Use short paragraphs or simple dashes, no markdown symbols. Report data (person | work types | tasks | notes):\n"+data);out.textContent=x.text}
      catch(e){out.textContent="Couldn’t create the summary ("+((e&&(e.message||e.code))||"unknown error")+"). Try again."}
    });
  }
  draw();
  $("layer").replaceChildren(el("div",{cls:"ov"},[el("div",{cls:"top"},[el("button",{cls:"l",text:"Close",onclick:close}),el("b",{text:"Summarize"}),el("button",{cls:"r",text:" "})]),
    el("small",{text:"Tap a start date, then tap an end date.",style:"color:var(--sub)"}),lab,calBox,go,out]));
}
async function showGate(msg){
  const inp=el("input",{placeholder:"Invite code",style:"max-width:280px;margin:14px auto 0;display:block;text-align:center"});
  const kids=[el("div",{text:msg,style:"max-width:320px;margin:0 auto;line-height:1.4"}),inp,el("button",{cls:"btn",style:"max-width:280px;margin:12px auto 0",text:"Join",onclick:()=>{const v=inp.value.trim().replace(/^.*invite=/,"");if(!v)return;pendingCode=v;store.set("inviteCode",v);resolveAccess()}})];
  const first=el("div");kids.push(first);
  kids.push(el("button",{text:"Sign out",onclick:signOut,style:"display:block;margin:22px auto 0;background:none;border:0;color:var(--sub);font:inherit;cursor:pointer"}));
  $("gate").replaceChildren(...kids);
  try{if(!(await ownerExists())){
    const nm=el("input",{placeholder:"Your full name",style:"max-width:280px;margin:8px auto 0;display:block;text-align:center"});
    first.replaceChildren(el("div",{text:"First time setting this up?",style:"margin-top:26px;color:var(--sub)"}),nm,el("button",{cls:"btn alt",style:"max-width:280px;margin:10px auto 0",text:"Set me up as the account owner",onclick:async()=>{
      if(!nm.value.trim()){nm.focus();return}
      const r=await claimFirstOwner(nm.value.trim());if(!r.ok){first.append(el("div",{text:r.error,style:"color:#ff3b30;margin-top:8px"}));return}
      await refreshAll();membersLoaded=true;resolveAccess()}}));
  }}catch(e){}
}
async function claimCode(code){
  if(claiming)return;claiming=true;
  const r=await claimInvite(code);
  pendingCode="";store.set("inviteCode","");
  claiming=false;
  if(r.ok)await refreshAll();
  else claimError=r.error||"";
  resolveAccess();
}
function resolveAccess(){
  if(!membersLoaded)return;
  const mine=members.find(m=>m.id===myId);
  if(!mine&&pendingCode&&!claiming){claimCode(pendingCode);return}
  isOwnerR=!!(owner||(mine&&mine.role==="owner"));isAdmin=isOwnerR||!!(mine&&mine.role==="admin");
  myName=(mine&&mine.label)||myName0||"Crew";
  if(mine&&!mine.active&&mcoll){const {id:_i,...d0}=mine;mcoll.doc(myId).set({...d0,active:true,activeAt:Date.now()}).catch(()=>{})}
  const ok=isAdmin||!!mine;
  if(ok){gotAccess=true;$("gate").hidden=true;if($("proj").hidden)$("home").hidden=false}
  else{gotAccess=false;$("home").hidden=true;$("proj").hidden=true;$("gate").hidden=false;showGate(claimError?claimError+" Enter a different code, or ask an admin for a new link.":"You don’t have access yet. Enter your invite code below, or ask an admin for your personal link.")}
  $("team").hidden=!isAdmin;$("sugbtn").hidden=!ok||isOwnerR;
  // Regular users get Suggest on the Projects row, far right. Admins keep it with the other buttons.
  if(isAdmin){$("rightbar").prepend($("sugbtn"));$("sugbtn").style.marginLeft=""}else{$("titlerow").append($("sugbtn"));$("sugbtn").style.marginLeft="auto"}
  $("reqbtn").hidden=!isOwnerR;updReq();$("prof").hidden=!ok;if(ok)updProf();$("linkbtn").hidden=!isAdmin;$("dots").hidden=!isAdmin;$("aibtn").hidden=!FEATURES.ai||!isOwnerR;if(ok&&!ncoll&&dbRef){ncoll=dbRef.collection("adminNotes");ncoll.onSnapshot(sn=>{const a=sn.docs.map(d=>({...d.data(),id:d.id}));adminNotes=a.filter(n=>!n.shared);sharedNotes=a.filter(n=>n.shared);if(cur)renderCal()},()=>{})}
  if(ok&&!cur)renderHome();$("sum").hidden=!FEATURES.ai||!isAdmin;fabUpd();
  if(window.__drawM)window.__drawM();
}
let saving=false;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function burst(host,colors,n,dist){
  for(let i=0;i<n;i++){
    const a=Math.random()*6.283,d=dist*(.5+Math.random()*.7),sz=4+Math.random()*5;
    const p=el("div",{style:"position:absolute;left:50%;top:50%;width:"+sz+"px;height:"+sz+"px;border-radius:"+(Math.random()<.5?"50%":"2px")+";background:"+colors[i%colors.length]});
    host.append(p);
    p.animate([{transform:"translate(-50%,-50%) scale(1)",opacity:1},{transform:"translate(calc(-50% + "+Math.cos(a)*d+"px),calc(-50% + "+Math.sin(a)*d+"px)) scale(.2)",opacity:0}],{duration:600+Math.random()*250,easing:"cubic-bezier(.15,.8,.3,1)",fill:"forwards"});
  }
}
const SV=b=>'<svg viewBox="0 0 24 24" width="26" height="26" stroke-linejoin="round" stroke-linecap="round">'+b+'</svg>';
const HEART="M12 21C4 14.5 2.5 10.5 2.5 7.8 2.5 5 4.7 3 7.2 3 9.2 3 11 4.2 12 6 13 4.2 14.8 3 16.8 3 19.3 3 21.5 5 21.5 7.8 21.5 10.5 20 14.5 12 21Z";
const STAR="M12 2.5L14.6 8.8 21.4 9.3 16.2 13.7 17.9 20.3 12 16.7 6.1 20.3 7.8 13.7 2.6 9.3 9.4 8.8Z";
const IC={
partyHat:SV('<path d="M12 3L19 21H5Z" fill="#ff5fa2"/><path d="M8.8 12H15.2M7.4 16.5H16.6" stroke="#fff" stroke-width="2"/><circle cx="12" cy="3.2" r="2.2" fill="#ffd60a"/>'),
balloon:SV('<ellipse cx="12" cy="9" rx="6" ry="7.2" fill="#4cc3ff"/><path d="M12 16.2L10.5 18.4H13.5Z" fill="#4cc3ff"/><path d="M12 18.4Q9 20.5 12 23" fill="none" stroke="#ddd" stroke-width="1"/><ellipse cx="9.5" cy="6.5" rx="1.4" ry="2.2" fill="#fff" opacity=".6"/>'),
clock:SV('<circle cx="12" cy="12" r="9" fill="#fff" stroke="#ffd60a" stroke-width="2.2"/><path d="M12 6V12L16 14" stroke="#222" stroke-width="1.8" fill="none"/>'),
heart:SV('<path d="'+HEART+'" fill="#ff3b5c"/><ellipse cx="7" cy="7.5" rx="1.6" ry="1" fill="#fff" opacity=".6"/>'),
heart2:SV('<path d="'+HEART+'" fill="#ff8fb1"/><ellipse cx="7" cy="7.5" rx="1.6" ry="1" fill="#fff" opacity=".7"/>'),
letter:SV('<rect x="3" y="6" width="18" height="13" rx="2" fill="#fff"/><path d="M3.8 7L12 14 20.2 7" fill="none" stroke="#ff3b5c" stroke-width="1.6"/><path transform="translate(9.2 13.6) scale(.24)" d="'+HEART+'" fill="#ff3b5c"/>'),
clover:SV('<path d="M12 12Q12 18 15.5 21.5" stroke="#1b7f3a" stroke-width="1.8" fill="none"/><g fill="#2ecc71"><circle cx="12" cy="7" r="4"/><circle cx="7" cy="12" r="4"/><circle cx="17" cy="12" r="4"/><circle cx="12" cy="17" r="4"/></g><circle cx="12" cy="12" r="1.3" fill="#1b7f3a"/>'),
pot:SV('<path d="M4 11H20C20 18 17 21 12 21 7 21 4 18 4 11Z" fill="#555"/><ellipse cx="12" cy="11" rx="8" ry="2.2" fill="#777"/><circle cx="8" cy="9.4" r="2.2" fill="#ffd60a"/><circle cx="12" cy="8.4" r="2.4" fill="#ffc400"/><circle cx="16" cy="9.4" r="2.2" fill="#ffd60a"/>'),
lepHat:SV('<ellipse cx="12" cy="17" rx="10" ry="3.2" fill="#1f9d4c"/><rect x="7" y="4" width="10" height="13" rx="1.5" fill="#2ecc71"/><rect x="7" y="12.5" width="10" height="2.6" fill="#222"/><rect x="10.4" y="12" width="3.2" height="3.6" fill="none" stroke="#ffd60a" stroke-width="1.2"/>'),
egg:SV('<path d="M12 2.5C7.5 2.5 4.5 10 4.5 14A7.5 7 0 0 0 19.5 14C19.5 10 16.5 2.5 12 2.5Z" fill="#ffb3d9"/><path d="M5 13.5L8 11.5 11 13.5 14 11.5 17 13.5 19.3 12.2" fill="none" stroke="#fff" stroke-width="1.6"/><circle cx="9" cy="17" r="1" fill="#b9e6ff"/><circle cx="14.5" cy="17.2" r="1" fill="#fff3a3"/>'),
chick:SV('<circle cx="12" cy="13" r="8" fill="#ffd60a"/><path d="M10 14.2H14L12 16.8Z" fill="#ff8a00"/><circle cx="9" cy="11" r="1.2" fill="#222"/><circle cx="15" cy="11" r="1.2" fill="#222"/><path d="M12 5Q10.5 2.5 9.5 3.6M12 5Q13.5 2.5 14.5 3.6" stroke="#ffd60a" stroke-width="1.5" fill="none"/>'),
tulip:SV('<path d="M12 21V12" stroke="#2ecc71" stroke-width="2"/><path d="M12 19Q16 18 17 14" stroke="#2ecc71" stroke-width="2" fill="none"/><path d="M7 5C7 11 9 14 12 14S17 11 17 5L14.5 8 12 4.5 9.5 8Z" fill="#ff5f7e"/>'),
star:SV('<path d="'+STAR+'" fill="#ffd60a"/>'),
flag:SV('<rect x="2" y="3" width="1.4" height="19" fill="#ccc"/><rect x="3.4" y="5" width="17.6" height="13" fill="#fff"/><g fill="#ff3b30"><rect x="3.4" y="5" width="17.6" height="1.9"/><rect x="3.4" y="8.7" width="17.6" height="1.9"/><rect x="3.4" y="12.4" width="17.6" height="1.9"/><rect x="3.4" y="16.1" width="17.6" height="1.9"/></g><rect x="3.4" y="5" width="8" height="7.4" fill="#3b6bff"/>'),
poppy:SV('<g fill="#ff3b30"><circle cx="9" cy="9" r="4.2"/><circle cx="15" cy="9" r="4.2"/><circle cx="9" cy="15" r="4.2"/><circle cx="15" cy="15" r="4.2"/></g><circle cx="12" cy="12" r="2.4" fill="#222"/>'),
firework:SV('<g stroke-width="2.2"><path d="M12 8V2" stroke="#ff3b30"/><path d="M14.8 9.2L19.1 4.9" stroke="#fff"/><path d="M16 12H22" stroke="#5a86ff"/><path d="M14.8 14.8L19.1 19.1" stroke="#ff3b30"/><path d="M12 16V22" stroke="#fff"/><path d="M9.2 14.8L4.9 19.1" stroke="#5a86ff"/><path d="M8 12H2" stroke="#ff3b30"/><path d="M9.2 9.2L4.9 4.9" stroke="#fff"/></g><circle cx="12" cy="12" r="2" fill="#ffd60a"/>'),
rocket:SV('<path d="M12 2C16 6 16 12 14.5 16H9.5C8 12 8 6 12 2Z" fill="#f2f2f2"/><circle cx="12" cy="9" r="2" fill="#3b6bff"/><path d="M9.5 13L6 18 9.5 16.5ZM14.5 13L18 18 14.5 16.5Z" fill="#ff3b30"/><path d="M10.5 17L12 22 13.5 17Z" fill="#ff9500"/>'),
star2:SV('<path d="'+STAR+'" fill="#5a86ff"/>'),
hardhat:SV('<path d="M4 15A8 8 0 0 1 20 15Z" fill="#ffd60a"/><rect x="2.5" y="15" width="19" height="3.2" rx="1.6" fill="#ffb800"/><rect x="10.4" y="5" width="3.2" height="10" fill="#ffb800"/>'),
square:SV('<path d="M4 4V20H20Z" fill="#ff9500"/><path d="M7.6 10V16.6H14.2Z" fill="rgba(0,0,0,.45)"/>'),
hammer:SV('<g transform="rotate(35 12 12)"><rect x="10.8" y="8" width="2.6" height="14" rx="1" fill="#c68642"/><rect x="5" y="3" width="14" height="5.4" rx="1.5" fill="#aab0b6"/></g>'),
pumpkin:SV('<ellipse cx="12" cy="13.5" rx="9.5" ry="7.5" fill="#ff8a00"/><path d="M12 6Q11 3 13.5 2.5" stroke="#3a9a2a" stroke-width="1.8" fill="none"/><path d="M7.4 11.8H10L8.7 9.6ZM14 11.8H16.6L15.3 9.6Z" fill="#2a1500"/><path d="M8 15.2L9.5 17 11 15.6 12.5 17 14 15.6 15.5 17 16 15.2" fill="none" stroke="#2a1500" stroke-width="1.4"/>'),
ghost:SV('<path d="M5 21V11A7 7 0 0 1 19 11V21L16.5 18.5 14 21 12 18.5 10 21 7.5 18.5Z" fill="#fff"/><circle cx="9.5" cy="11" r="1.4" fill="#222"/><circle cx="14.5" cy="11" r="1.4" fill="#222"/><ellipse cx="12" cy="15" rx="1.2" ry="1.6" fill="#222"/>'),
bat:SV('<path d="M12 8L10.5 5 10 8.5Q6 6.5 2 8 4.5 9.5 4.5 12 7 10.5 8.5 13 10 11.5 12 15 14 11.5 15.5 13 17 10.5 19.5 12 19.5 9.5 22 8 18 6.5 14 8.5L13.5 5Z" fill="#8a5ab8"/><circle cx="11" cy="9.5" r=".8" fill="#ff3b30"/><circle cx="13" cy="9.5" r=".8" fill="#ff3b30"/>'),
turkey:SV('<g><circle cx="5" cy="10" r="3.4" fill="#ff8a00"/><circle cx="8" cy="6" r="3.4" fill="#ffd60a"/><circle cx="12" cy="4.6" r="3.4" fill="#ff3b30"/><circle cx="16" cy="6" r="3.4" fill="#ffd60a"/><circle cx="19" cy="10" r="3.4" fill="#ff8a00"/></g><circle cx="12" cy="15.5" r="6.3" fill="#a0693a"/><circle cx="12" cy="11.6" r="2.7" fill="#a0693a"/><path d="M11 12.4H13L12 14Z" fill="#ff8a00"/><circle cx="10.9" cy="10.9" r=".7" fill="#222"/><circle cx="13.1" cy="10.9" r=".7" fill="#222"/><path d="M12 14Q12.8 16 11.6 16.4" stroke="#ff3b30" stroke-width="1.4" fill="none"/>'),
leaf:SV('<path d="M12 2C19 6 20 14 12 21 4 14 5 6 12 2Z" fill="#ff7a1a"/><path d="M12 5V22" stroke="#a0420a" stroke-width="1.4"/>'),
acorn:SV('<path d="M5.5 11H18.5C18.5 17 15.5 21 12 21S5.5 17 5.5 11Z" fill="#d49a55"/><path d="M4.5 11C4.5 6 8 4.2 12 4.2S19.5 6 19.5 11Z" fill="#8a5a28"/><rect x="11" y="2" width="2" height="3" fill="#8a5a28"/>'),
gift:SV('<rect x="4" y="10" width="16" height="11" fill="#ff3b30"/><rect x="3" y="7.5" width="18" height="3.5" fill="#ff5a4d"/><rect x="11" y="7.5" width="2" height="13.5" fill="#ffd60a"/><ellipse cx="9.4" cy="5.6" rx="3" ry="2" fill="#ffd60a"/><ellipse cx="14.6" cy="5.6" rx="3" ry="2" fill="#ffd60a"/>'),
cane:SV('<path d="M9 21V8A4 4 0 0 1 17 8" fill="none" stroke="#fff" stroke-width="3.8"/><path d="M9 21V8A4 4 0 0 1 17 8" fill="none" stroke="#ff3b30" stroke-width="3.8" stroke-dasharray="2.3 2.3"/>'),
snowman:SV('<circle cx="12" cy="17" r="5.2" fill="#fff"/><circle cx="12" cy="9.8" r="3.9" fill="#fff"/><rect x="8.6" y="2.8" width="6.8" height="3.4" fill="#ff3b30"/><rect x="7.2" y="6" width="9.6" height="1.4" fill="#ff3b30"/><path d="M12 9.8L15.2 10.6 12 11.4Z" fill="#ff8a00"/><circle cx="10.6" cy="8.8" r=".6" fill="#222"/><circle cx="13.4" cy="8.8" r=".6" fill="#222"/><circle cx="12" cy="16" r=".7" fill="#555"/><circle cx="12" cy="18.2" r=".7" fill="#555"/>')
};
const THEMES={0:["New Year’s",["partyHat","balloon","clock"],["#ffd60a","#ff5fa2","#ffffff"]],1:["Valentine’s Day",["heart","letter","heart2"],["#ff3b5c","#ff8fb1","#ffffff"]],2:["St. Patrick’s Day",["clover","pot","lepHat"],["#2ecc71","#ffd60a","#ffffff"]],3:["Easter",["egg","chick","tulip"],["#ffb3d9","#b9e6ff","#fff3a3"]],4:["Memorial Day",["star","flag","poppy"],["#ff3b30","#ffffff","#5a86ff"]],6:["Fourth of July",["firework","rocket","star2"],["#ff3b30","#ffffff","#5a86ff"]],8:["Labor Day",["hardhat","square","hammer"],["#ff9500","#ffd60a","#ffffff"]],9:["Halloween",["pumpkin","ghost","bat"],["#ff8a00","#8b3dff","#ffffff"]],10:["Thanksgiving",["turkey","leaf","acorn"],["#ff8a00","#a0522d","#ffd60a"]],11:["Christmas",["gift","cane","snowman"],["#ff3b30","#ffffff","#2ecc71"]]};
function twistLoader(items,cols,icons){
  const box=el("div",{style:"position:relative;width:72px;height:72px"});
  const bl=items.map(c=>{const b=el("div",{style:"position:absolute;left:50%;top:50%;"+(icons?"width:26px;height:26px;margin:-13px;":"width:12px;height:12px;margin:-6px;border-radius:3px;background:"+c)});if(icons)b.innerHTML=IC[c];box.append(b);return b});
  const t0=performance.now();let mode="run",ms=0,raf=0;
  const frame=now=>{
    const t=(now-t0)/1000,m=mode==="merge"?Math.min(1,(now-ms)/450):0;
    bl.forEach((b,i)=>{const ph=i*2.094,th=t*(5+m*9)+ph,r=(12+6*Math.sin(t*3+ph))*(1-m*m);
      b.style.transform="translate("+Math.cos(th)*r+"px,"+Math.sin(th)*r+"px)"+(icons?" rotate("+Math.sin(t*4+ph)*.35+"rad)":" rotate("+th+"rad)")+" scale("+(1+m*.6)+")"});
    raf=requestAnimationFrame(frame);
  };
  raf=requestAnimationFrame(frame);
  return{el:box,async finish(){
    mode="merge";ms=performance.now();await sleep(480);
    bl.forEach(b=>b.style.opacity=0);
    const flash=el("div",{style:"position:absolute;left:50%;top:50%;width:20px;height:20px;margin:-10px;border-radius:50%;background:#fff"});box.append(flash);
    flash.animate([{transform:"scale(.6)",opacity:.9},{transform:"scale(3)",opacity:0}],{duration:450,fill:"forwards"});
    burst(box,cols,16,55);
    await sleep(800);cancelAnimationFrame(raf);
  }};
}
function makeLoader(m=new Date().getMonth()){
  const t=THEMES[m];
  return t?twistLoader(t[1],t[2],true):twistLoader(["#8b3dff","#c084fc","#ffffff"],["#8b3dff","#c084fc","#ffffff"],false);
}
async function spin(label,fn){
  if(saving)return;saving=true;
  const L=makeLoader(),t0=Date.now();
  const ov=el("div",{style:"position:fixed;inset:0;z-index:100;background:rgba(0,0,0,.5);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;color:#fff;font-weight:600"},[L.el,el("div",{text:label})]);
  document.body.append(ov);
  try{return await fn()}finally{const w=1000-(Date.now()-t0);if(w>0)await sleep(w);await L.finish();ov.remove();saving=false}
}
function close(){$("layer").replaceChildren()}
function openDay(){
  // scroll to day list on small screens
  $("list").scrollIntoView({behavior:"smooth",block:"start"});
}
function mineR(r){return r.uid?r.uid===myId:r.name===myName}
function canDel(r){return isAdmin||mineR(r)}
function saveReport(r,c){const {id,...d}=r;return coll.doc(id).set({...d,...c})}
function askConfirm(msg){return new Promise(res=>{const ov=el("div",{cls:"ov dim",style:"z-index:60"},[el("div",{cls:"sheet"},[el("b",{text:msg}),el("button",{cls:"btn",text:"Confirm",onclick:()=>{ov.remove();res(true)}}),el("button",{cls:"btn alt",text:"Cancel",onclick:()=>{ov.remove();res(false)}})])]);document.body.append(ov)})}
async function deleteProject(p){
  for(const r of reports.filter(r=>r.projectId===p.id))await coll.doc(r.id).delete();
  for(const x of photos.filter(r=>r.projectId===p.id))await photoColl.doc(x.id).delete();
  if(ncoll)for(const n of [...adminNotes,...sharedNotes].filter(r=>r.projectId===p.id))await ncoll.doc(n.id).delete();
  await pcoll.doc(p.id).delete();
}
function openEdit(r,back){
  const e={types:[...(r.types||[])],t:r.task||"",n:r.notes||""};
  const tb=el("button",{cls:"fld",onclick:()=>typePick(e.types,v=>{e.types=v;upd()})});
  const db1=el("button",{cls:"fld",onclick:()=>bigEdit("Tasks Completed",e.t,v=>{e.t=v;upd()})});
  const nb=el("button",{cls:"fld",onclick:()=>bigEdit("Notes",e.n,v=>{e.n=v;upd()})});
  const upd=()=>{const f=(b,v,ph)=>{b.textContent=v||ph;b.classList.toggle("ph",!v)};f(tb,e.types.join(", "),"Select work types ▾");f(db1,e.t,"Tap to type…");f(nb,e.n,"Tap to add notes…")};
  upd();
  const PK=makePicker(),picked=PK.picked,prev=PK.prev,pick=PK.pick;
  const photoSec=(assets&&photoColl)?el("div",{},[el("label",{text:"Photos"}),el("button",{cls:"btn alt",style:"margin-top:0",text:"📷 Add photos",onclick:()=>pick.click()}),pick,prev]):"";
  const err=el("div",{style:"color:var(--red);margin-top:10px"});
  const save0=async()=>{try{await saveReport(r,{types:e.types,task:e.t.trim(),notes:e.n.trim()});if(picked.length)await uploadPhotos(picked,r.name,r.date,r.uid)}catch(x){err.textContent="Couldn’t save. Try again.";return}back?back():close()};
  const save=()=>spin("Saving…",save0);
  $("layer").replaceChildren(el("div",{cls:"ov"},[el("div",{cls:"top"},[el("button",{cls:"l",text:"Cancel",onclick:()=>back?back():close()}),el("b",{text:"Edit Entry"}),el("button",{cls:"r",text:"Save",onclick:save})]),
    el("div",{cls:"kv"},[el("div",{},[el("small",{text:"Entry by"}),document.createTextNode(r.name+" · "+r.date)])]),
    el("label",{text:"Work type"}),tb,el("label",{text:"Tasks completed"}),db1,el("label",{text:"Notes"}),nb,photoSec,err]));
}
function openTask(r,back,photo){
  const kv=(k,v)=>v?el("div",{},[el("small",{text:k}),document.createTextNode(v)]):"";
  const parts=[
    el("div",{cls:"top"},[el("button",{cls:"l",text:back?"Back":"Close",onclick:()=>back?back():close()}),el("b",{text:"Task Details"}),el("button",{cls:"r",text:" "})]),
    el("h2",{text:(r.types&&r.types.length)?r.types.join(", "):"Task",style:"margin:6px 0"}),
    el("div",{cls:"kv"},[el("div",{},[el("small",{text:"Completed by"}),el("button",{style:"display:flex;align-items:center;gap:10px;background:none;border:0;color:var(--fg);font:inherit;padding:4px 0;cursor:pointer;text-align:left",onclick:()=>openPerson(person(r),()=>openTask(r,back,photo))},[avatar(person(r),36),el("span",{text:r.name,style:"text-decoration:underline"})])]),kv("Work type",(r.types||[]).join(", ")),kv("Tasks completed",r.task),
      kv("Date",parse(r.date).toLocaleDateString(undefined,{weekday:"long",month:"long",day:"numeric",year:"numeric"})),kv("Report notes",r.notes)])
  ];
  if(isAdmin||mineR(r))parts.push(el("button",{cls:"btn",text:"Edit entry",onclick:()=>openEdit(r,()=>openTask(r,back,photo))}));
  {
    const sn=sharedNotes.filter(n=>n.reportId===r.id).sort((a,b)=>a.createdAt-b.createdAt);
    parts.push(el("h2",{text:"Notes",style:"font-size:15px;margin:16px 0 2px"}),el("small",{text:"Everyone can see these notes",style:"color:var(--sub);display:block;margin-bottom:6px"}));
    if(!sn.length)parts.push(el("small",{text:"No notes yet.",style:"color:var(--sub);display:block;margin:4px 0 8px"}));
    sn.forEach(n=>parts.push(el("div",{cls:"kv",style:"border-left:4px solid var(--red);border-radius:6px"},[el("div",{},[el("small",{text:n.by+" · "+new Date(n.createdAt).toLocaleString()}),el("div",{text:n.text,style:"white-space:pre-wrap;padding:0;border:0"}),
      (isAdmin||n.uid===myId)?el("button",{cls:"sm",text:"Delete note",style:"display:block;margin-top:8px",onclick:async()=>{await ncoll.doc(n.id).delete();openTask(r,back,photo)}}):""])])));
    parts.push(el("button",{cls:"btn alt",style:"margin-top:8px",text:"+ Add note",onclick:()=>bigEdit("Note (everyone can see)","",v=>spin("Saving…",async()=>{if(!v.trim())return;await ncoll.add({shared:true,reportId:r.id,projectId:r.projectId,date:r.date,text:v.trim(),by:myName,uid:myId,createdAt:Date.now()});openTask(r,back,photo)}))}));
  }
  if(isAdmin){
    const ns=adminNotes.filter(n=>n.reportId===r.id).sort((a,b)=>a.createdAt-b.createdAt);
    parts.push(el("h2",{text:"Admin notes",style:"font-size:15px;color:#007aff;margin:16px 0 2px"}),el("small",{text:"Only admins can view this note",style:"color:#007aff;display:block;margin-bottom:6px"}));
    ns.forEach(n=>parts.push(el("div",{cls:"kv",style:"border-left:4px solid #007aff;border-radius:6px"},[el("div",{},[el("small",{text:n.by+" · "+new Date(n.createdAt).toLocaleString()}),document.createTextNode(n.text),
      (isOwnerR||n.uid===myId)?el("button",{cls:"sm",text:"Delete note",style:"display:block;margin-top:8px",onclick:async()=>{await ncoll.doc(n.id).delete();openTask(r,back,photo)}}):""])])));
    parts.push(el("button",{cls:"btn alt",style:"margin-top:8px",text:"+ Add admin note",onclick:()=>bigEdit("Admin Note (only admins can view)","",v=>spin("Saving…",async()=>{if(!v.trim())return;await ncoll.add({reportId:r.id,projectId:r.projectId,date:r.date,text:v.trim(),by:myName,uid:myId,createdAt:Date.now()});openTask(r,back,photo)}))}));
    
  }
  if(canDel(r)){
    const d=el("button",{cls:"btn alt",text:"Delete task",onclick:async()=>{
      if(d.dataset.a!=="1"){d.dataset.a="1";d.textContent="Tap again to delete";return}
      await removeReport(r);close()}});
    parts.push(d);
  }
  if(photo){
    parts.shift();
    parts.unshift(el("div",{cls:"kv",style:"margin:0 0 14px"},[el("div",{style:"padding:12px 0"},[el("small",{text:"Photo note"}),document.createTextNode(photo.note||"No note")]),
      canDel(photo)?el("button",{cls:"sm",text:photo.note?"Edit note":"Add note",style:"margin-top:8px",onclick:()=>editPhotoNote(photo,back,np=>openTask(r,back,np))}):""]),
      el("button",{cls:"btn alt",style:"margin:0 0 14px",text:"Save to Camera Roll",onclick:()=>saveToRoll(photo)}),photoMapCard(photo,np=>openTask(r,back,np)));
    const im=el("img",{style:"max-width:100%;max-height:100%;object-fit:contain;cursor:pointer"});im.src=photo.url;
    im.onclick=()=>openPhoto(photo,()=>openTask(r,back,photo));
    const bk=el("button",{text:"‹ Back",onclick:()=>back?back():close(),style:"position:absolute;left:12px;top:calc(env(safe-area-inset-top,0px) + 10px);background:rgba(0,0,0,.55);color:#fff;border:0;border-radius:18px;font:inherit;font-size:16px;padding:8px 14px;cursor:pointer"});
    const cap=el("div",{text:photo.filename,style:"position:absolute;left:0;right:0;bottom:0;padding:6px 12px;background:rgba(0,0,0,.5);color:#fff;font-size:12px;text-align:center"});
    $("layer").replaceChildren(el("div",{cls:"ov",style:"padding:0;display:flex;flex-direction:column;overflow:hidden"},[
      el("div",{style:"flex:0 0 50%;background:#000;display:flex;align-items:center;justify-content:center;overflow:hidden;position:relative"},[im,bk,cap]),
      el("div",{style:"flex:1;overflow:auto;padding:12px 16px calc(24px + env(safe-area-inset-bottom,0px))"},parts)]));
    return;
  }
  $("layer").replaceChildren(el("div",{cls:"ov dim",onclick:e=>{if(e.target.classList.contains("ov"))close()}},[el("div",{cls:"sheet"},parts)]));
}
function openPerson(p,back,st){
  const nm=(p.label||p.name||"Team member").trim();
  st=st||{y:null,m:null,view:"entries"};
  const mine=x=>((p.id&&x.uid===p.id)||(x.name||"").toLowerCase()===nm.toLowerCase())&&(!st.pj||x.projectId===st.pj);
  const rs=reports.filter(mine).sort((a,b)=>b.date.localeCompare(a.date)||(b.createdAt||0)-(a.createdAt||0));
  const ph=photos.filter(mine).sort((a,b)=>b.date.localeCompare(a.date)||a.filename.localeCompare(b.filename));
  const pname=id=>(projects.find(x=>x.id===id)||{}).name||"";
  const years=[...new Set(rs.map(r=>+r.date.slice(0,4)))].sort((a,b)=>b-a);
  if(st.y==null)st.y=years[0]||null;
  const again=()=>openPerson(p,back,st);
  const ico=(svg,style)=>{const s=el("span",{style:style||"display:inline-flex"});s.innerHTML=svg;return s};
  const CAM='<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M3 8h4l2-3h6l2 3h4v11H3z"/><circle cx="12" cy="13" r="3.5"/></svg>';
  const FOLD='<svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor"><path d="M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>';
  const inMonth=x=>{const y=+x.date.slice(0,4),m=+x.date.slice(5,7)-1;return y===st.y&&m===st.m};
  const dl=d=>parse(d).toLocaleDateString(undefined,{weekday:"short",month:"short",day:"numeric"});
  const topBtn=st.view==="photos"?el("button",{cls:"l",text:"Back",onclick:()=>{st.view="entries";again()}}):el("button",{cls:"l",text:back?"Back":"Close",onclick:()=>back?back():close()});
  const page=el("div",{cls:"ov"},[el("div",{cls:"top"},[topBtn,el("b",{text:st.view==="photos"?"Photos":st.pj?"Entries":"Profile"}),el("button",{cls:"r",text:" "})])]);
  const label=st.m!=null?MONTHS[st.m]+" "+st.y:"";
  if(st.view==="photos"){
    const list=ph.filter(inMonth);
    page.append(el("h2",{text:nm+" · "+label,style:"font-size:18px;margin:6px 0 12px"}));
    if(!list.length)page.append(el("div",{cls:"empty",text:"No photos this month."}));
    list.forEach(x=>{
      const r=rs.find(q=>q.date===x.date&&q.projectId===x.projectId);
      const im=el("img",{loading:"lazy",alt:x.filename,style:"width:72px;height:72px;object-fit:cover;border-radius:10px;flex:none"});im.src=x.url;
      page.append(el("div",{cls:"task",onclick:()=>r?openTask(r,again,x):openPhoto(x,again)},[im,el("div",{style:"min-width:0"},[
        el("b",{text:x.filename,style:"font-size:14px;overflow:hidden;text-overflow:ellipsis"}),
        el("small",{text:dl(x.date)+(pname(x.projectId)?" · "+pname(x.projectId):"")}),
        r?el("small",{text:((r.types&&r.types.length)?r.types.join(", ")+" — ":"")+(r.task||"").slice(0,90),style:"display:block;margin-top:2px"}):"",x.note?el("small",{text:"Note: "+x.note,style:"display:block;margin-top:2px;font-style:italic"}):""])]));
    });
    $("layer").replaceChildren(page);return;
  }
  page.append(el("div",{style:"display:flex;justify-content:center;margin:12px 0 8px"},[avatar(p,96)]),
    el("div",{style:"text-align:center"},[el("h2",{text:st.pj?pname(st.pj):nm,style:"margin:6px 0 2px"}),
      ...(isAdmin&&p.role&&!st.pj?[el("div",{text:(p.role==="owner"?"Account owner":p.role==="admin"?"Admin":"User")+" · "+(p.active?"Active":"Pending"),style:"color:var(--sub)"}),p.email?el("div",{text:p.email,style:"color:var(--sub);font-size:14px"}):""]:[]),
      el("div",{text:rs.length+(rs.length===1?" entry":" entries")+" · "+ph.length+(ph.length===1?" photo":" photos"),style:"color:var(--sub);margin-top:6px"})]));
  if(!rs.length){page.append(el("div",{cls:"empty",text:"No entries yet."}));$("layer").replaceChildren(page);return}
  const chip=(t,on,fn,sub)=>el("button",{style:"border:0;border-radius:12px;font:inherit;cursor:pointer;padding:10px 6px;background:"+(on?"var(--red)":"var(--card)")+";color:"+(on?"#fff":"var(--fg)"),onclick:fn},[el("div",{text:t,style:"font-weight:600"}),sub!=null?el("div",{text:String(sub),style:"font-size:12px;opacity:.75"}):""]);
  page.append(el("h2",{text:"Year",style:"font-size:15px;color:var(--sub);margin:20px 0 8px"}),
    el("div",{style:"display:flex;gap:8px;flex-wrap:wrap"},years.map(y=>chip(String(y),y===st.y,()=>{st.y=y;st.m=null;again()},rs.filter(r=>+r.date.slice(0,4)===y).length+" entries"))));
  if(st.y!=null){
    const cnt=Array(12).fill(0);rs.forEach(r=>{if(+r.date.slice(0,4)===st.y)cnt[+r.date.slice(5,7)-1]++});
    page.append(el("h2",{text:"Month",style:"font-size:15px;color:var(--sub);margin:18px 0 8px"}),
      el("div",{style:"display:grid;grid-template-columns:repeat(4,1fr);gap:8px"},MONTHS.map((n,i)=>{const b=chip(n.slice(0,3),i===st.m,()=>{st.m=i;again()},cnt[i]||"–");if(!cnt[i])b.style.opacity=".45";return b})));
  }
  if(st.m==null){page.append(el("div",{cls:"empty",text:"Pick a month to see entries."}));$("layer").replaceChildren(page);return}
  const mp=ph.filter(inMonth),me=rs.filter(inMonth);
  page.append(el("h2",{text:label,style:"font-size:18px;margin:22px 0 10px"}));
  page.append(el("button",{cls:"task",onclick:()=>{st.view="photos";again()},style:mp.length?"":"opacity:.5"},[ico(FOLD,"display:inline-flex;color:var(--red)"),el("div",{style:"flex:1"},[el("b",{text:"Photos"}),el("small",{text:mp.length?mp.length+(mp.length===1?" photo this month":" photos this month"):"No photos this month"})]),el("span",{text:"›",style:"color:var(--sub);font-size:22px"})]));
  if(!me.length)page.append(el("div",{cls:"empty",text:"No entries this month."}));
  me.forEach(r=>{
    const rp=ph.filter(x=>x.date===r.date&&x.projectId===r.projectId);
    const kids=[el("div",{style:"display:flex;align-items:flex-start;gap:10px"},[el("div",{cls:"bar",style:"align-self:stretch;background:"+color(r.name)}),
      el("div",{style:"flex:1;min-width:0"},[el("b",{text:(r.types&&r.types.length)?r.types.join(", "):(r.task||"Entry")}),el("small",{text:dl(r.date)+(pname(r.projectId)?" · "+pname(r.projectId):""),style:"display:block"})]),
      rp.length?el("div",{style:"display:flex;align-items:center;gap:4px;color:var(--red);font-weight:600;font-size:14px;flex:none"},[ico(CAM),el("span",{text:String(rp.length)})]):"",(isAdmin||mineR(r))?el("button",{cls:"sm",text:"Edit",onclick:e=>{e.stopPropagation();openEdit(r,again)}}):""])];
    if(rp.length)kids.push(el("div",{style:"display:flex;gap:6px;margin-top:8px;padding-left:14px"},[...rp.slice(0,4).map(x=>{const im=el("img",{loading:"lazy",alt:"",style:"width:44px;height:44px;object-fit:cover;border-radius:8px;cursor:pointer"});im.src=x.url;im.onclick=e=>{e.stopPropagation();openPhoto(x,again)};return im}),rp.length>4?el("span",{text:"+"+(rp.length-4),style:"align-self:center;color:var(--sub);font-size:13px"}):""]));
    page.append(el("div",{cls:"task",style:"display:block",onclick:()=>openTask(r,again)},kids));
  });
  $("layer").replaceChildren(page);
}
function openAI(){
  const log=el("div",{style:"white-space:pre-wrap;line-height:1.45;margin-top:12px"});
  const inp=el("textarea",{placeholder:"e.g. Rename the project Ulysses to Ulysses Phase 2"});
  const hist=[];
  const pname=id=>(projects.find(p=>p.id===id)||{}).name||"?";
  const brief=r=>({id:r.id,project:pname(r.projectId),date:r.date,name:r.name,types:r.types||[],task:r.task||"",notes:r.notes||""});
  const O=(props,req)=>({type:"object",properties:props,required:req||[]});
  const str={type:"string"};
  const TOOLS=[
    {name:"list_projects",description:"List all projects with ids.",inputSchema:O({}),execute:async()=>projects.map(p=>({id:p.id,name:p.name}))},
    {name:"find_entries",description:"Find daily report entries (max 40). All filters optional. Dates are YYYY-MM-DD. name is the person's report name.",inputSchema:O({project_id:str,name:str,from:str,to:str}),
      execute:async i=>reports.filter(r=>(!i.project_id||r.projectId===i.project_id)&&(!i.name||(r.name||"").toLowerCase()===i.name.toLowerCase())&&(!i.from||r.date>=i.from)&&(!i.to||r.date<=i.to)).slice(0,40).map(brief)},
    {name:"update_entry",description:"Change an entry's work types (array), task text or notes.",inputSchema:O({id:str,types:{type:"array",items:str},task:str,notes:str},["id"]),
      execute:async i=>{const r=reports.find(x=>x.id===i.id);if(!r)throw new Error("Entry not found");const c={};if(i.types)c.types=i.types.filter(t=>TYPES.includes(t));if(i.task!=null)c.task=i.task;if(i.notes!=null)c.notes=i.notes;await saveReport(r,c);return "updated"}},
    {name:"delete_entry",description:"Delete one entry (owner is asked to confirm).",inputSchema:O({id:str},["id"]),
      execute:async i=>{const r=reports.find(x=>x.id===i.id);if(!r)throw new Error("Entry not found");if(!await askConfirm("Delete "+r.name+"’s entry on "+r.date+"?"))throw new Error("The owner declined.");await removeReport(r);return "deleted"}},
    {name:"rename_project",description:"Rename a project.",inputSchema:O({id:str,name:str},["id","name"]),
      execute:async i=>{const p=projects.find(x=>x.id===i.id);if(!p)throw new Error("Project not found");await pcoll.doc(p.id).set({name:i.name,createdAt:p.createdAt||Date.now()});return "renamed"}},
    {name:"delete_project",description:"Delete a project and all its entries and photos (owner is asked to confirm).",inputSchema:O({id:str},["id"]),
      execute:async i=>{const p=projects.find(x=>x.id===i.id);if(!p)throw new Error("Project not found");if(!await askConfirm("Delete project “"+p.name+"” and everything in it?"))throw new Error("The owner declined.");await deleteProject(p);return "deleted"}},
    {name:"list_team",description:"List team members (report name and role).",inputSchema:O({}),execute:async()=>members.map(m=>({label:m.label,role:m.role}))},
    {name:"set_role",description:"Change a team member's role to user, admin or owner, matched by report name (owner is asked to confirm).",inputSchema:O({label:str,role:{type:"string",enum:["user","admin","owner"]}},["label","role"]),
      execute:async i=>{const m=members.find(x=>(x.label||"").toLowerCase()===i.label.toLowerCase());if(!m)throw new Error("Team member not found");if(!await askConfirm("Make "+m.label+" an "+i.role+"?"))throw new Error("The owner declined.");await saveM(m,{role:i.role});return "updated"}}
  ];
  const send=async()=>{
    const t=inp.value.trim();if(!t)return;
    if(!sample){log.append(el("div",{text:"AI isn’t available here."}));return}
    inp.value="";log.append(el("div",{text:"You: "+t,style:"margin-top:12px;font-weight:600"}));
    const pre="You help the account owner of a survey crew daily-report app change its data using the tools. Allowed work types: "+TYPES.join(", ")+". Today is "+key(new Date())+". Look up ids with tools, never guess. If asked to change the app’s layout or features, say they should ask Claude in the chat where the app was built. Be brief, plain text.\n\n";
    hist.push({role:"user",content:(hist.length?"":pre)+t});
    const out=el("div",{text:"…",style:"margin-top:6px"});log.append(out);
    try{const x=await sample(hist,{cache:false,tools:TOOLS,onText:({text})=>{out.textContent=text}});out.textContent=x.text;hist.push({role:"assistant",content:x.text})}
    catch(e){out.textContent="Something went wrong. Try again.";hist.pop()}
  };
  $("layer").replaceChildren(el("div",{cls:"ov"},[el("div",{cls:"top"},[el("button",{cls:"l",text:"Close",onclick:close}),el("b",{text:"AI Assistant"}),el("button",{cls:"r",text:" "})]),
    el("small",{text:"Ask for changes to your data: edit or delete entries, rename projects, change roles. Deletions ask you to confirm.",style:"color:var(--sub)"}),log,inp,el("button",{cls:"btn",text:"Send",onclick:send})]));
}
function openName(){
  const inp=el("input",{placeholder:"Your full name",value:store.get("crewName"),autocomplete:"name"});
  const go=()=>{const n=inp.value.trim();if(!n){inp.focus();return}store.set("crewName",n);openForm(n)};
  const sheet=el("div",{cls:"sheet"},[
    el("div",{cls:"top"},[el("button",{cls:"l",text:"Cancel",onclick:close}),el("b",{text:"Add Your Name"}),el("button",{cls:"r",text:"Next",onclick:go})]),
    el("label",{text:"Name"}),inp
  ]);
  $("layer").replaceChildren(el("div",{cls:"ov dim",onclick:e=>{if(e.target.classList.contains("ov"))close()}},[sheet]));
  setTimeout(()=>inp.focus(),50);
}
function openForm(name){
  const date=el("input",{type:"date",value:key(sel)});
  const box=el("div");
  const rows=[];
  function addRow(){
    const r={types:[],t:"",n:""};
    const tb=el("button",{cls:"fld",onclick:()=>typePick(r.types,v=>{r.types=v;upd()})});
    const db1=el("button",{cls:"fld",onclick:()=>bigEdit("Tasks Completed",r.t,v=>{r.t=v;upd()})});
    const nb=el("button",{cls:"fld",onclick:()=>bigEdit("Notes",r.n,v=>{r.n=v;upd()})});
    function upd(){
      const f=(b,v,ph)=>{b.textContent=v||ph;b.classList.toggle("ph",!v)};
      f(tb,r.types.join(", "),"Select work types ▾");f(db1,r.t,"Tap to type tasks completed…");f(nb,r.n,"Tap to add notes…");
    }
    upd();
    box.append(el("div",{cls:"tcard"},[el("label",{text:"Work type"}),tb,el("label",{text:"Tasks completed"}),db1,el("label",{text:"Notes"}),nb]));
    rows.push(r);
  }
  addRow();
  const PK=makePicker(),picked=PK.picked,prev=PK.prev,pick=PK.pick;
  const photoSec=(assets&&photoColl)?el("div",{},[el("label",{text:"Photos"}),el("button",{cls:"btn alt",style:"margin-top:0",text:"📷 Add photos",onclick:()=>pick.click()}),pick,prev]):"";
  const err=el("div",{style:"color:var(--red);margin-top:10px"});
  const save0=async()=>{
    const list=rows.filter(r=>r.t.trim()||r.types.length);
    if(!list.length&&!picked.length){err.textContent="Add a task or a photo.";return}
    const items=list.map(r=>({date:date.value||key(sel),name,uid:myId,projectId:cur.id,task:r.t.trim(),types:r.types,notes:r.n.trim(),createdAt:Date.now()}));
    try{if(items.length)await addReports(items);if(picked.length)await uploadPhotos(picked,name,date.value||key(sel))}catch(e){err.textContent="Couldn’t save. Check your connection and try again.";return}
    sel=parse(date.value||key(sel));view=new Date(sel.getFullYear(),sel.getMonth(),1);
    close();renderCal();renderList();
  };
  const save=()=>spin("Saving…",save0);
  const page=el("div",{cls:"ov"},[
    el("div",{cls:"top"},[el("button",{cls:"l",text:"Cancel",onclick:close}),el("b",{text:"Daily Report"}),el("button",{cls:"r",text:"Save",onclick:save})]),
    el("div",{cls:"kv"},[el("div",{},[el("small",{text:"Name"}),document.createTextNode(name)])]),
    el("label",{text:"Date"}),date,box,
    photoSec,
    el("button",{cls:"btn",text:"Save Daily Report",onclick:save}),err
  ]);
  $("layer").replaceChildren(page);
}
async function addReports(items){
  if(coll){for(const it of items)await coll.add(it)}
  else{items.forEach((it,i)=>reports.push({...it,id:"l"+Date.now()+i}))}
}
async function removeReport(r){
  if(coll){await coll.doc(r.id).delete();if(ncoll)for(const n of [...adminNotes,...sharedNotes].filter(n=>n.reportId===r.id))await ncoll.doc(n.id).delete().catch(()=>{})}
  else{reports=reports.filter(x=>x.id!==r.id);renderCal();renderList()}
}
$("fab").onclick=()=>cur?openForm(myName):openNewProject();$("addbtn").onclick=()=>openForm(myName);
$("team").onclick=openTeam;
$("sugbtn").onclick=openSuggest;
$("reqbtn").onclick=openRequests;
$("prof").onclick=openProfile;
$("linkbtn").onclick=openLink;
$("dots").onclick=()=>{editMode=true;renderHome()};
$("aibtn").onclick=openAI;
$("sum").onclick=openSummary;
$("back").onclick=goHome;
$("folder").onclick=()=>{fView=null;openFolder()};$("pmap").onclick=()=>openProjectMap();$("nmbtn").onclick=()=>openNMNew(key(sel));
$("mpick").onclick=()=>openPicker(view,d=>{view=d;renderCal();renderList()},$("mpick"));
$("search").oninput=renderHome;
$("prev").onclick=()=>{view=new Date(view.getFullYear(),view.getMonth()-1,1);renderCal();renderList()};
$("next").onclick=()=>{view=new Date(view.getFullYear(),view.getMonth()+1,1);renderCal();renderList()};
$("today").onclick=()=>{sel=new Date();view=new Date(sel.getFullYear(),sel.getMonth(),1);renderCal();renderList()};
const curTheme=()=>document.documentElement.getAttribute("data-theme")||(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light");
const setTheme=t=>{document.documentElement.setAttribute("data-theme",t);try{localStorage.setItem("theme",t)}catch(e){}
  const m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute("content",t==="dark"?"#000000":"#2b0b57")};
function closeThemeBox(){const b=document.getElementById("themebox");if(b)b.remove();document.removeEventListener("pointerdown",themeOutside,true)}
function themeOutside(e){const b=document.getElementById("themebox");if(b&&!b.contains(e.target)&&e.target!==$("themebtn"))closeThemeBox()}
$("themebtn").onclick=()=>{
  if(document.getElementById("themebox")){closeThemeBox();return}
  const r=$("themebtn").getBoundingClientRect(),box=el("div",{id:"themebox",role:"dialog","aria-label":"Appearance",style:"position:fixed;z-index:60;top:"+(r.bottom+8)+"px;right:"+Math.max(8,innerWidth-r.right)+"px;background:var(--bg);color:var(--fg);border:1px solid var(--line);border-radius:14px;box-shadow:0 8px 28px rgba(0,0,0,.25);padding:8px;min-width:170px"});
  const draw=()=>{box.replaceChildren(el("div",{text:"Appearance",style:"font-size:12px;color:var(--sub);padding:4px 10px 6px"}),
    ...[["light","☀️  Light"],["dark","🌙  Dark"]].map(([k,t])=>el("button",{text:t+(curTheme()===k?"   ✓":""),style:"display:block;width:100%;text-align:left;font:inherit;border:0;border-radius:10px;padding:11px 10px;cursor:pointer;color:var(--fg);background:"+(curTheme()===k?"var(--card)":"transparent")+(curTheme()===k?";font-weight:600":""),onclick:()=>{setTheme(k);draw()}})))};
  draw();document.body.append(box);setTimeout(()=>document.addEventListener("pointerdown",themeOutside,true),0);
};
renderHome();

(async()=>{
  let db=null;
  try{db=await claude.use("db")}catch(e){}
  dbRef=db;
  try{U=await claude.use("user")}catch(e){}
  if(!db||!U){$("gate").textContent="Please sign in to Claude to use this app.";return}
  claude.use("sample").then(x=>{sample=x}).catch(()=>{});
  try{const me=await U.me();myId=me.id;myName0=(me.name||"").split(" ")[0];owner=await U.isOwner()}catch(e){}
  if(!myId&&!owner){$("gate").textContent="Please sign in to Claude to use this app.";return}
  mcoll=db.collection("members");icoll=db.collection("invites");
  try{const h=(location.hash+"&"+location.search).match(/invite=([A-Za-z0-9]+)/);pendingCode=h?h[1]:store.get("inviteCode");if(h)store.set("inviteCode",h[1])}catch(e){}
  icoll.onSnapshot(sn=>{invites=sn.docs.map(d=>({...d.data(),id:d.id}));invitesLoaded=true;resolveAccess()},()=>{invitesLoaded=true});
  scoll=db.collection("suggestions");
  scoll.onSnapshot(sn=>{suggestions=sn.docs.map(d=>({...d.data(),id:d.id}));updReq();if(window.__drawReq)window.__drawReq()},()=>{});
  mcoll.onSnapshot(sn=>{members=sn.docs.map(d=>({...d.data(),id:d.id}));membersLoaded=true;resolveAccess()},()=>{$("gate").textContent="Couldn’t load access list. Try reopening the page."});
  try{assets=await claude.use("assets")}catch(e){}
  try{downloads=await claude.use("downloads")}catch(e){}
  nmColl=db.collection("nearMisses");nmColl.onSnapshot(sn=>{nms=sn.docs.map(d=>({...d.data(),id:d.id}));if(cur){renderCal();renderList()}},()=>{});
  photoColl=db.collection("photos");
  photoColl.onSnapshot(s=>{photos=s.docs.map(d=>({...d.data(),id:d.id}));if(cur)renderList()},()=>{});
  coll=db.collection("reports");pcoll=db.collection("projects");
  pcoll.onSnapshot(s=>{projects=s.docs.map(d=>({...d.data(),id:d.id}));if(cur){const c=projects.find(p=>p.id===cur.id);if(c)cur=c}if(!cur)renderHome()},()=>{});
  coll.onSnapshot(s=>{
    reports=s.docs.map(d=>({...d.data(),id:d.id}));
    if(cur){renderCal();renderList()}else renderHome();
  },()=>{$("note").replaceChildren(el("div",{cls:"note",text:"Couldn’t load reports. Try reopening the page."}))});
})();

// Demo mode: a fake, in-memory company (about 400 people, tens of thousands of entries).
// Nothing here touches the real database. Loaded only when someone taps "Run Demo".
export function buildDemo(){
  let seed=20261212;const rnd=()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const GEO=[[40.44,-79.99],[39.95,-75.16],[41.88,-87.63],[33.45,-112.07],[39.74,-104.99],[47.61,-122.33],[30.27,-97.74],[35.78,-78.64],[44.98,-93.27],[36.16,-86.78],[38.63,-90.2],[45.52,-122.68],[32.78,-96.8],[39.1,-94.58],[43.05,-87.91],[35.23,-80.84],[28.54,-81.38],[40.76,-111.89],[36.17,-115.14],[42.36,-71.06]];function gl(pi){if(rnd()<.12)return{};const c=GEO[pi%GEO.length];return{lat:c[0]+(rnd()-.5)*.06,lng:c[1]+(rnd()-.5)*.08,locSrc:rnd()<.7?"photo":"device"}}
  const pick=a=>a[Math.floor(rnd()*a.length)];
  const shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
  const FIRST=["Jordan","Marcus","Priya","Dale","Tomas","Alicia","Wes","Dana","Hector","Nina","Cole","Rhonda","Mateo","Greta","Omar","Lena","Brett","Keisha","Sam","Ivy","Raul","Tessa","Boone","Mei","Cisco","Hank","Nora","Dev","Luca","Jada"];
  const LAST=["Reyes","Whitfield","Patel","Nguyen","Brooks","Okafor","Lindqvist","Moreno","Hale","Castillo"];
  const dbs={reports:new Map(),projects:new Map(),photos:new Map(),members:new Map(),adminNotes:new Map(),invites:new Map(),suggestions:new Map(),nearMisses:new Map()};
  const subs={};
  const snap=n=>({docs:[...dbs[n]].map(([id,d])=>({id,data:()=>({...d})}))});
  const fire=n=>(subs[n]||[]).forEach(f=>{try{f(snap(n))}catch(e){}});
  let uid=0;
  const collection=n=>({
    onSnapshot(next){(subs[n]=subs[n]||new Set()).add(next);setTimeout(()=>next(snap(n)),0);return()=>subs[n].delete(next)},
    async add(d){const id=n[0]+(++uid)+rnd().toString(36).slice(2,6);dbs[n].set(id,{...d});fire(n);return{id}},
    doc(id){return{async set(d){dbs[n].set(id,{...d});fire(n)},async delete(){dbs[n].delete(id);fire(n)},async get(){return{exists:dbs[n].has(id),id,data:()=>({...dbs[n].get(id)})}}}}
  });
  const kd=d=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
  const face=()=>{const h=Math.floor(rnd()*360),sk=["#f1c9a5","#d9a679","#a8744f","#7a4e32","#e8b998"][Math.floor(rnd()*5)];
    return "data:image/svg+xml;utf8,"+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="hsl('+h+',55%,72%)"/><path d="M15 100Q15 68 50 68T85 100Z" fill="hsl('+((h+180)%360)+',45%,40%)"/><circle cx="50" cy="44" r="19" fill="'+sk+'"/><path d="M31 42Q32 22 50 22T69 42Q60 32 50 32T31 42Z" fill="hsl('+Math.floor(rnd()*40)+',40%,'+(15+rnd()*25)+'%)"/></svg>')};
  const NF=["James","Maria","Robert","Linda","Michael","Patricia","William","Elena","David","Sofia","Richard","Aisha","Joseph","Karen","Thomas","Yuki","Charles","Nadia","Daniel","Olivia","Matthew","Fatima","Anthony","Grace","Mark","Chloe","Steven","Amara","Paul","Hannah","Andrew","Zoe","Joshua","Carmen","Kenneth","Isla","Kevin","Rosa","Brian","Tamika","George","Esme","Edward","Lucia","Ronald","Freya","Timothy","Imani","Jason","Selena","Jeffrey","Ingrid","Ryan","Paloma","Jacob","Noor","Gary","Wren","Nicholas","Delia"];
  const NL=["Reyes","Whitfield","Patel","Nguyen","Brooks","Okafor","Lindqvist","Moreno","Hale","Castillo","Barnes","Choi","Dubois","Eriksen","Fontaine","Garrett","Holloway","Ibarra","Jensen","Kowalski","Lawson","Mbeki","Novak","Ortega","Pruitt","Quinn","Rossi","Sato","Thornton","Underwood","Vance","Walsh","Xiong","Yoder","Zimmer","Archer","Bishop","Cardenas","Delgado","Everett","Foster","Gallagher","Hoang","Iverson","Jimenez","Kessler","Larkin","Mercer","Nash","Osei"];
  const combos=shuffle(NF.flatMap(f=>NL.map(l=>[f,l])));let ci=0;
  const mk=(role,ap)=>{const [f,l]=combos[ci++],id="m"+ci,full=f+" "+l;
    dbs.members.set(id,{role,label:full,email:(f+"."+l+"@example.com").toLowerCase(),addedAt:Date.now()-Math.floor(rnd()*90)*864e5,active:rnd()<ap,photoUrl:rnd()<.5?face():""});
    return{id,f,l,full}};
  const owners=Array.from({length:10},()=>mk("owner",1)),admins=Array.from({length:100},()=>mk("admin",.95)),users=Array.from({length:320},()=>mk("user",.92));
  for(let i=0;i<8;i++){const [f,l]=combos[ci++];dbs.invites.set("demo"+i+"code"+i+"xyz",{name:f+" "+l,email:(f+"."+l+"@example.com").toLowerCase(),role:i<2?"admin":"user",replaces:"",createdAt:Date.now()-864e5*i,by:"Demo"})}
  const PN=["Maple Ridge Subdivision","Highway 41 Widening","Riverbend Apartments","Cedar Creek Bridge","Oak Hollow Phase 2","Lakeshore Trail","Pinecrest Elementary","Downtown Streetscape","Harbor View Condos","Sunset Industrial Park","County Road 12 Realignment","Willow Park Townhomes","Granite Quarry Expansion","Eastgate Shopping Center","Fairview Water Main","Summit Ridge Estates","Mill Creek Culvert","Airport Taxiway B","Heritage Farms","Northside Fire Station"];
  PN.forEach((n,i)=>dbs.projects.set("pr"+(i+1),{name:n,createdAt:Date.now()-(120-i*3)*864e5}));
  const TASKS={"Control":["Set and verified control points along the baseline.","Ran static GPS sessions on new monuments.","Closed a level loop through the benchmarks."],"Boundary":["Located found monuments along the east line.","Recovered section corners and tied property pins.","Set property corners after record research."],"Prelim":["Topo of existing conditions for design.","Collected prelim shots on the roadway and drainage."],"Staking":["Staked curb and gutter with offsets every 25 ft.","Staked storm structures and inlets.","Set grade stakes for the building pad."],"Grading":["Checked rough grade on the pad against design.","Verified subgrade with cut sheets."],"As-Built":["As-built shots on the installed storm line.","Collected as-built of curb, sidewalk and manholes."],"UAV (Drone)":["Flew the site and processed the orthophoto.","Drone flight for stockpile volumes."],"Truck Maintenance":["Oil change and tire rotation on Truck 3.","Cleaned and restocked the survey truck."]};
  const NOTES=["Weather delay in the morning.","Short on stakes, ordered more.","Gate was locked until 8 AM.","Need to re-shoot control tomorrow.","Safety: watch for traffic on the shoulder.","Equipment battery died mid-day, swapped.","","","","",""];
  const order=["Control","Boundary","Prelim","Staking","Grading","As-Built","UAV (Drone)","Truck Maintenance"];
  const scene=()=>{const h=Math.floor(rnd()*360),h2=(h+40)%360;
    const prop=rnd()<.5?'<g stroke="#222" stroke-width="5" fill="none"><path d="M200 150L170 250M200 150L230 250M200 150L200 252"/></g><rect x="188" y="130" width="24" height="22" rx="4" fill="#ff9500"/>':'<path d="M150 250L175 190L200 250Z" fill="#ff7a00"/><rect x="140" y="250" width="70" height="8" fill="#333"/><path d="M260 250V205" stroke="#c0392b" stroke-width="6"/>';
    return "data:image/svg+xml;utf8,"+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="hsl('+h+',70%,70%)"/><stop offset="1" stop-color="hsl('+h2+',60%,88%)"/></linearGradient></defs><rect width="400" height="300" fill="url(#g)"/><path d="M0 190Q100 '+(150+rnd()*40)+' 200 190T400 180V300H0Z" fill="hsl('+(90+rnd()*40)+',35%,'+(35+rnd()*15)+'%)"/><rect y="215" width="400" height="85" fill="hsl(30,25%,'+(40+rnd()*15)+'%)"/>'+prop+'</svg>')};
  const SCENES=Array.from({length:80},scene);
  const end=new Date();end.setHours(0,0,0,0);const start=new Date(end);start.setDate(start.getDate()-72);const days=[];
  for(let d=new Date(start);d<=end;d.setDate(d.getDate()+1)){days.push(new Date(d))}
  let rid=0,pid=0;const cnt={},byProj={};
  PN.forEach((_,pi)=>{
    const pk="pr"+(pi+1);byProj[pk]=[];
    const crew=shuffle(users).slice(0,40+Math.floor(rnd()*21)),favs={};crew.forEach(p=>favs[p.id]=shuffle(order).slice(0,3));
    days.forEach(d=>{
      const key=kd(d);
      shuffle(crew).slice(0,25+Math.floor(rnd()*11)).forEach(p=>{
        const fav=favs[p.id],ts=shuffle(rnd()<.7?fav:order).slice(0,1+(rnd()<.3?1:0)+(rnd()<.1?1:0)),sorted=order.filter(t=>ts.includes(t));
        const task=sorted.map(t=>pick(TASKS[t])).join(" "),created=new Date(d.getFullYear(),d.getMonth(),d.getDate(),16,Math.floor(rnd()*120)).getTime();
        const id="r"+(++rid);byProj[pk].push(id);
        dbs.reports.set(id,{date:key,name:p.full,uid:p.id,projectId:pk,task,types:sorted,notes:pick(NOTES),createdAt:created});
        if(rnd()<.12){const n=1+Math.floor(rnd()*3);for(let k=0;k<n;k++){const ck=p.full+key,num=cnt[ck]=(cnt[ck]||0);cnt[ck]++;
          dbs.photos.set("p"+(++pid),{projectId:pk,date:key,name:p.full,uid:p.id,assetId:"a"+pid,note:rnd()<.3?pick(["Monument found, in good shape.","Gate access for tomorrow.","Setup location for the base.","Damaged stake replaced.","Before grading.","After grading."]):"",url:pick(SCENES),...gl(pi),filename:p.f+"_"+p.l+"-"+key.slice(2).replace(/-/g,"")+"-"+String(num).padStart(3,"0")+".jpg",createdAt:created+k*60000})}}
      });
    });
    admins.slice(pi*5,pi*5+5).forEach((a,ai)=>{for(let k=0;k<5;k++){const rk=pick(byProj[pk]),r=dbs.reports.get(rk);
      dbs.adminNotes.set("n"+pi+"_"+ai+"_"+k,{reportId:rk,projectId:pk,date:r.date,text:pick(["Follow up with the crew on this one.","Client asked for the as-builts by Friday.","Check the closure on this before it goes out.","Good documentation, keep it up.","Safety reminder sent to the crew."]),by:a.full,uid:a.id,createdAt:Date.now()-(ai*5+k)*36e5})}});
  });
  {const ppl=[...dbs.members.values()],T=["Rebar stake nearly struck by skid steer","Truck backed toward crew at base station","Slip on wet rock at creek crossing","Dropped prism pole near traffic lane","Close call with excavator swing","Rod person nearly stepped into open trench","Unmarked overhead line near mast"],N=["Added barricades at that spot today.","Talked to the operator, reviewed signals.","Will cover this in the Monday safety meeting.","Same area flagged last week too.","Needs a spotter when working here."];
    for(let pi2=0;pi2<PN.length;pi2++){const pk2="pr"+(pi2+1);for(let j=0;j<3;j++){const dt=new Date(start.getFullYear(),start.getMonth(),start.getDate()+Math.floor(rnd()*73)),ds=dt.getFullYear()+"-"+String(dt.getMonth()+1).padStart(2,"0")+"-"+String(dt.getDate()).padStart(2,"0"),who=pick(ppl),id="nm"+pi2+"_"+j;
      dbs.nearMisses.set(id,{type:"event",projectId:pk2,date:ds,title:pick(T),desc:"Happened during morning setup. No one was hurt, but it could have been serious.",by:who.label,uid:who.id,createdAt:dt.getTime()+36e6});
      const nn=1+Math.floor(rnd()*3);for(let q=0;q<nn;q++){const w=pick(ppl);dbs.nearMisses.set(id+"n"+q,{type:"note",nmId:id,projectId:pk2,date:ds,text:pick(N),by:w.label,uid:w.id,createdAt:dt.getTime()+40e6+q*6e5})}
      if(rnd()<.7)dbs.nearMisses.set(id+"p0",{type:"photo",nmId:id,projectId:pk2,date:ds,assetId:"x",url:pick(SCENES),by:who.label,uid:who.id,createdAt:dt.getTime()+37e6})}}}
  {const owner=[...dbs.members.values()].find(m=>m.role==="owner"),others=[...dbs.members.values()].filter(m=>m.role!=="owner");
   const TX=["Add a way to attach a PDF of the field notes to an entry.","Can we have a weekly summary emailed to supervisors?","The photo upload is slow on bad cell signal, can it retry?","Add a field for instrument serial numbers.","Would like a darker mode for early mornings.","Let me tag entries with the vehicle number.","Add a weather box to each daily report.","Allow voice typing in the notes box.","Show a map of where each photo was taken.","Add a checklist for end-of-day equipment.","Make the Team list searchable.","Let admins export a month to a spreadsheet."];
   TX.forEach((t,i)=>{const a=pick(others),st=i<4?"new":i<7?"saved":i<10?"done":"dismissed",ts=Date.now()-(i+1)*864e5*2;
     const s={text:t,by:a.label,uid:"",role:a.role==="admin"?"Admin":"User",createdAt:ts,status:st};
     if(st==="saved"){s.savedBy=owner.label;s.savedAt=ts+36e5}
     if(st==="done"){s.completedBy=owner.label;s.completedAt=ts+864e5;s.completedNote="Added in the latest update."}
     if(st==="dismissed"){s.dismissedBy=owner.label;s.dismissedAt=ts+864e5;s.prevStatus="new"}
     dbs.suggestions.set("s"+i,s)})}
  let view="owner";try{view=sessionStorage.getItem("demoView")||"owner"}catch(e){}
  const meId=view==="owner"?owners[0].id:view==="admin"?admins[0].id:dbs.reports.get("r1").uid;
  const DB={collection};
  const USER={async me(){return{id:meId,name:dbs.members.get(meId).label}},async isOwner(){return false},async profiles(){return{}},async search(){return[]}};
  const ASSETS={async upload(b){return{id:"a"+Math.random().toString(36).slice(2),url:URL.createObjectURL(b),sizeBytes:b.size}}};
  const DL={async save({filename,data}){const a=document.createElement("a");a.href=URL.createObjectURL(data instanceof Blob?data:new Blob([data]));a.download=filename;a.click()}};
  const SAMPLE=async(p)=>({text:typeof p==="string"?"(Demo summary, not real AI.)\n\nOver this period the crews stayed busy with staking, control and as-built work across several sites. Most days had two or three people reporting. A few weather delays and one dead equipment battery were noted, and safety reminders were sent about working near traffic. Drone flights supported stockpile volumes and site orthophotos, and trucks were serviced on schedule.":"The AI assistant is turned off in the demo."});
  const bar=document.createElement("div");
  bar.style.cssText="position:fixed;left:8px;bottom:calc(8px + env(safe-area-inset-bottom,0px));z-index:15;background:rgba(40,40,45,.92);color:#fff;font:12px -apple-system,sans-serif;padding:6px 10px;border-radius:14px;display:flex;gap:8px;align-items:center";
  bar.innerHTML='DEMO · view as <select style="font:inherit;border-radius:8px;padding:2px 4px"><option value="owner">Account owner</option><option value="admin">Admin</option><option value="user">User</option></select><button style="font:inherit;border:0;border-radius:8px;padding:3px 8px;background:#fff;color:#2b0b57;cursor:pointer">Exit demo</button>';
  const sel=bar.querySelector("select");sel.value=view;sel.onchange=()=>{try{sessionStorage.setItem("demoView",sel.value)}catch(e){}location.reload()};
  bar.querySelector("button").onclick=()=>{try{sessionStorage.removeItem("demoMode");sessionStorage.removeItem("demoView")}catch(e){}location.reload()};
  document.body.append(bar);
  return{use:async n=>({db:DB,user:USER,assets:ASSETS,downloads:DL,sample:SAMPLE})[n]||null};
}

/* ==========================================================
   12c. SOLID WORLD · DISTANCE SYSTEM · INVENTORY · FOOTSTEPS
   ========================================================== */

/* ---------- A. every object is solid; only some are usable ---------- */
const SOLID_CELL=8;
const solidGrid=new Map();
let solidCount=0;

function addSolid(x,z,r,kind,pickable){
  const k=((x/SOLID_CELL)|0)+','+((z/SOLID_CELL)|0);
  let a=solidGrid.get(k);
  if(!a){a=[];solidGrid.set(k,a);}
  a.push({x:x,z:z,r:r,kind:kind||'rock',pickable:pickable||null,box:false});
  solidCount++;
}
function addSolidBox(x,z,hw,hd,kind,pickable){
  const k=((x/SOLID_CELL)|0)+','+((z/SOLID_CELL)|0);
  let a=solidGrid.get(k);
  if(!a){a=[];solidGrid.set(k,a);}
  a.push({x:x,z:z,hw:hw,hd:hd,kind:kind||'wall',pickable:pickable||null,box:true,r:Math.max(hw,hd)});
  solidCount++;
}
function gapTo(s,x,z){
  if(s.box){
    const dx=Math.max(Math.abs(x-s.x)-s.hw,0);
    const dz=Math.max(Math.abs(z-s.z)-s.hd,0);
    return Math.hypot(dx,dz);
  }
  return Math.hypot(x-s.x,z-s.z)-s.r;
}
function nearestSolid(x,z,maxGap){
  const cx=(x/SOLID_CELL)|0, cz=(z/SOLID_CELL)|0;
  let best=null,bd=(maxGap===undefined?1e9:maxGap);
  for(let j=-1;j<=1;j++){
    for(let i=-1;i<=1;i++){
      const a=solidGrid.get((cx+i)+','+(cz+j));
      if(!a)continue;
      for(let q=0;q<a.length;q++){
        const g=gapTo(a[q],x,z);
        if(g<bd){bd=g;best=a[q];}
      }
    }
  }
  return best?{s:best,d:bd}:null;
}
function pushOut(x,z,pr){
  for(let it=0;it<3;it++){
    const hit=nearestSolid(x,z,pr+1.5);
    if(!hit||hit.d>=pr)break;
    const s=hit.s;
    if(s.box){
      const px=clamp(x,s.x-s.hw,s.x+s.hw), pz=clamp(z,s.z-s.hd,s.z+s.hd);
      let dx=x-px, dz=z-pz, d=Math.hypot(dx,dz);
      if(d<0.0001){dx=1;dz=0;d=1;}
      const push=pr-d+0.001;
      x+=dx/d*push; z+=dz/d*push;
    }else{
      let dx=x-s.x, dz=z-s.z, d=Math.hypot(dx,dz);
      if(d<0.0001){dx=1;dz=0;d=1;}
      const push=s.r+pr-d+0.001;
      x+=dx/d*push; z+=dz/d*push;
    }
  }
  return {x:x,z:z};
}

/* --- fill the solid world --- */
for(const t of trees){
  if(t.type===2) addSolid(t.x,t.y,0.40,'bush');
  else addSolid(t.x,t.y,0.30+t.r*0.016,'tree');
}
for(const p of props){
  if(p.kind==='hut') addSolid(p.x,p.y,p.s*3.0*0.88,'hut');
  else if(p.kind==='well') addSolid(p.x,p.y,1.35,'well');
}
for(const s of stones) addSolid(s.x,s.y,1.25,'standing-stone','IT_MONOLITH_G');
for(const l of lanterns) addSolid(l.x,l.y,0.32,'lantern','IT_LAMP_E');
/* sanctum: hall, side houses, ring wall */
addSolidBox(SX,SY-4,32,23,'hall','IT_RELIC_F');
addSolidBox(SX-52,SY+4,7.2,5.6,'sidehouse');
addSolidBox(SX+52,SY+4,7.2,5.6,'sidehouse');
for(let i=0;i<72;i++){
  const a=i/72*TAU;
  const deg=a%(Math.PI/2);
  if(deg<0.22||deg>Math.PI/2-0.22) continue;
  addSolid(SX+Math.cos(a)*136,SY+Math.sin(a)*136,1.5,'wall');
}

/* --- supply crates: solid AND pickable --- */
const crates=[];
(function(){
  const spots=[
    [837,1408],[826,1419],[849,1396],[742,597],[760,610],
    [262,218],[818,205],[518,762],[152,698],[1650,1010],[1600,1030],[1700,1035]
  ];
  for(let i=0;i<spots.length;i++){
    const x=spots[i][0], z=spots[i][1];
    if(maskAt(roadMask,x/U,z/U)) continue;
    crates.push({x:x,z:z,rot:hash2(i,3,301)*TAU});
    addSolid(x,z,0.62,'crate','IT_PLANK_C');
  }
  const geo=new T.BoxGeometry(1.1,1.0,1.1);
  const mat=new T.MeshStandardMaterial({color:0xb08a54,roughness:0.85,map:texWood});
  const mesh=new T.InstancedMesh(geo,mat,crates.length);
  mesh.castShadow=true;mesh.receiveShadow=true;
  for(let i=0;i<crates.length;i++){
    dummy.position.set(crates[i].x,groundH(crates[i].x,crates[i].z)+0.5,crates[i].z);
    dummy.rotation.set(0,crates[i].rot,0);
    dummy.scale.set(1,1,1);
    dummy.updateMatrix();
    mesh.setMatrixAt(i,dummy.matrix);
  }
  mesh.instanceMatrix.needsUpdate=true;
  scene.add(mesh);
})();

/* ---------- B. distance measurement system ---------- */
const DIST={
  cell:120,
  draw:700,
  buckets:new Map(),
  stats:{chunks:0,visible:0,culled:0,nearest:0,tier:[0,0,0,0]},
  last:0
};
(function(){
  function add(x,z){
    const cx=Math.floor(x/DIST.cell), cz=Math.floor(z/DIST.cell);
    const k=cx+','+cz;
    let b=DIST.buckets.get(k);
    if(!b){
      b={cx:cx,cz:cz,x:(cx+0.5)*DIST.cell,z:(cz+0.5)*DIST.cell,n:0,dist:0,tier:3};
      DIST.buckets.set(k,b);
    }
    b.n++;
  }
  for(const t of trees) add(t.x,t.y);
  for(const p of props) add(p.x,p.y);
  for(const c of crates) add(c.x,c.z);
  DIST.stats.chunks=DIST.buckets.size;
})();
function distUpdate(px,pz){
  let vis=0,cul=0;
  const t=[0,0,0,0];
  DIST.buckets.forEach(function(b){
    const d=Math.hypot(b.x-px,b.z-pz);
    b.dist=d;
    b.tier=d<160?0:(d<340?1:(d<DIST.draw?2:3));
    t[b.tier]++;
    if(d<DIST.draw)vis++;else cul++;
  });
  DIST.stats.visible=vis;
  DIST.stats.culled=cul;
  DIST.stats.tier=t;
  const ns=nearestSolid(px,pz,999);
  DIST.stats.nearest=ns?Math.max(0,ns.d):0;
}

/* measuring marker */
let measure=null;
const measureLine=new T.Line(
  new T.BufferGeometry().setFromPoints([new T.Vector3(),new T.Vector3()]),
  new T.LineBasicMaterial({color:0xffd98a,transparent:true,opacity:0.9})
);
measureLine.visible=false;
measureLine.frustumCulled=false;
scene.add(measureLine);
const measureRing=new T.Mesh(
  new T.TorusGeometry(0.55,0.06,6,24),
  new T.MeshBasicMaterial({color:0xffd98a,transparent:true,opacity:0.9})
);
measureRing.rotation.x=Math.PI/2;
measureRing.visible=false;
scene.add(measureRing);

function toggleMeasure(){
  if(measure){
    measure=null;
    measureLine.visible=false;
    measureRing.visible=false;
    chip('MEASURE OFF');
    return;
  }
  measure={x:player.x,z:player.z};
  measureRing.position.set(measure.x,groundH(measure.x,measure.z)+0.08,measure.z);
  measureRing.visible=true;
  measureLine.visible=true;
  chip('MEASURE START');
}
function updateMeasure(){
  if(!measure)return;
  const p=measureLine.geometry.attributes.position;
  p.setXYZ(0,measure.x,groundH(measure.x,measure.z)+0.15,measure.z);
  p.setXYZ(1,player.x,player.y+1.2,player.z);
  p.needsUpdate=true;
  const d=Math.hypot(player.x-measure.x,player.z-measure.z);
  chip('MEASURE  '+d.toFixed(1)+' m');
}

/* ---------- C. inventory: 40 slots, sized items ---------- */
function iconData(kind){
  const S=96,c=mkCanvas(S,S),g=c.getContext('2d');
  g.clearRect(0,0,S,S);
  function stone(cx,cy,r,col){
    g.fillStyle=col;
    g.beginPath();
    for(let i=0;i<8;i++){
      const a=i/8*TAU, rr=r*(0.82+((i*37)%13)/40);
      const x=cx+Math.cos(a)*rr, y=cy+Math.sin(a)*rr*0.86;
      if(i) g.lineTo(x,y); else g.moveTo(x,y);
    }
    g.closePath();g.fill();
  }
  if(kind==='stone'){
    stone(48,58,30,'#9a958a'); stone(38,50,18,'#b6b1a4');
    g.fillStyle='rgba(60,58,50,.35)';g.beginPath();g.ellipse(48,80,26,7,0,0,TAU);g.fill();
  }else if(kind==='log'){
    g.fillStyle='#6d4f2e';g.fillRect(18,30,60,36);
    g.fillStyle='#8a6338';g.fillRect(18,30,60,10);
    g.fillStyle='#c9a878';g.beginPath();g.ellipse(78,48,10,18,0,0,TAU);g.fill();
    g.strokeStyle='#a9865c';g.lineWidth=2;
    g.beginPath();g.ellipse(78,48,5,9,0,0,TAU);g.stroke();
    g.strokeStyle='rgba(70,48,26,.5)';g.lineWidth=2;
    for(let i=0;i<3;i++){g.beginPath();g.moveTo(24,38+i*9);g.lineTo(68,38+i*9);g.stroke();}
  }else if(kind==='plank'){
    for(let i=0;i<3;i++){
      g.fillStyle=i%2?'#b58a52':'#a67c46';
      g.fillRect(12,26+i*17,72,14);
      g.strokeStyle='rgba(70,48,26,.6)';g.lineWidth=2;
      g.strokeRect(12,26+i*17,72,14);
    }
  }else if(kind==='leaf'){
    g.fillStyle='#4f7c35';
    g.beginPath();g.moveTo(48,16);g.quadraticCurveTo(84,48,48,84);g.quadraticCurveTo(12,48,48,16);g.fill();
    g.strokeStyle='#2f5522';g.lineWidth=3;
    g.beginPath();g.moveTo(48,18);g.lineTo(48,82);g.stroke();
    g.lineWidth=2;
    for(let i=0;i<4;i++){
      g.beginPath();g.moveTo(48,30+i*13);g.lineTo(66-i*4,38+i*13);g.stroke();
      g.beginPath();g.moveTo(48,30+i*13);g.lineTo(30+i*4,38+i*13);g.stroke();
    }
  }else if(kind==='lamp'){
    g.fillStyle='#4a4438';g.fillRect(44,14,8,12);
    g.fillStyle='#d9c07a';
    g.beginPath();g.moveTo(34,28);g.lineTo(62,28);g.lineTo(58,72);g.lineTo(38,72);g.closePath();g.fill();
    g.strokeStyle='#6f6552';g.lineWidth=3;g.stroke();
    g.fillStyle='#fff0bd';g.beginPath();g.arc(48,50,9,0,TAU);g.fill();
  }else if(kind==='relic'){
    g.fillStyle='#c9a44e';
    g.beginPath();g.moveTo(48,12);g.lineTo(70,40);g.lineTo(62,84);g.lineTo(34,84);g.lineTo(26,40);g.closePath();g.fill();
    g.strokeStyle='#8a6c2c';g.lineWidth=3;g.stroke();
    g.fillStyle='#f0dca0';g.beginPath();g.arc(48,46,11,0,TAU);g.fill();
    g.strokeStyle='#8a6c2c';g.lineWidth=3;g.beginPath();g.arc(48,46,11,0,TAU);g.stroke();
  }else{
    g.fillStyle='#6f6a5c';
    g.beginPath();g.moveTo(36,10);g.lineTo(62,16);g.lineTo(66,84);g.lineTo(32,84);g.closePath();g.fill();
    g.strokeStyle='#3d3a30';g.lineWidth=3;g.stroke();
    g.strokeStyle='rgba(200,196,180,.45)';g.lineWidth=2;
    g.beginPath();g.moveTo(44,22);g.lineTo(50,74);g.stroke();
  }
  return c.toDataURL();
}

/* ids are internal codes — never printed in the interface */
const ITEM_DEFS={
  'IT_STONE_01':{name:'Grey Stone',   size:1,icon:iconData('stone')},
  'IT_LOG_02':  {name:'Timber Log',   size:2,icon:iconData('log')},
  'IT_PLANK_03':{name:'Plank Bundle', size:2,icon:iconData('plank')},
  'IT_LEAF_04': {name:'Leaf Sprig',   size:1,icon:iconData('leaf')},
  'IT_LAMP_05': {name:'Old Lantern',  size:1,icon:iconData('lamp')},
  'IT_RELIC_06':{name:'Sanctum Relic',size:3,icon:iconData('relic')},
  'IT_MONO_07': {name:'Monolith Shard',size:4,icon:iconData('mono')}
};
const INV_COLS=8, INV_ROWS=5, INV_SIZE=INV_COLS*INV_ROWS;
const inv={slots:new Array(INV_SIZE).fill(null),items:[]};
function invUsed(){
  let n=0;
  for(let i=0;i<INV_SIZE;i++) if(inv.slots[i]) n++;
  return n;
}
function invFind(size){
  for(let r=0;r<INV_ROWS;r++){
    for(let c=0;c+size<=INV_COLS;c++){
      let ok=true;
      for(let k=0;k<size;k++) if(inv.slots[r*INV_COLS+c+k]){ok=false;break;}
      if(ok) return r*INV_COLS+c;
    }
  }
  return -1;
}
function invAdd(defId){
  const def=ITEM_DEFS[defId];
  if(!def)return null;
  const slot=invFind(def.size);
  if(slot<0)return null;
  const it={defId:defId,size:def.size,slot:slot};
  for(let k=0;k<def.size;k++) inv.slots[slot+k]=it;
  inv.items.push(it);
  renderInv();
  return it;
}
function invDrop(it){
  for(let k=0;k<it.size;k++) inv.slots[it.slot+k]=null;
  const i=inv.items.indexOf(it);
  if(i>=0) inv.items.splice(i,1);
  renderInv();
  toast('Dropped '+ITEM_DEFS[it.defId].name);
}
const invGridEl=document.getElementById('invGrid');
function renderInv(){
  if(!invGridEl)return;
  invGridEl.innerHTML='';
  for(let i=0;i<INV_SIZE;i++){
    const c=document.createElement('div');
    c.className='invcell';
    invGridEl.appendChild(c);
  }
  for(let i=0;i<inv.items.length;i++){
    const it=inv.items[i], def=ITEM_DEFS[it.defId];
    const r=Math.floor(it.slot/INV_COLS), c=it.slot%INV_COLS;
    const el=document.createElement('div');
    el.className='invitem';
    el.style.gridColumn=(c+1)+' / span '+it.size;
    el.style.gridRow=(r+1);
    el.innerHTML='<img src="'+def.icon+'" draggable="false"><b>'+def.name+'</b><i>'+it.size+'</i>';
    el.title=def.name+' — '+it.size+' slot'+(it.size>1?'s':'');
    el.addEventListener('click',function(){invDrop(it);});
    invGridEl.appendChild(el);
  }
  const cnt=document.getElementById('invCount');
  if(cnt) cnt.textContent=invUsed()+' / '+INV_SIZE;
}

/* pick up what you are standing next to */
let pickupCool=0;
function tryPickup(){
  if(pickupCool>0)return;
  pickupCool=0.45;
  const near=nearestSolid(player.x,player.z,4.2);
  if(!near){toast('Nothing within reach');return;}
  if(!near.s.pickable){toast('That is solid, but not usable');return;}
  const def=ITEM_DEFS[near.s.pickable];
  const it=invAdd(near.s.pickable);
  if(!it){toast('No room — '+def.name+' needs '+def.size+' slots');return;}
  toast('Picked up '+def.name+' · '+def.size+' slot'+(def.size>1?'s':''));
}

/* ---------- D. footsteps: dust + step counter ---------- */
function dustTexMake(){
  const S=64,c=mkCanvas(S,S),g=c.getContext('2d');
  const rg=g.createRadialGradient(S/2,S/2,2,S/2,S/2,S/2-2);
  rg.addColorStop(0,'rgba(226,216,186,0.85)');
  rg.addColorStop(0.55,'rgba(214,204,176,0.35)');
  rg.addColorStop(1,'rgba(214,204,176,0)');
  g.fillStyle=rg;g.beginPath();g.arc(S/2,S/2,S/2-2,0,TAU);g.fill();
  return c;
}
const dustTex=ctex(dustTexMake(),1,1);
const dustPool=[];
for(let i=0;i<18;i++){
  const m=new T.SpriteMaterial({map:dustTex,transparent:true,depthWrite:false,opacity:0});
  const s=new T.Sprite(m);
  s.visible=false;
  scene.add(s);
  dustPool.push({spr:s,t:0,life:0});
}
let dustIdx=0;
function footPuff(x,y,z,strength){
  const p=dustPool[dustIdx++%dustPool.length];
  p.spr.position.set(x,y+0.10,z);
  p.spr.visible=true;
  p.t=0;
  p.life=0.62;
  p.spr.material.opacity=0.55*strength;
  p.spr.scale.set(0.30,0.30,1);
}
function updateDust(dt){
  for(let i=0;i<dustPool.length;i++){
    const p=dustPool[i];
    if(!p.spr.visible)continue;
    p.t+=dt;
    const k=p.t/p.life;
    if(k>=1){p.spr.visible=false;p.spr.material.opacity=0;continue;}
    const s=0.30+k*1.25;
    p.spr.scale.set(s,s,1);
    p.spr.material.opacity=0.55*(1-k);
  }
}

let stepCount=0;
let prevStepSin=0;

/* ---------- E. small UI helpers ---------- */
const toastEl=document.getElementById('toast');
let toastTimer=null;
function toast(msg){
  if(!toastEl)return;
  toastEl.textContent=msg;
  toastEl.style.opacity='1';
  clearTimeout(toastTimer);
  toastTimer=setTimeout(function(){toastEl.style.opacity='0';},1700);
}
const chipEl=document.getElementById('measureChip');
function chip(msg){
  if(!chipEl)return;
  chipEl.textContent=msg;
  chipEl.style.opacity=msg?'1':'0';
}

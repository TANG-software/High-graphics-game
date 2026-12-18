/* ==========================================================
   6. PICTURES (FAR) + REAL 3D (NEAR)  —  impostor LOD
   ----------------------------------------------------------
   1 coordinate = 1 step = 0.5 m.  Player is 1.5 m = 3 units.
   Inside 5 coordinates  -> real 3D, solid, usable.
   Outside 5 coordinates -> one flat picture (a billboard), nothing else.
   ========================================================== */
const UNIT=0.5;                       // metres per coordinate
const NEAR_UNITS=5;                   // 5 steps
const NEAR_M=NEAR_UNITS*UNIT;         // 2.5 m of real world
const PLAYER_H=1.5;

/* ---------- shared leaf art (used by the real 3D trees) ---------- */
function leafClusterTex(seed,cr,cg2,cb,n){
  const S=256,c=mkCanvas(S,S),g=c.getContext('2d');
  const rnd=mulberry32(seed);
  for(let i=0;i<n;i++){
    const a=rnd()*TAU,rad=Math.pow(rnd(),0.55)*S*0.45;
    const x=S/2+Math.cos(a)*rad, y=S/2+Math.sin(a)*rad*0.96;
    const w=5+rnd()*10, h=3.2+rnd()*5.5, rot=rnd()*TAU;
    const sh=0.40+rnd()*0.64;
    g.fillStyle='rgb('+((cr*sh)|0)+','+((cg2*sh)|0)+','+((cb*sh)|0)+')';
    g.save();g.translate(x,y);g.rotate(rot);
    g.beginPath();g.ellipse(0,0,w,h,0,0,TAU);g.fill();
    g.restore();
  }
  g.globalCompositeOperation='destination-in';
  const rg=g.createRadialGradient(S/2,S/2,S*0.20,S/2,S/2,S*0.50);
  rg.addColorStop(0,'rgba(0,0,0,1)');
  rg.addColorStop(0.72,'rgba(0,0,0,0.96)');
  rg.addColorStop(1,'rgba(0,0,0,0)');
  g.fillStyle=rg;g.fillRect(0,0,S,S);
  return c;
}
function pineSprayTex(seed,cr,cg2,cb){
  const S=256,c=mkCanvas(S,S),g=c.getContext('2d');
  const rnd=mulberry32(seed);
  g.lineCap='round';
  for(let i=0;i<1100;i++){
    const t=Math.pow(rnd(),0.65);
    const y=S*0.04+t*S*0.94;
    const halfW=t*S*0.44+4;
    const x=S/2+(rnd()-0.5)*2*halfW;
    const sh=0.34+rnd()*0.66;
    g.strokeStyle='rgb('+((cr*sh)|0)+','+((cg2*sh)|0)+','+((cb*sh)|0)+')';
    g.lineWidth=1.0+rnd()*1.4;
    const len=6+rnd()*13;
    g.beginPath();g.moveTo(x,y);g.lineTo(x+(rnd()-0.5)*9,y+len);g.stroke();
  }
  g.globalCompositeOperation='destination-in';
  g.beginPath();
  g.moveTo(S*0.5,S*0.01);
  g.lineTo(S*0.995,S*0.99);
  g.lineTo(S*0.005,S*0.99);
  g.closePath();g.fill();
  return c;
}
function cardsGeo(n){
  const pos=[],uv=[],idx=[],nor=[];
  for(let i=0;i<n;i++){
    const a=i/n*Math.PI;
    const dx=Math.cos(a)*0.5, dz=Math.sin(a)*0.5;
    const base=i*4;
    pos.push(-dx,-0.5,-dz,  dx,-0.5,dz,  dx,0.5,dz,  -dx,0.5,-dz);
    nor.push(0,1,0, 0,1,0, 0,1,0, 0,1,0);
    uv.push(0,0, 1,0, 1,1, 0,1);
    idx.push(base,base+1,base+2, base,base+2,base+3);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('normal',new T.Float32BufferAttribute(nor,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(idx);
  return g;
}
const texLeafA=ctex(leafClusterTex(21,120,158,72,300),1,1);
const texPine=ctex(pineSprayTex(61,88,132,80),1,1);

/* ---------- picture textures ---------- */
function paintLeaves(g,cx,cy,rx,ry,n,c1,c2,seed){
  const rnd=mulberry32(seed);
  for(let i=0;i<n;i++){
    const a=rnd()*TAU, rr=Math.pow(rnd(),0.55);
    const x=cx+Math.cos(a)*rx*rr, y=cy+Math.sin(a)*ry*rr;
    const w=rx*0.055+rnd()*rx*0.055, h=ry*0.040+rnd()*ry*0.040;
    const t=rnd();
    g.fillStyle=t<0.5?c1:(t<0.82?c2:'#2f4a22');
    g.save();g.translate(x,y);g.rotate(rnd()*TAU);
    g.beginPath();g.ellipse(0,0,w,h,0,0,TAU);g.fill();
    g.restore();
  }
}
function treePicture(seed,pine){
  const W=256,H=384,c=mkCanvas(W,H),g=c.getContext('2d');
  const rnd=mulberry32(seed);
  if(!pine){
    /* trunk with a couple of limbs */
    g.strokeStyle='#4a3625';g.lineCap='round';
    g.lineWidth=15;
    g.beginPath();g.moveTo(W/2,H);g.lineTo(W/2+3,H*0.52);g.stroke();
    g.lineWidth=8;
    g.beginPath();g.moveTo(W/2+2,H*0.66);g.lineTo(W/2-34,H*0.50);g.stroke();
    g.beginPath();g.moveTo(W/2+2,H*0.62);g.lineTo(W/2+36,H*0.46);g.stroke();
    g.lineWidth=6;
    g.beginPath();g.moveTo(W/2-34,H*0.50);g.lineTo(W/2-52,H*0.40);g.stroke();
    g.beginPath();g.moveTo(W/2+36,H*0.46);g.lineTo(W/2+54,H*0.36);g.stroke();
    /* canopy */
    paintLeaves(g,W/2,H*0.34,W*0.46,H*0.26,340,'#4a7a35','#5f9142',seed+7);
    paintLeaves(g,W/2-46,H*0.42,W*0.26,H*0.15,140,'#43702f','#548237',seed+11);
    paintLeaves(g,W/2+48,H*0.40,W*0.26,H*0.15,140,'#43702f','#548237',seed+13);
    paintLeaves(g,W/2+6,H*0.22,W*0.30,H*0.13,120,'#578a3c','#6da04a',seed+17);
  }else{
    g.strokeStyle='#3f2f22';g.lineWidth=12;
    g.beginPath();g.moveTo(W/2,H);g.lineTo(W/2,H*0.62);g.stroke();
    for(let i=0;i<2600;i++){
      const t=Math.pow(rnd(),0.62);
      const y=H*0.06+t*H*0.62;
      const halfW=t*W*0.44+5;
      const x=W/2+(rnd()-0.5)*2*halfW;
      const sh=0.55+rnd()*0.45;
      g.strokeStyle='rgb('+((52*sh)|0)+','+((96*sh)|0)+','+((58*sh)|0)+')';
      g.lineWidth=1.2+rnd()*1.6;
      g.beginPath();g.moveTo(x,y);g.lineTo(x+(rnd()-0.5)*10,y+8+rnd()*16);g.stroke();
    }
  }
  return c;
}
function bushPicture(seed){
  const W=192,H=160,c=mkCanvas(W,H),g=c.getContext('2d');
  paintLeaves(g,W/2,H*0.56,W*0.44,H*0.36,220,'#4a7a35','#5f9142',seed);
  return c;
}
function hutPicture(seed){
  const W=256,H=256,c=mkCanvas(W,H),g=c.getContext('2d');
  g.fillStyle='rgba(30,26,18,.25)';
  g.beginPath();g.ellipse(W/2,H*0.92,W*0.42,H*0.06,0,0,TAU);g.fill();
  /* walls */
  g.fillStyle='#c2a97f';
  g.beginPath();
  g.moveTo(W*0.20,H*0.90);g.lineTo(W*0.20,H*0.58);
  g.lineTo(W*0.80,H*0.58);g.lineTo(W*0.80,H*0.90);
  g.closePath();g.fill();
  g.fillStyle='#a98f66';g.fillRect(W*0.20,H*0.80,W*0.60,H*0.10);
  /* thatch roof */
  g.fillStyle='#a07f42';
  g.beginPath();
  g.moveTo(W*0.10,H*0.62);g.lineTo(W*0.50,H*0.20);g.lineTo(W*0.90,H*0.62);
  g.closePath();g.fill();
  g.fillStyle='#b8934e';
  g.beginPath();
  g.moveTo(W*0.10,H*0.62);g.lineTo(W*0.50,H*0.20);g.lineTo(W*0.50,H*0.62);
  g.closePath();g.fill();
  g.strokeStyle='rgba(70,52,26,.45)';g.lineWidth=2;
  for(let i=0;i<10;i++){
    g.beginPath();g.moveTo(W*0.5,H*0.21);g.lineTo(W*0.12+i*W*0.085,H*0.61);g.stroke();
  }
  /* door + window */
  g.fillStyle='#3a2a1a';
  g.beginPath();
  g.moveTo(W*0.44,H*0.90);g.lineTo(W*0.44,H*0.74);
  g.quadraticCurveTo(W*0.50,H*0.68,W*0.56,H*0.74);
  g.lineTo(W*0.56,H*0.90);g.closePath();g.fill();
  g.fillStyle='#2f2418';g.fillRect(W*0.62,H*0.66,W*0.10,H*0.09);
  return c;
}
function stonePicture(){
  const W=192,H=192,c=mkCanvas(W,H),g=c.getContext('2d');
  g.fillStyle='rgba(30,28,22,.25)';
  g.beginPath();g.ellipse(W/2,H*0.90,W*0.30,H*0.07,0,0,TAU);g.fill();
  g.fillStyle='#8e8a7c';
  g.beginPath();
  g.moveTo(W*0.30,H*0.88);g.lineTo(W*0.34,H*0.30);g.lineTo(W*0.50,H*0.16);
  g.lineTo(W*0.68,H*0.26);g.lineTo(W*0.72,H*0.88);g.closePath();g.fill();
  g.fillStyle='#a7a294';
  g.beginPath();
  g.moveTo(W*0.34,H*0.30);g.lineTo(W*0.50,H*0.16);g.lineTo(W*0.56,H*0.56);
  g.lineTo(W*0.40,H*0.62);g.closePath();g.fill();
  g.strokeStyle='rgba(60,58,50,.45)';g.lineWidth=2;
  g.beginPath();g.moveTo(W*0.42,H*0.50);g.lineTo(W*0.50,H*0.74);g.stroke();
  return c;
}
function lanternPicture(){
  const W=96,H=224,c=mkCanvas(W,H),g=c.getContext('2d');
  g.fillStyle='#4a4438';g.fillRect(W/2-4,H*0.42,8,H*0.56);
  g.fillStyle='rgba(255,220,150,.35)';
  g.beginPath();g.arc(W/2,H*0.30,34,0,TAU);g.fill();
  g.fillStyle='#e8c87e';
  g.beginPath();
  g.moveTo(W*0.30,H*0.24);g.lineTo(W*0.70,H*0.24);
  g.lineTo(W*0.62,H*0.42);g.lineTo(W*0.38,H*0.42);g.closePath();g.fill();
  g.strokeStyle='#6f6552';g.lineWidth=3;g.stroke();
  g.fillStyle='#fff4c8';
  g.beginPath();g.arc(W/2,H*0.33,7,0,TAU);g.fill();
  return c;
}
function cratePicture(){
  const W=160,H=160,c=mkCanvas(W,H),g=c.getContext('2d');
  g.fillStyle='rgba(30,26,18,.25)';
  g.beginPath();g.ellipse(W/2,H*0.90,W*0.32,H*0.07,0,0,TAU);g.fill();
  g.fillStyle='#a97f4a';
  g.fillRect(W*0.20,H*0.30,W*0.60,H*0.58);
  g.strokeStyle='#7d5b30';g.lineWidth=6;
  g.strokeRect(W*0.20,H*0.30,W*0.60,H*0.58);
  g.lineWidth=4;
  g.beginPath();g.moveTo(W*0.20,H*0.30);g.lineTo(W*0.80,H*0.88);g.stroke();
  g.beginPath();g.moveTo(W*0.80,H*0.30);g.lineTo(W*0.20,H*0.88);g.stroke();
  return c;
}

const picTree=[treePicture(3,false),treePicture(29,false),treePicture(61,false)];
const picPine=treePicture(97,true);
const picBush=bushPicture(131);
const picHut=hutPicture(151);
const picStone=stonePicture();
const picLantern=lanternPicture();
const picCrate=cratePicture();

/* ---------- billboard material: the picture always faces you ---------- */
function billboardMat(tex){
  const m=new T.MeshBasicMaterial({map:tex,alphaTest:0.44,side:T.DoubleSide,fog:true});
  m.onBeforeCompile=function(sh){
    sh.vertexShader=sh.vertexShader.replace('#include <project_vertex>',[
      'vec4 mvPosition = modelViewMatrix * vec4(instanceMatrix[3].xyz, 1.0);',
      'float bsx = length(instanceMatrix[0].xyz);',
      'float bsy = length(instanceMatrix[1].xyz);',
      'mvPosition.xy += position.xy * vec2(bsx, bsy);',
      'gl_Position = projectionMatrix * mvPosition;'
    ].join('\n'));
  };
  m.customProgramCacheKey=function(){return 'bbpic';};
  return m;
}
function pictureMesh(tex,cap){
  const m=new T.InstancedMesh(new T.PlaneGeometry(1,1),billboardMat(tex),Math.max(1,cap));
  m.frustumCulled=false;
  m.castShadow=false;
  m.receiveShadow=false;
  m.count=0;
  scene.add(m);
  return m;
}

/* ---------- far pictures: every tree, hut and prop ---------- */
let nBroad=0,nPine=0,nBush=0;
for(const t of trees){
  if(t.type===0)nBroad++;else if(t.type===1)nPine++;else nBush++;
}
const farTree=[pictureMesh(ctex(picTree[0],1,1),nBroad+2),
               pictureMesh(ctex(picTree[1],1,1),nBroad+2),
               pictureMesh(ctex(picTree[2],1,1),nBroad+2)];
const farPine=pictureMesh(ctex(picPine,1,1),nPine+2);
const farBush=pictureMesh(ctex(picBush,1,1),nBush+2);
const farIdx=[0,0,0],farPineIdx={n:0},farBushIdx={n:0};

const farHut=pictureMesh(ctex(picHut,1,1),80);
const farStone=pictureMesh(ctex(picStone,1,1),24);
const farLantern=pictureMesh(ctex(picLantern,1,1),16);

/* ---------- object registry (what can be near) ---------- */
const LOD_OBJS=[];
const LOD_CELL=4;
const lodGrid=new Map();
function lodAdd(o){
  o.id=LOD_OBJS.length;
  LOD_OBJS.push(o);
  const k=((o.x/LOD_CELL)|0)+','+((o.z/LOD_CELL)|0);
  let a=lodGrid.get(k);
  if(!a){a=[];lodGrid.set(k,a);}
  a.push(o);
  return o;
}
function lodQuery(x,z,r,out){
  const c0=((x-r)/LOD_CELL)|0, c1=((x+r)/LOD_CELL)|0;
  const d0=((z-r)/LOD_CELL)|0, d1=((z+r)/LOD_CELL)|0;
  out.length=0;
  for(let cz=d0;cz<=d1;cz++){
    for(let cx=c0;cx<=c1;cx++){
      const a=lodGrid.get(cx+','+cz);
      if(!a)continue;
      for(let i=0;i<a.length;i++){
        const o=a[i];
        const dx=o.x-x, dz=o.z-z;
        if(dx*dx+dz*dz<=r*r) out.push(o);
      }
    }
  }
  return out;
}

/* ---------- far instance placement ---------- */
const lodDummy=new T.Object3D();
const ZERO=new T.Matrix4().makeScale(0,0,0);

function buildFarTrees(density){
  farIdx[0]=0;farIdx[1]=0;farIdx[2]=0;farPineIdx.n=0;farBushIdx.n=0;
  for(const t of trees){
    if(density<0.999 && hash2((t.x*7)|0,(t.y*7)|0,777)>density){
      t._far=null;
      if(t._reg)t._reg.far=null;
      continue;
    }
    t._far=null;
    const gy=groundH(t.x,t.y);
    let mesh,w,h,idx;
    if(t.type===1){
      mesh=farPine; idx=farPineIdx.n++;
      w=t.r*1.35; h=11+t.r*0.95;
      lodDummy.position.set(t.x,gy+h*0.5,t.y);
    }else if(t.type===2){
      mesh=farBush; idx=farBushIdx.n++;
      w=t.r*1.2; h=t.r*0.95;
      lodDummy.position.set(t.x,gy+h*0.5,t.y);
    }else{
      const v=(hash2(t.x|0,t.y|0,29)*3)|0;
      mesh=farTree[v]; idx=farIdx[v]++;
      h=8+t.r*0.80; w=t.r*1.85;
      lodDummy.position.set(t.x,gy+h*0.5,t.y);
    }
    lodDummy.rotation.set(0,0,0);
    lodDummy.scale.set(w,h,1);
    lodDummy.updateMatrix();
    mesh.setMatrixAt(idx,lodDummy.matrix);
    t._far={mesh:mesh,idx:idx,m:lodDummy.matrix.clone()};
    t._gh=gy;
    if(!t._reg){
      t._reg=lodAdd({x:t.x,z:t.z,gh:gy,kind:t.type===1?'pine':(t.type===2?'bush':'tree'),
                     r:t.r,far:t._far,obj:t});
    }else{
      t._reg.far=t._far;
    }
  }
  for(let i=0;i<3;i++){farTree[i].count=farIdx[i];farTree[i].instanceMatrix.needsUpdate=true;}
  farPine.count=farPineIdx.n;farPine.instanceMatrix.needsUpdate=true;
  farBush.count=farBushIdx.n;farBush.instanceMatrix.needsUpdate=true;
}
buildFarTrees(1);

/* huts */
{
  const hutList=props.filter(function(p){return p.kind==='hut';});
  let i=0;
  for(const h of hutList){
    const gy=groundH(h.x,h.y);
    const w=h.s*3.0*2.6, hh=h.s*3.0*3.1;
    lodDummy.position.set(h.x,gy+hh*0.5,h.y);
    lodDummy.rotation.set(0,0,0);
    lodDummy.scale.set(w,hh,1);
    lodDummy.updateMatrix();
    farHut.setMatrixAt(i,lodDummy.matrix);
    h._far={mesh:farHut,idx:i,m:lodDummy.matrix.clone()};
    lodAdd({x:h.x,z:h.y,gh:gy,kind:'hut',s:h.s,far:h._far,obj:h});
    i++;
  }
  farHut.count=i;farHut.instanceMatrix.needsUpdate=true;
}
/* standing stones, lanterns, crates */
(function(){
  let i=0;
  for(const s of stones){
    const gy=groundH(s.x,s.y);
    const hh=3.2+s.r*0.06+s.h*2.2;
    lodDummy.position.set(s.x,gy+hh*0.5,s.y);
    lodDummy.scale.set(hh*0.62,hh,1);
    lodDummy.updateMatrix();
    farStone.setMatrixAt(i,lodDummy.matrix);
    const f={mesh:farStone,idx:i,m:lodDummy.matrix.clone()};
    lodAdd({x:s.x,z:s.y,gh:gy,kind:'stone',r:s.r,far:f});
    i++;
  }
  farStone.count=i;farStone.instanceMatrix.needsUpdate=true;
})();
(function(){
  let i=0;
  for(const l of lanterns){
    const gy=groundH(l.x,l.y);
    lodDummy.position.set(l.x,gy+1.9,l.y);
    lodDummy.scale.set(1.5,3.8,1);
    lodDummy.updateMatrix();
    farLantern.setMatrixAt(i,lodDummy.matrix);
    const f={mesh:farLantern,idx:i,m:lodDummy.matrix.clone()};
    lodAdd({x:l.x,z:l.y,gh:gy,kind:'lantern',far:f});
    i++;
  }
  farLantern.count=i;farLantern.instanceMatrix.needsUpdate=true;
})();
function lodRegisterCrates(list){
  const mesh=pictureMesh(ctex(picCrate,1,1),list.length+2);
  let i=0;
  for(const c of list){
    const gy=groundH(c.x,c.z);
    lodDummy.position.set(c.x,gy+0.65,c.z);
    lodDummy.rotation.set(0,0,0);
    lodDummy.scale.set(1.5,1.4,1);
    lodDummy.updateMatrix();
    mesh.setMatrixAt(i,lodDummy.matrix);
    const f={mesh:mesh,idx:i,m:lodDummy.matrix.clone()};
    lodAdd({x:c.x,z:c.z,gh:gy,kind:'crate',far:f});
    i++;
  }
  mesh.count=i;
  mesh.instanceMatrix.needsUpdate=true;
}

/* ---------- near: real 3D meshes ---------- */
const nearTrunkGeo=new T.CylinderGeometry(0.10,0.20,1,6,1);
nearTrunkGeo.translate(0,0.5,0);
const nearTrunkMat=new T.MeshStandardMaterial({color:0x4a3826,roughness:0.96,metalness:0.0});
const nearCardGeo=cardsGeo(3);
const nearLeafMat=new T.MeshStandardMaterial({map:texLeafA,alphaTest:0.42,side:T.DoubleSide,roughness:0.92,metalness:0.0});
const nearPineMat=new T.MeshStandardMaterial({map:texPine,alphaTest:0.42,side:T.DoubleSide,roughness:0.94,metalness:0.0});
const nearWallGeo=new T.CylinderGeometry(1,1,1,10,1);
const nearWallMat=new T.MeshStandardMaterial({color:0xc0a982,roughness:0.95,map:texWood});
const nearRoofGeo=new T.ConeGeometry(1,1,10,1);
const nearRoofMat=new T.MeshStandardMaterial({color:0xb8914c,roughness:0.92,map:texThatch});
const nearStoneMat=new T.MeshStandardMaterial({color:0x9d9682,roughness:0.9,map:texStone});
const nearBoxGeo=new T.BoxGeometry(1,1,1);
const nearCrateMat=new T.MeshStandardMaterial({color:0xb08a54,roughness:0.85,map:texWood});
const nearPostMat=new T.MeshStandardMaterial({color:0x4a4438,roughness:0.7,metalness:0.4});
const nearGlowMat=new T.MeshStandardMaterial({color:0xffe6a8,emissive:0xffd98a,emissiveIntensity:2.2,roughness:0.4});
const nearBulbGeo=new T.SphereGeometry(0.42,12,10);

function mkMesh(geo,mat,sx,sy,sz,py){
  const m=new T.Mesh(geo,mat);
  m.scale.set(sx,sy,sz);
  m.position.y=py||0;
  m.castShadow=true;
  m.receiveShadow=true;
  return m;
}
function makeNearObject(o){
  const g=new T.Group();
  g.position.set(o.x,o.gh,o.z);
  if(o.kind==='tree'){
    const t=o.obj;
    const hgt=8+t.r*0.80, tr=0.14+t.r*0.020;
    g.add(mkMesh(nearTrunkGeo,nearTrunkMat,tr*3,hgt*0.66,tr*3,0));
    const cw=t.r*1.18, ch=t.r*1.05;
    const card=new T.Mesh(nearCardGeo,nearLeafMat);
    card.position.y=hgt*0.62;
    card.scale.set(cw,ch,cw);
    card.castShadow=true;
    g.add(card);
  }else if(o.kind==='pine'){
    const t=o.obj;
    const hgt=11+t.r*0.95, tr=0.14+t.r*0.020;
    g.add(mkMesh(nearTrunkGeo,nearTrunkMat,tr*3,hgt*0.66,tr*3,0));
    const card=new T.Mesh(nearCardGeo,nearPineMat);
    card.position.y=hgt*0.53;
    card.scale.set(t.r*1.05,hgt*0.95,t.r*1.05);
    card.castShadow=true;
    g.add(card);
  }else if(o.kind==='bush'){
    const card=new T.Mesh(nearCardGeo,nearLeafMat);
    card.position.y=o.r*0.5;
    card.scale.set(o.r*1.0,o.r*0.85,o.r*1.0);
    card.castShadow=true;
    g.add(card);
  }else if(o.kind==='hut'){
    const s=o.s*3.0, wallH=s*1.15;
    g.add(mkMesh(nearWallGeo,nearWallMat,s,wallH,s,wallH/2));
    const roof=new T.Mesh(nearRoofGeo,nearRoofMat);
    roof.scale.set(s*1.20,s*1.05,s*1.20);
    roof.position.y=wallH+s*0.48;
    roof.castShadow=true;
    g.add(roof);
  }else if(o.kind==='stone'){
    const hh=3.2+o.r*0.06;
    const b=new T.Mesh(nearBoxGeo,nearStoneMat);
    b.scale.set(1.3+o.r*0.02,hh,1.1+o.r*0.02);
    b.position.y=hh/2;
    b.castShadow=true;b.receiveShadow=true;
    g.add(b);
  }else if(o.kind==='lantern'){
    const p=new T.Mesh(nearBoxGeo,nearPostMat);
    p.scale.set(0.32,3.4,0.32);
    p.position.y=1.7;p.castShadow=true;
    g.add(p);
    const bulb=new T.Mesh(nearBulbGeo,nearGlowMat);
    bulb.position.y=3.6;
    g.add(bulb);
  }else if(o.kind==='crate'){
    const b=new T.Mesh(nearBoxGeo,nearCrateMat);
    b.scale.set(1.1,1.0,1.1);
    b.position.y=0.5;
    b.castShadow=true;b.receiveShadow=true;
    g.add(b);
  }
  scene.add(g);
  return g;
}

/* ---------- the LOD manager ---------- */
const nearNow=new Map();
const lodBuf=[];
let lodTimer=0;
function hideFar(o){
  if(!o.far)return;
  o.far.mesh.setMatrixAt(o.far.idx,ZERO);
  o.far.mesh.instanceMatrix.needsUpdate=true;
}
function showFar(o){
  if(!o.far)return;
  o.far.mesh.setMatrixAt(o.far.idx,o.far.m);
  o.far.mesh.instanceMatrix.needsUpdate=true;
}
function updateLOD(px,pz){
  lodQuery(px,pz,NEAR_M,lodBuf);
  const want={};
  for(let i=0;i<lodBuf.length;i++) want[lodBuf[i].id]=lodBuf[i];
  for(const id in want){
    const o=want[id];
    if(!nearNow.has(o)){
      hideFar(o);
      nearNow.set(o,makeNearObject(o));
    }
  }
  nearNow.forEach(function(g,o){
    const dx=o.x-px, dz=o.z-pz;
    if(!want[o.id] && (dx*dx+dz*dz)>NEAR_M*NEAR_M*1.6){
      showFar(o);
      scene.remove(g);
      nearNow.delete(o);
    }
  });
  LOD_STATS.near=nearNow.size;
}
const LOD_STATS={near:0};

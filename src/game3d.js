/* ==========================================================
   King of Chuchu Charles — Level 01 (3D)
   ========================================================== */
(function(){
'use strict';
const T = THREE;
const TAU = Math.PI*2;
const clamp=(v,a,b)=>v<a?a:(v>b?b:v);
const lerp=(a,b,t)=>a+(b-a)*t;
const smoothstep=(e0,e1,x)=>{const t=clamp((x-e0)/(e1-e0),0,1);return t*t*(3-2*t);};

function hash2(x,y,s){
  let h=Math.imul(x|0,374761393)^Math.imul(y|0,668265263)^Math.imul(s|0,2246822519);
  h=Math.imul(h^h>>>13,1274126177);
  return ((h^h>>>16)>>>0)/4294967296;
}
function vnoise(x,y,s){
  const xi=Math.floor(x),yi=Math.floor(y),xf=x-xi,yf=y-yi;
  const u=xf*xf*(3-2*xf),v=yf*yf*(3-2*yf);
  const a=hash2(xi,yi,s),b=hash2(xi+1,yi,s),c=hash2(xi,yi+1,s),d=hash2(xi+1,yi+1,s);
  return a*(1-u)*(1-v)+b*u*(1-v)+c*(1-u)*v+d*u*v;
}
function fbm(x,y,s,oct){
  oct=oct||3;let sum=0,amp=.5,f=1,norm=0;
  for(let i=0;i<oct;i++){sum+=vnoise(x*f,y*f,s+i*97)*amp;norm+=amp;amp*=.5;f*=2;}
  return sum/norm;
}
function mkCanvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c;}
function ctex(c,rx,ry,srgb){
  const t=new T.CanvasTexture(c);
  t.wrapS=t.wrapT=T.RepeatWrapping;
  t.repeat.set(rx||1,ry||1);
  if(srgb!==false)t.colorSpace=T.SRGBColorSpace;
  t.anisotropy=8;
  return t;
}

/* ==========================================================
   1. WORLD LAYOUT  (generated in "map units", scaled to metres)
   ========================================================== */
const W=9600,H=9600;
const MTN={x:1900,z:420,r:430,peak:62};
function mountainH(x,z){
  const d=Math.hypot(x-MTN.x,z-MTN.z);
  if(d>MTN.r) return 0;
  const t=1-d/MTN.r;
  return MTN.peak*Math.pow(t,1.9)*(0.82+0.18*Math.sin(x*0.05)*Math.cos(z*0.06));
}
                 // map units
const SXm=6600,SYm=3150,SANCT_Rm=840;
const U=0.25;                        // map units -> metres
const WORLD=W*U;                     // 2400 m

const MC=32, MW=Math.ceil(W/MC), MH=Math.ceil(H/MC);
const roadMask=new Uint8Array(MW*MH);
const clearMask=new Uint8Array(MW*MH);
function markMask(mask,x,y,r){
  const c0=Math.max(0,Math.floor((x-r)/MC)),c1=Math.min(MW-1,Math.floor((x+r)/MC));
  const r0=Math.max(0,Math.floor((y-r)/MC)),r1=Math.min(MH-1,Math.floor((y+r)/MC));
  const r2=r*r;
  for(let cy=r0;cy<=r1;cy++){
    const py=(cy+.5)*MC;
    for(let cx=c0;cx<=c1;cx++){
      const px=(cx+.5)*MC,dx=px-x,dy=py-y;
      if(dx*dx+dy*dy<=r2)mask[cy*MW+cx]=1;
    }
  }
}
function maskAt(mask,x,y){
  const cx=x/MC|0,cy=y/MC|0;
  if(cx<0||cy<0||cx>=MW||cy>=MH)return 1;
  return mask[cy*MW+cx];
}

/* ---- roads ---- */
const roads=[];
function wobble(a,b,seed,width,type){
  const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy)||1;
  const nx=-dy/len,ny=dx/len,n=Math.max(3,Math.round(len/70));
  const pts=[];
  for(let i=0;i<=n;i++){
    const t=i/n;
    const off=Math.sin(t*Math.PI*2.1+seed*2.3)*len*.055*(1-Math.abs(t*2-1)*.55)
            +Math.sin(t*Math.PI*5.4+seed)*len*.012;
    pts.push({x:a.x+dx*t+nx*off,y:a.y+dy*t+ny*off});
  }
  return {pts,width,type};
}
const hw1={pts:[],width:98,type:'highway',name:"King's Highway"};
for(let x=-400;x<=W+400;x+=150) hw1.pts.push({x,y:4900+420*Math.sin(x/1700)+260*Math.sin(x/700+1.7)});
const hw2={pts:[],width:94,type:'highway',name:"The Old Stone Way"};
for(let y=-400;y<=H+400;y+=150) hw2.pts.push({x:5000+380*Math.sin(y/2100+.6)+220*Math.sin(y/900),y});
roads.push(hw1,hw2);

function polyNearest(pts,x,y){
  let best=1e18,bx=pts[0].x,by=pts[0].y;
  for(let i=0;i<pts.length;i++){
    const dx=pts[i].x-x,dy=pts[i].y-y,d=dx*dx+dy*dy;
    if(d<best){best=d;bx=pts[i].x;by=pts[i].y;}
  }
  return {x:bx,y:by,d:Math.sqrt(best)};
}
let cross={x:5000,y:4900},crossD=1e18;
for(let i=0;i<hw1.pts.length;i+=2){
  const n=polyNearest(hw2.pts,hw1.pts[i].x,hw1.pts[i].y);
  if(n.d<crossD){crossD=n.d;cross={x:(n.x+hw1.pts[i].x)/2,y:(n.y+hw1.pts[i].y)/2};}
}

const villages=[
  {name:'Bramble Hollow',x:3350,y:5640,r:250},
  {name:'Thornfield',x:7420,y:5980,r:270},
  {name:'Mossgate',x:2620,y:2180,r:230},
  {name:'Cinder Camp',x:8180,y:2050,r:240},
  {name:'Old Mill Crossing',x:5180,y:7620,r:260},
  {name:'Fernpost',x:1520,y:6980,r:220}
];
for(const v of villages){
  const a=polyNearest(hw1.pts,v.x,v.y), b=polyNearest(hw2.pts,v.x,v.y);
  const near=a.d<b.d?a:b;
  roads.push(wobble({x:near.x,y:near.y},{x:v.x,y:v.y},v.x*.01,v.r>240?44:38,'road'));
}
roads.push(wobble({x:villages[2].x,y:villages[2].y},{x:villages[3].x,y:villages[3].y},3.1,42,'road'));
roads.push(wobble({x:villages[1].x,y:villages[1].y},{x:villages[4].x,y:villages[4].y},7.7,40,'road'));
roads.push(wobble({x:villages[0].x,y:villages[0].y},{x:villages[5].x,y:villages[5].y},11.3,26,'dirt'));
roads.push(wobble({x:villages[3].x,y:villages[3].y},{x:villages[1].x,y:villages[1].y},5.2,34,'road'));
const sanctGate={x:SXm-30,y:SYm+560};
roads.push(wobble(cross,sanctGate,2.4,40,'road'));
roads.push(wobble({x:villages[1].x,y:villages[1].y},sanctGate,9.1,30,'dirt'));

for(const r of roads){
  for(let i=0;i<r.pts.length-1;i++){
    const a=r.pts[i],b=r.pts[i+1];
    const d=Math.hypot(b.x-a.x,b.y-a.y),n=Math.max(1,Math.round(d/14));
    for(let k=0;k<=n;k++){
      const t=k/n;
      markMask(roadMask,a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t,r.width/2+8);
    }
  }
}
for(const v of villages) markMask(clearMask,v.x,v.y,v.r+28);
markMask(clearMask,SXm,SYm,SANCT_Rm);

const ponds=[
  {x:1900,y:4300,rx:300,ry:190,rot:-.3},
  {x:7700,y:7300,rx:250,ry:160,rot:.4},
  {x:4300,y:1450,rx:210,ry:140,rot:.1}
];
for(const p of ponds) markMask(clearMask,p.x,p.y,Math.max(p.rx,p.ry)+90);

/* ---- trees (denser than the 2D version: this is 3D) ---- */
const trees=[];
const TCELL=36;
for(let gy=0;gy<H;gy+=TCELL){
  for(let gx=0;gx<W;gx+=TCELL){
    const jx=gx+hash2(gx,gy,7)*TCELL, jy=gy+hash2(gx,gy,9)*TCELL;
    const big=fbm(jx/1500,jy/1500,11,4);
    const small=fbm(jx/420,jy/420,23,3);
    const dens=big*.62+small*.38;
    if(dens<0.458) continue;
    if(mountainH(jx*U,jy*U)>6) continue;
    if(maskAt(roadMask,jx,jy)||maskAt(clearMask,jx,jy)) continue;
    const nearEdge=clamp((dens-0.458)/0.09,0,1);
    if(hash2(gx,gy,31)>0.34+nearEdge*0.60) continue;
    const r=18+hash2(gx,gy,41)*30;
    const t=hash2(gx,gy,53);
    const kk=hash2(gx,gy,53);
    const kind=kk<0.035?4:(kk<0.125?3:(t<0.60?0:(t<0.86?1:2)));
    /* living broadleaf trees carry a species with its own yield */
    let sp=0;
    if(kind===0){
      const q=hash2(gx,gy,71);
      sp=q<0.10?1:(q<0.18?2:(q<0.26?3:(q<0.34?4:0)));
    }
    trees.push({x:jx,y:jy,r,type:kind,sp:sp,v:Math.floor(hash2(gx,gy,67)*3)});
  }
}
for(let i=0;i<3000;i++){
  const side=Math.floor(hash2(i,5,73)*4);
  const d=hash2(i,7,79)*430;
  let x,y;
  if(side===0){x=d;y=hash2(i,11,83)*H;}
  else if(side===1){x=W-d;y=hash2(i,13,89)*H;}
  else if(side===2){x=hash2(i,17,97)*W;y=d;}
  else {x=hash2(i,19,101)*W;y=H-d;}
  if(maskAt(roadMask,x,y)||maskAt(clearMask,x,y)) continue;
  trees.push({x,y,r:22+hash2(i,23,103)*26,type:hash2(i,41,109)<0.12?3:1,sp:0,v:Math.floor(hash2(i,29,107)*3)});
}

/* lone trees standing out in the meadows */
for(let i=0;i<900;i++){
  const x=hash2(i,71,181)*W, y=hash2(i,73,191)*H;
  if(maskAt(roadMask,x,y)||maskAt(clearMask,x,y)) continue;
  const d=fbm(x/1500,y/1500,11,4);
  if(d>0.60) continue;
  trees.push({x,y,r:20+hash2(i,79,193)*26,type:hash2(i,83,197)<0.55?0:1,v:Math.floor(hash2(i,89,199)*3)});
}

/* ---- huts & props ---- */
const props=[];
const rngV=mulberry32(90210);
function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
function addHut(x,y,v,s){
  props.push({kind:'hut',x,y,v:v||0,s:s||1});
  markMask(clearMask,x,y,52*(s||1)*0.7);
}
for(const v of villages){
  const placed=[];
  const tryHut=function(rmin,rmax,tries){
    for(let k=0;k<tries;k++){
      const a=rngV()*TAU, rad=v.r*(rmin+rngV()*(rmax-rmin));
      const x=v.x+Math.cos(a)*rad, y=v.y+Math.sin(a)*rad*.9;
      if(maskAt(roadMask,x,y))continue;
      if(Math.hypot(x-v.x,y-v.y)<92)continue;
      let ok=true;
      for(let q=0;q<placed.length;q++) if(Math.hypot(placed[q].x-x,placed[q].y-y)<112){ok=false;break;}
      if(!ok)continue;
      placed.push({x,y});
      addHut(x,y,Math.floor(rngV()*2),0.58+rngV()*0.26);
      return;
    }
  };
  const n=7+Math.floor(rngV()*4);
  for(let i=0;i<n;i++)tryHut(0.55,1.02,44);
  for(let i=0;i<2;i++)tryHut(1.15,1.5,26);
  props.push({kind:'well',x:v.x,y:v.y});
  props.push({kind:'fire',x:v.x+70,y:v.y+64});
}
for(let i=0;i<26;i++){
  const r=roads[Math.floor(hash2(i,1,131)*roads.length)];
  const idx=Math.floor(hash2(i,2,137)*(r.pts.length-1));
  const p=r.pts[idx];
  const side=hash2(i,3,139)<.5?1:-1;
  const off=r.width/2+90+hash2(i,4,149)*80;
  const x=p.x+side*off, y=p.y+side*off*.3;
  if(maskAt(roadMask,x,y)||maskAt(clearMask,x,y)) continue;
  addHut(x,y,Math.floor(hash2(i,5,151)*2),0.52+hash2(i,6,157)*.22);
}

/* ---- standing stones & lanterns of the sanctum ---- */
const stones=[];
for(let i=0;i<16;i++){
  const a=i/16*TAU+hash2(i,1,163)*.10;
  const rad=690+hash2(i,2,167)*70;
  stones.push({x:SXm+Math.cos(a)*rad,y:SYm+Math.sin(a)*rad*.94,r:26+hash2(i,3,173)*22,h:hash2(i,4,179)});
}
const lanterns=[];
for(let i=0;i<8;i++){
  const a=Math.PI/8+i/8*TAU;
  lanterns.push({x:SXm+Math.cos(a)*415,y:SYm+Math.sin(a)*415});
}

/* ---- convert everything to metres ---- */
const SX=SXm*U, SY=SYm*U, SANCT_R=SANCT_Rm*U;
for(const r of roads){
  r.pts=r.pts.map(p=>({x:p.x*U,y:p.y*U}));
  r.width*=U*0.45;
}
for(const v of villages){v.x*=U;v.y*=U;v.r*=U;}
for(const p of ponds){p.x*=U;p.y*=U;p.rx*=U;p.ry*=U;}
for(const t of trees){t.x*=U;t.y*=U;t.r*=U;}
for(const p of props){p.x*=U;p.y*=U;}
for(const s of stones){s.x*=U;s.y*=U;s.r*=U;}
for(const l of lanterns){l.x*=U;l.y*=U;}
const CROSS={x:cross.x*U,y:cross.y*U};

/* ==========================================================
   2. RENDERER, SCENE, LIGHTS
   ========================================================== */
const canvas=document.getElementById('scene');
const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
renderer.setSize(window.innerWidth,window.innerHeight);
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=T.PCFSoftShadowMap;
renderer.toneMapping=T.ACESFilmicToneMapping;
renderer.toneMappingExposure=0.92;
renderer.outputColorSpace=T.SRGBColorSpace;

const scene=new T.Scene();
const FOG_COLOR=0xc7c3a4;
scene.fog=new T.Fog(0xc3c7ae,2.0,100);

const camera=new T.PerspectiveCamera(56,window.innerWidth/window.innerHeight,0.1,4000);

/* --- sky dome --- */
const skyMat=new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,fog:false,
  uniforms:{
    cTop:{value:new T.Color(0x5d8cb8)},
    cMid:{value:new T.Color(0xb9cfd6)},
    cBot:{value:new T.Color(0xcfd0b4)}
  },
  vertexShader:'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader:[
    'varying vec3 vP; uniform vec3 cTop,cMid,cBot;',
    'void main(){',
    '  float h=normalize(vP).y;',
    '  vec3 c=mix(cBot,cMid,smoothstep(-0.06,0.22,h));',
    '  c=mix(c,cTop,smoothstep(0.10,0.85,h));',
    '  gl_FragColor=vec4(c,1.0);',
    '}'
  ].join('\n')
});
const sky=new T.Mesh(new T.SphereGeometry(2200,32,20),skyMat);
sky.frustumCulled=false;
scene.add(sky);
function fitSky(){
  sky.scale.setScalar((camera.far*0.86)/2200);
}

/* --- environment (subtle, real-world reflections) --- */
function envCanvas(){
  const c=mkCanvas(512,256),g=c.getContext('2d');
  const gr=g.createLinearGradient(0,0,0,256);
  gr.addColorStop(0.00,'#4c7cad');
  gr.addColorStop(0.42,'#a9c6d8');
  gr.addColorStop(0.50,'#e9e1c8');
  gr.addColorStop(0.56,'#b2a888');
  gr.addColorStop(1.00,'#5f6042');
  g.fillStyle=gr;g.fillRect(0,0,512,256);
  const sg=g.createRadialGradient(140,66,2,140,66,72);
  sg.addColorStop(0,'rgba(255,252,238,1)');
  sg.addColorStop(0.22,'rgba(255,240,205,0.80)');
  sg.addColorStop(1,'rgba(255,232,190,0)');
  g.fillStyle=sg;g.beginPath();g.arc(140,66,72,0,TAU);g.fill();
  return c;
}
const pmrem=new T.PMREMGenerator(renderer);
const envTex=new T.CanvasTexture(envCanvas());
envTex.mapping=T.EquirectangularReflectionMapping;
envTex.colorSpace=T.SRGBColorSpace;
const envMapTex=pmrem.fromEquirectangular(envTex).texture;
scene.environment=envMapTex;
pmrem.dispose();

/* --- lights --- */
const sun=new T.DirectionalLight(0xffe9c9,2.15);
sun.position.set(-90,120,-70);
sun.castShadow=true;
sun.shadow.mapSize.set(2048,2048);
sun.shadow.camera.near=1;
sun.shadow.camera.far=420;
sun.shadow.camera.left=-55;sun.shadow.camera.right=55;
sun.shadow.camera.top=55;sun.shadow.camera.bottom=-55;
sun.shadow.bias=-0.0004;
sun.shadow.normalBias=0.045;
scene.add(sun);
scene.add(sun.target);
const hemi=new T.HemisphereLight(0x9dbcd8,0x5c6340,0.42);
scene.add(hemi);
const fill=new T.DirectionalLight(0xa8c4e0,0.30);
fill.position.set(70,45,90);
scene.add(fill);

/* ==========================================================
   3. TEXTURES
   ========================================================== */
function grassTex(){
  const c=mkCanvas(256,256),g=c.getContext('2d');
  g.fillStyle='#7c8a4c';g.fillRect(0,0,256,256);
  for(let i=0;i<5200;i++){
    const x=Math.random()*256,y=Math.random()*256;
    const t=Math.random();
    g.strokeStyle=t<0.5?'rgba(120,140,72,0.55)':(t<0.8?'rgba(96,114,58,0.5)':'rgba(160,164,96,0.4)');
    g.lineWidth=1;
    g.beginPath();g.moveTo(x,y);g.lineTo(x+(Math.random()-.5)*5,y-3-Math.random()*7);g.stroke();
  }
  for(let i=0;i<60;i++){
    g.fillStyle='rgba(146,138,96,0.10)';
    g.beginPath();g.arc(Math.random()*256,Math.random()*256,6+Math.random()*22,0,TAU);g.fill();
  }
  return c;
}
function asphaltTex(dash){
  const c=mkCanvas(256,256),g=c.getContext('2d');
  g.fillStyle='#3c3c38';g.fillRect(0,0,256,256);
  for(let i=0;i<14000;i++){
    const v=Math.random();
    g.fillStyle='rgba('+(120+v*100|0)+','+(120+v*100|0)+','+(112+v*90|0)+','+(0.04+v*0.10)+')';
    g.fillRect(Math.random()*256,Math.random()*256,1.6,1.6);
  }
  for(let i=0;i<70;i++){
    g.fillStyle='rgba(90,90,84,0.10)';
    g.beginPath();g.arc(Math.random()*256,Math.random()*256,4+Math.random()*16,0,TAU);g.fill();
  }
  g.fillStyle='rgba(150,144,124,0.45)';
  g.fillRect(8,0,4,256);g.fillRect(244,0,4,256);
  if(dash){g.fillStyle='rgba(150,144,120,0.55)';g.fillRect(124,30,7,84);}
  return c;
}
function dirtTex(){
  const c=mkCanvas(128,128),g=c.getContext('2d');
  g.fillStyle='#9a8659';g.fillRect(0,0,128,128);
  for(let i=0;i<2600;i++){
    const v=Math.random();
    g.fillStyle='rgba('+(120+v*90|0)+','+(104+v*80|0)+','+(70+v*60|0)+','+(0.12+v*0.2)+')';
    g.fillRect(Math.random()*128,Math.random()*128,2+Math.random()*3,2+Math.random()*3);
  }
  return c;
}
function thatchTex(){
  const c=mkCanvas(256,256),g=c.getContext('2d');
  g.fillStyle='#9a7a44';g.fillRect(0,0,256,256);
  for(let i=0;i<900;i++){
    const x=Math.random()*256,y=Math.random()*256;
    g.strokeStyle='rgba('+(90+Math.random()*80|0)+','+(70+Math.random()*60|0)+','+(34+Math.random()*40|0)+',0.7)';
    g.lineWidth=1+Math.random()*2;
    g.beginPath();g.moveTo(x,y);g.lineTo(x+(Math.random()-.5)*6,y+10+Math.random()*26);g.stroke();
  }
  return c;
}
function stoneTex(){
  const c=mkCanvas(256,256),g=c.getContext('2d');
  g.fillStyle='#a8a292';g.fillRect(0,0,256,256);
  for(let i=0;i<2600;i++){
    const v=Math.random();
    g.fillStyle='rgba('+(120+v*80|0)+','+(116+v*76|0)+','+(104+v*66|0)+','+(0.10+v*0.18)+')';
    g.fillRect(Math.random()*256,Math.random()*256,2+Math.random()*4,2+Math.random()*4);
  }
  return c;
}
function woodTex(){
  const c=mkCanvas(128,128),g=c.getContext('2d');
  g.fillStyle='#6d5334';g.fillRect(0,0,128,128);
  for(let i=0;i<40;i++){
    g.strokeStyle='rgba('+(70+Math.random()*50|0)+','+(52+Math.random()*40|0)+','+(28+Math.random()*30|0)+',0.8)';
    g.lineWidth=1+Math.random()*2;
    const y=Math.random()*128;
    g.beginPath();g.moveTo(0,y);g.bezierCurveTo(40,y+Math.random()*6-3,80,y+Math.random()*6-3,128,y);g.stroke();
  }
  return c;
}
function grassBladeTex(){
  const S=256,c=mkCanvas(S,S),g=c.getContext('2d');
  g.clearRect(0,0,S,S);
  g.lineCap='round';
  for(let i=0;i<150;i++){
    const x=4+Math.random()*(S-8);
    const h=(S*0.30)+Math.random()*(S*0.62);
    const lean=(Math.random()-0.5)*26;
    const w=1.6+Math.random()*2.6;
    const gr=g.createLinearGradient(0,S,0,S-h);
    gr.addColorStop(0,'#2f3d1c');
    gr.addColorStop(0.42,'#5c7230');
    gr.addColorStop(0.82,'#8ba348');
    gr.addColorStop(1,'#b8c56a');
    g.strokeStyle=gr;
    g.lineWidth=w;
    g.beginPath();
    g.moveTo(x,S);
    g.quadraticCurveTo(x+lean*0.45,S-h*0.55,x+lean,S-h);
    g.stroke();
  }
  /* a few seed heads */
  for(let i=0;i<16;i++){
    const x=8+Math.random()*(S-16), y=S*0.10+Math.random()*S*0.30;
    g.fillStyle='rgba(198,190,120,0.75)';
    g.beginPath();g.ellipse(x,y,2.6,6.5,0,0,TAU);g.fill();
  }
  return c;
}
function skinTex(){
  const c=mkCanvas(128,128),g=c.getContext('2d');
  g.fillStyle='#d9ac92';g.fillRect(0,0,128,128);
  for(let i=0;i<2400;i++){
    const v=Math.random();
    g.fillStyle='rgba('+(200+v*40|0)+','+(150+v*40|0)+','+(125+v*35|0)+','+(0.06+v*0.10)+')';
    g.fillRect(Math.random()*128,Math.random()*128,1.5,1.5);
  }
  return c;
}

const texGrass=ctex(grassTex(),520,520);
const texAsphalt=ctex(asphaltTex(true),1,1);
const texDirt=ctex(dirtTex(),1,1);
const texThatch=ctex(thatchTex(),4,3);
const texStone=ctex(stoneTex(),3,3);
const texWood=ctex(woodTex(),2,2);
const texBlade=ctex(grassBladeTex(),1,1);
const texSkin=ctex(skinTex(),1,1);
function faceTex(){
  const W=512,H=256,c=mkCanvas(W,H),g=c.getContext('2d');
  const fx=W*0.25;
  g.fillStyle='#d8a98d';g.fillRect(0,0,W,H);
  for(let i=0;i<2600;i++){
    const v=Math.random();
    g.fillStyle='rgba('+(200+v*45|0)+','+(158+v*40|0)+','+(132+v*34|0)+','+(0.05+v*0.10)+')';
    g.fillRect(Math.random()*W,Math.random()*H,3,3);
  }
  /* cheek warmth */
  let rg=g.createRadialGradient(fx-34,H*0.52,4,fx-34,H*0.52,30);
  rg.addColorStop(0,'rgba(196,120,96,0.35)');rg.addColorStop(1,'rgba(196,120,96,0)');
  g.fillStyle=rg;g.beginPath();g.arc(fx-34,H*0.52,30,0,TAU);g.fill();
  rg=g.createRadialGradient(fx+34,H*0.52,4,fx+34,H*0.52,30);
  rg.addColorStop(0,'rgba(196,120,96,0.35)');rg.addColorStop(1,'rgba(196,120,96,0)');
  g.fillStyle=rg;g.beginPath();g.arc(fx+34,H*0.52,30,0,TAU);g.fill();

  /* hair line */
  g.fillStyle='#1c1512';
  g.beginPath();
  g.moveTo(0,0);g.lineTo(W,0);g.lineTo(W,H*0.30);
  g.quadraticCurveTo(fx+120,H*0.24,fx+62,H*0.30);
  g.quadraticCurveTo(fx,H*0.34,fx-62,H*0.30);
  g.quadraticCurveTo(fx-120,H*0.24,0,H*0.30);
  g.closePath();g.fill();
  /* sideburns */
  g.fillStyle='#1c1512';
  g.fillRect(fx-96,H*0.26,16,H*0.16);
  g.fillRect(fx+80,H*0.26,16,H*0.16);

  /* brows */
  g.strokeStyle='#2b1f19';g.lineWidth=6;g.lineCap='round';
  g.beginPath();g.moveTo(fx-58,H*0.395);g.quadraticCurveTo(fx-40,H*0.375,fx-18,H*0.392);g.stroke();
  g.beginPath();g.moveTo(fx+18,H*0.392);g.quadraticCurveTo(fx+40,H*0.375,fx+58,H*0.395);g.stroke();

  /* eyes */
  function eye(cx,cy,mirror){
    g.save();
    g.translate(cx,cy);
    g.scale(mirror,1);
    g.fillStyle='#f2ece6';
    g.beginPath();g.ellipse(0,0,15.5,8.6,0,0,TAU);g.fill();
    g.strokeStyle='rgba(120,90,80,0.55)';g.lineWidth=2;
    g.beginPath();g.ellipse(0,0,15.5,8.6,0,0,TAU);g.stroke();
    g.fillStyle='#6b4a2e';
    g.beginPath();g.arc(0,0,6.6,0,TAU);g.fill();
    g.fillStyle='#2a1d13';
    g.beginPath();g.arc(0,0,3.4,0,TAU);g.fill();
    g.fillStyle='#0a0a0c';
    g.beginPath();g.arc(0,0,2.2,0,TAU);g.fill();
    g.fillStyle='rgba(255,255,255,0.85)';
    g.beginPath();g.arc(-2.6,-2.8,1.9,0,TAU);g.fill();
    /* upper lid shadow */
    g.fillStyle='rgba(70,45,35,0.35)';
    g.beginPath();g.ellipse(0,-5.6,15.5,4.4,0,Math.PI,TAU);g.fill();
    g.restore();
  }
  eye(fx-25,H*0.443,1);
  eye(fx+25,H*0.443,-1);

  /* nose shading */
  g.fillStyle='rgba(150,100,80,0.28)';
  g.beginPath();g.moveTo(fx-6,H*0.45);g.lineTo(fx+6,H*0.45);g.lineTo(fx+8,H*0.535);g.lineTo(fx-8,H*0.535);g.closePath();g.fill();
  g.fillStyle='rgba(255,225,210,0.20)';
  g.beginPath();g.ellipse(fx-7,H*0.50,4,10,0,0,TAU);g.fill();

  /* lips */
  g.fillStyle='#a9615a';
  g.beginPath();g.ellipse(fx,H*0.585,11.5,3.6,0,0,TAU);g.fill();
  g.fillStyle='#8e4b45';
  g.beginPath();g.ellipse(fx,H*0.598,10,3.0,0,0,TAU);g.fill();
  g.strokeStyle='rgba(90,45,40,0.5)';g.lineWidth=1.6;
  g.beginPath();g.moveTo(fx-11,H*0.592);g.quadraticCurveTo(fx,H*0.599,fx+11,H*0.592);g.stroke();

  /* chin shadow */
  g.fillStyle='rgba(150,100,80,0.16)';
  g.beginPath();g.ellipse(fx,H*0.66,26,10,0,0,TAU);g.fill();
  return c;
}
const texFace=ctex(faceTex(),1,1);

/* ==========================================================
   4. TERRAIN
   ========================================================== */
function groundH(x,z){
  const ux=x/U, uz=z/U;
  if(maskAt(roadMask,ux,uz)) return 0.02;
  if(maskAt(clearMask,ux,uz)) return 0.02;
  const a=(fbm(x/150,z/150,5,3)-0.5)*2.4;
  const b=(fbm(x/38,z/38,7,2)-0.5)*0.45;
  return a+b+mountainH(x,z);
}

const TSEG=280;
const terrGeo=new T.PlaneGeometry(WORLD,WORLD,TSEG,TSEG);
terrGeo.rotateX(-Math.PI/2);
terrGeo.translate(WORLD/2,0,WORLD/2);
{
  const pos=terrGeo.attributes.position;
  const colors=new Float32Array(pos.count*3);
  const cA=new T.Color(0x8d9a55), cB=new T.Color(0x6f8144), cC=new T.Color(0xa39a63), tmp=new T.Color();
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i), z=pos.getZ(i);
    const h=groundH(x,z);
    pos.setY(i,h);
    const n=fbm(x/90,z/90,301,3);
    const m=fbm(x/26,z/26,311,2);
    tmp.copy(cB).lerp(cA,smoothstep(0.35,0.68,n));
    tmp.lerp(cC,smoothstep(0.62,0.85,m)*0.45);
    colors[i*3]=tmp.r;colors[i*3+1]=tmp.g;colors[i*3+2]=tmp.b;
  }
  terrGeo.setAttribute('color',new T.BufferAttribute(colors,3));
  terrGeo.computeVertexNormals();
}
const terrain=new T.Mesh(terrGeo,new T.MeshStandardMaterial({
  vertexColors:true,map:texGrass,roughness:0.97,metalness:0.0
}));
terrain.receiveShadow=true;
scene.add(terrain);

/* ==========================================================
   5. ROADS
   ========================================================== */
function ribbon(pts,width,y,vScale){
  const pos=[],uv=[],idx=[];
  let dist=0;
  for(let i=0;i<pts.length;i++){
    const p=pts[i];
    const a=pts[Math.max(0,i-1)],b=pts[Math.min(pts.length-1,i+1)];
    let tx=b.x-a.x,tz=b.y-a.y;
    const L=Math.hypot(tx,tz)||1;tx/=L;tz/=L;
    const nx=-tz,nz=tx,hw=width/2;
    if(i>0)dist+=Math.hypot(p.x-pts[i-1].x,p.y-pts[i-1].y);
    pos.push(p.x+nx*hw,y,p.y+nz*hw);
    pos.push(p.x-nx*hw,y,p.y-nz*hw);
    uv.push(0,dist/vScale);
    uv.push(1,dist/vScale);
    if(i>0){const k=(i-1)*2;idx.push(k,k+1,k+2,k+1,k+3,k+2);}
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
const matHighway=new T.MeshStandardMaterial({map:texAsphalt,roughness:0.72,metalness:0.02,side:T.DoubleSide});
const matRoad=new T.MeshStandardMaterial({map:texDirt,color:0xc9b48b,roughness:0.92,metalness:0.0,side:T.DoubleSide});
for(const r of roads){
  const isHwy=r.type==='highway';
  const g=ribbon(r.pts,r.width,isHwy?0.07:0.05,isHwy?7:6);
  const m=new T.Mesh(g,isHwy?matHighway:matRoad);
  m.name='ROAD';
  m.receiveShadow=true;
  scene.add(m);
}

/* ==========================================================
   6. VEGETATION
   ========================================================== */
const dummy=new T.Object3D();
const col=new T.Color();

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
  const S=512,c=mkCanvas(S,S),g=c.getContext('2d');
  const rnd=mulberry32(seed);
  for(let i=0;i<n;i++){
    const a=rnd()*TAU, rad=Math.pow(rnd(),0.52)*S*0.455;
    const x=S/2+Math.cos(a)*rad, y=S/2+Math.sin(a)*rad*0.95;
    const sz=9+rnd()*18;
    const sh=0.55+rnd()*0.55;
    g.save();
    g.translate(x,y);
    g.rotate(rnd()*TAU);
    /* a real leaf: two bezier arcs, pale centre, veins */
    g.beginPath();
    g.moveTo(0,sz);
    g.bezierCurveTo(-sz*0.92,sz*0.34, -sz*0.84,-sz*0.44, 0,-sz);
    g.bezierCurveTo(sz*0.84,-sz*0.44, sz*0.92,sz*0.34, 0,sz);
    const gr=g.createLinearGradient(0,-sz,0,sz);
    gr.addColorStop(0,'rgb('+Math.min(255,(cr*sh*1.22)|0)+','+Math.min(255,(cg2*sh*1.18)|0)+','+Math.min(255,(cb*sh*1.10)|0)+')');
    gr.addColorStop(1,'rgb('+((cr*sh*0.55)|0)+','+((cg2*sh*0.60)|0)+','+((cb*sh*0.50)|0)+')');
    g.fillStyle=gr;
    g.fill();
    g.strokeStyle='rgba(46,74,32,0.45)';
    g.lineWidth=Math.max(0.8,sz*0.055);
    g.beginPath();g.moveTo(0,sz*0.88);g.lineTo(0,-sz*0.82);g.stroke();
    g.lineWidth=Math.max(0.6,sz*0.028);
    for(let k=0;k<4;k++){
      const yy=sz*0.52-k*sz*0.30;
      g.beginPath();g.moveTo(0,yy);g.lineTo(sz*0.46,yy-sz*0.26);g.stroke();
      g.beginPath();g.moveTo(0,yy);g.lineTo(-sz*0.46,yy-sz*0.26);g.stroke();
    }
    g.restore();
  }
  g.globalCompositeOperation='destination-in';
  const rg=g.createRadialGradient(S/2,S/2,S*0.18,S/2,S/2,S*0.5);
  rg.addColorStop(0,'rgba(0,0,0,1)');
  rg.addColorStop(0.70,'rgba(0,0,0,0.97)');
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
const texLeafA=ctex(leafClusterTex(21,124,164,74,760),1,1);
const texLeafB=ctex(leafClusterTex(37,98,140,60,760),1,1);

/* ---------- herb art ---------- */
function herbTex(seed){
  const W=256,H=256,c=mkCanvas(W,H),g=c.getContext('2d');
  const rnd=mulberry32(seed);
  g.clearRect(0,0,W,H);
  g.lineCap='round';
  for(let i=0;i<7;i++){
    const x=W*0.5+(rnd()-0.5)*W*0.55;
    const h=H*(0.55+rnd()*0.42);
    const lean=(rnd()-0.5)*40;
    g.strokeStyle='#4a6b2c';g.lineWidth=3+rnd()*2;
    g.beginPath();g.moveTo(x,H);g.quadraticCurveTo(x+lean*0.4,H-h*0.55,x+lean,H-h);g.stroke();
    /* leaves along the stem */
    const n=3+((rnd()*3)|0);
    for(let k=0;k<n;k++){
      const t=0.35+k*0.18;
      const lx=x+lean*t, ly=H-h*t;
      const sz=13+rnd()*11, dir=k%2?1:-1;
      g.save();g.translate(lx,ly);g.rotate(dir*(0.7+rnd()*0.5));
      g.beginPath();
      g.moveTo(0,sz);
      g.bezierCurveTo(-sz*0.9,sz*0.3,-sz*0.8,-sz*0.5,0,-sz);
      g.bezierCurveTo(sz*0.8,-sz*0.5,sz*0.9,sz*0.3,0,sz);
      const gr=g.createLinearGradient(0,-sz,0,sz);
      gr.addColorStop(0,'#8fbf5c');gr.addColorStop(1,'#3d6b28');
      g.fillStyle=gr;g.fill();
      g.strokeStyle='rgba(40,70,30,0.4)';g.lineWidth=1;
      g.beginPath();g.moveTo(0,sz*0.85);g.lineTo(0,-sz*0.8);g.stroke();
      g.restore();
    }
  }
  return c;
}
function flowerTex(){
  const S=64,c=mkCanvas(S,S),g=c.getContext('2d');
  g.clearRect(0,0,S,S);
  const cx=S/2, cy=S/2;
  for(let i=0;i<5;i++){
    const a=i/5*TAU-Math.PI/2;
    g.save();g.translate(cx,cy);g.rotate(a);
    const gr=g.createRadialGradient(0,-S*0.26,1,0,-S*0.26,S*0.20);
    gr.addColorStop(0,'#fff0f6');
    gr.addColorStop(0.55,'#ff9ec4');
    gr.addColorStop(1,'#e0578f');
    g.fillStyle=gr;
    g.beginPath();g.ellipse(0,-S*0.22,S*0.15,S*0.22,0,0,TAU);g.fill();
    g.restore();
  }
  g.fillStyle='#ffe9a8';
  g.beginPath();g.arc(cx,cy,S*0.085,0,TAU);g.fill();
  g.fillStyle='#ffd166';
  g.beginPath();g.arc(cx,cy,S*0.045,0,TAU);g.fill();
  return c;
}
const texHerb=ctex(herbTex(77),1,1);
const texFlower=ctex(flowerTex(),1,1);

/* ---------- herb geometry: three crossed cards ---------- */
function herbCardGeo(w,h){
  const pos=[],uv=[],idx=[];
  for(let k=0;k<3;k++){
    const a=k/3*Math.PI;
    const dx=Math.cos(a)*w/2, dz=Math.sin(a)*w/2;
    const b=k*4;
    pos.push(-dx,0,-dz,  dx,0,dz,  dx,h,dz,  -dx,h,-dz);
    uv.push(0,0, 1,0, 1,1, 0,1);
    idx.push(b,b+1,b+2, b,b+2,b+3);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
const herbMat=farCullMaterial(new T.MeshStandardMaterial({
  map:texHerb,alphaTest:0.42,side:T.DoubleSide,roughness:0.85,metalness:0.0
}));
const flowerMat=farCullMaterial(new T.MeshStandardMaterial({
  map:texFlower,alphaTest:0.35,side:T.DoubleSide,roughness:0.22,metalness:0.05,
  emissive:0xff7fb2,emissiveIntensity:0.35
}));
const herbGeo=herbCardGeo(0.55,0.75);
const flowerGeo=herbCardGeo(0.16,0.16);

const HERBS=[];
(function(){
  /* herbs grow in patches, the way wild flowers do */
  for(let p=0;p<2400;p++){
    const px=hash2(p,21,431)*W*U, pz=hash2(p,23,433)*H*U;
    if(maskAt(roadMask,px/U,pz/U)||maskAt(clearMask,px/U,pz/U)) continue;
    const dens=fbm(px/220,pz/220,61,3);
    const md=Math.hypot(px-MTN.x,pz-MTN.z);
    if(md<MTN.r*1.15&&md>MTN.r*0.62&&mountainH(px,pz)<3){ /* foot of the mountain: dense herbs */ }
    else if(dens>0.62) continue;
    const n=9+((hash2(p,25,437)*9)|0);
    for(let k=0;k<n;k++){
      const a=hash2(p*31+k,27,439)*TAU;
      const rad=Math.sqrt(hash2(p*17+k,29,443))*3.2;
      const x=px+Math.cos(a)*rad, z=pz+Math.sin(a)*rad;
      if(maskAt(roadMask,x/U,z/U)||maskAt(clearMask,x/U,z/U)) continue;
      HERBS.push({x:x,z:z,r:hash2(p*7+k,31,449)});
    }
  }
})();
const herbMesh=new T.InstancedMesh(herbGeo,herbMat,HERBS.length+2);
const flowerMesh=new T.InstancedMesh(flowerGeo,flowerMat,HERBS.length*3+8);
herbMesh.castShadow=false;herbMesh.receiveShadow=true;
flowerMesh.castShadow=false;
(function(){
  let hi=0, fi=0;
  for(const h of HERBS){
    const gy=groundH(h.x,h.z);
    const s=1.25+h.r*0.85;
    dummy.position.set(h.x,gy-0.03,h.z);
    dummy.rotation.set(0,h.r*TAU,0);
    dummy.scale.set(s,s*(0.85+h.r*0.4),s);
    dummy.updateMatrix();
    herbMesh.setMatrixAt(hi++,dummy.matrix);
    const v=hash2(h.x|0,h.z|0,29);
    col.setHSL(0.24+v*0.05,0.30,0.46+v*0.12);
    herbMesh.setColorAt(hi-1,col);
    /* three shiny pink flowers per herb */
    for(let k=0;k<2;k++){
      const a=h.r*TAU+k*2.1;
      const rr=0.10+h.r*0.10;
      dummy.position.set(h.x+Math.cos(a)*rr, gy+s*0.55+k*0.10, h.z+Math.sin(a)*rr);
      dummy.rotation.set((h.r-0.5)*0.7,a,(h.r-0.5)*0.7);
      const fs=(0.8+h.r*0.5)*(1-k*0.12);
      dummy.scale.set(fs,fs,fs);
      dummy.updateMatrix();
      flowerMesh.setMatrixAt(fi++,dummy.matrix);
      col.setHSL(0.93,0.55,0.62+h.r*0.12);
      flowerMesh.setColorAt(fi-1,col);
    }
  }
  herbMesh.count=hi;flowerMesh.count=fi;
  herbMesh.instanceMatrix.needsUpdate=true;flowerMesh.instanceMatrix.needsUpdate=true;
  if(herbMesh.instanceColor)herbMesh.instanceColor.needsUpdate=true;
  if(flowerMesh.instanceColor)flowerMesh.instanceColor.needsUpdate=true;
  herbMesh.frustumCulled=false;flowerMesh.frustumCulled=false;
  scene.add(herbMesh,flowerMesh);
})();
const texLeafC=ctex(leafClusterTex(53,140,168,90,760),1,1);
const texPine=ctex(pineSprayTex(61,88,132,80),1,1);

/* ---------- picture textures ---------- */
function paintLeaves(g,cx,cy,rx,ry,n,c1,c2,seed){
  const rnd=mulberry32(seed);
  for(let i=0;i<n;i++){
    const a=rnd()*TAU, rr=Math.pow(rnd(),0.55);
    const x=cx+Math.cos(a)*rx*rr, y=cy+Math.sin(a)*ry*rr;
    const sz=rx*0.045+rnd()*rx*0.055;
    const t=rnd();
    g.fillStyle=t<0.45?c1:(t<0.78?c2:'#2c4620');
    g.save();g.translate(x,y);g.rotate(rnd()*TAU);
    g.beginPath();
    g.moveTo(0,-sz);
    g.bezierCurveTo(sz*0.62,-sz*0.34, sz*0.58,sz*0.46, 0,sz);
    g.bezierCurveTo(-sz*0.58,sz*0.46, -sz*0.62,-sz*0.34, 0,-sz);
    g.fill();
    g.strokeStyle='rgba(255,255,255,0.10)';
    g.lineWidth=Math.max(0.7,sz*0.07);
    g.beginPath();g.moveTo(0,-sz*0.75);g.lineTo(0,sz*0.75);g.stroke();
    g.restore();
  }
}
function treePicture(seed,pine){
  const W=384,H=576,c=mkCanvas(W,H),g=c.getContext('2d');
  const rnd=mulberry32(seed);
  if(!pine){
    /* trunk with a couple of limbs */
    g.strokeStyle='#4a3625';g.lineCap='round';
    g.lineWidth=9;
    g.beginPath();g.moveTo(W/2,H);g.lineTo(W/2+3,H*0.52);g.stroke();
    g.lineWidth=8;
    g.beginPath();g.moveTo(W/2+2,H*0.66);g.lineTo(W/2-34,H*0.50);g.stroke();
    g.beginPath();g.moveTo(W/2+2,H*0.62);g.lineTo(W/2+36,H*0.46);g.stroke();
    g.lineWidth=6;
    g.beginPath();g.moveTo(W/2-34,H*0.50);g.lineTo(W/2-52,H*0.40);g.stroke();
    g.beginPath();g.moveTo(W/2+36,H*0.46);g.lineTo(W/2+54,H*0.36);g.stroke();
    /* canopy */
    paintLeaves(g,W/2,H*0.34,W*0.46,H*0.26,900,'#4c7f36','#65a046',seed+7);
    paintLeaves(g,W/2-W*0.18,H*0.42,W*0.26,H*0.15,380,'#447231','#578a3a',seed+11);
    paintLeaves(g,W/2+W*0.19,H*0.40,W*0.26,H*0.15,380,'#447231','#578a3a',seed+13);
    paintLeaves(g,W/2+W*0.02,H*0.22,W*0.30,H*0.13,300,'#5c9240','#74a84e',seed+17);
  }else{
    /* fir: tapered trunk with whorls of drooping needle sprays */
    const H2=H;
    g.strokeStyle='#4a3626';g.lineWidth=W*0.035;
    g.beginPath();g.moveTo(W/2,H2);g.lineTo(W/2,H2*0.06);g.stroke();
    g.strokeStyle='rgba(120,92,60,.35)';g.lineWidth=W*0.012;
    g.beginPath();g.moveTo(W/2-W*0.008,H2);g.lineTo(W/2-W*0.008,H2*0.06);g.stroke();
    const whorls=13;
    for(let k=0;k<whorls;k++){
      const t=k/(whorls-1);
      const y=H2*(0.10+t*0.80);
      const halfW=(1-t)*W*0.46+W*0.03;
      const droop=halfW*0.22;
      for(let s2=0;s2<2;s2++){
        const dir=s2?1:-1;
        const steps=Math.max(10,(halfW/2.2)|0);
        for(let i2=0;i2<steps;i2++){
          const u=i2/steps;
          const bx=W/2+dir*u*halfW;
          const by=y+droop*u*u;
          const len=W*0.055*(1-u*0.55)+Math.random()*W*0.02;
          const sh=0.55+Math.random()*0.45;
          g.strokeStyle='rgb('+((46*sh)|0)+','+((92*sh)|0)+','+((54*sh)|0)+')';
          g.lineWidth=1.1+Math.random()*1.4;
          g.beginPath();
          g.moveTo(bx,by);
          g.lineTo(bx+dir*len*0.55,by+len*0.85);
          g.stroke();
          g.beginPath();
          g.moveTo(bx,by);
          g.lineTo(bx+dir*len*0.2,by+len*0.95);
          g.stroke();
        }
      }
    }
    /* bright top tuft */
    for(let i2=0;i2<160;i2++){
      const a2=Math.random()*TAU, rr=Math.random()*W*0.12;
      const sh=0.7+Math.random()*0.3;
      g.strokeStyle='rgb('+((70*sh)|0)+','+((120*sh)|0)+','+((70*sh)|0)+')';
      g.lineWidth=1.2;
      g.beginPath();
      g.moveTo(W/2+Math.cos(a2)*rr,H2*0.12+Math.sin(a2)*rr);
      g.lineTo(W/2+Math.cos(a2)*(rr+W*0.04),H2*0.12+Math.sin(a2)*(rr+W*0.06));
      g.stroke();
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
function wellPicture(){
  const W=192,H=192,c=mkCanvas(W,H),g=c.getContext('2d');
  g.fillStyle='rgba(30,28,22,.25)';
  g.beginPath();g.ellipse(W/2,H*0.92,W*0.34,H*0.07,0,0,TAU);g.fill();
  g.fillStyle='#8f8878';
  g.beginPath();g.ellipse(W/2,H*0.74,W*0.30,H*0.13,0,0,TAU);g.fill();
  g.fillStyle='#6f8b93';
  g.beginPath();g.ellipse(W/2,H*0.73,W*0.22,H*0.09,0,0,TAU);g.fill();
  g.fillStyle='#8f8878';
  g.beginPath();g.ellipse(W/2,H*0.70,W*0.30,H*0.13,0,0,TAU);g.fill();
  g.fillStyle='#4c6a72';
  g.beginPath();g.ellipse(W/2,H*0.69,W*0.21,H*0.085,0,0,TAU);g.fill();
  g.strokeStyle='#6d4f30';g.lineWidth=7;g.lineCap='round';
  g.beginPath();g.moveTo(W*0.24,H*0.68);g.lineTo(W*0.24,H*0.30);g.stroke();
  g.beginPath();g.moveTo(W*0.76,H*0.68);g.lineTo(W*0.76,H*0.30);g.stroke();
  g.beginPath();g.moveTo(W*0.22,H*0.30);g.lineTo(W*0.78,H*0.30);g.stroke();
  g.strokeStyle='#8a6a44';g.lineWidth=4;
  g.beginPath();g.moveTo(W*0.5,H*0.30);g.lineTo(W*0.5,H*0.52);g.stroke();
  g.fillStyle='#7d5f3a';
  g.beginPath();g.moveTo(W*0.18,H*0.26);g.lineTo(W*0.5,H*0.12);g.lineTo(W*0.82,H*0.26);g.closePath();g.fill();
  return c;
}
const picWell=wellPicture();

/* ---------- angular cull: only 1.5x the FOV is drawn ---------- */
const CULL_UNI={value:1.15};
const PLAYER_XZ={value:new T.Vector2(0,0)};
const FAR_UNI={value:85};
let q_farSteps=85;
function farCullMaterial(mat){
  mat.onBeforeCompile=function(sh){
    sh.uniforms.uP=PLAYER_XZ;
    sh.uniforms.uFar=FAR_UNI;
    sh.vertexShader='uniform vec2 uP;\nuniform float uFar;\n'+sh.vertexShader.replace('#include <project_vertex>',
      ['#include <project_vertex>',
       '#ifdef USE_INSTANCING',
       'if(length(instanceMatrix[3].xz - uP) > uFar) gl_Position = vec4(2.0,2.0,2.0,1.0);',
       '#endif'].join('\n'));
  };
  mat.customProgramCacheKey=function(){return 'farinst';};
  return mat;
}
function updateCullAngle(){
  const halfV=camera.fov*Math.PI/180/2;
  const halfH=Math.atan(Math.tan(halfV)*camera.aspect);
  CULL_UNI.value=halfH*1.5;
}

/* ---------- billboard material: the picture always faces you ---------- */
function pictureGeo(){
  const pos=[],uv=[],idx=[];
  for(let k=0;k<2;k++){
    const a=k*Math.PI/2;
    const dx=Math.cos(a)*0.5, dz=Math.sin(a)*0.5;
    const b=k*4;
    pos.push(-dx,-0.5,-dz,  dx,-0.5,dz,  dx,0.5,dz,  -dx,0.5,-dz);
    uv.push(0,0, 1,0, 1,1, 0,1);
    idx.push(b,b+1,b+2, b,b+2,b+3);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
const PIC_GEO=pictureGeo();
function billboardMat(tex){
  /* a fixed picture: it never turns with the camera, it only fades with fog */
  const m=new T.MeshBasicMaterial({map:tex,alphaTest:0.44,side:T.DoubleSide,fog:true});
  m.onBeforeCompile=function(sh){
    sh.uniforms.uCull=CULL_UNI;
    sh.vertexShader='uniform float uCull;\n'+sh.vertexShader.replace('#include <project_vertex>',
      ['#include <project_vertex>',
       'if(abs(atan(mvPosition.x, -mvPosition.z)) > uCull) gl_Position = vec4(2.0,2.0,2.0,1.0);'
      ].join('\n'));
  };
  m.customProgramCacheKey=function(){return 'piccull';};
  return farCullMaterial(m);
}
function pictureMesh(tex,cap){
  const m=new T.InstancedMesh(PIC_GEO,billboardMat(tex),Math.max(1,cap));
  m.frustumCulled=false;
  m.castShadow=false;
  m.receiveShadow=false;
  m.count=0;
  scene.add(m);
  return m;
}

/* ---------- far pictures: every tree, hut and prop ---------- */
/* ---------- fir branch spray texture (stem + needles both sides) ---------- */
function firBranchTex(seed){
  const W=512,H=128,c=mkCanvas(W,H),g=c.getContext('2d');
  const rnd=mulberry32(seed);
  const cy=H/2;
  g.lineCap='round';
  g.strokeStyle='#5b4833';g.lineWidth=6;
  g.beginPath();g.moveTo(0,cy);g.lineTo(W-6,cy);g.stroke();
  for(let x=8;x<W-12;x+=5){
    const L=H*0.46*(0.30+0.70*Math.sin(Math.PI*Math.min(1,x/W*1.06+0.05)));
    for(const sd of [-1,1]){
      const ang=0.55+rnd()*0.32;
      const tx=x+Math.cos(ang)*L*0.95, ty=cy+sd*Math.sin(ang)*L;
      const gr=g.createLinearGradient(x,cy,tx,ty);
      gr.addColorStop(0,'#2c6a35');
      gr.addColorStop(1,'hsl('+(96+rnd()*26)+',58%,'+(38+rnd()*20)+'%)');
      g.strokeStyle=gr;
      g.lineWidth=2.6+rnd()*1.7;
      g.beginPath();g.moveTo(x,cy);g.lineTo(tx,ty);g.stroke();
    }
  }
  return c;
}
const texFirBranch=ctex(firBranchTex(31),1,1);

/* fir: whorls of drooping needle branches around a tapered trunk */
function firGeo(seed,whorls,branches){
  const rnd=mulberry32(seed);
  const pos=[],uv=[],idx=[];
  for(let w=0;w<whorls;w++){
    const t=w/(whorls-1);
    const y=0.97-t*0.87;
    const len=0.13+0.87*Math.pow(t,0.75);
    for(let i=0;i<branches;i++){
      const ang=i/branches*TAU+w*0.95+rnd()*0.25;
      const ca=Math.cos(ang), sa=Math.sin(ang);
      const droop=len*0.40;
      const px=-sa*0.165, pz=ca*0.165;
      const x0=ca*0.035, z0=sa*0.035;
      const x1=ca*len, z1=sa*len;
      const base=pos.length/3;
      pos.push(x0-px,y,z0-pz,  x0+px,y,z0+pz,  x1+px,y-droop,z1+pz,  x1-px,y-droop,z1-pz);
      uv.push(0,0, 0,1, 1,1, 1,0);
      idx.push(base,base+1,base+2, base,base+2,base+3);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/* broadleaf: leaf cards arranged in a ring around the crown */
function canopyGeo(seed,n){
  const rnd=mulberry32(seed);
  const pos=[],uv=[],idx=[];
  const m=new T.Matrix4(), tM=new T.Matrix4(), v=new T.Vector3();
  for(let i=0;i<n;i++){
    const ang=i/n*TAU+rnd()*0.35;
    const rad=0.18+rnd()*0.20;
    const cy=0.45+(rnd()-0.5)*0.30;
    const sz=0.58+rnd()*0.30;
    const tilt=(rnd()-0.5)*0.85;
    m.makeRotationY(-ang+Math.PI/2);
    tM.makeRotationX(tilt);
    m.multiply(tM);
    m.setPosition(Math.cos(ang)*rad,cy,Math.sin(ang)*rad);
    const base=pos.length/3;
    const corners=[[-0.5,-0.5],[0.5,-0.5],[0.5,0.5],[-0.5,0.5]];
    for(let k=0;k<4;k++){
      v.set(corners[k][0]*sz,corners[k][1]*sz,0).applyMatrix4(m);
      pos.push(v.x,v.y,v.z);
    }
    uv.push(0,0, 1,0, 1,1, 0,1);
    idx.push(base,base+1,base+2, base,base+2,base+3);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

let nBroad=0,nPine=0,nBush=0,nDead=0;
for(const t of trees){
  if(t.type===0||t.type===4)nBroad++;
  else if(t.type===1)nPine++;
  else if(t.type===3||t.type===4)nDead++;
  else nBush++;
}

const trunkGeo3=new T.CylinderGeometry(0.10,0.26,1,5,1);
trunkGeo3.translate(0,0.5,0);
const trunkMat3=farCullMaterial(new T.MeshStandardMaterial({color:0x6a5038,roughness:0.95,metalness:0.0,map:texWood}));

const leafMat3=farCullMaterial(new T.MeshStandardMaterial({map:texLeafA,alphaTest:0.42,side:T.DoubleSide,roughness:0.92,metalness:0.0}));
const leafMat3b=farCullMaterial(new T.MeshStandardMaterial({map:texLeafB,alphaTest:0.42,side:T.DoubleSide,roughness:0.92,metalness:0.0}));
const leafMat3c=farCullMaterial(new T.MeshStandardMaterial({map:texLeafC,alphaTest:0.42,side:T.DoubleSide,roughness:0.92,metalness:0.0}));
const firMat3=farCullMaterial(new T.MeshStandardMaterial({map:texLeafB,alphaTest:0.42,side:T.DoubleSide,roughness:0.94,metalness:0.0}));

const canopyGeos=[canopyGeo(11,10),canopyGeo(23,10),canopyGeo(37,10)];
function ringCardsGeo(n){
  const pos=[],uv=[],idx=[];
  for(let k=0;k<n;k++){
    const a=k/n*Math.PI;
    const dx=Math.cos(a)*0.5, dz=Math.sin(a)*0.5;
    const b=k*4;
    pos.push(-dx,-0.5,-dz,  dx,-0.5,dz,  dx,0.5,dz,  -dx,0.5,-dz);
    uv.push(0,0, 1,0, 1,1, 0,1);
    idx.push(b,b+1,b+2, b,b+2,b+3);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
const firRingGeo=ringCardsGeo(6);
const firGeos=[canopyGeos[1],canopyGeos[2]];

const trunkMesh3=new T.InstancedMesh(trunkGeo3,trunkMat3,trees.length);
const leafMeshes3=[
  new T.InstancedMesh(canopyGeos[0],leafMat3,nBroad+4),
  new T.InstancedMesh(canopyGeos[1],leafMat3b,nBroad+4),
  new T.InstancedMesh(canopyGeos[2],leafMat3c,nBroad+4)
];
const firMeshes=[
  new T.InstancedMesh(firGeos[0],firMat3,nPine+4),
  new T.InstancedMesh(firGeos[1],firMat3,nPine+4)
];
const bushMesh3=new T.InstancedMesh(canopyGeos[1],leafMat3b,nBush+4);
const goldMat3=farCullMaterial(new T.MeshStandardMaterial({
  map:texLeafC,alphaTest:0.42,side:T.DoubleSide,roughness:0.55,metalness:0.25,
  emissive:0x3a2a06,emissiveIntensity:0.35
}));
const deadMesh3=new T.InstancedMesh(trunkGeo3,trunkMat3,nDead+8);
deadMesh3.castShadow=true;
trunkMesh3.castShadow=true;trunkMesh3.receiveShadow=true;
for(const m of leafMeshes3){m.castShadow=true;m.receiveShadow=true;}
for(const m of firMeshes){m.castShadow=true;m.receiveShadow=true;}
bushMesh3.castShadow=true;

const farHut=pictureMesh(ctex(picHut,1,1),80);
const farStone=pictureMesh(ctex(picStone,1,1),24);
const farLantern=pictureMesh(ctex(picLantern,1,1),16);

function sanctumPicture(){
  const W=512,H=320,c=mkCanvas(W,H),g=c.getContext('2d');
  /* terrace */
  g.fillStyle='#8f8266';g.fillRect(0,H*0.82,W,H*0.18);
  g.fillStyle='#c2b18d';g.fillRect(W*0.06,H*0.80,W*0.88,H*0.06);
  /* hall */
  g.fillStyle='#cbb896';g.fillRect(W*0.16,H*0.44,W*0.68,H*0.38);
  g.fillStyle='#b8a482';g.fillRect(W*0.16,H*0.44,W*0.68,H*0.04);
  /* roof */
  g.fillStyle='#8a6a35';
  g.beginPath();
  g.moveTo(W*0.10,H*0.46);g.lineTo(W*0.34,H*0.16);g.lineTo(W*0.66,H*0.16);
  g.lineTo(W*0.90,H*0.46);g.closePath();g.fill();
  g.fillStyle='#9d7a3f';
  g.beginPath();
  g.moveTo(W*0.10,H*0.46);g.lineTo(W*0.34,H*0.16);g.lineTo(W*0.50,H*0.16);
  g.lineTo(W*0.50,H*0.46);g.closePath();g.fill();
  g.strokeStyle='rgba(60,44,20,.45)';g.lineWidth=2;
  for(let i=0;i<14;i++){
    g.beginPath();g.moveTo(W*0.5,H*0.17);g.lineTo(W*0.10+i*W*0.06,H*0.45);g.stroke();
  }
  /* verandah + door */
  g.fillStyle='#b5a586';g.fillRect(W*0.16,H*0.66,W*0.68,H*0.16);
  g.fillStyle='#2a221a';
  g.beginPath();
  g.moveTo(W*0.44,H*0.82);g.lineTo(W*0.44,H*0.62);
  g.quadraticCurveTo(W*0.50,H*0.55,W*0.56,H*0.62);
  g.lineTo(W*0.56,H*0.82);g.closePath();g.fill();
  g.fillStyle='#2a221a';
  g.fillRect(W*0.28,H*0.58,W*0.08,H*0.07);
  g.fillRect(W*0.64,H*0.58,W*0.08,H*0.07);
  /* columns */
  g.fillStyle='#d8cdb2';
  for(let i=0;i<6;i++) g.fillRect(W*0.20+i*W*0.12,H*0.62,W*0.018,H*0.20);
  return c;
}
const picSanctum=sanctumPicture();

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

function buildTrees(density){
  const li=[0,0,0], fi=[0,0];
  let ti=0, bi=0, di=0;
  for(const t of trees){
    if(density<0.999 && hash2((t.x*7)|0,(t.y*7)|0,777)>density) continue;
    const gy=groundH(t.x,t.y);
    const isPine=t.type===1, isBush=t.type===2;
    const hgt=isPine?(9+t.r*0.85):(isBush?1.7:(7+t.r*0.72));
    const tr=0.10+t.r*0.016;
    const ry=hash2(t.x|0,t.y|0,11)*TAU;

    if(!isBush){
      dummy.position.set(t.x,gy-0.1,t.y);
      dummy.rotation.set(0,ry,0);
      dummy.scale.set(tr*2.2,hgt*0.72,tr*2.2);
      dummy.updateMatrix();
      trunkMesh3.setMatrixAt(ti++,dummy.matrix);
    }

    if(t.type===3){
      /* dried, broken tree: bare trunk, a couple of stubs, no crown */
      dummy.position.set(t.x,gy-0.1,t.y);
      dummy.rotation.set(0.05,ry,0.04);
      dummy.scale.set(tr*2.6,hgt*0.72,tr*2.6);
      dummy.updateMatrix();
      deadMesh3.setMatrixAt(di++,dummy.matrix);
      continue;
    }
    if(t.type===4){
      /* fallen tree: the trunk lies on the ground */
      const len=hgt*0.55;
      dummy.position.set(t.x,gy+tr*2.2,t.y);
      dummy.rotation.set(0,ry,Math.PI/2);
      dummy.scale.set(tr*2.6,len,tr*2.6);
      dummy.updateMatrix();
      deadMesh3.setMatrixAt(di++,dummy.matrix);
      continue;
    }
    if(isPine){
      const k=(hash2(t.x|0,t.y|0,41)*2)|0;
      const mesh=firMeshes[k];
      const rad=t.r*0.62+0.9;
      dummy.position.set(t.x,gy+hgt*0.10,t.y);
      dummy.rotation.set(0,ry,0);
      dummy.scale.set(rad,hgt*0.90,rad);
      dummy.updateMatrix();
      mesh.setMatrixAt(fi[k],dummy.matrix);
      const v=hash2(t.x|0,t.y|0,37);
      col.setHSL(0.305+v*0.05,0.30+v*0.16,0.30+v*0.14);
      mesh.setColorAt(fi[k],col);
      fi[k]++;
    }else{
      const k=isBush?1:((hash2(t.x|0,t.y|0,29)*3)|0);
      const mesh=isBush?bushMesh3:leafMeshes3[k];
      const SPECIES=t.sp||0;
      const rad=isBush?(t.r*0.55):(t.r*0.85+1.2);
      const chh=isBush?(t.r*0.7):(hgt*0.78);
      dummy.position.set(t.x,gy+(isBush?0:hgt*0.16),t.y);
      dummy.rotation.set(0,ry,0);
      dummy.scale.set(rad,chh,rad);
      dummy.updateMatrix();
      if(isBush){
        mesh.setMatrixAt(bi,dummy.matrix);
        const v=hash2(t.x|0,t.y|0,43);
        col.setHSL(0.235+v*0.07,0.30,0.42+v*0.12);
        mesh.setColorAt(bi,col);
        bi++;
      }else{
        mesh.setMatrixAt(li[k],dummy.matrix);
        const v=hash2(t.x|0,t.y|0,29);
        if(SPECIES===1) col.setHSL(0.09+v*0.04,0.55,0.46+v*0.10);      /* fruit: warm orange */
        else if(SPECIES===2) col.setHSL(0.20+v*0.03,0.45,0.48+v*0.10);  /* vegetable: fresh green */
        else if(SPECIES===3) col.setHSL(0.15+v*0.03,0.38,0.56+v*0.10);  /* jadi-buti: pale */
        else if(SPECIES===4) col.setHSL(0.36+v*0.03,0.40,0.30+v*0.10);  /* neem: deep blue-green */
        else col.setHSL(0.245+v*0.055,0.22+v*0.16,0.46+v*0.16);
        mesh.setColorAt(li[k],col);
        li[k]++;
      }
    }
  }
  trunkMesh3.count=ti;
  for(let k=0;k<3;k++) leafMeshes3[k].count=li[k];
  for(let k=0;k<2;k++) firMeshes[k].count=fi[k];
  bushMesh3.count=bi;
  deadMesh3.count=di;
  for(const m of [trunkMesh3,bushMesh3,deadMesh3].concat(leafMeshes3,firMeshes)){
    m.instanceMatrix.needsUpdate=true;
    if(m.instanceColor)m.instanceColor.needsUpdate=true;
    m.frustumCulled=false;
  }
}
buildTrees(1);
for(const m of [trunkMesh3,bushMesh3,deadMesh3].concat(leafMeshes3,firMeshes)) scene.add(m);


/* huts */
{
  const hutList=props.filter(function(p){return p.kind==='hut';});
  let i=0;
  for(const h of hutList){
    const gy=groundH(h.x,h.y);
    const hh=h.s*3.0*2.5, w=hh;
    lodDummy.position.set(h.x,gy+hh*0.5,h.y);
    lodDummy.rotation.set(0,hash2(h.x|0,h.y|0,93)*Math.PI,0);
    lodDummy.scale.set(w,hh,w);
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
    lodDummy.rotation.set(0,hash2(s.x|0,s.y|0,95)*Math.PI,0);
    lodDummy.scale.set(hh*0.62,hh,hh*0.62);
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
    lodDummy.rotation.set(0,hash2(l.x|0,l.y|0,97)*Math.PI,0);
    lodDummy.scale.set(3.8*0.43,3.8,3.8*0.43);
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
    lodDummy.rotation.set(0,hash2(c.x|0,c.z|0,99)*Math.PI,0);
    lodDummy.scale.set(1.5,1.4,1.5);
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
const nearTrunkMat=new T.MeshStandardMaterial({color:0x6a5238,roughness:0.95,metalness:0.0,map:texWood});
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
  if(o.prefab){o.prefab.visible=true;return o.prefab;}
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
const LOD_MAX_R=70;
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
  /* measurement only: the picture of an object never changes.
     Solidity and use are decided by distance in nearestSolid(). */
  lodQuery(px,pz,NEAR_M,lodBuf);
  LOD_STATS.near=lodBuf.length;
}
const LOD_STATS={near:0};

/* --- grass ring that follows the player --- */
const GRASS_N=120, GRASS_SPACING=0.52, GRASS_R=GRASS_N*GRASS_SPACING*0.5;
function crossedPlanes(w,h){
  const g=new T.BufferGeometry();
  const hw=w/2;
  const pos=new Float32Array([
    -hw,0,0,  hw,0,0,  hw,h,0,  -hw,h,0,
    0,0,-hw,  0,0,hw,  0,h,hw,   0,h,-hw
  ]);
  const uv=new Float32Array([0,0, 1,0, 1,1, 0,1, 0,0, 1,0, 1,1, 0,1]);
  const idx=[0,1,2, 0,2,3, 4,5,6, 4,6,7];
  g.setAttribute('position',new T.BufferAttribute(pos,3));
  g.setAttribute('uv',new T.BufferAttribute(uv,2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
function grassTuftGeo(w,h){
  const pos=[],uv=[],idx=[];
  for(let k=0;k<3;k++){
    const a=k/3*Math.PI;
    const dx=Math.cos(a)*w/2, dz=Math.sin(a)*w/2;
    const b=k*4;
    pos.push(-dx,0,-dz,  dx,0,dz,  dx,h,dz,  -dx,h,-dz);
    uv.push(0,0, 1,0, 1,1, 0,1);
    idx.push(b,b+1,b+2, b,b+2,b+3);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
const grassGeo=grassTuftGeo(0.52,0.50);
const grassMat=farCullMaterial(new T.MeshStandardMaterial({
  map:texBlade,alphaTest:0.40,transparent:false,side:T.DoubleSide,
  roughness:0.95,metalness:0.0,color:0xffffff
}));
let grassShader=null;
const GRASS_PLAYER={value:new T.Vector2(0,0)};
const GRASS_ANIM={value:1};
grassMat.onBeforeCompile=function(sh){
  sh.uniforms.uTime={value:0};
  sh.uniforms.uCull=CULL_UNI;
  sh.uniforms.uPlayer=GRASS_PLAYER;
  sh.uniforms.uAnim=GRASS_ANIM;
  sh.vertexShader='uniform float uTime;\nuniform float uCull;\nuniform vec2 uPlayer;\nuniform float uAnim;\n'+sh.vertexShader.replace('#include <begin_vertex>',
    ['#include <begin_vertex>',
     /* only grass within 5 coordinates (2.5 m) of the player moves */
     'float nearPlayer = step(length(instanceMatrix[3].xz - uPlayer), 5.0);',
     'float sway = sin(uTime*1.7 + instanceMatrix[3][0]*0.8 + instanceMatrix[3][2]*0.55) * nearPlayer * uAnim;',
     'float bend = max(0.0, position.y) * 0.34;',
     'transformed.x += sway * bend;',
     'transformed.z += cos(uTime*1.3 + instanceMatrix[3][0]*0.6 + instanceMatrix[3][2]*0.9) * bend * 0.6 * nearPlayer;'
    ].join('\n')).replace('#include <project_vertex>',
    ['#include <project_vertex>',
     'if(abs(atan(mvPosition.x, -mvPosition.z)) > uCull) gl_Position = vec4(2.0,2.0,2.0,1.0);'
    ].join('\n'));
  grassShader=sh;
};
grassMat.customProgramCacheKey=function(){return 'grasswind';};
const GRASS_CHUNK=25;                       // metres per cached tile
const GRASS_STEP=0.85;                      // blade spacing inside a tile
const GRASS_LOAD_R=4;                       // tiles kept around the player (+-100 m = 200 steps)
const GRASS_PER=Math.floor(GRASS_CHUNK/GRASS_STEP);
const grassChunks=new Map();
const grassQueue=[];
let grassStep=1;

function grassTileMasked(x,z){
  if(maskAt(roadMask,x/U,z/U)) return true;
  if(Math.hypot(x-SX,z-SY)<142) return true;
  for(let i=0;i<villages.length;i++){
    const v=villages[i];
    if(Math.hypot(x-v.x,z-v.y)<v.r*0.42) return true;
  }
  return false;
}

function buildGrassTile(cx,cz,ring){
  const cap=GRASS_PER*GRASS_PER;
  /* outer tiles are built sparser: they are half-lost in fog anyway */
  const step=ring>2?2:1;
  const mesh=new T.InstancedMesh(grassGeo,grassMat,cap);
  mesh.frustumCulled=false;
  mesh.receiveShadow=true;
  const x0=cx*GRASS_CHUNK, z0=cz*GRASS_CHUNK;
  let i=0;
  for(let a=0;a<GRASS_PER;a+=step){
    for(let b=0;b<GRASS_PER;b+=step){
      const wx=x0+a*GRASS_STEP;
      const wz=z0+b*GRASS_STEP;
      const h1=hash2(Math.round(wx*8),Math.round(wz*8),911);
      const h2=hash2(Math.round(wx*8),Math.round(wz*8),913);
      const ox=wx+(h1-0.5)*GRASS_STEP*1.4;
      const oz=wz+(h2-0.5)*GRASS_STEP*1.4;
      if(grassTileMasked(ox,oz)) continue;
      const sc=(0.55+h1*0.45)*(0.85+h2*0.35);
      dummy.position.set(ox,groundH(ox,oz)-0.05,oz);
      dummy.rotation.set(0,h2*TAU,0);
      dummy.scale.set(sc,sc,sc);
      dummy.updateMatrix();
      mesh.setMatrixAt(i,dummy.matrix);
      col.setHSL(0.20+h1*0.07,0.30+h2*0.18,0.50+h1*0.22);
      mesh.setColorAt(i,col);
      i++;
    }
  }
  mesh.count=i;
  mesh.instanceMatrix.needsUpdate=true;
  if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
  scene.add(mesh);
  return mesh;
}

function updateGrass(px,pz,immediate){
  const cx=Math.floor(px/GRASS_CHUNK);
  const cz=Math.floor(pz/GRASS_CHUNK);
  /* unload anything past the limit */
  grassChunks.forEach(function(mesh,key){
    const parts=key.split(',');
    const kx=+parts[0], kz=+parts[1];
    if(Math.abs(kx-cx)>GRASS_LOAD_R+1||Math.abs(kz-cz)>GRASS_LOAD_R+1){
      scene.remove(mesh);
      mesh.dispose();
      grassChunks.delete(key);
    }
  });
  /* queue missing tiles from the centre outwards so the ground under you fills first */
  for(let r=0;r<=GRASS_LOAD_R;r++){
    for(let dz=-r;dz<=r;dz++){
      for(let dx=-r;dx<=r;dx++){
        if(Math.max(Math.abs(dx),Math.abs(dz))!==r) continue;
        const k=(cx+dx)+','+(cz+dz);
        if(!grassChunks.has(k)&&grassQueue.indexOf(k)<0) grassQueue.push(k);
      }
    }
  }
  let built=0;
  const budget=immediate?9999:6;
  while(grassQueue.length&&built<budget){
    const k=grassQueue.shift();
    if(grassChunks.has(k)) continue;
    const parts=k.split(',');
    grassChunks.set(k,buildGrassTile(+parts[0],+parts[1],Math.max(Math.abs(+parts[0]-cx),Math.abs(+parts[1]-cz))));
    built++;
  }
}

/* village ground */
{
  const cc=mkCanvas(256,256),cg=cc.getContext('2d');
  const rg2=cg.createRadialGradient(128,128,10,128,128,128);
  rg2.addColorStop(0,'rgba(150,126,84,0.85)');
  rg2.addColorStop(0.55,'rgba(146,122,82,0.62)');
  rg2.addColorStop(0.85,'rgba(140,118,80,0.30)');
  rg2.addColorStop(1,'rgba(140,118,80,0)');
  cg.fillStyle=rg2;cg.fillRect(0,0,256,256);
  const vt=new T.CanvasTexture(cc);vt.colorSpace=T.SRGBColorSpace;
  const vg=new T.CircleGeometry(1,40);
  const vm=new T.MeshStandardMaterial({color:0xffffff,map:vt,transparent:true,roughness:0.97,depthWrite:false});
  for(const v of villages){
    const m=new T.Mesh(vg,vm);
    m.rotation.x=-Math.PI/2;
    m.scale.set(v.r*0.55,v.r*0.55,1);
    m.position.set(v.x,0.05,v.y);
    m.receiveShadow=true;
    scene.add(m);
  }
}

/* wells & fire pits */
const wellGeo=new T.CylinderGeometry(1.1,1.2,1.0,12);
const wellMat=new T.MeshStandardMaterial({color:0x8f8878,roughness:0.9,map:texStone});
const wellGroups=[];
for(const p of props){
  if(p.kind!=='well')continue;
  const gy=groundH(p.x,p.y);
  const wg=new T.Group();
  wg.position.set(p.x,gy,p.y);
  const w=new T.Mesh(wellGeo,wellMat);
  w.position.y=0.5;w.castShadow=true;w.receiveShadow=true;
  wg.add(w);
  scene.add(wg);
  wellGroups.push({x:p.x,z:p.y,gh:gy,group:wg});
  const water=new T.Mesh(new T.CircleGeometry(0.95,16),
    new T.MeshStandardMaterial({color:0x2f5666,roughness:0.18,metalness:0.0,envMapIntensity:1.2}));
  water.rotation.x=-Math.PI/2;water.position.y=1.02;
  water.userData.water=true;
  wg.add(water);
}

/* ponds */
for(const p of ponds){
  const g=new T.CircleGeometry(1,40);
  const m=new T.MeshStandardMaterial({
    color:0x33545f,roughness:0.16,metalness:0.05,
    envMapIntensity:1.35,transparent:true,opacity:0.94
  });
  const w=new T.Mesh(g,m);
  w.rotation.x=-Math.PI/2;
  w.rotation.z=p.rot;
  w.scale.set(p.rx,p.ry,1);
  w.position.set(p.x,0.12,p.y);
  w.userData.water=true;
  scene.add(w);
}

/* ==========================================================
   8. THE OLD SANCTUM
   ========================================================== */
const sanctum=new T.Group();
sanctum.position.set(SX,0,SY);
scene.add(sanctum);

const matStoneS=new T.MeshStandardMaterial({color:0xc2b18d,roughness:0.85,metalness:0.02,map:texStone});
const matStoneD=new T.MeshStandardMaterial({color:0x8f8266,roughness:0.92,metalness:0.02,map:texStone});
const matThatch=new T.MeshStandardMaterial({color:0x8a6a35,roughness:0.92,map:texThatch,side:T.DoubleSide});
const matWoodS=new T.MeshStandardMaterial({color:0x6a4d2c,roughness:0.8,map:texWood});
const matDark=new T.MeshStandardMaterial({color:0x1c1710,roughness:0.95});
const matMetalRing=new T.MeshStandardMaterial({color:0xb9a05e,roughness:0.35,metalness:0.9});
const matStonePave=new T.MeshStandardMaterial({color:0xcfc0a0,roughness:0.9,map:texStone});

/* courtyard */
{
  const ct=texStone.clone();ct.needsUpdate=true;ct.repeat.set(46,46);
  const c=new T.Mesh(new T.CircleGeometry(134,64),
    new T.MeshStandardMaterial({color:0xc9bb9a,roughness:0.93,map:ct}));
  c.rotation.x=-Math.PI/2;c.position.y=0.055;c.receiveShadow=true;
  sanctum.add(c);
  /* paved ring of set stones */
  const pg=new T.BoxGeometry(3.2,0.16,2.0);
  const pm=new T.InstancedMesh(pg,matStoneD,132);
  pm.receiveShadow=true;
  let pi2=0;
  for(let i=0;i<132;i++){
    const a=i/132*TAU;
    dummy.position.set(Math.cos(a)*118,0.09,Math.sin(a)*118);
    dummy.rotation.set(0,-a,0);
    dummy.scale.set(1,1,1);
    dummy.updateMatrix();
    pm.setMatrixAt(pi2++,dummy.matrix);
  }
  pm.instanceMatrix.needsUpdate=true;
  sanctum.add(pm);
  /* four approach paths */
  for(let i=0;i<4;i++){
    const a=i*Math.PI/2;
    const p2=new T.Mesh(new T.BoxGeometry(17,0.03,86),matStonePave);
    p2.position.set(Math.cos(a)*80,0.068,Math.sin(a)*80);
    p2.rotation.y=-a;
    p2.receiveShadow=true;
    sanctum.add(p2);
  }
}
/* terrace rings */
const ringH=[0.5,0.45,0.45];
let ringY=0.05;
[88,79,70].forEach((r,i)=>{
  const m=new T.Mesh(new T.CylinderGeometry(r,r,ringH[i],64),i%2?matStoneS:matStoneD);
  m.position.y=ringY+ringH[i]/2;m.receiveShadow=true;m.castShadow=true;
  sanctum.add(m);ringY+=ringH[i];
});
const platformY=ringY;
/* octagon platform */
{
  const m=new T.Mesh(new T.CylinderGeometry(62,62,0.6,8),matStoneS);
  m.position.y=platformY+0.3;m.receiveShadow=true;m.castShadow=true;
  sanctum.add(m);
}
const floorY=platformY+0.6;

/* --- the hall: an ancient holy house of stone and thatch --- */
const HALL_W=64,HALL_D=46,HALL_H=8.5;
{
  /* plinth */
  const plinth=new T.Mesh(new T.BoxGeometry(HALL_W+3,1.4,HALL_D+3),matStoneD);
  plinth.position.set(0,floorY+0.7,-4);
  plinth.castShadow=true;plinth.receiveShadow=true;
  sanctum.add(plinth);

  /* walls */
  const walls=new T.Mesh(new T.BoxGeometry(HALL_W,HALL_H,HALL_D),matStoneS);
  walls.position.set(0,floorY+1.4+HALL_H/2,-4);
  walls.castShadow=true;walls.receiveShadow=true;
  sanctum.add(walls);

  /* wall course bands for a hand-built look */
  for(let i=1;i<3;i++){
    const band=new T.Mesh(new T.BoxGeometry(HALL_W+0.5,0.28,HALL_D+0.5),matStoneD);
    band.position.set(0,floorY+1.4+HALL_H*i/3,-4);
    sanctum.add(band);
  }

  /* steep hip roof */
  const bx=HALL_W/2+4.5, bz=HALL_D/2+4.5, by=floorY+1.4+HALL_H+0.2;
  const rx2=HALL_W*0.16, ry2=by+12.5;
  const p=[
    [-bx,by,-bz],[bx,by,-bz],[bx,by,bz],[-bx,by,bz],
    [-rx2,ry2,0],[rx2,ry2,0]
  ];
  const faces=[[0,1,5],[0,5,4],[2,3,4],[2,4,5],[1,2,5],[3,0,4]];
  const pos=[],uv=[];
  for(const f of faces){
    for(const vi of f){
      pos.push(p[vi][0],p[vi][1],p[vi][2]);
      uv.push((p[vi][0]+bx)/(bx*2)*3.2,(p[vi][2]+bz)/(bz*2)*2.4);
    }
  }
  const rg=new T.BufferGeometry();
  rg.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  rg.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  rg.computeVertexNormals();
  const roof=new T.Mesh(rg,matThatch);
  roof.position.z=-4;
  roof.castShadow=true;roof.receiveShadow=true;
  sanctum.add(roof);

  /* ridge beam + finial ring */
  const ridge=new T.Mesh(new T.CylinderGeometry(0.42,0.42,rx2*2+2,8),matWoodS);
  ridge.rotation.z=Math.PI/2;
  ridge.position.set(0,ry2+0.1,-4);
  ridge.castShadow=true;
  sanctum.add(ridge);
  const finial=new T.Mesh(new T.TorusGeometry(1.0,0.22,8,20),matMetalRing);
  finial.position.set(0,ry2+1.6,-4);
  finial.rotation.y=Math.PI/2;
  sanctum.add(finial);

  /* verandah: platform, steps, columns */
  const ver=new T.Mesh(new T.BoxGeometry(HALL_W,1.4,10),matStoneD);
  ver.position.set(0,floorY+0.7,HALL_D/2+2);
  ver.castShadow=true;ver.receiveShadow=true;
  sanctum.add(ver);
  for(let i=0;i<3;i++){
    const step=new T.Mesh(new T.BoxGeometry(HALL_W-2-i*4,0.35,1.6),matStoneS);
    step.position.set(0,floorY+0.18+i*0.0,HALL_D/2+7+i*1.6);
    step.receiveShadow=true;step.castShadow=true;
    sanctum.add(step);
  }
  for(let i=0;i<6;i++){
    const x=-HALL_W/2+7+i*((HALL_W-14)/5);
    const col2=new T.Mesh(new T.CylinderGeometry(0.62,0.72,HALL_H-0.6,12),matStoneS);
    col2.position.set(x,floorY+1.4+(HALL_H-0.6)/2,HALL_D/2+6);
    col2.castShadow=true;col2.receiveShadow=true;
    sanctum.add(col2);
    const cap=new T.Mesh(new T.BoxGeometry(1.7,0.4,1.7),matStoneD);
    cap.position.set(x,floorY+1.4+HALL_H-0.6,HALL_D/2+6);
    sanctum.add(cap);
  }

  /* doorway */
  const frame=new T.Mesh(new T.BoxGeometry(9.6,7.0,0.9),matWoodS);
  frame.position.set(0,floorY+4.4,HALL_D/2-2.6);
  frame.castShadow=true;
  sanctum.add(frame);
  const door=new T.Mesh(new T.BoxGeometry(7.6,6.2,0.6),matDark);
  door.position.set(0,floorY+4.0,HALL_D/2-2.2);
  sanctum.add(door);

  /* windows */
  for(const sx of [-21,21]){
    const win=new T.Mesh(new T.BoxGeometry(3.4,2.6,0.6),matDark);
    win.position.set(sx,floorY+5.2,HALL_D/2-2.4);
    sanctum.add(win);
    const sill=new T.Mesh(new T.BoxGeometry(4.2,0.35,0.9),matStoneD);
    sill.position.set(sx,floorY+3.8,HALL_D/2-2.3);
    sanctum.add(sill);
  }

  /* two small side houses */
  for(const sx of [-1,1]){
    const hx=sx*52;
    const b2=new T.Mesh(new T.BoxGeometry(14,5.5,11),matStoneS);
    b2.position.set(hx,floorY+2.75,4);
    b2.castShadow=true;b2.receiveShadow=true;
    sanctum.add(b2);
    const r2=new T.Mesh(new T.ConeGeometry(11,7.5,4),matThatch);
    r2.rotation.y=Math.PI/4;
    r2.position.set(hx,floorY+9.0,4);
    r2.castShadow=true;
    sanctum.add(r2);
  }
}
/* ring wall with four gates */
{
  const R=136,blocks=64;
  const wg=new T.BoxGeometry(2.2,2.0,1.0);
  const wallMesh=new T.InstancedMesh(wg,matStoneD,blocks);
  wallMesh.castShadow=true;wallMesh.receiveShadow=true;
  let n=0;
  for(let i=0;i<blocks;i++){
    const a=i/blocks*TAU;
    const deg=(a%(Math.PI/2));
    if(deg<0.22||deg>Math.PI/2-0.22) continue;
    dummy.position.set(Math.cos(a)*R,1.0,Math.sin(a)*R);
    dummy.rotation.set(0,-a+Math.PI/2,0);
    dummy.scale.set(1.35,1,1);
    dummy.updateMatrix();
    wallMesh.setMatrixAt(n++,dummy.matrix);
  }
  wallMesh.count=n;
  wallMesh.instanceMatrix.needsUpdate=true;
  sanctum.add(wallMesh);
}
/* standing stones */
{
  const g=new T.BoxGeometry(1,1,1);
  const m=new T.InstancedMesh(g,matStoneD,stones.length);
  m.castShadow=true;m.receiveShadow=true;
  let i=0;
  for(const s of stones){
    const hgt=3.2+s.r*0.06+s.h*2.2;
    dummy.position.set(s.x-SX,hgt/2,s.y-SY);
    dummy.rotation.set((hash2(s.x|0,s.y|0,61)-0.5)*0.22,hash2(s.x|0,s.y|0,63)*TAU,(hash2(s.x|0,s.y|0,65)-0.5)*0.22);
    dummy.scale.set(1.3+s.r*0.02,hgt,1.1+s.r*0.02);
    dummy.updateMatrix();
    m.setMatrixAt(i++,dummy.matrix);
  }
  m.instanceMatrix.needsUpdate=true;
  sanctum.add(m);
}
/* the Round Stone */
{
  const base=new T.Mesh(new T.CylinderGeometry(11,12,0.9,32),matStoneS);
  base.position.set(-58,-0.0+0.45,-92);
  base.receiveShadow=true;base.castShadow=true;
  sanctum.add(base);
  const top=new T.Mesh(new T.CylinderGeometry(7,7,0.5,32),matStoneD);
  top.position.set(-58,1.1,-92);
  sanctum.add(top);
  for(let i=0;i<10;i++){
    const a=i/10*TAU;
    const s=new T.Mesh(new T.IcosahedronGeometry(0.9,0),matStoneD);
    s.position.set(-58+Math.cos(a)*18,0.5,-92+Math.sin(a)*17);
    s.rotation.set(hash2(i,1,7)*3,hash2(i,2,7)*3,0);
    s.castShadow=true;
    sanctum.add(s);
  }
}
/* lanterns */
{
  const postGeo=new T.CylinderGeometry(0.16,0.2,3.4,8);
  const postMat=new T.MeshStandardMaterial({color:0x4a4438,roughness:0.7,metalness:0.4});
  const glowMat=new T.MeshStandardMaterial({color:0xffe6a8,emissive:0xffd98a,emissiveIntensity:2.4,roughness:0.4});
  let k=0;
  for(const l of lanterns){
    const g2=new T.Group();
    g2.position.set(l.x-SX,0,l.y-SY);
    const p=new T.Mesh(postGeo,postMat);
    p.position.y=1.7;p.castShadow=true;
    g2.add(p);
    const bulb=new T.Mesh(new T.SphereGeometry(0.42,12,10),glowMat);
    bulb.position.y=3.6;
    g2.add(bulb);
    if(k<4){
      const pl=new T.PointLight(0xffd9a0,14,22,2);
      pl.position.y=3.6;
      g2.add(pl);
    }
    sanctum.add(g2);
    k++;
  }
}

/* the sanctum as a single picture, used beyond 55 m */
const sanctumPicMesh=(function(){
  const m=pictureMesh(ctex(picSanctum,1,1),1);
  lodDummy.position.set(SX,17,SY);
  lodDummy.rotation.set(0,0,0);
  lodDummy.scale.set(150,44,150);
  lodDummy.updateMatrix();
  m.setMatrixAt(0,lodDummy.matrix);
  m.count=1;
  m.instanceMatrix.needsUpdate=true;
  m.visible=false;
  return m;
})();

/* ==========================================================
   9. THE PLAYER — a human in a long black coat
   ========================================================== */
const M={
  skin:new T.MeshStandardMaterial({color:0xffffff,roughness:0.58,metalness:0.0,map:texSkin}),
  head:new T.MeshStandardMaterial({color:0xffffff,roughness:0.55,metalness:0.0,map:texFace}),
  skinShade:new T.MeshStandardMaterial({color:0xc79a80,roughness:0.62,metalness:0.0}),
  coat:new T.MeshPhysicalMaterial({
    color:0x22222b,roughness:0.52,metalness:0.03,
    sheen:1.0,sheenRoughness:0.42,sheenColor:new T.Color(0x55556a),
    clearcoat:0.08,clearcoatRoughness:0.6,side:T.DoubleSide
  }),
  shirt:new T.MeshStandardMaterial({color:0x24252c,roughness:0.85}),
  trousers:new T.MeshStandardMaterial({color:0x191a20,roughness:0.9}),
  boot:new T.MeshStandardMaterial({color:0x101013,roughness:0.38,metalness:0.08}),
  hair:new T.MeshStandardMaterial({color:0x241a15,roughness:0.55}),
  eye:new T.MeshStandardMaterial({color:0xe8e4de,roughness:0.22}),
  iris:new T.MeshStandardMaterial({color:0x4a6b52,roughness:0.2}),
  pupil:new T.MeshStandardMaterial({color:0x07070a,roughness:0.15}),
  lip:new T.MeshStandardMaterial({color:0xa96660,roughness:0.45}),
  brow:new T.MeshStandardMaterial({color:0x211812,roughness:0.8}),
  metal:new T.MeshStandardMaterial({color:0xb99a56,roughness:0.32,metalness:0.95}),
  scarf:new T.MeshStandardMaterial({color:0x3a3f4a,roughness:0.9,metalness:0.0})
};

function meshOf(geo,mat,x,y,z){
  const m=new T.Mesh(geo,mat);
  m.position.set(x||0,y||0,z||0);
  m.castShadow=true;m.receiveShadow=true;
  return m;
}
function buildHand(side,detailed){
  const hand=new T.Group();
  const fingers=[];

  /* palm: block + heel + thumb pad */
  const palm=new T.Mesh(new T.BoxGeometry(0.080,0.094,0.031),M.skin);
  palm.position.y=-0.047;
  palm.castShadow=true;hand.add(palm);
  const heel=new T.Mesh(new T.SphereGeometry(0.033,10,8),M.skin);
  heel.scale.set(1.15,0.95,0.55);
  heel.position.set(0,-0.008,0);
  hand.add(heel);
  const thenar=new T.Mesh(new T.SphereGeometry(0.026,10,8),M.skin);
  thenar.scale.set(0.95,1.5,0.62);
  thenar.position.set(side*0.029,-0.044,0.006);
  hand.add(thenar);

  /* four fingers, three phalanges each */
  const LEN=[[0.031,0.023,0.017],[0.035,0.025,0.018],[0.033,0.024,0.017],[0.027,0.020,0.015]];
  const RAD=[0.0090,0.0084,0.0078,0.0070];
  for(let i=0;i<4;i++){
    const base=new T.Group();
    base.position.set(-0.0285+i*0.0190,-0.094,0);
    base.rotation.z=(i-1.5)*0.045;
    hand.add(base);
    const chain=[];
    let parent=base;
    for(let k=0;k<3;k++){
      const seg=new T.Group();
      if(k>0) seg.position.y=-LEN[i][k-1];
      parent.add(seg);
      const r=RAD[i]-k*0.0009;
      const m=new T.Mesh(new T.CapsuleGeometry(r,LEN[i][k],2,6),M.skin);
      m.position.y=-LEN[i][k]*0.5;
      m.castShadow=true;
      seg.add(m);
      if(detailed&&k<2){
        const kn=new T.Mesh(new T.SphereGeometry(r+0.0016,7,6),M.skin);
        kn.castShadow=true;
        seg.add(kn);
      }
      chain.push(seg);
      parent=seg;
    }
    fingers.push({chain:chain});
  }

  /* opposed thumb: two phalanges */
  const th=new T.Group();
  th.position.set(side*0.034,-0.040,0.009);
  th.rotation.set(-0.55,0,side*1.05);
  hand.add(th);
  const thChain=[];
  let p2=th;
  for(let k=0;k<2;k++){
    const seg=new T.Group();
    if(k>0) seg.position.y=-0.026;
    p2.add(seg);
    const m=new T.Mesh(new T.CapsuleGeometry(0.0094-k*0.0011,0.025,2,6),M.skin);
    m.position.y=-0.0125;
    m.castShadow=true;
    seg.add(m);
    thChain.push(seg);
    p2=seg;
  }

  hand.userData.fingers=fingers;
  hand.userData.thumb=thChain;
  return hand;
}

function animateHand(hand,curl){
  if(!hand||!hand.userData||!hand.userData.fingers)return;
  const fs=hand.userData.fingers;
  for(let i=0;i<fs.length;i++){
    const ch=fs[i].chain;
    ch[0].rotation.x=-curl*0.50;
    ch[1].rotation.x=-curl*0.80;
    ch[2].rotation.x=-curl*0.55;
  }
  const th=hand.userData.thumb;
  if(th){ th[0].rotation.x=-curl*0.35; th[1].rotation.x=-curl*0.55; }
}

function buildCharacter(){
  const root=new T.Group();
  const hips=new T.Group();
  hips.position.y=0.96;
  root.add(hips);

  /* --- pelvis / torso --- */
  const pelvis=new T.Mesh(new T.CapsuleGeometry(0.125,0.06,4,12),M.trousers);
  pelvis.scale.set(1.15,1,0.78);pelvis.position.y=0.0;
  pelvis.castShadow=true;hips.add(pelvis);

  const torso=new T.Mesh(new T.CapsuleGeometry(0.145,0.10,6,16),M.shirt);
  torso.scale.set(1.15,1,0.74);torso.position.y=0.28;
  torso.castShadow=true;hips.add(torso);

  /* shoulders */
  const shoulders=new T.Mesh(new T.CapsuleGeometry(0.072,0.20,4,12),M.shirt);
  shoulders.rotation.z=Math.PI/2;shoulders.scale.set(1,1,0.80);
  shoulders.position.y=0.395;shoulders.castShadow=true;
  hips.add(shoulders);

  /* --- long black coat --- */
  const prof=[
    new T.Vector2(0.250,-0.40),
    new T.Vector2(0.242,-0.30),
    new T.Vector2(0.224,-0.14),
    new T.Vector2(0.203, 0.02),
    new T.Vector2(0.199, 0.16),
    new T.Vector2(0.216, 0.30),
    new T.Vector2(0.208, 0.40),
    new T.Vector2(0.142, 0.462)
  ];
  const coat=new T.Mesh(new T.LatheGeometry(prof,28),M.coat);
  coat.scale.z=0.74;
  coat.castShadow=true;coat.receiveShadow=true;
  hips.add(coat);

  /* hem ring + belt + buttons */
  const hem=new T.Mesh(new T.TorusGeometry(0.243,0.007,6,32),M.coat);
  hem.rotation.x=Math.PI/2;hem.scale.z=0.74;hem.position.y=-0.395;
  hips.add(hem);

  const belt=new T.Mesh(new T.CylinderGeometry(0.214,0.214,0.10,24,1,true),M.boot);
  belt.scale.z=0.74;belt.position.y=0.05;
  belt.castShadow=true;hips.add(belt);
  const buckle=new T.Mesh(new T.BoxGeometry(0.075,0.062,0.022),M.metal);
  buckle.position.set(0,0.05,0.150);
  hips.add(buckle);

  for(let i=0;i<3;i++){
    const b=new T.Mesh(new T.SphereGeometry(0.013,8,8),M.metal);
    b.position.set(0.022,0.30-i*0.115,0.152);
    b.scale.z=0.6;
    hips.add(b);
  }
  /* scarf at the throat */
  const scarf=new T.Mesh(new T.TorusGeometry(0.082,0.026,8,20),M.scarf);
  scarf.rotation.x=Math.PI/2;scarf.position.y=0.505;
  scarf.scale.z=1.05;
  scarf.castShadow=true;hips.add(scarf);
  /* collar */
  const collar=new T.Mesh(new T.CylinderGeometry(0.115,0.145,0.11,20,1,true),M.coat);
  collar.position.y=0.50;collar.scale.z=0.9;
  collar.castShadow=true;hips.add(collar);
  /* lapels */
  for(const s of [-1,1]){
    const lap=new T.Mesh(new T.BoxGeometry(0.075,0.26,0.018),M.coat);
    lap.position.set(s*0.066,0.35,0.140);
    lap.rotation.set(-0.12,0,s*0.26);
    lap.castShadow=true;hips.add(lap);
  }
  /* shirt V under the lapels */
  const v=new T.Mesh(new T.ConeGeometry(0.062,0.20,4),M.shirt);
  v.rotation.x=Math.PI;v.rotation.y=Math.PI/4;
  v.position.set(0,0.30,0.128);
  hips.add(v);

  /* --- neck & head --- */
  const neck=new T.Mesh(new T.CylinderGeometry(0.050,0.064,0.13,14),M.skin);
  neck.position.y=0.515;neck.castShadow=true;hips.add(neck);

  const head=new T.Group();
  head.position.y=0.585;
  hips.add(head);

  const skull=new T.Mesh(new T.SphereGeometry(0.099,40,28),M.head);
  skull.scale.set(0.90,1.06,0.98);
  skull.position.y=0.075;
  skull.castShadow=true;head.add(skull);

  const jaw=new T.Mesh(new T.SphereGeometry(0.078,20,16),M.skin);
  jaw.scale.set(0.92,0.86,0.92);
  jaw.position.set(0,0.012,0.012);
  head.add(jaw);

  const chin=new T.Mesh(new T.SphereGeometry(0.030,14,12),M.skin);
  chin.scale.set(1.0,0.8,0.85);
  chin.position.set(0,-0.008,0.062);
  head.add(chin);

  /* cheekbones */
  for(const s of [-1,1]){
    const ck=new T.Mesh(new T.SphereGeometry(0.030,12,10),M.skin);
    ck.scale.set(1,0.72,0.7);
    ck.position.set(s*0.055,0.052,0.058);
    head.add(ck);
  }

  /* nose */
  const nose=new T.Mesh(new T.ConeGeometry(0.021,0.058,5),M.skin);
  nose.rotation.x=Math.PI/2.1;
  nose.position.set(0,0.062,0.092);
  head.add(nose);
  const tip=new T.Mesh(new T.SphereGeometry(0.014,10,8),M.skin);
  tip.position.set(0,0.048,0.100);
  head.add(tip);

  /* eyes are painted on the face map; only the eye sockets are modelled */
  for(const s of [-1,1]){
    const socket=new T.Mesh(new T.SphereGeometry(0.021,12,10),M.skin);
    socket.scale.set(1.25,0.85,0.5);
    socket.position.set(s*0.036,0.085,0.079);
    head.add(socket);
  }
  /* ears */
  for(const s of [-1,1]){
    const ear=new T.Mesh(new T.SphereGeometry(0.026,12,10),M.skin);
    ear.scale.set(0.34,1.0,0.72);
    ear.position.set(s*0.093,0.062,0.004);
    head.add(ear);
  }
  /* hair */
  const hair=new T.Mesh(new T.SphereGeometry(0.104,24,18,0,TAU,0,1.22),M.hair);
  hair.scale.set(0.99,1.12,1.02);
  hair.position.y=0.079;
  hair.rotation.x=-0.34;
  hair.castShadow=true;head.add(hair);
  const hairBack=new T.Mesh(new T.SphereGeometry(0.092,18,14),M.hair);
  hairBack.scale.set(0.94,0.80,0.80);
  hairBack.position.set(0,0.062,-0.042);
  head.add(hairBack);

  /* --- arms --- */
  const arms={};
  for(const s of [-1,1]){
    const key=s<0?'L':'R';
    const shoulder=new T.Group();
    shoulder.position.set(s*0.196,0.392,0);
    hips.add(shoulder);

    const upper=new T.Mesh(new T.CapsuleGeometry(0.049,0.20,4,10),M.coat);
    upper.position.y=-0.14;upper.castShadow=true;
    shoulder.add(upper);

    const elbow=new T.Group();
    elbow.position.y=-0.285;
    shoulder.add(elbow);

    const fore=new T.Mesh(new T.CapsuleGeometry(0.041,0.17,4,10),M.coat);
    fore.position.y=-0.125;fore.castShadow=true;
    elbow.add(fore);

    const cuff=new T.Mesh(new T.CylinderGeometry(0.049,0.045,0.06,12,1,true),M.coat);
    cuff.position.y=-0.245;
    elbow.add(cuff);

    const wrist=new T.Group();
    wrist.position.y=-0.30;
    elbow.add(wrist);

    const hand=buildHand(s,true);
    hand.scale.setScalar(0.94);
    wrist.add(hand);

    arms[key]={shoulder:shoulder,elbow:elbow,wrist:wrist,hand:hand};
  }

  /* --- legs --- */
  const legs={};
  for(const s of [-1,1]){
    const key=s<0?'L':'R';
    const hip=new T.Group();
    hip.position.set(s*0.095,-0.02,0);
    hips.add(hip);

    const thigh=new T.Mesh(new T.CapsuleGeometry(0.082,0.24,4,10),M.trousers);
    thigh.position.y=-0.20;thigh.castShadow=true;
    hip.add(thigh);

    const knee=new T.Group();
    knee.position.y=-0.42;
    hip.add(knee);

    const shin=new T.Mesh(new T.CapsuleGeometry(0.062,0.24,4,10),M.trousers);
    shin.position.y=-0.19;shin.castShadow=true;
    knee.add(shin);

    const ankle=new T.Group();
    ankle.position.y=-0.40;
    knee.add(ankle);

    const boot=new T.Mesh(new T.BoxGeometry(0.098,0.11,0.20),M.boot);
    boot.position.set(0,-0.055,0.03);
    boot.castShadow=true;boot.receiveShadow=true;
    ankle.add(boot);
    const toe=new T.Mesh(new T.SphereGeometry(0.052,12,10),M.boot);
    toe.scale.set(0.94,0.72,1.1);
    toe.position.set(0,-0.062,0.115);
    toe.castShadow=true;
    ankle.add(toe);

    legs[key]={hip,knee,ankle};
  }

  return {root,hips,head,arms,legs,torso};
}

const player3=buildCharacter();
player3.root.scale.setScalar(PLAYER_H/1.73);
scene.add(player3.root);

/* the real character model, loaded with the official three.js GLTFLoader */
const HUMAN={group:null,mixer:null,ok:false};
(function(){
  const b64=window.__HUMAN_B64;
  if(!b64||!window.__GLTFLoader) return;
  try{
    const bin=atob(b64);
    const buf=new Uint8Array(bin.length);
    for(let i=0;i<bin.length;i++) buf[i]=bin.charCodeAt(i);
    const loader=new window.__GLTFLoader();
    loader.parse(buf.buffer,'',function(gltf){
      const g=gltf.scene;
      const bb=new T.Box3().setFromObject(g);
      const sz=new T.Vector3();bb.getSize(sz);
      const k=PLAYER_H/Math.max(sz.y,0.001);
      g.scale.setScalar(k);
      bb.setFromObject(g);
      g.position.y=-bb.min.y;
      g.traverse(function(o){
        if(o.isMesh||o.isSkinnedMesh){ o.castShadow=true; o.frustumCulled=false; }
      });
      player3.root.traverse(function(o){ if(o.isMesh) o.visible=false; });
      player3.root.add(g);
      HUMAN.group=g;HUMAN.baseY=g.position.y;
      if(gltf.animations&&gltf.animations.length){
        HUMAN.mixer=new T.AnimationMixer(g);
        const act=HUMAN.mixer.clipAction(gltf.animations[0]);
        act.setLoop(T.LoopRepeat,Infinity);
        act.enabled=true; act.setEffectiveWeight(1); act.play();
        HUMAN.action=act;
      }
      HUMAN.ok=true;
    },function(err){ console.warn('gltf parse failed',err); });
  }catch(err){ console.warn('human model failed',err); }
})();

/* two villagers, each with articulated hands */
const npcs=[];
(function(){
  const coats=[
    new T.MeshPhysicalMaterial({color:0x2b3a2c,roughness:0.85,metalness:0.0,sheen:0.6,sheenColor:new T.Color(0x404a3a)}),
    new T.MeshPhysicalMaterial({color:0x4a3428,roughness:0.88,metalness:0.0,sheen:0.6,sheenColor:new T.Color(0x5a4a38)})
  ];
  const spots=[[840.5,1405.0,2.5],[832.0,1418.5,-0.6]];
  for(let i=0;i<spots.length;i++){
    const rig=buildCharacter();
    rig.root.traverse(function(o){
      if(o.isMesh&&o.material===M.coat) o.material=coats[i%2];
    });
    const gy=groundH(spots[i][0],spots[i][1]);
    rig.root.position.set(spots[i][0],gy,spots[i][1]);
    rig.root.rotation.y=spots[i][2];
    rig.root.scale.setScalar(PLAYER_H/1.73*0.97);
    rig.root.visible=false;
    scene.add(rig.root);
    npcs.push({rig:rig,phase:hash2(spots[i][0]|0,spots[i][1]|0,17)*TAU,
               x:spots[i][0],z:spots[i][1]});
  }
})();
function updateNPCs(t){
  if(!animOn){for(let i=0;i<npcs.length;i++)npcs[i].rig.root.visible=false;return;}
  for(let i=0;i<npcs.length;i++){
    const n=npcs[i], r=n.rig;
    const dx=n.x-player.x, dz=n.z-player.z;
    const d2=dx*dx+dz*dz;
    const show=d2<900;
    if(r.root.visible!==show) r.root.visible=show;
    if(!show) continue;
    const ph=t*0.9+n.phase;
    r.arms.L.shoulder.rotation.x=Math.sin(ph)*0.14-0.12;
    r.arms.R.shoulder.rotation.x=Math.sin(ph+1.3)*0.14-0.12;
    r.arms.L.shoulder.rotation.z=-(0.33+Math.sin(ph*0.7)*0.05);
    r.arms.R.shoulder.rotation.z=(0.33+Math.sin(ph*0.9)*0.05);
    r.arms.L.elbow.rotation.x=-0.32-Math.sin(ph)*0.12;
    r.arms.R.elbow.rotation.x=-0.32-Math.sin(ph+1.3)*0.12;
    const curl=0.20+0.20*Math.sin(ph*1.6);
    animateHand(r.arms.L.hand,curl);
    animateHand(r.arms.R.hand,curl+0.12);
    r.head.rotation.y=Math.sin(ph*0.45)*0.4;
    r.hips.position.y=0.96+Math.sin(ph*2.0)*0.007;
    r.hips.rotation.z=Math.sin(ph*0.9)*0.012;
  }
}

/* ==========================================================
   10. PLAYER STATE, CAMERA, INPUT
   ========================================================== */
const player={
  x:3300*U, z:5326*U, y:0,
  vy:0, yaw:Math.PI*0.69, speed:0, run:false
};
player.y=groundH(player.x,player.z);
player3.root.position.set(player.x,player.y,player.z);
player3.root.rotation.y=player.yaw;

let camYaw=-0.99, camPitch=0.20, camDist=3.6, camDistTarget=3.6, snapCam=true;
const camPos=new T.Vector3();
const camTarget=new T.Vector3();
const VIEW={mode:1,names:['FIRST PERSON','THIRD PERSON','FAR VIEW']};
function syncDriveUI(){
  const du=document.getElementById('driveUI');
  if(du)du.style.display=DRIVE.on?'flex':'none';
  const tb=document.getElementById('tbtns');
  if(tb)tb.style.display=DRIVE.on?'none':'grid';
  const hb=document.getElementById('hotbar');
  if(hb)hb.style.display=DRIVE.on?'none':'flex';
  const ck=document.getElementById('cockpit');
  if(ck)ck.style.display=(DRIVE.on&&VIEW.mode===0)?'block':'none';
}
function cycleView(){
  VIEW.mode=(VIEW.mode+1)%3;
  const c=document.getElementById('cross');
  if(c)c.style.display=(VIEW.mode===0)?'block':'none';
  const b=document.getElementById('viewBtn');
  if(b)b.textContent=VIEW.mode===0?'1P':(VIEW.mode===1?'3P':'FAR');
  toast(VIEW.names[VIEW.mode]);
  syncDriveUI();
}
camera.position.set(player.x,player.y+2.2,player.z+5);

const keys=Object.create(null);
let mapOpen=false;
let pointerLook=null;
const touchStick={active:false,dx:0,dy:0};
let runBtn=false;

function setMap(open){
  mapOpen=open;
  bigmapEl.style.display=open?'block':'none';
  if(placeEl)placeEl.style.opacity='0';
}

window.addEventListener('keydown',e=>{
  if(e.key==='Tab'){e.preventDefault();setMap(!mapOpen);return;}
  if(e.key==='Escape'){e.preventDefault();toggleSettings();return;}
  if(e.key==='i'||e.key==='I'){e.preventDefault();toggleInventory();return;}
  if(e.key==='e'||e.key==='E'){e.preventDefault();tryPickup();return;}
  if(e.key==='f'||e.key==='F'){e.preventDefault();toggleMeasure();return;}
  if(e.key==='q'||e.key==='Q'){e.preventDefault();useItem();return;}
  if(e.key==='e'||e.key==='E'){ if(carToggle()) return; }
  if(e.key==='l'||e.key==='L'){e.preventDefault();CAR.lights=!CAR.lights;toast(CAR.lights?'Lights on':'Lights off');return;}
  if(e.key==='v'||e.key==='V'){e.preventDefault();cycleView();return;}
  if(e.key==='m'||e.key==='M'){e.preventDefault();if(DRIVE.on)cycleDriveMode();return;}
  if(e.key==='F3'){e.preventDefault();toggleDebug();return;}
  if(e.key==='c'||e.key==='C'){e.preventDefault();toggleCraft();return;}
  if(e.key==='r'||e.key==='R'){e.preventDefault();if(VIT.dead){VIT.dead=false;VIT.health=40;toast('You get up');}return;}
  keys[e.key.toLowerCase()]=true;
  if(e.key.startsWith('Arrow'))e.preventDefault();
});
window.addEventListener('keyup',e=>{keys[e.key.toLowerCase()]=false;});
window.addEventListener('blur',()=>{for(const k in keys)keys[k]=false;runBtn=false;touchStick.active=false;});

canvas.addEventListener('wheel',e=>{
  e.preventDefault();
  camDistTarget=clamp(camDistTarget*Math.pow(1.0016,-e.deltaY),1.9,11);
},{passive:false});

const pinch={a:null,b:null,d0:0,z0:1};
canvas.addEventListener('pointerdown',e=>{
  if(pinch.a===null){pinch.a=e.pointerId;pinch.ax=e.clientX;pinch.ay=e.clientY;}
  else if(pinch.b===null){pinch.b=e.pointerId;pinch.bx=e.clientX;pinch.by=e.clientY;
    pinch.d0=Math.hypot(pinch.ax-pinch.bx,pinch.ay-pinch.by);pinch.z0=camDistTarget;}
  return;
},true);
canvas.addEventListener('pointermove',e=>{
  if(e.pointerId===pinch.a){pinch.ax=e.clientX;pinch.ay=e.clientY;}
  if(e.pointerId===pinch.b){pinch.bx=e.clientX;pinch.by=e.clientY;}
  if(pinch.a!==null&&pinch.b!==null){
    const d=Math.hypot(pinch.ax-pinch.bx,pinch.ay-pinch.by);
    if(pinch.d0>10) camDistTarget=clamp(pinch.z0*(pinch.d0/Math.max(10,d)),1.9,11);
  }
},true);
canvas.addEventListener('pointerup',e=>{
  if(e.pointerId===pinch.a)pinch.a=null;
  if(e.pointerId===pinch.b)pinch.b=null;
},true);
canvas.addEventListener('pointercancel',e=>{
  if(e.pointerId===pinch.a)pinch.a=null;
  if(e.pointerId===pinch.b)pinch.b=null;
},true);

canvas.addEventListener('pointerdown',e=>{
  if(mapOpen||settingsOpen)return;
  canvas.setPointerCapture(e.pointerId);
  pointerLook={id:e.pointerId,x:e.clientX,y:e.clientY};
});
canvas.addEventListener('pointermove',e=>{
  if(!pointerLook||pointerLook.id!==e.pointerId)return;
  camYaw-=(e.clientX-pointerLook.x)*0.0042;
  camPitch=clamp(camPitch+(e.clientY-pointerLook.y)*0.0032,-0.35,1.05);
  pointerLook.x=e.clientX;pointerLook.y=e.clientY;
});
function endPointer(e){if(pointerLook&&pointerLook.id===e.pointerId)pointerLook=null;}
canvas.addEventListener('pointerup',endPointer);
canvas.addEventListener('pointercancel',endPointer);

document.addEventListener('pointerdown',function once(){
  document.removeEventListener('pointerdown',once);
  try{ if(screen.orientation&&screen.orientation.lock) screen.orientation.lock('landscape').catch(function(){}); }catch(e){}
},{once:true});
window.addEventListener('resize',()=>{
  camera.aspect=window.innerWidth/window.innerHeight;
  camera.updateProjectionMatrix();
  updateCullAngle();
  renderer.setSize(window.innerWidth,window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
  bigmapEl.width=window.innerWidth;bigmapEl.height=window.innerHeight;
});

/* ==========================================================
   11. MINIMAP / FULL MAP
   ========================================================== */
const MAPS=1/8, MWIDTH=Math.round(W*MAPS), MHEIGHT=Math.round(H*MAPS);
const mapC=mkCanvas(MWIDTH,MHEIGHT);
(function buildMap(){
  const g=mapC.getContext('2d');
  g.fillStyle='#68793f';g.fillRect(0,0,MWIDTH,MHEIGHT);
  g.fillStyle='#3d5a2c';
  for(const t of trees) g.fillRect(t.x/U*MAPS-1.6,t.y/U*MAPS-1.6,3.2,3.2);
  for(const p of ponds){
    g.save();g.translate(p.x/U*MAPS,p.y/U*MAPS);g.rotate(p.rot);
    g.fillStyle='#3f6f86';g.beginPath();g.ellipse(0,0,p.rx/U*MAPS,p.ry/U*MAPS,0,0,TAU);g.fill();g.restore();
  }
  for(const v of villages){
    g.fillStyle='#8b7d5a';
    g.beginPath();g.arc(v.x/U*MAPS,v.y/U*MAPS,v.r/U*MAPS,0,TAU);g.fill();
  }
  g.fillStyle='#a08f6e';g.beginPath();g.arc(SX/U*MAPS,SY/U*MAPS,SANCT_R/U*MAPS,0,TAU);g.fill();
  g.lineCap='round';g.lineJoin='round';
  for(const r of roads){
    g.beginPath();
    g.moveTo(r.pts[0].x/U*MAPS,r.pts[0].y/U*MAPS);
    for(let i=1;i<r.pts.length;i++)g.lineTo(r.pts[i].x/U*MAPS,r.pts[i].y/U*MAPS);
    g.strokeStyle=r.type==='highway'?'#3a3a34':(r.type==='road'?'#6d5c3e':'#7d6a48');
    g.lineWidth=Math.max(1.6,r.width/U*MAPS);
    g.stroke();
  }
  g.fillStyle='#c8b48a';g.beginPath();g.arc(SX/U*MAPS,SY/U*MAPS,16,0,TAU);g.fill();
  g.strokeStyle='#6b5636';g.lineWidth=2;g.stroke();
  g.fillStyle='#7d6134';g.beginPath();g.arc(SX/U*MAPS,SY/U*MAPS,9,0,TAU);g.fill();
})();

const mini=document.getElementById('minimap');
const mctx=mini.getContext('2d');
function drawMinimap(){
  const s=mini.width, view=900, k=s/view;
  mctx.clearRect(0,0,s,s);
  mctx.save();
  mctx.translate(s/2,s/2);
  mctx.scale(k/MAPS,k/MAPS);
  mctx.translate(-player.x/U*MAPS,-player.z/U*MAPS);
  mctx.drawImage(mapC,0,0);
  mctx.restore();
  mctx.strokeStyle='rgba(214,196,140,.35)';mctx.lineWidth=4;
  mctx.strokeRect(2,2,s-4,s-4);
  mctx.save();
  mctx.translate(s/2,s/2);
  mctx.fillStyle='#f5e7b8';mctx.strokeStyle='#2a2418';mctx.lineWidth=3;
  mctx.beginPath();mctx.arc(0,0,7,0,TAU);mctx.fill();mctx.stroke();
  mctx.restore();
  const dx=(SX-player.x)*k, dy=(SY-player.z)*k;
  const lim=s/2-16, m=Math.hypot(dx,dy);
  let px=dx,py=dy;
  if(m>lim){px=dx/m*lim;py=dy/m*lim;}
  mctx.save();
  mctx.translate(s/2+px,s/2+py);
  mctx.fillStyle='#d8c088';
  mctx.beginPath();mctx.arc(0,0,6,0,TAU);mctx.fill();
  mctx.strokeStyle='#3a2f18';mctx.lineWidth=2.5;mctx.stroke();
  mctx.restore();
}

const bigmapEl=document.getElementById('bigmap');
const mapCanvas=bigmapEl;
bigmapEl.width=window.innerWidth;bigmapEl.height=window.innerHeight;
function drawFullMap(){
  const cw=mapCanvas.width, ch=mapCanvas.height;
  const g=mapCanvas.getContext('2d');
  const pad=46, size=Math.min(cw-pad*2,ch-pad*2);
  const ox=(cw-size)/2, oy=(ch-size)/2;
  g.clearRect(0,0,cw,ch);
  g.fillStyle='rgba(12,16,8,.86)';g.fillRect(0,0,cw,ch);
  g.drawImage(mapC,ox,oy,size,size);
  g.strokeStyle='rgba(214,196,140,.5)';g.lineWidth=3;g.strokeRect(ox,oy,size,size);
  const k=size/W;
  g.textAlign='center';
  g.font='600 14px "Segoe UI",system-ui,sans-serif';
  for(const v of villages){
    const x=ox+v.x/U*k, y=oy+v.y/U*k;
    g.fillStyle='rgba(20,24,12,.65)';
    const tw=g.measureText(v.name).width+12;
    g.beginPath();g.roundRect?g.roundRect(x-tw/2,y-28,tw,18,5):g.rect(x-tw/2,y-28,tw,18);g.fill();
    g.fillStyle='#e8e0c4';g.fillText(v.name,x,y-14);
    g.beginPath();g.arc(x,y,4,0,TAU);g.fillStyle='#d9c98f';g.fill();
  }
  const sx=ox+SX/U*k, sy=oy+SY/U*k;
  g.font='700 15px "Segoe UI",system-ui,sans-serif';
  const label='THE OLD SANCTUM';
  const tw=g.measureText(label).width+16;
  g.fillStyle='rgba(20,24,12,.75)';
  g.beginPath();
  if(g.roundRect)g.roundRect(sx-tw/2,sy-36,tw,21,6);else g.rect(sx-tw/2,sy-36,tw,21);
  g.fill();
  g.strokeStyle='rgba(214,196,140,.55)';g.lineWidth=2;g.stroke();
  g.fillStyle='#f0dfa6';g.fillText(label,sx,sy-20);
  g.beginPath();g.arc(ox+player.x/U*k,oy+player.z/U*k,6,0,TAU);
  g.fillStyle='#fff6d0';g.fill();g.strokeStyle='#241f12';g.lineWidth=2.5;g.stroke();
  g.textAlign='left';g.font='600 13px "Segoe UI",system-ui,sans-serif';
  g.fillStyle='#c9c9b0';g.fillText('TAB — close map',ox+4,oy+size+28);
  g.textAlign='right';g.fillText('King of Chuchu Charles · Level 01',ox+size,oy+size+28);
}

/* ==========================================================
   12. HUD
   ========================================================== */
const locEl=document.getElementById('loc');
const coordEl=document.getElementById('coord');
const placeEl=document.getElementById('place');
let lastPlace='';
function placeName(){
  let best='The Wild Plains', bd=1e9;
  for(const v of villages){
    const d=Math.hypot(player.x-v.x,player.z-v.y);
    if(d<v.r+30&&d<bd){bd=d;best=v.name;}
  }
  if(bd<1e9)return best;
  const ds=Math.hypot(player.x-SX,player.z-SY);
  if(ds<SANCT_R+40)return 'The Old Sanctum';
  if(ds<SANCT_R+220)return 'Sanctum Approach';
  for(const r of roads){
    if(r.type!=='highway')continue;
    if(polyNearest(r.pts,player.x,player.z).d<55)return r.name;
  }
  if(Math.hypot(player.x-CROSS.x,player.z-CROSS.y)<65)return 'The Crossroads';
  return best;
}
function updatePlace(){
  if(coordEl){
    const cx=Math.round(player.x/UNIT), cz=Math.round(player.z/UNIT);
    if(cx!==updatePlace._cx||cz!==updatePlace._cz){
      updatePlace._cx=cx;updatePlace._cz=cz;
      coordEl.textContent='X '+cx+' · Z '+cz+'   (1 step = 0.5 m)';
    }
  }
  const p=placeName();
  if(p!==lastPlace){
    lastPlace=p;
    locEl.textContent=p;
    placeEl.textContent=p;
    placeEl.style.opacity='1';
    clearTimeout(updatePlace._t);
    updatePlace._t=setTimeout(()=>{placeEl.style.opacity='0';},1800);
  }
}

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
  const R=(maxGap!==undefined&&maxGap>12)?3:1;
  const nearR=NEAR_M;
  for(let j=-R;j<=R;j++){
    for(let i=-R;i<=R;i++){
      const a=solidGrid.get((cx+i)+','+(cz+j));
      if(!a)continue;
      for(let q=0;q<a.length;q++){
        const s2=a[q];
        const dx2=s2.x-x, dz2=s2.z-z;
        if(dx2*dx2+dz2*dz2 > nearR*nearR) continue;
        const g=gapTo(s2,x,z);
        if(g<bd){bd=g;best=s2;}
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
  else{
    const kd=t.type===3?'deadtree':(t.type===4?'fallen':'tree');
    addSolid(t.x,t.y,0.30+t.r*0.016,kd);
    const last=solidGrid.get(((t.x/SOLID_CELL)|0)+','+((t.y/SOLID_CELL)|0));
    if(last&&last.length) last[last.length-1].sp=t.sp||0;
  }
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

/* wells: real 3D inside 5 coordinates, a picture outside */
(function(){
  const mesh=pictureMesh(ctex(picWell,1,1),wellGroups.length+2);
  let i=0;
  for(const w of wellGroups){
    lodDummy.position.set(w.x,w.gh+0.95,w.z);
    lodDummy.rotation.set(0,0,0);
    lodDummy.rotation.set(0,hash2(w.x|0,w.z|0,101)*Math.PI,0);
    lodDummy.scale.set(3.2,3.2,3.2);
    lodDummy.updateMatrix();
    mesh.setMatrixAt(i,lodDummy.matrix);
    const f={mesh:mesh,idx:i,m:lodDummy.matrix.clone()};
    lodAdd({x:w.x,z:w.z,gh:w.gh,kind:'well',far:f,prefab:w.group,nearR:9});
    w.group.visible=true;
    i++;
  }
  mesh.count=i;
  mesh.instanceMatrix.needsUpdate=true;
})();
for(let i=0;i<npcs.length;i++) addSolid(npcs[i].x,npcs[i].z,0.38,'villager');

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
  lodRegisterCrates(crates);
})();

/* ---------- rocks of the mountain ---------- */
(function(){
  const geo=new T.IcosahedronGeometry(1,1);
  const mat=new T.MeshStandardMaterial({color:0x8e8a80,roughness:0.85,metalness:0.02,flatShading:true,map:texStone});
  const list=[];
  for(let i=0;i<260;i++){
    const a=hash2(i,61,501)*TAU;
    const d=Math.pow(hash2(i,63,503),0.6)*MTN.r*1.05;
    const x=MTN.x+Math.cos(a)*d, z=MTN.z+Math.sin(a)*d;
    if(x<10||z<10||x>WORLD-10||z>WORLD-10) continue;
    if(maskAt(roadMask,x/U,z/U)) continue;
    list.push({x:x,z:z,s:0.8+hash2(i,65,505)*3.4,r:hash2(i,67,507)});
  }
  const mesh=new T.InstancedMesh(geo,farCullMaterial(mat),list.length+2);
  mesh.castShadow=true;mesh.receiveShadow=true;mesh.frustumCulled=false;
  for(let i=0;i<list.length;i++){
    const o=list[i], gy=groundH(o.x,o.z);
    dummy.position.set(o.x,gy+o.s*0.42,o.z);
    dummy.rotation.set(o.r*0.4,o.r*TAU,o.r*0.3);
    dummy.scale.set(o.s*1.25,o.s*0.8,o.s*1.1);
    dummy.updateMatrix();
    mesh.setMatrixAt(i,dummy.matrix);
    col.setHSL(0.10,0.06,0.45+o.r*0.18);
    mesh.setColorAt(i,col);
    addSolid(o.x,o.z,o.s*0.85,'rock');
  }
  mesh.count=list.length;
  mesh.instanceMatrix.needsUpdate=true;
  if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
  scene.add(mesh);
})();

/* ==========================================================
   SKINNED CHARACTER (glTF with joints + animation)
   ========================================================== */
function parseSkinnedGLB(b64){
  const bin=atob(b64);
  const u8=new Uint8Array(bin.length);
  for(let i=0;i<bin.length;i++) u8[i]=bin.charCodeAt(i);
  const dv=new DataView(u8.buffer);
  const jl=dv.getUint32(12,true);
  const json=JSON.parse(new TextDecoder().decode(u8.subarray(20,20+jl)));
  const binStart=20+jl+8;
  function acc(i){
    const a=json.accessors[i], bv=json.bufferViews[a.bufferView];
    const off=(bv.byteOffset||0)+(a.byteOffset||0);
    const comps={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16}[a.type];
    const out=new Float32Array(a.count*comps);
    const ct=a.componentType;
    for(let k=0;k<out.length;k++){
      if(ct===5126) out[k]=dv.getFloat32(binStart+off+k*4,true);
      else if(ct===5123) out[k]=dv.getUint16(binStart+off+k*2,true);
      else if(ct===5125) out[k]=dv.getUint32(binStart+off+k*4,true);
      else out[k]=u8[binStart+off+k];
    }
    return out;
  }
  const boneOf=new Map();
  function boneFor(ni){
    if(boneOf.has(ni)) return boneOf.get(ni);
    const n=json.nodes[ni];
    const b=new T.Bone();
    b.name=n.name||('b'+ni);
    if(n.translation) b.position.fromArray(n.translation);
    if(n.rotation) b.quaternion.fromArray(n.rotation);
    if(n.scale) b.scale.fromArray(n.scale);
    boneOf.set(ni,b);
    (n.children||[]).forEach(function(c){ b.add(boneFor(c)); });
    return b;
  }
  const group=new T.Group();
  const meshes=[];
  json.nodes.forEach(function(n,ni){
    if(n.mesh===undefined) return;
    const mesh=json.meshes[n.mesh];
    if(n.skin===undefined){
      /* plain static node: merge into one mesh */
      mesh.primitives.forEach(function(prim){
        const g=new T.BufferGeometry();
        const P=acc(prim.attributes.POSITION);
        g.setAttribute('position',new T.Float32BufferAttribute(P,3));
        if(prim.attributes.NORMAL!==undefined) g.setAttribute('normal',new T.Float32BufferAttribute(acc(prim.attributes.NORMAL),3));
        if(prim.indices!==undefined) g.setIndex(Array.from(acc(prim.indices)));
        g.computeVertexNormals();
        const md=json.materials[prim.material]||{};
        const pbr=md.pbrMetallicRoughness||{};
        const c=pbr.baseColorFactor||[0.8,0.8,0.8,1];
        const m=new T.Mesh(g,new T.MeshStandardMaterial({
          color:new T.Color(c[0],c[1],c[2]),
          metalness:(pbr.metallicFactor===undefined?0.1:pbr.metallicFactor),
          roughness:(pbr.roughnessFactor===undefined?0.7:pbr.roughnessFactor)
        }));
        m.castShadow=true;m.receiveShadow=true;
        group.add(m);meshes.push(m);
      });
      return;
    }
    const skin=json.skins[n.skin];
    const joints=skin.joints.map(boneFor);
    const rootBone=boneFor(skin.joints[0]);
    /* attach the bone tree once */
    if(!rootBone.parent&&!group.children.includes(rootBone)) group.add(rootBone);
    const ibm=acc(skin.inverseBindMatrices);
    const inv=[];
    for(let k=0;k<ibm.length/16;k++){
      const m=new T.Matrix4();
      m.fromArray(Array.prototype.slice.call(ibm,k*16,k*16+16));
      inv.push(m);
    }
    const skeleton=new T.Skeleton(joints,inv);
    mesh.primitives.forEach(function(prim){
      const g=new T.BufferGeometry();
      const P=acc(prim.attributes.POSITION);
      g.setAttribute('position',new T.Float32BufferAttribute(P,3));
      if(prim.attributes.NORMAL!==undefined) g.setAttribute('normal',new T.Float32BufferAttribute(acc(prim.attributes.NORMAL),3));
      const J=acc(prim.attributes.JOINTS_0);
      const W=acc(prim.attributes.WEIGHTS_0);
      g.setAttribute('skinIndex',new T.Uint16BufferAttribute(Array.from(J),4));
      g.setAttribute('skinWeight',new T.Float32BufferAttribute(Array.from(W),4));
      if(prim.indices!==undefined) g.setIndex(Array.from(acc(prim.indices)));
      const md=json.materials[prim.material]||{};
      const pbr=md.pbrMetallicRoughness||{};
      const c=pbr.baseColorFactor||[0.8,0.8,0.8,1];
      const mat=new T.MeshStandardMaterial({
        color:new T.Color(c[0],c[1],c[2]),
        metalness:(pbr.metallicFactor===undefined?0.05:pbr.metallicFactor),
        roughness:(pbr.roughnessFactor===undefined?0.72:pbr.roughnessFactor)
      });
      const sm=new T.SkinnedMesh(g,mat);
      sm.castShadow=true;sm.receiveShadow=true;
      sm.bind(skeleton);
      group.add(sm);meshes.push(sm);
    });
  });
  /* animation clip */
  let clip=null;
  if(json.animations&&json.animations.length){
    const an=json.animations[0];
    clip={channels:[],duration:0};
    an.channels.forEach(function(ch){
      const sp=an.samplers[ch.sampler];
      const times=acc(sp.input), vals=acc(sp.output);
      const bone=boneFor(ch.target.node);
      clip.channels.push({bone:bone,path:ch.target.path,times:times,vals:vals,
                          comps:ch.target.path==='rotation'?4:3});
      clip.duration=Math.max(clip.duration,times[times.length-1]);
    });
  }
  return {group:group,clip:clip,meshes:meshes};
}

function sampleClip(clip,t){
  if(!clip) return;
  const tt=clip.duration? (t%clip.duration) : 0;
  for(let i=0;i<clip.channels.length;i++){
    const c=clip.channels[i];
    const T2=c.times;
    let k=0;
    while(k<T2.length-1&&T2[k+1]<tt) k++;
    const t0=T2[k], t1=T2[Math.min(k+1,T2.length-1)];
    const f=(t1>t0)?(tt-t0)/(t1-t0):0;
    const n=c.comps;
    const a=k*n, b2=Math.min(k+1,T2.length-1)*n;
    if(c.path==='rotation'){
      const q1=new T.Quaternion(c.vals[a],c.vals[a+1],c.vals[a+2],c.vals[a+3]);
      const q2=new T.Quaternion(c.vals[b2],c.vals[b2+1],c.vals[b2+2],c.vals[b2+3]);
      c.bone.quaternion.copy(q1.slerp(q2,f));
    }else if(c.path==='translation'){
      c.bone.position.set(
        c.vals[a]+(c.vals[b2]-c.vals[a])*f,
        c.vals[a+1]+(c.vals[b2+1]-c.vals[a+1])*f,
        c.vals[a+2]+(c.vals[b2+2]-c.vals[a+2])*f);
    }else if(c.path==='scale'){
      c.bone.scale.set(
        c.vals[a]+(c.vals[b2]-c.vals[a])*f,
        c.vals[a+1]+(c.vals[b2+1]-c.vals[a+1])*f,
        c.vals[a+2]+(c.vals[b2+2]-c.vals[a+2])*f);
    }
  }
}

/* ==========================================================
   THE HOUSECAR  (glTF binary, parsed and merged at load)
   ========================================================== */
const CAR={root:null,door:null,doorOpen:0,turret:null,inside:false,lights:false,
           seat:new T.Vector3(),doorPos:new T.Vector3(),len:9};
function parseGLB(b64){
  const bin=atob(b64);
  const u8=new Uint8Array(bin.length);
  for(let i=0;i<bin.length;i++) u8[i]=bin.charCodeAt(i);
  const dv=new DataView(u8.buffer);
  const jl=dv.getUint32(12,true);
  const json=JSON.parse(new TextDecoder().decode(u8.subarray(20,20+jl)));
  const binStart=20+jl+8;
  function acc(i){
    const a=json.accessors[i], bv=json.bufferViews[a.bufferView];
    const off=(bv.byteOffset||0)+(a.byteOffset||0);
    const comps={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[a.type];
    const out=new Float32Array(a.count*comps);
    const ct=a.componentType;
    for(let k=0;k<out.length;k++){
      if(ct===5126) out[k]=dv.getFloat32(binStart+off+k*4,true);
      else if(ct===5123) out[k]=dv.getUint16(binStart+off+k*2,true);
      else if(ct===5125) out[k]=dv.getUint32(binStart+off+k*4,true);
      else out[k]=u8[binStart+off+k];
    }
    return out;
  }
  /* world matrices */
  const world=new Array(json.nodes.length);
  const tmp=new T.Matrix4();
  function walk(idx,parent){
    const n=json.nodes[idx];
    let m=new T.Matrix4();
    if(n.matrix) m.fromArray(n.matrix);
    else{
      const t=n.translation||[0,0,0], r=n.rotation||[0,0,0,1], sc=n.scale||[1,1,1];
      m.compose(new T.Vector3(t[0],t[1],t[2]),
                new T.Quaternion(r[0],r[1],r[2],r[3]),
                new T.Vector3(sc[0],sc[1],sc[2]));
    }
    m.premultiply(parent);
    world[idx]=m;
    (n.children||[]).forEach(function(c){walk(c,m);});
  }
  (json.scenes[json.scene||0].nodes||[]).forEach(function(i){walk(i,new T.Matrix4());});

  /* merge every primitive into one geometry per material */
  const groups=new Map();
  const nm=new T.Matrix3(), v=new T.Vector3();
  json.nodes.forEach(function(n,ni){
    if(n.mesh===undefined) return;
    const wm=world[ni]||new T.Matrix4();
    nm.getNormalMatrix(wm);
    for(const prim of json.meshes[n.mesh].primitives){
      const mi=(prim.material===undefined?0:prim.material);
      let g=groups.get(mi);
      if(!g){g={pos:[],nor:[],idx:[]};groups.set(mi,g);}
      const P=acc(prim.attributes.POSITION);
      const N=prim.attributes.NORMAL!==undefined?acc(prim.attributes.NORMAL):null;
      const base=g.pos.length/3;
      for(let i=0;i<P.length;i+=3){
        v.set(P[i],P[i+1],P[i+2]).applyMatrix4(wm);
        g.pos.push(v.x,v.y,v.z);
        if(N){ v.set(N[i],N[i+1],N[i+2]).applyMatrix3(nm).normalize(); g.nor.push(v.x,v.y,v.z); }
        else g.nor.push(0,1,0);
      }
      if(prim.indices!==undefined){
        const I=acc(prim.indices);
        for(let i=0;i<I.length;i++) g.idx.push(base+I[i]);
      }else{
        for(let i=0;i<P.length/3;i++) g.idx.push(base+i);
      }
    }
  });
  const group=new T.Group();
  group.userData.meshes=[];
  groups.forEach(function(g,mi){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(g.pos,3));
    geo.setAttribute('normal',new T.Float32BufferAttribute(g.nor,3));
    geo.setIndex(g.idx);
    const md=(json.materials&&json.materials[mi])||{};
    const mname=(md.name||'').toLowerCase();
    const pbr=md.pbrMetallicRoughness||{};
    const c=pbr.baseColorFactor||[0.8,0.8,0.8,1];
    const em=md.emissiveFactor||[0,0,0];
    const mat=new T.MeshStandardMaterial({
      color:new T.Color(c[0],c[1],c[2]),
      metalness:(pbr.metallicFactor===undefined?0.2:pbr.metallicFactor),
      roughness:(pbr.roughnessFactor===undefined?0.7:pbr.roughnessFactor),
      emissive:new T.Color(em[0],em[1],em[2]),
      emissiveIntensity:(md.extensions&&md.extensions.KHR_materials_emissive_strength)?
        md.extensions.KHR_materials_emissive_strength.emissiveStrength:1
    });
    mat.side=T.DoubleSide;
    if(mname.indexOf('glass')>=0||mname.indexOf('window')>=0||mname.indexOf('mirror')>=0){
      mat.transparent=true; mat.opacity=0.22; mat.color.setHex(0xbfd6e0);
      mat.metalness=0.1; mat.roughness=0.08; mat.depthWrite=false;
    }
    const mesh=new T.Mesh(geo,mat);
    mesh.castShadow=!mat.transparent;mesh.receiveShadow=!mat.transparent;
    group.add(mesh);
    group.userData.meshes.push(mesh);
  });
  return {group:group,json:json};
}

(function(){
  const b64=window.__HOUSECAR_B64;
  if(!b64) return;
  const parsed=parseGLB(b64);
  const car=parsed.group;
  /* scale to a real 9 m housecar and sit it on the ground */
  const box=new T.Box3().setFromObject(car);
  const size=new T.Vector3();box.getSize(size);
  const k=9/Math.max(size.x,size.z);
  car.scale.setScalar(k);
  box.setFromObject(car);
  const c2=new T.Vector3();box.getCenter(c2);
  car.position.set(-c2.x, -box.min.y, -c2.z);
  const holder=new T.Group();
  holder.add(car);
  /* park it on the shoulder of the road at the spawn */
  const PX=825, PZ=1345;
  holder.position.set(PX,groundH(PX,PZ),PZ);
  holder.rotation.y=Math.PI/2+0.06;
  scene.add(holder);
  CAR.root=holder;
  CAR.seat.set(PX,groundH(PX,PZ)+1.6,PZ+1.6);
  CAR.doorPos.set(PX-2.4,groundH(PX,PZ),PZ+1.0);
  /* solid body: a line of circles down the length */
  for(let i=-2;i<=2;i++) addSolid(PX+i*1.9,PZ+ (i*0.11),1.5,'car');
  CAR.len=9;
  CAR.meshes=parsed.group.userData.meshes||[];
  CAR.mode='none';
  const bb=new T.Box3().setFromObject(holder);
  const sz2=new T.Vector3();bb.getSize(sz2);
  CAR.h=sz2.y;
  CAR.longAxis=(sz2.x>sz2.z)?'x':'z';
  CAR.sizeX=sz2.x;CAR.sizeZ=sz2.z;
})();


const GROUND=[];                        /* {x,z,y,defId,mesh,idx} */
const stoneMat=new T.MeshStandardMaterial({color:0x9a968c,roughness:0.8,metalness:0.02,flatShading:true});
(function(){
  const geo=new T.IcosahedronGeometry(0.16,0);
  const N=520;
  const mesh=new T.InstancedMesh(geo,farCullMaterial(stoneMat),N);
  mesh.castShadow=true;mesh.receiveShadow=true;mesh.frustumCulled=false;
  let n=0;
  for(let i=0;i<N;i++){
    const x=hash2(i,71,601)*W*U, z=hash2(i,73,603)*H*U;
    if(maskAt(roadMask,x/U,z/U)) continue;
    const gy=groundH(x,z);
    dummy.position.set(x,gy+0.12,z);
    dummy.rotation.set(hash2(i,75,605)*3,hash2(i,77,607)*6,hash2(i,79,609)*3);
    const s=0.7+hash2(i,81,611)*0.8;
    dummy.scale.set(s,s*0.8,s);
    dummy.updateMatrix();
    mesh.setMatrixAt(n,dummy.matrix);
    GROUND.push({x:x,z:z,y:gy,defId:'IT_STONE_01',mesh:mesh,idx:n});
    n++;
  }
  mesh.count=n;
  mesh.instanceMatrix.needsUpdate=true;
  scene.add(mesh);
})();
const fruitGeo=new T.IcosahedronGeometry(0.17,1);
const fruitMat=new T.MeshStandardMaterial({color:0xe07a2a,roughness:0.35,metalness:0.0,emissive:0x501f00,emissiveIntensity:0.3});
const fruitMesh=new T.InstancedMesh(fruitGeo,farCullMaterial(fruitMat),64);
fruitMesh.frustumCulled=false;fruitMesh.count=0;
scene.add(fruitMesh);

function dropFruit(x,z){
  if(fruitMesh.count>=60) return;
  const gy=groundH(x,z);
  dummy.position.set(x,gy+0.2,z);
  dummy.rotation.set(0,Math.random()*6,0);
  dummy.scale.set(1,1,1);
  dummy.updateMatrix();
  fruitMesh.setMatrixAt(fruitMesh.count,dummy.matrix);
  fruitMesh.count++;
  fruitMesh.instanceMatrix.needsUpdate=true;
  GROUND.push({x:x,z:z,y:gy,defId:'IT_FRUIT_17',mesh:fruitMesh,idx:fruitMesh.count-1});
}

/* ============================================================
   3. THROWING A STONE
   ============================================================ */
const THROW={active:false,mesh:null,pos:new T.Vector3(),vel:new T.Vector3(),t:0};
(function(){
  const m=new T.Mesh(new T.IcosahedronGeometry(0.14,0),new T.MeshStandardMaterial({color:0x8f8b80,roughness:0.7,flatShading:true}));
  m.visible=false;
  m.castShadow=true;
  scene.add(m);
  THROW.mesh=m;
})();
function useItem(){
  const sel=HOT.items[HOT.sel];
  if(!sel){ toast('Nothing selected'); return; }
  const sdef=ITEM_DEFS[sel.defId];
  if(sdef&&sdef.food){ eatItem(sel); return; }
  if(sel.defId!=='IT_STONE_01'){ toast('Nothing to use with '+sdef.name); return; }
  if(invCount('IT_STONE_01')>0){
    invTake('IT_STONE_01',1);
    renderInv();
    const fwd=new T.Vector3(-Math.sin(camYaw),0,-Math.cos(camYaw));
    THROW.pos.set(player.x+fwd.x*0.6,player.y+1.15,player.z+fwd.z*0.6);
    THROW.vel.set(fwd.x*26,4.2,fwd.z*26);
    THROW.active=true;THROW.t=0;
    THROW.mesh.visible=true;
    toast('Thrown stone');
    return;
  }
  for(let i=0;i<inv.items.length;i++){
    if(eatItem(inv.items[i])) return;
  }
  toast('Nothing to use');
}
function updateThrow(dt){
  if(!THROW.active) return;
  THROW.t+=dt;
  THROW.vel.y-=22*dt;
  THROW.pos.addScaledVector(THROW.vel,dt);
  THROW.mesh.position.copy(THROW.pos);
  const gy=groundH(THROW.pos.x,THROW.pos.z);
  /* hit a fruit tree? */
  for(let i=0;i<LOD_OBJS.length;i++){
    const o=LOD_OBJS[i];
    if(o.kind!=='tree') continue;
    const dx=o.x-THROW.pos.x, dz=o.z-THROW.pos.z, dy=(o.gh+(o.r||6)*0.8)-THROW.pos.y;
    if(dx*dx+dz*dz+dy*dy<9){
      const sp=(o.obj&&o.obj.sp)||0;
      if(sp===1){ dropFruit(o.x+(Math.random()-0.5),o.z+(Math.random()-0.5)); toast('Fruit knocked down — take it'); }
      THROW.active=false;THROW.mesh.visible=false;
      return;
    }
  }
  if(THROW.pos.y<=gy+0.1||THROW.t>4){
    THROW.active=false;THROW.mesh.visible=false;
  }
}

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
  }else if(kind==='gold'){
    g.fillStyle='#8a6a22';g.fillRect(16,30,64,38);
    g.fillStyle='#d8b350';g.fillRect(16,30,64,12);
    g.fillStyle='#f0d68a';g.beginPath();g.ellipse(80,49,10,19,0,0,TAU);g.fill();
    g.strokeStyle='#a8862c';g.lineWidth=2;g.beginPath();g.ellipse(80,49,5,9,0,0,TAU);g.stroke();
  }else if(kind==='berry'){
    g.fillStyle='#e0578f';g.beginPath();g.arc(48,58,24,0,TAU);g.fill();
    g.fillStyle='#ff9ec4';g.beginPath();g.arc(40,50,9,0,TAU);g.fill();
    g.fillStyle='#4a6b2c';g.beginPath();g.ellipse(48,26,10,5,0,0,TAU);g.fill();
  }else if(kind==='rot'){
    g.fillStyle='#6b5a3a';g.beginPath();g.arc(48,58,24,0,TAU);g.fill();
    g.fillStyle='#4a3f28';g.beginPath();g.arc(42,64,8,0,TAU);g.arc(58,50,6,0,TAU);g.fill();
    g.fillStyle='#8a7a4a';g.beginPath();g.arc(38,48,6,0,TAU);g.fill();
  }else if(kind==='axe'){
    g.fillStyle='#8a6338';g.fillRect(44,26,9,60);
    g.fillStyle='#a8a292';g.beginPath();g.moveTo(46,26);g.lineTo(78,34);g.lineTo(74,56);g.lineTo(46,50);g.closePath();g.fill();
    g.strokeStyle='#6f6a5c';g.lineWidth=2;g.stroke();
  }else if(kind==='sword'){
    g.fillStyle='#8a6338';g.fillRect(44,64,9,24);
    g.fillStyle='#b9a05e';g.fillRect(34,58,28,7);
    g.fillStyle='#c9ccd2';g.beginPath();g.moveTo(48,10);g.lineTo(56,58);g.lineTo(40,58);g.closePath();g.fill();
    g.strokeStyle='#8a8f98';g.lineWidth=2;g.stroke();
  }else if(kind==='bed'){
    g.fillStyle='#8a6338';g.fillRect(12,54,72,26);
    g.fillStyle='#c9c2a8';g.fillRect(16,44,64,14);
    g.fillStyle='#d9d2b4';g.beginPath();g.ellipse(34,44,16,9,0,0,TAU);g.fill();
    g.strokeStyle='#6f5230';g.lineWidth=3;g.strokeRect(12,54,72,26);
  }else if(kind==='torch'){
    g.fillStyle='#7a5a32';g.fillRect(42,36,12,52);
    g.fillStyle='#ffb347';g.beginPath();g.moveTo(48,6);g.quadraticCurveTo(66,30,48,38);g.quadraticCurveTo(30,30,48,6);g.fill();
    g.fillStyle='#ffe9a8';g.beginPath();g.ellipse(48,26,6,10,0,0,TAU);g.fill();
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
  'IT_MONO_07': {name:'Monolith Shard',size:4,icon:iconData('mono')},
  'IT_WOOD_08': {name:'Cut Wood',    size:2,icon:iconData('log')},
  'IT_GOLD_09': {name:'Golden Wood', size:2,icon:iconData('gold')},
  'IT_FIBER_10':{name:'Plant Fibre', size:1,icon:iconData('leaf')},
  'IT_BERRY_11':{name:'Pink Berry',  size:1,icon:iconData('berry'),food:12},
  'IT_ROT_12':  {name:'Sour Rot',    size:1,icon:iconData('rot'),food:-10},
  'IT_AXE_13':  {name:'Stone Axe',   size:2,icon:iconData('axe')},
  'IT_SWORD_14':{name:'Wooden Sword',size:2,icon:iconData('sword')},
  'IT_BED_15':  {name:'Straw Bed',   size:4,icon:iconData('bed')},
  'IT_TORCH_16':{name:'Torch',       size:1,icon:iconData('torch')},
  'IT_FRUIT_17':{name:'Tree Fruit',  size:1,icon:iconData('berry'),food:14},
  'IT_VEG_18':  {name:'Tree Vegetable',size:1,icon:iconData('leaf'),food:10},
  'IT_JADI_19': {name:'Jadi-Buti',   size:1,icon:iconData('leaf'),food:8},
  'IT_NEEM_20': {name:'Neem Leaf',   size:1,icon:iconData('leaf'),food:6}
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
const HOT={sel:0,items:[]};
function renderHotbar(){
  const bar=document.getElementById('hotbar');
  if(!bar) return;
  bar.innerHTML='';
  const list=inv.items.slice().sort(function(a,b){return a.slot-b.slot;}).slice(0,9);
  HOT.items=list;
  if(HOT.sel>=list.length) HOT.sel=0;
  for(let i=0;i<9;i++){
    const cell=document.createElement('div');
    cell.className='hslot'+(i===HOT.sel?' sel':'');
    const it=list[i];
    if(it){
      const def=ITEM_DEFS[it.defId];
      cell.innerHTML='<img src="'+def.icon+'" alt="">';
      cell.title=def.name;
      cell.addEventListener('click',function(){HOT.sel=i;renderHotbar();});
    }
    bar.appendChild(cell);
  }
}

function renderInv(){
  if(!invGridEl)return;
  invGridEl.innerHTML='';
  for(let i=0;i<INV_SIZE;i++){
    const c=document.createElement('div');
    c.className='invcell';
    c.style.gridColumn=(i%INV_COLS)+1;
    c.style.gridRow=Math.floor(i/INV_COLS)+1;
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
    el.addEventListener('click',function(){ if(!eatItem(it)) invDrop(it); });
    invGridEl.appendChild(el);
  }
  const cnt=document.getElementById('invCount');
  if(cnt) cnt.textContent=invUsed()+' / '+INV_SIZE;
  renderHotbar();
}

/* pick up what you are standing next to */
let pickupCool=0;
function tryPickup(){
  let ix=player.x, iz=player.z;
  if(VIEW.mode===0){
    const fw=new T.Vector3(-Math.sin(camYaw),0,-Math.cos(camYaw));
    ix=player.x+fw.x*1.8; iz=player.z+fw.z*1.8;
  }
  if(pickupCool>0)return;
  pickupCool=0.45;
  /* anything lying on the ground comes first */
  let gi=-1,gd=NEAR_M;
  for(let i=0;i<GROUND.length;i++){
    const o=GROUND[i];
    const d=Math.hypot(o.x-ix,o.z-iz);
    if(d<gd){gd=d;gi=i;}
  }
  if(gi>=0){
    const o=GROUND[gi];
    if(invAdd(o.defId)){
      o.mesh.setMatrixAt(o.idx,new T.Matrix4().makeScale(0,0,0));
      o.mesh.instanceMatrix.needsUpdate=true;
      GROUND.splice(gi,1);
      toast('Took '+ITEM_DEFS[o.defId].name);
    }else toast('No room in the inventory');
    return;
  }
  let near=nearestSolid(ix,iz,NEAR_M+1.2);
  if(!near&&VIEW.mode===0) near=nearestSolid(player.x,player.z,NEAR_M+1.2);
  /* plants first: pick fibre and berries from the herbs */
  let bestHerb=null,bh=9;
  for(let i=0;i<HERBS.length;i++){
    const h=HERBS[i];
    const d=Math.hypot(h.x-ix,h.z-iz);
    if(d<bh){bh=d;bestHerb=h;}
  }
  /* a solid you are touching always wins over a plant underfoot */
  if(bestHerb&&bh<1.4&&(!near||bh<near.d-0.1)){
    if(hash2(bestHerb.x|0,bestHerb.z|0,51)<0.5){
      if(!invAdd('IT_BERRY_11')) toast('No room for berries'); else toast('Picked a pink berry');
    }else{
      if(!invAdd('IT_FIBER_10')) toast('No room for fibre'); else toast('Gathered plant fibre');
    }
    return;
  }
  if(!near){toast('Nothing within reach');return;}
  if(near.s.kind==='deadtree'){
    if(invAdd('IT_WOOD_08')) toast('Chopped dead wood · +1'); else toast('No room for wood');
    return;
  }
  if(near.s.kind==='fallen'){
    if(invAdd('IT_WOOD_08')) toast('Cut the fallen tree · +1 wood'); else toast('No room for wood');
    return;
  }
  if(near.s.kind==='tree'){
    const sp=near.s.sp||0;
    if(sp===1){ toast(invAdd('IT_FRUIT_17')?'Picked tree fruit':'No room'); return; }
    if(sp===2){ toast(invAdd('IT_VEG_18')?'Picked a tree vegetable':'No room'); return; }
    if(sp===3){ toast(invAdd('IT_JADI_19')?'Gathered jadi-buti':'No room'); return; }
    if(sp===4){ toast(invAdd('IT_NEEM_20')?'Picked neem leaves':'No room'); return; }
    toast('A living tree — the skill cannot cut it');
    return;
  }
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
  p.spr.material.opacity=0.70*strength;
  p.spr.scale.set(0.38,0.38,1);
}
function updateDust(dt){
  for(let i=0;i<dustPool.length;i++){
    const p=dustPool[i];
    if(!p.spr.visible)continue;
    p.t+=dt;
    const k=p.t/p.life;
    if(k>=1){p.spr.visible=false;p.spr.material.opacity=0;continue;}
    const s=0.38+k*1.35;
    p.spr.scale.set(s,s,1);
    p.spr.material.opacity=0.70*(1-k);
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
const invEl=document.getElementById('inv');
const dbgEl=document.getElementById('dbg');
let invOpen=false, dbgOn=false, dbgT=0, avgFrame=0.016;
function toggleInventory(force){
  invOpen=(force===undefined)?!invOpen:!!force;
  invEl.style.display=invOpen?'block':'none';
  if(invOpen)renderInv();
}
function toggleDebug(){
  dbgOn=!dbgOn;
  dbgEl.style.display=dbgOn?'block':'none';
  if(dbgOn)updateDebug();
}
function updateDebug(){
  if(!dbgEl)return;
  const st=DIST.stats;
  const fps=Math.round(1/Math.max(0.004,avgFrame));
  dbgEl.innerHTML=
    'FPS '+fps+' · '+renderer.info.render.calls+' calls · '+((renderer.info.render.triangles/1000)|0)+'k tris<br>'+
    'chunks '+st.visible+' drawn / '+st.culled+' culled · nearest solid '+st.nearest.toFixed(1)+' m<br>'+
    'coord '+Math.round(player.x/UNIT)+','+Math.round(player.z/UNIT)+' (1 step = 0.5 m) · steps '+stepCount+'<br>'+
    'real 3D within '+NEAR_UNITS+' steps: '+LOD_STATS.near+' objects · drawn cone ±'+Math.round(CULL_UNI.value*180/Math.PI)+'° (1.5× FOV)'+
    (measure?' · measure '+Math.hypot(player.x-measure.x,player.z-measure.z).toFixed(1)+' m':'');
}
const chipEl=document.getElementById('measureChip');
function chip(msg){
  if(!chipEl)return;
  chipEl.textContent=msg;
  chipEl.style.opacity=msg?'1':'0';
}

/* ==========================================================
   12a. VITALS, SLEEP, FOOD AND CRAFTING
   ========================================================== */
const carBtnEl=document.getElementById('carBtn');
const VIT={health:100,stamina:100,awake:0,clock:6,day:1,sleeping:false,dead:false};
const HOUR_PER_SEC=1/60;            /* one real second = one game minute */

const RECIPES=[
  {id:'IT_AXE_13',  name:'Stone Axe',    need:{'IT_WOOD_08':2,'IT_STONE_01':1}},
  {id:'IT_SWORD_14',name:'Wooden Sword', need:{'IT_WOOD_08':3}},
  {id:'IT_TORCH_16',name:'Torch',        need:{'IT_WOOD_08':1,'IT_FIBER_10':1}},
  {id:'IT_BED_15',  name:'Straw Bed',    need:{'IT_WOOD_08':4,'IT_FIBER_10':3}}
];

function invCount(defId){
  let n=0;
  for(let i=0;i<inv.items.length;i++) if(inv.items[i].defId===defId) n++;
  return n;
}
function invTake(defId,count){
  for(let i=inv.items.length-1;i>=0&&count>0;i--){
    if(inv.items[i].defId===defId){ invDropSilent(inv.items[i]); count--; }
  }
}
function invDropSilent(it){
  for(let k=0;k<it.size;k++) inv.slots[it.slot+k]=null;
  const i=inv.items.indexOf(it);
  if(i>=0) inv.items.splice(i,1);
}
function craft(rec){
  for(const k in rec.need){
    if(invCount(k)<rec.need[k]){ toast('Need '+rec.need[k]+' × '+ITEM_DEFS[k].name); return; }
  }
  for(const k in rec.need) invTake(k,rec.need[k]);
  const it=invAdd(rec.id);
  if(!it){ toast('No room for '+rec.name); return; }
  toast('Crafted '+rec.name);
  renderCraft();
}

function eatItem(it){
  const def=ITEM_DEFS[it.defId];
  if(!def||!def.food) return false;
  invDropSilent(it);
  if(def.food>0){
    VIT.stamina=Math.min(100,VIT.stamina+def.food);
    VIT.health=Math.min(100,VIT.health+def.food*0.25);
    toast('Ate '+def.name+' · +'+def.food+' stamina');
  }else{
    VIT.health=Math.max(0,VIT.health+def.food);
    toast('Ate '+def.name+' · '+def.food+' health');
  }
  renderInv();
  return true;
}

function startSleep(){
  if(!CAR.inside){ toast('You can only sleep on the bed in the housecar'); return; }
  VIT.sleeping=true;
  toggleCraft(false);
  toast('Sleeping…');
}
function stopSleep(){
  VIT.sleeping=false;
  VIT.awake=0;
  toast('You wake up rested');
}

function updateVitals(dt){
  const dh=dt*HOUR_PER_SEC;          /* game hours elapsed this frame */
  if(VIT.sleeping){
    VIT.stamina=Math.min(100,VIT.stamina+45*dh);
    VIT.health=Math.min(100,VIT.health+22*dh);
    VIT.awake=Math.max(0,VIT.awake-3*dh);
    if(VIT.stamina>=99.5&&VIT.health>=99.5) stopSleep();
  }else{
    VIT.awake+=dh;
    VIT.clock+=dh;
    if(VIT.clock>=24){ VIT.clock-=24; VIT.day++; }
    if(VIT.awake>8){
      /* no sleep: stamina -10% and health -5% per 12 hours, continuously */
      VIT.stamina=Math.max(0,VIT.stamina-(10/12)*dh);
      VIT.health=Math.max(0,VIT.health-(5/12)*dh);
    }else if(VIT.stamina>50&&VIT.health<100){
      VIT.health=Math.min(100,VIT.health+2*dh);
    }
  }
  if(VIT.health<=0&&!VIT.dead){
    VIT.dead=true;
    toast('You collapsed — press R to wake');
  }
}

function renderVitals(){
  if(!hpBarEl)return;
  hpBarEl.style.width=Math.max(0,VIT.health)+'%';
  stBarEl.style.width=Math.max(0,VIT.stamina)+'%';
  hpTxt.textContent=Math.round(VIT.health)+'%';
  stTxt.textContent=Math.round(VIT.stamina)+'%';
  const hh=Math.floor(VIT.clock), mm=Math.floor((VIT.clock-hh)*60);
  clockTxt.textContent='Day '+VIT.day+' · '+(hh<10?'0':'')+hh+':'+(mm<10?'0':'')+mm+
    (VIT.awake>8?' · tired':'')+(VIT.sleeping?' · sleeping':'');
}

const hpBarEl=document.getElementById('hpBar');
const stBarEl=document.getElementById('stBar');
const hpTxt=document.getElementById('hpTxt');
const stTxt=document.getElementById('stTxt');
const clockTxt=document.getElementById('clockTxt');
const craftEl=document.getElementById('craft');
const craftListEl=document.getElementById('craftList');
let craftOpen=false;
function toggleCraft(force){
  craftOpen=(force===undefined)?!craftOpen:!!force;
  craftEl.style.display=craftOpen?'block':'none';
  if(craftOpen) renderCraft();
}
function renderCraft(){
  if(!craftListEl)return;
  craftListEl.innerHTML='';
  for(const rec of RECIPES){
    const row=document.createElement('div');
    row.className='rec';
    let can=true, txt=[];
    for(const k in rec.need){
      const have=invCount(k), need=rec.need[k];
      if(have<need) can=false;
      txt.push(ITEM_DEFS[k].name+' '+have+'/'+need);
    }
    row.innerHTML='<b>'+rec.name+'</b><span>'+txt.join(' · ')+'</span>';
    const btn=document.createElement('button');
    btn.textContent='Craft';
    btn.disabled=!can;
    btn.addEventListener('click',function(){craft(rec);});
    row.appendChild(btn);
    craftListEl.appendChild(row);
  }
  const sl=document.createElement('button');
  sl.className='sleepBtn';
  sl.textContent='Sleep in bed';
  sl.disabled=!CAR.inside;
  sl.textContent=CAR.inside?'Sleep on the car bed':'Sleep (go inside the housecar)';
  sl.addEventListener('click',startSleep);
  craftListEl.appendChild(sl);
}

const RUN={on:false};
const DRIVE={on:false,speed:0,heading:0,profile:0,
  caps:[10,19,28],accel:false,brake:false,rev:false,
  names:['ECO','SPORTS','EMERGENCY']};
function cycleDriveMode(){
  DRIVE.profile=(DRIVE.profile+1)%3;
  const b=document.getElementById('dMode');
  if(b)b.textContent=DRIVE.names[DRIVE.profile];
  toast(DRIVE.names[DRIVE.profile]+' · top '+DRIVE.caps[DRIVE.profile]+' m/s');
}
const RAIM=new T.Raycaster();
let carAim=null, carAimT=0;
function updateCarAim(dt){
  if(!CAR.root||CAR.inside){ if(carBtnEl)carBtnEl.style.display='none'; carAim=null; return; }
  carAimT+=dt;
  if(carAimT<0.12) return;
  carAimT=0;
  RAIM.setFromCamera(new T.Vector2(0,0),camera);
  RAIM.far=16;
  const hits=RAIM.intersectObjects(CAR.meshes,false);
  if(!hits.length){ carAim=null; if(carBtnEl)carBtnEl.style.display='none'; return; }
  const hp=hits[0].point.clone();
  const lp=CAR.root.worldToLocal(hp);
  const half=(CAR.longAxis==='x')?lp.x:lp.z;
  const ext=(CAR.longAxis==='x')?CAR.sizeX:CAR.sizeZ;
  carAim=(half>ext*0.10)?'drive':'enter';
  if(carBtnEl){
    carBtnEl.style.display='block';
    carBtnEl.textContent=(carAim==='drive')?'DRIVE':'GO INSIDE';
    carBtnEl.className='caract '+(carAim==='drive'?'dr':'in');
  }
}
function carAction(){
  if(!CAR.root) return;
  if(carAim==='drive'){ enterCar('drive'); }
  else if(carAim==='enter'){ enterCar('inside'); }
}
function enterCar(mode){
  CAR.enterT=0; CAR.enterFrom=camera.position.clone();
  CAR.inside=true;
  CAR.mode=mode;
  DRIVE.on=(mode==='drive');
  DRIVE.heading=CAR.root.rotation.y;
  DRIVE.speed=0;
  DRIVE.snap=true;
  player3.root.visible=false;
  if(carBtnEl)carBtnEl.style.display='none';
  syncDriveUI();
  const du=document.getElementById('driveUI');
  if(du)du.style.display=(mode==='drive')?'flex':'none';
  const tb2=document.getElementById('tbtns');
  if(tb2)tb2.style.display=(mode==='drive')?'none':'grid';
  toast(mode==='drive'?'Driving · W/S throttle, A/D steer, E to step out'
                      :'Inside the housecar · sleep on the bed · E to step out');
}
function carToggle(){
  if(!CAR.root) return false;
  if(CAR.inside){
    CAR.inside=false; CAR.mode='none'; DRIVE.on=false; DRIVE.speed=0;
    player3.root.visible=true;
    const cp=CAR.root.position, a=CAR.root.rotation.y;
    player.x=cp.x+Math.sin(a+1.57)*3.2; player.z=cp.z+Math.cos(a+1.57)*3.2;
    player.y=groundH(player.x,player.z);
    syncDriveUI();
    const du2=document.getElementById('driveUI');
    if(du2)du2.style.display='none';
    toast('You step out of the housecar');
    return true;
  }
  const d=Math.hypot(player.x-CAR.doorPos.x,player.z-CAR.doorPos.z);
  if(d<4.5){
    enterCar('inside');
    return true;
  }
  return false;
}

/* ==========================================================
   12b. SETTINGS, QUALITY AND ON-SCREEN CONTROLS
   ========================================================== */
const QUALITY={
  low:   {pr:0.65,shadow:512, grassStep:3,fog:[130,560], fogFar:70, trees:0.45},
  medium:{pr:0.85,shadow:1024,grassStep:2,fog:[200,860], fogFar:85, trees:0.70},
  high:  {pr:1.10,shadow:2048,grassStep:1,fog:[320,1400],fogFar:100,trees:1.00},
  ultra: {pr:1.40,shadow:2048,grassStep:1,fog:[430,1800],fogFar:120,trees:1.00}
};
const isTouch=('ontouchstart' in window)||navigator.maxTouchPoints>0;
const DEFAULTS={quality:isTouch?'medium':'high',shadows:isTouch?'low':'high',reflections:isTouch?'low':'high',animations:'on',controls:'auto'};
const S=Object.assign({},DEFAULTS);
try{const raw=localStorage.getItem('kcc3d');if(raw)Object.assign(S,JSON.parse(raw));}catch(e){}
function saveSettings(){try{localStorage.setItem('kcc3d',JSON.stringify(S));}catch(e){}}

const settingsEl=document.getElementById('settings');
const touchEl=document.getElementById('touch');
const setBtn=document.getElementById('setBtn');
let settingsOpen=false;
let animOn=true;
let lastTreeDensity=-1;

function toggleSettings(force){
  settingsOpen=(force===undefined)?!settingsOpen:!!force;
  settingsEl.style.display=settingsOpen?'block':'none';
  if(settingsOpen)syncSettingsUI();
}

function applySettings(){
  const q=QUALITY[S.quality]||QUALITY.high;

  const dprCap=isTouch?1.5:2;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,dprCap)*q.pr);
  renderer.setSize(window.innerWidth,window.innerHeight);

  /* shadows */
  const shOn=S.shadows!=='off';
  renderer.shadowMap.enabled=shOn;
  sun.castShadow=shOn;
  if(shOn){
    const size=(S.shadows==='low')?512:(S.shadows==='high'?q.shadow:1024);
    if(sun.shadow.mapSize.x!==size){
      sun.shadow.mapSize.set(size,size);
      if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null;}
    }
  }

  /* reflections */
  const envI=(S.reflections==='off')?0:(S.reflections==='low'?0.30:1.0);
  scene.environment=(S.reflections==='off')?null:envMapTex;
  hemi.intensity=(S.reflections==='off')?1.55:(S.reflections==='low'?1.20:0.55);
  fill.intensity=(S.reflections==='off')?0.75:(S.reflections==='low'?0.62:0.38);
  scene.traverse(function(o){
    if(!o.isMesh||!o.material)return;
    const ms=Array.isArray(o.material)?o.material:[o.material];
    for(let i=0;i<ms.length;i++){
      const m=ms[i];
      if(m.envMapIntensity!==undefined)m.envMapIntensity=envI;
      if(o.userData.water){
        m.roughness=(S.reflections==='off')?0.55:(S.reflections==='low'?0.28:0.16);
        m.needsUpdate=true;
      }
    }
  });

  /* distance + density */
  scene.fog.near=2.0;
  scene.fog.far=q.fogFar;
  if(scene.fog.color)scene.fog.color.setHex(0xc3c7ae);
  camera.far=Math.max(1600,q.fog[1]*1.9);
  camera.updateProjectionMatrix();
  fitSky();

  if(q.trees!==lastTreeDensity){
    lastTreeDensity=q.trees;
    buildTrees(q.trees);
  }
  grassStep=q.grassStep;
  updateGrass(player.x,player.z);

  /* animation + controls */
  q_farSteps=(S.quality==='low')?70:((S.quality==='medium')?80:85);
  FAR_UNI.value=q_farSteps;
  animOn=(S.animations==='on');
  GRASS_ANIM.value=animOn?1:0;
  const showControls=(S.controls==='on')||(S.controls==='auto'&&isTouch);
  touchEl.style.display=showControls?'flex':'none';
  syncSettingsUI();
}

function syncSettingsUI(){
  const segs=settingsEl.querySelectorAll('.seg');
  for(let i=0;i<segs.length;i++){
    const k=segs[i].dataset.k;
    const bs=segs[i].querySelectorAll('button');
    for(let j=0;j<bs.length;j++) bs[j].classList.toggle('on',bs[j].dataset.v===S[k]);
  }
}
settingsEl.addEventListener('click',function(e){
  const b=e.target.closest?e.target.closest('button[data-v]'):null;
  if(!b)return;
  const seg=b.closest('.seg');
  if(!seg)return;
  S[seg.dataset.k]=b.dataset.v;
  saveSettings();
  renderInv();
applySettings();
});
if(setBtn)setBtn.addEventListener('click',function(e){e.stopPropagation();toggleSettings();});
document.getElementById('setClose').addEventListener('click',function(){toggleSettings(false);});
document.getElementById('invClose').addEventListener('click',function(){toggleInventory(false);});
const cbEl=document.getElementById('craftBtn'); if(cbEl)cbEl.addEventListener('click',function(){toggleCraft();});
document.getElementById('craftClose').addEventListener('click',function(){toggleCraft(false);});
const c2=document.getElementById('craft2Btn'); if(c2)c2.addEventListener('click',function(){toggleCraft();});
const vb=document.getElementById('viewBtn'); if(vb)vb.addEventListener('click',function(e){e.stopPropagation();cycleView();});
(function(){
  const hold=function(id,on,off){
    const el=document.getElementById(id);
    if(!el)return;
    el.addEventListener('pointerdown',function(e){e.preventDefault();on();});
    el.addEventListener('pointerup',function(e){e.preventDefault();off();});
    el.addEventListener('pointerleave',function(){off();});
    el.addEventListener('pointercancel',function(){off();});
  };
  hold('dAccel',function(){DRIVE.accel=true;},function(){DRIVE.accel=false;});
  hold('dBrake',function(){DRIVE.brake=true;},function(){DRIVE.brake=false;});
  hold('dRev',function(){DRIVE.rev=true;},function(){DRIVE.rev=false;});
  hold('dLeft',function(){keys['a']=true;},function(){keys['a']=false;});
  hold('dRight',function(){keys['d']=true;},function(){keys['d']=false;});
  const dm=document.getElementById('dMode'); if(dm)dm.addEventListener('click',function(){cycleDriveMode();});
  const dx=document.getElementById('dExit'); if(dx)dx.addEventListener('click',function(){carToggle();});
})();
if(carBtnEl)carBtnEl.addEventListener('click',function(e){e.stopPropagation();carAction();});

/* --- touch joystick --- */
const stickEl=document.getElementById('stick');
const knobEl=document.getElementById('knob');
let stickId=null;
function stickMove(e){
  if(stickId!==e.pointerId)return;
  const r=stickEl.getBoundingClientRect();
  const cx=r.left+r.width/2, cy=r.top+r.height/2;
  let dx=(e.clientX-cx)/(r.width*0.40), dy=(e.clientY-cy)/(r.height*0.40);
  const m=Math.hypot(dx,dy);
  if(m>1){dx/=m;dy/=m;}
  touchStick.dx=dx;touchStick.dy=dy;touchStick.active=true;
  knobEl.style.transform='translate('+(dx*r.width*0.30)+'px,'+(dy*r.height*0.30)+'px)';
}
stickEl.addEventListener('pointerdown',function(e){
  stickId=e.pointerId;touchStick.active=true;
  try{stickEl.setPointerCapture(e.pointerId);}catch(err){}
  stickMove(e);
});
stickEl.addEventListener('pointermove',stickMove);
function stickEnd(e){
  if(stickId!==e.pointerId)return;
  stickId=null;touchStick.active=false;touchStick.dx=0;touchStick.dy=0;
  knobEl.style.transform='translate(0,0)';
}
stickEl.addEventListener('pointerup',stickEnd);
stickEl.addEventListener('pointercancel',stickEnd);
stickEl.addEventListener('pointerleave',stickEnd);

/* --- touch buttons --- */
function holdBtn(id,onDown,onUp){
  const el=document.getElementById(id);
  if(!el) return;
  el.addEventListener('pointerdown',function(e){e.preventDefault();onDown();});
  el.addEventListener('pointerup',function(e){e.preventDefault();if(onUp)onUp();});
  el.addEventListener('pointercancel',function(){if(onUp)onUp();});
  el.addEventListener('pointerleave',function(){if(onUp)onUp();});
}
holdBtn('tRun',function(){runBtn=true;},function(){runBtn=false;});
holdBtn('tZin',function(){camDistTarget=clamp(camDistTarget*0.82,1.9,11);});
holdBtn('tZout',function(){camDistTarget=clamp(camDistTarget*1.22,1.9,11);});
holdBtn('tMap',function(){setMap(!mapOpen);});
holdBtn('tSet',function(){toggleSettings();});
const rb=document.getElementById('tRun');
if(rb)rb.addEventListener('click',function(){RUN.on=!RUN.on;rb.style.color=RUN.on?'#9fe0a8':'#f4eed6';rb.textContent=RUN.on?'RUN ON':'RUN';});
holdBtn('tUse',function(){useItem();});
holdBtn('tTake',function(){tryPickup();});
holdBtn('tInv',function(){toggleInventory();});
holdBtn('tMeasure',function(){toggleMeasure();});

renderInv();
invAdd('IT_STONE_01');
invAdd('IT_LOG_02');
invAdd('IT_LEAF_04');
invAdd('IT_LAMP_05');

updateCullAngle();
applySettings();

/* ==========================================================
   13. LOOP
   ========================================================== */
let walkPhase=0;
let vitT=0;
let lastT=performance.now();
let elapsed=0;

function update(dt){
  elapsed+=dt;
  /* --- input --- */
  let ix=0,iz=0;
  if(keys['a']||keys['arrowleft'])ix-=1;
  if(keys['d']||keys['arrowright'])ix+=1;
  if(keys['w']||keys['arrowup'])iz+=1;
  if(keys['s']||keys['arrowdown'])iz-=1;
  if(touchStick.active){
    ix+=touchStick.dx;
    iz-=touchStick.dy;
  }
  if(RUN.on&&Math.hypot(ix,iz)<0.05){ ix=-Math.sin(camYaw); iz=-Math.cos(camYaw); }
  const mag=Math.min(1,Math.hypot(ix,iz));
  if(mag>0.001){ix/=Math.hypot(ix,iz);iz/=Math.hypot(ix,iz);}

  const run=!!(keys['shift'])||runBtn||RUN.on;
  const targetSpeed=mag>0.02?(run?6.4:2.7)*mag:0;
  player.speed=lerp(player.speed,targetSpeed,Math.min(1,dt*9));

  /* camera-relative movement */
  const fwdX=-Math.sin(camYaw), fwdZ=-Math.cos(camYaw);
  const rgtX=Math.cos(camYaw), rgtZ=-Math.sin(camYaw);
  let mx=fwdX*iz+rgtX*ix;
  let mz=fwdZ*iz+rgtZ*ix;
  const ml=Math.hypot(mx,mz);
  if(ml>0.001){
    mx/=ml;mz/=ml;
    const nx=clamp(player.x+mx*player.speed*dt,4,WORLD-4);
    const nz=clamp(player.z+mz*player.speed*dt,4,WORLD-4);
    const solved=pushOut(nx,nz,0.36);
    player.x=solved.x;
    player.z=solved.z;
    const targetYaw=Math.atan2(mx,mz);
    let d=targetYaw-player.yaw;
    while(d>Math.PI)d-=TAU;
    while(d<-Math.PI)d+=TAU;
    player.yaw+=d*Math.min(1,dt*10);
  }
  player.y=groundH(player.x,player.z);
  player3.root.position.set(player.x,player.y,player.z);
  player3.root.rotation.y=player.yaw;
  if(HUMAN.group){
    HUMAN.walkT=(HUMAN.walkT||0)+dt*(2.2+player.speed*1.5);
    const amp=Math.min(1,player.speed/2.6);
    HUMAN.group.position.y=(HUMAN.baseY||0)+Math.abs(Math.sin(HUMAN.walkT))*0.05*amp;
    HUMAN.group.rotation.z=Math.sin(HUMAN.walkT)*0.035*amp;
    HUMAN.group.rotation.x=amp*0.06;
  }

  /* --- walk cycle --- */
  const spd=player.speed;
  const running=spd>4.2;
  const freq=running?8.6:5.6;
  walkPhase+=dt*freq*clamp(spd/2.6,0,1.4);
  const amp=clamp(spd/2.6,0,1)*(running?1.18:0.9);
  const s1=Math.sin(walkPhase), s2=Math.sin(walkPhase+Math.PI);

  player3.legs.L.hip.rotation.x=s1*0.62*amp;
  player3.legs.R.hip.rotation.x=s2*0.62*amp;
  player3.legs.L.knee.rotation.x=Math.max(0,(0.12+0.75*Math.max(0,Math.sin(walkPhase+1.3))))*amp;
  player3.legs.R.knee.rotation.x=Math.max(0,(0.12+0.75*Math.max(0,Math.sin(walkPhase+1.3+Math.PI))))*amp;
  /* footfall: dust + step count */
  const stepSin=Math.sin(walkPhase);
  if(animOn&&amp>0.22&&((prevStepSin<=0&&stepSin>0)||(prevStepSin>=0&&stepSin<0))){
    stepCount++;
    const side=(stepSin>0)?1:-1;
    const lx=side*0.17, lz=0.04;
    const wx=player.x+Math.cos(player.yaw)*lx+Math.sin(player.yaw)*lz;
    const wz=player.z-Math.sin(player.yaw)*lx+Math.cos(player.yaw)*lz;
    footPuff(wx,groundH(wx,wz),wz,Math.min(1,amp*1.2));
  }
  prevStepSin=stepSin;

  player3.legs.L.ankle.rotation.x=-0.12*amp*s1;
  player3.legs.R.ankle.rotation.x=-0.12*amp*s2;

  player3.arms.L.shoulder.rotation.x=-s1*0.52*amp-0.11;
  player3.arms.R.shoulder.rotation.x=-s2*0.52*amp-0.11;
  player3.arms.L.shoulder.rotation.z=-(0.27+0.04*amp);
  player3.arms.R.shoulder.rotation.z=(0.27+0.04*amp);
  player3.arms.L.elbow.rotation.x=-(0.22+0.42*amp);
  player3.arms.R.elbow.rotation.x=-(0.22+0.42*amp);

  const curl=0.42+0.30*Math.abs(Math.sin(walkPhase))*amp+0.05*Math.sin(elapsed*2.1);
  animateHand(player3.arms.L.hand,curl);
  animateHand(player3.arms.R.hand,curl);

  const bob=Math.abs(Math.sin(walkPhase*2))*0.035*amp;
  const breathe=Math.sin(elapsed*1.6)*0.006;
  player3.hips.position.y=0.96+bob+breathe;
  player3.hips.rotation.z=Math.sin(walkPhase)*0.028*amp;
  player3.hips.rotation.x=amp*0.055+(running?0.06:0);
  player3.head.rotation.x=-player3.hips.rotation.x*0.75;
  player3.head.rotation.y=Math.sin(elapsed*0.5)*0.06*(1-amp);

  /* --- camera --- */
  camDist=lerp(camDist,camDistTarget,Math.min(1,dt*6));
  const cp=Math.cos(camPitch), sp=Math.sin(camPitch);
  camTarget.set(player.x,player.y+1.18,player.z);
  camPos.set(
    camTarget.x+Math.sin(camYaw)*cp*camDist,
    camTarget.y+sp*camDist+0.25,
    camTarget.z+Math.cos(camYaw)*cp*camDist
  );
  const gh=groundH(camPos.x,camPos.z)+0.6;
  if(camPos.y<gh)camPos.y=gh;
  if(snapCam){camera.position.copy(camPos);snapCam=false;}
  else camera.position.lerp(camPos,Math.min(1,dt*11));
  /* keep the camera out of foliage after smoothing */
  let hitF=0;
  for(let i=1;i<=9;i++){
    const f=i/9;
    if(camBlocked(
      camTarget.x+(camera.position.x-camTarget.x)*f,
      camTarget.y+(camera.position.y-camTarget.y)*f,
      camTarget.z+(camera.position.z-camTarget.z)*f)){hitF=Math.max(0.14,f-0.11);break;}
  }
  if(hitF>0){
    camera.position.set(
      camTarget.x+(camera.position.x-camTarget.x)*hitF,
      camTarget.y+(camera.position.y-camTarget.y)*hitF,
      camTarget.z+(camera.position.z-camTarget.z)*hitF
    );
  }
  const firstP=(!CAR.inside&&VIEW.mode===0);
  if(!firstP){
    const cgh=groundH(camera.position.x,camera.position.z)+0.45;
    if(camera.position.y<cgh)camera.position.y=cgh;
    camera.lookAt(camTarget);
  }
  if(CAR.enterT!==undefined&&CAR.enterT<1){
    CAR.enterT=Math.min(1,CAR.enterT+dt*1.8);
    const cp0=CAR.root.position, a0=CAR.root.rotation.y;
    const f0=new T.Vector3(Math.sin(a0),0,Math.cos(a0));
    const to=new T.Vector3(cp0.x+f0.x*3.4,cp0.y+1.75,cp0.z+f0.z*3.4);
    const e=CAR.enterT*CAR.enterT*(3-2*CAR.enterT);
    camera.position.lerpVectors(CAR.enterFrom,to,e);
    camera.lookAt(cp0.x+f0.x*12,cp0.y+1.5,cp0.z+f0.z*12);
    if(CAR.enterT<1) return;
  }
  if(CAR.inside&&CAR.mode==='inside'){
    /* free-look first person inside the living area, like stepping into a GTA interior */
    const cp=CAR.root.position, a=CAR.root.rotation.y;
    const fwd=new T.Vector3(Math.sin(a),0,Math.cos(a));
    const rgt=new T.Vector3(Math.cos(a),0,-Math.sin(a));
    if(CAR.ipos===undefined){CAR.ipos=-2.4;CAR.iside=0;}
    let mv=0,ms=0;
    if(touchStick.active){ mv=-touchStick.dy; ms=-touchStick.dx; }
    if(keys['w']||keys['arrowup'])mv+=1;
    if(keys['s']||keys['arrowdown'])mv-=1;
    if(keys['a']||keys['arrowleft'])ms-=1;
    if(keys['d']||keys['arrowright'])ms+=1;
    CAR.ipos=clamp(CAR.ipos+mv*dt*1.7,-3.2,2.4);
    CAR.iside=clamp(CAR.iside+ms*dt*1.1,-0.62,0.62);
    const eye=new T.Vector3(
      cp.x+fwd.x*CAR.ipos+rgt.x*CAR.iside,
      cp.y+1.42,
      cp.z+fwd.z*CAR.ipos+rgt.z*CAR.iside);
    camera.position.copy(eye);
    const look=new T.Vector3(
      eye.x-Math.sin(camYaw)*Math.cos(clamp(isFinite(camPitch)?camPitch:0.15,-0.9,0.9))*10,
      eye.y-Math.sin(clamp(isFinite(camPitch)?camPitch:0.15,-0.9,0.9))*10,
      eye.z-Math.cos(camYaw)*Math.cos(clamp(isFinite(camPitch)?camPitch:0.15,-0.9,0.9))*10);
    camera.lookAt(look);
    return;
  }
  if(CAR.inside){
    const cp=CAR.root.position;
    /* --- driving --- */
    let th=0, st=0;
    if(keys['w']||keys['arrowup']) th+=1;
    if(keys['s']||keys['arrowdown']) th-=1;
    if(keys['a']||keys['arrowleft']) st+=1;
    if(keys['d']||keys['arrowright']) st-=1;
    if(touchStick.active){ st-=touchStick.dx; }
    if(DRIVE.accel) th+=1;
    if(DRIVE.brake) th-=1;
    if(DRIVE.rev) th-=1;
    th=clamp(th,-1,1); st=clamp(st,-1,1);
    const cap=DRIVE.caps[DRIVE.profile];
    if(DRIVE.on){
      const boost=1+DRIVE.profile*0.35;
      DRIVE.speed+=th*11*boost*dt;
      if(DRIVE.brake) DRIVE.speed*=Math.max(0,1-3.4*dt);
      DRIVE.speed*=Math.max(0,1-1.2*dt);
      DRIVE.speed=clamp(DRIVE.speed,-7,cap);
      if(Math.abs(DRIVE.speed)>0.15){
        DRIVE.heading+=st*1.15*dt*clamp(Math.abs(DRIVE.speed)/6,0.25,1)*Math.sign(DRIVE.speed);
      }
      const fw=new T.Vector3(Math.sin(DRIVE.heading),0,Math.cos(DRIVE.heading));
      cp.x+=fw.x*DRIVE.speed*dt;
      cp.z+=fw.z*DRIVE.speed*dt;
      cp.x=clamp(cp.x,20,WORLD-20); cp.z=clamp(cp.z,20,WORLD-20);
      cp.y=groundH(cp.x,cp.z);
      CAR.root.rotation.y=DRIVE.heading;
      /* body roll into the turn + pitch under accel/brake */
      const roll=clamp(-st*Math.abs(DRIVE.speed)*0.010,-0.10,0.10);
      const pitch=clamp(-th*0.035,-0.05,0.05);
      CAR.root.rotation.z+=(roll-CAR.root.rotation.z)*Math.min(1,dt*6);
      CAR.root.rotation.x+=(pitch-CAR.root.rotation.x)*Math.min(1,dt*6);
      player.x=cp.x; player.z=cp.z; player.y=cp.y;
      /* wheel dust */
      if(Math.abs(DRIVE.speed)>7&&Math.random()<0.5){
        const side=(Math.random()<0.5?-1:1);
        footPuff(cp.x-fw.x*3.2+Math.cos(DRIVE.heading)*side*1.3, cp.y+0.1,
                 cp.z-fw.z*3.2-Math.sin(DRIVE.heading)*side*1.3, 0.5);
      }
    }
    if(Math.abs(DRIVE.speed)>0.4) toast;
    /* chase camera */
    const fw2=new T.Vector3(Math.sin(CAR.root.rotation.y),0,Math.cos(CAR.root.rotation.y));
    if(VIEW.mode===0){
      camera.position.set(cp.x+fw2.x*5.4, cp.y+1.55, cp.z+fw2.z*5.4);
      camera.lookAt(cp.x+fw2.x*26, cp.y+1.25, cp.z+fw2.z*26);
    }else if(VIEW.mode===2){
      camera.position.set(cp.x-fw2.x*16, cp.y+11, cp.z-fw2.z*16);
      camera.lookAt(cp.x+fw2.x*4, cp.y+1.2, cp.z+fw2.z*4);
    }else{
      const back=11.5;
      camera.position.set(cp.x-fw2.x*back, cp.y+5.0, cp.z-fw2.z*back);
      camera.lookAt(cp.x+fw2.x*2, cp.y+1.6, cp.z+fw2.z*2);
      const fov=56+Math.min(10,Math.abs(DRIVE.speed)*0.5);
      if(Math.abs(camera.fov-fov)>0.05){ camera.fov=fov; camera.updateProjectionMatrix(); }
    }
    sun.position.set(player.x-90,player.y+120,player.z-70);
    sun.target.position.set(player.x,player.y,player.z);
    sun.target.updateMatrixWorld();
    sky.position.copy(camera.position);
    updateGrass(player.x,player.z);
    updateLOD(player.x,player.z);
    updateThrow(dt); updateCarAim(dt); updateDust(dt);
    updateVitals(dt);
    if(HUMAN.mixer){
    const spd2=player.speed;
    if(HUMAN.action) HUMAN.action.timeScale=Math.min(2.4,spd2>0.2?(0.75+spd2*0.28):0.35);
    HUMAN.mixer.update(dt);
  }
  if(vitT>0.12){vitT=0;renderVitals();
    const du=document.getElementById('driveUI');
    if(du)du.style.display=DRIVE.on?'flex':'none';
    const tb=document.getElementById('tbtns');
    if(tb)tb.style.display=DRIVE.on?'none':'grid';
    const hb=document.getElementById('hotbar');
    if(hb)hb.style.display=DRIVE.on?'none':'flex';
    const ck=document.getElementById('cockpit');
    if(ck)ck.style.display=(DRIVE.on&&VIEW.mode===0)?'block':'none';
    if(DRIVE.on&&VIEW.mode===0){
      const w=document.getElementById('cWheel');
      if(w)w.style.transform='rotate('+(-(keys['a']?1:0)*30+(keys['d']?1:0)*30+(DRIVE.steerVis||0)*30)+'deg)';
      const kmh=Math.round(Math.abs(DRIVE.speed)*3.6);
      const d=document.getElementById('cDisp');
      if(d)d.textContent=DRIVE.names[DRIVE.profile]+' · '+(DRIVE.speed<-0.3?'R':'D');
      const sp=document.getElementById('needleSp'), st=document.getElementById('spTxt');
      if(sp)sp.setAttribute('transform','rotate('+(-120+Math.min(1,kmh/110)*240)+' 50 50)');
      if(st)st.textContent=kmh;
      const rp=document.getElementById('needleRp'), rt=document.getElementById('rpTxt');
      const rpm=Math.round(700+Math.abs(DRIVE.speed)*260);
      if(rp)rp.setAttribute('transform','rotate('+(-120+Math.min(1,rpm/6000)*240)+' 50 50)');
      if(rt)rt.textContent=(rpm/1000).toFixed(1);
    }

  }
    if(mapOpen)drawFullMap();
    drawMinimap();
    updatePlace();
    return;
  }
  if(false){
    const cp=CAR.root.position;
    const a=CAR.root.rotation.y;
    let dx,dz;
    if(CAR.longAxis==='x'){ dx=Math.cos(a); dz=-Math.sin(a); } else { dx=Math.sin(a); dz=Math.cos(a); }
    const L=CAR.len*0.34;
    camera.position.set(cp.x-dx*L, cp.y+CAR.h*0.58, cp.z-dz*L);
    camera.lookAt(cp.x+dx*L, cp.y+CAR.h*0.42, cp.z+dz*L);
    return;
  }
  if(firstP){
    player3.root.visible=false;
    const eye=new T.Vector3(player.x,player.y+1.42,player.z);
    const fw=new T.Vector3(-Math.sin(camYaw),0,-Math.cos(camYaw));
    camera.position.copy(eye);
    const lp=clamp(isFinite(camPitch)?camPitch:0.15,-0.9,0.9);
    camera.lookAt(eye.x+fw.x*10, eye.y-Math.sin(lp)*10, eye.z+fw.z*10);
  }
  if(!CAR.inside&&!firstP&&!player3.root.visible) player3.root.visible=true;
  if(!firstP){
    if(VIEW.mode===2){
      camera.position.set(camTarget.x+Math.sin(camYaw)*11,camTarget.y+7.5,camTarget.z+Math.cos(camYaw)*11);
    }
    camera.lookAt(camTarget);
  }

  /* --- world follow --- */
  sun.position.set(player.x-90,player.y+120,player.z-70);
  sun.target.position.set(player.x,player.y,player.z);
  sun.target.updateMatrixWorld();
  sky.position.copy(camera.position);
  updateGrass(player.x,player.z);

  if(grassShader&&grassShader.uniforms.uTime)grassShader.uniforms.uTime.value=elapsed;
  GRASS_PLAYER.value.set(player.x,player.z);
  PLAYER_XZ.value.set(player.x,player.z);
  FAR_UNI.value=q_farSteps;
  updateNPCs(elapsed);
  updateVitals(dt);
  if(vitT>0.12){vitT=0;renderVitals();}
  const dS=Math.hypot(player.x-SX,player.z-SY);
  sanctum.visible=(dS<FAR_UNI.value+40);
  if(sanctumPicMesh.visible)sanctumPicMesh.visible=false;
  for(let wi=0;wi<wellGroups.length;wi++){
    const wg=wellGroups[wi];
    const wd=Math.hypot(player.x-wg.x,player.z-wg.z);
    if(wg.group.visible!==(wd<FAR_UNI.value)) wg.group.visible=(wd<FAR_UNI.value);
  }
  updateLOD(player.x,player.z);
  updateThrow(dt);
  updateCarAim(dt);
  updateDust(dt);
  updateMeasure();
  if(pickupCool>0)pickupCool-=dt;
  dbgT+=dt;
  if(dbgT>0.25){
    dbgT=0;
    distUpdate(player.x,player.z);
    if(dbgOn)updateDebug();
  }

  if(mapOpen)drawFullMap();
  drawMinimap();
  updatePlace();
}

let qSamples=0,qSum=0,qStage=0;
function frame(now){
  const raw=(now-lastT)/1000;
  const dt=Math.min(0.05,raw);
  avgFrame=avgFrame*0.9+Math.min(0.5,raw)*0.1;
  lastT=now;
  update(dt);
  renderer.render(scene,camera);
  /* adaptive quality: keep the frame rate up on weaker GPUs */
  if(qStage<3&&raw>0&&raw<2){qSum+=raw;qSamples++;}
  if(qSamples>=45){
    const avg=qSum/qSamples;
    if(avg>0.048){                       // under ~21 fps
      if(qStage===0){
        renderer.setPixelRatio(1);
        sun.shadow.mapSize.set(1024,1024);
        if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null;}
        qStage=1;
      }else if(qStage===1){
        renderer.shadowMap.enabled=false;
        qStage=2;
      }else if(qStage===2){
        renderer.setPixelRatio(0.75);
        qStage=3;
      }
    }else{qStage=3;}
    qSamples=0;qSum=0;
  }
  requestAnimationFrame(frame);
}

/* camera occlusion grid */
const camGrid=new Map();
(function(){
  for(const t of trees){
    if(t.type===2)continue;
    const gy=groundH(t.x,t.y);
    const hgt=t.type===1?(11+t.r*0.95):(8+t.r*0.80);
    const cr=(t.type===1?t.r*0.46:t.r*0.62)*0.92;
    const k=((t.x/26)|0)+','+((t.y/26)|0);
    let a=camGrid.get(k); if(!a){a=[];camGrid.set(k,a);}
    a.push({x:t.x,z:t.y,cr:cr,base:gy+hgt*0.22,top:gy+hgt*1.02});
  }
})();
function camBlocked(px,py,pz){
  const cx=(px/26)|0, cz=(pz/26)|0;
  for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
    const a=camGrid.get((cx+i)+','+(cz+j));
    if(!a)continue;
    for(let k=0;k<a.length;k++){
      const t=a[k],dx=px-t.x,dz=pz-t.z;
      if(dx*dx+dz*dz<t.cr*t.cr && py>t.base && py<t.top) return true;
    }
  }
  return false;
}

/* first frame prep */
updateGrass(player.x,player.z,true);
document.getElementById('loading').style.opacity='0';
setTimeout(()=>{const l=document.getElementById('loading');if(l)l.style.display='none';},900);
setTimeout(()=>{
  const i=document.getElementById('intro');
  if(i){i.style.opacity='0';setTimeout(()=>{i.style.display='none';},1200);}
},2600);

window.__KCC={player,camera,scene,renderer,player3,trees:trees,
  inv:inv,ITEM_DEFS:ITEM_DEFS,DIST:DIST,invAdd:invAdd,tryPickup:tryPickup,
  pushOut:pushOut,nearestSolid:nearestSolid,distUpdate:distUpdate,
  toggleInventory:toggleInventory,toggleMeasure:toggleMeasure,toggleDebug:toggleDebug,
  get solids(){return solidCount;},get steps(){return stepCount;},
  get LOD_STATS(){return LOD_STATS;},get nearCount(){return nearNow.size;},
  fillGrass:function(){updateGrass(player.x,player.z,true);},
  get herbs(){return {placed:HERBS.length,shown:herbMesh.count,flowers:flowerMesh.count,first:HERBS[0]};},
  VIT:VIT,HOT:HOT,RUN:RUN,renderHotbar:renderHotbar,CAR:CAR,DRIVE:DRIVE,HUMAN:HUMAN,enterCar:enterCar,VIEW:VIEW,cycleView:cycleView,cycleDriveMode:cycleDriveMode,carAction:carAction,carAim:function(){return carAim;},carToggle:function(){return carToggle();},useItem:useItem,tryPickup:tryPickup,GROUND:GROUND,advance:function(h){VIT.awake+=h;VIT.clock+=h;updateVitals(h*60);},startSleep:startSleep,craft:craft,invCount:invCount,
  get grass(){let n=0,t=0;grassChunks.forEach(m=>{n++;t+=m.count;});return {tiles:n,tufts:t,queue:grassQueue.length};},CULL_UNI:CULL_UNI,
  get lodObjs(){return LOD_OBJS.length;},lodQuery:lodQuery,lodGrid:lodGrid,updateLOD:updateLOD,
  get measure(){return measure;},
  setCam:function(y,p,d){camYaw=y;camPitch=p;camDistTarget=d;camDist=d;snapCam=true;},
  warp:function(x,z){player.x=x;player.z=z;player.y=groundH(x,z);snapCam=true;},
  get camDist(){return camDist;},
  toggleRoads:function(v){scene.traverse(function(o){if(o.name==='ROAD')o.visible=v;});},
  get place(){return placeName();},
  get mapOpen(){return mapOpen;}};

requestAnimationFrame(frame);
})();

/* ==========================================================
   GTA-STYLE DRIVING  —  vehicle physics, camera, cockpit, interior
   ==========================================================
   Physics is a bicycle model with slip angles, a friction
   circle, load transfer, a six-speed auto box and a torque
   curve. It is arcade like GTA V, not a simulator: grip is
   generous, the handbrake breaks the rear loose on purpose,
   and the body rolls and pitches under load.
   ========================================================== */

/* ---------- 1. constants ---------- */
const VEH_GEARS=[3.30,2.10,1.55,1.20,0.97,0.80];
const VEH_FINAL=3.55, VEH_EFF=0.90;
const VEH_MASS=3050, VEH_IZZ=11800;
const VEH_MU=1.06;                 // tyre friction coefficient
const VEH_DRAG=4.9;                // 0.5*rho*Cd*A
const VEH_ROLL=470;                // rolling resistance, N
const VEH_PROFILE=[
  {name:'ECO',      cap:22, torque:0.80, shiftUp:4600},
  {name:'SPORT',    cap:33, torque:1.00, shiftUp:5400},
  {name:'EMERGENCY',cap:46, torque:1.28, shiftUp:5900}
];

/* ---------- 2. state ---------- */
const VEH={
  vx:0, vy:0, r:0,                 // body frame: forward, lateral, yaw rate
  yaw:0, x:0, z:0,
  steer:0, steerVis:0, throttle:0, brakeIn:0, hand:0,
  gear:1, rpm:760, shiftT:0,
  roll:0, pitch:0, ax:0, ay:0,
  spinF:0, spinR:0,
  slipF:0, slipR:0,
  camMode:1, lookYaw:0, lookPitch:0, lookT:0, orbit:0, orbitT:0,
  shake:0, skidT:0, hudT:0, mirrorT:0,
  airborne:0
};

/* dimensions filled in by rigVehicle() */
const VEH_DIM={R:0.446, L:5.28, track:2.0, a:2.55, b:2.73, eye:new T.Vector3()};
const VEH_RIG={wheels:[], steerPivot:null, steerAxis:new T.Vector3(0,0,1),
               doors:{}, cluster:null, mirror:null, lights:[], ready:false};

/* ---------- 3. small maths helpers ---------- */
function vClamp(v,a,b){return v<a?a:(v>b?b:v);}
function vLerp(a,b,t){return a+(b-a)*t;}
function vApproach(v,target,rate,dt){return v+(target-v)*Math.min(1,rate*dt);}
function vWrapPi(a){while(a>Math.PI)a-=Math.PI*2;while(a<-Math.PI)a+=Math.PI*2;return a;}

/* ---------- 4. rigging the model ---------- */
function vLocalBox(g){
  const b=new T.Box3(); let has=false;
  g.traverse(function(o){
    if(!o.isMesh||!o.geometry)return;
    o.geometry.computeBoundingBox();
    b.union(o.geometry.boundingBox); has=true;
  });
  return has?b:null;
}
/* bake the geometry so the group's origin sits at its centre */
function vRecentre(g){
  const b=vLocalBox(g); if(!b) return new T.Vector3();
  const c=new T.Vector3(); b.getCenter(c);
  g.traverse(function(o){ if(o.isMesh&&o.geometry) o.geometry.translate(-c.x,-c.y,-c.z); });
  g.position.add(c);
  return c;
}
/* normal of the flattest direction: the axis a wheel spins about */
function vFlatAxis(g){
  let n=0; const m=new T.Vector3();
  g.traverse(function(o){
    if(!o.isMesh||!o.geometry)return;
    const p=o.geometry.attributes.position;
    for(let i=0;i<p.count;i+=2){m.x+=p.getX(i);m.y+=p.getY(i);m.z+=p.getZ(i);n++;}
  });
  if(!n) return new T.Vector3(0,1,0);
  m.multiplyScalar(1/n);
  const C=[[0,0,0],[0,0,0],[0,0,0]];
  g.traverse(function(o){
    if(!o.isMesh||!o.geometry)return;
    const p=o.geometry.attributes.position;
    for(let i=0;i<p.count;i+=2){
      const x=p.getX(i)-m.x,y=p.getY(i)-m.y,z=p.getZ(i)-m.z;
      C[0][0]+=x*x;C[0][1]+=x*y;C[0][2]+=x*z;
      C[1][1]+=y*y;C[1][2]+=y*z;C[2][2]+=z*z;
    }
  });
  C[1][0]=C[0][1];C[2][0]=C[0][2];C[2][1]=C[1][2];
  const tr=C[0][0]+C[1][1]+C[2][2];
  /* power iteration on (trace*I - C) finds the smallest eigenvector */
  const v=new T.Vector3(0.31,1,0.24).normalize();
  for(let it=0;it<48;it++){
    v.set((tr-C[0][0])*v.x-C[0][1]*v.y-C[0][2]*v.z,
         -C[1][0]*v.x+(tr-C[1][1])*v.y-C[1][2]*v.z,
         -C[2][0]*v.x-C[2][1]*v.y+(tr-C[2][2])*v.z).normalize();
  }
  return v;
}
/* model units -> holder metres */
function vM(x,y,z){
  const k=CAR.k||1, p=CAR.carPos||{x:0,y:0,z:0};
  return new T.Vector3(x*k+p.x, y*k+p.y, z*k+p.z);
}

function rigVehicle(){
  if(VEH_RIG.ready||!CAR.root||!CAR.parts) return;
  VEH_RIG.ready=true;
  const k=CAR.k||1, P=CAR.parts, tilt=CAR.tilt;

  /* ---- wheels: steer pivot -> spin group -> baked meshes ---- */
  const wheelNames=[['FL',-1,1],['FR',1,1],['RL',-1,-1],['RR',1,-1]];
  for(const wn of wheelNames){
    const g=P['Wheel_'+wn[0]];
    if(!g) continue;
    const hub=g.position.clone();                 // model units, inside the scaled body
    const pivot=new T.Group();
    pivot.position.copy(hub);
    const spin=new T.Group();
    while(g.children.length) spin.add(g.children[0]);
    g.position.set(0,0,0);
    g.add(spin);
    pivot.add(g);
    g.parent.remove(g);
    tilt.add(pivot);
    VEH_RIG.wheels.push({name:wn[0],pivot:pivot,spin:spin,hub:hub,
                         front:(wn[2]>0),side:wn[1],y0:hub.y});
  }
  if(VEH_RIG.wheels.length===4){
    const fl=VEH_RIG.wheels[0], rl=VEH_RIG.wheels[2];
    VEH_DIM.L=Math.abs(fl.hub.z-rl.hub.z)*k;
    VEH_DIM.track=Math.abs(fl.hub.x-VEH_RIG.wheels[1].hub.x)*k;
    const wb=vLocalBox(P['Wheel_FL']);
    if(wb) VEH_DIM.R=(wb.max.y-wb.min.y)*0.5*k;
    VEH_DIM.a=VEH_DIM.L*0.48; VEH_DIM.b=VEH_DIM.L*0.52;
  }

  /* ---- steering wheel ---- */
  const sw=P['Steering_Wheel'];
  if(sw){
    const axis=vFlatAxis(sw).normalize();
    const c=vRecentre(sw);
    VEH_RIG.steerAxis.copy(axis);
    VEH_RIG.steerPivot=sw;
    VEH_RIG.steerCentre=c;
    /* hands on the rim, parented to the wheel so they turn with it */
    vAddHands(sw,axis,c);
  }

  /* ---- doors that swing open ---- */
  vRigDoor('Door_Driver', new T.Vector3(0,0,1));   // hinge at the front edge
  vRigDoor('Door_Entry',  new T.Vector3(0,0,1));

  /* ---- driver eye ---- */
  const eye=vM(-0.55,2.10,3.10);
  VEH_DIM.eye.copy(eye);
  const eyeNode=new T.Object3D();
  eyeNode.position.copy(eye);
  tilt.add(eyeNode);
  CAR.eyeNode=eyeNode;

  /* ---- lit instrument cluster ---- */
  vBuildCluster();

  /* ---- interior lighting ---- */
  vBuildInteriorLights();

  /* ---- skid marks ---- */
  vBuildSkid();

  /* ---- rear-view mirror feed ---- */
  vBuildMirror();
}
function vRigDoor(name,hingeSign){
  const g=CAR.parts[name]; if(!g) return;
  const b=vLocalBox(g); if(!b) return;
  /* hinge on the leading edge of the door, in model units */
  const hz=(hingeSign.z>0)?b.max.z:b.min.z;
  const cx=(b.min.x+b.max.x)*0.5;
  const hy=b.min.y;
  g.traverse(function(o){ if(o.isMesh&&o.geometry) o.geometry.translate(-cx,-hy,-hz); });
  g.position.set(cx,hy,hz);
  const pivot=new T.Group();
  pivot.position.copy(g.position);
  g.position.set(0,0,0);
  g.parent.remove(g);
  pivot.add(g);
  CAR.tilt.add(pivot);
  VEH_RIG.doors[name]={pivot:pivot,open:0,target:0};
}
function vAddHands(sw,axis,c){
  /* hands are placed in the cabin, not parented to the wheel, so they stay
     put and grip while the rim turns behind them */
  const skin=new T.MeshStandardMaterial({color:0x3c3128,roughness:0.78,metalness:0.0});
  const sleeve=new T.MeshStandardMaterial({color:0x15150f,roughness:0.92,metalness:0.0});
  const hub=vM(-0.55,1.872,3.869);
  for(const s of [-1,1]){
    const hand=new T.Group();
    hand.position.set(hub.x+s*0.150,hub.y-0.020,hub.z-0.040);
    hand.scale.setScalar(0.82);
    const palm=new T.Mesh(new T.BoxGeometry(0.088,0.105,0.062),skin);
    palm.rotation.z=s*0.16;
    hand.add(palm);
    const knuck=new T.Mesh(new T.BoxGeometry(0.082,0.040,0.052),skin);
    knuck.position.set(0,0.062,-0.006);
    knuck.rotation.z=s*0.16;
    hand.add(knuck);
    const cuff=new T.Mesh(new T.CylinderGeometry(0.046,0.050,0.12,10),sleeve);
    cuff.position.set(0,-0.10,0.006);
    hand.add(cuff);
    const arm=new T.Mesh(new T.CylinderGeometry(0.052,0.060,0.42,10),sleeve);
    arm.position.set(s*0.02,-0.33,-0.10);
    arm.rotation.x=0.34;
    arm.rotation.z=-s*0.06;
    hand.add(arm);
    CAR.tilt.add(hand);
  }
}

/* ---------- 5. instrument cluster ---------- */
const VEH_CLUSTER={canvas:null,tex:null,mesh:null,ctx:null,w:320,h:120};
function vBuildCluster(){
  const cv=mkCanvas(VEH_CLUSTER.w,VEH_CLUSTER.h);
  VEH_CLUSTER.canvas=cv;
  VEH_CLUSTER.ctx=cv.getContext('2d');
  const tex=new T.CanvasTexture(cv);
  tex.colorSpace=T.SRGBColorSpace;
  tex.anisotropy=4;
  VEH_CLUSTER.tex=tex;
  const mat=new T.MeshBasicMaterial({map:tex,transparent:true,toneMapped:false});
  const mesh=new T.Mesh(new T.PlaneGeometry(0.35,0.131),mat);
  /* binnacle on the dash crown, tilted back toward the driver */
  mesh.position.copy(vM(-0.55,1.905,4.05));
  mesh.rotation.y=Math.PI;
  mesh.rotation.x=0.55;
  CAR.tilt.add(mesh);
  VEH_CLUSTER.mesh=mesh;
  vDrawCluster();
}
function vDrawCluster(){
  const c=VEH_CLUSTER.ctx; if(!c) return;
  const W=VEH_CLUSTER.w,H=VEH_CLUSTER.h;
  const kmh=Math.abs(VEH.vx)*3.6;
  const prof=VEH_PROFILE[DRIVE.profile]||VEH_PROFILE[0];
  c.clearRect(0,0,W,H);
  /* backplate */
  c.fillStyle='rgba(6,9,11,0.94)';
  c.beginPath();
  if(c.roundRect) c.roundRect(0,0,W,H,14); else c.rect(0,0,W,H);
  c.fill();
  c.strokeStyle='rgba(120,150,170,0.35)'; c.lineWidth=2; c.stroke();
  /* rpm bar */
  const segs=26, on=Math.round(vClamp(VEH.rpm/6200,0,1)*segs);
  for(let i=0;i<segs;i++){
    const t=i/segs;
    c.fillStyle=(i<on)?(t>0.86?'#ff4d3d':(t>0.68?'#ffb03a':'#7ef0c0')):'rgba(90,110,120,0.30)';
    c.fillRect(16+i*(W-32)/segs,14,(W-32)/segs-3,7);
  }
  /* speed, centred so the wheel rim never covers it */
  c.textAlign='center'; c.textBaseline='alphabetic';
  c.fillStyle='#eaf6ff';
  c.font='bold 46px ui-monospace,Menlo,Consolas,monospace';
  c.fillText(String(Math.round(kmh)),W*0.58,H-30);
  c.font='bold 12px ui-sans-serif,system-ui,sans-serif';
  c.fillStyle='#7c93a2';
  c.fillText('KM/H',W*0.58,H-14);
  /* gear */
  c.textAlign='left';
  c.font='bold 40px ui-monospace,Menlo,Consolas,monospace';
  c.fillStyle=VEH.vx<-0.4?'#ffb03a':'#7ef0c0';
  c.fillText(VEH.vx<-0.4?'R':String(VEH.gear),16,H-30);
  /* profile + handbrake lamp */
  c.font='bold 12px ui-sans-serif,system-ui,sans-serif';
  c.fillStyle='#8fa3b1';
  c.fillText(prof.name,16,38);
  if(VEH.hand>0.1){
    c.fillStyle='#ff4d3d';
    c.beginPath(); c.arc(W-24,H*0.42,8,0,6.3); c.fill();
  }
  if(VEH_CLUSTER.tex) VEH_CLUSTER.tex.needsUpdate=true;
}

/* ---------- 6. interior lights ---------- */
function vBuildInteriorLights(){
  const grp=new T.Group();
  const spots=[[0,2.80,1.6],[0,2.80,-0.4],[0,2.80,-3.0]];
  for(const s of spots){
    const l=new T.PointLight(0xffd9a0,0,4.2,2.0);
    l.position.copy(vM(s[0],s[1],s[2]));
    grp.add(l);
    VEH_RIG.lights.push(l);
  }
  const amb=new T.PointLight(0xbfd8ff,0,6.0,2.0);
  amb.position.copy(vM(0,2.2,3.0));
  grp.add(amb);
  VEH_RIG.lights.push(amb);
  CAR.tilt.add(grp);
  CAR.interiorLightGroup=grp;
}
function vSetInteriorLights(on){
  for(const l of VEH_RIG.lights) l.intensity=on?2.4:0;
}

/* ---------- 7. skid marks ---------- */
const VEH_SKID={mesh:null,idx:0,n:360};
function vBuildSkid(){
  const g=new T.PlaneGeometry(0.30,0.85);
  g.rotateX(-Math.PI*0.5);
  const m=new T.MeshBasicMaterial({color:0x14140f,transparent:true,opacity:0.30,
    depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3});
  const mesh=new T.InstancedMesh(g,m,VEH_SKID.n);
  mesh.frustumCulled=false;
  const d=new T.Object3D(); d.scale.set(0.0001,0.0001,0.0001); d.updateMatrix();
  for(let i=0;i<VEH_SKID.n;i++) mesh.setMatrixAt(i,d.matrix);
  mesh.instanceMatrix.needsUpdate=true;
  scene.add(mesh);
  VEH_SKID.mesh=mesh;
}
function vDropSkid(x,z,yaw){
  const mesh=VEH_SKID.mesh; if(!mesh) return;
  const d=new T.Object3D();
  d.position.set(x,groundH(x,z)+0.025,z);
  d.rotation.set(0,yaw,0);
  d.scale.set(1,1,1);
  d.updateMatrix();
  mesh.setMatrixAt(VEH_SKID.idx%VEH_SKID.n,d.matrix);
  mesh.instanceMatrix.needsUpdate=true;
  VEH_SKID.idx++;
}

/* ---------- 8. rear-view mirror ---------- */
const VEH_MIRROR={cam:null,target:null,mesh:null,plane:null};
function vBuildMirror(){
  const target=new T.WebGLRenderTarget(256,128,{depthBuffer:true});
  const cam=new T.PerspectiveCamera(58,2,0.4,420);
  const mat=new T.MeshBasicMaterial({map:target.texture,toneMapped:false});
  const mesh=new T.Mesh(new T.PlaneGeometry(0.34,0.10),mat);
  mesh.position.copy(vM(0,2.26,3.92));
  mesh.rotation.y=Math.PI;
  mesh.rotation.x=0.16;
  mesh.visible=false;
  CAR.tilt.add(mesh);
  VEH_MIRROR.cam=cam; VEH_MIRROR.target=target; VEH_MIRROR.mesh=mesh;
}
function vUpdateMirror(){
  if(!VEH_MIRROR.mesh||!VEH_MIRROR.mesh.visible) return;
  if(S.quality==='low') return;
  VEH.mirrorT++;
  if(VEH.mirrorT%4!==0) return;
  CAR.tilt.updateWorldMatrix(true,true);
  const cam=VEH_MIRROR.cam;
  cam.position.copy(vM(0,2.45,-4.6).applyMatrix4(CAR.tilt.matrixWorld));
  cam.up.set(0,1,0);
  cam.lookAt(vM(0,2.20,-16).applyMatrix4(CAR.tilt.matrixWorld));
  VEH_MIRROR.mesh.visible=false;
  const prevTarget=renderer.getRenderTarget();
  renderer.setRenderTarget(VEH_MIRROR.target);
  renderer.render(scene,cam);
  renderer.setRenderTarget(prevTarget);
  VEH_MIRROR.mesh.visible=true;
}

/* ---------- 9. input ---------- */
function vReadInput(){
  let th=0, br=0, st=0;
  if(keys['w']||keys['arrowup'])   th+=1;
  if(keys['s']||keys['arrowdown']) br+=1;
  if(keys['a']||keys['arrowleft']) st+=1;
  if(keys['d']||keys['arrowright'])st-=1;
  if(touchStick.active) st-=touchStick.dx;
  if(DRIVE.accel) th+=1;
  if(DRIVE.brake) br+=1;
  if(DRIVE.rev)   br+=1;
  if(DRIVE.handbrake||keys[' ']) VEH.hand=1; else VEH.hand=vApproach(VEH.hand,0,14,1/60);
  VEH.throttle=vClamp(th,0,1);
  VEH.brakeIn=vClamp(br,0,1);
  VEH.steerT=vClamp(st,-1,1);
}

/* ---------- 10. physics ---------- */
function vTorque(rpm){
  const x=rpm;
  if(x<700)  return 400;
  if(x<1500) return 400+(730-400)*(x-700)/800;
  if(x<2700) return 730;
  if(x<4300) return 730-(730-520)*(x-2700)/1600;
  return Math.max(250,520-(x-4300)*0.11);
}
function vStepPhysics(dt){
  const prof=VEH_PROFILE[DRIVE.profile]||VEH_PROFILE[0];
  const R=VEH_DIM.R, L=VEH_DIM.L;
  const a=VEH_DIM.a, b=VEH_DIM.b;
  const speed=Math.hypot(VEH.vx,VEH.vy);

  /* ---- steering: speed sensitive lock, like GTA ---- */
  const maxLock=0.62/(1+Math.abs(VEH.vx)*0.052);
  VEH.steer=vApproach(VEH.steer,VEH.steerT*maxLock,9,dt);
  VEH.steerVis=vApproach(VEH.steerVis,VEH.steerT,11,dt);

  /* ---- gearbox ---- */
  const wheelRPS=Math.abs(VEH.vx)/(R*Math.PI*2);
  let rpm=wheelRPS*VEH_GEARS[VEH.gear-1]*VEH_FINAL*60;
  rpm=Math.max(rpm,760+VEH.throttle*1500);
  if(VEH.shiftT>0) VEH.shiftT-=dt;
  else if(rpm>prof.shiftUp&&VEH.gear<6&&VEH.vx>0){VEH.gear++;VEH.shiftT=0.28;}
  else if(rpm<1400&&VEH.gear>1&&VEH.vx>0.4){VEH.gear--;VEH.shiftT=0.22;}
  VEH.rpm=vLerp(VEH.rpm,vClamp(rpm,700,6400),Math.min(1,dt*9));

  /* ---- longitudinal forces ---- */
  let fLong=0;
  const cap=prof.cap;
  const governor=vClamp((cap-Math.abs(VEH.vx))/5,0,1);
  if(VEH.throttle>0.02){
    const gr=VEH_GEARS[VEH.gear-1];
    let drive=vTorque(VEH.rpm)*gr*VEH_FINAL*VEH_EFF/R;
    drive*=prof.torque*VEH.throttle*governor;
    /* launch slip: a heavy RV lights the rear tyres off the line */
    if(Math.abs(VEH.vx)<3.5) drive*=1.30;
    fLong+=drive;
  }
  if(VEH.brakeIn>0.02){
    const Fb=VEH_MU*VEH_MASS*9.81*0.92*VEH.brakeIn;
    if(VEH.vx>0.6)      fLong-=Fb;                        // braking
    else if(VEH.throttle<0.02) fLong-=VEH_MU*VEH_MASS*9.81*0.55*VEH.brakeIn; // reverse
  }
  if(VEH.hand>0.05) fLong-=VEH_MU*VEH_MASS*9.81*0.22*VEH.hand;
  /* resistances */
  if(VEH.throttle<0.05&&Math.abs(VEH.vx)>0.4)
    fLong-=Math.sign(VEH.vx)*Math.min(2300,Math.abs(VEH.vx)*300);
  fLong-=Math.sign(VEH.vx)*VEH_DRAG*VEH.vx*VEH.vx;
  if(Math.abs(VEH.vx)>0.15) fLong-=Math.sign(VEH.vx)*VEH_ROLL;
  else if(VEH.throttle<0.02&&VEH.brakeIn<0.02) VEH.vx*=Math.max(0,1-6*dt);

  /* ---- vertical load, with transfer ---- */
  const g=9.81;
  const FzF0=VEH_MASS*g*b/L, FzR0=VEH_MASS*g*a/L;
  const FzF=vClamp(FzF0-VEH_MASS*VEH.ax*0.55/L*1.0,0.25*FzF0,1.9*FzF0);
  const FzR=vClamp(FzR0+VEH_MASS*VEH.ax*0.55/L*1.0,0.25*FzR0,1.9*FzR0);

  /* ---- lateral: slip angles on each axle ---- */
  const u=Math.max(Math.abs(VEH.vx),1.2);
  const d=VEH.steer;
  const af=Math.atan2(VEH.vy+a*VEH.r,u)-d*Math.sign(VEH.vx||1);
  const ar=Math.atan2(VEH.vy-b*VEH.r,u);
  let Cf=118000, Cr=142000;
  let muF=VEH_MU, muR=VEH_MU;
  if(VEH.hand>0.05){ muR*=vLerp(1,0.42,VEH.hand); Cr*=vLerp(1,0.46,VEH.hand); }
  let Fyf=vClamp(-Cf*af,-muF*FzF,muF*FzF);
  let Fyr=vClamp(-Cr*ar,-muR*FzR,muR*FzR);
  VEH.slipF=Math.abs(af); VEH.slipR=Math.abs(ar);

  /* ---- integrate ---- */
  const ax=fLong/VEH_MASS;
  const ay=(Fyf*Math.cos(d)+Fyr)/VEH_MASS;
  const yawAcc=(a*Fyf*Math.cos(d)-b*Fyr)/VEH_IZZ;

  VEH.vx+=(ax+VEH.r*VEH.vy)*dt;
  VEH.vy+=(ay-VEH.r*VEH.vx)*dt;
  VEH.r+=yawAcc*dt;

  /* low-speed: blend to a kinematic bicycle so parking is stable */
  const blend=vClamp(speed/3.2,0,1);
  const kin=(VEH.vx*Math.tan(d))/L;
  VEH.r=vLerp(kin,VEH.r,blend);
  VEH.vy*=vLerp(0.75,1,blend);

  /* yaw damping: keeps it planted at speed, like GTA's assist */
  VEH.r*=Math.max(0,1-0.55*dt);
  /* hard stops */
  if(Math.abs(VEH.vx)<0.12&&VEH.throttle<0.02&&VEH.brakeIn<0.02) VEH.vx*=0.5;
  VEH.vx=vClamp(VEH.vx,-9,cap+1);
  VEH.ay=ay; VEH.ax=ax;

  /* ---- move in the world ---- */
  const cy=Math.cos(VEH.yaw), sy=Math.sin(VEH.yaw);
  const wx=VEH.vx*sy+VEH.vy*cy;
  const wz=VEH.vx*cy-VEH.vy*sy;
  VEH.x+=wx*dt; VEH.z+=wz*dt;
  VEH.yaw+=VEH.r*dt;
  VEH.yaw=vWrapPi(VEH.yaw);

  /* ---- collide with the world: probe the nose and the tail ---- */
  {
    const probeF=3.0, pr=1.45;
    const dirX=Math.sin(VEH.yaw), dirZ=Math.cos(VEH.yaw);
    for(let si=0;si<2;si++){
      const sgn=si===0?1:-1;
      const px=VEH.x+dirX*probeF*sgn, pz=VEH.z+dirZ*probeF*sgn;
      const hit=nearestSolid(px,pz,pr+1.2);
      if(!hit||hit.d>=pr) continue;
      if(hit.s.kind==='car') continue;   /* never collide with our own parked body */
      const s=hit.s;
      let nx=px-s.x, nz=pz-s.z;
      const len=Math.hypot(nx,nz)||1; nx/=len; nz/=len;
      VEH.x+=nx*(pr-hit.d); VEH.z+=nz*(pr-hit.d);
      const impact=Math.abs(VEH.vx);
      if(impact>3){
        VEH.vx*=-0.14; VEH.vy*=0.35; VEH.r*=0.45;
        VEH.shake=Math.min(0.9,impact*0.05);
        if(impact>6&&Math.random()<0.7) footPuff(px,groundH(px,pz),pz,0.9);
      }else{ VEH.vx*=0.4; VEH.vy*=0.4; }
      break;
    }
  }
  /* world bounds */
  if(VEH.x<20||VEH.x>WORLD-20||VEH.z<20||VEH.z>WORLD-20){
    VEH.x=vClamp(VEH.x,20,WORLD-20); VEH.z=vClamp(VEH.z,20,WORLD-20);
    VEH.vx*=0.3; VEH.vy*=0.3;
  }

  /* ---- body attitude: roll, pitch, squat ---- */
  const rollT=vClamp(VEH.ay*0.015,-0.095,0.095);
  const pitchT=vClamp(-VEH.ax*0.011,-0.055,0.055);
  VEH.roll=vApproach(VEH.roll,rollT,7,dt);
  VEH.pitch=vApproach(VEH.pitch,pitchT,7,dt);

  /* ---- wheel spin ---- */
  const spinRate=VEH.vx/R;
  VEH.spinF+=spinRate*dt;
  VEH.spinR+=spinRate*dt;
  if(VEH.hand>0.05) VEH.spinR-=spinRate*dt*VEH.hand;

  /* ---- skid marks + smoke ---- */
  const slipping=(Math.abs(VEH.vy)>3.4||VEH.slipR>0.19||(VEH.hand>0.4&&Math.abs(VEH.vx)>3));
  VEH.skidT+=dt;
  if(slipping&&Math.abs(VEH.vx)>2&&VEH.skidT>0.035){
    VEH.skidT=0;
    for(const w of VEH_RIG.wheels){
      if(w.front) continue;
      const wp=w.pivot.getWorldPosition(new T.Vector3());
      vDropSkid(wp.x,wp.z,VEH.yaw);
      if(Math.random()<0.25) footPuff(wp.x,wp.y-0.3,wp.z,0.55);
    }
  }
}

/* ---------- 11. apply state to the model ---------- */
function vApplyToCar(dt){
  const root=CAR.root;
  root.position.x=VEH.x; root.position.z=VEH.z;
  root.position.y=groundH(VEH.x,VEH.z);
  root.rotation.y=VEH.yaw;
  /* the body leans; the wheels stay on the road */
  const tilt=CAR.tilt;
  if(tilt){
    tilt.rotation.z=VEH.roll;
    tilt.rotation.x=VEH.pitch;
  }
  /* per-wheel suspension travel */
  for(const w of VEH_RIG.wheels){
    const wp=w.pivot.getWorldPosition(new T.Vector3());
    const gh=groundH(wp.x,wp.z);
    const want=gh+VEH_DIM.R;
    let dy=(want-(wp.y-VEH_DIM.R));
    dy=vClamp(dy,-0.10,0.10);
    w.pivot.position.y=vApproach(w.pivot.position.y,w.y0+dy/ (CAR.k||1),9,dt);
    if(w.front) w.pivot.rotation.y=VEH.steer;
    w.spin.rotation.x=(w.front?VEH.spinF:VEH.spinR);
  }
  /* steering wheel */
  if(VEH_RIG.steerPivot){
    const ang=-VEH.steer*3.6;
    VEH_RIG.steerPivot.quaternion.setFromAxisAngle(VEH_RIG.steerAxis,ang);
  }
  /* doors */
  for(const k in VEH_RIG.doors){
    const d=VEH_RIG.doors[k];
    d.open=vApproach(d.open,d.target,7,dt);
    d.pivot.rotation.y=(k==='Door_Driver'?1:-1)*d.open*1.15;
  }
  player.x=VEH.x; player.z=VEH.z; player.y=root.position.y;
  DRIVE.speed=VEH.vx;
  DRIVE.heading=VEH.yaw;
}

/* ---------- 12. cameras ---------- */
const VEH_CAM={pos:new T.Vector3(),look:new T.Vector3(),init:false,fov:56};
function vCameraChase(dt){
  const speed=Math.abs(VEH.vx);
  const cy=Math.cos(VEH.yaw), sy=Math.sin(VEH.yaw);
  const root=CAR.root.position;
  /* follow the direction of travel, but never more than 40 deg off the nose */
  const velYaw=(speed>2.2)?Math.atan2(VEH.vx*sy+VEH.vy*cy,VEH.vx*cy-VEH.vy*sy):VEH.yaw;
  let blend=vClamp(vWrapPi(velYaw-VEH.yaw),-0.7,0.7)*0.55;
  const camYaw=VEH.yaw+blend+VEH.orbit;
  const dist=8.6+vClamp(speed*0.14,0,4.2);
  const height=3.25+vClamp(speed*0.028,0,1.3);
  const want=new T.Vector3(
    root.x-Math.sin(camYaw)*dist,
    root.y+height,
    root.z-Math.cos(camYaw)*dist
  );
  /* spring, slower than the car so the camera lags like GTA */
  if(!VEH_CAM.init){VEH_CAM.pos.copy(want);VEH_CAM.look.copy(root);VEH_CAM.init=true;}
  const k1=1-Math.exp(-dt*5.2);
  VEH_CAM.pos.lerp(want,k1);
  /* ground and foliage avoidance */
  const gh=groundH(VEH_CAM.pos.x,VEH_CAM.pos.z)+0.85;
  if(VEH_CAM.pos.y<gh) VEH_CAM.pos.y=gh;
  const target=new T.Vector3(root.x,root.y+1.45,root.z);
  let f=0;
  for(let i=1;i<=8;i++){
    const t=i/8;
    if(camBlocked(target.x+(VEH_CAM.pos.x-target.x)*t,
                  target.y+(VEH_CAM.pos.y-target.y)*t,
                  target.z+(VEH_CAM.pos.z-target.z)*t)){f=Math.max(0.18,t-0.12);break;}
  }
  if(f>0){
    VEH_CAM.pos.set(target.x+(VEH_CAM.pos.x-target.x)*f,
                   target.y+(VEH_CAM.pos.y-target.y)*f,
                   target.z+(VEH_CAM.pos.z-target.z)*f);
  }
  /* look a little ahead of the nose */
  const ahead=new T.Vector3(
    root.x+Math.sin(VEH.yaw)*(6+speed*0.30),
    root.y+1.30,
    root.z+Math.cos(VEH.yaw)*(6+speed*0.30)
  );
  VEH_CAM.look.lerp(ahead,1-Math.exp(-dt*7.5));
  camera.position.copy(VEH_CAM.pos);
  camera.up.set(0,1,0);
  camera.lookAt(VEH_CAM.look);
  camera.rotateZ(-VEH.roll*0.55);
  /* shake at speed and on impact */
  VEH.shake*=Math.max(0,1-3.2*dt);
  const sh=VEH.shake+Math.max(0,(speed-18))*0.0016;
  if(sh>0.001){
    camera.position.x+=(Math.random()-0.5)*sh;
    camera.position.y+=(Math.random()-0.5)*sh;
    camera.position.z+=(Math.random()-0.5)*sh;
  }
  const fovT=56+vClamp(speed*0.62,0,22);
  VEH_CAM.fov=vApproach(VEH_CAM.fov,fovT,3.2,dt);
  if(Math.abs(camera.fov-VEH_CAM.fov)>0.05){camera.fov=VEH_CAM.fov;camera.updateProjectionMatrix();}
}
function vCameraCinematic(dt){
  const root=CAR.root.position;
  const a=VEH.yaw;
  camera.position.set(root.x-Math.sin(a)*17,root.y+11,root.z-Math.cos(a)*17);
  camera.up.set(0,1,0);
  camera.lookAt(root.x+Math.sin(a)*4,root.y+1.2,root.z+Math.cos(a)*4);
  const fovT=52;
  if(Math.abs(camera.fov-fovT)>0.05){camera.fov=fovT;camera.updateProjectionMatrix();}
}
function vCameraCockpit(dt){
  const eye=CAR.eyeNode?CAR.eyeNode.getWorldPosition(new T.Vector3()):CAR.root.position.clone();
  camera.position.copy(eye);
  /* free look springs back to centre after a moment, like GTA */
  VEH.lookT+=dt;
  if(VEH.lookT>1.4&&!pointerLook){
    VEH.lookYaw=vApproach(VEH.lookYaw,0,3.5,dt);
    VEH.lookPitch=vApproach(VEH.lookPitch,0,3.5,dt);
  }
  const yaw=VEH.yaw+Math.PI+VEH.lookYaw;
  const pitch=VEH.lookPitch;
  camera.rotation.set(pitch,yaw,VEH.roll*0.85,'YXZ');
  /* head bob and engine vibration */
  const sp=Math.abs(VEH.vx);
  const bob=Math.sin(performance.now()*0.021)*(0.0016+sp*0.00018);
  camera.position.y+=bob;
  const fovT=52+Math.min(9,sp*0.24);
  VEH_CAM.fov=vApproach(VEH_CAM.fov,fovT,4,dt);
  if(Math.abs(camera.fov-VEH_CAM.fov)>0.05){camera.fov=VEH_CAM.fov;camera.updateProjectionMatrix();}
}

/* ---------- 13. HUD ---------- */
function vHud(dt){
  VEH.hudT+=dt;
  if(VEH.hudT>0.09){VEH.hudT=0;vDrawCluster();}
  const wrap=document.getElementById('mini-wrap');
  if(wrap&&!wrap.classList.contains('gta')) wrap.classList.add('gta');
  if(wrap&&wrap.style.display==='none') wrap.style.display='block';
  const hint=document.getElementById('hint');
  if(hint&&hint.style.display!=='none') hint.style.display='none';
}

/* ---------- 14. the per-frame drive tick ---------- */
function driveTick(dt){
  if(!CAR.root) return false;
  rigVehicle();
  vReadInput();
  vStepPhysics(dt);
  vApplyToCar(dt);
  if(VIEW.mode===0){
    camera.near=0.05;
    vCameraCockpit(dt);
  }else{
    camera.near=0.1;
    if(VIEW.mode===2) vCameraCinematic(dt); else vCameraChase(dt);
  }
  if(camera.near!==camera.userData.near){
    camera.userData.near=camera.near;
    camera.updateProjectionMatrix();
  }
  if(VEH_MIRROR.mesh) VEH_MIRROR.mesh.visible=(VIEW.mode===0);
  /* the model's windscreen seal is a solid slab across the glass: it would
     black out the driver's view, so it is only drawn from outside */
  const seal=CAR.parts&&CAR.parts['Windshield_Seal'];
  if(seal) seal.visible=(VIEW.mode!==0);
  vUpdateMirror();

  /* world follow, as the walking branch does */
  sun.position.set(player.x-90,player.y+120,player.z-70);
  sun.target.position.set(player.x,player.y,player.z);
  sun.target.updateMatrixWorld();
  sky.position.copy(camera.position);
  updateGrass(player.x,player.z);
  updateLOD(player.x,player.z);
  updateThrow(dt); updateCarAim(dt); updateDust(dt);
  updateVitals(dt);
  if(HUMAN.mixer) HUMAN.mixer.update(dt);
  if(vitT>0.12){vitT=0;renderVitals();}
  vHud(dt);
  if(mapOpen)drawFullMap();
  drawMinimap();
  updatePlace();
  return true;
}

/* ---------- 15. the interior ---------- */
const VEH_INT={
  x:0.5, z:1.45, yaw:0, pitch:0,
  eyeH:1.58, radius:0.17,
  boxes:null, door:0
};
function vInteriorBoxes(){
  if(VEH_INT.boxes) return VEH_INT.boxes;
  const k=CAR.k||1;
  const raw=[
    [-1.14,-0.37,-1.36, 0.92],   // kitchen run
    [ 0.23, 1.14,-1.40, 0.90],   // dinette
    [ 0.08, 1.16,-2.48,-1.34],   // washroom
    [-1.12, 1.12,-4.32,-2.52],   // bedroom
    [-0.90, 0.90, 1.54, 2.12],   // lounge
    [-0.82, 0.82, 2.98, 3.54]    // cab seats
  ];
  VEH_INT.boxes=raw.map(function(b){
    return {x0:b[0]*k,x1:b[1]*k,z0:b[2]*k,z1:b[3]*k};
  });
  return VEH_INT.boxes;
}
function vInteriorPush(p){
  const boxes=vInteriorBoxes(), r=VEH_INT.radius;
  for(let it=0;it<2;it++){
    for(const b of boxes){
      if(p.x>b.x0-r&&p.x<b.x1+r&&p.z>b.z0-r&&p.z<b.z1+r){
        const dl=Math.abs(p.x-(b.x0-r)), dr=Math.abs((b.x1+r)-p.x);
        const db=Math.abs(p.z-(b.z0-r)), df=Math.abs((b.z1+r)-p.z);
        const m=Math.min(dl,dr,db,df);
        if(m===dl) p.x=b.x0-r;
        else if(m===dr) p.x=b.x1+r;
        else if(m===db) p.z=b.z0-r;
        else p.z=b.z1+r;
      }
    }
  }
  /* shell */
  const k=CAR.k||1;
  p.x=vClamp(p.x,-1.10*k,1.10*k);
  p.z=vClamp(p.z,-2.48*k,3.58*k);
  return p;
}
function interiorTick(dt){
  if(!CAR.root) return false;
  rigVehicle();
  const k=CAR.k||1;
  let mv=0,ms=0;
  if(touchStick.active){mv=-touchStick.dy;ms=-touchStick.dx;}
  if(keys['w']||keys['arrowup'])mv+=1;
  if(keys['s']||keys['arrowdown'])mv-=1;
  if(keys['a']||keys['arrowleft'])ms-=1;
  if(keys['d']||keys['arrowright'])ms+=1;
  /* movement is in the car's own frame: +x is left, +z is forward */
  const cy=Math.cos(VEH.yaw), sy=Math.sin(VEH.yaw);
  const p={x:VEH_INT.x,z:VEH_INT.z};
  p.x+=ms*dt*1.55;
  p.z+=mv*dt*1.55;
  vInteriorPush(p);
  VEH_INT.x=p.x; VEH_INT.z=p.z;
  /* the walker faces where the camera looks */
  if(!pointerLook&&VEH_INT.turned===undefined) VEH_INT.turned=false;

  const root=CAR.root.position;
  const wx=root.x+VEH_INT.x*cy+VEH_INT.z*sy;
  const wz=root.z-VEH_INT.x*sy+VEH_INT.z*cy;
  camera.position.set(wx,root.y+ (0.92*k) + VEH_INT.eyeH, wz);
  camera.rotation.set(VEH_INT.pitch,VEH.yaw+Math.PI+VEH_INT.yaw,0,'YXZ');
  if(camera.near!==0.04){camera.near=0.04;camera.updateProjectionMatrix();}
  if(Math.abs(camera.fov-68)>0.05){camera.fov=68;camera.updateProjectionMatrix();}

  /* door swings open while you are inside */
  if(VEH_RIG.doors['Door_Entry']) VEH_RIG.doors['Door_Entry'].target=0.55;
  for(const kk in VEH_RIG.doors){
    const d=VEH_RIG.doors[kk];
    d.open=vApproach(d.open,d.target,6,dt);
    d.pivot.rotation.y=(kk==='Door_Driver'?1:-1)*d.open*1.15;
  }
  vSetInteriorLights(true);

  sun.position.set(player.x-90,player.y+120,player.z-70);
  sun.target.position.set(player.x,player.y,player.z);
  sun.target.updateMatrixWorld();
  sky.position.copy(camera.position);
  updateGrass(player.x,player.z);
  updateLOD(player.x,player.z);
  updateThrow(dt); updateCarAim(dt); updateDust(dt);
  updateVitals(dt);
  if(HUMAN.mixer) HUMAN.mixer.update(dt);
  if(vitT>0.12){vitT=0;renderVitals();}
  if(mapOpen)drawFullMap();
  drawMinimap();
  updatePlace();
  return true;
}

/* ---------- 16. hooks from the rest of the game ---------- */
function vehOnEnter(mode){
  VEH.yaw=CAR.root.rotation.y;
  VEH.x=CAR.root.position.x; VEH.z=CAR.root.position.z;
  VEH.vx=0; VEH.vy=0; VEH.r=0; VEH.steer=0; VEH.gear=1; VEH.rpm=760;
  VEH.roll=0; VEH.pitch=0; VEH.shake=0;
  VEH_CAM.init=false;
  VEH.camMode=VIEW.mode;
  if(mode==='drive'){
    if(VEH_RIG.doors['Door_Driver']) VEH_RIG.doors['Door_Driver'].target=0;
    VEH_INT.yaw=0; VEH_INT.pitch=0;
  }else{
    /* stand just inside the habitation door */
    VEH_INT.x=0.45*CAR.k; VEH_INT.z=1.45*CAR.k;
    VEH_INT.yaw=0; VEH_INT.pitch=-0.04;
    vSetInteriorLights(true);
  }
  const wrap=document.getElementById('mini-wrap');
  if(wrap){wrap.classList.add('gta');wrap.style.display='block';}
  const vb=document.getElementById('viewBtn');
  if(vb) vb.textContent=(VIEW.mode===0?'CAM':(VIEW.mode===1?'CHASE':'CINE'));
}
function vehOnExit(){
  const seal0=CAR.parts&&CAR.parts['Windshield_Seal'];
  if(seal0) seal0.visible=true;
  if(VEH_RIG.doors['Door_Driver']) VEH_RIG.doors['Door_Driver'].target=0;
  if(VEH_RIG.doors['Door_Entry']) VEH_RIG.doors['Door_Entry'].target=0;
  vSetInteriorLights(false);
  VEH.vx=0; VEH.vy=0; VEH.r=0;
  camera.near=0.1; camera.fov=56; camera.updateProjectionMatrix();
  VEH_CAM.init=false;
  const wrap=document.getElementById('mini-wrap');
  if(wrap){wrap.classList.remove('gta');wrap.style.display='none';}
  const hint=document.getElementById('hint');
  if(hint) hint.style.display='';
}
/* mouse look inside the car */
function vehLook(dx,dy){
  if(!CAR.inside) return;
  if(CAR.mode==='drive'&&VIEW.mode===0){
    VEH.lookYaw=vClamp(VEH.lookYaw-dx*0.0042,-2.0,2.0);
    VEH.lookPitch=vClamp(VEH.lookPitch+dy*0.0032,-0.55,0.5);
    VEH.lookT=0;
  }else if(CAR.mode==='drive'){
    VEH.orbit=vClamp(VEH.orbit-dx*0.0045,-2.6,2.6);
    VEH.orbitT=0;
  }else{
    VEH_INT.yaw=vClamp(VEH_INT.yaw-dx*0.0042,-2.2,2.2);
    VEH_INT.pitch=vClamp(VEH_INT.pitch+dy*0.0032,-0.7,0.7);
  }
}
/* camera cycling while driving */
function vehCycleCam(){
  VIEW.mode=(VIEW.mode+1)%3;
  const b=document.getElementById('viewBtn');
  if(b)b.textContent=VIEW.mode===0?'CAM':(VIEW.mode===1?'CHASE':'CINE');
  toast(VIEW.mode===0?'Cockpit':(VIEW.mode===1?'Chase camera':'Cinematic'));
  VEH_CAM.init=false;
}

/* ---------- 17. debug surface ---------- */
function vehProbe(){
  const rc=new T.Raycaster();
  const eye=CAR.eyeNode.getWorldPosition(new T.Vector3());
  const dir=new T.Vector3(Math.sin(VEH.yaw),0,Math.cos(VEH.yaw));
  rc.set(eye,dir); rc.far=14;
  const hits=rc.intersectObjects(CAR.meshes,false);
  return hits.slice(0,6).map(function(h){
    return {d:+h.distance.toFixed(2),mat:(h.object.material&&h.object.material.name)||'?',
            y:+h.point.y.toFixed(2),z:+h.point.z.toFixed(2)};
  });
}

if(window.__KCC){
  window.__KCC.VEH=VEH;
  window.__KCC.VEH_RIG=VEH_RIG;
  window.__KCC.VEH_DIM=VEH_DIM;
  window.__KCC.VEH_SKID=VEH_SKID;
  window.__KCC.rigVehicle=rigVehicle;
  window.__KCC.vehProbe=vehProbe;
}

/**
 * Mesh & Plexi Lamp Builder — scene, sculpting, UI and export.
 * Static ES module, no build step. three.js is loaded from a CDN through the import map in index.html.
 */
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {STLExporter} from 'three/addons/exporters/STLExporter.js';

const $=s=>document.querySelector(s);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=(v,d=1)=>Number(v).toFixed(d);

import {MESHES,METALS,PLEXI,BULBS,phys,fbm} from './materials.js';


/* ---------- scene ---------- */
const view=$('#view');
const renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:false});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
renderer.toneMapping=THREE.ACESFilmicToneMapping;
view.appendChild(renderer.domElement);
$('#loading').remove();
const scene=new THREE.Scene();
const camera=new THREE.PerspectiveCamera(38,1,1,2000);
camera.position.set(0,28,115);
const controls=new OrbitControls(camera,renderer.domElement);
controls.target.set(0,-2,0);controls.enableDamping=true;controls.minDistance=20;controls.maxDistance=500;
const pmrem=new THREE.PMREMGenerator(renderer);
scene.environment=pmrem.fromScene(new RoomEnvironment(),0.04).texture;
const hemi=new THREE.HemisphereLight(0xffffff,0xb8b2a8,1);scene.add(hemi);
const key=new THREE.DirectionalLight(0xffffff,1.4);key.position.set(60,120,80);scene.add(key);
const bulbLight=new THREE.PointLight(0xffb36b,500,0,2);scene.add(bulbLight);
const composer=new EffectComposer(renderer);
composer.addPass(new RenderPass(scene,camera));
const bloom=new UnrealBloomPass(new THREE.Vector2(256,256),0.4,0.5,0.82);composer.addPass(bloom);
composer.addPass(new OutputPass());

const lampG=new THREE.Group();scene.add(lampG);
const fixG=new THREE.Group();scene.add(fixG);
const bulbG=new THREE.Group();scene.add(bulbG);
const glass=new THREE.Mesh(new THREE.SphereGeometry(3.2,32,20),new THREE.MeshStandardMaterial({color:0xffffff,transparent:true,opacity:.25,roughness:.05,metalness:0}));
const core=new THREE.Mesh(new THREE.SphereGeometry(1.3,20,12),new THREE.MeshBasicMaterial({color:0xffc27a}));
bulbG.add(glass,core);

const GLOW={uBulb:{value:new THREE.Vector3()},uGlow:{value:1},uGlowCol:{value:new THREE.Color(1,.6,.28)},uFall:{value:16}};
function makeMat(){
 const m=new THREE.MeshStandardMaterial({side:THREE.DoubleSide,transparent:true});
 m.userData.u={uPitch:{value:1},uWire:{value:.2},uMesh:{value:0},uGlowK:{value:1}};
 m.onBeforeCompile=s=>{
  Object.assign(s.uniforms,GLOW,m.userData.u);
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 aFlat;varying vec2 vFlat;varying vec3 vWP;')
   .replace('#include <project_vertex>','#include <project_vertex>\nvFlat=aFlat;vWP=(modelMatrix*vec4(transformed,1.0)).xyz;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vFlat;varying vec3 vWP;uniform float uPitch,uWire,uMesh,uGlowK,uGlow,uFall;uniform vec3 uBulb,uGlowCol;')
   .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
   if(uMesh>0.5){
    vec2 c=vFlat/uPitch; vec2 fw=fwidth(c)+1e-5; float wf=uWire/uPitch;
    vec2 dd=abs(fract(c+0.5)-0.5);
    vec2 cv=1.0-smoothstep(vec2(wf*0.5)-fw*0.5,vec2(wf*0.5)+fw*0.5,dd);
    cv=mix(cv,vec2(wf),clamp(fw*2.0-0.6,0.0,1.0));
    float cov=1.0-(1.0-cv.x)*(1.0-cv.y);
    float ct=clamp(abs(dot(normal,normalize(vViewPosition))),0.02,1.0);
    float tn=sqrt(1.0-ct*ct)/ct;
    float of=clamp(1.0-(uWire/max(uPitch-uWire,1e-4))*tn,0.0,1.0);
    diffuseColor.a=1.0-(1.0-cov)*of;
   }`)
   .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
   {float db=distance(vWP,uBulb)/uFall; totalEmissiveRadiance+=uGlowCol*uGlow*uGlowK/(1.0+db*db);}`);
 };
 return m;
}
const checkMat=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});

/* ---------- sheet geometry ---------- */
const S=64,N=S+1,NV=N*N;
const IDX=new Uint16Array(S*S*6);{let o=0;for(let j=0;j<S;j++)for(let i=0;i<S;i++){const k=j*N+i;IDX.set([k,k+N,k+1,k+1,k+N,k+N+1],o);o+=6}}

let layers=[],sel=null,uid=1;
const G={fixture:'pendant',bulb:'led4',light:true,night:false};
const UI={tool:'grab',size:9,str:.5,sym:1,physics:true,check:false};

function defaults(kind){
 const b={id:uid++,kind,name:'',shape:'disc',w:50,d:50,cup:0,ruffle:4,waves:4,phase:0,twist:0,lift:0,noise:.35,seed:1+Math.floor(Math.random()*90),x:0,y:0,z:0,rotY:Math.round(Math.random()*360),tiltX:0,tiltZ:0,visible:true,color:''};
 return kind==='mesh'?{...b,mesh:'m60',ap:.25,wire:.17,metal:'steel'}:{...b,finish:'opal',thick:2,form:'heat',noise:.15,ruffle:5};
}
function ensureRT(L){
 if(L.rt)return L.rt;
 const geo=new THREE.BufferGeometry(),P=new Float32Array(NV*3);
 geo.setAttribute('position',new THREE.BufferAttribute(P,3));
 geo.setAttribute('aFlat',new THREE.BufferAttribute(new Float32Array(NV*2),2));
 geo.setAttribute('color',new THREE.BufferAttribute(new Float32Array(NV*3).fill(1),3));
 geo.setIndex(new THREE.BufferAttribute(IDX,1));
 const mat=makeMat(),mesh=new THREE.Mesh(geo,mat),group=new THREE.Group();
 mesh.userData.L=L;group.add(mesh);lampG.add(group);
 if(!L.off||L.off.length!==NV*3)L.off=new Float32Array(NV*3);
 L.rt={geo,P,mat,mesh,group,base:new Float32Array(NV*3),def:new Float32Array(NV*3),ratio:new Float32Array(NV),edges:null,bkey:''};
 return L.rt;
}
function disposeRT(L){if(!L.rt)return;lampG.remove(L.rt.group);L.rt.geo.dispose();L.rt.mat.dispose();L.rt=null}

function rebase(L){
 const rt=L.rt,key=[L.shape,L.w,L.d,L.kind].join();
 if(rt.bkey===key)return;rt.bkey=key;
 const B=rt.base,F=rt.geo.attributes.aFlat.array;
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){
  const k=j*N+i;let u=i/S*2-1,v=j/S*2-1,x=u,z=v;
  if(L.shape==='disc'){x=u*Math.sqrt(1-v*v/2);z=v*Math.sqrt(1-u*u/2)}
  const X=x*L.w/2,Z=z*L.d/2;B[k*3]=X;B[k*3+1]=0;B[k*3+2]=Z;F[k*2]=X*10;F[k*2+1]=Z*10;
 }
 rt.geo.attributes.aFlat.needsUpdate=true;
 const a=[],b=[];
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){const k=j*N+i;
  if(i<S){a.push(k);b.push(k+1)} if(j<S){a.push(k);b.push(k+N)}
  if(L.kind==='plexi'&&i<S&&j<S){a.push(k,k+1);b.push(k+N+1,k+N)}}
 const nLocal=a.length;
 // long-range tethers along each wire/grain line: a chord can never be longer than the sheet between its ends
 for(const st of[2,4,8,16,32])for(let j=0;j<N;j++)for(let i=0;i<N;i++){const k=j*N+i;if(i+st<=S){a.push(k);b.push(k+st)}if(j+st<=S){a.push(k);b.push(k+st*N)}
  if(L.kind==='plexi'&&st<32&&i+st<=S&&j+st<=S){a.push(k,k+st);b.push(k+st*N+st,k+st*N)}}
 const r=new Float32Array(a.length);
 for(let e=0;e<a.length;e++){const p=a[e]*3,q=b[e]*3;r[e]=Math.hypot(B[p]-B[q],B[p+1]-B[q+1],B[p+2]-B[q+2])}
 rt.edges={a:Uint16Array.from(a),b:Uint16Array.from(b),r,n:nLocal};
}
function deform(L){
 const B=L.rt.base,O=L.rt.def,R=Math.max(L.w,L.d)/2,f=2.2/R,ph=L.phase*Math.PI/180;
 for(let k=0;k<NV;k++){
  const x=B[k*3],z=B[k*3+2],r=Math.hypot(x,z),rn=r/R,th=Math.atan2(z,x),t2=th+L.twist*rn;
  let X=r*Math.cos(t2),Z=r*Math.sin(t2),Y=L.cup*R*.9*rn*rn+L.ruffle*Math.sin(L.waves*th+ph)*Math.pow(rn,1.6)+L.lift*R*.5*Math.exp(-rn*rn*5);
  if(L.noise>0){const a=L.noise*R*.35*(.25+rn);Y+=fbm(X*f,Z*f,0,L.seed)*a;const dx=fbm(X*f+31,Z*f,5,L.seed)*a*.4,dz=fbm(X*f,Z*f+17,9,L.seed)*a*.4;X+=dx;Z+=dz}
  O[k*3]=X;O[k*3+1]=Y;O[k*3+2]=Z;
 }
}
function recompute(L,it=70){ensureRT(L);rebase(L);deform(L);relax(L,it,null,L.rt.def);const P=L.rt.P,D=L.rt.def,o=L.off;for(let i=0;i<NV*3;i++)P[i]=D[i]+o[i];finish(L)}
function finish(L){const g=L.rt.geo;g.attributes.position.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere();dirty.add(L)}
function syncOff(L){const P=L.rt.P,D=L.rt.def,o=L.off;for(let i=0;i<NV*3;i++)o[i]=P[i]-D[i]}
function place(L){const g=L.rt.group;g.position.set(L.x,L.y,L.z);g.rotation.set(L.tiltX*Math.PI/180,L.rotY*Math.PI/180,L.tiltZ*Math.PI/180,'YXZ');g.visible=L.visible;g.updateMatrixWorld(true);dirty.add(L)}
function baseColor(L){return L.color||(L.kind==='mesh'?METALS[L.metal].c:PLEXI[L.finish].c)}
function styleMat(L){
 const m=L.rt.mat,u=m.userData.u;
 if(L.kind==='mesh'){const M=METALS[L.metal];m.color.set(baseColor(L));m.metalness=M.m;m.roughness=M.r;m.opacity=1;m.depthWrite=false;u.uMesh.value=1;u.uPitch.value=L.ap+L.wire;u.uWire.value=L.wire;u.uGlowK.value=L.metal==='black'?.12:.35}
 else{const F=PLEXI[L.finish],t=L.thick;m.color.set(baseColor(L));m.metalness=0;m.roughness=F.r;u.uMesh.value=0;
  const op={opal:Math.min(.97,.8+.04*t),frosted:.42+.06*t,clear:.14,amber:.45,smoke:.55}[L.finish];
  m.opacity=op;m.depthWrite=op>.85;u.uGlowK.value={opal:1.15*(1-.05*t),frosted:.65,clear:.06,amber:.55,smoke:.1}[L.finish]}
 m.needsUpdate=true;
 if(!UI.check)L.rt.mesh.material=m;
}
function fullUpdate(L){ensureRT(L);styleMat(L);recompute(L);place(L)}

/* ---------- formability analysis ---------- */
const dirty=new Set();const _v=new THREE.Vector3();const SA=new Float32Array(NV*8);
function analyze(L){
 const rt=L.rt,P=rt.P,Nn=rt.geo.attributes.normal.array,ph=phys(L),E=rt.edges,R=rt.ratio;R.fill(0);
 let st=0,cp=0,minRad=Infinity;
 for(let e=0;e<E.n;e++){const a=E.a[e],b=E.b[e],p=a*3,q=b*3;
  const s=Math.hypot(P[p]-P[q],P[p+1]-P[q+1],P[p+2]-P[q+2])/E.r[e]-1;
  const rr=s>0?s/(ph.hi-1):-s/(1-ph.lo);SA[e]=s;
  if(rr>R[a])R[a]=rr;if(rr>R[b])R[b]=rr}
 {const srt=SA.subarray(0,E.n).sort();st=Math.max(0,srt[Math.floor(E.n*.997)]);cp=Math.max(0,-srt[Math.floor(E.n*.003)])} // ignore a few degenerate rim cells
 const rMinCm=ph.rMin/10;
 for(let j=1;j<S;j++)for(let i=1;i<S;i++){const k=j*N+i;
  for(const dlt of [1,N]){const p=(k-dlt)*3,c=k*3,n=(k+dlt)*3;
   const qx=P[p]+P[n]-2*P[c],qy=P[p+1]+P[n+1]-2*P[c+1],qz=P[p+2]+P[n+2]-2*P[c+2];
   const h=(Math.hypot(P[n]-P[c],P[n+1]-P[c+1],P[n+2]-P[c+2])+Math.hypot(P[p]-P[c],P[p+1]-P[c+1],P[p+2]-P[c+2]))/2;
   const kap=Math.abs(qx*Nn[c]+qy*Nn[c+1]+qz*Nn[c+2])/(h*h+1e-9);
   if(kap>1e-6){const rad=1/kap;if(rad<minRad)minRad=rad;const rr=rMinCm/rad;if(rr>R[k])R[k]=rr}}}
 let clear=Infinity;
 if(L.kind==='plexi'){const mw=rt.mesh.matrixWorld,lim=BULBS[G.bulb].clear;
  for(let k=0;k<NV;k++){_v.fromArray(P,k*3).applyMatrix4(mw);const d=_v.length();if(d<clear)clear=d;if(d<lim)R[k]=Math.max(R[k],1.5)}}
 let bad=0;for(let k=0;k<NV;k++)if(R[k]>1.5)bad++;
 rt.stats={st,cp,minRad,clear,bad:bad/NV,ph};
 if(UI.check){const C=rt.geo.attributes.color.array;
  for(let k=0;k<NV;k++){const r=R[k];let c=r<1.1?[.18,.62,.43]:r<1.5?[.85,.64,.1]:[.82,.27,.18];C.set(c,k*3)}
  rt.geo.attributes.color.needsUpdate=true}
}

/* ---------- physics relax: wires / acrylic don't stretch ---------- */
function relax(L,iters,pin,arr){
 const P=arr||L.rt.P,E=L.rt.edges,ph=phys(L),lo=ph.lo,hi=ph.hi;
 const M=E.r.length;
 for(let it=0;it<iters;it++)for(let x=0;x<M;x++){const e=it&1?M-1-x:x;
  const a=E.a[e],b=E.b[e],p=a*3,q=b*3,dx=P[q]-P[p],dy=P[q+1]-P[p+1],dz=P[q+2]-P[p+2],len=Math.hypot(dx,dy,dz);if(len<1e-6)continue;
  const r=E.r[e],tgt=len>r*hi?r*hi:(e<E.n&&len<r*lo)?r*lo:len;if(tgt===len)continue;
  const wa=pin?1-pin[a]:1,wb=pin?1-pin[b]:1,ws=wa+wb;if(ws<1e-4)continue;
  const k=(len-tgt)/len/ws;P[p]+=dx*k*wa;P[p+1]+=dy*k*wa;P[p+2]+=dz*k*wa;P[q]-=dx*k*wb;P[q+1]-=dy*k*wb;P[q+2]-=dz*k*wb}
 // stiffer sheets resist small kinks: light smoothing proportional to bending stiffness
 const s=.12*ph.stiff;if(s>0.005)smoothP(L,null,s,pin,P);
}
const _tmp=new Float32Array(NV*3);
function smoothP(L,w,s,pin,arr){
 const P=arr||L.rt.P;_tmp.set(P);
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){const k=j*N+i;let f=w?w[k]*s:s;if(pin)f*=1-pin[k];if(f<=0)continue;
  let ax=0,ay=0,az=0,c=0;for(const[di,dj]of[[1,0],[-1,0],[0,1],[0,-1]]){const ii=i+di,jj=j+dj;if(ii<0||jj<0||ii>S||jj>S)continue;const n=(jj*N+ii)*3;ax+=_tmp[n];ay+=_tmp[n+1];az+=_tmp[n+2];c++}
  const p=k*3;P[p]+=(ax/c-_tmp[p])*f;P[p+1]+=(ay/c-_tmp[p+1])*f;P[p+2]+=(az/c-_tmp[p+2])*f}
}

/* ---------- undo ---------- */
const undoS=[],redoS=[];
const snap=()=>({G:{...G},sel:sel&&sel.id,layers:layers.map(L=>{const{rt,off,...p}=L;return{...p,off:off.slice()}})});
function restore(s){layers.forEach(disposeRT);Object.assign(G,s.G);layers=s.layers.map(p=>({...p,off:p.off.slice()}));layers.forEach(fullUpdate);sel=layers.find(L=>L.id===s.sel)||layers[0]||null;uid=Math.max(1,...layers.map(L=>L.id+1));buildFixture();syncLamp();renderAll()}
function pushUndo(){undoS.push(snap());if(undoS.length>40)undoS.shift();redoS.length=0}
function undo(){if(!undoS.length)return;redoS.push(snap());restore(undoS.pop());save()}
function redo(){if(!redoS.length)return;undoS.push(snap());restore(redoS.pop());save()}

/* ---------- persistence ---------- */
function f32b64(a){const u=new Uint8Array(a.buffer,a.byteOffset,a.byteLength);let s='';for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode.apply(null,u.subarray(i,i+8192));return btoa(s)}
function b64f32(s){const b=atob(s),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return new Float32Array(u.buffer)}
function serialize(){return JSON.stringify({app:'mesh-plexi-lamp',v:1,G,layers:layers.map(L=>{const{rt,off,...p}=L;return{...p,off:off.some(x=>x!==0)?f32b64(off):null}})})}
function load(str){const d=JSON.parse(str);if(!d||!Array.isArray(d.layers))throw new Error('Not a lamp project');
 layers.forEach(disposeRT);Object.assign(G,d.G||{});
 layers=d.layers.map(p=>{const k=p.kind==='plexi'?'plexi':'mesh';const L={...defaults(k),...p,kind:k};L.off=p.off?b64f32(p.off):new Float32Array(NV*3);if(L.off.length!==NV*3)L.off=new Float32Array(NV*3);return L});
 uid=Math.max(1,...layers.map(L=>L.id+1));layers.forEach(fullUpdate);sel=layers[0]||null;buildFixture();syncLamp();renderAll()}
let saveT=0;function save(){clearTimeout(saveT);saveT=setTimeout(()=>{try{localStorage.setItem('meshLamp.v1',serialize())}catch(e){}},400)}

/* ---------- presets ---------- */
const PRESETS=[
 {n:'Flower pendant',s:'4 fine mesh layers',G:{fixture:'pendant',night:false,light:true,bulb:'led4'},L:[
  ['mesh',{name:'Petal 1',w:58,d:58,cup:-.15,ruffle:7,waves:3,twist:.6,lift:.25,noise:.55,seed:3,y:2,rotY:0,tiltX:6}],
  ['mesh',{name:'Petal 2',w:52,d:52,cup:-.05,ruffle:6,waves:4,phase:40,twist:-.5,lift:.2,noise:.6,seed:8,y:-1,rotY:35,tiltZ:-8}],
  ['mesh',{name:'Petal 3',w:46,d:46,ruffle:5,waves:5,twist:.9,lift:.15,noise:.5,seed:13,y:-4,rotY:70,tiltX:-5}],
  ['mesh',{name:'Petal 4',w:40,d:40,cup:.1,ruffle:4,waves:3,noise:.7,seed:21,y:1,rotY:110}]]},
 {n:'Cloud',s:'large crumpled mesh',G:{fixture:'pendant',night:true,light:true,bulb:'led8'},L:[
  ['mesh',{name:'Cloud top',shape:'rect',w:80,d:55,mesh:'m40',ap:.4,wire:.23,cup:-.2,ruffle:9,waves:3,noise:.8,seed:11,y:2,rotY:10}],
  ['mesh',{name:'Cloud middle',shape:'rect',w:70,d:50,mesh:'m40',ap:.4,wire:.23,cup:-.1,ruffle:8,waves:4,noise:.75,seed:5,y:-3,rotY:60}],
  ['mesh',{name:'Cloud core',w:45,d:45,mesh:'m40',ap:.4,wire:.23,ruffle:6,waves:3,noise:.9,seed:40,y:3,rotY:20,lift:.3}]]},
 {n:'Ghost table lamp',s:'opal plexi bowl + mesh',G:{fixture:'table',night:false,light:true,bulb:'led4'},L:[
  ['plexi',{name:'Opal bowl',w:48,d:48,thick:3,finish:'opal',form:'heat',cup:.35,ruffle:5,waves:6,noise:.12,seed:4,y:-9,rotY:0}],
  ['mesh',{name:'Mesh crown',w:34,d:34,mesh:'m40',ap:.4,wire:.23,cup:.4,lift:.3,ruffle:5,waves:3,noise:.85,seed:17,y:-3,rotY:30}],
  ['mesh',{name:'Mesh core',w:28,d:28,mesh:'m40',ap:.4,wire:.23,cup:.3,ruffle:4,waves:5,noise:.9,seed:29,y:0,rotY:80}]]},
 {n:'Empty',s:'start from scratch',G:{fixture:'pendant'},L:[]}
];
function applyPreset(p){pushUndo();layers.forEach(disposeRT);Object.assign(G,p.G);
 layers=p.L.map(([k,o])=>{const L={...defaults(k),...o};L.off=new Float32Array(NV*3);return L});layers.forEach(fullUpdate);sel=layers[0]||null;buildFixture();syncLamp();renderAll();save()}

/* ---------- fixture / lamp ---------- */
const metalMat=new THREE.MeshStandardMaterial({color:0x8d8f91,metalness:.9,roughness:.35});
const darkMat=new THREE.MeshStandardMaterial({color:0x1d1d1d,metalness:.2,roughness:.6});
const stoneMat=new THREE.MeshStandardMaterial({color:0xa19e98,roughness:.95});
function buildFixture(){
 fixG.clear();
 const add=(g,m,y,x=0)=>{const o=new THREE.Mesh(g,m);o.position.set(x,y,0);fixG.add(o);return o};
 if(G.fixture==='pendant'){add(new THREE.CylinderGeometry(.22,.22,200,8),darkMat,103);add(new THREE.CylinderGeometry(1.6,1.6,5,20),darkMat,5)}
 if(G.fixture==='table'){add(new THREE.CylinderGeometry(1.6,1.6,4,20),darkMat,-4.5);add(new THREE.CylinderGeometry(.6,.6,6,12),metalMat,-9.5);add(new THREE.CylinderGeometry(7,7.4,2,40),metalMat,-13.5);add(new THREE.BoxGeometry(44,60,44),stoneMat,-44.5)}
}
function syncLamp(){
 const B=BULBS[G.bulb],on=G.light,n=G.night;
 scene.background=new THREE.Color(n?0x15120f:0xe8e6e2);
 hemi.intensity=n?.06:1.1;key.intensity=n?.05:1.3;scene.environmentIntensity=n?.12:.55;
 bulbLight.intensity=on?B.lm*(n?1.6:1):0;
 GLOW.uGlow.value=on?(n?1.25:.22)*B.lm/400:0;
 core.material.color.set(on?0xffd29a:0x777777);
 glass.material.opacity=G.bulb==='led8'?.9:.22;glass.material.color.set(G.bulb==='led8'?0xfff6ea:0xffffff);
 glass.material.emissive=new THREE.Color(on&&G.bulb==='led8'?0xffb070:0);glass.material.emissiveIntensity=1.4;
 bloom.strength=on?(n?.75:.28):0;
 $('#gFix').value=G.fixture;$('#gBulb').value=G.bulb;
 $('#gLight').textContent=on?'Light on':'Light off';$('#gScene').textContent=n?'Night':'Day';
 $('#gLight').classList.toggle('pri',on);$('#gScene').classList.toggle('pri',n);
 layers.forEach(L=>dirty.add(L));
}

/* ---------- UI: left panel ---------- */
$('#presets').innerHTML=PRESETS.map((p,i)=>`<button data-p="${i}"><b>${p.n}</b><span>${p.s}</span></button>`).join('');
$('#presets').onclick=e=>{const b=e.target.closest('button');if(b)applyPreset(PRESETS[+b.dataset.p])};
$('#gBulb').innerHTML=Object.entries(BULBS).map(([k,b])=>`<option value="${k}">${b.n}</option>`).join('');
$('#gFix').onchange=e=>{pushUndo();G.fixture=e.target.value;buildFixture();save()};
$('#gBulb').onchange=e=>{pushUndo();G.bulb=e.target.value;syncLamp();renderAll();save()};
$('#gLight').onclick=()=>{G.light=!G.light;syncLamp();save()};
$('#gScene').onclick=()=>{G.night=!G.night;syncLamp();save()};
const swatch=baseColor;
function meshName(L){return L.mesh==='custom'?`Mesh ${fmt(25.4/(L.ap+L.wire),0)}`:MESHES.find(m=>m.id===L.mesh).name.split(' ·')[0]}
function desc(L){return L.kind==='mesh'?`${meshName(L)} · ${METALS[L.metal].n}`:`${fmt(L.thick,1)} mm ${PLEXI[L.finish].n}`}
const sizeIn=(L,k)=>`<input type="number" data-f="${k}" min="10" max="150" step="1" value="${L[k]}" aria-label="${k==='w'?'Width':'Depth'}, cm">`;
function renderLayers(){
 $('#layerList').innerHTML=layers.length?layers.map(L=>`<li data-id="${L.id}" class="${L===sel?'sel':''}"><input type="color" class="sw" data-f="color" value="${swatch(L)}" title="Colour" aria-label="Layer colour"><span class="nm">${esc(L.name)}<small>${esc(desc(L))}</small><small class="sz">${sizeIn(L,'w')}×${sizeIn(L,'d')} cm ${L.shape==='disc'?'disc':'sheet'}</small></span><button data-a="vis" title="${L.visible?'Hide':'Show'}" aria-label="Toggle visibility">${L.visible?'◉':'○'}</button><button data-a="del" title="Delete" aria-label="Delete layer">✕</button></li>`).join(''):'<li style="cursor:default;color:var(--mute)">No layers yet. Add a sheet below.</li>';
}
$('#layerList').onclick=e=>{const li=e.target.closest('li[data-id]');if(!li||e.target.matches('input'))return;const L=layers.find(l=>l.id==li.dataset.id);const a=e.target.closest('button')?.dataset.a;
 if(a==='vis'){L.visible=!L.visible;place(L)}else if(a==='del'){delLayer(L);return}else sel=L;renderAll()};
let lDirty=false;const listLayer=t=>layers.find(l=>l.id==t.closest('li[data-id]')?.dataset.id);
$('#layerList').addEventListener('input',e=>{const t=e.target,f=t.dataset.f,L=listLayer(t);if(!f||!L)return;
 if(f==='color'){if(!lDirty){pushUndo();lDirty=true}L.color=t.value;styleMat(L);return}
 const v=Math.round(+t.value);if(!(v>=10&&v<=150))return;
 if(!lDirty){pushUndo();lDirty=true}L[f]=v;recompute(L,24);if(L===sel)renderProps();renderTotals()});
$('#layerList').addEventListener('change',e=>{const t=e.target,f=t.dataset.f,L=listLayer(t);if(!f||!L)return;lDirty=false;
 if(f!=='color'){t.value=L[f];recompute(L)}save()});
function addLayer(kind,from){pushUndo();const top=layers.reduce((m,L)=>Math.max(m,L.y),-4);
 const L=from?{...from,id:uid++,off:from.off.slice(),rt:null,name:from.name+' copy',rotY:(from.rotY+30)%360,y:from.y+2}:{...defaults(kind),y:layers.length?top+2:0};
 if(!from){const n=layers.filter(l=>l.kind===kind).length+1;L.name=(kind==='mesh'?'Mesh ':'Plexi ')+n;L.off=new Float32Array(NV*3)}
 delete L.rt;layers.push(L);fullUpdate(L);sel=L;renderAll();save()}
function delLayer(L){pushUndo();disposeRT(L);layers=layers.filter(l=>l!==L);if(sel===L)sel=layers[layers.length-1]||null;renderAll();save()}
$('#addMesh').onclick=()=>addLayer('mesh');$('#addPlexi').onclick=()=>addLayer('plexi');

function renderTotals(){
 let w=0;const bom={};
 layers.forEach(L=>{const p=phys(L);w+=p.weight;const k=(L.kind==='mesh'?`${meshName(L)} ${METALS[L.metal].n.toLowerCase()}`:`Plexi ${fmt(L.thick,1)} mm ${PLEXI[L.finish].n.toLowerCase()}`)+` — ${L.w}×${L.d} cm ${L.shape==='disc'?'disc':'rect'}`;bom[k]=(bom[k]||0)+1});
 const sheets=layers.reduce((s,L)=>s+phys(L).area,0)/1e4;
 $('#totals').innerHTML=`<div><b>${layers.length}</b><span>layers</span></div><div><b>${fmt(w,0)} g</b><span>sheet weight</span></div><div><b>${fmt(sheets,2)} m²</b><span>material to cut</span></div><div><b>${BULBS[G.bulb].lm} lm</b><span>bulb output</span></div>`;
 $('#bom').innerHTML=Object.keys(bom).length?'<b>Cut list</b><br>'+Object.entries(bom).map(([k,n])=>`${n} × ${esc(k)}`).join('<br>'):'';
}

/* ---------- UI: right panel (selected layer) ---------- */
const FORM=[['cup','Cup / dome',-1,1,.01,''],['ruffle','Ruffle height',0,20,.1,' cm'],['waves','Ruffle waves',0,12,1,''],['phase','Ruffle turn',0,360,1,'°'],['twist','Twist',-3,3,.01,''],['lift','Centre lift',-1,1,.01,''],['noise','Crumple',0,1.2,.01,''],['seed','Crumple pattern',1,99,1,'']];
const PLACE=[['y','Height',-40,40,.5,' cm'],['x','Shift X',-60,60,.5,' cm'],['z','Shift Z',-60,60,.5,' cm'],['rotY','Rotate',0,360,1,'°'],['tiltX','Tilt front',-90,90,1,'°'],['tiltZ','Tilt side',-90,90,1,'°']];
const SHEET=[['w','Width',10,150,1,' cm'],['d','Depth',10,150,1,' cm']];
const MESHF=[['ap','Cell opening',.05,5,.005,' mm'],['wire','Wire diameter',.03,1.2,.005,' mm']];
const slider=([k,l,a,b,s,u],L)=>`<div class="f"><label for="p_${k}">${l}</label><input type="range" id="p_${k}" data-k="${k}" min="${a}" max="${b}" step="${s}" value="${L[k]}"><output id="o_${k}">${fmt(L[k],s<.1?2:s<1?1:0)}${u}</output></div>`;
const select=(k,l,opts,v)=>`<div class="f"><label for="p_${k}">${l}</label><select id="p_${k}" data-k="${k}">${opts.map(([a,b])=>`<option value="${a}"${a==v?' selected':''}>${b}</option>`).join('')}</select></div>`;
function renderProps(){
 const L=sel;if(!L){$('#props').innerHTML='<h1>No layer selected</h1><p class="sub">Pick a layer on the left or click a sheet in the view.</p>';return}
 const mat=L.kind==='mesh'
  ?select('mesh','Mesh',MESHES.map(m=>[m.id,m.name]),L.mesh)+MESHF.map(f=>slider(f,L)).join('')+select('metal','Finish',Object.entries(METALS).map(([k,m])=>[k,m.n]),L.metal)
  :select('finish','Finish',Object.entries(PLEXI).map(([k,m])=>[k,m.n]),L.finish)+select('thick','Thickness',[1,1.5,2,3,4,5].map(t=>[t,t+' mm']),L.thick)+select('form','Forming',[['heat','Heat-formed (oven / heat gun)'],['cold','Cold-bent (no heat)']],L.form);
 $('#props').innerHTML=`<h1 id="pName">${esc(L.name)}</h1><p class="sub">${L.kind==='mesh'?'Woven stainless wire mesh':'Acrylic sheet (PMMA)'}</p>
 <h2>Material</h2>${mat}<div class="facts" id="facts"></div><ul class="chk" id="chk"></ul>
 <div class="row"><button class="btn" id="aRelax" title="Pull the shape back to what the real sheet allows">Make it real</button><button class="btn" id="aFlat">Clear sculpting</button></div>
 <h2>Sheet as cut</h2>${select('shape','Shape',[['disc','Disc / oval'],['rect','Rectangle']],L.shape)}${SHEET.map(f=>slider(f,L)).join('')}
 <h2>Form</h2>${FORM.map(f=>slider(f,L)).join('')}<div class="row"><button class="btn sm" id="aRand">Random form</button></div>
 <h2>Placement</h2>${PLACE.map(f=>slider(f,L)).join('')}
 <div class="row" style="margin-top:10px"><button class="btn" id="aDup">Duplicate</button><button class="btn" id="aDel">Delete</button></div>
 <p class="note">Material figures are estimates for a flat sheet: E = 193 GPa (stainless 304), 3.2 GPa (acrylic). Folds and ruffles make a sheet much stiffer than flat.</p>`;
 renderFacts();
}
function renderFacts(){
 const L=sel;if(!L||!$('#facts'))return;const p=phys(L),st=L.rt.stats;
 const D=p.D>=1000?fmt(p.D/1000,1)+' N·m':fmt(p.D,p.D<10?1:0)+' N·mm';
 const cells=L.kind==='mesh'?`<div><b>${fmt(p.meshNo,0)}</b><span>mesh count (wires per inch)</span></div><div><b>${fmt(p.OA*100,0)} %</b><span>open area, straight on</span></div>`:'';
 $('#facts').innerHTML=cells+`<div><b>${fmt(p.trans*100,0)} %</b><span>light let through</span></div><div><b>${fmt(p.weight,0)} g</b><span>sheet weight · ${fmt(p.gsm,0)} g/m²</span></div><div><b>${D}</b><span>bending stiffness / mm width</span></div><div><b>${fmt(p.over/10,0)} cm</b><span>free overhang before it droops</span></div><div><b>${p.rMin<10?fmt(p.rMin,1)+' mm':fmt(p.rMin/10,0)+' cm'}</b><span>tightest bend radius</span></div><div><b>${L.kind==='mesh'?'±'+fmt((p.hi-1)*100,0)+' %':fmt((p.hi-1)*100,1)+' %'}</b><span>stretch allowed</span></div>`;
 if(!st)return;
 const dot=r=>`<span class="dot" style="background:var(--${r<1.1?'ok':r<=1.5?'warn':'bad'})"></span>`;
 const rB=p.rMin/10/st.minRad,rS=st.st/(p.hi-1),items=[
  [rB,`Tightest curve ${st.minRad===Infinity?'—':st.minRad<1?fmt(st.minRad*10,1)+' mm':fmt(st.minRad,1)+' cm'} (limit ${p.rMin<10?fmt(p.rMin,1)+' mm':fmt(p.rMin/10,0)+' cm'})`],
  [rS,`Most stretch ${fmt(st.st*100,1)} % (limit ${fmt((p.hi-1)*100,L.kind==='mesh'?0:1)} %)${L.kind==='mesh'?' · shear is free in woven mesh':''}`]];
 if(L.kind==='plexi'){const lim=BULBS[G.bulb].clear;items.push([st.clear<lim?2:st.clear<lim*1.5?1.3:0,`Closest to bulb ${fmt(st.clear,1)} cm (keep ≥ ${lim} cm, acrylic softens near 80 °C)`])}
 if(st.bad>0.002)items.push([2,`${fmt(st.bad*100,1)} % of the sheet is outside what the material allows. Try “Make it real”.`]);
 $('#chk').innerHTML=items.map(([r,t])=>`<li>${dot(r)}<span>${t}</span></li>`).join('');
}
let sDirty=false;
$('#right').addEventListener('input',e=>{const t=e.target,k=t.dataset.k;if(!k||!sel)return;const L=sel;
 if(!sDirty){pushUndo();sDirty=true}
 let v=t.type==='range'||k==='thick'?parseFloat(t.value):t.value;L[k]=v;
 if(t.type==='range'){const f=[...FORM,...PLACE,...SHEET,...MESHF].find(f=>f[0]===k);$('#o_'+k).textContent=fmt(v,f[4]<.1?2:f[4]<1?1:0)+f[5]}
 if(k==='finish'||k==='metal')L.color='';
 if(k==='mesh'&&v!=='custom'){const m=MESHES.find(m=>m.id===v);L.ap=m.a;L.wire=m.d;renderProps()}
 if((k==='ap'||k==='wire')&&L.mesh!=='custom'){L.mesh='custom';$('#p_mesh').value='custom'}
 if(PLACE.some(f=>f[0]===k))place(L);else{styleMat(L);if(k==='form'||k==='finish'||k==='thick')L.rt.bkey='';recompute(L,t.type==='range'?24:70)}
 renderLayers();renderTotals();
});
$('#right').addEventListener('change',e=>{sDirty=false;const k=e.target.dataset.k;if(sel&&k&&!PLACE.some(f=>f[0]===k))recompute(sel);save()});
$('#right').addEventListener('click',e=>{const id=e.target.id,L=sel;if(!L)return;
 if(id==='aDup')addLayer(L.kind,L);
 if(id==='aDel')delLayer(L);
 if(id==='aFlat'){pushUndo();L.off.fill(0);recompute(L);save()}
 if(id==='aRand'){pushUndo();Object.assign(L,{cup:+(Math.random()*1.2-.6).toFixed(2),ruffle:+(2+Math.random()*9).toFixed(1),waves:2+Math.floor(Math.random()*5),phase:Math.floor(Math.random()*360),twist:+(Math.random()*2-1).toFixed(2),lift:+(Math.random()*.6-.2).toFixed(2),noise:+(.2+Math.random()*.7).toFixed(2),seed:1+Math.floor(Math.random()*98)});recompute(L);renderProps();save()}
 if(id==='aRelax'){pushUndo();relax(L,80);syncOff(L);finish(L);save()}
});

function renderAll(){renderLayers();renderProps();renderTotals();
 for(const L of layers){if(L.rt)L.rt.mesh.material=UI.check?checkMat:L.rt.mat;dirty.add(L)}}

/* ---------- toolbar ---------- */
function setTool(t){UI.tool=t;document.querySelectorAll('[data-tool]').forEach(b=>b.classList.toggle('on',b.dataset.tool===t));ring.visible=false}
document.querySelectorAll('[data-tool]').forEach(b=>b.onclick=()=>setTool(b.dataset.tool));
$('#bSize').oninput=e=>UI.size=+e.target.value;$('#bStr').oninput=e=>UI.str=+e.target.value;$('#bSym').onchange=e=>UI.sym=+e.target.value;
$('#bPhys').onclick=e=>{UI.physics=!UI.physics;e.currentTarget.classList.toggle('on',UI.physics)};
function toggleCheck(){UI.check=!UI.check;$('#bCheck').classList.toggle('on',UI.check);$('#legend').classList.toggle('on',UI.check);renderAll()}
$('#bCheck').onclick=toggleCheck;
$('#bUndo').onclick=undo;$('#bRedo').onclick=redo;
$('#bMenu').onclick=e=>{e.stopPropagation();$('#menu').classList.toggle('on')};
document.addEventListener('click',e=>{if(!e.target.closest('#menu'))$('#menu').classList.remove('on')});
$('#bLayers').onclick=()=>{$('#left').classList.toggle('open');$('#right').classList.remove('open')};
$('#bEdit').onclick=()=>{$('#right').classList.toggle('open');$('#left').classList.remove('open')};
// mobile: a tap anywhere outside the panels (and their toolbar buttons) closes them; capture phase, so canvas handlers can't swallow it
document.addEventListener('pointerdown',e=>{if(!e.target.closest('#left,#right,#bLayers,#bEdit')){$('#left').classList.remove('open');$('#right').classList.remove('open')}},true);
addEventListener('keydown',e=>{if(e.target.matches('input,select,textarea'))return;const k=e.key.toLowerCase();
 if((e.ctrlKey||e.metaKey)&&k==='z'){e.preventDefault();e.shiftKey?redo():undo();return}
 if((e.ctrlKey||e.metaKey)&&k==='y'){e.preventDefault();redo();return}
 const m={o:'orbit',m:'move',g:'grab',p:'push',c:'crumple',s:'smooth'}[k];if(m&&!e.ctrlKey&&!e.metaKey)setTool(m);
 if(k==='k')toggleCheck();
 if(k==='['||k===']'){UI.size=clamp(UI.size+(k===']'?1:-1),2,40);$('#bSize').value=UI.size}
 if((k==='delete'||k==='backspace')&&sel)delLayer(sel)});

/* ---------- sculpting ---------- */
const ray=new THREE.Raycaster(),mouse=new THREE.Vector2();
const ring=new THREE.Mesh(new THREE.RingGeometry(.94,1,48),new THREE.MeshBasicMaterial({color:0xd4842a,transparent:true,opacity:.9,depthTest:false,side:THREE.DoubleSide}));
ring.renderOrder=999;ring.visible=false;scene.add(ring);
function pick(e,only){const r=renderer.domElement.getBoundingClientRect();mouse.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(mouse,camera);
 const objs=(only?[only]:layers).filter(L=>L.visible&&L.rt).map(L=>L.rt.mesh);return ray.intersectObjects(objs,false)[0]}
const W=new Float32Array(NV),CP=new Uint8Array(NV);
function weights(L,c,R){
 W.fill(0);const P=L.rt.P,n=UI.sym;
 for(let s=0;s<n;s++){const a=s*2*Math.PI/n,ca=Math.cos(a),sa=Math.sin(a),cx=c.x*ca+c.z*sa,cz=-c.x*sa+c.z*ca;
  for(let k=0;k<NV;k++){const dx=P[k*3]-cx,dy=P[k*3+1]-c.y,dz=P[k*3+2]-cz,d2=(dx*dx+dy*dy+dz*dz)/(R*R);if(d2<1){const w=(1-d2)**2;if(w>W[k]){W[k]=w;CP[k]=s}}}}
}
const effR=L=>UI.size*(.7+.6*phys(L).stiff);
let stroke=null,down=null;
const wrap=$('#app');
wrap.addEventListener('pointerdown',e=>{
 if(!e.target.closest('#view')||e.button!==0)return;
 down={x:e.clientX,y:e.clientY};
 if(UI.tool==='orbit')return;
 const h=pick(e);if(!h)return;
 const L=h.object.userData.L;if(sel!==L){sel=L;renderAll()}
 e.stopPropagation();e.preventDefault();controls.enabled=false;pushUndo();
 try{renderer.domElement.setPointerCapture(e.pointerId)}catch(err){} // best effort: a missing capture must not cancel the stroke
 if(UI.tool==='move'){stroke={t:'move',L,x:e.clientX,y:e.clientY,y0:L.y,r0:L.rotY};return}
 const nW=new THREE.Vector3();camera.getWorldDirection(nW);
 stroke={t:UI.tool,L,last:h.point.clone(),plane:new THREE.Plane().setFromNormalAndCoplanarPoint(nW,h.point)};
 if(UI.tool==='grab'){weights(L,L.rt.mesh.worldToLocal(h.point.clone()),effR(L));stroke.w=W.slice();stroke.cp=CP.slice()}
},true);
const _p=new THREE.Vector3(),_q=new THREE.Quaternion(),_d=new THREE.Vector3();
let pend=null;
// iOS Safari: stop the page from scrolling, bouncing or zooming while dragging on the 3D view.
// The app itself runs on pointer events, which still fire after these touches are cancelled.
for(const t of['touchstart','touchmove'])view.addEventListener(t,e=>e.preventDefault(),{passive:false});
for(const t of['gesturestart','gesturechange'])document.addEventListener(t,e=>e.preventDefault());
wrap.addEventListener('pointermove',e=>{if(!e.target.closest('#view')&&!stroke)return;pend=e;});
function processMove(e){
 if(!stroke){hover(e);return}
 const L=stroke.L,P=L.rt.P,Nn=L.rt.geo.attributes.normal.array;
 if(stroke.t==='move'){L.y=+clamp(stroke.y0+(stroke.y-e.clientY)*.15,-40,40).toFixed(1);L.rotY=Math.round(((stroke.r0+(e.clientX-stroke.x)*.5)%360+360)%360);place(L);syncPlaceUI(L);return}
 let pin=null;
 if(stroke.t==='grab'){
  const r=renderer.domElement.getBoundingClientRect();mouse.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(mouse,camera);
  if(!ray.ray.intersectPlane(stroke.plane,_p))return;
  _d.subVectors(_p,stroke.last);stroke.last.copy(_p);
  L.rt.mesh.getWorldQuaternion(_q).invert();_d.applyQuaternion(_q);
  const w=stroke.w,cp=stroke.cp,n=UI.sym;
  for(let k=0;k<NV;k++){if(!w[k])continue;const a=cp[k]*2*Math.PI/n,ca=Math.cos(a),sa=Math.sin(a);
   const dx=_d.x*ca-_d.z*sa,dz=_d.x*sa+_d.z*ca,f=w[k];P[k*3]+=dx*f;P[k*3+1]+=_d.y*f;P[k*3+2]+=dz*f}
  pin=w;
 }else{
  const h=pick(e,L);if(!h){ring.visible=false;return}
  showRing(h,L);
  weights(L,L.rt.mesh.worldToLocal(h.point.clone()),effR(L));
  const s=UI.str;
  if(stroke.t==='push'){const sg=e.shiftKey||e.altKey?-1:1;for(let k=0;k<NV;k++)if(W[k]){const f=W[k]*s*.35*sg;P[k*3]+=Nn[k*3]*f;P[k*3+1]+=Nn[k*3+1]*f;P[k*3+2]+=Nn[k*3+2]*f}}
  if(stroke.t==='crumple'){const amp=.9*s*(1.2-phys(L).stiff*.7);for(let k=0;k<NV;k++)if(W[k]){const f=W[k]*(Math.random()-.5)*amp;P[k*3]+=Nn[k*3]*f+(Math.random()-.5)*f*.4;P[k*3+1]+=Nn[k*3+1]*f;P[k*3+2]+=Nn[k*3+2]*f+(Math.random()-.5)*f*.4}}
  if(stroke.t==='smooth')smoothP(L,W,s*.6,null);
  pin=stroke.t==='smooth'?null:W;
 }
 if(UI.physics){const pn=pin?Float32Array.from(pin,v=>v>.3?Math.min(.9,v):0):null;relax(L,8,pn)}
 syncOff(L);finish(L);
}
function showRing(h,L){const n=h.face.normal.clone().transformDirection(h.object.matrixWorld);ring.position.copy(h.point).addScaledVector(n,.05);ring.lookAt(_p.copy(h.point).add(n));const r=effR(L);ring.scale.set(r,r,r);ring.visible=true}
function hover(e){if(UI.tool==='orbit'||UI.tool==='move'||!e.target.closest('#view')){ring.visible=false;return}const h=pick(e);if(h)showRing(h,h.object.userData.L);else ring.visible=false}
function syncPlaceUI(L){if(L!==sel)return;for(const k of['y','rotY']){const i=$('#p_'+k);if(i){i.value=L[k];$('#o_'+k).textContent=fmt(L[k],k==='y'?1:0)+(k==='y'?' cm':'°')}}}
function endStroke(e){
 if(stroke){const L=stroke.L,t=stroke.t;stroke=null;controls.enabled=true;if(UI.physics&&t!=='move'){relax(L,40);syncOff(L);finish(L)}dirty.add(L);save();renderProps();renderLayers();return}
 if(down&&e&&e.target.closest&&e.target.closest('#view')&&Math.hypot(e.clientX-down.x,e.clientY-down.y)<4){const h=pick(e);if(h){sel=h.object.userData.L;renderAll()}}
 down=null;
}
addEventListener('pointerup',endStroke);addEventListener('pointercancel',()=>{if(stroke){stroke=null;controls.enabled=true}});
view.addEventListener('pointerleave',()=>{if(!stroke)ring.visible=false});

/* ---------- export ---------- */
let dl=null;
(async()=>{try{dl=await window.claude?.use?.('downloads')}catch(e){dl=null}})();
function modal(html,copyText){$('#mBody').innerHTML=html;$('#modal').classList.add('on');$('#mCopy').style.display=copyText?'':'none';
 $('#mCopy').onclick=async()=>{try{await navigator.clipboard.writeText(copyText);$('#mCopy').textContent='Copied'}catch(e){$('#mCopy').textContent='Select the text and copy'}};$('#mCopy').textContent='Copy'}
$('#mClose').onclick=()=>$('#modal').classList.remove('on');
// Saves a file. Inside a claude.ai artifact the host's `downloads` capability is used;
// in any normal browser a regular <a download> link does the job.
async function offer(filename,data,fallback){
 if(dl){try{await dl.save({filename,data});return}catch(err){if(err&&err.code==='declined')return}}
 if(window.top===window.self){
  const url=URL.createObjectURL(data instanceof Blob?data:new Blob([data]));
  const a=Object.assign(document.createElement('a'),{href:url,download:filename});
  document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);return;
 }
 fallback();
}
function svgTemplate(){
 const gap=20,rows=[];let x=gap,y=gap,rowH=0,maxW=0;const W=900;
 const items=layers.map(L=>{const w=L.w*10,h=L.d*10;if(x+w>W*1.6&&x>gap){x=gap;y+=rowH+gap+30;rowH=0}const it={L,x,y,w,h};x+=w+gap;rowH=Math.max(rowH,h);maxW=Math.max(maxW,x);return it});
 const H=y+rowH+gap+30;
 const body=items.map(({L,x,y,w,h})=>{const p=phys(L);const shape=L.shape==='disc'?`<ellipse cx="${x+w/2}" cy="${y+h/2}" rx="${w/2}" ry="${h/2}"/>`:`<rect x="${x}" y="${y}" width="${w}" height="${h}"/>`;
  const label=`${esc(L.name)} — ${L.kind==='mesh'?meshName(L)+', cell '+fmt(L.ap,2)+' mm, wire '+fmt(L.wire,2)+' mm':fmt(L.thick,1)+' mm '+PLEXI[L.finish].n+' acrylic'} — ${L.w}×${L.d} cm — ${fmt(p.weight,0)} g`;
  return `<g fill="none" stroke="#d0021b" stroke-width="0.3">${shape}<circle cx="${x+w/2}" cy="${y+h/2}" r="5"/><path d="M${x+w/2-8} ${y+h/2}h16M${x+w/2} ${y+h/2-8}v16" stroke="#555"/></g><text x="${x}" y="${y+h+14}" font-family="sans-serif" font-size="9" fill="#222">${label}</text>`}).join('');
 return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${maxW+gap}mm" height="${H}mm" viewBox="0 0 ${maxW+gap} ${H}">\n<!-- Cut templates at 1:1, units mm. Red = cut line, centre circle = 10 mm cable hole. -->\n${body}\n</svg>`;
}
$('#menu').onclick=async e=>{const b=e.target.closest('button');if(!b)return;const x=b.dataset.x;$('#menu').classList.remove('on');
 if(x==='json'){const s=serialize();offer('lamp-project.json',s,()=>modal('<h1>Project file</h1><p class="sub">Copy this text and save it as a .json file.</p><textarea readonly>'+esc(s)+'</textarea>',s))}
 if(x==='open')$('#fileIn').click();
 if(x==='svg'){if(!layers.length)return;const s=svgTemplate();offer('lamp-cut-templates.svg',s,()=>modal('<h1>Cut templates</h1><p class="sub">Copy this SVG and save it as a .svg file. It prints at 1:1.</p><textarea readonly>'+esc(s)+'</textarea>',s))}
 if(x==='png'){ring.visible=false;composer.render();const url=renderer.domElement.toDataURL('image/png');const bin=atob(url.split(',')[1]),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);
  offer('lamp-snapshot.png',new Blob([u],{type:'image/png'}),()=>modal('<h1>Snapshot</h1><p class="sub">Right-click or long-press the image to save it.</p><img alt="Lamp snapshot" src="'+url+'">'))}
 if(x==='stl'){if(!layers.length)return;const g=new THREE.Group();g.scale.setScalar(10);
  layers.filter(L=>L.visible).forEach(L=>{const m=new THREE.Mesh(L.rt.geo.clone());m.applyMatrix4(L.rt.mesh.matrixWorld);g.add(m)});g.updateMatrixWorld(true);
  const data=new STLExporter().parse(g,{binary:true});
  offer('lamp-model.stl',new Blob([data],{type:'model/stl'}),()=>modal('<h1>3D model</h1><p class="sub">Saving files is not available in this view. Open the page in claude.ai to download the STL.</p>'))}
};
$('#fileIn').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{pushUndo();load(await f.text());save()}catch(err){modal('<h1>Could not open that file</h1><p class="sub">'+esc(err.message)+'</p>')}e.target.value=''};

/* ---------- loop ---------- */
function resize(){const w=view.clientWidth,h=view.clientHeight;renderer.setSize(w,h,false);composer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix()}
const ro=new ResizeObserver(resize);ro.observe(view);
let lastFacts=0;
function loop(t){
 requestAnimationFrame(loop);
 if(pend){processMove(pend);pend=null}
 controls.update();
 if(dirty.size){for(const L of dirty)if(L.rt)analyze(L);dirty.clear();if(t-lastFacts>120){renderFacts();lastFacts=t}}
 composer.render();
}

/* ---------- start ---------- */
buildFixture();
let started=false;
try{const s=localStorage.getItem('meshLamp.v1');if(s){load(s);started=true}}catch(e){}
if(!started)applyPreset(PRESETS[0]),undoS.length=0;
syncLamp();setTool('grab');renderAll();resize();requestAnimationFrame(loop);
// Small hook for browser automation and debugging from the console.
window.__lamp={layers:()=>layers,applyPreset,PRESETS,toggleCheck};

/**
 * Material catalogue and physical model.
 *
 * Everything here is pure (no DOM, no three.js) so it can be unit-tested with `node --test`.
 * Units: millimetres, newtons, grams. Sheet sizes (L.w, L.d) are centimetres.
 *
 * Woven mesh model
 *   pitch p = aperture a + wire d
 *   open area           OA = (a / p)^2
 *   bending stiffness   D  = E · (π d⁴ / 64) / p       per mm of width, E = 193 GPa (AISI 304)
 *   areal mass          mA = (2 / p) · (π d² / 4) · crimp · ρ,  ρ = 7.93 g/cm³, crimp ≈ 1.04
 *   tightest bend       rMin ≈ 2p + 10d  (empirical, before wires kink)
 * Acrylic (PMMA) model
 *   D = E t³ / 12, E = 3.2 GPa; ρ = 1.19 g/cm³
 *   cold-bent minimum radius ≈ 180 · t, heat-formed ≈ 3 · t
 * Free overhang: length of a flat cantilever strip that droops ~10 % under its own weight,
 *   δ = q L⁴ / (8 D)  →  L = (0.8 D / q)^(1/3)
 */
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

/* ---------- material catalogue (real woven stainless meshes) ---------- */
export const MESHES=[
 {id:'m120',name:'Mesh 120 · ultra-fine',a:0.125,d:0.09},
 {id:'m80',name:'Mesh 80 · fine',a:0.18,d:0.14},
 {id:'m60',name:'Mesh 60 · fine',a:0.25,d:0.17},
 {id:'m40',name:'Mesh 40',a:0.40,d:0.23},
 {id:'m20',name:'Mesh 20 · medium',a:0.95,d:0.32},
 {id:'m10',name:'Mesh 10 · coarse',a:1.94,d:0.60},
 {id:'m5',name:'Mesh 5 · coarse',a:4.08,d:1.0},
 {id:'custom',name:'Custom cell and wire'}
];
export const METALS={steel:{n:'Stainless',c:'#a8adb3',m:.9,r:.42},brass:{n:'Brass-tone',c:'#c9a45c',m:.92,r:.34},copper:{n:'Copper-tone',c:'#b87350',m:.92,r:.36},black:{n:'Black coated',c:'#2b2a29',m:.35,r:.55}};
export const PLEXI={opal:{n:'Opal white',c:'#f5f3ef',r:.55},frosted:{n:'Frosted',c:'#eef0f0',r:.75},clear:{n:'Clear',c:'#ffffff',r:.05},amber:{n:'Amber tint',c:'#e39a3c',r:.2},smoke:{n:'Smoke grey',c:'#3d3a37',r:.15}};
export const BULBS={led4:{n:'LED filament 4 W',lm:400,clear:2,hot:false},led8:{n:'LED globe 8 W',lm:800,clear:2,hot:false},inc40:{n:'Incandescent 40 W',lm:415,clear:10,hot:true}};

/* Physics from geometry of the material. Units: mm, N, g. */
export function phys(L){
 const area=L.shape==='disc'?Math.PI*L.w*L.d/4:L.w*L.d; // cm²
 let D,mA,rMin,lo,hi,trans,x={};
 if(L.kind==='mesh'){
  const a=L.ap,d=L.wire,p=a+d,OA=(a/p)**2;
  D=193000*Math.PI*d**4/64/p;                 // bending stiffness per mm width, E·I/pitch
  mA=(2/p)*(Math.PI*d*d/4)*1.04*7.93e-3;       // g/mm², two wire sets, crimp ~4 %
  rMin=2*p+10*d;                               // tightest crease before wires kink
  lo=0.85;hi=1.03;trans=OA;x={p,OA,meshNo:25.4/p};
 }else{
  const t=L.thick,cold=L.form==='cold';
  D=3200*t**3/12;mA=t*1.19e-3;
  rMin=cold?180*t:3*t;lo=cold?0.995:0.8;hi=cold?1.005:1.5;
  trans={opal:0.78*Math.exp(-0.17*t),frosted:0.86-0.03*t,clear:0.92,amber:0.6,smoke:0.32}[L.finish];
 }
 const q=mA*9.81e-3, over=Math.cbrt(0.8*D/q);   // cantilever length that droops ~10 %
 const stiff=clamp((Math.log10(D)-1)/2.9,0,1);
 return {area,D,mA,gsm:mA*1e6,weight:mA*area*100,rMin,lo,hi,trans,over,stiff,...x};
}

/* ---------- noise ---------- */
function hash(x,y,z,s){let h=Math.imul(x,374761393)^Math.imul(y,668265263)^Math.imul(z,1440662683)^Math.imul(s,-2048144789);h=Math.imul(h^(h>>>13),1274126177);h^=h>>>16;return (h>>>0)/4294967295}
function vn(x,y,z,s){const X=Math.floor(x),Y=Math.floor(y),Z=Math.floor(z),fx=x-X,fy=y-Y,fz=z-Z,u=fx*fx*(3-2*fx),v=fy*fy*(3-2*fy),w=fz*fz*(3-2*fz);
 const l=(a,b,t)=>a+(b-a)*t;
 return l(l(l(hash(X,Y,Z,s),hash(X+1,Y,Z,s),u),l(hash(X,Y+1,Z,s),hash(X+1,Y+1,Z,s),u),v),l(l(hash(X,Y,Z+1,s),hash(X+1,Y,Z+1,s),u),l(hash(X,Y+1,Z+1,s),hash(X+1,Y+1,Z+1,s),u),v),w)*2-1}
export const fbm=(x,y,z,s)=>vn(x,y,z,s)*.6+vn(x*2.1,y*2.1,z*2.1,s+7)*.3+vn(x*4.3,y*4.3,z*4.3,s+13)*.12;

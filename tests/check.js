// Runs in the browser through index.html, or with: node tests/check.js
const inNode=typeof module!=='undefined',LOG=inNode?console.log:(...a)=>{document.getElementById('out').textContent+=a.join(' ')+'\n';};
const P=inNode?require('../physics.js'):Physics,C=P.CRYSTALS;let bad=0;
const ok=(n,c,x='')=>{if(!c)bad++;LOG(c?'ok  ':'FAIL',n,x)};
const near=(a,b,t)=>Math.abs(a-b)<t;
for(const [e,z] of Object.entries({C:6,N:7,O:8,Na:10,Cl:18,K:18,Ca:18,F:10}))ok('electrons '+e,near(P.formFactor(e,0),z,.02));
const L=P.TARGETS.Cu,find=(c,h,k,l)=>P.reflections(C[c],L).find(q=>q.h==h&&q.k==k&&q.l==l);
const tt=q=>2*Math.asin(Math.hypot(...q.r)/2)*180/Math.PI;
ok('NaCl 200 2theta',near(tt(find('nacl',2,0,0)),31.72,.06),tt(find('nacl',2,0,0)));
ok('graphite 002 2theta',near(tt(find('graphite',0,0,2)),26.58,.06),tt(find('graphite',0,0,2)));
ok('diamond 111 2theta',near(tt(find('diamond',1,1,1)),43.98,.08),tt(find('diamond',1,1,1)));
ok('absences',!find('nacl',1,0,0)&&!find('diamond',2,0,0)&&!find('diamond',2,2,2)&&!find('graphite',0,0,1)&&!find('urea',1,0,0)&&!!find('urea',1,1,0));
ok('NaCl 111 visible, KCl 111 nearly gone',find('nacl',1,1,1).F2/find('nacl',2,0,0).F2>.03&&(find('kcl',1,1,1)?.F2||0)/find('kcl',2,0,0).F2<.005,(find('nacl',1,1,1).F2/find('nacl',2,0,0).F2).toFixed(4)+' vs '+((find('kcl',1,1,1)?.F2||0)/find('kcl',2,0,0).F2).toFixed(6));
for(const [n,c] of Object.entries(C))for(const ax of c.axes){
  const U=P.orientation(c,ax,4,-3,4,-3),rf=P.reflections(c,L),ev=P.events(rf,U),T=P.axisRepeat(c,ax);
  const by={};rf.forEach(q=>by[[q.h,q.k,q.l]]=q);
  let e1=0,e2=0,e3=0,e4=0;const lay=new Set;
  for(const e of ev){
    e1=Math.max(e1,Math.abs(Math.hypot(...e.s)-1));
    const r=P.mul(P.Ry(e.phi),P.mul(U,by[[e.h,e.k,e.l]].r));e2=Math.max(e2,Math.hypot(r[0]+1-e.s[0],r[1]-e.s[1],r[2]-e.s[2]));
    const n=e.s[1]*T/L;e3=Math.max(e3,Math.abs(n-Math.round(n)));lay.add(Math.abs(Math.round(n)));
    const [xi,ze]=P.xiZeta(e.chi,e.mu);e4=Math.max(e4,Math.abs(xi-Math.hypot(r[0],r[2])),Math.abs(ze-r[1]));
  }
  ok(n+' ['+ax+'] elastic, rotation, layers, chart',e1<1e-9&&e2<1e-9&&e3<1e-6&&e4<1e-7,`T=${T.toFixed(3)} spots=${ev.length} layers=${[...lay].sort()}`);
}
for(const cam of [{type:'flat',d:40},{type:'cyl',d:57.3}]){const p=P.toFilm(cam,.5,.3),q=P.fromFilm(cam,...p);ok('film round trip '+cam.type,near(q[0],.5,1e-9)&&near(q[1],.3,1e-9));}
ok('setting error',near(P.tiltError(4,-3,4,-3),0,1e-5)&&near(P.tiltError(5,0,0,0),5,1e-6));
{ // white radiation, K-beta and foil
  let t=0;for(let l=P.LMIN;l<P.LMAX;l+=.001)t+=P.white(l)*.001;ok('white spectrum total',near(t,P.WHITE,.002),t.toFixed(3));
  for(const k in P.LINES)ok('foil '+k,P.foil(k,P.TARGETS[k])>.4&&P.foil(k,P.LINES[k].beta)/P.foil(k,P.TARGETS[k])<.05,(P.BETA*P.foil(k,P.LINES[k].beta)/P.foil(k,P.TARGETS[k])).toFixed(4)+' Kb/Ka');
  const c=C.urea,U=P.orientation(c,[0,0,1],3,2,0,0),cam={type:'flat',d:40},all=P.reflections(c,P.LINES.Cu.beta),one=all.filter(q=>q.h==2&&q.k==1&&q.l==1);
  const sc=L/P.LINES.Cu.beta,a=P.events(one,U,sc),b=P.events(one,U,1,P.BETA,'b'),st=P.streaks(one,P.LINES.Cu.beta,U,cam,L,P.white,[50,50],.2,0);
  const ref=P.events(P.reflections(c,L).filter(q=>q.h==2&&q.k==1&&q.l==1),U);
  ok('rescaled list agrees with a direct one',a.every((e,i)=>near(e.phi,ref[i].phi,1e-6)&&near(e.I/ref[i].I,1,1e-6)));
  for(const [n,list] of [['Ka',a],['Kb',b]])for(const e of list){const p=P.toFilm(cam,e.chi,e.mu);let d=99,dp=99;st.u.forEach((u,i)=>{const x=Math.hypot(u-p[0],st.v[i]-p[1]);if(x<d){d=x;dp=Math.abs(st.phi[i]-e.phi)}});ok('streak runs through the '+n+' spot',d<.3&&dp<.5,d.toFixed(2)+' mm, '+dp.toFixed(2)+' deg');}
  // the whole streak must hold the same dose as many separate single-wavelength photographs added together
  const s2=P.streaks(one,P.LINES.Cu.beta,U,cam,L,P.white,[1e9,1e9],1,0),sum=s2.I.reduce((x,y)=>x+y,0);let direct=0;const dl=.001;
  for(let l=P.LMIN+dl/2;l<P.LMAX;l+=dl)for(const e of P.events(one,U,l/P.LINES.Cu.beta,P.white(l)*dl*Math.pow(l/L,3)))if(P.toFilm(cam,e.chi,e.mu))direct+=e.I;
  ok('streak dose equals summed single-wavelength photographs',near(sum/direct,1,.03),(sum/direct).toFixed(4));
}
{ // absorption and plate response
  for(const [k,d] of [['nacl',2.165],['kcl',1.984],['diamond',3.515],['graphite',2.26],['fluorite',3.18],['urea',1.32]])ok('density '+k,near(P.density(C[k])/d,1,.015),P.density(C[k]).toFixed(3)+' g/cm3');
  ok('NaCl absorption, Cu and Mo',near(P.linearAbs(C.nacl,L)*10/165,1,.03)&&near(P.linearAbs(C.nacl,.7107)*10/17.7,1,.06),(P.linearAbs(C.nacl,L)*10).toFixed(1)+', '+(P.linearAbs(C.nacl,.7107)*10).toFixed(1)+' per cm');
  for(const x of [.1,1,3,10,30]){ // exact results for straight-through and straight-back
    const e2=Math.exp(-2*x),e4=Math.exp(-4*x),f=3*(2/(8*x**3)-e2*(1/(2*x)+2/(4*x*x)+2/(8*x**3))),b=3/(4*x)*(.5-(1-e4*(1+4*x))/(16*x*x));
    ok('sphere mu R = '+x,near(P.sphereIntegral(x,0)/f,1,.015)&&near(P.sphereIntegral(x,Math.PI/2)/b,1,.015)&&near(P.absorption(x,1)/f,1,.015)&&near(P.absorption(x,-1)/b,1,.015),[P.sphereIntegral(x,0)/f,P.sphereIntegral(x,Math.PI/2)/b,P.absorption(x,1)/f,P.absorption(x,-1)/b].map(v=>v.toFixed(3)).join(' '));
  }
  ok('absorption vanishes for a tiny crystal',near(P.absorption(1e-4,.5),1,.001)&&near(P.absorption(.0101,.5),1-1.5*.0101,.002));
  ok('AgBr edges',P.silverBromide(.919)/P.silverBromide(.922)>2&&P.silverBromide(.485)/P.silverBromide(.487)>1.3,(P.silverBromide(.919)/P.silverBromide(.922)).toFixed(2)+', '+(P.silverBromide(.485)/P.silverBromide(.487)).toFixed(2));
}
LOG(bad?bad+' FAILED':'all passed');

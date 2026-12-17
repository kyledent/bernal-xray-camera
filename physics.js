/* Single-crystal rotation/oscillation diffraction.
   Frame: x = beam direction, y = rotation axis (vertical), z = sideways. Crystal at origin.
   Reciprocal vectors are scaled by wavelength, so the Ewald sphere has radius 1. */
(function (root) {
  // Cromer-Mann coefficients: f(s) = sum a_i exp(-b_i s^2) + c, with s = sin(theta)/lambda
  const FF = {
    C:  [[2.3100,1.0200,1.5886,0.8650],[20.8439,10.2075,0.5687,51.6512],0.2156],
    N:  [[12.2126,3.1322,2.0125,1.1663],[0.0057,9.8933,28.9975,0.5826],-11.529],
    O:  [[3.0485,2.2868,1.5463,0.8670],[13.2771,5.7011,0.3239,32.9089],0.2508],
    Na: [[3.2565,3.9362,1.3998,1.0032],[2.6671,6.1153,0.2001,14.0390],0.4040],
    Cl: [[18.2915,7.2084,6.5337,2.3386],[0.0066,1.1717,19.5424,60.4486],-16.378],
    K:  [[7.9578,7.4917,6.3590,1.1915],[12.6331,0.7674,-0.0020,31.9128],-4.9978],
    Ca: [[15.6348,7.9518,8.4372,0.8537],[-0.0074,0.6089,10.3116,25.9905],-14.875],
    F:  [[3.6322,3.5106,1.2606,0.9407],[5.2776,14.7353,0.4423,47.3437],0.6533]
  };
  const formFactor = (el, s2) => { const [a,b,c] = FF[el]; let f = c; for (let i=0;i<4;i++) f += a[i]*Math.exp(-b[i]*s2); return f; };

  const FCC = [[0,0,0],[0,.5,.5],[.5,0,.5],[.5,.5,0]];
  const P = [[0,0,0]];
  const ux=.1459, uz=.1766;
  // cell: a, b, c in angstrom, gamma in degrees (alpha = beta = 90); B in square angstrom
  const CRYSTALS = {
    nacl:     { name:'Rock salt', formula:'NaCl', cell:[5.640,5.640,5.640,90], lattice:FCC, B:1.5, atoms:[['Na',0,0,0],['Cl',.5,0,0]], axes:[[1,0,0],[1,1,0],[1,1,1]] },
    kcl:      { name:'Sylvine', formula:'KCl', cell:[6.293,6.293,6.293,90], lattice:FCC, B:2, atoms:[['K',0,0,0],['Cl',.5,0,0]], axes:[[1,0,0],[1,1,0],[1,1,1]] },
    diamond:  { name:'Diamond', formula:'C', cell:[3.567,3.567,3.567,90], lattice:FCC, B:.2, atoms:[['C',0,0,0],['C',.25,.25,.25]], axes:[[1,0,0],[1,1,0],[1,1,1]] },
    graphite: { name:'Graphite', formula:'C', cell:[2.461,2.461,6.708,120], lattice:P, B:1, atoms:[['C',0,0,.25],['C',0,0,.75],['C',1/3,2/3,.25],['C',2/3,1/3,.75]], axes:[[0,0,1],[1,0,0],[2,1,0]] },
    fluorite: { name:'Fluorspar', formula:'CaF\u2082', cell:[5.463,5.463,5.463,90], lattice:FCC, B:.7, atoms:[['Ca',0,0,0],['F',.25,.25,.25],['F',.75,.75,.75]], axes:[[1,0,0],[1,1,0],[1,1,1]] },
    urea:     { name:'Urea', formula:'CO(NH\u2082)\u2082', cell:[5.662,5.662,4.716,90], lattice:P, B:3, hydrogens:8, atoms:[
                ['C',0,.5,.326],['C',.5,0,-.326],['O',0,.5,.5953],['O',.5,0,-.5953],
                ['N',ux,ux+.5,uz],['N',-ux,.5-ux,uz],['N',ux+.5,-ux,-uz],['N',.5-ux,ux,-uz]], axes:[[0,0,1],[1,0,0],[1,1,0]] }
  };
  const TARGETS = { Cu:1.5418, Mo:0.7107, Fe:1.9374, Cr:2.2910 };   // K-alpha, angstrom
  // K-beta wavelength, and the metal foil whose absorption edge falls between the two lines
  const LINES = { Cu:{beta:1.3922,foil:'Nickel',edge:1.488}, Mo:{beta:0.6323,foil:'Zirconium',edge:0.689}, Fe:{beta:1.7566,foil:'Manganese',edge:1.896}, Cr:{beta:2.0849,foil:'Vanadium',edge:2.269} };
  const BETA=.15, WHITE=.7, LMIN=12.398/40, LMAX=3;   // strengths relative to K-alpha; 40 kV short-wavelength limit

  // Foil transmission: absorption grows as lambda^3 and jumps about 7.4-fold below the edge
  function foil(target, lambda) { const x=lambda/TARGETS[target]; return Math.exp(-.8*x*x*x*(lambda<LINES[target].edge?7.4:1)); }
  // Continuous spectrum per angstrom: Kramers' law, softened by the tube window, scaled so it totals WHITE
  const kramers=l=>l<=LMIN||l>LMAX?0:(l/LMIN-1)/(l*l)*Math.exp(-Math.pow(l/2.2,3));
  const kTotal=(()=>{let t=0;const n=4000,d=(LMAX-LMIN)/n;for(let i=0;i<n;i++)t+=kramers(LMIN+(i+.5)*d)*d;return t;})();
  const white=l=>WHITE*kramers(l)/kTotal;

  // Mass absorption, cm2/g = a*lambda^3 + b, fitted to tabulated values at Cu and Mo K-alpha.
  // None of these elements has an absorption edge between 0.3 and 3 angstrom.
  const ABS = { H:[1.008,.0166,.374], C:[12.011,1.202,.193], N:[14.007,1.997,.199], O:[15.999,3.082,.203], F:[18.998,4.416,.215], Na:[22.990,8.13,.29], Cl:[35.453,28.6,1.13], K:[39.098,38.5,1.99], Ca:[40.078,43.5,2.7] };
  function contents(cr) {                  // atoms per cell; hydrogen barely scatters, so it is only counted here
    const n={}; for(const a of cr.atoms)n[a[0]]=(n[a[0]]||0)+cr.lattice.length;
    if(cr.hydrogens)n.H=cr.hydrogens; return n;
  }
  function volume(cr) { const V=cellVectors(cr.cell); return dot(V[0],cross(V[1],V[2])); }
  const density=cr=>Object.entries(contents(cr)).reduce((m,[e,n])=>m+n*ABS[e][0],0)*1.66054/volume(cr);     // g/cm3
  const linearAbs=(cr,l)=>Object.entries(contents(cr)).reduce((m,[e,n])=>m+n*ABS[e][0]*(ABS[e][1]*l*l*l+ABS[e][2]),0)*1.66054/volume(cr)/10;  // per mm

  // Fraction surviving the trip into and out of a spherical crystal, averaged over its volume
  function sphereIntegral(x, theta) {      // x = mu * radius
    const ns=32, np=10, nu=14, cx=Math.cos(2*theta), cz=Math.sin(2*theta); let sum=0, whole=0;
    for(let i=0;i<ns;i++){
      const q=(i+.5)/ns, c=q*q*q, b=Math.sqrt(1-c*c), wc=c*3*q*q/ns, all=1-Math.exp(-4*c*x);   // c = half-chord; cubed spacing favours the rim
      whole+=wc*2*c;
      for(let j=0;j<np;j++){
        const psi=(j+.5)/np*Math.PI, z=b*Math.cos(psi);
        // Depths are drawn two ways, evenly and crowded at the entry face, then weighted by how often either picks them.
        // Back reflections need the crowding; straight-through ones need the even spread.
        for(let k=0;k<2*nu;k++){
          const t=((k>>1)+.5)/nu, depth=k&1?2*c*t:-Math.log(1-t*all)/(2*x), fade=Math.exp(-x*depth);
          const px=-c+depth, along=px*cx+z*cz, r2=px*px+b*b;
          sum+=wc/np*fade*Math.exp(-x*(-along+Math.sqrt(Math.max(0,along*along+1-r2))))/(nu*(1/(2*c)+2*x*fade*fade/all));
        }
      }
    }
    return sum/whole;
  }
  const AX0=Math.log(.01), AXN=34, AXD=(Math.log(80)-AX0)/(AXN-1), ATN=13; let table=null;
  function absorption(x, cos2t) {
    if(x<.01)return 1-1.5*x;
    if(!table){table=[];for(let i=0;i<AXN;i++)for(let j=0;j<ATN;j++)table.push(Math.log(sphereIntegral(Math.exp(AX0+i*AXD),j/(ATN-1)*Math.PI/2)));}
    const u=Math.min(AXN-1.001,(Math.log(x)-AX0)/AXD), v=Math.min(ATN-1.001,Math.acos(Math.max(-1,Math.min(1,cos2t)))/Math.PI*(ATN-1)), i=u|0, j=v|0, f=u-i, g=v-j, t=table, n=i*ATN+j;
    return Math.exp((1-f)*((1-g)*t[n]+g*t[n+1])+f*((1-g)*t[n+ATN]+g*t[n+ATN+1]));
  }

  // Plate response: chance that silver bromide stops a quantum. Edges at 0.486 (Ag) and 0.920 angstrom (Br).
  const COAT=.002;                         // assumed coating, g of AgBr per cm2
  function silverBromide(l) {
    const ag=25.8*Math.pow(l/.7107,2.756)*(l<.4859?5.8:1), br=l<.9204?79.8*Math.pow(l/.7107,2.76):99.6*Math.pow(l/1.5418,2.76);
    return .5745*ag+.4255*br;
  }
  const emulsion=l=>1-Math.exp(-COAT*silverBromide(l));

  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const norm=a=>{const l=Math.hypot(...a);return a.map(x=>x/l);};
  const mul=(m,v)=>m.map(r=>dot(r,v));
  const matmul=(a,b)=>a.map(r=>[0,1,2].map(j=>r[0]*b[0][j]+r[1]*b[1][j]+r[2]*b[2][j]));
  const D=Math.PI/180;
  const Rx=d=>{const c=Math.cos(d*D),s=Math.sin(d*D);return[[1,0,0],[0,c,-s],[0,s,c]];};
  const Ry=d=>{const c=Math.cos(d*D),s=Math.sin(d*D);return[[c,0,s],[0,1,0],[-s,0,c]];};
  const Rz=d=>{const c=Math.cos(d*D),s=Math.sin(d*D);return[[c,-s,0],[s,c,0],[0,0,1]];};

  function cellVectors([a,b,c,g]) { return [[a,0,0],[b*Math.cos(g*D),b*Math.sin(g*D),0],[0,0,c]]; }
  function direct(cr, uvw) { const V=cellVectors(cr.cell); return [0,1,2].map(i=>uvw[0]*V[0][i]+uvw[1]*V[1][i]+uvw[2]*V[2][i]); }

  // Distance between identical points along [uvw], allowing for centring
  function axisRepeat(cr, uvw) {
    const len=Math.hypot(...direct(cr,uvw));
    const int=x=>Math.abs(x-Math.round(x))<1e-6;
    const half=cr.lattice.some(t=>int(uvw[0]/2-t[0])&&int(uvw[1]/2-t[1])&&int(uvw[2]/2-t[2]));
    return half?len/2:len;
  }
  // Rotation taking crystal Cartesian axes to the instrument, with [uvw] up the spindle
  function mountMatrix(cr, uvw) {
    const y=norm(direct(cr,uvw)), ref=Math.abs(y[2])<.9?[0,0,1]:[1,0,0], p=dot(ref,y);
    const x=norm(ref.map((v,i)=>v-p*y[i]));
    return [x,y,cross(x,y)];
  }
  // Crystal orientation at spindle zero. arc1/arc2 cancel slip1/slip2 exactly when equal.
  function orientation(cr, uvw, arc1, arc2, slip1, slip2) {
    return matmul(Rx(arc1),matmul(Rz(arc2-slip2),matmul(Rx(-slip1),mountMatrix(cr,uvw))));
  }
  const tiltError=(a1,a2,s1,s2)=>Math.acos(Math.min(1,matmul(Rx(a1),matmul(Rz(a2-s2),Rx(-s1)))[1][1]))/D;

  // Every reflection inside the limiting sphere, with |F|^2 including thermal motion
  function reflections(cr, lambda) {
    const V=cellVectors(cr.cell), vol=dot(V[0],cross(V[1],V[2]));
    const R=[cross(V[1],V[2]),cross(V[2],V[0]),cross(V[0],V[1])].map(v=>v.map(x=>x*lambda/vol));
    const max=V.map(v=>Math.floor(2*Math.hypot(...v)/lambda)), out=[];
    const els=[...new Set(cr.atoms.map(a=>a[0]))];
    for(let h=-max[0];h<=max[0];h++)for(let k=-max[1];k<=max[1];k++)for(let l=-max[2];l<=max[2];l++){
      if(!h&&!k&&!l)continue;
      const r=[0,1,2].map(i=>h*R[0][i]+k*R[1][i]+l*R[2][i]), d2=dot(r,r);
      if(d2>4)continue;
      let n=0; for(const t of cr.lattice) n+=Math.cos(2*Math.PI*(h*t[0]+k*t[1]+l*t[2]));
      if(Math.abs(n)<1e-6)continue;
      const s2=d2/4/(lambda*lambda), f={}; for(const e of els)f[e]=formFactor(e,s2);
      let re=0,im=0;
      for(const [e,x,y,z] of cr.atoms){const p=2*Math.PI*(h*x+k*y+l*z);re+=f[e]*Math.cos(p);im+=f[e]*Math.sin(p);}
      const F2=(re*re+im*im)*n*n*Math.exp(-2*cr.B*s2);
      if(F2>1e-3)out.push({h,k,l,r,F2});
    }
    return out;
  }
  // Each crossing of the Ewald sphere in one full turn: spindle angle, direction, intensity
  // scale converts the reciprocal vectors to another wavelength; weight is that line's strength
  function events(refl, U, scale=1, weight=1, line='a') {
    const out=[];
    for(const q of refl){
      const v=mul(U,q.r).map(x=>x*scale), rho=Math.hypot(v[0],v[2]), r2=dot(v,v), c=-r2/(2*rho);
      if(rho<1e-9||c<-1)continue;                       // too close to the axis: never diffracts
      const a=Math.atan2(v[2],v[0]), w=Math.acos(c), cos2t=1-r2/2;
      for(const sg of [1,-1]){
        const sx=1+rho*c, sz=sg*rho*Math.sin(w);
        const I=weight*q.F2*(1+cos2t*cos2t)/2/Math.max(Math.abs(sz),.02);   // polarisation x Lorentz
        const phi=(((a-sg*w)/D)%360+360)%360;
        out.push({h:q.h,k:q.k,l:q.l,line,phi,s:[sx,v[1],sz],chi:Math.atan2(sz,sx),mu:Math.asin(Math.max(-1,Math.min(1,v[1]))),I});
      }
    }
    return out;
  }
  // White-radiation streaks. At each spindle angle a set of planes picks out the one wavelength that fits,
  // so its reflection slides across the film. Each thin slice of the spectrum is treated as its own
  // monochromatic photograph. Returns small deposits {u, v, phi, I}, on the same scale as events().
  function streaks(refl, base, U, cam, lamK, spectrum, size, step, minI) {
    const out={u:[],v:[],phi:[],I:[]}, N=56;
    for(const q of refl){
      const v=mul(U,q.r).map(x=>x/base), rho=Math.hypot(v[0],v[2]), v2=dot(v,v);   // now in 1/angstrom
      if(rho<1e-6)continue;
      const limit=2*rho/v2, top=Math.min(LMAX,limit*.99999); if(top<=LMIN)continue;
      const a=Math.atan2(v[2],v[0]); let p0=null,l0=0,w0=0;
      for(let i=0;i<=N;i++){
        const t=1-i/N, l=LMIN+(top-LMIN)*(1-t*t), w=Math.acos(-l*v2/(2*rho));
        const sx=1-l*l*v2/2, sz=l*rho*Math.sin(w), mu=Math.asin(Math.max(-1,Math.min(1,l*v[1]))), p=toFilm(cam,Math.atan2(sz,sx),mu);
        if(p&&p0&&i){
          const lm=(l+l0)/2, x=lm/lamK, c=1-lm*lm*v2/2, zm=lm*rho*Math.sin(Math.acos(-lm*v2/(2*rho)));
          const I=spectrum(lm,c)*(l-l0)*x*x*x*q.F2*(1+c*c)/2/Math.max(zm,.02), n=Math.max(1,Math.ceil(Math.hypot(p[0]-p0[0],p[1]-p0[1])/step));
          if(I/n>minI&&(Math.abs(p[0])<size[0]||Math.abs(p0[0])<size[0])&&(Math.abs(p[1])<size[1]||Math.abs(p0[1])<size[1]))
            for(let j=0;j<n;j++){const f=(j+.5)/n, uu=p0[0]+(p[0]-p0[0])*f, vv=p0[1]+(p[1]-p0[1])*f, ww=w0+(w-w0)*f;
              if(Math.abs(uu)>size[0]||Math.abs(vv)>size[1])continue;
              for(const sg of [1,-1]){out.u.push(sg*uu);out.v.push(vv);out.phi.push((((a-sg*ww)/D)%360+360)%360);out.I.push(I/n);}}
        }
        p0=p;l0=l;w0=w;
      }
    }
    return out;
  }
  // Direction <-> position on film, in mm. cam = {type:'flat'|'cyl', d}
  function toFilm(cam, chi, mu) {
    if(cam.type==='cyl')return[cam.d*chi,cam.d*Math.tan(mu)];
    if(Math.cos(chi)<=.02)return null;
    return[cam.d*Math.tan(chi),cam.d*Math.tan(mu)/Math.cos(chi)];
  }
  function fromFilm(cam,u,v){
    if(cam.type==='cyl')return[u/cam.d,Math.atan(v/cam.d)];
    const chi=Math.atan2(u,cam.d);return[chi,Math.atan2(v,Math.hypot(u,cam.d))];
  }
  // Bernal's coordinates: zeta along the axis, xi away from it
  function xiZeta(chi,mu){const z=Math.sin(mu),c=Math.cos(mu);return[Math.sqrt(Math.max(0,1+c*c-2*c*Math.cos(chi))),z];}
  function chiFrom(xi,zeta){const c=(2-zeta*zeta-xi*xi)/(2*Math.sqrt(1-zeta*zeta));return Math.abs(c)>1?null:Math.acos(c);}

  const api={FF,formFactor,CRYSTALS,TARGETS,mountMatrix,orientation,tiltError,axisRepeat,reflections,events,streaks,LINES,BETA,WHITE,LMIN,LMAX,foil,white,density,linearAbs,sphereIntegral,absorption,silverBromide,emulsion,toFilm,fromFilm,xiZeta,chiFrom,Ry,mul};
  if(typeof module!=='undefined')module.exports=api;else root.Physics=api;
})(this);

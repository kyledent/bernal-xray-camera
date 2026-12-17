/* 3D model of the camera. 1 unit = 1 cm, crystal at the origin.
   Beam runs along +x, spindle along +y, motor on the -z side (towards the viewer). */
function buildInstrument(canvas) {
  const T = THREE, H = Math.PI / 2, D = Math.PI / 180;
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputEncoding = T.sRGBEncoding;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = .82;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(32, 1, .5, 300);

  // Studio light boxes, for reflections in the brass
  const env = new T.Scene();
  const box = (c, p, s) => { const m = new T.Mesh(new T.BoxGeometry(...s), new T.MeshBasicMaterial({ color: c })); m.position.set(...p); env.add(m); };
  env.add(new T.Mesh(new T.SphereGeometry(50, 16, 12), new T.MeshBasicMaterial({ color: 0x50585c, side: T.BackSide })));
  const hot = new T.Color(3.6, 3.6, 3.6);
  box(hot, [0, 30, 0], [26, 1, 18]);
  box(hot, [-32, 10, -14], [1, 24, 14]);
  box(new T.Color(2, 2.1, 2.3), [18, 8, -34], [18, 16, 1]);
  box(0x1a1410, [0, -30, 0], [60, 1, 60]);
  scene.environment = new T.PMREMGenerator(renderer).fromScene(env, .03).texture;
  const sun = new T.DirectionalLight(0xfff4e2, 1.5);
  sun.position.set(-16, 32, -22);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -32, right: 32, top: 32, bottom: -32, near: 5, far: 110 });
  sun.shadow.bias = -.0006; sun.shadow.normalBias = .04;
  scene.add(sun, new T.AmbientLight(0xffffff, .12));

  function wornTexture() {              // black paint rubbed back to bare metal
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#1a1c1d'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 900; i++) { const v = 110 + Math.random() * 80; g.fillStyle = `rgba(${v},${v},${v - 6},${Math.random() * .5})`; g.fillRect(Math.random() * 256, Math.random() * 256, 2 + Math.random() * 16, 1 + Math.random() * 9); }
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; return t;
  }
  function woodTexture(base = '#83451f') {
    const c = document.createElement('canvas'); c.width = 512; c.height = 256;
    const g = c.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 260; i++) {
      const y = Math.random() * 256, a = Math.random() * 5, p = Math.random() * 6;
      g.strokeStyle = `rgba(${Math.random() < .5 ? '60,26,8' : '170,100,48'},${.05 + Math.random() * .16})`;
      g.lineWidth = .5 + Math.random() * 1.8; g.beginPath();
      for (let x = 0; x <= 512; x += 16) g.lineTo(x, y + Math.sin(x / 90 + p) * a);
      g.stroke();
    }
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(.06, .1); t.encoding = T.sRGBEncoding; return t;
  }
  const std = o => new T.MeshStandardMaterial(o);
  const M = {
    brass: std({ color: 0xa87526, metalness: 1, roughness: .26 }),
    dull: std({ color: 0x6a5230, metalness: .95, roughness: .42 }),
    iron: std({ color: 0x0f1112, metalness: .3, roughness: .5, envMapIntensity: .4 }),
    steel: std({ color: 0x8d9295, metalness: 1, roughness: .35 }),
    wood: std({ map: woodTexture(), roughness: .36, envMapIntensity: .35 }),
    grey: std({ color: 0x2b383e, metalness: .25, roughness: .5, envMapIntensity: .5 }),
    coil: std({ color: 0x7a3a16, metalness: .4, roughness: .5, envMapIntensity: .6 }),
    red: std({ color: 0x9c2a1c, roughness: .6 }),
    black: std({ color: 0x060707, roughness: .3, envMapIntensity: .4 }),
    rust: std({ color: 0x2e1d15, metalness: .3, roughness: .75 }),
    amber: std({ color: 0x7a3a0c, metalness: 0, roughness: .4, envMapIntensity: .5 }),
    term: std({ color: 0x3a1a12, metalness: 0, roughness: .5, envMapIntensity: .5 }),
    cream: std({ color: 0xc9b98f, roughness: .8 }),
    zinc: std({ color: 0x24282a, metalness: .5, roughness: .5, envMapIntensity: .6 }),
    gun: std({ color: 0x1f1c18, metalness: .6, roughness: .5 }),
    worn: std({ map: wornTexture(), metalness: .3, roughness: .6, envMapIntensity: .5 }),
    walnut: std({ map: woodTexture('#4a2112'), roughness: .4, envMapIntensity: .3 }),
    brassPlate: std({ color: 0x735628, metalness: 1, roughness: .4 }),
    glass: std({ color: 0xdfeef0, transparent: true, opacity: .75, roughness: .1 })
  };
  // Helpers: add a mesh, box, cylinder, rounded slab, knurled knob, gear, arc segment
  const add = (parent, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
    const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = m.receiveShadow = true; parent.add(m); return m;
  };
  const B = (w, h, d) => new T.BoxGeometry(w, h, d), C = (r, h, n = 40) => new T.CylinderGeometry(r, r, h, n);
  function slab(w, d, h, r) {
    const s = new T.Shape(), x = w / 2, y = d / 2;
    s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y);
    s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y);
    const g = new T.ExtrudeGeometry(s, { depth: h, bevelEnabled: true, bevelSize: .15, bevelThickness: .15, bevelSegments: 3 });
    g.rotateX(-H); return g;
  }
  function knob(parent, r, h, x, y, z, rx = 0, rz = 0, mat = M.brass) {
    const g = new T.Group(); g.position.set(x, y, z); g.rotation.set(rx, 0, rz);
    const f = new T.CylinderGeometry(r, r, h, 96), p = f.attributes.position;       // knurled edge
    for (let i = 0; i < p.count; i++) { const px = p.getX(i), pz = p.getZ(i), k = Math.round(Math.atan2(pz, px) / Math.PI * 48) % 2 ? .965 : 1; p.setX(i, px * k); p.setZ(i, pz * k); }
    f.computeVertexNormals(); add(g, f, mat); add(g, C(r * .9, h * 1.12, 48), mat);
    parent.add(g); return g;
  }
  function gear(r, w, n, mat) {
    const g = new T.Group(); add(g, C(r, w, 48), mat);
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; add(g, B(.22, w, .14), mat, Math.cos(a) * (r + .06), 0, Math.sin(a) * (r + .06), 0, -a); }
    add(g, C(r * .3, w * 1.8, 20), M.steel); return g;
  }
  function arc(r, w, depth, halfAngle) {   // opens upward, centred on the crystal, in the x-y plane
    const s = new T.Shape(), a0 = -H - halfAngle, a1 = -H + halfAngle;
    s.absarc(0, 0, r, a0, a1, false); s.absarc(0, 0, r - w, a1, a0, true);
    const g = new T.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: .03, bevelThickness: .03, bevelSegments: 2, curveSegments: 48 });
    g.translate(0, 0, -depth / 2); return g;
  }

  // ===== Hardware, scaled from the Science Museum's two photographs of object 1963-44 =====
  // Heights: beam 0, brass stage plates -6.7, circle -12, bench top -16, base top -23.6, table -25.
  const floor = new T.Mesh(new T.PlaneGeometry(200, 200), new T.ShadowMaterial({ opacity: .32 }));
  floor.rotation.x = -H; floor.position.y = -25.1; floor.receiveShadow = true; scene.add(floor);
  const fixed = new T.Group(); scene.add(fixed);
  function side(points, depth, parent, mat, x, y, z) {      // outline in the x-y plane, given thickness in z
    const s = new T.Shape(points.map(p => new T.Vector2(...p)));
    const g = new T.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: .06, bevelThickness: .06, bevelSegments: 2 });
    g.translate(0, 0, -depth / 2); return add(parent, g, mat, x, y, z);
  }
  const screw = (parent, x, y, z, rx = 0, rz = 0, r = .28, mat = M.dull) => add(parent, C(r, .22, 20), mat, x, y, z, rx, 0, rz);

  // Wooden base with the raised block that carries the bench
  add(fixed, slab(33.2, 24.2, 1.1, 1.3), M.wood, 3.75, -24.85, -6.45);
  add(fixed, slab(28.2, 11.3, 2.5, .25), M.wood, 1.25, -23.5, 0);
  for (const [x, z] of [[18, 3.6], [4.1, -17.1], [-11.4, -8.6]]) {   // three levelling screws
    knob(fixed, 1.5, .5, x, -21.6, z, 0, 0, M.dull); add(fixed, C(.42, 2, 16), M.iron, x, -22.6, z); add(fixed, C(1.25, .25, 32), M.dull, x, -23.45, z);
  }

  // Bench: iron bed plates, two flared feet, and a rail bridging the gap under the spindle
  add(fixed, B(13.4, .95, 10.6), M.iron, -5.9, -20.3, 0); add(fixed, B(13.6, .8, 10.6), M.iron, 7.8, -20.35, 0);
  for (const m of [1, -1]) {
    const foot = side([[4.2, -19.7], [12.6, -19.7], [12.6, -19.1], [11.2, -19], [10.9, -18.6], [12, -17.9], [14.2, -17.3], [2.6, -17.3], [4.6, -18], [5.6, -18.8], [5.2, -19.1], [4.2, -19.2]].map(([x, y]) => [m * x, y]), 4.6, fixed, M.iron, 0, 0, 0);
    foot.scale.z = 1; add(fixed, B(8.6, .55, 7.4), M.iron, m * 8.4, -19.55, 0);
    for (const z of [-2.95, 2.95]) screw(fixed, m * 8.4, -19.15, z, 0, 0, .45, M.iron);
  }
  add(fixed, B(30, .95, 4.2), M.iron, 0, -16.5, 0); add(fixed, B(29.4, .4, 5), M.iron, 0, -17.05, 0);
  // Cranked lever with a ball end, bolted to the bed. Its purpose isn't recorded.
  add(fixed, B(2.6, .5, 1.6), M.iron, 10.4, -19.7, -4.4); screw(fixed, 10, -19.35, -4.4, 0, 0, .4, M.iron);
  add(fixed, B(.6, 3.2, .8), M.iron, 12, -18.3, -4.7, 0, 0, -.22); add(fixed, new T.SphereGeometry(.55, 24, 16), M.rust, 12.5, -16.7, -4.8);

  // Central housing on the rail, with its large front knob
  add(fixed, C(2.65, 3.4, 56), M.iron, 0, -14, 0); add(fixed, C(3.15, 1.1, 56), M.iron, 0, -16.1, 0); add(fixed, C(2.3, .5, 48), M.iron, 0, -12.4, 0);
  add(fixed, B(1.5, 1.7, 1.5), M.iron, -3, -13.9, -1.4); add(fixed, C(.3, 2.6, 16), M.brass, -.6, -14.2, -3.4, H); knob(fixed, 1.45, .55, -.6, -14.2, -4.8, H, 0, M.dull);

  // Arm from the housing, carrying two posts in line with the beam and the plate stage's brass slide
  side([[2, -14.9], [5.2, -15.1], [8.2, -15.1], [9.6, -14.1], [15.2, -14.1], [15.2, -13.1], [2, -13.1]], 1.3, fixed, M.iron, 0, 0, 0);
  add(fixed, B(2.3, 1.7, 2.3), M.iron, 12.3, -13.5, 0); add(fixed, B(2.4, 2, 2.2), M.iron, 7, -13.4, 0); add(fixed, B(1, 2.5, 2), M.iron, 4.9, -14, 0);
  for (const y of [-13.4, -14.6]) screw(fixed, 4.9, y, -1.1, H, 0, .33, M.iron);
  add(fixed, B(2.4, .14, .7), M.steel, 5.6, -12.35, -1);                                     // index beside the circle
  for (const x of [7, 12.3]) { add(fixed, C(.82, 6, 32), M.iron, x, -9.9, 0); screw(fixed, x, -8.2, -.78, H, 0, .17, M.black); }
  add(fixed, B(12, .32, 3.6), M.brass, 10.1, -6.85, 0);

  // Plate carriage: this is what moves when the crystal-to-plate distance changes
  const plate = new T.Group(); scene.add(plate);
  add(plate, B(3.6, .95, 5.6), M.brass, 2.7, -6.2, 0); add(plate, B(3.9, .3, 6.2), M.dull, 2.7, -6.55, 0);
  add(plate, B(1.6, 1, .3), M.brass, 2.9, -6.8, -3.05); for (const x of [2.5, 3.3]) screw(plate, x, -6.6, -3.25, H, 0, .2);
  add(plate, B(11.5, .16, 1.3), M.brass, 2.8, -7.35, -3.5); for (const x of [-1.9, 7.4]) add(plate, B(1.9, .5, 1.2), M.steel, x, -7.65, -3.5);
  add(plate, B(.5, .8, 6.6), M.brass, .35, -5.75, 0); add(plate, B(.55, .5, 2.4), M.brass, .3, -5.15, -2.5); add(plate, B(.55, .5, 2.4), M.brass, .3, -5.15, 2.5);
  add(plate, C(.42, 1.1, 24), M.brass, 4.1, -5.2, -1.6); add(plate, C(.36, 1.2, 24), M.brass, 4.1, -4.1, -1.6); add(plate, C(.44, 1.1, 24), M.brass, 4.1, -3.1, -1.6);
  {                                                          // tall cast bracket: round head, flared foot, side webs
    const s = new T.Shape();
    s.moveTo(-2.7, -5.75); s.lineTo(2.7, -5.75); s.quadraticCurveTo(1.75, -4.4, 1.7, -1); s.lineTo(1.6, 6.7); s.absarc(0, 6.7, 1.6, 0, Math.PI, false); s.lineTo(-1.7, -1); s.quadraticCurveTo(-1.75, -4.4, -2.7, -5.75);
    add(plate, new T.ExtrudeGeometry(s, { depth: .55, bevelEnabled: true, bevelSize: .05, bevelThickness: .05, bevelSegments: 2 }), M.iron, 1.75, 0, 0, 0, H, 0);
    for (const z of [-1.65, 1.65]) side([[1.8, -5.75], [4.5, -5.75], [3.6, -4.2], [3.1, -1], [2.6, 5.8], [2.2, 6.9], [1.8, 6.9]], .4, plate, M.iron, 0, 0, z);
  }
  add(plate, B(1.35, 10.5, 10.5), M.worn, .78, 0, 0); add(plate, B(.1, 10.3, 10.3), M.iron, .1, 0, 0); add(plate, B(.1, 9.3, 9.3), M.black, 1.47, 0, 0);
  add(plate, C(.5, .5, 24), M.brass, 2.6, 7, 0, 0, 0, H); add(plate, C(.18, 2, 12), M.steel, 1.6, 7, 0, 0, 0, H); add(plate, C(.36, 2.1, 24), M.brass, .55, 7, 0, 0, 0, H);
  add(plate, B(.22, 2.2, .8), M.brass, -.5, 6.2, 0);
  for (const y of [-4.8, 5]) for (const z of [-2.6, 2.6]) { add(plate, C(.56, .4, 32), M.brass, -.12, y, z, 0, 0, H); add(plate, C(.14, .42, 12), M.black, -.13, y, z, 0, 0, H); }
  const flatMat = new T.MeshBasicMaterial({ toneMapped: false });
  const flat = new T.Mesh(new T.PlaneGeometry(10, 10), flatMat); flat.rotation.y = -H; flat.position.x = .03; plate.add(flat);
  const stop = new T.Group(); stop.position.x = -.35; plate.add(stop);
  add(stop, C(.22, .25, 20), M.steel, 0, 0, 0, 0, 0, H); add(stop, C(.04, 5, 8), M.steel, 0, 2.5, 0);

  // Cylindrical film (an addition). Only the far wall is drawn, so the crystal stays visible.
  const R = 5.73, cyl = new T.Group(); scene.add(cyl);
  const cylMat = new T.MeshBasicMaterial({ side: T.BackSide, toneMapped: false });
  cyl.add(new T.Mesh(new T.CylinderGeometry(R, R, 12, 96, 1, true), cylMat));
  for (const y of [-6, 6]) add(cyl, new T.TorusGeometry(R + .05, .13, 12, 96), M.brass, 0, y, 0, H);
  for (const x of [-5.8, 5.8]) add(cyl, B(1.6, .6, 2.4), M.brass, x, -6.4, 0);

  // Pinhole stage: two posts in line on the rail, brass slide, black bar, and the pinhole bracket on its pin
  const pin = new T.Group(); scene.add(pin);
  for (const x of [-6.8, -13.2]) { add(pin, C(.82, 9.2, 32), M.iron, x, -11.4, 0); screw(pin, x, -8.2, -.78, H, 0, .17, M.black); }
  add(pin, B(12, .32, 3.4), M.brass, -10.1, -6.65, 0); for (const x of [-5.1, -6, -6.9]) screw(pin, x, -6.45, 0, 0, 0, .16);
  add(pin, B(4, .45, 4), M.brass, -10.4, -6.3, 0); add(pin, B(3, .45, 4.3), M.brass, -10.4, -5.95, 0); add(pin, B(1.2, 1.2, 1), M.brass, -9.8, -5.3, -1.7);
  knob(pin, .72, .7, -9.8, -5.2, -2.6, H); knob(pin, .62, .6, -10.4, -7.4, 0);
  add(pin, B(6.6, 1.5, 1.7), M.iron, -11.6, -4.8, .1);
  add(pin, C(.95, 2.4, 32), M.iron, -15, -3.7, 0); add(pin, C(.32, 2.4, 20), M.steel, -15, -5.7, 0); knob(pin, 1.02, .5, -14.9, -4, -1.35, H);
  add(pin, B(2.4, .5, 1.8), M.iron, -13.9, -2.4, 0); screw(pin, -15, -2.1, 0, 0, 0, .3, M.steel);
  add(pin, B(.4, 5.1, 3.2), M.iron, -12.8, -.05, 0);
  add(pin, C(1.15, .35, 48), M.brass, -13.15, 0, 0, 0, 0, H); add(pin, C(.65, .6, 32), M.brass, -13.5, 0, 0, 0, 0, H); add(pin, C(.14, .1, 16), M.black, -13.82, 0, 0, 0, 0, H);
  add(pin, C(.72, .5, 32), M.brass, -12.4, 0, 0, 0, 0, H); add(pin, C(.24, 1.9, 24), M.brass, -11.4, 0, 0, 0, 0, H);
  for (const a of [.9, 3, 5.1]) add(pin, C(.17, .7, 12), M.dull, -12.4, Math.sin(a) * .95, Math.cos(a) * .95, 0, 0, H);

  // Spindle. The head clamps to a rod, so it can be set at beam height.
  add(fixed, C(4.5, .24, 96), M.brass, 0, -12, 0); add(fixed, new T.TorusGeometry(4.42, .07, 8, 96), M.dull, 0, -11.9, 0, H);
  const ticks = new T.InstancedMesh(B(.025, .02, 1), M.black, 72), q = new T.Object3D();
  for (let i = 0; i < 72; i++) {
    const a = i / 72 * Math.PI * 2, l = i % 6 ? .2 : .4;
    q.position.set(Math.cos(a) * (4.3 - l / 2), -11.875, Math.sin(a) * (4.3 - l / 2)); q.rotation.y = H - a; q.scale.z = l; q.updateMatrix(); ticks.setMatrixAt(i, q.matrix);
  }
  fixed.add(ticks);
  const spindle = new T.Group(); scene.add(spindle);
  add(spindle, C(1.2, .5, 40), M.brass, 0, -11.65, 0); add(spindle, C(.85, .4, 32), M.brass, 0, -11.2, 0); add(spindle, C(.4, 6.2, 24), M.iron, 0, -8.6, 0);
  add(spindle, C(.32, 3.2, 16), M.steel, 0, -18, 0);                                          // lower end, in the gap
  add(spindle, B(2.6, .22, .6), M.iron, -1.7, -11.45, 0); add(spindle, B(1, .12, .75), M.brass, -3.1, -11.62, 0, 0, 0, .12);   // index arm
  add(spindle, B(1.9, .95, 1.1), M.iron, 0, -9.2, 0); knob(spindle, .45, .45, 0, -9.2, -.95, H, 0, M.dull); add(spindle, B(.5, .95, .5), M.steel, 1.1, -9.2, 0);
  add(spindle, C(1.95, .34, 56), M.brass, 0, -5.45, 0);
  // Lower arc is fixed to the spindle and guides the tilt about x; the upper arc guides the tilt about z
  add(spindle, arc(5.2, .95, .75, .8), M.brass, 0, 0, 0, 0, H, 0);
  const lower = new T.Group(); spindle.add(lower);
  add(lower, B(1.1, .62, 1.3), M.dull, 0, -4.05, 0); knob(lower, .26, .35, .8, -4.15, 0, 0, H, M.dull);
  add(lower, arc(3.85, .7, .75, 1.08), M.brass);
  const upper = new T.Group(); lower.add(upper);
  add(upper, B(1.1, .5, 1), M.dull, 0, -2.95, 0); knob(upper, .22, .35, 0, -3, -.7, H, 0, M.dull);
  add(upper, B(.5, .9, .5), M.steel, 0, -2.3, 0); add(upper, C(.1, .7, 12), M.steel, 0, -1.6, 0); add(upper, C(.04, 1.3, 8), M.glass, 0, -.65, 0);
  const holder = new T.Group(); holder.matrixAutoUpdate = false; upper.add(holder);
  let crystal = null;

  // Motor: shaft across the bench, C-shaped grey casting, worm housing below the front box
  const motor = new T.Group(); scene.add(motor);
  add(motor, B(9.6, .28, 12), M.dull, 15.4, -23.45, -12.4); for (const x of [11, 19.8]) for (const z of [-18, -6.9]) screw(motor, x, -23.25, z, 0, 0, .22, M.brass);
  { const s = slab(5.6, 5.6, 2.2, 1.2); add(motor, s, M.steel, 16.6, -20, -7.6, -H); for (const i of [-.6, .1, .8]) { const l = add(motor, slab(5.64, 5.64, .04, 1.2), M.iron, 16.6, -20, -8.6 + i, -H); l.castShadow = false; } }
  add(motor, new T.TorusGeometry(1.75, .55, 16, 40), M.black, 16.6, -20, -10.1); add(motor, C(1, .5, 32), M.coil, 16.6, -20, -10, H);
  const armature = new T.Group(); armature.position.set(16.6, -20, -12); motor.add(armature); add(armature, C(.22, 5.4, 16), M.dull, 0, 0, 0, H); add(armature, B(.9, .2, .1), M.steel, 0, 0, 1.5);
  add(motor, B(3.6, 4.2, 4.4), M.amber, 11.9, -20.2, -8.6); add(motor, B(3.7, 4.3, .5), M.steel, 11.9, -20.2, -8.6); add(motor, B(1, 3.6, 3.8), M.black, 13.9, -20.2, -8.8);
  add(motor, B(2.2, 1.3, 4.6), M.grey, 12.6, -16.4, -8.6); add(motor, B(5.6, .9, 1.4), M.grey, 15.4, -16.6, -8.4);
  { const g = new T.ExtrudeGeometry((() => { const s = new T.Shape(); s.moveTo(0, 0); s.lineTo(0, -1.1); s.quadraticCurveTo(-2.4, -1.5, -2.9, -3); s.lineTo(-5.2, -3); s.lineTo(-5.2, -1.9); s.quadraticCurveTo(-2.4, -1.6, -2, .1); s.closePath(); return s; })(), { depth: 1.7, bevelEnabled: true, bevelSize: .12, bevelThickness: .12, bevelSegments: 3 });
    add(motor, g, M.grey, 13.3, -15.9, -10.6, 0, -H, 0).scale.x = 1; }
  add(motor, B(5.8, 1.9, 3.2), M.grey, 14.6, -18.75, -15.6); add(motor, C(1.75, 4.6, 48), M.grey, 14.4, -21.1, -15.6, 0, 0, H); add(motor, C(1.35, .1, 40), M.black, 16.72, -21.1, -15.6, 0, 0, H);
  add(motor, B(1, .9, 1.7), M.steel, 17.9, -19.8, -16); add(motor, C(.45, .8, 24), M.steel, 18.3, -19.8, -16, 0, 0, H); screw(motor, 14.9, -18.6, -17.3, H, 0, .42, M.brass);
  add(motor, B(4.6, .5, 2), M.term, 16.4, -15.8, -10.2, .5); for (let i = 0; i < 4; i++) screw(motor, 14.8 + i * 1.05, -15.5, -10.2, .5, 0, .2, M.steel);
  add(motor, B(1.1, 4.7, .9), M.brass, 10.7, -21, -14.8); add(motor, B(1.9, .4, 2), M.dull, 10.7, -23.1, -14.8); add(motor, B(.9, 1, 1), M.iron, 10.7, -18.4, -14.8);
  const wire = (mat, ...pts) => add(motor, new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), 40, .075, 8), mat);
  wire(M.red, [15.9, -15.4, -10.2], [14, -15.1, -11], [11.6, -15.8, -12.4], [10.3, -18, -13.6], [9.9, -20.6, -14.2], [9.6, -22.6, -14.6]);
  wire(M.red, [14.8, -15.4, -10.2], [13, -15.6, -11.8], [11.2, -18.4, -12.6], [10, -19.4, -12.4]);
  wire(M.cream, [17, -15.4, -10.2], [15.2, -15.6, -12], [13.8, -17, -13.4], [11, -19, -13.8], [9.7, -21.6, -15], [9.5, -23, -15.2]);
  wire(M.black, [18, -15.4, -10.2], [18.6, -17, -11], [18, -18.6, -11], [17.6, -19.6, -10.5]);

  // Gearbox: shafts run along the bench, ending at the cam block
  const gb = new T.Group(); scene.add(gb);
  add(gb, B(11.6, .22, 5.8), M.dull, 2.4, -23.45, -11.2);
  for (const x of [8, 2.8]) add(gb, B(.28, 5.1, 5), M.brassPlate, x, -20.8, -11.2);
  for (const y of [-18.7, -22.8]) for (const z of [-13.3, -9.1]) add(gb, C(.24, 5.2, 16), M.brass, 5.4, y, z, 0, 0, H);
  const shaft = new T.Group(); shaft.position.set(0, -20.6, -14.6); gb.add(shaft);
  add(shaft, C(.22, 6.6, 16), M.steel, 8.4, 0, 0, 0, 0, H); add(shaft, C(.46, 1.6, 24), M.steel, 8.5, 0, 0, 0, 0, H); add(shaft, C(.5, .7, 24), M.brass, 7.3, 0, 0, 0, 0, H); add(shaft, C(.4, .5, 24), M.dull, 5.3, 0, 0, 0, 0, H);
  const g1 = new T.Group(), g2 = new T.Group(); gb.add(g1, g2); g1.position.set(6.5, -20.6, -14.6); g2.position.set(5.6, -19.9, -11.6);
  { const a = gear(1.75, .35, 44, M.dull), a2 = gear(1.15, .35, 30, M.brass), b = gear(1.2, .4, 30, M.dull); a.rotation.z = a2.rotation.z = b.rotation.z = H; a2.position.x = -.55; g1.add(a, a2); g2.add(b); add(g2, C(.2, 5, 12), M.steel, -.2, 0, 0, 0, 0, H); }

  // Cam block: an upright shaft turning an off-centre disc
  add(fixed, B(4.2, 5, 4.4), M.iron, -1.5, -20.9, -10.6); add(fixed, B(5, .5, 1.6), M.iron, -1.5, -23.1, -13.2); screw(fixed, -1.5, -22.8, -13.3, 0, 0, .35);
  const cam = new T.Group(); cam.position.set(-.8, 0, -9.9); scene.add(cam);
  add(cam, C(.4, 1.2, 20), M.steel, 0, -18, 0); add(cam, C(2.7, .26, 72), M.zinc, -.75, -17.55, -.75); add(cam, C(.72, .6, 32), M.zinc, 0, -17.2, 0); add(cam, C(.24, 1.2, 12), M.dull, 0, -16.5, 0); add(cam, C(.36, .35, 6), M.dull, 0, -16.75, 0);

  // Switch box and maker's-plate strip
  const sw = new T.Group(); sw.position.set(-6.7, -20.5, -11.8); scene.add(sw);
  add(sw, B(4.5, 5.2, 7.9), M.walnut); add(sw, B(5.3, .55, 8.7), M.walnut, 0, -2.75, 0); add(sw, B(4.6, .25, 8), M.gun, 0, 2.7, 0); add(sw, B(3.9, 4.6, .12), M.gun, 0, .1, -4);
  add(sw, new T.TorusGeometry(1.5, .28, 16, 48), M.black, 0, 2.95, 1.2, H); add(sw, C(1.4, .12, 40), M.black, 0, 2.88, 1.2);
  add(sw, C(.75, .18, 6), M.steel, 0, 0, -4.12, H); add(sw, C(.45, .5, 24), M.steel, 0, 0, -4.3, H);
  const lever = new T.Group(); lever.position.set(0, 0, -4.5); sw.add(lever); add(lever, C(.11, 1, 12), M.steel, 0, 0, -.45, -H); add(lever, new T.SphereGeometry(.19, 16, 12), M.steel, 0, 0, -.95);
  add(fixed, B(6, .16, 1.5), M.dull, -.9, -23.45, -16.8); for (const x of [-3.4, 1.6]) screw(fixed, x, -23.35, -16.8, 0, 0, .16, M.steel);

  // Beam and diffracted rays
  const beamMat = new T.MeshBasicMaterial({ color: 0x8fe6ff, transparent: true, opacity: .55, blending: T.AdditiveBlending, depthWrite: false });
  const beam = new T.Mesh(C(.06, 1, 10), beamMat); beam.rotation.z = H; scene.add(beam);
  const rayGeo = C(.045, 1, 6); rayGeo.translate(0, .5, 0);
  const rays = [];
  for (let i = 0; i < 60; i++) { const m = new T.Mesh(rayGeo, beamMat.clone()); m.visible = false; scene.add(m); rays.push(m); }
  const up = new T.Vector3(0, 1, 0), tmp = new T.Vector3();

  // Viewing
  const controls = new T.OrbitControls(camera, canvas);
  controls.enableZoom = false; controls.enablePan = false; controls.maxPolarAngle = 1.62; canvas.style.touchAction = 'pan-y';
  const views = { whole: [[-52, 24, -67], [2.5, -13, -3]], back: [[50, 19, -67], [3, -13, -4]], crystal: [[-15, 7, -24], [1, -3, 0]], drive: [[-14, 2, -48], [6, -20, -11]] };
  let dirty = true; controls.addEventListener('change', () => dirty = true);
  function zoom(f) { camera.position.sub(controls.target).multiplyScalar(f).clampLength(9, 130).add(controls.target); controls.update(); dirty = true; }
  function view(n) { const [p, t] = views[n]; camera.position.set(...p); controls.target.set(...t); zoom(camera.aspect < 1.15 ? 1.15 / camera.aspect : 1); }
  function resize() { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); dirty = true; }
  new ResizeObserver(resize).observe(canvas); resize(); view('whole');

  let tex = null;
  return {
    view, zoom,
    setCamera(film) {
      const c = film.type === 'cyl', end = c ? R : film.d / 10 - .4;
      cyl.visible = c; plate.visible = !c; plate.position.x = film.d / 10;
      beam.scale.y = end + 21; beam.position.x = (end - 21) / 2; dirty = true;
    },
    setFilm(source) {               // call after setCamera whenever the film changes size
      if (tex) tex.dispose();
      tex = new T.CanvasTexture(source); tex.encoding = T.sRGBEncoding; tex.generateMipmaps = false; tex.minFilter = T.LinearFilter;
      if (cyl.visible) { tex.wrapS = T.RepeatWrapping; tex.repeat.x = -1; tex.offset.x = .75; }
      const m = cyl.visible ? cylMat : flatMat; m.map = tex; m.needsUpdate = true; dirty = true;
    },
    filmChanged() { if (tex) tex.needsUpdate = true; dirty = true; },
    setCrystal(shape, m, color, scale = 1) {
      if (crystal) { holder.remove(crystal); crystal.geometry.dispose(); }
      const g = shape === 'octa' ? new T.OctahedronGeometry(.42) : shape === 'plate' ? C(.42, .12, 6).rotateX(H) : shape === 'needle' ? B(.22, .22, .85) : B(.5, .5, .5);
      const dark = shape === 'plate';
      crystal = new T.Mesh(g, new T.MeshPhysicalMaterial({ color, roughness: dark ? .35 : .08, metalness: dark ? .5 : 0, transparent: !dark, opacity: dark ? 1 : .82, clearcoat: 1, flatShading: true }));
      crystal.scale.setScalar(scale);
      holder.matrix.set(m[0][0], m[0][1], m[0][2], 0, m[1][0], m[1][1], m[1][2], 0, m[2][0], m[2][1], m[2][2], 0, 0, 0, 0, 1);
      holder.add(crystal); dirty = true;
    },
    setPose(phi, a1, a2, drive) {        // drive = cam angle; it only turns when the motor does
      spindle.rotation.y = phi * D; lower.rotation.x = a1 * D; upper.rotation.z = a2 * D;
      cam.rotation.y = drive * D; g2.rotation.x = drive * D * 6; g1.rotation.x = shaft.rotation.x = -drive * D * 9; armature.rotation.z = drive * D * 40; dirty = true;
    },
    setRunning(on) { lever.rotation.x = on ? .5 : -.5; beamMat.opacity = on ? .8 : .45; dirty = true; },
    setRays(list) {
      rays.forEach((m, i) => {
        const r = list[i]; m.visible = !!r; if (!r) return;
        m.quaternion.setFromUnitVectors(up, tmp.set(...r.s)); m.scale.set(1, r.len / 10, 1); m.material.opacity = r.a;
      }); dirty = true;
    },
    render() { if (dirty) { dirty = false; renderer.render(scene, camera); } }
  };
}

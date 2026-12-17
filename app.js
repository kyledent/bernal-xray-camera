(function () {
  const P = Physics, $ = id => document.getElementById(id);
  // Everything the user can change. slip1/slip2 are the hidden mounting error the arcs must cancel.
  const S = { crystal: 'urea', axis: 0, target: 'Cu', beam: 'full', cam: 'flat', dist: 40, size: .3, mode: 'rot', osc0: 0, range: 15, arc1: 0, arc2: 0, slip1: 0, slip2: 0, phi: 20, dose: 1.5, chart: false };
  const LOOK = { nacl: ['cube', 0xe8f2f4], kcl: ['cube', 0xf0dcd0], diamond: ['octa', 0xf4fbff], graphite: ['plate', 0x33383b], fluorite: ['octa', 0x9a7fd0], urea: ['needle', 0xf3f5ee] };
  const film = $('film'), ov = $('overlay'), g = film.getContext('2d'), o = ov.getContext('2d');
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  let three = null;
  try { three = buildInstrument($('view')); } catch (e) { console.error(e); }
  let refl = [], reflKey = '', ev = [], white = null, laue = [], imax = 1, run = null, probe = null, ppm = 9, shownCam = '', drive = 0;   // drive = cam angle, degrees

  const cam = () => ({ type: S.cam, d: S.cam === 'cyl' ? 57.296 : S.dist });
  const half = () => S.cam === 'cyl' ? [180, 60] : [50, 50];          // film half-size, mm
  const mod = x => ((x % 360) + 360) % 360;
  const xy = (u, v) => { const [a, b] = half(); return [(u + a) * ppm, (b - v) * ppm]; };
  const onFilm = e => { const [a, b] = half(); return !!e.p && Math.abs(e.p[0]) <= a && Math.abs(e.p[1]) <= b; };
  const lambda = () => P.TARGETS[S.target], beta = () => P.LINES[S.target].beta, cr = () => P.CRYSTALS[S.crystal];
  const dose = () => Math.pow(10, S.dose);
  const REF = .3, spread = () => (.35 + .5 * S.size) / .5;        // spots widen with the crystal; both equal 1 at 0.3 mm
  const num = (x, n) => x.toFixed(n).replace('-', '−');
  const inSwing = phi => S.mode === 'rot' || mod(phi - S.osc0) <= S.range;

  for (const [k, c] of Object.entries(P.CRYSTALS)) $('crystal').add(new Option(`${c.name}, ${c.formula}`, k));
  const METALS = { Cu: 'Copper', Mo: 'Molybdenum', Fe: 'Iron', Cr: 'Chromium' };
  for (const [k, l] of Object.entries(P.TARGETS)) $('target').add(new Option(`${METALS[k]}, ${l.toFixed(3)} Å`, k));

  // ---- the plate
  // latent holds the dose each point has received. Nothing shows until it is turned into blackening.
  // kind: preview (calculated), exposing, latent (exposed, undeveloped), developing, developed
  const plate = { kind: 'preview', part: 1, t: 0 };
  let latent = null, fogMap = null, grain = null, pixels = null;
  const visible = () => plate.kind === 'preview' || plate.kind === 'developed';

  function freshPlate() {
    const [a, b] = half(); ppm = S.cam === 'cyl' ? 5 : 9;
    const w = 2 * a * ppm, h = 2 * b * ppm, n = w * h;
    if (!latent || film.width !== w || film.height !== h) {
      film.width = ov.width = w; film.height = ov.height = h;
      latent = new Float32Array(n); fogMap = new Float32Array(n); grain = new Float32Array(n); pixels = g.createImageData(w, h);
      const stop = 2.3, hole = S.cam === 'cyl' ? 4 : 0;
      for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
        const u = (x + .5) / ppm - a, v = b - (y + .5) / ppm, r2 = u * u + v * v;
        // air scatter round the beam; -1 marks the beam-stop shadow and the punched entry hole
        fogMap[i] = r2 < stop * stop || Math.hypot(a - Math.abs(u), v) < hole ? -1 : .06 + .5 * Math.exp(-r2 / 40) + .3 * Math.exp(-r2 / 420);
        grain[i] = (Math.random() + Math.random() - 1);
      }
    } else latent.fill(0);
    if (three) { three.setCamera(cam()); if (shownCam !== S.cam) { shownCam = S.cam; three.setFilm(film); } }
  }
  const ex = new Float32Array(64);
  function stamp(u, v, I) {                // add one small Gaussian deposit of relative dose I
    const [a, b] = half(), cx = (u + a) * ppm - .5, cy = (b - v) * ppm - .5, wide = spread(), r = (S.cam === 'cyl' ? .75 : .5) * wide * ppm, R = r * 2.2, k = 1.4 / (r * r), w = film.width, h = film.height;
    const x0 = Math.max(0, Math.ceil(cx - R)), x1 = Math.min(w - 1, Math.floor(cx + R)), y0 = Math.max(0, Math.ceil(cy - R)), y1 = Math.min(h - 1, Math.floor(cy + R));
    for (let x = x0; x <= x1; x++) ex[x - x0] = Math.exp(-k * (x - cx) * (x - cx));
    for (let y = y0; y <= y1; y++) { const f = I / (wide * wide) * Math.exp(-k * (y - cy) * (y - cy)), row = y * w; for (let x = x0; x <= x1; x++) latent[row + x] += f * ex[x - x0]; }
  }
  const LUT = new Uint8ClampedArray(1025 * 3);
  function show() {                        // turn dose into what the eye sees at this stage
    const d = pixels.data, hidden = plate.kind === 'exposing' || plate.kind === 'latent', red = plate.kind === 'developing';
    const light = hidden ? [222, 214, 178] : red ? [168, 46, 30] : [217, 220, 214], dark = red ? [14, 3, 3] : [29, 31, 34];
    for (let i = 0; i <= 1024; i++) { const f = Math.exp(-i / 128); for (let c = 0; c < 3; c++) LUT[3 * i + c] = dark[c] + (light[c] - dark[c]) * f; }
    const come = hidden ? 0 : red ? Math.pow(plate.t, 1.6) : 1, K = dose() / imax * come, fog = (.35 + .65 * S.dose / 3) * plate.part * come;
    for (let i = 0, j = 0; i < latent.length; i++, j += 4) {
      const D = fogMap[i] < 0 ? 0 : K * latent[i] + fog * fogMap[i];
      const q = 3 * Math.max(0, Math.min(1024, Math.round((D + grain[i] * (.025 + .05 * D) + .02) * 128)));
      d[j] = LUT[q]; d[j + 1] = LUT[q + 1]; d[j + 2] = LUT[q + 2]; d[j + 3] = 255;
    }
    g.putImageData(pixels, 0, 0); if (three) three.filmChanged();
  }
  function deposit(test, f) {              // everything that crosses while test(phi) holds
    let any = false;
    for (const e of ev) if (onFilm(e) && test(e.phi)) { stamp(e.p[0], e.p[1], e.I * f); e.got += f; any = true; }
    if (white) for (let i = 0; i < white.I.length; i++) if (test(white.phi[i])) { stamp(white.u[i], white.v[i], white.I[i] * f); any = true; }
    return any;
  }
  const SEEN = .06;                        // faintest blackening an eye would pick out
  const strength = e => dose() * e.I * e.got / imax / (spread() * spread());

  // Strength of the spot at a point, adding every reflection that lands there, as a percentage of the plate's strongest
  const spotKey = p => Math.round(p[0] * 5 + .03) + ',' + Math.round(p[1] * 5 + .03);
  function strengths() {
    if (!plate.spots) {
      const m = new Map(); let top = 0;
      for (const e of ev) if (onFilm(e) && e.got) { const k = spotKey(e.p), t = (m.get(k) || 0) + e.I * e.got; m.set(k, t); top = Math.max(top, t); }
      plate.spots = { m, top };
    }
    return plate.spots;
  }

  function compute() {
    const la = lambda(), lb = beta(), key = S.crystal + S.target, filtered = S.beam === 'filter';
    if (key !== reflKey) { refl = P.reflections(cr(), lb); reflKey = key; }      // listed at Kβ, the larger sphere
    const U = P.orientation(cr(), cr().axes[S.axis], S.arc1, S.arc2, S.slip1, S.slip2), pass = l => filtered ? P.foil(S.target, l) : 1;
    // a crystal of this size, bathed in the beam: its bulk scatters more, but less gets out
    const mu = l => P.linearAbs(cr(), l), bulk = Math.pow(S.size / REF, 3), seen = l => P.emulsion(l) / P.emulsion(la);
    const through = (l, size) => { const x = mu(l) * size / 2; return c => P.absorption(x, c); };
    const place = list => { for (const e of list) { e.p = P.toFilm(cam(), e.chi, e.mu); e.got = 0; } return list; };
    ev = place(P.events(refl, U, la / lb));
    // Exposure x1 blackens the strongest spot of a 0.3 mm crystal in an unfiltered beam
    const std = through(la, REF), out = through(la, S.size), outB = through(lb, S.size);
    imax = 0; for (const e of ev) if (onFilm(e)) imax = Math.max(imax, e.I * std(e.s[0]));
    for (const e of ev) e.I *= pass(la) * bulk * out(e.s[0]);
    white = null; laue = [];
    if (S.beam !== 'pure') {
      const ghosts = place(P.events(refl, U, 1, P.BETA * Math.pow(lb / la, 3) * pass(lb) * seen(lb) * bulk, 'b'));
      for (const e of ghosts) e.I *= outB(e.s[0]);
      ev = ev.concat(ghosts);
      const strong = refl.slice().sort((p, q) => q.F2 - p.F2).slice(0, 700), spectrum = (l, c) => P.white(l) * pass(l) * seen(l) * bulk * P.absorption(mu(l) * S.size / 2, c);
      white = P.streaks(strong, lb, U, cam(), la, spectrum, half(), S.cam === 'cyl' ? .6 : .4, .0007 * imax / dose());
      laue = strong.slice(0, 40).map(q => ({ v: P.mul(U, q.r).map(x => x / lb) }));
    }
    ev = ev.filter(e => e.I > imax * 1e-5);
  }
  function preview() {                     // the finished photograph for the current settings
    Object.assign(plate, { kind: 'preview', part: 1, t: 1, spots: null }); freshPlate(); deposit(inSwing, 1); show(); plateUI();
    const n = ev.filter(e => onFilm(e) && strength(e) > SEEN).length;
    $('status').textContent = `Calculated preview: ${S.mode === 'rot' ? 'one full turn' : `${S.range}° swing from ${S.osc0}°`}, ${n} reflections. Expose a plate to make your own.`;
  }
  function plateUI() {
    const d = $('dev'); d.hidden = plate.kind === 'preview' || plate.kind === 'exposing'; d.disabled = plate.kind === 'developing';
    d.textContent = plate.kind === 'developing' ? 'Developing…' : plate.kind === 'developed' ? 'Back to preview' : 'Develop the plate';
    d.classList.toggle('main', plate.kind !== 'developed');
  }

  // ---- Bernal chart and measuring
  function trace(pts, style, width) {
    const [a, b] = half(); o.strokeStyle = style; o.lineWidth = width; o.beginPath(); let on = false;
    for (const p of pts) {
      if (!p || Math.abs(p[0]) > a * 1.3 || Math.abs(p[1]) > b * 1.3) { on = false; continue; }
      const q = xy(...p); on ? o.lineTo(...q) : o.moveTo(...q); on = true;
    } o.stroke();
  }
  const zetaLine = z => { const mu = Math.asin(z), pts = []; for (let t = -180; t <= 180; t += 1) pts.push(P.toFilm(cam(), t * Math.PI / 180, mu)); return pts; };
  function label(s, p, color) {
    const [a, b] = half(); if (!p || Math.abs(p[0]) > a - 3 || Math.abs(p[1]) > b - 2) return;
    const [x, y] = xy(...p); o.lineWidth = 5; o.strokeStyle = 'rgba(235,237,232,.92)'; o.strokeText(s, x, y); o.fillStyle = color; o.fillText(s, x, y);
  }
  function overlay() {
    o.clearRect(0, 0, ov.width, ov.height); const c = cam(), cy = S.cam === 'cyl';
    if (S.chart) {
      o.font = `600 ${cy ? 28 : 24}px "Cabin Condensed",sans-serif`; o.textAlign = 'center'; o.textBaseline = 'middle';
      for (let i = -9; i <= 9; i++) trace(zetaLine(i / 10), 'rgba(20,85,125,.7)', 1.6);
      for (let i = 1; i <= 19; i++) for (const s of [-1, 1]) {
        const pts = []; for (let z = -.95; z <= .951; z += .01) { const x = P.chiFrom(i / 10, z); pts.push(x === null ? null : P.toFilm(c, s * x, Math.asin(z))); }
        trace(pts, 'rgba(150,45,25,.6)', 1.6);
      }
      for (let i = -8; i <= 8; i += 2) if (i) label(num(i / 10, 1), P.toFilm(c, 0, Math.asin(i / 10)), '#14557d');
      for (let i = cy ? 4 : 2; i <= 18; i += cy ? 4 : 2) for (const s of [-1, 1]) { const x = P.chiFrom(i / 10, 0); if (x !== null) label((i / 10).toFixed(1), P.toFilm(c, s * x, 0), '#962d19'); }
    }
    if (probe) {
      o.setLineDash([8, 7]); trace(zetaLine(probe.zeta), '#17566b', 1.8); o.setLineDash([]);
      const [x, y] = xy(probe.u, probe.v); o.strokeStyle = '#17566b'; o.lineWidth = 3; o.beginPath(); o.arc(x, y, (cy ? 2.8 : 1.7) * ppm, 0, 7); o.stroke();
    }
  }
  function clearReading(text) { probe = null; for (const i of ['rXi', 'rZeta', 'rTt', 'rD', 'rHkl', 'rI']) $(i).textContent = '–'; $('layer').textContent = text; overlay(); }
  function measure(u, v) {             // film position in mm from the direct beam; snaps to a nearby spot
    if (!visible()) return;
    let best = null, bd = S.cam === 'cyl' ? 5 : 2.2;
    for (const e of ev) { if (!onFilm(e) || strength(e) < SEEN) continue; const d = Math.hypot(e.p[0] - u, e.p[1] - v); if (d < bd) { bd = d; best = e; } }
    if (best) [u, v] = best.p;
    const [xi, zeta] = P.xiZeta(...P.fromFilm(cam(), u, v)), r = Math.hypot(xi, zeta), z = Math.abs(zeta), ghost = best && best.line === 'b';
    probe = { u, v, zeta };
    $('rXi').textContent = num(xi, 3); $('rZeta').textContent = num(zeta, 3);
    $('rTt').textContent = num(2 * Math.asin(Math.min(1, r / 2)) * 180 / Math.PI, 1) + '°';
    $('rD').textContent = r > .02 ? num((ghost ? beta() : lambda()) / r, 3) + ' Å' : '–';
    let names = [];
    if (best) {
      const same = ev.filter(e => e.line === best.line && onFilm(e) && strength(e) >= SEEN && Math.hypot(e.p[0] - u, e.p[1] - v) < .15).sort((p, q) => (q.h + q.k + q.l - p.h - p.k - p.l) || q.h - p.h || q.k - p.k);
      names = [...new Set(same.map(e => `${e.h} ${e.k} ${e.l}`.replace(/-/g, '−')))];
    }
    $('rHkl').textContent = names.length ? names[0] + (names.length > 1 ? ` (+${names.length - 1})` : '') + (ghost ? ' Kβ' : '') : '–';
    const part = best ? 100 * strengths().m.get(spotKey(best.p)) / strengths().top : 0;
    $('rI').textContent = best ? (part < 10 ? part.toFixed(1) : part.toFixed(0)) + '%' : '–';
    $('layer').textContent = ghost
      ? `A Kβ ghost, made by the ${beta().toFixed(3)} Å line. Spacing d allows for that. Read as Kα, the chart would give ${(lambda() / r).toFixed(3)} Å, which is wrong.`
      : z > .03 ? `Repeat along the spindle, if this is row 1, 2 or 3: ${[1, 2, 3].map(n => (n * lambda() / z).toFixed(2)).join(', ')} Å.`
        : 'This is the zero row, level with the beam. Pick a higher row to find the repeat along the spindle.';
    overlay();
  }
  function point(e) {
    const r = ov.getBoundingClientRect(), [a, b] = half();
    measure((e.clientX - r.left) / r.width * 2 * a - a, b - (e.clientY - r.top) / r.height * 2 * b);
  }
  ov.addEventListener('pointermove', point); ov.addEventListener('pointerdown', point);

  // ---- motion
  function rays(win) {                 // draw whatever is diffracting within win degrees of the spindle angle
    const list = [], phi = mod(S.phi), [a, b] = half();
    const reach = (s, hit) => !hit ? 70 : S.cam === 'cyl' ? 57.3 / Math.max(.05, Math.hypot(s[0], s[2])) : S.dist / s[0];
    for (const e of ev) {
      let d = Math.abs(e.phi - phi); d = Math.min(d, 360 - d);
      const k = dose() * e.I / imax; if (d > win || k < .02) continue;
      const hit = onFilm(e); list.push({ s: e.s, len: reach(e.s, hit), k, a: Math.min(.95, .25 + k * .5) * (1 - d / win * .7) * (hit ? 1 : .45) });
    }
    list.sort((p, q) => q.k - p.k); list.length = Math.min(list.length, 40);
    const turn = P.Ry(phi);              // white radiation: planes always find a wavelength, so faint rays sweep round
    for (const q of laue) {
      const v = P.mul(turn, q.v), v2 = v[0] * v[0] + v[1] * v[1] + v[2] * v[2], l = -2 * v[0] / v2; if (l < P.LMIN || l > 2.2) continue;
      const s = [1 + l * v[0], l * v[1], l * v[2]], p = P.toFilm(cam(), Math.atan2(s[2], s[0]), Math.asin(Math.max(-1, Math.min(1, s[1])))), hit = p && Math.abs(p[0]) <= a && Math.abs(p[1]) <= b;
      if (hit && list.length < 60) list.push({ s, len: reach(s, true), k: 0, a: .1 });
    }
    if (three) three.setRays(list);
  }
  function pose() { if (three) three.setPose(S.phi, S.arc1, S.arc2, drive); $('phi').value = mod(S.phi); $('phiOut').textContent = mod(S.phi).toFixed(1) + '°'; }
  function startRun() {
    if (run) { endRun(false); return; }
    refresh(); S.phi = S.mode === 'rot' ? mod(S.phi) : S.osc0;
    run = { done: 0, base: S.phi, total: S.mode === 'rot' ? 360 : 2 * S.range, speed: S.mode === 'rot' ? 24 : S.range / 3, last: performance.now() };
    for (const e of ev) e.got = 0;
    Object.assign(plate, { kind: 'exposing', part: 0, t: 0 }); freshPlate(); show(); plateUI(); clearReading('The plate records a hidden, latent image. You will see it once it is developed.');
    if (three) three.setRunning(true);
    $('run').textContent = 'Stop';
  }
  function idle() { run = null; if (three) three.setRunning(false); $('run').textContent = 'Expose a fresh plate'; }
  function endRun(complete) {
    const pct = Math.round(100 * run.done / run.total); idle(); plate.kind = 'latent'; plateUI(); S.phi = mod(S.phi);
    $('status').textContent = complete ? 'Exposure finished. The plate looks blank until you develop it.' : `Stopped at ${pct}%. Develop the plate to see what it caught.`;
  }
  function advance(dt) {
    const from = run.done, to = Math.min(run.total, from + run.speed * dt), osc = S.mode === 'osc';
    const at = d => run.base + (!osc || d <= S.range ? d : 2 * S.range - d);
    // an oscillation may turn round part-way through a step
    const parts = osc && from < S.range && to > S.range ? [[from, S.range], [S.range, to]] : [[from, to]];
    for (const [p, q] of parts) { const lo = Math.min(at(p), at(q)), w = Math.abs(at(q) - at(p)); if (w > 0) deposit(phi => mod(phi - lo) < w, osc ? .5 : 1); }
    drive += (to - from) * (osc ? 180 / S.range : 1);        // one cam turn per full swing
    run.done = to; S.phi = at(to); plate.part = to / run.total;
    $('status').textContent = `Exposing: ${Math.round(100 * plate.part)}%`;
    const ended = to >= run.total - 1e-6; if (ended) endRun(true);
    pose(); rays(ended ? .5 : 1.6);
  }
  function developed() {
    plate.kind = 'developed'; plate.t = 1; plate.spots = null; show(); plateUI(); overlay();
    const n = ev.filter(e => onFilm(e) && strength(e) > SEEN).length;
    $('status').textContent = `Developed and fixed. Your plate recorded ${n} reflections.`; $('layer').textContent = 'Point at a spot to read its Bernal coordinates.';
  }
  function tick(now) {
    if (run) { const dt = Math.max(0, Math.min(.1, (now - run.last) / 1000)); run.last = now; advance(dt); }
    if (plate.kind === 'developing') {
      plate.t = Math.min(1, plate.t + Math.max(0, Math.min(.1, (now - plate.last) / 1000)) / 5); plate.last = now;
      if (plate.t >= 1) developed(); else show();
    }
    if (three) three.render();
    requestAnimationFrame(tick);
  }

  // ---- controls
  const bracket = a => `[${a.join(' ')}]`;
  function sync() {
    $('axis').replaceChildren(...cr().axes.map((a, i) => new Option(bracket(a), i)));
    for (const k of ['crystal', 'axis', 'target', 'beam', 'cam', 'mode', 'dist', 'size', 'osc0', 'range', 'arc1', 'arc2', 'dose']) $(k).value = S[k];
    $('beam').options[1].text = `${P.LINES[S.target].foil} foil, suppresses Kβ`;
    $('arc1Out').textContent = num(S.arc1, 1) + '°'; $('arc2Out').textContent = num(S.arc2, 1) + '°';
    $('osc0Out').textContent = S.osc0 + '°'; $('rangeOut').textContent = S.range + '°'; $('distOut').textContent = S.dist + ' mm';
    $('sizeOut').textContent = S.size.toFixed(2) + ' mm';
    const t = 100 * Math.exp(-P.linearAbs(cr(), lambda()) * S.size);
    $('through').textContent = `${t < .1 ? 'Less than 0.1' : t < 10 ? t.toFixed(1) : t.toFixed(0)}% of Kα passes straight through the middle.`;
    $('doseOut').textContent = '×' + Number(dose().toPrecision(2));
    document.querySelectorAll('.osc').forEach(e => e.hidden = S.mode !== 'osc'); $('distRow').hidden = S.cam === 'cyl';
    $('sheet').classList.toggle('flat', S.cam === 'flat'); $('chartBtn').setAttribute('aria-pressed', S.chart);
    $('filmTitle').textContent = `${cr().name} about ${bracket(cr().axes[S.axis])}`;
  }
  let queued = false;
  function update() {
    if (run) idle();
    sync(); if (queued) return; queued = true;
    requestAnimationFrame(refresh);
  }
  function refresh() {                 // also called before a run, so a late redraw can't cover the fresh plate
    if (!queued) return;
    queued = false; compute(); preview(); clearReading('Point at a spot to read its Bernal coordinates.');
    if (three) three.setCrystal(LOOK[S.crystal][0], P.orientation(cr(), cr().axes[S.axis], 0, 0, S.slip1, S.slip2), LOOK[S.crystal][1], Math.sqrt(S.size / REF));
    pose(); rays(.5);
  }
  const straight = () => Object.assign(S, { arc1: 0, arc2: 0, slip1: 0, slip2: 0 });
  const say = (t, good) => { $('verdict').textContent = t; $('verdict').classList.toggle('good', !!good); };
  function crooked() {
    const r = () => +((Math.random() < .5 ? -1 : 1) * (3 + Math.random() * 6)).toFixed(1);
    Object.assign(S, { slip1: r(), slip2: r(), arc1: 0, arc2: 0 }); say('Crooked. Use the arcs to bring the rows back.');
  }
  for (const k of ['crystal', 'target', 'beam', 'cam', 'mode', 'axis']) $(k).addEventListener('change', e => {
    S[k] = k === 'axis' ? +e.target.value : e.target.value;
    if (k === 'crystal') S.axis = 0;
    if (k === 'crystal' || k === 'axis') { straight(); say(''); }
    update();
  });
  for (const k of ['dist', 'size', 'osc0', 'range', 'arc1', 'arc2', 'dose']) $(k).addEventListener('input', e => {
    S[k] = +e.target.value; if (k === 'osc0') S.phi = S.osc0; if (k.startsWith('arc')) say(''); update();
  });
  $('phi').addEventListener('input', e => { const v = +e.target.value; if (run) endRun(false); S.phi = v; pose(); rays(.5); });
  $('run').onclick = startRun;
  $('dev').onclick = () => {
    if (plate.kind === 'developed') { S.phi = mod(S.phi); update(); return; }
    if (plate.kind !== 'latent') return;
    if (calm) { developed(); return; }
    Object.assign(plate, { kind: 'developing', t: 0, last: performance.now() }); plateUI(); $('status').textContent = 'In the developer, under a red safelight. Strong spots come up first.';
  };
  $('chartBtn').onclick = () => { S.chart = !S.chart; sync(); overlay(); };
  $('misset').onclick = () => { crooked(); update(); };
  $('checkSet').onclick = () => {
    const e = P.tiltError(S.arc1, S.arc2, S.slip1, S.slip2), ok = e < .35;
    say(ok ? `Set. The axis is within ${Math.max(.1, e).toFixed(1)}° of the spindle.` : `The axis is ${e.toFixed(1)}° away from the spindle.`, ok);
  };
  document.querySelectorAll('[data-view]').forEach(b => b.onclick = () => three && three.view(b.dataset.view));
  document.querySelectorAll('[data-zoom]').forEach(b => b.onclick = () => three && three.zoom(+b.dataset.zoom));
  document.querySelectorAll('[data-exp]').forEach(b => b.onclick = () => {
    straight(); say(''); Object.assign(S, { axis: 0, target: 'Cu', mode: 'rot', cam: 'flat', dist: 40, size: REF, dose: 1.5 });
    const [crystal, beam] = { layers: ['nacl', 'pure'], kcl: ['kcl', 'pure'], crooked: ['urea', 'pure'], ghosts: ['nacl', 'full'], absorb: ['nacl', 'pure'] }[b.dataset.exp];
    if (b.dataset.exp === 'absorb') Object.assign(S, { cam: 'cyl', size: .8, dose: .3 });
    S.crystal = crystal; S.beam = beam; if (b.dataset.exp === 'crooked') crooked();
    update(); scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' });
  });

  function start(d) { if (d && d.S && P.CRYSTALS[d.S.crystal]) Object.assign(S, d.S); update(); requestAnimationFrame(tick); }
  const hot = window.claude && window.claude.hot;
  if (hot && hot.snapshot) hot.snapshot(() => ({ S }));
  if (hot && hot.ready) hot.ready(start); else start(hot && hot.data);
  if (document.fonts) document.fonts.ready.then(overlay);
})();

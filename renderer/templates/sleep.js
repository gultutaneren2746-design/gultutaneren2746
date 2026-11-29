// Uyku / yatak şablonları: bedroom, mattress, hypnogram, dayring
import { kit } from '../engine.js';

const { THREE, T, clamp, lerp, easeInOut, easeOutBack, easeOutCubic, rng, canvasTex, softDot, baseScene, person } = kit;

function labelTex(text, { w = 512, h = 192, bg = '#0c0f14', fg = '#7CFFB2', size = 130 } = {}) {
  return canvasTex(w, h, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    let fs = size; g.font = `900 ${fs}px ${kit.FONT}`;
    while (g.measureText(text).width > w * 0.9 && fs > 10) { fs -= 4; g.font = `900 ${fs}px ${kit.FONT}`; }
    g.shadowColor = fg; g.shadowBlur = 18; g.fillText(text, w / 2, h / 2 + 4);
  });
}

function zSprite() {
  const tex = canvasTex(128, 128, (g) => {
    g.fillStyle = '#ffffff'; g.font = `900 110px ${kit.FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Z', 64, 70);
  });
  return new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, color: '#dfe6ff' });
}

// ------------------------------------------------------------ yatak modeli
function bed({ duvet = '#d9d2f2', sheet = '#f6f3ec', frame = '#6b4a35', sleeper = true } = {}) {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: frame, roughness: 0.6 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.9, 10.2), wood); base.position.y = 0.65; g.add(base);
  for (const [x, z] of [[-3.3, -4.8], [3.3, -4.8], [-3.3, 4.8], [3.3, 4.8]]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.4), wood); l.position.set(x, 0.2, z); g.add(l); }
  const head = new THREE.Mesh(new THREE.BoxGeometry(7.6, 4.2, 0.5), new THREE.MeshStandardMaterial({ color: '#8a7fb5', roughness: 0.9 }));
  head.position.set(0, 2.6, -5.1); g.add(head);
  const mattress = new THREE.Mesh(new THREE.BoxGeometry(6.8, 1.3, 9.8), new THREE.MeshStandardMaterial({ color: sheet, roughness: 0.95 }));
  mattress.position.y = 1.75; g.add(mattress);
  const pm = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1 });
  for (const x of [-1.65, 1.65]) { const p = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), pm); p.scale.set(1.35, 0.42, 0.75); p.position.set(x, 2.7, -3.9); g.add(p); }
  const dm = new THREE.MeshStandardMaterial({ color: duvet, roughness: 1 });
  const du = new THREE.Mesh(new THREE.BoxGeometry(7.0, 0.4, 7.2), dm); du.position.set(0, 2.55, 1.2); g.add(du);
  const fold = new THREE.Mesh(new THREE.BoxGeometry(7.05, 0.45, 0.9), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1 })); fold.position.set(0, 2.6, -2.3); g.add(fold);
  let body = null, headM = null;
  if (sleeper) {
    body = new THREE.Mesh(new THREE.CapsuleGeometry(0.75, 4.2, 6, 16), dm); body.rotation.x = Math.PI / 2; body.position.set(-1.6, 2.75, 0.8); body.scale.set(1, 1, 0.55); g.add(body);
    headM = new THREE.Mesh(new THREE.SphereGeometry(0.55, 20, 14), new THREE.MeshStandardMaterial({ color: '#e8b896', roughness: 0.7 })); headM.position.set(-1.65, 3.15, -3.5); g.add(headM);
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.58, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.55), new THREE.MeshStandardMaterial({ color: '#2b1d14' }));
    hair.position.set(-1.65, 3.2, -3.7); hair.rotation.x = -1.1; g.add(hair);
  }
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return { obj: g, body, head: headM };
}

// ============================================================ 1) YATAK ODASI
// params: time ("night"|"morning"), sleeper (bool), clock ("23:00"), thermostat ("18°C"), zs (bool), label
T.bedroom = (p, dur) => {
  const night = p.time !== 'morning';
  const B = baseScene({ top: '#1a1f3a', bottom: '#1a1f3a', fov: 58 });
  const scene = B.scene;
  scene.add(new THREE.HemisphereLight(night ? '#4a5a9a' : '#fff3e0', night ? '#1a1420' : '#6b5a48', night ? 0.8 : 1.2));
  const moon = new THREE.DirectionalLight(night ? '#9fb4ff' : '#fff1d6', night ? 1.4 : 2.4); moon.position.set(-14, 9, 2); moon.castShadow = true;
  moon.shadow.mapSize.set(1024, 1024); Object.assign(moon.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12 }); scene.add(moon);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.MeshStandardMaterial({ roughness: 0.8, map: canvasTex(512, 512, (g) => {
    for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#6e4c35' : '#77533a'; g.fillRect(0, i * 32, 512, 32); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, i * 32, 512, 2); }
  }) }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const wallM = new THREE.MeshStandardMaterial({ color: night ? '#5a6488' : '#d9d4e8', roughness: 0.95 });
  const back = new THREE.Mesh(new THREE.PlaneGeometry(30, 14), wallM); back.position.set(0, 7, -6); back.receiveShadow = true; scene.add(back);
  const left = new THREE.Mesh(new THREE.PlaneGeometry(30, 14), wallM); left.rotation.y = Math.PI / 2; left.position.set(-8, 7, 0); left.receiveShadow = true; scene.add(left);
  // pencere: gece göğü + ay
  const sky = canvasTex(256, 320, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    if (night) { gr.addColorStop(0, '#070b22'); gr.addColorStop(1, '#253067'); } else { gr.addColorStop(0, '#8cc4ee'); gr.addColorStop(1, '#f2e2c6'); }
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    if (night) {
      const r = rng(3); g.fillStyle = '#fff'; for (let i = 0; i < 70; i++) { g.globalAlpha = 0.3 + r() * 0.7; g.fillRect(r() * w, r() * h * 0.8, 2, 2); }
      g.globalAlpha = 1; g.fillStyle = '#fff6d6'; g.shadowColor = '#fff6d6'; g.shadowBlur = 30; g.beginPath(); g.arc(w * 0.65, h * 0.28, 30, 0, 7); g.fill();
      g.shadowBlur = 0; g.fillStyle = '#070b22'; g.beginPath(); g.arc(w * 0.65 + 14, h * 0.28 - 8, 27, 0, 7); g.fill();
    }
  });
  const win = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 5.2), new THREE.MeshBasicMaterial({ map: sky })); win.rotation.y = Math.PI / 2; win.position.set(-7.95, 6.2, -1); scene.add(win);
  const frameM = new THREE.MeshStandardMaterial({ color: '#f3f0ea' });
  for (const [h, w, y, z] of [[0.2, 4.6, 8.8, -1], [0.2, 4.6, 3.6, -1], [5.4, 0.2, 6.2, -3.2], [5.4, 0.2, 6.2, 1.2], [5.4, 0.15, 6.2, -1]]) {
    const f = new THREE.Mesh(new THREE.BoxGeometry(0.15, h, w), frameM); f.position.set(-7.9, y, z); scene.add(f);
  }
  const curtM = new THREE.MeshStandardMaterial({ color: '#7d6aa8', roughness: 1, side: THREE.DoubleSide });
  for (const z of [-3.9, 1.9]) { const c = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 7.5, 8, 1), curtM); const a = c.geometry.attributes.position; for (let i = 0; i < a.count; i++) a.setZ(i, Math.sin(a.getX(i) * 6) * 0.15); c.geometry.computeVertexNormals(); c.rotation.y = Math.PI / 2; c.position.set(-7.75, 6, z); scene.add(c); }
  // ay ışığı huzmesi
  const beam = new THREE.Mesh(new THREE.PlaneGeometry(9, 5), new THREE.MeshBasicMaterial({ color: night ? '#9fb4ff' : '#fff1d6', transparent: true, opacity: 0.07, depthWrite: false }));
  beam.rotation.x = -Math.PI / 2; beam.position.set(-3, 0.02, -0.5); scene.add(beam);
  const bd = bed({ sleeper: p.sleeper !== false }); bd.obj.position.set(0.5, 0, -0.6); scene.add(bd.obj);
  // komodin + lamba + saat
  const ns = new THREE.Mesh(new THREE.BoxGeometry(2, 2.2, 1.8), new THREE.MeshStandardMaterial({ color: '#5a3f2c', roughness: 0.7 })); ns.position.set(5.6, 1.1, -4.6); ns.castShadow = true; scene.add(ns);
  const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.35, 1.3, 16), new THREE.MeshStandardMaterial({ color: '#c9b48a', metalness: 0.5, roughness: 0.4 })); lampBase.position.set(6.0, 2.85, -4.9); scene.add(lampBase);
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.8, 0.9, 20, 1, true), new THREE.MeshStandardMaterial({ color: '#ffe3b0', emissive: '#ffb060', emissiveIntensity: night ? 1.2 : 0.2, side: THREE.DoubleSide }));
  shade.position.set(6.0, 3.8, -4.9); scene.add(shade);
  const lamp = new THREE.PointLight('#ffb76a', night ? 45 : 5, 16, 2); lamp.position.set(6.0, 3.6, -4.6); scene.add(lamp);
  let clockMat = null;
  if (p.clock) {
    clockMat = new THREE.MeshBasicMaterial({ map: labelTex(p.clock, { fg: '#ff5a5a' }) });
    const ck = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.55, 0.4), [null, null, null, null, clockMat, null].map((m) => m || new THREE.MeshStandardMaterial({ color: '#15171c' })));
    ck.position.set(5.2, 2.5, -4.1); ck.rotation.y = -0.35; scene.add(ck);
  }
  if (p.thermostat) {
    const th = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.4, 0.15), [null, null, null, null, new THREE.MeshBasicMaterial({ map: labelTex(p.thermostat, { w: 256, h: 256, fg: '#7CC8FF', size: 90 }) }), null]
      .map((m) => m || new THREE.MeshStandardMaterial({ color: '#e9eef5' })));
    th.position.set(4.6, 6.2, -5.9); scene.add(th);
  }
  const rug = new THREE.Mesh(new THREE.CircleGeometry(4.5, 40), new THREE.MeshStandardMaterial({ color: '#b9a6d9', roughness: 1 })); rug.rotation.x = -Math.PI / 2; rug.position.set(0.5, 0.03, 6); rug.receiveShadow = true; scene.add(rug);
  // Z harfleri
  const zm = zSprite(); const zs = [];
  if (p.zs !== false && bd.head) for (let i = 0; i < 4; i++) { const s = new THREE.Sprite(zm.clone()); s.userData.ph = i / 4; scene.add(s); zs.push(s); }
  const headW = bd.head ? bd.head.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3();
  const S = { ...B, labels: [] };
  S.update = (lt) => {
    const k = easeInOut(lt / dur);
    B.cam.position.set(lerp(9.5, 6.5, k), lerp(10.5, 8.8, k), lerp(19, 15.5, k));
    B.cam.lookAt(0.5, 3.2, -2.5);
    if (bd.body) bd.body.scale.y = 1 + Math.sin(lt * 1.6) * 0.05;
    lamp.intensity = night ? 45 + Math.sin(lt * 2.1) * 1.5 : 5;
    zs.forEach((s) => {
      const u = (lt * 0.35 + s.userData.ph) % 1;
      s.position.set(headW.x + 0.6 + u * 1.6 + Math.sin(u * 6) * 0.3, headW.y + 0.6 + u * 3.2, headW.z + 0.3);
      const sc = 0.35 + u * 0.7; s.scale.set(sc, sc, sc); s.material.opacity = Math.sin(u * Math.PI) * 0.9;
    });
    if (p.label) S.labels = [{ pos: new THREE.Vector3(0.5, 6.3, -1), text: p.label, sub: p.sub, alpha: clamp((lt - 0.5) / 0.4) }];
  };
  return S;
};

// ============================================================ 2) KATMANLI YATAK KESİTİ
// params: layers [{label, color, h, springs}], label
function coil() {
  const pts = []; const turns = 5, R = 0.32, H = 1.9;
  for (let i = 0; i <= 120; i++) { const u = i / 120; const a = u * turns * Math.PI * 2; pts.push(new THREE.Vector3(Math.cos(a) * R, u * H - H / 2, Math.sin(a) * R)); }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 160, 0.035, 5, false);
}

T.mattress = (p, dur) => {
  const B = baseScene({ top: '#141729', bottom: '#2d3260', fov: 42 });
  const scene = B.scene;
  scene.add(new THREE.HemisphereLight('#d9dcff', '#1b1d2e', 0.9));
  const key = new THREE.DirectionalLight('#ffffff', 2.2); key.position.set(10, 16, 12); key.castShadow = true; key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12 }); scene.add(key);
  const rim = new THREE.PointLight(kit.ACCENT2, 160, 40, 2); rim.position.set(-10, 6, -8); scene.add(rim);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(40, 64), new THREE.MeshStandardMaterial({ color: '#1d2140', roughness: 0.3, metalness: 0.4 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const layers = p.layers || [
    { label: 'Kumaş', color: '#f3efe6', h: 0.35 },
    { label: 'Konfor katmanı', color: '#d8cff2', h: 0.9 },
    { label: 'Destek katmanı', color: '#b7c6ea', h: 0.8 },
    { label: 'Yay sistemi', springs: true, h: 2.0 },
    { label: 'Taban', color: '#4d5160', h: 0.45 },
  ];
  const W = 9, D = 7;
  const stack = layers.slice().reverse(); // aşağıdan yukarı
  const coilGeo = coil();
  const coilMat = new THREE.MeshStandardMaterial({ color: '#c9ced8', metalness: 0.85, roughness: 0.3 });
  const groups = []; let y = 0.2;
  stack.forEach((L, i) => {
    const g = new THREE.Group();
    if (L.springs) {
      const nx = 9, nz = 7, N = nx * nz;
      const im = new THREE.InstancedMesh(coilGeo, coilMat, N); const m4 = new THREE.Matrix4();
      let k = 0; for (let a = 0; a < nx; a++) for (let b = 0; b < nz; b++) { m4.makeTranslation(-W / 2 + 0.5 + a * (W - 1) / (nx - 1), L.h / 2, -D / 2 + 0.5 + b * (D - 1) / (nz - 1)); im.setMatrixAt(k++, m4); }
      im.castShadow = true; g.add(im); g.userData.coils = im; g.userData.N = N;
      const wrap = new THREE.Mesh(new THREE.BoxGeometry(W, L.h, D), new THREE.MeshStandardMaterial({ color: '#ffffff', transparent: true, opacity: 0.12, depthWrite: false })); wrap.position.y = L.h / 2; g.add(wrap);
    } else {
      const m = new THREE.Mesh(new THREE.BoxGeometry(W, L.h, D), new THREE.MeshStandardMaterial({ color: L.color || '#ddd', roughness: 0.95 }));
      m.position.y = L.h / 2; m.castShadow = true; m.receiveShadow = true; g.add(m);
      if (L.quilt !== false && i === stack.length - 1) {
        const q = new THREE.Mesh(new THREE.PlaneGeometry(W * 0.98, D * 0.98), new THREE.MeshStandardMaterial({ transparent: true, map: canvasTex(256, 256, (c) => {
          c.strokeStyle = 'rgba(120,110,150,0.35)'; c.lineWidth = 3; for (let s = -256; s < 512; s += 32) { c.beginPath(); c.moveTo(s, 0); c.lineTo(s + 256, 256); c.stroke(); c.beginPath(); c.moveTo(s + 256, 0); c.lineTo(s, 256); c.stroke(); }
        }) }));
        q.rotation.x = -Math.PI / 2; q.position.y = L.h + 0.01; g.add(q);
      }
    }
    g.position.y = y; g.userData.base = y; g.userData.L = L; y += L.h;
    scene.add(g); groups.push(g);
  });
  const total = y;
  const S = { ...B, labels: [] };
  S.update = (lt) => {
    const k = easeInOut(lt / dur);
    const ex = easeOutCubic(clamp((lt - 0.4) / 1.6));
    groups.forEach((g, i) => { g.position.y = g.userData.base + ex * i * 1.15; });
    const sp = groups.find((g) => g.userData.coils);
    if (sp) { const s = 1 - Math.max(0, Math.sin(lt * 2.2)) * 0.08 * (1 - ex); sp.scale.y = s; }
    const ang = 0.75 + Math.sin(lt * 0.25) * 0.25;
    const r = lerp(36, 32, k);
    B.cam.position.set(Math.sin(ang) * r, lerp(10, 12, k) + total * 0.3, Math.cos(ang) * r);
    B.cam.lookAt(2.2, total * 0.5 + ex * groups.length * 0.55, 1);
    S.labels = groups.map((g, i) => ({ pos: new THREE.Vector3(W / 2 + 0.2, g.position.y + g.userData.L.h / 2, D / 2), text: g.userData.L.label, sub: g.userData.L.sub,
      kind: 'side', alpha: clamp((lt - 0.8 - (groups.length - 1 - i) * 0.25) / 0.35) }));
  };
  return S;
};

// ============================================================ 3) UYKU EVRELERİ GRAFİĞİ (hipnogram)
// params: cycles (4-6), highlight ("N3"|"REM"|null), label
const STAGES = {
  W: { name: 'Uyanık', lvl: 4, color: '#ffd166' },
  REM: { name: 'REM', lvl: 3, color: '#ff6fae' },
  N1: { name: 'Hafif', lvl: 2, color: '#9cc0ff' },
  N2: { name: 'N2', lvl: 1.4, color: '#5f86f0' },
  N3: { name: 'Derin', lvl: 0.6, color: '#3a46c8' },
};
function typicalNight(cycles = 5) {
  const n3 = [40, 30, 15, 6, 0, 0], rem = [10, 20, 28, 38, 48, 55], n2 = [25, 28, 35, 38, 35, 30];
  const seg = [{ s: 'W', m: 8 }];
  for (let c = 0; c < cycles; c++) {
    seg.push({ s: 'N1', m: 5 }, { s: 'N2', m: n2[c] * 0.6 });
    if (n3[c]) seg.push({ s: 'N3', m: n3[c] });
    seg.push({ s: 'N2', m: n2[c] * 0.4 }, { s: 'REM', m: rem[c], end: true });
    if (c < cycles - 1 && c % 2 === 1) seg.push({ s: 'W', m: 2 });
  }
  seg.push({ s: 'W', m: 6 });
  return seg;
}

T.hypnogram = (p, dur) => {
  const B = baseScene({ top: '#070a1c', bottom: '#1c1a46', fov: 45 });
  const scene = B.scene;
  scene.add(new THREE.AmbientLight('#8a90ff', 0.7));
  const dl = new THREE.DirectionalLight('#ffffff', 1.6); dl.position.set(5, 12, 14); scene.add(dl);
  const segs = typicalNight(p.cycles ?? 5);
  const totalM = segs.reduce((a, s) => a + s.m, 0);
  const WX = 30, kx = WX / totalM, HY = 2.6, DZ = 2.2;
  const grid = new THREE.GridHelper(60, 60, '#2c2a6a', '#1d1b4c'); grid.position.y = -0.01; scene.add(grid);
  const bars = []; let t = 0; const ends = [];
  segs.forEach((sg) => {
    const st = STAGES[sg.s]; const w = sg.m * kx; const h = st.lvl * HY;
    const hl = p.highlight && p.highlight === sg.s;
    const m = new THREE.Mesh(new THREE.BoxGeometry(Math.max(0.05, w * 0.98), h, DZ),
      new THREE.MeshStandardMaterial({ color: st.color, emissive: st.color, emissiveIntensity: hl ? 0.9 : 0.35, roughness: 0.4 }));
    m.position.set(-WX / 2 + (t + sg.m / 2) * kx, h / 2, 0); m.scale.y = 0.001; scene.add(m);
    bars.push({ m, t0: t, t1: t + sg.m, h });
    t += sg.m; if (sg.end) ends.push(t);
  });
  const cursor = new THREE.Mesh(new THREE.PlaneGeometry(0.12, HY * 4.6), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.8 }));
  cursor.position.z = DZ / 2 + 0.05; scene.add(cursor);
  const glow = new THREE.PointLight('#ffffff', 40, 12, 2); scene.add(glow);
  const stars = new Float32Array(900 * 3); const r = rng(5);
  for (let i = 0; i < 900; i++) { stars[i * 3] = (r() - 0.5) * 120; stars[i * 3 + 1] = r() * 50; stars[i * 3 + 2] = -20 - r() * 60; }
  const sg2 = new THREE.BufferGeometry(); sg2.setAttribute('position', new THREE.BufferAttribute(stars, 3));
  scene.add(new THREE.Points(sg2, new THREE.PointsMaterial({ color: '#c8c8ff', size: 0.25, map: softDot(), transparent: true, depthWrite: false })));
  const S = { ...B, labels: [] };
  S.update = (lt) => {
    const k = easeInOut(clamp((lt - 0.2) / (dur * 0.8)));
    const tm = k * totalM;
    bars.forEach((b) => { const u = clamp((tm - b.t0) / Math.max(1, b.t1 - b.t0)); b.m.scale.y = Math.max(0.001, easeOutCubic(u)); });
    const cx = -WX / 2 + tm * kx;
    cursor.position.x = cx; cursor.position.y = HY * 2.3; glow.position.set(cx, 4, 3);
    B.cam.position.set(lerp(-WX * 0.95, -WX * 0.75, k), 14, lerp(16, 20, k));
    B.cam.lookAt(lerp(-WX * 0.15, WX * 0.15, k), 2.5, 0);
    S.live = tm / 60;
    S.labels = [];
    for (const key of ['W', 'REM', 'N1', 'N3']) {
      const st = STAGES[key];
      S.labels.push({ pos: new THREE.Vector3(-WX / 2 - 0.6, st.lvl * HY, DZ / 2), text: st.name, kind: 'tickL', alpha: 0.95, color: st.color });
    }
    S.draw2d = (g, W, H) => {
      const items = ['N3', 'N2', 'N1', 'REM', 'W'].map((k2) => STAGES[k2]);
      const y = H * (p.legendY ?? 0.585); g.font = `900 34px ${kit.FONT}`;
      const ws = items.map((it) => g.measureText(kit.up(it.name)).width + 70);
      let x = W * 0.445 - ws.reduce((a, b) => a + b, 0) / 2;
      items.forEach((it, i) => {
        g.fillStyle = 'rgba(0,0,0,0.45)'; g.beginPath(); g.roundRect(x, y - 26, ws[i] - 12, 52, 26); g.fill();
        g.fillStyle = it.color; g.beginPath(); g.arc(x + 28, y, 12, 0, 7); g.fill();
        g.fillStyle = '#fff'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(kit.up(it.name), x + 48, y + 2);
        x += ws[i];
      });
    };
    ends.forEach((e, i) => { if (tm >= e - 2) S.labels.push({ pos: new THREE.Vector3(-WX / 2 + e * kx, STAGES.REM.lvl * HY + 1.6, 0), text: `${i + 1}. döngü`, alpha: clamp((tm - e + 2) / 6) }); });
  };
  return S;
};

// ============================================================ 4) 24 SAATLİK GÜN HALKASI
// params: from (saat), to (saat), label, color
T.dayring = (p, dur) => {
  const B = baseScene({ top: '#0a0d24', bottom: '#2a2160', fov: 42 });
  const scene = B.scene;
  scene.add(new THREE.AmbientLight('#9aa0ff', 0.6));
  const dl = new THREE.DirectionalLight('#ffffff', 1.8); dl.position.set(4, 10, 12); scene.add(dl);
  const R = 6, from = p.from ?? 23, to = p.to ?? 6;
  const span = ((to - from) + 24) % 24 || 24;
  const inSleep = (h) => ((h - from + 24) % 24) < span;
  const segs = [];
  for (let h = 0; h < 24; h++) {
    const on = inSleep(h);
    const c = on ? (p.color || kit.ACCENT2) : '#3a3f6e';
    const geo = new THREE.TorusGeometry(R, on ? 0.85 : 0.6, 12, 24, (Math.PI * 2) / 24 * 0.9);
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: on ? 0.2 : 0.05, roughness: 0.35, metalness: 0.2 }));
    // saat 0 üstte, saat yönünde
    m.rotation.z = Math.PI / 2 - ((h + 1) / 24) * Math.PI * 2 + (Math.PI * 2) / 24 * 0.05;
    scene.add(m); segs.push({ m, h, on, order: (h - from + 24) % 24 });
  }
  const sun = new THREE.Mesh(new THREE.SphereGeometry(0.7, 24, 16), new THREE.MeshBasicMaterial({ color: '#ffd166' })); sun.position.set(0, -R - 2.2, 0); scene.add(sun);
  const moonM = new THREE.Mesh(new THREE.SphereGeometry(0.6, 24, 16), new THREE.MeshBasicMaterial({ color: '#e8ecff' })); moonM.position.set(0, R + 2.2, 0); scene.add(moonM);
  const hp = (h, rr = R + 1.9) => { const a = Math.PI / 2 - (h / 24) * Math.PI * 2; return new THREE.Vector3(Math.cos(a) * rr, Math.sin(a) * rr, 0.6); };
  const S = { ...B, labels: [] };
  S.update = (lt) => {
    const k = easeInOut(lt / dur);
    const fill = clamp((lt - 0.3) / Math.max(1, dur * 0.55)) * span;
    segs.forEach((s) => {
      const lit = s.on && s.order < fill;
      s.m.material.emissiveIntensity = s.on ? (lit ? 1.1 : 0.12) : 0.05;
      s.m.position.z = lit ? 0.4 : 0;
    });
    B.cam.position.set(Math.sin(lt * 0.25) * 5, -4 + Math.sin(lt * 0.3), lerp(50, 44, k)); B.cam.lookAt(0, -1.5, 0);
    S.live = Math.min(span, Math.floor(fill + 0.0001));
    S.labels = [0, 6, 12, 18].map((h) => ({ pos: hp(h), text: `${String(h).padStart(2, '0')}:00`, kind: 'tickC', alpha: 0.9 }));
    if (p.label) S.labels.push({ pos: new THREE.Vector3(0, 0, 1), text: p.label, sub: p.sub, alpha: clamp((lt - 0.5) / 0.4) });
  };
  return S;
};

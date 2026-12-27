// onair · the studio: a soft 3D streamer at a desk in a dark foam room, lit red. It breathes, blinks, follows the cursor and talks when a line is read.
import * as THREE from "/assets/vendor/three.module.min.js";
import { RoomEnvironment } from "/assets/vendor/RoomEnvironment.js";

const tex = (w, h, f) => { const c = document.createElement("canvas"); c.width = w; c.height = h; f(c.getContext("2d"), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
const soft = (col, a) => tex(128, 128, (x, w) => { const g = x.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); for (let i = 0; i <= 16; i++) { const t = i / 16; g.addColorStop(t, `rgba(${col},${(a * Math.pow(1 - t, 2.2)).toFixed(4)})`); } x.fillStyle = g; x.fillRect(0, 0, w, w); });
const RED = 0xe8301c, glow = (c, k) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), toneMapped: false });
const gloss = (c, r = .25) => new THREE.MeshPhysicalMaterial({ color: c, roughness: r, clearcoat: 1, clearcoatRoughness: .1 });
const matte = (c, r = .85) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
const foam = () => tex(256, 256, (x, w) => { const n = 4, s = w / n; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const v = (i + j) % 2;
  const g = v ? x.createLinearGradient(i * s, 0, i * s + s, 0) : x.createLinearGradient(0, j * s, 0, j * s + s); g.addColorStop(0, "#2a2a2e"); g.addColorStop(.5, "#18181b"); g.addColorStop(1, "#0c0c0e"); x.fillStyle = g; x.fillRect(i * s, j * s, s, s);
  x.strokeStyle = "rgba(0,0,0,.55)"; x.lineWidth = 3; x.strokeRect(i * s, j * s, s, s); } });
const halo = (S, parent, pos, size, col, a) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft(col, a), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); sp.position.copy(pos); sp.scale.setScalar(size); parent.add(sp); return sp; };

function streamer(){
  const T = new THREE.Group(), H = new THREE.Group(); T.add(H); H.position.y = 1.3; const P = { head: H, bars: [], eyes: [], glows: [] };
  const sx = 1.1, sy = .95, r = .5, onHead = (u, v, d = 0) => { const z = Math.sqrt(Math.max(0, 1 - (u / (r * sx)) ** 2 - (v / (r * sy)) ** 2)) * r; return new THREE.Vector3(u, v, z + d); };
  const shell = 0xd9d2c6, head = new THREE.Mesh(new THREE.SphereGeometry(r, 48, 36), gloss(shell, .22)); head.scale.set(sx, sy, 1); H.add(head);
  const vis = new THREE.Mesh(new THREE.SphereGeometry(r * 1.012, 48, 36, Math.PI / 2 - .95, 1.9, Math.PI / 2 - .5, 1.0), new THREE.MeshPhysicalMaterial({ color: 0x07070a, roughness: .08, clearcoat: 1, clearcoatRoughness: .04, metalness: .1, envMapIntensity: .35 })); vis.scale.set(sx, sy, 1); H.add(vis);
  const eyeM = glow(0xff3a20, 2.2);
  for (const s of [-1, 1]) { const p = onHead(s * .18, .06, .014); const e = new THREE.Mesh(new THREE.CapsuleGeometry(.068, .095, 6, 14), eyeM); e.position.copy(p); e.lookAt(p.clone().multiplyScalar(2)); e.rotateX(Math.PI / 2); e.scale.set(1, 1, .3); H.add(e); P.eyes.push(e);
    P.glows.push(halo(null, H, onHead(s * .18, .06, .06), .42, "255,50,25", .55)); const hl = new THREE.Mesh(new THREE.SphereGeometry(.014, 10, 8), glow(0xffffff, 1.6)); hl.position.copy(onHead(s * .18 - .022, .11, .045)); H.add(hl); }
  const N = 9; for (let i = 0; i < N; i++) { const u = (i - (N - 1) / 2) * .042, b = new THREE.Mesh(new THREE.BoxGeometry(.022, .1, .01), glow(0xff3a20, 2.2)); const p = onHead(u, -.15, .008); b.position.copy(p); b.lookAt(p.clone().multiplyScalar(2)); b.userData.i = i; H.add(b); P.bars.push(b); }
  P.mouthGlow = halo(null, H, onHead(0, -.15, .06), .5, "255,50,25", .35);
  const red = gloss(RED, .3), dark = matte(0x141416, .6);
  const band = new THREE.Mesh(new THREE.TorusGeometry(.6, .055, 16, 48, Math.PI), red); band.position.set(0, .02, -.02); H.add(band);
  for (const s of [-1, 1]) { const cup = new THREE.Mesh(new THREE.CylinderGeometry(.19, .19, .13, 40), red); cup.rotation.z = Math.PI / 2; cup.position.set(s * .6, -.02, 0); H.add(cup);
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(.17, .17, .06, 40), dark); pad.rotation.z = Math.PI / 2; pad.position.set(s * .53, -.02, 0); H.add(pad);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.11, .014, 10, 40), glow(0xff3a20, 2.2)); ring.rotation.y = Math.PI / 2; ring.position.set(s * .672, -.02, 0); H.add(ring); P.glows.push(halo(null, H, new THREE.Vector3(s * .7, -.02, 0), .4, "255,50,25", .35)); }
  const path = new THREE.CatmullRomCurve3([new THREE.Vector3(-.62, -.08, .06), new THREE.Vector3(-.55, -.3, .3), new THREE.Vector3(-.3, -.36, .48), new THREE.Vector3(-.14, -.28, .54)]);
  H.add(new THREE.Mesh(new THREE.TubeGeometry(path, 32, .018, 8), dark));
  const mic = new THREE.Mesh(new THREE.CapsuleGeometry(.04, .05, 6, 14), dark); mic.rotation.z = Math.PI / 2; mic.position.set(-.11, -.27, .55); H.add(mic);
  const tip = new THREE.Mesh(new THREE.SphereGeometry(.012, 8, 6), glow(0xff3a20, 2.4)); tip.position.set(-.07, -.25, .59); H.add(tip); P.tip = tip;
  const hood = matte(0xcfc7ba, .9), B = new THREE.Group(); T.add(B); P.body = B;
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(.4, .2, 8, 32), hood); body.scale.set(1.2, 1, .85); body.position.y = .52; B.add(body);
  const ringH = new THREE.Mesh(new THREE.TorusGeometry(.3, .09, 12, 40), matte(0xbdb4a6, .9)); ringH.rotation.x = Math.PI / 2 - .25; ringH.position.set(0, .86, -.06); B.add(ringH);
  const badge = new THREE.Mesh(new THREE.CircleGeometry(.07, 32), glow(0xff3a20, 2)); badge.position.set(.2, .62, .335); badge.rotation.y = .4; B.add(badge); P.badge = badge;
  const badgeR = new THREE.Mesh(new THREE.TorusGeometry(.1, .012, 8, 32), glow(0xff3a20, 1.6)); badgeR.position.copy(badge.position); badgeR.rotation.y = .4; B.add(badgeR);
  for (const s of [-1, 1]) { const a = new THREE.Mesh(new THREE.CapsuleGeometry(.1, .3, 6, 16), hood); a.position.set(s * .44, .5, .3); a.rotation.set(1.35, 0, s * -.35); B.add(a);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(.095, 20, 14), gloss(shell, .25)); hand.scale.set(1, .75, 1.1); hand.position.set(s * .33, .5, .5); B.add(hand); }
  T.traverse(m => { if (m.isMesh && !m.material.isMeshBasicMaterial) { m.castShadow = true; m.receiveShadow = true; } });
  return [T, P];
}

function deskMic(G, at){ const M = new THREE.Group(); M.position.set(...at); G.add(M); const met = new THREE.MeshPhysicalMaterial({ color: 0x1a1a1d, roughness: .35, metalness: .8, clearcoat: .5 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(.16, .18, .04, 32), met); base.position.y = .02; M.add(base);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, .5, 12), met); pole.position.y = .27; M.add(pole);
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(.11, .26, 8, 24), met); body.position.y = .66; M.add(body);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(.118, .012, 8, 40), glow(0xff3a20, 2)); ring.rotation.x = Math.PI / 2; ring.position.y = .6; M.add(ring); return ring; }

function lamp(S, p, s){ const lt = tex(512, 192, (x, w, h) => { const g = x.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w / 1.6); g.addColorStop(0, "#ff4a2a"); g.addColorStop(1, "#a50f06"); x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.font = "600 112px IDS, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.shadowColor = "#fff"; x.shadowBlur = 16; x.fillStyle = "#fff4ec"; x.fillText("ON AIR", w / 2, h / 2 + 4); });
  const L = new THREE.Group(); L.position.set(...p); L.scale.setScalar(s); S.add(L);
  L.add(new THREE.Mesh(new THREE.BoxGeometry(1.08, .44, .12), new THREE.MeshPhysicalMaterial({ color: 0x1a1a1d, roughness: .4, metalness: .6 })));
  const face = new THREE.Mesh(new THREE.PlaneGeometry(.98, .36), new THREE.MeshBasicMaterial({ map: lt, toneMapped: false })); face.position.z = .062; L.add(face);
  halo(null, L, new THREE.Vector3(0, 0, .2), 2.2, "255,50,25", .35); const pl = new THREE.PointLight(0xff3018, 3, 4, 1.8); pl.position.set(0, 0, .5); L.add(pl); return { face, pl }; }

export function studio(canvas, o){
  o = o || {}; let R; try { R = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "high-performance" }); } catch (e) { return null; }
  const low = !!o.low; R.setPixelRatio(Math.min(devicePixelRatio || 1, low ? 1 : 1.75)); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = .92; R.outputColorSpace = THREE.SRGBColorSpace; R.shadowMap.enabled = !low; R.shadowMap.type = THREE.PCFSoftShadowMap;
  const S = new THREE.Scene(); S.background = new THREE.Color(0x08080a); S.fog = new THREE.Fog(0x08080a, 9, 16);
  const pm = new THREE.PMREMGenerator(R); S.environment = pm.fromScene(new RoomEnvironment(), .04).texture; S.environmentIntensity = .35;
  const cam = new THREE.PerspectiveCamera(26, 1, .1, 60);
  const key = new THREE.DirectionalLight(0xfff1e6, 1.5); key.position.set(-3, 5, 6); key.castShadow = !low; key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -3, right: 3, top: 3, bottom: -1 }); key.shadow.bias = -.0005; S.add(key);
  const rim = new THREE.DirectionalLight(0xff3a20, 3.2); rim.position.set(4, 3, -4); S.add(rim); const rim2 = new THREE.DirectionalLight(0xff3a20, 1.6); rim2.position.set(-4, 2, -3); S.add(rim2);
  const fill = new THREE.DirectionalLight(0xffe6dc, .5); fill.position.set(2, 1.2, 6); S.add(fill);
  const back = new THREE.PointLight(0xff3a20, 6, 6, 1.8); back.position.set(0, 1.6, -1.4); S.add(back);
  const ft = foam(); ft.wrapS = ft.wrapT = THREE.RepeatWrapping; ft.repeat.set(12, 6);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(16, 8), new THREE.MeshStandardMaterial({ map: ft, roughness: .95, color: 0x8a8a92 })); wall.position.set(0, 2, -2.2); wall.receiveShadow = true; S.add(wall);
  const desk = new THREE.Mesh(new THREE.BoxGeometry(4.2, .9, 2.4), new THREE.MeshStandardMaterial({ color: 0x0a0a0b, roughness: 1 })); desk.position.set(.3, -.02, 1.55); desk.receiveShadow = true; S.add(desk);
  halo(null, S, new THREE.Vector3(0, 1.4, -2.0), 5, "255,60,30", .4);
  const bok = soft("255,90,60", .9); let sd = 5; const q = () => (sd = (sd * 48271) % 2147483647) / 2147483647; const dots = [];
  for (let i = 0; i < (low ? 14 : 34); i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: bok, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .1 + q() * .25 })); sp.position.set(-4 + q() * 8, .6 + q() * 3, -2.05); sp.scale.setScalar(.15 + q() * .35); sp.userData = { b: sp.position.y, s: q() * 6, o: sp.material.opacity }; S.add(sp); dots.push(sp); }
  const [T, P] = streamer(); T.rotation.y = -.22; T.position.y = .06; S.add(T); const ring = deskMic(S, [-.82, .43, .55]); const L = lamp(S, [1.75, 2.05, -2.05], .9);
  // state
  let W = 1, H = 1, mx = 0, my = 0, tx = 0, ty = 0, talk = 0, level = 0, react = 0, blink = 0, nextBlink = 2, vis = true, t0 = performance.now();
  const frame = () => { const r = canvas.getBoundingClientRect(); W = Math.max(1, r.width | 0); H = Math.max(1, r.height | 0); R.setSize(W, H, false); cam.aspect = W / H;
    // keep the streamer framed: wide views push it right, tall views center it
    const wide = W / H; cam.fov = wide > 1.6 ? 24 : wide > 1.1 ? 28 : 34; cam.position.set(0, .88, wide > 1.1 ? 5.7 : 7.0); cam.lookAt(0, 1.02, 0);
    const off = o.offset ? o.offset(W, H) : 0; cam.setViewOffset(W, H, -off, 0, W, H); cam.updateProjectionMatrix(); };
  frame(); const ro = new ResizeObserver(frame); ro.observe(canvas);
  addEventListener("pointermove", e => { mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1; }, { passive: true });
  new IntersectionObserver(es => { vis = es[0].isIntersecting; }).observe(canvas);
  const loop = now => { requestAnimationFrame(loop); if (!vis || document.hidden) return; const t = (now - t0) / 1000;
    tx += (mx - tx) * .05; ty += (my - ty) * .05;
    const h = P.head; h.rotation.y = tx * .35 + Math.sin(t * .6) * .04; h.rotation.x = ty * .14 + Math.sin(t * .9) * .02 - talk * .03 * Math.sin(t * 9); h.position.y = 1.3 + Math.sin(t * 1.6) * .012 + react * .04 * Math.sin(t * 18) ; h.rotation.z = Math.sin(t * .7) * .03 + react * .06 * Math.sin(t * 12);
    P.body.position.y = Math.sin(t * 1.6 - .4) * .008; P.body.rotation.y = tx * .1;
    // blink
    if (t > nextBlink) { blink = 1; nextBlink = t + 2.4 + Math.random() * 3.5; } blink = Math.max(0, blink - .09); const bs = 1 - Math.sin(blink * Math.PI) * .92; P.eyes.forEach(e => e.scale.y = bs);
    // mouth: idle hum, or the voice level while talking
    talk += ((level > 0 ? 1 : 0) - talk) * .12; P.bars.forEach((b, i) => { const c = Math.abs(i - 4) / 4, idle = .25 + .15 * Math.sin(t * 2.2 + i * .8), sp = level * (1 - c * .55) * (.6 + .4 * Math.sin(t * 22 + i * 1.7)) * 2.4; b.scale.y = Math.max(.25, idle * (1 - talk) + sp * talk + .2); });
    P.mouthGlow.material.opacity = .5 + talk * .5; P.glows.forEach((g, i) => g.material.opacity = .75 + .25 * Math.sin(t * 2 + i));
    ring.material.color.setRGB(2 * (.7 + .3 * Math.sin(t * 3)), .25, .1); L.pl.intensity = 2.6 + .4 * Math.sin(t * 7) * Math.sin(t * 2.3);
    react = Math.max(0, react - .02); dots.forEach(d => { d.position.y = d.userData.b + Math.sin(t * .3 + d.userData.s) * .08; d.material.opacity = d.userData.o * (.7 + .3 * Math.sin(t * .8 + d.userData.s)); });
    R.render(S, cam); if (!canvas.dataset.ok) canvas.dataset.ok = 1; };
  requestAnimationFrame(loop);
  return { talk(v){ level = Math.max(0, Math.min(1, v)); }, react(){ react = 1; }, resize: frame };
}

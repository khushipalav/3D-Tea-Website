// tea-making.js — scroll-driven 3D "making tea" scene (Three.js, no video needed).
// Drop into /js and load with: <script type="module" src="js/tea-making.js"></script>
// It inserts its own section right after the .hero section.

const THREE_URL = "https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js";

const STEPS = [
  { n: "01", t: "Warm the pot", d: "Hot water wakes the porcelain before the leaves arrive.", a: 0, b: 0.25 },
  { n: "02", t: "Add the leaves", d: "One spoon per cup. Whole leaves unfurl slowly as they steep.", a: 0.25, b: 0.5 },
  { n: "03", t: "Pour", d: "A steady, unbroken stream lets the aroma open as the cup fills.", a: 0.5, b: 0.8 },
  { n: "04", t: "Sip slowly", d: "Let it rest a moment. Then make room for stillness.", a: 0.8, b: 1.01 },
];

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

const CSS = `
.tea-making{position:relative;height:520vh;background:radial-gradient(ellipse at 70% 40%,#1d3a2b 0%,#0e1b14 55%,#080f0b 100%);color:#f3ead7}
.tm-sticky{position:sticky;top:0;height:100vh;overflow:hidden}
.tm-canvas{position:absolute;inset:0}
.tm-canvas canvas{display:block;width:100%;height:100%}
.tm-copy{position:absolute;left:clamp(24px,6vw,96px);top:50%;transform:translateY(-50%);width:min(380px,36vw);z-index:2;pointer-events:none;text-shadow:0 2px 18px rgba(0,0,0,.45)}
.tm-eyebrow{letter-spacing:.28em;font-size:.72rem;color:#c4a36b;margin:0 0 2rem;font-family:"DM Sans",sans-serif}
.tm-steps{position:relative;min-height:13rem}
.tm-step{position:absolute;left:0;top:0;opacity:0;transform:translateY(18px);transition:opacity .6s ease,transform .6s ease}
.tm-step.is-active{opacity:1;transform:none}
.tm-num{font-family:"Playfair Display",serif;font-size:3.2rem;color:#c4a36b;display:block;line-height:1}
.tm-step h2{font-family:"Playfair Display",serif;font-weight:400;font-size:clamp(2rem,3.4vw,3rem);margin:.6rem 0 .8rem}
.tm-step p{font-family:"DM Sans",sans-serif;line-height:1.6;opacity:.82;margin:0}
.tm-dots{position:absolute;right:clamp(16px,3vw,40px);top:50%;transform:translateY(-50%);display:grid;gap:14px;z-index:2}
.tm-dot{width:8px;height:8px;border-radius:50%;border:1px solid #c4a36b;transition:all .4s}
.tm-dot.is-active{background:#c4a36b;transform:scale(1.5)}
.tm-hint{position:absolute;bottom:28px;left:50%;transform:translateX(-50%);font-family:"DM Sans",sans-serif;font-size:.72rem;letter-spacing:.24em;text-transform:uppercase;opacity:.6;z-index:2;transition:opacity .5s}
@media (max-width:760px){
  .tm-copy{top:auto;bottom:9vh;transform:none;width:calc(100% - 48px)}
  .tm-steps{min-height:9.5rem}
  .tm-num{font-size:2.2rem}
  .tm-eyebrow{margin-bottom:1rem}
}`;

function buildSection() {
  const style = document.createElement("style");
  style.textContent = CSS;
  document.head.appendChild(style);

  const sec = document.createElement("section");
  sec.id = "tea-making";
  sec.className = "tea-making";
  sec.setAttribute("aria-label", "How tea is made");
  sec.innerHTML = `
    <div class="tm-sticky">
      <div class="tm-canvas" aria-hidden="true"></div>
      <div class="tm-copy">
        <p class="tm-eyebrow">THE RITUAL</p>
        <div class="tm-steps">
          ${STEPS.map((s, i) => `<article class="tm-step" data-i="${i}"><span class="tm-num">${s.n}</span><h2>${s.t}</h2><p>${s.d}</p></article>`).join("")}
        </div>
      </div>
      <div class="tm-dots" aria-hidden="true">${STEPS.map(() => '<span class="tm-dot"></span>').join("")}</div>
      <p class="tm-hint">Scroll to brew</p>
    </div>`;

  const hero = document.querySelector(".hero");
  if (hero) hero.insertAdjacentElement("afterend", sec);
  else (document.querySelector("main") || document.body).prepend(sec);
  return sec;
}

async function init() {
  let THREE;
  try { THREE = await import(THREE_URL); } catch (e) { console.warn("Three.js failed to load", e); return; }

  const sec = buildSection();
  const mount = sec.querySelector(".tm-canvas");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  } catch (e) { sec.remove(); return; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  mount.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 60);

  // ---------- lights ----------
  scene.add(new THREE.HemisphereLight(0xf7efdb, 0x16231c, 1.6));
  const key = new THREE.DirectionalLight(0xffe4ad, 3);
  key.position.set(-3, 6, 5);
  scene.add(key);
  const rim = new THREE.PointLight(0xc6a465, 14, 14, 2);
  rim.position.set(3, 3, -2);
  scene.add(rim);

  // ---------- materials ----------
  const porcelain = new THREE.MeshStandardMaterial({ color: 0xf3ede0, roughness: 0.22, metalness: 0.02, side: THREE.DoubleSide });
  const potMat = new THREE.MeshStandardMaterial({ color: 0x1f4a37, roughness: 0.28, metalness: 0.35 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xc4a36b, roughness: 0.25, metalness: 0.85 });

  // ---------- table + soft shadows ----------
  const table = new THREE.Mesh(
    new THREE.CircleGeometry(10, 64),
    new THREE.MeshStandardMaterial({ color: 0x0c1712, roughness: 0.6, metalness: 0.2 })
  );
  table.rotation.x = -Math.PI / 2;
  scene.add(table);

  function radialTexture(alpha) {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d");
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, `rgba(255,255,255,${alpha})`);
    gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }
  const shadowTex = radialTexture(1);
  function makeShadow(size) {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(size, size),
      new THREE.MeshBasicMaterial({ map: shadowTex, color: 0x000000, transparent: true, opacity: 0.6, depthWrite: false })
    );
    m.rotation.x = -Math.PI / 2;
    m.position.y = 0.005;
    scene.add(m);
    return m;
  }
  const potShadow = makeShadow(2.2);
  const cupShadow = makeShadow(3.4);

  // ---------- cup + saucer ----------
  const CUP_X = 1.5, CUP_S = 1.8, CUP_Y0 = 0.04;
  const cupG = new THREE.Group();
  cupG.position.set(CUP_X, 0, 0);
  cupG.scale.setScalar(CUP_S);
  scene.add(cupG);
  cupShadow.position.x = CUP_X;

  const V2 = (x, y) => new THREE.Vector2(x, y);
  const saucer = new THREE.Mesh(
    new THREE.LatheGeometry([V2(0, 0), V2(0.5, 0), V2(0.6, 0.05), V2(0.62, 0.07), V2(0.58, 0.07), V2(0.45, 0.04), V2(0, 0.04)], 72),
    porcelain
  );
  cupG.add(saucer);

  const cupBody = new THREE.Group();
  cupBody.position.y = CUP_Y0;
  cupG.add(cupBody);
  cupBody.add(new THREE.Mesh(
    new THREE.LatheGeometry([V2(0, 0), V2(0.2, 0), V2(0.3, 0.08), V2(0.42, 0.5), V2(0.43, 0.56), V2(0.38, 0.56), V2(0.36, 0.5), V2(0.26, 0.14), V2(0, 0.14)], 72),
    porcelain
  ));
  const cupHandle = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.03, 14, 36), porcelain);
  cupHandle.position.set(0.46, 0.3, 0);
  cupBody.add(cupHandle);
  const cupRim = new THREE.Mesh(new THREE.TorusGeometry(0.405, 0.008, 8, 72), gold);
  cupRim.rotation.x = Math.PI / 2;
  cupRim.position.y = 0.562;
  cupBody.add(cupRim);

  const liquid = new THREE.Mesh(
    new THREE.CylinderGeometry(0.36, 0.36, 0.012, 48),
    new THREE.MeshStandardMaterial({ color: 0xe8d9a0, roughness: 0.12, metalness: 0.05 })
  );
  liquid.visible = false;
  cupBody.add(liquid);
  const teaPale = new THREE.Color(0xe8d9a0), teaAmber = new THREE.Color(0xb35f17);

  // ---------- tea pot ----------
  const POT_REST = { x: -0.2, y: 0.47 };
  const pot = new THREE.Group();
  pot.position.set(POT_REST.x, POT_REST.y, 0);
  scene.add(pot);

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.55, 48, 32), potMat);
  body.scale.set(1, 0.85, 1);
  pot.add(body);
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.32, 0.07, 32), gold);
  foot.position.y = -0.46;
  pot.add(foot);
  const neck = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.014, 8, 48), gold);
  neck.rotation.x = Math.PI / 2;
  neck.position.y = 0.4;
  pot.add(neck);
  const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.1, 0.55, 24), potMat);
  spout.rotation.z = -Math.PI / 3;
  spout.position.set(0.69, 0.14, 0);
  pot.add(spout);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.05, 16, 40), potMat);
  handle.position.set(-0.66, 0.08, 0);
  pot.add(handle);
  const tip = new THREE.Object3D();
  tip.position.set(0.926, 0.275, 0);
  pot.add(tip);

  const lid = new THREE.Group();
  lid.position.set(0, 0.4, 0);
  const lidCap = new THREE.Mesh(new THREE.SphereGeometry(0.3, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), potMat);
  lidCap.scale.y = 0.55;
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 16), gold);
  knob.position.y = 0.18;
  lid.add(lidCap, knob);
  pot.add(lid);

  // ---------- falling tea leaves ----------
  function leafGeometry() {
    const s = new THREE.Shape();
    s.moveTo(0, -0.2);
    s.quadraticCurveTo(0.16, -0.02, 0, 0.22);
    s.quadraticCurveTo(-0.16, -0.02, 0, -0.2);
    return new THREE.ShapeGeometry(s, 12);
  }
  const leafGeo = leafGeometry();
  const leafColors = [0x89926a, 0x68794f, 0x9d9b6d];
  const leaves = Array.from({ length: 9 }, (_, i) => {
    const m = new THREE.Mesh(leafGeo, new THREE.MeshStandardMaterial({ color: leafColors[i % 3], roughness: 0.65, side: THREE.DoubleSide }));
    m.visible = false;
    scene.add(m);
    return { m, s: 0.3 + i * 0.012, x0: -0.2 + Math.sin(i * 2.1) * 0.5, dx: Math.sin(i * 1.3) * 0.15, z: Math.cos(i * 1.7) * 0.3, i };
  });

  // ---------- pour stream + ripple ----------
  const stream = new THREE.Mesh(
    new THREE.CylinderGeometry(0.028, 0.028, 1, 12),
    new THREE.MeshStandardMaterial({ color: 0xc47a2c, roughness: 0.1, transparent: true, opacity: 0.85, emissive: 0x3a1c04 })
  );
  stream.visible = false;
  scene.add(stream);
  const ripple = new THREE.Mesh(
    new THREE.RingGeometry(0.05, 0.08, 40),
    new THREE.MeshBasicMaterial({ color: 0xf0d9a8, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })
  );
  ripple.rotation.x = -Math.PI / 2;
  scene.add(ripple);

  // ---------- steam ----------
  const puffTex = radialTexture(0.9);
  function makeSteam(n) {
    return Array.from({ length: n }, (_, i) => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, transparent: true, depthWrite: false, opacity: 0 }));
      s.userData = { o: i / n, sway: i * 1.7 };
      scene.add(s);
      return s;
    });
  }
  const potSteam = makeSteam(12);
  const cupSteam = makeSteam(12);
  function updateSteam(arr, ox, oy, k, time) {
    arr.forEach((s) => {
      const t = (time * 0.22 + s.userData.o) % 1;
      s.position.set(ox + Math.sin(time * 0.9 + s.userData.sway) * 0.14 * t, oy + t * 1.3, 0.05);
      const sc = 0.35 + t * 0.95;
      s.scale.set(sc, sc, 1);
      s.material.opacity = Math.sin(Math.PI * t) * 0.32 * k;
    });
  }

  // ---------- UI refs ----------
  const stepEls = [...sec.querySelectorAll(".tm-step")];
  const dotEls = [...sec.querySelectorAll(".tm-dot")];
  const hint = sec.querySelector(".tm-hint");
  let activeStep = -1;

  // ---------- size ----------
  let portrait = false;
  function resize() {
    const w = mount.clientWidth || window.innerWidth;
    const h = mount.clientHeight || window.innerHeight;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    portrait = camera.aspect < 0.9;
  }
  resize();
  new ResizeObserver(resize).observe(mount);

  // ---------- per-frame update ----------
  const tipWorld = new THREE.Vector3();
  function apply(p, time) {
    // lid: rattles while heating, lifts to add leaves, closes again
    const lidLift = smooth(0.25, 0.3, p) * (1 - smooth(0.46, 0.5, p));
    lid.position.set(lidLift * 0.45, 0.4 + lidLift * 0.75 + Math.sin(time * 16) * 0.006 * (1 - smooth(0.18, 0.25, p)) * smooth(0.02, 0.06, p), 0);
    lid.rotation.z = -lidLift * 0.5;

    // pot moves over the cup and tilts to pour
    const tilt = smooth(0.5, 0.6, p) - smooth(0.78, 0.88, p);
    const f = smooth(0.58, 0.78, p);
    pot.position.set(lerp(POT_REST.x, 0.6, tilt), lerp(POT_REST.y, 1.75, tilt), 0);
    pot.rotation.z = -tilt * (0.5 + 0.3 * f);
    potShadow.position.x = pot.position.x;
    potShadow.material.opacity = 0.6 - tilt * 0.45;

    // tea level in the cup
    const ly = 0.15 + f * 0.33;
    liquid.visible = f > 0.005;
    liquid.position.y = ly;
    const r = (0.26 + (ly - 0.14) * (0.1 / 0.36)) * 0.97;
    liquid.scale.set(r / 0.36, 1, r / 0.36);
    liquid.material.color.lerpColors(teaPale, teaAmber, smooth(0.58, 0.9, p));
    const surfaceY = (CUP_Y0 + ly) * CUP_S;

    // falling leaves
    leaves.forEach((L) => {
      const u = clamp((p - L.s) / 0.07);
      L.m.visible = u > 0 && u < 1;
      L.m.position.set(lerp(L.x0, POT_REST.x + L.dx, u), lerp(3.0, 0.95, u * u), L.z * (1 - u));
      L.m.rotation.set(time * 1.3 + L.i, time * 0.8 + L.i * 2, time + L.i);
      L.m.scale.setScalar(1 - smooth(0.85, 1, u));
    });

    // stream of tea
    const sAmt = smooth(0.565, 0.6, p) * (1 - smooth(0.78, 0.81, p));
    pot.updateMatrixWorld(true);
    tip.getWorldPosition(tipWorld);
    const targetY = f > 0.005 ? surfaceY : (CUP_Y0 + 0.15) * CUP_S;
    const len = Math.max(tipWorld.y - targetY, 0.001);
    stream.visible = sAmt > 0.01;
    stream.position.set(tipWorld.x, (tipWorld.y + targetY) / 2, tipWorld.z);
    stream.scale.set(sAmt, len, sAmt);
    ripple.position.set(tipWorld.x, targetY + 0.012, tipWorld.z);
    const rp = (time * 1.6) % 1;
    ripple.scale.setScalar(1 + rp * 2.2);
    ripple.material.opacity = sAmt * (1 - rp) * 0.5;

    // steam
    const potK = smooth(0, 0.12, p) * (1 - smooth(0.55, 0.75, p));
    updateSteam(potSteam, pot.position.x, pot.position.y + 0.7, potK, time);
    const cupK = f * (0.4 + 0.6 * smooth(0.78, 0.95, p));
    updateSteam(cupSteam, CUP_X, surfaceY + 0.05, cupK, time);

    // camera: slow push-in and gentle drift
    const lookX = portrait ? 0.8 : 0.2;
    const lookY = (portrait ? 0.6 : 0.95) + tilt * 0.25;
    const z = (portrait ? 10.5 : 7.2) - p * (portrait ? 1.5 : 1.2);
    camera.position.set(lookX + Math.sin(p * 3) * 0.25, lookY + 0.5, z);
    camera.lookAt(lookX, lookY, 0);

    // text + dots
    let idx = STEPS.findIndex((s) => p >= s.a && p < s.b);
    if (idx < 0) idx = STEPS.length - 1;
    if (idx !== activeStep) {
      activeStep = idx;
      stepEls.forEach((el, i) => el.classList.toggle("is-active", i === idx));
      dotEls.forEach((el, i) => el.classList.toggle("is-active", i === idx));
    }
    hint.style.opacity = p > 0.03 ? 0 : 0.6;
  }

  // ---------- loop (only while on screen) ----------
  let p = 0, running = false, visible = false;
  function frame(now) {
    if (!running) return;
    const rect = sec.getBoundingClientRect();
    const total = Math.max(sec.offsetHeight - window.innerHeight, 1);
    const target = clamp(-rect.top / total);
    p += (target - p) * 0.09;
    apply(p, reduceMotion ? 0 : now / 1000);
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  function setRunning(v) {
    if (v && !running) { running = true; requestAnimationFrame(frame); }
    else if (!v) running = false;
  }
  new IntersectionObserver((entries) => {
    visible = entries[0].isIntersecting;
    setRunning(visible);
  }, { rootMargin: "200px 0px" }).observe(sec);

  apply(0, 0);
  renderer.render(scene, camera);
}

init();

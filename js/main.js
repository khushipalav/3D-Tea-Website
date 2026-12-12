const THREE_URL = "https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js";
const GSAP_URL = "https://cdn.jsdelivr.net/npm/gsap@3.15.1/index.js";
const SCROLL_TRIGGER_URL = "https://cdn.jsdelivr.net/npm/gsap@3.15.1/ScrollTrigger.js";
const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
const coarsePointer = window.matchMedia("(pointer: coarse)").matches;

function getGsap(module) {
  return module.gsap || module.default?.gsap || module.default;
}

function makeRenderer(THREE, mount, pixelRatio = 1.5) {
  const renderer = new THREE.WebGLRenderer({
    alpha: true,
    antialias: !coarsePointer,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, pixelRatio));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.domElement.setAttribute("aria-hidden", "true");
  mount.appendChild(renderer.domElement);
  return renderer;
}

function resizeScene(renderer, camera, mount, zoom = 7.8) {
  const width = Math.max(mount.clientWidth, 1);
  const height = Math.max(mount.clientHeight, 1);
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.position.z = width / height < 0.72 ? zoom * 1.13 : zoom;
  camera.updateProjectionMatrix();
  renderer.render(camera.userData.scene, camera);
}

function watchSceneVisibility(host, gsap, render, onVisibilityChange = () => {}) {
  let inView = false;
  let active = false;
  let ticking = false;
  const update = () => {
    const nextActive = inView && document.visibilityState === "visible";
    if (nextActive !== active) {
      active = nextActive;
      if (!active) render();
    }
    const shouldTick = active && !motionPreference.matches;
    if (shouldTick !== ticking) {
      ticking = shouldTick;
      if (ticking) gsap.ticker.add(render);
      else {
      gsap.ticker.remove(render);
      render();
    }
    }
    onVisibilityChange(active);
  };
  const observer = new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    update();
  }, { threshold: 0.08 });
  observer.observe(host);
  document.addEventListener("visibilitychange", update);
  motionPreference.addEventListener?.("change", update);
  return { observer, update };
}

function makeLabelTexture(THREE, name, detail, accent = "#b4945f") {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 768;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas label texture could not be created.");

  context.fillStyle = "#e9dfc7";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.strokeStyle = accent;
  context.lineWidth = 5;
  context.strokeRect(42, 42, canvas.width - 84, canvas.height - 84);
  context.lineWidth = 2;
  context.strokeRect(55, 55, canvas.width - 110, canvas.height - 110);
  context.textAlign = "center";
  context.fillStyle = "#183a2b";
  context.font = "600 55px Arial, sans-serif";
  context.fillText("ATELIER", 512, 260);
  context.fillStyle = accent;
  context.font = "400 28px Arial, sans-serif";
  context.fillText("T E A", 512, 307);
  context.beginPath();
  context.moveTo(338, 352);
  context.lineTo(686, 352);
  context.stroke();
  context.fillStyle = "#183a2b";
  context.font = "400 68px Georgia, serif";
  const words = name.toUpperCase().split(" ");
  if (words.length > 1) {
    context.font = "400 57px Georgia, serif";
    context.fillText(words.join(" "), 512, 440, 700);
  } else {
    context.fillText(words[0], 512, 440, 700);
  }
  context.fillStyle = "#806b43";
  context.font = "500 25px Arial, sans-serif";
  context.fillText(detail.toUpperCase(), 512, 510, 730);
  context.font = "400 18px Arial, sans-serif";
  context.fillText("SMALL BATCH · SPRING HARVEST", 512, 552);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function addTin(THREE, group, { label, detail, bodyColor = 0x17412e, size = 0.88 }) {
  const materials = {
    body: new THREE.MeshStandardMaterial({ color: bodyColor, metalness: 0.76, roughness: 0.25 }),
    trim: new THREE.MeshStandardMaterial({ color: 0x335740, metalness: 0.68, roughness: 0.25 }),
    gold: new THREE.MeshStandardMaterial({ color: 0xc4a36b, metalness: 0.84, roughness: 0.2 }),
  };
  const geometry = new THREE.CylinderGeometry(size, size, 2.78, 64, 1, false);
  group.add(new THREE.Mesh(geometry, materials.body));

  const labelTexture = makeLabelTexture(THREE, label, detail);
  const labelMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(size + 0.009, size + 0.009, 1.48, 64, 1, false),
    new THREE.MeshStandardMaterial({ map: labelTexture, metalness: 0.24, roughness: 0.48 }),
  );
  labelMesh.rotation.y = Math.PI;
  labelMesh.position.y = 0.01;
  group.add(labelMesh);

  const shoulder = new THREE.Mesh(new THREE.CylinderGeometry(size + 0.015, size + 0.015, 0.09, 64), materials.trim);
  shoulder.position.y = 1.35;
  group.add(shoulder);
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(size + 0.035, size + 0.035, 0.25, 64), materials.gold);
  lid.position.y = 1.51;
  group.add(lid);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(size * 0.9, size + 0.02, 0.1, 64), materials.gold);
  top.position.y = 1.685;
  group.add(top);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(size + 0.012, size + 0.012, 0.065, 64), materials.gold);
  base.position.y = -1.34;
  group.add(base);
  return { labelTexture, materials };
}

function makeLeafGeometry(THREE, width = 0.34, length = 0.92) {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.bezierCurveTo(width * 0.52, length * 0.24, width * 0.48, length * 0.73, 0, length);
  shape.bezierCurveTo(-width * 0.48, length * 0.73, -width * 0.52, length * 0.24, 0, 0);
  const geometry = new THREE.ShapeGeometry(shape, 20);
  geometry.computeVertexNormals();
  return geometry;
}

function makeLeaf(THREE, color = 0x87926a, length = 0.92) {
  const leaf = new THREE.Group();
  const mesh = new THREE.Mesh(
    makeLeafGeometry(THREE, length * 0.36, length),
    new THREE.MeshStandardMaterial({ color, roughness: 0.66, side: THREE.DoubleSide, metalness: 0.02 }),
  );
  leaf.add(mesh);

  const veinPoints = [
    new THREE.Vector3(0, 0.04, 0.012),
    new THREE.Vector3(0.012, length * 0.34, 0.014),
    new THREE.Vector3(0, length * 0.82, 0.012),
  ];
  const vein = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(veinPoints),
    new THREE.LineBasicMaterial({ color: 0xc2b68a, transparent: true, opacity: 0.72 }),
  );
  leaf.add(vein);
  return leaf;
}

function addLights(THREE, scene) {
  scene.add(new THREE.HemisphereLight(0xf7efdb, 0x16231c, 1.85));
  const key = new THREE.DirectionalLight(0xffe4ad, 3.2);
  key.position.set(-3.8, 5.5, 6);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0x9bb79b, 1.5);
  fill.position.set(4, 1.5, 3);
  scene.add(fill);
  const rim = new THREE.PointLight(0xc6a465, 13, 12, 2);
  rim.position.set(2.8, 2.4, -2.5);
  scene.add(rim);
}

function activateSceneHost(host, fallback) {
  host.dataset.sceneReady = "true";
  host.querySelectorAll(".scene-fallback").forEach((element) => element.setAttribute("aria-hidden", "true"));
  fallback?.setAttribute("aria-hidden", "true");
}

function restoreSceneHost(host, fallback) {
  host.dataset.sceneReady = "false";
  host.querySelectorAll(".scene-fallback").forEach((element) => element.removeAttribute("aria-hidden"));
  fallback?.removeAttribute("aria-hidden");
}

function initHero(THREE, gsap, ScrollTrigger) {
  const host = document.querySelector("#hero-3d-container");
  const mount = document.querySelector("#hero-3d-canvas-root");
  const fallback = host?.querySelector(".hero-tin.scene-fallback");
  if (!host || !mount || !fallback) return;

  try {
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 40);
    camera.position.set(0, 0.08, 7.8);
    camera.userData.scene = scene;
    const renderer = makeRenderer(THREE, mount, coarsePointer ? 1.25 : 1.65);
    addLights(THREE, scene);

    const tin = new THREE.Group();
    tin.position.y = -0.05;
    scene.add(tin);
    addTin(THREE, tin, { label: "JADE RESERVE", detail: "Japanese Green Tea", size: 0.88 });

    const cup = createTeaCup(THREE, scene);
    cup.position.set(-1.28, -1.03, 0.28);
    cup.scale.setScalar(0.48);
    cup.rotation.y = -0.14;

    const heroLeafSpecs = [
      { x: -1.34, y: 1.25, z: -0.35, scale: 0.72, turn: -0.72 },
      { x: -1.52, y: 0.34, z: -0.45, scale: 0.62, turn: 0.8 },
      { x: 1.27, y: 1.16, z: -0.42, scale: 0.7, turn: 0.62 },
      { x: 1.52, y: -0.06, z: -0.5, scale: 0.63, turn: -0.85 },
      { x: 1.19, y: -1.18, z: -0.4, scale: 0.7, turn: 0.55 },
    ];
    const heroLeaves = heroLeafSpecs.map((spec, index) => {
      const leaf = makeLeaf(THREE, [0x89926a, 0x68794f, 0x9d9b6d][index % 3], 0.82);
      leaf.position.set(spec.x, spec.y, spec.z);
      leaf.rotation.set(0.18 * (index % 2 ? 1 : -1), spec.turn, spec.turn);
      leaf.userData.displayScale = spec.scale;
      leaf.scale.setScalar(motionPreference.matches ? spec.scale : 0.001);
      scene.add(leaf);
      return leaf;
    });

    const render = () => renderer.render(scene, camera);
    const resize = () => resizeScene(renderer, camera, mount, 7.8);
    const observer = new ResizeObserver(resize);
    observer.observe(mount);
    resize();
    // The HTML tin remains in place unless the renderer has produced a real frame.
    render();
    activateSceneHost(host, fallback);

    const spin = gsap.to(tin.rotation, {
      y: Math.PI * 2,
      duration: 30,
      repeat: -1,
      ease: "none",
      paused: true,
    });
    const leafEntrance = gsap.timeline({ paused: true });
    const leafFloats = [];
    heroLeaves.forEach((leaf, index) => {
      const size = leaf.userData.displayScale;
      if (!motionPreference.matches) {
        leafEntrance.to(leaf.scale, {
          x: size, y: size, z: size,
          duration: 0.72,
          ease: "back.out(1.65)",
        }, index * 0.11);
      }
      leafFloats.push(gsap.to(leaf.position, {
        y: leaf.position.y + (index % 2 ? 0.13 : -0.13),
        duration: 2.6 + index * 0.34,
        repeat: -1,
        yoyo: true,
        ease: "sine.inOut",
        paused: true,
      }));
      leafFloats.push(gsap.to(leaf.rotation, {
        z: leaf.rotation.z + (index % 2 ? 0.17 : -0.17),
        duration: 3.4 + index * 0.28,
        repeat: -1,
        yoyo: true,
        ease: "sine.inOut",
        paused: true,
      }));
    });
    const cupDrift = gsap.to(cup.position, {
      y: cup.position.y + 0.085,
      duration: 3.2,
      repeat: -1,
      yoyo: true,
      ease: "sine.inOut",
      paused: true,
    });
    const cupTurn = gsap.to(cup.rotation, {
      y: cup.rotation.y + 0.16,
      duration: 4.2,
      repeat: -1,
      yoyo: true,
      ease: "sine.inOut",
      paused: true,
    });
    const steamTweens = makeCupSteamTweens(gsap, cup);
    if (!motionPreference.matches) {
      gsap.fromTo(tin.scale, { x: 0.88, y: 0.88, z: 0.88 }, { x: 1, y: 1, z: 1, duration: 1.35, ease: "power3.out" });
    }
    let heroVisible = false;
    watchSceneVisibility(host, gsap, render, (visible) => {
      heroVisible = visible;
      const shouldAnimate = visible && !motionPreference.matches;
      if (shouldAnimate) {
        spin.play();
        leafEntrance.play();
        leafFloats.forEach((tween) => tween.play());
        cupDrift.play();
        cupTurn.play();
        steamTweens.forEach((tween) => tween.play());
      } else {
        spin.pause();
        leafEntrance.pause();
        leafFloats.forEach((tween) => tween.pause());
        cupDrift.pause();
        cupTurn.pause();
        steamTweens.forEach((tween) => tween.pause());
      }
    });
    motionPreference.addEventListener?.("change", (event) => {
      if (event.matches || !heroVisible) {
        spin.pause();
        leafEntrance.pause();
        leafFloats.forEach((tween) => tween.pause());
        cupDrift.pause();
        cupTurn.pause();
        steamTweens.forEach((tween) => tween.pause());
      } else {
        spin.play();
        leafEntrance.play();
        leafFloats.forEach((tween) => tween.play());
        cupDrift.play();
        cupTurn.play();
        steamTweens.forEach((tween) => tween.play());
      }
    });
    renderer.domElement.addEventListener("webglcontextlost", (event) => {
      event.preventDefault();
      spin.pause();
      restoreSceneHost(host, fallback);
    });
    renderer.domElement.addEventListener("webglcontextrestored", () => {
      resize();
      render();
      activateSceneHost(host, fallback);
    });
    if (!motionPreference.matches) {
      ScrollTrigger.create({
        trigger: host,
        start: "top top",
        end: "bottom top",
        scrub: 1,
        onUpdate: ({ progress }) => {
          tin.rotation.x = progress * 0.11;
          camera.position.y = 0.08 + progress * 0.16;
        },
      });
    }
  } catch (error) {
    console.error("Hero tea scene failed; the static tin, cup, and leaves are still available.", error);
    restoreSceneHost(host, fallback);
  }
}

function createTeaCup(THREE, scene) {

    const cup = new THREE.Group();

    cup.userData.steamMeshes = [];

    // Premium ivory ceramic
    const ceramic = new THREE.MeshPhysicalMaterial({
        color: 0xf5ead2,
        roughness: 0.16,
        metalness: 0.05,
        clearcoat: 1,
        clearcoatRoughness: 0.1
    });

    // Golden decoration
    const gold = new THREE.MeshStandardMaterial({
        color: 0xc5a15a,
        metalness: 0.8,
        roughness: 0.22
    });

    // Tea material
    const teaMaterial = new THREE.MeshPhysicalMaterial({
        color: 0x849b43,
        roughness: 0.16,
        clearcoat: 0.8
    });

    // CUP BODY
    const profile = [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(0.23, 0),
        new THREE.Vector2(0.31, 0.08),
        new THREE.Vector2(0.39, 0.42),
        new THREE.Vector2(0.38, 0.52),
        new THREE.Vector2(0.33, 0.52),
        new THREE.Vector2(0.30, 0.43),
        new THREE.Vector2(0.23, 0.12),
        new THREE.Vector2(0, 0.12)
    ];

    const body = new THREE.Mesh(
        new THREE.LatheGeometry(profile, 96),
        ceramic
    );

    cup.add(body);

    // GOLDEN RIM
    const rim = new THREE.Mesh(
        new THREE.TorusGeometry(0.355, 0.012, 16, 96),
        gold
    );

    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.51;

    cup.add(rim);

    // TEA INSIDE
    const tea = new THREE.Mesh(
        new THREE.CircleGeometry(0.32, 96),
        teaMaterial
    );

    tea.rotation.x = -Math.PI / 2;
    tea.position.y = 0.475;

    cup.add(tea);

    // CUP HANDLE
    const handle = new THREE.Mesh(
        new THREE.TorusGeometry(0.22, 0.055, 24, 64),
        ceramic
    );

    handle.scale.set(0.9, 1.15, 0.8);
    handle.position.set(0.43, 0.29, 0);

    cup.add(handle);

    // GOLDEN CUP FOOT
    const foot = new THREE.Mesh(
        new THREE.TorusGeometry(0.22, 0.018, 16, 64),
        gold
    );

    foot.rotation.x = Math.PI / 2;
    foot.position.y = 0.035;

    cup.add(foot);

    // SAUCER
    const saucerProfile = [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(0.30, 0),
        new THREE.Vector2(0.48, 0.035),
        new THREE.Vector2(0.52, 0.07),
        new THREE.Vector2(0.48, 0.085),
        new THREE.Vector2(0.30, 0.045),
        new THREE.Vector2(0, 0.045)
    ];

    const saucer = new THREE.Mesh(
        new THREE.LatheGeometry(saucerProfile, 96),
        ceramic
    );

    saucer.position.y = -0.025;

    cup.add(saucer);

    // SAUCER GOLDEN EDGE
    const saucerGold = new THREE.Mesh(
        new THREE.TorusGeometry(0.49, 0.009, 12, 96),
        gold
    );

    saucerGold.rotation.x = Math.PI / 2;
    saucerGold.position.y = 0.045;

    cup.add(saucerGold);

    // ANIMATED STEAM
    for (let i = 0; i < 3; i++) {

        const curve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(-0.12 + i * 0.12, 0.56, 0),
            new THREE.Vector3(-0.18 + i * 0.12, 0.75, 0),
            new THREE.Vector3(-0.05 + i * 0.12, 0.95, 0),
            new THREE.Vector3(-0.12 + i * 0.12, 1.15, 0)
        ]);

        const steam = new THREE.Mesh(
            new THREE.TubeGeometry(curve, 32, 0.012, 8, false),
            new THREE.MeshBasicMaterial({
                color: 0xf4eee0,
                transparent: true,
                opacity: 0.35
            })
        );

        cup.add(steam);

        cup.userData.steamMeshes.push(steam);
    }

    cup.position.y = -0.14;

    scene.add(cup);

    return cup;
}

  // Three narrow curves give the tea cup a fine, natural hint of steam.
  for (let index = 0; index < 3; index += 1) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.11 + index * 0.1, 0.53, 0.02),
      new THREE.Vector3(-0.17 + index * 0.1, 0.72, 0.03),
      new THREE.Vector3(-0.04 + index * 0.1, 0.91, 0.01),
      new THREE.Vector3(-0.1 + index * 0.1, 1.11, 0),
    ]);
   const steam = new THREE.Mesh(
    new THREE.TubeGeometry(curve, 32, 0.014, 8, false),
    new THREE.MeshBasicMaterial({
        color: 0xf5ead8,
        transparent: true,
        opacity: 0.55
    }),
);

function makeCupSteamTweens(gsap, cup) {
  return cup.userData.steamMeshes.flatMap((steam, index) => [
    gsap.to(steam.position, {
      x: steam.position.x + (index % 2 ? 0.045 : -0.04),
      y: steam.position.y + 0.20,
      duration: 2.1 + index * 0.38,
      repeat: -1,
      yoyo: true,
      ease: "sine.inOut",
      paused: true,
    }),
    gsap.to(steam.material, {
      opacity: 0.11,
      duration: 1.55 + index * 0.31,
      repeat: -1,
      yoyo: true,
      ease: "sine.inOut",
      paused: true,
    }),
  ]);
}

function makeFloatingLeaves(THREE, scene, count, spread, colors) {
  const leaves = [];
  for (let index = 0; index < count; index += 1) {
    const leaf = makeLeaf(THREE, colors[index % colors.length], 0.68 + (index % 4) * 0.11);
    const angle = (Math.PI * 2 * index) / count;
    const ring = spread * (0.55 + (index % 3) * 0.17);
    leaf.position.set(Math.cos(angle) * ring, Math.sin(angle) * ring * 0.64, -0.1 - (index % 3) * 0.16);
    leaf.rotation.set((index % 2 ? 1 : -1) * 0.3, angle, (index % 3 - 1) * 0.36);
    scene.add(leaf);
    leaves.push(leaf);
  }
  return leaves;
}

function initOrigin(THREE, gsap, ScrollTrigger) {
  const host = document.querySelector("#origin-3d-container");
  const mount = document.querySelector("#origin-3d-canvas-root");
  const fallback = host?.querySelector(".origin-cup-fallback");
  if (!host || !mount || !fallback) return;

  try {
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 30);
    camera.position.set(0, 0.38, 5.6);
    camera.userData.scene = scene;
    const renderer = makeRenderer(THREE, mount, coarsePointer ? 1.15 : 1.4);
    addLights(THREE, scene);
    const cup = createTeaCup(THREE, scene);
    cup.scale.setScalar(1.35);
    const leaves = makeFloatingLeaves(THREE, scene, 7, 1.55, [0x72845c, 0x526c45, 0x9a9a6d]);
    const render = () => renderer.render(scene, camera);
    const resize = () => resizeScene(renderer, camera, mount, 5.6);
    const observer = new ResizeObserver(resize);
    observer.observe(mount);
    resize();
    render();
    activateSceneHost(host, fallback);

    const leafTweens = leaves.map((leaf, index) => gsap.to(leaf.position, {
      y: leaf.position.y + (index % 2 ? 0.14 : -0.14),
      duration: 2.8 + index * 0.42,
      repeat: -1,
      yoyo: true,
      ease: "sine.inOut",
      paused: true,
    }));
    const steamTweens = makeCupSteamTweens(gsap, cup);
    const cupDrift = gsap.to(cup.position, {
      y: cup.position.y + 0.035,
      duration: 3.8,
      repeat: -1,
      yoyo: true,
      ease: "sine.inOut",
      paused: true,
    });
    const cupRotation = gsap.to(cup.rotation, {
    y: cup.rotation.y + Math.PI * 2,
    duration: 15,
    repeat: -1,
    ease: "none",
    paused: true,
});
    // Smooth 3D cup rotation
// Continuous 3D rotation
const cupRotation = gsap.to(cup.rotation, {
    y: cup.rotation.y + Math.PI * 2,
    duration: 20,
    repeat: -1,
    ease: "none",
    paused: true,
});
    if (!motionPreference.matches) {
      ScrollTrigger.create({
        trigger: host,
        start: "top bottom",
        end: "bottom top",
        scrub: 1.1,
        onUpdate: ({ progress }) => {
          cup.rotation.y = progress * Math.PI * 0.72;
          camera.position.y = 0.38 + Math.sin(progress * Math.PI) * 0.16;
        },
      });
    }
   watchSceneVisibility(host, gsap, render, (visible) => {
    leafTweens.forEach((tween) =>
        visible && !motionPreference.matches ? tween.play() : tween.pause()
    );

    steamTweens.forEach((tween) =>
        visible && !motionPreference.matches ? tween.play() : tween.pause()
    );

    if (visible && !motionPreference.matches) {
        cupDrift.play();
        cupRotation.play();
    } else {
        cupDrift.pause();
        cupRotation.pause();
    }
});
    renderer.domElement.addEventListener("webglcontextlost", (event) => {
      event.preventDefault();
      restoreSceneHost(host, fallback);
    });
    renderer.domElement.addEventListener("webglcontextrestored", () => {
      resize();
      render();
      activateSceneHost(host, fallback);
    });
  } catch (error) {
    console.error("Origin scene failed; the cup illustration remains visible.", error);
    restoreSceneHost(host, fallback);
  }
}

function initStoryLeaves(THREE, gsap, ScrollTrigger) {
  const host = document.querySelector("#story .craft-image");
  const mount = document.querySelector("#story-leaves-canvas-root");
  if (!host || !mount) return;

  try {
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 25);
    camera.position.set(0, 0, 5.4);
    camera.userData.scene = scene;
    const renderer = makeRenderer(THREE, mount, coarsePointer ? 1.1 : 1.35);
    scene.add(new THREE.HemisphereLight(0xf6edda, 0x15251c, 1.5));
    const light = new THREE.DirectionalLight(0xffe9be, 2.4);
    light.position.set(-2, 3, 4);
    scene.add(light);

    const leaves = makeFloatingLeaves(THREE, scene, 8, 1.75, [0x425c36, 0x718052, 0x87926a]);
    leaves.forEach((leaf, index) => {
      leaf.position.z = 0.25 + (index % 3) * 0.06;
      leaf.rotation.x += (index % 2 ? 0.22 : -0.22);
    });
    const render = () => renderer.render(scene, camera);
    const resize = () => resizeScene(renderer, camera, mount, 5.4);
    const observer = new ResizeObserver(resize);
    observer.observe(mount);
    resize();
    render();

    const floats = leaves.map((leaf, index) => gsap.to(leaf.rotation, {
      z: leaf.rotation.z + (index % 2 ? 0.22 : -0.22),
      duration: 3.4 + index * 0.35,
      repeat: -1,
      yoyo: true,
      ease: "sine.inOut",
      paused: true,
    }));
    if (!motionPreference.matches) {
      ScrollTrigger.create({
        trigger: host,
        start: "top bottom",
        end: "bottom top",
        scrub: 1,
        onUpdate: ({ progress }) => {
          scene.rotation.y = (progress - 0.5) * 0.2;
          camera.position.y = (progress - 0.5) * 0.2;
        },
      });
    }
    watchSceneVisibility(host, gsap, render, (visible) => {
      floats.forEach((tween) => visible && !motionPreference.matches ? tween.play() : tween.pause());
    });
    renderer.domElement.addEventListener("webglcontextlost", (event) => event.preventDefault());
  } catch (error) {
    console.error("Craft leaves scene unavailable; the plantation image remains visible.", error);
  }
}

const products = [
  { id: "jade", name: "Jade Reserve", label: "JADE RESERVE", detail: "GREEN · UJI", category: "CEREMONIAL GREEN · UJI", description: "Spring-picked leaves with a clear, softly sweet finish. A quiet moment from the first pour.", notes: "GREEN · FLORAL · SPRING", price: 499, color: 0x17412e },
  { id: "golden-hour", name: "Golden Hour", label: "GOLDEN HOUR", detail: "ORCHID OOLONG", category: "ORCHID OOLONG · ALISHAN", description: "Slow-roasted oolong with a warm orchid aroma and a honeyed, lingering finish.", notes: "ORCHID · HONEY · TOASTED", price: 699, color: 0x394433 },
  { id: "rose-no-8", name: "Rose No. 8", label: "ROSE NO. 8", detail: "FLORAL BLACK", category: "FLORAL BLACK · DARJEELING", description: "A bright black tea softened with rose petals, gathered for a fragrant afternoon cup.", notes: "ROSE · BRISK · FLORAL", price: 599, color: 0x253b30 },
  { id: "afterglow", name: "Afterglow", label: "AFTERGLOW", detail: "EVENING INFUSION", category: "EVENING INFUSION", description: "A caffeine-free herbal blend for the hour when the day begins to quiet.", notes: "CHAMOMILE · SOFT · CALM", price: 449, color: 0x182d25 },
];

function clearObject(group) {
  if (!group) return;
  group.traverse((object) => {
    object.geometry?.dispose();
    if (Array.isArray(object.material)) object.material.forEach((material) => material.dispose());
    else object.material?.dispose();
    if (object.material?.map) object.material.map.dispose();
  });
}

function initProductInteractions(THREE, gsap) {
  const cards = [...document.querySelectorAll(".product-scene-host")];
  const mounts = new Map(cards.map((card) => [card, card.querySelector(".model-slot-product")]));
  let renderer;
  let activeCard;
  let activeScene;
  let activeModel;
  let isRendering = false;
  const render = () => {
    if (renderer && activeScene) renderer.render(activeScene, productCamera);
  };
  const productCamera = new THREE.PerspectiveCamera(34, 1, 0.1, 20);
  productCamera.position.set(0, 0.04, 5.3);

  function ensureRenderer(mount) {
    if (renderer) return renderer;
    renderer = makeRenderer(THREE, mount, coarsePointer ? 1.05 : 1.3);
    return renderer;
  }

  function openProduct(card, pointerX = 0.5, pointerY = 0.5) {
    const mount = mounts.get(card);
    const product = products.find((item) => item.id === card.id.replace("product-display-", ""));
    if (!mount || !product) return;
    try {
      if (!renderer) ensureRenderer(mount);
      if (activeCard !== card) {
        if (activeCard) {
          activeCard.dataset.sceneReady = "false";
          activeCard.querySelector(".product-tin.scene-fallback")?.removeAttribute("aria-hidden");
        }
        if (activeModel) clearObject(activeModel);
        activeCard = card;
        activeScene = new THREE.Scene();
        addLights(THREE, activeScene);
        activeModel = new THREE.Group();
        activeModel.position.y = -0.04;
        activeScene.add(activeModel);
        addTin(THREE, activeModel, { label: product.name, detail: product.detail, bodyColor: product.color, size: 0.7 });
        mount.appendChild(renderer.domElement);
        const fallback = card.querySelector(".product-tin.scene-fallback");
        renderer.setClearColor(0x000000, 0);
        renderer.domElement.setAttribute("data-product-three-canvas", product.id);
        if (!isRendering && !motionPreference.matches) {
          gsap.ticker.add(render);
          isRendering = true;
        }
        card._threeFallback = fallback;
      }
      const width = Math.max(mount.clientWidth, 1);
      const height = Math.max(mount.clientHeight, 1);
      renderer.setSize(width, height, false);
      productCamera.aspect = width / height;
      productCamera.position.z = width / height < 0.72 ? 5.9 : 5.3;
      productCamera.updateProjectionMatrix();
      gsap.to(activeModel.rotation, {
        x: (0.5 - pointerY) * 0.28,
        y: (pointerX - 0.5) * 0.6 + 0.12,
        duration: 0.45,
        ease: "power2.out",
      });
      render();
      activateSceneHost(card, card._threeFallback);
    } catch (error) {
      console.error(`Interactive ${product.name} tin unavailable; its static tin remains visible.`, error);
      restoreSceneHost(card, card._threeFallback);
    }
  }

  function closeProduct(card) {
    if (activeCard !== card) return;
    card.dataset.sceneReady = "false";
    card._threeFallback?.removeAttribute("aria-hidden");
    renderer?.domElement.remove();
    clearObject(activeModel);
    activeCard = null;
    activeScene = null;
    activeModel = null;
    if (isRendering) {
      gsap.ticker.remove(render);
      isRendering = false;
    }
  }

  cards.forEach((card) => {
    card.addEventListener("pointerenter", (event) => {
      const box = card.getBoundingClientRect();
      openProduct(card, (event.clientX - box.left) / box.width, (event.clientY - box.top) / box.height);
    });
    card.addEventListener("pointermove", (event) => {
      if (activeCard !== card) return;
      const box = card.getBoundingClientRect();
      openProduct(card, (event.clientX - box.left) / box.width, (event.clientY - box.top) / box.height);
    });
    card.addEventListener("pointerleave", () => closeProduct(card));
    card.addEventListener("focus", () => openProduct(card), true);
    card.addEventListener("blur", (event) => {
      if (!card.contains(event.relatedTarget)) closeProduct(card);
    }, true);
  });

  window.addEventListener("resize", () => {
    if (activeCard) {
      const mount = mounts.get(activeCard);
      const width = Math.max(mount.clientWidth, 1);
      const height = Math.max(mount.clientHeight, 1);
      renderer?.setSize(width, height, false);
      productCamera.aspect = width / height;
      productCamera.updateProjectionMatrix();
      render();
    }
  }, { passive: true });
}

function initCart() {
  const dialog = document.querySelector("#cart-dialog");
  const openButton = document.querySelector("#cart-open");
  const closeButton = document.querySelector("#cart-close");
  const continueButton = document.querySelector("#cart-continue");
  const countNode = document.querySelector("#cart-count");
  const emptyNode = document.querySelector("#cart-empty");
  const listNode = document.querySelector("#cart-items");
  const subtotalNode = document.querySelector("#cart-subtotal");
  if (!dialog || !openButton || !countNode || !listNode || !subtotalNode) return;

  const cart = new Map();
  const money = (amount) => `₹${new Intl.NumberFormat("en-IN").format(amount)}`;

  function renderCart() {
    const entries = [...cart.values()];
    const count = entries.reduce((sum, item) => sum + item.quantity, 0);
    const subtotal = entries.reduce((sum, item) => sum + item.price * item.quantity, 0);
    countNode.textContent = String(count);
    openButton.setAttribute("aria-label", `Open shopping bag, ${count} ${count === 1 ? "item" : "items"}`);
    emptyNode.hidden = entries.length > 0;
    listNode.replaceChildren();

    entries.forEach((item) => {
      const row = document.createElement("li");
      row.className = "cart-item";
      const description = document.createElement("div");
      const name = document.createElement("span");
      name.className = "cart-item-name";
      name.textContent = item.name;
      const meta = document.createElement("span");
      meta.className = "cart-item-meta";
      meta.textContent = `${item.quantity} × ${money(item.price)}`;
      description.append(name, meta);

      const side = document.createElement("div");
      side.className = "cart-item-side";
      const linePrice = document.createElement("span");
      linePrice.className = "cart-item-price";
      linePrice.textContent = money(item.price * item.quantity);
      const remove = document.createElement("button");
      remove.className = "cart-remove";
      remove.type = "button";
      remove.dataset.cartRemove = item.id;
      remove.textContent = "Remove";
      side.append(linePrice, remove);
      row.append(description, side);
      listNode.append(row);
    });

    subtotalNode.textContent = money(subtotal);
  }

  document.querySelectorAll("[data-cart-add]").forEach((button) => {
    button.addEventListener("click", () => {
      const product = products.find((item) => item.id === button.dataset.cartAdd);
      if (!product) return;
      const current = cart.get(product.id);
      cart.set(product.id, { id: product.id, name: product.name, price: product.price, quantity: (current?.quantity || 0) + 1 });
      renderCart();
      const label = [...button.childNodes].find((node) => node.nodeType === Node.TEXT_NODE);
      const icon = button.querySelector("span");
      if (button._feedbackTimer) window.clearTimeout(button._feedbackTimer);
      button.classList.add("is-added");
      if (label) label.textContent = "Added to bag ";
      if (icon) icon.textContent = "✓";
      button._feedbackTimer = window.setTimeout(() => {
        button.classList.remove("is-added");
        if (label) label.textContent = "Add to bag ";
        if (icon) icon.textContent = "＋";
      }, 1400);
    });
  });

  listNode.addEventListener("click", (event) => {
    const remove = event.target.closest("[data-cart-remove]");
    if (!remove) return;
    cart.delete(remove.dataset.cartRemove);
    renderCart();
  });
  openButton.addEventListener("click", () => {
    dialog.showModal();
    openButton.setAttribute("aria-expanded", "true");
  });
  const closeCart = () => {
    if (dialog.open) dialog.close();
    openButton.setAttribute("aria-expanded", "false");
  };
  closeButton?.addEventListener("click", closeCart);
  continueButton?.addEventListener("click", closeCart);
  dialog.addEventListener("close", () => openButton.setAttribute("aria-expanded", "false"));
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) closeCart();
  });
  renderCart();
}

function initBlendControls() {
  const stage = document.querySelector("#collection-3d-container");
  const name = document.querySelector("#blend-name");
  const category = document.querySelector("#blend-category");
  const description = document.querySelector("#blend-description");
  const notes = document.querySelector("#blend-notes");
  const price = document.querySelector("#blend-price");
  const addButton = document.querySelector("#featured-add-to-cart");
  const choices = [...document.querySelectorAll("[data-blend-choice]")];
  if (!stage || !name || !category || !description || !notes || !price || !addButton) return () => {};

  const selectBlend = (id) => {
    const product = products.find((item) => item.id === id);
    if (!product || !choices.length) return;
    stage.dataset.selectedBlend = product.id;
    choices.forEach((button) => {
      const selected = button.dataset.blendChoice === product.id;
      button.classList.toggle("is-selected", selected);
      button.setAttribute("aria-selected", String(selected));
      button.tabIndex = selected ? 0 : -1;
    });
    name.textContent = product.name;
    category.textContent = product.category;
    description.textContent = product.description;
    notes.textContent = product.notes;
    price.innerHTML = `${moneyText(product.price)} <span>· 100 g</span>`;
    addButton.dataset.cartAdd = product.id;
    addButton.setAttribute("aria-label", `Add ${product.name} to your bag`);
    window.dispatchEvent(new CustomEvent("atelier:blendchange", { detail: { id: product.id } }));
  };

  choices.forEach((button, index) => {
    button.tabIndex = index === 0 ? 0 : -1;
    button.addEventListener("click", () => selectBlend(button.dataset.blendChoice));
    button.addEventListener("keydown", (event) => {
      if (!["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight"].includes(event.key)) return;
      event.preventDefault();
      const direction = ["ArrowDown", "ArrowRight"].includes(event.key) ? 1 : -1;
      const nextIndex = (index + direction + choices.length) % choices.length;
      choices[nextIndex].focus();
      selectBlend(choices[nextIndex].dataset.blendChoice);
    });
  });
  selectBlend(stage.dataset.selectedBlend || "jade");
  return selectBlend;
}

function moneyText(amount) {
  return `₹${new Intl.NumberFormat("en-IN").format(amount)}`;
}

function initBlendScene(THREE, gsap) {
  const host = document.querySelector("#collection-3d-container");
  const mount = document.querySelector("#collection-3d-canvas-root");
  const fallback = host?.querySelector(".blend-fallback-products");
  if (!host || !mount || !fallback) return;
  try {
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 28);
    camera.position.set(0, 0, 6.8);
    camera.userData.scene = scene;
    const renderer = makeRenderer(THREE, mount, coarsePointer ? 1.05 : 1.35);
    addLights(THREE, scene);

    const blendGroups = new Map();
    products.forEach((product) => {
      const group = new THREE.Group();
      addTin(THREE, group, { label: product.label, detail: product.detail, bodyColor: product.color, size: 0.61 });
      group.rotation.y = 0.2;
      scene.add(group);
      blendGroups.set(product.id, group);
    });
    const leaves = makeFloatingLeaves(THREE, scene, 6, 2.05, [0x87926a, 0x64774d, 0x9a9a6d]);
    leaves.forEach((leaf, index) => {
      leaf.scale.setScalar(0.68);
      leaf.position.z = -0.2 - index * 0.04;
    });

    const render = () => renderer.render(scene, camera);
    const resize = () => resizeScene(renderer, camera, mount, 6.8);
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(mount);
    resize();
    render();
    activateSceneHost(host, fallback);

    let activeBlend = host.dataset.selectedBlend || "jade";
    let sceneVisible = false;
    let featuredRotation;
    const selectSceneBlend = (id) => {
      const selectedProduct = products.find((item) => item.id === id && blendGroups.has(item.id));
      if (!selectedProduct) return;
      activeBlend = id;
      host.dataset.selectedBlend = id;
      const others = products.filter((item) => item.id !== id);
      const smallTinX = [-1.72, -0.86, 0.02];
      const placement = new Map([[id, { x: 1.03, y: -1.2, scale: 0.73, z: 0.3, tilt: -0.12 }]]);
      others.forEach((item, index) => placement.set(item.id, {
        x: smallTinX[index], y: -1.1 - (index % 2) * 0.07, scale: 0.36, z: -0.18 + index * 0.04, tilt: (index - 1) * 0.07,
      }));
      blendGroups.forEach((group, productId) => {
        const target = placement.get(productId);
        gsap.to(group.position, { x: target.x, y: target.y, z: target.z, duration: 0.85, ease: "power3.out", onUpdate: render });
        gsap.to(group.scale, { x: target.scale, y: target.scale, z: target.scale, duration: 0.85, ease: "back.out(1.35)" });
        gsap.to(group.rotation, { z: target.tilt, duration: 0.75, ease: "power2.out" });
      });
      featuredRotation?.kill();
      const featuredGroup = blendGroups.get(id);
      featuredRotation = gsap.to(featuredGroup.rotation, {
        y: featuredGroup.rotation.y + 0.48,
        duration: 7.2,
        repeat: -1,
        yoyo: true,
        ease: "sine.inOut",
        paused: !sceneVisible || motionPreference.matches,
      });
    };
    selectSceneBlend(activeBlend);
    window.addEventListener("atelier:blendchange", (event) => selectSceneBlend(event.detail.id));

    const floatTweens = leaves.map((leaf, index) => gsap.to(leaf.position, {
      y: leaf.position.y + (index % 2 ? 0.12 : -0.12),
      duration: 3.1 + index * 0.3,
      repeat: -1,
      yoyo: true,
      ease: "sine.inOut",
      paused: true,
    }));
    watchSceneVisibility(host, gsap, render, (visible) => {
      sceneVisible = visible;
      const animate = visible && !motionPreference.matches;
      floatTweens.forEach((tween) => animate ? tween.play() : tween.pause());
      if (animate) featuredRotation?.play();
      else featuredRotation?.pause();
    });
    renderer.domElement.addEventListener("webglcontextlost", (event) => {
      event.preventDefault();
      featuredRotation?.pause();
      restoreSceneHost(host, fallback);
    });
    renderer.domElement.addEventListener("webglcontextrestored", () => {
      resize();
      render();
      activateSceneHost(host, fallback);
    });
  } catch (error) {
    console.error("Featured tea tins could not be rendered; their static packaging remains visible.", error);
    restoreSceneHost(host, fallback);
  }
}

const chaiSteps = [
  { count: "STEP 01 <span>—</span> 04", heading: "Begin with a gentle simmer.", description: "Warm fresh water with crushed cardamom until the first fragrant wisps rise.", scene: "WATER & CARDAMOM" },
  { count: "STEP 02 <span>—</span> 04", heading: "Let tea and spice unfurl.", description: "Add black tea, ginger and a little cinnamon; let the color deepen slowly.", scene: "TEA LEAVES & SPICE" },
  { count: "STEP 03 <span>—</span> 04", heading: "Bring in the milk.", description: "Pour in milk and keep the pot at a quiet simmer until the chai turns warm and mellow.", scene: "MILK & A SLOW SIMMER" },
  { count: "STEP 04 <span>—</span> 04", heading: "Pour, breathe, and savor.", description: "Strain into a waiting cup. The best part is giving this moment a little time.", scene: "READY TO POUR" },
];

function initRitualControls() {
  const host = document.querySelector("#ritual-3d-container");
  const stepButtons = [...document.querySelectorAll("[data-ritual-step]")];
  const count = document.querySelector("#ritual-step-count");
  const heading = document.querySelector("#ritual-step-heading");
  const description = document.querySelector("#ritual-step-description");
  const sceneStatus = document.querySelector("#ritual-scene-status");
  const previous = document.querySelector("#ritual-previous");
  const next = document.querySelector("#ritual-next");
  if (!host || !stepButtons.length || !count || !heading || !description) return () => {};

  let activeStep = 0;
  const selectStep = (step) => {
    activeStep = (step + chaiSteps.length) % chaiSteps.length;
    const content = chaiSteps[activeStep];
    host.dataset.ritualStep = String(activeStep);
    count.innerHTML = content.count;
    heading.textContent = content.heading;
    description.textContent = content.description;
    if (sceneStatus) sceneStatus.textContent = content.scene;
    stepButtons.forEach((button) => {
      const selected = Number(button.dataset.ritualStep) === activeStep;
      button.classList.toggle("is-current", selected);
      button.setAttribute("aria-pressed", String(selected));
    });
    if (next?.firstChild) next.firstChild.textContent = activeStep === chaiSteps.length - 1 ? "Begin again " : "Next step ";
    window.dispatchEvent(new CustomEvent("atelier:ritualstep", { detail: { step: activeStep } }));
  };

  stepButtons.forEach((button) => button.addEventListener("click", () => selectStep(Number(button.dataset.ritualStep))));
  previous?.addEventListener("click", () => selectStep(activeStep - 1));
  next?.addEventListener("click", () => selectStep(activeStep + 1));
  selectStep(0);
  return selectStep;
}

function createKettle(THREE, scene) {
  const kettle = new THREE.Group();
  const enamel = new THREE.MeshPhysicalMaterial({ color: 0x244232, metalness: 0.58, roughness: 0.27, clearcoat: 0.72, clearcoatRoughness: 0.22 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xc4a36b, metalness: 0.82, roughness: 0.2 });
  const profile = [
    new THREE.Vector2(0, 0), new THREE.Vector2(0.28, 0), new THREE.Vector2(0.42, 0.12),
    new THREE.Vector2(0.47, 0.42), new THREE.Vector2(0.39, 0.64), new THREE.Vector2(0.18, 0.73), new THREE.Vector2(0, 0.73),
  ];
  kettle.add(new THREE.Mesh(new THREE.LatheGeometry(profile, 56), enamel));
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.39, 0.055, 48), brass);
  lid.position.y = 0.7;
  kettle.add(lid);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.09, 20, 16), brass);
  knob.scale.y = 0.62;
  knob.position.y = 0.78;
  kettle.add(knob);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.025, 10, 56), brass);
  rim.position.y = 0.57;
  kettle.add(rim);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.045, 12, 48), brass);
  handle.scale.set(0.86, 1.25, 0.8);
  handle.position.set(-0.4, 0.38, 0);
  kettle.add(handle);
  const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.13, 0.56, 24), enamel);
  spout.rotation.z = -Math.PI / 2;
  spout.position.set(0.53, 0.32, 0);
  kettle.add(spout);
  const spoutRing = new THREE.Mesh(new THREE.TorusGeometry(0.061, 0.015, 8, 24), brass);
  spoutRing.rotation.y = Math.PI / 2;
  spoutRing.position.set(0.82, 0.32, 0);
  kettle.add(spoutRing);
  kettle.position.set(-1.12, 0.18, 0);
  kettle.scale.setScalar(1.08);
  scene.add(kettle);
  return kettle;
}

function createChaiIngredients(THREE, scene) {
  const group = new THREE.Group();
  const cinnamonMaterial = new THREE.MeshStandardMaterial({ color: 0x845135, roughness: 0.84 });
  const spiceMaterial = new THREE.MeshStandardMaterial({ color: 0xa88e5b, roughness: 0.78 });
  for (let index = 0; index < 3; index += 1) {
    const leaf = makeLeaf(THREE, [0x657b4e, 0x8a9160, 0x526a42][index], 0.7);
    leaf.scale.setScalar(0.45);
    leaf.position.set(-0.18 + index * 0.24, 0.18 + (index % 2) * 0.13, 0.14);
    leaf.rotation.z = (index - 1) * 0.6;
    group.add(leaf);
  }
  for (let index = 0; index < 2; index += 1) {
    const cinnamon = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.48, 12), cinnamonMaterial);
    cinnamon.rotation.z = Math.PI / 2 + (index ? 0.18 : -0.12);
    cinnamon.position.set(0.05, 0.04 + index * 0.12, 0.18);
    group.add(cinnamon);
  }
  for (let index = 0; index < 3; index += 1) {
    const pod = new THREE.Mesh(new THREE.SphereGeometry(0.095, 16, 12), spiceMaterial);
    pod.scale.set(1.35, 0.72, 0.8);
    pod.rotation.z = index * 0.6;
    pod.position.set(-0.28 + index * 0.22, -0.12, 0.23);
    group.add(pod);
  }
  group.scale.setScalar(0.001);
  group.position.set(0.25, 1.2, 0.45);
  scene.add(group);
  return group;
}

function initRitualScene(THREE, gsap, ScrollTrigger) {
  const host = document.querySelector("#ritual-3d-container");
  const mount = document.querySelector("#ritual-3d-canvas-root");
  const fallback = host?.querySelector(".ritual-fallback-objects");
  if (!host || !mount || !fallback) return;
  try {
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 28);
    camera.position.set(0, 0.12, 6.25);
    camera.userData.scene = scene;
    const renderer = makeRenderer(THREE, mount, coarsePointer ? 1.05 : 1.35);
    addLights(THREE, scene);
    const kettle = createKettle(THREE, scene);
    const cup = createTeaCup(THREE, scene);
    cup.position.set(0.95, -0.38, 0.18);
    cup.scale.setScalar(0.78);
    cup.userData.teaSurface.material.color.set(0x6b8248);
    const ingredients = createChaiIngredients(THREE, scene);
    const streamCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.25, 0.53, 0.16),
      new THREE.Vector3(0.03, 0.27, 0.16),
      new THREE.Vector3(0.42, 0.02, 0.17),
      new THREE.Vector3(0.77, -0.08, 0.17),
    ]);
    const steamMaterial = new THREE.MeshBasicMaterial({ color: 0xc99b5f, transparent: true, opacity: 0 });
    const stream = new THREE.TubeGeometry(curve, 32, 0.022, 8, false), streamMaterial;
    scene.add(stream);

    const render = () => renderer.render(scene, camera);
    const resize = () => resizeScene(renderer, camera, mount, 6.25);
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(mount);
    resize();
    render();
    activateSceneHost(host, fallback);

    const steamTweens = makeCupSteamTweens(gsap, cup);
    const cupDrift = gsap.to(cup.position, { y: cup.position.y + 0.035, duration: 3.6, repeat: -1, yoyo: true, ease: "sine.inOut", paused: true });
    const teaColors = [new THREE.Color(0x6b8248), new THREE.Color(0x70452c), new THREE.Color(0xa17a50), new THREE.Color(0x805134)];
    const setSceneStep = (step) => {
      const targetColor = teaColors[step] || teaColors[0];
      gsap.to(cup.userData.teaSurface.material.color, { r: targetColor.r, g: targetColor.g, b: targetColor.b, duration: 0.9, ease: "power2.inOut" });
      gsap.to(kettle.rotation, { z: step === 3 ? -0.3 : 0, duration: 0.75, ease: "power2.inOut" });
      gsap.to(streamMaterial, { opacity: step === 3 ? 0.82 : 0, duration: 0.65, ease: "power1.inOut" });
      if (step === 0) {
        gsap.to(ingredients.scale, { x: 0.001, y: 0.001, z: 0.001, duration: 0.3, ease: "power1.out" });
        gsap.to(ingredients.position, { x: 0.25, y: 1.2, z: 0.45, duration: 0.3 });
      } else {
        const target = step >= 2 ? { x: 0.86, y: -0.02, z: 0.62 } : { x: 0.3, y: 0.88, z: 0.5 };
        if (step === 1 && ingredients.scale.x < 0.01) ingredients.position.set(0.24, 1.22, 0.56);
        gsap.to(ingredients.scale, { x: 1, y: 1, z: 1, duration: 0.62, ease: "back.out(1.2)" });
        gsap.to(ingredients.position, { ...target, duration: step >= 2 ? 0.8 : 0.9, ease: "power2.inOut" });
      }
    };
    setSceneStep(Number(host.dataset.ritualStep || 0));
    window.addEventListener("atelier:ritualstep", (event) => setSceneStep(event.detail.step));
    watchSceneVisibility(host, gsap, render, (visible) => {
      const animate = visible && !motionPreference.matches;
      steamTweens.forEach((tween) => animate ? tween.play() : tween.pause());
      if (animate) cupDrift.play();
      else cupDrift.pause();
    });
    if (!motionPreference.matches) {
      ScrollTrigger.create({
        trigger: host,
        start: "top bottom",
        end: "bottom top",
        scrub: 1,
        onUpdate: ({ progress }) => { camera.position.x = (progress - 0.5) * 0.22; },
      });
    }
    renderer.domElement.addEventListener("webglcontextlost", (event) => {
      event.preventDefault();
      restoreSceneHost(host, fallback);
    });
    renderer.domElement.addEventListener("webglcontextrestored", () => {
      resize();
      render();
      activateSceneHost(host, fallback);
    });
  } catch (error) {
    console.error("Chai ritual scene could not render; the illustration and step controls remain available.", error);
    restoreSceneHost(host, fallback);
  }
}

function initScrollReveals(gsap, ScrollTrigger) {
  if (motionPreference.matches) return;
  const blocks = [
    { trigger: ".hero", targets: ".hero-copy-wrap > *" },
    { trigger: "#origin", targets: "#origin .origin-copy > *" },
    { trigger: "#story", targets: "#story .craft-copy > *" },
    { trigger: "#collection", targets: "#collection .section-heading > *" },
    { trigger: "#journal", targets: "#journal > *" },
  ];
  blocks.forEach(({ trigger, targets }) => {
    const section = document.querySelector(trigger);
    const elements = section ? section.querySelectorAll(targets) : [];
    if (!elements.length) return;
    gsap.fromTo(elements,
      { autoAlpha: 0, y: 22 },
      {
        autoAlpha: 1,
        y: 0,
        duration: 0.85,
        stagger: 0.075,
        ease: "power2.out",
        scrollTrigger: { trigger: section, start: "top 79%", toggleActions: "play none none reverse" },
      },
    );
  });

  const cards = document.querySelectorAll(".product-card");
  if (cards.length) {
    gsap.fromTo(cards,
      { autoAlpha: 0, y: 28 },
      {
        autoAlpha: 1,
        y: 0,
        duration: 0.8,
        stagger: 0.11,
        ease: "power2.out",
        scrollTrigger: { trigger: ".product-grid", start: "top 82%", toggleActions: "play none none reverse" },
      },
    );
  }
  ScrollTrigger.refresh();
}

async function initializeAtelier() {
  const loader = document.createElement("div");
  loader.className = "experience-loader";
  loader.setAttribute("aria-hidden", "true");
  document.body.appendChild(loader);
  try {
    const [THREE, gsapModule, scrollTriggerModule] = await Promise.all([
      import(THREE_URL),
      import(GSAP_URL),
      import(SCROLL_TRIGGER_URL),
    ]);
    const gsap = getGsap(gsapModule);
    const ScrollTrigger = scrollTriggerModule.ScrollTrigger
      || scrollTriggerModule.default?.ScrollTrigger
      || scrollTriggerModule.default;
    if (!gsap || !ScrollTrigger) throw new Error("GSAP or ScrollTrigger did not load correctly.");
    gsap.registerPlugin(ScrollTrigger);
    if (motionPreference.matches) loader.remove();
    else gsap.to(loader, { scaleX: 1, duration: 0.48, ease: "power2.out" });

    initScrollReveals(gsap, ScrollTrigger);
    initHero(THREE, gsap, ScrollTrigger);
    initOrigin(THREE, gsap, ScrollTrigger);
    initStoryLeaves(THREE, gsap, ScrollTrigger);
    initProductInteractions(THREE, gsap);
    initBlendScene(THREE, gsap);
    initRitualScene(THREE, gsap, ScrollTrigger);
    if (loader.isConnected) {
      if (motionPreference.matches) loader.remove();
      else gsap.to(loader, { autoAlpha: 0, duration: 0.55, delay: 0.3, ease: "power1.out", onComplete: () => loader.remove() });
    }
  } catch (error) {
    // All original HTML fallbacks stay visible when a CDN import or WebGL setup fails.
    console.error("Atelier Tea motion scenes could not be loaded; static content remains usable.", error);
    loader.remove();
  }
}

// Keep the collection selector, chai steps, and shopping bag usable even if
// the optional Three.js and GSAP CDN modules are unavailable.
initCart();
initBlendControls();
initRitualControls();
initializeAtelier();

// ProtoForge site: the hero shows the product itself.
// A flat "photo" of the object (its silhouette, in glowing points) lifts off the page into 3D,
// becomes a wireframe, then a solid metal model, then dissolves back. Loops.
import * as THREE from 'three';
import { MeshSurfaceSampler } from 'three/addons/math/MeshSurfaceSampler.js';

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- page effects (no WebGL needed) ----------
const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.15 });
document.querySelectorAll('.reveal').forEach((el, i) => { el.style.transitionDelay = `${(i % 4) * 90}ms`; io.observe(el); });

const glow = document.querySelector('.cursor-glow');
addEventListener('pointermove', (e) => { glow.style.left = `${e.clientX}px`; glow.style.top = `${e.clientY}px`; }, { passive: true });

if (!reduced) {
  document.querySelectorAll('.tilt').forEach((el) => {
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      el.style.transform = `perspective(900px) rotateY(${x * 8}deg) rotateX(${-y * 8}deg) translateZ(0)`;
    });
    el.addEventListener('pointerleave', () => { el.style.transform = ''; });
  });
}

// ---------- hero scene ----------
const canvas = document.getElementById('forge');
const chips = [...document.querySelectorAll('.stages li')];
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
} catch {
  canvas.remove();
}

if (renderer) {
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
  camera.position.set(0, 0, 7);

  const rig = new THREE.Group();      // placement + mouse parallax
  const model = new THREE.Group();    // slow spin
  rig.add(model);
  scene.add(rig);

  // the object
  const solidGeo = new THREE.TorusKnotGeometry(1.05, 0.33, 260, 36, 2, 3);
  const wireGeo = new THREE.WireframeGeometry(new THREE.TorusKnotGeometry(1.05, 0.33, 96, 10, 2, 3));

  const solidMat = new THREE.MeshStandardMaterial({ color: 0xb9c6e8, metalness: 0.85, roughness: 0.28, transparent: true, opacity: 0 });
  const solid = new THREE.Mesh(solidGeo, solidMat);
  const wireMat = new THREE.LineBasicMaterial({ color: 0xa78bfa, transparent: true, opacity: 0 });
  const wire = new THREE.LineSegments(wireGeo, wireMat);
  model.add(solid, wire);

  scene.add(new THREE.HemisphereLight(0x8fb4ff, 0x120a2a, 1.2));
  const l1 = new THREE.PointLight(0x22d3ee, 60, 30); l1.position.set(4, 3, 4); scene.add(l1);
  const l2 = new THREE.PointLight(0x8b5cf6, 60, 30); l2.position.set(-4, -2, 3); scene.add(l2);
  const l3 = new THREE.DirectionalLight(0xffffff, 1.4); l3.position.set(0, 5, 6); scene.add(l3);

  // points: target = surface of the object, start = flat "photo" of it (its projection on the page)
  const N = innerWidth < 700 ? 4500 : 9000;
  const sampler = new MeshSurfaceSampler(solid).build();
  const target = new Float32Array(N * 3), flat = new Float32Array(N * 3), pos = new Float32Array(N * 3), col = new Float32Array(N * 3);
  const p = new THREE.Vector3(), c = new THREE.Color(), cyan = new THREE.Color(0x22d3ee), violet = new THREE.Color(0x8b5cf6);
  const delay = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    sampler.sample(p);
    target.set([p.x, p.y, p.z], i * 3);
    flat.set([p.x * 1.15, p.y * 1.15, 0], i * 3);
    c.copy(cyan).lerp(violet, (p.y + 1.4) / 2.8);
    col.set([c.r, c.g, c.b], i * 3);
    delay[i] = (p.x + 1.4) / 2.8 * 0.45; // lift off the page left to right
  }
  pos.set(flat);
  const ptsGeo = new THREE.BufferGeometry();
  ptsGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  ptsGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const ptsMat = new THREE.PointsMaterial({ size: 0.034, vertexColors: true, transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending });
  const points = new THREE.Points(ptsGeo, ptsMat);
  model.add(points);

  // the photo frame (only during the "photo" stage)
  const frameMat = new THREE.LineBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.6 });
  const frame = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(-2, -2, 0), new THREE.Vector3(2, -2, 0), new THREE.Vector3(2, 2, 0), new THREE.Vector3(-2, 2, 0)]), frameMat);
  model.add(frame);

  // layout
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    if (w > 860) { rig.position.set(1.55, -0.05, 0); rig.scale.setScalar(0.8); }
    else { rig.position.set(0, 1.45, 0); rig.scale.setScalar(0.55); }
  }
  addEventListener('resize', resize); resize();

  const mouse = { x: 0, y: 0 };
  addEventListener('pointermove', (e) => { mouse.x = e.clientX / innerWidth - 0.5; mouse.y = e.clientY / innerHeight - 0.5; }, { passive: true });

  // timeline (seconds): photo 0-1.6 | lift 1.6-4.2 | wire 4.2-6 | solid 6-9.6 | dissolve 9.6-12
  const LOOP = 12;
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const clamp = (v) => Math.min(1, Math.max(0, v));
  const band = (t, a, b) => clamp((t - a) / (b - a));
  let lastStage = -1, visible = true, angle = 0, prev = 0;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(canvas);

  const clock = new THREE.Clock();
  function frameAt(time) {
    const t = time % LOOP;
    const lift = t < 9.6 ? band(t, 1.6, 4.2) : 1 - band(t, 9.6, 11.6);
    const wireA = t < 9.6 ? band(t, 4.2, 5.2) * (1 - band(t, 7.2, 8.6) * 0.75) : 0.25 * (1 - band(t, 9.6, 10.4));
    const solidA = t < 9.6 ? band(t, 6, 7.4) : 1 - band(t, 9.6, 10.6);
    const ptsA = 1 - 0.85 * solidA;

    for (let i = 0; i < N; i++) {
      const k = ease(clamp((lift * 1.45) - delay[i]));
      const j = i * 3;
      const wave = (1 - k) * Math.sin(time * 2 + flat[j] * 2.2) * 0.04;
      pos[j] = flat[j] + (target[j] - flat[j]) * k;
      pos[j + 1] = flat[j + 1] + (target[j + 1] - flat[j + 1]) * k;
      pos[j + 2] = flat[j + 2] + (target[j + 2] - flat[j + 2]) * k + wave;
    }
    ptsGeo.attributes.position.needsUpdate = true;
    ptsMat.opacity = ptsA;
    wireMat.opacity = wireA * 0.55;
    solidMat.opacity = solidA;
    solid.visible = solidA > 0.01;
    frameMat.opacity = 0.6 * (1 - band(lift, 0, 0.35));

    // the photo faces the viewer; once it lifts, the object turns
    angle += Math.min(0.05, Math.max(0, time - prev)) * 0.35 * lift; prev = time;
    model.rotation.y = angle * lift;
    model.rotation.x = lift * 0.35;
    rig.rotation.y += (mouse.x * 0.5 - rig.rotation.y) * 0.05;
    rig.rotation.x += (mouse.y * 0.3 - rig.rotation.x) * 0.05;

    const stage = solidA > 0.5 ? 3 : wireA > 0.3 ? 2 : lift > 0.15 ? 1 : 0;
    if (stage !== lastStage) { chips.forEach((ch, i) => ch.classList.toggle('on', i === stage)); lastStage = stage; }
    renderer.render(scene, camera);
  }

  if (reduced) {
    frameAt(8); // a still of the finished solid
  } else {
    renderer.setAnimationLoop(() => { if (visible) frameAt(clock.getElapsedTime()); });
  }
}

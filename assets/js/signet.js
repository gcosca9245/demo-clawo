// clawo signet in space (Joseph Law reference) – three.js, lazy-loaded, with static fallback.
import * as THREE from './three.module.min.js';
import { RoomEnvironment } from './RoomEnvironment.js';

function signetShape() {
  // matches the SVG signet: ring R=1 / r=0.63, outer edge bitten by three circles (top right)
  const R = 1, r = 0.63;
  const bites = [[0.99, 0.89, 0.395], [0.57, 1.16, 0.222], [1.21, 0.44, 0.222]];
  const s = new THREE.Shape(), N = 720;
  for (let i = 0; i < N; i++) {
    const a = i / N * Math.PI * 2, ux = Math.cos(a), uy = Math.sin(a);
    let p = R, moved = true, guard = 0;
    while (moved && guard++ < 8) {
      moved = false;
      for (const [cx, cy, rc] of bites) {
        const x = p * ux - cx, y = p * uy - cy;
        if (x * x + y * y < rc * rc - 1e-9) {
          const uc = ux * cx + uy * cy, disc = uc * uc - (cx * cx + cy * cy) + rc * rc;
          p = Math.max(r + 0.08, uc - Math.sqrt(Math.max(disc, 0))); moved = true;
        }
      }
    }
    if (i === 0) s.moveTo(p * ux, p * uy); else s.lineTo(p * ux, p * uy);
  }
  const hole = new THREE.Path(); hole.absarc(0, 0, r, 0, Math.PI * 2, true);
  s.holes.push(hole);
  return s;
}

export function init(canvas, stage, opts) {
  opts = opts || {};
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!opts.still });
  const dpr = opts.still ? 1 : Math.min(window.devicePixelRatio || 1, innerWidth < 821 ? 1.5 : 1.75);
  renderer.setPixelRatio(dpr);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentRotation = new THREE.Euler(0.4, 1.1, 0);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  camera.position.set(0, 0, 7.2);

  const geo = new THREE.ExtrudeGeometry(signetShape(), { depth: 0.46, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.04, bevelSegments: 5, curveSegments: 64 });
  geo.center();
  const mat = new THREE.MeshPhysicalMaterial({ color: 0xc0623a, metalness: 0.9, roughness: 0.34, clearcoat: 1, clearcoatRoughness: 0.12, envMapIntensity: 1.25, sheen: 0.4, sheenColor: new THREE.Color(0xf0d7b8) });
  const mesh = new THREE.Mesh(geo, mat);
  const group = new THREE.Group(); group.add(mesh); scene.add(group);

  const key = new THREE.DirectionalLight(0xfff1dd, 2.6); key.position.set(-4, 5, 4);
  const fill = new THREE.PointLight(0xffc89a, 6, 12); fill.position.set(2.5, 1.5, 3); scene.add(fill); scene.add(key);
  const rim = new THREE.DirectionalLight(0x9fd0bd, 1.6); rim.position.set(4, -2, -3); scene.add(rim);

  // soft floor shadow (blob) for "object in space"
  const sh = document.createElement('canvas'); sh.width = sh.height = 128;
  const g = sh.getContext('2d'); const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64); grd.addColorStop(0, 'rgba(0,0,0,.55)'); grd.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.9), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sh), transparent: true, depthWrite: false }));
  shadow.position.set(0, -1.75, -0.4); scene.add(shadow);

  // dust motes
  const N = 160, pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { pos[i * 3] = (Math.random() - .5) * 7; pos[i * 3 + 1] = (Math.random() - .5) * 6; pos[i * 3 + 2] = (Math.random() - .5) * 4 - 1; }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const motes = new THREE.Points(pg, new THREE.PointsMaterial({ color: 0xe8d9c4, size: 0.018, transparent: true, opacity: 0.5, depthWrite: false }));
  scene.add(motes);

  let w = 0, h = 0;
  const resize = () => { const r = canvas.getBoundingClientRect(); w = r.width; h = r.height; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); camera.position.z = w / h < 0.85 ? 8.2 : 7.2; };
  resize(); addEventListener('resize', resize);

  let tx = 0, ty = 0, cx = 0, cy = 0, scrollP = 0, visible = true, t0 = performance.now();
  stage.addEventListener('pointermove', e => { const r = stage.getBoundingClientRect(); tx = ((e.clientX - r.left) / r.width - .5); ty = ((e.clientY - r.top) / r.height - .5); });
  stage.addEventListener('pointerleave', () => { tx = ty = 0; });
  new IntersectionObserver(es => { visible = es[0].isIntersecting; }, { rootMargin: '100px' }).observe(stage);
  const onScroll = () => { const r = stage.getBoundingClientRect(); scrollP = Math.max(-1, Math.min(1, (r.top + r.height / 2 - innerHeight / 2) / innerHeight)); };
  addEventListener('scroll', onScroll, { passive: true }); if (!opts.still) onScroll();

  let first = true, frames = 0, slow = 0, last = 0, dead = false;
  const giveUp = () => { // low-GPU guard: keep the static render
    dead = true; canvas.classList.remove('is-on'); stage.classList.remove('gl-on');
    setTimeout(() => { renderer.dispose(); renderer.forceContextLoss(); }, 1300);
  };
  const loop = (now) => {
    if (dead) return;
    if (!opts.still) requestAnimationFrame(loop);
    if (!visible && !opts.still) return;
    if (last && !opts.still && !document.hidden) { if (now - last > 50) slow++; if (++frames === 45 && slow > 22) return giveUp(); }
    last = now;
    const t = opts.still ? 2.2 : (performance.now() - t0) / 1000;
    cx += (tx - cx) * 0.06; cy += (ty - cy) * 0.06;
    group.rotation.y = -0.8 + Math.sin(t * 0.35) * 0.45 + cx * 0.9 + scrollP * 0.9;
    group.rotation.x = 0.22 + cy * 0.5 + Math.sin(t * 0.5) * 0.05;
    group.position.y = Math.sin(t * 0.8) * 0.06 + 0.05;
    shadow.scale.x = 1 - Math.sin(t * 0.8) * 0.05;
    motes.rotation.y = t * 0.02;
    renderer.render(scene, camera);
    if (first) { first = false; canvas.classList.add('is-on'); stage.classList.add('gl-on'); }
  };
  if (opts.still) { tx = .12; cx = .12; ty = -.05; cy = -.05; loop(0); } else requestAnimationFrame(loop);
  return { renderer };
}

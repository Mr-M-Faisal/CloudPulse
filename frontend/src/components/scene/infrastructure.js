import {
  ACESFilmicToneMapping, AdditiveBlending, AmbientLight, BoxGeometry, BufferGeometry, CircleGeometry,
  ConeGeometry, DirectionalLight, DoubleSide, EdgesGeometry, Float32BufferAttribute, Group,
  IcosahedronGeometry, InstancedMesh, LineBasicMaterial, LineSegments, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  OrthographicCamera, Points, PointsMaterial, Scene, SphereGeometry, TorusGeometry, WebGLRenderer,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const violet = 0x9b8cff;
const mint = 0x48ffd2;
const blue = 0x4bbfff;

function buildHologram() {
  const globe = new Group();
  const radius = 0.94;
  const positions = [];
  for (let row = 1; row < 38; row++) {
    const latitude = Math.PI * row / 38;
    const count = Math.round(76 * Math.sin(latitude));
    for (let column = 0; column < count; column++) {
      const longitude = 2 * Math.PI * (column + (row % 2) / 2) / count;
      const x = Math.sin(latitude) * Math.cos(longitude);
      const y = Math.cos(latitude);
      const z = Math.sin(latitude) * Math.sin(longitude);
      if (Math.sin(4 * x + 3 * z) + Math.cos(5 * y - 2 * x) > -0.28) {
        positions.push(radius * x, radius * y, radius * z);
      }
    }
  }
  const dots = new BufferGeometry();
  dots.setAttribute("position", new Float32BufferAttribute(positions, 3));
  globe.add(new Points(dots, new PointsMaterial({ color: mint, size: 2, sizeAttenuation: false })));
  globe.add(new Mesh(new SphereGeometry(radius * 0.97, 40, 24),
    new MeshBasicMaterial({ color: 0x092f39, transparent: true, opacity: 0.82 })));
  const lattice = new IcosahedronGeometry(radius * 1.035, 1);
  const edges = new EdgesGeometry(lattice);
  lattice.dispose();
  globe.add(new LineSegments(edges, new LineBasicMaterial({ color: blue, transparent: true, opacity: 0.27 })));
  const orbit = new Mesh(new TorusGeometry(1.19, 0.014, 6, 96),
    new MeshBasicMaterial({ color: mint }));
  orbit.rotation.set(0.99, 0.14, -0.5);
  globe.add(orbit);
  return globe;
}

function buildInfrastructure() {
  const orbit = new Group();
  const rack = new Group();
  orbit.add(rack);

  const shell = new MeshStandardMaterial({ color: 0x142b37, metalness: 0.4, roughness: 0.38 });
  const lid = new MeshStandardMaterial({ color: 0x35616a, metalness: 0.42, roughness: 0.34 });
  const inset = new MeshStandardMaterial({ color: 0x14132e, roughness: 0.62 });
  const rim = new MeshStandardMaterial({ color: 0x66b6b6, metalness: 0.23, roughness: 0.32 });
  const accents = [violet, blue, mint].map((color) => new MeshBasicMaterial({ color }));

  function box(parent, size, position, material, radius = 0) {
    const geometry = radius ? new RoundedBoxGeometry(...size, 2, radius) : new BoxGeometry(...size);
    const mesh = new Mesh(geometry, material);
    mesh.position.set(...position);
    parent.add(mesh);
  }

  // A stack of compute modules, separated by perimeter lights.
  box(rack, [5.0, 0.25, 4.08], [0, -0.14, 0], shell, 0.10);
  box(rack, [5.06, 0.045, 4.12], [0, 0.01, 0], accents[0], 0.02);
  box(rack, [4.88, 0.17, 3.97], [0, 0.10, 0], lid, 0.08);
  const layers = [];
  for (let index = 0; index < 3; index++) {
    const layer = new Group();
    layers.push(layer);
    rack.add(layer);
    box(layer, [4.02, 0.52, 3.12], [0, 0, 0], shell, 0.10);
    box(layer, [4.04, 0.045, 3.14], [0, 0.22, 0], accents[index], 0.02);
    box(layer, [3.93, 0.11, 3.04], [0, 0.28, 0], lid, 0.05);
    box(layer, [3.52, 0.29, 0.045], [0, -0.03, 1.56], inset, 0.018);
    box(layer, [0.78, 0.065, 0.018], [-1.13, -0.015, 1.587], accents[index], 0.008);

    const ports = new InstancedMesh(new BoxGeometry(0.12, 0.038, 0.02), rim, 6);
    const vents = new InstancedMesh(new BoxGeometry(0.022, 0.15, 0.125), inset, 6);
    const offset = new Matrix4();
    for (let slot = 0; slot < ports.count; slot++) {
      ports.setMatrixAt(slot, offset.makeTranslation(-0.13 + slot * 0.21, -0.06, 1.586));
      vents.setMatrixAt(slot, offset.makeTranslation(2.015, -0.024, 0.95 - slot * 0.23));
    }
    layer.add(ports, vents);
    box(layer, [0.095, 0.067, 0.025], [1.45, -0.015, 1.589], accents[2]);
  }

  const signal = new Group();
  signal.position.y = 0.42;
  layers[2].add(signal);
  const halo = new Mesh(new TorusGeometry(0.94, 0.021, 10, 64), accents[0]);
  halo.rotation.x = Math.PI / 2;
  signal.add(halo);
  box(signal, [1.3, 0.19, 1.3], [0, 0.04, 0], rim, 0.09);
  box(signal, [1.21, 0.09, 1.21], [0, 0.16, 0], inset, 0.04);

  const projection = new Mesh(new ConeGeometry(0.73, 0.92, 48, 1, true), new MeshBasicMaterial({
    color: mint, transparent: true, opacity: 0.1, depthWrite: false, side: DoubleSide, blending: AdditiveBlending,
  }));
  projection.position.y = 0.64;
  projection.rotation.z = Math.PI;
  signal.add(projection);
  const globe = buildHologram();
  globe.position.y = 1.61;
  signal.add(globe);

  const ringMaterials = [0x7663d0, 0x478dab].map((color) =>
    new MeshBasicMaterial({ color, transparent: true, opacity: 0.57 }),
  );
  for (const [index, radius] of [3.34, 3.83].entries()) {
    const ring = new Mesh(new TorusGeometry(radius, 0.011, 8, 96), ringMaterials[index]);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -0.31;
    orbit.add(ring);
  }
  for (const [index, angle] of [0.23, 2.07, 3.56, 4.63].entries()) {
    const point = new Mesh(new SphereGeometry(index === 1 ? 0.105 : 0.072, 16, 12), accents[index % accents.length]);
    const radius = index % 2 ? 3.83 : 3.34;
    point.position.set(Math.cos(angle) * radius, -0.29, Math.sin(angle) * radius);
    orbit.add(point);
  }

  const shadow = new Mesh(new CircleGeometry(3.06, 48), new MeshBasicMaterial({
    color: 0x080716, transparent: true, opacity: 0.37, depthWrite: false,
  }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = -0.33;
  orbit.add(shadow);
  function setSeparation(amount) {
    layers.forEach((layer, index) => {
      layer.position.y = 0.55 + index * 0.64 + (index + 1) * amount * 0.30;
    });
  }
  setSeparation(0);
  return { stage: orbit, setSeparation };
}

export function mountInfrastructure(canvas, { context, quality, onContextLost, onContextRestored, onSlow }) {
  if (!context) return null;

  const renderer = new WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  const ratios = [1, 1.35, 1.75];
  let slowFrames = 0;
  function applyQuality() {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, ratios[quality]));
  }
  applyQuality();
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.34;
  renderer.setClearColor(0x000000, 0);

  const scene = new Scene();
  const camera = new OrthographicCamera();
  camera.position.set(8, 6.1, 9.15);
  camera.lookAt(0, 1.75, 0);
  const { stage, setSeparation } = buildInfrastructure();
  let separation = 0;
  let targetSeparation = 0;
  let turn = 0;
  let spinning = false;
  let dragging = false;
  let visible = false;
  let previousTime = null;
  let scrollingUntil = 0;
  function onScroll() {
    if (visible) scrollingUntil = performance.now() + 120;
  }
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  let frame = 0;
  stage.rotation.y = -0.13;
  scene.add(stage, new AmbientLight(0xe8e1ff, 1.6));
  const key = new DirectionalLight(0xdbcfff, 3.15);
  key.position.set(2.5, 8, 4);
  const fill = new DirectionalLight(0x5bc7ff, 2.1);
  fill.position.set(-5, 1.5, -3);
  scene.add(key, fill);

  function draw() {
    if (!context.isContextLost()) renderer.render(scene, camera);
  }

  function resize() {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || !height) return;
    const aspect = width / height;
    const halfHeight = Math.max(3.60, 3.96 / aspect);
    camera.left = -halfHeight * aspect;
    camera.right = halfHeight * aspect;
    camera.top = halfHeight;
    camera.bottom = -halfHeight;
    camera.near = 0.1;
    camera.far = 60;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    draw();
  }

  function schedule() {
    if (!visible || document.hidden || context.isContextLost() || frame) return;
    frame = requestAnimationFrame(animate);
  }

  function animate(time) {
    frame = 0;
    if (!visible || document.hidden || context.isContextLost()) return;
    // Only sustained slow rotation can lower quality. Exclude user gestures and scrolling.
    const elapsed = previousTime === null ? 0 : time - previousTime;
    if (spinning && !dragging && !turn && time >= scrollingUntil && separation === targetSeparation) {
      slowFrames = elapsed > (quality ? 55 : 110) ? slowFrames + 1 : 0;
      if (slowFrames >= 24) {
        if (!quality) return onSlow();
        quality--;
        slowFrames = 0;
        applyQuality();
      }
    }
    // Leave time for page compositing while scrolling. Preserve elapsed rotation time.
    if (previousTime !== null && elapsed < (time < scrollingUntil ? 48 : [40, 30, 15][quality]) &&
        spinning && !dragging && !turn && separation === targetSeparation) {
      schedule();
      return;
    }
    const seconds = previousTime === null ? 0 : Math.min((time - previousTime) / 1000, 0.08);
    previousTime = time;
    const ease = reduced.matches ? 1 : 1 - Math.exp(-15 * seconds);
    if (spinning && !dragging) stage.rotation.y += seconds * Math.PI / 14;
    if (turn) {
      const step = Math.abs(turn) < 0.001 ? turn : turn * ease;
      stage.rotation.y += step;
      turn -= step;
    }
    if (separation !== targetSeparation) {
      separation += (targetSeparation - separation) * ease;
      if (Math.abs(targetSeparation - separation) < 0.001) separation = targetSeparation;
      setSeparation(separation);
      camera.lookAt(0, 1.75 + separation * 0.55, 0);
    }
    draw();
    if ((spinning && !dragging) || turn || separation !== targetSeparation) schedule();
    else previousTime = null;
  }

  function resume() {
    previousTime = null;
    slowFrames = 0;
    if (!visible || document.hidden) {
      cancelAnimationFrame(frame);
      frame = 0;
      return;
    }
    schedule();
  }

  const visibility = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    resume();
  });
  visibility.observe(canvas);
  window.addEventListener("scroll", onScroll, { passive: true });
  document.addEventListener("visibilitychange", resume);
  canvas.addEventListener("webglcontextrestored", resume);
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  canvas.addEventListener("webglcontextlost", onContextLost);
  canvas.addEventListener("webglcontextrestored", onContextRestored);
  resize();

  return {
    expand(expanded) {
      targetSeparation = expanded ? 1 : 0;
      schedule();
    },
    spin(enabled) {
      spinning = enabled;
      schedule();
    },
    drag(active) {
      dragging = active;
      if (active) turn = 0;
      schedule();
    },
    rotate(amount) {
      if (dragging) stage.rotation.y += amount;
      else turn += amount;
      schedule();
    },
    reset() {
      const delta = -0.13 - stage.rotation.y;
      turn = Math.atan2(Math.sin(delta), Math.cos(delta));
      schedule();
    },
    resize,
    dispose() {
      cancelAnimationFrame(frame);
      visibility.disconnect();
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("visibilitychange", resume);
      canvas.removeEventListener("webglcontextrestored", resume);
      observer.disconnect();
      canvas.removeEventListener("webglcontextlost", onContextLost);
      canvas.removeEventListener("webglcontextrestored", onContextRestored);
      const geometries = new Set();
      const materials = new Set();
      stage.traverse((object) => {
        if (object.isInstancedMesh) object.dispose();
        if (object.geometry) geometries.add(object.geometry);
        if (object.material) materials.add(object.material);
      });
      for (const geometry of geometries) geometry.dispose();
      for (const material of materials) material.dispose();
      renderer.dispose();
    },
  };
}

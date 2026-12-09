import {
  ACESFilmicToneMapping, AmbientLight, BoxGeometry, BufferGeometry, CircleGeometry,
  DirectionalLight, Group, Line, LineBasicMaterial, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  OrthographicCamera, Scene, SphereGeometry, TorusGeometry, Vector3, WebGLRenderer,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const violet = 0xa187ff;
const mint = 0x65f7df;
const blue = 0x6ca9ff;

function buildInfrastructure() {
  const orbit = new Group();
  const rack = new Group();
  orbit.add(rack);

  const shell = new MeshStandardMaterial({ color: 0x252146, metalness: 0.4, roughness: 0.38 });
  const lid = new MeshStandardMaterial({ color: 0x4c4187, metalness: 0.42, roughness: 0.37 });
  const inset = new MeshStandardMaterial({ color: 0x14132e, roughness: 0.62 });
  const rim = new MeshStandardMaterial({ color: 0x8370ec, metalness: 0.15, roughness: 0.32 });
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
  for (const [index, y] of [0.74, 1.54, 2.34].entries()) {
    box(rack, [4.02, 0.52, 3.12], [0, y, 0], shell, 0.10);
    box(rack, [4.04, 0.045, 3.14], [0, y + 0.22, 0], index === 2 ? accents[0] : rim, 0.02);
    box(rack, [3.93, 0.11, 3.04], [0, y + 0.28, 0], lid, 0.05);
    box(rack, [3.52, 0.29, 0.045], [0, y - 0.03, 1.56], inset, 0.018);
    box(rack, [0.78, 0.065, 0.018], [-1.13, y - 0.015, 1.587], accents[index], 0.008);

    for (let slot = 0; slot < 6; slot++) {
      box(rack, [0.12, 0.038, 0.02], [-0.13 + slot * 0.21, y - 0.06, 1.586], rim);
      box(rack, [0.022, 0.15, 0.125], [2.015, y - 0.024, 0.95 - slot * 0.23], inset);
    }
    box(rack, [0.095, 0.067, 0.025], [1.45, y - 0.015, 1.589], accents[2]);
  }

  const signal = new Group();
  signal.position.set(0, 3.48, 0);
  rack.add(signal);
  const halo = new Mesh(new TorusGeometry(0.94, 0.021, 10, 64), accents[0]);
  halo.rotation.x = Math.PI / 2;
  signal.add(halo);
  box(signal, [1.3, 0.19, 1.3], [0, 0.04, 0], rim, 0.09);
  box(signal, [1.21, 0.09, 1.21], [0, 0.16, 0], inset, 0.04);

  const pulse = [
    [-0.46, 0.23, 0], [-0.25, 0.23, 0], [-0.13, 0.23, -0.29],
    [0.03, 0.23, 0.33], [0.16, 0.23, -0.14], [0.24, 0.23, 0], [0.46, 0.23, 0],
  ].map((point) => new Vector3(...point));
  const pulseGeometry = new BufferGeometry().setFromPoints(pulse);
  signal.add(new Line(pulseGeometry, new LineBasicMaterial({ color: mint })));
  for (const point of pulse) {
    const pixel = new Mesh(new SphereGeometry(0.027, 10, 8), accents[2]);
    pixel.position.copy(point);
    signal.add(pixel);
  }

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
  return orbit;
}

export function mountInfrastructure(canvas, { onContextLost, onContextRestored }) {
  const context = canvas.getContext("webgl2", { alpha: true, antialias: true });
  if (!context) return null;

  const renderer = new WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.34;
  renderer.setClearColor(0x000000, 0);

  const scene = new Scene();
  const camera = new OrthographicCamera();
  camera.position.set(8, 6.1, 9.15);
  camera.lookAt(0, 1.13, 0);
  const stage = buildInfrastructure();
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
    const halfHeight = Math.max(3.50, 3.94 / aspect);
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

  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  canvas.addEventListener("webglcontextlost", onContextLost);
  canvas.addEventListener("webglcontextrestored", onContextRestored);
  resize();

  return {
    rotate(amount) {
      stage.rotation.y += amount;
      draw();
    },
    reset() {
      stage.rotation.y = -0.13;
      draw();
    },
    resize,
    dispose() {
      observer.disconnect();
      canvas.removeEventListener("webglcontextlost", onContextLost);
      canvas.removeEventListener("webglcontextrestored", onContextRestored);
      const geometries = new Set();
      const materials = new Set();
      stage.traverse((object) => {
        if (object.geometry) geometries.add(object.geometry);
        if (object.material) materials.add(object.material);
      });
      for (const geometry of geometries) geometry.dispose();
      for (const material of materials) material.dispose();
      renderer.dispose();
    },
  };
}

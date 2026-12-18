import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { reflectionFloor } from './warehouse-floor.js';
import { surfacePass } from './surface-pass.js';

function projectedModelBounds(root, camera) {
  const bounds = new THREE.Box2();
  const projection = new THREE.Matrix4();
  const point = new THREE.Vector2();

  root.traverseVisible((object) => {
    if (!object.isMesh) return;
    projection.multiplyMatrices(camera.matrixWorldInverse, object.matrixWorld);
    const m = projection.elements;
    function include(x, y, z) {
      point.set(m[0] * x + m[4] * y + m[8] * z + m[12],
        m[1] * x + m[5] * y + m[9] * z + m[13]);
      bounds.expandByPoint(point);
    }
    if (object.isInstancedMesh) {
      object.computeBoundingBox();
      const { min, max } = object.boundingBox;
      for (const x of [min.x, max.x]) for (const y of [min.y, max.y]) for (const z of [min.z, max.z]) {
        include(x, y, z);
      }
    } else {
      const vertices = object.geometry.getAttribute('position');
      for (let i = 0; i < vertices.count; i++) {
        include(vertices.getX(i), vertices.getY(i), vertices.getZ(i));
      }
    }
  });

  return bounds;
}

export function createViewport(card, direction) {
  const panorama = card.dataset.zone === 'overview';
  const stage = card.querySelector('.viewport');
  const canvas = stage.querySelector('canvas');
  const scene = new THREE.Scene();
  scene.name = card.dataset.zone + '-scene';

  const root = new THREE.Group();
  root.name = card.dataset.zone + '-local-origin';
  scene.add(root);

  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 2000);
  camera.name = card.dataset.zone + '-camera';
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const exposure = { warehouse: .835, hotpress: .85, prep: 1.08, overview: .85 };
  renderer.toneMappingExposure = exposure[card.dataset.zone];
  const render = renderer.extensions.has('EXT_color_buffer_float')
    ? surfacePass(renderer, scene, camera)
    : () => renderer.render(scene, camera);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  for (const panel of room.children) {
    if (panel.isPointLight) panel.intensity = 140;
    if (panel.material?.isMeshStandardMaterial) panel.material.color.setHex(0x183868);
    if (panel.material?.isMeshLambertMaterial) panel.material.emissiveIntensity *= .28;
  }
  const softboxes = [
    [0, 14, -9, 22, 3, 7, 13, 24],
    [-11, 9, -4, 1.9, 17, 8, 14, 21],
    [10, 10, 7, 15, 2.5, 3.4, 5.3, 8.4],
    [-10, 2, 8, 2, 7, 1.3, 3.4, 6.7],
    [12, 3, 2, 1.3, 14, 3, 7, 13],
    [-8, 4, 12, 8, 1.3, 4, 7, 10],
    [-4, 1, -11, 18, 2, .5, 2, 5],
    [-4, 15, 7, 20, 6, 3, 4, 5],
    [1, .5, 13, 16, .9, .3, 1.1, 2.5],
  ];
  for (const [left, height, depth, width, size, red, green, blue] of softboxes) {
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(width, size),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(red, green, blue), side: THREE.DoubleSide }));
    strip.position.set(left, height, depth);
    strip.lookAt(0, 3.5, 0);
    room.add(strip);
  }
  const environment = pmrem.fromScene(room, .018, .1, 100, { size: 128 });
  scene.environment = environment.texture;
  scene.environmentIntensity = .51;
  room.dispose();
  pmrem.dispose();

  scene.add(new THREE.HemisphereLight(0x83cfff, 0x21456d, .62));
  const key = new THREE.DirectionalLight(0xcbe6ff, 2.8);
  key.position.set(-370, 740, 530);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -360, right: 360, top: 340, bottom: -340, near: 450, far: 1500 });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.bias = -0.00045;
  key.shadow.normalBias = .55;
  key.shadow.radius = 2;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x74ccff, 3.65);
  rim.position.set(panorama ? 4 : 2, 3, -4);
  scene.add(rim);
  const fill = new THREE.DirectionalLight(0x48aeff, 1.45);
  fill.position.set(5, 1, 2);
  scene.add(fill);

  const accents = {
    warehouse: [[-107, 30, 187], [72, 166, -33], [205, 82, 20], [127, 51, 9, 0xffa438]],
    hotpress: [[-224, 39, 89], [40, 154, -90], [174, 17, 118], [-78, 143, 109]],
    prep: [[-172, 87, 62], [18, 111, -49], [118, 37, 84]],
    overview: [[-148, 33, 39, 0xff761e], [-72, 25, 79, 0xff9244], [96, 34, 35, 0x22ffec], [153, 80, -92]],
  };
  for (const [left, height, depth, color = 0x69caff] of accents[card.dataset.zone]) {
    const accent = new THREE.PointLight(color, panorama ? 2200 : 13200, 215, 2);
    accent.position.set(left, height, depth);
    scene.add(accent);
  }

  const controls = new OrbitControls(camera, canvas);
  controls.enablePan = false;
  controls.enableDamping = false;
  controls.minPolarAngle = .38;
  controls.maxPolarAngle = Math.PI / 2 - .035;
  controls.minZoom = .7;
  controls.maxZoom = 4;
  controls.zoomSpeed = .82;

  const status = stage.querySelector('.scene-status');
  const initialDirection = new THREE.Vector3(...direction).normalize();
  const home = new THREE.Vector3();
  let renderJob;
  let frameSize;
  let motion;
  let elapsed = 0;
  let lastStep;
  let inView = true;
  let redraw = false;

  function canAnimate() {
    return motion && inView && !document.hidden;
  }

  function schedule() {
    if (renderJob !== undefined) return;
    renderJob = requestAnimationFrame((timestamp) => {
      renderJob = undefined;
      if (!stage.clientWidth || !stage.clientHeight) return;
      if (canAnimate()) {
        const delta = lastStep === undefined ? 0 : timestamp - lastStep;
        if (lastStep === undefined || delta >= 1000 / 31) {
          elapsed += Math.min(delta / 1000, .15);
          lastStep = timestamp;
          motion.update(elapsed);
          redraw = true;
        }
        schedule();
      } else {
        lastStep = undefined;
      }
      if (redraw) {
        redraw = false;
        render();
      }
    });
  }

  function draw() {
    redraw = true;
    schedule();
  }

  function trackPlaybackVisibility() {
    new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      lastStep = undefined;
      if (inView) draw();
    }).observe(stage);
    document.addEventListener('visibilitychange', () => {
      lastStep = undefined;
      if (!document.hidden && inView) draw();
    });
  }

  function fit() {
    if (!frameSize) return;
    const aspect = stage.clientWidth / Math.max(stage.clientHeight, 1);
    const halfHeight = Math.max(frameSize.y, frameSize.x / Math.max(.1, aspect)) * .513;
    camera.left = -halfHeight * aspect;
    camera.right = halfHeight * aspect;
    camera.top = halfHeight;
    camera.bottom = -halfHeight;
    camera.updateProjectionMatrix();
  }

  function reset() {
    if (!frameSize) return;
    camera.position.copy(home).addScaledVector(initialDirection, 900);
    controls.target.copy(home);
    camera.zoom = 1;
    controls.update();
    fit();
    draw();
  }

  function refresh() {
    const { clientWidth: width, clientHeight: height } = stage;
    if (!width || !height) return;
    const ratio = THREE.MathUtils.clamp(Math.sqrt(1650000 / (width * height)), 1, 2);
    renderer.setDrawingBufferSize(width, height, ratio);
    // Retain user orientation and zoom while the same viewport moves into the dialog.
    fit();
    draw();
  }

  controls.addEventListener('change', draw);
  new ResizeObserver(refresh).observe(stage);
  card.querySelector('.reset-view')?.addEventListener('click', reset);
  canvas.addEventListener('keydown', (event) => {
    const directions = { ArrowLeft: [-.11, 0], ArrowRight: [.11, 0], ArrowUp: [0, -.11], ArrowDown: [0, .11] };
    if (event.key in directions) {
      event.preventDefault();
      const axis = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
      const [yaw, pitch] = directions[event.key];
      axis.theta += yaw;
      axis.phi = THREE.MathUtils.clamp(axis.phi + pitch, controls.minPolarAngle, controls.maxPolarAngle);
      camera.position.copy(controls.target).add(new THREE.Vector3().setFromSpherical(axis));
      controls.update();
    }
    if (['+', '=', '-', '0'].includes(event.key)) {
      event.preventDefault();
      if (event.key === '0') reset();
      else {
        camera.zoom = THREE.MathUtils.clamp(camera.zoom * (event.key === '-' ? .89 : 1.12), controls.minZoom, controls.maxZoom);
        camera.updateProjectionMatrix();
        draw();
      }
    }
  });

  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    status.textContent = '3D 图形连接已中断';
    status.hidden = false;
  });
  canvas.addEventListener('webglcontextrestored', () => {
    if (!frameSize) return;
    status.hidden = true;
    draw();
  });

  function finish(animation, [width, depth, corner]) {
    motion = animation;
    if (motion) trackPlaybackVisibility();
    motion?.update(0);
    const floor = reflectionFloor(root, width, depth, scene.environment, corner);
    root.add(floor);
    const bounds = new THREE.Box3().setFromObject(root, true);
    bounds.getCenter(home);
    camera.position.copy(home).addScaledVector(initialDirection, 900);
    camera.lookAt(home);
    camera.updateMatrixWorld();
    // Fit the home view once so moving equipment cannot make the camera zoom in and out.
    const projected = projectedModelBounds(root, camera);
    const center = projected.getCenter(new THREE.Vector2());
    home.add(new THREE.Vector3(center.x, center.y, 0).applyQuaternion(camera.quaternion));
    frameSize = projected.getSize(new THREE.Vector2());
    reset();
    status.hidden = true;
    card.dataset.scene = 'ready';
  }

  return { scene, root, camera, stage, finish, reset };
}

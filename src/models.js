import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { warehouseMotion, warehouseRig } from './warehouse-motion.js';
import { vesselLight } from './light-flow.js';

const metal = (color, metalness = .44, roughness = .27) =>
  new THREE.MeshStandardMaterial({ color, metalness, roughness });
const glow = (color, intensity) =>
  new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: intensity, roughness: .41 });

const m = {
  silver: metal(0xa6d0eb, .61),
  blue: metal(0x196795, .59),
  navy: metal(0x122e48, .40),
  cyan: glow(0x53cfff, 1.35),
  gold: metal(0xd49b50, .56),
};

const geometry = new Map();
function mesh(parent, shape, material, x, y, z) {
  const object = new THREE.Mesh(shape, material);
  object.position.set(x, y, z);
  const litMaterial = material?.isMeshStandardMaterial
    || material?.isMeshPhysicalMaterial
    || material?.isMeshPhongMaterial;
  object.castShadow = Boolean(litMaterial && !material.transparent);
  object.receiveShadow = Boolean(litMaterial);
  parent.add(object);
  return object;
}
function box(parent, x, y, z, w, h, d, material, radius = .04) {
  const key = [w, h, d, radius].join('/');
  if (!geometry.has(key)) {
    geometry.set(key, new RoundedBoxGeometry(w, h, d, 2, Math.min(radius, h / 2, w / 2, d / 2)));
  }
  return mesh(parent, geometry.get(key), material, x, y, z);
}
function browserMaterial(source) {
  // Keep glass readable in four live views without a per-frame transmission pass.
  if (source.transmission > .2) {
    const edge = source.name.includes('Platform');
    const cover = source.name.includes('Cover');
    return new THREE.MeshPhysicalMaterial({
      color: edge ? 0x49bdff : 0x84d6ff,
      map: source.map ?? null,
      roughness: Math.min(.2, source.roughness ?? .12),
      metalness: Math.min(.18, source.metalness ?? 0),
      transmission: Math.min(.34, source.transmission ?? .24),
      thickness: .08,
      ior: 1.45,
      clearcoat: .34,
      clearcoatRoughness: .12,
      transparent: true,
      opacity: edge ? .48 : cover ? .19 : .22,
      depthWrite: false,
    });
  }
  const material = new THREE.MeshStandardMaterial({
    color: source.color?.clone?.() ?? 0xffffff,
    vertexColors: source.vertexColors,
    roughness: Math.max(.23, source.roughness ?? .46),
    metalness: Math.min(.69, source.metalness ?? 0),
    map: source.map ?? null,
    normalMap: source.normalMap ?? null,
    normalScale: source.normalScale?.clone?.() ?? new THREE.Vector2(1, 1),
    roughnessMap: source.roughnessMap ?? null,
    metalnessMap: source.metalnessMap ?? null,
    aoMap: source.aoMap ?? null,
    aoMapIntensity: source.aoMapIntensity ?? 1,
    emissive: source.emissive?.clone?.() ?? 0x000000,
    emissiveMap: source.emissiveMap ?? null,
    emissiveIntensity: Math.min(2.7, source.emissiveIntensity ?? 0),
    alphaMap: source.alphaMap ?? null,
    transparent: source.transparent,
    opacity: source.opacity,
    alphaTest: source.alphaTest,
    side: source.side,
  });
  if (source.name.includes('Reel_Woven')) material.color.setHex(0x245177);
  if (source.name.includes('Warehouse_Perimeter')) {
    material.emissive.setRGB(.01, .33, .92);
    material.emissiveIntensity = 2.25;
  }
  if (source.name === 'M_Deck') material.color.setRGB(.021, .088, .19);
  // The procedural carbon weave in Blender has no glTF base color.
  if (source.name === 'M_Silk') material.color.setRGB(.016, .030, .055);
  if (source.name === 'M_Scan_Field') {
    return new THREE.MeshBasicMaterial({
      color: 0x67caff, transparent: true, opacity: .48, depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
  }
  if (source.name.includes('Scan_Volume')) {
    return new THREE.MeshBasicMaterial({
      color: 0x54dbff, transparent: true, opacity: .06, depthWrite: false,
    });
  }
  return material;
}

function scannerMotion(scene) {
  const field = scene.getObjectByName('Scan_Projection');
  const stripe = scene.getObjectByName('Inspection_Line');
  if (!field || !stripe) return null;

  const oven = scene.getObjectByName('Conditioning_ROOT');
  if (oven) {
    for (const height of [1.092, 1.935]) {
      const light = new THREE.PointLight(0xffad62, .85, 1.05);
      light.position.set(0, height, .59);
      oven.add(light);
    }
  }

  // Shear the beam about the lens so its base follows the animated inspection line.
  const lensY = -.275;
  const beamHeight = 2.003;
  field.matrixAutoUpdate = false;
  return () => {
    const shear = -stripe.position.z / beamHeight;
    field.matrix.makeShear(0, 0, 0, shear, 0, 0);
    field.matrix.setPosition(0, 0, -lensY * shear);
    field.matrixWorldNeedsUpdate = true;
  };
}

function furnaceMotion(scene) {
  const kiln = scene.getObjectByName('Thermal_cell');
  const dryer = scene.getObjectByName('Drying_tunnel');
  if (!kiln || !dryer) return null;

  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const context = canvas.getContext('2d');
  const falloff = context.createRadialGradient(64, 64, 0, 64, 64, 64);
  falloff.addColorStop(0, '#fff');
  falloff.addColorStop(.65, '#ffffff99');
  falloff.addColorStop(1, '#ffffff00');
  context.fillStyle = falloff;
  context.fillRect(0, 0, 128, 128);
  const map = new THREE.CanvasTexture(canvas);
  const heaters = [kiln, dryer].map((chamber, index) => {
    const offset = index ? -.96 : 0;
    const heat = new THREE.PointLight(0xff7018, 12, 2.4);
    heat.position.set(offset, 1.67, 1.31);
    chamber.add(heat);
    const halo = new THREE.MeshBasicMaterial({
      color: 0xff801f, map, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
    });
    const shelf = new THREE.PlaneGeometry(index ? 2.45 : 4.2, 1.1);
    for (const height of [.84, 1.564, 2.288]) mesh(chamber, shelf, halo, offset, height, 1.35);
    return { heat, halo };
  });
  return (phase) => {
    heaters.forEach(({ heat, halo }, index) => {
      const level = 1 + .33 * Math.sin(phase * Math.PI * 4 + index * Math.PI * .7);
      heat.intensity = 12 * level;
      halo.opacity = .46 * level;
    });
  };
}

export async function animatedCellModel(root, url) {
  const { scene, animations } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url);
  const signals = JSON.parse(scene.children[0]?.userData.emissionSamples ?? '{}');
  const cycle = new THREE.AnimationClip('Process cycle', -1, animations.flatMap((clip) => clip.tracks));
  const materials = new Map();
  const lamps = [];

  scene.traverse((part) => {
    if (!part.isMesh) return;
    const source = part.material;
    if (!materials.has(source)) {
      const material = browserMaterial(source);
      if (source.name === 'M_VesselGlass') material.color.setHex(0x57c5ff);
      materials.set(source, material);
      if (signals[source.name]) lamps.push({ material, levels: signals[source.name] });
    }
    part.material = materials.get(source);
    part.castShadow = Boolean(!part.material.transparent && !part.material.isMeshBasicMaterial);
    part.receiveShadow = Boolean(!part.material.isMeshBasicMaterial);
  });

  root.add(scene);
  const shell = scene.getObjectByName('Continuous_Thick_Glass_Shell_Web');
  const moveVesselLight = shell ? vesselLight(shell) : null;
  const moveScanner = scannerMotion(scene);
  const heatFurnaces = furnaceMotion(scene);
  const mixer = new THREE.AnimationMixer(scene);
  mixer.clipAction(cycle).play();
  return {
    update(seconds) {
      const phase = (seconds % cycle.duration) / cycle.duration;
      mixer.setTime(phase * cycle.duration);
      moveVesselLight?.(phase);
      moveScanner?.();
      heatFurnaces?.(phase);
      for (const { material, levels } of lamps) {
        const sample = phase * (levels.length - 1);
        const index = Math.min(Math.floor(sample), levels.length - 2);
        material.emissiveIntensity = THREE.MathUtils.lerp(levels[index], levels[index + 1], sample - index);
      }
    },
  };
}

export async function warehouseModel(root, url) {
  const { scene, parser } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url);
  scene.updateMatrixWorld(true);
  const batches = new Map();
  const model = new THREE.Group();
  model.name = 'Warehouse_Showcase';
  // A glTF node with several material primitives is loaded as a Group of meshes.
  // Route each primitive using the owning node's source name and transform.
  function sourcePart(object) {
    for (let node = object; node !== null; node = node.parent) {
      const index = parser.associations.get(node)?.nodes;
      if (index !== undefined) return { node, name: parser.json.nodes[index].name ?? node.name };
    }
    return { node: object, name: object.name };
  }

  const rig = warehouseRig(model, scene, sourcePart);
  const inverse = new THREE.Matrix4();
  let rollerMaterial;
  for (const object of [...scene.children]) {
    object.traverse((part) => {
      if (!part.isMesh) return;
      const source = part.material;
      const owner = sourcePart(part);
      if (owner.name === 'Conveyor_Driven_Roller') {
        rollerMaterial = browserMaterial(source);
        return;
      }
      const mounting = rig.mountingFor(owner);
      const key = mounting.uuid + '/' + source.uuid;
      if (!batches.has(key)) {
        batches.set(key, { mounting, material: browserMaterial(source), geometries: [] });
      }
      const geo = part.geometry.index ? part.geometry.toNonIndexed() : part.geometry.clone();
      for (const name of ['position', 'normal', 'uv', 'uv1', 'uv2', 'tangent', 'color']) {
        const attr = geo.getAttribute(name);
        if (!attr || attr.array instanceof Float32Array && !attr.normalized) continue;
        const itemSize = name === 'tangent' ? 4 : attr.itemSize;
        const values = new Float32Array(attr.count * itemSize);
        for (let i = 0; i < attr.count; i++) {
          for (let component = 0; component < itemSize; component++) {
            values[itemSize * i + component] = attr.getComponent(i, component);
          }
        }
        geo.setAttribute(name, new THREE.BufferAttribute(values, itemSize));
      }
      if (!geo.hasAttribute('normal')) geo.computeVertexNormals();
      inverse.copy(mounting.matrixWorld).invert().multiply(part.matrixWorld);
      geo.applyMatrix4(inverse);
      batches.get(key).geometries.push(geo);
    });
  }
  for (const { mounting, material, geometries } of batches.values()) {
    const optionalAttributes = ['uv', 'uv1', 'uv2', 'tangent', 'color'];
    for (const name of optionalAttributes) {
      const keep = geometries.every((geo) => geo.hasAttribute(name));
      if (!keep) {
        for (const geo of geometries) geo.deleteAttribute(name);
      }
    }
    const batch = mergeGeometries(geometries);
    for (const geo of geometries) geo.dispose();
    if (!batch) throw new Error('AGV geometry batch could not be created.');
    const mesh = new THREE.Mesh(batch, material);
    mesh.castShadow = Boolean(!material.transparent && !material.isMeshBasicMaterial);
    mesh.receiveShadow = Boolean(!material.isMeshBasicMaterial);
    mounting.add(mesh);
  }
  root.add(model);
  const makeBox = (target, x, y, z, w, h, d, color) => box(target, x, y, z, w, h, d, m[color], .012);
  return warehouseMotion(rig, rollerMaterial ?? m.silver, makeBox);
}

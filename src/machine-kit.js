import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { finish } from './surface-finishes.js';

export { finish };

const geometries = new Map();
function shape(key, create) {
  if (!geometries.has(key)) geometries.set(key, create());
  return geometries.get(key);
}

function place(parent, object, left, height, depth) {
  object.position.set(left, height, depth);
  parent.add(object);
  return object;
}

export function group(parent, name, left = 0, height = 0, depth = 0, yaw = 0, scale = 1) {
  const node = place(parent, new THREE.Group(), left, height, depth);
  node.name = name;
  node.rotation.y = THREE.MathUtils.degToRad(yaw);
  node.scale.setScalar(scale);
  return node;
}

export function part(parent, material, geometry, left, height, depth) {
  return place(parent, new THREE.Mesh(geometry, material), left, height, depth);
}

export function box(parent, material, left, height, depth, width, size, length, radius = 0) {
  const geometry = radius
    ? shape([width, size, length, radius].join('/'), () => new RoundedBoxGeometry(width, size, length, radius > 1 ? 2 : 1, radius))
    : shape('unit', () => new THREE.BoxGeometry());
  const object = part(parent, material, geometry, left, height, depth);
  if (!radius) object.scale.set(width, size, length);
  return object;
}

export function cylinder(parent, material, left, height, depth, radius, length, axis = 'y') {
  const segments = radius > 12 ? 64 : radius > 3 ? 24 : 12;
  const geometry = shape(segments, () => new THREE.CylinderGeometry(1, 1, 1, segments));
  const object = part(parent, material, geometry, left, height, depth);
  object.scale.set(radius, length, radius);
  if (axis === 'x') object.rotation.z = Math.PI / 2;
  if (axis === 'z') object.rotation.x = Math.PI / 2;
  return object;
}

export function pipe(parent, material, radius, ...points) {
  const path = new THREE.CurvePath();
  const vectors = points.map(point => new THREE.Vector3(...point));
  let start = vectors[0];
  for (let index = 1; index < vectors.length; index++) {
    const corner = vectors[index];
    const next = vectors[index + 1];
    if (!next) {
      path.add(new THREE.LineCurve3(start, corner));
      break;
    }
    const bend = Math.min(radius * 2.4, start.distanceTo(corner) / 2, corner.distanceTo(next) / 2);
    const end = corner.clone().lerp(start, bend / start.distanceTo(corner));
    path.add(new THREE.LineCurve3(start, end));
    start = corner.clone().lerp(next, bend / corner.distanceTo(next));
    path.add(new THREE.QuadraticBezierCurve3(end, corner, start));
  }
  part(parent, material, new THREE.TubeGeometry(path, points.length === 2 ? 1 : points.length * 10, radius, 10), 0, 0, 0);
}

export function batchParts(root) {
  root.updateMatrixWorld(true);
  const batches = new Map();
  root.traverse(object => {
    if (!object.isMesh) return;
    let pivot = object.parent;
    while (pivot !== root && !pivot.userData.moving) pivot = pivot.parent;
    const material = object.material;
    const key = pivot.uuid + material.uuid;
    if (!batches.has(key)) batches.set(key, { pivot, material, parts: [] });
    batches.get(key).parts.push(object);
  });
  for (const { pivot, material, parts } of batches.values()) {
    const inverse = pivot.matrixWorld.clone().invert();
    const pieces = parts.map(object => {
      const source = object.geometry;
      const geometry = source.index ? source.toNonIndexed() : source.clone();
      geometry.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse, object.matrixWorld));
      object.removeFromParent();
      return geometry;
    });
    const batch = new THREE.Mesh(mergeGeometries(pieces), material);
    batch.castShadow = batch.receiveShadow = !material.transparent && !material.isMeshBasicMaterial;
    pivot.add(batch);
  }
}

let glowTexture;
export function halo(parent, color, left, height, depth, width, size, opacity, blending = THREE.AdditiveBlending) {
  if (!glowTexture) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const context = canvas.getContext('2d');
    const gradient = context.createRadialGradient(64, 64, 0, 64, 64, 64);
    gradient.addColorStop(0, '#fff');
    gradient.addColorStop(.45, '#ffffff70');
    gradient.addColorStop(1, '#ffffff00');
    context.fillStyle = gradient;
    context.fillRect(0, 0, 128, 128);
    glowTexture = new THREE.CanvasTexture(canvas);
  }
  const material = new THREE.MeshBasicMaterial({
    color, map: glowTexture, transparent: true, opacity, blending,
    depthWrite: false, toneMapped: false, side: THREE.DoubleSide, forceSinglePass: true,
  });
  return part(parent, material, new THREE.PlaneGeometry(width, size), left, height, depth);
}

const { enamel, ice, chrome, steel, blue, dark, gold, glass, edge, light, cyan, orange, red } = finish;

export function fastener(parent, left, height, depth, radius = 1.5, axis = 'z') {
  const head = group(parent, 'Socket cap', left, height, depth);
  if (axis === 'y') head.rotation.x = -Math.PI / 2;
  if (axis === 'x') head.rotation.y = -Math.PI / 2;
  cylinder(head, dark, 0, 0, 0, radius * 1.2, .5, 'z');
  cylinder(head, chrome, 0, 0, .36, radius, .6, 'z');
  const socket = shape('socket', () => new THREE.CircleGeometry(1, 6));
  part(head, dark, socket, 0, 0, .7).scale.setScalar(radius * .49);
}

export function grille(parent, left, height, depth, width, rows) {
  for (let index = 0; index < rows; index++) {
    const level = height + index * 2.2;
    box(parent, dark, left, level, depth, width, 1.2, .5);
    box(parent, steel, left, level + .55, depth + .3, width, .55, .8);
  }
}

export function terminal(parent, left, depth, scale = 1, yaw = 0) {
  const unit = group(parent, 'Operator console', left, 0, depth, yaw, scale);
  unit.userData.footprint = [42, 40];
  box(unit, dark, 0, 3, 0, 32, 6, 28, 1);
  box(unit, enamel, 0, 45, 0, 32, 82, 27, 1.6);
  box(unit, steel, -16, 46, 0, 1, 70, 22, .45);
  box(unit, dark, 0, 40, 13.6, 30, .7, .5);
  box(unit, chrome, -11, 31, 14, 1.7, 9, 1.6, .5);
  for (const offset of [-13, 13]) fastener(unit, offset, 7, 13.6, .95);
  grille(unit, 3, 11, 13.65, 15, 5);
  box(unit, dark, 0, 66, 14, 26, 30, 2, 1);
  box(unit, blue, 0, 67, 15.1, 20, 19, .4);
  box(unit, edge, 0, 66, 15.35, 18, 13, .1);
  box(unit, light, 0, 74, 15.4, 18, 2, .3);
  for (let index = 0; index < 5; index++) {
    const height = 4 + (index * 7) % 10;
    box(unit, index % 2 ? light : blue, index * 3.5 - 7, 59 + height / 2, 15.5, 2.2, height, .4);
    cylinder(unit, [red, gold, dark, cyan, orange][index], index * 5 - 10, 45, 14, 1.35, 2, 'z');
  }
}

export function fence(parent, left, depth, width, height, yaw = 0, glazed = false) {
  const frame = group(parent, 'Guard', left, 0, depth, yaw);
  const material = glazed ? edge : gold;
  const count = Math.ceil(width / (glazed ? 62 : 36));
  if (glazed) {
    const pane = shape('pane', () => new THREE.PlaneGeometry());
    part(frame, glass, pane, 0, height / 2, 0).scale.set(width, height, 1);
  }
  for (let index = 0; index <= count; index++) {
    const offset = width * (index / count - .5);
    if (glazed) box(frame, material, offset, height / 2, 0, 1, height, 1);
    else {
      cylinder(frame, steel, offset, height * .25, 0, .98, height * .5);
      cylinder(frame, gold, offset, height * .75, 0, .98, height * .5);
    }
    box(frame, steel, offset, 1, 0, 4, 2, 4);
    cylinder(frame, chrome, offset, 3, 0, 1.6, 4);
  }
  for (const level of [height, height * (glazed ? .12 : .62)]) {
    if (glazed) box(frame, material, 0, level, 0, width, 1, 1);
    else cylinder(frame, gold, 0, level, 0, .96, width, 'x');
  }
  return frame;
}

export function conveyor(parent, left, depth, length, yaw, width = 30) {
  const line = group(parent, 'Roller transfer', left, 0, depth, yaw);
  line.userData.footprint = [width * 1.5, length * 1.13];
  for (const side of [-1, 1]) {
    const offset = side * width / 2;
    box(line, steel, offset, 21, 0, 2.2, 6, length, .6);
    box(line, finish.frame, offset, 20, 0, 2.45, 1.2, length);
    box(line, light, offset, 24, 0, 1.3, .6, length);
    box(line, steel, offset, 7, 0, 1.4, 1.4, length - 6);
    const bays = Math.ceil(length / 42);
    for (let index = 0; index <= bays; index++) {
      const station = (length - 6) * (index / bays - .5);
      box(line, steel, offset, 10, station, 2, 20, 2);
      box(line, dark, offset, 1, station, 4, 2, 4);
      box(line, chrome, offset, 16, station, 2.6, 5, 4);
    }
  }
  for (let station = 2; station < length; station += 4) {
    cylinder(line, finish.frame, 0, 22, station - length / 2, 1.56, width - 2, 'x');
    cylinder(line, dark, 0, 22, station - length / 2, .75, width + 3, 'x');
  }
  return line;
}

export function beacon(parent, left, depth, height) {
  cylinder(parent, chrome, left, height / 2, depth, 1, height);
  for (const [level, material] of [dark, orange, cyan, enamel].entries()) {
    cylinder(parent, material, left, height + level * 4, depth, 3.6, 4);
  }
}

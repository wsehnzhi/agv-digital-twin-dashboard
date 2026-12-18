import * as THREE from 'three';
import layout from './warehouse-route.json';
import { routeLight } from './light-flow.js';

const vehicleOrigin = new THREE.Vector3(3.15, 0, -1.15);
const wheelRadius = .15618;
const wheelPart = /^AGV_(Mounted_Wheel_Tire|Wheel_Rim|Hub_Trim|Suspension_Hub|Hub_Fastener)(?:_|$)/;
const liftPart = /^ToteLift_(Crosshead|Load_Tray|Limit_Marker)$/;
const distancePerSecond = 1.16;

const route = layout.route.map(([x, z]) => new THREE.Vector3(x, 0, z));
const edges = route.map((start, index) => ({
  start,
  delta: route[(index + 1) % route.length].clone().sub(start),
}));
let routeLength = 0;
let originDistance = 0;
let closest = Infinity;
for (const edge of edges) {
  edge.length = edge.delta.length();
  edge.offset = routeLength;
  routeLength += edge.length;
  const fraction = THREE.MathUtils.clamp(
    vehicleOrigin.clone().sub(edge.start).dot(edge.delta) / edge.length ** 2, 0, 1,
  );
  const distance = edge.start.clone().addScaledVector(edge.delta, fraction).distanceToSquared(vehicleOrigin);
  if (distance >= closest) continue;
  closest = distance;
  originDistance = edge.offset + fraction * edge.length;
}

function positionAt(distance, point) {
  const offset = THREE.MathUtils.euclideanModulo(distance, routeLength);
  let low = 0;
  let high = edges.length - 1;
  while (low < high) {
    const mid = Math.floor((low + high + 1) / 2);
    if (edges[mid].offset <= offset) low = mid;
    else high = mid - 1;
  }
  const edge = edges[low];
  point.copy(edge.start).addScaledVector(edge.delta, (offset - edge.offset) / edge.length);
}

function group(name, parent, position) {
  const object = new THREE.Group();
  object.name = name;
  object.position.copy(position);
  parent.add(object);
  return object;
}

const stationary = new THREE.Vector3();
export function warehouseRig(model, sourceScene, sourcePart) {
  const vehicle = group('Mobile AGV and payload', model, vehicleOrigin);
  const cargo = group('AGV payload', vehicle, stationary);
  const lift = group('Tote lift carriage', model, stationary);
  const wheels = [];
  const wheelNodes = new Set();
  sourceScene.traverse((part) => {
    if (!part.isMesh) return;
    const { node, name } = sourcePart(part);
    if (!/^AGV_Mounted_Wheel_Tire(?:_\d+)?$/.test(name) || wheelNodes.has(node)) return;
    wheelNodes.add(node);
    const center = node.getWorldPosition(new THREE.Vector3());
    const pivot = group(name + ' pivot', vehicle, center.clone().sub(vehicleOrigin));
    wheels.push({ pivot, center });
  });

  function mountingFor({ node, name }) {
    if (liftPart.test(name)) return lift;
    if (!name.startsWith('AGV_') || name === 'AGV_Main_Circuit' || name === 'AGV_Transfer_Branch') return model;
    if (name.startsWith('AGV_Payload_')) return cargo;
    if (!wheelPart.test(name)) return vehicle;
    const target = node.getWorldPosition(new THREE.Vector3());
    let nearest;
    let distance = Infinity;
    for (const wheel of wheels) {
      const gap = target.distanceToSquared(wheel.center);
      if (gap >= distance) continue;
      nearest = wheel.pivot;
      distance = gap;
    }
    return nearest ?? vehicle;
  }

  model.updateMatrixWorld(true);
  return { model, vehicle, lift, wheels, mountingFor };
}

function conveyor(model, rollerMaterial, makeBox) {
  const count = 29;
  const radius = .047;
  const geometry = new THREE.CylinderGeometry(radius, radius, 1.39, 24).rotateZ(Math.PI / 2);
  const roller = new THREE.InstancedMesh(geometry, rollerMaterial, count);
  roller.name = 'Conveyor rotating rollers';
  const markerMaterial = new THREE.MeshStandardMaterial({
    color: 0x196f9d, metalness: .37, roughness: .41,
  });
  const marks = new THREE.InstancedMesh(new THREE.BoxGeometry(1.24, .0025, .009), markerMaterial, count);
  marks.name = 'Conveyor roller index lines';
  roller.castShadow = true;
  roller.receiveShadow = true;
  marks.castShadow = true;
  marks.receiveShadow = true;
  model.add(roller, marks);
  for (const mesh of [roller, marks]) mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const dummy = new THREE.Object3D();
  const tote = group('Conveyor inspection tote', model, stationary);
  makeBox(tote, 0, .023, 0, .54, .046, .47, 'blue');
  makeBox(tote, 0, .115, 0, .49, .145, .421, 'silver');
  makeBox(tote, 0, .193, 0, .53, .035, .46, 'blue');
  makeBox(tote, .268, .133, 0, .012, .052, .17, 'cyan');
  const travel = 1.95;
  const easing = (phase) => (1 - Math.cos(THREE.MathUtils.clamp(phase, 0, 1) * Math.PI)) * .5;

  return (seconds) => {
    const t = seconds % 10;
    const distance = travel * (easing(t / 4.2) - easing((t - 5.1) / 4.2));
    tote.position.set(-4.9, .411, 5.38 - distance);
    const roll = -distance / radius;
    dummy.rotation.set(roll, 0, 0);
    for (let i = 0; i < count; i++) {
      const z = 5.68 - .103 * i;
      dummy.position.set(-4.9, .364, z);
      dummy.updateMatrix();
      roller.setMatrixAt(i, dummy.matrix);
      dummy.position.set(-4.9, .364 + radius * Math.cos(roll), z + radius * Math.sin(roll));
      dummy.updateMatrix();
      marks.setMatrixAt(i, dummy.matrix);
    }
    roller.instanceMatrix.needsUpdate = true;
    marks.instanceMatrix.needsUpdate = true;
  };
}

function carriage(lift, makeBox) {
  const tote = group('Tote lift payload', lift, new THREE.Vector3(4.504, .662, -4.198));
  makeBox(tote, 0, .024, 0, .33, .048, .239, 'blue');
  makeBox(tote, 0, .132, 0, .315, .169, .224, 'silver');
  makeBox(tote, 0, .213, 0, .339, .025, .243, 'gold');
  makeBox(tote, 0, .138, .118, .15, .051, .010, 'navy');
  return (seconds) => {
    const t = seconds % 12;
    lift.position.y = 1.48 * (
      THREE.MathUtils.smoothstep(t, .6, 4.6) - THREE.MathUtils.smoothstep(t, 6.4, 10.6)
    );
  };
}

export function warehouseMotion(rig, rollerMaterial, makeBox) {
  const { model, vehicle, lift, wheels } = rig;
  const moveConveyor = conveyor(model, rollerMaterial, makeBox);
  const moveLift = carriage(lift, makeBox);
  const moveRouteLight = routeLight(model, edges, routeLength);
  const ahead = new THREE.Vector3();
  const behind = new THREE.Vector3();

  function update(seconds) {
    const distance = seconds * distancePerSecond;
    const trackPosition = originDistance + distance;
    positionAt(trackPosition, vehicle.position);
    // Average the nearby tangents to avoid tiny steering jumps at polyline joints.
    positionAt(trackPosition + .12, ahead);
    positionAt(trackPosition - .12, behind);
    ahead.sub(behind);
    vehicle.rotation.y = Math.atan2(ahead.x, ahead.z);
    for (const { pivot } of wheels) pivot.rotation.x = (distance / wheelRadius) % (2 * Math.PI);
    moveRouteLight(seconds, trackPosition);
    moveLift(seconds);
    moveConveyor(seconds);
  }

  return { update };
}

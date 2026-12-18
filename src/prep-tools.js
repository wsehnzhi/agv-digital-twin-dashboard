import * as THREE from 'three';
import { box, cylinder, finish, group, part, pipe } from './machine-kit.js';

const { enamel, ice, steel, chrome, frame } = finish;
const satin = steel.clone();
satin.color.setHex(0xcde1f7);
satin.metalness = .61;
satin.roughness = .43;
satin.anisotropy = .22;
satin.onBeforeCompile = ice.onBeforeCompile;

export function cuttingCarriage(head) {
  const housing = group(head, 'Silver carriage', -6);
  box(housing, steel, 0, 57, 9, 18, 17, 4, .75);
  box(housing, satin, 0, 65, 0, 16, 3, 19, .8);
  box(housing, ice, 0, 58, -10, 15, 14, 4, 1);
  box(housing, steel, 0, 62, 15, 14, 32, 13, 1.4);
  box(housing, satin, 0, 62, 20.7, 13.6, 32, 3.2, 1);
  box(housing, enamel, 0, 78, 15, 13.8, 2.5, 12.5, 1);
  cylinder(housing, steel, 0, 50, 22.4, 2.1, .65, 'z');
  cylinder(housing, frame, 0, 50, 22.8, 1.3, .5, 'z');
  cylinder(housing, steel, -7, 61, 15, 2.3, 1, 'x');
  cylinder(housing, frame, -7.5, 61, 15, 1.3, .6, 'x');
  cylinder(housing, satin, 0, 45, 15, 4.7, 2.5);
  cylinder(housing, chrome, 0, 43, 15, 4.2, 2.2);
  cylinder(housing, steel, 0, 40, 15, 2.6, 4);
  cylinder(housing, chrome, 0, 37, 15, 1.25, 2);
  cylinder(housing, steel, 0, 79, 14, 3.2, 2);
  pipe(housing, satin, 2.15, [0, 79, 14], [0, 91, 12], [0, 91, -13], [0, 63, -13]);
}

const matteWhite = new THREE.MeshPhysicalMaterial({
  color: 0xbabbbd,
  metalness: 0,
  roughness: .76,
  specularIntensity: .38,
});

function pivot(parent, name, left, height) {
  const node = group(parent, name, left, height);
  node.userData.moving = true;
  return node;
}

function armLink(parent, length, width) {
const body = new THREE.PlaneGeometry(1, 1, 40, 40);
  const vertices = body.attributes.position;
  const uv = body.attributes.uv;
  const round = value => Math.sign(value) * Math.pow(Math.abs(value), .68);
  for (let index = 0; index < vertices.count; index++) {
    const along = uv.getX(index);
const angle = uv.getY(index) * 2 * Math.PI + Math.PI / 2;
    const radius = width * (.49 + .12 * along);
    const taper = Math.sqrt(1 - .98 * (2 * along - 1) ** 12);
    vertices.setXYZ(index, -length * (1 - along), radius * taper * round(Math.cos(angle)),
      -radius * taper * .84 * round(Math.sin(angle)));
    uv.setXY(index, along, uv.getY(index) * 2);
  }
  body.computeVertexNormals();
  part(parent, matteWhite, body, 0, 0, 0);
}

function joint(parent, radius) {
  const halfDepth = radius * .72;
  cylinder(parent, matteWhite, 0, 0, 0, radius, halfDepth * 2, 'z');
  const section = [
    [1, 0], [.99, .08], [.95, .15], [.89, .2], [.77, .24],
    [.62, .264], [.42, .28], [.24, .29], [0, .29],
  ].map(([span, height]) => new THREE.Vector2(span * radius, height * radius));
  const dome = new THREE.LatheGeometry(section, 48).rotateX(Math.PI / 2);
  const rim = new THREE.TorusGeometry(radius * .93, .46, 8, 48);
  const rivet = new THREE.SphereGeometry(1, 12, 8);
  for (const side of [-1, 1]) {
    const cover = group(parent, 'Joint cover', 0, 0, halfDepth * side, side < 0 ? 180 : 0);
    cylinder(cover, frame, 0, 0, .4, radius * .96, 1, 'z');
    part(cover, matteWhite, dome, 0, 0, .9);
    part(cover, chrome, rim, 0, 0, .9 + radius * .17);
    const face = .9 + radius * .29;
    cylinder(cover, steel, 0, 0, face, radius * .29, .6, 'z');
    cylinder(cover, chrome, 0, 0, face + .4, radius * .22, .6, 'z');
    cylinder(cover, frame, 0, 0, face + .73, radius * .13, .35, 'z');
    const count = radius > 10 ? 8 : 6;
    for (let index = 0; index < count; index++) {
      const angle = index * 2 * Math.PI / count;
      const left = radius * .7 * Math.cos(angle);
      const height = radius * .7 * Math.sin(angle);
      const depth = .9 + radius * .25;
      cylinder(cover, frame, left, height, depth, 1.02, .4, 'z');
      part(cover, chrome, rivet, left, height, depth + .18).scale.set(.79, .79, .56);
    }
  }
}

export function placementArm(table, updates, moldHeight) {
  const arm = group(table, 'Placement arm', 33, 0, -59);
  cylinder(arm, matteWhite, 0, 25, 0, 14, 50);
  cylinder(arm, steel, 0, 52, 0, 16, 6);
  cylinder(arm, chrome, 0, 55, 0, 14, 2);
  const base = pivot(arm, 'Rotary base', 0, 66);
  cylinder(base, matteWhite, 0, -8, 0, 13, 5);
  const upper = 54;
  const lower = 72;
  const shoulder = pivot(base, 'Shoulder', 0, 0);
  const elbow = pivot(shoulder, 'Elbow', -upper, 0);
  const wrist = pivot(elbow, 'Placement wrist', -lower, 0);
  armLink(shoulder, upper, 16.5);
  armLink(elbow, lower, 14.5);
  joint(shoulder, 13.7);
  joint(elbow, 11.8);
  joint(wrist, 9);
  cylinder(wrist, steel, 0, -8, 0, 4.4, 3);
  cylinder(wrist, chrome, 0, -12, 0, 3, 6);
  cylinder(wrist, matteWhite, 0, -15, 0, 3.7, 5);
  cylinder(wrist, frame, 0, -18, 0, 4.4, 2.4);
  const fork = pivot(wrist, 'Tilting end', 0, -18);
  const spacing = 2.6;
  for (const side of [-1, 1]) cylinder(fork, steel, side * spacing, -3.9, 0, 1.2, 6.9);

  const ease = THREE.MathUtils.smootherstep;
  updates.push(seconds => {
    const phase = seconds % 12;
    const pass = phase % 6;
    const advance = ease(pass, .25, 4.15);
    const change = ease(pass, 4.5, 5.75);
    const lift = 8 * (ease(pass, 4.15, 4.85) - ease(pass, 5.35, 6));
    const left = -30 - 27 * (phase < 6 ? advance : 1 - advance);
    const depth = -7 + 22 * (phase < 6 ? change : 1 - change);
    const horizontal = arm.position.x - left;
    const forward = depth - arm.position.z;
    const reach = Math.hypot(horizontal, forward);
    const yaw = Math.atan2(forward, horizontal);
    const offsetX = spacing * Math.cos(yaw);
    const offsetZ = -spacing * Math.sin(yaw);
    const high = moldHeight(left + offsetX, depth + offsetZ);
    const low = moldHeight(left - offsetX, depth - offsetZ);
    const rise = (high + low) / 2 + 25.8 + lift - base.position.y;
    const cosine = (reach * reach + rise * rise - upper * upper - lower * lower) / (2 * upper * lower);
    const bend = Math.acos(THREE.MathUtils.clamp(cosine, -1, 1));
    base.rotation.y = yaw;
    shoulder.rotation.z = -Math.atan2(rise, reach) - Math.atan2(lower * Math.sin(bend), upper + lower * Math.cos(bend));
    elbow.rotation.z = bend;
    wrist.rotation.z = -shoulder.rotation.z - bend;
    fork.rotation.z = Math.atan2(high - low, 2 * spacing);
  });
}

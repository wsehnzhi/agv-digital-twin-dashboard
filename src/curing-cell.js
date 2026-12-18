import * as THREE from 'three';
import { box, cylinder, fastener, fence, finish, grille, group, halo, part, pipe, terminal } from './machine-kit.js';

const { enamel, ice, steel, chrome, blue, dark, frame, gold, orange, heat } = finish;

export function press(parent, left, depth, scale, updates) {
  const machine = group(parent, 'Hydraulic press', left, 0, depth, 26, scale);
  machine.userData.footprint = [136, 105];
  box(machine, dark, 0, 4, 0, 110, 8, 73, 2);
  box(machine, enamel, 0, 16, 0, 106, 21, 73, 2);
  box(machine, blue, 0, 114, 0, 111, 25, 74, 2);
  box(machine, ice, 0, 127, 0, 109, 2, 72);
  box(machine, blue, 0, 114, 37, 77, 23, 1, .45);
  box(machine, chrome, 0, 115, 38, 17, 6, 1, .4);
  box(machine, dark, 0, 115, 38.6, 15, 4, .4);
  for (const offset of [-5, -3, 1, 4]) box(machine, ice, offset, 115, 39, 1, 3, .45);
  box(machine, chrome, 0, 102, 0, 109, 2, 72, .8);
  box(machine, chrome, 0, 28, 0, 108, 3, 75, 1);
  for (const offset of [-33, 33]) {
    for (const level of [11, 22, 107, 121]) fastener(machine, offset, level, 37.7, 1.25);
    box(machine, steel, offset, 16, 37, .8, 19, 1);
  }
  box(machine, steel, -55.6, 114, 0, 1, 14, 22);
  box(machine, blue, -56.3, 114, 0, .6, 12, 20);
  for (const level of [111, 114, 117]) box(machine, finish.edge, -57, level, 0, 1, .8, 9);
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) {
      const offset = 46 * side;
      const station = 29 * end;
      box(machine, blue, offset, 14, station, 21, 28, 20, 2);
      cylinder(machine, chrome, offset, 66, station, 4.6, 83);
      for (const level of [34, 94]) {
        cylinder(machine, frame, offset, level, station, 5.2, 3);
        cylinder(machine, chrome, offset, level + 2, station, 5.6, 1.8);
      }
      cylinder(machine, chrome, offset, 133, station, 4.3, 1.8);
      cylinder(machine, blue, offset, 130, station, 4.7, 7);
      for (const level of [27, 101, 127]) cylinder(machine, steel, offset, level, station, 6, 4);
      for (const level of [12, 114]) cylinder(machine, chrome, offset, level, end * 39, 2, 2, 'z');
    }
  }
  cylinder(machine, steel, 0, 141, 0, 19, 28);
  cylinder(machine, chrome, 0, 155, 0, 20, 4);
  cylinder(machine, enamel, 0, 157, 0, 18.8, 1);
  cylinder(machine, chrome, 0, 128, 0, 22, 3);
  for (const level of [132, 151]) cylinder(machine, frame, 0, level, 0, 19.2, 1);
  const piston = group(machine, 'Hydraulic piston');
  piston.userData.moving = true;
  cylinder(piston, chrome, 0, 0, 0, 16, 1);
  const plates = [];
  for (let index = 0; index < 3; index++) {
    const tray = group(machine, 'Heated platen', 0, 29 + 23 * index, 0);
    tray.userData.moving = true;
    box(tray, steel, 0, 0, 0, 80, 6, 55, 1);
    box(tray, frame, 0, 0, 27.6, 60, 3.4, .6);
    box(tray, orange, 0, 4, 0, 79, 3, 54);
    box(tray, heat, 0, 5, 0, 74, 1.6, 55);
    halo(tray, new THREE.Color(3.5, .48, .012), 0, 6, 31, 106, 19, .64, THREE.NormalBlending);
    for (const offset of [-32, 32]) fastener(tray, offset, 0, 28);
    box(tray, dark, 0, -2, 27.6, 45, .85, .6);
    if (index === 2) box(tray, enamel, 0, 11, 0, 77, 10, 54, 1);
    else box(tray, gold, 0, 7, 0, 57, 2, 40);
    plates.push(tray);
  }
  const lamp = new THREE.PointLight(0xff841b, 0, 128 * scale);
  lamp.position.set(0, 44, 44);
  machine.add(lamp);
  updates.push(seconds => {
    const phase = seconds % 12;
    const closing = THREE.MathUtils.smoothstep(phase, 1, 3) - THREE.MathUtils.smoothstep(phase, 4, 6);
    plates[1].position.y = 52 - closing * 10;
    plates[2].position.y = 75 - closing * 20;
    piston.scale.y = 14 + closing * 20;
    piston.position.y = 104 - piston.scale.y / 2;
    lamp.intensity = scale ** 2 * (11500 + closing * 2300 + 600 * Math.sin(seconds * 3));
  });
}

export function vessel(parent, left, depth, scale, updates) {
  const tank = group(parent, 'Autoclave', left, 0, depth, 37, scale);
  tank.userData.footprint = [198, 122];
  for (const offset of [-66, 66]) {
    box(tank, dark, offset, 4, 0, 20, 8, 85, 1);
    box(tank, steel, offset, 14, 0, 16, 19, 78, 1);
    box(tank, chrome, offset, 9, 0, 21, 2, 84, .6);
    for (const side of [-1, 1]) fastener(tank, offset + side * 5, 14, 39);
  }
  const shell = group(tank, 'Pressure vessel', 0, 63, 0);
  const wall = new THREE.CylinderGeometry(52, 52, 185, 96, 1, true).rotateZ(Math.PI / 2);
  part(shell, steel, wall, 0, 0, 0);
  const liner = frame.clone();
  liner.side = THREE.BackSide;
  part(shell, liner, wall, 0, 0, 0).scale.set(1, .88, .88);
  cylinder(shell, steel, 92, 0, 0, 53, 6, 'x');
  for (const [offset, radius, thickness, material] of [
    [-94, 50, 4, blue], [-98, 47, 1.4, chrome], [-98, 45, 1.1, dark],
    [-40, 52, 1.2, chrome], [19, 52, 1.2, chrome], [88, 52, 2, blue],
  ]) {
    const ring = new THREE.TorusGeometry(radius, thickness, 10, 64).rotateY(Math.PI / 2);
    part(shell, material, ring, offset, 0, 0);
  }
  for (const side of [-1, 1]) {
    box(shell, frame, 0, 0, 52 * side, 184, 1, 1);
    box(shell, chrome, 0, 1, 52 * side, 184, .75, 1);
    for (const offset of [-77, -40, 19, 79]) {
      box(shell, frame, offset, 0, 52 * side, 7, 8, 3, 1);
      if (side > 0) fastener(shell, offset, 0, 54, 1.8);
    }
  }
  box(shell, steel, -96, 0, -51, 9, 42, 7, 2);
  cylinder(shell, chrome, -103, 0, -52, 4, 48);
  const door = group(shell, 'Sealed end cap', -103, 0, 0);
  cylinder(door, chrome, 0, 0, 0, 52, 6, 'x');
  cylinder(door, dark, 6, 0, 0, 49, 8, 'x');
  cylinder(door, blue, -4, 0, 0, 49, 3, 'x');
  const cap = chrome.clone();
  cap.color.setHex(0x92b5de);
  cap.metalness = .66;
  cap.roughness = .32;
  const dome = new THREE.SphereGeometry(47, 48, 32, 0, Math.PI * 2, 0, Math.PI / 2);
  part(door, cap, dome.rotateZ(Math.PI / 2), -5, 0, 0).scale.x = .28;
  cylinder(door, chrome, -18, 0, 0, 8, 4, 'x');
  cylinder(door, gold, -21, 0, 0, 4, 3, 'x');
  const glow = halo(door, new THREE.Color(1.9, .71, .11), -23, 0, 0, 77, 75, .65, THREE.NormalBlending);
  glow.rotation.y = -Math.PI / 2;
  for (let index = 0; index < 12; index++) {
    const spoke = group(door, 'Radial lock');
    spoke.rotation.x = index * Math.PI / 6;
    pipe(spoke, chrome, 1.1, [-19, 6, 0], [-17, 25, 0], [-10, 46, 0]);
    cylinder(spoke, chrome, -5, 49, 0, 2.6, 7, 'x');
    box(spoke, frame, -8, 52, 0, 8, 4, 4, 1);
    fastener(spoke, -12, 52, 0, 1.7, 'x');
  }
  const warmth = new THREE.PointLight(0xff9127, 560 * scale ** 2, 76 * scale);
  warmth.position.set(-39, 0, 3);
  door.add(warmth);
  for (const [start, end, level, offset] of [[-76, 5, 69, 10], [-31, 65, 86, -4], [35, 83, 71, 19]]) {
    pipe(shell, chrome, 3.2, [start, 46, offset], [start, level, offset], [end, level, offset], [end, 46, offset]);
    for (const joint of [start + 13, end - 13]) {
      cylinder(shell, frame, joint, level, offset, 3.9, 2.6, 'x');
      cylinder(shell, steel, joint + 1, level, offset, 4.2, 1.5, 'x');
    }
    for (const position of [start, end]) {
      cylinder(shell, steel, position, 53, offset, 6, 12);
      cylinder(shell, chrome, position, 60, offset, 7.5, 3);
      for (const side of [-1, 1]) fastener(shell, position + side * 5, 61.5, offset, .94, 'y');
    }
  }
  cylinder(shell, chrome, 33, 91, -4, 2, 15);
  cylinder(shell, frame, 33, 99, -4, 7, 5, 'z');
  cylinder(shell, enamel, 33, 99, -1, 5.7, 1, 'z');
  for (let mark = -4; mark <= 4; mark++) {
    const angle = mark * Math.PI / 6;
    box(shell, frame, 33 - 4.9 * Math.sin(angle), 99 + 4.9 * Math.cos(angle), -.35, .42, 1.15, .25).rotation.z = angle;
  }
  const needle = group(shell, 'Pressure needle', 33, 99, 0);
  needle.userData.moving = true;
  box(needle, dark, 0, 1.8, 0, 1.15, 5.4, .65, .3);
  cylinder(shell, frame, 33, 99, .45, 1.05, .6, 'z');
  box(tank, blue, 2, 4, 63, 79, 8, 32, 2);
  box(tank, chrome, 2, 8, 63, 80, 1, 34);
  for (const offset of [-32, 33]) fastener(tank, offset, 4, 79);
  pipe(tank, chrome, 2, [-39, 34, 56], [-39, 69, 56], [37, 69, 56], [37, 47, 56]);
  for (const offset of [-22, 0, 22]) {
    pipe(tank, steel, 1.6, [offset + 7, 20, 78], [offset + 7, 12, 78], [offset + 7, 12, 60]);
    box(tank, frame, offset, 12, 64, 14, 9, 21);
    cylinder(tank, chrome, offset, 23, 62, 9, 25, 'z');
    cylinder(tank, ice, offset, 23, 75, 8, 3, 'z');
    cylinder(tank, gold, offset, 23, 77, 4, 2, 'z');
    cylinder(tank, dark, offset, 23, 78, 2, 2, 'z');
    for (const station of [53, 59, 65, 71]) cylinder(tank, steel, offset, 23, station, 9.6, 1.1, 'z');
    pipe(tank, chrome, 1.6, [offset, 43, 60], [offset, 69, 60], [offset, 69, 50]);
    cylinder(tank, frame, offset, 48, 60, 3.2, 5);
    cylinder(tank, chrome, offset, 51, 60, 3.8, 2);
    pipe(tank, steel, 1.7, [offset, 24, 63], [offset, 43, 63], [offset, 43, 48]);
    cylinder(tank, chrome, offset, 35, 63, 4, 3);
  }
  updates.push(seconds => {
    const phase = seconds % 12;
    const load = THREE.MathUtils.smootherstep(phase, 0, 4) - THREE.MathUtils.smootherstep(phase, 7, 12);
    needle.rotation.z = 1.85 - load * 3.05;
    glow.material.opacity = .21 + .59 * load;
    warmth.intensity = (150 + 770 * load) * scale ** 2;
  });
}

export function curingCell(root, updates) {
  press(root, -151, 17, 1, updates);
  terminal(root, -67, -19, 1.04, 26);
  vessel(root, 105, -16, 1, updates);
  terminal(root, 190, 33, 1.05, 25);
  for (const side of [-1, 1]) {
    const stand = group(root, 'Access platform', 240 * side, 0, -31, 26);
    stand.userData.footprint = [52, 91];
    box(stand, steel, 0, 42, 0, 39, 5, 67, 1);
    for (const edge of [-1, 1]) {
      for (const end of [-1, 1]) box(stand, steel, edge * 17, 21, end * 31, 3, 42, 3);
      fence(stand, 0, edge * 32, 36, 42).position.y = 44;
    }
    fence(stand, side * 18, 0, 64, 42, 90).position.y = 44;
    pipe(stand, steel, 1.35, [-17, 5, -31], [17, 38, -31]);
    pipe(stand, steel, 1.35, [17, 5, -31], [-17, 38, -31]);
    for (const level of [12, 25, 38]) box(stand, steel, 0, level, 32, 35, 2, 5);
  }
  const panel = group(root, 'Pump control', -245, 0, 24, 26);
  panel.userData.footprint = [35, 35];
  box(panel, ice, 0, 21, 0, 23, 42, 23, 1);
  grille(panel, 0, 6, 11.6, 14, 4);
  box(panel, chrome, 0, 43, 0, 24, 2, 24, .5);
  cylinder(panel, orange, 6, 34, 12, 1.6, 2, 'z');
}

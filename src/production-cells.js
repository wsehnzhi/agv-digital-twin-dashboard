import * as THREE from 'three';
import { beacon, box, conveyor, cylinder, fastener, fence, finish, grille, group, halo, part, pipe, terminal } from './machine-kit.js';
import { wovenCarbon } from './surface-finishes.js';
import { cuttingCarriage, placementArm } from './prep-tools.js';

const { enamel, ice, steel, chrome, blue, frame, dark, edge, cyan, light, orange } = finish;

function cutter(parent, left, depth, scale, updates) {
  const bed = group(parent, 'CNC cutting bed', left, 0, depth, 32, scale);
  bed.userData.footprint = [185, 188];
  box(bed, dark, 0, 5, 0, 135, 9, 151, 2);
  box(bed, enamel, 0, 18, 0, 150, 23, 160, 2);
  box(bed, steel, 0, 9, 0, 151, 3, 161, .8);
  box(bed, frame, 0, 25, 0, 152, 2, 162, .6);
  box(bed, enamel, 0, 33, 0, 158, 2.5, 168, .9);
  for (const offset of [-62, -21, 21, 62]) {
    fastener(bed, offset, 20, 80, 1.1);
    fastener(bed, offset, 34, 80, 1.3, 'y');
  }
  grille(bed, 44, 12, 80.1, 26, 3);
  box(bed, steel, 0, 30, 0, 158, 7, 168, 1.5);
  box(bed, frame, 0, 34, 0, 138, 2, 148);
  box(bed, finish.slate, 0, 35, 0, 130, 1, 139);
  for (let index = -6; index <= 6; index++) {
    box(bed, frame, index * 10, 35.6, 0, .27, .15, 139);
    box(bed, frame, 0, 35.6, index * 10, 130, .15, .27);
  }
  for (const side of [-1, 1]) {
    box(bed, blue, side * 74, 35, 0, 6, 6, 162, 1);
    box(bed, edge, side * 23, 35.9, 10, .75, .35, 38);
    box(bed, edge, 0, 35.9, 10 + side * 19, 46, .35, .75);
    box(bed, cyan, side * 70, 36, 0, 2, 1, 160);
    box(bed, light, side * 78, 36, 0, 2, 1, 161);
    for (const end of [-1, 1]) {
      box(bed, blue, side * 75, 15, end * 75, 13, 29, 17, 2);
      box(bed, enamel, side * 75, 31, end * 77, 15, 11, 17, 1);
      box(bed, orange, side * 75, 32, end * 86, 6, 3, 1);
      box(bed, chrome, side * 75, 4, end * 75, 14, 2, 18, .65);
      if (end > 0) fastener(bed, side * 75, 12, 84, 1.6);
    }
    box(bed, edge, side * 32, 35.9, 10, 1, .35, 57);
    box(bed, edge, 0, 35.9, 10 + side * 28, 64, .35, 1);
  }
  const gantry = group(bed, 'Moving bridge');
  gantry.userData.moving = true;
  for (const side of [-1, 1]) {
    box(gantry, ice, 74 * side, 48, 0, 15, 24, 21, 2);
    box(gantry, frame, 74 * side, 48, 11, 10, 13, 2);
  }
  box(gantry, blue, 0, 52, 0, 143, 9, 13, 1);
  box(gantry, enamel, 0, 59, 0, 144, 8, 14, 1);
  box(gantry, chrome, 0, 55, 7, 142, 3, 2);
  box(gantry, cyan, 0, 48, 5, 143, 2, 2);
  halo(gantry, 0x008cff, 0, 44, 10, 165, 21, .82);
  box(gantry, steel, 0, 63, 0, 142, 2, 8, .7);
  box(gantry, cyan, 0, 36, 8, 128, .4, 1.5);
  const head = group(gantry, 'Cutting head');
  head.userData.moving = true;
  cuttingCarriage(head);
  updates.push(seconds => {
    gantry.position.z = -40 + 39 * (1 - Math.cos(seconds * Math.PI / 6));
    head.position.x = 46 * Math.sin(seconds * 1.55 + .45);
  });
}

function moldHeight(left, depth) {
  return 53.4 + 12 * (1 - (left / 87) ** 2) * (1 - (depth / 38.5) ** 2);
}

function layup(parent, left, depth, scale, updates) {
  const table = group(parent, 'Composite layup', left, 0, depth, -35, scale);
  table.userData.footprint = [205, 96];
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) {
      box(table, steel, side * 83, 19, end * 35, 4, 38, 4);
      box(table, ice, side * 83, 2, end * 35, 9, 4, 9);
      pipe(table, chrome, 1.4, [side * 83, 14, end * 35], [side * 61, 33, end * 35]);
    }
    box(table, steel, 0, 13, side * 35, 170, 3, 3);
    box(table, steel, side * 83, 14, 0, 3, 3, 72);
  }
  box(table, ice, 0, 38, 0, 185, 9, 87, 4);
  box(table, blue, 0, 42, 0, 184, 3, 86, 1);
  box(table, edge, 0, 44, 0, 182, 2, 84, 1);
  box(table, dark, 0, 49, 0, 176, 9, 79, 3);
  const mold = new THREE.PlaneGeometry(174, 77, 48, 24).rotateX(-Math.PI / 2);
  const vertices = mold.attributes.position;
  for (let index = 0; index < vertices.count; index++) {
    vertices.setY(index, moldHeight(vertices.getX(index), vertices.getZ(index)));
  }
  mold.computeVertexNormals();
  part(table, wovenCarbon(), mold, 0, 0, 0);
  for (const offset of [-78, -52, -26, 0, 26, 52, 78]) fastener(table, offset, 38, 44, 1.25);
  for (const side of [-1, 1]) box(table, light, 0, 45, side * 41, 173, 1.6, 1.7);
  fence(table, 0, -78, 217, 85, 0, true);
  fence(table, 0, 56, 216, 43, 0, true);
  for (const side of [-1, 1]) fence(table, side * 108, -11, 134, 85, 90, true);
  placementArm(table, updates, moldHeight);
}

export function prepCell(root, updates) {
  cutter(root, -100, 47, 1.08, updates);
  layup(root, 141, -20, 1, updates);
  terminal(root, -208, 64, .7, 32);
  terminal(root, 66, 139, .78, 26);
  conveyor(root, 82, 53, 130, 52);
  fence(root, -160, -77, 174, 67, 25);
  fence(root, -260, -6, 83, 67, 62);
  fence(root, 22, -24, 101, 64, 80);
  fence(root, 3, -71, 52, 64, 7);
  fence(root, 42, 29, 56, 64, -32);
  fence(root, 251, -27, 88, 56, 90);
  beacon(root, -51, -88, 78);
}

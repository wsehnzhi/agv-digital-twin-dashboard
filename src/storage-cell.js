import { beacon, box, conveyor, cylinder, fastener, fence, finish, group, halo, terminal } from './machine-kit.js';

const { enamel, ice, steel, chrome, blue, frame, dark, rubber, gold, cyan, edge, glass, light, orange } = finish;

function coldStore(root) {
  const store = group(root, 'Refrigerated rolls', -125, 0, 20, 33);
  store.userData.footprint = [172, 163];
  box(store, ice, 0, 58, -10, 153, 116, 115, 3);
  box(store, enamel, 0, 117, 0, 155, 6, 136, 2);
  for (const panel of [-51, 0, 51]) {
    box(store, steel, panel, 120, 0, 50, 1, 129, .45);
    for (const end of [-59, 59]) fastener(store, panel - 20, 120.5, end, 1.1, 'y');
  }
  box(store, blue, 0, 3, 58, 152, 5, 22, 1);
  box(store, cyan, 0, 3, 69, 151, 1.1, 1);
  box(store, frame, 0, 113, 60, 148, 3, 12);
  box(store, dark, 0, 58, 50, 144, 111, 7);
  for (const offset of [-75, -24, 24, 75]) {
    box(store, blue, offset, 58, 59, 3, 116, 12, .8);
    box(store, edge, offset, 58, 65, .85, 116, 1);
  }
  for (let row = 0; row < 4; row++) {
    const level = 15 + row * 27;
    box(store, frame, 0, level - 12, 61, 149, 2, 21);
    for (const offset of [-50, 0, 50]) {
      cylinder(store, steel, offset, level, 65, 10.6, 36, 'x');
      for (const side of [-1, 1]) cylinder(store, chrome, offset + side * 17, level, 65, 10.9, 1.4, 'x');
      cylinder(store, ice, offset - 18, level, 65, 10.5, 2, 'x');
      cylinder(store, frame, offset - 19, level, 65, 7.7, 1, 'x');
      cylinder(store, chrome, offset - 20, level, 65, 5.8, 2, 'x');
      cylinder(store, rubber, offset - 21, level, 65, 4.2, 1, 'x');
    }
  }
  box(store, steel, -77, 37, 0, 2, 74, 51);
  for (const side of [-1, 1]) {
    box(store, ice, -78.2, 37, side * 12.5, 1, 72, 24);
    box(store, frame, -79, 36, side * 4, 1, 11, 2);
    for (const level of [10, 62]) cylinder(store, chrome, -79, level, side * 23, 1, 8);
    for (const level of [7, 107]) fastener(store, -77, level, side * 52, 1.35, 'x');
  }
  for (let spoke = 0; spoke < 6; spoke++) {
    const branch = group(store, 'Snowflake', -79, 90, 0);
    branch.rotation.x = spoke * Math.PI / 3;
    box(branch, light, 0, 5, 0, 1, 10, 1.3);
    for (const side of [-1, 1]) box(branch, light, 0, 7, side * 1.3, 1, 4, 1).rotation.x = side * .85;
  }
  for (const side of [-1, 1]) {
    fence(store, side * 80, 0, 145, 132, 90, true);
    fence(store, 0, side * 72.5, 160, 132, 0, true);
  }
  box(store, glass, 0, 132, 0, 160, .6, 145);
  for (const offset of [-28, 28]) box(store, edge, offset, 132, 0, 1, .8, 145);
}

function shelving(root, updates) {
  const rack = group(root, 'Automated rack', 51, 0, -88, 32);
  rack.userData.footprint = [211, 101];
  for (let row = 0; row < 4; row++) {
    const level = 4 + row * 27;
    box(rack, frame, 0, level, 0, 190, 3, 85);
    box(rack, gold, 0, level + 2, 43, 190, 1.6, 2);
    for (let column = 0; column < 10; column++) {
      const offset = column * 19 - 85.5;
      box(rack, (row + column) % 3 ? enamel : ice, offset, level + 13, 18, 17, 18, 45, 1);
      box(rack, steel, offset, level + 21, 18, 18, 2, 46);
      box(rack, frame, offset, level + 11, 41, 6, 2, 1);
      box(rack, steel, offset - 7, level + 13, 41, 1, 16, .6);
      box(rack, dark, offset, level + 4, 41, 15, 1.4, 1);
    }
  }
  for (let column = 0; column <= 5; column++) {
    const offset = column * 38 - 95;
    for (const side of [-1, 1]) {
      box(rack, blue, offset, 58, side * 43, 3, 116, 4);
      box(rack, chrome, offset + 1, 58, side * 45, .65, 116, .75);
    }
    box(rack, ice, offset, 115, 0, 3, 3, 90);
  }
  for (const side of [-1, 1]) {
    for (const level of [16, 46, 76]) {
      box(rack, frame, side * 95, level, 0, 2, 2, 92).rotation.x = side * .32;
    }
    fence(rack, 0, 45 * side, 194, 128, 0, true);
    fence(rack, 97 * side, 0, 90, 128, 90, true);
    box(rack, blue, 0, 115, 43 * side, 194, 5, 4);
  }
  box(rack, glass, 0, 128, 0, 194, .5, 90);
  for (const offset of [25, 46]) {
    box(rack, gold, offset, 62, 54, 6, 122, 8, 1);
    box(rack, orange, offset + 2, 62, 58, 1, 117, 1);
    box(rack, chrome, offset, 62, 59, 1, 118, 2);
  }
  for (const level of [4, 122]) {
    box(rack, gold, 35, level, 54, 33, 5, 15, 1);
    for (const offset of [25, 46]) fastener(rack, offset, level, 62);
  }
  cylinder(rack, dark, 35, 62, 52, 1.3, 114);
  const lift = group(rack, 'Lift', 35, 7, 60);
  lift.userData.moving = true;
  box(lift, dark, 0, 0, 0, 37, 5, 25);
  box(lift, gold, 0, 4, 0, 35, 3, 24);
  box(lift, ice, 0, 12, 5, 15, 13, 13, 1);
  updates.push(seconds => { lift.position.y = 7 + 42 * (1 - Math.cos(seconds * Math.PI / 6)); });
}

export function vehicle(parent, left, depth, scale, yaw, updates, travel) {
  const cart = group(parent, 'AGV', left, 0, depth, yaw, scale);
  cart.userData.moving = true;
  box(cart, rubber, 0, 6, 0, 46, 8, 40, 3);
  halo(cart, 0x22beff, 0, .45, 0, 83, 86, .9).rotation.x = -Math.PI / 2;
  box(cart, enamel, 0, 14, 0, 51, 15, 44, 5);
  box(cart, dark, 0, 21, 0, 48, 5, 41, 2);
  box(cart, ice, 0, 24, 0, 48, 3, 43, 1);
  box(cart, enamel, 0, 32, 0, 37, 15, 33, 3);
  box(cart, dark, 0, 32, 0, 38, 8, 34, 2);
  box(cart, enamel, 0, 39, 0, 43, 4, 37, 1);
  cylinder(cart, frame, 0, 42, 0, 6, 3);
  box(cart, dark, 0, 8, 21, 29, 6, 3, 1);
  for (const offset of [-14, 14]) {
    box(cart, cyan, offset, 9, 22, 6, 4, 2, .8);
    box(cart, chrome, offset, 32, 17, 1.5, 10, 1);
  }
  const wheels = [];
  for (const side of [-1, 1]) {
    box(cart, cyan, 0, 13, side * 22, 19, 4, 1);
    box(cart, cyan, side * 25.5, 12, 0, 1, 4, 12);
    box(cart, orange, side * 19, 32, 0, 1, 4, 10);
    for (const end of [-1, 1]) {
      const wheel = group(cart, 'Drive wheel', 23 * side, 6, end * 13);
      wheel.userData.moving = true;
      cylinder(wheel, rubber, 0, 0, 0, 6, 6, 'x');
      cylinder(wheel, chrome, 3 * side, 0, 0, 3, 1, 'x');
      box(wheel, frame, 4 * side, 0, 0, .5, 2, 5);
      wheels.push(wheel);
    }
  }
  updates.push(seconds => {
    const distance = travel * (1 - Math.cos(seconds * Math.PI / 5));
    cart.position.z = depth - distance * Math.cos(cart.rotation.y);
    cart.position.x = left - distance * Math.sin(cart.rotation.y);
    for (const wheel of wheels) wheel.rotation.x = -distance / (6 * scale);
  });
}

export function storageCell(root, updates) {
  coldStore(root);
  shelving(root, updates);
  const transfer = conveyor(root, 22, 75, 146, 59, 29);
  const tote = group(transfer, 'Inspection tray', 0, 25, 0);
  tote.userData.moving = true;
  box(tote, blue, 0, 1, 0, 23, 2, 19);
  box(tote, enamel, 0, 6, 0, 21, 9, 17, 1);
  updates.push(seconds => { tote.position.z = 52 * Math.sin(seconds * .72); });
  terminal(root, -38, 126, .81, 32);
  vehicle(root, 170, 112, 1.03, 34, updates, 40);
  const station = group(root, 'Buffer station', 205, 0, -60, -30);
  station.userData.footprint = [96, 58];
  box(station, frame, 0, 19, 0, 74, 38, 37, 2);
  box(station, steel, 0, 39, 0, 78, 4, 41);
  for (const offset of [-24, 0, 24]) {
    box(station, ice, offset, 20, 19, 22, 33, 2);
    for (const level of [13, 28]) box(station, dark, offset, level, 21, 19, 12, 1);
  }
  for (const side of [-1, 1]) {
    fence(station, 0, side * 24, 92, 62, 0, true);
    fence(station, side * 46, 0, 48, 62, 90, true);
  }
  beacon(station, 24, -12, 78);
}

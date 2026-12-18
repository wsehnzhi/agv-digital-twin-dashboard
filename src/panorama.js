import * as THREE from 'three';
import { box, cylinder, fastener, fence, finish, grille, group, halo, part, pipe, terminal } from './machine-kit.js';

const { blue, ice, steel, chrome, dark, enamel, frame, red, gold, edge, heat, orange } = finish;
const sides = [-1, 1];
const alloy = steel.clone();
alloy.setValues({ color: 0xc4daee, metalness: .64, roughness: .42 });
alloy.onBeforeCompile = ice.onBeforeCompile;
const cabinetPanel = alloy.clone();
cabinetPanel.setValues({ color: 0xb3d5fc, metalness: .48, roughness: .46, anisotropy: .32 });
cabinetPanel.onBeforeCompile = ice.onBeforeCompile;
const carbon = new THREE.MeshStandardMaterial({ color: 0x191716, metalness: .22, roughness: .65 });
const filament = new THREE.MeshStandardMaterial({ color: 0x332e29, metalness: .35, roughness: .6 });
const amber = new THREE.MeshBasicMaterial({ color: 0xa43313, toneMapped: false });
const turquoise = new THREE.MeshBasicMaterial({ color: 0x43ffec, toneMapped: false });

const lineSpeed = 18;
const travel = { value: 0 };
const creelRadius = 5.45;

const tow = new THREE.MeshStandardMaterial({ color: 0x262220, roughness: .42, metalness: .42 });
tow.defines = { USE_UV: '' };
const storedTow = tow.clone();
storedTow.defines = { USE_UV: '', STORED: '' };
const unwindingTow = tow.clone();
unwindingTow.defines = { USE_UV: '', CREEL_RADIUS: creelRadius };
storedTow.onBeforeCompile = tow.onBeforeCompile = unwindingTow.onBeforeCompile = shader => {
  shader.uniforms.travel = travel;
  shader.fragmentShader = 'uniform float travel;\n' + shader.fragmentShader;
  shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
    vec3 rollNormal = inverseTransformDirection(normal, viewMatrix);
    vec3 view = inverseTransformDirection(isOrthographic ? vec3(0., 0., 1.) : normalize(vViewPosition), viewMatrix);
    float height = rollNormal.y - .32 * (view.y - .36);
    float strands = vUv.y * 19.0;
    float grain = sin(strands * 6.283) * (1.0 - smoothstep(.22, .6, fwidth(strands)));
    float variation = .87 + .09 * sin(strands * 2.1) + .08 * cos(strands * 3.6) + .12 * grain;
    float band = height - .79;
    float sheen = .21 * exp(-band * band * 90.0) + .068 * exp(-band * band * 10.0);
    float edgeLight = .032 * exp(-pow(abs(height - .27) * 5.0, 2.0));
    outgoingLight = mix(outgoingLight, vec3(dot(outgoingLight, vec3(.3, .59, .11))), .67);
    outgoingLight += variation * (sheen * vec3(1., .96, .91) + edgeLight * vec3(.66, .8, 1.));
    #ifndef STORED
    float angle = vUv.x * 6.2831853;
    #ifdef CREEL_RADIUS
      angle -= travel / CREEL_RADIUS;
    #endif
    float winding = angle * 3. + .38 * sin(angle * 2.) + .32 * vUv.y;
    float ridge = pow(max(0., cos(winding)), 5.);
    outgoingLight *= .58 + .34 * sin(winding) + .95 * ridge;
    outgoingLight += vec3(.085, .082, .079) * ridge;
    #endif
    #include <opaque_fragment>
  `);
};

const sheet = new THREE.MeshStandardMaterial({ color: 0x302922, roughness: .66, metalness: .22 });
sheet.defines = { USE_UV: '' };
sheet.onBeforeCompile = shader => {
  shader.uniforms.travel = travel;
  shader.vertexShader = 'varying vec2 webPosition;\n' + shader.vertexShader.replace(
    '#include <begin_vertex>', '#include <begin_vertex>\nwebPosition = position.xz;'
  );
  shader.fragmentShader = 'uniform float travel; varying vec2 webPosition;\n' + shader.fragmentShader;
  shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `
    #include <color_fragment>
    float fiber = vUv.y * 27.;
    float contrast = 1. - smoothstep(.24, .6, fwidth(fiber));
    diffuseColor.rgb *= 1. + .23 * contrast * sin(6.283 * fiber) + .11 * cos(fiber * 2.36);
  `).replace('#include <opaque_fragment>', `
    float luminanceSheet = dot(outgoingLight, vec3(.3, .59, .11));
    outgoingLight = mix(outgoingLight, luminanceSheet * vec3(1., .96, .92), .82);
    float along = webPosition.x - travel + .09 * webPosition.y;
    float weave = along * .26 + .34 * sin(along * .11);
    float glint = pow(max(0., cos(weave)), 6.);
    outgoingLight *= .78 + .24 * sin(weave) + .09 * cos(weave * 3.);
    outgoingLight += vec3(.096, .1, .105) * glint;
    #include <opaque_fragment>
  `);
};

const windingEnd = carbon.clone();
windingEnd.defines = { USE_UV: '' };
windingEnd.onBeforeCompile = shader => {
  shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
    vec2 radial = vUv - .5;
    float reflection = pow(abs(normalize(radial).x), 8.);
    float layers = .72 + .28 * cos(length(radial) * 65.);
    outgoingLight += vec3(.14, .135, .13) * reflection * layers;
    #include <opaque_fragment>
  `);
};

const sleeve = new THREE.CylinderGeometry(1, 1, 1, 64, 1, true);
const core = new THREE.MeshStandardMaterial({ color: 0xc2af96, roughness: .54, metalness: .18 });
const bore = new THREE.MeshStandardMaterial({ color: 0x100e0c, side: THREE.BackSide });

function woundRoll(parent, left, level, depth, radius, length, opening, rim, horizontal = false, surface = tow) {
  const roll = group(parent, 'Wound tow', left, level, depth, horizontal ? -90 : 0);
  if (surface === unwindingTow) roll.rotateZ(level * .7 + depth * .46 + left);
  for (const [material, size, width] of [[surface, radius, length], [bore, opening, length + .6]]) {
    const wall = part(roll, material, sleeve, 0, 0, 0);
    wall.scale.set(size, width, size);
    wall.rotation.x = Math.PI / 2;
  }
  for (const side of sides) {
    const end = group(roll, 'Core lip', 0, 0, side * length / 2, side > 0 ? 0 : 180);
    part(end, surface === tow ? windingEnd : carbon, new THREE.RingGeometry(opening, radius, 48), 0, 0, 0);
    const lip = part(end, rim, sleeve, 0, 0, .15);
    lip.rotation.x = Math.PI / 2;
    lip.scale.set(opening * 1.39, .3, opening * 1.39);
    part(end, rim, new THREE.RingGeometry(opening, opening * 1.39, 32), 0, 0, .3);
  }
}

function station(root, name, left, depth, width, length) {
  const unit = group(root, name, left, 0, depth);
  unit.userData.footprint = [width, length];
  return unit;
}

function feed(root) {
  for (const [bank, left] of [-253, -215].entries()) {
    const rack = station(root, 'Carbon tow creel', left, -22, 29, 82);
    for (const side of sides) {
      for (const end of sides) {
        box(rack, alloy, side * 12, 33, end * 38, 1.6, 66, 1.6);
        box(rack, steel, side * 12, .8, end * 38, 4, 1.5, 4);
      }
      for (let row = 0; row <= 4; row++) {
        const level = 6 + row * 15;
        box(rack, alloy, side * 12, level, 0, 1.5, 1.6, 77);
        box(rack, alloy, 0, level, side * 38, 25, 1.6, 1.6);
      }
    }
    for (let row = 0; row < 4; row++) {
      for (let spool = 0; spool < 5; spool++) {
        const level = 13.5 + row * 15;
        const offset = (spool - 2) * 15;
        box(rack, alloy, 0, level - 6.45, offset, 24, 2, 3);
        for (const side of sides) woundRoll(rack, side * 5.8, level, offset, creelRadius, 9.8, 1.84, alloy, true, unwindingTow);
        const guide = 17 + (row * 5 + spool) * .89 + bank * 18;
        pipe(root, filament, .23, [left + 8, level + 5.4, offset - 22], [left + 10 - spool * 2, level + 5.4, 18 + (3 - row) * 2 + spool * .55 + bank * 8], [-197, 28, guide]);
      }
    }
  }
  const table = station(root, 'Tow spreading comb', -173, 35, 56, 50);
  for (const side of sides) {
    box(table, alloy, 0, 23, side * 23, 54, 5, 2, .45);
    box(table, steel, 0, 6, side * 23, 47, 2, 2);
    box(table, steel, side * 22, 6, 0, 2, 2, 46);
    for (const end of sides) {
      box(table, alloy, side * 22, 12, end * 23, 2.6, 22, 2.6);
      cylinder(table, dark, side * 22, 1, end * 23, 1.9, 2);
      cylinder(table, chrome, side * 24, 24, end * 24, 1.6, 2, 'z');
    }
  }
  cylinder(table, steel, -24, 24, 0, 4, 45, 'z');
  box(table, alloy, -24, 32, 0, 2, 2, 42);
  for (let thread = 0; thread < 50; thread++) {
    const offset = (thread - 24.5) * .72;
    box(table, steel, -24, 29, offset, .45, 6, .27);
    box(table, sheet, 0, 28, offset, 48, .32, .56);
  }
  terminal(root, -225, 64, .44);
}

function exhaust(root) {
  const cabinet = station(root, 'Exhaust controls', -131, -81, 35, 33);
  box(cabinet, dark, 0, 2, 0, 33, 4, 30);
  box(cabinet, blue, 0, 25, 0, 33, 45, 30, 1);
  for (const side of sides) {
    box(cabinet, cabinetPanel, side * 8, 25, 15, 15.3, 42, 1.5, .52);
    box(cabinet, chrome, side * 1.6, 24, 16, .8, 6, 1);
    grille(cabinet, side * 8, 7, 15.7, 8, 3);
    box(cabinet, dark, side * 8, 38, 16, 9, 7, 1);
    box(cabinet, blue, side * 8, 38, 16.6, 7, 5, .3);
  }
  for (const [index, lamp] of [edge, gold, red].entries()) cylinder(cabinet, lamp, 5 + index * 3, 32, 16, .8, 2, 'z');
  pipe(root, chrome, 3.1, [-131, 47, -81], [-131, 90, -81],
    [-70, 90, -81], [-70, 63, -81], [-70, 63, 35]);
  for (const left of [-121, -96, -79]) cylinder(root, steel, left, 90, -81, 3.62, .9, 'x');
  for (const depth of [-67, -35, 8]) cylinder(root, steel, -70, 63, depth, 3.65, 1, 'z');
  for (const level of [48, 65, 81]) cylinder(root, steel, -131, level, -81, 3.65, 1);
}

function doorPanel() {
  const outline = new THREE.Shape();
  outline.moveTo(-11.5, -21);
  outline.lineTo(11.5, -21);
  outline.lineTo(11.5, 21);
  outline.lineTo(-11.5, 21);
  outline.closePath();
  const window = new THREE.Path();
  window.absarc(-5, -8, 2, Math.PI, 1.5 * Math.PI);
  window.absarc(5, -8, 2, 1.5 * Math.PI, 2 * Math.PI);
  window.absarc(5, 8, 2, 0, Math.PI / 2);
  window.absarc(-5, 8, 2, Math.PI / 2, Math.PI);
  window.closePath();
  outline.holes.push(window);
  return new THREE.ExtrudeGeometry(outline, {
    depth: 2, bevelThickness: .35, bevelSize: .35, bevelSegments: 2, curveSegments: 4,
  });
}

function oven(root, updates) {
  const panel = doorPanel();
  const oven = station(root, 'Six-zone radiant oven', -74, 35, 148, 68);
  box(oven, frame, 0, 5, 0, 144, 4, 61, .6);
  box(oven, alloy, 0, 13, 0, 143, 13, 60, 1);
  box(oven, alloy, 0, 44, 0, 143, 12, 60, 1);
  for (const side of sides) {
    if (side < 0) box(oven, steel, 0, 29, -27, 143, 19, 6);
    box(oven, heat, side * 62, 36, 0, 2, 2, 45);
    const flare = halo(oven, 0xff6618, side * 73, 29, 0, 65, 40, .85);
    flare.rotation.y = Math.PI / 2;
    for (let index = -3; index <= 3; index++) {
      cylinder(oven, chrome, index * 23, 2, side * 27, 1.6, 4);
      cylinder(oven, dark, index * 23, .7, side * 27, 2, 1);
    }
  }
  box(oven, amber, 0, 37.8, 0, 142, .6, 58);
  box(oven, orange, 0, 29, -23, 142, 19, 1);
  box(oven, amber, 0, 19.6, 0, 142, .5, 60);
  pipe(oven, chrome, 3.45, [-60, 50, 0], [-60, 63, 0], [60, 63, 0], [60, 50, 0]);
  for (let index = 0; index < 6; index++) {
    const left = -60 + index * 24;
    const sign = index % 2 ? -1 : 1;
    if (index > 0 && index < 5) cylinder(oven, chrome, left, 56, 0, 3.25, 12);
    for (const level of [50.6, 56]) cylinder(oven, steel, left, level, 0, 4.3, 1);
    cylinder(oven, steel, left + sign * 8, 63, 0, 3.9, 1, 'x');
    box(oven, steel, left, 50, 0, 23.6, 1, 59, .4);
    const door = group(oven, 'Insulated door', left, 0, 31);
    part(door, alloy, panel, 0, 28, 0);
    box(door, amber, 0, 29, -14, 24, 18, 1);
    box(door, orange, 0, 28.5, -7, 24, .45, 13);
    for (const offset of [-9, -3, 3, 9]) {
      cylinder(door, amber, offset, 24.5, -6, 2.9, 11, 'z');
      cylinder(door, filament, offset, 24.5, -.5, 1, .5, 'z');
    }
    for (const depth of [-12, -9, -6, -3]) box(door, heat, 0, 28.85, depth, 24, .24, .51);
    halo(door, 0xff7819, 0, 28, 2.6, 23, 28, .56);
    box(door, dark, 0, 43, 2, 9, 4, 1, .36);
    for (const tick of [-2, 0, 2]) box(door, red, tick, 43, 2.6, .9, 1.5, .2);
    grille(door, 0, 10, 2.2, 9, 3);
    for (const level of [13, 40]) box(door, chrome, -sign * 10.2, level, 2.6, 4, 1.7, 2, .4);
    pipe(door, carbon, .8, [sign * 9, 23, 2], [sign * 9, 23, 5], [sign * 9, 33, 5], [sign * 9, 33, 2]);
  }
  halo(oven, 0xff6318, 0, 27, 35, 193, 44, .08);
  steam(oven, updates);
}

function steam(oven, updates) {
  const time = { value: 0 };
  const vapor = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
    blending: THREE.AdditiveBlending, uniforms: { time },
    vertexShader: `
      varying vec2 local;
      void main() {
        local = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      varying vec2 local;
      uniform float time;
      float hash(vec2 cell) {
        vec3 seed = fract(cell.xyx * vec3(.1031, .1030, .0973));
        seed += dot(seed, seed.yzx + 33.33);
        return fract((seed.x + seed.y) * seed.z);
      }
      float noise(vec2 point) {
        vec2 cell = floor(point);
        vec2 mixBy = smoothstep(0., 1., fract(point));
        return mix(mix(hash(cell), hash(cell+vec2(1,0)), mixBy.x),
                   mix(hash(cell+vec2(0,1)), hash(cell+1.), mixBy.x), mixBy.y);
      }
      void main() {
        float height = local.y;
        float lane = local.x;
        float seed = floor(lane) * 13.;
        float phase = time * (.72 + .21 * sin(seed)) + seed;
        vec2 flow = vec2(lane * 2.8 + seed, height * 4. - phase);
        float bend = noise(flow * .84) - .5;
        float curl = noise(flow * 2.4 + bend * 2.);
        float lateral = fract(lane) - .5 + (bend + .38 * (curl - .5)) * (.32 + .82 * height);
        float veil = noise(flow * vec2(5., 2.) + curl * 1.7 + bend * 3.);
        float density = exp(-abs(lateral) * (7. - height * 4.)) * (.23 + .77 * veil);
        density *= smoothstep(0., .08, height) * (1. - smoothstep(.24, 1., height));
        density *= smoothstep(0., .16, min(fract(lane), 1. - fract(lane)));
        gl_FragColor = vec4(mix(vec3(1.,.37,.15),vec3(.76,.66,.58),height), density * .54);
        #include <colorspace_fragment>
      }`,
  });
  function plume(width, height, lanes, offset) {
    const plane = new THREE.PlaneGeometry(width, height);
    const uv = plane.attributes.uv;
    for (let index = 0; index < uv.count; index++) uv.setX(index, uv.getX(index) * lanes + offset);
    return plane;
  }
  for (const side of sides) {
    part(oven, vapor, plume(144, 58, 6, side * 6), 0, 78, side * 13);
    for (let index = 0; index < 6; index++) {
      part(oven, vapor, plume(25, 44, 1, side * 16 + index), -60 + index * 24, 71, side * 13).rotation.y = Math.PI / 2;
    }
  }
  updates.push(seconds => { time.value = seconds; });
}

function rollerFinish(base) {
  const material = base.clone();
  material.defines = { USE_UV: '' };
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      float turn = vUv.x * 12.56637 + .16 * vUv.y;
      float polish = pow(max(0., cos(turn)), 4.);
      outgoingLight *= .76 + .44 * sin(turn) + .62 * polish;
      outgoingLight += vec3(.14, .16, .18) * polish;
      #include <opaque_fragment>
    `);
  };
  return material;
}

const groundSteel = rollerFinish(steel);
const polishedChrome = rollerFinish(chrome);
const rubber = rollerFinish(carbon);

function rotatingShaft(unit, left, level, radius, direction, updates) {
  const spindle = group(unit, 'Rotating shaft', left, level, 0);
  spindle.userData.moving = true;
  updates.push(seconds => { spindle.rotation.z = direction * seconds * lineSpeed / radius; });
  return spindle;
}

function shaftEnd(spindle, depth, radius) {
  cylinder(spindle, alloy, 0, 0, depth, radius, 1.8, 'z');
  box(spindle, dark, -radius * .36, 0, depth + .94, radius * 1.1, radius * .42, .12);
  fastener(spindle, radius * .52, 0, depth + 1, radius * .27);
}

function roll(unit, material, left, level, radius, length, updates, direction = 1) {
  const spindle = rotatingShaft(unit, left, level, radius, direction, updates);
  cylinder(spindle, material, 0, 0, 0, radius, length, 'z');
  cylinder(spindle, chrome, 0, 0, 0, radius * .38, length + 18, 'z');
  for (const side of sides) {
    cylinder(spindle, steel, 0, 0, side * (length / 2 + .7), radius * .8, 1.4, 'z');
  }
  shaftEnd(spindle, length / 2 + 9, radius * .68);
}

const bronze = new THREE.MeshStandardMaterial({ color: 0xb38b65, metalness: .74, roughness: .34 });

function housing(unit, material, depth, thickness, points) {
  const outline = new THREE.Shape(points.map(([left, level]) => new THREE.Vector2(left, level)));
  outline.closePath();
  part(unit, material, new THREE.ExtrudeGeometry(outline, {
    depth: thickness, bevelSize: .35, bevelThickness: .35, bevelSegments: 3,
  }), 0, 0, depth);
}

function takeUpWinder(root, updates) {
  const unit = station(root, 'Take-up winder', 222, 35, 62, 88);
  box(unit, blue, 4, 3, 0, 44, 6, 72, .7);
  const back = [[-29, 0], [27, 0], [27, 58], [-25, 58], [-29, 54]];
  housing(unit, blue, -45, 2, back);
  housing(unit, enamel, -42.9, 13, back);
  box(unit, steel, 0, 29, -29.8, .45, 58, .4);
  box(unit, steel, 0, 58.1, -36.4, .45, .35, 13);
  box(unit, steel, -29.3, 30, -36.4, .3, .4, 13);
  grille(group(unit, 'Side vents', -29.4, 0, -36, -90), 0, 14, 0, 7, 4);

  const cover = [[5, 3], [28, 3], [28, 55], [26, 58], [8, 58], [5, 55]];
  housing(unit, blue, 26, 9, cover);
  housing(unit, enamel, 35, 9, cover);
  box(unit, dark, 16.5, 1.5, 35, 23, 3, 18, .4);
  box(unit, steel, 16.5, 25, 44.3, 23, .35, .3);
  grille(unit, 17, 8, 44.5, 10, 4);
  box(unit, dark, 16.5, 43, 44.6, 19, 19, 1, .5);
  box(unit, ice, 16.5, 44.5, 45.2, 14, 10, .25);
  for (const [index, color] of [edge, frame, orange].entries()) {
    box(unit, color, 12 + index * 4.5, 42.6, 45.4, 3.4, 3.8, .2);
  }
  box(unit, frame, 16.5, 48, 45.4, 13, .8, .2);
  for (const [index, lamp] of [edge, ice, turquoise, gold, red].entries()) {
    cylinder(unit, lamp, 10 + index * 3.2, 36, 45.4, .75, .9, 'z');
  }
  fastener(unit, 10, 29, 44.5, .7);
  cylinder(unit, gold, 17, 29, 44.8, 1.65, 1, 'z');
  cylinder(unit, red, 17, 29, 45.6, 1.12, 1, 'z');
  cylinder(unit, steel, 21, 60, 36, .65, 4);
  for (const [index, lamp] of [turquoise, gold, red].entries()) {
    cylinder(unit, lamp, 21, 63 + index * 2, 36, 1.35, 2, 'y');
  }

  for (const [left, radius] of [[7, 2], [22, 1.5]]) {
    cylinder(unit, alloy, left, 52, -2, radius, 56, 'z');
    for (const depth of [-29, 25]) cylinder(unit, steel, left, 52, depth, radius + .8, 2, 'z');
  }
  for (const [level, direction] of [[43, 1], [18, -1]]) {
    const shaft = rotatingShaft(unit, 6, level, 2.8, direction, updates);
    cylinder(shaft, rubber, 0, 0, -2, 2.8, 56, 'z');
    for (const depth of [-29, 25]) cylinder(unit, steel, 6, level, depth, 3.6, 2, 'z');
  }
  housing(unit, enamel, 31, 6, [[-17, 39], [5, 34], [5, 51], [-17, 47]]);
  box(unit, blue, -9, .7, 34, 27, 1.4, 12);
  box(unit, enamel, -9, 3, 34, 27, 3.2, 12, .5);
  housing(unit, enamel, 30, 7, [[-20, 5], [-2, 5], [-2, 21], [-4, 23], [-17, 23], [-20, 20]]);
  box(unit, alloy, -12, 13, 37.6, 1.5, 16, 2, .25);
  for (const left of [-20, 1]) fastener(unit, left, 4.65, 38, .8, 'y');

  for (const [level, radius, direction] of [[19, 9, -1], [43, 8.3, 1]]) {
    const spindle = rotatingShaft(unit, -17, level, radius, direction, updates);
    cylinder(spindle, chrome, 0, 0, 3, 2.45, 68, 'z');
    woundRoll(spindle, 0, 0, 0, radius, 40, 2.5, bronze);
    for (const side of sides) {
      cylinder(spindle, bronze, 0, 0, side * 21, 4.1, 2, 'z');
      cylinder(spindle, dark, 0, 0, side * 22.6, 3.1, 1.2, 'z');
      cylinder(spindle, alloy, 0, 0, side * 24, 2.8, 1.5, 'z');
    }
    cylinder(unit, steel, -17, level, -29, 4.6, 2, 'z');
    cylinder(unit, enamel, -17, level, 34, 4.35, 8, 'z');
    cylinder(unit, steel, -17, level, 38, 3, 1.5, 'z');
    shaftEnd(spindle, 39, 2.65);
  }
}

function finishing(root, updates) {
  const press = station(root, 'Calender', 54, 35, 36, 76);
  for (const side of sides) {
    box(press, alloy, 0, 26, side * 31, 30, 50, 4, .8);
    for (const left of [-12, 12]) {
      box(press, steel, left, 1, side * 31, 9, 2, 10, .45);
      if (side > 0) fastener(press, left, 47, 33, 1.4);
    }
  }
  for (const [index, level] of [11, 22, 34, 45].entries()) {
    roll(press, groundSteel, 0, level, 5.45, 55, updates, index % 2 ? -1 : 1);
    cylinder(press, dark, 0, level, 33.3, 5.2, 1, 'z');
  }
  for (const left of [-10, 10]) {
    cylinder(press, steel, left, 27, 37, 4.4, 9, 'z');
    fastener(press, left, 27, 42, 1.8);
  }
  pipe(press, carbon, .52, [10, 27, 40], [14, 14, 40], [9, 5, 40], [2, 6, 40], [0, 11, 40]);

  const gate = station(root, 'Optical inspection', 95, 35, 17, 88);
  for (const side of sides) {
    box(gate, enamel, 0, 28, side * 39, 12, 55, 9, 1.3);
    box(gate, steel, 0, 1, side * 39, 17, 2, 14, .6);
    box(gate, turquoise, -4, 29, side * 34.3, 1, 47, .6);
    box(gate, enamel, 0, 55, side * 35, 12, 9, 11, 1).rotation.x = side * .76;
  }
  box(gate, enamel, 0, 58, 0, 12, 7, 66, 1);
  box(gate, dark, -6, 57, 0, 1, 4, 14);
  box(gate, turquoise, 0, 54, 0, 5, 1, 5);
  box(gate, dark, 0, 34, 44, 10, 9, 2, .5);
  box(gate, edge, 0, 34, 45.1, 7, 6, .3);
  for (const [index, lamp] of [edge, gold, red].entries()) cylinder(gate, lamp, 3 * index - 3, 26, 44, .9, 2, 'z');
  const scan = new THREE.MeshBasicMaterial({ color: 0x19ffdf, transparent: true, opacity: .22, depthWrite: false, blending: THREE.AdditiveBlending });
  part(gate, scan, new THREE.ConeGeometry(1, 26, 32, 1, true), 0, 41.4, 0).scale.set(6, 1, 23);
  box(gate, turquoise, 0, 28.55, 0, 1, .25, 40);
  const glow = halo(gate, 0x00ffdf, 0, 40, 0, 55, 51, .34);
  glow.rotation.y = -1.12;
  updates.push(seconds => { scan.opacity = .26 + .06 * Math.sin(seconds * 3); });

  const guide = station(root, 'Tension rollers', 143, 35, 30, 68);
  for (const side of sides) {
    box(guide, alloy, 0, 10, side * 28, 26, 19, 6, .8);
    box(guide, steel, 0, 1, side * 28, 30, 2, 9);
    for (const left of [-10, 10]) {
      box(guide, alloy, left, 26, side * 28, 6, 17, 6, .65);
      cylinder(guide, chrome, left, 35, side * 28, 1, 4);
    }
  }
  for (const left of [-10, 10]) roll(guide, polishedChrome, left, 31.5, 3.2, 49, updates);
  roll(guide, groundSteel, 0, 16, 4, 49, updates, -1);

  takeUpWinder(root, updates);

  for (const [start, end] of [[-149, -3], [-3, 205]]) {
    box(root, sheet, (start + end) / 2, 28, 35, end - start, .48, 39);
  }
}

function utilities(root) {
  for (const left of [108, 131, 154]) {
    const cooler = station(root, 'Cooling cabinet', left, -83, 23, 40);
    box(cooler, blue, 0, 23, 0, 22.6, 45, 37, .65);
    box(cooler, ice, 0, 45, 0, 22.5, 1.4, 37, .45);
    for (const level of [10, 30]) {
      box(cooler, cabinetPanel, 0, level, 18.8, 19, level === 10 ? 14 : 23, 1.35, .58);
    }
    box(cooler, dark, 7, 28, 19.6, 1.4, 6, .8);
    cylinder(cooler, steel, 0, 46, 0, 9.5, 2);
    cylinder(cooler, dark, 0, 47, 0, 8.7, .3);
    for (let blade = 0; blade < 5; blade++) {
      box(cooler, steel, 0, 47.5, 0, 17, .4, .42).rotation.y = blade * Math.PI / 5;
    }
    cylinder(cooler, chrome, 0, 48, 0, 1.4, 1);
  }
  for (const left of [47, 66]) {
    const tank = station(root, 'Filter vessel', left, -74, 16, 16);
    cylinder(tank, steel, 0, 21, 0, 6.1, 20);
    for (const level of [11, 31]) cylinder(tank, chrome, 0, level, 0, 6.6, 1.6);
    for (const side of sides) {
      for (const end of sides) cylinder(tank, steel, side * 4, 5.5, end * 4, .7, 11);
    }
    box(tank, dark, 0, 25, 6, 3, 4, .6);
  }
  pipe(root, chrome, 1.25, [47, 32, -74], [47, 37, -74], [66, 37, -74], [66, 32, -74]);
  cylinder(root, steel, 55, 40, -74, .6, 6);
  cylinder(root, chrome, 55, 43, -74, 3, 2, 'z');
  cylinder(root, enamel, 55, 43, -72.9, 2.5, .3, 'z');
  box(root, dark, 55, 43, -72.6, .4, 4, .4).rotation.z = -.6;
  for (const level of [20, 28]) cylinder(root, chrome, 84, level, -74, 1.2, 28, 'x');
  for (const [left, width] of [[-200, 113], [49, 94], [134, 86]]) fence(root, left, -109, width, 64, 0, true);
  for (const left of [91, 177]) fence(root, left, -79, 60, 64, 90, true);
  fence(root, 267, -17, 116, 60, 90, true);

  for (const left of [134, 172]) {
    const pallet = station(root, 'Finished UD rolls', left, 106, 33, 31);
    for (const offset of [-13, 0, 13]) box(pallet, steel, offset, 2, 0, 3, 4, 31);
    for (const level of [.6, 4]) box(pallet, alloy, 0, level, 0, 33, 1, 31);
    for (const [level, count] of [[8.9, 3], [16.52, 2]]) {
      for (let index = 0; index < count; index++) {
        const depth = (index - (count - 1) / 2) * 8.8;
        woundRoll(pallet, 0, level, depth, 4.4, 29, 1.65, core, true, storedTow);
      }
    }
  }
}

export function panoramaCell(root, updates) {
  updates.push(seconds => { travel.value = seconds * lineSpeed; });
  feed(root);
  oven(root, updates);
  exhaust(root);
  finishing(root, updates);
  utilities(root);
}

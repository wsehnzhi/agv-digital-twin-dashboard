import * as THREE from 'three';

function grainTexture() {
  const size = 256;
  const data = new Uint8Array(size * size * 4);
  let seed = 8117;
  function noise() {
    seed = Math.imul(seed, 1664525) + 1013904223 | 0;
    return seed / 2147483648;
  }
  for (let row = 0; row < size; row++) {
    const streak = noise();
    let grain = 0;
    for (let column = 0; column < size; column++) {
      const offset = 4 * (row * size + column);
      grain = .91 * grain + .09 * noise();
      const scratch = .58 * streak + .3 * grain + .12 * noise();
      data[offset] = 128 + 15 * noise();
      data[offset + 1] = 154 + 40 * scratch;
      data[offset + 2] = 255;
      data[offset + 3] = 255;
    }
  }
  const texture = new THREE.DataTexture(data, size, size);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

const grain = grainTexture();

function localReflections(shader) {
  const ibl = THREE.ShaderChunk.envmap_physical_pars_fragment.replace(
    'envMapRotation * reflectVec, roughnessToMip',
    'envMapRotation * boxDirection(reflectVec), roughnessToMip',
  );
  shader.fragmentShader = shader.fragmentShader.replace('#include <envmap_physical_pars_fragment>', `
    vec3 boxDirection(vec3 ray) {
      vec3 origin = cameraPosition - vViewPosition * mat3(viewMatrix) - vec3(0., 65., 0.);
      vec3 side = mix(vec3(-1.), vec3(1.), step(vec3(0.), ray));
      vec3 distanceToWall = (vec3(690., 350., 520.) - origin * side) / max(abs(ray), vec3(.0001));
      float travel = min(min(distanceToWall.x, distanceToWall.y), distanceToWall.z);
      return normalize(ray * travel + origin);
    }
    ${ibl}
  `);
}

export function wovenCarbon() {
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      const index = (row * size + col) * 4;
      const warp = (Math.floor(row / 8) + Math.floor(col / 8)) % 4 < 2;
      const strand = warp ? row : col;
      const sheen = Math.sin((strand % 8 + .5) * Math.PI / 8);
      const value = 22 + sheen * (warp ? 44 : 22) + strand % 2 * 8;
      data.set([value * .72, value, value * 1.22, 255], index);
    }
  }
  const weave = new THREE.DataTexture(data, size, size);
  weave.wrapS = weave.wrapT = THREE.RepeatWrapping;
  weave.repeat.set(6, 2.7);
  weave.rotation = Math.PI / 4;
  weave.colorSpace = THREE.SRGBColorSpace;
  weave.generateMipmaps = true;
  weave.minFilter = THREE.LinearMipmapLinearFilter;
  weave.magFilter = THREE.LinearFilter;
  weave.anisotropy = 8;
  weave.needsUpdate = true;
  return new THREE.MeshPhysicalMaterial({
    map: weave, metalness: .22, roughness: .37, clearcoat: .55, clearcoatRoughness: .22,
  });
}

function brushed(color, metalness, roughness, relief, anisotropy) {
  return new THREE.MeshPhysicalMaterial({
    color, metalness, roughness, anisotropy,
    roughnessMap: grain, normalMap: grain, normalScale: new THREE.Vector2(relief, relief),
  });
}

function painted(color, metalness, roughness) {
  return new THREE.MeshPhysicalMaterial({
    color, metalness, roughness, clearcoat: .52, clearcoatRoughness: .16,
  });
}

const alloy = (color, metalness, roughness) =>
  new THREE.MeshStandardMaterial({ color, metalness, roughness });
const lamp = color => new THREE.MeshBasicMaterial({ color, toneMapped: false });

export const finish = {
  enamel: painted(0xe2efff, .31, .31),
  ice: brushed(0x76b5fd, .56, .48, .08, .22),
  steel: brushed(0xb7cce4, .88, .37, .042, .18),
  chrome: alloy(0xe0edff, .96, .125),
  blue: painted(0x136cac, .61, .26),
  frame: alloy(0x235584, .77, .25),
  slate: alloy(0x425b71, .32, .59),
  dark: alloy(0x0b203d, .48, .36),
  rubber: alloy(0x071426, .05, .6),
  gold: painted(0xff9d09, .29, .34),
  glass: new THREE.MeshPhysicalMaterial({
    color: 0x24afff, roughness: .09, clearcoat: .62, transparent: true,
    opacity: .16, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
  }),
  edge: lamp(new THREE.Color(.18, .76, 1.7)),
  light: lamp(new THREE.Color(1.2, 2.2, 3.1)),
  cyan: lamp(new THREE.Color(.015, 1.2, 3.4)),
  orange: lamp(new THREE.Color(2.9, .22, .002)),
  heat: lamp(new THREE.Color(6, 1.68, .15)),
  red: lamp(0xff4220),
};

for (const material of [finish.enamel, finish.blue, finish.ice, finish.frame, finish.glass]) {
  material.onBeforeCompile = localReflections;
}

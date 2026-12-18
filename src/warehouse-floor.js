import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';

const softFloorShader = {
  name: 'SoftFloorReflection',
  uniforms: {
    color: { value: null },
    tDiffuse: { value: null },
    textureMatrix: { value: null },
  },
  vertexShader: `
    uniform mat4 textureMatrix;
    varying vec4 mirrorUV;
    void main() {
      mirrorUV = textureMatrix * vec4(position, 1.0);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    varying vec4 mirrorUV;
    void main() {
      vec2 pixel = mirrorUV.xy / mirrorUV.w;
      vec4 reflection = vec4(0.);
      for (int index = -4; index <= 4; index++) {
        float stepY = float(index);
        vec2 offset = vec2(sin(stepY * 2.3) * .0013, stepY * .0035);
        vec4 sampleColor = texture2D(tDiffuse, pixel + offset);
        reflection += min(sampleColor, vec4(1.65)) * ((5. - abs(stepY)) / 25.);
      }
      gl_FragColor = vec4(reflection.rgb / max(reflection.a, .001), reflection.a * .53);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `,
};

function outline(width, depth, corner) {
  const shape = new THREE.Shape();
  if (corner) {
    const span = width / 2 - corner;
    const reach = depth / 2 - corner;
    shape.absarc(span, reach, corner, 0, Math.PI / 2);
    shape.absarc(-span, reach, corner, Math.PI / 2, Math.PI);
    shape.absarc(-span, -reach, corner, Math.PI, Math.PI * 1.5);
    shape.absarc(span, -reach, corner, Math.PI * 1.5, Math.PI * 2);
    shape.closePath();
    return shape;
  }
  shape.moveTo(-.24, -.5);
  shape.bezierCurveTo(-.32, -.5, -.34, -.45, -.38, -.36);
  shape.lineTo(-.47, -.18);
  shape.bezierCurveTo(-.52, -.06, -.51, .18, -.455, .32);
  shape.lineTo(-.40, .44);
  shape.quadraticCurveTo(-.37, .5, -.30, .5);
  shape.lineTo(.33, .5);
  shape.quadraticCurveTo(.40, .5, .44, .37);
  shape.bezierCurveTo(.51, .18, .53, -.15, .44, -.29);
  shape.quadraticCurveTo(.38, -.38, .31, -.42);
  shape.quadraticCurveTo(.19, -.5, -.24, -.5);
  shape.closePath();
  const size = new THREE.Vector2(width, depth);
  return new THREE.Shape(shape.getPoints(16).map(point => point.multiply(size)));
}

function panelTexture(width, depth, root) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 640;
  const context = canvas.getContext('2d');
  const film = context.createLinearGradient(0, 0, 1024, 0);
  for (const [offset, color] of [[0, '#69b5f1'], [.14, '#2e5374'], [.35, '#6687a6'], [.54, '#163456'], [.78, '#53708c'], [1, '#58adf2']]) {
    film.addColorStop(offset, color);
  }
  context.fillStyle = film;
  context.fillRect(0, 0, 1024, 640);
  for (let index = 0; index < 1024; index += 100) {
    context.fillStyle = '#c2ebff44';
    context.fillRect(index, 0, 1.8, 640);
    context.fillRect(0, index, 1024, 1.8);
    context.fillStyle = '#0e42752a';
    context.fillRect(index + 2, 0, 1, 640);
    context.fillRect(0, index + 2, 1024, 1);
  }
  context.scale(1024 / width, 640 / depth);
  context.translate(width / 2, depth / 2);
  root.traverse(unit => {
    if (!unit.userData.footprint) return;
    const [span, length] = unit.userData.footprint;
    const matrix = unit.matrixWorld.elements;
    context.save();
    context.transform(matrix[0], matrix[2], matrix[8], matrix[10], matrix[12], matrix[14]);
    context.scale(span, length);
    const shadow = context.createRadialGradient(0, 0, .14, 0, 0, .75);
    shadow.addColorStop(0, '#00091aff');
    shadow.addColorStop(.64, '#001532ee');
    shadow.addColorStop(1, '#00153200');
    context.fillStyle = shadow;
    context.fillRect(-1, -1, 2, 2);
    context.restore();
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.repeat.set(1 / width, 1 / depth);
  texture.offset.set(.5, .5);
  texture.anisotropy = 4;
  return texture;
}

export function reflectionFloor(root, width, depth, environment, corner) {
  const group = new THREE.Group();
  const shape = outline(width, depth, corner);
  const surface = new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2);
  const deck = new THREE.Mesh(surface, new THREE.MeshStandardMaterial({
    map: panelTexture(width, depth, root), metalness: .42, roughness: .35,
    envMap: environment, envMapIntensity: .31,
  }));
  if (corner) deck.material.color.setHex(0x586170);
  deck.receiveShadow = true;
  const mirror = new Reflector(new THREE.ShapeGeometry(shape), {
    shader: softFloorShader, textureWidth: 896, textureHeight: 384, multisample: 0,
  });
  const reflect = mirror.onBeforeRender;
  mirror.onBeforeRender = (...args) => {
    group.visible = false;
    try {
      reflect.apply(mirror, args);
    } finally {
      group.visible = true;
    }
  };
  mirror.rotation.x = -Math.PI / 2;
  mirror.position.y = .16;
  mirror.material.transparent = true;
  mirror.material.depthWrite = false;
  mirror.renderOrder = -1;
  const points = shape.getSpacedPoints(512).map(point => new THREE.Vector3(point.x, 0, -point.y));
  const wall = new THREE.BufferGeometry();
  const positions = [];
  const indices = [];
  for (const [index, point] of points.entries()) {
    positions.push(point.x, 0, point.z, point.x, -17, point.z);
    if (!index) continue;
    const base = (index - 1) * 2;
    indices.push(base, base + 1, base + 2, base + 2, base + 1, base + 3);
  }
  wall.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  wall.setIndex(indices);
  const side = new THREE.Mesh(wall, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
    uniforms: mirror.material.uniforms,
    vertexShader: `
      uniform mat4 textureMatrix;
      varying vec4 reflected;
      varying float drop;
      void main() {
        drop = -position.y / 17.;
        reflected = textureMatrix * vec4(position.x, -position.z, position.y * .15, 1.);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }
    `,
    fragmentShader: `
      uniform sampler2D tDiffuse;
      varying vec4 reflected;
      varying float drop;
      void main() {
        vec2 uv = reflected.xy / reflected.w;
        vec3 image = vec3(0.);
        for (int index = -3; index <= 3; index++) {
          float stepY = float(index);
          image += min(texture2D(tDiffuse, uv + vec2(.003 * sin(stepY), .011 * stepY)).rgb, vec3(1.5)) / 7.;
        }
        float rim = exp(-drop * 10.) + .45 * exp((drop - 1.) * 22.);
        vec3 glass = vec3(.005, .12, .27) + rim * vec3(.08, .72, 1.4);
        gl_FragColor = vec4(glass + image * .23, .67 - .43 * drop + rim * .24);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  }));
  const path = new THREE.CatmullRomCurve3(points.slice(0, -1), true);
  for (const [radius, opacity] of [[.56, 1], [2, .09], [4, .04], [8, .018]]) {
    const trim = new THREE.Mesh(new THREE.TubeGeometry(path, 256, radius, 8, true),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(.22, 1.16, 2.2), toneMapped: false, transparent: true, depthWrite: false,
        blending: THREE.AdditiveBlending, opacity,
      }));
    group.add(trim);
  }
  group.add(deck, mirror, side);
  return group;
}

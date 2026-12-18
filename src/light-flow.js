import * as THREE from 'three';

function lightMaterial(uniforms, fragment) {
  return new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    vertexShader: /* glsl */ `
      varying vec2 lightUv;
      void main() {
        lightUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 lightUv;
      ${fragment}
    `,
  });
}

export function routeLight(parent, edges, length) {
  const positions = [];
  const uvs = [];
  const indices = [];
  const halfWidth = .17;
  const up = new THREE.Vector3(0, 1, 0);
  const normal = new THREE.Vector3();
  const tangent = new THREE.Vector3();

  // Use the very same segments and cumulative distances as the AGV steering.
  // Duplicate the first sample at the end so distance stays continuous at the seam.
  const directions = edges.map(({ delta, length }) => delta.clone().divideScalar(length));
  for (let i = 0; i <= edges.length; i++) {
    const index = i % edges.length;
    const { start, offset } = edges[index];
    tangent.copy(directions[(index + edges.length - 1) % edges.length]).add(directions[index]).normalize();
    normal.crossVectors(tangent, up).multiplyScalar(halfWidth);
    positions.push(start.x - normal.x, .018, start.z - normal.z,
      start.x + normal.x, .018, start.z + normal.z);
    const distance = i === edges.length ? length : offset;
    uvs.push(distance, 0, distance, 1);
    if (i < edges.length) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  const uniforms = {
    streamHead: { value: 0 },
    agvHead: { value: 0 },
    routeLength: { value: length },
  };
  const material = lightMaterial(uniforms, /* glsl */ `
    uniform float streamHead;
    uniform float agvHead;
    uniform float routeLength;

    float comet(float gap, float reach) {
      return (1.0 - smoothstep(0.08, reach, gap)) * (1.0 - exp(-32.0 * gap));
    }

    void main() {
      float distance = lightUv.x;
      float across = abs(lightUv.y * 2.0 - 1.0);
      float spacing = routeLength / 5.0;
      float tail = comet(mod(streamHead - distance, spacing), 1.42);
      float guide = comet(mod(agvHead - distance, routeLength), 1.85);
      float pulse = max(tail, guide * 0.92);
      float core = 1.0 - smoothstep(0.17, 0.48, across);
      float glow = 1.0 - smoothstep(0.29, 1.0, across);
      float markers = floor(routeLength * 2.35 + 0.5);
      float markerPhase = fract(distance / routeLength * markers - across * 0.16);
      float marker = smoothstep(0.76, 0.80, markerPhase)
        * (1.0 - smoothstep(0.88, 0.93, markerPhase))
        * smoothstep(0.34, 0.64, across) * (1.0 - smoothstep(0.74, 0.98, across));

      vec3 blue = vec3(0.008, 0.32, 0.86);
      vec3 cyan = mix(blue, vec3(0.035, 0.95, 1.0), pulse * core);
      float alpha = core * (0.085 + pulse * 0.77) + glow * (0.075 + pulse * 0.29)
        + marker * (0.14 + 0.34 * pulse);
      gl_FragColor = vec4(cyan, min(0.96, alpha));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `);
  const ribbon = new THREE.Mesh(geometry, material);
  ribbon.name = 'AGV guidance light';
  parent.add(ribbon);

  return (seconds, trackPosition) => {
    uniforms.streamHead.value = (seconds * 3.0 + 1.25) % (length / 5);
    uniforms.agvHead.value = (trackPosition + 2.36) % length;
  };
}

export function vesselLight(shell) {
  shell.geometry.computeBoundingBox();
  const bounds = shell.geometry.boundingBox;
  const size = bounds.getSize(new THREE.Vector3());
  const center = bounds.getCenter(new THREE.Vector3());
  const radius = Math.max(size.y, size.z) * .5 + .014;
  const geometry = new THREE.CylinderGeometry(radius, radius, size.x * .85, 96, 1, true);
  geometry.rotateZ(-Math.PI / 2);
  const uniforms = { cyclePhase: { value: 0 } };
  const material = lightMaterial(uniforms, /* glsl */ `
    uniform float cyclePhase;

    void main() {
      float axial = lightUv.y;
      float angle = lightUv.x;
      float heating = smoothstep(0.045, 0.155, cyclePhase) * (1.0 - smoothstep(0.29, 0.42, cyclePhase));
      float scanHead = mix(-0.20, 1.18, fract(cyclePhase * 3.0 + 0.26));
      float scanGap = scanHead - axial;
      float lead = 1.0 - smoothstep(0.006, 0.028, abs(scanGap));
      float wake = smoothstep(-0.015, 0.035, scanGap) * (1.0 - smoothstep(0.04, 0.24, scanGap));
      float spin = fract(angle - cyclePhase * 4.0 + axial * 0.26 + 0.20);
      float tip = 1.0 - smoothstep(0.006, 0.04, min(spin, 1.0 - spin));
      float tail = 1.0 - smoothstep(0.02, 0.35, spin);
      float ribs = 1.0 - smoothstep(0.009, 0.037, abs(fract(axial * 3.24 - 0.73 + 0.5) - 0.5));
      float runner = 1.0 - smoothstep(0.006, 0.022, abs(fract(angle * 2.0 - 0.16 + 0.5) - 0.5));
      float runnerTravel = fract(cyclePhase * 6.0 - axial * 1.75 + 0.24);
      float runnerPacket = smoothstep(0.0, 0.035, runnerTravel)
        * (1.0 - smoothstep(0.04, 0.25, runnerTravel));
      float endFade = smoothstep(0.0, 0.095, axial) * (1.0 - smoothstep(0.90, 1.0, axial));
      float packet = ribs * (0.22 + tail * 0.54 + tip * 0.26);
      float sweep = lead * (0.36 + tail * 0.44) + wake * 0.17;
      float filament = runner * (0.085 + runnerPacket * 0.65);

      vec3 ice = vec3(0.012, 0.69, 1.0);
      vec3 warm = vec3(1.0, 0.36, 0.055);
      vec3 color = mix(ice, warm, heating * max(wake * 0.8, runner * runnerPacket * 0.60));
      color = mix(color, vec3(0.24, 0.98, 1.0), tip * 0.52 + lead * 0.18);
      gl_FragColor = vec4(color, endFade * min(0.94, packet + sweep + filament));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `);
  const sleeve = new THREE.Mesh(geometry, material);
  sleeve.name = 'Curing vessel light bands';
  sleeve.position.copy(center);
  // Draw immediately after glass, keeping the opaque flanges and pipework in front.
  sleeve.renderOrder = shell.renderOrder + 1;
  shell.add(sleeve);

  return (phase) => {
    uniforms.cyclePhase.value = phase;
  };
}

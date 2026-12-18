import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

export function surfacePass(renderer, scene, camera) {
  const target = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType,
    samples: 2,
    depthTexture: new THREE.DepthTexture(1, 1),
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter,
  });
  const size = new THREE.Vector2();
  const uniforms = {
    frame: { value: target.texture },
    depthMap: { value: target.depthTexture },
    texel: { value: new THREE.Vector2() },
    depthScale: { value: camera.far - camera.near },
    pixelScale: { value: 1 },
  };
  const quad = new FullScreenQuad(new THREE.ShaderMaterial({
    uniforms, depthTest: false, depthWrite: false,
    vertexShader: `
      varying vec2 screenUV;
      void main() {
        screenUV = uv;
        gl_Position = vec4(position.xy, 0., 1.);
      }
    `,
    fragmentShader: `
      uniform sampler2D frame;
      uniform sampler2D depthMap;
      uniform vec2 texel;
      uniform float depthScale;
      uniform float pixelScale;
      varying vec2 screenUV;

      float sampleHorizon(vec2 stepUV, float depth, float radius) {
        float rise = (depth - texture2D(depthMap, screenUV + stepUV).r) * depthScale;
        float falloff = 1. - smoothstep(9., 33., abs(rise));
        return falloff * rise / length(vec2(rise, radius));
      }

      float contact(float depth) {
        float occlusion = 0.;
        vec2 direction = vec2(.94, .342);
        for (int index = 0; index < 8; index++) {
          float radius = index % 2 == 0 ? 1.8 : 6.;
          vec2 offset = texel * direction * (radius / pixelScale);
          float horizon = sampleHorizon(offset, depth, radius) + sampleHorizon(-offset, depth, radius);
          occlusion += clamp(horizon - .14, 0., 1.);
          direction = mat2(.92388, .38268, -.38268, .92388) * direction;
        }
        return 1. - .103 * occlusion;
      }

      vec3 softHighlight(float level) {
        vec2 radius = texel * exp2(level) * .58;
        vec3 light = min(textureLod(frame, screenUV + radius, level).rgb, vec3(2.));
        light += min(textureLod(frame, screenUV - radius, level).rgb, vec3(2.));
        radius.y *= -1.;
        light += min(textureLod(frame, screenUV + radius, level).rgb, vec3(2.));
        light += min(textureLod(frame, screenUV - radius, level).rgb, vec3(2.));
        return light * .25;
      }

      void main() {
        vec4 surface = texture2D(frame, screenUV);
        float depth = texture2D(depthMap, screenUV).r;
        vec3 glow = softHighlight(2.) * .48 + softHighlight(3.) * .34 + softHighlight(4.) * .18;
        vec3 bloom = max(glow - .28, vec3(0.));
        bloom = bloom / (bloom + 1.8) * vec3(.12, .19, .32);
        float halo = glow.b / (glow.b + .58) * (1. - surface.a);
        float shade = depth < 1. ? contact(depth) : 1.;
        float coverage = max(surface.a, clamp(max(bloom.b, bloom.r) + surface.b * .27 + halo * .2, 0., 1.));
        gl_FragColor = vec4((surface.rgb * shade + bloom + halo * vec3(.005, .082, .2)) / max(coverage, .001), coverage);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb *= coverage;
      }
    `,
  }));

  return () => {
    renderer.getDrawingBufferSize(size);
    target.setSize(size.x, size.y);
    uniforms.texel.value.set(1 / size.x, 1 / size.y);
    uniforms.pixelScale.value = (camera.top - camera.bottom) / (size.y * camera.zoom);
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    quad.render(renderer);
  };
}

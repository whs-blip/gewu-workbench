// Independent WebGLRenderer path. Keep constants in step with nodeSurface().
const field = /* glsl */ `
uniform highp sampler2D uVolume;
uniform vec3 uCenter, uAxis, uOffset;
uniform float uRadius, uPlane, uNoise, uBurn, uScan, uChannel;
varying vec3 vScanPosition;
float noiseSlice(vec2 p, float k) {
  vec2 tile = vec2(mod(k, 8.0), mod(floor(k / 8.0), 8.0));
  return textureLod(uVolume, (tile * 66.0 + p + 1.0) / 528.0, 0.0).r;
}
float scanDistance(vec3 p) {
  vec3 rel = p - uCenter;
  float s = uRadius <= 0.0 ? 1.0 : length(rel) - uRadius;
  vec3 q = fract(p * 2.0 + uOffset) * 64.0;
  float z = q.z + 63.5;
  float n = mix(noiseSlice(q.xy, floor(z)), noiseSlice(q.xy, floor(z) + 1.0), fract(z)) * 2.0 - 1.0;
  return mix(-1.0, mix(s, dot(rel, uAxis), uPlane) + n * uNoise, uScan);
}
`;

const vertex = /* glsl */ `
mat4 scanModel = modelMatrix;
#ifdef USE_INSTANCING
  scanModel *= instanceMatrix;
#endif
#ifdef USE_BATCHING
  scanModel *= batchingMatrix;
#endif
vec3 p0 = (scanModel * vec4(transformed, 1.0)).xyz;
vec3 scanN = transformNormalByInverseViewMatrix(transformedNormal, viewMatrix);
float h = (1.0 - smoothstep(0.0, 0.008, abs(scanDistance(p0)))) * uBurn;
transformed += inverse(mat3(scanModel)) * (scanN * h);
vScanPosition = p0 + scanN * h;
#include <project_vertex>
`;

const fragment = /* glsl */ `
// Keep scan-space names distinct from variables injected by transmission_fragment.
vec3 scanN = transformNormalByInverseViewMatrix(normal, viewMatrix);
vec3 p = vScanPosition;
vec3 base = outgoingLight;
if (uChannel == 1.0) base = scanBase;
if (uChannel == 2.0) base = scanN * 0.5 + 0.5;
if (uChannel == 3.0) base = vec3(roughnessFactor);
if (uChannel == 4.0) {
  #ifdef USE_AOMAP
    base = vec3(ambientOcclusion);
  #else
    base = vec3(1.0);
  #endif
  #if defined(USE_COLOR) || defined(USE_COLOR_ALPHA)
    base *= vColor.rgb;
  #endif
}
if (uChannel == 5.0) base = vec3(0.27, 0.74, 0.79);

float d = scanDistance(p);
vec3 q = p * 50.0;
vec3 w = max(fwidth(q), vec3(0.0001));
vec3 grid = (1.0 - smoothstep(vec3(0), w * 1.15, abs(fract(q + 0.5) - 0.5)))
  * (1.0 - abs(scanN)) * (1.0 - smoothstep(vec3(0.22), vec3(0.65), w));
float line = max(max(grid.x, grid.y), grid.z);
float rim = pow(1.0 - saturate(abs(dot(scanN, normalize(cameraPosition - p)))), 3.0);
float shade = dot(scanN, vec3(-0.45, 0.8, 0.4)) * 0.5 + 0.5;
vec3 structure = mix(vec3(0.008, 0.018, 0.027), vec3(0.071, 0.145, 0.174), shade)
  + vec3(0.102, 0.23, 0.25) * (line + rim * 1.4);
vec3 body = mix(base, structure, smoothstep(-0.0006, 0.0006, d));
float halo = 1.0 - smoothstep(0.0, 0.008, abs(d));
vec3 edge = mix(vec3(0.07, 0.87, 0.95), vec3(1.0, 0.34, 0.043), smoothstep(-0.001, 0.001, d));
vec3 spectral = abs(vec3(d - 0.00065, d, d + 0.00065));
vec3 filament = 1.0 - smoothstep(vec3(0.00012), vec3(0.0019), spectral);
outgoingLight = body + edge * halo * 0.84 + filament * 2.25;
#include <opaque_fragment>
`;

export function glslSurface({ uniforms, volume }) {
  return {
    customProgramCacheKey: () => 'pack00-scanner-v1',
    onBeforeCompile(shader) {
      Object.assign(shader.uniforms, uniforms, { uVolume: { value: volume } });
      shader.vertexShader = field + shader.vertexShader.replace('#include <project_vertex>', vertex);
      shader.fragmentShader = field + shader.fragmentShader
        .replace('#include <color_fragment>', 'vec3 scanBase = diffuseColor.rgb;\n#include <color_fragment>')
        .replace('#include <opaque_fragment>', fragment);
    }
  };
}
